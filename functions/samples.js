// The owner's sample blocks, the RAG source of every generation (SPEC 6.1). They live in wsSamples (the admin
// imports, uploads, edits and switches them off, F8); while wsSamples has no active sample, the samples/
// sheets that sync-engines copies next to this file are used, so a fresh project still generates.
import { readdirSync, readFileSync } from 'node:fs';
import { fs } from './common.js';
import { sampleBlocks } from './engines/generate.js';

const CACHE_MS = 5 * 60e3;
let cache = null; // { at, blocks }

/** The built-in sample sheets (samples/*.json): [{ id, level, kind, blocks }]. */
export function readSampleFiles() {
  const dir = new URL('./samples/', import.meta.url);
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    .map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
}

/** The admin changed the samples: the next generation reads them again. */
export const dropSampleCache = () => { cache = null; };

/** The active sample blocks (wsSamples, read at most every 5 minutes), or the built-in ones. */
export async function samples() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.blocks;
  const active = (await fs().collection('wsSamples').where('active', '==', true).get()).docs.map((d) => d.get('block')).filter(Boolean);
  const blocks = active.length ? active : sampleBlocks(readSampleFiles());
  cache = { at: Date.now(), blocks };
  return blocks;
}
