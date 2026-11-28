// The sheet renderer's pure helpers (public/js/sheet/dom.js): no DOM needed for these.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { textParts, shuffled, splitGap, nextSpan } from '../public/js/sheet/dom.js';

const SAMPLES = new URL('../samples/', import.meta.url);
const blocks = readdirSync(SAMPLES).filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(new URL(f, SAMPLES), 'utf8')).blocks);

test('textParts(): paragraphs of text and gaps, in order', () => {
  assert.deepEqual(textParts('A {1} b.\nC {2}{3}'), [['A ', { gap: '1' }, ' b.'], ['C ', { gap: '2' }, { gap: '3' }]]);
});

test('textParts() finds every gap of every sample text, in item order', () => {
  for (const b of blocks.filter((x) => x.text)) {
    const gaps = textParts(b.text).flat().filter((p) => typeof p === 'object').map((p) => p.gap);
    assert.deepEqual(gaps, b.items.map((i) => i.id), b.topicId);
  }
});

test('splitGap(): the text before and after the ___ gap', () => {
  assert.deepEqual(splitGap('I ___ here.'), ['I ', ' here.']);
  for (const b of blocks) for (const i of b.items) if (i.prompt) assert.equal(splitGap(i.prompt).join('___'), i.prompt);
});

test('shuffled(): same seed, same order; a different seed changes it; nothing lost', () => {
  const list = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  assert.deepEqual(shuffled(list, 's1'), shuffled(list, 's1'));
  assert.notDeepEqual(shuffled(list, 's1'), shuffled(list, 's2'));
  assert.deepEqual([...shuffled(list, 's1')].sort(), list);
  assert.deepEqual(list, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']); // the input is not changed
});

test('error-hunt marking: extend next to the mark, trim at its ends, start again elsewhere, at most 3 words', () => {
  const nextSpan3 = (sp, i) => nextSpan(sp, i, 3);
  let s = nextSpan3(null, 2);
  assert.deepEqual(s, { start: 2, end: 3 });
  s = nextSpan3(s, 3); assert.deepEqual(s, { start: 2, end: 4 });
  s = nextSpan3(s, 1); assert.deepEqual(s, { start: 1, end: 4 });
  assert.deepEqual(nextSpan3(s, 4), { start: 4, end: 5 }); // full: a new mark
  assert.deepEqual(nextSpan3(s, 2), { start: 2, end: 3 }); // the middle: a new mark
  s = nextSpan3(s, 1); assert.deepEqual(s, { start: 2, end: 4 }); // an end: trimmed
  assert.deepEqual(nextSpan3(s, 7), { start: 7, end: 8 });
  assert.equal(nextSpan3({ start: 5, end: 6 }, 5), null); // the only word: unmarked
});
