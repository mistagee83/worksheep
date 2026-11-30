// A worksheet from the teacher's own material (SPEC 5.5), with no Firebase and no network: the upload limits,
// the answer of the reading call (kind, level, title, a topic seed and the page's sentences), the seed the
// teacher approves, and the sentence fingerprints that keep the book's sentences off the sheet.
// The browser and the functions use it.
import { LEVELS, KINDS, str, arr, obj, validate } from './blocks/common.js';
import { SEED_SCHEMAS, checkSeed } from './topics.js';
import { sentencesOf, SHEET_BLOCKS } from './generate.js';
import { TYPE_IDS } from './blocks/index.js';
import { TITLE_MAX } from './worksheet.js';

// ---- the upload ---------------------------------------------------------------------------------------------

export const SOURCE_LIMITS = Object.freeze({
  images: 3, // at most 3 images at once …
  pdfs: 1, // … or 1 PDF
  pdfPages: 4,
  bytes: 8 * 1024 * 1024, // all files together
  side: 2000, // the browser makes an image at most this long on its longer side
});
export const IMAGE_TYPES = Object.freeze(['image/png', 'image/jpeg', 'image/webp']);
export const PDF_TYPE = 'application/pdf';

/** The byte size of a base64 text. */
export function base64Bytes(b64) {
  const s = String(b64 ?? '');
  const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((s.length * 3) / 4) - pad);
}

/**
 * The page count of a PDF from its bytes (a binary string): the page objects, or the page tree's /Count when
 * the pages sit in compressed object streams. null when neither is readable (the limit then cannot be checked).
 */
export function pdfPages(binary) {
  const s = String(binary ?? '');
  const pages = (s.match(/\/Type\s*\/Page(?![A-Za-z])/g) ?? []).length;
  if (pages) return pages;
  const counts = [...s.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g)].map((m) => Number(m[1] ?? m[2]));
  return counts.length ? Math.max(...counts) : null;
}

/**
 * Checks the files of one reading: [{ mime, data (base64) }], 1-3 images or 1 PDF of at most 4 pages,
 * at most 8 MB together. `decode` turns base64 into a binary string (atob in the browser, Buffer in Node), for
 * the PDF page count. Returns { ok, errors (reasons), value: [{ mime, data }] }.
 */
export function checkFiles(files, decode = (b) => atob(b)) {
  const list = Array.isArray(files) ? files : [];
  const errors = [];
  if (!list.length) errors.push('no-file');
  const bad = list.some((f) => !f || typeof f.data !== 'string' || !f.data || ![...IMAGE_TYPES, PDF_TYPE].includes(f.mime) || !/^[A-Za-z0-9+/]+=*$/.test(f.data));
  if (bad) errors.push('file-type');
  const pdfs = list.filter((f) => f?.mime === PDF_TYPE).length;
  if (pdfs > SOURCE_LIMITS.pdfs || (pdfs && list.length > 1)) errors.push('one-pdf');
  if (!pdfs && list.length > SOURCE_LIMITS.images) errors.push('too-many-files');
  if (!bad && list.reduce((n, f) => n + base64Bytes(f.data), 0) > SOURCE_LIMITS.bytes) errors.push('too-large');
  if (!bad && !errors.length && pdfs) {
    let pages = null;
    try { pages = pdfPages(decode(list[0].data)); } catch { errors.push('file-type'); }
    if (pages > SOURCE_LIMITS.pdfPages) errors.push('too-many-pages');
  }
  return { ok: !errors.length, errors, value: errors.length ? [] : list.map((f) => ({ mime: f.mime, data: f.data })) };
}

// ---- the reading call -----------------------------------------------------------------------------------------

/** The most sentences of the material the reading returns (only for the copy check, never stored as text). */
export const PAGE_SENTENCES_MAX = 150;

/**
 * The schema of the reading answer. One shape for both kinds: grammar fills scope + points, vocab words +
 * subtopics (checked per kind after the call). `kind`: the kind the teacher asked for, or any.
 */
export function readSchema(kind = null) {
  const g = SEED_SCHEMAS.grammar.properties;
  const v = SEED_SCHEMAS.vocab.properties;
  return obj({
    verdict: { type: 'string', enum: ['ok', 'reject'], description: 'ok: English-language teaching material for school; reject: anything else' },
    reason: str(200, 'One short English sentence for the teacher; for reject, why'),
    kind: { type: 'string', enum: kind ? [kind] : [...KINDS], description: 'grammar: the material teaches a grammar point; vocab: it teaches words' },
    level: { type: 'string', enum: [...LEVELS], description: 'The CEFR level the material is written for' },
    title: str(60, 'A short English coursebook name of what the material teaches, in sentence case (for example "Used to" or "Travel and holidays")'),
    scope: { ...g.scope, description: `For grammar only. ${g.scope.description}` },
    points: { ...g.points, description: `For grammar only. ${g.points.description}` },
    words: { ...v.words, description: `For vocab only. ${v.words.description}` },
    subtopics: { ...v.subtopics, description: `For vocab only. ${v.subtopics.description}` },
    pageSentences: arr(str(300), 0, PAGE_SENTENCES_MAX, 'Every full English sentence printed in the material (explanations, examples, exercise sentences, texts), copied exactly as printed; a gap stays as ___'),
  }, ['verdict', 'reason', 'kind', 'level', 'title', 'pageSentences']);
}

/** The seed fields of a kind, and nothing else (what the sheet stores, SPEC 5.4 shape). */
export function cleanSeed(kind, seed) {
  const s = seed && typeof seed === 'object' ? seed : {};
  if (kind === 'vocab') {
    return {
      words: (Array.isArray(s.words) ? s.words : []).map((w) => ({ word: w?.word, meaning: w?.meaning, example: w?.example })),
      subtopics: Array.isArray(s.subtopics) ? [...s.subtopics] : [],
    };
  }
  return {
    scope: s.scope,
    points: (Array.isArray(s.points) ? s.points : []).map((p) => ({ title: p?.title, rule: p?.rule, examples: Array.isArray(p?.examples) ? [...p.examples] : [] })),
  };
}

/** Trims every text of a seed (an edited seed from the browser): spaces collapsed, empty examples dropped. */
export function tidySeed(kind, seed) {
  const t = (x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : x);
  const c = cleanSeed(kind, seed);
  if (kind === 'vocab') return { words: c.words.map((w) => ({ word: t(w.word), meaning: t(w.meaning), example: t(w.example) })), subtopics: c.subtopics.map(t) };
  return { scope: t(c.scope), points: c.points.map((p) => ({ title: t(p.title), rule: t(p.rule), examples: p.examples.map(t).filter(Boolean) })) };
}

/** Checks a seed of the teacher's material: the schema of 5.4 and checkSeed. Returns { ok, errors, value }. */
export function checkSourceSeed(kind, seed) {
  if (!KINDS.includes(kind)) return { ok: false, errors: ['kind'], value: null };
  const value = tidySeed(kind, seed);
  const errors = [...validate(SEED_SCHEMAS[kind], value).map((e) => `${e.path}: ${e.message}`), ...checkSeed(kind, value).errors];
  return { ok: !errors.length, errors, value };
}

/** The example sentences of a seed (the vault shows them to students, so they must be new too). */
export const seedSentences = (kind, seed) => (kind === 'vocab'
  ? (seed?.words ?? []).map((w) => w.example)
  : (seed?.points ?? []).flatMap((p) => p.examples ?? []));

/**
 * Checks the reading answer. Returns { ok, errors, value: { verdict, reason, kind, level, title, seed,
 * pageSentences } }. A refusal is a valid answer (verdict 'reject'). `hash`: the fingerprint function, for the
 * check that the seed's examples are not the material's sentences.
 */
export function checkReadAnswer(a, hash, kind = null) {
  const v = a && typeof a === 'object' ? a : {};
  const errors = validate(readSchema(kind), v).map((e) => `${e.path}: ${e.message}`)
    .filter((e) => !/^(scope|points|words|subtopics)/.test(e)); // checked below, per kind
  if (v.verdict === 'reject') {
    return { ok: !errors.some((e) => /^(verdict|reason)/.test(e)), errors, value: { verdict: 'reject', reason: String(v.reason ?? '') } };
  }
  const k = KINDS.includes(v.kind) ? v.kind : null;
  let seed = null;
  if (k) {
    const s = checkSourceSeed(k, v);
    errors.push(...s.errors);
    seed = s.value;
    const page = new Set(fingerprints(v.pageSentences ?? [], hash));
    for (const ex of seedSentences(k, seed)) if (ex && page.has(fingerprint(ex, hash))) errors.push(`an example copies the material: "${ex}"`);
  }
  const pageSentences = (Array.isArray(v.pageSentences) ? v.pageSentences : []).filter((s) => typeof s === 'string');
  return {
    ok: !errors.length, errors,
    value: { verdict: 'ok', reason: String(v.reason ?? ''), kind: k, level: v.level, title: String(v.title ?? '').replace(/\s+/g, ' ').trim(), seed, pageSentences },
  };
}

// ---- sentence fingerprints (the copy check) -----------------------------------------------------------------

/** The fewest words a sentence needs to count for the copy check (short ones match by chance). */
export const MIN_WORDS = 4;

/**
 * A sentence as the copy check compares it: lower case, word hints in brackets, gaps (___, {1}), numbering
 * and punctuation gone. '' for a sentence too short to count.
 */
export function sentenceKey(s) {
  const k = String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[‘’‛ʼ`´]/g, "'")
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\{\d{1,2}\}|_+|…|\.{3}/g, ' ')
    .replace(/^\s*(\d+|[a-h])[.)]\s+/, ' ')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return k.split(' ').length >= MIN_WORDS ? k : '';
}

/** The fingerprint of a sentence ('' when too short); `hash` maps a text to a short hex string. */
export const fingerprint = (s, hash) => { const k = sentenceKey(s); return k ? hash(k) : ''; };

/** The fingerprints of many sentences, without the empty and repeated ones. */
export const fingerprints = (list, hash) => [...new Set((list ?? []).map((s) => fingerprint(s, hash)).filter(Boolean))];

/** The sentences of a block that are the material's sentences (by fingerprint). */
export function copiedSentences(block, hashes, hash) {
  const set = hashes instanceof Set ? hashes : new Set(hashes ?? []);
  if (!set.size) return [];
  return sentencesOf(block).filter((s) => { const f = fingerprint(s, hash); return f && set.has(f); });
}

/** The extra check of a block made from the teacher's material (SPEC 5.5): errors for the repair round. */
export const copyErrors = (block, hashes, hash) =>
  copiedSentences(block, hashes, hash).map((s) => `copies a sentence of the teacher's material; write a new one instead: "${s}"`);

// ---- the request of a worksheet from the material -----------------------------------------------------------

/** The block-level topic id of a sheet from the teacher's material (it has no topic in wsTopics). */
export const sourceTopicId = (kind) => `${kind}-own-material`;

/**
 * Checks the request of a worksheet from a draft (wsCreateWorksheet with sourceId): { sourceId, level, title,
 * seed, blocks }. `kind` comes from the draft. `hashes`/`hash`: the draft's fingerprints, so an edited example
 * cannot bring a sentence of the material back. Returns { ok, errors, value }.
 */
export function checkSourceRequest(input, kind, { hashes = [], hash = null } = {}) {
  const v = input && typeof input === 'object' ? input : {};
  const errors = [];
  if (typeof v.sourceId !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(v.sourceId)) errors.push('sourceId');
  if (!LEVELS.includes(v.level)) errors.push(`level: not one of ${LEVELS.join(', ')}`);
  const title = typeof v.title === 'string' ? v.title.replace(/\s+/g, ' ').trim() : '';
  if (!title || title.length > TITLE_MAX) errors.push(`title: 1-${TITLE_MAX} characters`);
  const blocks = Array.isArray(v.blocks) ? v.blocks : [];
  if (blocks.length < SHEET_BLOCKS[0] || blocks.length > SHEET_BLOCKS[1]) errors.push(`blocks: ${SHEET_BLOCKS[0]}-${SHEET_BLOCKS[1]} block types`);
  blocks.forEach((t, i) => { if (!TYPE_IDS.includes(t)) errors.push(`blocks[${i}]: not a block type`); });
  const s = checkSourceSeed(kind, v.seed);
  errors.push(...s.errors.map((e) => `seed.${e}`));
  if (s.ok && hash) {
    const set = new Set(hashes);
    for (const ex of seedSentences(kind, s.value)) if (set.has(fingerprint(ex, hash))) errors.push(`seed: an example is a sentence of the material: "${ex}"`);
  }
  return { ok: !errors.length, errors, value: { sourceId: v.sourceId, level: v.level, title, seed: s.value, blocks: [...blocks] } };
}

/** The emulator's reading (no model call): a fixed answer of the asked kind. */
export function mockRead(kind, mockSeed) {
  const k = kind ?? 'grammar';
  const title = k === 'vocab' ? 'Mock words from your material' : 'Mock grammar from your material';
  return {
    verdict: 'ok', reason: 'Mock: this looks like an English lesson.', kind: k, level: 'B1', title,
    ...mockSeed(k, title),
    pageSentences: ['This sentence is printed on the mock page.', 'Here is another sentence from the mock page.'],
  };
}
