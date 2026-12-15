// Sharing and results (SPEC 8): rooms (open 24 hours) and homework (open for the days the teacher sets), each
// with a short code; the student's attempts (nickname, anonymous Auth, one block saved at a time); and the
// teacher's tools (label, close, delete a row). A closed or expired edition never opens again: the teacher
// opens a new one with a new code. Expiry needs no scheduler: every read checks closesAt (isOpen).
// The score the teacher sees is always worked out here from the stored key (SPEC 8.2), never taken from the
// browser. No AI runs while a student works (SPEC 2.2); the only model call is the topic seed for the vault
// copy when a teacher shares a sheet whose topic has no seed at that level yet (free, once, SPEC 5.4).
import { defineSecret } from 'firebase-functions/params';
import { callable, fail, fs, teacher, limit, FieldValue } from './common.js';
import { ModelUnavailableError, MODEL } from './llm.js';
import { ensureSeed } from './topics.js';
import { scoreBlock } from './engines/blocks/index.js';
import { checkSeed } from './engines/topics.js';
import {
  isCode, normaliseCode, randomCode, checkLabel, checkShare, closesAtFor, isOpen, normaliseNick, uniqueNick, cleanAnswers, deleteAtFrom, vaultOf,
  ATTEMPTS_PER_EDITION, SAVES_PER_MINUTE,
} from './engines/editions.js';
import { withoutDevice } from './engines/analysis.js';
import { checkAgentSettings } from './engines/agents.js';
import { Game, newGame, gameRefs, blockSaved } from './agents.js';
import { rememberToken, reportResult } from './engines/hub/cs-report.js';

const GEMINI_KEY = defineSecret('WS_GEMINI_API_KEY');
const AI = { secrets: [GEMINI_KEY], timeoutSeconds: 120, memory: '512MiB' };

const idOk = (id) => typeof id === 'string' && /^[A-Za-z0-9]{10,40}$/.test(id);
const uidOk = (id) => typeof id === 'string' && /^[A-Za-z0-9]{10,128}$/.test(id);
const editionRef = (id) => fs().doc(`wsEditions/${id}`);
const attemptsOf = (id) => fs().collection(`wsEditions/${id}/attempts`);

/** Anyone signed in: a student (anonymous) or a teacher trying their own link. */
function someone(req) {
  if (!req.auth) fail('unauthenticated', 'sign-in');
  return { uid: req.auth.uid };
}

/** The caller's edition: { ref, data }. Refuses with 'no-edition' (also for another teacher's one). */
export async function ownEdition(id, uid) {
  if (!idOk(id)) fail('invalid-argument', 'bad-request');
  const snap = await editionRef(id).get();
  if (!snap.exists || snap.get('owner') !== uid) fail('not-found', 'no-edition');
  return { ref: snap.ref, data: snap.data() };
}

// A stored block version never changes (SPEC 1), so an instance keeps the ones it has read.
const versions = new Map();
export async function blocksOf(edition) {
  return Promise.all((edition.blocks ?? []).map(async (b) => {
    if (b.block) return b.block; // a follow-up sheet keeps its own blocks (SPEC 8.5)
    const k = `${b.key}/${b.version}`;
    if (!versions.has(k)) {
      const snap = await fs().doc(`wsBlockKeys/${b.key}/versions/${b.version}`).get();
      if (!snap.exists) throw new Error(`missing version ${k}`);
      versions.set(k, snap.get('block'));
    }
    return versions.get(k);
  }));
}

/** A topic's seed at a level (made once if missing, SPEC 5.4); null when the topic is gone. */
export async function topicSeed(id, level) {
  if (!id) return null;
  const snap = await fs().doc(`wsTopics/${id}`).get();
  if (!snap.exists) return null;
  const topic = { id: snap.id, ref: snap.ref, ...snap.data() };
  const seed = topic.seeds?.[level];
  return seed && checkSeed(topic.kind, seed).ok ? seed : ensureSeed(topic, level);
}

/**
 * The vault copy for an edition (SPEC 7.2): the topic seed's points or word cards at the sheet's level; on a
 * mixed sheet both vaults (SPEC 5.6).
 */
async function vaultCopy(sheet) {
  if (sheet.vault !== true) return null;
  if (sheet.seed) return vaultOf(sheet.kind, sheet.seed); // a sheet from the teacher's material has its own (SPEC 5.5)
  if (sheet.kind === 'mixed') {
    const [grammar, vocab] = await Promise.all([topicSeed(sheet.topicId, sheet.level), topicSeed(sheet.contextTopicId, sheet.level)]);
    return vaultOf('mixed', { grammar, vocab });
  }
  return vaultOf(sheet.kind, await topicSeed(sheet.topicId, sheet.level));
}

// ---- the teacher: share, label, close, delete a row (SPEC 8.1, 8.3) -----------------------------------------

/**
 * { worksheetId, label?, mode: 'room' | 'homework', days? } → { editionId, code, closesAt }. Free (SPEC 9). The edition keeps the sheet's block list
 * (a shared sheet's blocks never change, SPEC 3.2) and, with the vault on, a copy of the vault (SPEC 7.2).
 */
export const wsCreateEdition = callable(async (req) => {
  const me = teacher(req);
  const d = req.data ?? {};
  if (!idOk(d.worksheetId)) fail('invalid-argument', 'bad-request');
  const label = checkLabel(d.label);
  if (!label.ok) fail('invalid-argument', 'bad-label');
  const share = checkShare({ mode: d.mode, days: d.days });
  if (!share.ok) fail('invalid-argument', 'bad-request', { errors: share.errors });
  const sheetRef = fs().doc(`wsWorksheets/${d.worksheetId}`);
  const sheet = (await sheetRef.get()).data();
  if (!sheet || sheet.owner !== me.uid) fail('not-found', 'no-worksheet');
  if (!(sheet.blocks ?? []).length) fail('failed-precondition', 'no-worksheet');
  // Agents mode (SPEC 8.6): a room only, with the teacher's game settings.
  let agents = null;
  if (d.agents !== undefined && d.agents !== null) {
    if (share.value.mode !== 'room') fail('invalid-argument', 'bad-request', { errors: ['agents'] });
    const s = checkAgentSettings(d.agents, sheet.kind);
    if (!s.ok) fail('invalid-argument', 'bad-request', { errors: s.errors.map((x) => `agents.${x}`) });
    agents = newGame(s.value, sheet.kind);
  }

  let vault = null;
  try {
    vault = await vaultCopy(sheet);
  } catch (e) {
    if (e instanceof ModelUnavailableError) { console.error('model unavailable', MODEL, e.message); fail('unavailable', 'model-unavailable'); }
    console.error('vault copy failed', d.worksheetId, e?.message);
    fail('internal', 'vault-failed');
  }
  const blocks = await blocksOf(sheet);
  const max = blocks.reduce((s, b) => s + b.items.length, 0);

  const ref = fs().collection('wsEditions').doc();
  const now = FieldValue.serverTimestamp();
  // A free code: a few tries in a transaction. A code whose edition is closed or expired is free again.
  for (let i = 0; i < 12; i += 1) {
    const code = randomCode();
    const codeRef = fs().doc(`wsCodes/${code}`);
    const ok = await fs().runTransaction(async (tx) => {
      const held = await tx.get(codeRef);
      if (held.exists) {
        const other = await tx.get(editionRef(held.get('editionId')));
        if (other.exists && isOpen(other.data())) return false;
      }
      const opened = new Date();
      const closesAt = closesAtFor(share.value, opened);
      tx.set(codeRef, { editionId: ref.id, status: 'open', closesAt, createdAt: now });
      tx.set(ref, {
        worksheetId: d.worksheetId, owner: me.uid, label: label.value, code, status: 'open',
        mode: share.value.mode, days: share.value.days, openedAt: opened, closesAt,
        blocks: sheet.blocks.map((b) => (b.block ? { block: b.block } : { key: b.key, version: b.version })),
        max, vault, attempts: 0, finished: 0, nicks: {}, createdAt: now, updatedAt: now,
        ...(agents ? { agents: true } : {}),
      });
      if (agents) {
        const g = gameRefs(ref.id);
        tx.set(g.state, agents.state);
        tx.set(g.secret, agents.secret);
      }
      tx.update(sheetRef, { editions: FieldValue.increment(1), updatedAt: now });
      return { code, closesAt };
    });
    if (ok) return { editionId: ref.id, code: ok.code, closesAt: ok.closesAt.toISOString() };
  }
  fail('internal', 'no-code');
}, AI);

/** { editionId, label?, status: 'closed'? } → { ok }. Closing stops new attempts and saves for good. */
export const wsUpdateEdition = callable(async (req) => {
  const me = teacher(req);
  const d = req.data ?? {};
  const { ref, data } = await ownEdition(d.editionId, me.uid);
  const patch = {};
  if (d.label !== undefined) {
    const l = checkLabel(d.label);
    if (!l.ok) fail('invalid-argument', 'bad-label');
    patch.label = l.value;
  }
  if (d.status !== undefined) {
    if (d.status !== 'closed') fail('invalid-argument', 'bad-request'); // no reopening: a new room has a new code
    if (data.status === 'open') { patch.status = 'closed'; patch.closedAt = FieldValue.serverTimestamp(); }
  }
  if (d.label === undefined && d.status === undefined) fail('invalid-argument', 'bad-request');
  if (!Object.keys(patch).length) return { ok: true };
  await fs().runTransaction(async (tx) => {
    const codeRef = fs().doc(`wsCodes/${data.code}`);
    const c = patch.status ? await tx.get(codeRef) : null;
    // Closing the room ends its game (SPEC 8.6).
    const g = patch.status && data.agents === true ? await Game.load(tx, ref.id) : null;
    if (g) { await g.end(Date.now()); g.commit(); }
    tx.update(ref, { ...patch, updatedAt: FieldValue.serverTimestamp() });
    // The code is free for a new edition; until one takes it, the old link still says "closed".
    if (c?.exists && c.get('editionId') === ref.id) tx.update(codeRef, { status: 'closed' });
  });
  return { ok: true };
});

/**
 * { editionId, deviceUid } → { deleted }. Deletes one row of the results: every attempt of that device, its
 * nickname, and its traces in the stored analyses (nickname, device id, the examples only it gave). In one
 * transaction, so a student starting again at the same moment cannot keep an attempt without a nickname.
 */
export const wsDeleteAttempt = callable(async (req) => {
  const me = teacher(req);
  const d = req.data ?? {};
  const { ref, data } = await ownEdition(d.editionId, me.uid);
  if (!uidOk(d.deviceUid)) fail('invalid-argument', 'bad-request');
  return fs().runTransaction(async (tx) => {
    const snap = await tx.get(attemptsOf(ref.id).where('deviceUid', '==', d.deviceUid));
    const analyses = await tx.get(ref.collection('analysis'));
    // In agents mode the student also leaves the game (their name leaves the lobby and the lists).
    const g = data.agents === true ? await Game.load(tx, ref.id) : null;
    if (g) { await g.remove(d.deviceUid, Date.now()); g.commit(); }
    const finished = snap.docs.filter((x) => x.get('finishedAt')).length;
    for (const x of snap.docs) tx.delete(x.ref);
    // The counts stay in the analyses: they were made with this student.
    for (const a of analyses.docs) {
      if ((a.get('patterns') ?? []).some((p) => (p.devices ?? []).includes(d.deviceUid))) tx.update(a.ref, { patterns: withoutDevice(a.get('patterns'), d.deviceUid) });
    }
    tx.update(ref, { [`nicks.${d.deviceUid}`]: FieldValue.delete(), finished: FieldValue.increment(-finished), updatedAt: FieldValue.serverTimestamp() });
    return { deleted: snap.size };
  });
});

// ---- the student: open, start, save (SPEC 8.2) --------------------------------------------------------------

/** The attempt as the student page needs it (answers and scores of the saved blocks). */
const attemptView = (snap) => {
  if (!snap) return null;
  const a = snap.data();
  return {
    id: snap.id, try: a.try, nickname: a.nickname, total: a.total ?? 0, max: a.max,
    blocks: Object.fromEntries(Object.entries(a.blocks ?? {}).map(([i, b]) => [i, { answers: b.answers, score: b.score, max: b.max, savedAt: b.savedAt?.toMillis?.() ?? null }])),
    finished: Boolean(a.finishedAt),
  };
};
async function latestAttempt(editionId, uid, tx = null) {
  const q = attemptsOf(editionId).where('deviceUid', '==', uid);
  const snap = tx ? await tx.get(q) : await q.get();
  const docs = snap.docs.sort((x, y) => (y.get('try') ?? 1) - (x.get('try') ?? 1));
  return { latest: docs[0] ?? null, count: docs.length };
}

/**
 * { code } → { editionId, status, title, level, kind, skin, vault, blocks, attempt, tries } (closed: no blocks).
 * The blocks come with their key: the browser checks them at once (SPEC 8.2, 14/9).
 */
/** The sheet's game settings for the student (SPEC 7.1), live from the sheet: the switches, the goal, the reward. */
export function gameView(g) {
  if (!g || typeof g !== 'object') return { streak: false, levels: false, trophies: false };
  const out = { streak: g.streak === true, levels: g.levels === true, trophies: g.trophies === true };
  if (out.streak) { out.streakGoal = g.streakGoal; out.reward = g.reward ?? null; }
  return out;
}

export const wsOpenEdition = callable(async (req) => {
  const me = someone(req);
  const code = normaliseCode(req.data?.code);
  if (!isCode(code)) fail('invalid-argument', 'bad-code');
  const c = (await fs().doc(`wsCodes/${code}`).get()).data();
  if (!c) fail('not-found', 'no-edition');
  const eSnap = await editionRef(c.editionId).get();
  if (!eSnap.exists) fail('not-found', 'no-edition');
  const e = eSnap.data();
  const sheet = (await fs().doc(`wsWorksheets/${e.worksheetId}`).get()).data();
  if (!sheet) fail('not-found', 'no-edition');
  const { latest, count } = await latestAttempt(eSnap.id, me.uid);
  const head = { editionId: eSnap.id, code, status: isOpen(e) ? 'open' : 'closed', mode: e.mode ?? 'room', closesAt: e.closesAt?.toDate?.().toISOString() ?? null, title: sheet.title, level: sheet.level, kind: sheet.kind, skin: sheet.skin ?? 'hub', max: e.max,
    // Agents mode has no streak, levels or trophies (SPEC 8.6, 14/17).
    game: e.agents === true ? gameView(null) : gameView(sheet.game), agents: e.agents === true };
  if (!isOpen(e)) return { ...head, attempt: attemptView(latest), tries: count };
  // The vault copy shows while the sheet's vault is on (the look can change after sharing, SPEC 7).
  return { ...head, vault: sheet.vault === true ? e.vault ?? null : null, blocks: await blocksOf(e), attempt: attemptView(latest), tries: count };
});

/**
 * { editionId, nickname? } → { attempt, tries }. The first attempt of a device needs a nickname (another
 * device's same name gets "(2)", 14/7); a later one keeps it. While the latest attempt is unfinished it is
 * returned as it is (a reload continues it, SPEC 8.2). At most 200 attempts per edition.
 */
export const wsStartAttempt = callable(async (req) => {
  const me = someone(req);
  const d = req.data ?? {};
  if (!idOk(d.editionId)) fail('invalid-argument', 'bad-request');
  const ref = editionRef(d.editionId);
  // Challenge Sheet (its SPEC 7.3): a student who came from a challenge sheet brings a token; the attempt keeps it
  // and reports its score when it is finished. A wrong token changes nothing (no auto points).
  const csToken = d.csToken ? await rememberToken(fs(), d.csToken, 'worksheep', d.editionId) : null;
  return fs().runTransaction(async (tx) => {
    const e = await tx.get(ref);
    if (!e.exists) fail('not-found', 'no-edition');
    if (!isOpen(e.data())) fail('failed-precondition', 'closed');
    const { latest, count } = await latestAttempt(ref.id, me.uid, tx);
    const agents = e.get('agents') === true;
    if (latest && !latest.get('finishedAt')) {
      if (csToken && !latest.get('csToken')) tx.update(latest.ref, { csToken });
      return { attempt: attemptView(latest), tries: count };
    }
    // In agents mode the sheet is done once: a block that counted for the team cannot be done again (SPEC 8.6).
    if (agents && latest) fail('failed-precondition', 'one-try');
    if ((e.get('attempts') ?? 0) >= ATTEMPTS_PER_EDITION) fail('resource-exhausted', 'edition-full');
    const g = agents ? await Game.load(tx, ref.id) : null;
    if (g) await g.need([me.uid]);
    const nicks = e.get('nicks') ?? {};
    let nickname = nicks[me.uid];
    if (!nickname) {
      const wanted = normaliseNick(d.nickname);
      if (!wanted) fail('invalid-argument', 'bad-nickname');
      nickname = uniqueNick(wanted, Object.entries(nicks).filter(([uid]) => uid !== me.uid).map(([, n]) => n));
    }
    const tr = (latest?.get('try') ?? 0) + 1;
    const aRef = attemptsOf(ref.id).doc(`${me.uid}_${tr}`);
    const now = new Date();
    const data = { nickname, deviceUid: me.uid, try: tr, blocks: {}, total: 0, max: e.get('max'), startedAt: now, deleteAt: deleteAtFrom(now), ...(csToken ? { csToken } : {}) };
    tx.set(aRef, data);
    tx.update(ref, { attempts: FieldValue.increment(1), [`nicks.${me.uid}`]: nickname, lastAttemptAt: now });
    tx.update(fs().doc(`wsWorksheets/${e.get('worksheetId')}`), { lastAttemptAt: now });
    if (g) { g.join(me.uid, nickname, now.getTime()); g.commit(); }
    return { attempt: { id: aRef.id, try: tr, nickname, total: 0, max: data.max, blocks: {}, finished: false }, tries: count + 1 };
  });
});

/**
 * { editionId, attemptId, index, answers } → { score, max, total, finished }. The function scores the block
 * from the stored key; the browser's own score is never sent. A saved block stays as it was (a second save
 * returns the stored score). 30 saves a minute per device; the edition must be open.
 */
export const wsSaveBlock = callable(async (req) => {
  const me = someone(req);
  const d = req.data ?? {};
  if (!idOk(d.editionId) || typeof d.attemptId !== 'string' || !d.attemptId.startsWith(`${me.uid}_`)) fail('invalid-argument', 'bad-request');
  await limit(`save_${me.uid}`, SAVES_PER_MINUTE, 60e3);
  const ref = editionRef(d.editionId);
  const e = (await ref.get()).data();
  if (!e) fail('not-found', 'no-edition');
  if (!isOpen(e)) fail('failed-precondition', 'closed');
  const index = d.index;
  if (!Number.isInteger(index) || index < 0 || index >= (e.blocks ?? []).length) fail('invalid-argument', 'bad-request');
  const blocks = await blocksOf(e);
  const block = blocks[index];
  const answers = cleanAnswers(block, d.answers);
  const result = scoreBlock(block, answers);
  const wrong = result.items.filter((x) => !x.correct).map((x) => x.id);

  const aRef = attemptsOf(ref.id).doc(d.attemptId);
  // Challenge Sheet: a token the attempt does not have yet (the student continued an attempt from its link)
  const csToken = d.csToken ? await rememberToken(fs(), d.csToken, 'worksheep', ref.id) : null;
  let report = null; // the finished attempt's score for Challenge Sheet, sent after the transaction
  const out = await fs().runTransaction(async (tx) => {
    const [eNow, a] = [await tx.get(ref), await tx.get(aRef)];
    if (!isOpen(eNow.data())) fail('failed-precondition', 'closed');
    if (!a.exists || a.get('deviceUid') !== me.uid) fail('not-found', 'no-attempt');
    const saved = a.get('blocks') ?? {};
    if (saved[index]) return { score: saved[index].score, max: saved[index].max, total: a.get('total') ?? 0, finished: Boolean(a.get('finishedAt')) };
    const total = Object.values(saved).reduce((s, b) => s + (b.score ?? 0), 0) + result.points;
    const finished = Object.keys(saved).length + 1 === blocks.length;
    const now = new Date();
    // Agents mode (SPEC 8.6): the block may score for the team (reads first: a transaction writes last).
    const g = eNow.get('agents') === true && (a.get('try') ?? 1) === 1 ? await Game.load(tx, ref.id) : null;
    const agent = g ? await blockSaved(g, me.uid, { score: result.points, max: result.max, finished }, now.getTime()) : null;
    const token = a.get('csToken') ?? csToken;
    tx.update(aRef, {
      [`blocks.${index}`]: { score: result.points, max: result.max, answers, wrong, savedAt: now },
      total, ...(finished ? { finishedAt: now } : {}), ...(token && !a.get('csToken') ? { csToken: token } : {}),
    });
    if (finished && token) report = { token, score: total, max: a.get('max') ?? eNow.get('max') };
    tx.update(ref, { lastAttemptAt: now, ...(finished ? { finished: FieldValue.increment(1) } : {}) });
    tx.update(fs().doc(`wsWorksheets/${eNow.get('worksheetId')}`), { lastAttemptAt: now });
    g?.commit();
    return { score: result.points, max: result.max, total, finished, ...(agent ? { agent } : {}) };
  });
  // the best attempt counts on the challenge sheet; never fails the save
  if (report) await reportResult(fs(), report.token, { score: report.score, max: report.max }, { best: true });
  return out;
});
