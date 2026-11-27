// The 7 block types (SPEC 4.1). Every module has the same surface: TYPE, LIMITS, SCHEMA (the object the
// model gets and the check validates against), check(block) -> { ok, errors }, score(block, answers)
// -> { points, max, items: [{ id, correct }] }. render(block, el, opts) is client-only (public/js/sheet/, F1).
import * as mcq from './mcq.js';
import * as wordForm from './word-form.js';
import * as openGap from './open-gap.js';
import * as match from './match.js';
import * as textGap from './text-gap.js';
import * as chips from './chips.js';
import * as errorHunt from './error-hunt.js';

export const BLOCK_TYPES = Object.freeze({
  mcq: { label: 'Multiple choice', module: mcq },
  'word-form': { label: 'Short answer with a given word', module: wordForm },
  'open-gap': { label: 'Short answer, no word given', module: openGap },
  match: { label: 'Matching', module: match },
  'text-gap': { label: 'Text with a word bank', module: textGap },
  chips: { label: 'Highlight chips', module: chips },
  'error-hunt': { label: 'Error hunt', module: errorHunt },
});

export const TYPE_IDS = Object.freeze(Object.keys(BLOCK_TYPES));

/** Schema + meaning check of any block. An unknown type is an error, not an exception. */
export function checkBlock(block) {
  const t = BLOCK_TYPES[block?.type];
  if (!t) return { ok: false, errors: [{ path: 'type', message: `not one of ${TYPE_IDS.join(', ')}` }] };
  return t.module.check(block);
}

/** Score of any block (the browser for instant feedback, the function for the stored result). */
export function scoreBlock(block, answers) {
  const t = BLOCK_TYPES[block?.type];
  if (!t) throw new Error(`unknown block type "${block?.type}"`);
  return t.module.score(block, answers);
}
