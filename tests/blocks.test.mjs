// Block schema (SPEC 4.2): every sample passes check(), each meaning check catches its mistake,
// and score() gives one point per item with the SPEC 4.1 answer rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { BLOCK_TYPES, TYPE_IDS, checkBlock, scoreBlock } from '../engines/blocks/index.js';
import { normalize, matches, validate } from '../engines/blocks/common.js';
import { tokenize, errorSpan, fixSentence } from '../engines/blocks/error-hunt.js';

const SAMPLES = new URL('../samples/', import.meta.url);
const sheets = readdirSync(SAMPLES).filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, ...JSON.parse(readFileSync(new URL(f, SAMPLES), 'utf8')) }));
const allBlocks = sheets.flatMap((s) => s.blocks.map((b) => ({ sheet: s, block: b })));
const clone = (x) => structuredClone(x);
const sample = (type, kind) => clone(allBlocks.find((x) => x.block.type === type && (!kind || x.block.kind === kind)).block);
const messages = (r) => r.errors.map((e) => `${e.path}: ${e.message}`).join('\n');

// ---- samples ---------------------------------------------------------------------------------------

test('every sample block passes check()', () => {
  for (const { sheet, block } of allBlocks) {
    const r = checkBlock(block);
    assert.ok(r.ok, `${sheet.file} ${block.type}:\n${messages(r)}`);
  }
});

test('samples cover every type in grammar and in vocab (SPEC 6.1)', () => {
  for (const kind of ['grammar', 'vocab']) {
    for (const type of TYPE_IDS) {
      assert.ok(allBlocks.some((x) => x.block.type === type && x.block.kind === kind), `no ${kind} ${type} sample`);
    }
  }
});

test('sample sheets have 3-6 blocks and their blocks share the sheet level, kind and topic', () => {
  for (const s of sheets) {
    assert.ok(s.blocks.length >= 3 && s.blocks.length <= 6, `${s.file}: ${s.blocks.length} blocks`);
    for (const b of s.blocks) {
      assert.deepEqual([b.level, b.kind, b.topicId], [s.level, s.kind, s.topicId], `${s.file} ${b.type}`);
    }
  }
});

test('a perfect answer sheet scores full marks on every sample', () => {
  for (const { block } of allBlocks) {
    const answers = {};
    for (const item of block.items) {
      if (block.type === 'match') answers[item.id] = item.id;
      else if (block.type === 'error-hunt') answers[item.id] = { ...errorSpan(item), text: item.accepted[0] };
      else if ('accepted' in item) answers[item.id] = item.accepted[0];
      else answers[item.id] = item.answer;
    }
    const r = scoreBlock(block, answers);
    assert.equal(r.points, r.max, `${block.type} ${block.topicId}`);
    assert.equal(r.max, block.items.length);
  }
});

test('an empty answer sheet scores zero', () => {
  for (const { block } of allBlocks) assert.equal(scoreBlock(block, {}).points, 0);
});

// ---- schema ----------------------------------------------------------------------------------------

test('every SCHEMA uses only the subset the model accepts', () => {
  const ALLOWED = new Set(['type', 'properties', 'required', 'items', 'enum', 'minItems', 'maxItems', 'maxLength', 'minimum', 'maximum', 'description']);
  const walk = (s, path) => {
    for (const k of Object.keys(s)) assert.ok(ALLOWED.has(k), `${path}: keyword "${k}"`);
    if (s.properties) for (const [k, v] of Object.entries(s.properties)) walk(v, `${path}.${k}`);
    if (s.items) walk(s.items, `${path}[]`);
  };
  for (const [id, t] of Object.entries(BLOCK_TYPES)) walk(t.module.SCHEMA, id);
});

test('unknown fields, wrong types and an unknown block type are refused', () => {
  const b = sample('mcq');
  b.items[0].hint = 'extra';
  assert.match(messages(checkBlock(b)), /items\[0\]\.hint: unknown field/);
  const c = sample('mcq');
  c.items[0].options = 'a, b, c';
  assert.match(messages(checkBlock(c)), /expected array/);
  assert.equal(checkBlock({ type: 'essay' }).ok, false);
  assert.equal(checkBlock(null).ok, false);
});

test('validate() reports missing and empty values', () => {
  const schema = { type: 'object', properties: { a: { type: 'string' } }, required: ['a'] };
  assert.equal(validate(schema, {})[0].message, 'missing');
  assert.equal(validate(schema, { a: '  ' })[0].message, 'empty');
});

test('item counts follow LIMITS', () => {
  const b = sample('mcq');
  b.items = b.items.slice(0, 4);
  assert.match(messages(checkBlock(b)), /fewer than 5 items/);
  const t = sample('text-gap');
  t.items.pop();
  assert.equal(checkBlock(t).ok, false);
});

// ---- meaning checks --------------------------------------------------------------------------------

test('mcq: one gap, the answer is exactly one option, options and sentences unique', () => {
  let b = sample('mcq');
  b.items[0].prompt = b.items[0].prompt.replace('___', '');
  assert.match(messages(checkBlock(b)), /exactly one ___ gap, has 0/);
  b = sample('mcq');
  b.items[0].answer = 'nothing like it';
  assert.match(messages(checkBlock(b)), /items\[0\]\.answer: must be exactly one of the options/);
  b = sample('mcq');
  b.items[0].options[1] = b.items[0].options[0].toUpperCase();
  assert.match(messages(checkBlock(b)), /duplicate option/);
  b = sample('mcq');
  b.items[1].prompt = b.items[0].prompt;
  assert.match(messages(checkBlock(b)), /duplicate sentence/);
  b = sample('mcq');
  b.items[1].id = b.items[0].id;
  assert.match(messages(checkBlock(b)), /duplicate id/);
  b = sample('mcq');
  b.items[0].prompt = b.items[0].prompt.replace('___', '____');
  assert.match(messages(checkBlock(b)), /more than three underscores/);
});

test('word-form: the given word stays out of the sentence', () => {
  const b = sample('word-form');
  b.items[0].prompt = `${b.items[0].prompt} (${b.items[0].base})`;
  assert.match(messages(checkBlock(b)), /goes in base/);
});

test('open-gap: accepted answers are unique after normalisation', () => {
  const b = sample('open-gap');
  b.items[0].accepted = ['had', 'HAD '];
  assert.match(messages(checkBlock(b)), /duplicate answer/);
});

test('match: left and right sides are unique', () => {
  const b = sample('match');
  b.items[1].right = b.items[0].right;
  assert.match(messages(checkBlock(b)), /duplicate right side/);
});

test('text-gap: gaps match the items in order, answers come from the bank', () => {
  let b = sample('text-gap');
  b.text = b.text.replace('{3}', '___');
  assert.match(messages(checkBlock(b)), /do not match the items/);
  b = sample('text-gap');
  b.text = b.text.replace('{2}', '{X}').replace('{3}', '{2}').replace('{X}', '{3}');
  assert.match(messages(checkBlock(b)), /do not match the items/);
  b = sample('text-gap');
  b.items[0].answer = 'missing word';
  assert.match(messages(checkBlock(b)), /not in the bank/);
  b = sample('text-gap');
  b.bank[b.bank.length - 1] = b.bank[0];
  assert.match(messages(checkBlock(b)), /duplicate bank word/);
  b = sample('text-gap');
  b.items[1].answer = b.items[0].answer;
  assert.match(messages(checkBlock(b)), /duplicate answer/);
});

test('text-gap: every bank word is one word, and there is at least one extra word', () => {
  let b = sample('text-gap', 'grammar');
  b.bank[b.bank.length - 1] = 'has been';
  assert.match(messages(checkBlock(b)), /must be one word/);
  b = sample('text-gap', 'grammar');
  b.bank = b.items.map((i) => i.answer);
  assert.match(messages(checkBlock(b)), /fewer than 11 items/);
});

test('mcq: always 4 options', () => {
  const b = sample('mcq');
  b.items[0].options = b.items[0].options.filter((o) => o !== b.items[0].answer).slice(0, 2).concat(b.items[0].answer);
  assert.match(messages(checkBlock(b)), /fewer than 4 items/);
});

test('chips: two different options, the answer among them', () => {
  let b = sample('chips');
  b.items[0].answer = 'neither';
  assert.match(messages(checkBlock(b)), /must be exactly one of the options/);
  b = sample('chips');
  b.items[0].options = ['same', 'same'];
  b.items[0].answer = 'same';
  assert.match(messages(checkBlock(b)), /duplicate option/);
});

test('error-hunt: the wrong part is 1-3 whole words, found exactly once, and not its own correction', () => {
  let b = sample('error-hunt');
  b.items[0].wrong = 'one two three four';
  assert.match(messages(checkBlock(b)), /at most 3 words/);
  b = sample('error-hunt');
  b.items[0].wrong = 'zebra';
  assert.match(messages(checkBlock(b)), /exactly once/);
  b = sample('error-hunt');
  b.items[0].accepted = [b.items[0].wrong];
  assert.match(messages(checkBlock(b)), /equals the wrong word/);
  // A part that appears twice cannot be the wrong one: the key would be ambiguous.
  assert.equal(errorSpan({ sentence: 'I would say I would go.', wrong: 'would' }), null);
  // Whole words only, next to each other, in order.
  assert.equal(errorSpan({ sentence: 'I would have gone.', wrong: 'have would' }), null);
  assert.equal(errorSpan({ sentence: 'I would have gone.', wrong: 'ould' }), null);
  assert.deepEqual(errorSpan({ sentence: 'If they would have asked me, I would help.', wrong: 'would have' }), { start: 2, end: 4 });
});

// ---- scoring ---------------------------------------------------------------------------------------

test('normalize(): case, spaces and apostrophes do not count, everything else does', () => {
  assert.equal(normalize("  I’ve   BEEN "), "i've been");
  assert.ok(matches("Haven’t  finished", ["haven't finished"]));
  assert.ok(!matches('havent finished', ["haven't finished"]));
  assert.ok(!matches('', ['']));
  assert.ok(!matches(undefined, ['had']));
  assert.ok(!matches('had.', ['had']));
});

test('mcq and chips need the exact option', () => {
  const b = sample('mcq');
  const item = b.items[0];
  assert.equal(scoreBlock(b, { [item.id]: item.answer.toUpperCase() }).points, 0);
  assert.equal(scoreBlock(b, { [item.id]: item.answer }).points, 1);
});

test('typed answers accept every listed form', () => {
  const b = sample('word-form', 'grammar');
  const item = b.items.find((i) => i.accepted.length > 1);
  for (const a of item.accepted) assert.equal(scoreBlock(b, { [item.id]: a }).items.find((x) => x.id === item.id).correct, true);
});

test('match: the right side of another pair is wrong', () => {
  const b = sample('match');
  const [a, c] = b.items;
  const r = scoreBlock(b, { [a.id]: c.id, [c.id]: c.id });
  assert.deepEqual(r.items.slice(0, 2).map((x) => x.correct), [false, true]);
});

test('error-hunt: one wrong word - the place and the correction must both be right', () => {
  const b = sample('error-hunt', 'grammar');
  const item = b.items[0]; // "If I had seen you, I would have say hello." -> say/said
  const { start: at } = errorSpan(item);
  assert.equal(tokenize(item.sentence)[at].word, 'say');
  const one = (a) => scoreBlock(b, { [item.id]: a }).items[0].correct;
  assert.equal(one({ start: at, end: at + 1, text: 'Said' }), true);
  assert.equal(one({ start: at, end: at + 1, text: 'says' }), false);
  assert.equal(one({ start: at - 1, end: at, text: 'said' }), false);
  assert.equal(one({ start: at, end: at + 1 }), false);
  assert.equal(one({ index: at, text: 'said' }), false); // the old one-word answer shape is not an answer
});

test('error-hunt: several wrong words - the corrected sentence decides', () => {
  const b = sample('error-hunt', 'grammar');
  const item = b.items.find((i) => i.wrong === 'would have'); // "If they would have asked me, ..." -> had
  const one = (start, end, text) => scoreBlock(b, { [item.id]: { start, end, text } }).items.find((x) => x.id === item.id).correct;
  assert.equal(one(2, 4, 'had'), true); // would have -> had
  assert.equal(one(2, 3, 'had'), false); // would -> had leaves "had have asked"
  assert.equal(one(1, 4, 'they had'), true); // a little more marked, the sentence is still right
  assert.equal(one(2, 5, 'had asked'), true);
  assert.equal(one(2, 6, 'had asked me,'), false); // more than 3 words cannot be marked
  assert.equal(one(4, 5, 'asked'), false); // the sentence keeps its mistake
});

test('fixSentence(): the punctuation at the edges of the marked part stays', () => {
  const s = 'If they would have asked me, I would help.';
  assert.equal(fixSentence(s, 2, 4, ' had '), 'If they had asked me, I would help.');
  assert.equal(fixSentence(s, 4, 6, 'told us'), 'If they would have told us, I would help.');
});

test('tokenize(): punctuation at the edges is trimmed, inner apostrophes and hyphens stay', () => {
  const t = tokenize("Well, I'd say it's a full-day job.");
  assert.deepEqual(t.map((x) => x.word), ['Well', "I'd", 'say', "it's", 'a', 'full-day', 'job']);
  assert.equal(t[0].text, 'Well,');
});
