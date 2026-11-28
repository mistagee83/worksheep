// Shared server helpers: Firebase handles, refusals with a reason, the teacher check (Potluck pattern).
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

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
