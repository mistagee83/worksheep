// The admin's checks with no Firebase (SPEC 12): sample blocks, topic edits and merges, and the pool overview
// from the daily wsStats counters. The functions (functions/admin.js) and the admin view use the same code.
import { checkBlock, TYPE_IDS } from './blocks/index.js';
import { LEVELS, KINDS } from './blocks/common.js';
import { topicKey } from './topics.js';

export const NAME_MAX = 80;
export const ALIASES_MAX = 20;
const clean = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');

/**
 * A sample block (SPEC 6.1): one of the 7 types, with level and kind, that passes its type's check().
 * Returns { ok, errors, value } (value: the block with its topicId kept as it is).
 */
export function checkSample(block) {
  const errors = [];
  if (!block || typeof block !== 'object' || Array.isArray(block)) return { ok: false, errors: ['not a block object'], value: null };
  if (!TYPE_IDS.includes(block.type)) errors.push(`type: not one of ${TYPE_IDS.join(', ')}`);
  if (!LEVELS.includes(block.level)) errors.push(`level: not one of ${LEVELS.join(', ')}`);
  if (!KINDS.includes(block.kind)) errors.push(`kind: not one of ${KINDS.join(', ')}`);
  if (!errors.length) {
    const r = checkBlock(block);
    if (!r.ok) errors.push(...r.errors.map((e) => `${e.path}: ${e.message}`));
  }
  return { ok: !errors.length, errors, value: errors.length ? null : block };
}

/** Sample blocks from pasted JSON: a block, a list of blocks, or a sheet { blocks: [] }. Throws on bad JSON. */
export function samplesFromJson(text) {
  const data = JSON.parse(text);
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.blocks)) return data.blocks.map((b) => ({ level: data.level, kind: data.kind, topicId: data.topicId, ...b }));
  return [data];
}

/** A short label of a block for lists: "B1 grammar mcq · Choose the correct…". */
export const sampleLabel = (b) => `${b.level} ${b.kind} ${b.type} · ${String(b.instruction ?? '').slice(0, 60)}`;

/**
 * A topic edit (SPEC 12): name 2-80 characters, at most 20 aliases, levels from A1-C1 (at least one). No name
 * or alias may be the name or alias of another live topic of the same kind (`others`: approved and private
 * topics, without this one). Returns { ok, errors, value: { name, aliases, levels } }.
 */
export function checkTopicEdit(input, others = []) {
  const errors = [];
  const name = clean(input?.name);
  if (name.length < 2 || name.length > NAME_MAX) errors.push(`name: 2-${NAME_MAX} characters`);
  const seen = new Set([topicKey(name)]);
  const aliases = [];
  for (const a of Array.isArray(input?.aliases) ? input.aliases : []) {
    const x = clean(a);
    const k = topicKey(x);
    if (!x || !k || seen.has(k)) continue;
    if (x.length > NAME_MAX) { errors.push(`aliases: "${x.slice(0, 20)}…" is longer than ${NAME_MAX}`); continue; }
    seen.add(k);
    aliases.push(x);
  }
  if (aliases.length > ALIASES_MAX) errors.push(`aliases: at most ${ALIASES_MAX}`);
  const levels = LEVELS.filter((l) => (input?.levels ?? []).includes(l));
  if (!levels.length) errors.push('levels: at least one');
  const taken = new Map();
  for (const t of others) for (const n of [t.name, ...(t.aliases ?? [])]) taken.set(topicKey(n), t);
  for (const k of seen) if (k && taken.has(k)) errors.push(`name or alias "${k}" belongs to ${taken.get(k).name} (${taken.get(k).id})`);
  return { ok: !errors.length, errors, value: { name, aliases, levels } };
}

/**
 * The target's aliases after merging `source` into it (SPEC 12): the source's name and aliases join the
 * target's aliases, without repeats and without the target's own name.
 */
export function mergedAliases(target, source) {
  const seen = new Set([topicKey(target.name)]);
  const out = [];
  for (const a of [...(target.aliases ?? []), source.name, ...(source.aliases ?? [])]) {
    const k = topicKey(a);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(clean(a));
  }
  return out;
}

const COUNTERS = ['sheets', 'blocksServed', 'blocksGenerated', 'swaps', 'analyses', 'followUps'];

/**
 * The pool overview (SPEC 12) from daily wsStats documents [{ id: 'YYYY-MM-DD', ...counters }]: the days
 * newest first with the pool share, and the totals. The pool share is the app's key number: the blocks served
 * from the pool over all blocks (sheets and swaps).
 */
export function overviewOf(days) {
  const share = (d) => {
    const all = (d.blocksServed ?? 0) + (d.blocksGenerated ?? 0);
    return all ? (d.blocksServed ?? 0) / all : null;
  };
  const rows = [...days].sort((a, b) => (a.id < b.id ? 1 : -1))
    .map((d) => ({ day: d.id, ...Object.fromEntries(COUNTERS.map((c) => [c, d[c] ?? 0])), share: share(d) }));
  const total = Object.fromEntries(COUNTERS.map((c) => [c, rows.reduce((s, r) => s + r[c], 0)]));
  return { rows, total: { ...total, share: share(total) } };
}

/** The reports of one version, grouped for the admin (SPEC 6.4, 12): [{ key, version, notes[], count }]. */
export function groupReports(reports) {
  const by = new Map();
  for (const r of reports) {
    const id = `${r.blockKey}__${r.version}`;
    if (!by.has(id)) by.set(id, { key: r.blockKey, version: r.version, count: 0, notes: [], last: 0 });
    const g = by.get(id);
    g.count += 1;
    if (r.note) g.notes.push(r.note);
    g.last = Math.max(g.last, Number(r.at) || 0);
  }
  return [...by.values()].sort((a, b) => b.count - a.count || b.last - a.last);
}
