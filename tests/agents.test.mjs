import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MISSIONS, defaultSettings, checkAgentSettings, assignTeams, teamSizes, joinTeam, blockSucceeds, badgeAfter,
  missionDue, chooseMission, missionView, pickOutcome, expireOutcome, accuseOutcome, boardOutcome, boardPoints,
  emptyBreakdown, finalScores, winnerOf, gameOver, withNote, NOTES_MAX, ACTIVE_MS, LOOKOUT_TEXT,
} from '../engines/agents.js';

/** A repeatable random source. */
const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };
const NOW = 1_800_000_000_000;

test('settings: defaults, limits, the last mission off, the rule question only with grammar', () => {
  const g = defaultSettings('grammar');
  assert.equal(g.threshold, 70);
  assert.equal(g.pause, 2);
  assert.equal(g.missions.includes('eat'), false);
  assert.equal(g.missions.includes('ask-rule'), true);
  assert.equal(defaultSettings('vocab').missions.includes('ask-rule'), false);
  assert.equal(defaultSettings('mixed').missions.includes('ask-rule'), true);
  assert.equal(MISSIONS.length, 15);

  assert.deepEqual(checkAgentSettings({}, 'grammar'), { ok: true, value: g });
  assert.equal(checkAgentSettings({ minutes: null }).value.minutes, null);
  assert.deepEqual(checkAgentSettings({ threshold: 40 }).errors, ['threshold']);
  assert.deepEqual(checkAgentSettings({ pause: 1.5 }).errors, ['pause']);
  assert.deepEqual(checkAgentSettings({ missions: ['sneeze', 'nope'] }).errors, ['missions']);
  assert.deepEqual(checkAgentSettings({ missions: ['ask-rule', 'sneeze', 'eat'] }, 'vocab').value.missions, ['sneeze', 'eat']);
  assert.deepEqual(checkAgentSettings({ missions: [] }).value.missions, []);
});

test('teams: equal halves at random, a late student joins the smaller team', () => {
  const uids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const t = assignTeams(uids, seq(0.1, 0.7, 0.3, 0.9, 0.5, 0.2, 0.8, 0.4));
  assert.deepEqual(Object.keys(t).sort(), uids);
  const n = teamSizes(t);
  assert.equal(Math.abs(n.red - n.blue), 1);
  assert.equal(n.red + n.blue, 7);
  assert.equal(joinTeam({ a: 'red', b: 'red', c: 'blue' }), 'blue');
  assert.equal(joinTeam({ a: 'red', b: 'blue' }, () => 0.1), 'red');
  assert.equal(joinTeam({ a: 'red', b: 'blue' }, () => 0.9), 'blue');
});

test('blocks: the threshold decides; every second good block gives a badge', () => {
  assert.equal(blockSucceeds(7, 10, 70), true);
  assert.equal(blockSucceeds(6, 10, 70), false);
  assert.equal(blockSucceeds(4, 6, 70), false); // 66%
  assert.equal(blockSucceeds(5, 5, 100), true);
  assert.equal(blockSucceeds(0, 0, 70), false);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(badgeAfter), [false, true, false, true, false, true]);
});

const players = (list, seen = NOW) => list.map((uid) => ({ uid, lastSeenAt: seen }));
const TEAMS = { a: 'red', b: 'red', c: 'red', d: 'blue', e: 'blue', f: 'blue' };
const nick = (u) => u.toUpperCase();

test('missions: one at a time after the pause; active, not unmasked students; friend or not at random', () => {
  const s = defaultSettings('grammar');
  assert.equal(missionDue({ running: true, mission: null, lastMissionAt: NOW - 119e3, pause: 2 }, NOW), false);
  assert.equal(missionDue({ running: true, mission: null, lastMissionAt: NOW - 120e3, pause: 2 }, NOW), true);
  assert.equal(missionDue({ running: true, mission: { id: 'x' }, lastMissionAt: 0, pause: 2 }, NOW), false);
  assert.equal(missionDue({ running: false, mission: null, lastMissionAt: 0, pause: 2 }, NOW), false);

  // Only one active student: no mission.
  const lonely = [...players(['a']), ...players(['b', 'c'], NOW - ACTIVE_MS - 1)];
  assert.equal(chooseMission({ settings: s, kind: 'grammar', players: lonely, teams: TEAMS, now: NOW }), null);
  // Unmasked students never take part.
  const m0 = chooseMission({ settings: { ...s, missions: ['sneeze'] }, kind: 'grammar', players: players(['a', 'd', 'e']), teams: TEAMS, revealed: { d: 'blue', e: 'blue' }, now: NOW });
  assert.equal(m0, null);

  // sneeze: a gives the signal; the friend side is chosen, b watches.
  const m = chooseMission({ settings: { ...s, missions: ['sneeze'] }, kind: 'grammar', players: players(['a', 'b', 'd']), teams: TEAMS, now: NOW, rand: seq(0, 0, 0.1, 0) });
  assert.equal(m.id, 'sneeze');
  assert.equal(m.a, 'a');
  assert.equal(m.friend, true);
  assert.equal(m.b, 'b');
  assert.equal(m.signalBy, NOW + 30e3);
  assert.equal(m.nameBy, NOW + 90e3);
  // The other side when the chosen one is empty.
  const m2 = chooseMission({ settings: { ...s, missions: ['sneeze'] }, kind: 'grammar', players: players(['a', 'd']), teams: TEAMS, now: NOW, rand: seq(0, 0, 0.1, 0) });
  assert.equal(m2.friend, false);
  assert.equal(m2.b, 'd');
  // The rule question does not run on a vocabulary sheet.
  assert.equal(chooseMission({ settings: { ...s, missions: ['ask-rule'] }, kind: 'vocab', players: players(['a', 'b']), teams: TEAMS, now: NOW }), null);
});

test('missions: what each side sees', () => {
  const m = { id: 'sneeze', kind: 'signal', a: 'a', b: 'd', friend: false, startedAt: NOW, signalBy: NOW + 30e3, nameBy: NOW + 90e3, guesses: {} };
  assert.deepEqual(missionView(m, 'a'), { id: NOW, role: 'signal', text: 'Sneeze once.', opensAt: null, until: NOW + 30e3, pick: false });
  const w = missionView(m, 'd');
  assert.equal(w.role, 'watch');
  assert.equal(w.text, 'Someone from the other team will sneeze.');
  assert.equal(w.opensAt, NOW + 30e3); // the names open when the signal time is over
  assert.equal(missionView({ ...m, friend: true }, 'd').text, 'A teammate will sneeze.');
  assert.equal(w.pick, true);
  assert.equal(missionView(m, 'b'), null);
  const l = { ...m, id: 'lookout', kind: 'lookout', guesses: { a: true } };
  assert.equal(missionView(l, 'a').text, LOOKOUT_TEXT);
  assert.equal(missionView(l, 'a').pick, false);
  assert.equal(missionView(l, 'd').pick, true);
});

test('signal mission: a friend +2, an opponent +1 and learns the name, a wrong name or no pick 0', () => {
  const m = { id: 'sneeze', kind: 'signal', a: 'a', b: 'b', friend: true, startedAt: NOW, signalBy: NOW + 30e3, nameBy: NOW + 90e3, guesses: {} };
  const r = pickOutcome(m, 'b', 'a', TEAMS, NOW + 40e3, nick);
  assert.equal(r.ok && r.done, true);
  assert.deepEqual(r.score, { team: 'red', n: 2 });
  assert.deepEqual(r.lock, { who: 'b', target: 'a', team: 'red' });
  assert.equal(r.feed, 'signal');
  assert.deepEqual(r.notes.map((x) => x.to), ['b', 'a']);
  assert.equal(r.notes[1].text, 'A teammate spotted you. +2');

  const foe = { ...m, b: 'd', friend: false };
  const r2 = pickOutcome(foe, 'd', 'a', TEAMS, NOW + 40e3, nick);
  assert.deepEqual(r2.score, { team: 'blue', n: 1 });
  assert.deepEqual(r2.lock, { who: 'd', target: 'a', team: 'red' });
  assert.equal(r2.notes[1].text, 'The other team spotted you.');

  const wrong = pickOutcome(m, 'b', 'c', TEAMS, NOW + 40e3, nick);
  assert.equal(wrong.done, true);
  assert.equal(wrong.score, undefined);
  assert.deepEqual(wrong.notes.map((x) => x.to), ['b']); // the one who gave the signal hears nothing

  assert.equal(pickOutcome(m, 'a', 'b', TEAMS, NOW, nick).ok, false); // not the watcher
  assert.equal(pickOutcome(m, 'b', 'b', TEAMS, NOW, nick).ok, false);
  assert.equal(pickOutcome(m, 'b', 'a', TEAMS, NOW + 100e3, nick).reason, 'too-late');
  assert.equal(pickOutcome(m, 'b', 'a', TEAMS, NOW + 10e3, nick).reason, 'too-early'); // still watching
  assert.equal(r.notes[0].text, 'Right. +2 for your team. The name is on your team board now.'); // no names: a neighbour may read it
  assert.equal(wrong.notes[0].text, 'Not this time. That was not the one.');
  assert.equal(expireOutcome(m, NOW + 60e3), null);
  assert.deepEqual(expireOutcome(m, NOW + 100e3).notes.map((x) => x.to), ['b']);
});

test('lookout: one guess each, the first right one wins, two misses go cold', () => {
  const m = { id: 'lookout', kind: 'lookout', a: 'a', b: 'd', friend: false, startedAt: NOW, signalBy: NOW + 3e3, nameBy: NOW + 60e3, guesses: {} };
  assert.equal(pickOutcome(m, 'd', 'a', TEAMS, NOW + 1e3, nick).reason, 'too-early');
  const win = pickOutcome(m, 'd', 'a', TEAMS, NOW + 5e3, nick);
  assert.deepEqual(win.score, { team: 'blue', n: 1 });
  assert.deepEqual(win.lock, { who: 'd', target: 'a', team: 'red' });
  assert.equal(win.feed, undefined); // no news on the board
  assert.deepEqual(win.notes[1], { to: 'a', text: 'Too late. You were spotted.' });

  const miss = pickOutcome(m, 'a', 'e', TEAMS, NOW + 5e3, nick);
  assert.equal(miss.done, false);
  assert.equal(miss.mission.guesses.a, true);
  assert.equal(pickOutcome(miss.mission, 'a', 'd', TEAMS, NOW + 6e3, nick).reason, 'no-guess');
  const late = pickOutcome(miss.mission, 'd', 'a', TEAMS, NOW + 7e3, nick);
  assert.equal(late.done, true);
  assert.equal(late.score.team, 'blue');
  const cold = pickOutcome(miss.mission, 'd', 'f', TEAMS, NOW + 7e3, nick);
  assert.equal(cold.done, true);
  assert.deepEqual(cold.notes.map((x) => x.text), ['The trail went cold.', 'The trail went cold.']);
  assert.deepEqual(expireOutcome(m, NOW + 70e3).notes.map((x) => x.to), ['a', 'd']);
});

test('accusation: needs a badge; right +1 and unmasks, wrong -1 and only the accuser learns it', () => {
  const me = { team: 'red', badges: 1, accused: [] };
  const right = accuseOutcome({ by: 'a', target: 'd', me, teams: TEAMS, nick });
  assert.equal(right.right, true);
  assert.deepEqual(right.score, { team: 'red', n: 1 });
  assert.deepEqual(right.reveal, { target: 'd', team: 'blue' });
  assert.equal(right.feed, 'unmasked');
  assert.equal(right.notes[0].text, 'Right. +1 for your team.');

  const wrong = accuseOutcome({ by: 'a', target: 'b', me, teams: TEAMS, nick });
  assert.equal(wrong.right, false);
  assert.deepEqual(wrong.score, { team: 'red', n: -1 });
  assert.deepEqual(wrong.lock, { who: 'a', target: 'b', team: 'red' });
  assert.equal(wrong.feed, undefined);
  assert.deepEqual(wrong.notes.map((x) => x.to), ['a']);

  assert.equal(accuseOutcome({ by: 'a', target: 'd', me: { ...me, badges: 0 }, teams: TEAMS }).reason, 'no-badge');
  assert.equal(accuseOutcome({ by: 'a', target: 'd', me: { ...me, accused: ['d'] }, teams: TEAMS }).reason, 'accused');
  assert.equal(accuseOutcome({ by: 'a', target: 'd', me, teams: TEAMS, revealed: { d: 'blue' } }).reason, 'revealed');
  assert.equal(accuseOutcome({ by: 'a', target: 'a', me, teams: TEAMS }).reason, 'bad-target');
  assert.equal(accuseOutcome({ by: 'a', target: 'zz', me, teams: TEAMS }).reason, 'bad-target');
});

test('board: locked and unmasked names stay; right names +1, wrong ones -1, except the unmasked ones', () => {
  assert.equal(boardOutcome({ by: 'a', target: 'd', team: 'blue', me: {}, teams: TEAMS }).ok, true);
  assert.equal(boardOutcome({ by: 'a', target: 'd', team: null, me: {}, teams: TEAMS }).ok, true);
  assert.equal(boardOutcome({ by: 'a', target: 'd', team: 'green', me: {}, teams: TEAMS }).ok, false);
  assert.equal(boardOutcome({ by: 'a', target: 'd', team: 'red', me: { locked: { d: 'blue' } }, teams: TEAMS }).reason, 'locked');
  assert.equal(boardOutcome({ by: 'a', target: 'd', team: 'red', me: {}, teams: TEAMS, revealed: { d: 'blue' } }).reason, 'locked');

  const agents = {
    a: { board: { b: 'red', d: 'blue', e: 'red' }, locked: { c: 'red' } }, // b, d, c right; e wrong
    d: { board: { a: 'red', f: 'blue' } }, // a right but unmasked; f right
  };
  assert.deepEqual(boardPoints(TEAMS, agents, { a: 'red' }), { red: 2, blue: 1 }); // a: 3 right, 1 wrong
});

test('end: time or everyone finished; smaller team scaled by the size ratio, rounded', () => {
  assert.equal(gameOver({ status: 'running', endsAt: NOW, players: { a: 1 }, done: {} }, NOW), true);
  assert.equal(gameOver({ status: 'running', endsAt: NOW + 1, players: { a: 1, b: 1 }, done: { a: true } }, NOW), false);
  assert.equal(gameOver({ status: 'running', endsAt: null, players: { a: 1, b: 1 }, done: { a: true, b: true } }, NOW), true);
  assert.equal(gameOver({ status: 'ended', endsAt: NOW - 1, players: {}, done: {} }, NOW), false);

  const b = emptyBreakdown();
  Object.assign(b.red, { blocks: 6, missions: 2, accusations: -1, board: 3 }); // 10
  Object.assign(b.blue, { blocks: 9, missions: 1, accusations: 1, board: 2 }); // 13
  const teams = { a: 'red', b: 'red', c: 'red', d: 'blue', e: 'blue', f: 'blue', g: 'blue' };
  const f = finalScores(b, teams);
  assert.deepEqual(f.raw, { red: 10, blue: 13 });
  assert.deepEqual(f.scores, { red: 13, blue: 13 }); // 10 * 4/3 = 13.3
  assert.equal(winnerOf(f.scores), null);
  assert.equal(winnerOf({ red: 2, blue: 1 }), 'red');
  assert.deepEqual(finalScores(b, TEAMS).scores, { red: 10, blue: 13 });
});

test('notes: newest last, at most a few', () => {
  let n = [];
  for (let i = 0; i < NOTES_MAX + 3; i += 1) n = withNote(n, `t${i}`, NOW + i);
  assert.equal(n.length, NOTES_MAX);
  assert.equal(n.at(-1).text, `t${NOTES_MAX + 2}`);
  assert.equal(new Set(n.map((x) => x.id)).size, NOTES_MAX);
});
