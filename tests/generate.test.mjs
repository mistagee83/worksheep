// Generation logic (engines/generate.js, SPEC 6.2): request check, model schema, sample choice, the checks
// after a call, the mock, prompts and usage. No network, no Firebase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { TYPE_IDS, BLOCK_TYPES } from '../engines/blocks/index.js';
import { LEVELS, KINDS } from '../engines/blocks/common.js';
import {
  checkRequest, blockKeyOf, modelSchema, toModelSchema, pickSamples, sampleBlocks, sampleForPrompt,
  sentencesOf, stamp, checkGenerated, checkPoints, fill, parsePrompt, avoidList, mockBlock, usageOf, sumUsage, costOf, FUNCTION_FIELDS,
  textFormLine, TEXT_FORMS, dedupeAccepted,
} from '../engines/generate.js';

const dir = new URL('../samples/', import.meta.url);
const sheets = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
const samples = sampleBlocks(sheets);
const promptDir = new URL('../functions/prompts/', import.meta.url);

test('request: good input passes, bad fields are named', () => {
  const ok = checkRequest({ level: 'B1', kind: 'grammar', topicId: 'grammar-present-perfect-simple', blocks: ['mcq', 'chips', 'match'] });
  assert.ok(ok.ok, ok.errors.join('; '));
  assert.equal(ok.value.topicId, 'grammar-present-perfect-simple');
  const bad = checkRequest({ level: 'C2', kind: 'reading', topicId: 'Present perfect', blocks: ['mcq', 'essay'] });
  assert.equal(bad.ok, false);
  for (const f of ['level', 'kind', 'topicId', 'blocks:', 'blocks[1]']) assert.ok(bad.errors.some((e) => e.startsWith(f)), f);
  assert.ok(checkRequest({ level: 'B1', kind: 'vocab', topicId: 'grammar-the-passive', blocks: ['mcq', 'mcq', 'mcq'] }).errors.includes('topicId: not a topic of this kind'));
  assert.equal(checkRequest({ level: 'B1', kind: 'vocab', topicId: 'vocab-food', blocks: Array(7).fill('mcq') }).ok, false);
  assert.equal(checkRequest(null).ok, false);
});

test('block key is a safe id', () => {
  assert.equal(blockKeyOf({ level: 'B1', kind: 'grammar', topicId: 'grammar-present-perfect', type: 'error-hunt' }), 'b1_grammar_grammar-present-perfect_error-hunt');
});

test('model schema: no function fields, no bounds, bounds as words', () => {
  for (const t of TYPE_IDS) {
    const s = modelSchema(t);
    for (const f of FUNCTION_FIELDS) {
      assert.ok(!(f in s.properties), `${t}.${f}`);
      assert.ok(!s.required.includes(f), `${t} requires ${f}`);
    }
    const m = JSON.stringify(toModelSchema(s));
    for (const k of ['maxLength', 'minItems', 'maxItems', 'minimum', 'maximum']) assert.ok(!m.includes(`"${k}"`), `${t}: ${k}`);
  }
  assert.match(toModelSchema(modelSchema('mcq')).properties.items.items.properties.options.description, /exactly 4 items/);
  assert.match(toModelSchema(modelSchema('text-gap')).properties.items.description, /exactly 10 items/);
});

test('model schema with a seed: every item and the example must name its vault entries', () => {
  for (const t of TYPE_IDS) {
    const plain = modelSchema(t);
    assert.ok(!plain.properties.items.items.required.includes('points'), t);
    const s = modelSchema(t, 7);
    assert.ok(s.properties.items.items.required.includes('points'), t);
    assert.equal(s.properties.items.items.properties.points.items.maximum, 7, t);
    if (s.properties.example) {
      assert.ok(s.properties.example.required.includes('points'), `${t} example`);
      assert.match(s.properties.example.description, /solved example/);
    }
    assert.match(JSON.stringify(toModelSchema(s)), /from 1 to 7/, t);
    // the block schema itself keeps points optional: the samples have none
    assert.ok(!BLOCK_TYPES[t].module.SCHEMA.properties.items.items.required.includes('points'), t);
  }
});

test('vault links: 1-2 different seed numbers on every item and the example', () => {
  const req = { type: 'mcq', kind: 'grammar', level: 'B1', topicId: 'grammar-x', points: 3 };
  const b = stamp(mockBlock(samples, req, 1), req);
  assert.deepEqual(checkGenerated(b, [], 3).errors, []);
  assert.deepEqual(checkPoints(b, 3), []);
  const bad = structuredClone(b);
  bad.items[0].points = [4];
  bad.items[1].points = [];
  bad.items[2].points = [2, 2];
  delete bad.example.points;
  const errs = checkGenerated(bad, [], 3).errors.join('\n');
  assert.match(errs, /items\[0\]\.points: numbers from 1 to 3/);
  assert.match(errs, /items\[1\]\.points/);
  assert.match(errs, /items\[2\]\.points: the same number twice/);
  assert.match(errs, /example\.points: 1-2 numbers/);
  assert.deepEqual(checkGenerated(bad).errors.filter((e) => /points/.test(e) && !/fewer/.test(e)), [], 'without a seed count no link check');
});

test('samples: same type always, same kind first, then the closer level', () => {
  for (const t of TYPE_IDS) for (const k of KINDS) for (const l of LEVELS) {
    const got = pickSamples(samples, { type: t, kind: k, level: l });
    assert.ok(got.length >= 1 && got.length <= 2, `${t} ${k} ${l}`);
    assert.ok(got.every((b) => b.type === t));
    assert.equal(got[0].kind, k, `${t} ${k} ${l}: first sample is the same kind`);
  }
  const s = sampleForPrompt(samples[0]);
  for (const f of FUNCTION_FIELDS) assert.ok(!(f in s));
});

test('sentences: every sample block has its sentences', () => {
  for (const b of samples) {
    const s = sentencesOf(b);
    assert.ok(s.length >= 3, `${b.type} ${b.kind}: ${s.length}`);
    assert.ok(s.every((x) => !/\{\d+\}/.test(x)), 'gap marks are replaced');
  }
});

test('checks after a call: a sample passes, a broken block and a repeat fail', () => {
  const b = samples.find((x) => x.type === 'mcq');
  assert.deepEqual(checkGenerated(b).errors, []);
  const repeat = checkGenerated(b, [b.items[2].prompt.toUpperCase()]);
  assert.equal(repeat.ok, false);
  assert.match(repeat.errors[0], /repeats an earlier sentence/);
  const broken = structuredClone(b);
  broken.items[0].answer = 'not an option';
  assert.equal(checkGenerated(broken).ok, false);
  const text = samples.find((x) => x.type === 'text-gap');
  assert.equal(checkGenerated(text, [sentencesOf(text)[1]]).ok, false);
});

test('stamp: the function sets type, level, kind and topic; the model cannot', () => {
  const b = stamp({ type: 'chips', level: 'C1', instruction: 'Do it.', items: [] }, { type: 'mcq', level: 'A2', kind: 'vocab', topicId: 'food' });
  assert.deepEqual([b.type, b.level, b.kind, b.topicId], ['mcq', 'A2', 'vocab', 'food']);
  assert.equal(b.instruction, 'Do it.');
});

test('stamp: repeated accepted answers are dropped, the first stays (live failure 2026-12-06)', () => {
  assert.deepEqual(dedupeAccepted(['whose', 'Whose', ' WHOSE ', 'who’s', "who's"]), ['whose', 'who’s']);
  assert.equal(dedupeAccepted('not a list'), 'not a list');
  assert.deepEqual(dedupeAccepted([1, 1]), [1, 1], 'not strings: left for check() to report');
  for (const type of ['open-gap', 'word-form', 'error-hunt']) {
    const s = samples.find((x) => x.type === type);
    const data = sampleForPrompt(structuredClone(s));
    data.items[0].accepted = [data.items[0].accepted[0], data.items[0].accepted[0].toUpperCase()];
    if (data.example) data.example.accepted = [...data.example.accepted, data.example.accepted[0]];
    assert.match(checkGenerated({ ...s, ...data }).errors.join('\n'), /duplicate answer/, `${type} without stamp`);
    const b = stamp(data, s);
    assert.deepEqual(b.items[0].accepted, [s.items[0].accepted[0]], type);
    if (b.example) assert.deepEqual(b.example.accepted, s.example.accepted, `${type} example`);
    assert.deepEqual(checkGenerated(b).errors, [], type);
  }
});

test('mock: every type and kind passes check(), and the next mock does not repeat the last one', () => {
  for (const t of TYPE_IDS) for (const k of KINDS) {
    const req = { type: t, kind: k, level: 'B1', topicId: 'mock-topic' };
    const one = stamp(mockBlock(samples, req, 1), req);
    assert.deepEqual(checkGenerated(one).errors, [], `${t} ${k}`);
    const two = stamp(mockBlock(samples, req, 2), req);
    assert.deepEqual(checkGenerated(two, sentencesOf(one)).errors, [], `${t} ${k} second`);
    const linked = stamp(mockBlock(samples, { ...req, points: k === 'vocab' ? 12 : 3 }, 3), req);
    assert.deepEqual(checkGenerated(linked, [], k === 'vocab' ? 12 : 3).errors, [], `${t} ${k} linked`);
  }
});

test('prompts: every file has a version line, the block template fills completely', () => {
  const ids = ['system', 'block', 'kind-grammar', 'kind-vocab', 'seed-grammar', 'seed-vocab', 'match-topic', 'system-analysis', 'analysis', 'follow-up', ...TYPE_IDS];
  for (const id of ids) {
    const p = parsePrompt(readFileSync(new URL(`${id}.md`, promptDir), 'utf8'));
    assert.notEqual(p.version, '0', id);
    assert.ok(p.template.trim().length > 50, id);
  }
  const block = parsePrompt(readFileSync(new URL('block.md', promptDir), 'utf8')).template;
  const vars = Object.fromEntries([...block.matchAll(/\{\{(\w+)\}\}/g)].map((m) => [m[1], 'x']));
  assert.ok(['level', 'kind', 'topic', 'type', 'seed', 'typeRules', 'samples', 'avoid', 'repair'].every((k) => k in vars));
  assert.doesNotMatch(fill(block, vars), /\{\{/);
  // The follow-up request has every placeholder of a block request, plus the mistakes to practise (SPEC 8.5).
  const names = (id) => new Set([...parsePrompt(readFileSync(new URL(`${id}.md`, promptDir), 'utf8')).template.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]));
  const fu = names('follow-up');
  assert.ok([...Object.keys(vars), 'focus'].every((k) => fu.has(k)), 'follow-up placeholders');
  assert.deepEqual([...names('analysis')].sort(), ['finished', 'kind', 'level', 'mistakes', 'repair', 'seed', 'students', 'topic']);
  assert.equal(fill('{{a}} {{b}}', { a: 1 }), '1 {{b}}');
  assert.equal(avoidList([]), '(none yet)');
  assert.equal(avoidList(['a', 'b', 'c'], 2), '- c\n- b');
});

test('usage and cost', () => {
  assert.deepEqual(usageOf({ total_input_tokens: 1000, total_output_tokens: 500, total_thought_tokens: 200 }),
    { tokensIn: 1000, tokensOut: 500, tokensThinking: 200 });
  assert.equal(usageOf({ mock: true }).mock, true);
  assert.deepEqual(sumUsage([{ tokensIn: 1, tokensOut: 2, tokensThinking: null }, { tokensIn: 3, tokensOut: 4, tokensThinking: 5 }]),
    { tokensIn: 4, tokensOut: 6, tokensThinking: 5 });
  assert.equal(costOf({ tokensIn: 1e6, tokensOut: 1e6, tokensThinking: 0 }, { input: 0.75, output: 3.75 }), 4.5);
  assert.equal(costOf({ tokensIn: 1, tokensOut: 1, tokensThinking: 1 }, null), null);
});

test('text forms: only text blocks get one, and two text blocks on a sheet get different ones', () => {
  const types = ['mcq', 'text-gap', 'match', 'chips', 'text-gap'];
  assert.equal(textFormLine(types, 0), '');
  assert.equal(textFormLine(types, 2), '');
  const lines = [1, 3, 4].map((i) => textFormLine(types, i, TEXT_FORMS.length - 1));
  assert.ok(lines.every((l) => l.startsWith('- Text form: ')));
  assert.equal(new Set(lines).size, 3);
});

test('prompts: levels.md has rules for every level, and block, follow-up and seed requests take them', () => {
  const t = parsePrompt(readFileSync(new URL('levels.md', promptDir), 'utf8'));
  assert.notEqual(t.version, '0');
  const parts = t.template.split(/^## /m).filter((s) => s.trim());
  assert.deepEqual(parts.map((s) => s.split('\n')[0]), LEVELS);
  for (const s of parts) assert.match(s, /Running text \(text-gap, chips\): about \d+-\d+ words/, s.split('\n')[0]);
  for (const id of ['block', 'follow-up', 'seed-grammar', 'seed-vocab']) {
    assert.ok(parsePrompt(readFileSync(new URL(`${id}.md`, promptDir), 'utf8')).template.includes('{{levelRules}}'), id);
  }
  // The text length comes from the level, not from the type file.
  for (const id of ['text-gap', 'chips']) {
    assert.doesNotMatch(parsePrompt(readFileSync(new URL(`${id}.md`, promptDir), 'utf8')).template, /\d+-\d+ words/, id);
  }
});
