// Builds the Worksheep mascot and logo SVGs (SPEC 11.3) into public/img/brand/ from one set of parts, so the
// head, the wool and the poses stay consistent. Redrawn from the owner's ChatGPT design
// (design/*.png, 2026-11-27): a front-facing chibi sheep, wool cap, droopy ears, ":3" smile, rosy cheeks.
// Two poses (standing, jumping for joy); the pencil and trophy poses were dropped (owner, 2026-11-27).
// The output is committed; rerun after changing a part:  node scripts/build-brand.mjs
// Colours are CSS variables with fallbacks (--sheep-wool, --sheep-face, --sheep-ink, --sheep-cheek,
// --sheep-accent, --sheep-eye), so an inline SVG takes a skin's colours and an <img> shows the defaults.
// The favicon and the app icon use fixed colours (no CSS reaches a favicon).
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = new URL('../public/img/brand/', import.meta.url);
const BASE = {
  wool: '#FDF5E8', face: '#F8C8B6', ink: '#17302A', cheek: '#F4978E', accent: '#F2C14E', eye: '#FFFFFF', tile: '#23423A',
};
const NAMES = ['wool', 'face', 'ink', 'cheek', 'accent', 'eye'];
const VARS = Object.fromEntries(NAMES.map((n) => [n, `var(--sheep-${n}, ${BASE[n]})`]));
const LINE = 1.7; // outline width, as in the design
const r1 = (n) => Math.round(n * 100) / 100;

/** Shapes drawn twice: a thick ink pass under a fill pass, so only the outer edge of the union shows. */
function outlined(shapes, fill, c, w = LINE) {
  return `<g fill="${c.ink}" stroke="${c.ink}" stroke-width="${w * 2}" stroke-linejoin="round" stroke-linecap="round">${shapes}</g>`
    + `<g fill="${fill}">${shapes}</g>`;
}
const circles = (list) => list.map(([x, y, r]) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`).join('');

/** Bumps around an ellipse plus a core: the body wool. */
function cloud(cx, cy, rx, ry, n, r) {
  const out = [[cx, cy - ry * 0.2, ry * 0.9], [cx - rx * 0.4, cy, ry * 0.95], [cx + rx * 0.4, cy, ry * 0.95]];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + Math.PI / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, r]);
  }
  return out;
}

// ---- head (face centre at 0,0) -------------------------------------------------------------------

const eye = (c, x, y) =>
  `<ellipse cx="${x}" cy="${y}" rx="3.1" ry="4.3" fill="${c.ink}"/><circle cx="${x + 0.9}" cy="${y - 1.5}" r="1.25" fill="${c.eye}"/>`;

const EYES = {
  open: (c) => eye(c, -11.5, -6.5) + eye(c, 11.5, -6.5),
  // Happy: closed, upturned arcs.
  happy: (c) => `<path d="M-15 -5.5 Q-11.5 -10.5 -8 -5.5 M8 -5.5 Q11.5 -10.5 15 -5.5" fill="none" stroke="${c.ink}" stroke-width="${LINE}" stroke-linecap="round"/>`,
};

function head(c, { eyes = 'open' } = {}) {
  const ears = outlined(
    `<ellipse cx="-25.5" cy="-3" rx="6" ry="11" transform="rotate(42 -25.5 -3)"/>`
    + `<ellipse cx="25.5" cy="-3" rx="6" ry="11" transform="rotate(-42 25.5 -3)"/>`, c.face, c);
  const face = outlined(`<ellipse cx="0" cy="0" rx="21.5" ry="16.5"/>`, c.face, c);
  const cap = outlined(circles([
    [0, -20, 9.5], [-15.5, -22.5, 6], [-8, -26, 6.5], [1, -27, 6.5], [10, -25.5, 6.5], [16, -21.5, 5.8],
    [-10, -16, 5.2], [0, -15.5, 5.5], [10, -16, 5.2], [-17.5, -16, 4.5], [17.5, -16, 4.5],
  ]), c.wool, c);
  const cheeks = `<circle cx="-15" cy="2.2" r="3.2" fill="${c.cheek}"/><circle cx="15" cy="2.2" r="3.2" fill="${c.cheek}"/>`;
  const nose = `<path d="M-2.1 -2.6 H2.1 L0 0 Z" fill="${c.ink}" stroke="${c.ink}" stroke-width="1" stroke-linejoin="round"/>`;
  const mouth = `<path d="M0 0 V1.3 M-6.2 1.2 Q-3.1 5 0 1.3 Q3.1 5 6.2 1.2" fill="none" stroke="${c.ink}" stroke-width="${LINE * 0.9}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return ears + face + cap + cheeks + EYES[eyes](c) + nose + mouth;
}

// ---- body, legs, arms, props (head centre at 0,0; body below) ----------------------------------

/** A leg from its top (x, y) with length and angle (degrees, 0 = straight down); the last part is the hoof. */
function leg(c, x, y, len = 20, angle = 0) {
  const w = 6.6;
  return `<g transform="translate(${x} ${y}) rotate(${angle})">`
    + `<rect x="${-w / 2}" y="0" width="${w}" height="${len}" rx="1.6" fill="${c.face}" stroke="${c.ink}" stroke-width="${LINE}"/>`
    + `<path d="M${-w / 2} ${len - 4.5} H${w / 2} V${len - 1.6} Q${w / 2} ${len} ${w / 2 - 1.6} ${len} H${-w / 2 + 1.6} Q${-w / 2} ${len} ${-w / 2} ${len - 1.6} Z" fill="${c.ink}"/></g>`;
}

const body = (c) => outlined(circles(cloud(0, 31, 24, 15, 14, 7.5)), c.wool, c);

const STAND = [[-18.5, 42], [-7, 43.5], [5, 43.5], [16.5, 42]];
const standing = (c) => STAND.map(([x, y]) => leg(c, x, y)).join('');

const POSES = {
  default: (c) => standing(c) + body(c) + head(c),
  happy: (c) => `<g transform="translate(0 -6)">`
    + leg(c, -16, 38, 18, 48) + leg(c, -7, 42, 18, 22) + leg(c, 6, 42, 18, -22) + leg(c, 15, 38, 18, -48)
    + body(c) + `<g transform="rotate(-4)">${head(c, { eyes: 'happy' })}</g></g>`,
};

// ---- files -------------------------------------------------------------------------------------------

function svg(viewBox, inner, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="${title}"><title>${title}</title>${inner}</svg>\n`;
}

/** The app icon / favicon: the head on a board-green tile, fixed colours. */
const tile = () => svg('0 0 100 100',
  `<rect width="100" height="100" rx="22" fill="${BASE.tile}"/><g transform="translate(50 56) scale(1.42)">${head(BASE)}</g>`, 'Worksheep');

mkdirSync(OUT, { recursive: true });
const files = {
  'mark.svg': svg('-35 -38 70 58', head(VARS), 'Worksheep'),
  'icon.svg': tile(),
  'favicon.svg': tile(),
  ...Object.fromEntries(Object.keys(POSES).map((p) => [`mascot-${p}.svg`, svg('-42 -44 84 110', POSES[p](VARS), `Worksheep mascot, ${p}`)])),
};
for (const [name, content] of Object.entries(files)) writeFileSync(new URL(name, OUT), content);
console.log(`public/img/brand/: ${Object.keys(files).join(', ')}`);
