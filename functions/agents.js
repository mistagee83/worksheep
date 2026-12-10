// Agents mode (SPEC 8.6): the game layer of a room. Every outcome is decided here with engines/agents.js; the
// pages only show what these documents say:
//   wsEditions/{id}/game/state   – what everyone in the room may see: status, settings, the players' names,
//                                  the team scores, the unmasked agents, the news; at the end the teams.
//   wsEditions/{id}/game/secret  – function-only: the teams, the running mission, the points by kind.
//   wsEditions/{id}/agents/{uid} – one student's own view: team, badges, board, mission, messages.
// There is no scheduler: a mission or the game ends on the next call after its time (a student's page reports
// in every HEARTBEAT_MS, the teacher's game screen every few seconds). No AI here (SPEC 2.2).
import { callable, fail, fs, teacher, limit } from './common.js';
import {
  MIN_PLAYERS, TEAMS, emptyBreakdown, assignTeams, joinTeam, blockSucceeds, badgeAfter, missionDue, chooseMission,
  BLOCK_POINTS, missionView, pickOutcome, expireOutcome, accuseOutcome, boardOutcome, boardPoints, finalScores, winnerOf, gameOver,
  withNote, withFeed,
} from './engines/agents.js';
import { isOpen } from './engines/editions.js';

const idOk = (id) => typeof id === 'string' && /^[A-Za-z0-9]{10,40}$/.test(id);
const uidOk = (id) => typeof id === 'string' && /^[A-Za-z0-9]{10,128}$/.test(id);
const editionRef = (id) => fs().doc(`wsEditions/${id}`);
const stateRef = (id) => fs().doc(`wsEditions/${id}/game/state`);
const secretRef = (id) => fs().doc(`wsEditions/${id}/game/secret`);
const agentRef = (id, uid) => fs().doc(`wsEditions/${id}/agents/${uid}`);
const agentsOf = (id) => fs().collection(`wsEditions/${id}/agents`);
/** A heartbeat closer to the last one than this is not written (the student's own document stays quiet). */
const SEEN_WRITE_MS = 20e3;
const ACTS_PER_MINUTE = 60;

/** The two game documents of a new room with agents mode on. */
export function newGame(settings, kind) {
  return {
    state: { status: 'lobby', settings, kind, players: {}, scores: { red: 0, blue: 0 }, revealed: {}, feed: [], startedAt: null, endsAt: null, endedAt: null, final: null },
    secret: { teams: {}, mission: null, lastMissionAt: 0, breakdown: emptyBreakdown(), done: {} },
  };
}
export const gameRefs = (id) => ({ state: stateRef(id), secret: secretRef(id) });

/**
 * One game inside a Firestore transaction. Every read happens before the first write: the documents are read
 * as needed and changed in memory, and commit() writes them all at the end.
 */
export class Game {
  constructor(tx, id, st, sec) {
    Object.assign(this, { tx, id, st, sec, agents: new Map(), dirty: new Set(), changed: false, all: false });
  }

  static async load(tx, id) {
    const [s, x] = [await tx.get(stateRef(id)), await tx.get(secretRef(id))];
    if (!s.exists || !x.exists) return null;
    return new Game(tx, id, s.data(), x.data());
  }

  /** Reads the agent documents of these students (once). */
  async need(uids) {
    const missing = [...new Set(uids.filter((u) => u && !this.agents.has(u)))];
    if (!missing.length || this.all) return;
    const snaps = await this.tx.getAll(...missing.map((u) => agentRef(this.id, u)));
    for (const s of snaps) this.agents.set(s.id, s.exists ? s.data() : null);
  }

  /** Reads every agent document of the room. */
  async needAll() {
    if (this.all) return;
    const snap = await this.tx.get(agentsOf(this.id));
    for (const d of snap.docs) if (!this.agents.has(d.id)) this.agents.set(d.id, d.data());
    this.all = true;
  }

  agent(uid) { return this.agents.get(uid) ?? null; }
  touch(uid) { if (this.agent(uid)) this.dirty.add(uid); }
  nick(uid) { return this.st.players?.[uid] ?? 'Someone'; }
  get running() { return this.st.status === 'running'; }

  note(uid, text, now) {
    const a = this.agent(uid);
    if (!a) return;
    a.notes = withNote(a.notes, text, now);
    this.touch(uid);
  }

  score(team, n, kind) {
    if (!TEAMS.includes(team) || !n) return;
    this.sec.breakdown[team][kind] += n;
    this.st.scores[team] = (this.st.scores[team] ?? 0) + n;
    this.changed = true;
  }

  lock(who, target, team) {
    const a = this.agent(who);
    if (!a) return;
    a.locked = { ...(a.locked ?? {}), [target]: team };
    if (a.board) delete a.board[target];
    this.touch(who);
  }

  /** Applies an outcome from the engine: points, a locked name, messages, news. */
  apply(out, kind, now) {
    if (out.score) this.score(out.score.team, out.score.n, kind);
    if (out.lock) this.lock(out.lock.who, out.lock.target, out.lock.team);
    for (const n of out.notes ?? []) this.note(n.to, n.text, now);
    if (out.feed) { this.st.feed = withFeed(this.st.feed, out.feed, now); this.changed = true; }
  }

  /** Sets the running mission (null ends it) and the view of the students in it. Needs their documents. */
  setMission(m, now) {
    const old = this.sec.mission;
    for (const u of [old?.a, old?.b]) { const a = this.agent(u); if (a?.mission) { a.mission = null; this.touch(u); } }
    this.sec.mission = m;
    if (!m) this.sec.lastMissionAt = now;
    for (const u of [m?.a, m?.b]) { const a = this.agent(u); if (a) { a.mission = missionView(m, u); this.touch(u); } }
    this.changed = true;
  }

  /** Ends a mission past its time, and the game when it is over. */
  async advance(now) {
    if (!this.running) return;
    const m = this.sec.mission;
    const out = expireOutcome(m, now);
    if (out) {
      await this.need([m.a, m.b]);
      this.apply(out, 'missions', now);
      this.setMission(null, now);
    }
    if (gameOver({ ...this.st, done: this.sec.done }, now)) await this.end(now);
  }

  /** Starts a mission when one is due (after a saved block, SPEC 8.6). */
  async maybeMission(now, rand = Math.random) {
    const s = this.st.settings;
    if (!missionDue({ running: this.running, mission: this.sec.mission, lastMissionAt: this.sec.lastMissionAt, pause: s.pause }, now)) return;
    await this.needAll();
    const players = [...this.agents.entries()].filter(([, a]) => a?.team).map(([uid, a]) => ({ uid, lastSeenAt: a.lastSeenAt ?? 0 }));
    const m = chooseMission({ settings: s, kind: this.st.kind, players, teams: this.sec.teams, revealed: this.st.revealed, now, rand });
    if (m) this.setMission(m, now);
  }

  /** Starts the game: two random teams of the students in the lobby. */
  async start(now, rand = Math.random) {
    await this.needAll();
    const uids = Object.keys(this.st.players ?? {}).filter((u) => this.agent(u));
    if (uids.length < MIN_PLAYERS) fail('failed-precondition', 'too-few-agents', { min: MIN_PLAYERS, have: uids.length });
    const teams = assignTeams(uids, rand);
    this.sec.teams = teams;
    for (const u of uids) { this.agent(u).team = teams[u]; this.touch(u); }
    const min = this.st.settings.minutes;
    Object.assign(this.st, { status: 'running', startedAt: now, endsAt: min ? now + min * 60e3 : null });
    this.sec.lastMissionAt = now; // the first mission after the first pause
    this.changed = true;
  }

  /** Ends the game: board points, the size factor, the teams for everyone to see (SPEC 8.6). */
  async end(now) {
    if (this.st.status === 'ended') return;
    if (this.st.status === 'lobby') { Object.assign(this.st, { status: 'ended', endedAt: now }); this.changed = true; return; }
    await this.needAll();
    if (this.sec.mission) this.setMission(null, now);
    const agents = Object.fromEntries([...this.agents.entries()].filter(([, a]) => a));
    const board = boardPoints(this.sec.teams, agents, this.st.revealed);
    for (const t of TEAMS) this.sec.breakdown[t].board = board[t];
    const f = finalScores(this.sec.breakdown, this.sec.teams);
    Object.assign(this.st, {
      status: 'ended', endedAt: now, scores: f.scores,
      final: { teams: this.sec.teams, breakdown: this.sec.breakdown, raw: f.raw, factor: f.factor, winner: winnerOf(f.scores) },
    });
    this.changed = true;
  }

  /** A student joins: in the lobby without a team, later in the smaller team. Not after the end. */
  join(uid, nickname, now, rand = Math.random) {
    if (this.agent(uid) || this.st.status === 'ended') return;
    const team = this.running ? joinTeam(this.sec.teams, rand) : null;
    if (team) this.sec.teams = { ...this.sec.teams, [uid]: team };
    this.st.players = { ...(this.st.players ?? {}), [uid]: nickname };
    this.agents.set(uid, { nickname, team, badges: 0, good: 0, accused: [], board: {}, locked: {}, mission: null, notes: [], joinedAt: now, lastSeenAt: now });
    this.dirty.add(uid);
    this.changed = true;
  }

  /** A row deleted by the teacher (SPEC 8.3): the student leaves the game and its lists. */
  async remove(uid, now) {
    await this.need([uid]);
    if (this.sec.mission && [this.sec.mission.a, this.sec.mission.b].includes(uid)) {
      await this.need([this.sec.mission.a, this.sec.mission.b]);
      this.setMission(null, now);
    }
    const drop = (o) => { if (o && uid in o) delete o[uid]; };
    drop(this.st.players); drop(this.st.revealed); drop(this.sec.teams); drop(this.sec.done);
    if (this.agents.get(uid)) { this.agents.set(uid, null); this.dirty.add(uid); }
    this.changed = true;
  }

  commit() {
    if (this.changed) { this.tx.set(stateRef(this.id), this.st); this.tx.set(secretRef(this.id), this.sec); }
    for (const u of this.dirty) {
      const a = this.agents.get(u);
      if (a) this.tx.set(agentRef(this.id, u), a); else this.tx.delete(agentRef(this.id, u));
    }
  }
}

/**
 * After a saved block of a student's (first) attempt: a good block scores for the team, every second one
 * gives a badge; a finished sheet counts for the end; a mission may start. → { good, badge } or null.
 */
export async function blockSaved(g, uid, { score, max, finished }, now) {
  await g.need([uid]);
  const a = g.agent(uid);
  if (!a?.team || !g.running) {
    if (a) { a.lastSeenAt = now; g.touch(uid); }
    return null;
  }
  a.lastSeenAt = now;
  const good = blockSucceeds(score, max, g.st.settings.threshold);
  let badge = false;
  if (good) {
    a.good = (a.good ?? 0) + 1;
    g.score(a.team, BLOCK_POINTS, 'blocks');
    if (badgeAfter(a.good)) { a.badges = (a.badges ?? 0) + 1; badge = true; g.note(uid, 'You earned an accusation badge.', now); }
  }
  g.touch(uid);
  if (finished) { g.sec.done = { ...(g.sec.done ?? {}), [uid]: true }; g.changed = true; }
  await g.advance(now);
  await g.maybeMission(now);
  return { good, badge };
}

// ---- callables ---------------------------------------------------------------------------------------------

/**
 * The teacher's game screen: { editionId, action: 'start' | 'end' | 'tick' } → { status }. Start needs at least
 * MIN_PLAYERS students in the lobby; End works at any time; tick ends a mission or the game past its time.
 */
export const wsAgentControl = callable(async (req) => {
  const me = teacher(req);
  const d = req.data ?? {};
  if (!idOk(d.editionId) || !['start', 'end', 'tick'].includes(d.action)) fail('invalid-argument', 'bad-request');
  return fs().runTransaction(async (tx) => {
    const e = await tx.get(editionRef(d.editionId));
    if (!e.exists || e.get('owner') !== me.uid) fail('not-found', 'no-edition');
    const g = await Game.load(tx, d.editionId);
    if (!g) fail('failed-precondition', 'no-game');
    const now = Date.now();
    if (d.action === 'start') {
      if (g.st.status !== 'lobby') fail('failed-precondition', 'started');
      if (!isOpen(e.data(), now)) fail('failed-precondition', 'closed');
      await g.start(now);
    } else if (d.action === 'end') {
      await g.end(now);
    } else {
      await g.advance(now);
    }
    g.commit();
    return { status: g.st.status };
  });
});

/**
 * A student in the game: { editionId, action, target?, team? } → { ok }.
 *   seen    – the page is open (missions choose active students; it also ends what is past its time)
 *   accuse  – target is on the other team (uses a badge)
 *   name    – the name picked in a mission
 *   board   – target on the student's own board: team 'red' | 'blue' | null
 * Refusals: no-game, not-in-game, not-running, closed, and the engine's reasons (no-badge, revealed, …).
 */
export const wsAgentAct = callable(async (req) => {
  if (!req.auth) fail('unauthenticated', 'sign-in');
  const uid = req.auth.uid;
  const d = req.data ?? {};
  if (!idOk(d.editionId) || !['seen', 'accuse', 'name', 'board'].includes(d.action)) fail('invalid-argument', 'bad-request');
  if (d.action !== 'seen' && !uidOk(d.target)) fail('invalid-argument', 'bad-request');
  await limit(`agent_${uid}`, ACTS_PER_MINUTE, 60e3);
  return fs().runTransaction(async (tx) => {
    const e = await tx.get(editionRef(d.editionId));
    if (!e.exists || e.get('agents') !== true) fail('not-found', 'no-game');
    const g = await Game.load(tx, d.editionId);
    if (!g) fail('not-found', 'no-game');
    const now = Date.now();
    await g.need([uid, d.target]);
    const a = g.agent(uid);
    if (!a) fail('failed-precondition', 'not-in-game');
    await g.advance(now);
    if (d.action === 'seen') {
      if (now - (a.lastSeenAt ?? 0) >= SEEN_WRITE_MS) { a.lastSeenAt = now; g.touch(uid); }
      g.commit();
      return { ok: true, status: g.st.status };
    }
    // A refusal rolls the whole transaction back; the next heartbeat ends what is past its time.
    if (!g.running) fail('failed-precondition', 'not-running');
    if (!isOpen(e.data(), now)) fail('failed-precondition', 'closed');
    a.lastSeenAt = now; g.touch(uid);
    const teams = g.sec.teams;
    if (d.action === 'accuse') {
      const out = accuseOutcome({ by: uid, target: d.target, me: a, teams, revealed: g.st.revealed, nick: (u) => g.nick(u) });
      if (!out.ok) fail('failed-precondition', out.reason);
      a.badges -= 1;
      a.accused = [...(a.accused ?? []), d.target];
      if (out.reveal) {
        g.st.revealed = { ...(g.st.revealed ?? {}), [out.reveal.target]: out.reveal.team };
        // An unmasked agent leaves a running mission (they never take part in one, SPEC 8.6).
        const m = g.sec.mission;
        if (m && (m.a === d.target || m.b === d.target)) { await g.need([m.a, m.b]); g.setMission(null, now); }
      }
      g.apply(out, 'accusations', now);
    } else if (d.action === 'name') {
      const m = g.sec.mission;
      if (m) await g.need([m.a, m.b]);
      const out = pickOutcome(m, uid, d.target, teams, now, (u) => g.nick(u));
      if (!out.ok) fail('failed-precondition', out.reason);
      g.apply(out, 'missions', now);
      if (out.done) g.setMission(null, now); else g.setMission(out.mission, now);
    } else {
      const team = d.team ?? null;
      const out = boardOutcome({ by: uid, target: d.target, team, me: a, teams, revealed: g.st.revealed });
      if (!out.ok) fail('failed-precondition', out.reason);
      a.board = { ...(a.board ?? {}) };
      if (team) a.board[d.target] = team; else delete a.board[d.target];
    }
    g.commit();
    return { ok: true };
  });
});
