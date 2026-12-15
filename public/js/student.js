// Worksheep student page (SPEC 8.2): /w/<code>. The student types a nickname and works through the sheet; no
// account, no personal data. Anonymous Firebase Auth is the device id: the browser keeps it, so a reload goes
// on where the student stopped. Each checked block is saved with wsSaveBlock, which scores it again from the
// stored key; the instant feedback comes from the same score() in the browser. No AI here (SPEC 2.2).
import { onAuthStateChanged, signInAnonymously } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import { firebase } from './firebase.js';
import { esc, plural } from './ui.js';
import { renderSheet, kindLabel } from './sheet/index.js';
import { isCode, normaliseCode, editionPath, NICK_MAX } from '/engines/editions.js';
import { checkOrder } from '/engines/game.js';
import { agentsUI } from './agents-ui.js';

const $app = document.getElementById('app');
// Its own Firebase app: the anonymous student never touches a teacher's session in the same browser.
const fb = firebase('student');

/** The code from /w/<code> (or ?code=). */
const codeFromUrl = () => normaliseCode(location.pathname.match(/^\/w\/([^/?#]+)/)?.[1] ?? new URLSearchParams(location.search).get('code') ?? '');

// Challenge Sheet: ?cs=<token> connects the attempt to a challenge; ?nick= fills in the nickname (the student can
// change it).
const PARAMS = new URLSearchParams(location.search);
const CS_TOKEN = /^[A-Za-z0-9_-]{43}$/.test(PARAMS.get('cs') ?? '') ? PARAMS.get('cs') : null;
const NICK = (PARAMS.get('nick') ?? '').slice(0, 40);

const S = {
  code: codeFromUrl(),
  stage: 'loading', // loading | code | missing | closed | nick | sheet | error
  error: '', busy: false,
  ed: null, // the wsOpenEdition answer
  attempt: null, tries: 0,
  save: { state: 'idle', note: '' }, // idle | saving | failed
};
const queue = []; // blocks waiting to be saved, in order: { index, answers }

const ERR = {
  'bad-code': 'This code is not right. A code has 5 letters and numbers.',
  'no-edition': 'There is no worksheet with this code. Check the code with your teacher.',
  closed: 'This worksheet is closed. It does not take answers any more. Ask your teacher for a new code.',
  'edition-full': 'This worksheet is full. Ask your teacher for a new link.',
  'one-try': 'In Agents mode, the worksheet is done once.',
  'bad-nickname': `Type a nickname (1-${NICK_MAX} characters).`,
  'rate-limit': 'That was very fast. Wait a moment, we will save your answers then.',
  network: 'No connection. Check the internet and try again.',
};
const errText = (e) => ERR[e?.reason] ?? `Something went wrong. Try again. (${e?.code ?? 'unknown'})`;

// ---- views -------------------------------------------------------------------------------------------------
const top = (right = '') => `<header class="topbar theme-board">
  <span class="logo"><img src="/img/brand/mark.svg" alt="" width="36" height="36"><span class="logo-name">Worksheep</span></span>
  <div class="topbar-right">${right}</div></header>`;
const page = (body, right = '') => `${top(right)}<main class="page student">${body}</main>`;
const mascot = (pose = 'default', size = 120) => `<img class="student-mascot" src="/img/brand/mascot-${pose}.svg" alt="" width="${size}" height="${size}">`;
const errorLine = () => (S.error ? `<p class="msg msg--error" role="alert">${esc(S.error)}</p>` : '');
const dis = () => (S.busy ? 'disabled' : '');

function codeView(note = '') {
  return page(`<div class="card stack-sm student-card">${mascot()}
    <h1>Open a worksheet</h1>
    ${note ? `<p class="msg msg--error" role="alert">${esc(note)}</p>` : ''}
    <form class="stack-sm" data-codeform novalidate>
      <div class="field"><label for="code">The code from your teacher</label>
        <input id="code" name="code" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="7" class="code-input" value="${esc(S.code)}" placeholder="ABC23"></div>
      <button class="btn" type="submit">Open the worksheet</button>
    </form></div>`);
}

function closedView() {
  const a = S.ed?.attempt;
  const mine = a && Object.keys(a.blocks ?? {}).length ? `<p>Your score: <strong>${a.total} / ${a.max}</strong>${a.finished ? '' : ' (not finished)'}.</p>` : '';
  return page(`<div class="card stack-sm student-card"><img class="student-mascot" src="/img/art/closed.webp" alt="" width="140" height="140">
    <h1>${esc(S.ed?.title ?? 'Worksheet')}</h1>
    <p>This worksheet is closed. It does not take answers any more. If you need to do it again, ask your teacher for a new code.</p>${mine}</div>`);
}

function nickView() {
  const e = S.ed;
  const n = e.blocks.length;
  return page(`<div class="card stack-sm student-card">${mascot()}
    <h1>${esc(e.title)}</h1>
    <p class="muted">${esc(e.level)} · ${esc(kindLabel(e.kind))} · ${plural(n, 'task')} · ${plural(e.max, 'point')}</p>
    ${errorLine()}
    <form class="stack-sm" data-nickform novalidate>
      <div class="field"><label for="nick">Your nickname</label>
        <input id="nick" name="nick" type="text" autocomplete="off" maxlength="${NICK_MAX}" value="${esc(NICK.slice(0, NICK_MAX))}" required></div>
      <p class="muted small">${e.agents ? 'Use a name your classmates know you by.' : 'Use a nickname your teacher knows, not your full name.'}</p>
      <button class="btn" type="submit" ${dis()}>${S.busy ? 'Starting…' : 'Start'}</button>
    </form></div>`);
}

function saveLine() {
  const s = S.save;
  if (s.state === 'saving') return '<p class="save-line muted small" role="status">Saving your answers…</p>';
  if (s.state === 'failed') {
    return `<div class="save-line msg msg--error" role="alert"><p>${esc(s.note)}</p>
      ${s.retry ? '<p><button class="btn btn--solid btn--small" type="button" data-retry>Save again</button></p>' : ''}</div>`;
  }
  return '';
}

// ---- the sheet ---------------------------------------------------------------------------------------------
// Whether this attempt opened a lightbulb or the vault (the "Curious mind" trophy, SPEC 7.1): a per-device
// convenience in localStorage; the score never depends on it.
const HELP_KEY = (id) => `ws-help:${id}`;
const helpUsed = (id) => { try { return localStorage.getItem(HELP_KEY(id)) === '1'; } catch { return false; } };
const rememberHelp = (id) => { try { localStorage.setItem(HELP_KEY(id), '1'); } catch { /* private mode */ } };
// The game events of this attempt (per-item tries and fixes, SPEC 7.1), so a reload shows the same XP and streak.
const LOG_KEY = (id) => `ws-log:${id}`;
const readLog = (id) => { try { return JSON.parse(localStorage.getItem(LOG_KEY(id)) ?? '[]'); } catch { return []; } };
const addLog = (id, e) => { try { localStorage.setItem(LOG_KEY(id), JSON.stringify([...readLog(id), e].slice(-500))); } catch { /* private mode */ } };

let sheetNode = null; // the rendered sheet, kept while the attempt lasts (answers in progress stay)
let doneBox = null;

function mountSheet() {
  const host = document.getElementById('sheet-host');
  if (!host) return;
  if (!sheetNode) {
    sheetNode = document.createElement('div');
    doneBox = document.createElement('div');
    doneBox.className = 'student-done';
    const a = S.attempt;
    const saved = Object.fromEntries(Object.entries(a.blocks ?? {}).map(([i, b]) => [i, b.answers ?? {}]));
    renderSheet(sheetNode, { title: S.ed.title, level: S.ed.level, kind: S.ed.kind, blocks: S.ed.blocks }, {
      skin: S.ed.skin, seed: `${S.ed.editionId}:${a.id}`, saved, order: checkOrder(a.blocks),
      game: S.ed.game, vault: S.ed.vault, help: helpUsed(`${S.ed.editionId}:${a.id}`), onHelp: () => rememberHelp(`${S.ed.editionId}:${a.id}`),
      log: readLog(`${S.ed.editionId}:${a.id}`), onEvent: (e) => addLog(`${S.ed.editionId}:${a.id}`, e),
      onBlockChecked: (index, { answers }) => { queue.push({ index, answers }); flush(); },
      onDone: () => { paintDone(); },
    });
    sheetNode.append(doneBox);
    paintDone();
  }
  host.replaceChildren(sheetNode);
}

/** Under the summary: whether everything is saved, and "Try again" (14/7) once it is. */
function paintDone() {
  if (!doneBox) return;
  const all = S.ed.blocks.length;
  const savedCount = Object.keys(S.attempt.blocks ?? {}).length;
  if (savedCount < all) { doneBox.replaceChildren(); return; }
  // Agents mode: one go only (SPEC 8.6).
  if (S.ed.agents) { doneBox.innerHTML = '<div class="card stack-sm"><p><strong>Your answers are saved.</strong> Your teacher can see your score.</p></div>'; return; }
  doneBox.innerHTML = `<div class="card stack-sm"><p><strong>Your answers are saved.</strong> Your teacher can see your score.</p>
    <p class="muted small">You can do the worksheet again for practice. Your teacher sees your first and your best score.</p>
    <p><button class="btn btn--solid" type="button" data-again ${dis()}>Try again</button></p></div>`;
}

const TRANSIENT = ['network', 'timeout', 'unknown', 'rate-limit'];
let flushing = false;
async function flush() {
  if (flushing) return;
  flushing = true;
  while (queue.length) {
    const job = queue[0];
    S.save = { state: 'saving', note: '' }; paintSave();
    try {
      const r = await fb.call('wsSaveBlock', { editionId: S.ed.editionId, attemptId: S.attempt.id, index: job.index, answers: job.answers, ...(CS_TOKEN ? { csToken: CS_TOKEN } : {}) });
      S.attempt.blocks = { ...S.attempt.blocks, [job.index]: { answers: job.answers, score: r.score, max: r.max, savedAt: Date.now() } };
      S.attempt.total = r.total;
      S.attempt.finished = r.finished;
      if (r.agent?.good) agents?.toast('Good block: +2 for your team.');
      queue.shift();
    } catch (e) {
      console.warn('save', e.code, e.reason);
      const wait = e.reason === 'rate-limit';
      S.save = { state: 'failed', note: e.reason === 'closed' ? ERR.closed : wait ? ERR['rate-limit'] : 'Your last answers are not saved yet. Check the internet connection.', retry: e.reason !== 'closed' && !wait };
      paintSave();
      if (wait) setTimeout(flush, 20e3);
      else if (TRANSIENT.includes(e.reason)) setTimeout(flush, 8e3);
      flushing = false;
      return;
    }
  }
  S.save = { state: 'idle', note: '' }; paintSave();
  paintDone();
  flushing = false;
}
function paintSave() {
  const el = document.getElementById('save-slot');
  if (el) el.innerHTML = saveLine();
}

// Agents mode (SPEC 8.6): the game layer above the sheet; the sheet waits in the lobby.
let agents = null;
function startAgents() {
  if (!S.ed?.agents || agents) return;
  agents = agentsUI({
    fb, editionId: S.ed.editionId, host: () => document.getElementById('agent-host'),
    onStatus: () => paintSheetVisibility(),
  });
}
function paintSheetVisibility() {
  const el = document.getElementById('sheet-host');
  if (!el) return;
  const st = agents?.status();
  // Until the game state is known, and in the lobby, the sheet stays hidden.
  el.hidden = Boolean(S.ed?.agents) && (st === null || st === undefined || st === 'lobby');
}

function sheetView() {
  return page(`<div id="agent-host" class="agent-host"></div><div id="sheet-host" class="sheet-host" data-skin="${esc(S.ed.skin)}"></div><div id="save-slot">${saveLine()}</div>`,
    `<span class="who who--always">${esc(S.attempt.nickname)}</span>`);
}

// ---- render ------------------------------------------------------------------------------------------------
function render() {
  if (S.stage === 'loading') { $app.innerHTML = page(`<div class="card student-card">${mascot()}<p class="muted">Opening the worksheet…</p></div>`); return; }
  if (S.stage === 'code') { $app.innerHTML = codeView(S.error); document.getElementById('code')?.focus(); return; }
  if (S.stage === 'missing') { $app.innerHTML = codeView(S.error || ERR['no-edition']); return; }
  if (S.stage === 'closed') { $app.innerHTML = closedView(); return; }
  if (S.stage === 'nick') { const v = document.getElementById('nick')?.value ?? ''; $app.innerHTML = nickView(); const n = document.getElementById('nick'); if (n) { n.value = v; n.focus(); } return; }
  if (S.stage === 'sheet') {
    if (!document.getElementById('sheet-host')) { $app.innerHTML = sheetView(); agents?.paint(); } else paintSave();
    mountSheet(); startAgents(); paintSheetVisibility(); return;
  }
  $app.innerHTML = page(`<div class="card stack-sm student-card">${mascot()}<p class="msg msg--error" role="alert">${esc(S.error)}</p>
    <p><button class="btn btn--solid" type="button" data-reload>Try again</button></p></div>`);
}

// ---- flow --------------------------------------------------------------------------------------------------
async function open() {
  if (!isCode(S.code)) { S.stage = 'code'; S.error = S.code ? ERR['bad-code'] : ''; render(); return; }
  S.stage = 'loading'; S.error = ''; render();
  try {
    const ed = await fb.call('wsOpenEdition', { code: S.code });
    S.ed = ed;
    if (ed.status !== 'open') { S.stage = 'closed'; render(); return; }
    S.tries = ed.tries;
    if (ed.attempt && !ed.attempt.finished) { S.attempt = ed.attempt; S.stage = 'sheet'; render(); return; }
    if (ed.attempt?.finished) {
      // Finished before: show that attempt with its result; "Try again" starts a new one.
      S.attempt = ed.attempt; S.stage = 'sheet'; render(); return;
    }
    S.stage = 'nick'; render();
  } catch (e) {
    console.warn('open', e.code, e.reason);
    S.error = errText(e);
    S.stage = e.reason === 'no-edition' || e.reason === 'bad-code' ? 'missing' : 'error';
    render();
  }
}

async function start(nickname) {
  S.busy = true; S.error = ''; render();
  try {
    const r = await fb.call('wsStartAttempt', { editionId: S.ed.editionId, nickname, ...(CS_TOKEN ? { csToken: CS_TOKEN } : {}) });
    S.attempt = r.attempt; S.tries = r.tries;
    sheetNode = null; doneBox = null;
    S.stage = 'sheet';
  } catch (e) {
    console.warn('start', e.code, e.reason);
    if (e.reason === 'closed') { S.stage = 'closed'; S.ed.attempt = S.attempt; }
    S.error = errText(e);
  }
  S.busy = false;
  if (S.stage === 'sheet') { $app.innerHTML = ''; window.scrollTo(0, 0); }
  render();
}

$app.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  if ('codeform' in f.dataset) {
    const code = normaliseCode(f.code.value);
    if (!isCode(code)) { S.error = ERR['bad-code']; S.code = f.code.value; render(); return; }
    history.replaceState(null, '', editionPath(code));
    S.code = code; open();
  }
  if ('nickform' in f.dataset && !S.busy) {
    const nick = f.nick.value.trim();
    if (!nick) { S.error = ERR['bad-nickname']; render(); return; }
    start(nick);
  }
});
$app.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if ('retry' in b.dataset) flush();
  if ('reload' in b.dataset) open();
  if ('again' in b.dataset && !S.busy) {
    if (!confirm('Start the worksheet again? Your teacher sees your first and your best score.')) return;
    start('');
  }
});
window.addEventListener('beforeunload', (e) => { if (queue.length) { e.preventDefault(); e.returnValue = ''; } });

render();
onAuthStateChanged(fb.auth, (u) => {
  if (u) { if (S.stage === 'loading' && !S.ed) open(); return; }
  signInAnonymously(fb.auth).catch((e) => { console.warn('anonymous sign-in', e.code); S.error = ERR.network; S.stage = 'error'; render(); });
});
