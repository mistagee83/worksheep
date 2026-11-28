// Small DOM helpers for the sheet renderer: element builder, icons, seeded shuffle.

/** h('div.a.b', { attrs, on: { click } }, ...children) – children may be strings, nodes, arrays or null. */
export function h(tag, props = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'class') el.className += ` ${v}`;
    else if (k === 'text') el.textContent = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

// Tabler Icons (outline, MIT), the Hub's icon set; inline so the skin's colour reaches them.
const ICONS = {
  check: '<path d="M5 12l5 5l10 -10"/>',
  x: '<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>',
  refresh: '<path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4"/><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"/>',
  flame: '<path d="M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.621 -2.333 5.588c0 3.704 3.134 6.706 7 6.706s7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235"/>',
  bulb: '<path d="M3 12h1m8 -9v1m8 8h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7"/><path d="M9 16a5 5 0 1 1 6 0a3.5 3.5 0 0 0 -1 3a2 2 0 0 1 -4 0a3.5 3.5 0 0 0 -1 -3"/><path d="M9.7 17l4.6 0"/>',
  trophy: '<path d="M8 21l8 0"/><path d="M12 17l0 4"/><path d="M7 4l10 0"/><path d="M17 4v8a5 5 0 0 1 -10 0v-8"/><path d="M5 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M19 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/>',
  book: '<path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6l0 13"/><path d="M12 6l0 13"/><path d="M21 6l0 13"/>',
  'arrow-left': '<path d="M5 12l14 0"/><path d="M5 12l6 6"/><path d="M5 12l6 -6"/>',
  gift: '<path d="M3 9a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1z"/><path d="M12 8l0 13"/><path d="M19 12v7a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0 -5a4.8 8 0 0 1 4.5 5a4.8 8 0 0 1 4.5 -5a2.5 2.5 0 0 1 0 5"/>',
  lock: '<path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z"/><path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0"/><path d="M8 11v-4a4 4 0 1 1 8 0v4"/>',
  eye: '<path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6"/>',
  external:'<path d="M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6"/><path d="M11 13l9 -9"/><path d="M15 4h5v5"/>',
};

/** "**bold** words" from the topic seed (SPEC 5.4) as text nodes and <strong>; never HTML. */
export function rich(text) {
  return String(text ?? '').split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? h('strong', {}, part) : part));
}

/** A dialog in the sheet (inherits the skin): opens modal, closes on its button, Esc or a tap outside. */
export function dialog(title, body, { label = 'Close', className = '' } = {}) {
  const close = h('button.dialog-close', { type: 'button' }, label);
  const d = h(`dialog.sheet-dialog${className ? `.${className}` : ''}`, { 'aria-labelledby': 'sheet-dialog-title' },
    h('div.dialog-inner', {}, h('h2.dialog-title', { id: 'sheet-dialog-title' }, title), body, h('div.dialog-foot', {}, close)));
  close.addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  return d;
}

export function icon(name, label) {
  const span = document.createElement('span');
  span.className = `ic ic-${name}`;
  if (label) { span.setAttribute('role', 'img'); span.setAttribute('aria-label', label); } else span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
  return span;
}

/** A deterministic shuffle (same seed, same order), so a reload keeps the order the student saw. */
export function shuffled(list, seed) {
  let s = 0;
  for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Splits a sentence at the ___ gap: [before, after]. */
export const splitGap = (prompt) => {
  const i = prompt.indexOf('___');
  return [prompt.slice(0, i), prompt.slice(i + 3)];
};

/** Splits a running text into paragraphs of text pieces and gap ids: [[ 'text', { gap: '1' }, … ], …]. */
export function textParts(text) {
  return text.split(/\n+/).map((para) => {
    const parts = [];
    let last = 0;
    for (const m of para.matchAll(/\{(\d{1,2})\}/g)) {
      if (m.index > last) parts.push(para.slice(last, m.index));
      parts.push({ gap: m[1] });
      last = m.index + m[0].length;
    }
    if (last < para.length) parts.push(para.slice(last));
    return parts;
  });
}

/** A text input for a typed answer: no autocorrect or capitalisation on phones. */
export function typedInput(label, onInput) {
  return h('input.gap-input', {
    type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
    enterkeyhint: 'next', 'aria-label': label, on: { input: onInput },
  });
}

/** error-hunt marking: the marked words { start, end } (end exclusive) after tapping word i, or null.
    A word next to the mark extends it (up to max words), an end of the mark is removed, any other word
    starts a new mark. */
export function nextSpan(span, i, max) {
  const inside = !!span && i >= span.start && i < span.end;
  if (!span) return { start: i, end: i + 1 };
  if (inside) {
    if (span.end - span.start === 1) return null;
    if (i === span.start) return { start: i + 1, end: span.end };
    if (i === span.end - 1) return { start: span.start, end: i };
    return { start: i, end: i + 1 };
  }
  const room = span.end - span.start < max;
  if (room && i === span.start - 1) return { start: i, end: span.end };
  if (room && i === span.end) return { start: span.start, end: i + 1 };
  return { start: i, end: i + 1 };
}
