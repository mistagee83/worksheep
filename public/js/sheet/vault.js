// The Grammar or Vocab vault on the sheet (SPEC 7.2): a full-screen page with the topic seed copied onto the
// edition (grammar points or word cards), and a lightbulb next to every item that opens the 1-2 entries the
// item tests (its `points`, 1-based). The page closes with its Back button or the phone's back button; the
// answers on the sheet stay. No network here: the vault comes with the sheet.
import { h, icon, rich, dialog } from './dom.js';

export const vaultLabel = (kind) => (kind === 'vocab' ? 'Vocab vault' : 'Grammar vault');

/** The vault's entries: [{ n, title, node() }], numbered from 1 like the items' `points`. */
export function vaultEntries(vault) {
  if (!vault) return [];
  if (vault.kind === 'vocab') {
    return (vault.words ?? []).map((w, i) => ({
      n: i + 1, title: w.word,
      node: () => h('div.vault-entry.vault-word', {},
        h('p.vault-word-name', {}, w.word),
        h('p.vault-meaning', {}, rich(w.meaning)),
        w.example ? h('p.vault-example', {}, rich(w.example)) : null),
    }));
  }
  return (vault.points ?? []).map((p, i) => ({
    n: i + 1, title: p.title,
    node: () => h('div.vault-entry.vault-point', {},
      h('p.vault-point-title', {}, h('span.vault-n', {}, String(i + 1)), ' ', p.title),
      h('p.vault-rule', {}, rich(p.rule)),
      (p.examples ?? []).length ? h('ul.vault-examples', {}, p.examples.map((e) => h('li', {}, rich(e)))) : null),
  }));
}

/**
 * The vault for one sheet. `root` is the sheet element (dialogs and the page live in it, so they keep the
 * skin), `onHelp()` runs whenever a lightbulb or the page opens (the "Curious mind" trophy).
 * Returns { page, open(), bulb(item) → button | null, hasEntries }.
 */
export function createVault(vault, { root, onHelp = () => {} }) {
  const entries = vaultEntries(vault);
  const byN = new Map(entries.map((e) => [e.n, e]));
  const label = vaultLabel(vault?.kind);
  let pushed = false;

  const back = h('button.vault-back', { type: 'button' }, icon('arrow-left'), ' Back to the worksheet');
  const heading = h('h2.vault-title', { tabindex: '-1' }, label);
  const page = h('section.vault-page', { hidden: true, 'aria-label': label },
    h('div.vault-inner', {},
      h('header.vault-head', {}, back, heading,
        vault?.kind !== 'vocab' && vault?.scope ? h('p.vault-scope', {}, rich(vault.scope)) : null),
      h(vault?.kind === 'vocab' ? 'div.vault-words' : 'div.vault-points', {}, entries.map((e) => e.node()))));

  let returnTo = null;
  const close = () => {
    if (page.hidden) return;
    page.hidden = true;
    document.documentElement.classList.remove('vault-open');
    returnTo?.focus?.();
  };
  back.addEventListener('click', () => {
    if (pushed) { pushed = false; history.back(); } else close();
  });
  window.addEventListener('popstate', () => { if (!page.hidden) { pushed = false; close(); } });

  const open = (focusN = null) => {
    returnTo = document.activeElement;
    page.hidden = false;
    document.documentElement.classList.add('vault-open');
    try { history.pushState({ wsVault: true }, ''); pushed = true; } catch { pushed = false; }
    onHelp();
    const target = focusN ? page.querySelectorAll('.vault-entry')[focusN - 1] : null;
    page.scrollTop = 0;
    if (target) { target.classList.add('is-marked'); target.scrollIntoView({ block: 'center' }); setTimeout(() => target.classList.remove('is-marked'), 2400); }
    heading.focus({ preventScroll: Boolean(target) });
  };

  /** The lightbulb for an item, or null when the item has no vault entry. */
  const bulb = (item, n) => {
    const refs = (item.points ?? []).map((p) => byN.get(p)).filter(Boolean);
    if (!refs.length) return null;
    const b = h('button.bulb', { type: 'button', 'aria-label': `Help for ${n}`, title: 'Help' }, icon('bulb'));
    b.addEventListener('click', () => {
      onHelp();
      const more = h('button.vault-link', { type: 'button' }, icon('book'), ` Open the ${label.toLowerCase()}`);
      const d = dialog(refs.length > 1 ? 'These rules help' : 'This helps', h('div.bulb-body', {}, refs.map((e) => e.node()), more), { className: 'bulb-dialog' });
      more.addEventListener('click', () => { d.close(); open(refs[0].n); });
      root.append(d);
      d.showModal();
    });
    return b;
  };

  return { page, open: () => open(), bulb, hasEntries: entries.length > 0, label, kind: vault?.kind === 'vocab' ? 'vocab' : 'grammar' };
}

/**
 * Puts the lightbulbs on a rendered block: one at the end of every item row, or, for the running texts
 * (text-gap, chips), a row of numbered lightbulbs under the text.
 */
export function addBulbs(block, node, vault) {
  if (!vault?.hasEntries) return;
  if (block.type === 'text-gap' || block.type === 'chips') {
    const buttons = block.items.map((item) => {
      const b = vault.bulb(item, item.id);
      if (b) b.append(h('span.bulb-n', {}, item.id));
      return b;
    }).filter(Boolean);
    if (buttons.length) node.append(h('div.bulb-row', { role: 'group', 'aria-label': 'Help for the gaps' }, h('span.bulb-row-label', {}, icon('bulb'), ' Help'), buttons));
    return;
  }
  const rows = node.matches('ol.items') ? [...node.children] : [...node.querySelectorAll('ol.items > li.item')];
  block.items.forEach((item, i) => {
    const b = rows[i] && vault.bulb(item, i + 1);
    if (b) rows[i].append(b);
  });
}
