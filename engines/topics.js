// The topic catalogue (SPEC 5.2-5.4), with no Firebase and no network: topic ids, text matching for the
// teacher's own topic (step 1, no AI), the catalogue check, the answer of the topic-match call (step 2-3),
// and the topic seed every block of a topic and level works from. The browser and the functions use it.
import { LEVELS, KINDS, str, arr, obj } from './blocks/common.js';

// ---- ids and matching text ------------------------------------------------------------------------------

/**
 * A topic name as the matcher compares it: lower case, no accents (so "befejezett jelen" finds
 * "befejezett jelen" typed either way), "&" as "and", punctuation as spaces, no leading article.
 */
export function topicKey(text) {
  return String(text ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[‘’‛ʼ`´']/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '');
}

/** A url-safe slug of a name. */
export const slugOf = (name) => topicKey(name).replace(/ /g, '-').slice(0, 60).replace(/-+$/, '');

/** The id of a topic: kind + slug ("grammar-present-perfect-simple"). Safe in a block key and a document id. */
export const topicIdFor = (kind, name) => `${kind}-${slugOf(name)}`;

export const TOPIC_ID = /^(grammar|vocab)-[a-z0-9]+(-[a-z0-9]+)*$/;

/** Topics a teacher can pick for a kind and level (approved ones and the given extra ones, e.g. own private). */
export const topicsFor = (topics, { kind, level }) =>
  topics.filter((t) => t.kind === kind && (!level || t.levels.includes(level)) && t.status !== 'banned');

const keysOf = (t) => [t.name, ...(t.aliases ?? [])].map(topicKey).filter(Boolean);

/** Step 1 of an own topic (SPEC 5.3): the topic whose name or alias is the typed text, or null. */
export function findTopic(topics, text, filter) {
  const k = topicKey(text);
  if (!k) return null;
  return topicsFor(topics, filter).find((t) => keysOf(t).includes(k)) ?? null;
}

/**
 * The type-ahead list (SPEC 3 step 3): exact name or alias first, then names that start with the text,
 * then a word that starts with it, then anywhere. At most `n` topics.
 */
export function suggestTopics(topics, text, filter, n = 8) {
  const k = topicKey(text);
  const list = topicsFor(topics, filter);
  if (!k) return list.slice(0, n);
  const rank = (t) => {
    const keys = keysOf(t);
    if (keys.includes(k)) return 0;
    if (keys.some((x) => x.startsWith(k))) return 1;
    if (keys.some((x) => ` ${x}`.includes(` ${k}`))) return 2;
    if (keys.some((x) => x.includes(k))) return 3;
    return 9;
  };
  return list.map((t, i) => ({ t, i, r: rank(t) })).filter((x) => x.r < 9)
    .sort((a, b) => a.r - b.r || a.i - b.i).slice(0, n).map((x) => x.t);
}

// ---- the catalogue (topics/catalog.json) ------------------------------------------------------------------

/**
 * Checks the catalogue file: { topics: [{ id, kind, name, aliases[], levels[] }] }. Every id is kind + slug
 * of the name, levels are in order, and no name or alias stands for two topics of the same kind (step 1
 * of an own topic must never be ambiguous). Returns { ok, errors }.
 */
export function checkCatalog(catalog) {
  const errors = [];
  const topics = Array.isArray(catalog?.topics) ? catalog.topics : [];
  if (!topics.length) errors.push('topics: empty');
  const ids = new Set();
  const owner = new Map(); // kind + key -> id
  topics.forEach((t, i) => {
    const at = `topics[${i}] ${t?.id ?? ''}`.trim();
    if (!KINDS.includes(t?.kind)) errors.push(`${at}: kind`);
    if (typeof t?.name !== 'string' || t.name.length < 2 || t.name.length > 60) errors.push(`${at}: name 2-60 characters`);
    else if (t.id !== topicIdFor(t.kind, t.name)) errors.push(`${at}: id should be ${topicIdFor(t.kind, t.name)}`);
    if (ids.has(t?.id)) errors.push(`${at}: duplicate id`);
    ids.add(t?.id);
    const lv = Array.isArray(t?.levels) ? t.levels : [];
    if (!lv.length || lv.some((l) => !LEVELS.includes(l))) errors.push(`${at}: levels`);
    else if (lv.join() !== LEVELS.filter((l) => lv.includes(l)).join()) errors.push(`${at}: levels out of order or repeated`);
    if (!Array.isArray(t?.aliases) || t.aliases.some((a) => typeof a !== 'string' || !a.trim())) errors.push(`${at}: aliases`);
    for (const k of new Set(keysOf({ name: t?.name, aliases: Array.isArray(t?.aliases) ? t.aliases : [] }))) {
      const other = owner.get(`${t?.kind}:${k}`);
      if (other && other !== t.id) errors.push(`${at}: "${k}" also names ${other}`);
      owner.set(`${t?.kind}:${k}`, t?.id);
    }
  });
  return { ok: errors.length === 0, errors };
}

// ---- the topic-match call (SPEC 5.3 steps 2-3) --------------------------------------------------------------

export const MATCH_SCHEMA = obj({
  verdict: { type: 'string', enum: ['match', 'new', 'reject'], description: 'match: one of the listed topics; new: a real new topic; reject: not a topic for an English worksheet at school' },
  topicId: str(80, 'For match only: the id of the listed topic'),
  name: str(60, 'For new only: a short English coursebook name for the topic, in sentence case'),
  levels: arr({ type: 'string', enum: [...LEVELS] }, 1, 5, 'For new only: the CEFR levels the topic suits, in order'),
  reason: str(200, 'One short English sentence for the teacher; for reject, why'),
}, ['verdict', 'reason']);

/** Checks the model's answer against the candidates it was given. Returns { ok, errors, value }. */
export function checkMatchAnswer(a, candidateIds) {
  const errors = [];
  const v = a && typeof a === 'object' ? a : {};
  if (!['match', 'new', 'reject'].includes(v.verdict)) errors.push('verdict');
  if (v.verdict === 'match' && !candidateIds.includes(v.topicId)) errors.push('topicId: not one of the candidates');
  if (v.verdict === 'new') {
    if (typeof v.name !== 'string' || v.name.trim().length < 2 || v.name.length > 60 || !slugOf(v.name)) errors.push('name');
    if (!Array.isArray(v.levels) || !v.levels.length || v.levels.some((l) => !LEVELS.includes(l))) errors.push('levels');
  }
  const levels = Array.isArray(v.levels) ? LEVELS.filter((l) => v.levels.includes(l)) : [];
  return { ok: !errors.length, errors, value: { ...v, name: String(v.name ?? '').replace(/\s+/g, ' ').trim(), levels } };
}

// ---- topic seed (SPEC 5.4) ------------------------------------------------------------------------------------

// Since seed v2 the seed is also the vault (SPEC 7.2): numbered grammar points (a rule with examples) or
// numbered word cards (meaning + example). Every generated item names the entries it tests ("points": [n]).
export const SEED_SCHEMAS = Object.freeze({
  vocab: obj({
    words: arr(obj({
      word: str(40, 'The word or short phrase as the student learns it'),
      meaning: str(160, 'A short, simple English explanation a learner of this level understands'),
      example: str(160, 'One natural example sentence with the word, at this level'),
    }), 12, 16, '12-16 words or short phrases of the topic at this level, the ones a coursebook unit would teach'),
    subtopics: arr(str(80), 4, 6, '4-6 different situations within the topic, a few words each'),
  }),
  grammar: obj({
    scope: str(400, 'Two or three sentences: what the grammar point covers at this level and what it leaves for later'),
    points: arr(obj({
      title: str(80, 'A short title of the point (a form, a use, signal words, a contrast)'),
      rule: str(300, 'The rule in one or two short sentences a learner of this level understands; **bold** for the key words'),
      examples: arr(str(160, 'An example sentence; **bold** for the structure'), 1, 3, '1-3 example sentences'),
    }), 3, 8, '3-8 points the exercises may test at this level'),
  }),
});

/** The numbered entries of a seed: grammar points or word cards. */
export const seedEntries = (kind, seed) => (kind === 'vocab' ? seed?.words : seed?.points) ?? [];

/** A text without the **bold** marks (the vault shows them; prompts and comparisons do not need them). */
export const plain = (s) => String(s ?? '').replace(/\*\*/g, '');
const plainKey = (s) => topicKey(plain(s));

/** Checks a seed: the counts and no repeated word, situation or point. Returns { ok, errors }. */
export function checkSeed(kind, seed) {
  const errors = [];
  const lists = kind === 'vocab'
    ? { words: [12, 16, (x) => x?.word, ['word', 'meaning', 'example']], subtopics: [4, 6, (x) => x, null] }
    : { points: [3, 8, (x) => x?.title, ['title', 'rule']] };
  for (const [f, [min, max, name, fields]] of Object.entries(lists)) {
    const l = Array.isArray(seed?.[f]) ? seed[f] : null;
    if (!l || l.length < min || l.length > max) { errors.push(`${f}: ${min}-${max} items`); continue; }
    const blank = (v) => typeof v !== 'string' || !v.trim();
    if (l.some((x) => (fields ? !x || typeof x !== 'object' || fields.some((k) => blank(x[k])) : blank(x)))) errors.push(`${f}: empty item`);
    if (kind === 'grammar' && l.some((x) => !Array.isArray(x?.examples) || !x.examples.length || x.examples.some(blank))) errors.push('points: an example missing');
    const keys = l.map((x) => plainKey(name(x)));
    if (new Set(keys).size !== keys.length) errors.push(`${f}: repeated item`);
  }
  if (kind === 'grammar' && (typeof seed?.scope !== 'string' || seed.scope.trim().length < 20)) errors.push('scope: missing');
  return { ok: !errors.length, errors };
}

/**
 * The vocab blocks of a sheet get different subtopics (SPEC 5.4): the n-th vocab block gets subtopic n,
 * from a start that differs per request. Grammar blocks get none.
 */
export function subtopicFor(seed, kind, nth, offset = 0) {
  if (kind !== 'vocab' || !seed?.subtopics?.length) return '';
  return seed.subtopics[(offset + nth) % seed.subtopics.length];
}

/** The seed as lines of the block prompt: the numbered entries the items point to. */
export function seedLines(kind, seed, subtopic = '') {
  if (!seed) return '';
  if (kind === 'vocab') {
    return [
      'Word list of this topic and level (test words from this list; each item a different word):',
      ...seed.words.map((w, i) => `${i + 1}. ${w.word}`),
      subtopic ? `Situation for this block: ${subtopic}. Keep the whole block in this situation.` : '',
      'Every item and the example get "points": the number of the word on this list that the item tests.',
    ].filter(Boolean).join('\n');
  }
  return [
    `Scope at this level: ${seed.scope}`,
    'The points it may test (stay within them):',
    ...seed.points.map((pt, i) => `${i + 1}. ${pt.title}: ${plain(pt.rule)}`),
    'Every item and the example get "points": the number(s) of the point(s) above that the item tests, the main one first (1 or 2 numbers).',
  ].join('\n');
}

/**
 * The context of a mixed sheet's grammar block (SPEC 5.6): the vocabulary topic's words and one of its
 * situations, as lines of the block prompt. The block still tests the grammar point; its "points" stay the
 * grammar points. Empty without a seed (a plain block).
 */
export function contextLines(topic, seed, subtopic = '') {
  if (!seed?.words?.length) return '';
  return [
    `Context: this worksheet also practises the vocabulary topic "${topic}". Set the sentences of this block in that topic and build them on its words:`,
    seed.words.map((w) => w.word).join(', '),
    subtopic ? `Situation for this block: ${subtopic}. Keep the whole block in this situation.` : '',
    'Use these words naturally, in most of the items, but never make a word the thing an item tests: every item tests the grammar point, and its answer shows the grammar, not the word. The "points" are numbers of the grammar points above, never of these words.',
  ].filter(Boolean).join('\n');
}

/** The emulator's seed (no model call): a fixed, valid seed. */
export function mockSeed(kind, name) {
  if (kind === 'vocab') {
    return {
      words: Array.from({ length: 12 }, (_, i) => ({ word: `mock word ${i + 1}`, meaning: `What mock word ${i + 1} means.`, example: `This sentence uses mock word ${i + 1}.` })),
      subtopics: ['mock situation one', 'mock situation two', 'mock situation three', 'mock situation four'],
    };
  }
  return {
    scope: `Mock scope of ${name}: the forms and the main uses at this level.`,
    points: ['form', 'use', 'signal words'].map((t) => ({ title: `Mock ${t}`, rule: `The mock rule of the **${t}**.`, examples: [`An example of the **${t}**.`] })),
  };
}
