// The game on the sheet (SPEC 7.1): a bar under the sheet header with the streak, the level and the trophies,
// the feedback toasts with the mascot, the streak reward and the trophy room. The state comes from the pure
// engines/game.js; this file only draws it. Any mix of the three options, or none (no bar at all).
import { levelInfo, trophyList, news } from '/engines/game.js';
import { h, icon, dialog } from './dom.js';
import { mascot } from './mascot.js';

const TOAST_MS = 4200;

/** The streak reward (SPEC 7.1): a message, an https link (new tab, noopener) or the teacher's image. */
function rewardBody(reward) {
  const r = reward ?? {};
  const parts = [];
  if (r.kind === 'image' && r.image) parts.push(h('img.reward-image', { src: r.image, alt: r.text || 'Your reward' }));
  if (r.text) parts.push(h('p.reward-text', {}, r.text));
  if (r.kind === 'link' && r.url) {
    parts.push(h('p', {}, h('a.reward-link', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, icon('external'), ' Open your reward')));
  }
  if (!parts.length) parts.push(h('p.reward-text', {}, 'Your teacher has a reward for you.'));
  return parts;
}

/**
 * The game for one sheet. `game` is the sheet's settings ({ streak, levels, trophies, streakGoal, reward }),
 * `items` the number of scored items, `blocks` the number of blocks, `vaults` the vault objects for their
 * buttons (two on a mixed sheet, SPEC 5.6). Returns { bar, toasts, update(state, live) } – `update` draws the state; with `live` it also shows
 * what is new since the last state (toasts, the reward when the goal is reached).
 */
export function createGame(game, { root, items, blocks, vaults = [] }) {
  const open = vaults.filter((v) => v.hasEntries);
  const g = game ?? {};
  const on = { streak: g.streak === true, levels: g.levels === true, trophies: g.trophies === true };
  const goal = on.streak ? g.streakGoal ?? 5 : null;
  const list = trophyList(blocks, open.length > 0);
  const toasts = h('div.sheet-toasts', { 'aria-live': 'polite' });
  let last = null;

  const parts = [];
  // Streak: the counter, then the reward button once the goal is reached.
  const stNum = h('span.bar-num', {}, '0');
  const stNote = h('span.bar-note', {}, goal ? `Goal: ${goal} in a row` : '');
  const rewardBtn = h('button.bar-btn.reward-btn', { type: 'button', hidden: true }, icon('gift'), ' Your reward');
  const streakPart = h('div.bar-part.bar-streak', {}, h('span.bar-icon', {}, icon('flame')),
    h('div.bar-text', {}, h('span.bar-label', {}, 'In a row'), h('span.bar-line', {}, stNum, ' ', stNote)), rewardBtn);
  if (on.streak) parts.push(streakPart);
  // Level: the name, the XP and a progress bar to the next level.
  const lvName = h('span.bar-num.bar-level', {}, '');
  const lvNote = h('span.bar-note', {}, '');
  const lvFill = h('span.xp-fill');
  const lvBar = h('span.xp-bar', { role: 'progressbar', 'aria-label': 'Progress to the next level', 'aria-valuemin': '0', 'aria-valuemax': '100' }, lvFill);
  const levelPart = h('div.bar-part.bar-levels', {}, h('span.bar-icon', {}, mascot('default', 'bar-mascot')),
    h('div.bar-text', {}, h('span.bar-label', {}, 'Level'), h('span.bar-line', {}, lvName, ' ', lvNote), lvBar));
  if (on.levels) parts.push(levelPart);
  // Trophies: a button to the trophy room.
  const trCount = h('span', {}, '');
  const trophyBtn = h('button.bar-btn', { type: 'button' }, icon('trophy'), ' Trophies ', trCount);
  if (on.trophies) parts.push(h('div.bar-part.bar-trophies', {}, trophyBtn));
  // Vault: its page.
  // Vaults: one button each (a mixed sheet has two, SPEC 5.6), each a cell of the bar.
  for (const v of open) {
    const vb = h('button.bar-btn.vault-btn', { type: 'button' }, icon('book'), ` ${v.label}`);
    vb.addEventListener('click', () => v.open());
    parts.push(h('div.bar-part.bar-vault', {}, vb));
  }
  const bar = parts.length ? h('div.sheet-bar', { role: 'region', 'aria-label': 'Your progress' }, parts) : null;

  const show = (d) => { root.append(d); d.showModal(); };
  const openReward = () => show(dialog(`${goal} in a row: your reward`,h('div.reward-body', {}, mascot('happy', 'dialog-mascot'), rewardBody(g.reward)), { className: 'reward-dialog' }));
  rewardBtn.addEventListener('click', openReward);
  trophyBtn.addEventListener('click', () => {
    const got = last?.trophies ?? new Set();
    show(dialog('Trophies', h('ul.trophy-list', {}, list.map((t) => h(`li.trophy${got.has(t.id) ? '.is-won' : ''}`, {},
      h('span.trophy-icon', {}, icon(got.has(t.id) ? 'trophy' : 'lock')),
      h('span', {}, h('span.trophy-name', {}, t.label), h('span.trophy-note', {}, got.has(t.id) ? t.note : `Locked. ${t.note}`))))), { className: 'trophy-dialog' }));
  });

  const toast = (title, text) => {
    const t = h('div.sheet-toast', { role: 'status' }, mascot('happy', 'toast-mascot'), h('div', {}, h('p.toast-title', {}, title), text ? h('p.toast-text', {}, text) : null));
    toasts.append(t);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 300); }, TOAST_MS);
  };

  function update(state, live) {
    if (on.streak) {
      stNum.textContent = String(state.streak);
      const reached = state.best >= goal;
      rewardBtn.hidden = !reached;
      stNote.textContent = reached ? `Best: ${state.best}` : `Goal: ${goal} in a row`;
      streakPart.classList.toggle('is-hot', state.streak >= 3);
    }
    if (on.levels) {
      const info = levelInfo(state.xp, items);
      lvName.textContent = info.name;
      lvNote.textContent = info.next ? `${state.xp} XP · next: ${info.next.name} at ${info.next.xp}` : `${state.xp} XP · top level`;
      const pct = Math.round(info.share * 100);
      lvFill.style.width = `${pct}%`;
      lvBar.setAttribute('aria-valuenow', String(pct));
    }
    if (on.trophies) trCount.textContent = `${list.filter((t) => state.trophies.has(t.id)).length} / ${list.length}`;
    if (live && last) {
      const all = news(last, state, { items, goal, blocks, vault: open.length > 0 });
      const won = all.filter((n) => n.kind === 'trophy');
      for (const n of all) {
        if (n.kind === 'goal' && on.streak) setTimeout(openReward, 600);
        if (n.kind === 'level' && on.levels) toast(`Level up: ${n.name}`, `You have ${state.xp} XP.`);
      }
      // One toast for the trophies of one check, so a level up is not pushed off the screen.
      if (on.trophies && won.length === 1) toast(`Trophy: ${won[0].label}`, won[0].note);
      if (on.trophies && won.length > 1) toast(`${won.length} new trophies`, won.map((n) => n.label).join(', '));
    }
    last = state;
  }

  return { bar, toasts, update, any: parts.length > 0 };
}
