// The owner's sample blocks, the RAG source of every generation (SPEC 6.1). Until the admin page (F8) moves
// them into wsSamples, the functions read the samples/ sheets that sync-engines copies next to this file.
import { readdirSync, readFileSync } from 'node:fs';
import { sampleBlocks } from './engines/generate.js';

let blocks = null;
export function samples() {
  if (!blocks) {
    const dir = new URL('./samples/', import.meta.url);
    const sheets = readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
      .map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));
    blocks = sampleBlocks(sheets);
  }
  return blocks;
}
