// match – matching: each item is a pair (left, right); the renderer shuffles the right side (SPEC 4.1).
// Answers: { [itemId]: id of the item whose right side the student put next to this left side }.
import { blockSchema, obj, str, runCheck, checkIds, checkUnique, result } from './common.js';

export const TYPE = 'match';
export const LIMITS = Object.freeze({ items: [5, 8] });

const ITEM = obj({
  id: str(16),
  left: str(120, 'The first half: a word, phrase or sentence start.'),
  right: str(120, 'The half that belongs to it; no other left side may fit it.'),
});

export const SCHEMA = blockSchema(TYPE, { item: ITEM, minItems: LIMITS.items[0], maxItems: LIMITS.items[1] });

function meaning(block, errors) {
  checkIds(block, errors);
  const all = [...(block.example ? [block.example] : []), ...block.items];
  checkUnique(all.map((i) => i.left), 'items.left', errors, 'left side');
  checkUnique(all.map((i) => i.right), 'items.right', errors, 'right side');
}

export const check = (block) => runCheck(SCHEMA, meaning, block);

export function score(block, answers = {}) {
  return result(block.items.map((item) => ({ id: item.id, correct: answers[item.id] === item.id })));
}
