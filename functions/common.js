// Shared server helpers: Firebase handles, refusals with a reason, the teacher check (Potluck pattern).
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { hasAccess } from './engines/hub/entitlements.js';

if (!getApps().length) initializeApp();
let firestore = null;
export const fs = () => {
  if (!firestore) {
    firestore = getFirestore();
    firestore.settings({ ignoreUndefinedProperties: true });
  }
  return firestore;
};
export { FieldValue };

export const APP = 'worksheep';
export const REGION = 'europe-west1';

/** A callable in this codebase's region. All Worksheep functions are callables named ws*. */
export const callable = (handler, options = {}) => onCall({ region: REGION, ...options }, handler);

/** Refuses a call; the client reads `details.reason`. */
export const fail = (code, reason, extra = {}) => { throw new HttpsError(code, reason, { reason, ...extra }); };

/** A teacher: signed in and not anonymous (students are anonymous, SPEC 8.2). */
export function teacher(req) {
  if (!req.auth) fail('unauthenticated', 'sign-in');
  const t = req.auth.token ?? {};
  if (t.firebase?.sign_in_provider === 'anonymous') fail('permission-denied', 'teacher-only');
  return { uid: req.auth.uid };
}

/** An admin of the Hub (settings/admins.emails, verified e-mail), as the Hub's own functions check it. */
export async function admin(req) {
  const me = teacher(req);
  const email = req.auth.token.email;
  if (!email || req.auth.token.email_verified !== true) fail('permission-denied', 'admin-only');
  const admins = (await fs().doc('settings/admins').get()).data()?.emails ?? [];
  if (!admins.includes(email)) fail('permission-denied', 'admin-only');
  return me;
}

/**
 * A rate limit (wsLimits, TTL on deleteAt): at most `max` calls per `windowMs` for `id`, counted in a
 * transaction. Refuses with 'rate-limit' over the limit.
 */
export async function limit(id, max, windowMs) {
  const slot = Math.floor(Date.now() / windowMs);
  const ref = fs().doc(`wsLimits/${id}_${slot}`);
  const ok = await fs().runTransaction(async (tx) => {
    const count = (await tx.get(ref)).get('count') ?? 0;
    if (count >= max) return false;
    tx.set(ref, { count: count + 1, deleteAt: new Date((slot + 1) * windowMs + 86400e3) }, { merge: true });
    return true;
  });
  if (!ok) fail('resource-exhausted', 'rate-limit', { max });
}

/** Whether the teacher has the Hub pass for Worksheep (entitlements 'worksheep' or 'all', SPEC 9, 14/11). */
export async function hubPass(uid) {
  const u = (await fs().doc(`users/${uid}`).get()).data();
  return hasAccess(u?.entitlements, APP);
}

/** Today's stats document (wsStats/{YYYY-MM-DD}, UTC), for the admin pool overview (SPEC 12). */
export const statsRef = () => fs().doc(`wsStats/${new Date().toISOString().slice(0, 10)}`);
