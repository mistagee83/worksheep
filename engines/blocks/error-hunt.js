// error-hunt – each sentence has exactly one wrong word; the student taps it and types the correction
// (SPEC 4.1). The renderer splits the sentence with tokenize(), so the wrong word is a single token.
// Answers: { [itemId]: { index: tapped token index, text: typed correction } }.
// One point only when both the place and the correction are right.
import { blockSchema, obj, str, runCheck, checkIds, checkNoRepeats, checkUnique, withExample, accepted, matches, normalize, GAP, result } from './common.js';

export const TYPE = 'error-hunt';
export const LIMITS = Object.freeze({ items: [5, 8] });

const ITEM = obj({
  id: str(16),
  sentence: str(200, 'One sentence with exactly one wrong word and no other mistake.'),
  wrong: str(40, 'The wrong word exactly as it appears in the sentence (one word, no spaces).'),
  accepted: accepted('Every acceptable replacement for the wrong word; the first is shown in the key.'),
});

export const SCHEMA = blockSchema(TYPE, { item: ITEM, minItems: LIMITS.items[0], maxItems: LIMITS.items[1] });

// Punctuation at the edges of a token is not part of the word (inner apostrophes are: "hasn't").
const EDGE = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

/** Splits a sentence into tappable tokens: { index, text (as written), word (edge punctuation trimmed) }. */
export function tokenize(sentence) {
  return sentence.split(/\s+/).filter(Boolean).map((text, index) => ({ index, text, word: text.replace(EDGE, '') }));
}

/** The token index of the wrong word, or -1 when it is not exactly one token of the sentence. */
export function errorIndex(item) {
  const hits = tokenize(item.sentence).filter((t) => t.word === item.wrong);
  return hits.length === 1 ? hits[0].index : -1;
}

function meaning(block, errors) {
  checkIds(block, errors);
  for (const [path, item] of withExample(block)) {
    if (item.sentence.includes(GAP)) errors.push({ path: `${path}.sentence`, message: 'an error-hunt sentence has no gap' });
    if (/\s/.test(item.wrong)) errors.push({ path: `${path}.wrong`, message: 'must be one word' });
    else if (errorIndex(item) < 0) errors.push({ path: `${path}.wrong`, message: 'must appear exactly once as a word of the sentence' });
    checkUnique(item.accepted, `${path}.accepted`, errors, 'answer');
    if (item.accepted.some((a) => normalize(a) === normalize(item.wrong))) {
      errors.push({ path: `${path}.accepted`, message: 'a correction equals the wrong word' });
    }
  }
  checkNoRepeats(block.items.map((i) => i.sentence), 'items', errors);
}

export const check = (block) => runCheck(SCHEMA, meaning, block);

export function score(block, answers = {}) {
  return result(block.items.map((item) => {
    const a = answers[item.id];
    return { id: item.id, correct: !!a && a.index === errorIndex(item) && matches(a.text, item.accepted) };
  }));
}
