// Daily clean-up of student data (SPEC 10, 14/8; Hub security audit 2026-11-29, X-3). The attempts go by
// Firestore TTL 12 months after they started; this finishes the job, so that after those 12 months nothing
// names a student: a device with no attempt left leaves the edition's `nicks` and the stored analyses (with
// the examples only it gave); an edition with no attempt left loses all its analyses, `nicks` and
// `lastAttemptAt` (so it is not read again). Expired attempts the TTL has not reached yet are deleted here.
// Cheap: one range query on `lastAttemptAt` (single-field index), paged; an edition is read only in the
// month its attempts expire (engines/editions.js, retention).
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { fs, FieldValue, REGION } from './common.js';
import { sweepBefore, mayHaveExpired, retentionPlan } from './engines/editions.js';
import { withoutDevices } from './engines/analysis.js';

const PAGE = 100;
const WRITES = 400; // per batch (the limit is 500)

/** Writes in batches of WRITES: [ (batch) => void, … ]. */
async function commitAll(ops) {
  for (let i = 0; i < ops.length; i += WRITES) {
    const batch = fs().batch();
    for (const op of ops.slice(i, i + WRITES)) op(batch);
    await batch.commit();
  }
}

/** Cleans one edition. Returns { expired, gone, purged, analyses } (what changed). */
export async function sweepEdition(snap, now = Date.now()) {
  const e = snap.data();
  if (!mayHaveExpired(e, now)) return null;
  const ref = snap.ref;
  const attempts = (await ref.collection('attempts').select('deviceUid', 'deleteAt', 'startedAt', 'finishedAt').get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const plan = retentionPlan(e, attempts, now);
  if (plan.skip || (!plan.expired.length && !plan.gone.length && !plan.purge)) return null;
  const analyses = (await ref.collection('analysis').get()).docs;
  const ops = [];
  for (const id of plan.expired) ops.push((b) => b.delete(ref.collection('attempts').doc(id)));
  let changed = 0;
  for (const a of analyses) {
    if (plan.purge) { ops.push((b) => b.delete(a.ref)); changed += 1; continue; }
    const patterns = a.get('patterns') ?? [];
    const next = withoutDevices(patterns, plan.gone);
    if (JSON.stringify(next) === JSON.stringify(patterns)) continue;
    ops.push((b) => b.update(a.ref, { patterns: next }));
    changed += 1;
  }
  // Agents mode (SPEC 8.6): the game of a room ended long ago; its documents hold the students' names, so
  // they go at the first clean-up of the edition (the results stay in the attempts until those expire).
  if (e.agents === true) {
    const game = [...(await ref.collection('game').listDocuments()), ...(await ref.collection('agents').listDocuments())];
    for (const d of game) ops.push((b) => b.delete(d));
  }
  const patch = plan.purge
    ? { nicks: {}, finished: 0, lastAttemptAt: FieldValue.delete(), purgedAt: FieldValue.serverTimestamp() }
    : { ...Object.fromEntries(plan.gone.map((d) => [`nicks.${d}`, FieldValue.delete()])), finished: plan.finished };
  ops.push((b) => b.update(ref, { ...patch, updatedAt: FieldValue.serverTimestamp() }));
  await commitAll(ops);
  return { expired: plan.expired.length, gone: plan.gone.length, purged: plan.purge, analyses: changed };
}

/** Goes through the editions whose attempts may have expired by `now`. Returns a summary for the log. */
export async function sweepEditions(now = new Date()) {
  const sum = { editions: 0, changed: 0, purged: 0, expired: 0, gone: 0, analyses: 0 };
  let last = null;
  for (;;) {
    let q = fs().collection('wsEditions').where('lastAttemptAt', '<=', sweepBefore(now)).orderBy('lastAttemptAt').limit(PAGE);
    if (last) q = q.startAfter(last);
    const snap = await q.get();
    for (const d of snap.docs) {
      sum.editions += 1;
      const r = await sweepEdition(d, now.getTime());
      if (!r) continue;
      sum.changed += 1;
      if (r.purged) sum.purged += 1;
      sum.expired += r.expired;
      sum.gone += r.gone;
      sum.analyses += r.analyses;
    }
    if (snap.size < PAGE) return sum;
    last = snap.docs[snap.docs.length - 1];
  }
}

export const wsCleanup = onSchedule({ schedule: 'every day 03:30', timeZone: 'Europe/Budapest', region: REGION, timeoutSeconds: 540 }, async () => {
  const sum = await sweepEditions();
  console.log('wsCleanup', JSON.stringify(sum));
});
