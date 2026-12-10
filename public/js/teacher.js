// Worksheep teacher page (SPEC 3, 3.1, 3.2, 6.4, 11.1): sign-in with the Mr. Andrew's Hub account through the
// Hub's shared sign-in modal (Google or e-mail, sign-up, the consent step; one click from the Hub with #sso=<code>), the configurator (level, kind, topic, blocks, look, make),
// the preview with block swap and problem reports, the teacher's own worksheets, sharing (editions with a link,
// a code and a QR code) and the results of an edition (SPEC 8.1, 8.3).
// Reads are live Firestore listeners (rules: own sheets, the catalogue, the pool); every write is a ws* callable.
import * as fa from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {
  collection, doc, getDoc, onSnapshot, query, where,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { ONE_ACCOUNT_TEXT, redeemSso, takeSsoCode } from './hub/sso.js';
import { createAuthModal } from './hub/auth-modal.js';
import { mountAccountMenu } from './hub/account-menu.js';
import { firebase, USE_EMULATORS } from './firebase.js';
import { HUB_ACCOUNT_URL, HUB_PRICING_URL, publicBaseUrl } from './config.js';
import { esc, t, plural, header, drafts, keepFocus, fmtDate, millis, errorText, art, crest, howToPlay } from './ui.js';
import { MISSIONS, LIMITS, MIN_PLAYERS, TEAMS, TEAM_NAME, FEED_TEXT, missionFits, sumOf } from '/engines/agents.js';
import { renderSheet } from './sheet/index.js';
import { createAdmin } from './admin.js';
import { balance, costFor } from '/engines/hub/credits.js';
import { LEVELS } from '/engines/blocks/common.js';
import { BLOCK_TYPES, TYPE_IDS } from '/engines/blocks/index.js';
import { SHEET_BLOCKS, keyParts } from '/engines/generate.js';
import { suggestTopics, findTopic, topicsFor } from '/engines/topics.js';
import {
  SKINS, GAME_OPTIONS, VAULT, STREAK_GOAL, REWARD_TEXT_MAX, REWARD_URL_MAX, TITLE_MAX, checkLook, checkTitle, swapCost, freeSwapsLeft, lookLabels, sheetTitle,
} from '/engines/worksheet.js';
import {
  LABEL_MAX, HOMEWORK_DAYS, ROOM_HOURS, isOpen, editionPath, students, missedItems, resultsCsv, durationOf, fmtDuration,
} from '/engines/editions.js';
import { ANALYSIS_MIN, typesOf, slotsOfBlocks, checkFollowUp } from '/engines/analysis.js';
import { vaultOf } from '/engines/editions.js';
import { hasAccess } from '/engines/hub/entitlements.js';
import { toWebp, uploadReward, IMAGE_ERRORS } from './reward-image.js';
import { SOURCE_LIMITS, checkFiles, checkSourceSeed } from '/engines/source.js';
import { toPart, dropParts } from './source-files.js';

const $app = document.getElementById('app');
const fb = firebase();
const { val, clear } = drafts($app);
// The admin view (#/admin, SPEC 12): only for the Hub's admins (settings/admins is readable by them only).
const adminView = createAdmin({ fb, render: () => render() });

const KIND_LABEL = { grammar: 'Grammar', vocab: 'Vocabulary', mixed: 'Mixed' };
const BLOCK_KINDS = [['grammar', 'Grammar'], ['vocab', 'Vocabulary']];
// What the student does in each block type (SPEC 4.1), for the block picker.
const TYPE_NOTE = {
  mcq: 'Choose the right one of 4 options in each sentence.',
  'word-form': 'Write the given word in the right form.',
  'open-gap': 'Write the missing word. No word is given.',
  match: 'Match the two halves.',
  'text-gap': 'Fill 10 gaps in a text from a word bank.',
  chips: 'Tap the right one of 2 options in a text.',
  'error-hunt': 'Find the mistake in each sentence and correct it.',
};
const GEN_TIMEOUT = 330e3; // the functions stop at 300 s; the page waits a little longer

const {
  onAuthStateChanged, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithCustomToken,
} = fa;
let user; // undefined: not known yet, null: signed out
const blankLook = () => ({
  skin: 'hub', vault: false,
  game: { streak: false, levels: false, trophies: false, streakGoal: STREAK_GOAL.default, reward: { kind: 'text', text: '', url: '' } },
});
const newCfg = () => ({
  level: 'B1', kind: 'grammar', topic: null, match: null, exclude: [], blocks: [],
  // A mixed sheet (SPEC 5.6): the vocabulary topic, its own topic search; blocks are then [{ type, kind }].
  context: null, ctxMatch: null, ctxExclude: [],
  look: blankLook(),
  // From the teacher's own material (SPEC 5.5): the files (kept here only), the reading, a refusal note.
  mode: 'topic', files: [], src: null, reject: '',
});
const S = {
  view: 'sheets', busy: '', error: '', flash: '', fieldErrors: [],
  rewardImg: {}, // the chosen reward picture per look form ("cfg", "look"): { blob, url } | { busy } | { error }
  credits: null, prices: {}, avatar: null,
  approved: [], ownTopics: [], sheets: [], sheetsLoaded: false,
  folder: null, // the level folder on show in My worksheets (SPEC 3.1)
  rooms: [], roomsLoaded: false, // the teacher's open editions (SPEC 3.1, Rooms)
  cfg: newCfg(),
  sid: null, editTitle: false, editLook: null, report: null, // report: { index, sent }
  editions: [], // the open sheet's editions
  eid: null, edition: null, attempts: [], attemptsLoaded: false, editLabel: false, // the results view
  analyses: [], aid: null, // the edition's analyses (newest first) and the one on show (SPEC 8.4)
  fu: null, // the follow-up form: { analysisId, patterns: [bool], blocks: [type] } (SPEC 8.5)
  qr: null, // the code whose QR code is shown large
  homework: false, // the homework fields are open in the share box
  // A worksheet being made (SPEC 3 step 6): { started, blocks: [{ type, ready, showAt }] }; the teacher may use
  // the rest of the app meanwhile. ready: { id, title } when it is done elsewhere; makeError: a failure elsewhere.
  making: null, ready: null, makeError: '',
  game: null, // the game screen (SPEC 8.6): { id, edition, state }
  gameState: null, // the game of the edition on the results view
};
const subs = { account: [], sheet: null, editions: null, edition: [], game: null };
const versions = new Map(); // "key/version" -> block (a stored version never changes)
let sheetView = null; // { sig, node }: the rendered preview, kept across re-renders

// ---- sign-in: one Hub account for every app (Hub spec "Egy fiók, közös belépés") -------------------------
// The Hub's shared modal (public/js/hub/auth-modal.js, a copy): sign-in, sign-up and the consent step. It calls
// the Hub's callables (acceptConsent, declineConsent, claimSignupBonus, setNewsletter) in the same project.
const readDoc = async (path) => {
  const s = await getDoc(doc(fb.db, path));
  return s.exists() ? s.data() : null;
};
const authModal = createAuthModal({
  app: 'worksheep', auth: fb.auth, fa, call: fb.call,
  readUser: (uid) => readDoc(`users/${uid}`),
  readLegal: () => readDoc('settings/legal'),
});
const openAuth = (mode) => authModal.open({ mode });
let autoOpened = false; // the modal opens by itself once, when the page loads signed out
let ssoPending = null;
{
  const code = takeSsoCode();
  if (code) {
    ssoPending = redeemSso({ code, redeem: (d) => fb.call('redeemSsoCode', d), signIn: (tk) => signInWithCustomToken(fb.auth, tk) })
      .then(() => true)
      .catch((err) => { console.warn('Hub sign-in link', err?.code || err?.message); return false; })
      .finally(() => { ssoPending = null; });
  }
}
// Emulator only: the teacher that `npm run dev:seed` gives credits to.
const TEST_TEACHER = { email: 'test-teacher@worksheep.test', password: 'emulator-only-teacher' };
async function testTeacherSignIn() {
  try { await signInWithEmailAndPassword(fb.auth, TEST_TEACHER.email, TEST_TEACHER.password); } catch {
    await createUserWithEmailAndPassword(fb.auth, TEST_TEACHER.email, TEST_TEACHER.password);
  }
}
// The emulators run only this app's functions (no Hub acceptConsent), so the test teacher skips the consent step.
const passes = (u) => (USE_EMULATORS && u.email === TEST_TEACHER.email ? Promise.resolve(true) : authModal.guard(u));

// ---- actions ----------------------------------------------------------------------------------------------
async function act(key, fn) {
  S.busy = key; S.error = ''; S.flash = ''; S.fieldErrors = []; render();
  try { await fn(); } catch (e) { S.error = errorText(e); console.warn(key, e.code, e.reason, e.details?.errors ?? ''); }
  S.busy = ''; render();
}
const off = () => (S.busy ? 'disabled' : '');

// ---- routing: #/sheets, #/sheets/<level>, #/rooms, #/new, #/w/<id>, #/e/<id>, #/account, #/admin ---------
const VIEWS = ['sheets', 'rooms', 'new', 'account', 'admin'];
function parseRoute(hash = location.hash) {
  const [a = '', b = ''] = hash.replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch { return ''; } });
  if (a === 'w' && b) return { view: 'sheet', sid: b };
  if (a === 'e' && b) return { view: 'results', eid: b };
  if (a === 'g' && b) return { view: 'game', gid: b };
  if (a === 'sheets' && LEVELS.includes(b)) return { view: 'sheets', folder: b };
  return { view: VIEWS.includes(a) ? a : 'sheets' };
}
const sheetHash = (id) => `#/w/${encodeURIComponent(id)}`;
const editionHash = (id) => `#/e/${encodeURIComponent(id)}`;
const folderHash = (level) => (level ? `#/sheets/${encodeURIComponent(level)}` : '#/sheets');
const hashFor = () => (S.view === 'sheet' ? sheetHash(S.sid) : S.view === 'results' ? editionHash(S.eid) : S.view === 'game' ? `#/g/${encodeURIComponent(S.game?.id ?? '')}`
  : S.view === 'sheets' ? folderHash(S.folder) : `#/${S.view}`);
function setHash() {
  const h = hashFor();
  if (location.hash !== h) history.replaceState(null, '', `${location.pathname}${location.search}${h}`);
}
function go(hash) {
  if (location.hash === hash) applyRoute(parseRoute(hash)); else location.hash = hash;
}
function applyRoute(r) {
  S.error = S.nextError ?? ''; S.nextError = null; S.flash = ''; S.fieldErrors = [];
  S.qr = null;
  // A failure while the teacher was elsewhere shows on the configurator, where the settings still are.
  if (r.view === 'new' && S.makeError) { S.error = S.makeError; S.makeError = ''; }
  if (r.view === 'sheet' && S.ready?.id === r.sid) S.ready = null;
  if (r.view !== 'game') closeGame();
  if (r.view === 'sheet') { closeEdition(); openSheet(r.sid); } else if (r.view === 'results') { closeSheet(); openEdition(r.eid); } else if (r.view === 'game') { closeSheet(); closeEdition(); openGame(r.gid); } else {
    closeSheet(); closeEdition();
    if (r.view !== 'sheets' || r.folder !== S.folder) clear('sheet-q'); // a new list starts with an empty search
    S.view = r.view; S.folder = r.folder ?? null;
  }
  setHash(); render();
  if (S.view === 'admin' && S.isAdmin) adminView.enter();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => { if (user) applyRoute(parseRoute()); });

// ---- data -------------------------------------------------------------------------------------------------
const list = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
function watchAccount() {
  subs.account.forEach((u) => u());
  const quiet = () => {};
  subs.account = [
    onSnapshot(doc(fb.db, 'users', user.uid), (s) => { S.credits = s.data()?.credits ?? {}; if ((s.data()?.avatar ?? null) !== S.avatar) { S.avatar = s.data()?.avatar ?? null; menu?.setAvatar(S.avatar); } S.entitlements = s.data()?.entitlements ?? {}; render(); }, quiet),
    onSnapshot(doc(fb.db, 'settings', 'credits'), (s) => { S.prices = s.data()?.prices ?? {}; render(); }, quiet),
    // Only admins may read settings/admins (Hub rules): a successful read shows the Admin menu.
    onSnapshot(doc(fb.db, 'settings', 'admins'), () => { const was = S.isAdmin; S.isAdmin = true; render(); if (!was && S.view === 'admin') adminView.enter(); }, () => { S.isAdmin = false; render(); }),
    onSnapshot(query(collection(fb.db, 'wsTopics'), where('status', '==', 'approved')), (s) => { S.approved = list(s); render(); }, quiet),
    onSnapshot(query(collection(fb.db, 'wsTopics'), where('owner', '==', user.uid)), (s) => { S.ownTopics = list(s); render(); }, quiet),
    onSnapshot(query(collection(fb.db, 'wsWorksheets'), where('owner', '==', user.uid)), (s) => {
      S.sheets = list(s).sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
      S.sheetsLoaded = true;
      render();
    }, (e) => { S.error = errorText(e); render(); }),
    // Rooms (SPEC 3.1): the teacher's editions not closed by hand; the expired ones drop out on the page.
    onSnapshot(query(collection(fb.db, 'wsEditions'), where('owner', '==', user.uid), where('status', '==', 'open')), (s) => {
      S.rooms = list(s);
      S.roomsLoaded = true;
      render();
    }, (e) => { console.warn('rooms', e.code); S.roomsLoaded = true; render(); }),
  ];
}
/** The topics this teacher can choose: approved ones and their own private ones (SPEC 5.2, 5.3). */
const topics = () => [...S.approved, ...S.ownTopics.filter((x) => x.status === 'private')];
const topicById = (id) => topics().find((x) => x.id === id) ?? S.ownTopics.find((x) => x.id === id) ?? null;

const current = () => S.sheets.find((x) => x.id === S.sid) ?? null;

function closeSheet() {
  subs.sheet?.(); subs.sheet = null; S.homework = false;
  subs.editions?.(); subs.editions = null; S.editions = [];
  S.sid = null; S.editTitle = false; S.editLook = null; S.report = null; sheetView = null;
}
function openSheet(id) {
  if (S.sid === id && S.view === 'sheet') return;
  closeSheet();
  S.view = 'sheet'; S.sid = id;
  // A sheet that is gone or not yours (an old link): back to the list with a note.
  subs.sheet = onSnapshot(doc(fb.db, 'wsWorksheets', id), (s) => {
    if (!s.exists()) { closeSheet(); S.view = 'sheets'; setHash(); S.error = 'This worksheet is not available.'; render(); return; }
    const w = { id: s.id, ...s.data() };
    const i = S.sheets.findIndex((x) => x.id === id);
    if (i >= 0) S.sheets[i] = w; else S.sheets.push(w);
    loadVersions(w);
    render();
  }, () => { closeSheet(); S.view = 'sheets'; setHash(); S.error = 'This worksheet is not available.'; render(); });
  subs.editions = onSnapshot(query(collection(fb.db, 'wsEditions'), where('owner', '==', user.uid), where('worksheetId', '==', id)), (s) => {
    S.editions = list(s).sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
    render();
  }, (e) => console.warn('editions', e.code));
}

// ---- the results view (SPEC 8.3): the edition and its attempts, live ---------------------------------------
function closeEdition() {
  subs.edition.forEach((u) => u()); subs.edition = [];
  S.eid = null; S.edition = null; S.attempts = []; S.attemptsLoaded = false; S.editLabel = false; S.gameState = null;
  S.analyses = []; S.aid = null; S.fu = null;
}
function openEdition(id) {
  if (S.eid === id && S.view === 'results') return;
  closeEdition();
  S.view = 'results'; S.eid = id;
  const gone = () => { closeEdition(); S.view = 'sheets'; setHash(); S.error = 'These results are not available.'; render(); };
  subs.edition = [
    onSnapshot(doc(fb.db, 'wsEditions', id), (s) => {
      if (!s.exists()) { gone(); return; }
      S.edition = { id: s.id, ...s.data() };
      loadVersions(S.edition);
      // The sheet (title) is in the list already; an old link opens it on its own.
      if (!S.sheets.some((x) => x.id === S.edition.worksheetId)) {
        getDoc(doc(fb.db, 'wsWorksheets', S.edition.worksheetId)).then((w) => { if (w.exists() && !S.sheets.some((x) => x.id === w.id)) { S.sheets.push({ id: w.id, ...w.data() }); render(); } }).catch(() => {});
      }
      render();
    }, gone),
    onSnapshot(collection(fb.db, 'wsEditions', id, 'attempts'), (s) => { S.attempts = list(s); S.attemptsLoaded = true; render(); }, (e) => console.warn('attempts', e.code)),
    // Agents mode (SPEC 8.6): the game, for the link to the game screen and the team column at the end.
    onSnapshot(doc(fb.db, 'wsEditions', id, 'game', 'state'), (s) => { S.gameState = s.exists() ? s.data() : null; render(); }, () => {}),
    onSnapshot(collection(fb.db, 'wsEditions', id, 'analysis'), (s) => {
      S.analyses = list(s).filter((a) => a.createdAt).sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
      if (!S.analyses.some((a) => a.id === S.aid)) S.aid = S.analyses[0]?.id ?? null;
      render();
    }, (e) => console.warn('analysis', e.code)),
  ];
}
/** A block of a sheet or an edition: a follow-up keeps its own block, a pool sheet points to a version. */
const blockOf = (b) => b.block ?? versions.get(`${b.key}/${b.version}`) ?? null;
const isFollowUp = (w) => w?.origin === 'follow-up';
const isSource = (w) => w?.origin === 'source';
async function loadVersions(w) {
  const missing = (w.blocks ?? []).filter((b) => b.key && !versions.has(`${b.key}/${b.version}`));
  if (!missing.length) return;
  await Promise.all(missing.map(async (b) => {
    try {
      const s = await getDoc(doc(fb.db, 'wsBlockKeys', b.key, 'versions', b.version));
      if (s.exists()) versions.set(`${b.key}/${b.version}`, s.get('block'));
    } catch (e) { console.warn('version', b.key, b.version, e.code); }
  }));
  render();
}

// ---- small pieces -----------------------------------------------------------------------------------------
const errorLine = () => (S.error ? `<p class="msg msg--error" role="alert">${esc(S.error)}</p>` : '');
const flashLine = () => (S.flash ? `<p class="msg msg--ok" role="status">${esc(S.flash)}</p>` : '');
const svg = (body) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
// Tabler Icons (outline, MIT), the Hub's icon set.
const ICON = {
  sheets: svg('<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="M9 9h1M9 13h6M9 17h6"/>'),
  new: svg('<circle cx="12" cy="12" r="9"/><path d="M9 12h6M12 9v6"/>'),
  rooms: svg('<path d="M3 21h18"/><path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"/><path d="M14 12v.01"/>'),
  folder: svg('<path d="M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2"/>'),
  account: svg('<circle cx="12" cy="7" r="4"/><path d="M6 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/>'),
  admin: svg('<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z"/><path d="M9 12l2 2 4-4"/>'),
  swap: svg('<path d="M18 4l3 3-3 3"/><path d="M18 20l3-3-3-3"/><path d="M3 7h3a5 5 0 0 1 5 5 5 5 0 0 0 5 5h5"/><path d="M21 7h-5a4.98 4.98 0 0 0-3 1m-4 8a4.98 4.98 0 0 1-3 1H3"/>'),
  flag: svg('<path d="M5 5a5 5 0 0 1 7 0 5 5 0 0 0 7 0v9a5 5 0 0 1-7 0 5 5 0 0 0-7 0V5z"/><path d="M5 21v-7"/>'),
  up: svg('<path d="M6 15l6-6 6 6"/>'),
  down: svg('<path d="M6 9l6 6 6-6"/>'),
  x: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
  pencil: svg('<path d="M4 20h4L18.5 9.5a2.83 2.83 0 0 0-4-4L4 16v4"/><path d="M13.5 6.5l4 4"/>'),
  copy: svg('<path d="M8 8m0 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  qr: svg('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 14h2M14 18h2v2M18 18h2v2h-2"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>'),
};

function credits() {
  if (S.credits === null) return null;
  return balance(S.credits, Date.now());
}
const creditLine = () => {
  const b = credits();
  if (!b) return '';
  return b.unlimited ? 'You have unlimited credits.' : `You have ${plural(b.total, 'credit')}.`;
};
const price = (action) => costFor(S.prices, 'worksheep', action) ?? 1;

// The Hub's shared account menu top right (public/js/hub/account-menu.js, a copy): the avatar, the Hub account
// links and the only Sign out, which leads to the landing page. It lives in its own element that every render
// puts back into the header slot, so a live update does not close it.
let menu = null;
const menuHost = Object.assign(document.createElement('div'), { className: 'account-slot' });
function mountMenu() {
  menu?.destroy();
  menu = mountAccountMenu(menuHost, {
    user, avatar: S.avatar, landingUrl: '/',
    signOut: () => { subs.account.forEach((x) => x()); subs.account = []; closeEdition(); closeSheet(); closeGame(); return signOut(fb.auth); },
  });
}
function unmountMenu() { menu?.destroy(); menu = null; }
const topbar = () => header('<div class="account-slot" data-account-slot></div>');

const NAV = [['sheets', 'My worksheets'], ['rooms', 'Rooms'], ['new', 'New worksheet'], ['account', 'Account']];
function nav() {
  const cur = S.view === 'sheet' ? 'sheets' : S.view === 'results' ? (S.edition && isOpen(S.edition) ? 'rooms' : 'sheets') : S.view;
  const items = S.isAdmin ? [...NAV, ['admin', 'Admin']] : NAV;
  return `<nav class="side" aria-label="Main"><ul>${items.map(([k, label]) => `<li><a href="#/${k}"${cur === k ? ' aria-current="page"' : ''}>${ICON[k]}<span>${label}</span></a></li>`).join('')}</ul></nav>`;
}
const shell = (body) => `${topbar()}<div class="shell">${nav()}<main class="page">${makingNotice()}${body}</main></div>`;

// ---- making a worksheet (SPEC 3 step 6): progress per block, the rest of the app stays usable ---------------
// A block shows Ready no sooner than a few seconds after the start, so every block looks alike (SPEC 9).
const SHOW_AFTER = [8e3, 25e3];
const elapsed = (from) => { const s = Math.max(0, Math.floor((Date.now() - from) / 1e3)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const shownReady = (b) => b.ready && Date.now() >= b.showAt;
function makingNotice() {
  if (S.making && S.view !== 'new') {
    const m = S.making;
    const done = m.blocks.filter(shownReady).length;
    return `<div class="card notice row head" role="status"><p><strong>Making your worksheet</strong> · ${done} of ${m.blocks.length} blocks ready · <span data-elapsed>${elapsed(m.started)}</span></p>
      <a class="btn btn--ghost btn--small" href="#/new">See progress</a></div>`;
  }
  if (S.ready) {
    return `<div class="card notice notice--ok row head" role="status"><p><strong>Your worksheet is ready.</strong> ${esc(S.ready.title)}</p>
      <div class="row tight"><a class="btn btn--solid btn--small" href="${sheetHash(S.ready.id)}">Open it</a>
      <button class="btn btn--ghost btn--small" type="button" data-dismissready aria-label="Close">${ICON.x}</button></div></div>`;
  }
  if (S.makeError && S.view !== 'new') {
    return `<div class="card notice notice--error row head" role="alert"><p><strong>The worksheet was not made.</strong> ${esc(S.makeError)}</p>
      <a class="btn btn--ghost btn--small" href="#/new">Back to the settings</a></div>`;
  }
  return '';
}
function makingView() {
  const m = S.making;
  const rows = m.blocks.map((b, i) => {
    const ok = shownReady(b);
    return `<li class="making-block${ok ? ' is-ready' : ''}"><span class="making-mark" aria-hidden="true">${ok ? svg('<path d="M5 12l5 5L20 7"/>') : ''}</span>
      <span>${i + 1}. ${esc(BLOCK_TYPES[b.type]?.label ?? b.type)}</span><span class="muted small">${ok ? 'Ready' : 'Making…'}</span></li>`;
  }).join('');
  return `<div class="making card" role="status"><div class="making-sheep"><img src="/img/art/writing.webp" alt="" width="120" height="120"><span class="making-shadow"></span></div>
    <h1>Making your worksheet</h1>
    <p class="muted">Each block is checked before it is saved. This usually takes one to three minutes. <span class="making-time">Time: <span data-elapsed>${elapsed(m.started)}</span></span></p>
    <ol class="plain making-list">${rows}</ol>
    <p class="muted small">You can use the rest of Worksheep meanwhile. We tell you when the worksheet is ready.</p></div>`;
}
// The clock ticks without a full render; a render comes only when a block may show Ready.
setInterval(() => {
  if (!S.making) return;
  for (const el of $app.querySelectorAll('[data-elapsed]')) el.textContent = elapsed(S.making.started);
  const shown = S.making.blocks.filter(shownReady).length;
  if (shown !== S.making.shown) { S.making.shown = shown; render(); }
}, 1e3);

// ---- sign-in view -----------------------------------------------------------------------------------------
function signInView() {
  return `${header()}<main class="signin">
    <img class="signin-mascot" src="/img/brand/mascot-default.svg" alt="" width="140" height="140">
    <div class="card signin-card">
      <h1>Worksheep for teachers</h1>
      <p class="muted">${esc(ONE_ACCOUNT_TEXT)}</p>
      <button class="btn btn--solid" type="button" data-signin>Sign in</button>
      <button class="btn" type="button" data-signup>Create account</button>
    </div>
    ${USE_EMULATORS ? `<button class="btn btn--ghost" type="button" data-testteacher>Emulator: sign in as the test teacher</button>` : ''}
    <p class="signin-links"><a href="/">About Worksheep</a></p>
  </main>`;
}

// ---- my worksheets (SPEC 3.1) -----------------------------------------------------------------------------
function sheetCard(w) {
  const shared = w.editions ? `Shared ${plural(w.editions, 'time')}` : 'Not shared yet';
  const last = w.lastAttemptAt ? ` · Last answered ${fmtDate(w.lastAttemptAt)}` : '';
  return `<li><a class="card sheet-card" href="${sheetHash(w.id)}">
    <span class="sheet-card-title">${esc(w.title)}</span>
    <span class="tags"><span class="badge">${esc(w.level)}</span><span class="badge">${esc(KIND_LABEL[w.kind] ?? w.kind)}</span>${topicBadges(w)}${isFollowUp(w) ? '<span class="badge badge--ok">Follow-up</span>' : ''}${isSource(w) ? '<span class="badge">Own material</span>' : ''}</span>
    <span class="muted small">${plural(w.blocks?.length ?? 0, 'block')} · ${esc(shared)}${esc(last)} · Made ${esc(fmtDate(w.createdAt))}</span>
  </a></li>`;
}
/** The topics of a sheet as badges, when the title does not already say them. */
function topicBadges(w) {
  if (w.kind !== 'mixed') return w.title !== w.topic ? `<span class="badge">${esc(w.topic)}</span>` : '';
  return w.title === sheetTitle(w.topic, w.contextTopic) ? '' : [w.topic, w.contextTopic].map((x) => `<span class="badge">${esc(x)}</span>`).join('');
}
/** A sheet's topic line: a mixed sheet has two (SPEC 5.6). */
const topicLine = (w) => (w.kind === 'mixed' ? `${w.topic} + ${w.contextTopic}` : w.topic);
// Level folders (SPEC 3.1, F10): a sheet sits in the folder of its level; the search looks at title and topic.
const sheetText = (w) => [w.title, w.topic, w.contextTopic].filter(Boolean).join(' ').toLowerCase();
const searchField = (where) => `<div class="field sheet-search"><label for="sheet-q">Search ${esc(where)}</label>
  <input id="sheet-q" type="search" data-k="sheet-q" value="${esc(val('sheet-q', ''))}" maxlength="80" autocomplete="off" placeholder="Title or topic"></div>`;
function folderCard(level, n) {
  return `<li><a class="card folder-card" href="${folderHash(level)}">${ICON.folder}
    <span class="folder-name">${esc(level)}</span><span class="muted small">${esc(plural(n, 'worksheet'))}</span></a></li>`;
}
function sheetsView() {
  const inFolder = S.folder;
  const title = inFolder ? `${inFolder} worksheets` : 'My worksheets';
  const head = `<div class="row head"><h1>${esc(title)}</h1>${S.sheets.length ? '<a class="btn" href="#/new">Make a worksheet</a>' : ''}</div>`;
  if (!S.sheetsLoaded) return `${head}<p class="muted">Loading</p>`;
  if (!S.sheets.length) {
    return `${errorLine()}${flashLine()}${head}<div class="card empty">
      <img src="/img/art/empty-sheets.webp" alt="" width="140" height="140">
      <div><h2>No worksheets yet</h2><p>Choose a level, a topic and the tasks. You get a self-checking worksheet to share with a link.</p>
      <p><a class="btn" href="#/new">Make a worksheet</a></p></div></div>`;
  }
  const q = String(val('sheet-q', '')).trim().toLowerCase();
  const pool = inFolder ? S.sheets.filter((w) => w.level === inFolder) : S.sheets;
  const found = q ? pool.filter((w) => sheetText(w).includes(q)) : pool;
  const back = inFolder ? '<p><a href="#/sheets">Back to all levels</a></p>' : '';
  const search = searchField(inFolder ? `${inFolder} worksheets` : 'all worksheets');
  let body;
  if (q) {
    body = found.length
      ? `<p class="muted small" role="status">${esc(plural(found.length, 'worksheet'))} match “${esc(q)}”.</p><ul class="plain sheet-list">${found.map(sheetCard).join('')}</ul>`
      : `<p class="muted" role="status">No worksheet matches “${esc(q)}”.</p>`;
  } else if (inFolder) {
    body = found.length ? `<ul class="plain sheet-list">${found.map(sheetCard).join('')}</ul>`
      : `<p class="muted">You have no ${esc(inFolder)} worksheets.</p>`;
  } else {
    const folders = LEVELS.map((l) => [l, S.sheets.filter((w) => w.level === l).length]).filter(([, n]) => n);
    body = `<ul class="plain folder-grid">${folders.map(([l, n]) => folderCard(l, n)).join('')}</ul>`;
  }
  return `${errorLine()}${flashLine()}${back}${head}${search}${body}`;
}

// ---- rooms (SPEC 3.1, F10): every open room and homework, the one that closes first on top -----------------
function timeLeft(v) {
  const min = Math.ceil((millis(v) - Date.now()) / 60e3);
  if (min <= 1) return 'Closes in a minute';
  if (min < 60) return `Closes in ${min} minutes`;
  const h = Math.floor(min / 60);
  if (h < 48) return `Closes in ${h} h${min % 60 ? ` ${min % 60} min` : ''}`;
  return `Closes in ${Math.floor(h / 24)} days`;
}
function roomCard(e) {
  const w = S.sheets.find((x) => x.id === e.worksheetId);
  return `<li><a class="card sheet-card" href="${editionHash(e.id)}">
    <span class="sheet-card-title">${esc(w?.title ?? 'Worksheet')}</span>
    <span class="tags">${modeBadge(e)}${e.label ? `<span class="badge">${esc(e.label)}</span>` : ''}${w ? `<span class="badge">${esc(w.level)}</span>` : ''}</span>
    <span class="room-line"><span class="code">${esc(e.code)}</span><span class="muted small">${esc(timeLeft(e.closesAt))} · ${esc(answersLine(e))}</span></span>
  </a></li>`;
}
function roomsView() {
  const head = '<div class="row head"><h1>Rooms</h1></div>';
  if (!S.roomsLoaded) return `${head}<p class="muted">Loading</p>`;
  const open = S.rooms.filter((e) => isOpen(e)).sort((a, b) => millis(a.closesAt) - millis(b.closesAt));
  if (!open.length) {
    return `${errorLine()}${head}<div class="card empty"><img src="/img/art/empty-rooms.webp" alt="" width="140" height="140"><div><h2>No room is open</h2>
      <p>No room or homework is open. Open one on a worksheet, in Share with students.</p>
      <p><a class="btn" href="#/sheets">Go to my worksheets</a></p></div></div>`;
  }
  return `${errorLine()}${head}<p class="muted small">Your open rooms and homework, the one that closes first on top. Closed ones stay on their worksheet.</p>
    <ul class="plain sheet-list">${open.map(roomCard).join('')}</ul>`;
}

// ---- configurator (SPEC 3, steps 1-6) ---------------------------------------------------------------------
const stepHead = (n, title, hint = '') => `<div class="step-head"><span class="step-n">${n}</span><div><h2>${esc(title)}</h2>${hint ? `<p class="muted small">${esc(hint)}</p>` : ''}</div></div>`;
const seg = (name, items, current) => `<div class="seg" role="group">${items.map(([id, label]) =>
  `<button type="button" data-${name}="${esc(id)}" aria-pressed="${id === current}" ${off()}>${esc(label)}</button>`).join('')}</div>`;

/** Where a topic picker keeps its state: "main" (the sheet's topic, the grammar topic of a mixed sheet) or "ctx". */
function picker(which) {
  const c = S.cfg;
  return which === 'ctx'
    ? { which, draft: 'ctxtopic', field: 'context', match: 'ctxMatch', exclude: 'ctxExclude', kind: 'vocab' }
    : { which: 'main', draft: 'topic', field: 'topic', match: 'match', exclude: 'exclude', kind: c.kind === 'mixed' ? 'grammar' : c.kind };
}
function topicStep(which = 'main') {
  const c = S.cfg;
  const pk = picker(which);
  const at = `data-which="${pk.which}"`;
  const text = val(pk.draft, '');
  const filter = { kind: pk.kind, level: c.level };
  const chosenId = c[pk.field];
  if (chosenId) {
    const tp = topicById(chosenId);
    const own = tp?.status === 'private';
    return `<div class="picked"><span class="picked-name">${esc(tp?.name ?? chosenId)}</span>
      <button class="btn btn--ghost btn--small" type="button" data-cleartopic ${at} ${off()}>Change</button></div>
      ${own ? '<p class="muted small">Your own topic. Only you can use it until an admin adds it to the shared list.</p>' : ''}`;
  }
  // Every topic of this level and kind is on show, A to Z; typing only narrows the list (András, 2026-11-28).
  const all = topicsFor(topics(), filter).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  const suggestions = text.trim() ? suggestTopics(all, text, filter, all.length) : all;
  const exact = text.trim() ? findTopic(topics(), text, filter) : null;
  const m = c[pk.match];
  let matchBox = '';
  if (m?.verdict === 'match') {
    matchBox = `<div class="card card--soft stack-sm" role="status"><p>Did you mean: <strong>${esc(m.topic.name)}</strong>?</p>
      <div class="row"><button class="btn btn--solid btn--small" type="button" data-picktopic="${esc(m.topic.id)}" ${at} ${off()}>Use ${esc(m.topic.name)}</button>
      <button class="btn btn--ghost btn--small" type="button" data-notthis="${esc(m.topic.id)}" ${at} ${off()}>No, it is something else</button></div></div>`;
  } else if (m?.verdict === 'reject') {
    matchBox = `<p class="msg msg--error" role="alert">This does not work as a topic for an English worksheet.${m.reason ? ` ${esc(m.reason)}` : ''}</p>`;
  }
  const own = text.trim().length >= 2 && !exact
    ? `<button class="btn btn--ghost btn--small" type="button" data-owntopic ${at} ${off()}>${S.busy === `match-${pk.which}` ? 'Checking the topic…' : `Use “${esc(text.trim())}” as my topic`}</button>` : '';
  const count = text.trim()
    ? `${plural(suggestions.length, 'topic')} of ${all.length} match “${text.trim()}”.`
    : `${plural(all.length, 'topic')} for ${c.level} ${KIND_LABEL[pk.kind].toLowerCase()}. Click one, or type to narrow the list.`;
  return `<div class="field"><label for="cfg-${pk.draft}">Find a ${pk.kind === 'grammar' ? 'grammar' : 'vocabulary'} topic</label>
    <input id="cfg-${pk.draft}" type="search" data-k="${pk.draft}" value="${esc(text)}" maxlength="80" autocomplete="off" placeholder="For example ${pk.kind === 'grammar' ? 'present perfect' : 'travel'}"></div>
    <p class="muted small">${esc(count)}</p>
    ${suggestions.length ? `<ul class="plain suggest">${suggestions.map((x) => `<li><button type="button" class="suggest-item" data-picktopic="${esc(x.id)}" ${at} ${off()}>${esc(x.name)}${x.status === 'private' ? ' <span class="muted small">(your topic)</span>' : ''}</button></li>`).join('')}</ul>`
    : text.trim() ? '<p class="muted small">No topic in the list matches this. You can use it as your own topic.</p>' : ''}
    ${own}${matchBox}`;
}

/** A block list entry: a type, or { type, kind } on a mixed sheet (SPEC 5.6). */
const typeOf = (b) => (typeof b === 'string' ? b : b?.type);
/** The kind a new block of a mixed list gets: the kind with fewer blocks, grammar first. */
const nextKind = (blocks) => (blocks.filter((b) => b.kind === 'vocab').length < blocks.filter((b) => b.kind === 'grammar').length ? 'vocab' : 'grammar');
const bothKinds = (blocks) => BLOCK_KINDS.every(([k]) => blocks.some((b) => b.kind === k));

/**
 * The block list of the configurator ("cfg") or of the follow-up form ("fu"): order, remove, add (3-6). On a
 * mixed sheet (`mixed`) every block is grammar or vocabulary; `needBoth`: the sheet needs one of each.
 */
function blockPicker(blocks, list, mixed = false, needBoth = false) {
  const n = blocks.length;
  const [min, max] = SHEET_BLOCKS;
  const kindSwitch = (b, i) => (mixed ? `<span class="seg seg--small" role="group" aria-label="Block ${i + 1}: grammar or vocabulary">${BLOCK_KINDS.map(([k, label]) =>
    `<button type="button" data-list="${list}" data-blockkind="${i}:${k}" aria-pressed="${b.kind === k}" ${off()}>${label}</button>`).join('')}</span>` : '');
  const chosen = n ? `<ol class="plain chosen">${blocks.map((b, i) => `<li class="chosen-row${mixed ? ' chosen-row--mixed' : ''}">
      <span class="block-n-small">${i + 1}</span><span class="chosen-name">${esc(BLOCK_TYPES[typeOf(b)].label)}</span>${kindSwitch(b, i)}
      <span class="row tight">
        <button class="icon-btn" type="button" data-list="${list}" data-move="${i}" data-dir="-1" aria-label="Move up" ${i === 0 ? 'disabled' : off()}>${ICON.up}</button>
        <button class="icon-btn" type="button" data-list="${list}" data-move="${i}" data-dir="1" aria-label="Move down" ${i === n - 1 ? 'disabled' : off()}>${ICON.down}</button>
        <button class="icon-btn" type="button" data-list="${list}" data-removeblock="${i}" aria-label="Remove" ${off()}>${ICON.x}</button>
      </span></li>`).join('')}</ol>`
    : '<p class="muted small">No blocks yet. Add them below.</p>';
  const full = n >= max;
  const both = needBoth && n && !bothKinds(blocks) ? '<p class="small warn">Make at least one block grammar and one vocabulary.</p>' : '';
  return `${chosen}${both}<p class="small ${n < min ? 'warn' : 'muted'}">${n < min ? `Add ${plural(min - n, 'more block')}.` : full ? `A worksheet has at most ${max} blocks.` : `${plural(n, 'block')}. You can add ${max - n} more.`}</p>
    <ul class="plain types">${TYPE_IDS.map((type) => `<li><button class="type-btn" type="button" data-list="${list}" data-addblock="${type}" ${full ? 'disabled' : off()}>
      <span class="type-name">${esc(BLOCK_TYPES[type].label)}</span><span class="muted small">${esc(TYPE_NOTE[type])}</span></button></li>`).join('')}</ul>`;
}
const blocksStep = () => blockPicker(S.cfg.blocks, 'cfg', S.cfg.kind === 'mixed', true);

/**
 * The look fields (SPEC 3 step 5, 7.1, 7.2); `p` is the draft prefix ("cfg" in the configurator, "look" in
 * the preview). The game options and the vault are checkboxes: any mix of them.
 */
function lookFields(look, p, kind) {
  const g = look.game;
  const r = g.reward ?? { kind: 'text', text: '', url: '' };
  const box = (id, label, note, on) => `<li><label class="opt"><input type="checkbox" data-opt="${p}:${id}" ${on ? 'checked' : ''} ${off()}>
      <span><span class="opt-name">${esc(label)}</span><span class="muted small">${esc(note)}</span></span></label></li>`;
  const streak = g.streak ? `<div class="stack-sm streak">
      <div class="field field--narrow"><label for="${p}-goal">Goal: correct answers in a row</label>
        <input id="${p}-goal" type="number" inputmode="numeric" min="${STREAK_GOAL.min}" max="${STREAK_GOAL.max}" data-k="${p}-goal" value="${esc(val(`${p}-goal`, g.streakGoal ?? STREAK_GOAL.default))}"></div>
      <p class="label">Reward</p>
      ${seg(`${p}-reward`, [['text', 'A message'], ['link', 'A link'], ['image', 'An image']], r.kind)}
      ${r.kind === 'image' ? imageField(p, r) : ''}
      <div class="field"><label for="${p}-rtext">${r.kind === 'link' ? 'Text next to the link (optional)' : r.kind === 'image' ? 'Text under the image (optional)' : 'Message the student sees'}</label>
        <input id="${p}-rtext" type="text" maxlength="${REWARD_TEXT_MAX}" data-k="${p}-rtext" value="${esc(val(`${p}-rtext`, r.text ?? ''))}" placeholder="${r.kind === 'link' ? 'A song for you' : r.kind === 'image' ? 'Well done' : 'Well done. No homework on Friday.'}"></div>
      ${r.kind === 'link' ? `<div class="field"><label for="${p}-rurl">Link (https)</label>
        <input id="${p}-rurl" type="url" inputmode="url" maxlength="${REWARD_URL_MAX}" data-k="${p}-rurl" value="${esc(val(`${p}-rurl`, r.url ?? ''))}" placeholder="https://"></div>` : ''}
    </div>` : '';
  const vault = VAULT[kind] ?? VAULT.grammar;
  return `<p class="label">Look</p>${seg(`${p}-skin`, SKINS.map((s) => [s.id, s.label]), look.skin)}
    <fieldset class="opts"><legend class="label">Game</legend><p class="muted small">Choose any of them, or none for a plain sheet with a score.</p>
      <ul class="plain stack-sm">${GAME_OPTIONS.map((o) => box(o.id, o.label, o.note, g[o.id])).join('')}</ul>${streak}</fieldset>
    <fieldset class="opts"><legend class="label">Help</legend>
      <ul class="plain stack-sm">${box('vault', vault.label, vault.note, look.vault)}</ul></fieldset>`;
}
/** The image reward (SPEC 7.1): the chosen picture (made WebP here) or the one already on the sheet. */
function imageField(p, r) {
  const pick = S.rewardImg[p];
  const src = pick?.url ?? r.image ?? null;
  return `<div class="field reward-file"><label for="${p}-rfile">Picture (JPG, PNG or WebP; it is made at most 2 MB)</label>
      <input id="${p}-rfile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-rewardfile="${p}" ${off()}>
      ${pick?.error ? `<p class="msg msg--error" role="alert">${esc(pick.error)}</p>` : ''}
      ${pick?.busy ? '<p class="muted small" role="status">Preparing the picture…</p>' : ''}
      ${src ? `<p class="reward-thumb"><img src="${esc(src)}" alt="The reward picture"><span class="muted small">${pick?.blob ? `New picture, ${Math.max(1, Math.round(pick.blob.size / 1024))} KB. It is saved with the worksheet.` : 'The picture on this worksheet.'}</span></p>` : ''}
    </div>`;
}
/** Uploads a chosen reward picture for a sheet, then saves the look so the function stores its link. */
async function saveRewardImage(p, worksheetId, look) {
  const pick = S.rewardImg[p];
  if (look.game?.reward?.kind !== 'image' || !pick?.blob) return false;
  await uploadReward(fb.storage, user.uid, worksheetId, pick.blob);
  await fb.call('wsUpdateWorksheet', { worksheetId, look });
  if (pick.url) URL.revokeObjectURL(pick.url);
  delete S.rewardImg[p];
  return true;
}
/** An image reward needs a picture: a new one or the one already on the sheet. */
const imageMissing = (p, look, w) => look.game?.reward?.kind === 'image' && !S.rewardImg[p]?.blob && !w?.game?.reward?.image;

/** The look as the functions take it, from the state and the drafts. */
function lookFrom(look, p) {
  const g = look.game;
  const out = { skin: look.skin, vault: look.vault === true, game: Object.fromEntries(GAME_OPTIONS.map((o) => [o.id, g[o.id] === true])) };
  if (g.streak) {
    const kind = g.reward?.kind ?? 'text';
    out.game.streakGoal = Number(val(`${p}-goal`, g.streakGoal ?? STREAK_GOAL.default));
    out.game.reward = kind === 'link'
      ? { kind, url: String(val(`${p}-rurl`, g.reward?.url ?? '')).trim(), text: val(`${p}-rtext`, g.reward?.text ?? '') }
      : { kind, text: val(`${p}-rtext`, g.reward?.text ?? '') };
  }
  return out;
}
const LOOK_ERRORS = {
  'game.streakGoal': `The goal is a whole number from ${STREAK_GOAL.min} to ${STREAK_GOAL.max}.`,
  'game.reward.text': 'Write the message for the student (at most 200 characters).',
  'game.reward.url': 'The link must start with https://.',
};
const NO_IMAGE = 'Choose a picture for the reward.';
const lookErrors = (errors) => [...new Set(errors.map((e) => LOOK_ERRORS[e.split(':')[0]] ?? 'Check the look settings.'))];

// ---- from the teacher's own material (SPEC 5.5) -----------------------------------------------------------
const sourcePrice = () => costFor(S.prices, 'worksheep', 'source') ?? 2;
const fmtSize = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Step 1 of the material path: the upload, or what was read from it. */
function materialStep() {
  const c = S.cfg;
  if (S.busy === 'read') {
    return `<div class="reading" role="status"><img src="/img/art/analysis.webp" alt="" width="72" height="72">
      <div><p><strong>Reading your material…</strong></p><p class="muted small">This takes about half a minute. Keep this page open.</p></div></div>`;
  }
  const files = c.files.length ? `<ul class="plain src-files">${c.files.map((f, i) => `<li class="src-file">
      ${f.thumb ? `<img src="${esc(f.thumb)}" alt="">` : '<span class="src-pdf" aria-hidden="true">PDF</span>'}
      <span class="src-file-name">${esc(f.name)}<span class="muted small">${esc(fmtSize(f.size))}</span></span>
      ${c.src ? '' : `<button class="icon-btn" type="button" data-srcremove="${i}" aria-label="Remove ${esc(f.name)}" ${off()}>${ICON.x}</button>`}</li>`).join('')}</ul>` : '';
  if (c.src) {
    return `${files}<div class="row"><button class="btn btn--ghost btn--small" type="button" data-srcreset ${off()}>Use other material</button></div>`;
  }
  const total = c.files.reduce((n, f) => n + f.size, 0);
  return `<div class="drop" data-drop>
      <p>Paste a screenshot here (Ctrl+V), drop files on this box, or choose them.</p>
      <p><label class="btn btn--solid btn--small" for="src-file">Choose files</label>
        <input id="src-file" class="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp,image/*,application/pdf" multiple data-srcfile ${off()}></p>
      <p class="muted small">Up to ${SOURCE_LIMITS.images} pictures or 1 PDF of up to ${SOURCE_LIMITS.pdfPages} pages, ${SOURCE_LIMITS.bytes / 1024 / 1024} MB together. On a phone you can take a photo. We do not keep your files.</p>
    </div>
    ${files}
    ${S.busy === 'files' ? '<p class="muted small" role="status">Preparing the files…</p>' : ''}
    ${c.reject ? `<p class="msg msg--error" role="alert">This material does not look like an English lesson.${c.reject === true ? '' : ` ${esc(c.reject)}`}</p>` : ''}
    <div class="row"><button class="btn" type="button" data-readsrc ${c.files.length ? off() : 'disabled'}>Read the material</button>
      ${c.files.length ? `<span class="muted small">${plural(c.files.length, 'file')}, ${esc(fmtSize(total))}. Reading is free.</span>` : ''}</div>`;
}

/** Step 2 of the material path: level, kind, title and the seed, all editable (SPEC 5.5 "Jóváhagyás"). */
function checkStep() {
  const c = S.cfg;
  const s = c.src;
  const other = s.kind === 'grammar' ? 'vocab' : 'grammar';
  const input = (id, path, value, attrs = '') => `<input id="${id}" type="text" data-src="${path}" value="${esc(value ?? '')}" ${attrs} ${off()}>`;
  const area = (id, path, value, rows = 2, attrs = '') => `<textarea id="${id}" data-src="${path}" rows="${rows}" ${attrs} ${off()}>${esc(value ?? '')}</textarea>`;
  const del = (path, label) => `<button class="icon-btn" type="button" data-srcdel="${path}" aria-label="${esc(label)}" ${off()}>${ICON.x}</button>`;
  let body;
  if (s.kind === 'grammar') {
    const pts = s.seed.points;
    body = `<div class="field"><label for="src-scope">What the worksheet covers</label>${area('src-scope', 'scope', s.seed.scope, 3, 'maxlength="400"')}</div>
      <p class="label">Points (${pts.length}; 3-8). Use **bold** for the key words.</p>
      <ol class="plain seed-list">${pts.map((p, i) => `<li class="card card--soft stack-sm">
        <div class="row head"><span class="label">Point ${i + 1}</span>${del(`points.${i}`, `Delete point ${i + 1}`)}</div>
        <div class="field"><label for="src-p${i}-t">Title</label>${input(`src-p${i}-t`, `points.${i}.title`, p.title, 'maxlength="80"')}</div>
        <div class="field"><label for="src-p${i}-r">Rule</label>${area(`src-p${i}-r`, `points.${i}.rule`, p.rule, 2, 'maxlength="300"')}</div>
        <div class="field"><label for="src-p${i}-e">Examples (one per line, 1-3)</label>${area(`src-p${i}-e`, `points.${i}.examples`, (p.examples ?? []).join('\n'), 3)}</div>
      </li>`).join('')}</ol>
      <button class="btn btn--ghost btn--small" type="button" data-srcadd="points" ${pts.length >= 8 ? 'disabled' : off()}>Add a point</button>`;
  } else {
    const ws = s.seed.words;
    const subs = s.seed.subtopics;
    body = `<p class="label">Words (${ws.length}; 12-16)</p>
      <ol class="plain seed-list">${ws.map((w, i) => `<li class="card card--soft seed-word">
        <div class="field"><label for="src-w${i}-w">Word ${i + 1}</label>${input(`src-w${i}-w`, `words.${i}.word`, w.word, 'maxlength="40"')}</div>
        <div class="field"><label for="src-w${i}-m">Meaning</label>${input(`src-w${i}-m`, `words.${i}.meaning`, w.meaning, 'maxlength="160"')}</div>
        <div class="field"><label for="src-w${i}-e">Example</label>${input(`src-w${i}-e`, `words.${i}.example`, w.example, 'maxlength="160"')}</div>
        ${del(`words.${i}`, `Delete word ${i + 1}`)}</li>`).join('')}</ol>
      <button class="btn btn--ghost btn--small" type="button" data-srcadd="words" ${ws.length >= 16 ? 'disabled' : off()}>Add a word</button>
      <p class="label">Situations for the texts (${subs.length}; 4-6)</p>
      <ul class="plain stack-sm">${subs.map((x, i) => `<li class="row tight seed-sub"><label class="visually-hidden" for="src-s${i}">Situation ${i + 1}</label>${input(`src-s${i}`, `subtopics.${i}`, x, 'maxlength="80"')}${del(`subtopics.${i}`, `Delete situation ${i + 1}`)}</li>`).join('')}</ul>
      <button class="btn btn--ghost btn--small" type="button" data-srcadd="subtopics" ${subs.length >= 6 ? 'disabled' : off()}>Add a situation</button>`;
  }
  return `<p class="muted small">This is what the exercises will practise, and what the ${s.kind === 'grammar' ? 'grammar' : 'vocab'} vault shows. Change anything you like. The worksheet uses new sentences, not the ones in your material.</p>
    <p class="label">Level</p>${seg('level', LEVELS.map((l) => [l, l]), c.level)}
    <div class="row"><p>${esc(KIND_LABEL[s.kind])}</p>
      ${c.files.length ? `<button class="btn btn--ghost btn--small" type="button" data-reread="${other}" ${off()}>Read it as ${other === 'vocab' ? 'vocabulary' : 'grammar'} instead</button>` : ''}</div>
    <div class="field"><label for="src-title">Title</label>${input('src-title', 'title', s.title, `maxlength="${TITLE_MAX}"`)}</div>
    ${body}`;
}

/** The new-worksheet page from the teacher's material: material, check, blocks, look, make. */
function sourceSteps(cost, enough) {
  const c = S.cfg;
  if (!hasAccess(S.entitlements, 'worksheep')) {
    return `<p class="card card--soft">A worksheet from your own coursebook page comes with the Hub pass. It uses ${plural(cost, 'credit')}. <a href="${esc(HUB_PRICING_URL)}" target="_blank" rel="noopener">See the Hub pass</a>.</p>`;
  }
  const missing = [!c.src && 'your material, read', c.blocks.length < SHEET_BLOCKS[0] && `at least ${SHEET_BLOCKS[0]} blocks`].filter(Boolean);
  const head = c.src ? `${esc(c.level)} · ${esc(KIND_LABEL[c.src.kind])} · ${esc(c.src.title)} · ${plural(c.blocks.length, 'block')}` : '';
  return `<section class="card step">${stepHead(1, 'Your material', 'A screenshot, a photo or a PDF of a coursebook page. The worksheet practises it with new sentences.')}${materialStep()}</section>
    ${c.src ? `<section class="card step">${stepHead(2, 'Check what we read')}${checkStep()}</section>` : ''}
    <section class="card step">${stepHead(c.src ? 3 : 2, 'Blocks', `Put ${SHEET_BLOCKS[0]}-${SHEET_BLOCKS[1]} tasks on the sheet, in the order you want.`)}${blocksStep()}</section>
    <section class="card step">${stepHead(c.src ? 4 : 3, 'Look, game and help', 'You can change these later for free.')}${lookFields(c.look, 'cfg', c.src?.kind ?? c.kind)}</section>
    <section class="card step make">${stepHead(c.src ? 5 : 4, 'Make the worksheet')}
      ${S.fieldErrors.length ? `<ul class="msg msg--error">${S.fieldErrors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
      <p>${missing.length ? `Still needed: ${esc(missing.join(' and '))}.` : head}</p>
      <p class="muted small">This uses ${plural(cost, 'credit')}. ${esc(creditLine())}</p>
      ${enough ? '' : `<p class="msg msg--error">Not enough credits. <a href="${esc(HUB_ACCOUNT_URL)}" target="_blank" rel="noopener">Get credits on your Hub account</a>.</p>`}
      <button class="btn" type="button" data-make ${missing.length || !enough ? 'disabled' : off()}>Make worksheet</button>
    </section>`;
}

/** The checks of an edited seed, as the teacher reads them. */
function seedErrorText(errors) {
  const out = new Set();
  for (const e of errors) {
    if (/copies the material|sentence of the material/.test(e)) out.add('An example is a sentence of your material. Write a new one.');
    else if (/^points: 3-8|points: (fewer|more)/.test(e)) out.add('Keep 3-8 points.');
    else if (/^words: 12-16|words: (fewer|more)/.test(e)) out.add('Keep 12-16 words.');
    else if (/^subtopics: 4-6|subtopics: (fewer|more)/.test(e)) out.add('Keep 4-6 situations.');
    else if (/repeated item/.test(e)) out.add('Two rows are the same. Change or delete one.');
    else if (/an example missing|examples: fewer/.test(e)) out.add('Every point needs at least one example.');
    else if (/examples: more/.test(e)) out.add('A point has at most 3 examples.');
    else if (/longer than (\d+)/.test(e)) out.add(`A text is too long (at most ${e.match(/longer than (\d+)/)[1]} characters).`);
    else if (/^scope/.test(e)) out.add('Write what the worksheet covers (at least a short sentence).');
    else out.add('Fill in every field, or delete the empty row.');
  }
  return [...out];
}

function newView() {
  const c = S.cfg;
  const b = credits();
  const own = c.mode === 'source';
  const cost = own ? sourcePrice() : price('worksheet');
  const enough = !b || b.unlimited || b.total >= cost;
  const mixed = c.kind === 'mixed';
  const missing = mixed
    ? [!c.topic && 'a grammar topic', !c.context && 'a vocabulary topic', c.blocks.length < SHEET_BLOCKS[0] && `at least ${SHEET_BLOCKS[0]} blocks`,
      c.blocks.length && !bothKinds(c.blocks) && 'a grammar block and a vocabulary block'].filter(Boolean)
    : [!c.topic && 'a topic', c.blocks.length < SHEET_BLOCKS[0] && `at least ${SHEET_BLOCKS[0]} blocks`].filter(Boolean);
  const topicNames = mixed ? `${topicById(c.topic)?.name ?? ''} + ${topicById(c.context)?.name ?? ''}` : topicById(c.topic)?.name ?? '';
  if (S.making) return makingView();
  const start = `<div class="stack-sm"><p class="label">Start from</p>${seg('mode', [['topic', 'A topic'], ['source', 'My own material']], c.mode)}</div>`;
  if (own) return `${errorLine()}<h1>New worksheet</h1>${start}${sourceSteps(cost, enough)}`;
  return `${errorLine()}<h1>New worksheet</h1>${start}
    <section class="card step">${stepHead(1, 'Level')}${seg('level', LEVELS.map((l) => [l, l]), c.level)}</section>
    <section class="card step">${stepHead(2, 'Grammar, vocabulary or mixed', mixed ? 'Grammar practised in the words of a vocabulary topic.' : '')}${seg('kind', [['grammar', 'Grammar'], ['vocab', 'Vocabulary'], ['mixed', 'Mixed']], c.kind)}</section>
    ${mixed
    ? `<section class="card step">${stepHead(3, 'Topics', 'Choose a grammar topic and a vocabulary topic. The grammar blocks use the words of the vocabulary topic.')}
        <div class="stack-sm"><p class="label">Grammar topic</p>${topicStep('main')}</div>
        <div class="stack-sm topic-two"><p class="label">Vocabulary topic</p>${topicStep('ctx')}</div></section>`
    : `<section class="card step">${stepHead(3, 'Topic', 'Choose from the list, or type your own.')}${topicStep()}</section>`}
    <section class="card step">${stepHead(4, 'Blocks', mixed ? `Put ${SHEET_BLOCKS[0]}-${SHEET_BLOCKS[1]} tasks on the sheet, in the order you want, and make each one grammar or vocabulary.` : `Put ${SHEET_BLOCKS[0]}-${SHEET_BLOCKS[1]} tasks on the sheet, in the order you want.`)}${blocksStep()}</section>
    <section class="card step">${stepHead(5, 'Look, game and help', 'You can change these later for free.')}${lookFields(c.look, 'cfg', c.kind)}</section>
    <section class="card step make">${stepHead(6, 'Make the worksheet')}
      ${S.fieldErrors.length ? `<ul class="msg msg--error">${S.fieldErrors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
      <p>${missing.length ? `Still needed: ${esc(missing.join(' and '))}.` : `${esc(c.level)} · ${esc(KIND_LABEL[c.kind])} · ${esc(topicNames)} · ${plural(c.blocks.length, 'block')}`}</p>
      <p class="muted small">This uses ${plural(cost, 'credit')}. ${esc(creditLine())}</p>
      ${enough ? '' : `<p class="msg msg--error">Not enough credits. <a href="${esc(HUB_ACCOUNT_URL)}" target="_blank" rel="noopener">Get credits on your Hub account</a>.</p>`}
      <button class="btn" type="button" data-make ${missing.length || !enough ? 'disabled' : off()}>Make worksheet</button>
    </section>`;
}

// ---- preview (SPEC 3 step 6, 3.2, 6.4) --------------------------------------------------------------------
function sheetHead(w) {
  const title = S.editTitle
    ? `<form class="row title-form" data-titleform><label class="visually-hidden" for="w-title">Title</label>
        <input id="w-title" type="text" data-k="w-title" maxlength="${TITLE_MAX}" value="${esc(val('w-title', w.title))}">
        <button class="btn btn--solid btn--small" type="submit" ${off()}>Save title</button>
        <button class="btn btn--ghost btn--small" type="button" data-canceltitle ${off()}>Cancel</button></form>`
    : `<div class="row"><h1 class="sheet-name">${esc(w.title)}</h1><button class="icon-btn" type="button" data-edittitle aria-label="Rename" ${off()}>${ICON.pencil}</button></div>`;
  const src = isFollowUp(w) && w.source ? S.sheets.find((x) => x.id === w.source.worksheetId) : null;
  const from = isFollowUp(w) ? `<p class="muted small">Follow-up${src ? ` of <a href="${sheetHash(src.id)}">${esc(src.title)}</a>` : ''}. It practises: ${esc((w.source?.patterns ?? []).join('; '))}.</p>` : '';
  const mine = isSource(w) ? '<p class="muted small">Made from your own material, with new sentences.</p>' : '';
  return `${title}<p class="muted">${esc(w.level)} · ${esc(KIND_LABEL[w.kind] ?? w.kind)} · ${esc(topicLine(w))} · Made ${esc(fmtDate(w.createdAt))}</p>${from}${mine}`;
}
function swapNote(w) {
  if (isFollowUp(w)) return 'This follow-up was made for your class from its mistakes, so its blocks cannot be swapped.';
  if (w.editions) return 'This worksheet has been shared, so its blocks stay as they are.';
  const left = freeSwapsLeft(w.swaps);
  return left ? `Swap a block you do not like. ${left === 2 ? 'The first 2 swaps are' : '1 more swap is'} free.` : `Swap a block you do not like. Each swap uses ${plural(price('regenerate'), 'credit')}.`;
}
function lookBox(w) {
  const extras = lookLabels(w, w.kind);
  if (!S.editLook) {
    return `<div class="card row head look-summary"><p>Look: <strong>${esc(SKINS.find((s) => s.id === w.skin)?.label ?? w.skin)}</strong> · Extras: <strong>${esc(extras.length ? extras.join(', ') : 'None')}</strong></p>
      <button class="btn btn--ghost btn--small" type="button" data-editlook ${off()}>Change</button></div>`;
  }
  return `<div class="card stack-sm">${lookFields(S.editLook, 'look', w.kind)}
    ${S.fieldErrors.length ? `<ul class="msg msg--error">${S.fieldErrors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
    <div class="row"><button class="btn btn--solid btn--small" type="button" data-savelook ${off()}>Save look</button>
    <button class="btn btn--ghost btn--small" type="button" data-cancellook ${off()}>Cancel</button></div></div>`;
}
function sheetView_() {
  const w = current();
  if (!w) return '<p class="muted">Loading</p>';
  const ready = (w.blocks ?? []).every((b) => blockOf(b));
  return `${errorLine()}${flashLine()}<p><a href="${folderHash(w.level)}">Back to ${esc(w.level)} worksheets</a></p>
    ${sheetHead(w)}
    ${lookBox(w)}
    ${shareBox()}
    <p class="muted small swap-note">${esc(swapNote(w))}</p>
    <div class="preview-label row head"><span class="label">Preview: this is what your students see</span>
      ${S.busy === 'swap' ? '<span class="muted small" role="status">Swapping the block…</span>' : ''}</div>
    <div id="sheet-host" class="sheet-host" data-skin="${esc(w.skin)}">${ready ? '' : '<p class="muted">Loading the blocks</p>'}</div>
    <div class="card danger-zone row head"><p class="muted small">${w.editions ? 'A shared worksheet stays in your list.' : 'Delete this worksheet if you do not need it.'}</p>
      ${w.editions ? '' : `<button class="btn btn--ghost btn--small" type="button" data-delete ${off()}>${ICON.trash} Delete worksheet</button>`}</div>`;
}

/** The rendered sheet with a tool row above every block; kept between re-renders (answers stay). */
function mountSheet() {
  const host = document.getElementById('sheet-host');
  const w = current();
  if (!host || !w) return;
  const blocks = (w.blocks ?? []).map(blockOf);
  if (blocks.some((b) => !b)) return;
  // The preview plays like the student's sheet: the game and the vault (from the topic seed, as an edition copies it).
  // A sheet from the teacher's material (and its follow-ups) has a seed of its own (SPEC 5.5).
  const seedOf = (id) => topicById(id)?.seeds?.[w.level];
  const vault = w.vault !== true ? null
    : w.kind === 'mixed' && !w.seed ? vaultOf('mixed', { grammar: seedOf(w.topicId), vocab: seedOf(w.contextTopicId) })
      : vaultOf(w.kind, w.seed ?? seedOf(w.topicId));
  const sig = `${w.id}|${w.skin}|${w.title}|${(w.blocks ?? []).map((b, i) => b.version ?? b.id ?? `own${i}`).join(',')}|${JSON.stringify(w.game ?? {})}|${Boolean(vault)}`;
  if (!sheetView || sheetView.sig !== sig) {
    const node = document.createElement('div');
    renderSheet(node, { title: w.title, level: w.level, kind: w.kind, blocks }, { skin: w.skin, seed: `preview:${w.id}`, game: w.game, vault });
    node.querySelectorAll('section.block').forEach((sec, i) => {
      const tools = document.createElement('div');
      tools.className = 'block-tools';
      tools.dataset.tools = String(i);
      sec.prepend(tools);
    });
    sheetView = { sig, node };
  }
  // Tool rows follow the state (busy, the open report form).
  // A follow-up is not in the pool: no swap, no report (eldőlt 2026-11-28).
  const own = isFollowUp(w);
  const canSwap = !w.editions && !own;
  sheetView.node.querySelectorAll('[data-tools]').forEach((tools) => {
    const i = Number(tools.dataset.tools);
    if (own) { tools.hidden = true; return; }
    if (isSource(w) && !canSwap) { tools.hidden = true; return; }
    tools.hidden = false;
    const cost = swapCost(w.swaps, price('regenerate'));
    const r = S.report?.index === i ? S.report : null;
    const kindTag = w.kind === 'mixed' ? `<span class="badge">${esc(KIND_LABEL[keyParts(w.blocks[i]?.key).kind] ?? '')}</span>` : '';
    tools.innerHTML = `<div class="row tight">${kindTag}
      ${canSwap ? `<button class="btn btn--ghost btn--small" type="button" data-swap="${i}" ${off()}>${ICON.swap} Swap this block${cost ? ` · ${plural(cost, 'credit')}` : ''}</button>` : ''}
      ${isSource(w) ? '' : `<button class="btn btn--ghost btn--small" type="button" data-report="${i}" ${off()} aria-expanded="${Boolean(r)}">${ICON.flag} Report a problem</button>`}</div>
      ${r ? (r.sent ? '<p class="msg msg--ok" role="status">Thank you. We look at every report.</p>'
        : `<form class="stack-sm report-form" data-reportform="${i}"><label for="rep-${i}">What is wrong with this block? (optional)</label>
          <textarea id="rep-${i}" data-k="rep-${i}" rows="3" maxlength="500" placeholder="For example: item 4 has two right answers.">${esc(val(`rep-${i}`, ''))}</textarea>
          <div class="row"><button class="btn btn--solid btn--small" type="submit" ${off()}>Send report</button>
          <button class="btn btn--ghost btn--small" type="button" data-closereport ${off()}>Cancel</button></div></form>`) : ''}`;
  });
  host.replaceChildren(sheetView.node);
}

// ---- sharing (SPEC 8.1): editions with a link, a code and a QR code ---------------------------------------
const linkOf = (code) => `${publicBaseUrl()}${editionPath(code)}`;
const prettyLink = (code) => linkOf(code).replace(/^https?:\/\//, '');
/** A QR code of the edition link as SVG (qrcode-generator, loaded at the start), or '' until it has loaded. */
function qrSvg(code) {
  if (typeof window.qrcode !== 'function') return '';
  const q = window.qrcode(0, 'M');
  q.addData(linkOf(code));
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}
// A room is open for 24 hours, homework for the days the teacher sets; neither opens again (SPEC 8.1).
const isHomework = (e) => e.mode === 'homework';
const editionName = (e) => e.label || `${isHomework(e) ? 'Homework' : 'Room'} ${e.code}`;
const fmtWhen = (v) => (millis(v) ? new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(millis(v))) : '');
const modeBadge = (e) => `<span class="badge">${isHomework(e) ? 'Homework' : e.agents ? 'Agents room' : 'Room'}</span>`;
const statusBadge = (e) => (isOpen(e) ? '<span class="badge badge--ok">Open</span>' : '<span class="badge badge--off">Closed</span>');
const statusLine = (e) => (isOpen(e) ? `Open until ${fmtWhen(e.closesAt)}` : `Closed ${fmtWhen(e.closedAt ?? e.closesAt)}`);
const answersLine = (e) => {
  const started = Object.keys(e.nicks ?? {}).length;
  return started ? `${plural(started, 'student')}, ${e.finished ?? 0} finished` : 'No answers yet';
};

function editionRow(e) {
  const open = isOpen(e);
  const q = open ? qrSvg(e.code) : '';
  return `<li class="edition${open ? '' : ' edition--closed'}">
    ${q ? `<button class="qr qr--small" type="button" data-qr="${esc(e.code)}" aria-label="Show the QR code large">${q}</button>` : ''}
    <div class="edition-body">
      <p class="edition-name">${esc(editionName(e))} ${modeBadge(e)} ${statusBadge(e)}</p>
      ${open ? `<p class="edition-link"><span class="code">${esc(e.code)}</span> <span class="muted small">${esc(prettyLink(e.code))}</span></p>` : ''}
      <p class="muted small">${esc(statusLine(e))} · ${esc(answersLine(e))}</p>
      <div class="row tight">
        <a class="btn btn--solid btn--small" href="${editionHash(e.id)}">Results</a>
        ${open && e.agents ? `<a class="btn btn--small" href="${gameHash(e.id)}">Game screen</a>` : ''}
        ${open ? `<button class="btn btn--ghost btn--small" type="button" data-copy="${esc(e.code)}">${ICON.copy} Copy link</button>
        <button class="btn btn--ghost btn--small" type="button" data-qr="${esc(e.code)}">${ICON.qr} QR code</button>` : ''}
      </div>
    </div></li>`;
}
function shareBox() {
  const first = !S.editions.length;
  const open = S.editions.filter((e) => isOpen(e));
  const closed = S.editions.filter((e) => !isOpen(e));
  const days = val('ed-days', HOMEWORK_DAYS.default);
  const busy = S.busy === 'share';
  return `<section class="card stack-sm share" aria-labelledby="share-title">
    <h2 id="share-title">Share with students</h2>
    <p class="muted small">Open a room in class, or give the worksheet as homework. Students use the code or the QR code and type a nickname. Each room and each homework has its own results. It is free.${first ? ' After the first one, the blocks of this worksheet stay as they are.' : ''}</p>
    <form class="stack-sm share-form" data-shareform>
      <div class="field"><label for="ed-label">Label (optional)</label>
        <input id="ed-label" type="text" data-k="ed-label" maxlength="${LABEL_MAX}" value="${esc(val('ed-label', ''))}" placeholder="For example 9.B, Monday"></div>
      ${S.homework ? `<div class="row homework-row">
          <div class="field field--narrow"><label for="ed-days">Open for (days)</label>
            <input id="ed-days" type="number" inputmode="numeric" min="${HOMEWORK_DAYS.min}" max="${HOMEWORK_DAYS.max}" data-k="ed-days" value="${esc(days)}"></div>
          <button class="btn btn--small" type="button" data-share="homework" ${off()}>${busy ? 'Starting…' : 'Give as homework'}</button>
          <button class="btn btn--ghost btn--small" type="button" data-cancelhomework ${off()}>Cancel</button></div>
        <p class="muted small">Students can do it until the time is up, or until you close it (${HOMEWORK_DAYS.min}-${HOMEWORK_DAYS.max} days).</p>`
      : `<div class="row tight">
          <button class="btn btn--small" type="button" data-share="room" ${off()}>${busy ? 'Opening…' : 'Open a room'}</button>
          <button class="btn btn--ghost btn--small" type="button" data-homework ${off()}>Homework</button></div>
        <p class="muted small">A room is open for ${ROOM_HOURS} hours, or until you close it.</p>
        ${agentsFields(current())}`}
    </form>
    ${open.length ? `<h3 class="label">Open now</h3><ul class="plain editions">${open.map(editionRow).join('')}</ul>` : ''}
    ${closed.length ? `<h3 class="label">Closed</h3><ul class="plain editions">${closed.map(editionRow).join('')}</ul>` : ''}
  </section>`;
}

/** The large QR code for the board: the code, the link, and Close. */
function qrOverlay() {
  if (!S.qr) return '';
  const q = qrSvg(S.qr);
  return `<div class="qr-overlay" data-closeqr role="dialog" aria-modal="true" aria-label="QR code">
    <div class="qr-big">${q || '<p class="muted">The QR code is loading.</p>'}
      <p class="code code--big">${esc(S.qr)}</p>
      <p class="qr-link">${esc(prettyLink(S.qr))}</p>
      <button class="btn btn--solid" type="button" data-closeqr>Close</button></div></div>`;
}

// ---- agents mode (SPEC 8.6) --------------------------------------------------------------------------------
const AG_OPTIONS = {
  threshold: [50, 60, 70, 80, 90, 100],
  minutes: [10, 15, 20, 25, 30, 35, 40, 45, 60, 90],
  pause: [1, 2, 3, 4, 5, 7, 10],
  signalSecs: [15, 20, 30, 45, 60, 90, 120],
  nameSecs: [30, 45, 60, 90, 120, 180],
};
const agSelect = (k, label, options, unit, extra = '') => {
  const cur = String(val(`ag-${k}`, LIMITS[k].default));
  return `<div class="field field--narrow"><label for="ag-${k}">${label}</label>
    <select id="ag-${k}" data-k="ag-${k}" ${off()}>${extra}${options.map((o) => `<option value="${o}"${String(o) === cur ? ' selected' : ''}>${unit(o)}</option>`).join('')}</select></div>`;
};
/** The missions this sheet can use, with the teacher's choice (default: SPEC 8.6). */
const agMissions = (w) => MISSIONS.filter((m) => missionFits(m, w?.kind ?? 'grammar'));
const agMissionOn = (m) => val(`ag-m-${m.id}`, m.on) === true;

/** The Agents mode switch and its settings under "Open a room". */
function agentsFields(w) {
  const on = val('ed-agents', false) === true;
  const head = `<label class="opt agents-switch"><input type="checkbox" data-k="ed-agents" ${on ? 'checked' : ''} ${off()}>
    <span><strong>Play Agents mode in this room</strong><span class="muted small"> The class is split into two secret teams. Each task a student gets mostly right earns two points for their team. Now and then a student gets a short mission, like dropping their pen, and a classmate has to notice who did it. You need at least ${MIN_PLAYERS} students. Streaks, levels and trophies are off in this mode.</span></span></label>`;
  if (!on) return head;
  return `${head}<fieldset class="agents-settings stack-sm"><legend class="visually-hidden">Agents mode settings</legend>
    <div class="row wrap">
      ${agSelect('threshold', 'A block counts at', AG_OPTIONS.threshold, (o) => `${o}%`)}
      ${agSelect('minutes', 'The game ends', AG_OPTIONS.minutes, (o) => `After ${o} minutes`, `<option value="finish"${val('ag-minutes', '') === 'finish' ? ' selected' : ''}>When everyone has finished</option>`)}
      ${agSelect('pause', 'Pause between missions', AG_OPTIONS.pause, (o) => plural(o, 'minute'))}
      ${agSelect('signalSecs', 'Time for the signal', AG_OPTIONS.signalSecs, (o) => `${o} seconds`)}
      ${agSelect('nameSecs', 'Time to name the student', AG_OPTIONS.nameSecs, (o) => `${o} seconds`)}
    </div>
    <p class="label">Missions</p>
    <ul class="plain agents-missions">${agMissions(w).map((m) => `<li><label class="opt"><input type="checkbox" data-k="ag-m-${m.id}" ${agMissionOn(m) ? 'checked' : ''} ${off()}><span>${esc(m.label)}</span></label></li>`).join('')}</ul>
    <p class="muted small">Missions start while students check their blocks, one at a time. Students ask or move as they normally do in class, so nobody can be sure it was a signal.</p>
  </fieldset>`;
}
/** The settings to send, or null with Agents mode off. */
function agentsSettings(w) {
  if (val('ed-agents', false) !== true) return null;
  const n = (k) => Number(val(`ag-${k}`, LIMITS[k].default));
  const minutes = val('ag-minutes', LIMITS.minutes.default);
  return {
    threshold: n('threshold'), minutes: minutes === 'finish' ? null : Number(minutes), pause: n('pause'),
    signalSecs: n('signalSecs'), nameSecs: n('nameSecs'), missions: agMissions(w).filter(agMissionOn).map((m) => m.id),
  };
}

// The game screen (#/g/<edition id>): for the board. Names show only in the lobby; during the game only the
// scores, the time and news without names (SPEC 8.6 "Kivetítő").
const gameHash = (id) => `#/g/${encodeURIComponent(id)}`;
const fmtLeft = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const gameLeft = (st) => (st?.endsAt ? `${fmtLeft(st.endsAt - Date.now())} left` : 'Until everyone has finished');
let gameTimer = null;
function closeGame() {
  subs.game?.forEach((u) => u()); subs.game = null;
  clearInterval(gameTimer); gameTimer = null;
  S.game = null;
}
function openGame(id) {
  if (S.view === 'game' && S.game?.id === id) return;
  closeGame();
  S.view = 'game'; S.game = { id, edition: null, state: null };
  const gone = () => { closeGame(); S.view = 'rooms'; setHash(); S.error = 'This game is not available.'; render(); };
  subs.game = [
    onSnapshot(doc(fb.db, 'wsEditions', id), (s) => { if (!s.exists()) return gone(); S.game.edition = { id: s.id, ...s.data() }; render(); }, gone),
    onSnapshot(doc(fb.db, 'wsEditions', id, 'game', 'state'), (s) => { S.game.state = s.exists() ? s.data() : null; render(); }, gone),
  ];
  // The clock on the board, and a tick now and then: a mission or the game past its time ends on the next call.
  let n = 0;
  gameTimer = setInterval(() => {
    const st = S.game?.state;
    const el = document.querySelector('[data-timeleft]');
    if (el && st) el.textContent = gameLeft(st);
    n += 1;
    if (st?.status === 'running' && n % 5 === 0) fb.call('wsAgentControl', { editionId: id, action: 'tick' }).catch((e) => console.warn('tick', e.reason));
  }, 1000);
}

function teamPanel(team, st, big = true) {
  return `<div class="team-panel team-panel--${team}">${crest(team, big ? 96 : 56)}
    <p class="team-name">${TEAM_NAME[team]} team</p>
    <p class="team-score">${st.scores?.[team] ?? 0}</p></div>`;
}
function gameLobby(e, st) {
  const names = Object.values(st.players ?? {});
  const enough = names.length >= MIN_PLAYERS;
  const q = qrSvg(e.code);
  return `<div class="game-lobby" style="--hq:url('/img/art/hq.webp')">
    <div class="game-join card">${q ? `<div class="qr qr--board">${q}</div>` : ''}
      <p class="code code--big">${esc(e.code)}</p><p class="qr-link">${esc(prettyLink(e.code))}</p></div>
    <div class="stack-sm">
      <div class="row">${art('agent', { size: 96 })}<div><h1>Agents</h1><p class="muted">Join with the code. Use a name your classmates know you by.</p></div></div>
      <h2>How to play</h2>${howToPlay(56)}
      <p class="muted small">Read these four lines to the class before you start.</p>
      <p class="label">${plural(names.length, 'student')} in the room</p>
      <ul class="plain name-chips">${names.map((x) => `<li>${esc(x)}</li>`).join('') || '<li class="muted">Nobody yet</li>'}</ul>
      <p><button class="btn" type="button" data-gamestart ${enough ? off() : 'disabled'}>${S.busy === 'game' ? 'Starting…' : 'Start the game'}</button></p>
      ${enough ? '<p class="muted small">At the start, everyone gets a secret team at random.</p>' : `<p class="muted small">At least ${MIN_PLAYERS} students are needed to start.</p>`}
    </div></div>`;
}
function gameRunning(e, st) {
  const feed = [...(st.feed ?? [])].reverse();
  return `<div class="game-run stack">
    <div class="game-teams">${teamPanel('red', st)}<div class="game-clock"><p class="game-time" data-timeleft>${esc(gameLeft(st))}</p>
      <p class="muted small">Join: <span class="code">${esc(e.code)}</span></p></div>${teamPanel('blue', st)}</div>
    <section class="card game-feed"><h2>News</h2>
      ${feed.length ? `<ul class="plain">${feed.map((f) => `<li class="feed-row">${art(f.type === 'unmasked' ? 'unmasked' : 'signal', { size: 48 })}<span class="muted small">${esc(new Date(f.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</span> ${esc(FEED_TEXT[f.type] ?? '')}</li>`).join('')}</ul>` : '<p class="muted">No news yet.</p>'}
    </section>
    <p><button class="btn btn--ghost" type="button" data-gameend ${off()}>End the game</button></p></div>`;
}
function gameEnded(e, st) {
  const f = st.final;
  if (!f) return `<div class="card stack-sm"><h1>The game was not played</h1><p class="muted">The game ended before it started.</p><p><a href="${editionHash(e.id)}">See the results</a></p></div>`;
  const rows = [['Good blocks', 'blocks'], ['Missions', 'missions'], ['Accusations', 'accusations'], ['Team board', 'board']];
  const roster = (team) => Object.entries(f.teams).filter(([, t]) => t === team).map(([u]) => st.players?.[u] ?? '').filter(Boolean).sort((a, b) => a.localeCompare(b));
  const scaled = TEAMS.filter((t) => f.factor?.[t] && f.factor[t] !== 1);
  return `<div class="game-end stack">
    ${f.winner ? art(`win-${f.winner}`, { cls: 'game-banner', size: 1280 }) : ''}
    <div class="row">${f.winner ? crest(f.winner, 72) : art('agent', { size: 96 })}<h1>${f.winner ? `The ${TEAM_NAME[f.winner]} team wins` : 'It is a tie'}</h1></div>
    <div class="game-teams">${teamPanel('red', st, false)}${teamPanel('blue', st, false)}</div>
    <div class="table-wrap"><table class="results"><thead><tr><th scope="col">Points</th>${TEAMS.map((t) => `<th scope="col" class="num">${TEAM_NAME[t]}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(([label, k]) => `<tr><th scope="row">${label}</th>${TEAMS.map((t) => `<td class="num">${f.breakdown[t][k]}</td>`).join('')}</tr>`).join('')}
      <tr><th scope="row">Total</th>${TEAMS.map((t) => `<td class="num">${sumOf(f.breakdown[t])}</td>`).join('')}</tr>
      <tr><th scope="row">Final score</th>${TEAMS.map((t) => `<td class="num"><strong>${st.scores[t]}</strong></td>`).join('')}</tr>
    </tbody></table></div>
    ${scaled.length ? `<p class="muted small">The ${TEAM_NAME[scaled[0]]} team had fewer students, so its total is multiplied by ${Math.round(f.factor[scaled[0]] * 100) / 100}.</p>` : ''}
    <div class="game-rosters">${TEAMS.map((t) => `<div class="card stack-sm"><h2>${TEAM_NAME[t]} team</h2><ul class="plain name-chips">${roster(t).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
    <p><a class="btn btn--solid" href="${editionHash(e.id)}">See the results</a></p></div>`;
}
function gameView() {
  const g = S.game;
  if (!g?.edition || !g.state) return '<p class="muted">Loading</p>';
  const e = g.edition;
  const st = g.state;
  const body = st.status === 'lobby' ? gameLobby(e, st) : st.status === 'running' ? gameRunning(e, st) : gameEnded(e, st);
  return `${errorLine()}<p class="game-back"><a href="${editionHash(e.id)}">Back to the results</a></p>${body}`;
}

// ---- results (SPEC 8.3) ------------------------------------------------------------------------------------
const editionBlocks = (e) => (e.blocks ?? []).map((b) => b.block ?? versions.get(`${b.key}/${b.version}`) ?? null);

function resultsTable(rows, blocks) {
  const maxes = blocks.map((b) => b.items.length);
  const max = maxes.reduce((x, y) => x + y, 0);
  // Agents mode: the team of each student, once the game is over (SPEC 8.6).
  const teams = S.gameState?.final?.teams ?? null;
  const teamCell = (r) => (teams ? `<td>${teams[r.deviceUid] ? `<span class="team-tag team-tag--${teams[r.deviceUid]}">${TEAM_NAME[teams[r.deviceUid]]}</span>` : '<span class="muted">–</span>'}</td>` : '');
  const head = `<tr><th scope="col">Nickname</th><th scope="col" class="num">Score</th><th scope="col" class="num">Best</th>${maxes.map((m, i) => `<th scope="col" class="num">${i + 1}<span class="muted small"> /${m}</span></th>`).join('')}<th scope="col" class="num">Time</th><th scope="col">Status</th>${teams ? '<th scope="col">Team</th>' : ''}<th scope="col"><span class="visually-hidden">Delete</span></th></tr>`;
  const body = rows.map((r) => {
    const a = r.first;
    const time = fmtDuration(durationOf(a));
    return `<tr>
      <th scope="row">${esc(r.nickname)}</th>
      <td class="num"><strong>${a.total ?? 0}</strong><span class="muted small"> /${max}</span></td>
      <td class="num">${r.tries > 1 ? `${r.best.total ?? 0}<span class="muted small"> (${plural(r.tries, 'try', 'tries')})</span>` : '<span class="muted">–</span>'}</td>
      ${maxes.map((m, i) => `<td class="num">${a.blocks?.[i] ? `${a.blocks[i].score}` : '<span class="muted">–</span>'}</td>`).join('')}
      <td class="num">${time ? esc(time) : '<span class="muted">–</span>'}</td>
      <td>${a.finishedAt ? 'Finished' : '<span class="muted">In progress</span>'}</td>
      ${teamCell(r)}
      <td><button class="icon-btn" type="button" data-delrow="${esc(r.deviceUid)}" data-nick="${esc(r.nickname)}" aria-label="Delete ${esc(r.nickname)}" ${off()}>${ICON.trash}</button></td>
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table class="results"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}

function missedList(blocks, rows) {
  const m = missedItems(blocks, rows.map((r) => r.first), 10);
  if (!m.length) return '<p class="muted">No item was missed yet.</p>';
  return `<ol class="plain missed">${m.map((x) => `<li class="missed-row">
    <span class="missed-n"><strong>${x.n}</strong><span class="muted small"> of ${x.of}</span></span>
    <span class="missed-body"><span class="muted small">Block ${x.block + 1} · ${esc(BLOCK_TYPES[blocks[x.block].type]?.label ?? '')}</span>
      <span class="missed-text">${esc(x.text)}</span>
      <span class="small">Answer: <strong>${esc(x.key)}</strong></span></span></li>`).join('')}</ol>`;
}

function resultsView() {
  const e = S.edition;
  if (!e) return '<p class="muted">Loading</p>';
  const w = S.sheets.find((x) => x.id === e.worksheetId);
  const blocks = editionBlocks(e);
  const ready = blocks.every(Boolean);
  const rows = students(S.attempts);
  const finished = rows.filter((r) => r.first.finishedAt).length;
  const open = isOpen(e);
  const q = open ? qrSvg(e.code) : '';
  const what = isHomework(e) ? 'homework' : 'room';
  const label = S.editLabel
    ? `<form class="row title-form" data-labelform><label class="visually-hidden" for="e-label">Label</label>
        <input id="e-label" type="text" data-k="e-label" maxlength="${LABEL_MAX}" value="${esc(val('e-label', e.label ?? ''))}" placeholder="For example 9.B, Monday">
        <button class="btn btn--solid btn--small" type="submit" ${off()}>Save label</button>
        <button class="btn btn--ghost btn--small" type="button" data-cancellabel ${off()}>Cancel</button></form>`
    : `<div class="row"><h1 class="sheet-name">${esc(editionName(e))}</h1><button class="icon-btn" type="button" data-editlabel aria-label="Change the label" ${off()}>${ICON.pencil}</button>${modeBadge(e)}${statusBadge(e)}</div>`;
  return `${errorLine()}${flashLine()}<p><a href="${sheetHash(e.worksheetId)}">Back to the worksheet</a></p>
    ${label}
    <p class="muted">${esc(w?.title ?? '')}${w ? ` · ${esc(w.level)} · ${esc(KIND_LABEL[w.kind] ?? w.kind)}` : ''} · ${esc(statusLine(e))}</p>
    ${open ? `<div class="card edition-head">
      ${q ? `<button class="qr qr--small" type="button" data-qr="${esc(e.code)}" aria-label="Show the QR code large">${q}</button>` : ''}
      <div class="stack-sm">
        <p class="edition-link"><span class="code">${esc(e.code)}</span> <span class="muted small">${esc(prettyLink(e.code))}</span></p>
        <div class="row tight">
          <button class="btn btn--ghost btn--small" type="button" data-copy="${esc(e.code)}">${ICON.copy} Copy link</button>
          <button class="btn btn--ghost btn--small" type="button" data-qr="${esc(e.code)}">${ICON.qr} QR code</button>
          ${e.agents ? `<a class="btn btn--small" href="${gameHash(e.id)}">Game screen</a>` : ''}
          <button class="btn btn--ghost btn--small" type="button" data-close="${what}" ${off()}>Close the ${what}</button>
        </div>
        <p class="muted small">It closes by itself ${esc(fmtWhen(e.closesAt))}. A closed ${what} takes no new answers and does not open again.</p>
      </div>
    </div>` : `<p class="card muted small">This ${what} is closed. To use the worksheet again, open a new room or give it as homework on the <a href="${sheetHash(e.worksheetId)}">worksheet page</a>. The results stay here.</p>`}
    ${e.agents && !open ? `<p><a class="btn btn--ghost btn--small" href="${gameHash(e.id)}">Game result</a></p>` : ''}
    <section class="stack-sm"><div class="row head"><h2>Results</h2>
      ${rows.length && ready ? '<button class="btn btn--ghost btn--small" type="button" data-csv>Download CSV</button>' : ''}</div>
      ${rows.length ? `<p class="muted small">${plural(rows.length, 'student')}, ${finished} finished. The table shows each student’s first try; Best is the best of their tries.</p>` : ''}
      ${!S.attemptsLoaded || !ready ? '<p class="muted">Loading</p>' : rows.length ? resultsTable(rows, blocks) : `<div class="card empty"><img src="/img/art/empty-results.webp" alt="" width="120" height="120"><div><h2>No answers yet</h2><p>Results show here as the students check their blocks.</p></div></div>`}
    </section>
    ${rows.length && ready ? `<section class="stack-sm"><h2>Most missed</h2><p class="muted small">From the students’ first tries.</p>${missedList(blocks, rows)}</section>` : ''}
    ${S.attemptsLoaded && ready ? analysisSection(rows, finished, blocks) : ''}`;
}

// ---- mistake analysis and follow-up (SPEC 8.4, 8.5) -------------------------------------------------------
function patternCard(p, blocks) {
  const names = (p.nicknames ?? []).filter(Boolean);
  const more = p.students - names.length;
  const who = `${plural(p.students, 'student')}${names.length ? `: ${names.map(esc).join(', ')}${more > 0 ? ` and ${more} more` : ''}` : ''}`;
  return `<li class="pattern card stack-sm">
    <h3>${esc(p.name)}</h3>
    <p class="muted small">${who}</p>
    <ul class="plain stack-sm">${(p.examples ?? []).map((x) => `<li class="pattern-example">
      <span class="muted small">Block ${x.block + 1}${blocks[x.block] ? ` · ${esc(BLOCK_TYPES[blocks[x.block].type]?.label ?? '')}` : ''}</span>
      <span class="missed-text">${esc(x.text)}</span>
      <span class="small">Wrote: <strong class="wrong">${esc(x.answer)}</strong>${x.students > 1 ? ` <span class="muted">(${x.students})</span>` : ''} · Answer: <strong>${esc(x.key)}</strong></span></li>`).join('')}</ul>
    <p class="pattern-tip"><span class="label">Tip</span> ${esc(p.tip)}</p></li>`;
}

function followUpForm(a) {
  const f = S.fu;
  const cost = price('follow-up');
  const picked = f.patterns.filter(Boolean).length;
  const ok = checkFollowUp({ patterns: f.patterns.map((on, i) => (on ? i : -1)).filter((i) => i >= 0), blocks: f.blocks }, a.patterns.length, f.mixed).ok;
  if (S.busy === 'followup') {
    return `<div class="making card" role="status"><img src="/img/art/writing.webp" alt="" width="120" height="120">
      <h2>Making the follow-up worksheet…</h2><p class="muted">This can take up to two minutes. Keep this page open.</p></div>`;
  }
  return `<div class="card stack-sm follow-up">
    <h3>Follow-up worksheet</h3>
    <p class="muted small">New blocks on the same ${f.mixed ? 'topics' : 'topic'} and level that practise the mistakes you choose. The sheet is yours only, with the same look. It uses ${plural(cost, 'credit')}. ${esc(creditLine())}</p>
    <fieldset class="opts"><legend class="label">Mistakes to practise</legend>
      <ul class="plain stack-sm">${a.patterns.map((p, i) => `<li><label class="opt"><input type="checkbox" data-fupat="${i}" ${f.patterns[i] ? 'checked' : ''} ${off()}>
        <span><span class="opt-name">${esc(p.name)}</span><span class="muted small">${plural(p.students, 'student')}</span></span></label></li>`).join('')}</ul>
      ${picked ? '' : '<p class="small warn">Choose at least one mistake.</p>'}</fieldset>
    <p class="label">Blocks</p>${blockPicker(f.blocks, 'fu', f.mixed)}
    <div class="row"><button class="btn" type="button" data-makefu ${ok ? off() : 'disabled'}>Make the follow-up</button>
      <button class="btn btn--ghost" type="button" data-cancelfu ${off()}>Cancel</button></div></div>`;
}

function analysisSection(rows, finished, blocks) {
  const cost = price('analysis');
  const a = S.analyses.find((x) => x.id === S.aid) ?? null;
  const enough = finished >= ANALYSIS_MIN;
  const busy = S.busy === 'analyse'
    ? '<p class="muted" role="status">Looking at the answers… This can take a minute.</p>' : '';
  const askBtn = (again) => `<button class="btn ${again ? 'btn--ghost btn--small' : ''}" type="button" data-analyse ${enough ? off() : 'disabled'}>${again ? 'Analyse again' : 'Analyse the mistakes'} · ${plural(cost, 'credit')}</button>`;
  // The analysis and the follow-up come with the Hub pass (SPEC 9, 14/11); analyses made before stay readable.
  const pass = hasAccess(S.entitlements, 'worksheep');
  if (!pass && !a) {
    return `<section class="stack-sm"><div class="row"><img class="section-art" src="/img/art/analysis.webp" alt="" width="64" height="64"><h2>Mistake analysis</h2></div>
      <p class="muted small">Find the typical mistakes in the students’ first tries, with the students who made them and a tip for the next lesson.</p>
      <p class="card card--soft small">The mistake analysis and the follow-up worksheet come with the Hub pass. Each analysis uses ${plural(cost, 'credit')}. <a href="${esc(HUB_PRICING_URL)}" target="_blank" rel="noopener">See the Hub pass</a>.</p></section>`;
  }
  if (!a) {
    return `<section class="stack-sm"><h2>Mistake analysis</h2>
      <p class="muted small">Find the typical mistakes in the students’ first tries, with the students who made them and a tip for the next lesson. It uses ${plural(cost, 'credit')}.</p>
      ${enough ? '' : `<p class="small">You can ask for it when at least ${ANALYSIS_MIN} students have finished. Finished now: ${finished}.</p>`}
      ${busy || askBtn(false)}</section>`;
  }
  const newer = rows.length - (a.tries ?? 0);
  const newerFinished = finished - (a.finished ?? 0);
  const pick = S.analyses.length > 1 ? `<div class="seg" role="group">${S.analyses.map((x, i) =>
    `<button type="button" data-aid="${esc(x.id)}" aria-pressed="${x.id === a.id}" ${off()}>${i === 0 ? 'Latest' : esc(fmtWhen(x.createdAt))}</button>`).join('')}</div>` : '';
  return `<section class="stack-sm"><div class="row head"><h2>Mistake analysis</h2>
      ${S.fu || !pass ? '' : `<button class="btn btn--solid btn--small" type="button" data-openfu ${off()}>Make a follow-up worksheet</button>`}</div>
    ${pick}
    <p class="muted small">From ${plural(a.tries ?? 0, 'student')}’ first tries (${a.finished ?? 0} finished), made ${esc(fmtWhen(a.createdAt))}.</p>
    ${S.fu?.analysisId === a.id ? followUpForm(a) : ''}
    <ol class="plain patterns">${(a.patterns ?? []).map((p) => patternCard(p, blocks)).join('')}</ol>
    ${pass && a.id === S.analyses[0].id && (newer > 0 || newerFinished > 0) ? `<div class="card card--soft stack-sm"><p class="small">Since this analysis: ${newer > 0 ? `${plural(newer, 'new student')}` : ''}${newer > 0 && newerFinished > 0 ? ', ' : ''}${newerFinished > 0 ? `${newerFinished} more finished` : ''}. A new analysis keeps this one.</p>${busy || askBtn(true)}</div>` : busy}
  </section>`;
}

function downloadCsv() {
  const e = S.edition;
  const blocks = editionBlocks(e);
  const csv = resultsCsv(students(S.attempts), blocks.map((b) => b.items.length));
  const w = S.sheets.find((x) => x.id === e.worksheetId);
  const slug = (x) => String(x ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const name = `worksheep-${[slug(w?.title), slug(e.label) || e.code.toLowerCase()].filter(Boolean).join('-')}.csv`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyLink(code) {
  try { await navigator.clipboard.writeText(linkOf(code)); S.flash = 'The link is copied.'; } catch { S.flash = `The link: ${linkOf(code)}`; }
  render();
}

// ---- account ----------------------------------------------------------------------------------------------
function accountView() {
  const b = credits();
  return `${errorLine()}<h1>Your account</h1>
    <div class="card stack-sm"><h2>Signed in</h2>
      <p>${esc(user.displayName ? `${user.displayName} · ${user.email ?? ''}` : user.email ?? '')}</p>
      <p class="muted small">${esc(ONE_ACCOUNT_TEXT)}</p></div>
    <div class="card stack-sm"><h2>Credits</h2>
      <p><strong>${b ? (b.unlimited ? 'Unlimited credits' : plural(b.total, 'credit')) : '…'}</strong></p>
      <p class="muted">A worksheet uses ${plural(price('worksheet'), 'credit')}. On each worksheet the first 2 block swaps are free, then a swap uses ${plural(price('regenerate'), 'credit')}. Sharing, results and changing the look are free. A mistake analysis of a room or homework uses ${plural(price('analysis'), 'credit')}, and a follow-up worksheet made from it ${plural(price('follow-up'), 'credit')}. A worksheet from your own material (a coursebook page) uses ${plural(sourcePrice(), 'credit')}; these three come with the Hub pass.</p>
      <p><a class="btn btn--solid" href="${esc(HUB_ACCOUNT_URL)}" target="_blank" rel="noopener">Open your Hub account</a></p></div>`;
}

// ---- render -----------------------------------------------------------------------------------------------
const VIEW = { sheets: sheetsView, rooms: roomsView, new: newView, sheet: sheetView_, results: resultsView, account: accountView, admin: () => (S.isAdmin ? adminView.view() : '<p class="muted">This page is for the admins of Mr. Andrew’s Hub.</p>') };
function render() {
  if (user === undefined) { $app.innerHTML = `${header()}<main class="signin"><p class="muted">Loading</p></main>`; return; }
  const menuFocus = menuHost.contains(document.activeElement) ? document.activeElement : null;
  keepFocus($app, () => {
    // The game screen is for the board: no side menu (SPEC 8.6).
    $app.innerHTML = !user ? signInView() : S.view === 'game' ? `${topbar()}<main class="page page--game">${gameView()}</main>${qrOverlay()}` : shell((VIEW[S.view] ?? sheetsView)()) + qrOverlay();
    $app.querySelector('[data-account-slot]')?.replaceWith(menuHost);
    menuFocus?.focus({ preventScroll: true });
    if (user && S.view === 'sheet') mountSheet();
    if (user && S.view === 'admin' && S.isAdmin) adminView.mount($app);
  });
}

// ---- configurator actions ---------------------------------------------------------------------------------
function fitTopic() {
  const c = S.cfg;
  for (const which of ['main', 'ctx']) {
    const pk = picker(which);
    const tp = c[pk.field] && topicById(c[pk.field]);
    if (tp && !topicsFor([tp], { kind: pk.kind, level: c.level }).length) c[pk.field] = null;
    c[pk.match] = null;
  }
  if (c.kind !== 'mixed') c.context = null;
}
/**
 * Grammar, vocabulary or mixed (SPEC 3 step 2). A chosen topic and the blocks carry over where they fit: the
 * vocabulary topic becomes a mixed sheet's vocabulary topic, the blocks keep their order.
 */
function setKind(kind) {
  const c = S.cfg;
  const was = c.kind;
  if (kind === was) return;
  if (kind === 'mixed') {
    if (was === 'vocab') { c.context = c.topic; c.topic = null; }
    c.blocks = c.blocks.map((type) => ({ type, kind: was === 'vocab' ? 'vocab' : 'grammar' }));
  } else if (was === 'mixed') {
    if (kind === 'vocab') c.topic = c.context;
    c.blocks = c.blocks.map(typeOf);
  }
  c.kind = kind;
  fitTopic();
}
async function checkOwnTopic(which = 'main') {
  const c = S.cfg;
  const pk = picker(which);
  const text = String(val(pk.draft, '')).trim();
  const exact = findTopic(topics(), text, { kind: pk.kind, level: c.level });
  if (exact) { c[pk.field] = exact.id; c[pk.match] = null; return; }
  const r = await fb.call('wsMatchTopic', { kind: pk.kind, level: c.level, text, exclude: c[pk.exclude] });
  if (r.verdict === 'new') { c[pk.field] = r.topic.id; c[pk.match] = null; S.ownTopics = [...S.ownTopics.filter((x) => x.id !== r.topic.id), { ...r.topic, kind: pk.kind, owner: user.uid }]; return; }
  c[pk.match] = r;
}
// From the teacher's material (SPEC 5.5): add files, read them (free), make the sheet from the approved seed.
async function addFiles(list) {
  const c = S.cfg;
  const parts = [];
  for (const f of list) parts.push(await toPart(f));
  const next = [...c.files, ...parts];
  const chk = checkFiles(next);
  if (!chk.ok) { dropParts(parts); throw Object.assign(new Error(chk.errors[0]), { reason: chk.errors[0] }); }
  c.files = next; c.reject = '';
}
async function readSource(kind = null) {
  const c = S.cfg;
  c.reject = '';
  try {
    const r = await fb.call('wsReadSource', { files: c.files.map(({ mime, data }) => ({ mime, data })), ...(kind ? { kind } : {}) }, { timeout: 200e3 });
    c.src = { sourceId: r.sourceId, kind: r.kind, title: r.title, seed: r.seed };
    c.level = r.level; c.kind = r.kind; c.topic = null;
    S.fieldErrors = [];
  } catch (e) {
    if (e.reason === 'not-a-lesson') { c.reject = e.details?.note || true; return; }
    if (e.reason === 'hub-pass') e.reason = 'source-hub-pass';
    throw e;
  }
}
function resetSource() {
  const c = S.cfg;
  dropParts(c.files);
  c.files = []; c.src = null; c.reject = '';
}
/** Sets a field of the reading from an edit box: "title", "scope", "points.2.rule", "points.2.examples", "words.4.word", "subtopics.1". */
function setSourceField(path, value) {
  const s = S.cfg.src;
  if (!s) return;
  if (path === 'title') { s.title = value; return; }
  const parts = path.split('.');
  let o = s.seed;
  for (const k of parts.slice(0, -1)) o = o?.[/^\d+$/.test(k) ? Number(k) : k];
  const last = parts.at(-1);
  if (!o) return;
  o[/^\d+$/.test(last) ? Number(last) : last] = last === 'examples' ? value.split('\n') : value;
}

/** Starts making the worksheet; the teacher may leave the configurator meanwhile (SPEC 3 step 6). */
async function startMaking(look) {
  const span = SHOW_AFTER[1] - SHOW_AFTER[0];
  const started = Date.now();
  const c = S.cfg;
  const title = c.mode === 'source' ? c.src?.title : c.kind === 'mixed' ? sheetTitle(topicById(c.topic)?.name ?? '', topicById(c.context)?.name ?? '') : topicById(c.topic)?.name;
  S.making = { started, shown: 0, blocks: c.blocks.map((b) => ({ type: typeOf(b), ready: false, showAt: started + SHOW_AFTER[0] + Math.random() * span })) };
  S.error = ''; S.makeError = ''; S.ready = null; S.fieldErrors = [];
  render();
  try {
    const r = await make(look);
    S.making = null;
    if (S.view === 'new') go(sheetHash(r.worksheetId)); else { S.ready = { id: r.worksheetId, title: title ?? '' }; render(); }
  } catch (e) {
    S.making = null;
    console.warn('make', e.code, e.reason, e.details?.errors ?? '');
    if (S.view === 'new') S.error = errorText(e); else S.makeError = errorText(e);
    render();
  }
}
const markReady = (chunk) => {
  const b = S.making?.blocks[chunk?.ready];
  if (b) b.ready = true;
};

async function make(look) {
  const c = S.cfg;
  let r;
  if (c.mode === 'source') {
    try {
      r = await fb.callStream('wsCreateWorksheet', { sourceId: c.src.sourceId, level: c.level, title: c.src.title, seed: c.src.seed, blocks: c.blocks, look: look.value }, markReady, { timeout: GEN_TIMEOUT });
    } catch (e) {
      if (e.reason === 'generation-failed') e.reason = 'source-failed';
      if (e.reason === 'hub-pass') e.reason = 'source-hub-pass';
      if (e.reason === 'bad-seed') S.fieldErrors = seedErrorText(e.details?.errors ?? []);
      throw e;
    }
    resetSource();
  } else {
    const mixed = c.kind === 'mixed' ? { contextTopicId: c.context } : {};
    r = await fb.callStream('wsCreateWorksheet', { level: c.level, kind: c.kind, topicId: c.topic, ...mixed, blocks: c.blocks, look: look.value }, markReady, { timeout: GEN_TIMEOUT });
  }
  // The image reward goes up once the sheet exists (its path has the worksheet id, SPEC 7.1).
  let imageFailed = false;
  try { await saveRewardImage('cfg', r.worksheetId, look.value); } catch (e) { imageFailed = true; console.warn('reward image', e.code, e.reason ?? e.message); }
  S.cfg = newCfg(); clear('cfg-'); clear('topic'); clear('ctxtopic'); delete S.rewardImg.cfg;
  // Shown on the preview (the route change clears S.error).
  if (imageFailed) S.nextError = 'The worksheet is ready, but the reward picture did not upload. Choose Change and add it again.';
  return r;
}

function setLookField(look, field, value) {
  if (field === 'skin') look.skin = value;
  if (field === 'reward') look.game = { ...look.game, reward: { ...(look.game.reward ?? {}), kind: value } };
}

// ---- events -----------------------------------------------------------------------------------------------
$app.addEventListener('click', (e) => {
  if (e.target.classList?.contains('qr-overlay')) { S.qr = null; render(); return; }
  const el = e.target.closest('button');
  if (!el || el.disabled) return;
  const d = el.dataset;
  if ('signin' in d) return openAuth('signin');
  if ('signup' in d) return openAuth('signup');
  if ('testteacher' in d) return testTeacherSignIn().catch((err) => console.warn('test teacher', err?.code));
  if (d.qr) { S.qr = d.qr; return render(); }
  if ('closeqr' in d) { S.qr = null; return render(); }
  if ('dismissready' in d) { S.ready = null; return render(); }
  if (d.copy) return copyLink(d.copy);
  if (S.view === 'admin' && S.isAdmin && adminView.onClick(el)) return;
  if (S.busy) return;
  const c = S.cfg;

  // configurator
  if (d.mode) {
    // A sheet from the teacher's material has one kind (SPEC 5.6): a mixed set-up goes back to grammar.
    if (d.mode === 'source' && c.kind === 'mixed') setKind('grammar');
    c.mode = d.mode; S.fieldErrors = []; return render();
  }
  if (d.srcremove) { const [f] = c.files.splice(Number(d.srcremove), 1); dropParts([f]); c.reject = ''; return render(); }
  if ('srcreset' in d) {
    if (!confirm('Use other material? What was read from this material is dropped.')) return;
    resetSource(); return render();
  }
  if ('readsrc' in d) return act('read', () => readSource());
  if (d.reread) return act('read', () => readSource(d.reread));
  if (d.srcdel && c.src) {
    const [list, i] = d.srcdel.split('.');
    c.src.seed[list]?.splice(Number(i), 1); S.fieldErrors = []; return render();
  }
  if (d.srcadd && c.src) {
    const blank = { points: { title: '', rule: '', examples: [''] }, words: { word: '', meaning: '', example: '' }, subtopics: '' }[d.srcadd];
    if (blank === undefined) return;
    c.src.seed[d.srcadd].push(typeof blank === 'string' ? blank : structuredClone(blank)); S.fieldErrors = [];
    render();
    return document.getElementById({ points: `src-p${c.src.seed.points?.length - 1}-t`, words: `src-w${c.src.seed.words?.length - 1}-w`, subtopics: `src-s${c.src.seed.subtopics?.length - 1}` }[d.srcadd])?.focus();
  }
  if (d.level) { c.level = d.level; fitTopic(); return render(); }
  if (d.kind) { setKind(d.kind); return render(); }
  const pk = picker(d.which);
  if (d.picktopic) { c[pk.field] = d.picktopic; c[pk.match] = null; return render(); }
  if ('cleartopic' in d) { c[pk.field] = null; c[pk.match] = null; c[pk.exclude] = []; return render(); }
  if (d.notthis) { c[pk.exclude] = [...new Set([...c[pk.exclude], d.notthis])]; c[pk.match] = null; return act(`match-${pk.which}`, () => checkOwnTopic(pk.which)); }
  if ('owntopic' in d) return act(`match-${pk.which}`, () => checkOwnTopic(pk.which));
  // block lists: the configurator's or the follow-up form's (a mixed list has { type, kind } entries)
  const bl = d.list === 'fu' ? S.fu?.blocks : c.blocks;
  const mixedList = d.list === 'fu' ? S.fu?.mixed : c.kind === 'mixed';
  if (d.addblock && bl && bl.length < SHEET_BLOCKS[1]) { bl.push(mixedList ? { type: d.addblock, kind: nextKind(bl) } : d.addblock); return render(); }
  if (d.blockkind && bl && mixedList) {
    const [i, kind] = d.blockkind.split(':');
    if (bl[Number(i)] && BLOCK_KINDS.some(([k]) => k === kind)) bl[Number(i)] = { ...bl[Number(i)], kind };
    return render();
  }
  if (d.removeblock && bl) { bl.splice(Number(d.removeblock), 1); return render(); }
  if (d.move && bl) {
    const i = Number(d.move); const j = i + Number(d.dir);
    if (j >= 0 && j < bl.length) [bl[i], bl[j]] = [bl[j], bl[i]];
    return render();
  }
  for (const [prefix, look] of [['cfg', c.look], ['look', S.editLook]]) {
    for (const field of ['skin', 'reward']) {
      const v = d[`${prefix}${field[0].toUpperCase()}${field.slice(1)}`];
      if (v && look) { setLookField(look, field, v); S.fieldErrors = []; return render(); }
    }
  }
  if ('make' in d) {
    const look = checkLook(lookFrom(c.look, 'cfg'));
    if (!look.ok) { S.fieldErrors = lookErrors(look.errors); return render(); }
    if (imageMissing('cfg', look.value)) { S.fieldErrors = [NO_IMAGE]; return render(); }
    if (c.mode === 'source') {
      const s = checkSourceSeed(c.src.kind, c.src.seed);
      const title = checkTitle(c.src.title);
      const errs = [...(title.ok ? [] : ['A title has 1-80 characters.']), ...(s.ok ? [] : seedErrorText(s.errors))];
      if (errs.length) { S.fieldErrors = errs; return render(); }
      const cost = sourcePrice();
      if (!confirm(`Make a worksheet from your material with ${plural(c.blocks.length, 'block')}? This uses ${plural(cost, 'credit')}.`)) return;
      return startMaking(look);
    }
    return startMaking(look);
  }

  // preview
  const w = current();
  if ('edittitle' in d) { S.editTitle = true; clear('w-title'); render(); return document.getElementById('w-title')?.focus(); }
  if ('canceltitle' in d) { S.editTitle = false; clear('w-title'); return render(); }
  if ('editlook' in d && w) {
    const blank = blankLook();
    S.editLook = { skin: w.skin, vault: w.vault === true, game: { ...blank.game, ...w.game } };
    clear('look-'); return render();
  }
  if ('cancellook' in d) { S.editLook = null; S.fieldErrors = []; delete S.rewardImg.look; return render(); }
  if ('savelook' in d && w) {
    const look = checkLook(lookFrom(S.editLook, 'look'));
    if (!look.ok) { S.fieldErrors = lookErrors(look.errors); return render(); }
    if (imageMissing('look', look.value, w)) { S.fieldErrors = [NO_IMAGE]; return render(); }
    return act('look', async () => {
      if (!(await saveRewardImage('look', w.id, look.value))) await fb.call('wsUpdateWorksheet', { worksheetId: w.id, look: look.value });
      S.editLook = null; clear('look-'); S.flash = 'Look saved.';
    });
  }
  if (d.swap && w) {
    const i = Number(d.swap);
    const cost = swapCost(w.swaps, price('regenerate'));
    const ask = cost ? `Swap block ${i + 1} for a new one? This uses ${plural(cost, 'credit')}.` : `Swap block ${i + 1} for a new one? This swap is free (${plural(freeSwapsLeft(w.swaps), 'free swap')} left on this worksheet).`;
    if (!confirm(ask)) return;
    S.report = null;
    return act('swap', async () => {
      const r = await fb.call('wsSwapBlock', { worksheetId: w.id, index: i, swaps: w.swaps ?? 0 }, { timeout: GEN_TIMEOUT });
      if (r.key) versions.set(`${r.key}/${r.version}`, r.block);
      S.flash = `Block ${i + 1} is new.${r.cost ? ` It used ${plural(r.cost, 'credit')}.` : ''}`;
    });
  }
  // sharing (SPEC 8.1)
  if ('homework' in d) { S.homework = true; render(); return document.getElementById('ed-days')?.focus(); }
  if ('cancelhomework' in d) { S.homework = false; clear('ed-days'); return render(); }
  if (d.share && w) {
    const mode = d.share;
    const days = Number(val('ed-days', HOMEWORK_DAYS.default));
    if (mode === 'homework' && !(Number.isInteger(days) && days >= HOMEWORK_DAYS.min && days <= HOMEWORK_DAYS.max)) {
      S.error = `Homework is open for ${HOMEWORK_DAYS.min}-${HOMEWORK_DAYS.max} days.`; return render();
    }
    if (!S.editions.length && !confirm(`${mode === 'homework' ? 'Give this worksheet as homework' : 'Open a room for this worksheet'}? After this, the blocks of this worksheet cannot be swapped.`)) return;
    const agents = mode === 'room' ? agentsSettings(w) : null;
    if (agents && !agents.missions.length && !confirm('No mission is chosen. Play Agents mode with blocks and accusations only?')) return;
    return act('share', async () => {
      const r = await fb.call('wsCreateEdition', { worksheetId: w.id, label: val('ed-label', ''), mode, ...(mode === 'homework' ? { days } : {}), ...(agents ? { agents } : {}) }, { timeout: 150e3 });
      clear('ed-label'); clear('ed-days'); S.homework = false;
      // A game room goes straight to the game screen: the code, the QR code and the names for the board.
      if (agents) { clear('ed-agents'); go(gameHash(r.editionId)); return; }
      S.flash = `${mode === 'homework' ? 'The homework is set' : 'The room is open'}. Code: ${r.code}.`;
      S.qr = mode === 'room' ? r.code : null; // a room is for the board: show the code large at once
    });
  }
  // the game screen (SPEC 8.6)
  if ('gamestart' in d && S.game) return act('game', async () => { await fb.call('wsAgentControl', { editionId: S.game.id, action: 'start' }); });
  if ('gameend' in d && S.game) {
    if (!confirm('End the game now? The team boards are scored, and everyone sees the teams.')) return;
    return act('game', async () => { await fb.call('wsAgentControl', { editionId: S.game.id, action: 'end' }); });
  }
  // results
  const ed = S.edition;
  if ('csv' in d && ed) return downloadCsv();
  if ('editlabel' in d && ed) { S.editLabel = true; clear('e-label'); render(); return document.getElementById('e-label')?.focus(); }
  if ('cancellabel' in d) { S.editLabel = false; clear('e-label'); return render(); }
  if (d.close && ed) {
    if (!confirm(`Close this ${d.close}? Students cannot start or send answers any more, and it does not open again.`)) return;
    return act('status', async () => { await fb.call('wsUpdateEdition', { editionId: ed.id, status: 'closed' }); S.flash = `The ${d.close} is closed.`; });
  }
  // mistake analysis and follow-up (SPEC 8.4, 8.5)
  if ('analyse' in d && ed) {
    const cost = price('analysis');
    if (!confirm(`Analyse the mistakes of this ${isHomework(ed) ? 'homework' : 'room'}? This uses ${plural(cost, 'credit')}.`)) return;
    return act('analyse', async () => {
      try {
        const r = await fb.call('wsAnalyze', { editionId: ed.id }, { timeout: GEN_TIMEOUT });
        S.aid = r.analysisId; S.fu = null;
        S.flash = `The analysis is ready. It used ${plural(r.cost, 'credit')}.`;
      } catch (err) {
        if (err.reason === 'generation-failed') err.reason = 'analysis-failed';
        throw err;
      }
    });
  }
  if (d.aid) { S.aid = d.aid; S.fu = null; return render(); }
  if ('openfu' in d && ed) {
    const a = S.analyses.find((x) => x.id === S.aid);
    if (!a) return;
    // The follow-up of a mixed sheet is mixed (SPEC 5.6): its blocks keep their kind.
    const mixed = S.sheets.find((x) => x.id === ed.worksheetId)?.kind === 'mixed';
    const start = editionBlocks(ed);
    S.fu = { analysisId: a.id, mixed, patterns: a.patterns.map(() => true), blocks: (mixed ? slotsOfBlocks(start) : typesOf(start)).slice(0, SHEET_BLOCKS[1]) };
    return render();
  }
  if ('cancelfu' in d) { S.fu = null; return render(); }
  if ('makefu' in d && ed && S.fu) {
    const f = S.fu;
    const patterns = f.patterns.map((on, i) => (on ? i : -1)).filter((i) => i >= 0);
    const cost = price('follow-up');
    if (!confirm(`Make a follow-up worksheet with ${plural(f.blocks.length, 'block')}? This uses ${plural(cost, 'credit')}.`)) return;
    return act('followup', async () => {
      const r = await fb.call('wsFollowUp', { editionId: ed.id, analysisId: f.analysisId, patterns, blocks: f.blocks }, { timeout: GEN_TIMEOUT });
      S.fu = null;
      go(sheetHash(r.worksheetId)); // the new sheet's page says it is a follow-up and what it practises
    });
  }
  if (d.delrow && ed) {
    if (!confirm(`Delete the row of “${d.nick}” with all their tries? This cannot be undone.`)) return;
    return act('delrow', async () => { await fb.call('wsDeleteAttempt', { editionId: ed.id, deviceUid: d.delrow }); S.flash = 'The row is deleted.'; });
  }
  if (d.report) { const i = Number(d.report); S.report = S.report?.index === i ? null : { index: i, sent: false }; return render(); }
  if ('closereport' in d) { S.report = null; return render(); }
  if ('delete' in d && w) {
    if (!confirm(`Delete “${w.title}”? This cannot be undone.`)) return;
    subs.sheet?.(); subs.sheet = null; // the deleted sheet must not read as "not available"
    return act('delete', async () => {
      try { await fb.call('wsDeleteWorksheet', { worksheetId: w.id }); } catch (err) { const id = w.id; S.sid = null; openSheet(id); throw err; }
      closeSheet(); S.view = 'sheets'; setHash(); S.flash = 'The worksheet is deleted.';
    });
  }
});

// The teacher's material (SPEC 5.5): chosen, dropped or pasted files.
const takeFiles = (list) => {
  const files = [...(list ?? [])].filter((f) => f && f.size);
  if (!files.length || S.busy || S.view !== 'new' || S.cfg.mode !== 'source' || S.cfg.src) return false;
  act('files', () => addFiles(files));
  return true;
};
document.addEventListener('paste', (e) => { if (takeFiles(e.clipboardData?.files)) e.preventDefault(); });
$app.addEventListener('dragover', (e) => { if (e.target.closest?.('[data-drop]')) { e.preventDefault(); e.target.closest('[data-drop]').classList.add('drop--over'); } });
$app.addEventListener('dragleave', (e) => { e.target.closest?.('[data-drop]')?.classList.remove('drop--over'); });
$app.addEventListener('drop', (e) => { if (e.target.closest?.('[data-drop]')) { e.preventDefault(); takeFiles(e.dataTransfer?.files); } });

$app.addEventListener('change', (e) => {
  if (e.target.dataset?.k === 'ed-agents') { render(); return; } // the Agents mode settings open or close
  if ('srcfile' in (e.target.dataset ?? {})) { takeFiles(e.target.files); e.target.value = ''; return; }
  // The reward picture: made WebP here at once, uploaded when the worksheet is made or the look is saved.
  const rf = e.target.dataset?.rewardfile;
  if (rf && e.target.files?.[0] && !S.busy) {
    const file = e.target.files[0];
    const old = S.rewardImg[rf];
    if (old?.url) URL.revokeObjectURL(old.url);
    S.rewardImg[rf] = { busy: true };
    render();
    toWebp(file).then((blob) => { S.rewardImg[rf] = { blob, url: URL.createObjectURL(blob) }; })
      .catch((err) => { S.rewardImg[rf] = { error: IMAGE_ERRORS[err.reason] ?? IMAGE_ERRORS['bad-image'] }; })
      .finally(() => { S.fieldErrors = []; render(); });
    return;
  }
  // A game option or the vault (checkboxes): the streak shows its goal and reward fields when switched on.
  const fp = e.target.dataset?.fupat;
  if (fp !== undefined && S.fu && !S.busy) { S.fu.patterns[Number(fp)] = e.target.checked; render(); return; }
  const opt = e.target.dataset?.opt;
  if (!opt || S.busy) return;
  const [prefix, id] = opt.split(':');
  const look = prefix === 'cfg' ? S.cfg.look : S.editLook;
  if (!look) return;
  if (id === 'vault') look.vault = e.target.checked;
  else look.game = { ...look.game, [id]: e.target.checked };
  S.fieldErrors = [];
  render();
});

$app.addEventListener('input', (e) => {
  // An edit of the reading (SPEC 5.5): kept in the state; it is checked when the worksheet is made.
  if (e.target.dataset?.src) { setSourceField(e.target.dataset.src, e.target.value); return; }
  // The topic list narrows as the teacher types (SPEC 3 step 3); an earlier suggestion no longer applies.
  if (e.target.dataset?.k === 'topic') { S.cfg.match = null; S.cfg.exclude = []; render(); }
  if (e.target.dataset?.k === 'ctxtopic') { S.cfg.ctxMatch = null; S.cfg.ctxExclude = []; render(); }
  // The search of My worksheets filters as the teacher types (SPEC 3.1).
  if (e.target.dataset?.k === 'sheet-q') render();
});

$app.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target;
  if (S.view === 'admin' && S.isAdmin && adminView.onSubmit(f)) return;
  if (S.busy) return;
  const w = current();
  if ('titleform' in f.dataset && w) {
    const tt = checkTitle(val('w-title', w.title));
    if (!tt.ok) { S.error = 'A title has 1-80 characters.'; return render(); }
    return act('title', async () => { await fb.call('wsUpdateWorksheet', { worksheetId: w.id, title: tt.value }); S.editTitle = false; clear('w-title'); });
  }
  if ('shareform' in f.dataset) return; // the buttons decide: a room or homework
  const ed = S.edition;
  if ('labelform' in f.dataset && ed) {
    return act('label', async () => { await fb.call('wsUpdateEdition', { editionId: ed.id, label: val('e-label', ed.label ?? '') }); S.editLabel = false; clear('e-label'); });
  }
  if (f.dataset.reportform !== undefined && w) {
    const i = Number(f.dataset.reportform);
    const b = w.blocks[i];
    return act('report', async () => {
      await fb.call('wsReport', { key: b.key, version: b.version, note: val(`rep-${i}`, '') });
      S.report = { index: i, sent: true }; clear(`rep-${i}`);
    });
  }
});

// ---- start ------------------------------------------------------------------------------------------------
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.qr) { S.qr = null; render(); } });
// QR codes (SPEC 3 step 7): qrcode-generator from jsDelivr, as in Hubbaloo. Subresource integrity: the browser
// runs the file only if it is exactly this version (Hub security audit A-8).
{
  const qs = document.createElement('script');
  qs.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
  qs.integrity = 'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k';
  qs.crossOrigin = 'anonymous';
  qs.onload = () => render();
  document.head.appendChild(qs);
}
// Rooms and homework close by time: the lists and badges follow without a reload.
setInterval(() => { if (user && !S.busy && (S.view === 'sheet' || S.view === 'results' || S.view === 'rooms')) render(); }, 60e3);
render();
onAuthStateChanged(fb.auth, async (u) => {
  let next = u && !u.isAnonymous ? u : null;
  if (!next && ssoPending && await ssoPending) return;
  // The consent step (Hub modal) before the teacher UI; refused or signed out: the signed-out view.
  if (next && (!(await passes(next)) || fb.auth.currentUser?.uid !== next.uid)) {
    // refused: the modal signs out (the next call shows the view); another account: its own call goes on
    if (fb.auth.currentUser) return;
    next = null;
  }
  if (next && user?.uid === next.uid) return; // the same account again (a parallel call already set it up)
  user = next;
  subs.account.forEach((x) => x()); subs.account = [];
  closeSheet(); closeEdition();
  if (!user) {
    unmountMenu();
    S.view = 'sheets'; render();
    if (!autoOpened && !authModal.isOpen) { autoOpened = true; openAuth('signin'); }
    return;
  }
  S.sheetsLoaded = false;
  S.avatar = null;
  mountMenu();
  watchAccount();
  applyRoute(parseRoute());
});
