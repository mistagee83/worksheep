// Editions – rooms and homework – and attempts (SPEC 8): short codes, how long an edition is open, nicknames, the answers a student may send, the teacher's
// results (first and best attempt per student, 14/7), the most-missed items and the CSV export. Pure and
// dependency-free: the functions, the student page and the teacher page all use it.

// ---- codes (SPEC 8.1) --------------------------------------------------------------------------------------

/**
 * Codes: 5 characters without the ones that look alike (no 0/O, 1/I/L), as Hubbaloo's room codes. A code is
 * unique among the open editions only: a closed or expired one gives its code back (SPEC 8.1).
 */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
export const isCode = (s) => typeof s === 'string' && s.length === CODE_LENGTH && [...s].every((c) => CODE_ALPHABET.includes(c));
/** What a student typed or a link carried: upper case, no spaces or dashes; O → 0 is not guessed. */
export const normaliseCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
/** A code from a random source returning numbers in [0, 1). */
export const randomCode = (rand = Math.random) =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)]).join('');
/** The student link of a code. */
export const editionPath = (code) => `/w/${code}`;

// ---- rooms and homework (SPEC 8.1) -------------------------------------------------------------------------

/** A room is open for 24 hours (or until the teacher closes it); homework for the days the teacher sets. */
export const MODES = Object.freeze(['room', 'homework']);
export const ROOM_HOURS = 24;
export const HOMEWORK_DAYS = Object.freeze({ min: 1, max: 30, default: 7 });

/** { mode, days? } → { ok, value: { mode, days } } (days only for homework, a whole number in range). */
export function checkShare(input) {
  const v = input && typeof input === 'object' ? input : {};
  const mode = v.mode ?? 'room';
  if (!MODES.includes(mode)) return { ok: false, errors: ['mode'] };
  if (mode === 'room') return { ok: true, value: { mode, days: null } };
  const days = v.days ?? HOMEWORK_DAYS.default;
  if (!Number.isInteger(days) || days < HOMEWORK_DAYS.min || days > HOMEWORK_DAYS.max) return { ok: false, errors: ['days'] };
  return { ok: true, value: { mode, days } };
}

/** When an edition opened at `from` closes by itself. */
export function closesAtFor({ mode, days }, from = new Date()) {
  const hours = mode === 'homework' ? days * 24 : ROOM_HOURS;
  return new Date(from.getTime() + hours * 3600e3);
}

/** Open: not closed by the teacher and not past its closing time. An edition without one counts as closed. */
export const isOpen = (e, now = Date.now()) => e?.status === 'open' && ms(e.closesAt) > now;

// ---- limits (SPEC 8.2, 10) ---------------------------------------------------------------------------------

export const LABEL_MAX = 60;
export const NICK_MAX = 20;
export const ATTEMPTS_PER_EDITION = 200;
export const SAVES_PER_MINUTE = 30;
export const KEEP_MONTHS = 12;
const ANSWER_MAX = 120; // characters of one typed answer

/** When an attempt started at `from` is deleted (Firestore TTL on deleteAt, SPEC 10). */
export function deleteAtFrom(from = new Date()) {
  const d = new Date(from.getTime());
  d.setUTCMonth(d.getUTCMonth() + KEEP_MONTHS);
  return d;
}

// ---- retention (SPEC 10, 14/8) -----------------------------------------------------------------------------

/**
 * The daily clean-up (functions/cleanup.js) finishes what the attempts' TTL starts: when a device has no
 * attempt left, its nickname leaves the edition's `nicks` and the analyses; when an edition has no attempt
 * left, its analyses go and `nicks` is emptied. Every attempt starts while the edition is open (at most
 * HOMEWORK_DAYS.max days), so an edition needs a look only from its opening + 12 months to its last attempt
 * + 12 months: the clean-up asks for `lastAttemptAt` before sweepBefore(now) and skips the ones mayHaveExpired()
 * says no to. A finished edition loses `lastAttemptAt`, so it is never read again.
 */
export const SWEEP_MARGIN_DAYS = 1; // the month arithmetic of deleteAtFrom is not an exact inverse

/** The clean-up's query bound on `lastAttemptAt`: editions whose first attempts may have expired by `now`. */
export function sweepBefore(now = new Date()) {
  const d = new Date(now.getTime());
  d.setUTCMonth(d.getUTCMonth() - KEEP_MONTHS);
  return new Date(d.getTime() + (HOMEWORK_DAYS.max + SWEEP_MARGIN_DAYS) * 86400e3);
}

/** When an attempt goes: its deleteAt, or (without one) 12 months after it started. */
export const expiresAt = (a) => (a?.deleteAt ? ms(a.deleteAt) : deleteAtFrom(new Date(ms(a?.startedAt))).getTime());

/** Whether any attempt of an edition can have expired by `now` (none starts before the edition opened). */
export function mayHaveExpired(e, now = Date.now()) {
  const from = ms(e?.openedAt) || ms(e?.createdAt);
  return !from || deleteAtFrom(new Date(from)).getTime() <= now + SWEEP_MARGIN_DAYS * 86400e3;
}

/**
 * What the clean-up does with one edition, given its attempts ({ id, deviceUid, deleteAt, startedAt,
 * finishedAt }): { skip } for an open edition; else { expired: [attempt ids to delete now, in case the TTL
 * has not got to them yet], gone: [device ids with no attempt left], purge: no attempt left at all,
 * finished: the finished attempts that stay }.
 */
export function retentionPlan(e, attempts, now = Date.now()) {
  if (isOpen(e, now)) return { skip: true, expired: [], gone: [], purge: false, finished: null };
  const expired = [];
  const kept = new Set();
  let finished = 0;
  for (const a of attempts) {
    if (expiresAt(a) <= now) expired.push(a.id);
    else {
      kept.add(a.deviceUid);
      if (a.finishedAt) finished += 1;
    }
  }
  const devices = new Set([...Object.keys(e?.nicks ?? {}), ...attempts.map((a) => a.deviceUid)]);
  const gone = [...devices].filter((d) => d && !kept.has(d));
  return { skip: false, expired, gone, purge: kept.size === 0, finished };
}

/** The edition label: optional, at most LABEL_MAX characters after trimming. */
export function checkLabel(input) {
  if (input === undefined || input === null) return { ok: true, value: '' };
  if (typeof input !== 'string') return { ok: false, value: '' };
  const value = input.replace(/\s+/g, ' ').trim();
  return value.length > LABEL_MAX ? { ok: false, value } : { ok: true, value };
}

// ---- nicknames (SPEC 8.2, 14/7) ----------------------------------------------------------------------------

/** A nickname: 1-20 characters after trimming, no markup characters. The only thing a student tells us. */
export const normaliseNick = (s) => String(s ?? '').replace(/[<>&"\\]/g, '').replace(/[\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX).trim();
/** Two nicknames are the same when they differ only in case or spaces. */
export const nickKey = (s) => normaliseNick(s).toLowerCase().replace(/\s/g, '');

/**
 * The nickname a new student gets: the wanted one, or with " (2)", " (3)" … when another device already
 * uses it in this edition (14/7). `taken` = the nicknames of the other devices.
 */
export function uniqueNick(wanted, taken) {
  const base = normaliseNick(wanted);
  const used = new Set(taken.map(nickKey));
  if (!used.has(nickKey(base))) return base;
  for (let n = 2; ; n += 1) {
    const tag = ` (${n})`;
    const name = `${base.slice(0, NICK_MAX - tag.length).trim()}${tag}`;
    if (!used.has(nickKey(name))) return name;
  }
}

// ---- answers -----------------------------------------------------------------------------------------------

const cut = (s) => String(s).slice(0, ANSWER_MAX);

/**
 * The answers of one block as the function stores them: only the block's item ids, strings cut to a sane
 * length, error-hunt answers as { start, end, text } with whole numbers. Anything else is dropped (an empty
 * answer counts as wrong, as in the browser).
 */
export function cleanAnswers(block, answers) {
  const out = {};
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return out;
  for (const item of block.items) {
    const a = answers[item.id];
    if (a === undefined || a === null) continue;
    if (block.type === 'error-hunt') {
      if (typeof a !== 'object' || !Number.isInteger(a.start) || !Number.isInteger(a.end) || a.start < 0 || a.end > 200 || a.end <= a.start) continue;
      out[item.id] = { start: a.start, end: a.end, text: typeof a.text === 'string' ? cut(a.text) : '' };
    } else if (typeof a === 'string') {
      out[item.id] = cut(a);
    }
  }
  return out;
}

// ---- results (SPEC 8.3, 14/7) ------------------------------------------------------------------------------

/** A time as ms: Firestore Timestamp, Date, number, REST string or { _seconds }. */
function ms(v) { return v?.toMillis ? v.toMillis() : typeof v === 'number' ? v : v instanceof Date ? v.getTime() : v?._seconds ? v._seconds * 1000 : typeof v === 'string' ? Date.parse(v) || 0 : 0; }

/** Time spent on an attempt in ms (finished ones only), or null. */
export const durationOf = (a) => (a?.finishedAt && a?.startedAt ? Math.max(0, ms(a.finishedAt) - ms(a.startedAt)) : null);

/** "12:05" from ms (minutes can go over 60). */
export function fmtDuration(d) {
  if (d === null || d === undefined) return '';
  const s = Math.round(d / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * One row per student (a device): the nickname, the first attempt and the best one (the highest total; the
 * earlier one on a tie), and the number of tries. Rows in the order the students started.
 */
export function students(attempts) {
  const by = new Map();
  for (const a of attempts) {
    const k = a.deviceUid;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(a);
  }
  const rows = [...by.values()].map((list) => {
    list.sort((x, y) => (x.try ?? 1) - (y.try ?? 1));
    const first = list[0];
    const best = list.reduce((b, a) => ((a.total ?? 0) > (b.total ?? 0) ? a : b), first);
    return { deviceUid: first.deviceUid, nickname: first.nickname, tries: list.length, first, best, attempts: list };
  });
  return rows.sort((x, y) => ms(x.first.startedAt) - ms(y.first.startedAt));
}

/** The short text of an item for the teacher (the sentence, or the gap of a text). */
export function itemText(block, item) {
  if ('prompt' in item) return item.prompt;
  if ('sentence' in item) return item.sentence;
  if ('left' in item) return item.left; // the right side is the key
  return `Gap ${item.id}`;
}
/** The key of an item as the teacher reads it. */
export function itemKey(block, item) {
  if (block.type === 'error-hunt') return `${item.wrong} → ${item.accepted[0]}`;
  if (block.type === 'match') return item.right;
  if (Array.isArray(item.accepted)) return item.accepted[0];
  return item.answer;
}

/**
 * The most-missed items (SPEC 8.3) over the given attempts (the teacher page passes the first attempts):
 * for every item of a block an attempt has saved, how many got it wrong. Only items someone missed, most
 * missed first, at most `n`.
 */
export function missedItems(blocks, attempts, n = 10) {
  const out = [];
  blocks.forEach((block, bi) => {
    if (!block) return;
    for (const item of block.items) {
      let of = 0;
      let wrong = 0;
      for (const a of attempts) {
        const saved = a.blocks?.[bi];
        if (!saved) continue;
        of += 1;
        if ((saved.wrong ?? []).includes(item.id)) wrong += 1;
      }
      if (wrong) out.push({ block: bi, id: item.id, n: wrong, of, text: itemText(block, item), key: itemKey(block, item) });
    }
  });
  return out.sort((x, y) => y.n - x.n || y.n / y.of - x.n / x.of || x.block - y.block).slice(0, n);
}

// ---- CSV (SPEC 8.3) ----------------------------------------------------------------------------------------

/** One CSV cell; text that a spreadsheet would run as a formula gets a leading apostrophe. */
function cell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * The results as CSV: one row per student with the first attempt's blocks, time and status, and the best
 * total and the number of tries. `maxes` = the points of each block.
 */
export function resultsCsv(rows, maxes) {
  const max = maxes.reduce((s, m) => s + m, 0);
  const head = ['Nickname', 'Score', 'Out of', 'Best score', 'Tries', ...maxes.map((m, i) => `Block ${i + 1} (${m})`), 'Time (min:s)', 'Status', 'Started (UTC)'];
  const lines = rows.map((r) => {
    const a = r.first;
    return [
      r.nickname, a.total ?? 0, max, r.best.total ?? 0, r.tries,
      ...maxes.map((_, i) => (a.blocks?.[i] ? a.blocks[i].score : '')),
      fmtDuration(durationOf(a)), a.finishedAt ? 'Finished' : 'In progress',
      ms(a.startedAt) ? new Date(ms(a.startedAt)).toISOString().slice(0, 16).replace('T', ' ') : '',
    ];
  });
  return `\uFEFF${[head, ...lines].map((l) => l.map(cell).join(',')).join('\r\n')}\r\n`;
}

// ---- vault copy (SPEC 7.2) ---------------------------------------------------------------------------------

/**
 * The vault part of a topic seed, copied onto an edition: grammar points or word cards. A mixed sheet (SPEC 5.6)
 * has both vaults: seed is { grammar, vocab } (the two topic seeds), the copy { kind: 'mixed', grammar, vocab }.
 */
export function vaultOf(kind, seed) {
  if (!seed) return null;
  if (kind === 'mixed') {
    const grammar = vaultOf('grammar', seed.grammar);
    const vocab = vaultOf('vocab', seed.vocab);
    return grammar || vocab ? { kind, grammar, vocab } : null;
  }
  if (kind === 'vocab') return Array.isArray(seed.words) ? { kind, words: seed.words.map(({ word, meaning, example }) => ({ word, meaning, example })) } : null;
  return Array.isArray(seed.points) ? { kind, scope: seed.scope ?? '', points: seed.points.map(({ title, rule, examples }) => ({ title, rule, examples: [...(examples ?? [])] })) } : null;
}
