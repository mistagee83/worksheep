// Shared pieces of the block schema (SPEC 4.2): the common fields every block has, a validator for the
// JSON Schema subset the model accepts, answer normalisation, and helpers for the meaning checks.
// Dependency-free: the browser imports it from /engines/, the functions from ./engines/ (sync-engines).

export const LEVELS = Object.freeze(['A1', 'A2', 'B1', 'B2', 'C1']);
export const KINDS = Object.freeze(['grammar', 'vocab']);

/** The gap in a one-sentence item (mcq, word-form, open-gap): exactly one per prompt. */
export const GAP = '___';
/** A numbered gap in a running text (text-gap, chips): {1}, {2} … matching the item ids. */
export const TEXT_GAP = /\{(\d{1,2})\}/g;

// ---- schema builders (the subset Gemini's structured output takes: type, properties, required, items,
// enum, minItems, maxItems, maxLength, minimum, maximum, description) --------------------------------------

export const str = (maxLength, description) => ({ type: 'string', maxLength, ...(description ? { description } : {}) });
export const int = (minimum, maximum, description) => ({ type: 'integer', minimum, maximum, ...(description ? { description } : {}) });
export const arr = (items, minItems, maxItems, description) => ({ type: 'array', items, minItems, maxItems, ...(description ? { description } : {}) });
export const obj = (properties, required = Object.keys(properties), description) =>
  ({ type: 'object', properties, required, ...(description ? { description } : {}) });

/** Accepted answers for a typed gap: the first one is the answer shown in the key. */
export const accepted = (description = 'Every acceptable answer; the first is the one shown in the key.') =>
  arr(str(60), 1, 6, description);

/** The most entries a topic seed has (16 vocab words), so the most a point number can be. */
export const MAX_POINT = 16;
/**
 * The vault link of an item (SPEC 7.2): the numbers of the topic-seed entries it tests (grammar points or
 * vocab words, 1-based), the main one first. Optional in the block schema (the samples have none); the model
 * must fill it (engines/generate.js modelSchema), and checkGenerated() checks it against the seed.
 */
export const POINTS = arr(int(1, MAX_POINT), 1, 2, 'The numbers of the seed entries this item tests, the main one first.');

/**
 * The full schema of one block type: the common fields + its own items (and any extra top-level fields).
 * `type`, `level`, `kind` and `topicId` are set by the function before the check; the model fills the rest.
 * Every item (and the example) may carry `points`, the link to the vault.
 */
export function blockSchema(type, { item: base, minItems, maxItems, extra = {}, example = true }) {
  const item = { ...base, properties: { ...base.properties, points: POINTS } };
  const properties = {
    type: { type: 'string', enum: [type] },
    level: { type: 'string', enum: [...LEVELS] },
    kind: { type: 'string', enum: [...KINDS] },
    topicId: str(80),
    instruction: str(200, 'One short sentence telling the student what to do.'),
    ...extra,
    items: arr(item, minItems, maxItems),
  };
  if (example) properties.example = { ...item, description: 'A solved example shown above the items, not scored.' };
  const required = Object.keys(properties).filter((k) => k !== 'example');
  return obj(properties, required);
}

// ---- validation --------------------------------------------------------------------------------------

const typeOf = (v) => (Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);

/** Validates a value against the schema subset above. Returns [{ path, message }]; empty = valid. */
export function validate(schema, value, path = '', errors = []) {
  const err = (message) => errors.push({ path: path || '(root)', message });
  if (value === null || value === undefined) { err('missing'); return errors; }
  const t = typeOf(value);
  const want = schema.type;
  if (!(t === want || (want === 'number' && t === 'integer'))) { err(`expected ${want}, got ${t}`); return errors; }
  if (want === 'string') {
    if (!value.trim()) err('empty');
    if (schema.maxLength && value.length > schema.maxLength) err(`longer than ${schema.maxLength} characters`);
    if (schema.enum && !schema.enum.includes(value)) err(`not one of ${schema.enum.join(', ')}`);
  }
  if (want === 'integer' || want === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) err(`below ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) err(`above ${schema.maximum}`);
  }
  if (want === 'array') {
    if (schema.minItems !== undefined && value.length < schema.minItems) err(`fewer than ${schema.minItems} items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) err(`more than ${schema.maxItems} items`);
    value.forEach((item, i) => validate(schema.items, item, `${path}[${i}]`, errors));
  }
  if (want === 'object') {
    for (const key of schema.required ?? []) {
      if (!(key in value)) errors.push({ path: path ? `${path}.${key}` : key, message: 'missing' });
    }
    for (const [key, v] of Object.entries(value)) {
      const sub = schema.properties[key];
      const p = path ? `${path}.${key}` : key;
      if (!sub) { errors.push({ path: p, message: 'unknown field' }); continue; }
      if (v === undefined) continue;
      validate(sub, v, p, errors);
    }
  }
  return errors;
}

// ---- answers -----------------------------------------------------------------------------------------

/**
 * Typed answers (SPEC 4.1): case, spaces and straight/curly apostrophes do not count; everything else does.
 * "I’ve  Been" and "i've been" are the same answer; "ive been" is not.
 */
export function normalize(s) {
  return String(s ?? '')
    .replace(/[‘’‛ʼ`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** True when a typed answer matches one of the accepted answers. */
export const matches = (answer, acceptedList) => {
  const a = normalize(answer);
  return a !== '' && acceptedList.some((x) => normalize(x) === a);
};

/** The standard score result: one point per item. */
export function result(items) {
  const points = items.filter((i) => i.correct).length;
  return { points, max: items.length, items };
}

// ---- meaning-check helpers ---------------------------------------------------------------------------

const ID = /^[a-z0-9][a-z0-9-]{0,15}$/;

/** Item ids: short, lowercase, unique within the block (the example's id may not clash either). */
export function checkIds(block, errors) {
  const seen = new Set();
  for (const [path, item] of withExample(block)) {
    if (!ID.test(item.id)) errors.push({ path: `${path}.id`, message: 'not a short lowercase id' });
    if (seen.has(item.id)) errors.push({ path: `${path}.id`, message: `duplicate id "${item.id}"` });
    seen.add(item.id);
  }
}

/** [path, item] pairs for the example (if any) and every item, for checks that apply to both. */
export const withExample = (block) =>
  [...(block.example ? [['example', block.example]] : []), ...block.items.map((x, i) => [`items[${i}]`, x])];

/** Exactly one GAP in a one-sentence prompt. */
export function checkOneGap(text, path, errors) {
  const n = text.split(GAP).length - 1;
  if (n !== 1) errors.push({ path, message: `needs exactly one ${GAP} gap, has ${n}` });
  if (/_{4,}/.test(text)) errors.push({ path, message: `the gap is written as more than three underscores` });
}

/** No duplicate values (after normalisation) in a list. */
export function checkUnique(list, path, errors, what = 'value') {
  const seen = new Set();
  list.forEach((v, i) => {
    const n = normalize(v);
    if (seen.has(n)) errors.push({ path: `${path}[${i}]`, message: `duplicate ${what} "${v}"` });
    seen.add(n);
  });
}

/** The same sentence must not appear twice in a block (normalised, gap included). */
export function checkNoRepeats(texts, path, errors) {
  checkUnique(texts, path, errors, 'sentence');
}

/**
 * Numbered gaps in a running text: each item id appears exactly once as {id}, in item order, and
 * nothing else is numbered. Item ids for text types are "1", "2" … (the example, if any, is "0").
 */
export function checkTextGaps(block, errors) {
  const found = [...block.text.matchAll(TEXT_GAP)].map((m) => m[1]);
  const want = [...(block.example ? [block.example.id] : []), ...block.items.map((i) => i.id)];
  if (found.join(',') !== want.join(',')) {
    errors.push({ path: 'text', message: `gaps in the text (${found.join(', ') || 'none'}) do not match the items (${want.join(', ')}) in order` });
  }
  if (block.text.includes(GAP)) errors.push({ path: 'text', message: `use {n} gaps in a text, not ${GAP}` });
  block.items.forEach((item, i) => {
    if (!/^[1-9]\d?$/.test(item.id)) errors.push({ path: `items[${i}].id`, message: 'text gaps are numbered 1, 2, 3 …' });
    else if (Number(item.id) !== i + 1) errors.push({ path: `items[${i}].id`, message: `expected id "${i + 1}"` });
  });
  if (block.example && block.example.id !== '0') errors.push({ path: 'example.id', message: 'the example gap is {0}' });
}

/** Runs the schema, then (only on a valid shape) the type's own meaning checks. */
export function runCheck(schema, meaning, block) {
  const errors = validate(schema, block);
  if (!errors.length) meaning(block, errors);
  return { ok: errors.length === 0, errors };
}
