// The teacher's own worksheets (SPEC 3.1, 3.2, 6.4): title and look (free), deleting a sheet, swapping one
// block in the preview (the pool rule of 5.1 as a later request; 2 free swaps per sheet, then 1 credit each),
// and reporting a problem with a block version (3 different teachers take it out of rotation).
import { defineSecret } from 'firebase-functions/params';
import { callable, fail, fs, teacher, limit, FieldValue, statsRef } from './common.js';
import { ModelUnavailableError, MODEL, isMock } from './llm.js';
import { usableTopic, ensureSeed } from './topics.js';
import { withCredits, generateBlock, earlierSentences, activeQuery, ms, promptVersionOf } from './generate.js';
import { decide, retirees } from './engines/pool.js';
import { subtopicFor, seedLines, seedEntries } from './engines/topics.js';
import { TEXT_FORMS, textFormLine } from './engines/generate.js';
import { checkLook, checkTitle, swapCost, rewardPath, REWARD_IMAGE_MAX, REWARD_IMAGE_TYPE } from './engines/worksheet.js';
import { swapSourceBlock } from './source.js';
import { getStorage } from 'firebase-admin/storage';
import { randomUUID } from 'node:crypto';
import { TYPE_IDS } from './engines/blocks/index.js';
import { LEVELS, KINDS } from './engines/blocks/common.js';

const GEMINI_KEY = defineSecret('WS_GEMINI_API_KEY');
const AI = { secrets: [GEMINI_KEY], timeoutSeconds: 300, memory: '512MiB' };

/** Reports from this many different teachers take a version out of rotation (SPEC 6.4). */
export const FLAG_AT = 3;
const REPORT_NOTE_MAX = 500;
const REPORT_LIMIT = 30; // per teacher per hour
/** How long a swap holds its sheet if the call dies without releasing it (the callable times out at 300 s). */
const SWAP_LOCK_MS = 6 * 60 * 1000;

const sheetRef = (id) => fs().doc(`wsWorksheets/${id}`);
const idOk = (id) => typeof id === 'string' && /^[A-Za-z0-9]{10,40}$/.test(id);

/** The caller's worksheet: { ref, data }. Refuses with 'no-worksheet' (also for another teacher's sheet). */
async function ownSheet(id, uid) {
  if (!idOk(id)) fail('invalid-argument', 'bad-request');
  const snap = await sheetRef(id).get();
  if (!snap.exists || snap.get('owner') !== uid) fail('not-found', 'no-worksheet');
  return { ref: snap.ref, data: snap.data() };
}

/** Whether a sheet has an edition (F5): a shared sheet keeps its blocks (SPEC 3.2) and is not deleted. */
async function hasEditions(id) {
  return !(await fs().collection('wsEditions').where('worksheetId', '==', id).limit(1).get()).empty;
}

/** level_kind_topicId_type → its parts (the topic id has no underscore, SPEC 1). */
export function keyParts(key) {
  const [level, kind, topicId, type] = String(key).split('_');
  return { level: level?.toUpperCase(), kind, topicId, type };
}

// ---- title and look ----------------------------------------------------------------------------------------

/** The image reward file of a sheet (SPEC 7.1), uploaded by the owner's browser (storage rules). */
const rewardFile = (uid, worksheetId) => getStorage().bucket().file(rewardPath(uid, worksheetId));

/**
 * The tokened download link of a file (the link the Firebase console gives; the Writing Review pattern). Built
 * from the file's download token, made once if it has none; the emulator's host in the emulator.
 */
async function downloadUrl(file, meta) {
  let token = String(meta.metadata?.firebaseStorageDownloadTokens ?? '').split(',')[0];
  if (!token) {
    token = randomUUID();
    await file.setMetadata({ metadata: { firebaseStorageDownloadTokens: token } });
  }
  const emu = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  const host = emu ? `http://${emu.replace(/^https?:\/\//, '')}` : 'https://firebasestorage.googleapis.com';
  return `${host}/v0/b/${file.bucket.name}/o/${encodeURIComponent(file.name)}?alt=media&token=${token}`;
}

/**
 * The game settings with the image reward checked (SPEC 7.1): with an image reward the file must be a WebP of
 * at most 2 MB at the sheet's path; its download link goes on the reward (reward.image; null while there is no
 * file yet). Without an image reward an old file is deleted. A wrong file is deleted and refused ('bad-image').
 */
export async function withRewardImage(uid, worksheetId, game) {
  const file = rewardFile(uid, worksheetId);
  if (game?.reward?.kind !== 'image') {
    await file.delete({ ignoreNotFound: true }).catch((e) => console.warn('reward delete', e?.message));
    return game;
  }
  const [exists] = await file.exists();
  if (!exists) return { ...game, reward: { ...game.reward, image: null } };
  const [meta] = await file.getMetadata();
  if (Number(meta.size) > REWARD_IMAGE_MAX || meta.contentType !== REWARD_IMAGE_TYPE) {
    await file.delete({ ignoreNotFound: true }).catch(() => {});
    fail('invalid-argument', 'bad-image');
  }
  return { ...game, reward: { ...game.reward, image: await downloadUrl(file, meta) } };
}

/** { worksheetId, title?, look? } → { ok }. Free (SPEC 9); allowed after sharing too (SPEC 7). */
export const wsUpdateWorksheet = callable(async (req) => {
  const me = teacher(req);
  const d = req.data ?? {};
  const { ref } = await ownSheet(d.worksheetId, me.uid);
  const patch = {};
  if (d.title !== undefined) {
    const t = checkTitle(d.title);
    if (!t.ok) fail('invalid-argument', 'bad-title', { errors: t.errors });
    patch.title = t.value;
  }
  if (d.look !== undefined) {
    const l = checkLook(d.look);
    if (!l.ok) fail('invalid-argument', 'bad-request', { errors: l.errors });
    patch.skin = l.value.skin;
    patch.game = await withRewardImage(me.uid, ref.id, l.value.game);
    patch.vault = l.value.vault;
  }
  if (!Object.keys(patch).length) fail('invalid-argument', 'bad-request');
  await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
});

/** { worksheetId } → { ok }. Only a sheet with no edition; the block versions stay in the pool. */
export const wsDeleteWorksheet = callable(async (req) => {
  const me = teacher(req);
  const { ref } = await ownSheet(req.data?.worksheetId, me.uid);
  if (await hasEditions(ref.id)) fail('failed-precondition', 'has-editions');
  await ref.delete();
  await rewardFile(me.uid, ref.id).delete({ ignoreNotFound: true }).catch((e) => console.warn('reward delete', e?.message));
  return { ok: true };
});

// ---- block swap (SPEC 3.2) ---------------------------------------------------------------------------------

/** Runs a free swap with the same refusals as a paid one (no credit to give back). */
async function free(fn) {
  try {
    return { ...(await fn(null)), cost: 0 };
  } catch (e) {
    if (e instanceof ModelUnavailableError) { console.error('model unavailable', MODEL, e.message); fail('unavailable', 'model-unavailable'); }
    if (e?.httpErrorCode) throw e;
    console.error('swap failed', e?.message);
    fail('internal', 'generation-failed');
  }
}

/**
 * { worksheetId, index, swaps } → { index, key, version, block, swaps, cost, balanceAfter? }.
 * `swaps` is the count the teacher saw (the price shown); a different count refuses with 'busy'.
 * The new block follows 5.1 as a later request: an unseen active version when the key has at least 5,
 * otherwise a new one. The replaced version is seen, so it never comes back. Sheets with an edition keep
 * their blocks. A failed swap costs nothing and uses no free swap.
 */
export const wsSwapBlock = callable(async (req) => {
  const me = teacher(req);
  const d = req.data ?? {};
  const { ref, data: sheet } = await ownSheet(d.worksheetId, me.uid);
  const blocks = sheet.blocks ?? [];
  const index = d.index;
  if (!Number.isInteger(index) || index < 0 || index >= blocks.length) fail('invalid-argument', 'bad-request');
  const old = blocks[index];
  const p = keyParts(old?.key);
  // A sheet from the teacher's material keeps its blocks on the sheet and a seed of its own (SPEC 5.5).
  const isSource = sheet.origin === 'source';
  if (isSource ? !old?.block || !TYPE_IDS.includes(old.block.type) || !sheet.seed
    : !old?.version || !LEVELS.includes(p.level) || !KINDS.includes(p.kind) || !TYPE_IDS.includes(p.type)) fail('failed-precondition', 'no-swap');
  const swaps = sheet.swaps ?? 0;
  if (d.swaps !== swaps) fail('failed-precondition', 'busy');
  if (await hasEditions(ref.id)) fail('failed-precondition', 'has-editions');
  const key = old.key;
  const seenRef = fs().doc(`wsSeen/${me.uid}`);

  // One swap at a time per sheet, reserved BEFORE the model runs (Hub audit 2026-11-29, WS-1). The count was
  // checked only outside a transaction, so parallel calls each generated a block and all but one result was
  // thrown away: unlimited free model calls. The lock is on the sheet, taken in a transaction; a lock left by
  // a crashed call frees itself after SWAP_LOCK_MS (longer than this callable's timeout).
  const lockId = randomUUID();
  await fs().runTransaction(async (tx) => {
    const sNow = await tx.get(ref);
    if (!sNow.exists || (sNow.get('swaps') ?? 0) !== swaps) fail('failed-precondition', 'busy');
    const held = sNow.get('swapLock');
    if (held?.id && Date.now() - ms(held.at) < SWAP_LOCK_MS) fail('failed-precondition', 'busy');
    tx.update(ref, { swapLock: { id: lockId, at: FieldValue.serverTimestamp() } });
  });
  const release = () => fs().runTransaction(async (tx) => {
    const sNow = await tx.get(ref);
    if (sNow.exists && sNow.get('swapLock')?.id === lockId) tx.update(ref, { swapLock: FieldValue.delete() });
  }).catch((e) => console.error('swap lock not released', ref.id, e?.message));

  const run = async () => {
    // 1. The pool decision: a later request (the teacher has this key's versions on the sheet).
    const seen = [...new Set([...(((await seenRef.get()).get('keys') ?? {})[key] ?? []), ...blocks.filter((b) => b.key === key).map((b) => b.version)])];
    const active = (await activeQuery(key).get()).docs.map((x) => x.id);
    const plan = decide({ active, seen });

    // 2. Generate when the pool cannot serve. The topic must still be usable (approved or own).
    let made = null;
    if (plan.action === 'generate') {
      const topic = await usableTopic(p.topicId, me.uid, { kind: p.kind, level: p.level }, { follow: false });
      const seed = await ensureSeed(topic, p.level);
      const types = blocks.map((b) => keyParts(b.key).type);
      const sub = subtopicFor(seed, p.kind, index, Math.floor(Math.random() * 6));
      const breq = {
        level: p.level, kind: p.kind, topicId: p.topicId, type: p.type, topic: topic.name,
        textForm: textFormLine(types, index, Math.floor(Math.random() * TEXT_FORMS.length)), seed: seedLines(p.kind, seed, sub), points: seedEntries(p.kind, seed).length,
      };
      const { taken, n } = await earlierSentences(key);
      made = { ...(await generateBlock(breq, taken, n)), subtopic: sub || null, ref: fs().collection(`wsBlockKeys/${key}/versions`).doc() };
    }

    // 3. Save in one transaction (the pool and the sheet are read again).
    const now = FieldValue.serverTimestamp();
    return fs().runTransaction(async (tx) => {
      const sNow = await tx.get(ref);
      if (!sNow.exists || (sNow.get('swaps') ?? 0) !== swaps || sNow.get(`blocks`)?.[index]?.version !== old.version
        || sNow.get('swapLock')?.id !== lockId) fail('failed-precondition', 'busy');
      const seenNow = [...new Set([...(((await tx.get(seenRef)).get('keys') ?? {})[key] ?? []), ...seen])];
      const act = (await tx.get(activeQuery(key))).docs.map((x) => ({ id: x.id, createdAt: ms(x.get('createdAt')), reports: x.get('reports') ?? 0, block: x.get('block') }));
      let pick;
      if (made) {
        const retire = retirees(act, 1);
        for (const id of retire) tx.update(fs().doc(`wsBlockKeys/${key}/versions/${id}`), { status: 'retired', retiredAt: now });
        tx.set(fs().doc(`wsBlockKeys/${key}`), {
          level: p.level, kind: p.kind, topicId: p.topicId, type: p.type, activeCount: act.length - retire.length + 1, updatedAt: now,
        }, { merge: true });
        tx.set(made.ref, {
          block: made.block, status: 'active', reports: 0, createdAt: now, createdBy: me.uid, subtopic: made.subtopic,
          model: isMock() ? 'mock' : MODEL, promptVersion: promptVersionOf(p.type, p.kind), usage: made.usage, attempts: made.attempts,
        });
        pick = { id: made.ref.id, block: made.block, from: 'new' };
      } else {
        let v = act.find((x) => x.id === plan.version && !seenNow.includes(x.id));
        if (!v) {
          const again = decide({ active: act.map((x) => x.id), seen: seenNow });
          v = again.action === 'serve' ? act.find((x) => x.id === again.version) : null;
        }
        if (!v) throw new Error(`pool changed under ${key}`);
        pick = { id: v.id, block: v.block, from: 'pool' };
      }
      const next = blocks.map((b, i) => (i === index ? { key, version: pick.id, from: pick.from } : b));
      tx.update(ref, { blocks: next, swaps: swaps + 1, updatedAt: now, swapLock: FieldValue.delete() });
      tx.set(seenRef, { keys: { [key]: FieldValue.arrayUnion(old.version, pick.id) } }, { merge: true });
      tx.set(statsRef(), {
        swaps: FieldValue.increment(1), [made ? 'blocksGenerated' : 'blocksServed']: FieldValue.increment(1), updatedAt: now,
      }, { merge: true });
      return { index, key, version: pick.id, block: pick.block, swaps: swaps + 1 };
    });
  };

  // The swap on a sheet from the material: always a fresh block from the sheet's seed; no pool, no wsSeen.
  const runSource = async () => {
    const entry = await swapSourceBlock(sheet, index);
    const now = FieldValue.serverTimestamp();
    return fs().runTransaction(async (tx) => {
      const sNow = await tx.get(ref);
      if (!sNow.exists || (sNow.get('swaps') ?? 0) !== swaps || sNow.get('swapLock')?.id !== lockId) fail('failed-precondition', 'busy');
      const next = (sNow.get('blocks') ?? []).map((b, i) => (i === index ? entry : b));
      tx.update(ref, { blocks: next, swaps: swaps + 1, updatedAt: now, swapLock: FieldValue.delete() });
      tx.set(statsRef(), { swaps: FieldValue.increment(1), blocksSource: FieldValue.increment(1), updatedAt: now }, { merge: true });
      return { index, block: entry.block, swaps: swaps + 1 };
    });
  };
  const job = isSource ? runSource : run;

  try {
    return await (swapCost(swaps) ? withCredits(me.uid, 'regenerate', `${ref.id}:swap${swaps + 1}`, job) : free(job));
  } catch (e) {
    await release(); // a failed swap frees the sheet at once (a successful one cleared the lock in its transaction)
    throw e;
  }
}, AI);

// ---- report a problem (SPEC 6.4) ---------------------------------------------------------------------------

/**
 * { key, version, note? } → { reports, flagged }. One report per teacher and version (a second one updates
 * the note). At FLAG_AT different teachers the version leaves the rotation (status 'flagged') until an admin
 * looks at it (F8). Only for a version on one of the teacher's own sheets.
 */
export const wsReport = callable(async (req) => {
  const me = teacher(req);
  const d = req.data ?? {};
  const key = typeof d.key === 'string' ? d.key : '';
  const version = typeof d.version === 'string' ? d.version : '';
  const note = typeof d.note === 'string' ? d.note.replace(/\s+/g, ' ').trim() : '';
  if (!/^[a-z0-9_-]{5,200}$/.test(key) || !/^[A-Za-z0-9]{10,40}$/.test(version)) fail('invalid-argument', 'bad-request');
  if (note.length > REPORT_NOTE_MAX) fail('invalid-argument', 'too-long');
  const mine = await fs().collection('wsWorksheets').where('owner', '==', me.uid).get();
  if (!mine.docs.some((s) => (s.get('blocks') ?? []).some((b) => b.key === key && b.version === version))) fail('not-found', 'no-worksheet');
  await limit(`report_${me.uid}`, REPORT_LIMIT, 3600e3);

  const vRef = fs().doc(`wsBlockKeys/${key}/versions/${version}`);
  const rRef = fs().doc(`wsReports/${key}__${version}__${me.uid}`);
  const now = FieldValue.serverTimestamp();
  return fs().runTransaction(async (tx) => {
    const v = await tx.get(vRef);
    if (!v.exists) fail('not-found', 'no-worksheet');
    const r = await tx.get(rRef);
    const counted = r.exists && r.get('status') === 'open';
    const reports = (v.get('reports') ?? 0) + (counted ? 0 : 1);
    const flag = reports >= FLAG_AT && v.get('status') === 'active';
    tx.set(rRef, {
      blockKey: key, version, reporter: me.uid, note, status: 'open', ...(counted ? { updatedAt: now } : { createdAt: now }),
    }, { merge: true });
    if (!counted || flag) {
      tx.update(vRef, { reports, ...(flag ? { status: 'flagged', flaggedAt: now } : {}) });
      if (flag) tx.set(fs().doc(`wsBlockKeys/${key}`), { activeCount: FieldValue.increment(-1), updatedAt: now }, { merge: true });
    }
    return { reports, flagged: flag || v.get('status') === 'flagged' };
  });
});
