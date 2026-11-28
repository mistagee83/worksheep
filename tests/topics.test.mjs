// The topic catalogue and the topic seed (engines/topics.js, SPEC 5.2-5.4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  topicKey, slugOf, topicIdFor, TOPIC_ID, topicsFor, findTopic, suggestTopics, checkCatalog, checkMatchAnswer,
  MATCH_SCHEMA, SEED_SCHEMAS, checkSeed, subtopicFor, seedLines, mockSeed, seedEntries,
} from '../engines/topics.js';
import { validate } from '../engines/blocks/common.js';
import { LEVELS } from '../engines/blocks/common.js';

const catalog = JSON.parse(readFileSync(new URL('../topics/catalog.json', import.meta.url), 'utf8'));
const topics = catalog.topics.map((t) => ({ ...t, status: 'approved' }));

test('topic key: case, accents, punctuation and a leading article do not count', () => {
  assert.equal(topicKey('  The Present  Perfect! '), 'present perfect');
  assert.equal(topicKey('Befejezett jelen'), topicKey('befejezett jelen'));
  assert.equal(topicKey('régmúlt'), 'regmult');
  assert.equal(topicKey('Food & drink'), 'food and drink');
  assert.equal(topicKey("Can't"), 'cant');
  assert.equal(slugOf('Numbers, dates and time'), 'numbers-dates-and-time');
  assert.equal(topicIdFor('vocab', 'Films, music and books'), 'vocab-films-music-and-books');
  assert.ok(TOPIC_ID.test('grammar-present-perfect-simple'));
  assert.ok(!TOPIC_ID.test('reading-x') && !TOPIC_ID.test('grammar-') && !TOPIC_ID.test('grammar-a--b'));
});

test('catalogue: the file passes its check, every level and kind has topics', () => {
  const c = checkCatalog(catalog);
  assert.ok(c.ok, c.errors.join('\n'));
  for (const kind of ['grammar', 'vocab']) for (const level of LEVELS) {
    assert.ok(topicsFor(topics, { kind, level }).length >= 10, `${kind} ${level}`);
  }
});

test('catalogue check: wrong id, bad levels and an alias of two topics are named', () => {
  const bad = { topics: [
    { id: 'grammar-x', kind: 'grammar', name: 'Past simple', aliases: ['past'], levels: ['A2', 'A1'] },
    { id: 'grammar-past-continuous', kind: 'grammar', name: 'Past continuous', aliases: ['Past'], levels: [] },
  ] };
  const e = checkCatalog(bad).errors.join('\n');
  assert.match(e, /id should be grammar-past-simple/);
  assert.match(e, /levels out of order/);
  assert.match(e, /topics\[1\].*levels/);
  assert.match(e, /"past" also names grammar-x/);
  assert.equal(checkCatalog({ topics: [] }).ok, false);
});

test('own topic, step 1: exact names and aliases match without AI, at the right level only', () => {
  assert.equal(findTopic(topics, 'befejezett jelen', { kind: 'grammar', level: 'B1' })?.id, 'grammar-present-perfect-simple');
  assert.equal(findTopic(topics, 'Present Perfect', { kind: 'grammar', level: 'B1' })?.id, 'grammar-present-perfect-simple');
  assert.equal(findTopic(topics, 'passive', { kind: 'grammar', level: 'B2' })?.id, 'grammar-passive');
  assert.equal(findTopic(topics, 'passive', { kind: 'grammar', level: 'A1' }), null); // not offered at A1
  assert.equal(findTopic(topics, 'passive', { kind: 'vocab', level: 'B2' }), null);
  assert.equal(findTopic(topics, 'utazás', { kind: 'vocab', level: 'A2' })?.id, 'vocab-travel-and-holidays');
  assert.equal(findTopic(topics, 'present perf', { kind: 'grammar', level: 'B1' }), null);
  const banned = [{ ...topics[0], status: 'banned' }];
  assert.equal(findTopic(banned, topics[0].name, { kind: topics[0].kind, level: topics[0].levels[0] }), null);
});

test('type-ahead: exact first, then prefix, then a word, then anywhere', () => {
  const ids = suggestTopics(topics, 'present perfect', { kind: 'grammar', level: 'B1' }).map((t) => t.id);
  assert.equal(ids[0], 'grammar-present-perfect-simple');
  assert.ok(ids.includes('grammar-present-perfect-continuous') && ids.includes('grammar-present-perfect-or-past-simple'));
  const cond = suggestTopics(topics, 'conditional', { kind: 'grammar', level: 'B2' }).map((t) => t.id);
  assert.ok(cond.includes('grammar-second-conditional') && cond.includes('grammar-mixed-conditionals'));
  assert.equal(suggestTopics(topics, 'zzz', { kind: 'vocab', level: 'B1' }).length, 0);
  assert.equal(suggestTopics(topics, '', { kind: 'vocab', level: 'B1' }, 5).length, 5);
});

test('topic-match answer: checked against the candidates', () => {
  assert.deepEqual(validate(MATCH_SCHEMA, { verdict: 'match', topicId: 'x', reason: 'Same topic.' }), []);
  const ids = ['grammar-passive'];
  assert.ok(checkMatchAnswer({ verdict: 'match', topicId: 'grammar-passive', name: '', levels: [], reason: '' }, ids).ok);
  assert.ok(!checkMatchAnswer({ verdict: 'match', topicId: 'grammar-made-up', name: '', levels: [], reason: '' }, ids).ok);
  const n = checkMatchAnswer({ verdict: 'new', topicId: '', name: ' Phrasal  verbs with get ', levels: ['C1', 'B2'], reason: '' }, ids);
  assert.ok(n.ok);
  assert.equal(n.value.name, 'Phrasal verbs with get');
  assert.deepEqual(n.value.levels, ['B2', 'C1']);
  assert.ok(!checkMatchAnswer({ verdict: 'new', topicId: '', name: 'x', levels: [], reason: '' }, ids).ok);
  assert.ok(checkMatchAnswer({ verdict: 'reject', topicId: '', name: '', levels: [], reason: 'Not a language topic.' }, ids).ok);
  assert.ok(!checkMatchAnswer({ verdict: 'maybe' }, ids).ok);
});

test('seed: schema, counts and no repeats', () => {
  for (const kind of ['grammar', 'vocab']) {
    const s = mockSeed(kind, 'Travel');
    assert.deepEqual(validate(SEED_SCHEMAS[kind], s), [], kind);
    assert.ok(checkSeed(kind, s).ok, kind);
  }
  const v = mockSeed('vocab');
  assert.match(checkSeed('vocab', { ...v, words: v.words.slice(0, 5) }).errors.join(), /words: 12-16/);
  assert.match(checkSeed('vocab', { ...v, subtopics: ['a', 'A', 'b', 'c'] }).errors.join(), /repeated/);
  assert.match(checkSeed('grammar', { scope: '', points: ['a', 'b', 'c'] }).errors.join(), /scope/);
  // v1 seeds (plain strings) are no longer valid: they get remade with the vault entries
  assert.equal(checkSeed('vocab', { ...v, words: v.words.map((w) => w.word) }).ok, false);
  assert.equal(checkSeed('grammar', { scope: 'A scope that is long enough.', points: ['form', 'use', 'signal words'] }).ok, false);
  const twice = v.words.map((w, i) => (i === 1 ? { ...v.words[0], word: 'MOCK WORD 1' } : w));
  assert.match(checkSeed('vocab', { ...v, words: twice }).errors.join(), /words: repeated/);
  const g = mockSeed('grammar', 'x');
  assert.match(checkSeed('grammar', { ...g, points: g.points.map((pt, i) => (i ? pt : { ...pt, examples: [] })) }).errors.join(), /example/);
  assert.match(checkSeed('grammar', { ...g, points: g.points.map((pt, i) => (i ? pt : { ...pt, rule: ' ' })) }).errors.join(), /empty item/);
  assert.deepEqual(seedEntries('vocab', v), v.words);
  assert.deepEqual(seedEntries('grammar', g), g.points);
  assert.deepEqual(seedEntries('grammar', null), []);
});

test('seed: vocab blocks of a sheet get different subtopics; the prompt lines carry the seed', () => {
  const seed = mockSeed('vocab');
  const got = [0, 1, 2, 3].map((n) => subtopicFor(seed, 'vocab', n, 3));
  assert.equal(new Set(got).size, 4);
  assert.equal(subtopicFor(seed, 'vocab', 4, 3), got[0]); // more blocks than subtopics: it wraps round
  assert.equal(subtopicFor(mockSeed('grammar'), 'grammar', 0), '');
  const lines = seedLines('vocab', seed, got[0]);
  assert.match(lines, /\n12\. mock word 12\n/);
  assert.match(lines, /"points": the number of the word/);
  const gl = seedLines('grammar', mockSeed('grammar', 'x'));
  assert.match(gl, /\n1\. Mock form: The mock rule of the form\.\n/);
  assert.match(gl, /the main one first/);
  assert.match(lines, new RegExp(`Situation for this block: ${got[0]}`));
  assert.match(seedLines('grammar', mockSeed('grammar', 'The passive')), /Scope at this level: Mock scope of The passive/);
  assert.equal(seedLines('vocab', null), '');
});
