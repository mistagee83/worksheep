// F3 STOP gate (SPEC 13): simulated requests in the running emulators, with the mock model (free), and
// docs/pool-review.md with what the pool did: how many blocks it served and how many it generated, the
// ceiling of 10 under a teacher who asks again and again and under requests at the same moment, the
// topic seed, and the three steps of an own topic. Mock only: it refuses to run against a real model.
// Usage: npm run emulators (in another terminal), then npm run pool:review
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { getDoc, listDocs, callFn, setUpHub, newTeacher } from './lib/emu.mjs';
import { blockKeyOf } from '../engines/generate.js';

const env = new URL('../functions/.env.local', import.meta.url);
if (existsSync(env) && /^WS_MOCK_MODEL=false/m.test(readFileSync(env, 'utf8'))) {
  console.error('functions/.env.local has WS_MOCK_MODEL=false: this script makes many sheets; run it with the mock model.');
  process.exit(1);
}

const out = ['# Készlet – szimulált kérések', '', `Generálva: \`npm run pool:review\` (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC), emulátor, mock modell. Ne szerkeszd kézzel.`, ''];
const fail = (msg) => { throw new Error(msg); };

/** A sheet request; returns the worksheet document (its blocks carry `from`: pool or new). */
async function sheet(teacher, req) {
  const r = await callFn('wsCreateWorksheet', teacher, req);
  if (!r.ok) fail(`wsCreateWorksheet ${JSON.stringify(req)}: ${JSON.stringify(r.error)}`);
  return getDoc(`wsWorksheets/${r.result.worksheetId}`);
}
const versionsOf = (key) => listDocs(`wsBlockKeys/${key}/versions`);
const count = (list, status) => list.filter((v) => v.status === status).length;

async function main() {
  // A clean emulator database, so the numbers below are the same on every run (emulator only).
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/mrashub/databases/(default)/documents', { method: 'DELETE' });
  const { sync } = await setUpHub();
  out.push(`Katalógus az emulátorban: ${sync.topics} téma (új: ${sync.added}).`, '');

  // ---- 1. Many teachers, one sheet, three rounds --------------------------------------------------------
  const A = { level: 'B1', kind: 'grammar', topicId: 'grammar-present-perfect-simple', blocks: ['mcq', 'word-form', 'open-gap'] };
  const teachers = await Promise.all(Array.from({ length: 12 }, (_, i) => newTeacher(`t${i + 1}`)));
  const rounds = [];
  for (let round = 1; round <= 3; round += 1) {
    const row = { round, pool: 0, fresh: 0 };
    for (const t of teachers) {
      const s = await sheet(t, A);
      for (const b of s.blocks) row[b.from === 'pool' ? 'pool' : 'fresh'] += 1;
    }
    rounds.push(row);
    process.stdout.write(`1. round ${round}: ${row.pool} from pool, ${row.fresh} new\n`);
  }
  const keysA = A.blocks.map((type) => blockKeyOf({ ...A, type }));
  const stateA = await Promise.all(keysA.map(async (k) => ({ k, v: await versionsOf(k), key: await getDoc(`wsBlockKeys/${k}`) })));
  const totPool = rounds.reduce((a, r) => a + r.pool, 0);
  const totAll = rounds.reduce((a, r) => a + r.pool + r.fresh, 0);
  out.push('## 1. 12 tanár, ugyanaz a 3 blokkos lap, 3 körben', '',
    `Kérés: ${A.level} ${A.kind} \`${A.topicId}\`, blokkok: ${A.blocks.join(', ')}. Minden tanár körönként egyszer kéri.`, '',
    '| Kör | Készletből | Új generálás | Készletarány |', '| --- | --- | --- | --- |',
    ...rounds.map((r) => `| ${r.round} | ${r.pool} | ${r.fresh} | ${Math.round((100 * r.pool) / (r.pool + r.fresh))}% |`),
    `| **Összesen** | ${totPool} | ${totAll - totPool} | **${Math.round((100 * totPool) / totAll)}%** |`, '',
    'Elvárt (SPEC 5.1): az első 10 tanár első kérése generál (10-nél kevesebb aktív verzió), a 11. és 12. tanár első kérése már készletből jön (10 aktív); a 2. és 3. körben minden blokk készletből jön (legalább 5 aktív, és van nem látott).', '',
    '| Kulcs | Aktív | Nyugdíjas | activeCount |', '| --- | --- | --- | --- |',
    ...stateA.map((s) => `| \`${s.k}\` | ${count(s.v, 'active')} | ${count(s.v, 'retired')} | ${s.key.activeCount} |`), '');

  // ---- 2. One teacher asks again and again: the ceiling and retirement ---------------------------------
  const B = { level: 'A2', kind: 'vocab', topicId: 'vocab-food-and-drink', blocks: ['match', 'mcq', 'chips'] };
  const solo = await newTeacher('solo', 100);
  const soloRows = [];
  for (let n = 1; n <= 13; n += 1) {
    const s = await sheet(solo, B);
    soloRows.push(s.blocks.map((b) => (b.from === 'pool' ? 'készlet' : 'új')).join(', '));
  }
  const keyB = blockKeyOf({ ...B, type: 'match' });
  const vB = await versionsOf(keyB);
  const seenB = (await getDoc(`wsSeen/${solo.uid}`)).keys[keyB];
  out.push('## 2. Egy tanár 13-szor kéri ugyanazt a lapot', '',
    `Kérés: ${B.level} ${B.kind} \`${B.topicId}\`, blokkok: ${B.blocks.join(', ')}. Más tanár nem kéri ezt a kulcsot.`, '',
    '| Kérés | Blokkok |', '| --- | --- |', ...soloRows.map((r, i) => `| ${i + 1} | ${r} |`), '',
    `A \`${keyB}\` kulcs a végén: ${count(vB, 'active')} aktív, ${count(vB, 'retired')} nyugdíjas, ${vB.length} összesen; a tanár ${seenB.length} különböző verziót kapott (\`wsSeen\`), egyiket sem kétszer: ${new Set(seenB).size === seenB.length ? 'igen' : '**nem**'}.`, '',
    'Elvárt: minden kérés generál, mert a tanár a kulcs minden aktív verzióját már látta (SPEC 5.1: újabb kérésnél csak nem látott verzió jöhet); a 11. kéréstől a legrégebbi verzió nyugdíjba megy, az aktívak száma 10 marad (13 verzió: 10 aktív, 3 nyugdíjas).', '');

  // ---- 3. Requests at the same moment: the transaction keeps the ceiling ---------------------------------
  const C = { level: 'B2', kind: 'grammar', topicId: 'grammar-passive', blocks: ['mcq', 'mcq', 'error-hunt'] };
  const many = await Promise.all(Array.from({ length: 14 }, (_, i) => newTeacher(`p${i + 1}`)));
  for (const t of many.slice(0, 4)) await sheet(t, C); // 8 mcq versions (two per sheet)
  const par = await Promise.all(many.slice(4).map((t) => callFn('wsCreateWorksheet', t, C)));
  const keyC = blockKeyOf({ ...C, type: 'mcq' });
  const vC = await versionsOf(keyC);
  const kC = await getDoc(`wsBlockKeys/${keyC}`);
  const okPar = par.filter((r) => r.ok).length;
  out.push('## 3. Egyszerre érkező kérések', '',
    `Kérés: ${C.level} ${C.kind} \`${C.topicId}\`, blokkok: ${C.blocks.join(', ')} (ugyanaz a típus kétszer). 4 tanár egymás után (8 mcq-verzió), utána 10 tanár egyszerre.`, '',
    `- Egyszerre: ${okPar}/${par.length} lap jött létre${okPar < par.length ? ` (hiba: ${par.filter((r) => !r.ok).map((r) => r.error?.message ?? JSON.stringify(r.error)).join('; ')})` : ''}.`,
    `- \`${keyC}\`: ${count(vC, 'active')} aktív, ${count(vC, 'retired')} nyugdíjas, ${vC.length} összesen; activeCount ${kC.activeCount}. Elvárt: legfeljebb 10 aktív, és az activeCount egyezik.`,
    `- Egy lapon a két mcq-blokk mindig különböző verzió: ${par.filter((r) => r.ok).every((r) => r.result.blocks[0].version !== r.result.blocks[1].version) ? 'igen' : '**nem**'}.`, '');

  // ---- 4. Topic seed ---------------------------------------------------------------------------------------
  const tA = await getDoc('wsTopics/grammar-present-perfect-simple');
  const tB = await getDoc('wsTopics/vocab-food-and-drink');
  const D = { level: 'A2', kind: 'vocab', topicId: 'vocab-transport', blocks: ['text-gap', 'chips', 'match'] };
  const sheetB = await sheet(await newTeacher('seed'), D);
  const subs = await Promise.all(sheetB.blocks.filter((b) => b.from === 'new').map(async (b) => (await getDoc(`wsBlockKeys/${b.key}/versions/${b.version}`)).subtopic));
  out.push('## 4. Témamag', '',
    `- \`grammar-present-perfect-simple\`: mag a szinteken: ${Object.keys(tA.seeds ?? {}).join(', ') || '–'} (csak a kért B1-en készült).`,
    `- \`vocab-food-and-drink\`: mag: ${Object.keys(tB.seeds ?? {}).join(', ') || '–'}; ${tB.seeds?.A2?.words?.length ?? 0} szó, ${tB.seeds?.A2?.subtopics?.length ?? 0} altéma (mock).`,
    `- Új vocab-lap (${D.topicId}: ${D.blocks.join(', ')}), a blokkok altémái: ${subs.map((s) => `„${s}”`).join(', ') || '–'}; különbözők: ${new Set(subs).size === subs.length ? 'igen' : '**nem**'}.`, '');

  // ---- 5. Own topic ---------------------------------------------------------------------------------------
  const me = await newTeacher('own');
  const m = async (text, level = 'B1', kind = 'grammar') => {
    const r = await callFn('wsMatchTopic', me, { kind, level, text });
    return r.ok ? r.result : { error: r.error?.details?.reason ?? r.error?.message };
  };
  const exact = await m('Befejezett jelen');
  const fresh = await m('Phrasal verbs with get', 'B2', 'vocab');
  const again = await m('phrasal verbs with get', 'B2', 'vocab');
  const reject = await m('reject: something not for school');
  const privateSheet = fresh.topic ? await callFn('wsCreateWorksheet', me, { level: 'B2', kind: 'vocab', topicId: fresh.topic.id, blocks: ['mcq', 'match', 'chips'] }) : { ok: false };
  const other = fresh.topic ? await callFn('wsCreateWorksheet', await newTeacher('other'), { level: 'B2', kind: 'vocab', topicId: fresh.topic.id, blocks: ['mcq', 'match', 'chips'] }) : { ok: false };
  const lim = [];
  for (let i = 0; i < 21; i += 1) lim.push(await m(`made up topic number ${i}`, 'B1', 'vocab'));
  out.push('## 5. Saját téma (SPEC 5.3)', '',
    `- „Befejezett jelen” (B1 grammar): ${exact.verdict} → \`${exact.topic?.id}\`, MI nélkül: ${exact.ai === false ? 'igen' : '**nem**'}.`,
    `- „Phrasal verbs with get” (B2 vocab): ${fresh.verdict} → \`${fresh.topic?.id}\` (${fresh.topic?.status}); ugyanez újra: ${again.verdict} → \`${again.topic?.id}\` (ugyanaz: ${again.topic?.id === fresh.topic?.id ? 'igen' : '**nem**'}).`,
    `- A saját témából a tulajdonos lapot kér: ${privateSheet.ok ? 'sikerül' : `**nem sikerül** (${JSON.stringify(privateSheet.error)})`}; más tanár: ${other.ok ? '**sikerül**' : `elutasítva (${other.error?.details?.reason})`}.`,
    `- Iskolába nem való szöveg (mock: „reject”): ${reject.verdict}.`,
    `- Sebességkorlát: 21 új szöveg egy órán belül → ${lim.filter((x) => x.verdict).length} válasz, utána: ${lim.filter((x) => x.error).map((x) => x.error).join(', ') || '–'} (elvárt: óránként összesen 20 MI-hívás; a fenti új téma és elutasítás 2 hívása beleszámít, a pontos egyezés nem, így 18 válasz, utána „rate-limit”).`, '');

  const stats = await listDocs('wsStats');
  const st = stats.reduce((a, s) => ({ served: a.served + (s.blocksServed ?? 0), gen: a.gen + (s.blocksGenerated ?? 0), sheets: a.sheets + (s.sheets ?? 0) }), { served: 0, gen: 0, sheets: 0 });
  out.push('## wsStats (a teljes futás)', '', `${st.sheets} lap, ${st.served} blokk készletből, ${st.gen} frissen; készletarány ${Math.round((100 * st.served) / (st.served + st.gen))}%.`, '');

  writeFileSync(new URL('../docs/pool-review.md', import.meta.url), out.join('\n'));
  console.log('docs/pool-review.md written');
}

main().catch((e) => { console.error(e.message); process.exit(1); });
