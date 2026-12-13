// The topic catalogue on the server (SPEC 5.2-5.4): the starting catalogue into wsTopics (admin), the
// teacher's own topic (wsMatchTopic: exact match, then one cheap model call that matches, opens a private
// topic or refuses), and the topic seed that every block of a topic and level works from.
import { readFileSync } from 'node:fs';
import { defineSecret } from 'firebase-functions/params';
import { callable, fail, fs, teacher, admin, limit, FieldValue } from './common.js';
import { generateJson, prompt, levelRules, isMock, MODEL } from './llm.js';
import { LEVELS, KINDS, validate } from './engines/blocks/common.js';
import {
  checkCatalog, topicIdFor, topicKey, findTopic, MATCH_SCHEMA, checkMatchAnswer, SEED_SCHEMAS, checkSeed, mockSeed,
} from './engines/topics.js';
import { fill } from './engines/generate.js';

const GEMINI_KEY = defineSecret('WS_GEMINI_API_KEY');
const MATCH_LIMIT = 20; // per teacher per hour (SPEC 5.3)
const ATTEMPTS = 2;

const col = () => fs().collection('wsTopics');
const errorsOf = (schema, value) => validate(schema, value).map((e) => `${e.path}: ${e.message}`);

/** The starting catalogue that sync-engines copies next to this file (topics/catalog.json). */
export const catalog = () => JSON.parse(readFileSync(new URL('./topics/catalog.json', import.meta.url), 'utf8'));

/**
 * A topic the teacher may use for this kind and level: approved, or their own private one.
 * Returns { id, ref, ...data }; refuses with 'topic-unavailable' otherwise.
 */
export async function usableTopic(id, uid, { kind, level }, { follow = true } = {}) {
  const snap = await col().doc(id).get();
  const t = snap.data();
  // A topic merged into another (SPEC 12): new requests get the target; a swap on a sheet that already has
  // the merged topic keeps it (follow: false), so its blocks and its vault stay one seed.
  if (t?.status === 'merged' && t.mergedInto) {
    if (follow) return usableTopic(t.mergedInto, uid, { kind, level }, { follow: false });
    if (t.kind === kind && t.levels?.includes(level)) return { id, ref: snap.ref, ...t };
  }
  const mine = t?.status === 'private' && t.owner === uid;
  if (!t || !(t.status === 'approved' || mine) || t.kind !== kind || !t.levels?.includes(level)) fail('failed-precondition', 'topic-unavailable');
  return { id, ref: snap.ref, ...t };
}

// ---- topic seed (SPEC 5.4) ---------------------------------------------------------------------------------

/**
 * The seed of a topic at a level: the stored one, or a new one made once (no extra credit). Two requests
 * at the same time may both make one; the transaction keeps the first, and both use it. A stored seed that
 * fails today's check (a v1 seed from before the vault, SPEC 7.2; only emulator data has them) is made again.
 */
export async function ensureSeed(topic, level) {
  const { kind, name } = topic;
  const have = topic.seeds?.[level];
  if (have && checkSeed(kind, have).ok) return have;
  const p = prompt(`seed-${kind}`);
  const text = fill(p.template, { level, topic: name, levelRules: levelRules(level) }).trim();
  let errors = [];
  let seed = null;
  for (let attempt = 1; attempt <= ATTEMPTS && !seed; attempt += 1) {
    const extra = errors.length ? `\n\nYour previous answer failed these checks; fix them:\n${errors.map((e) => `- ${e}`).join('\n')}` : '';
    const { data, usage } = await generateJson({
      system: prompt('system').template, text: text + extra, schema: SEED_SCHEMAS[kind], thinking: 'low',
      mock: () => mockSeed(kind, name),
    });
    errors = [...errorsOf(SEED_SCHEMAS[kind], data), ...checkSeed(kind, data).errors];
    console.log('ws-model', JSON.stringify({ step: 'seed', kind, level, topic: topic.id, attempt, ok: !errors.length, errors: errors.slice(0, 5), model: isMock() ? 'mock' : MODEL, usage }));
    if (!errors.length) seed = data;
  }
  if (!seed) throw new Error(`seed ${topic.id} ${level}: checks failed twice (${errors.slice(0, 3).join('; ')})`);
  const stored = { ...seed, model: isMock() ? 'mock' : MODEL, promptVersion: `seed-${kind}@${p.version}+levels@${prompt('levels').version}`, createdAt: new Date() };
  return fs().runTransaction(async (tx) => {
    const now = (await tx.get(topic.ref)).get(`seeds.${level}`);
    if (now && checkSeed(kind, now).ok) return now;
    tx.update(topic.ref, { [`seeds.${level}`]: stored });
    return stored;
  });
}

// ---- the starting catalogue (admin) ------------------------------------------------------------------------

/**
 * Writes topics/catalog.json into wsTopics as approved topics (SPEC 5.2). Names, aliases and levels follow
 * the file; seeds stay. Topics not in the file are left as they are. Returns the counts.
 */
export const wsSyncTopics = callable(async (req) => {
  await admin(req);
  const cat = catalog();
  const c = checkCatalog(cat);
  if (!c.ok) fail('failed-precondition', 'bad-catalog', { errors: c.errors.slice(0, 20) });
  const existing = new Map((await col().get()).docs.map((d) => [d.id, d.data()]));
  const batch = fs().batch();
  let added = 0;
  let updated = 0;
  for (const t of cat.topics) {
    const old = existing.get(t.id);
    if (old?.adminEdited || old?.status === 'merged' || old?.status === 'banned') continue; // the admin's word wins (SPEC 12)
    const data = { kind: t.kind, name: t.name, aliases: t.aliases, levels: t.levels, status: 'approved', owner: null, catalogVersion: cat.version, updatedAt: FieldValue.serverTimestamp() };
    if (!old) { added += 1; batch.set(col().doc(t.id), { ...data, seeds: {}, createdAt: FieldValue.serverTimestamp() }); continue; }
    const same = old.name === t.name && old.status === 'approved' && old.catalogVersion === cat.version
      && JSON.stringify(old.aliases) === JSON.stringify(t.aliases) && JSON.stringify(old.levels) === JSON.stringify(t.levels);
    if (!same) { updated += 1; batch.set(col().doc(t.id), data, { merge: true }); }
  }
  await batch.commit();
  return { topics: cat.topics.length, added, updated, notInFile: [...existing.keys()].filter((id) => !cat.topics.some((t) => t.id === id)).length };
});

// ---- the teacher's own topic (SPEC 5.3) ---------------------------------------------------------------------

/** The emulator's answer: "reject" for a text with "reject" in it, otherwise a new topic of the typed name. */
function mockMatch(text, level) {
  if (/reject/i.test(text)) return { verdict: 'reject', reason: 'Mock: this is not a topic for an English worksheet.' };
  const name = text.trim().replace(/^./, (c) => c.toUpperCase());
  return { verdict: 'new', name, levels: [level], reason: 'Mock: this is a new topic.' };
}

/**
 * { kind, level, text, exclude?: [topicId] } → { verdict: 'match' | 'new' | 'reject', topic?, reason, ai }.
 * Step 1 (exact name or alias) needs no model; the client does it too, this is the safety net. Then one
 * model call: a match the teacher confirms, a new private topic (usable at once by its owner), or a refusal.
 * `exclude`: topics the teacher already said no to. No credit; at most 20 calls an hour per teacher.
 */
export const wsMatchTopic = callable(async (req) => {
  const me = teacher(req);
  const d = req.data ?? {};
  const text = typeof d.text === 'string' ? d.text.replace(/\s+/g, ' ').trim() : '';
  const exclude = Array.isArray(d.exclude) ? d.exclude.filter((x) => typeof x === 'string').slice(0, 20) : [];
  if (!KINDS.includes(d.kind) || !LEVELS.includes(d.level) || text.length < 2 || text.length > 80 || !topicKey(text)) fail('invalid-argument', 'bad-request');
  const { kind, level } = d;

  const all = (await col().where('kind', '==', kind).get()).docs.map((s) => ({ id: s.id, ...s.data() }));
  const usable = all.filter((t) => (t.status === 'approved' || (t.status === 'private' && t.owner === me.uid)) && !exclude.includes(t.id));
  const exact = findTopic(usable, text, { kind, level });
  const out = (t) => ({ id: t.id, name: t.name, levels: t.levels, status: t.status });
  if (exact) return { verdict: 'match', topic: out(exact), reason: '', ai: false };

  await limit(`match_${me.uid}`, MATCH_LIMIT, 3600e3);
  const candidates = usable.filter((t) => t.levels.includes(level));
  const p = prompt('match-topic');
  const base = fill(p.template, {
    kind, level, text: text.replace(/[<>]/g, ''),
    kindNote: kind === 'grammar' ? 'a grammar point' : 'a vocabulary field',
    candidates: candidates.map((t) => `- ${t.id}: ${t.name}`).join('\n') || '(none)',
  }).trim();
  let answer = null;
  let errors = [];
  for (let attempt = 1; attempt <= ATTEMPTS && !answer; attempt += 1) {
    const extra = errors.length ? `\n\nYour previous answer failed these checks; fix them:\n${errors.map((e) => `- ${e}`).join('\n')}` : '';
    const { data, usage } = await generateJson({
      system: 'You keep the topic catalogue of an English worksheet app for schools. Answer only with JSON that matches the given schema.',
      text: base + extra, schema: MATCH_SCHEMA, thinking: 'low', mock: () => mockMatch(text, level),
    });
    const r = checkMatchAnswer(data, candidates.map((t) => t.id));
    errors = [...errorsOf(MATCH_SCHEMA, data), ...r.errors];
    console.log('ws-model', JSON.stringify({ step: 'match-topic', kind, level, attempt, ok: !errors.length, verdict: data?.verdict, errors, model: isMock() ? 'mock' : MODEL, usage }));
    if (!errors.length) answer = r.value;
  }
  if (!answer) fail('internal', 'match-failed');
  const reason = answer.reason ?? '';
  if (answer.verdict === 'reject') return { verdict: 'reject', reason, ai: true };
  if (answer.verdict === 'match') return { verdict: 'match', topic: out(candidates.find((t) => t.id === answer.topicId)), reason, ai: true };

  // A new topic: private to its owner until an admin approves it (SPEC 5.3). The same name again gives
  // the same topic back; a catalogue topic of that name is a match; a banned one stays refused.
  let id = topicIdFor(kind, answer.name);
  const same = all.find((t) => t.id === id);
  if (same?.status === 'banned') return { verdict: 'reject', reason, ai: true };
  const target = same?.status === 'merged' ? all.find((t) => t.id === same.mergedInto && t.status === 'approved') : null;
  if (target) return { verdict: 'match', topic: out(target), reason, ai: true };
  if (same?.status === 'approved' && !exclude.includes(id)) return { verdict: 'match', topic: out(same), reason, ai: true };
  if (same?.status === 'private' && same.owner === me.uid) return { verdict: 'new', topic: out(same), reason, ai: true };
  if (same) id = `${id}-${col().doc().id.slice(0, 6).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`;
  const levels = answer.levels.includes(level) ? answer.levels : LEVELS.filter((l) => l === level || answer.levels.includes(l));
  const topic = {
    kind, name: answer.name, aliases: topicKey(text) === topicKey(answer.name) ? [] : [text], levels,
    status: 'private', owner: me.uid, seeds: {}, createdAt: FieldValue.serverTimestamp(), promptVersion: `match-topic@${p.version}`,
  };
  await col().doc(id).set(topic);
  return { verdict: 'new', topic: { id, name: topic.name, levels, status: 'private' }, reason, ai: true };
}, { secrets: [GEMINI_KEY], timeoutSeconds: 60 });
