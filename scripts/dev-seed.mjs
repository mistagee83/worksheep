// Gets the running emulators ready for trying the teacher page by hand (never the real project): the price
// rows the Hub will hold (worksheep/worksheet, worksheep/regenerate, worksheep/analysis, worksheep/follow-up, worksheep/source), an admin, the starting topic
// catalogue in wsTopics, and 100 credits for the emulator test teacher (the sign-in page's emulator button).
// Usage: npm run emulators (in one terminal), then npm run dev:seed.
import { call, setDoc, newUser, callFn, PROJECT } from './lib/emu.mjs';

const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const TEST_TEACHER = { email: 'test-teacher@worksheep.test', password: 'emulator-only-teacher' };
const CREDITS = 100;

async function testTeacher() {
  try {
    return await call(`${AUTH}/accounts:signInWithPassword?key=emulator`, { ...TEST_TEACHER, returnSecureToken: true });
  } catch {
    return call(`${AUTH}/accounts:signUp?key=emulator`, { ...TEST_TEACHER, returnSecureToken: true });
  }
}

const admin = await newUser('admin', { verified: true });
await setDoc('settings/credits', { prices: { 'worksheep/worksheet': 1, 'worksheep/regenerate': 1, 'worksheep/analysis': 1, 'worksheep/follow-up': 1, 'worksheep/source': 2 }, lowBalancePercent: 20 });
await setDoc('settings/admins', { emails: [admin.email] });
const sync = await callFn('wsSyncTopics', admin, {});
if (!sync.ok) throw new Error(`wsSyncTopics: ${JSON.stringify(sync.error)}`);
const t = await testTeacher();
// The test teacher is also an admin (verified e-mail, settings/admins), so the #/admin view can be tried (SPEC 12).
await call(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, { localId: t.localId, emailVerified: true }, { Authorization: 'Bearer owner', 'Content-Type': 'application/json' });
await setDoc('settings/admins', { emails: [admin.email, TEST_TEACHER.email] });
// The test teacher has the Hub pass (the mistake analysis needs it, SPEC 9).
await setDoc(`users/${t.localId}`, { email: TEST_TEACHER.email, credits: { purchased: CREDITS }, entitlements: { worksheep: { status: 'active', source: 'admin' } } });
console.log(`Emulator (${PROJECT}) ready: ${sync.result.topics} topics, prices set, ${TEST_TEACHER.email} has ${CREDITS} credits.`);
console.log('Open http://localhost:5177/teacher.html and use "Emulator: sign in as the test teacher".');
