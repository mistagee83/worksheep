// Mistake analysis and follow-up worksheets (SPEC 8.4, 8.5). Both run only for the teacher, never while a
// student works (SPEC 2.2), and both spend their credit first and give it back on any failure (SPEC 9).
// - wsAnalyze: 1 credit, the wrong answers of the students' first tries → 1-6 patterns with the students, real
//   examples and a teaching tip, stored under the edition (wsEditions/{id}/analysis/{a}). Nicknames never go to
//   the model (engines/analysis.js). A new analysis is a new document; the earlier ones stay (14/2).
// - wsFollowUp: 1 credit, a new worksheet of the teacher's own (origin 'follow-up', not in the pool, no version
//   rules) whose blocks practise the chosen patterns; every block goes through the same checks as a pool block.
import { defineSecret } from 'firebase-functions/params';
import { callable, fail, fs, teacher, FieldValue, statsRef, hubPass } from './common.js';
import { generateJson, prompt, isMock, isBrokenMock, MODEL } from './llm.js';
import { withCredits, generateBlock, promptVersionOf, blockRequest } from './generate.js';
import { ensureSeed } from './topics.js';
import { sourceBlocks } from './source.js';
import { ownEdition, blocksOf } from './editions.js';
import { sentencesOf, fill, usageOf, sumUsage, TEXT_FORMS, slotsOf } from './engines/generate.js';
import { checkTitle } from './engines/worksheet.js';
import {
  ANALYSIS_MIN, seedList, seedCount, seedNames, mistakeData, mistakeLines, analysisSchema, checkAnalysis, buildAnalysis, mockAnalysis, checkFollowUp, focusLines, followUpTitle,
} from './engines/analysis.js';

const GEMINI_KEY = defineSecret('WS_GEMINI_API_KEY');
const AI = { secrets: [GEMINI_KEY], timeoutSeconds: 300, memory: '512MiB' };
const ATTEMPTS = 2;
const idOk = (id) => typeof id === 'string' && /^[A-Za-z0-9]{10,40}$/.test(id);

/** The edition's worksheet and its topic (with ref, for the seed). The topic may be missing (an old sheet). */
async function sheetAndTopic(e) {
  const sheet = (await fs().doc(`wsWorksheets/${e.worksheetId}`).get()).data();
  if (!sheet) fail('not-found', 'no-worksheet');
  return { sheet, topic: await topicDoc(sheet.topicId) };
}

/** A topic with its ref (for the seed), or null. */
async function topicDoc(id) {
  const snap = id ? await fs().doc(`wsTopics/${id}`).get() : null;
  return snap?.exists ? { id: snap.id, ref: snap.ref, ...snap.data() } : null;
}

/**
 * The seed of a sheet: its own (a sheet from the teacher's material and its follow-ups, SPEC 5.5), or the topic
 * seed at the sheet's level (made once, free, SPEC 5.4); null when there is none to be had.
 */
async function seedOf(sheet, topic, need) {
  if (sheet.seed) return sheet.seed;
  // A mixed sheet (SPEC 5.6): both seeds, { grammar, vocab }.
  if (sheet.kind === 'mixed') {
    const ctx = await topicDoc(sheet.contextTopicId);
    const [grammar, vocab] = await Promise.all([seedOf({ ...sheet, kind: 'grammar' }, topic, need), seedOf({ ...sheet, kind: 'vocab' }, ctx, need)]);
    return grammar || vocab ? { grammar, vocab } : null;
  }
  const level = sheet.level;
  if (!topic) {
    if (need) fail('failed-precondition', 'topic-unavailable');
    return null;
  }
  try {
    return await ensureSeed(topic, level);
  } catch (e) {
    if (need) throw e;
    console.error('analysis without seed', topic.id, level, e?.message);
    return null;
  }
}

// ---- wsAnalyze (SPEC 8.4) ----------------------------------------------------------------------------------

/**
 * { editionId } → { analysisId, cost, balanceAfter }. At least ANALYSIS_MIN finished first tries (14/3) and at
 * least one wrong answer, both checked before the credit is spent.
 */
export const wsAnalyze = callable(async (req) => {
  const me = teacher(req);
  // The mistake analysis (and the follow-up built on it) comes with the Hub pass (SPEC 9, 14/11).
  if (!(await hubPass(me.uid))) fail('permission-denied', 'hub-pass');
  const { ref, data: e } = await ownEdition(req.data?.editionId, me.uid);
  const attempts = (await ref.collection('attempts').get()).docs.map((x) => x.data());
  const blocks = await blocksOf(e);
  const data = mistakeData(blocks, attempts);
  if (data.finished < ANALYSIS_MIN) fail('failed-precondition', 'too-few', { finished: data.finished, min: ANALYSIS_MIN });
  if (!data.groups.length) fail('failed-precondition', 'no-mistakes');
  const { sheet, topic } = await sheetAndTopic(e);
  const aRef = ref.collection('analysis').doc();

  return withCredits(me.uid, 'analysis', `${ref.id}:${aRef.id}`, async (spend) => {
    const seed = await seedOf(sheet, topic, false);
    const points = seedCount(sheet.kind, seed);
    const p = prompt('analysis');
    const mixed = sheet.kind === 'mixed';
    const base = {
      level: sheet.level, students: data.tries, finished: data.finished,
      kind: mixed ? 'grammar and vocabulary (the grammar blocks use the words of the vocabulary topic)' : sheet.kind,
      topic: mixed ? `${sheet.topic} (grammar) and ${sheet.contextTopic} (vocabulary)` : sheet.topic ?? topic?.name ?? '',
      seed: seedList(sheet.kind, seed),
      mistakes: mistakeLines(blocks, data),
    };
    const usage = [];
    let errors = [];
    let answer = null;
    for (let attempt = 1; attempt <= ATTEMPTS && !answer; attempt += 1) {
      const repair = errors.length ? `Your previous answer failed these checks. Answer again so that it passes them all:\n${errors.slice(0, 20).map((x) => `- ${x}`).join('\n')}` : '';
      const { data: out, usage: raw } = await generateJson({
        system: prompt('system-analysis').template, text: fill(p.template, { ...base, repair }).trim(),
        schema: analysisSchema(points), thinking: 'medium',
        mock: () => (isBrokenMock() ? { patterns: [] } : mockAnalysis(data, points)),
      });
      const u = usageOf(raw);
      usage.push(u);
      ({ errors } = checkAnalysis(out, data, points));
      console.log('ws-model', JSON.stringify({ step: 'analysis', edition: ref.id, groups: data.groups.length, attempt, ok: !errors.length, errors: errors.slice(0, 5), model: isMock() ? 'mock' : MODEL, usage: u }));
      if (!errors.length) answer = out;
    }
    if (!answer) throw new Error(`analysis ${ref.id}: checks failed twice (${errors.slice(0, 3).join('; ')})`);

    const now = FieldValue.serverTimestamp();
    const batch = fs().batch();
    batch.set(aRef, {
      patterns: buildAnalysis(answer, data), tries: data.tries, finished: data.finished, groups: data.groups.length,
      createdAt: now, createdBy: me.uid, model: isMock() ? 'mock' : MODEL,
      promptVersion: `system-analysis@${prompt('system-analysis').version}+analysis@${p.version}`, usage: sumUsage(usage), creditLedgerId: spend.ledgerId,
    });
    batch.update(ref, { analyses: FieldValue.increment(1), lastAnalysisAt: now, updatedAt: now });
    batch.set(statsRef(), { analyses: FieldValue.increment(1), updatedAt: now }, { merge: true });
    await batch.commit();
    return { analysisId: aRef.id };
  });
}, AI);

// ---- wsFollowUp (SPEC 8.5) ---------------------------------------------------------------------------------

/**
 * { editionId, analysisId, patterns: [index], blocks: [type] } → { worksheetId, blocks, cost, balanceAfter }.
 * The new sheet has the original's level, kind, topic and look; its blocks are its own (not in the pool), so
 * they cannot be swapped or reported (eldőlt 2026-11-28). They do not repeat the first sheet's sentences.
 */
export const wsFollowUp = callable(async (req) => {
  const me = teacher(req);
  if (!(await hubPass(me.uid))) fail('permission-denied', 'hub-pass');
  const d = req.data ?? {};
  const { ref, data: e } = await ownEdition(d.editionId, me.uid);
  if (!idOk(d.analysisId)) fail('invalid-argument', 'bad-request');
  const analysis = (await ref.collection('analysis').doc(d.analysisId).get()).data();
  if (!analysis) fail('not-found', 'no-analysis');
  const { sheet, topic } = await sheetAndTopic(e);
  const mixed = sheet.kind === 'mixed';
  const r = checkFollowUp(d, (analysis.patterns ?? []).length, mixed);
  if (!r.ok) fail('invalid-argument', 'bad-request', { errors: r.errors });
  const chosen = r.value.patterns.map((i) => analysis.patterns[i]);
  const types = r.value.blocks;
  const first = await blocksOf(e);
  const sheetRef = fs().collection('wsWorksheets').doc();

  return withCredits(me.uid, 'follow-up', sheetRef.id, async (spend) => {
    const seed = await seedOf(sheet, topic, true);
    // A mixed sheet's follow-up is mixed and keeps both topics (SPEC 5.6); each block has its own kind.
    const ctx = mixed ? await topicDoc(sheet.contextTopicId) : null;
    const slots = slotsOf({ level: sheet.level, kind: sheet.kind, topicId: sheet.topicId, contextTopicId: sheet.contextTopicId ?? null, blocks: types, kinds: r.value.kinds });
    const focus = focusLines(chosen, mixed ? seedNames('mixed', seed) : null);
    // A follow-up of a sheet from the teacher's material: its seed and the copy check go with it (SPEC 5.5).
    const own = sheet.seed ? { seed: sheet.seed, sourceHashes: sheet.sourceHashes ?? [] } : {};
    const offset = Math.floor(Math.random() * TEXT_FORMS.length);
    const subOffset = Math.floor(Math.random() * 6);
    const tag = Date.now().toString(36);
    // Blocks of the same type one after the other (no repeats between them), different types at once.
    const chains = new Map();
    const start = { taken: first.flatMap(sentencesOf) };
    const made = sheet.seed ? await sourceBlocks({
      kind: sheet.kind, level: sheet.level, title: sheet.topic ?? sheet.title, seed: sheet.seed, hashes: own.sourceHashes,
      types, taken: start.taken, request: 'follow-up', focus,
    }) : await Promise.all(slots.map((s) => {
      const breq = {
        ...blockRequest(s, {
          level: sheet.level, topic: mixed && s.kind === 'vocab' ? ctx : topic, seed: mixed ? seed[s.kind] : seed, types, offset, subOffset,
          ...(s.contextTopicId ? { ctx, ctxSeed: seed.vocab } : {}),
        }),
        request: 'follow-up', focus,
      };
      const chain = `${s.kind}:${s.type}`;
      const run = (chains.get(chain) ?? Promise.resolve(start)).then(async ({ taken }) => {
        const out = await generateBlock(breq, taken, `F${tag}-${s.i + 1}`);
        return { taken: [...taken, ...sentencesOf(out.block)], out };
      });
      chains.set(chain, run);
      return run.then((x) => x.out);
    }));

    const now = FieldValue.serverTimestamp();
    const title = checkTitle(followUpTitle(sheet.title)).value;
    const batch = fs().batch();
    batch.set(sheetRef, {
      owner: me.uid, title, level: sheet.level, kind: sheet.kind, topicId: sheet.topicId, topic: sheet.topic,
      ...(mixed ? { contextTopicId: sheet.contextTopicId, contextTopic: sheet.contextTopic } : {}),
      blocks: made.map((m, i) => ({
        block: m.block, from: 'follow-up', model: isMock() ? 'mock' : MODEL,
        promptVersion: promptVersionOf(types[i], m.block.kind, 'follow-up'), usage: m.usage, attempts: m.attempts,
      })),
      ...own, skin: sheet.skin ?? 'hub', game: sheet.game ?? null, vault: sheet.vault === true, origin: 'follow-up',
      source: { worksheetId: e.worksheetId, editionId: ref.id, analysisId: d.analysisId, patterns: chosen.map((p) => p.name) },
      swaps: 0, editions: 0, creditLedgerId: spend.ledgerId, createdAt: now, updatedAt: now,
    });
    batch.set(statsRef(), { followUps: FieldValue.increment(1), blocksFollowUp: FieldValue.increment(made.length), updatedAt: now }, { merge: true });
    await batch.commit();
    return { worksheetId: sheetRef.id, blocks: made.map((m) => ({ block: m.block })) };
  });
}, AI);
