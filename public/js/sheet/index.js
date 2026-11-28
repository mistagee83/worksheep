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

/** One block: header, instruction, example, items, the Check button and the result. */
function renderBlock(block, n, { seed, saved, onChecked, vault }) {
  const type = RENDERERS[block.type];
  if (!type) throw new Error(`no renderer for "${block.type}"`);
  let warned = false;
  const status = h('p.block-status', { 'aria-live': 'polite' });
  const button = h('button.check-button', { type: 'button' }, 'Check answers');
  const ui = type.render(block, { seed, onChange: () => { warned = false; button.textContent = 'Check answers'; status.textContent = ''; } });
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
  }
  return section;
}

/** The whole sheet. Returns { checked(): how many blocks are done, total() }. */
export function renderSheet(el, sheet, {
  skin = 'hub', seed = 'preview', saved = {}, order = [], game = null, vault = null, help = false,
  onHelp = () => {}, onBlockChecked = () => {}, onDone = () => {},
} = {}) {
  const n = sheet.blocks.length;
  const results = new Array(n).fill(null);
  const summary = h('section.summary', { hidden: true, 'aria-live': 'polite' });
  const maxTotal = sheet.blocks.reduce((s, b) => s + b.items.length, 0);
  const root = h('article.sheet', { 'data-skin': skin });

  // The game state is rebuilt from the checked blocks in check order (engines/game.js).
  const checks = [];
  let helped = Boolean(help);
  let g = null;
  const state = () => play(checks, { blocks: n, help: helped, vault: Boolean(v?.hasEntries) });
  const v = vault ? createVault(vault, {
    root,
    onHelp: () => {
      if (helped) return;
      helped = true;
      onHelp();
      g?.update(state(), true);
    },
  }) : null;
  g = createGame(game, { root, items: maxTotal, blocks: n, vault: v });

  const restored = new Map();
  const blocks = sheet.blocks.map((block, i) => renderBlock(block, i + 1, {
    seed: `${seed}:${i}`,
    saved: saved[i] ?? null,
    vault: v,
    onChecked: (out, wasSaved) => {
      results[i] = out.result;
      if (wasSaved) restored.set(i, { index: i, items: out.result.items });
      else {
        onBlockChecked(i, out);
        checks.push({ index: i, items: out.result.items });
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
  const first = [...order.filter((i) => restored.has(i)), ...[...restored.keys()].filter((i) => !order.includes(i)).sort((a, b) => a - b)];
  checks.unshift(...first.map((i) => restored.get(i)));
  g.update(state(), false);

  root.append(...[
    h('header.sheet-head', {},
      h('h1.sheet-title', {}, sheet.title),
      h('p.sheet-meta', {}, `${sheet.level} · ${sheet.kind === 'grammar' ? 'Grammar' : 'Vocabulary'} · ${pts(maxTotal)}`)),
    g.bar,
    ...blocks,
    summary,
    g.toasts,
    v?.page,
  ].filter(Boolean));
  el.replaceChildren(root);
  return { checked: () => results.filter(Boolean).length, total: () => n };
}
