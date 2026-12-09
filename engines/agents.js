// Agents mode (SPEC 8.6): a secret two-team game on top of a room. The students work through the sheet as
// usual; a good block scores for their team, every second one gives an accusation badge, and short missions
// make them give or spot signals in the classroom. Pure and dependency-free: the functions decide every
// outcome with it, the pages only show the result. Times are ms numbers. No AI here (SPEC 2.2).

export const TEAMS = Object.freeze(['red', 'blue']);
export const TEAM_NAME = Object.freeze({ red: 'Red', blue: 'Blue' });
export const other = (team) => (team === 'red' ? 'blue' : 'red');
export const MIN_PLAYERS = 6;
/** A student counts as active for a mission when the page reported in this recently. */
export const ACTIVE_MS = 3 * 60e3;
/** The student page reports in this often while it is open (it also lets late missions end on time). */
export const HEARTBEAT_MS = 30e3;
export const NOTES_MAX = 8;
export const FEED_MAX = 8;
/** A pick that arrives this late after the deadline still counts (the phone's clock and the network). */
const GRACE_MS = 3e3;

// ---- missions (SPEC 8.6) -----------------------------------------------------------------------------------

export const LOOKOUT_TEXT = "Someone is looking around suspiciously. Find them, but don't let them see you.";

/**
 * The mission list. `act` goes to the student who gives the signal, `watch` to the one who spots it. `rule`:
 * only on grammar and mixed sheets. `on`: switched on by default (the last one is off, SPEC 8.6).
 */
export const MISSIONS = Object.freeze([
  { id: 'lookout', kind: 'lookout', label: 'Lookout: two students try to spot each other first', on: true },
  { id: 'ask-word', kind: 'signal', label: 'Ask the teacher what a word in the task means', act: 'Now: ask your teacher what a word in your task means.', watch: 'Someone will ask the teacher about a word now.', on: true },
  { id: 'check-answer', kind: 'signal', label: 'Ask the teacher to check an answer', act: 'Now: ask your teacher to check one of your answers.', watch: 'Someone will ask the teacher to check an answer now.', on: true },
  { id: 'ask-rule', kind: 'signal', label: 'Ask the teacher to explain a grammar rule (grammar and mixed sheets)', act: 'Now: ask your teacher to explain a grammar rule.', watch: 'Someone will ask the teacher about a rule now.', rule: true, on: true },
  { id: 'sneeze', kind: 'signal', label: 'Sneeze once', act: 'Now: sneeze once.', watch: 'Someone will sneeze now.', on: true },
  { id: 'cough', kind: 'signal', label: 'Cough twice', act: 'Now: cough twice.', watch: 'Someone will cough twice now.', on: true },
  { id: 'bin', kind: 'signal', label: 'Throw something in the bin', act: 'Now: throw something in the bin.', watch: 'Someone will throw something in the bin now.', on: true },
  { id: 'pen', kind: 'signal', label: 'Drop your pen and pick it up', act: 'Now: drop your pen and pick it up.', watch: 'Someone will drop their pen and pick it up now.', on: true },
  { id: 'stretch', kind: 'signal', label: 'Have a big stretch', act: 'Now: have a big stretch.', watch: 'Someone will have a big stretch now.', on: true },
  { id: 'yawn', kind: 'signal', label: 'Yawn', act: 'Now: yawn.', watch: 'Someone will yawn now.', on: true },
  { id: 'drink', kind: 'signal', label: 'Drink from your water bottle', act: 'Now: drink from your water bottle.', watch: 'Someone will drink from their water bottle now.', on: true },
  { id: 'borrow', kind: 'signal', label: 'Borrow something from a classmate', act: 'Now: borrow something from a classmate.', watch: 'Someone will borrow something from a classmate now.', on: true },
  { id: 'window', kind: 'signal', label: 'Look out of the window', act: 'Now: look out of the window.', watch: 'Someone will look out of the window now.', on: true },
  { id: 'hair', kind: 'signal', label: 'Fix your hair or your clothes', act: 'Now: fix your hair or your clothes.', watch: 'Someone will fix their hair or their clothes now.', on: true },
  { id: 'eat', kind: 'signal', label: 'Eat something so that the teacher sees it', act: 'Now: eat something so that your teacher sees it.', watch: 'Someone will eat something now.', on: false },
]);
const MISSION = new Map(MISSIONS.map((m) => [m.id, m]));
export const missionById = (id) => MISSION.get(id) ?? null;
/** Whether a mission can run on a sheet of this kind (the rule question needs grammar). */
export const missionFits = (m, kind) => Boolean(m) && (!m.rule || kind === 'grammar' || kind === 'mixed');

// ---- settings (SPEC 8.6 "Indítás") ---------------------------------------------------------------------------

/** The teacher's settings: limits and defaults. `minutes: null` = until everyone has finished the sheet. */
export const LIMITS = Object.freeze({
  threshold: { min: 50, max: 100, default: 70 }, // per cent of a block's points
  minutes: { min: 5, max: 120, default: 30 },
  pause: { min: 1, max: 10, default: 2 }, // minutes between two missions
  signalSecs: { min: 15, max: 120, default: 30 },
  nameSecs: { min: 30, max: 180, default: 60 },
});

export function defaultSettings(kind = 'grammar') {
  return {
    threshold: LIMITS.threshold.default, minutes: LIMITS.minutes.default, pause: LIMITS.pause.default,
    signalSecs: LIMITS.signalSecs.default, nameSecs: LIMITS.nameSecs.default,
    missions: MISSIONS.filter((m) => m.on && missionFits(m, kind)).map((m) => m.id),
  };
}

const whole = (v, { min, max }) => Number.isInteger(v) && v >= min && v <= max;

/** The settings from the share form → { ok, value, errors }. Missions that do not fit the sheet are left out. */
export function checkAgentSettings(input, kind = 'grammar') {
  const v = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const d = defaultSettings(kind);
  const errors = [];
  const num = (k) => {
    const x = v[k] ?? d[k];
    if (!whole(x, LIMITS[k])) errors.push(k);
    return x;
  };
  const threshold = num('threshold');
  const minutes = v.minutes === null ? null : num('minutes');
  const pause = num('pause');
  const signalSecs = num('signalSecs');
  const nameSecs = num('nameSecs');
  let missions = d.missions;
  if (v.missions !== undefined) {
    if (!Array.isArray(v.missions) || v.missions.some((id) => !MISSION.has(id))) errors.push('missions');
    else missions = MISSIONS.filter((m) => v.missions.includes(m.id) && missionFits(m, kind)).map((m) => m.id);
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { threshold, minutes, pause, signalSecs, nameSecs, missions } };
}

// ---- teams -------------------------------------------------------------------------------------------------

function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pick = (list, rand) => list[Math.floor(rand() * list.length)];

/** Two equal teams at random; with an odd number one team is bigger by one (which one is random too). */
export function assignTeams(uids, rand = Math.random) {
  const first = rand() < 0.5 ? 'red' : 'blue';
  return Object.fromEntries(shuffle(uids, rand).map((uid, i) => [uid, i % 2 === 0 ? first : other(first)]));
}

export const teamSizes = (teams) => {
  const n = { red: 0, blue: 0 };
  for (const t of Object.values(teams ?? {})) if (n[t] !== undefined) n[t] += 1;
  return n;
};

/** A student who joins after the start goes to the smaller team (a tie: at random). */
export function joinTeam(teams, rand = Math.random) {
  const n = teamSizes(teams);
  if (n.red !== n.blue) return n.red < n.blue ? 'red' : 'blue';
  return rand() < 0.5 ? 'red' : 'blue';
}

// ---- blocks and badges -------------------------------------------------------------------------------------

/** A block scores for the team when its result reaches the threshold (per cent). */
export const blockSucceeds = (score, max, threshold) => max > 0 && score * 100 >= threshold * max;

/** The badges after one more good block: one for every second good block (they add up). */
export const badgeAfter = (goodBlocks) => goodBlocks > 0 && goodBlocks % 2 === 0;

// ---- missions: choosing, views, outcomes -------------------------------------------------------------------

/**
 * Whether a new mission may start: the game runs, no mission is on, and the pause since the last one is over.
 */
export const missionDue = ({ running, mission, lastMissionAt, pause }, now) =>
  running && !mission && now - (lastMissionAt ?? 0) >= pause * 60e3;

/**
 * A new mission, or null when it cannot run. players: [{ uid, lastSeenAt }] (agents); teams: { uid: team };
 * revealed: the unmasked ones (they never take part). Who gives the signal is random, and whether the one who
 * watches is a friend or not is random too (SPEC 8.6); if that side has nobody, the other side is used.
 */
export function chooseMission({ settings, kind, players, teams, revealed = {}, now, rand = Math.random }) {
  const ids = (settings.missions ?? []).filter((id) => missionFits(missionById(id), kind));
  if (!ids.length) return null;
  const able = players.filter((p) => teams[p.uid] && !revealed[p.uid] && now - (p.lastSeenAt ?? 0) <= ACTIVE_MS).map((p) => p.uid);
  if (able.length < 2) return null;
  const m = missionById(pick(ids, rand));
  const a = pick(able, rand);
  const friendFirst = rand() < 0.5;
  const pool = (friend) => able.filter((u) => u !== a && (teams[u] === teams[a]) === friend);
  let friend = friendFirst;
  let options = pool(friend);
  if (!options.length) { friend = !friend; options = pool(friend); }
  if (!options.length) return null;
  const b = pick(options, rand);
  const base = { id: m.id, kind: m.kind, a, b, friend, startedAt: now, guesses: {} };
  if (m.kind === 'lookout') return { ...base, signalBy: null, nameBy: now + settings.nameSecs * 1000 };
  const signalBy = now + settings.signalSecs * 1000;
  return { ...base, signalBy, nameBy: signalBy + settings.nameSecs * 1000 };
}

/** What a student in the mission sees: { role, text, until, from?, pick } (null for anyone else). */
export function missionView(m, uid) {
  if (!m || (uid !== m.a && uid !== m.b)) return null;
  const def = missionById(m.id);
  if (m.kind === 'lookout') return { id: m.startedAt, role: 'lookout', text: LOOKOUT_TEXT, until: m.nameBy, pick: !m.guesses?.[uid] };
  if (uid === m.a) return { id: m.startedAt, role: 'signal', text: def.act, until: m.signalBy, pick: false };
  return {
    id: m.startedAt, role: 'watch', text: `${def.watch} ${m.friend ? 'They are on your team.' : 'They are not on your team.'} Watch, then choose the name.`,
    from: m.startedAt, until: m.nameBy, pick: true,
  };
}

const teamWord = (team) => `${TEAM_NAME[team]} team`;

/**
 * The outcome of a pick: { ok, done, score?: { team, n }, lock?: { who, target, team }, notes: [{ to, text }],
 * feed?: 'signal', mission (the mission after the pick) }. ok false = the pick is not allowed ({ reason }).
 * nick(uid) gives the names for the messages.
 */
export function pickOutcome(m, by, target, teams, now, nick = (u) => u) {
  if (!m) return { ok: false, reason: 'no-mission' };
  if (now > m.nameBy + GRACE_MS) return { ok: false, reason: 'too-late' };
  if (target === by || !teams[target]) return { ok: false, reason: 'bad-target' };
  if (m.kind === 'signal') {
    if (by !== m.b) return { ok: false, reason: 'no-mission' };
    if (target !== m.a) return { ok: true, done: true, notes: [{ to: by, text: `Not this time. ${nick(target)} was not the one.` }], mission: null };
    const team = teams[by];
    const n = m.friend ? 2 : 1;
    return {
      ok: true, done: true, score: { team, n }, lock: { who: by, target, team: teams[target] }, feed: 'signal', mission: null,
      notes: [
        { to: by, text: m.friend ? `Right. ${nick(target)} is your teammate. +2 for your team.` : `Right. ${nick(target)} is on the other team. +1 for your team.` },
        { to: m.a, text: m.friend ? 'A teammate spotted you. +2' : 'The other team spotted you.' },
      ],
    };
  }
  // Lookout: one guess each; the first right one wins.
  if (by !== m.a && by !== m.b) return { ok: false, reason: 'no-mission' };
  if (m.guesses?.[by]) return { ok: false, reason: 'no-guess' };
  const them = by === m.a ? m.b : m.a;
  if (target === them) {
    return {
      ok: true, done: true, score: { team: teams[by], n: 1 }, lock: { who: by, target, team: teams[target] }, mission: null,
      notes: [
        { to: by, text: `You spotted ${nick(target)}. They are on the ${teamWord(teams[target])}. +1 for your team.` },
        { to: them, text: 'Too late. You were spotted.' },
      ],
    };
  }
  const guesses = { ...(m.guesses ?? {}), [by]: true };
  if (guesses[them]) {
    return { ok: true, done: true, mission: null, notes: [{ to: by, text: 'The trail went cold.' }, { to: them, text: 'The trail went cold.' }] };
  }
  return { ok: true, done: false, mission: { ...m, guesses }, notes: [{ to: by, text: `Not this time. ${nick(target)} was not the one. Your guess is used up.` }] };
}

/** A mission past its time ends with no points: { notes } (the student who gave a signal hears nothing). */
export function expireOutcome(m, now) {
  if (!m || now <= m.nameBy + GRACE_MS) return null;
  if (m.kind === 'lookout') return { notes: [m.a, m.b].map((to) => ({ to, text: 'The trail went cold.' })) };
  return { notes: [{ to: m.b, text: 'Time is up. This mission is over.' }] };
}

// ---- accusations (SPEC 8.6 "Vád") ---------------------------------------------------------------------------

/**
 * An accusation: the target is on the other team. → { ok, right, score: { team, n }, reveal?, lock?, notes,
 * feed? } or { ok: false, reason }. me: the accuser's agent doc ({ team, badges, accused[] }).
 */
export function accuseOutcome({ by, target, me, teams, revealed = {}, nick = (u) => u }) {
  if (!me?.team) return { ok: false, reason: 'no-team' };
  if ((me.badges ?? 0) < 1) return { ok: false, reason: 'no-badge' };
  if (target === by || !teams[target]) return { ok: false, reason: 'bad-target' };
  if (revealed[target]) return { ok: false, reason: 'revealed' };
  if ((me.accused ?? []).includes(target)) return { ok: false, reason: 'accused' };
  const right = teams[target] !== me.team;
  if (right) {
    return {
      ok: true, right, score: { team: me.team, n: 1 }, reveal: { target, team: teams[target] }, feed: 'unmasked',
      notes: [{ to: by, text: `Right. ${nick(target)} is on the other team. +1 for your team.` }, { to: target, text: 'You have been unmasked. Keep working: your blocks still count for your team.' }],
    };
  }
  return {
    ok: true, right, score: { team: me.team, n: -1 }, lock: { who: by, target, team: me.team },
    notes: [{ to: by, text: `Wrong. ${nick(target)} is on your team. -1 for your team.` }],
  };
}

// ---- the team board and the end (SPEC 8.6 "Csapattábla", "Vége és pontszám") -------------------------------

/** One change on a student's own board: team 'red' | 'blue' | null (back to "?"). Locked names stay. */
export function boardOutcome({ by, target, team, me, teams, revealed = {} }) {
  if (team !== null && !TEAMS.includes(team)) return { ok: false, reason: 'bad-request' };
  if (target === by || !teams[target]) return { ok: false, reason: 'bad-target' };
  if (revealed[target] || me?.locked?.[target]) return { ok: false, reason: 'locked' };
  return { ok: true };
}

/**
 * The board points: for every student, each right name on their board counts +1 for their team. Names
 * unmasked by an accusation do not count (everyone knows them); the ones known from a mission or a wrong
 * accusation (locked) do. agents: { uid: { board, locked } }.
 */
export function boardPoints(teams, agents, revealed = {}) {
  const out = { red: 0, blue: 0 };
  for (const [uid, team] of Object.entries(teams)) {
    const a = agents[uid] ?? {};
    const seen = { ...(a.board ?? {}), ...(a.locked ?? {}) };
    for (const [target, t] of Object.entries(seen)) {
      if (target !== uid && !revealed[target] && teams[target] && teams[target] === t) out[team] += 1;
    }
  }
  return out;
}

export const emptyBreakdown = () => ({ red: { blocks: 0, missions: 0, accusations: 0, board: 0 }, blue: { blocks: 0, missions: 0, accusations: 0, board: 0 } });
export const sumOf = (b) => (b ? b.blocks + b.missions + b.accusations + b.board : 0);

/**
 * The final scores: each team's points; with teams of different sizes the smaller team's points are
 * multiplied by the ratio of the sizes, rounded to a whole number (SPEC 8.6). → { raw, scores, factor }.
 */
export function finalScores(breakdown, teams) {
  const n = teamSizes(teams);
  const raw = { red: sumOf(breakdown.red), blue: sumOf(breakdown.blue) };
  const factor = { red: 1, blue: 1 };
  if (n.red && n.blue && n.red !== n.blue) {
    const small = n.red < n.blue ? 'red' : 'blue';
    factor[small] = n[other(small)] / n[small];
  }
  const scores = { red: Math.round(raw.red * factor.red), blue: Math.round(raw.blue * factor.blue) };
  return { raw, scores, factor };
}

/** The winner: 'red', 'blue' or null for a tie. */
export const winnerOf = (scores) => (scores.red === scores.blue ? null : scores.red > scores.blue ? 'red' : 'blue');

/** Whether the game is over: time is up, or every student has finished the sheet. */
export function gameOver({ status, endsAt, players, done }, now) {
  if (status !== 'running') return false;
  if (endsAt && now >= endsAt) return true;
  const uids = Object.keys(players ?? {});
  return uids.length > 0 && uids.every((u) => done?.[u]);
}

/** Adds a message to a student's list (newest last, at most NOTES_MAX). */
export const withNote = (notes, text, at) => [...(notes ?? []), { id: `${at}-${(notes ?? []).length}`, text, at }].slice(-NOTES_MAX);
/** Adds a news line for the board: 'unmasked' | 'signal'. */
export const withFeed = (feed, type, at) => [...(feed ?? []), { type, at }].slice(-FEED_MAX);
export const FEED_TEXT = Object.freeze({ unmasked: 'An agent has been unmasked.', signal: 'A signal was received.' });
