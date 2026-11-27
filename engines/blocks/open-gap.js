// open-gap – short answer with no word given: an auxiliary, article, preposition or similar (SPEC 4.1).
// Answers: { [itemId]: typed text }. Checked against the accepted list (normalize()).
import { blockSchema, obj, str, runCheck, checkIds, checkOneGap, checkUnique, checkNoRepeats, withExample, accepted, matches, result } from './common.js';

export const TYPE = 'open-gap';
export const LIMITS = Object.freeze({ items: [5, 10] });

const ITEM = obj({
  id: str(16),
  prompt: str(200, 'One sentence with exactly one ___ gap; the missing part is one word or a fixed short form.'),
  accepted: accepted(),
});

export const SCHEMA = blockSchema(TYPE, { item: ITEM, minItems: LIMITS.items[0], maxItems: LIMITS.items[1] });

function meaning(block, errors) {
  checkIds(block, errors);
  for (const [path, item] of withExample(block)) {
    checkOneGap(item.prompt, `${path}.prompt`, errors);
    checkUnique(item.accepted, `${path}.accepted`, errors, 'answer');
  }
  checkNoRepeats(block.items.map((i) => i.prompt), 'items', errors);
}

export const check = (block) => runCheck(SCHEMA, meaning, block);

export function score(block, answers = {}) {
  return result(block.items.map((item) => ({ id: item.id, correct: matches(answers[item.id], item.accepted) })));
}
