// Worksheet generation (SPEC 3 step 6, 5, 6.2, 9): wsCreateWorksheet spends 1 credit, decides for every block
// whether the pool serves a stored version or a new one is generated (engines/pool.js), makes the topic seed
// when a block needs generating and the topic has none at this level, generates and checks the new blocks
// (prompt rules + seed + 1-2 samples + the key's earlier sentences; one repair attempt), then saves in one
// transaction: new versions, retirements at the ceiling of 10, wsSeen, the day's stats and the worksheet.
// Any failure gives the credit back.
import { defineSecret } from 'firebase-functions/params';
import { callable, fail, fs, teacher, FieldValue, APP, statsRef } from './common.js';
import { spendCredits, refundCredits, CreditError } from './credits.js';
import { generateJson, prompt, isMock, isBrokenMock, MODEL, ModelUnavailableError } from './llm.js';
import { samples } from './samples.js';
import { usableTopic, ensureSeed } from './topics.js';
import { BLOCK_TYPES } from './engines/blocks/index.js';
import { decide, decideAll, retirees } from './engines/pool.js';
import { subtopicFor, seedLines, seedEntries } from './engines/topics.js';
import {
  checkRequest, blockKeyOf, modelSchema, pickSamples, sampleForPrompt, sentencesOf, stamp, checkGenerated,
  fill, avoidList, repairNote, mockBlock, usageOf, sumUsage, TEXT_FORMS, textFormLine,
} from './engines/generate.js';
import { checkLook } from './engines/worksheet.js';
import { createFromSource } from './source.js';

const GEMINI_KEY = defineSecret('WS_GEMINI_API_KEY');
const AI = { secrets: [GEMINI_KEY], timeoutSeconds: 300, memory: '512MiB' };
const ATTEMPTS = 2;
const THINKING = 'medium';

/** Spend, run, refund on failure (the Potluck helper). fn returns the result. */
export async function withCredits(uid, action, ref, fn) {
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
export const promptVersionOf = (type, kind, request = 'block') =>
  ['system', request, `kind-${kind}`, type].map((id) => `${id}@${prompt(id).version}`).join('+');

/**
 * Sentences of the key's stored versions (all statuses: a retired version's sentences are still used up),
 * and the number the next mock version gets.
 */
export async function earlierSentences(key) {
  const snap = await fs().collection(`wsBlockKeys/${key}/versions`).orderBy('createdAt').get();
  return { taken: snap.docs.flatMap((d) => sentencesOf(d.get('block'))), n: snap.size + 1 };
}

/**
 * Generates one checked block. `taken` = sentences the block must not repeat. Throws when both attempts fail.
 * req: { type, kind, level, topicId, topic (name), textForm, seed (prompt lines), points (seed entry count),
 *   request? ('block', or 'follow-up' with focus: the mistakes to practise, SPEC 8.5) }.
 * `extraCheck(block)` → more errors for the repair round (the copy check of the teacher's material, SPEC 5.5).
 * Returns { block, usage, attempts }.
 */
export async function generateBlock(req, taken, mockN = 1, extraCheck = null) {
  const { type, kind, level, topic } = req;
  const pool = await samples();
  const chosen = pickSamples(pool, req, 2);
  const system = prompt('system').template;
  const base = {
    level, kind, topic, type, typeLabel: BLOCK_TYPES[type].label,
    kindRules: prompt(`kind-${kind}`).template.trim(),
    typeRules: prompt(type).template.trim(),
    sampleCount: chosen.length,
    samples: chosen.map((b) => JSON.stringify(sampleForPrompt(b), null, 1)).join('\n\n'),
    avoid: avoidList(taken),
    textForm: req.textForm ?? '',
    seed: req.seed ?? '',
    focus: req.focus ?? '',
  };
  const request = req.request ?? 'block';
  const usage = [];
  let errors = [];
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    const text = fill(prompt(request).template, { ...base, repair: errors.length ? repairNote(errors) : '' }).trim();
    const { data, usage: raw } = await generateJson({
      system, text, schema: modelSchema(type, req.points), thinking: THINKING,
      mock: () => (isBrokenMock() ? { instruction: 'Broken mock.', items: [] } : mockBlock(pool, req, mockN)),
    });
    const u = usageOf(raw);
    usage.push(u);
    const block = stamp(data, req);
    ({ errors } = checkGenerated(block, taken, req.points));
    if (!errors.length && extraCheck) errors = extraCheck(block);
    console.log('ws-model', JSON.stringify({
      step: 'block', type, kind, level, attempt, ok: !errors.length, errors: errors.slice(0, 5),
      model: isMock() ? 'mock' : MODEL, promptVersion: promptVersionOf(type, kind, request), usage: u,
    }));
    if (!errors.length) return { block, usage: sumUsage(usage), attempts: attempt };
  }
  throw new Error(`${type}: checks failed twice (${errors.slice(0, 3).join('; ')})`);
}

export const activeQuery = (key) => fs().collection(`wsBlockKeys/${key}/versions`).where('status', '==', 'active');
export const ms = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : 0);

/** A new sheet has no image file yet: the browser uploads it after this call, then saves the look again. */
const noImageYet = (game) => (game?.reward?.kind === 'image' ? { ...game, reward: { ...game.reward, image: null } } : game);

/**
 * Progress for a streaming caller (SPEC 3 step 6): `{ ready: i }` when block i is done. It never says where a
 * block came from (SPEC 9). A lost stream (the page closed) does not stop the work.
 */
export const progress = (req, res) => (i) => {
  if (!req.acceptsStreaming) return;
  try { res.sendChunk({ ready: i }); } catch (e) { console.warn('progress chunk', e?.message); }
};

export const wsCreateWorksheet = callable(async (req, res) => {
  const me = teacher(req);
  const tell = progress(req, res);
  // A worksheet from the teacher's own material (SPEC 5.5): its own path, with the Hub pass and 2 credits.
  if (req.data?.sourceId !== undefined) return createFromSource(req, me, tell);
  const r = checkRequest(req.data);
  if (!r.ok) fail('invalid-argument', 'bad-request', { errors: r.errors });
  const v = r.value;
  const look = checkLook(req.data?.look ?? {});
  if (!look.ok) fail('invalid-argument', 'bad-request', { errors: look.errors });
  const topic = await usableTopic(v.topicId, me.uid, v);
  // A merged topic (SPEC 12) gives its target: the new sheet and its keys use the target's id.
  v.topicId = topic.id;
  const sheetRef = fs().collection('wsWorksheets').doc();
  const seenRef = fs().doc(`wsSeen/${me.uid}`);

  return withCredits(me.uid, 'worksheet', sheetRef.id, async (spend) => {
    // 1. The pool decision for every block (SPEC 5.1), a key's blocks in sheet order.
    const slots = v.blocks.map((type, i) => ({ i, type, key: blockKeyOf({ ...v, type }) }));
    const keys = [...new Set(slots.map((s) => s.key))];
    const seenKeys = (await seenRef.get()).get('keys') ?? {};
    const actives = new Map(await Promise.all(keys.map(async (k) => [k, (await activeQuery(k).get()).docs.map((d) => d.id)])));
    for (const k of keys) {
      const mine = slots.filter((s) => s.key === k);
      decideAll({ active: actives.get(k), seen: seenKeys[k] ?? [] }, mine.length).forEach((d, j) => { mine[j].plan = d; });
    }
    for (const s of slots) if (s.plan.action === 'serve') tell(s.i);

    // 2. Generate what the pool cannot serve. The seed is made once per topic and level, on first need.
    const toMake = slots.filter((s) => s.plan.action === 'generate');
    const seed = toMake.length ? await ensureSeed(topic, v.level) : null;
    const offset = Math.floor(Math.random() * TEXT_FORMS.length);
    const subOffset = Math.floor(Math.random() * 6);
    const chains = new Map();
    await Promise.all(toMake.map((s) => {
      const sub = subtopicFor(seed, v.kind, s.i, subOffset);
      const breq = { ...v, type: s.type, topic: topic.name, textForm: textFormLine(v.blocks, s.i, offset), seed: seedLines(v.kind, seed, sub), points: seedEntries(v.kind, seed).length };
      const run = (chains.get(s.key) ?? earlierSentences(s.key)).then(async ({ taken, n }) => {
        const out = await generateBlock(breq, taken, n);
        Object.assign(s, out, { subtopic: sub || null, ref: fs().collection(`wsBlockKeys/${s.key}/versions`).doc() });
        tell(s.i);
        return { taken: [...taken, ...sentencesOf(out.block)], n: n + 1 };
      });
      chains.set(s.key, run);
      return run;
    }));

    // 3. Save in one transaction: it reads the pool again, so two requests at once never go over 10 active.
    const now = FieldValue.serverTimestamp();
    const served = await fs().runTransaction(async (tx) => {
      const seenNow = (await tx.get(seenRef)).get('keys') ?? {};
      const state = new Map();
      for (const k of keys) {
        const docs = (await tx.get(activeQuery(k))).docs;
        state.set(k, docs.map((d) => ({ id: d.id, createdAt: ms(d.get('createdAt')), reports: d.get('reports') ?? 0, block: d.get('block') })));
      }
      // A planned version that left the pool meanwhile is swapped for another unseen one, if there is one.
      const out = new Map();
      for (const k of keys) {
        const act = state.get(k);
        const taken = new Set([...(seenNow[k] ?? [])]);
        for (const s of slots.filter((x) => x.key === k && x.plan.action === 'serve')) {
          let pick = act.find((x) => x.id === s.plan.version && !taken.has(x.id));
          if (!pick) {
            const d = decide({ active: act.map((x) => x.id), seen: [...taken] });
            pick = d.action === 'serve' ? act.find((x) => x.id === d.version) : null;
          }
          if (!pick) throw new Error(`pool changed under ${k}`);
          taken.add(pick.id);
          out.set(s.i, pick);
        }
      }
      for (const k of keys) {
        const made = slots.filter((s) => s.key === k && s.plan.action === 'generate');
        const act = state.get(k);
        const retire = retirees(act, made.length);
        for (const id of retire) tx.update(fs().doc(`wsBlockKeys/${k}/versions/${id}`), { status: 'retired', retiredAt: now });
        const [first] = slots.filter((s) => s.key === k);
        tx.set(fs().doc(`wsBlockKeys/${k}`), {
          level: v.level, kind: v.kind, topicId: v.topicId, type: first.type,
          activeCount: act.length - retire.length + made.length, updatedAt: now,
        }, { merge: true });
        for (const s of made) {
          tx.set(s.ref, {
            block: s.block, status: 'active', reports: 0, createdAt: now, createdBy: me.uid, subtopic: s.subtopic,
            model: isMock() ? 'mock' : MODEL, promptVersion: promptVersionOf(s.type, v.kind), usage: s.usage, attempts: s.attempts,
          });
        }
        const got = slots.filter((s) => s.key === k).map((s) => (s.plan.action === 'serve' ? out.get(s.i).id : s.ref.id));
        tx.set(seenRef, { keys: { [k]: FieldValue.arrayUnion(...got) } }, { merge: true });
      }
      const fromPool = out.size;
      tx.set(statsRef(), {
        sheets: FieldValue.increment(1), blocksServed: FieldValue.increment(fromPool),
        blocksGenerated: FieldValue.increment(slots.length - fromPool), updatedAt: now,
      }, { merge: true });
      tx.set(sheetRef, {
        owner: me.uid, title: topic.name, level: v.level, kind: v.kind, topicId: v.topicId, topic: topic.name,
        blocks: slots.map((s) => ({ key: s.key, version: s.plan.action === 'serve' ? out.get(s.i).id : s.ref.id, from: s.plan.action === 'serve' ? 'pool' : 'new' })),
        skin: look.value.skin, game: noImageYet(look.value.game), vault: look.value.vault, origin: 'pool', swaps: 0, editions: 0,
        creditLedgerId: spend.ledgerId, createdAt: now, updatedAt: now,
      });
      return out;
    });

    // The teacher never sees whether a block came from the pool (SPEC 9).
    return {
      worksheetId: sheetRef.id,
      blocks: slots.map((s) => (s.plan.action === 'serve'
        ? { key: s.key, version: served.get(s.i).id, block: served.get(s.i).block }
        : { key: s.key, version: s.ref.id, block: s.block })),
    };
  });
}, AI);
