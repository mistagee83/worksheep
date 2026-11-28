import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  checkLook, checkTitle, swapCost, freeSwapsLeft, isHttpsUrl, FREE_SWAPS, STREAK_GOAL, SKIN_IDS, GAME_IDS, lookLabels, rewardPath,
} from '../engines/worksheet.js';

const OFF = { streak: false, levels: false, trophies: false };
const streak = (extra = {}) => ({ game: { streak: true, reward: { kind: 'text', text: 'x' }, ...extra } });

test('look: defaults to the Hub skin, no game option and no vault', () => {
  assert.deepEqual(checkLook({}), { ok: true, errors: [], value: { skin: 'hub', game: OFF, vault: false } });
  assert.deepEqual(SKIN_IDS, ['hub', 'notebook', 'comic', 'meadow', 'night', 'arcade']);
  assert.deepEqual(GAME_IDS, ['streak', 'levels', 'trophies']);
});

test('look: the game options and the vault combine; anything else is an error', () => {
  const all = checkLook({ game: { levels: true, trophies: true, streak: true, reward: { kind: 'text', text: 'Well done' } }, vault: true });
  assert.equal(all.ok, true);
  assert.deepEqual(all.value, { skin: 'hub', vault: true, game: { streak: true, levels: true, trophies: true, streakGoal: STREAK_GOAL.default, reward: { kind: 'text', text: 'Well done' } } });
  assert.equal(checkLook({ skin: 'notebook' }).ok, true);
  assert.equal(checkLook({ skin: 'paper' }).ok, false);
  assert.equal(checkLook({ game: { levels: 'yes' } }).ok, false);
  assert.equal(checkLook({ vault: 1 }).ok, false);
  const r = checkLook({ game: { levels: true, quiz: true, streakGoal: 7, reward: { kind: 'text', text: 'x' } } });
  assert.deepEqual(r.value.game, { ...OFF, levels: true });
  assert.deepEqual(lookLabels(all.value, 'grammar'), ['Streak', 'Level up', 'Trophies', 'Grammar vault']);
  assert.deepEqual(lookLabels({ game: OFF, vault: true }, 'vocab'), ['Vocab vault']);
  assert.deepEqual(lookLabels(checkLook({}).value, 'vocab'), []);
});

test('look: streak needs a goal in range and a text or https link reward', () => {
  const ok = checkLook({ game: { streak: true, streakGoal: 8, reward: { kind: 'text', text: '  No homework   on Friday ' } } });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value.game, { ...OFF, streak: true, streakGoal: 8, reward: { kind: 'text', text: 'No homework on Friday' } });
  assert.equal(checkLook(streak()).value.game.streakGoal, STREAK_GOAL.default);
  for (const g of [STREAK_GOAL.min - 1, STREAK_GOAL.max + 1, 4.5, '5']) {
    assert.equal(checkLook(streak({ streakGoal: g })).ok, false, String(g));
  }
  assert.equal(checkLook(streak({ reward: { kind: 'text', text: '   ' } })).ok, false);
  assert.equal(checkLook(streak({ reward: { kind: 'text', text: 'x'.repeat(201) } })).ok, false);
  assert.equal(checkLook({ game: { streak: true } }).ok, false);
  // An image reward: the caption is optional, and a link sent by the browser is never kept (the function adds it).
  assert.deepEqual(checkLook(streak({ reward: { kind: 'image', image: 'https://evil.example/x.webp' } })).value.game.reward, { kind: 'image', text: '' });
  assert.equal(checkLook(streak({ reward: { kind: 'image', text: 'x'.repeat(201) } })).ok, false);
  assert.equal(rewardPath('u1', 'w1'), 'ws/rewards/u1/w1.webp');
  assert.equal(checkLook(streak({ reward: { kind: 'gif' } })).ok, false);
  assert.equal(checkLook(streak({ reward: { kind: 'link', url: 'https://example.com/song' } })).ok, true);
  assert.equal(checkLook(streak({ reward: { kind: 'link', url: 'http://example.com' } })).ok, false);
});

test('https links only, no credentials, no other schemes', () => {
  assert.equal(isHttpsUrl('https://www.youtube.com/watch?v=x'), true);
  for (const bad of ['http://a.com', 'javascript:alert(1)', 'https://user:pw@a.com', 'a.com', '', 'https://' + 'a'.repeat(500)]) {
    assert.equal(isHttpsUrl(bad), false, bad);
  }
});

test('title: trimmed, 1-80 characters', () => {
  assert.deepEqual(checkTitle('  Present   perfect  '), { ok: true, errors: [], value: 'Present perfect' });
  assert.equal(checkTitle('   ').ok, false);
  assert.equal(checkTitle('x'.repeat(81)).ok, false);
  assert.equal(checkTitle(42).ok, false);
});

test('swaps: the first two are free, then the price', () => {
  assert.equal(FREE_SWAPS, 2);
  assert.deepEqual([0, 1, 2, 3, 9].map((n) => swapCost(n)), [0, 0, 1, 1, 1]);
  assert.equal(swapCost(undefined), 0);
  assert.deepEqual([0, 1, 2, 5].map(freeSwapsLeft), [2, 1, 0, 0]);
});
