// Drives wsCreateWorksheet in the running emulators and writes docs/generated-review.md: every generated
// block with its key, plus token use and cost per block (SPEC 13, F2 STOP gate: 20 generated blocks).
// The emulators must run (npm run emulators). Mock by default; a real model call needs
// WS_MOCK_MODEL=false in functions/.env.local and WS_GEMINI_API_KEY in functions/.secret.local.
// Usage: npm run generate:review [-- --out docs/generated-review.md] [-- --only 1,3] [-- --plan a1]
// Talks to the emulators over REST only (no dependency); never touches the real project.
import { writeFileSync } from 'node:fs';
import { blockLines } from './lib/block-md.mjs';
import { sumUsage, costOf } from '../engines/generate.js';
import { getDoc, callFn, setUpHub, newTeacher } from './lib/emu.mjs';

// gemini-3.8-flash, USD per 1M tokens (thinking billed as output). Source: aistudio.google.com/docs/pricing,
// paid tier, checked 2026-11-15 (Hubbaloo functions/llm/prices.json). Introductory until 2026-12-31.
const PRICES = { now: { input: 0.75, output: 3.75 }, from2027: { input: 1.5, output: 7.5 } };

// 4 sheets × 5 blocks = 20 blocks: every type in grammar and in vocab, levels A2-C1, topics not in samples/.
const PLAN = [
  { level: 'A2', kind: 'grammar', topicId: 'grammar-past-simple', blocks: ['mcq', 'word-form', 'open-gap', 'chips', 'error-hunt'] },
  { level: 'B1', kind: 'vocab', topicId: 'vocab-travel-and-holidays', blocks: ['match', 'mcq', 'text-gap', 'word-form', 'chips'] },
  { level: 'B2', kind: 'grammar', topicId: 'grammar-passive', blocks: ['text-gap', 'match', 'mcq', 'error-hunt', 'word-form'] },
  { level: 'C1', kind: 'vocab', topicId: 'vocab-environment', blocks: ['open-gap', 'error-hunt', 'match', 'text-gap', 'chips'] },
];

// --plan a1: 2 sheets × 5 blocks at A1, to check that the model keeps to the level (prompts/levels.md).
const PLAN_A1 = [
  { level: 'A1', kind: 'grammar', topicId: 'grammar-prepositions-of-time-and-place', blocks: ['chips', 'text-gap', 'mcq', 'open-gap', 'error-hunt'] },
  { level: 'A1', kind: 'vocab', topicId: 'vocab-daily-routines', blocks: ['text-gap', 'chips', 'mcq', 'match', 'word-form'] },
];

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const plan = arg('plan', '') === 'a1' ? PLAN_A1 : PLAN;
const outFile = arg('out', 'docs/generated-review.md');
// --only 1,3: just these sheets of the plan (1-based), for a cheaper second look at one part.
const only = arg('only', '') ? arg('only', '').split(',').map(Number) : null;

async function main() {
  // A fresh teacher with credits, the price row and the catalogue (the Hub's settings arrive in F8).
  await setUpHub();
  const user = await newTeacher('review');
  const sheets = [];
  for (const req of plan.filter((_, i) => !only || only.includes(i + 1))) {
    process.stdout.write(`${req.level} ${req.kind} ${req.topicId} (${req.blocks.length} blocks)… `);
    const r = await callFn('wsCreateWorksheet', user, req);
    const { seconds } = r;
    if (!r.ok) {
      console.log(`failed (${seconds.toFixed(0)} s): ${JSON.stringify(r.error).slice(0, 300)}`);
      sheets.push({ req, error: r.error, seconds });
      continue;
    }
    const { worksheetId, blocks } = r.result;
    const versions = await Promise.all(blocks.map((b) => getDoc(`wsBlockKeys/${b.key}/versions/${b.version}`)));
    // The topic seed of this level: the vault the lightbulbs open (SPEC 7.2).
    const seed = (await getDoc(`wsTopics/${req.topicId}`)).seeds?.[req.level] ?? null;
    console.log(`ok (${seconds.toFixed(0)} s)`);
    sheets.push({ req, worksheetId, seconds, versions, seed });
  }
  const credits = (await getDoc(`users/${user.uid}`)).credits;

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
    out.push(`## ${n + 1}. ${s.req.topicId} (${s.req.level} ${s.req.kind}) – ${s.seconds.toFixed(0)} s`, '');
    if (s.error) { out.push(`**Sikertelen:** \`${JSON.stringify(s.error).slice(0, 300)}\``, ''); return; }
    const entries = s.seed ? (s.req.kind === "vocab" ? (s.seed.words ?? []).map((w) => w.word) : (s.seed.points ?? []).map((p) => p.title)) : null;
    if (s.seed) {
      out.push(`**Vault (témamag, ${s.req.level}):**`, "");
      if (s.req.kind === "vocab") (s.seed.words ?? []).forEach((w, k) => out.push(`${k + 1}. **${w.word}** – ${w.meaning} *${w.example}*`));
      else { if (s.seed.scope) out.push(`Hatókör: ${s.seed.scope}`, ""); (s.seed.points ?? []).forEach((p, k) => out.push(`${k + 1}. **${p.title}** – ${p.rule} *${(p.examples ?? []).join(" / ")}*`)); }
      out.push("");
    }
    s.versions.forEach((v, i) => out.push(...blockLines(v.block, `### ${n + 1}.${i + 1}`, entries)));
  });
  writeFileSync(new URL(`../${outFile}`, import.meta.url), out.join('\n'));
  console.log(`${outFile}: ${all.length} blocks, ${sheets.filter((s) => s.error).length} failed sheets`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
