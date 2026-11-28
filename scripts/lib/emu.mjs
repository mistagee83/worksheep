// Talking to the running emulators over REST (no dependency; never the real project): users, Firestore
// documents with the owner bypass, and callables. Shared by generate-review and pool-review.
export const PROJECT = 'mrashub';
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DB = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const FN = `http://127.0.0.1:5001/${PROJECT}/europe-west1`;
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }; // emulator rule bypass

export async function call(url, body, headers = { 'Content-Type': 'application/json' }, method = 'POST') {
  const res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url.replace(/\?.*/, '')}: HTTP ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
  return json;
}

// Firestore REST values <-> plain JS (only the shapes these scripts meet).
export const enc = (v) => (v === null ? { nullValue: null } : Number.isInteger(v) ? { integerValue: String(v) } : typeof v === 'number' ? { doubleValue: v }
  : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
    : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
      : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } });
export const dec = (v) => {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(dec);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, dec(x)]));
  return null;
};
const docOf = (d) => ({ id: d.name.split('/').pop(), ...dec({ mapValue: { fields: d.fields ?? {} } }) });
export const getDoc = async (path) => docOf(await call(`${DB}/${path}`, undefined, OWNER, 'GET'));
export const setDoc = (path, data) => call(`${DB}/${path}`, { fields: enc(data).mapValue.fields }, OWNER, 'PATCH');
/** Every document of a collection (up to 300). */
export const listDocs = async (path) => ((await call(`${DB}/${path}?pageSize=300`, undefined, OWNER, 'GET')).documents ?? []).map(docOf);

/** A new e-mail user; `verified` sets emailVerified (an admin must have it). Returns { uid, email, token }. */
export async function newUser(prefix, { verified = false } = {}) {
  const email = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const password = 'emulator-only';
  const u = await call(`${AUTH}/accounts:signUp?key=emulator`, { email, password, returnSecureToken: true });
  if (!verified) return { uid: u.localId, email, token: u.idToken };
  await call(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, { localId: u.localId, emailVerified: true }, OWNER);
  const s = await call(`${AUTH}/accounts:signInWithPassword?key=emulator`, { email, password, returnSecureToken: true });
  return { uid: u.localId, email, token: s.idToken };
}

/** Calls a callable as `user`. Returns { ok, result, error, seconds }. */
export async function callFn(name, user, data) {
  const t0 = Date.now();
  const res = await fetch(`${FN}/${name}`, {
    method: 'POST', headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ data }),
  });
  const json = await res.json().catch(() => ({}));
  const seconds = (Date.now() - t0) / 1000;
  if (!res.ok || json.error) return { ok: false, error: json.error ?? json, seconds };
  return { ok: true, result: json.result, seconds };
}

/** The price row and the admin list the Hub will hold (F8), and the starting catalogue in wsTopics. */
export async function setUpHub({ credits = 100 } = {}) {
  const admin = await newUser('admin', { verified: true });
  await setDoc('settings/credits', { prices: { 'worksheep/worksheet': 1 }, lowBalancePercent: 20 });
  await setDoc('settings/admins', { emails: [admin.email] });
  const sync = await callFn('wsSyncTopics', admin, {});
  if (!sync.ok) throw new Error(`wsSyncTopics: ${JSON.stringify(sync.error)}`);
  return { admin, sync: sync.result, credits };
}

/** A teacher with credits. */
export async function newTeacher(prefix = 'teacher', credits = 100) {
  const t = await newUser(prefix);
  await setDoc(`users/${t.uid}`, { credits: { purchased: credits } });
  return t;
}
