// A teacher's worksheet settings with no Firebase and no network (SPEC 3, 3.1, 3.2, 7, 7.1): the title,
// the look (skin, game options, vault), and the price of a block swap. The configurator (browser) and the functions
// (wsCreateWorksheet, wsUpdateWorksheet, wsSwapBlock) check with the same code.

/** Sheet skins (SPEC 11.2): the Hub look (default) and the 5 alternatives the owner chose in F7. */
export const SKINS = Object.freeze([
  { id: 'hub', label: 'Hub' },
  { id: 'notebook', label: 'Notebook' },
  { id: 'comic', label: 'Comic' },
  { id: 'meadow', label: 'Meadow' },
  { id: 'night', label: 'Night' },
  { id: 'arcade', label: 'Arcade' },
]);
export const SKIN_IDS = Object.freeze(SKINS.map((s) => s.id));

/** Game options (SPEC 7.1): any mix of them on one worksheet (14/6). */
export const GAME_OPTIONS = Object.freeze([
  { id: 'streak', label: 'Streak', note: 'A counter of correct answers in a row. Reaching the goal opens your reward.' },
  { id: 'levels', label: 'Level up', note: 'Points for every correct answer and new levels on the way.' },
  { id: 'trophies', label: 'Trophies', note: 'Trophies for a perfect block, a finished sheet and more.' },
]);
export const GAME_IDS = Object.freeze(GAME_OPTIONS.map((g) => g.id));

/** The vault (SPEC 7.2): a page of the topic's rules or words; a lightbulb on each item opens its part. */
export const VAULT = Object.freeze({
  grammar: { label: 'Grammar vault', note: 'A page with the rules of this topic. A lightbulb next to each item opens the rule it tests.' },
  vocab: { label: 'Vocab vault', note: 'A page with the words of this topic, their meanings and examples. A lightbulb next to each item opens its word.' },
  // A mixed sheet has both (SPEC 5.6).
  mixed: { label: 'Grammar vault and Vocab vault', note: 'Two pages: the rules of the grammar topic and the words of the vocabulary topic. A lightbulb next to each item opens its rule or its word.' },
});

/** Streak goal: correct answers in a row. */
export const STREAK_GOAL = Object.freeze({ min: 3, max: 20, default: 5 });
/** Reward kinds (SPEC 7.1). An image is uploaded by the teacher's browser (WebP, at most 2 MB) to
    rewardPath(); the function checks the file and adds its download link (reward.image), never the browser. */
export const REWARD_KINDS = Object.freeze(['text', 'link', 'image']);
export const REWARD_IMAGE_MAX = 2 * 1024 * 1024;
export const REWARD_IMAGE_TYPE = 'image/webp';
/** The Storage path of a worksheet's image reward (SPEC 7.1). */
export const rewardPath = (uid, worksheetId) => `ws/rewards/${uid}/${worksheetId}.webp`;
export const REWARD_TEXT_MAX = 200;
export const REWARD_URL_MAX = 500;
export const TITLE_MAX = 80;

/** Swaps per worksheet without a credit (SPEC 3.2, 9). */
export const FREE_SWAPS = 2;

/** Credits a swap costs when the sheet has had `swaps` swaps: the first FREE_SWAPS are free, then the price. */
export const swapCost = (swaps, price = 1) => ((Number(swaps) || 0) < FREE_SWAPS ? 0 : price);
/** Free swaps left on a sheet. */
export const freeSwapsLeft = (swaps) => Math.max(0, FREE_SWAPS - (Number(swaps) || 0));

export const DEFAULT_LOOK = Object.freeze({ skin: 'hub', game: Object.freeze({ streak: false, levels: false, trophies: false }), vault: false });

const clean = (s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');

/** An https link (the reward opens it in a new tab, SPEC 7.1). */
export function isHttpsUrl(s) {
  if (typeof s !== 'string' || s.length > REWARD_URL_MAX) return false;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && Boolean(u.hostname) && !u.username && !u.password;
  } catch { return false; }
}

/**
 * The first title of a sheet: the topic's name; on a mixed sheet "<grammar topic>: <vocabulary topic>" (SPEC 5.6),
 * cut at a word to fit TITLE_MAX.
 */
export function sheetTitle(topic, contextTopic = null) {
  const full = clean(contextTopic ? `${topic}: ${contextTopic}` : topic);
  if (full.length <= TITLE_MAX) return full;
  const cut = full.slice(0, TITLE_MAX - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 40 ? cut.lastIndexOf(' ') : cut.length).replace(/[\s:,]+$/, '')}…`;
}

/** The title: 1-80 characters after trimming. Returns { ok, errors, value }. */
export function checkTitle(input) {
  const value = clean(input);
  const errors = [];
  if (!value) errors.push('title: empty');
  else if (value.length > TITLE_MAX) errors.push(`title: longer than ${TITLE_MAX} characters`);
  return { ok: !errors.length, errors, value };
}

/**
 * The look: { skin, game: { streak, levels, trophies, streakGoal?, reward? }, vault }. The game options are
 * switches that combine; the goal and the reward are kept only with the streak on. Returns { ok, errors, value }.
 */
export function checkLook(input) {
  const v = input && typeof input === 'object' ? input : {};
  const g = v.game && typeof v.game === 'object' ? v.game : {};
  const errors = [];
  const skin = v.skin ?? DEFAULT_LOOK.skin;
  if (!SKIN_IDS.includes(skin)) errors.push(`skin: not one of ${SKIN_IDS.join(', ')}`);
  const flag = (val, path) => {
    if (val === undefined) return false;
    if (typeof val !== 'boolean') errors.push(`${path}: true or false`);
    return val === true;
  };
  const game = Object.fromEntries(GAME_IDS.map((id) => [id, flag(g[id], `game.${id}`)]));
  const vault = flag(v.vault, 'vault');
  if (game.streak) {
    const goal = g.streakGoal ?? STREAK_GOAL.default;
    if (!Number.isInteger(goal) || goal < STREAK_GOAL.min || goal > STREAK_GOAL.max) errors.push(`game.streakGoal: a whole number ${STREAK_GOAL.min}-${STREAK_GOAL.max}`);
    game.streakGoal = goal;
    const r = g.reward && typeof g.reward === 'object' ? g.reward : {};
    const text = clean(r.text);
    if (text.length > REWARD_TEXT_MAX) errors.push(`game.reward.text: longer than ${REWARD_TEXT_MAX} characters`);
    if (r.kind === 'text') {
      if (!text) errors.push('game.reward.text: empty');
      game.reward = { kind: 'text', text };
    } else if (r.kind === 'image') {
      // The caption is optional; the link to the file is added by the function (attachRewardImage).
      game.reward = { kind: 'image', text };
    } else if (r.kind === 'link') {
      const url = typeof r.url === 'string' ? r.url.trim() : '';
      if (!isHttpsUrl(url)) errors.push('game.reward.url: not an https link');
      game.reward = { kind: 'link', url, text };
    } else {
      errors.push(`game.reward.kind: not one of ${REWARD_KINDS.join(', ')}`);
    }
  }
  return { ok: !errors.length, errors, value: { skin, game, vault } };
}

/** The game options and the vault switched on, as labels for a summary line ("Streak, Trophies, Grammar vault"). */
export function lookLabels(look, kind) {
  const out = GAME_OPTIONS.filter((o) => look?.game?.[o.id] === true).map((o) => o.label);
  if (look?.vault === true && VAULT[kind]) out.push(VAULT[kind].label);
  return out;
}
