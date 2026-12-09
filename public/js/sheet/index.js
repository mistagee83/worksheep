// The one sheet renderer (SPEC 7): draws a worksheet's blocks from their JSON with the chosen skin and
// checks them in the browser with the shared score() (engines/blocks). No AI and no network here.
// Usage: renderSheet(el, { title, level, kind, blocks }, { skin, seed, saved, order, game, vault, help, onHelp, onBlockChecked, onDone })
//   onBlockChecked(index, { answers, result }) – the student page saves the block with wsSaveBlock (SPEC 8.2).
//   saved: { [index]: answers } – blocks checked before a reload: shown filled in and checked, without a callback.
//   order: the indices of the saved blocks in the order they were checked (the game counts in that order).
//   game: { streak, levels, trophies, streakGoal, reward } (SPEC 7.1); vault: the edition's vault copy (7.2).
//   help: a lightbulb or the vault was opened before; onHelp() – the first time it happens now.
//   onDone({ points, max }) – every block is checked.
import { scoreBlock } from '/engines/blocks/index.js';
import { play } from '/engines/game.js';
import { h, icon } from './dom.js';
import { mascot } from './mascot.js';
import { createGame } from './play.js';
import { createVault, addBulbs } from './vault.js';
import * as mcq from './types/mcq.js';
import * as typed from './types/typed.js';
import * as match from './types/match.js';
import * as textGap from './types/text-gap.js';
import * as chips from './types/chips.js';
import * as errorHunt from './types/error-hunt.js';

const RENDERERS = { mcq, 'word-form': typed, 'open-gap': typed, match, 'text-gap': textGap, chips, 'error-hunt': errorHunt };

const pts = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;
/** The kind of a sheet as the student sees it (a mixed sheet: SPEC 5.6). */
export const kindLabel = (kind) => ({ grammar: 'Grammar', vocab: 'Vocabulary', mixed: 'Grammar and vocabulary' })[kind] ?? kind;

/** One block: header, instruction, example, items, the Check button and the result.
    With `perItem` (the streak on, SPEC 7.1) every item has its own check button instead: a wrong try is marked
    without the key and can be put right; after the second wrong try an eye button shows the key. The block is
    saved when every item is closed, with the first-try answers. `onTry(correct, retry)` reports each check. */
function renderBlock(block, n, { seed, saved, onChecked, vault, perItem = false, onTry = () => {} }) {
  const type = RENDERERS[block.type];
  if (!type) throw new Error(`no renderer for "${block.type}"`);
  let warned = false;
  let onItem = () => {};
  const status = h('p.block-status', { 'aria-live': 'polite' });
  const button = h('button.check-button', { type: 'button' }, 'Check answers');
  const ui = type.render(block, { seed, onChange: (id) => { warned = false; button.textContent = 'Check answers'; status.textContent = ''; if (id !== undefined) onItem(id); } });
  addBulbs(block, ui.node, vault);

  const exampleBody = block.example ? type.example(block) : null;
  const example = exampleBody ? h('div.example', {}, h('p.example-label', {}, 'Example'), exampleBody) : null;

  const section = h('section.block', { 'data-type': block.type, 'aria-labelledby': `block-${n}-title` },
    h('header.block-head', {},
      h('span.block-n', {}, String(n)),
      h('h2.block-title', { id: `block-${n}-title` }, block.instruction)),
    example,
    ui.node,
    h('div.block-foot', {}, button, status));

  const finish = (answers, restored) => {
    const result = scoreBlock(block, answers);
    ui.lock(result);
    button.remove();
    section.classList.add('is-checked');
    const full = result.points === result.max;
    status.replaceChildren(full ? icon('check') : '', `${full ? ' ' : ''}${result.points} / ${result.max} ${result.max === 1 ? 'point' : 'points'}`);
    status.classList.add(result.points === result.max ? 'is-ok' : 'is-partial');
    onChecked({ answers, result }, restored);
  };
  button.addEventListener('click', () => {
    const { done, total } = ui.progress();
    if (done < total && !warned) {
      const left = total - done;
      status.textContent = `${left} ${left === 1 ? 'answer is' : 'answers are'} still empty.`;
      button.textContent = 'Check anyway';
      warned = true;
      return;
    }
    finish(ui.answers(), false);
  });
  if (saved) {
    ui.restore(saved);
    finish(ui.answers(), true);
    return section;
  }
  if (perItem && ui.item) itemChecks(block, ui, { button, status, section, onChecked, onTry, setOnItem: (fn) => { onItem = fn; } });
  return section;
}

/** Per-item checking of one block (SPEC 7.1). */
function itemChecks(block, ui, { button, status, section, onChecked, onTry, setOnItem }) {
  button.remove();
  const first = {}; // the first checked answer of every item: what the teacher's score counts
  const ctl = {};
  for (const item of block.items) {
    const c = ui.item(item.id);
    const st = { tries: 0, wrongBefore: false, closed: false };
    const check = h('button.item-check', { type: 'button', 'aria-label': 'Check this answer', title: 'Check' }, icon('check'), c.inline ? null : ' Check');
    const eye = h('button.item-eye', { type: 'button', hidden: true, 'aria-label': 'Show the answer', title: 'Show the answer' }, icon('eye'), c.inline ? null : ' Show the answer');
    const tools = h(c.inline ? 'span.item-tools.is-inline' : 'div.item-tools', {}, check, eye);
    if (c.inline) c.anchor.after(tools); else c.anchor.append(tools);
    const refresh = () => {
      const on = c.filled();
      check.disabled = !on;
      if (c.inline) check.hidden = !on;
    };
    const close = (ok) => {
      st.closed = true;
      c.close(ok);
      tools.remove();
      if (Object.values(ctl).every((x) => x.st.closed)) done();
    };
    check.addEventListener('click', () => {
      if (st.closed || !c.filled()) return;
      const value = c.value();
      const correct = scoreBlock(block, { [item.id]: value }).items.find((x) => x.id === item.id).correct;
      if (!(item.id in first)) first[item.id] = structuredClone(value);
      st.tries += 1;
      onTry(correct, st.wrongBefore);
      if (correct) {
        status.textContent = st.wrongBefore ? 'Right. Well done for putting it right.' : 'Right.';
        close(true);
        return;
      }
      st.wrongBefore = true;
      c.wrong();
      check.disabled = true;
      status.textContent = st.tries >= 2 ? 'Not right yet. Try again, or show the answer.' : 'Not right. Try again.';
      if (st.tries >= 2) eye.hidden = false;
    });
    eye.addEventListener('click', () => { if (!st.closed) { status.textContent = ''; close(false); } });
    ctl[item.id] = { c, st, refresh };
    refresh();
  }
  setOnItem((id) => {
    const x = ctl[id];
    if (!x || x.st.closed) return;
    x.c.clear();
    x.refresh();
  });
  function done() {
    const result = scoreBlock(block, first);
    section.classList.add('is-checked');
    const full = result.points === result.max;
    status.replaceChildren(full ? icon('check') : '', `${full ? ' ' : ''}${result.points} / ${result.max} ${result.max === 1 ? 'point' : 'points'} on the first try`);
    status.classList.add(full ? 'is-ok' : 'is-partial');
    onChecked({ answers: structuredClone(first), result }, false);
  }
}

/** The whole sheet. Returns { checked(): how many blocks are done, total() }. */
export function renderSheet(el, sheet, {
  skin = 'hub', seed = 'preview', saved = {}, order = [], game = null, vault = null, help = false,
  log = [], onEvent = () => {}, onHelp = () => {}, onBlockChecked = () => {}, onDone = () => {},
} = {}) {
  // log: the game events of this attempt from before a reload (per-item checking, a per-device convenience);
  // only the events of saved blocks are kept, the rest of the blocks start again.
  const n = sheet.blocks.length;
  const results = new Array(n).fill(null);
  const summary = h('section.summary', { hidden: true, 'aria-live': 'polite' });
  const maxTotal = sheet.blocks.reduce((s, b) => s + b.items.length, 0);
  const root = h('article.sheet', { 'data-skin': skin });

  // The game state is rebuilt from the checked blocks in check order (engines/game.js).
  const checks = [];
  let helped = Boolean(help);
  let g = null;
  const hasVault = () => vaults.some((x) => x.hasEntries);
  const state = () => play(checks, { blocks: n, help: helped, vault: hasVault() });
  const noteHelp = () => {
    if (helped) return;
    helped = true;
    onHelp();
    g?.update(state(), true);
  };
  // A mixed sheet has a Grammar vault and a Vocab vault (SPEC 5.6); a block's lightbulbs open its own kind's.
  const vaultParts = vault?.kind === 'mixed' ? [vault.grammar, vault.vocab].filter(Boolean) : vault ? [vault] : [];
  const vaults = vaultParts.map((x) => createVault(x, { root, onHelp: noteHelp }));
  const vaultFor = (block) => (vault?.kind === 'mixed' ? vaults.find((x) => x.kind === block.kind) ?? null : vaults[0] ?? null);
  g = createGame(game, { root, items: maxTotal, blocks: n, vaults });

  const restored = new Map();
  const blocks = sheet.blocks.map((block, i) => renderBlock(block, i + 1, {
    seed: `${seed}:${i}`,
    saved: saved[i] ?? null,
    vault: vaultFor(block),
    perItem: game?.streak === true,
    onTry: (correct, retry) => { const e = { type: 'try', block: i, correct, retry }; checks.push(e); onEvent(e); g.update(state(), true); },
    onChecked: (out, wasSaved) => {
      results[i] = out.result;
      if (wasSaved) restored.set(i, { index: i, items: out.result.items });
      else {
        onBlockChecked(i, out);
        // Per-item checking reported every try already; the block itself is done now.
        const e = game?.streak === true ? { type: 'done', block: i, items: out.result.items } : { index: i, items: out.result.items };
        checks.push(e);
        onEvent(e);
        g.update(state(), true);
      }
      if (results.every(Boolean)) {
        const total = results.reduce((s, r) => s + r.points, 0);
        summary.replaceChildren(
          mascot('happy', 'summary-mascot'),
          h('div', {}, h('p.summary-label', {}, 'Your score'), h('p.summary-score', {}, `${total} / ${maxTotal}`),
            h('p.summary-note', {}, total === maxTotal ? 'Every answer is correct.' : `You got ${pts(total)} out of ${maxTotal}.`)));
        summary.hidden = false;
        if (!wasSaved) summary.scrollIntoView({ behavior: 'smooth', block: 'center' });
        onDone({ points: total, max: maxTotal });
      }
    },
  }));
  // Blocks saved before a reload count first, in the order they were checked.
  // The saved log first (its saved blocks only), then the saved blocks the log does not know, in check order.
  const blockOf = (e) => (e.type ? e.block : e.index);
  const logged = (Array.isArray(log) ? log : []).filter((e) => e && restored.has(blockOf(e)));
  const inLog = new Set(logged.filter((e) => e.type === 'done' || !e.type).map(blockOf));
  const first = [...order.filter((i) => restored.has(i)), ...[...restored.keys()].filter((i) => !order.includes(i)).sort((a, b) => a - b)]
    .filter((i) => !inLog.has(i));
  checks.unshift(...logged, ...first.map((i) => restored.get(i)));
  g.update(state(), false);

  root.append(...[
    h('header.sheet-head', {},
      h('h1.sheet-title', {}, sheet.title),
      h('p.sheet-meta', {}, `${sheet.level} · ${kindLabel(sheet.kind)} · ${pts(maxTotal)}`)),
    g.bar,
    ...blocks,
    summary,
    g.toasts,
    ...vaults.map((x) => x.page),
  ].filter(Boolean));
  el.replaceChildren(root);
  return { checked: () => results.filter(Boolean).length, total: () => n };
}
