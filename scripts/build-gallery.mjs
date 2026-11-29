// Pictures for the Hub product page (F8): the demo worksheet in a few looks, made with a headless Edge or
// Chrome from /dev/skins.html?clean=1 (no npm dependency). The dev server must run (npm run serve).
// Usage: node scripts/build-gallery.mjs [http://localhost:5177] → docs/gallery/*.png
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] ?? 'http://localhost:5177';
const browser = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe']
  .find((p) => existsSync(p));
if (!browser) { console.error('No Edge or Chrome found.'); process.exit(1); }
const out = join(root, 'docs/gallery');
mkdirSync(out, { recursive: true });
const SHOTS = [
  ['1-hub-grammar', 'skin=hub&kind=grammar', 1200, 900],
  ['2-notebook-vocab', 'skin=notebook&kind=vocab', 1200, 900],
  ['3-comic-grammar', 'skin=comic&kind=grammar', 1200, 900],
];
const PHONES = [['4-phones-night-meadow', 'a=night:grammar&b=meadow:vocab'], ['5-phones-arcade-hub', 'a=arcade:vocab&b=hub:grammar']];
for (const [name, q] of PHONES) {
  const file = join(out, `${name}.png`);
  execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=6000', '--window-size=1200,900', `--screenshot=${file}`, `${base}/dev/gallery.html?${q}`], { stdio: 'ignore' });
  console.log(file);
}
for (const [name, q, w, h] of SHOTS) {
  const file = join(out, `${name}.png`);
  execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=5000', `--window-size=${w},${h}`, `--screenshot=${file}`, `${base}/dev/skins.html?${q}&clean=1`], { stdio: 'ignore' });
  console.log(file);
}
