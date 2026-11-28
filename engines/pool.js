// The pool decision (SPEC 5.1), a pure function: serve a stored version of a block key or generate a new
// one, and which active version retires when a key would go over the ceiling. The function
// (functions/generate.js) runs it before the model calls and again inside the saving transaction.

export const POOL = Object.freeze({
  /** Active versions per key at most. */
  max: 10,
  /** A teacher's first request for a key is served from the pool from this many active versions. */
  first: 10,
  /** A later request is served from this many active versions, if one of them is new to the teacher. */
  again: 5,
});

/**
 * One block request. `active`: ids of the key's active versions; `seen`: ids the teacher already got from
 * this key (any status). Returns { action: 'serve', version } or { action: 'generate' }.
 */
export function decide({ active, seen }, rnd = Math.random) {
  const got = new Set(seen);
  const unseen = active.filter((id) => !got.has(id));
  const min = got.size === 0 ? POOL.first : POOL.again;
  if (active.length >= min && unseen.length) return { action: 'serve', version: unseen[Math.floor(rnd() * unseen.length)] };
  return { action: 'generate' };
}

/**
 * The requests of one sheet for one key, in order (a sheet may hold the same type twice). A served version
 * counts as seen for the next one; a generated one makes the next request a later request.
 * Returns one decision per request.
 */
export function decideAll({ active, seen }, count, rnd = Math.random) {
  const s = [...seen];
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const d = decide({ active, seen: s }, rnd);
    out.push(d);
    s.push(d.action === 'serve' ? d.version : `new:${i}`);
  }
  return out;
}

/**
 * The versions that retire so that `adding` new ones keep the key at POOL.max active (SPEC 5.1 ceiling):
 * the most reported first (reports > 0), otherwise the oldest. `active`: [{ id, createdAt (ms), reports }].
 */
export function retirees(active, adding) {
  const over = active.length + adding - POOL.max;
  if (over <= 0) return [];
  return [...active]
    .sort((a, b) => (b.reports ?? 0) - (a.reports ?? 0) || a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1))
    .slice(0, over)
    .map((v) => v.id);
}
