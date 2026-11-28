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
};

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
