// The app's admin (SPEC 12): the teacher page's #/admin view calls these. Access: the Hub's
// settings/admins.emails with a verified e-mail (common.js admin()). Every read and write of the admin goes
// through here, so the Firestore rules stay closed (wsSamples, wsReports, wsTopics of other teachers).
import { FieldPath } from 'firebase-admin/firestore';
import { callable, fail, fs, admin, FieldValue } from './common.js';
import { readSampleFiles, dropSampleCache } from './samples.js';
import { retirees } from './engines/pool.js';
import { checkSample, checkTopicEdit, mergedAliases, overviewOf, groupReports } from './engines/admin.js';

const ms = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : 0);
const idOk = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(id);
const keyOk = (k) => typeof k === 'string' && /^[a-z0-9_-]{5,200}$/.test(k);
const versionRef = (key, v) => fs().doc(`wsBlockKeys/${key}/versions/${v}`);

// ---- overview -----------------------------------------------------------------------------------------------

/** {} → { days, total, keys: [{ key, activeCount }], counts }. The last 30 days of wsStats and the pool. */
export const wsAdminOverview = callable(async (req) => {
  await admin(req);
  const [stats, keys, open, privateTopics, samples] = await Promise.all([
    // The last 30 days by document id (YYYY-MM-DD); Firestore has no descending id scan.
    fs().collection('wsStats').where(FieldPath.documentId(), '>=', new Date(Date.now() - 29 * 86400e3).toISOString().slice(0, 10)).get(),
    fs().collection('wsBlockKeys').get(),
    fs().collection('wsReports').where('status', '==', 'open').get(),
    fs().collection('wsTopics').where('status', '==', 'private').get(),
    fs().collection('wsSamples').get(),
  ]);
  const { rows, total } = overviewOf(stats.docs.map((d) => ({ id: d.id, ...d.data() })));
  const list = keys.docs.map((d) => ({ key: d.id, activeCount: d.get('activeCount') ?? 0 })).sort((a, b) => b.activeCount - a.activeCount);
  return {
    days: rows, total,
    keys: list.slice(0, 300),
    counts: {
      keys: list.length, full: list.filter((k) => k.activeCount >= 10).length, versions: list.reduce((s, k) => s + k.activeCount, 0),
      openReports: open.size, privateTopics: privateTopics.size, samples: samples.size, activeSamples: samples.docs.filter((d) => d.get('active')).length,
    },
  };
});

// ---- samples (SPEC 6.1, 12) ----------------------------------------------------------------------------------

/**
 * { action, ... } →
 * - list → { samples: [{ id, active, source, from?, block }] }
 * - import → { added }: the built-in sample sheets (samples/) as wsSamples, once (id builtin-<sheet>-<n>)
 * - save { id?, block, active? } → { id }: a new or edited sample, after checkSample()
 * - toggle { id, active } → { ok }
 * - promote { key, version } → { id }: a pool version becomes a sample (source 'promoted')
 */
export const wsAdminSamples = callable(async (req) => {
  const me = await admin(req);
  const d = req.data ?? {};
  const col = fs().collection('wsSamples');
  const now = FieldValue.serverTimestamp();
  if (d.action === 'list') {
    const s = await col.get();
    return { samples: s.docs.map((x) => ({ id: x.id, active: x.get('active') === true, source: x.get('source') ?? '', from: x.get('from') ?? null, block: x.get('block'), updatedAt: ms(x.get('updatedAt')) })) };
  }
  if (d.action === 'import') {
    const existing = new Set((await col.get()).docs.map((x) => x.id));
    const batch = fs().batch();
    let added = 0;
    for (const sheet of readSampleFiles()) {
      sheet.blocks.forEach((b, i) => {
        const id = `builtin-${sheet.id}-${i + 1}`.replace(/[^A-Za-z0-9_-]/g, '-');
        if (existing.has(id)) return;
        added += 1;
        batch.set(col.doc(id), { ...meta(b), block: b, active: true, source: 'builtin', createdAt: now, updatedAt: now, by: me.uid });
      });
    }
    await batch.commit();
    dropSampleCache();
    return { added };
  }
  if (d.action === 'save') {
    const c = checkSample(d.block);
    if (!c.ok) fail('invalid-argument', 'bad-sample', { errors: c.errors.slice(0, 20) });
    const ref = d.id ? col.doc(d.id) : col.doc();
    if (d.id && (!idOk(d.id) || !(await ref.get()).exists)) fail('not-found', 'no-sample');
    await ref.set({ ...meta(c.value), block: c.value, active: d.active !== false, updatedAt: now, by: me.uid, ...(d.id ? {} : { source: 'upload', createdAt: now }) }, { merge: true });
    dropSampleCache();
    return { id: ref.id };
  }
  if (d.action === 'toggle') {
    if (!idOk(d.id) || typeof d.active !== 'boolean') fail('invalid-argument', 'bad-request');
    const ref = col.doc(d.id);
    if (!(await ref.get()).exists) fail('not-found', 'no-sample');
    await ref.update({ active: d.active, updatedAt: now });
    dropSampleCache();
    return { ok: true };
  }
  if (d.action === 'promote') {
    if (!keyOk(d.key) || !idOk(d.version)) fail('invalid-argument', 'bad-request');
    const v = await versionRef(d.key, d.version).get();
    if (!v.exists) fail('not-found', 'no-version');
    const c = checkSample(v.get('block'));
    if (!c.ok) fail('failed-precondition', 'bad-sample', { errors: c.errors.slice(0, 20) });
    const ref = col.doc(`promoted-${d.version}`);
    await ref.set({ ...meta(c.value), block: c.value, active: true, source: 'promoted', from: { key: d.key, version: d.version }, createdAt: now, updatedAt: now, by: me.uid });
    dropSampleCache();
    return { id: ref.id };
  }
  fail('invalid-argument', 'bad-request');
});
const meta = (b) => ({ type: b.type, kind: b.kind, level: b.level });

// ---- topics (SPEC 5.2, 5.3, 12) ------------------------------------------------------------------------------

/**
 * { action, ... } →
 * - list → { topics: [{ id, kind, name, aliases, levels, status, owner, mergedInto, seeds: [levels], createdAt }] }
 * - save { id, name, aliases, levels } → { ok } (any live topic; marked adminEdited, so wsSyncTopics keeps it)
 * - approve { id } → { ok }: a private topic joins the shared list (owner → createdBy)
 * - merge { id, into } → { ok }: the topic is 'merged' into an approved one; its names become the target's aliases
 * - ban { id } → { ok }
 */
export const wsAdminTopics = callable(async (req) => {
  await admin(req);
  const d = req.data ?? {};
  const col = fs().collection('wsTopics');
  const now = FieldValue.serverTimestamp();
  if (d.action === 'list') {
    const s = await col.get();
    return {
      topics: s.docs.map((x) => {
        const t = x.data();
        return { id: x.id, kind: t.kind, name: t.name, aliases: t.aliases ?? [], levels: t.levels ?? [], status: t.status, owner: t.owner ?? null, createdBy: t.createdBy ?? null, mergedInto: t.mergedInto ?? null, seeds: Object.keys(t.seeds ?? {}), adminEdited: t.adminEdited === true, createdAt: ms(t.createdAt) };
      }),
    };
  }
  if (!idOk(d.id)) fail('invalid-argument', 'bad-request');
  const ref = col.doc(d.id);
  const snap = await ref.get();
  if (!snap.exists) fail('not-found', 'no-topic');
  const t = snap.data();
  const live = async (kind) => (await col.where('kind', '==', kind).get()).docs
    .map((x) => ({ id: x.id, ...x.data() }))
    .filter((x) => x.id !== d.id && (x.status === 'approved' || x.status === 'private'));

  if (d.action === 'save') {
    const c = checkTopicEdit(d, await live(t.kind));
    if (!c.ok) fail('invalid-argument', 'bad-topic', { errors: c.errors });
    await ref.update({ ...c.value, adminEdited: true, updatedAt: now });
    return { ok: true };
  }
  if (d.action === 'approve') {
    if (t.status !== 'private') fail('failed-precondition', 'not-private');
    const c = checkTopicEdit(t, (await live(t.kind)).filter((x) => x.status === 'approved'));
    if (!c.ok) fail('failed-precondition', 'bad-topic', { errors: c.errors });
    await ref.update({ status: 'approved', owner: null, createdBy: t.owner ?? null, approvedAt: now, updatedAt: now });
    return { ok: true };
  }
  if (d.action === 'merge') {
    if (!idOk(d.into) || d.into === d.id) fail('invalid-argument', 'bad-request');
    if (t.status !== 'private' && t.status !== 'approved') fail('failed-precondition', 'not-live');
    const tRef = col.doc(d.into);
    await fs().runTransaction(async (tx) => {
      const target = (await tx.get(tRef)).data();
      if (!target || target.status !== 'approved' || target.kind !== t.kind) fail('failed-precondition', 'bad-target');
      tx.update(tRef, { aliases: mergedAliases(target, t), adminEdited: true, updatedAt: now });
      tx.update(ref, { status: 'merged', mergedInto: d.into, mergedAt: now, updatedAt: now });
    });
    return { ok: true };
  }
  if (d.action === 'ban') {
    await ref.update({ status: 'banned', bannedAt: now, updatedAt: now });
    return { ok: true };
  }
  fail('invalid-argument', 'bad-request');
});

// ---- reports (SPEC 6.4, 12) ----------------------------------------------------------------------------------

/**
 * { action, ... } →
 * - list → { groups: [{ key, version, count, notes, status, reports, block }] }: the versions with open reports
 * - ban { key, version } → { ok }: the version never comes back; its reports close
 * - release { key, version } → { ok }: active again, the counter is 0, the reports are 'dismissed'; at the
 *   10-version ceiling the pool rule retires one (5.1)
 */
export const wsAdminReports = callable(async (req) => {
  await admin(req);
  const d = req.data ?? {};
  const reports = fs().collection('wsReports');
  const now = FieldValue.serverTimestamp();
  if (d.action === 'list') {
    const open = (await reports.where('status', '==', 'open').get()).docs.map((x) => ({ ...x.data(), at: ms(x.get('updatedAt') ?? x.get('createdAt')) }));
    const groups = groupReports(open);
    const versions = await Promise.all(groups.map((g) => versionRef(g.key, g.version).get()));
    return {
      groups: groups.map((g, i) => ({ ...g, status: versions[i].get('status') ?? 'missing', reports: versions[i].get('reports') ?? 0, block: versions[i].get('block') ?? null })),
    };
  }
  if (!keyOk(d.key) || !idOk(d.version)) fail('invalid-argument', 'bad-request');
  const vRef = versionRef(d.key, d.version);
  const kRef = fs().doc(`wsBlockKeys/${d.key}`);
  const open = await reports.where('blockKey', '==', d.key).where('version', '==', d.version).get();
  if (d.action === 'ban') {
    await fs().runTransaction(async (tx) => {
      const v = await tx.get(vRef);
      if (!v.exists) fail('not-found', 'no-version');
      tx.update(vRef, { status: 'banned', bannedAt: now });
      if (v.get('status') === 'active') tx.set(kRef, { activeCount: FieldValue.increment(-1), updatedAt: now }, { merge: true });
      for (const r of open.docs) if (r.get('status') === 'open') tx.update(r.ref, { status: 'closed', closedAt: now });
    });
    return { ok: true };
  }
  if (d.action === 'release') {
    const active = await fs().collection(`wsBlockKeys/${d.key}/versions`).where('status', '==', 'active').get();
    await fs().runTransaction(async (tx) => {
      const v = await tx.get(vRef);
      if (!v.exists) fail('not-found', 'no-version');
      if (v.get('status') === 'active') fail('failed-precondition', 'already-active');
      const others = active.docs.filter((x) => x.id !== d.version).map((x) => ({ id: x.id, createdAt: ms(x.get('createdAt')), reports: x.get('reports') ?? 0 }));
      const out = retirees(others, 1);
      for (const id of out) tx.update(versionRef(d.key, id), { status: 'retired', retiredAt: now });
      tx.update(vRef, { status: 'active', reports: 0, releasedAt: now });
      tx.set(kRef, { activeCount: others.length - out.length + 1, updatedAt: now }, { merge: true });
      for (const r of open.docs) if (r.get('status') === 'open') tx.update(r.ref, { status: 'dismissed', dismissedAt: now });
    });
    return { ok: true };
  }
  fail('invalid-argument', 'bad-request');
});
