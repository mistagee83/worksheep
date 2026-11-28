// text-gap: the word bank (alphabetical) above a running text with numbered gaps. Tap a gap, then a
// word; the next empty gap becomes active. Tapping a filled gap empties it. Used words look used.
import { h, textParts } from '../dom.js';
import { markItem, keyNote } from '../parts.js';

export function example(block) {
  // A text-gap example is the {0} gap inside the text itself; render() fills it in place.
  return null;
}

export function render(block, ctx) {
  const filled = {};
  const gaps = {};
  const closed = new Set(); // per-item checking: gaps that are done (right, or the key shown)
  let active = block.items[0].id;
  const bankWords = [...block.bank].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));

  const setActive = (id) => {
    active = id;
    for (const [gid, g] of Object.entries(gaps)) g.classList.toggle('is-active', gid === id);
  };
  const nextEmpty = (from) => {
    const ids = block.items.map((i) => i.id);
    const start = ids.indexOf(from);
    return [...ids.slice(start + 1), ...ids.slice(0, start)].find((id) => !filled[id] && !closed.has(id)) ?? null;
  };
  const refresh = () => {
    const used = new Set(Object.values(filled));
    for (const b of bank) b.classList.toggle('is-used', used.has(b.dataset.word));
    for (const [id, g] of Object.entries(gaps)) {
      if (g.classList.contains('is-revealed')) continue;
      g.querySelector('.gap-text').textContent = filled[id] ?? ' ';
      g.toggleAttribute('data-empty', !filled[id]);
    }
  };

  const bank = bankWords.map((w) => h('button.choice.bank-word', {
    type: 'button', 'data-word': w,
    on: {
      click: () => {
        if (!active || closed.has(active)) return;
        // A word sits in one gap only: move it if it was used elsewhere (never out of a closed gap).
        if (Object.entries(filled).some(([id, v]) => v === w && closed.has(id))) return;
        const from = Object.entries(filled).find(([id, v]) => v === w && id !== active)?.[0];
        if (from) delete filled[from];
        filled[active] = w;
        const was = active;
        refresh();
        setActive(nextEmpty(active));
        if (from) ctx.onChange(from);
        ctx.onChange(was);
      },
    },
  }, w));

  const paragraphs = textParts(block.text).map((parts) => h('p.running', {}, parts.map((p) => {
    if (typeof p === 'string') return p;
    if (block.example && p.gap === block.example.id) return h('span.gap.gap-example', {}, h('span.gap-n', {}, '0'), block.example.answer);
    const btn = h('button.gap.gap-button', {
      type: 'button', 'data-empty': '', 'aria-label': `Gap ${p.gap}`,
      on: {
        click: () => {
          if (closed.has(p.gap)) return;
          if (filled[p.gap]) { delete filled[p.gap]; refresh(); ctx.onChange(p.gap); }
          setActive(p.gap);
        },
      },
    }, h('span.gap-n', {}, p.gap), h('span.gap-text', {}, ' '));
    gaps[p.gap] = btn;
    return btn;
  })));
  setActive(active);

  const keys = h('div.text-keys');
  return {
    node: h('div.text-block', {}, h('div.bank', { role: 'group', 'aria-label': 'Word bank' }, bank), h('div.running-text', {}, paragraphs), keys),
    answers: () => ({ ...filled }),
    restore(saved) {
      for (const item of block.items) if (typeof saved[item.id] === 'string' && block.bank.includes(saved[item.id])) filled[item.id] = saved[item.id];
      refresh();
    },
    progress: () => ({ done: Object.keys(filled).length, total: block.items.length }),
    /** Per-item checking (SPEC 7.1): the controls of one gap; the key shows next to it. */
    item(id) {
      const item = block.items.find((x) => x.id === id);
      const g = gaps[id];
      return {
        anchor: g, inline: true,
        filled: () => Boolean(filled[id]),
        value: () => filled[id],
        wrong() { g.classList.add('is-wrong'); },
        clear() { g.classList.remove('is-wrong'); },
        close(ok) {
          closed.add(id);
          g.disabled = true;
          g.classList.remove('is-active', 'is-wrong');
          if (ok) g.classList.add('is-ok');
          else {
            // The key shows in the gap; the student's wrong word goes back to the bank (another gap may need it).
            delete filled[id];
            refresh();
            g.classList.add('is-revealed');
            g.querySelector('.gap-text').textContent = item.answer;
            g.removeAttribute('data-empty');
          }
          if (active === id) setActive(nextEmpty(id));
          // A word in a right gap stays there: its bank button is used for good.
          for (const b of bank) if (Object.entries(filled).some(([gid, v]) => v === b.dataset.word && closed.has(gid))) b.disabled = true;
        },
      };
    },
    lock(result) {
      setActive(null);
      for (const b of bank) b.disabled = true;
      const wrong = [];
      for (const item of block.items) {
        const ok = result.items.find((x) => x.id === item.id).correct;
        const g = gaps[item.id];
        g.disabled = true;
        g.classList.add(ok ? 'is-ok' : 'is-wrong');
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
