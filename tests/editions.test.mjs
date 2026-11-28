import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CODE_ALPHABET, CODE_LENGTH, isCode, normaliseCode, randomCode, checkLabel, normaliseNick, nickKey, uniqueNick,
  cleanAnswers, students, missedItems, resultsCsv, durationOf, fmtDuration, deleteAtFrom, vaultOf, itemText, itemKey, NICK_MAX,
} from '../engines/editions.js';
import { scoreBlock } from '../engines/blocks/index.js';

const sheet = (f) => JSON.parse(readFileSync(new URL(`../samples/${f}`, import.meta.url), 'utf8'));
const B1 = sheet('b1-grammar-present-perfect.json').blocks;

test('codes: 6 characters, no look-alike characters, typed codes are cleaned', () => {
  assert.equal(CODE_LENGTH, 6);
  for (const c of '01OIL') assert.equal(CODE_ALPHABET.includes(c), false);
  let i = 0;
  const seq = () => [0, 0.5, 0.999, 0.2, 0.7, 0.3][i++ % 6];
  const code = randomCode(seq);
  assert.equal(isCode(code), true);
  assert.equal(normaliseCode(' ab-c2 3d '), 'ABC23D');
  assert.equal(isCode('ABC1DE'), false);
  assert.equal(isCode('ABCDE'), false);
  for (let k = 0; k < 200; k += 1) assert.equal(isCode(randomCode()), true);
});

test('label: optional, trimmed, at most 60 characters', () => {
  assert.deepEqual(checkLabel(undefined), { ok: true, value: '' });
  assert.deepEqual(checkLabel('  9.B   Monday '), { ok: true, value: '9.B Monday' });
  assert.equal(checkLabel('x'.repeat(61)).ok, false);
  assert.equal(checkLabel(5).ok, false);
});

test('nicknames: trimmed, no markup, at most 20 characters; the same name on another device gets (2)', () => {
  assert.equal(normaliseNick('  <b>Anna</b>  K. '), 'bAnna/b K.');
  assert.equal(normaliseNick('x'.repeat(30)).length, NICK_MAX);
  assert.equal(nickKey(' Big  Ben '), nickKey('bigben'));
  assert.equal(uniqueNick('Anna', ['Peti']), 'Anna');
  assert.equal(uniqueNick('anna', ['Anna']), 'anna (2)');
  assert.equal(uniqueNick('Anna', ['Anna', 'Anna (2)']), 'Anna (3)');
  const long = uniqueNick('x'.repeat(20), ['x'.repeat(20)]);
  assert.equal(long.length, NICK_MAX);
  assert.ok(long.endsWith(' (2)'));
});

test('answers: only the block item ids, sane strings, whole-number error-hunt spans', () => {
  const mcq = B1.find((b) => b.type === 'mcq');
  const id = mcq.items[0].id;
  assert.deepEqual(cleanAnswers(mcq, { [id]: 'has', nope: 'x', [mcq.items[1].id]: 5 }), { [id]: 'has' });
  assert.equal(cleanAnswers(mcq, { [id]: 'y'.repeat(500) })[id].length, 120);
  assert.deepEqual(cleanAnswers(mcq, null), {});
  assert.deepEqual(cleanAnswers(mcq, ['has']), {});
  const eh = sheet('b2-grammar-conditionals.json').blocks.find((b) => b.type === 'error-hunt');
  const e = eh.items[0].id;
  assert.deepEqual(cleanAnswers(eh, { [e]: { start: 1, end: 2, text: 'had' } }), { [e]: { start: 1, end: 2, text: 'had' } });
  assert.deepEqual(cleanAnswers(eh, { [e]: { start: 2, end: 1, text: 'had' } }), {});
  assert.deepEqual(cleanAnswers(eh, { [e]: { start: '1', end: 2, text: 'had' } }), {});
  assert.deepEqual(cleanAnswers(eh, { [e]: 'had' }), {});
  // A cleaned perfect answer still scores in full.
  const full = Object.fromEntries(mcq.items.map((it) => [it.id, it.answer]));
  assert.equal(scoreBlock(mcq, cleanAnswers(mcq, full)).points, mcq.items.length);
});

const at = (deviceUid, tr, total, start, extra = {}) => ({ deviceUid, try: tr, nickname: deviceUid.toUpperCase(), total, startedAt: start, ...extra });

test('results: one row per device, first and best attempt, in start order', () => {
  const rows = students([at('b', 1, 4, 2000), at('a', 2, 9, 5000), at('a', 1, 6, 1000), at('a', 3, 9, 7000)]);
  assert.deepEqual(rows.map((r) => r.deviceUid), ['a', 'b']);
  assert.equal(rows[0].tries, 3);
  assert.equal(rows[0].first.try, 1);
  assert.equal(rows[0].best.try, 2); // the earlier one of two equal bests
  assert.equal(rows[1].best, rows[1].first);
});

test('time: finished attempts only, as min:s', () => {
  assert.equal(durationOf({ startedAt: 1000, finishedAt: 126000 }), 125000);
  assert.equal(durationOf({ startedAt: 1000 }), null);
  assert.equal(fmtDuration(125000), '2:05');
  assert.equal(fmtDuration(3725000), '62:05');
  assert.equal(fmtDuration(null), '');
  assert.equal(deleteAtFrom(new Date('2026-11-28T10:00:00Z')).toISOString(), '2027-11-28T10:00:00.000Z');
});

test('most-missed items: counted over saved blocks only, most missed first', () => {
  const [b0, b1] = B1;
  const attempts = [
    { blocks: { 0: { wrong: [b0.items[2].id, b0.items[0].id] }, 1: { wrong: [] } } },
    { blocks: { 0: { wrong: [b0.items[2].id] } } },
    { blocks: {} },
  ];
  const m = missedItems([b0, b1], attempts);
  assert.equal(m.length, 2);
  assert.deepEqual([m[0].id, m[0].n, m[0].of], [b0.items[2].id, 2, 2]);
  assert.equal(m[0].text, itemText(b0, b0.items[2]));
  assert.equal(m[0].key, itemKey(b0, b0.items[2]));
  assert.equal(missedItems([b0], attempts, 1).length, 1);
});

test('item text and key for every type', () => {
  for (const f of ['b1-grammar-present-perfect.json', 'b2-grammar-conditionals.json', 'a2-vocab-food.json', 'b2-vocab-work.json']) {
    for (const b of sheet(f).blocks) {
      for (const it of b.items) {
        assert.ok(itemText(b, it).length > 0, `${b.type} text`);
        assert.ok(String(itemKey(b, it)).length > 0, `${b.type} key`);
      }
    }
  }
});

test('CSV: header, first attempt blocks, best and tries; formulas are defused', () => {
  const rows = students([
    at('a', 1, 5, Date.UTC(2026, 10, 28, 9, 0), { nickname: '=HYPERLINK("x")', blocks: { 0: { score: 3 }, 1: { score: 2 } }, finishedAt: Date.UTC(2026, 10, 28, 9, 7, 30) }),
    at('a', 2, 7, Date.UTC(2026, 10, 28, 9, 10)),
    at('b', 1, 1, Date.UTC(2026, 10, 28, 9, 1), { nickname: 'Bea, the "best"', blocks: { 0: { score: 1 } } }),
  ]);
  const csv = resultsCsv(rows, [5, 4]);
  const lines = csv.replace(/^﻿/, '').trim().split('\r\n');
  assert.equal(lines[0], 'Nickname,Score,Out of,Best score,Tries,Block 1 (5),Block 2 (4),Time (min:s),Status,Started (UTC)');
  assert.equal(lines[1], `"'=HYPERLINK(""x"")",5,9,7,2,3,2,7:30,Finished,2026-11-28 09:00`);
  assert.equal(lines[2], '"Bea, the ""best""",1,9,1,1,1,,,In progress,2026-11-28 09:01');
});

test('vault copy: grammar points or word cards, nothing else from the seed', () => {
  const g = vaultOf('grammar', { scope: 'S', points: [{ title: 'T', rule: 'R', examples: ['E'], extra: 1 }] });
  assert.deepEqual(g, { kind: 'grammar', scope: 'S', points: [{ title: 'T', rule: 'R', examples: ['E'] }] });
  const v = vaultOf('vocab', { words: [{ word: 'w', meaning: 'm', example: 'e' }], subtopics: ['a'] });
  assert.deepEqual(v, { kind: 'vocab', words: [{ word: 'w', meaning: 'm', example: 'e' }] });
  assert.equal(vaultOf('vocab', null), null);
});
