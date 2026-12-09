// Mistake analysis and follow-up worksheets (SPEC 8.4, 8.5): what goes to the model, the schema of its answer,
// the checks after the call, the stored analysis, the follow-up request and its prompt lines. Pure and
// dependency-free: the functions and the teacher page both use it.
//
// Privacy and safety: nicknames never go to the model. Every student is "S1", "S2" … and every wrong answer
// group has an id ("w1", "w2" …). The model only names patterns, picks group ids and writes a tip; the
// function works out the students, their nicknames and the examples from the stored answers, so the counts
// and the examples are always real (SPEC 8.4). What students typed goes into the prompt as data in <answer>
// tags, never as an instruction (Hub security audit A-4).
import { obj, str, arr, int, validate, normalize, TEXT_GAP, MAX_POINT, KINDS } from './blocks/common.js';
import { tokenize } from './blocks/error-hunt.js';
import { TYPE_IDS, BLOCK_TYPES } from './blocks/index.js';
import { students, itemText, itemKey } from './editions.js';
import { SHEET_BLOCKS } from './generate.js';
import { plain } from './topics.js';

/** At least this many finished first tries before an analysis (14/3, eldőlt 2026-11-28). */
export const ANALYSIS_MIN = 3;
/** Patterns in one analysis. */
export const PATTERNS = Object.freeze([1, 6]);
/** Wrong-answer groups in one prompt (the most frequent ones). */
export const MAX_GROUPS = 250;
const ANSWER_SHOW = 80;
const TEXT_SHOW = 240; // an item's sentence or key
const NAME_MAX = 100;
const TIP_MAX = 300;
/** A follow-up sheet's title starts with this. */
export const FOLLOW_UP_PREFIX = 'Follow-up: ';

// ---- what a student answered -------------------------------------------------------------------------------

/** A student's text as the prompt and the teacher see it: no markup, no control characters, cut short. */
export const cleanText = (s, max = ANSWER_SHOW) => String(s ?? '').replace(/[<>]/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * What a student answered for an item, as text: the option or the typed word; for match the right side they
 * chose; for error-hunt "the words they picked → their correction". '' for no answer.
 */
export function answerText(block, item, answer) {
  if (answer === undefined || answer === null || answer === '') return '';
  if (block.type === 'match') return block.items.find((x) => x.id === answer)?.right ?? '';
  if (block.type === 'error-hunt') {
    if (typeof answer !== 'object') return '';
    const picked = tokenize(item.sentence).slice(answer.start, answer.end).map((t) => t.text).join(' ');
    return picked ? `${picked} → ${String(answer.text ?? '').trim() || '(nothing)'}` : '';
  }
  return typeof answer === 'string' ? answer : '';
}

/**
 * The item as the teacher reads it in an analysis: the sentence; for a text gap the sentence of the text with
 * this gap as [gap] and the other gaps as ___.
 */
export function itemContext(block, item) {
  if (block.type !== 'text-gap' && block.type !== 'chips') return itemText(block, item);
  const mark = `{${item.id}}`;
  const sentence = String(block.text ?? '').split(/(?<=[.!?])\s+|\n+/).find((s) => s.includes(mark)) ?? '';
  const out = sentence.replace(mark, '[gap]').replace(TEXT_GAP, '___').trim();
  return out || `Gap ${item.id}`;
}

// ---- the input of an analysis ------------------------------------------------------------------------------

/**
 * The wrong answers of the students' first tries (eldőlt 2026-11-28: diákonként az első kitöltés, as in
 * "Most missed"), grouped by item and answer. An empty answer is left out (it shows no pattern).
 * Returns { students: [{ deviceUid, nickname, label }], tries, finished, groups: [{ id, block, item, type,
 * context, key, answer, devices }] } – groups in sheet order, at most MAX_GROUPS (the most frequent ones).
 */
export function mistakeData(blocks, attempts) {
  const rows = students(attempts);
  const firsts = rows.map((r) => r.first);
  const all = new Map();
  blocks.forEach((block, bi) => {
    if (!block) return;
    block.items.forEach((item, ii) => {
      for (const a of firsts) {
        const saved = a.blocks?.[bi];
        if (!saved || !(saved.wrong ?? []).includes(item.id)) continue;
        const answer = cleanText(answerText(block, item, saved.answers?.[item.id]));
        if (!answer) continue;
        const k = `${bi}|${item.id}|${normalize(answer)}`;
        if (!all.has(k)) all.set(k, { block: bi, ii, item: item.id, type: block.type, context: cleanText(itemContext(block, item), TEXT_SHOW), key: cleanText(itemKey(block, item), TEXT_SHOW), answer, devices: [] });
        if (!all.get(k).devices.includes(a.deviceUid)) all.get(k).devices.push(a.deviceUid);
      }
    });
  });
  const groups = [...all.values()]
    .sort((x, y) => y.devices.length - x.devices.length || x.block - y.block || x.ii - y.ii)
    .slice(0, MAX_GROUPS)
    .sort((x, y) => x.block - y.block || x.ii - y.ii || y.devices.length - x.devices.length)
    .map(({ ii, ...g }, i) => ({ id: `w${i + 1}`, ...g }));
  return {
    students: rows.map((r, i) => ({ deviceUid: r.deviceUid, nickname: r.nickname, label: `S${i + 1}` })),
    tries: firsts.length,
    finished: firsts.filter((a) => a.finishedAt).length,
    groups,
  };
}

/** The wrong answers as prompt lines: block, item with its key, then every group with the students' labels. */
export function mistakeLines(blocks, data) {
  const label = new Map(data.students.map((s) => [s.deviceUid, s.label]));
  const lines = [];
  let lastBlock = null;
  let lastItem = null;
  for (const g of data.groups) {
    if (g.block !== lastBlock) {
      lines.push('', `Block ${g.block + 1} (${BLOCK_TYPES[g.type]?.label ?? g.type}): ${cleanText(blocks[g.block]?.instruction ?? '', TEXT_SHOW)}`);
      lastItem = null;
    }
    if (g.item !== lastItem) lines.push(`- Item ${g.item}: "${g.context}" Key: ${g.key}`);
    lastBlock = g.block;
    lastItem = g.item;
    lines.push(`  - ${g.id}: <answer>${g.answer}</answer> (${g.devices.map((d) => label.get(d)).join(', ')})`);
  }
  return lines.join('\n').trim();
}

/**
 * The topic seed as a numbered list for the analysis prompt (the patterns may name these numbers). A mixed
 * sheet (SPEC 5.6) has seed { grammar, vocab }: the grammar points first, then the words, numbered on.
 */
export function seedList(kind, seed, from = 1) {
  if (!seed) return '';
  if (kind === 'mixed') {
    const g = seedList('grammar', seed.grammar, from);
    const v = seedList('vocab', seed.vocab, from + seedCount('grammar', seed.grammar));
    return [g, v].filter(Boolean).join('\n');
  }
  if (kind === 'vocab') return ['The words of this topic and level:', ...(seed.words ?? []).map((w, i) => `${i + from}. ${w.word}`)].join('\n');
  return [`What the topic covers at this level: ${seed.scope}`, 'Its points:', ...(seed.points ?? []).map((pt, i) => `${i + from}. ${pt.title}: ${plain(pt.rule)}`)].join('\n');
}

/** How many numbered entries seedList() shows. */
export function seedCount(kind, seed) {
  if (!seed) return 0;
  if (kind === 'mixed') return seedCount('grammar', seed.grammar) + seedCount('vocab', seed.vocab);
  return (kind === 'vocab' ? seed.words : seed.points)?.length ?? 0;
}
/** Points an analysis pattern may name: 8 grammar points and 16 words on a mixed sheet. */
const PATTERN_POINT_MAX = MAX_POINT + 8;

// ---- the model's answer --------------------------------------------------------------------------------------

/** The schema of an analysis; `points` = the number of topic-seed entries (0: no seed). */
export function analysisSchema(points = 0) {
  return obj({
    patterns: arr(obj({
      name: str(NAME_MAX, 'A short name of the mistake pattern, in sentence case, as one teacher tells another, for example "has instead of have after I, you, we and they"'),
      answers: arr(str(8), 1, MAX_GROUPS, 'The ids (w1, w2 …) of every wrong answer that shows this pattern'),
      examples: arr(str(8), 1, 3, '2-3 of those ids that show the pattern best (1 if the pattern has only one)'),
      tip: str(TIP_MAX, 'One or two sentences for the teacher: how to teach or practise this in the next lesson'),
      points: arr(int(1, Math.max(1, Math.min(points, PATTERN_POINT_MAX))), 0, points ? 3 : 0, points ? 'The numbers of the topic points or words above that this pattern is about (1-3)' : 'Leave empty'),
    }), PATTERNS[0], PATTERNS[1], `${PATTERNS[0]}-${PATTERNS[1]} patterns, the most common first`),
  });
}

/**
 * Checks the model's answer against the input: the schema, known group ids, examples among the pattern's
 * answers, no group in two patterns, no two patterns with the same name, points within the seed.
 * Returns { ok, errors: ['path: message'] }.
 */
export function checkAnalysis(answer, data, points = 0) {
  const errors = validate(analysisSchema(points), answer).map((e) => `${e.path}: ${e.message}`);
  if (errors.length) return { ok: false, errors };
  const ids = new Set(data.groups.map((g) => g.id));
  const used = new Map();
  const names = new Set();
  answer.patterns.forEach((p, i) => {
    const at = `patterns[${i}]`;
    if (!p.name.trim()) errors.push(`${at}.name: empty`);
    if (!p.tip.trim()) errors.push(`${at}.tip: empty`);
    const n = normalize(p.name);
    if (names.has(n)) errors.push(`${at}.name: the same name as another pattern`);
    names.add(n);
    if (new Set(p.answers).size !== p.answers.length) errors.push(`${at}.answers: an id twice`);
    for (const id of p.answers) {
      if (!ids.has(id)) errors.push(`${at}.answers: "${id}" is not one of the wrong answers`);
      else if (used.has(id) && used.get(id) !== i) errors.push(`${at}.answers: "${id}" is in patterns[${used.get(id)}] too; put each wrong answer in one pattern only`);
      else used.set(id, i);
    }
    if (new Set(p.examples).size !== p.examples.length) errors.push(`${at}.examples: an id twice`);
    for (const id of p.examples) if (!p.answers.includes(id)) errors.push(`${at}.examples: "${id}" is not in this pattern's answers`);
    if ((p.points ?? []).some((x) => x > points)) errors.push(`${at}.points: numbers from 1 to ${points}`);
    if (new Set(p.points ?? []).size !== (p.points ?? []).length) errors.push(`${at}.points: a number twice`);
  });
  return { ok: !errors.length, errors };
}

/**
 * The analysis as it is stored (wsEditions/{id}/analysis/{a}): the patterns with the students worked out from
 * the answers (count, nicknames, device ids for a later row delete), the examples from the stored answers,
 * the items the pattern touches; the most students first.
 */
export function buildAnalysis(answer, data) {
  const byId = new Map(data.groups.map((g) => [g.id, g]));
  const nick = new Map(data.students.map((s) => [s.deviceUid, s.nickname]));
  const patterns = answer.patterns.map((p) => {
    const groups = p.answers.map((id) => byId.get(id));
    const devices = [...new Set(groups.flatMap((g) => g.devices))];
    const items = [];
    for (const g of groups) if (!items.some((x) => x.block === g.block && x.item === g.item)) items.push({ block: g.block, item: g.item });
    return {
      name: p.name.replace(/\s+/g, ' ').trim(),
      tip: p.tip.replace(/\s+/g, ' ').trim(),
      points: [...(p.points ?? [])],
      students: devices.length,
      nicknames: devices.map((d) => nick.get(d) ?? ''),
      devices,
      // The devices of an example let a row delete (and the 12-month clean-up) take out an answer nobody else gave.
      examples: p.examples.map((id) => byId.get(id)).map((g) => ({ block: g.block, item: g.item, text: g.context, answer: g.answer, key: g.key, students: g.devices.length, devices: [...g.devices] })),
      items,
    };
  });
  return patterns.sort((x, y) => y.students - x.students);
}

/** The emulator's answer: one pattern per block with mistakes (at most 6). It passes checkAnalysis(). */
export function mockAnalysis(data, points = 0) {
  const by = new Map();
  for (const g of data.groups) {
    if (!by.has(g.block)) by.set(g.block, []);
    by.get(g.block).push(g.id);
  }
  return {
    patterns: [...by.entries()].slice(0, PATTERNS[1]).map(([b, ids]) => ({
      name: `Mock pattern in block ${b + 1}`, answers: ids, examples: ids.slice(0, 2),
      tip: `Mock tip: go over block ${b + 1} with the class.`, points: points ? [1] : [],
    })),
  };
}

/**
 * The patterns without one device (its results row was deleted, SPEC 8.3, or its attempts expired, SPEC 10):
 * its nickname and device id go, and so does an example that only this device gave (the student's own wrong
 * answer). An example stored before examples had devices (2026-12-08) goes when it had a single student and the
 * pattern had this device: it may be this student's answer. The counts stay (the analysis was made with them).
 */
export function withoutDevice(patterns, deviceUid) {
  return (patterns ?? []).map((p) => {
    const had = (p.devices ?? []).includes(deviceUid);
    const keep = (p.devices ?? []).map((d, i) => [d, p.nicknames?.[i]]).filter(([d]) => d !== deviceUid);
    const examples = (p.examples ?? []).flatMap((x) => {
      if (Array.isArray(x.devices)) {
        const left = x.devices.filter((d) => d !== deviceUid);
        return left.length ? [{ ...x, devices: left }] : [];
      }
      return had && (x.students ?? 1) <= 1 ? [] : [x];
    });
    return { ...p, devices: keep.map(([d]) => d), nicknames: keep.map(([, n]) => n), examples };
  });
}

/** The patterns without several devices (withoutDevice for each). */
export const withoutDevices = (patterns, deviceUids) => [...deviceUids].reduce((ps, d) => withoutDevice(ps, d), patterns ?? []);

// ---- the follow-up worksheet (SPEC 8.5) ----------------------------------------------------------------------

/**
 * Checks a follow-up request: { patterns: [index of the analysis' patterns], blocks: [type, …] }, 1+ patterns,
 * 3-6 blocks (as a worksheet). The follow-up of a mixed sheet (`mixed`, SPEC 5.6) has blocks [{ type, kind }]:
 * any mix of grammar and vocabulary, since the mistakes may be of one kind only.
 * Returns { ok, errors, value: { patterns, blocks: [type], kinds: [kind] | null } }.
 */
export function checkFollowUp(input, patternCount, mixed = false) {
  const v = input && typeof input === 'object' ? input : {};
  const errors = [];
  const patterns = Array.isArray(v.patterns) ? v.patterns : [];
  if (!patterns.length) errors.push('patterns: at least one');
  if (patterns.some((i) => !Number.isInteger(i) || i < 0 || i >= patternCount)) errors.push('patterns: not a pattern of this analysis');
  if (new Set(patterns).size !== patterns.length) errors.push('patterns: one twice');
  const list = Array.isArray(v.blocks) ? v.blocks : [];
  if (list.length < SHEET_BLOCKS[0] || list.length > SHEET_BLOCKS[1]) errors.push(`blocks: ${SHEET_BLOCKS[0]}-${SHEET_BLOCKS[1]} block types`);
  const blocks = list.map((b) => (mixed ? b?.type : b));
  const kinds = mixed ? list.map((b) => b?.kind) : null;
  blocks.forEach((t, i) => { if (!TYPE_IDS.includes(t)) errors.push(`blocks[${i}]: not one of ${TYPE_IDS.join(', ')}`); });
  kinds?.forEach((k, i) => { if (!KINDS.includes(k)) errors.push(`blocks[${i}].kind: not one of ${KINDS.join(', ')}`); });
  return { ok: !errors.length, errors, value: { patterns: [...patterns].sort((a, b) => a - b), blocks, kinds } };
}

/** The block types of a sheet's blocks: the start of a follow-up's block list. */
export const typesOf = (blocks) => blocks.map((b) => b?.type).filter((t) => TYPE_IDS.includes(t));
/** The same for a mixed sheet: [{ type, kind }] (SPEC 5.6). */
export const slotsOfBlocks = (blocks) => blocks.filter((b) => TYPE_IDS.includes(b?.type)).map((b) => ({ type: b.type, kind: b.kind }));

/** The names of the numbered entries of seedList() (a mixed sheet's follow-up names them, not their numbers). */
export function seedNames(kind, seed) {
  if (!seed) return [];
  if (kind === 'mixed') return [...seedNames('grammar', seed.grammar), ...seedNames('vocab', seed.vocab)];
  return kind === 'vocab' ? (seed.words ?? []).map((w) => `the word "${w.word}"`) : (seed.points ?? []).map((p) => `the grammar point "${plain(p.title)}"`);
}

/** A follow-up sheet's title, within the title limit. */
export const followUpTitle = (title, max = 80) => `${FOLLOW_UP_PREFIX}${String(title ?? '').replace(/^Follow-up: /, '')}`.slice(0, max).trim();

/**
 * The chosen patterns as lines of the follow-up prompt (the students' answers as data). With `names` (a mixed
 * sheet: seedNames()) the topic points are named, since each block numbers only its own seed.
 */
export function focusLines(patterns, names = null) {
  return patterns.map((p, i) => {
    const ex = (p.examples ?? []).map((e) => `"${cleanText(e.text, TEXT_SHOW)}" – a student wrote <answer>${cleanText(e.answer)}</answer>, the key is ${cleanText(e.key, TEXT_SHOW)}`);
    const pts = names ? (p.points ?? []).map((n) => names[n - 1]).filter(Boolean) : p.points ?? [];
    return [
      `${i + 1}. ${cleanText(p.name, NAME_MAX)}`,
      `   Teaching note: ${cleanText(p.tip, TIP_MAX)}`,
      ...(pts.length ? [names ? `   It is about: ${pts.join('; ')}` : `   Topic points: ${pts.join(', ')}`] : []),
      ...ex.map((x) => `   Seen: ${x}`),
    ].join('\n');
  }).join('\n');
}
