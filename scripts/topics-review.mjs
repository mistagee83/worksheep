// Writes docs/topics-review.md from topics/catalog.json: the starting catalogue for the owner to approve
// (SPEC 5.2), one table per kind with the levels a topic is offered at and its other names.
// Usage: npm run topics:review
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS, KINDS } from '../engines/blocks/common.js';
import { checkCatalog } from '../engines/topics.js';

const catalog = JSON.parse(readFileSync(new URL('../topics/catalog.json', import.meta.url), 'utf8'));
const check = checkCatalog(catalog);
if (!check.ok) { console.error(check.errors.join('\n')); process.exit(1); }

const out = [
  '# Témakatalógus – átnézésre', '',
  `Forrás: \`topics/catalog.json\` (version ${catalog.version}), generálva: \`npm run topics:review\`. Ne szerkeszd kézzel.`, '',
  'A téma szintfüggetlen; a pipa azt jelzi, melyik szinten választható. Hogy egy szinten mivel foglalkozik a lap, azt a témamag dönti el (SPEC 5.4). Az alternatív nevekre a saját téma első lépcsője illeszt, MI nélkül (SPEC 5.3).', '',
];
for (const kind of KINDS) {
  const list = catalog.topics.filter((t) => t.kind === kind);
  const per = LEVELS.map((l) => `${l}: ${list.filter((t) => t.levels.includes(l)).length}`).join(', ');
  out.push(`## ${kind === 'grammar' ? 'Grammar' : 'Vocab'} (${list.length} téma; szintenként ${per})`, '',
    `| # | Téma | ${LEVELS.join(' | ')} | Alternatív nevek |`, `| --- | --- | ${LEVELS.map(() => ':-:').join(' | ')} | --- |`);
  list.forEach((t, i) => out.push(`| ${i + 1} | ${t.name} | ${LEVELS.map((l) => (t.levels.includes(l) ? '✓' : '')).join(' | ')} | ${t.aliases.join(', ')} |`));
  out.push('');
}
writeFileSync(new URL('../docs/topics-review.md', import.meta.url), out.join('\n'));
console.log(`docs/topics-review.md: ${catalog.topics.length} topics`);
