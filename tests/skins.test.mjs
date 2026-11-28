// The sheet skins (SPEC 11.2): every skin file sets the same --sk-* variables, and the text and control
// colours meet WCAG AA (4.5:1 for text, 3:1 for icons, gap lines and the focus ring).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIN_DIR = join(root, 'public/css/skins');
const tokens = Object.fromEntries([...readFileSync(join(root, 'public/css/hub/tokens.css'), 'utf8').matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

/** The --sk-* variables of a skin file, var(--hub-token) resolved. */
function skinVars(file) {
  const css = readFileSync(join(SKIN_DIR, file), 'utf8');
  const out = {};
  for (const m of css.matchAll(/(--(?:sk|sheep)-[a-z0-9-]+):\s*([^;]+);/g)) {
    let v = m[2].trim();
    const ref = v.match(/^var\((--[a-z0-9-]+)/);
    if (ref && tokens[ref[1]]) v = tokens[ref[1]];
    out[m[1]] = v;
  }
  return out;
}

const lum = (hex) => {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const TEXT = [
  ['text', 'surface'], ['muted', 'surface'], ['text', 'choice-bg'], ['text', 'gap-bg'], ['muted', 'gap-bg'],
  ['head-ink', 'head-bg'], ['head-muted', 'head-bg'], ['number-ink', 'number-bg'], ['primary-ink', 'primary'],
  ['selected-ink', 'selected-bg'], ['active-ink', 'active'], ['accent-ink', 'accent'], ['example-ink', 'example-bg'],
  ['ok-ink', 'ok-bg'], ['bad-ink', 'bad-bg'], ['ok-ink', 'surface'], ['text', 'bg'],
];
const UI = [['focus', 'surface'], ['gap-line', 'gap-bg'], ['ok', 'surface'], ['bad', 'surface'], ['ok', 'gap-bg']];

const files = readdirSync(SKIN_DIR).filter((f) => f.endsWith('.css'));

test('every skin the teacher can choose has its file, linked on the student and teacher pages', async () => {
  const { SKIN_IDS } = await import('../engines/worksheet.js');
  for (const id of SKIN_IDS) {
    assert.ok(files.includes(`${id}.css`), id);
    for (const page of ['student.html', 'teacher.html']) assert.match(readFileSync(join(root, 'public', page), 'utf8'), new RegExp(`/css/skins/${id}\\.css`), `${page}: ${id}`);
  }
});

test('every skin sets the same variables as the hub skin', () => {
  const need = Object.keys(skinVars('hub.css')).filter((k) => k.startsWith('--sk-'));
  assert.ok(files.length >= 5, files.join(', '));
  for (const f of files) {
    const v = skinVars(f);
    const missing = need.filter((k) => !(k in v));
    assert.deepEqual(missing, [], f);
    assert.match(readFileSync(join(SKIN_DIR, f), 'utf8'), new RegExp(`\\[data-skin="${f.replace('.css', '')}"\\]`), f);
  }
});

test('every skin meets WCAG AA for text and controls', () => {
  const bad = [];
  for (const f of files) {
    const v = skinVars(f);
    const hex = (k) => v[`--sk-${k}`];
    for (const [fg, bg] of TEXT) {
      if (!/^#[0-9a-f]{6}$/i.test(hex(fg) ?? '') || !/^#[0-9a-f]{6}$/i.test(hex(bg) ?? '')) { bad.push(`${f}: ${fg}/${bg} not a #rrggbb colour`); continue; }
      const c = contrast(hex(fg), hex(bg));
      if (c < 4.5) bad.push(`${f}: ${fg} on ${bg} ${c.toFixed(2)}`);
    }
    for (const [fg, bg] of UI) {
      const c = contrast(hex(fg), hex(bg));
      if (c < 3) bad.push(`${f}: ${fg} on ${bg} ${c.toFixed(2)} (UI)`);
    }
  }
  assert.deepEqual(bad, []);
});
