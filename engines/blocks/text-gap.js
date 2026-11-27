// text-gap – a running text with 10 numbered gaps {1} … {10}, filled from a word bank (SPEC 4.1).
// The bank holds every answer once plus 0–2 distractors; the renderer shows it in alphabetical order.
// Answers: { [itemId]: chosen bank word }. Checked by exact match.
import { blockSchema, obj, str, arr, runCheck, checkIds, checkTextGaps, checkUnique, normalize, result } from './common.js';

export const TYPE = 'text-gap';
export const LIMITS = Object.freeze({ items: [10, 10], distractors: [0, 2], text: 1500 });

const ITEM = obj({
  id: str(2, 'The gap number as text: "1" … "10" (the example is "0").'),
  answer: str(40, 'The bank word that fills this gap.'),
});

export const SCHEMA = blockSchema(TYPE, {
  item: ITEM,
  minItems: LIMITS.items[0],
  maxItems: LIMITS.items[1],
  extra: {
    text: str(LIMITS.text, 'A short connected text; every gap is written {n}, numbered in order.'),
    bank: arr(str(40), LIMITS.items[0] + LIMITS.distractors[0], LIMITS.items[1] + LIMITS.distractors[1],
      'Every answer once, plus up to 2 words that fit no gap.'),
  },
});

function meaning(block, errors) {
  checkIds(block, errors);
  checkTextGaps(block, errors);
  checkUnique(block.bank, 'bank', errors, 'bank word');
  checkUnique(block.items.map((i) => i.answer), 'items.answer', errors, 'answer');
  const bank = new Set(block.bank);
  block.items.forEach((item, i) => {
    if (!bank.has(item.answer)) errors.push({ path: `items[${i}].answer`, message: 'not in the bank' });
  });
  if (block.example && block.bank.some((w) => normalize(w) === normalize(block.example.answer))) {
    errors.push({ path: 'example.answer', message: 'the example is already filled in, keep its answer out of the bank' });
  }
}

export const check = (block) => runCheck(SCHEMA, meaning, block);

export function score(block, answers = {}) {
  return result(block.items.map((item) => ({ id: item.id, correct: answers[item.id] === item.answer })));
}
