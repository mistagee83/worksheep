// Agents mode on the student page (SPEC 8.6): the lobby, the secret team, badges and accusations, missions,
// the private team board, messages, and the end with both teams. The student's page listens to its own agent
// document and the room's shared game state (Firestore rules: only these two, 14/16); every action is the
// wsAgentAct callable, which decides the outcome. No AI here (SPEC 2.2).
import { doc, onSnapshot } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { esc, plural, art, crest, howToPlay } from './ui.js';
import { TEAMS, TEAM_NAME, HEARTBEAT_MS, sumOf } from '/engines/agents.js';

const ERR = {
  'no-badge': 'You have no badge left. You get one for every second good block.',
  revealed: 'This agent is unmasked already.',
  accused: 'You have accused this student before.',
  'bad-target': 'Choose a name from the list.',
  'too-late': 'Time is up for this mission.',
  'too-early': 'Watch first. The names open when the time is up.',
  'no-mission': 'This mission is over.',
  'no-guess': 'Your guess is used up.',
  locked: 'This name is known for sure. It stays where it is.',
  'not-running': 'The game is not on now.',
  closed: 'This room is closed.',
  'rate-limit': 'That was very fast. Wait a moment.',
};
const errText = (e) => ERR[e?.reason] ?? 'That did not work. Check the internet and try again.';
const fmtLeft = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** A mission's phase on this phone: 'watch' until the names open, then 'name'; '' without a mission. */
const phaseOf = (m) => (!m ? '' : m.role === 'signal' ? 'signal' : Date.now() >= (m.opensAt ?? 0) ? 'name' : 'watch');
const MISSION_ART = { lookout: 'lookout', signal: 'signal', watch: 'agent' };


/**
 * Starts the agents layer. host(): the element to draw in (the page may re-create it). onStatus(status):
 * 'lobby' | 'running' | 'ended' | 'none' (not in a game), so the page can hide the sheet in the lobby.
 */
export function agentsUI({ fb, editionId, host, onStatus = () => {} }) {
  const uid = fb.auth.currentUser?.uid;
  const A = { state: null, me: null, none: false, open: null, confirm: null, busy: false, error: '', pick: '', peek: false, shown: null, phase: '' };
  const seenKey = `ws-notes:${editionId}:${uid}`;
  const introKey = `ws-intro:${editionId}:${uid}`;
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

  // Messages (notes) arrive in the agent document; each shows once as a toast.
  const toasts = Object.assign(document.createElement('div'), { className: 'agent-toasts' });
  toasts.setAttribute('role', 'status');
  document.body.append(toasts);
  function toast(text) {
    const t = Object.assign(document.createElement('p'), { className: 'agent-toast', textContent: text });
    toasts.append(t);
    setTimeout(() => t.remove(), 7000);
  }
  function showNotes(notes) {
    const seen = new Set(JSON.parse(read(seenKey) ?? '[]'));
    const fresh = (notes ?? []).filter((n) => !seen.has(n.id));
    for (const n of fresh) { toast(n.text); seen.add(n.id); }
    if (fresh.length) write(seenKey, JSON.stringify([...seen].slice(-40)));
  }

  const status = () => (A.none ? 'none' : A.state?.status ?? null);
  let last = null;
  function changed() {
    const s = status();
    if (s !== last) { last = s; onStatus(s); }
    paint();
  }

  const subs = [
    onSnapshot(doc(fb.db, 'wsEditions', editionId, 'agents', uid), (s) => {
      if (!s.exists()) { A.none = true; changed(); return; }
      A.me = s.data();
      showNotes(A.me.notes);
      changed();
    }, () => { A.none = true; changed(); }),
    onSnapshot(doc(fb.db, 'wsEditions', editionId, 'game', 'state'), (s) => { A.state = s.exists() ? s.data() : null; changed(); }, () => { A.none = true; changed(); }),
  ];

  // The page reports in while it is open: missions choose active students, and a late mission or game ends.
  const beat = () => { if (document.visibilityState === 'visible' && !A.none) fb.call('wsAgentAct', { editionId, action: 'seen' }).catch(() => {}); };
  const heart = setInterval(beat, HEARTBEAT_MS);
  const onVisible = () => beat();
  document.addEventListener('visibilitychange', onVisible);
  beat();
  // The clocks: the game time and the mission time.
  const clock = setInterval(() => {
    for (const el of document.querySelectorAll('[data-until]')) el.textContent = fmtLeft(Number(el.dataset.until) - Date.now());
    if (phaseOf(A.me?.mission) !== A.phase) paint(); // the names open
  }, 1000);

  async function act(data, after = () => {}) {
    if (A.busy) return;
    A.busy = true; A.error = ''; paint();
    try { await fb.call('wsAgentAct', { editionId, ...data }); after(); } catch (e) { console.warn('agent', e.code, e.reason); A.error = errText(e); }
    A.busy = false; paint();
  }

  // ---- views ---------------------------------------------------------------------------------------------
  const nick = (u) => A.state?.players?.[u] ?? '';
  const others = () => Object.keys(A.state?.players ?? {}).filter((u) => u !== uid).sort((a, b) => nick(a).localeCompare(nick(b)));
  const dis = () => (A.busy ? 'disabled' : '');
  const errLine = () => (A.error ? `<p class="msg msg--error" role="alert">${esc(A.error)}</p>` : '');

  function lobby() {
    const n = Object.keys(A.state.players ?? {}).length;
    return `<div class="card stack-sm agent-lobby">${art('agent', { size: 96 })}
      <h2>You are in</h2>
      <p>Wait for your teacher to start the game.</p>
      <p class="muted small">${plural(n, 'student')} in the room.</p>
      <h3>How to play</h3>${howToPlay(44)}</div>`;
  }

  // The team is never on screen by itself: a neighbour could read it. It shows only while the student holds
  // the button down.
  function bar() {
    const me = A.me;
    const t = me.team;
    const st = A.state;
    const unmasked = st.revealed?.[uid];
    const intro = read(introKey) !== '1';
    return `${intro ? `<div class="card stack-sm agent-intro" role="alert"><h2>Your secret team is ready</h2>
      <p>Hold the button below to see it. Keep your screen to yourself.</p>
      <p><button class="btn btn--small" type="button" data-ag="seen-intro">Got it</button></p></div>` : ''}
    <section class="agent-bar card" aria-label="Your game">
      <button class="agent-peek${A.peek ? ` is-on team-panel--${t}` : ''}" type="button" data-ag="peek" aria-pressed="${A.peek}">
        ${A.peek ? `${crest(t, 40)}<span class="agent-team-name">${TEAM_NAME[t]} team</span>` : `${art('agent', { size: 40 })}<span>Hold to see your team</span>`}</button>
      <div class="agent-badges">${art('badge', { size: 32, fallback: '/img/brand/mark.svg' })}<span><strong>${me.badges ?? 0}</strong> ${me.badges === 1 ? 'badge' : 'badges'}</span></div>
      <div class="row tight agent-actions">
        <button class="btn btn--small" type="button" data-ag="accuse" ${(me.badges ?? 0) > 0 ? dis() : 'disabled'}>Accuse</button>
        <button class="btn btn--ghost btn--small" type="button" data-ag="board" ${dis()}>Team board</button>
      </div>
      <p class="agent-time">${st.endsAt ? `<span data-until="${st.endsAt}">${fmtLeft(st.endsAt - Date.now())}</span> left` : 'Until everyone has finished'}</p>
      ${unmasked ? '<p class="muted small agent-unmasked">You are unmasked. Your blocks still count.</p>' : ''}
    </section>`;
  }

  // A mission is a strip at the bottom of the screen. It opens by itself once, when it arrives; the student
  // can fold it away. Watchers can choose a name only when the signal time is over.
  function mission() {
    const m = A.me?.mission;
    if (!m) return '';
    if (A.shown !== m.id) { A.shown = m.id; A.fold = false; }
    const phase = phaseOf(m);
    const naming = phase === 'name';
    const open = !A.fold;
    const head = m.role === 'signal' ? 'Mission: give a signal' : naming ? (m.pick ? 'Mission: choose the name now' : 'Mission: wait for the result') : 'Mission: watch';
    const clock = naming || m.role === 'signal' ? m.until : m.opensAt;
    const when = m.role === 'signal' ? 'left' : naming ? 'left' : 'until the names open';
    const names = others();
    const picker = naming && m.pick ? `<form class="row tight agent-pick" data-agpick>
        <label class="visually-hidden" for="ag-pick">The name</label>
        <select id="ag-pick" ${dis()}><option value="">Choose the name</option>${names.map((u) => `<option value="${esc(u)}"${A.pick === u ? ' selected' : ''}>${esc(nick(u))}</option>`).join('')}</select>
        <button class="btn btn--small" type="submit" ${dis()}>Name them</button></form>
        <p class="muted small">${m.role === 'lookout' ? 'You have one guess.' : 'One name only.'}</p>` : '';
    const tip = m.role === 'signal' ? 'Do it so that a classmate can notice it, but not too obviously.'
      : naming ? '' : 'Watch the class. You can choose the name when the time is up.';
    return `<section class="agent-strip${naming && m.pick ? ' is-naming' : ''}${open ? ' is-open' : ''}" aria-label="Mission">
      <button class="agent-strip-head" type="button" data-ag="fold" aria-expanded="${open}">
        ${art(MISSION_ART[m.role] ?? 'agent', { size: 36 })}<span class="agent-strip-title">${head}</span>
        <span class="agent-strip-time"><strong data-until="${clock}">${fmtLeft(clock - Date.now())}</strong> ${when}</span>
        <span class="agent-strip-fold">${open ? 'Hide' : 'Show'}</span></button>
      ${open ? `<div class="agent-strip-body stack-sm"><p class="agent-mission-text">${esc(m.text)}</p>
        ${tip ? `<p class="muted small">${tip}</p>` : ''}${picker}${A.error ? errLine() : ''}</div>` : ''}
    </section>`;
  }

  function overlay() {
    if (!A.open) return '';
    const st = A.state;
    const me = A.me;
    let body = '';
    if (A.open === 'accuse') {
      if (A.confirm) {
        body = `<h2>Accuse ${esc(nick(A.confirm))}?</h2>
          <p>You say ${esc(nick(A.confirm))} is on the other team. Right: +1 for your team, and everyone hears that an agent was unmasked. Wrong: -1 for your team. It uses one badge.</p>
          ${errLine()}<div class="row tight"><button class="btn" type="button" data-ag="accuse-yes" ${dis()}>${A.busy ? 'Accusing…' : 'Accuse'}</button>
          <button class="btn btn--ghost" type="button" data-ag="accuse-back" ${dis()}>Back</button></div>`;
      } else {
        const list = others().filter((u) => !st.revealed?.[u] && !(me.accused ?? []).includes(u) && me.locked?.[u] !== me.team);
        body = `<h2>Accuse a student</h2><p class="muted small">Who is on the other team? You have ${plural(me.badges ?? 0, 'badge')}.</p>
          ${list.length ? `<ul class="plain agent-names">${list.map((u) => `<li><button class="btn btn--ghost btn--small" type="button" data-agaccuse="${esc(u)}" ${dis()}>${esc(nick(u))}</button></li>`).join('')}</ul>` : '<p class="muted">Nobody is left to accuse.</p>'}`;
      }
    } else {
      body = `<h2>Team board</h2><p class="muted small">Put each classmate where you think they belong. At the end, every right name is +1 for your team and every wrong one is -1. Leave a name on ? if you are not sure. Names you know for sure are locked.</p>
        ${errLine()}<ul class="plain agent-board">${others().map((u) => {
          const fixed = st.revealed?.[u] ?? me.locked?.[u] ?? null;
          const cur = fixed ?? me.board?.[u] ?? null;
          const btn = (t, label) => `<button type="button" class="seg-btn${cur === t ? ' is-on' : ''}${t ? ` seg-btn--${t}` : ''}" aria-pressed="${cur === t}" data-agboard="${esc(u)}:${t ?? ''}" ${fixed || A.busy ? 'disabled' : ''}>${label}</button>`;
          return `<li class="agent-board-row"><span class="agent-board-name">${esc(nick(u))}${fixed ? ` <span class="muted small">${st.revealed?.[u] ? 'unmasked' : 'known'}</span>` : ''}</span>
            <span class="seg seg--small" role="group" aria-label="${esc(nick(u))}">${btn('red', 'Red')}${btn(null, '?')}${btn('blue', 'Blue')}</span></li>`;
        }).join('')}</ul>`;
    }
    return `<div class="agent-overlay" data-ag="close-bg"><div class="card stack-sm agent-dialog" role="dialog" aria-modal="true">${body}
      <p><button class="btn btn--solid btn--small" type="button" data-ag="close">Close</button></p></div></div>`;
  }

  function ended() {
    const st = A.state;
    const f = st.final;
    if (!f) return '<div class="card"><p>The game is over.</p></div>';
    const mine = f.teams?.[uid];
    const head = !f.winner ? 'It is a tie' : f.winner === mine ? 'Your team wins' : `The ${TEAM_NAME[f.winner]} team wins`;
    const roster = (t) => Object.entries(f.teams).filter(([, x]) => x === t).map(([u]) => nick(u)).filter(Boolean).sort((a, b) => a.localeCompare(b));
    const rows = [['Good blocks', 'blocks'], ['Missions', 'missions'], ['Accusations', 'accusations'], ['Team board', 'board']];
    return `<section class="card stack-sm agent-end">
      ${f.winner ? art(`win-${f.winner}`, { cls: 'game-banner', size: 1280 }) : ''}
      <div class="row">${f.winner ? crest(f.winner, 56) : art('agent', { size: 72 })}<div><h2>${head}</h2>
        <p class="muted">Red ${st.scores.red} · Blue ${st.scores.blue}</p></div></div>
      <div class="table-wrap"><table class="results"><thead><tr><th scope="col">Points</th>${TEAMS.map((t) => `<th scope="col" class="num">${TEAM_NAME[t]}</th>`).join('')}</tr></thead><tbody>
        ${rows.map(([label, k]) => `<tr><th scope="row">${label}</th>${TEAMS.map((t) => `<td class="num">${f.breakdown[t][k]}</td>`).join('')}</tr>`).join('')}
        <tr><th scope="row">Total</th>${TEAMS.map((t) => `<td class="num">${sumOf(f.breakdown[t])}</td>`).join('')}</tr>
        <tr><th scope="row">Final score</th>${TEAMS.map((t) => `<td class="num"><strong>${st.scores[t]}</strong></td>`).join('')}</tr></tbody></table></div>
      <div class="agent-rosters">${TEAMS.map((t) => `<div><p class="label">${TEAM_NAME[t]} team</p><ul class="plain name-chips">${roster(t).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
    </section>`;
  }

  function view() {
    const s = status();
    if (!s || s === 'none') return '';
    if (s === 'lobby') return lobby();
    if (s === 'ended') return ended();
    if (!A.me?.team) return lobby();
    return `${bar()}${mission()}${overlay()}`;
  }

  function paint() {
    const el = host();
    if (!el) return;
    const sel = document.getElementById('ag-pick');
    if (sel) A.pick = sel.value;
    A.phase = phaseOf(A.me?.mission);
    el.innerHTML = view();
  }

  // ---- events (on the page, so a re-created host keeps working) -------------------------------------------
  const onClick = (e) => {
    const el = host();
    if (!el || !el.contains(e.target)) return;
    const b = e.target.closest('[data-ag],[data-agaccuse],[data-agboard]');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.ag === 'close-bg' && e.target !== b) return; // a click inside the dialog
    if (d.ag === 'seen-intro') { write(introKey, '1'); return paint(); }
    if (d.ag === 'peek') return; // held down, see below
    if (d.ag === 'fold') { A.fold = !A.fold; return paint(); }
    if (d.ag === 'accuse') { A.open = 'accuse'; A.confirm = null; A.error = ''; return paint(); }
    if (d.ag === 'board') { A.open = 'board'; A.error = ''; return paint(); }
    if (d.ag === 'close' || d.ag === 'close-bg') { A.open = null; A.confirm = null; A.error = ''; return paint(); }
    if (d.ag === 'accuse-back') { A.confirm = null; A.error = ''; return paint(); }
    if (d.agaccuse) { A.confirm = d.agaccuse; return paint(); }
    if (d.ag === 'accuse-yes' && A.confirm) return act({ action: 'accuse', target: A.confirm }, () => { A.open = null; A.confirm = null; });
    if (d.agboard) {
      const [target, team] = d.agboard.split(':');
      return act({ action: 'board', target, team: team || null });
    }
  };
  const onSubmit = (e) => {
    if (!e.target.matches?.('[data-agpick]')) return;
    e.preventDefault();
    const target = e.target.querySelector('select')?.value;
    if (!target) { A.error = 'Choose a name first.'; toast(A.error); return; }
    act({ action: 'name', target }, () => { A.pick = ''; });
  };
  // Hold to see the team: pointer down shows it, any release hides it (also a key held on the button).
  const peek = (on) => { if (A.peek !== on) { A.peek = on; paint(); } };
  const onDown = (e) => { if (e.target.closest?.('[data-ag="peek"]') && host()?.contains(e.target)) { e.preventDefault(); peek(true); } };
  const onUp = () => peek(false);
  const onKey = (e) => { if ((e.key === ' ' || e.key === 'Enter') && e.target.closest?.('[data-ag="peek"]')) { e.preventDefault(); peek(e.type === 'keydown'); } };
  document.addEventListener('pointerdown', onDown);
  for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, onUp);
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKey);
  document.addEventListener('contextmenu', (e) => { if (e.target.closest?.('[data-ag="peek"]')) e.preventDefault(); });
  document.addEventListener('click', onClick);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && A.open) { A.open = null; A.confirm = null; paint(); } });

  return {
    toast,
    status,
    paint,
    destroy() {
      subs.forEach((u) => u()); clearInterval(heart); clearInterval(clock);
      document.removeEventListener('visibilitychange', onVisible);
      document.removeEventListener('click', onClick);
      document.removeEventListener('submit', onSubmit);
      document.removeEventListener('pointerdown', onDown);
      for (const ev of ['pointerup', 'pointercancel', 'blur']) window.removeEventListener(ev, onUp);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKey);
      toasts.remove();
    },
  };
}
