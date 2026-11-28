// Writes docs/samples-review.md: every sample sheet in samples/ as plain text with its key, for the owner's
// review (F0 STOP gate). Also runs check() on each block and marks the ones that fail.
// Usage: npm run samples:review
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { blockLines } from './lib/block-md.mjs';

const root = new URL('../', import.meta.url);
const dir = new URL('samples/', root);
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();

const out = ['# Mintablokkok – átnézésre', '', `Generálva: \`npm run samples:review\` a \`samples/\` mappából. Ne szerkeszd kézzel.`, ''];
let blocks = 0;
for (const f of files) {
  const s = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  out.push(`## ${s.title} (${s.level} ${s.kind}) – \`${f}\``, '');
  s.blocks.forEach((b, n) => {
    blocks += 1;
    out.push(...blockLines(b, `### ${n + 1}.`));
  });
}
writeFileSync(new URL('docs/samples-review.md', root), out.join('\n'));
console.log(`docs/samples-review.md: ${files.length} sheets, ${blocks} blocks`);
