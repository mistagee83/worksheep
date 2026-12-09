// Generation logic that needs no Firebase and no network (SPEC 6.2): the schema the model gets, sample
// choice (the RAG step), prompt pieces, the checks after the call (schema + check() + no repeats), the
// mock answer for the emulator, and token usage / cost. The functions (functions/generate.js) wire it up.
import { BLOCK_TYPES, TYPE_IDS, checkBlock } from './blocks/index.js';
import { LEVELS, KINDS, normalize, TEXT_GAP } from './blocks/common.js';
import { TOPIC_ID } from './topics.js';

/** Blocks on one worksheet (SPEC 3, step 4). */
export const SHEET_BLOCKS = Object.freeze([3, 6]);
/** Fields the function sets; the model never fills them (SPEC 4.2). */
export const FUNCTION_FIELDS = Object.freeze(['type', 'level', 'kind', 'topicId']);

// ---- request ------------------------------------------------------------------------------------------

/** Kinds of a worksheet (SPEC 3 step 2): one kind, or mixed (grammar in the vocabulary topic, SPEC 5.6). */
export const SHEET_KINDS = Object.freeze([...KINDS, 'mixed']);

/**
 * The block key: level + kind + topic + type (SPEC 1, "Fogalmak"). A mixed sheet's grammar block adds its
 * context topic, the vocabulary topic (SPEC 5.6): its own pool, never mixed with plain grammar blocks.
 * Topic ids have no underscore, so the parts split back (keyParts). Safe as a Firestore document id.
 */
export const blockKeyOf = ({ level, kind, topicId, type, contextTopicId = null }) =>
  `${level}_${kind}_${topicId}_${type}${contextTopicId ? `_${contextTopicId}` : ''}`.toLowerCase();

/** level_kind_topicId_type[_contextTopicId] → its parts (contextTopicId: null on a plain key). */
export function keyParts(key) {
  const [level, kind, topicId, type, contextTopicId] = String(key).split('_');
  return { level: level?.toUpperCase(), kind, topicId, type, contextTopicId: contextTopicId ?? null };
}

const topicOk = (id, kind) => TOPIC_ID.test(id) && id.length <= 80 && id.startsWith(`${kind}-`);

/**
 * Checks a worksheet request: { level, kind, topicId, blocks: [type, …] }. The topic is a catalogue id
 * (wsTopics, SPEC 5.2); the function then checks that it exists and fits the level.
 * A mixed sheet (SPEC 5.6): kind 'mixed', topicId the grammar topic, contextTopicId the vocabulary topic, and
 * blocks [{ type, kind: 'grammar' | 'vocab' }, …] with at least one of each kind.
 * value: { level, kind, topicId, contextTopicId (null unless mixed), blocks: [type], kinds: [kind of each block] }.
 */
export function checkRequest(input) {
  const errors = [];
  const v = input && typeof input === 'object' ? input : {};
  const mixed = v.kind === 'mixed';
  if (!LEVELS.includes(v.level)) errors.push(`level: not one of ${LEVELS.join(', ')}`);
  if (!SHEET_KINDS.includes(v.kind)) errors.push(`kind: not one of ${SHEET_KINDS.join(', ')}`);
  const topicId = typeof v.topicId === 'string' ? v.topicId : '';
  if (!TOPIC_ID.test(topicId) || topicId.length > 80) errors.push('topicId: not a topic id');
  else if (SHEET_KINDS.includes(v.kind) && !topicOk(topicId, mixed ? 'grammar' : v.kind)) errors.push('topicId: not a topic of this kind');
  const contextTopicId = mixed ? (typeof v.contextTopicId === 'string' ? v.contextTopicId : '') : null;
  if (mixed && !topicOk(contextTopicId, 'vocab')) errors.push('contextTopicId: not a vocabulary topic id');
  const list = Array.isArray(v.blocks) ? v.blocks : [];
  if (list.length < SHEET_BLOCKS[0] || list.length > SHEET_BLOCKS[1]) errors.push(`blocks: ${SHEET_BLOCKS[0]}-${SHEET_BLOCKS[1]} block types`);
  const blocks = [];
  const kinds = [];
  list.forEach((b, i) => {
    const type = mixed ? b?.type : b;
    const kind = mixed ? b?.kind : v.kind;
    if (!TYPE_IDS.includes(type)) errors.push(`blocks[${i}]: not one of ${TYPE_IDS.join(', ')}`);
    if (mixed && !KINDS.includes(kind)) errors.push(`blocks[${i}].kind: not one of ${KINDS.join(', ')}`);
    blocks.push(type);
    kinds.push(kind);
  });
  if (mixed && list.length && !KINDS.every((k) => kinds.includes(k))) errors.push('blocks: a mixed sheet needs a grammar block and a vocabulary block');
  return { ok: errors.length === 0, errors, value: { level: v.level, kind: v.kind, topicId, contextTopicId, blocks, kinds } };
}

/**
 * The blocks of a checked request (or a sheet) with their own kind, topic and key (SPEC 5.6). On a mixed
 * sheet a vocabulary block is a plain vocab block of the vocabulary topic; a grammar block has the grammar
 * topic and the vocabulary topic as its context. Returns [{ i, type, kind, topicId, contextTopicId, key }].
 */
export function slotsOf(v) {
  const mixed = v.kind === 'mixed';
  return v.blocks.map((type, i) => {
    const kind = mixed ? v.kinds[i] : v.kind;
    const topicId = mixed && kind === 'vocab' ? v.contextTopicId : v.topicId;
    const contextTopicId = mixed && kind === 'grammar' ? v.contextTopicId : null;
    return { i, type, kind, topicId, contextTopicId, key: blockKeyOf({ level: v.level, kind, topicId, type, contextTopicId }) };
  });
}

// ---- schema for the model ------------------------------------------------------------------------------

/**
 * A block type's SCHEMA without the fields the function sets. With `points` (the number of seed entries) every
 * item and the example must name the entries it tests (SPEC 7.2), numbered 1..points.
 */
export function modelSchema(type, points = 0) {
  const s = BLOCK_TYPES[type].module.SCHEMA;
  const properties = Object.fromEntries(Object.entries(s.properties).filter(([k]) => !FUNCTION_FIELDS.includes(k)));
  if (points) {
    const linked = (item) => ({
      ...item,
      properties: { ...item.properties, points: { ...item.properties.points, items: { ...item.properties.points.items, maximum: points } } },
      required: [...item.required, 'points'],
    });
    properties.items = { ...properties.items, items: linked(properties.items.items) };
    if (properties.example) properties.example = { ...linked(properties.example), description: properties.example.description };
  }
  return { ...s, properties, required: s.required.filter((k) => !FUNCTION_FIELDS.includes(k)) };
}

const BOUNDS = ['maxLength', 'minItems', 'maxItems', 'minimum', 'maximum'];
/**
 * Our schema as the Interactions API takes it (the Potluck shape): the bounds move into the description
 * as plain words; check() enforces them after the call.
 */
export function toModelSchema(s) {
  if (Array.isArray(s)) return s.map(toModelSchema);
  if (!s || typeof s !== 'object') return s;
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (BOUNDS.includes(k)) continue;
    out[k] = k === 'properties' ? Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, toModelSchema(pv)])) : toModelSchema(v);
  }
  const hints = [];
  if (s.maxLength) hints.push(`at most ${s.maxLength} characters`);
  if (s.minItems !== undefined || s.maxItems !== undefined) {
    hints.push(s.minItems === s.maxItems ? `exactly ${s.minItems} items` : `${s.minItems ?? 0}-${s.maxItems ?? 'any'} items`);
  }
  if (s.minimum !== undefined || s.maximum !== undefined) hints.push(`from ${s.minimum ?? '-'} to ${s.maximum ?? '-'}`);
  if (hints.length) out.description = [s.description, hints.join(', ')].filter(Boolean).join('; ');
  return out;
}

// ---- samples (RAG) ---------------------------------------------------------------------------------------

const levelGap = (a, b) => Math.abs(LEVELS.indexOf(a) - LEVELS.indexOf(b));

/**
 * The 1-2 samples that fit best (SPEC 6): same type only; the same kind first, then the closer level.
 * `samples` is a list of blocks. Returns at most `n` blocks.
 */
export function pickSamples(samples, { type, kind, level }, n = 2) {
  return samples
    .filter((b) => b.type === type)
    .map((b, i) => ({ b, i, rank: (b.kind === kind ? 0 : 10) + levelGap(b.level, level) }))
    .sort((x, y) => x.rank - y.rank || x.i - y.i)
    .slice(0, n)
    .map((x) => x.b);
}

/** All blocks of the sample sheets (samples/*.json: { blocks: [] }). */
export const sampleBlocks = (sheets) => sheets.flatMap((s) => s.blocks ?? []);

/** A sample as the model sees it: only the fields it fills. */
export function sampleForPrompt(block) {
  const out = { ...block };
  for (const k of FUNCTION_FIELDS) delete out[k];
  return out;
}

// ---- sentences (no repeats across versions) -------------------------------------------------------------

/** Splits running text into sentences, with the gap marks replaced so a sentence reads the same way each time. */
const textSentences = (text) =>
  text.replace(TEXT_GAP, '_').split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 3);

/** The sentences of a block, the unit for "do not repeat" across the versions of a key (SPEC 6.2). */
export function sentencesOf(block) {
  switch (block.type) {
    case 'mcq': case 'word-form': case 'open-gap': return block.items.map((i) => i.prompt);
    case 'error-hunt': return block.items.map((i) => i.sentence);
    case 'match': return block.items.map((i) => i.left);
    case 'text-gap': case 'chips': return textSentences(block.text);
    default: return [];
  }
}

/**
 * An accepted list without answers that are the same after normalize() ("whose" / "Whose"): the first one
 * stays, so the key shows what the model put first. Anything that is not a list of strings is left as it is.
 */
export function dedupeAccepted(list) {
  if (!Array.isArray(list) || !list.every((x) => typeof x === 'string')) return list;
  const seen = new Set();
  return list.filter((x) => { const n = normalize(x); if (seen.has(n)) return false; seen.add(n); return true; });
}

/**
 * A block with the function's fields set; the model's own values for them are dropped. Repeated accepted
 * answers are dropped too: a learner's answer is normalised the same way, so they change nothing.
 */
export function stamp(data, { type, level, kind, topicId }) {
  const out = { type, level, kind, topicId };
  for (const [k, v] of Object.entries(data ?? {})) if (!FUNCTION_FIELDS.includes(k)) out[k] = v;
  const tidy = (item) => (item && typeof item === 'object' && 'accepted' in item ? { ...item, accepted: dedupeAccepted(item.accepted) } : item);
  if (Array.isArray(out.items)) out.items = out.items.map(tidy);
  if (out.example) out.example = tidy(out.example);
  return out;
}

/** The vault links of a block (SPEC 7.2): every item and the example name 1-2 different entries of 1..n. */
export function checkPoints(block, n) {
  const errors = [];
  const each = [...(block.items ?? []).map((it, i) => [`items[${i}]`, it]), ...(block.example ? [['example', block.example]] : [])];
  for (const [path, it] of each) {
    const p = it?.points;
    if (!Array.isArray(p) || p.length < 1 || p.length > 2) { errors.push(`${path}.points: 1-2 numbers`); continue; }
    if (p.some((x) => !Number.isInteger(x) || x < 1 || x > n)) errors.push(`${path}.points: numbers from 1 to ${n} (the seed list)`);
    else if (new Set(p).size !== p.length) errors.push(`${path}.points: the same number twice`);
  }
  return errors;
}

/**
 * The checks after a call (SPEC 6.2 step 3): schema + the type's check(), no sentence that an earlier
 * version of the key already has, and with `points` (the seed's entry count) the vault links.
 * Returns { ok, errors: ['path: message'] }.
 */
export function checkGenerated(block, previousSentences = [], points = 0) {
  const r = checkBlock(block);
  const errors = r.errors.map((e) => `${e.path}: ${e.message}`);
  if (points) errors.push(...checkPoints(block, points));
  if (r.ok) {
    const before = new Set(previousSentences.map(normalize));
    for (const s of sentencesOf(block)) if (before.has(normalize(s))) errors.push(`repeats an earlier sentence: "${s}"`);
  }
  return { ok: errors.length === 0, errors };
}

// ---- prompt pieces ------------------------------------------------------------------------------------------

/** Fills {{name}} placeholders; an unknown name stays as it is (easy to spot in a test). */
export const fill = (template, vars) => template.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

/** A prompt file: first line "version: <n>", then the template. */
export function parsePrompt(raw) {
  const text = String(raw).replace(/\r\n/g, '\n');
  const m = text.match(/^version: (\S+)\n/);
  return { version: m ? m[1] : '0', template: m ? text.slice(m[0].length) : text };
}

/** Kinds of running text; text blocks on one sheet get different ones so their texts do not look alike. */
export const TEXT_FORMS = Object.freeze([
  'a short story told in the past', 'an email or a message to a friend', 'a blog post', 'a short news or magazine article',
  'a description of a place or a person', 'an informal account of someone\'s day or week',
]);
const TEXT_TYPES = ['text-gap', 'chips'];

/**
 * The text-form line of the prompt for the block at `index` on a sheet of `types` (empty for sentence types).
 * The n-th text block of the sheet gets form n, starting from `offset` (a different start per request).
 */
export function textFormLine(types, index, offset = 0) {
  if (!TEXT_TYPES.includes(types[index])) return '';
  const nth = types.slice(0, index).filter((t) => TEXT_TYPES.includes(t)).length;
  return `- Text form: ${TEXT_FORMS[(offset + nth) % TEXT_FORMS.length]}; choose a situation of its own within the topic.`;
}

/** The "do not repeat" list for the prompt: at most `max` sentences, newest first. */
export function avoidList(sentences, max = 60) {
  const list = sentences.slice(-max).reverse();
  return list.length ? list.map((s) => `- ${s}`).join('\n') : '(none yet)';
}

/** The repair note for the second attempt: what failed, so the model can fix it. */
export const repairNote = (errors) =>
  `Your previous answer for this block failed these checks. Write a new block that passes them all:\n${errors.slice(0, 20).map((e) => `- ${e}`).join('\n')}`;

// ---- mock (emulator) -------------------------------------------------------------------------------------------

/**
 * The emulator's answer: the closest sample of the type, with every sentence marked "Mock n" so the
 * no-repeat check passes on the next request too. It passes check() like a real answer.
 */
export function mockBlock(samples, { type, kind, level, points = 0 }, n = 1) {
  const [base] = pickSamples(samples, { type, kind, level }, 1);
  if (!base) throw new Error(`no sample for ${type}`);
  const b = structuredClone(sampleForPrompt(base));
  const tag = `Mock ${n}:`;
  const mark = (s) => `${tag} ${s}`;
  for (const item of [...b.items, ...(b.example ? [b.example] : [])]) {
    if ('prompt' in item) item.prompt = mark(item.prompt);
    if ('sentence' in item) item.sentence = mark(item.sentence);
    if ('left' in item) item.left = mark(item.left);
  }
  if (points) [...b.items, ...(b.example ? [b.example] : [])].forEach((item, i) => { item.points = [(i % points) + 1]; });
  if (b.text) b.text = b.text.split('\n').map((line) => line.split(/(?<=[.!?])\s+/).map((s) => (s.trim() ? mark(s) : s)).join(' ')).join('\n');
  return b;
}

// ---- usage and cost ------------------------------------------------------------------------------------------

/** Token counts from the API's usage object (the field names vary by API version; Hubbaloo's list). */
export function usageOf(u) {
  if (!u || u.mock) return { tokensIn: 0, tokensOut: 0, tokensThinking: 0, mock: Boolean(u?.mock) };
  const pick = (...keys) => keys.map((k) => u[k]).find((v) => typeof v === 'number') ?? null;
  return {
    tokensIn: pick('total_input_tokens', 'input_tokens', 'prompt_tokens', 'promptTokenCount'),
    tokensOut: pick('total_output_tokens', 'output_tokens', 'completion_tokens', 'candidatesTokenCount'),
    tokensThinking: pick('total_thought_tokens', 'thought_tokens', 'thoughtsTokenCount'),
  };
}

/** Adds up usage records (several attempts, several blocks). Null counts stay out of the sum. */
export function sumUsage(list) {
  const out = { tokensIn: 0, tokensOut: 0, tokensThinking: 0 };
  for (const u of list) for (const k of Object.keys(out)) out[k] += Number.isFinite(u?.[k]) ? u[k] : 0;
  return out;
}

/**
 * USD cost of the tokens at a price per million (thinking billed as output). Null when the price is unknown.
 * price: { input, output } in USD per 1M tokens.
 */
export function costOf(usage, price) {
  if (!price || !Number.isFinite(price.input) || !Number.isFinite(price.output)) return null;
  return (usage.tokensIn * price.input + (usage.tokensOut + usage.tokensThinking) * price.output) / 1e6;
}
