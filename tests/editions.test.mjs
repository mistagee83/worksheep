import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CODE_ALPHABET, CODE_LENGTH, isCode, normaliseCode, randomCode, checkLabel, normaliseNick, nickKey, uniqueNick,
  checkShare, closesAtFor, isOpen, HOMEWORK_DAYS, ROOM_HOURS, cleanAnswers, students, missedItems, resultsCsv, durationOf, fmtDuration, deleteAtFrom, vaultOf, itemText, itemKey, NICK_MAX,
  sweepBefore, expiresAt, mayHaveExpired, retentionPlan,
} from '../engines/editions.js';
import { scoreBlock } from '../engines/blocks/index.js';

const sheet = (f) => JSON.parse(readFileSync(new URL(`../samples/${f}`, import.meta.url), 'utf8'));
const B1 = sheet('b1-grammar-present-perfect.json').blocks;

test('codes: 5 characters, no look-alike characters, typed codes are cleaned', () => {
  assert.equal(CODE_LENGTH, 5);
  for (const c of '01OIL') assert.equal(CODE_ALPHABET.includes(c), false);
  let i = 0;
  const seq = () => [0, 0.5, 0.999, 0.2, 0.7, 0.3][i++ % 6];
  const code = randomCode(seq);
  assert.equal(isCode(code), true);
  assert.equal(normaliseCode(' ab-c2 3d '), 'ABC23');
  assert.equal(isCode('ABC1D'), false);
  assert.equal(isCode('ABCD'), false);
  assert.equal(isCode('ABCDEF'), false);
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

test('rooms and homework: a room is open 24 hours, homework 1-30 days (7 by default)', () => {
  assert.deepEqual(checkShare({}), { ok: true, value: { mode: 'room', days: null } });
  assert.deepEqual(checkShare({ mode: 'room', days: 5 }), { ok: true, value: { mode: 'room', days: null } });
  assert.deepEqual(checkShare({ mode: 'homework' }), { ok: true, value: { mode: 'homework', days: HOMEWORK_DAYS.default } });
  assert.deepEqual(checkShare({ mode: 'homework', days: 30 }).value.days, 30);
  for (const days of [0, 31, 2.5, '3']) assert.equal(checkShare({ mode: 'homework', days }).ok, false, String(days));
  assert.equal(checkShare({ mode: 'party' }).ok, false);
  const t0 = new Date('2026-11-28T10:00:00Z');
  assert.equal(closesAtFor({ mode: 'room' }, t0).toISOString(), '2026-11-29T10:00:00.000Z');
  assert.equal(ROOM_HOURS, 24);
  assert.equal(closesAtFor({ mode: 'homework', days: 3 }, t0).toISOString(), '2026-12-01T10:00:00.000Z');
});

test('open: status open and before the closing time; no closing time means closed', () => {
  const now = Date.UTC(2026, 10, 28, 12);
  assert.equal(isOpen({ status: 'open', closesAt: now + 1 }, now), true);
  assert.equal(isOpen({ status: 'open', closesAt: now }, now), false);
  assert.equal(isOpen({ status: 'closed', closesAt: now + 1e6 }, now), false);
  assert.equal(isOpen({ status: 'open' }, now), false);
  assert.equal(isOpen({ status: 'open', closesAt: new Date(now + 5) }, now), true);
  assert.equal(isOpen({ status: 'open', closesAt: { _seconds: now / 1000 + 60 } }, now), true);
  assert.equal(isOpen({ status: 'open', closesAt: new Date(now + 5).toISOString() }, now), true);
});

// ---- retention (SPEC 10, 14/8; audit X-3) -------------------------------------------------------------------

const DAY = 86400e3;
const T0 = Date.UTC(2026, 0, 10); // an edition opened on 10 Jan 2026, homework for 30 days
const ed = (over = {}) => ({ status: 'closed', openedAt: new Date(T0), closesAt: new Date(T0 + 30 * DAY), nicks: { devA: 'Anna', devB: 'Ben' }, ...over });
const att = (id, deviceUid, startedMs, finished = true) => ({ id, deviceUid, startedAt: new Date(startedMs), deleteAt: deleteAtFrom(new Date(startedMs)), ...(finished ? { finishedAt: new Date(startedMs + 600e3) } : {}) });

test('retention: the clean-up query reaches every edition whose first attempt may have expired', () => {
  const now = new Date(Date.UTC(2027, 0, 10, 3));
  const bound = sweepBefore(now).getTime();
  // An edition opened exactly 12 months ago whose last attempt came at the end of a 30-day homework.
  assert.ok(T0 + 30 * DAY <= bound);
  // An edition whose last attempt is a year and a day younger is not read yet.
  assert.ok(T0 + 33 * DAY > bound);
  assert.equal(mayHaveExpired(ed(), now.getTime()), true);
  assert.equal(mayHaveExpired(ed({ openedAt: new Date(T0 + 5 * DAY) }), now.getTime()), false);
  assert.equal(mayHaveExpired({ createdAt: new Date(T0) }, now.getTime()), true); // no openedAt: createdAt
  assert.equal(mayHaveExpired({}, now.getTime()), true); // nothing known: look
  assert.equal(expiresAt({ startedAt: new Date(T0) }), deleteAtFrom(new Date(T0)).getTime()); // an attempt without deleteAt
});

test('retention: a device with no attempt left leaves; the others stay; an open edition is skipped', () => {
  const attempts = [att('devA_1', 'devA', T0 + DAY), att('devA_2', 'devA', T0 + 2 * DAY, false), att('devB_1', 'devB', T0 + 20 * DAY)];
  const now = deleteAtFrom(new Date(T0 + 2 * DAY)).getTime(); // Anna's attempts are due, Ben's is not
  const p = retentionPlan(ed(), attempts, now);
  assert.deepEqual(p, { skip: false, expired: ['devA_1', 'devA_2'], gone: ['devA'], purge: false, finished: 1 });
  // Already deleted by the TTL: the nickname still goes.
  assert.deepEqual(retentionPlan(ed(), attempts.slice(2), now).gone, ['devA']);
  // Nothing due: nothing to do.
  const early = retentionPlan(ed(), attempts, T0 + 300 * DAY);
  assert.deepEqual([early.expired, early.gone, early.purge], [[], [], false]);
  assert.equal(retentionPlan(ed({ status: 'open', closesAt: new Date(now + DAY) }), attempts, now).skip, true);
});

test('retention: an edition with no attempt left is purged', () => {
  const attempts = [att('devA_1', 'devA', T0 + DAY), att('devB_1', 'devB', T0 + 20 * DAY)];
  const now = deleteAtFrom(new Date(T0 + 20 * DAY)).getTime();
  const p = retentionPlan(ed(), attempts, now);
  assert.equal(p.purge, true);
  assert.deepEqual(p.expired, ['devA_1', 'devB_1']);
  assert.deepEqual(p.gone.sort(), ['devA', 'devB']);
  assert.equal(p.finished, 0);
  // The TTL got there first: still purged, every nickname goes.
  assert.deepEqual(retentionPlan(ed(), [], now), { skip: false, expired: [], gone: ['devA', 'devB'], purge: true, finished: 0 });
});
