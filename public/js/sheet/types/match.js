// match: the right sides as a lettered list in a shuffled (seeded) order; every left side gets a row of
// letter buttons. Phone-friendly: no dragging. A letter already used elsewhere stays usable but looks used.
import { h, shuffled } from '../dom.js';
import { itemRow, markItem, keyNote, markTry, clearTry } from '../parts.js';

const LETTERS = 'ABCDEFGHIJ';

export function example(block) {
  const ex = block.example;
  return h('div.example-body', {}, h('p.sentence', {}, ex.left, ' ', h('span.gap', {}, ex.right)));
}

export function render(block, ctx) {
  const order = shuffled(block.items, `${ctx.seed}:${block.type}`);
  const letterOf = Object.fromEntries(order.map((item, i) => [item.id, LETTERS[i]]));
  const idOf = Object.fromEntries(order.map((item, i) => [LETTERS[i], item.id]));
  const picked = {};

  const list = h('ol.match-list', { type: 'A' }, order.map((item, i) => h('li', { 'data-letter': LETTERS[i] },
    h('span.match-letter', { 'aria-hidden': 'true' }, LETTERS[i]), h('span', {}, item.right))));

  const refreshUsed = () => {
    const used = new Set(Object.values(picked));
    for (const r of rows) for (const b of r.buttons) b.classList.toggle('is-used', used.has(idOf[b.dataset.letter]) && b.getAttribute('aria-pressed') !== 'true');
  };

  const rows = block.items.map((item, i) => {
    const buttons = order.map((_, j) => h('button.choice.choice-letter', {
      type: 'button', 'aria-pressed': 'false', 'data-letter': LETTERS[j], 'aria-label': `${LETTERS[j]} for ${i + 1}`,
      on: {
        click: () => {
          picked[item.id] = idOf[LETTERS[j]];
          for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.letter === LETTERS[j]));
          refreshUsed();
          ctx.onChange(item.id);
        },
      },
    }, LETTERS[j]));
    const row = itemRow(i + 1, h('p.sentence', {}, item.left), h('div.choices.choices-letters', { role: 'group', style: `--n: ${order.length}` }, buttons));
    return { item, row, buttons, n: i + 1 };
  });

  return {
    node: h('div.match', {}, list, h('ol.items', {}, rows.map((r) => r.row))),
    answers: () => ({ ...picked }),
    restore(saved) {
      for (const { item, buttons } of rows) {
        const id = saved[item.id];
        if (!(id in letterOf)) continue;
        picked[item.id] = id;
        for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.letter === letterOf[id]));
      }
    },
    progress: () => ({ done: Object.keys(picked).length, total: block.items.length }),
    /** Per-item checking (SPEC 7.1): the controls of one item. */
    item(id) {
      const r = rows.find((x) => x.item.id === id);
      const btn = (letter) => r.buttons.find((b) => b.dataset.letter === letter);
      const unmark = () => { for (const b of r.buttons) b.classList.remove('is-wrong'); clearTry(r.row, r.n); };
      return {
        anchor: r.row.querySelector('.item-body'),
        filled: () => picked[id] !== undefined,
        value: () => picked[id],
        wrong() { btn(letterOf[picked[id]])?.classList.add('is-wrong'); markTry(r.row); },
        clear: unmark,
        close(ok) {
          unmark();
          for (const b of r.buttons) { b.disabled = true; b.classList.remove('is-used'); }
          btn(letterOf[id]).classList.add('is-key');
          if (!ok && picked[id] !== undefined && picked[id] !== id) btn(letterOf[picked[id]]).classList.add('is-wrong');
          markItem(r.row, ok, ok ? null : keyNote(`${letterOf[id]} – ${r.item.right}`));
        },
      };
    },
    lock(result) {
      for (const { item, row, buttons } of rows) {
        const ok = result.items.find((x) => x.id === item.id).correct;
        for (const b of buttons) {
          b.disabled = true;
          b.classList.remove('is-used');
          if (b.dataset.letter === letterOf[item.id]) b.classList.add('is-key');
          else if (picked[item.id] && b.dataset.letter === letterOf[picked[item.id]]) b.classList.add('is-wrong');
        }
        markItem(row, ok, ok ? null : keyNote(`${letterOf[item.id]} – ${item.right}`));
      }
    },
  };
}
