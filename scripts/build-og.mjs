// Renders the PNG brand images that need a raster (F8): the OG image (1200×630, /dev/og.html) and the
// apple-touch icon (180×180, /dev/icon.html with img/brand/icon.svg) with a headless Edge or Chrome already on this computer
// (no npm dependency). The dev server must run: npm run serve (port 5177, or pass the base URL).
// Usage: node scripts/build-og.mjs [http://localhost:5177]
import { execFileSync } from 'node:child_process';
import { existsSync, renameSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const base = process.argv[2] ?? 'http://localhost:5177';
const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];
const browser = BROWSERS.find((p) => existsSync(p));
if (!browser) { console.error('No Edge or Chrome found.'); process.exit(1); }

function shot(url, out, width, height) {
  const tmp = join(root, 'public/img/brand', `.tmp-${Date.now()}.png`);
  execFileSync(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=4000', `--window-size=${width},${height}`, `--screenshot=${tmp}`, url], { stdio: 'ignore' });
  renameSync(tmp, out);
  console.log(`${out}: ${statSync(out).size} bytes`);
}

shot(`${base}/dev/og.html`, join(root, 'public/img/brand/og-image.png'), 1200, 630);
shot(`${base}/dev/icon.html`, join(root, 'public/img/brand/apple-touch-icon.png'), 180, 180);
