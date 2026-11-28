// Worksheet generation (SPEC 3 step 6, 6.2, 9): wsCreateWorksheet spends 1 credit, generates every block
// (prompt rules + 1-2 samples + the key's earlier sentences), checks each answer (schema, check(), no repeats)
// with one repair attempt, then saves the versions and the worksheet in one batch. Any failure gives the
// credit back. The pool decision (serve a stored version instead of generating) arrives in F3.
import { defineSecret } from 'firebase-functions/params';
import { callable, fail, fs, teacher, FieldValue, APP } from './common.js';
import { spendCredits, refundCredits, CreditError } from './credits.js';
import { generateJson, prompt, isMock, isBrokenMock, MODEL, ModelUnavailableError } from './llm.js';
import { samples } from './samples.js';
import { BLOCK_TYPES } from './engines/blocks/index.js';
import {
  checkRequest, blockKeyOf, modelSchema, pickSamples, sampleForPrompt, sentencesOf, stamp, checkGenerated,
  fill, avoidList, repairNote, mockBlock, usageOf, sumUsage, TEXT_FORMS, textFormLine,
} from './engines/generate.js';

const GEMINI_KEY = defineSecret('WS_GEMINI_API_KEY');
const AI = { secrets: [GEMINI_KEY], timeoutSeconds: 300, memory: '512MiB' };
const ATTEMPTS = 2;
const THINKING = 'medium';

/** Spend, run, refund on failure (the Potluck helper). fn returns the result. */
async function withCredits(uid, action, ref, fn) {
  let spend;
  try {
    spend = await spendCredits(fs(), { uid, app: APP, action, ref });
  } catch (e) {
    if (e instanceof CreditError) {
      if (e.code === 'insufficient') fail('failed-precondition', 'insufficient', { balance: e.balance, cost: e.cost });
      if (e.code === 'unknown_action') fail('failed-precondition', 'no-price');
    }
    throw e;
  }
  try {
    return { ...(await fn(spend)), cost: spend.cost, balanceAfter: spend.balanceAfter };
  } catch (e) {
    await refundCredits(fs(), spend.ledgerId).catch((err) => console.error('refund failed', spend.ledgerId, err));
    if (e instanceof ModelUnavailableError) { console.error('model unavailable', MODEL, e.message); fail('unavailable', 'model-unavailable'); }
    if (e?.httpErrorCode) throw e; // a refusal from fail()
    console.error('generation failed', action, e?.message);
    fail('internal', 'generation-failed');
  }
}

/** The prompt version of a block: every file that went into it. */
const promptVersionOf = (type, kind) =>
  ['system', 'block', `kind-${kind}`, type].map((id) => `${id}@${prompt(id).version}`).join('+');

/**
 * Sentences of the key's stored versions (all statuses: a retired version's sentences are still used up),
 * and the number the next mock version gets.
 */
async function earlierSentences(key) {
  const snap = await fs().collection(`wsBlockKeys/${key}/versions`).orderBy('createdAt').get();
  return { taken: snap.docs.flatMap((d) => sentencesOf(d.get('block'))), n: snap.size + 1 };
}

/**
 * Generates one checked block. `taken` = sentences the block must not repeat. Throws when both attempts fail.
 * Returns { block, usage, attempts }.
 */
export async function generateBlock(req, taken, mockN = 1) {
  const { type, kind, level, topic } = req;
  const chosen = pickSamples(samples(), req, 2);
  const system = prompt('system').template;
  const base = {
    level, kind, topic, type, typeLabel: BLOCK_TYPES[type].label,
    kindRules: prompt(`kind-${kind}`).template.trim(),
    typeRules: prompt(type).template.trim(),
    sampleCount: chosen.length,
    samples: chosen.map((b) => JSON.stringify(sampleForPrompt(b), null, 1)).join('\n\n'),
    avoid: avoidList(taken),
    textForm: req.textForm ?? '',
  };
  const usage = [];
  let errors = [];
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    const text = fill(prompt('block').template, { ...base, repair: errors.length ? repairNote(errors) : '' }).trim();
    const { data, usage: raw } = await generateJson({
      system, text, schema: modelSchema(type), thinking: THINKING,
      mock: () => (isBrokenMock() ? { instruction: 'Broken mock.', items: [] } : mockBlock(samples(), req, mockN)),
    });
    const u = usageOf(raw);
    usage.push(u);
    const block = stamp(data, req);
    ({ errors } = checkGenerated(block, taken));
    console.log('ws-model', JSON.stringify({
      step: 'block', type, kind, level, attempt, ok: !errors.length, errors: errors.slice(0, 5),
      model: isMock() ? 'mock' : MODEL, promptVersion: promptVersionOf(type, kind), usage: u,
    }));
    if (!errors.length) return { block, usage: sumUsage(usage), attempts: attempt };
  }
  throw new Error(`${type}: checks failed twice (${errors.slice(0, 3).join('; ')})`);
}

export const wsCreateWorksheet = callable(async (req) => {
  const me = teacher(req);
  const r = checkRequest(req.data);
  if (!r.ok) fail('invalid-argument', 'bad-request', { errors: r.errors });
  const v = r.value;
  const sheetRef = fs().collection('wsWorksheets').doc();

  return withCredits(me.uid, 'worksheet', sheetRef.id, async (spend) => {
    // Blocks of different keys run in parallel; two blocks of the same key run one after the other, so the
    // second one avoids the first one's sentences too.
    const chains = new Map();
    const offset = Math.floor(Math.random() * TEXT_FORMS.length);
    const results = v.blocks.map((type, i) => {
      const req = { ...v, type, textForm: textFormLine(v.blocks, i, offset) };
      const key = blockKeyOf(req);
      const prev = chains.get(key) ?? earlierSentences(key);
      const run = prev.then(async ({ taken, n }) => {
        const out = await generateBlock(req, taken, n);
        return { ...out, key, taken: [...taken, ...sentencesOf(out.block)], n: n + 1 };
      });
      chains.set(key, run);
      return run;
    });
    const done = await Promise.all(results);

    const batch = fs().batch();
    const now = FieldValue.serverTimestamp();
    const refs = done.map(({ key, block, usage, attempts }) => {
      const keyRef = fs().doc(`wsBlockKeys/${key}`);
      const vRef = keyRef.collection('versions').doc();
      batch.set(keyRef, {
        level: block.level, kind: block.kind, topicId: block.topicId, type: block.type,
        activeCount: FieldValue.increment(1), updatedAt: now,
      }, { merge: true });
      batch.set(vRef, {
        block, status: 'active', reports: 0, createdAt: now, createdBy: me.uid,
        model: isMock() ? 'mock' : MODEL, promptVersion: promptVersionOf(block.type, block.kind), usage, attempts,
      });
      return { key, version: vRef.id };
    });
    batch.set(sheetRef, {
      owner: me.uid, title: v.topic, level: v.level, kind: v.kind, topicId: v.topicId, topic: v.topic,
      blocks: refs, skin: 'hub', game: { mode: 'none' }, origin: 'pool', creditLedgerId: spend.ledgerId, createdAt: now,
    });
    await batch.commit();
    return { worksheetId: sheetRef.id, blocks: done.map((d, i) => ({ ...refs[i], block: d.block })) };
  });
}, AI);
