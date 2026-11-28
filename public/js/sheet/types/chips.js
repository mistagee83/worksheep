// chips: a running text where each choice point is a pair of chips; tap the right one.
import { h, textParts } from '../dom.js';
import { markItem, keyNote } from '../parts.js';

export function example() {
  return null; // the {0} choice point is shown solved inside the text
}

export function render(block, ctx) {
  const chosen = {};
  const pairs = {};
  const anchors = {};
  const byId = Object.fromEntries(block.items.map((i) => [i.id, i]));

  const paragraphs = textParts(block.text).map((parts) => h('p.running', {}, parts.map((p) => {
    if (typeof p === 'string') return p;
    if (block.example && p.gap === block.example.id) {
      return h('span.chip-pair.is-example', {}, block.example.options.map((o) =>
        h('span.chip', { class: o === block.example.answer ? 'is-key' : 'is-off' }, o)));
    }
    const item = byId[p.gap];
    const chips = item.options.map((o) => h('button.chip', {
      type: 'button', 'aria-pressed': 'false',
      on: {
        click: () => {
          chosen[item.id] = o;
          for (const c of chips) c.setAttribute('aria-pressed', String(c.textContent === o));
          ctx.onChange(item.id);
        },
      },
    }, o));
    pairs[item.id] = chips;
    const pair = h('span.chip-pair', { role: 'group', 'aria-label': `Choice ${p.gap}` }, h('span.gap-n', {}, p.gap), chips);
    anchors[item.id] = pair;
    return pair;
  })));

  const keys = h('div.text-keys');
  return {
    node: h('div.text-block', {}, h('div.running-text', {}, paragraphs), keys),
    answers: () => ({ ...chosen }),
    restore(saved) {
      for (const item of block.items) {
        const o = saved[item.id];
        if (!item.options.includes(o)) continue;
        chosen[item.id] = o;
        for (const c of pairs[item.id]) c.setAttribute('aria-pressed', String(c.textContent === o));
      }
    },
    progress: () => ({ done: Object.keys(chosen).length, total: block.items.length }),
    /** Per-item checking (SPEC 7.1): the controls of one choice point; the key shows next to it. */
    item(id) {
      const item = byId[id];
      const unmark = () => { for (const c of pairs[id]) c.classList.remove('is-wrong'); anchors[id].classList.remove('is-bad'); };
      return {
        anchor: anchors[id], inline: true,
        filled: () => chosen[id] !== undefined,
        value: () => chosen[id],
        wrong() { pairs[id].find((c) => c.textContent === chosen[id])?.classList.add('is-wrong'); anchors[id].classList.add('is-bad'); },
        clear: unmark,
        close(ok) {
          unmark();
          for (const c of pairs[id]) {
            c.disabled = true;
            if (c.textContent === item.answer) c.classList.add('is-key');
            else if (chosen[id] === c.textContent) c.classList.add('is-wrong');
          }
        },
      };
    },
    lock(result) {
      const wrong = [];
      for (const item of block.items) {
        const ok = result.items.find((x) => x.id === item.id).correct;
        for (const c of pairs[item.id]) {
          c.disabled = true;
          if (c.textContent === item.answer) c.classList.add('is-key');
          else if (chosen[item.id] === c.textContent) c.classList.add('is-wrong');
        }
        if (!ok) wrong.push(`${item.id}: ${item.answer}`);
      }
      if (wrong.length) {
        const row = h('div.item.is-bad', {}, h('span.item-n'), h('div.item-body'));
        markItem(row, false, keyNote(wrong.join(' · ')));
        keys.append(row);
      }
    },
  };
}
