// Dependency-free local server. Serves public/ as the site root and engines/ at /engines/
// (the browser imports the same block modules the functions use), and samples/ for the dev preview.
// /w/<code> serves student.html (the student link, SPEC 8.1).
// Usage: node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] || process.env.PORT || 5177);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function resolvePath(urlPath) {
  // engines/ and (dev only, not in dist/) samples/ come from the repo root; everything else from public/.
  const base = /^\/(engines|samples)\//.test(urlPath) ? root : join(root, 'public');
  const full = normalize(join(base, decodeURIComponent(urlPath)));
  if (!full.startsWith(base + sep) && full !== base) return null; // no path traversal
  return full;
}

createServer(async (req, res) => {
  let urlPath = new URL(req.url, 'http://localhost').pathname;
  // Student links (SPEC 8.1), as public/_redirects does on Cloudflare Pages.
  if (urlPath === '/w' || urlPath.startsWith('/w/')) urlPath = '/student.html';
  let file = resolvePath(urlPath);
  try {
    if (!file) throw new Error('forbidden');
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}).listen(port, () => console.log(`Worksheep dev server: http://localhost:${port}`));
