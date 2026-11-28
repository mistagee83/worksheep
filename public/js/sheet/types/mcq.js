// mcq: the sentence with its gap, and 4 option buttons under it. The chosen option shows in the gap.
import { h, splitGap } from '../dom.js';
import { itemRow, markItem, keyNote } from '../parts.js';

function sentence(item, filled) {
  const [a, b] = splitGap(item.prompt);
  const gap = h('span.gap', { 'data-empty': filled ? null : '' }, filled ?? ' ');
  return { node: h('p.sentence', {}, a, gap, b), gap };
}

export function example(block) {
  const ex = block.example;
  return h('div.example-body', {}, sentence(ex, ex.answer).node);
}

export function render(block, ctx) {
  const chosen = {};
  const rows = block.items.map((item, i) => {
    const s = sentence(item, null);
    const buttons = item.options.map((opt) => h('button.choice', {
      type: 'button', 'aria-pressed': 'false',
      on: {
        click: () => {
          chosen[item.id] = opt;
          for (const b of buttons) b.setAttribute('aria-pressed', String(b === btnOf(opt)));
          s.gap.textContent = opt;
          s.gap.removeAttribute('data-empty');
          ctx.onChange();
        },
      },
    }, opt));
    const btnOf = (opt) => buttons[item.options.indexOf(opt)];
    const row = itemRow(i + 1, s.node, h('div.choices', { role: 'group', 'aria-label': `Options for ${i + 1}` }, buttons));
    return { item, row, s, buttons, btnOf };
  });

  return {
    node: h('ol.items', {}, rows.map((r) => r.row)),
    answers: () => ({ ...chosen }),
    restore(saved) {
      for (const { item, s, buttons, btnOf } of rows) {
        const opt = saved[item.id];
        if (!item.options.includes(opt)) continue;
        chosen[item.id] = opt;
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === btnOf(opt)));
        s.gap.textContent = opt;
        s.gap.removeAttribute('data-empty');
      }
    },
    progress: () => ({ done: Object.keys(chosen).length, total: block.items.length }),
    lock(result) {
      for (const { item, row, buttons, btnOf } of rows) {
        const ok = result.items.find((x) => x.id === item.id).correct;
        for (const b of buttons) b.disabled = true;
        btnOf(item.answer).classList.add('is-key');
        if (chosen[item.id] && !ok) btnOf(chosen[item.id]).classList.add('is-wrong');
        markItem(row, ok, ok ? null : keyNote(item.answer));
      }
    },
  };
}
