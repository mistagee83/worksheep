// mcq – multiple choice: one sentence per item with a ___ gap, always 4 options, exactly one correct (SPEC 4.1).
// Answers: { [itemId]: chosen option text }. Checked by exact match.
import { blockSchema, obj, str, arr, runCheck, checkIds, checkOneGap, checkUnique, checkNoRepeats, withExample, result } from './common.js';

export const TYPE = 'mcq';
export const LIMITS = Object.freeze({ items: [5, 10], options: [4, 4] });

const ITEM = obj({
  id: str(16),
  prompt: str(200, 'One sentence with exactly one ___ gap.'),
  options: arr(str(60), LIMITS.options[0], LIMITS.options[1], 'Options in display order; the wrong ones are real learner mistakes.'),
  answer: str(60, 'The correct option, copied exactly from options.'),
});

export const SCHEMA = blockSchema(TYPE, { item: ITEM, minItems: LIMITS.items[0], maxItems: LIMITS.items[1] });

function meaning(block, errors) {
  checkIds(block, errors);
  for (const [path, item] of withExample(block)) {
    checkOneGap(item.prompt, `${path}.prompt`, errors);
    checkUnique(item.options, `${path}.options`, errors, 'option');
    if (item.options.filter((o) => o === item.answer).length !== 1) {
      errors.push({ path: `${path}.answer`, message: 'must be exactly one of the options' });
    }
  }
  checkNoRepeats(block.items.map((i) => i.prompt), 'items', errors);
}

export const check = (block) => runCheck(SCHEMA, meaning, block);

export function score(block, answers = {}) {
  return result(block.items.map((item) => ({ id: item.id, correct: answers[item.id] === item.answer })));
}
