// The game layer of a worksheet (SPEC 7.1), with no DOM and no network: streak, levels (XP) and trophies.
// The state is a pure function of the checked blocks in the order they were checked, so a reload rebuilds
// it from the saved blocks and the browser never stores a score of its own. No AI here (SPEC 2.2).

/** XP for every correct answer on the first try. */
export const XP_PER_CORRECT = 10;
/** XP for an answer put right after a wrong check (per-item checking with the streak on, SPEC 7.1). */
export const XP_PER_FIX = 5;

/** The 5 levels, at a share of the sheet's top XP, so a perfect sheet reaches the last one (eldőlt 2026-11-28). */
export const LEVELS = Object.freeze([
  { name: 'Lamb', at: 0 },
  { name: 'Woolly', at: 0.15 },
  { name: 'Fluffy', at: 0.35 },
  { name: 'Flock leader', at: 0.6 },
  { name: 'Golden fleece', at: 0.85 },
]);

/** Streak trophies: [length, id]. */
const STREAK_TROPHIES = Object.freeze([[5, 'streak-5'], [10, 'streak-10']]);

/** XP needed for each level on a sheet of `items` scored items. */
export const levelSteps = (items) => LEVELS.map((l) => Math.round(l.at * items * XP_PER_CORRECT));

/** The level index for `xp` on a sheet of `items` items. */
export function levelOf(xp, items) {
  const steps = levelSteps(items);
  let k = 0;
  steps.forEach((need, i) => { if (xp >= need) k = i; });
  return k;
}

/** { name, xp, next: { name, xp } | null, share } for a progress bar. */
export function levelInfo(xp, items) {
  const steps = levelSteps(items);
  const k = levelOf(xp, items);
  const nextAt = steps[k + 1];
  const share = nextAt === undefined ? 1 : (xp - steps[k]) / Math.max(1, nextAt - steps[k]);
  return { index: k, name: LEVELS[k].name, xp, next: nextAt === undefined ? null : { name: LEVELS[k + 1].name, xp: nextAt }, share: Math.max(0, Math.min(1, share)) };
}

/**
 * The shared trophy set (8 kinds, eldőlt 2026-11-28) for a sheet of `blocks` blocks. "Flawless task" is one
 * trophy per block; "Curious mind" only exists when the vault is on.
 */
export function trophyList(blocks, vault = false) {
  const out = [
    { id: 'first', label: 'First correct answer', note: 'Get one answer right.' },
    ...Array.from({ length: blocks }, (_, i) => ({ id: `flawless-${i}`, label: `Flawless task ${i + 1}`, note: `Every answer in task ${i + 1} is correct.` })),
    { id: 'finished', label: 'Finished sheet', note: 'Check every task on the sheet.' },
    { id: 'perfect', label: 'Perfect sheet', note: 'Every answer on the sheet is correct.' },
    { id: 'streak-5', label: '5 in a row', note: 'Five correct answers in a row.' },
    { id: 'streak-10', label: '10 in a row', note: 'Ten correct answers in a row.' },
    { id: 'comeback', label: 'Comeback', note: 'A correct answer right after a wrong one.' },
  ];
  if (vault) out.push({ id: 'curious', label: 'Curious mind', note: 'Open a lightbulb or the vault.' });
  return out;
}

/**
 * The game state after `events`, in the order they happened (SPEC 7.1):
 * - a block checked at once: { index, items: [{ correct }] } (the items in item order);
 * - per-item checking (the streak on): { type: 'try', block, correct, retry } for every check of an item
 *   (`retry`: the item had a wrong check before), and { type: 'done', block, items } when every item of the
 *   block is closed, with the first-try results (what the teacher's score counts).
 * A wrong check resets the streak; a first-try right answer is 10 XP and steps the streak; a fix is 5 XP and
 * does not step it. `blocks` is the number of blocks on the sheet, `help` whether a lightbulb or the vault was
 * opened, `vault` whether the vault is on. Returns { xp, streak, best, correct, answered, trophies: Set, done }.
 */
export function play(events, { blocks, help = false, vault = false } = {}) {
  const s = { xp: 0, streak: 0, best: 0, correct: 0, answered: 0, trophies: new Set(), done: 0 };
  let lastWrong = false;
  let perfect = true;
  const tryOne = (correct, retry) => {
    if (!retry) s.answered += 1;
    if (correct) {
      s.trophies.add('first');
      if (lastWrong) s.trophies.add('comeback');
      lastWrong = false;
      if (retry) { s.xp += XP_PER_FIX; return; }
      s.correct += 1;
      s.xp += XP_PER_CORRECT;
      s.streak += 1;
      s.best = Math.max(s.best, s.streak);
      for (const [n, id] of STREAK_TROPHIES) if (s.streak >= n) s.trophies.add(id);
    } else {
      s.streak = 0;
      lastWrong = true;
    }
  };
  const done = (index, items) => {
    const flawless = items.length > 0 && items.every((it) => it.correct);
    if (!flawless) perfect = false;
    if (flawless) s.trophies.add(`flawless-${index}`);
    s.done += 1;
  };
  for (const e of events) {
    if (e.type === 'try') tryOne(e.correct, e.retry === true);
    else if (e.type === 'done') done(e.block, e.items);
    else {
      for (const it of e.items) tryOne(it.correct, false);
      done(e.index, e.items);
    }
  }
  if (blocks > 0 && s.done >= blocks) {
    s.trophies.add('finished');
    if (perfect) s.trophies.add('perfect');
  }
  if (vault && help) s.trophies.add('curious');
  return s;
}

/**
 * What changed from state `a` to state `b` (both from play()), for the feedback toasts: new trophies (in
 * trophyList order), a level up, and the streak goal reached. `items` is the sheet's item count.
 */
export function news(a, b, { items, goal = null, blocks = 0, vault = false } = {}) {
  const out = [];
  if (goal && a.best < goal && b.best >= goal) out.push({ kind: 'goal', goal });
  const la = levelOf(a.xp, items);
  const lb = levelOf(b.xp, items);
  if (lb > la) out.push({ kind: 'level', index: lb, name: LEVELS[lb].name });
  for (const t of trophyList(blocks, vault)) if (b.trophies.has(t.id) && !a.trophies.has(t.id)) out.push({ kind: 'trophy', id: t.id, label: t.label, note: t.note });
  return out;
}

/** The order the saved blocks were checked in: their indices by savedAt (then by index). */
export function checkOrder(saved) {
  return Object.entries(saved ?? {})
    .map(([i, b]) => ({ i: Number(i), at: Number(b?.savedAt) || 0 }))
    .sort((x, y) => x.at - y.at || x.i - y.i)
    .map((x) => x.i);
}
