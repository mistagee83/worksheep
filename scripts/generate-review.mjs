// Drives wsCreateWorksheet in the running emulators and writes docs/generated-review.md: every generated
// block with its key, plus token use and cost per block (SPEC 13, F2 STOP gate: 20 generated blocks).
// The emulators must run (npm run emulators). Mock by default; a real model call needs
// WS_MOCK_MODEL=false in functions/.env.local and WS_GEMINI_API_KEY in functions/.secret.local.
// Usage: npm run generate:review [-- --out docs/generated-review.md]
// Talks to the emulators over REST only (no dependency); never touches the real project.
import { writeFileSync } from 'node:fs';
import { blockLines } from './lib/block-md.mjs';
import { sumUsage, costOf } from '../engines/generate.js';

const PROJECT = 'mrashub';
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DB = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const FN = `http://127.0.0.1:5001/${PROJECT}/europe-west1`;
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }; // emulator rule bypass

// gemini-3.8-flash, USD per 1M tokens (thinking billed as output). Source: aistudio.google.com/docs/pricing,
// paid tier, checked 2026-11-15 (Hubbaloo functions/llm/prices.json). Introductory until 2026-12-31.
const PRICES = { now: { input: 0.75, output: 3.75 }, from2027: { input: 1.5, output: 7.5 } };

// 4 sheets × 5 blocks = 20 blocks: every type in grammar and in vocab, levels A2-C1, topics not in samples/.
const PLAN = [
  { level: 'A2', kind: 'grammar', topic: 'Past simple', blocks: ['mcq', 'word-form', 'open-gap', 'chips', 'error-hunt'] },
  { level: 'B1', kind: 'vocab', topic: 'Travel and holidays', blocks: ['match', 'mcq', 'text-gap', 'word-form', 'chips'] },
  { level: 'B2', kind: 'grammar', topic: 'The passive', blocks: ['text-gap', 'match', 'mcq', 'error-hunt', 'word-form'] },
  { level: 'C1', kind: 'vocab', topic: 'The environment', blocks: ['open-gap', 'error-hunt', 'match', 'text-gap', 'chips'] },
];

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const outFile = arg('out', 'docs/generated-review.md');

async function call(url, body, headers = { 'Content-Type': 'application/json' }, method = 'POST') {
  const res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${url.replace(/\?.*/, '')}: HTTP ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
  return json;
}

// Firestore REST values <-> plain JS (only the shapes this script meets).
const enc = (v) => (Number.isInteger(v) ? { integerValue: String(v) } : typeof v === 'number' ? { doubleValue: v }
  : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v }
    : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
      : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } });
const dec = (v) => {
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
const getDoc = async (path) => dec({ mapValue: { fields: (await call(`${DB}/${path}`, undefined, OWNER, 'GET')).fields } });
const setDoc = (path, data) => call(`${DB}/${path}`, { fields: enc(data).mapValue.fields }, OWNER, 'PATCH');

async function main() {
  // A fresh teacher with credits, and the price row the Hub's settings/credits will get in F8.
  const email = `review-${Date.now()}@example.test`;
  const user = await call(`${AUTH}/accounts:signUp?key=emulator`, { email, password: 'review-only', returnSecureToken: true });
  await setDoc('settings/credits', { prices: { 'worksheep/worksheet': 1 }, lowBalancePercent: 20 });
  await setDoc(`users/${user.localId}`, { credits: { purchased: 100 } });

  const sheets = [];
  for (const req of PLAN) {
    const t0 = Date.now();
    process.stdout.write(`${req.level} ${req.kind} "${req.topic}" (${req.blocks.length} blocks)… `);
    const res = await fetch(`${FN}/wsCreateWorksheet`, {
      method: 'POST', headers: { Authorization: `Bearer ${user.idToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ data: req }),
    });
    const json = await res.json().catch(() => ({}));
    const seconds = (Date.now() - t0) / 1000;
    if (!res.ok || json.error) {
      console.log(`failed (${seconds.toFixed(0)} s): ${JSON.stringify(json.error ?? json).slice(0, 300)}`);
      sheets.push({ req, error: json.error ?? json, seconds });
      continue;
    }
    const { worksheetId, blocks } = json.result;
    const versions = await Promise.all(blocks.map((b) => getDoc(`wsBlockKeys/${b.key}/versions/${b.version}`)));
    console.log(`ok (${seconds.toFixed(0)} s)`);
    sheets.push({ req, worksheetId, seconds, versions });
  }
  const credits = (await getDoc(`users/${user.localId}`)).credits;

  // ---- Markdown ----------------------------------------------------------------------------------------
  const all = sheets.flatMap((s) => s.versions ?? []);
  const model = [...new Set(all.map((v) => v.model))].join(', ') || '–';
  const fmt = (n) => (n == null ? '–' : n.toLocaleString('en-US'));
  const usd = (n) => (n == null ? '–' : `$${n.toFixed(4)}`);
  const out = [
    '# Generált blokkok – átnézésre', '',
    `Generálva: \`npm run generate:review\` (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC), modell: ${model}. Ne szerkeszd kézzel.`, '',
    `${all.length} blokk ${sheets.length} lapon; sikertelen lap: ${sheets.filter((s) => s.error).length}. Kredit a végén: ${credits?.purchased ?? '?'} (indult: 100, lapanként 1, sikertelennél visszaírva).`, '',
    '## Tokenek és költség', '',
    `Ár: gemini-3.8-flash, 1M tokenre ${PRICES.now.input} / ${PRICES.now.output} USD (bemenet / kimenet, a gondolkodás kimenetnek számít), 2027-től ${PRICES.from2027.input} / ${PRICES.from2027.output} USD.`, '',
    '| Lap | Blokk | Próbálkozás | Bemenet | Kimenet | Gondolkodás | Költség most | 2027-től |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  sheets.forEach((s, n) => (s.versions ?? []).forEach((v) => {
    const u = v.usage;
    out.push(`| ${n + 1} | \`${v.block.type}\` | ${v.attempts} | ${fmt(u.tokensIn)} | ${fmt(u.tokensOut)} | ${fmt(u.tokensThinking)} | ${usd(costOf(u, PRICES.now))} | ${usd(costOf(u, PRICES.from2027))} |`);
  }));
  const total = sumUsage(all.map((v) => v.usage));
  const per = all.length ? { tokensIn: total.tokensIn / all.length, tokensOut: total.tokensOut / all.length, tokensThinking: total.tokensThinking / all.length } : null;
  out.push(
    `| **Összesen** | ${all.length} | ${all.reduce((a, v) => a + v.attempts, 0)} | ${fmt(total.tokensIn)} | ${fmt(total.tokensOut)} | ${fmt(total.tokensThinking)} | ${usd(costOf(total, PRICES.now))} | ${usd(costOf(total, PRICES.from2027))} |`,
    per ? `| **Blokkonként átlag** | | | ${fmt(Math.round(per.tokensIn))} | ${fmt(Math.round(per.tokensOut))} | ${fmt(Math.round(per.tokensThinking))} | ${usd(costOf(per, PRICES.now))} | ${usd(costOf(per, PRICES.from2027))} |` : '',
    '',
  );
  sheets.forEach((s, n) => {
    out.push(`## ${n + 1}. ${s.req.topic} (${s.req.level} ${s.req.kind}) – ${s.seconds.toFixed(0)} s`, '');
    if (s.error) { out.push(`**Sikertelen:** \`${JSON.stringify(s.error).slice(0, 300)}\``, ''); return; }
    s.versions.forEach((v, i) => out.push(...blockLines(v.block, `### ${n + 1}.${i + 1}`)));
  });
  writeFileSync(new URL(`../${outFile}`, import.meta.url), out.join('\n'));
  console.log(`${outFile}: ${all.length} blocks, ${sheets.filter((s) => s.error).length} failed sheets`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
