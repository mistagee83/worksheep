// word-form and open-gap: the sentence with a text input in the gap. word-form shows the given word
// in a tag after the gap. Checking marks each row and shows the first accepted answer when it was wrong.
import { h, splitGap, typedInput } from '../dom.js';
import { itemRow, markItem, keyNote, markTry, clearTry } from '../parts.js';

function sentence(item, input) {
  const [a, b] = splitGap(item.prompt);
  const base = item.base ? h('span.base-word', {}, item.base) : null;
  return h('p.sentence', {}, a, input, base ? [' ', base] : null, b);
}

export function example(block) {
  const ex = block.example;
  return h('div.example-body', {}, sentence(ex, h('span.gap', {}, ex.accepted[0])));
}

export function render(block, ctx) {
  const typed = {};
  const rows = block.items.map((item, i) => {
    const input = typedInput(`Answer ${i + 1}`, () => {
      typed[item.id] = input.value;
      ctx.onChange(item.id);
    });
    // Enter moves to the next gap, like a paper sheet.
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const all = [...input.closest('.items').querySelectorAll('.gap-input')];
      all[all.indexOf(input) + 1]?.focus();
    });
    return { item, input, row: itemRow(i + 1, sentence(item, input)), n: i + 1 };
  });

  return {
    node: h('ol.items', {}, rows.map((r) => r.row)),
    answers: () => ({ ...typed }),
    restore(saved) {
      for (const { item, input } of rows) {
        if (typeof saved[item.id] !== 'string') continue;
        typed[item.id] = saved[item.id];
        input.value = saved[item.id];
      }
    },
    progress: () => ({ done: Object.values(typed).filter((v) => v.trim()).length, total: block.items.length }),
    /** Per-item checking (SPEC 7.1): the controls of one item. */
    item(id) {
      const r = rows.find((x) => x.item.id === id);
      const unmark = () => { r.input.classList.remove('is-wrong'); clearTry(r.row, r.n); };
      return {
        anchor: r.row.querySelector('.item-body'),
        filled: () => Boolean(typed[id]?.trim()),
        value: () => typed[id] ?? '',
        wrong() { r.input.classList.add('is-wrong'); markTry(r.row); },
        clear: unmark,
        close(ok) {
          unmark();
          r.input.disabled = true;
          r.input.classList.add(ok ? 'is-ok' : 'is-wrong');
          markItem(r.row, ok, ok ? null : keyNote(r.item.accepted[0]));
        },
      };
    },
    lock(result) {
      for (const { item, input, row } of rows) {
        const ok = result.items.find((x) => x.id === item.id).correct;
        input.disabled = true;
        input.classList.add(ok ? 'is-ok' : 'is-wrong');
        markItem(row, ok, ok ? null : keyNote(item.accepted[0]));
      }
    },
  };
}
