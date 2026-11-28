// Pieces every block type uses: an item row with its number, the right/wrong mark, the key note.
import { h, icon } from './dom.js';

/** One numbered item: <li> with the number and the content. */
export function itemRow(n, ...content) {
  return h('li.item', {}, h('span.item-n', { 'aria-hidden': 'true' }, String(n)), h('div.item-body', {}, content));
}

/** After checking: a tick or a cross on the row, and the key under it when the answer was wrong. */
export function markItem(row, ok, note) {
  row.classList.add(ok ? 'is-ok' : 'is-bad');
  const n = row.querySelector('.item-n');
  n.replaceChildren(icon(ok ? 'check' : 'x', ok ? 'Correct' : 'Wrong'));
  if (note) row.querySelector('.item-body').append(note);
}

export const keyNote = (text) => h('p.key-note', {}, h('span.key-label', {}, 'Answer: '), text);

/** Per-item checking (SPEC 7.1): a wrong try marks the row with a cross, without the key; the answer stays open. */
export function markTry(row) {
  row.classList.add('is-bad');
  row.querySelector('.item-n')?.replaceChildren(icon('x', 'Wrong'));
}
/** The student changes a wrong-marked answer: the row is plain again, with its number. */
export function clearTry(row, n) {
  if (!row.classList.contains('is-bad')) return;
  row.classList.remove('is-bad');
  row.querySelector('.item-n')?.replaceChildren(String(n));
}
