// Small UI helpers of the teacher page (no framework; the Potluck pattern): escaping, the header, drafts that
// survive re-renders, focus keeping, dates, and the text of refusals from the ws* functions.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const t = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The board-green header: the Worksheep mark and name, "by Mr. Andrew's Hub", and the right side. */
export const header = (right = '') => `<header class="topbar theme-board">
  <a class="logo" href="/teacher.html"><img src="/img/brand/mark.svg" alt="" width="36" height="36"><span class="logo-name">Worksheep</span><span class="logo-by">by Mr. Andrew's Hub</span></a>
  <div class="topbar-right">${right}</div></header>`;

/**
 * Drafts: form fields keep their text across re-renders (live data re-renders the page while someone
 * types). An input with data-k="key" writes to D[key]; views read val(key, fallback).
 */
export function drafts(root) {
  const D = {};
  const keep = (e) => {
    const k = e.target.dataset?.k;
    if (!k) return;
    D[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  };
  root.addEventListener('input', keep);
  root.addEventListener('change', keep);
  return {
    D,
    val: (k, fallback = '') => (k in D ? D[k] : fallback),
    clear: (prefix) => { for (const k of Object.keys(D)) if (k.startsWith(prefix)) delete D[k]; },
  };
}

/** Re-render keeping the focused field, its caret and the scroll position. */
export function keepFocus(root, paint) {
  const a = document.activeElement;
  const key = a && root.contains(a) ? (a.id ? `#${CSS.escape(a.id)}` : a.dataset?.k ? `[data-k="${CSS.escape(a.dataset.k)}"]` : null) : null;
  const pos = key && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null;
  const scroll = window.scrollY;
  paint();
  if (key) {
    const el = root.querySelector(key);
    if (el) { el.focus({ preventScroll: true }); if (pos && el.setSelectionRange) try { el.setSelectionRange(...pos); } catch { /* not a text field */ } }
  }
  window.scrollTo(0, scroll);
}

const ms = (v) => (v?.toMillis ? v.toMillis() : typeof v === 'number' ? v : v instanceof Date ? v.getTime() : 0);
export const millis = ms;
export const fmtDate = (v) => (ms(v) ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ms(v))) : '');

/** Text for refusals (details.reason from the ws* functions). */
export const ERRORS = {
  'sign-in': 'Please sign in again.',
  'teacher-only': 'This page is for teachers. Sign in with your teacher account.',
  'bad-request': 'Something in the request is not right. Check your choices and try again.',
  'bad-title': 'A title has 1-80 characters.',
  'too-long': 'This text is too long.',
  'topic-unavailable': 'This topic is not available at this level. Choose another one.',
  'no-worksheet': 'This worksheet is not available.',
  'has-editions': 'This worksheet has been shared, so its blocks stay as they are.',
  'no-swap': 'This block cannot be swapped.',
  'no-edition': 'These results are not available.',
  'bad-label': 'A label has at most 60 characters.',
  'vault-failed': 'The link could not be made this time. Try again.',
  'no-code': 'The link could not be made this time. Try again.',
  busy: 'The worksheet changed in the meantime. Look at it again and retry.',
  'rate-limit': 'Too many tries in a short time. Wait an hour and try again.',
  'match-failed': 'The topic check did not work. Try again, or choose a topic from the list.',
  insufficient: 'Not enough credits. Get credits on your Hub account.',
  'no-price': 'This step is not available yet.',
  'hub-pass': 'The mistake analysis comes with the Hub pass.',
  'admin-only': 'This is for the admins of Mr. Andrew’s Hub.',
  'bad-sample': 'The sample does not pass the check.',
  'no-sample': 'This sample is not there any more.',
  'bad-topic': 'The topic is not right.',
  'no-topic': 'This topic is not there any more.',
  'not-private': 'Only a teacher’s own topic can be approved.',
  'not-live': 'Only an approved or a teacher’s own topic can be merged.',
  'bad-target': 'Merge into an approved topic of the same kind.',
  'no-version': 'This block version is not there any more.',
  'already-active': 'This version is in rotation already.',
  'bad-image': 'The reward picture is not right (a WebP of at most 2 MB). Choose it again.',
  'model-unavailable': 'The AI is not available right now. Your credit was not used. Try again later.',
  'generation-failed': 'The worksheet could not be made this time. Your credit was given back. Try again.',
  'too-few': 'The analysis needs at least 3 finished tries.',
  // Agents mode (SPEC 8.6)
  'too-few-agents': 'The game needs at least 6 students in the room.',
  started: 'The game has started already.',
  'no-game': 'This room has no game.',
  closed: 'This room is closed.',
  'no-mistakes': 'There is no wrong answer to analyse yet.',
  'no-analysis': 'This analysis is not available.',
  'analysis-failed': 'The analysis could not be made this time. Your credit was given back. Try again.',
  // A worksheet from the teacher's own material (SPEC 5.5)
  'source-hub-pass': 'A worksheet from your own material comes with the Hub pass.',
  'no-file': 'Add a screenshot, a photo or a PDF first.',
  'file-type': 'Use PNG, JPEG or WebP pictures, or a PDF.',
  'bad-picture': 'This picture could not be read. Try a PNG or JPEG.',
  'one-pdf': 'Add one PDF on its own, or up to 3 pictures.',
  'too-many-files': 'Add at most 3 pictures.',
  'too-large': 'The files are too large together. The limit is 8 MB.',
  'too-many-pages': 'The PDF has more than 4 pages. Save only the pages you need as a new PDF.',
  'not-a-lesson': 'This material does not look like an English lesson.',
  'read-failed': 'The material could not be read this time. Try again, or use a clearer picture.',
  'no-source': 'This material is not available any more. Read it again.',
  'bad-seed': 'Check the points or the words: something does not pass the check.',
  'source-failed': 'The worksheet could not be made this time. Your credits were given back. Try again.',
  network: 'No connection. Check the internet and try again.',
  timeout: 'This is taking too long. Look at My worksheets in a minute before you try again.',
};
export const errorText = (e) => ERRORS[e?.reason] ?? `Something went wrong. Try again. (${e?.code ?? 'unknown'})`;

// ---- illustrations (public/img/art/, made by the owner) ---------------------------------------------------
/**
 * The illustrations that are in public/img/art/ (WebP, made by `node scripts/build-art.mjs` from design/art/).
 * A name not listed here shows its stand-in, so a page never asks for a picture that is not there yet.
 */
export const ART = new Set([
  'agent', 'analysis', 'badge', 'closed', 'empty-results', 'empty-rooms', 'empty-sheets', 'how-1-build', 'how-2-share', 'how-3-results', 'hq', 'lookout', 'signal', 'team-blue', 'team-red', 'trail-cold', 'unmasked', 'win-blue', 'win-red', 'writing',
]);
/** An illustration, or the stand-in (the mascot) until the picture is there. Decorative unless alt is given. */
export function art(name, { alt = '', cls = '', size = 120, fallback = '/img/brand/mascot-default.svg' } = {}) {
  const src = ART.has(name) ? `/img/art/${name}.webp` : fallback;
  return `<img class="art${cls ? ` ${cls}` : ''}" src="${src}" alt="${esc(alt)}" width="${size}" height="${size}">`;
}
/** A team badge: the picture when it is there, else a round mark in the team colour. */
export const crest = (team, size = 64) => (ART.has(`team-${team}`)
  ? art(`team-${team}`, { cls: 'crest', size })
  : `<span class="crest crest--${team}" style="--crest:${size}px" aria-hidden="true"><img src="/img/brand/mark.svg" alt=""></span>`);


/** How to play: the same four lines on the projected lobby and on the phone (the owner's wording). */
export const HOW_TO_PLAY = Object.freeze([
  { art: 'agent', text: 'You are on a secret team.' },
  { art: 'badge', text: 'Get double points by completing exercises.' },
  { art: 'signal', text: 'Now and then you get a mission: give or spot a signal. Complete it to score more points for your team, but be careful, you might get exposed.' },
  { art: 'lookout', text: 'Try to identify your teammates and opponents for more points.' },
]);
export const howToPlay = (size = 56) => `<ol class="plain how-to-play">${HOW_TO_PLAY.map((h) => `<li>${art(h.art, { size })}<span>${esc(h.text)}</span></li>`).join('')}</ol>`;
