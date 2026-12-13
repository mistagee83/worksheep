// The mixed worksheet (SPEC 5.6): grammar in the words of a vocabulary topic. Request check, the mixed grammar
// block's own key, the context lines of the prompt, the title, both vaults, and the analysis and follow-up pieces.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkRequest, blockKeyOf, keyParts, slotsOf, fill, parsePrompt } from '../engines/generate.js';
import { contextLines, mockSeed } from '../engines/topics.js';
import { sheetTitle, lookLabels, TITLE_MAX, VAULT } from '../engines/worksheet.js';
import { vaultOf } from '../engines/editions.js';
import { seedList, seedCount, seedNames, checkFollowUp, focusLines, slotsOfBlocks, analysisSchema, checkAnalysis } from '../engines/analysis.js';

const G = 'grammar-present-perfect-simple';
const V = 'vocab-travel';
const mixed = (blocks, extra = {}) => ({ level: 'B1', kind: 'mixed', topicId: G, contextTopicId: V, blocks, ...extra });

test('request: a mixed sheet has a grammar topic, a vocabulary topic and a kind on every block', () => {
  const ok = checkRequest(mixed([{ type: 'mcq', kind: 'grammar' }, { type: 'match', kind: 'vocab' }, { type: 'mcq', kind: 'vocab' }]));
  assert.ok(ok.ok, ok.errors.join('; '));
  assert.deepEqual(ok.value, { level: 'B1', kind: 'mixed', topicId: G, contextTopicId: V, blocks: ['mcq', 'match', 'mcq'], kinds: ['grammar', 'vocab', 'vocab'] });
  // A plain sheet keeps its shape; every block has the sheet's kind.
  const plain = checkRequest({ level: 'B1', kind: 'grammar', topicId: G, blocks: ['mcq', 'chips', 'match'] });
  assert.deepEqual(plain.value, { level: 'B1', kind: 'grammar', topicId: G, contextTopicId: null, blocks: ['mcq', 'chips', 'match'], kinds: ['grammar', 'grammar', 'grammar'] });
});

test('request: the wrong topics, a missing kind or a one-kind mixed sheet are refused', () => {
  const three = [{ type: 'mcq', kind: 'grammar' }, { type: 'match', kind: 'vocab' }, { type: 'chips', kind: 'grammar' }];
  assert.ok(checkRequest(mixed(three, { topicId: V })).errors.includes('topicId: not a topic of this kind'));
  assert.ok(checkRequest(mixed(three, { contextTopicId: G })).errors.includes('contextTopicId: not a vocabulary topic id'));
  assert.ok(checkRequest(mixed(three, { contextTopicId: undefined })).errors.includes('contextTopicId: not a vocabulary topic id'));
  assert.ok(checkRequest(mixed([...three.slice(0, 2), { type: 'chips' }])).errors.includes('blocks[2].kind: not one of grammar, vocab'));
  assert.ok(checkRequest(mixed(['mcq', 'match', 'chips'])).errors.some((e) => e.startsWith('blocks[0]')));
  const allGrammar = checkRequest(mixed(three.map((b) => ({ ...b, kind: 'grammar' }))));
  assert.ok(allGrammar.errors.includes('blocks: a mixed sheet needs a grammar block and a vocabulary block'));
  // A plain sheet takes no context topic, and a list of objects is not a plain sheet's block list.
  assert.equal(checkRequest({ level: 'B1', kind: 'grammar', topicId: G, blocks: three }).ok, false);
});

test('block key: a mixed grammar block has its own key with the context topic; it splits back', () => {
  const plain = blockKeyOf({ level: 'B1', kind: 'grammar', topicId: G, type: 'mcq' });
  const ctx = blockKeyOf({ level: 'B1', kind: 'grammar', topicId: G, type: 'mcq', contextTopicId: V });
  assert.equal(plain, `b1_grammar_${G}_mcq`);
  assert.equal(ctx, `b1_grammar_${G}_mcq_${V}`);
  assert.notEqual(plain, ctx);
  assert.deepEqual(keyParts(ctx), { level: 'B1', kind: 'grammar', topicId: G, type: 'mcq', contextTopicId: V });
  assert.deepEqual(keyParts(plain), { level: 'B1', kind: 'grammar', topicId: G, type: 'mcq', contextTopicId: null });
  assert.ok(/^[a-z0-9_-]{5,200}$/.test(ctx), 'the report callable takes the key');
});

test('slots: a mixed sheet\'s vocab block is a plain vocab block; its grammar block carries the context', () => {
  const v = checkRequest(mixed([{ type: 'mcq', kind: 'grammar' }, { type: 'mcq', kind: 'vocab' }, { type: 'text-gap', kind: 'grammar' }])).value;
  const s = slotsOf(v);
  assert.deepEqual(s.map((x) => [x.kind, x.topicId, x.contextTopicId]), [['grammar', G, V], ['vocab', V, null], ['grammar', G, V]]);
  assert.equal(s[1].key, blockKeyOf({ level: 'B1', kind: 'vocab', topicId: V, type: 'mcq' }));
  assert.equal(s[0].key, `b1_grammar_${G}_mcq_${V}`);
  const p = slotsOf(checkRequest({ level: 'A2', kind: 'vocab', topicId: V, blocks: ['mcq', 'match', 'chips'] }).value);
  assert.deepEqual(p.map((x) => x.key), ['mcq', 'match', 'chips'].map((type) => blockKeyOf({ level: 'A2', kind: 'vocab', topicId: V, type })));
});

test('prompt: block.md and follow-up.md take the context; a plain block gets an empty line', () => {
  const seed = mockSeed('vocab', 'Travel');
  const lines = contextLines('Travel', seed, 'at the airport');
  assert.match(lines, /vocabulary topic "Travel"/);
  assert.match(lines, /mock word 1, mock word 2/);
  assert.match(lines, /Situation for this block: at the airport/);
  assert.match(lines, /never of these words/);
  assert.equal(contextLines('Travel', null), '');
  for (const id of ['block', 'follow-up']) {
    const p = parsePrompt(readFileSync(new URL(`../functions/prompts/${id}.md`, import.meta.url), 'utf8'));
    assert.ok(p.template.includes('{{context}}'), id);
    assert.ok(!fill(p.template, { context: lines }).includes('{{context}}'), id);
  }
  assert.ok(Number(parsePrompt(readFileSync(new URL('../functions/prompts/block.md', import.meta.url), 'utf8')).version) >= 6);
});

test('title: "<grammar topic>: <vocabulary topic>", cut at a word to fit', () => {
  assert.equal(sheetTitle('Present perfect simple', 'Travel'), 'Present perfect simple: Travel');
  assert.equal(sheetTitle('Travel'), 'Travel');
  const long = sheetTitle('Present perfect simple or past simple with time phrases', 'Shopping and money in everyday life');
  assert.ok(long.length <= TITLE_MAX, long);
  assert.ok(long.endsWith('…') && long.startsWith('Present perfect simple or past simple with time phrases:'), long);
});

test('vault: a mixed sheet has both vaults, and the labels say so', () => {
  const v = vaultOf('mixed', { grammar: mockSeed('grammar', 'X'), vocab: mockSeed('vocab', 'Y') });
  assert.equal(v.kind, 'mixed');
  assert.equal(v.grammar.kind, 'grammar');
  assert.equal(v.grammar.points.length, 3);
  assert.equal(v.vocab.kind, 'vocab');
  assert.equal(v.vocab.words.length, 12);
  assert.deepEqual(vaultOf('mixed', { grammar: mockSeed('grammar', 'X'), vocab: null }).vocab, null);
  assert.equal(vaultOf('mixed', { grammar: null, vocab: null }), null);
  assert.deepEqual(lookLabels({ vault: true, game: {} }, 'mixed'), [VAULT.mixed.label]);
});

test('analysis: one numbered list, grammar points first, then the words', () => {
  const seed = { grammar: mockSeed('grammar', 'X'), vocab: mockSeed('vocab', 'Y') };
  const list = seedList('mixed', seed);
  assert.match(list, /^What the topic covers/);
  assert.match(list, /\n3\. Mock signal words/);
  assert.match(list, /\n4\. mock word 1\n/);
  assert.match(list, /\n15\. mock word 12$/);
  assert.equal(seedCount('mixed', seed), 15);
  assert.equal(seedCount('grammar', seed.grammar), 3);
  assert.equal(seedCount('vocab', null), 0);
  assert.equal(seedList('vocab', seed.vocab).split('\n')[1], '1. mock word 1');
  const names = seedNames('mixed', seed);
  assert.equal(names.length, 15);
  assert.equal(names[0], 'the grammar point "Mock form"');
  assert.equal(names[3], 'the word "mock word 1"');
  // A pattern may name a word past 16 on a full mixed list (8 points + 16 words).
  const schema = analysisSchema(24);
  assert.equal(schema.properties.patterns.items.properties.points.items.maximum, 24);
  const data = { groups: [{ id: 'w1' }] };
  const answer = { patterns: [{ name: 'Word order', answers: ['w1'], examples: ['w1'], tip: 'Go over it.', points: [20] }] };
  assert.equal(checkAnalysis(answer, data, 24).ok, true);
  assert.equal(checkAnalysis(answer, data, 15).ok, false);
});

test('follow-up: a mixed sheet\'s follow-up keeps a kind on every block, of any mix', () => {
  const blocks = [{ type: 'mcq', kind: 'grammar' }, { type: 'mcq', kind: 'grammar' }, { type: 'chips', kind: 'grammar' }];
  const r = checkFollowUp({ patterns: [0], blocks }, 2, true);
  assert.ok(r.ok, r.errors.join('; '));
  assert.deepEqual(r.value, { patterns: [0], blocks: ['mcq', 'mcq', 'chips'], kinds: ['grammar', 'grammar', 'grammar'] });
  assert.ok(checkFollowUp({ patterns: [0], blocks: [...blocks.slice(0, 2), { type: 'chips', kind: 'reading' }] }, 2, true).errors.includes('blocks[2].kind: not one of grammar, vocab'));
  assert.equal(checkFollowUp({ patterns: [0], blocks: ['mcq', 'mcq', 'chips'] }, 2).value.kinds, null);
  assert.deepEqual(slotsOfBlocks([{ type: 'mcq', kind: 'vocab', items: [] }, null, { type: 'essay', kind: 'grammar' }]), [{ type: 'mcq', kind: 'vocab' }]);
  const seed = { grammar: mockSeed('grammar', 'X'), vocab: mockSeed('vocab', 'Y') };
  const p = { name: 'Since or for', tip: 'Contrast them.', points: [3, 5], examples: [] };
  assert.match(focusLines([p], seedNames('mixed', seed)), /It is about: the grammar point "Mock signal words"; the word "mock word 2"/);
  assert.match(focusLines([p]), /Topic points: 3, 5/);
});
