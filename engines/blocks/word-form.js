// word-form – short answer with a given word: the student writes the given word in the right form
// (grammar: go -> went; vocab: word formation, SUCCESS -> successful). SPEC 4.1.
// The renderer shows `base` next to the gap; the sentence itself does not contain it.
// Answers: { [itemId]: typed text }. Checked against the accepted list (normalize()).
import { blockSchema, obj, str, runCheck, checkIds, checkOneGap, checkUnique, checkNoRepeats, withExample, accepted, matches, normalize, result } from './common.js';

export const TYPE = 'word-form';
export const LIMITS = Object.freeze({ items: [5, 10] });

const ITEM = obj({
  id: str(16),
  prompt: str(200, 'One sentence with exactly one ___ gap; the given word is not written in the sentence.'),
  base: str(40, 'The given word the student changes, shown next to the gap.'),
  accepted: accepted(),
});

export const SCHEMA = blockSchema(TYPE, { item: ITEM, minItems: LIMITS.items[0], maxItems: LIMITS.items[1] });

function meaning(block, errors) {
  checkIds(block, errors);
  for (const [path, item] of withExample(block)) {
    checkOneGap(item.prompt, `${path}.prompt`, errors);
    checkUnique(item.accepted, `${path}.accepted`, errors, 'answer');
    if (normalize(item.prompt).includes(`(${normalize(item.base)})`)) {
      errors.push({ path: `${path}.prompt`, message: 'the given word goes in base, not in brackets in the sentence' });
    }
  }
  checkNoRepeats(block.items.map((i) => i.prompt), 'items', errors);
}

export const check = (block) => runCheck(SCHEMA, meaning, block);

export function score(block, answers = {}) {
  return result(block.items.map((item) => ({ id: item.id, correct: matches(answers[item.id], item.accepted) })));
}
