// Writes docs/samples-review.md: every sample sheet in samples/ as plain text with its key, for the owner's
// review (F0 STOP gate). Also runs check() on each block and marks the ones that fail.
// Usage: npm run samples:review
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { checkBlock, BLOCK_TYPES } from '../engines/blocks/index.js';
import { errorSpan, fixSentence } from '../engines/blocks/error-hunt.js';

const root = new URL('../', import.meta.url);
const dir = new URL('samples/', root);
const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const keyOf = (b, i) => {
  switch (b.type) {
    case 'mcq': return `${i.prompt}  [${i.options.join(' / ')}] → **${i.answer}**`;
    case 'word-form': return `${i.prompt}  (${i.base}) → **${i.accepted.join(' | ')}**`;
    case 'open-gap': return `${i.prompt} → **${i.accepted.join(' | ')}**`;
    case 'match': return `${i.left} ↔ ${i.right}`;
    case 'text-gap': return `{${i.id}} → **${i.answer}**`;
    case 'chips': return `{${i.id}} [${i.options.join(' / ')}] → **${i.answer}**`;
    case 'error-hunt': { const sp = errorSpan(i); return `${i.sentence} → *${i.wrong}* (word ${sp.start + 1}${sp.end - sp.start > 1 ? `–${sp.end}` : ''}) → **${i.accepted.join(' | ')}** (${fixSentence(i.sentence, sp.start, sp.end, i.accepted[0])})`; }
    default: return JSON.stringify(i);
  }
};

const out = ['# Mintablokkok – átnézésre', '', `Generálva: \`npm run samples:review\` a \`samples/\` mappából. Ne szerkeszd kézzel.`, ''];
let blocks = 0;
for (const f of files) {
  const s = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
  out.push(`## ${s.title} (${s.level} ${s.kind}) – \`${f}\``, '');
  s.blocks.forEach((b, n) => {
    blocks += 1;
    const r = checkBlock(b);
    out.push(`### ${n + 1}. ${BLOCK_TYPES[b.type]?.label ?? b.type} (\`${b.type}\`)${r.ok ? '' : ' – **CHECK FAILED**'}`, '');
    if (!r.ok) out.push(...r.errors.map((e) => `- ⚠ ${e.path}: ${e.message}`), '');
    out.push(`*${b.instruction}*`, '');
    if (b.text) out.push(...b.text.split('\n').map((l) => `> ${l}`), '');
    if (b.bank) out.push(`Box: ${b.bank.join(', ')}`, '');
    if (b.example) out.push(`- Example: ${keyOf(b, b.example)}`);
    for (const i of b.items) out.push(`- (${i.id}) ${keyOf(b, i)}`);
    out.push('');
  });
}
writeFileSync(new URL('docs/samples-review.md', root), out.join('\n'));
console.log(`docs/samples-review.md: ${files.length} sheets, ${blocks} blocks`);
