// A worksheet from the teacher's own material (SPEC 5.5): the upload limits, the reading answer, the approved
// seed, and the copy check by sentence fingerprints. No network, no Firebase.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  SOURCE_LIMITS, base64Bytes, pdfPages, checkFiles, readSchema, cleanSeed, tidySeed, checkSourceSeed, checkReadAnswer,
  sentenceKey, fingerprint, fingerprints, copiedSentences, copyErrors, checkSourceRequest, sourceTopicId, mockRead, seedSentences,
} from '../engines/source.js';
import { mockSeed, SEED_SCHEMAS } from '../engines/topics.js';
import { toModelSchema, sentencesOf } from '../engines/generate.js';
import { checkBlock } from '../engines/blocks/index.js';

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const b64 = (s) => Buffer.from(s, 'latin1').toString('base64');
const decode = (b) => Buffer.from(b, 'base64').toString('latin1');
const PNG = { mime: 'image/png', data: b64('\x89PNG fake image bytes') };
const pdf = (pages) => ({ mime: 'application/pdf', data: b64(`%PDF-1.4\n${Array.from({ length: pages }, (_, i) => `${i + 3} 0 obj << /Type /Page /Parent 2 0 R >> endobj`).join('\n')}\n2 0 obj << /Type /Pages /Count ${pages} >> endobj`) });
const B1 = JSON.parse(readFileSync(new URL('../samples/b1-grammar-present-perfect.json', import.meta.url), 'utf8')).blocks;

test('base64Bytes counts the decoded bytes', () => {
  for (const s of ['', 'a', 'ab', 'abc', 'abcd', 'hello world']) assert.equal(base64Bytes(b64(s)), s.length);
});

test('pdfPages reads the page objects, or the page tree count', () => {
  assert.equal(pdfPages(decode(pdf(1).data)), 1);
  assert.equal(pdfPages(decode(pdf(6).data)), 6);
  assert.equal(pdfPages('%PDF-1.7 << /Type /Pages /Kids [4 0 R] /Count 7 >>'), 7);
  assert.equal(pdfPages('%PDF-1.7 compressed, nothing to read'), null);
});

test('checkFiles: 1-3 images or 1 PDF of at most 4 pages, 8 MB together', () => {
  assert.ok(checkFiles([PNG], decode).ok);
  assert.ok(checkFiles([PNG, PNG, { ...PNG, mime: 'image/jpeg' }], decode).ok);
  assert.ok(checkFiles([pdf(4)], decode).ok);
  assert.deepEqual(checkFiles([], decode).errors, ['no-file']);
  assert.deepEqual(checkFiles([PNG, PNG, PNG, PNG], decode).errors, ['too-many-files']);
  assert.deepEqual(checkFiles([pdf(5)], decode).errors, ['too-many-pages']);
  assert.deepEqual(checkFiles([pdf(1), PNG], decode).errors, ['one-pdf']);
  assert.deepEqual(checkFiles([{ mime: 'image/gif', data: PNG.data }], decode).errors, ['file-type']);
  assert.deepEqual(checkFiles([{ mime: 'image/png', data: 'not base64!' }], decode).errors, ['file-type']);
  const big = 'A'.repeat(Math.ceil((SOURCE_LIMITS.bytes / 3) * 4) + 8);
  assert.deepEqual(checkFiles([{ mime: 'image/png', data: big }], decode).errors, ['too-large']);
  // only mime and data go on
  assert.deepEqual(Object.keys(checkFiles([{ ...PNG, name: 'page.png' }], decode).value[0]), ['mime', 'data']);
});

test('readSchema: one shape for both kinds, takes the asked kind, converts for the API', () => {
  assert.deepEqual(readSchema().properties.kind.enum, ['grammar', 'vocab']);
  assert.deepEqual(readSchema('vocab').properties.kind.enum, ['vocab']);
  assert.ok(!readSchema().required.includes('points'));
  const m = toModelSchema(readSchema());
  assert.ok(!JSON.stringify(m).includes('maxLength'));
});

test('mockRead passes the check, for both kinds', () => {
  for (const kind of ['grammar', 'vocab']) {
    const r = checkReadAnswer(mockRead(kind, mockSeed), hash, kind);
    assert.ok(r.ok, r.errors.join('; '));
    assert.equal(r.value.kind, kind);
    assert.equal(r.value.pageSentences.length, 2);
    assert.deepEqual(Object.keys(r.value.seed).sort(), kind === 'vocab' ? ['subtopics', 'words'] : ['points', 'scope']);
  }
});

test('checkReadAnswer: a refusal is a valid answer; a wrong seed or a copied example is not', () => {
  const no = checkReadAnswer({ verdict: 'reject', reason: 'This is a cooking recipe.', kind: 'vocab', level: 'B1', title: 'Recipe', pageSentences: [] }, hash);
  assert.ok(no.ok);
  assert.deepEqual(no.value, { verdict: 'reject', reason: 'This is a cooking recipe.' });

  const a = mockRead('grammar', mockSeed);
  const short = { ...a, points: a.points.slice(0, 2) };
  assert.ok(checkReadAnswer(short, hash).errors.some((e) => e.startsWith('points')));
  const copied = { ...a, pageSentences: [...a.pageSentences, a.points[0].examples[0].replace(/\*\*/g, '') + ' and more words'] };
  assert.ok(checkReadAnswer(copied, hash).ok, 'a different sentence is fine');
  const same = { ...a, points: a.points.map((p, i) => (i ? p : { ...p, examples: ['I **used to** live in a small village.'] })), pageSentences: ['I used to live in a small village.'] };
  assert.ok(checkReadAnswer(same, hash).errors.some((e) => e.includes('copies the material')));
  // another kind than asked
  assert.ok(!checkReadAnswer(mockRead('grammar', mockSeed), hash, 'vocab').ok);
});

test('cleanSeed and tidySeed keep only the seed fields, trimmed', () => {
  const g = mockSeed('grammar', 'X');
  assert.deepEqual(cleanSeed('grammar', { ...g, words: [1], verdict: 'ok' }), g);
  const t = tidySeed('grammar', { scope: '  Two   spaces. ', points: [{ title: ' A ', rule: 'R', examples: ['One.', ' ', 'Two.'], extra: 1 }] });
  assert.deepEqual(t, { scope: 'Two spaces.', points: [{ title: 'A', rule: 'R', examples: ['One.', 'Two.'] }] });
  assert.deepEqual(Object.keys(cleanSeed('vocab', mockSeed('vocab', 'X'))).sort(), ['subtopics', 'words']);
});

test('checkSourceSeed: the 5.4 rules (counts, no repeats, lengths)', () => {
  assert.ok(checkSourceSeed('vocab', mockSeed('vocab', 'X')).ok);
  const v = mockSeed('vocab', 'X');
  assert.ok(!checkSourceSeed('vocab', { ...v, words: v.words.slice(0, 11) }).ok);
  assert.ok(!checkSourceSeed('vocab', { ...v, words: [...v.words.slice(0, 12), v.words[0]] }).ok);
  const g = mockSeed('grammar', 'X');
  assert.ok(!checkSourceSeed('grammar', { ...g, points: g.points.map((p) => ({ ...p, rule: 'x'.repeat(301) })) }).ok);
  assert.ok(!checkSourceSeed('other', g).ok);
  // The seed schema is the one of the topic seed.
  assert.equal(SEED_SCHEMAS.grammar.properties.points.maxItems, 8);
});

test('sentenceKey: no case, punctuation, gaps, hints or numbering; short sentences do not count', () => {
  assert.equal(sentenceKey('1. She ___ (live) in London for ten years.'), 'she in london for ten years');
  assert.equal(sentenceKey('She {3} in London for ten years!'), 'she in london for ten years');
  assert.equal(sentenceKey('She’s lived in London, hasn’t she?'), "she's lived in london hasn't she");
  assert.equal(sentenceKey('I like it.'), '');
  assert.equal(fingerprint('I like it.', hash), '');
  assert.equal(fingerprint('She ___ in London for ten years.', hash), fingerprint('SHE  _____ IN LONDON FOR TEN YEARS', hash));
  assert.deepEqual(fingerprints(['A b c d.', 'a b c d', 'No.'], hash).length, 1);
});

test('copiedSentences finds the material in a block (by fingerprint), copyErrors names them', () => {
  const block = B1.find((b) => b.type === 'mcq');
  const s = sentencesOf(block);
  const page = fingerprints([s[2], 'A sentence from the book that is not on the sheet.'], hash);
  assert.deepEqual(copiedSentences(block, page, hash), [s[2]]);
  assert.equal(copyErrors(block, page, hash).length, 1);
  assert.deepEqual(copiedSentences(block, [], hash), []);
  const text = B1.find((b) => b.type === 'text-gap');
  const ts = sentencesOf(text).find((x) => sentenceKey(x));
  assert.equal(copiedSentences(text, fingerprints([ts.replace(/_/g, '___')], hash), hash).length, 1);
});

test('checkSourceRequest: the draft id, level, title, blocks and the edited seed', () => {
  const seed = mockSeed('grammar', 'X');
  const ok = { sourceId: 'abcdefghij12', level: 'A2', title: '  Used  to ', seed, blocks: ['mcq', 'word-form', 'chips'] };
  const r = checkSourceRequest(ok, 'grammar');
  assert.ok(r.ok, r.errors.join('; '));
  assert.equal(r.value.title, 'Used to');
  assert.ok(!checkSourceRequest({ ...ok, blocks: ['mcq'] }, 'grammar').ok);
  assert.ok(!checkSourceRequest({ ...ok, level: 'C2' }, 'grammar').ok);
  assert.ok(!checkSourceRequest({ ...ok, sourceId: '../x' }, 'grammar').ok);
  assert.ok(!checkSourceRequest({ ...ok, title: '' }, 'grammar').ok);
  assert.ok(checkSourceRequest(ok, 'vocab').errors.some((e) => e.startsWith('seed.')));
  // an edited example that is a sentence of the material
  const ex = seedSentences('grammar', seed)[0];
  const hashes = fingerprints([ex.replace(/\*\*/g, '') + ' at home today'], hash);
  const copied = { ...ok, seed: { ...seed, points: seed.points.map((p, i) => (i ? p : { ...p, examples: [`${ex} at home today`] })) } };
  assert.ok(checkSourceRequest(copied, 'grammar', { hashes, hash }).errors.some((e) => e.includes('sentence of the material')));
});

test('a block stamped with the source topic id passes the block check', () => {
  const block = { ...B1[0], topicId: sourceTopicId('grammar') };
  assert.ok(checkBlock(block).ok);
});
