// chips – highlight chips: a running text with numbered choice points {1} … {n}; at each one the student
// taps the right one of 2 options (SPEC 4.1). Answers: { [itemId]: chosen option }. Exact match.
import { blockSchema, obj, str, arr, runCheck, checkIds, checkTextGaps, checkUnique, withExample, result } from './common.js';

export const TYPE = 'chips';
export const LIMITS = Object.freeze({ items: [6, 10], text: 1500 });

const ITEM = obj({
  id: str(2, 'The choice number as text: "1", "2" … (the example is "0").'),
  options: arr(str(40), 2, 2, 'The two options in display order.'),
  answer: str(40, 'The correct option, copied exactly from options.'),
});

export const SCHEMA = blockSchema(TYPE, {
  item: ITEM,
  minItems: LIMITS.items[0],
  maxItems: LIMITS.items[1],
  extra: { text: str(LIMITS.text, 'A short connected text; every choice point is written {n}, numbered in order.') },
});

function meaning(block, errors) {
  checkIds(block, errors);
  checkTextGaps(block, errors);
  for (const [path, item] of withExample(block)) {
    checkUnique(item.options, `${path}.options`, errors, 'option');
    if (item.options.filter((o) => o === item.answer).length !== 1) {
      errors.push({ path: `${path}.answer`, message: 'must be exactly one of the options' });
    }
  }
}

export const check = (block) => runCheck(SCHEMA, meaning, block);

export function score(block, answers = {}) {
  return result(block.items.map((item) => ({ id: item.id, correct: answers[item.id] === item.answer })));
}
