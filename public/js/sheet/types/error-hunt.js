// error-hunt: every word of the sentence is a button. The student marks the wrong part (one word, or up to
// MAX_SPAN words next to each other) and types the correction in the box that opens under the sentence.
// Tapping: an unmarked word next to the mark extends it; an end of the mark removes that word; any other
// word starts a new mark. The renderer never extends the mark by itself: that would give away the answer.
import { h, typedInput, nextSpan } from '../dom.js';
import { itemRow, markItem, keyNote, markTry, clearTry } from '../parts.js';
import { tokenize, errorSpan, MAX_SPAN } from '/engines/blocks/error-hunt.js';

const inSpan = (i, s) => !!s && i >= s.start && i < s.end;

export function example(block) {
  const ex = block.example;
  const span = errorSpan(ex);
  return h('div.example-body', {}, h('p.sentence.words', {}, tokenize(ex.sentence).map((t) =>
    [inSpan(t.index, span) ? h('span.word.is-picked', {}, t.text) : h('span.word', {}, t.text), ' '])),
  h('p.fix-line', {}, h('span.fix-label', {}, `${ex.wrong} → `), h('span.gap', {}, ex.accepted[0])));
}

export function render(block, ctx) {
  const answers = {};
  const rows = block.items.map((item, i) => {
    const tokens = tokenize(item.sentence);
    let span = null;
    const input = typedInput(`Correction for ${i + 1}`, () => {
      if (span) answers[item.id] = { ...span, text: input.value };
      ctx.onChange(item.id);
    });
    const label = h('span.fix-label');
    const fix = h('p.fix-line', { hidden: true }, label, input);
    const words = tokens.map((t) => h('button.word', {
      type: 'button', 'aria-pressed': 'false',
      on: {
        click: () => {
          span = nextSpan(span, t.index, MAX_SPAN);
          for (const w of words) w.setAttribute('aria-pressed', String(inSpan(words.indexOf(w), span)));
          if (span) {
            answers[item.id] = { ...span, text: input.value };
            label.textContent = `${tokens.slice(span.start, span.end).map((x) => x.word).join(' ')} → `;
            fix.hidden = false;
            input.focus();
          } else {
            delete answers[item.id];
            fix.hidden = true;
          }
          ctx.onChange(item.id);
        },
      },
    }, t.text));
    const row = itemRow(i + 1, h('p.sentence.words', {}, words.map((w) => [w, ' '])), fix);
    const restore = (a) => {
      span = { start: a.start, end: a.end };
      answers[item.id] = { ...span, text: a.text ?? '' };
      input.value = a.text ?? '';
      label.textContent = `${tokens.slice(span.start, span.end).map((x) => x.word).join(' ')} → `;
      fix.hidden = false;
    };
    return { item, row, words, input, restore, n: i + 1 };
  });

  return {
    node: h('ol.items', {}, rows.map((r) => r.row)),
    answers: () => structuredClone(answers),
    restore(saved) {
      for (const r of rows) {
        const a = saved[r.item.id];
        if (a && Number.isInteger(a.start) && Number.isInteger(a.end) && a.end > a.start && a.end <= r.words.length) r.restore(a);
      }
    },
    progress: () => ({
      done: Object.values(answers).filter((a) => a.text?.trim()).length,
      total: block.items.length,
    }),
    /** Per-item checking (SPEC 7.1): the controls of one item. */
    item(id) {
      const r = rows.find((x) => x.item.id === id);
      const unmark = () => { r.input.classList.remove('is-wrong'); clearTry(r.row, r.n); };
      return {
        anchor: r.row.querySelector('.item-body'),
        filled: () => Boolean(answers[id]?.text?.trim()),
        value: () => structuredClone(answers[id]),
        wrong() { r.input.classList.add('is-wrong'); markTry(r.row); },
        clear: unmark,
        close(ok) {
          unmark();
          const key = errorSpan(r.item);
          const a = answers[id];
          r.input.disabled = true;
          r.words.forEach((w, j) => {
            w.disabled = true;
            w.setAttribute('aria-pressed', 'false');
            if (ok ? inSpan(j, a) : inSpan(j, key)) w.classList.add('is-key');
            else if (!ok && inSpan(j, a)) w.classList.add('is-wrong');
          });
          r.input.classList.add(ok ? 'is-ok' : 'is-wrong');
          markItem(r.row, ok, ok ? null : keyNote(`${r.item.wrong} → ${r.item.accepted[0]}`));
        },
      };
    },
    lock(result) {
      for (const { item, row, words, input } of rows) {
        const ok = result.items.find((x) => x.id === item.id).correct;
        const key = errorSpan(item);
        const a = answers[item.id];
        for (const w of words) w.disabled = true;
        input.disabled = true;
        words.forEach((w, j) => {
          w.setAttribute('aria-pressed', 'false');
          // A right answer may mark a little more than the key ("they would have → they had"): show theirs.
          if (ok ? inSpan(j, a) : inSpan(j, key)) w.classList.add('is-key');
          else if (!ok && inSpan(j, a)) w.classList.add('is-wrong');
        });
        input.classList.add(ok ? 'is-ok' : 'is-wrong');
        markItem(row, ok, ok ? null : keyNote(`${item.wrong} → ${item.accepted[0]}`));
      }
    },
  };
}
