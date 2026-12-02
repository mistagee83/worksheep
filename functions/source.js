// A worksheet from the teacher's own material (SPEC 5.5), with the Hub pass only.
// - wsReadSource: free (10 an hour), one model call with the uploaded images or PDF → kind, level, title, a topic
//   seed, and the material's sentences. The files go to the model and are dropped: never stored, never logged.
//   The sentences are kept only as fingerprints, in a 24-hour draft (wsSources) with the seed.
// - createFromSource (wsCreateWorksheet with sourceId): 2 credits, every block made fresh from the approved
//   seed (the 6.2 way), plus the copy check: no block sentence may be a sentence of the material.
// - swapSourceBlock (wsSwapBlock on such a sheet): a new block from the sheet's seed, with the same check.
import { createHash } from 'node:crypto';
import { defineSecret } from 'firebase-functions/params';
import { callable, fail, fs, teacher, limit, hubPass, FieldValue, statsRef } from './common.js';
import { generateJson, prompt, isMock, isBrokenMock, MODEL, ModelUnavailableError } from './llm.js';
import { withCredits, generateBlock, promptVersionOf } from './generate.js';
import { mockSeed, seedLines, seedEntries, subtopicFor } from './engines/topics.js';
import { sentencesOf, fill, usageOf, sumUsage, TEXT_FORMS, textFormLine } from './engines/generate.js';
import { checkLook } from './engines/worksheet.js';
import {
  checkFiles, readSchema, checkReadAnswer, checkSourceRequest, fingerprints, copyErrors, sourceTopicId, mockRead,
} from './engines/source.js';
import { KINDS } from './engines/blocks/common.js';

const GEMINI_KEY = defineSecret('WS_GEMINI_API_KEY');
const READ_LIMIT = 10; // per teacher per hour (SPEC 5.5)
const DRAFT_MS = 24 * 3600e3;
const ATTEMPTS = 2;

/** The fingerprint of a normalised sentence: 16 hex characters of its SHA-256. */
export const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const decode = (b64) => Buffer.from(b64, 'base64').toString('latin1');

// ---- wsReadSource ------------------------------------------------------------------------------------------

/**
 * { files: [{ mime, data (base64) }], kind? } → { sourceId, kind, level, title, seed }.
 * `kind`: read the material as this kind (the teacher's correction of the suggested one). Refusals:
 * 'hub-pass', file limits ('no-file', 'file-type', 'one-pdf', 'too-many-files', 'too-large', 'too-many-pages'),
 * 'rate-limit', 'not-a-lesson' (with the model's reason), 'read-failed', 'model-unavailable'.
 */
export const wsReadSource = callable(async (req) => {
  const me = teacher(req);
  if (!(await hubPass(me.uid))) fail('permission-denied', 'hub-pass');
  const d = req.data ?? {};
  const kind = d.kind == null ? null : d.kind;
  if (kind !== null && !KINDS.includes(kind)) fail('invalid-argument', 'bad-request');
  const f = checkFiles(d.files, decode);
  if (!f.ok) fail('invalid-argument', f.errors[0]);
  await limit(`source_${me.uid}`, READ_LIMIT, 3600e3);

  const p = prompt('source');
  const kindNote = kind ? `The teacher says this material is ${kind === 'grammar' ? 'a grammar point' : 'vocabulary'}: read it as "${kind}".` : '';
  const usage = [];
  let errors = [];
  let answer = null;
  try {
    for (let attempt = 1; attempt <= ATTEMPTS && !answer; attempt += 1) {
      const repair = errors.length ? `\nYour previous answer failed these checks. Answer again so that it passes them all:\n${errors.slice(0, 20).map((x) => `- ${x}`).join('\n')}` : '';
      const { data, usage: raw } = await generateJson({
        system: prompt('system').template, text: fill(p.template, { kindNote, repair }).trim(), files: f.value,
        schema: readSchema(kind), thinking: 'medium',
        mock: () => (isBrokenMock() ? { verdict: 'ok', reason: 'Broken mock.', kind: 'grammar', level: 'B1', title: 'Broken', pageSentences: [] } : mockRead(kind, mockSeed)),
      });
      const u = usageOf(raw);
      usage.push(u);
      const r = checkReadAnswer(data, hash, kind);
      errors = r.errors;
      // Only counts and the verdict go to the log: never the material or its sentences.
      console.log('ws-model', JSON.stringify({
        step: 'source', files: f.value.map((x) => x.mime), attempt, ok: r.ok, verdict: r.value.verdict, kind: r.value.kind ?? null,
        errors: errors.slice(0, 5).map((e) => e.replace(/".*"/, '"…"')), model: isMock() ? 'mock' : MODEL, usage: u,
      }));
      if (r.ok) answer = r.value;
    }
  } catch (e) {
    if (e instanceof ModelUnavailableError) { console.error('model unavailable', MODEL, e.message); fail('unavailable', 'model-unavailable'); }
    console.error('source read failed', e?.message);
    fail('internal', 'read-failed');
  }
  if (!answer) fail('internal', 'read-failed');
  if (answer.verdict === 'reject') fail('failed-precondition', 'not-a-lesson', { note: answer.reason });

  const ref = fs().collection('wsSources').doc();
  await ref.set({
    owner: me.uid, kind: answer.kind, level: answer.level, title: answer.title, seed: answer.seed,
    sentenceHashes: fingerprints(answer.pageSentences, hash),
    model: isMock() ? 'mock' : MODEL, promptVersion: `source@${p.version}`, usage: sumUsage(usage),
    createdAt: FieldValue.serverTimestamp(), deleteAt: new Date(Date.now() + DRAFT_MS),
  });
  await statsRef().set({ sourceReads: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return { sourceId: ref.id, kind: answer.kind, level: answer.level, title: answer.title, seed: answer.seed };
}, { secrets: [GEMINI_KEY], timeoutSeconds: 180, memory: '1GiB' });

// ---- the worksheet (wsCreateWorksheet with sourceId) ------------------------------------------------------------

/** The caller's live draft: its data. Refuses with 'no-source' (gone, expired or another teacher's). */
async function ownDraft(id, uid) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(id)) fail('invalid-argument', 'bad-request');
  const snap = await fs().doc(`wsSources/${id}`).get();
  const s = snap.data();
  const end = s?.deleteAt?.toMillis ? s.deleteAt.toMillis() : 0;
  if (!s || s.owner !== uid || end < Date.now()) fail('not-found', 'no-source');
  return s;
}

/**
 * Makes blocks of the given types from a seed of the teacher's material: the 6.2 way (prompt, samples, check,
 * one repair round), plus the copy check. Blocks of the same type one after the other (no repeats between
 * them); `taken`: sentences the blocks must not repeat. Returns [{ block, usage, attempts }].
 */
export function sourceBlocks({ kind, level, title, seed, hashes, types, taken = [], indexes = null, allTypes = types, request = 'block', focus = '', onReady = () => {} }) {
  const offset = Math.floor(Math.random() * TEXT_FORMS.length);
  const subOffset = Math.floor(Math.random() * 6);
  const tag = Date.now().toString(36);
  const check = (block) => copyErrors(block, hashes, hash);
  const chains = new Map();
  const start = { taken };
  return Promise.all(types.map((type, j) => {
    const i = indexes ? indexes[j] : j;
    const breq = {
      level, kind, topicId: sourceTopicId(kind), type, topic: title, request, focus,
      textForm: textFormLine(allTypes, i, offset), seed: seedLines(kind, seed, subtopicFor(seed, kind, i, subOffset)), points: seedEntries(kind, seed).length,
    };
    const run = (chains.get(type) ?? Promise.resolve(start)).then(async ({ taken: t }) => {
      const out = await generateBlock(breq, t, `S${tag}-${i + 1}`, check);
      onReady(i);
      return { taken: [...t, ...sentencesOf(out.block)], out };
    });
    chains.set(type, run);
    return run.then((x) => x.out);
  }));
}

/** A stored block of such a sheet (inline, like a follow-up's, SPEC 8.5); `id` tells the preview it changed. */
export const sourceEntry = (m, type, kind, from = 'source', request = 'block') => ({
  id: fs().collection('wsWorksheets').doc().id, block: m.block, from, model: isMock() ? 'mock' : MODEL,
  promptVersion: promptVersionOf(type, kind, request), usage: m.usage, attempts: m.attempts,
});

/** wsCreateWorksheet with a sourceId (SPEC 5.5). Returns { worksheetId, blocks, cost, balanceAfter }. */
export async function createFromSource(req, me, tell = () => {}) {
  if (!(await hubPass(me.uid))) fail('permission-denied', 'hub-pass');
  const d = req.data ?? {};
  const draft = await ownDraft(d.sourceId, me.uid);
  const hashes = draft.sentenceHashes ?? [];
  const r = checkSourceRequest(d, draft.kind, { hashes, hash });
  if (!r.ok) fail('invalid-argument', r.errors.some((e) => e.startsWith('seed')) ? 'bad-seed' : 'bad-request', { errors: r.errors.slice(0, 20) });
  const look = checkLook(d.look ?? {});
  if (!look.ok) fail('invalid-argument', 'bad-request', { errors: look.errors });
  const v = r.value;
  const kind = draft.kind;
  const sheetRef = fs().collection('wsWorksheets').doc();

  return withCredits(me.uid, 'source', sheetRef.id, async (spend) => {
    const made = await sourceBlocks({ kind, level: v.level, title: v.title, seed: v.seed, hashes, types: v.blocks, onReady: tell });
    const now = FieldValue.serverTimestamp();
    const game = look.value.game?.reward?.kind === 'image' ? { ...look.value.game, reward: { ...look.value.game.reward, image: null } } : look.value.game;
    const batch = fs().batch();
    batch.set(sheetRef, {
      owner: me.uid, title: v.title, level: v.level, kind, topicId: null, topic: v.title,
      seed: v.seed, sourceHashes: hashes,
      blocks: made.map((m, i) => sourceEntry(m, v.blocks[i], kind)),
      skin: look.value.skin, game, vault: look.value.vault, origin: 'source',
      swaps: 0, editions: 0, creditLedgerId: spend.ledgerId, createdAt: now, updatedAt: now,
    });
    batch.set(statsRef(), { sourceSheets: FieldValue.increment(1), blocksSource: FieldValue.increment(made.length), updatedAt: now }, { merge: true });
    await batch.commit();
    return { worksheetId: sheetRef.id, blocks: made.map((m) => ({ block: m.block })) };
  });
}

/** One new block for place `index` of a sheet from the material (the swap, SPEC 5.5, 3.2). */
export async function swapSourceBlock(sheet, index) {
  const blocks = sheet.blocks ?? [];
  const types = blocks.map((b) => b.block?.type);
  const taken = blocks.flatMap((b) => (b.block ? sentencesOf(b.block) : []));
  const [m] = await sourceBlocks({
    kind: sheet.kind, level: sheet.level, title: sheet.topic ?? sheet.title, seed: sheet.seed, hashes: sheet.sourceHashes ?? [],
    types: [types[index]], indexes: [index], allTypes: types, taken,
  });
  return sourceEntry(m, types[index], sheet.kind);
}
