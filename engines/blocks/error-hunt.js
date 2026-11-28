// error-hunt – each sentence has exactly one mistake: one word, or up to MAX_SPAN words next to each
// other ("would have" → "had", "has gone" → "went"). The student taps the wrong word or words, then types
// the correction (SPEC 4.1). The renderer splits the sentence with tokenize().
// Answers: { [itemId]: { start, end, text } } – the selected tokens start..end-1 and the typed correction.
// Scoring compares sentences, not taps: the selection is replaced with the typed text, and the point goes
// when the result equals the sentence the key gives. So "would → had" in "would have asked" is wrong
// ("had have asked"), while "they would have → they had" is right.
import { blockSchema, obj, str, runCheck, checkIds, checkNoRepeats, checkUnique, withExample, accepted, normalize, GAP, result } from './common.js';

export const TYPE = 'error-hunt';
export const LIMITS = Object.freeze({ items: [5, 8] });
/** The longest mistake, and the longest selection the student can make, in words. */
export const MAX_SPAN = 3;

const ITEM = obj({
  id: str(16),
  sentence: str(200, 'One sentence with exactly one mistake and no other mistake.'),
  wrong: str(60, `The wrong word, or at most ${MAX_SPAN} wrong words next to each other, exactly as they appear in the sentence. Keep it as short as possible: only the words that must change.`),
  accepted: accepted('Every acceptable replacement for the wrong part (it may be more or fewer words); the first is shown in the key.'),
});

export const SCHEMA = blockSchema(TYPE, { item: ITEM, minItems: LIMITS.items[0], maxItems: LIMITS.items[1] });

// Punctuation at the edges of a token is not part of the word (inner apostrophes are: "hasn't").
const EDGE = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;
const LEAD = /^[^\p{L}\p{N}]*/u;
const TRAIL = /[^\p{L}\p{N}]*$/u;

/** Splits a sentence into tappable tokens: { index, text (as written), word (edge punctuation trimmed) }. */
export function tokenize(sentence) {
  return sentence.split(/\s+/).filter(Boolean).map((text, index) => ({ index, text, word: text.replace(EDGE, '') }));
}

/** The words of the `wrong` field. */
const wrongWords = (item) => String(item.wrong ?? '').split(/\s+/).filter(Boolean).map((w) => w.replace(EDGE, ''));

/** The tokens of the mistake as { start, end } (end exclusive), or null when they are not found exactly once. */
export function errorSpan(item) {
  const words = wrongWords(item);
  if (!words.length || words.length > MAX_SPAN) return null;
  const tokens = tokenize(item.sentence);
  const hits = [];
  for (let s = 0; s + words.length <= tokens.length; s++) {
    if (words.every((w, k) => tokens[s + k].word === w)) hits.push(s);
  }
  return hits.length === 1 ? { start: hits[0], end: hits[0] + words.length } : null;
}

/** The sentence with tokens start..end-1 replaced by text; the edge punctuation of the span stays. */
export function fixSentence(sentence, start, end, text) {
  const tokens = tokenize(sentence).map((t) => t.text);
  const lead = tokens[start].match(LEAD)[0];
  const trail = tokens[end - 1].match(TRAIL)[0];
  return [...tokens.slice(0, start), `${lead}${String(text).trim()}${trail}`, ...tokens.slice(end)].join(' ');
}

/** True when { start, end } is a selection the student could make in this sentence. */
export function isSpan(sentence, a) {
  const n = tokenize(sentence).length;
  return !!a && Number.isInteger(a.start) && Number.isInteger(a.end)
    && a.start >= 0 && a.end <= n && a.end > a.start && a.end - a.start <= MAX_SPAN;
}

function meaning(block, errors) {
  checkIds(block, errors);
  for (const [path, item] of withExample(block)) {
    if (item.sentence.includes(GAP)) errors.push({ path: `${path}.sentence`, message: 'an error-hunt sentence has no gap' });
    if (wrongWords(item).length > MAX_SPAN) errors.push({ path: `${path}.wrong`, message: `at most ${MAX_SPAN} words` });
    else if (!errorSpan(item)) errors.push({ path: `${path}.wrong`, message: 'must appear exactly once in the sentence, as whole words next to each other' });
    checkUnique(item.accepted, `${path}.accepted`, errors, 'answer');
    if (item.accepted.some((a) => normalize(a) === normalize(wrongWords(item).join(' ')))) {
      errors.push({ path: `${path}.accepted`, message: 'a correction equals the wrong word' });
    }
  }
  checkNoRepeats(block.items.map((i) => i.sentence), 'items', errors);
}

export const check = (block) => runCheck(SCHEMA, meaning, block);

/** The corrected sentences the key allows, normalized. */
export function keySentences(item) {
  const span = errorSpan(item);
  return span ? item.accepted.map((a) => normalize(fixSentence(item.sentence, span.start, span.end, a))) : [];
}

export function score(block, answers = {}) {
  return result(block.items.map((item) => {
    const a = answers[item.id];
    const ok = isSpan(item.sentence, a) && normalize(a.text) !== ''
      && keySentences(item).includes(normalize(fixSentence(item.sentence, a.start, a.end, a.text)));
    return { id: item.id, correct: ok };
  }));
}
