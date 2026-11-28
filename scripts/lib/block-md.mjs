// One block as Markdown with its key, for the owner's reviews (samples:review, generate:review).
import { checkBlock, BLOCK_TYPES } from '../../engines/blocks/index.js';
import { errorSpan, fixSentence } from '../../engines/blocks/error-hunt.js';

export const keyOf = (b, i) => {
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

/** Lines for one block: a heading (with a CHECK FAILED mark), the instruction, text, bank, example, items. */
export function blockLines(b, heading) {
  const r = checkBlock(b);
  const out = [`${heading} ${BLOCK_TYPES[b.type]?.label ?? b.type} (\`${b.type}\`)${r.ok ? '' : ' – **CHECK FAILED**'}`, ''];
  if (!r.ok) out.push(...r.errors.map((e) => `- ⚠ ${e.path}: ${e.message}`), '');
  out.push(`*${b.instruction}*`, '');
  if (b.text) out.push(...b.text.split('\n').map((l) => `> ${l}`), '');
  if (b.bank) out.push(`Box: ${b.bank.join(', ')}`, '');
  if (b.example) out.push(`- Example: ${keyOf(b, b.example)}`);
  for (const i of b.items) out.push(`- (${i.id}) ${keyOf(b, i)}`);
  out.push('');
  return out;
}
