// The illustrations (public/img/art/*.webp) from the owner's generated pictures (design/art/<name>.jpeg or .png).
// A headless Edge/Chrome does the work on a canvas, so no image package is needed: the white background that
// touches the edges becomes transparent (scenes keep theirs), the picture is cropped to its content, padded,
// scaled and saved as WebP. Usage: node scripts/build-art.mjs [name ...]   (default: every picture in design/art)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'design', 'art');
const out = join(root, 'public', 'img', 'art');
const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
];
const browser = BROWSERS.find((b) => existsSync(b));
if (!browser) { console.error('No Edge or Chrome found.'); process.exit(1); }

// Scenes keep their background; the rest are cut out. Width of the output in pixels (height follows).
const SCENES = new Set(['hq', 'win-red', 'win-blue']);
const WIDTH = { hq: 1600, 'win-red': 1280, 'win-blue': 1280, 'how-1-build': 800, 'how-2-share': 800, 'how-3-results': 800 };
const SQUARE = 320;

const wanted = process.argv.slice(2);
const files = readdirSync(src).filter((f) => /\.(jpe?g|png)$/i.test(f)).filter((f) => !wanted.length || wanted.includes(f.replace(/\.\w+$/, '')));
if (!files.length) { console.error('No pictures in design/art.'); process.exit(1); }
mkdirSync(out, { recursive: true });

const jobs = files.map((f) => {
  const name = f.replace(/\.\w+$/, '');
  return { name, url: pathToFileURL(join(src, f)).href, scene: SCENES.has(name), width: WIDTH[name] ?? SQUARE, square: !WIDTH[name] };
});

// The page: for each picture, cut, crop, scale, encode; the results go into the DOM as data URLs.
const page = `<!doctype html><meta charset="utf-8"><body><script>
const jobs = ${JSON.stringify(jobs)};
const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
function cut(ctx, w, h) {
  // Flood fill from the edges over near-white pixels; a soft edge for the light pixels next to them.
  const d = ctx.getImageData(0, 0, w, h); const p = d.data;
  const light = (i) => p[i] > 228 && p[i + 1] > 228 && p[i + 2] > 228;
  const seen = new Uint8Array(w * h); const stack = [];
  for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
  while (stack.length) {
    const k = stack.pop();
    if (seen[k]) continue;
    const i = k * 4;
    if (!light(i)) continue;
    seen[k] = 1; p[i + 3] = 0;
    const x = k % w; const y = (k - x) / w;
    if (x > 0) stack.push(k - 1); if (x < w - 1) stack.push(k + 1);
    if (y > 0) stack.push(k - w); if (y < h - 1) stack.push(k + w);
  }
  for (let k = 0; k < w * h; k++) {
    if (seen[k]) continue;
    const x = k % w; const y = (k - x) / w;
    const near = (x > 0 && seen[k - 1]) || (x < w - 1 && seen[k + 1]) || (y > 0 && seen[k - w]) || (y < h - 1 && seen[k + w]);
    if (!near) continue;
    const i = k * 4; const v = Math.min(p[i], p[i + 1], p[i + 2]);
    if (v > 180) p[i + 3] = Math.round(255 * (255 - v) / 75);
  }
  ctx.putImageData(d, 0, 0);
  return d;
}
function box(d, w, h) {
  let x0 = w, y0 = h, x1 = 0, y1 = 0; const p = d.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < x0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function sceneBox(ctx, w, h) {
  // A scene may sit on a white band (letterbox): crop the rows and columns that are all near-white.
  const p = ctx.getImageData(0, 0, w, h).data;
  const white = (x, y) => { const i = (y * w + x) * 4; return p[i] > 236 && p[i + 1] > 236 && p[i + 2] > 236; };
  const row = (y) => { for (let x = 0; x < w; x += 4) if (!white(x, y)) return false; return true; };
  const col = (x) => { for (let y = 0; y < h; y += 4) if (!white(x, y)) return false; return true; };
  let y0 = 0, y1 = h - 1, x0 = 0, x1 = w - 1;
  while (y0 < y1 && row(y0)) y0++; while (y1 > y0 && row(y1)) y1--;
  while (x0 < x1 && col(x0)) x0++; while (x1 > x0 && col(x1)) x1--;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
(async () => {
  const res = {};
  for (const j of jobs) {
    try {
      const img = await load(j.url);
      const w = img.naturalWidth, h = img.naturalHeight;
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const b = j.scene ? sceneBox(ctx, w, h) : box(cut(ctx, w, h), w, h);
      let ow, oh, dx, dy, dw, dh;
      if (j.square) {
        const pad = Math.round(Math.max(b.w, b.h) * 0.04);
        const side = Math.max(b.w, b.h) + 2 * pad;
        ow = oh = j.width; const s = j.width / side;
        dw = b.w * s; dh = b.h * s; dx = (ow - dw) / 2; dy = (oh - dh) / 2;
      } else {
        const pad = j.scene ? 0 : Math.round(Math.max(b.w, b.h) * 0.03);
        ow = j.width; const s = j.width / (b.w + 2 * pad); oh = Math.round((b.h + 2 * pad) * s);
        dw = b.w * s; dh = b.h * s; dx = pad * s; dy = pad * s;
      }
      const o = Object.assign(document.createElement('canvas'), { width: ow, height: oh });
      const octx = o.getContext('2d');
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(c, b.x, b.y, b.w, b.h, dx, dy, dw, dh);
      res[j.name] = { data: o.toDataURL('image/webp', 0.88), w: ow, h: oh };
    } catch (e) { res[j.name] = { error: String(e) }; }
  }
  const pre = document.createElement('pre'); pre.id = 'out'; pre.textContent = JSON.stringify(res); document.body.append(pre);
})();
</script>`;

const tmp = join(tmpdir(), `ws-art-${process.pid}.html`);
writeFileSync(tmp, page);
let dom;
try {
  dom = execFileSync(browser, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--disable-web-security', '--virtual-time-budget=60000', '--dump-dom', pathToFileURL(tmp).href], { maxBuffer: 256 * 1024 * 1024, encoding: 'utf8' });
} finally { rmSync(tmp, { force: true }); }
const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
if (!m) { console.error('The browser gave no result.'); process.exit(1); }
const res = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
for (const [name, r] of Object.entries(res)) {
  if (r.error) { console.error(`${name}: ${r.error}`); continue; }
  const buf = Buffer.from(r.data.split(',')[1], 'base64');
  writeFileSync(join(out, `${name}.webp`), buf);
  console.log(`${name}.webp ${r.w}x${r.h} ${Math.round(buf.length / 1024)} KB`);
}
