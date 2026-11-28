import { test } from 'node:test';
import assert from 'node:assert/strict';
import { play, news, levelOf, levelInfo, levelSteps, trophyList, checkOrder, LEVELS, XP_PER_CORRECT } from '../engines/game.js';

const block = (index, marks) => ({ index, items: [...marks].map((m) => ({ correct: m === '1' })) });

test('levels: 5 sheep levels scaled to the sheet, a perfect sheet reaches the last', () => {
  assert.deepEqual(LEVELS.map((l) => l.name), ['Lamb', 'Woolly', 'Fluffy', 'Flock leader', 'Golden fleece']);
  assert.deepEqual(levelSteps(20), [0, 30, 70, 120, 170]);
  for (const items of [15, 21, 30, 60]) {
    assert.equal(levelOf(items * XP_PER_CORRECT, items), 4, String(items));
    assert.equal(levelOf(0, items), 0);
  }
  assert.equal(levelOf(29, 20), 0);
  assert.equal(levelOf(30, 20), 1);
  const i = levelInfo(50, 20);
  assert.equal(i.name, 'Woolly');
  assert.deepEqual(i.next, { name: 'Fluffy', xp: 70 });
  assert.equal(i.share, 0.5);
  assert.equal(levelInfo(200, 20).next, null);
});

test('streak: counts in item order across blocks, a wrong answer resets it', () => {
  const s = play([block(0, '1101'), block(1, '111')], { blocks: 3 });
  assert.equal(s.streak, 4);
  assert.equal(s.best, 4);
  assert.equal(s.xp, 6 * XP_PER_CORRECT);
  assert.equal(s.correct, 6);
  assert.equal(s.answered, 7);
  assert.equal(play([block(0, '11110')], { blocks: 1 }).streak, 0);
  assert.equal(play([block(0, '11110')], { blocks: 1 }).best, 4);
});

test('trophies: first, flawless per block, finished, perfect, streaks, comeback, curious', () => {
  assert.deepEqual([...play([], { blocks: 2 }).trophies], []);
  const half = play([block(1, '0111')], { blocks: 2 });
  assert.deepEqual([...half.trophies].sort(), ['comeback', 'first']);
  const all = play([block(0, '11111'), block(1, '111111')], { blocks: 2, vault: true, help: true });
  assert.deepEqual([...all.trophies].sort(), ['curious', 'finished', 'first', 'flawless-0', 'flawless-1', 'perfect', 'streak-10', 'streak-5']);
  const notPerfect = play([block(0, '11111'), block(1, '110')], { blocks: 2 });
  assert.ok(notPerfect.trophies.has('finished'));
  assert.ok(!notPerfect.trophies.has('perfect'));
  assert.ok(!notPerfect.trophies.has('flawless-1'));
  // Curious mind only with the vault on.
  assert.ok(!play([], { blocks: 1, help: true }).trophies.has('curious'));
  assert.equal(trophyList(3, false).length, 3 + 6);
  assert.equal(trophyList(3, true).length, 3 + 7);
  assert.equal(new Set(trophyList(6, true).map((t) => t.id)).size, 6 + 7);
});

test('news: the goal, a level up and new trophies, once', () => {
  const opts = { items: 10, goal: 5, blocks: 2 };
  const a = play([block(0, '1111')], { blocks: 2 });
  const b = play([block(0, '1111'), block(1, '111111')], { blocks: 2 });
  const n = news(a, b, opts);
  assert.equal(n[0].kind, 'goal');
  assert.deepEqual(n.filter((x) => x.kind === 'level').map((x) => x.name), ['Golden fleece']);
  assert.deepEqual(n.filter((x) => x.kind === 'trophy').map((x) => x.id), ['flawless-1', 'finished', 'perfect', 'streak-5', 'streak-10']);
  assert.deepEqual(news(b, b, opts), []);
  // No goal without the streak option.
  assert.ok(!news(a, b, { ...opts, goal: null }).some((x) => x.kind === 'goal'));
});

test('check order: saved blocks by savedAt, then index', () => {
  assert.deepEqual(checkOrder({ 0: { savedAt: 30 }, 1: { savedAt: 10 }, 2: { savedAt: 20 } }), [1, 2, 0]);
  assert.deepEqual(checkOrder({ 2: {}, 0: {} }), [0, 2]);
  assert.deepEqual(checkOrder(undefined), []);
});

test('per-item checking: a wrong try resets, a fix is 5 XP and no step, the first try counts for flawless', () => {
  const t = (correct, retry = false) => ({ type: 'try', block: 0, correct, retry });
  const ev = [t(true), t(true), t(false), t(true, true), t(true), { type: 'done', block: 0, items: [{ correct: true }, { correct: true }, { correct: false }, { correct: true }] }];
  const s = play(ev, { blocks: 1 });
  assert.equal(s.xp, 3 * 10 + 5);
  assert.equal(s.streak, 1);
  assert.equal(s.best, 2);
  assert.equal(s.answered, 4);
  assert.equal(s.correct, 3);
  assert.ok(s.trophies.has('comeback'));
  assert.ok(s.trophies.has('finished'));
  assert.ok(!s.trophies.has('flawless-0'));
  assert.ok(!s.trophies.has('perfect'));
  // A wrong try and then a reveal (no fix): no XP, no comeback.
  const r = play([t(false), t(false), { type: 'done', block: 0, items: [{ correct: false }] }], { blocks: 1 });
  assert.equal(r.xp, 0);
  assert.ok(!r.trophies.has('comeback'));
});
