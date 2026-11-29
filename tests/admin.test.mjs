import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkSample, samplesFromJson, checkTopicEdit, mergedAliases, overviewOf, groupReports, sampleLabel } from '../engines/admin.js';

const sheet = JSON.parse(readFileSync(new URL('../samples/b1-grammar-present-perfect.json', import.meta.url), 'utf8'));

test('samples: every built-in block passes; broken ones are refused with reasons', () => {
  for (const b of sheet.blocks) assert.equal(checkSample(b).ok, true, sampleLabel(b));
  const b = structuredClone(sheet.blocks[0]);
  assert.deepEqual(checkSample({ ...b, level: 'C2' }).errors, ['level: not one of A1, A2, B1, B2, C1']);
  assert.equal(checkSample({ ...b, type: 'quiz' }).ok, false);
  b.items[0].answer = 'nothing like the options';
  assert.equal(checkSample(b).ok, false);
  assert.equal(checkSample(null).ok, false);
  assert.equal(checkSample([1]).ok, false);
});

test('samples from JSON: a block, a list or a sheet (the sheet gives level and kind)', () => {
  const one = sheet.blocks[0];
  assert.equal(samplesFromJson(JSON.stringify(one)).length, 1);
  assert.equal(samplesFromJson(JSON.stringify([one, one])).length, 2);
  const fromSheet = samplesFromJson(JSON.stringify({ level: 'B1', kind: 'grammar', blocks: [{ ...one, level: undefined, kind: undefined }] }));
  assert.equal(fromSheet[0].type, one.type);
  assert.throws(() => samplesFromJson('{nope'));
});

test('topic edit: name, aliases without repeats, levels, and no clash with another topic', () => {
  const others = [{ id: 'grammar-past-simple', name: 'Past simple', aliases: ['simple past'] }];
  const ok = checkTopicEdit({ name: '  Present  perfect ', aliases: ['present perfect', 'befejezett jelen', 'Befejezett jelen', ''], levels: ['B2', 'A2', 'X'] }, others);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value, { name: 'Present perfect', aliases: ['befejezett jelen'], levels: ['A2', 'B2'] });
  assert.equal(checkTopicEdit({ name: 'P', levels: ['B1'] }).ok, false);
  assert.equal(checkTopicEdit({ name: 'Present perfect', levels: [] }).ok, false);
  const clash = checkTopicEdit({ name: 'Present perfect', aliases: ['Simple past'], levels: ['B1'] }, others);
  assert.equal(clash.ok, false);
  assert.match(clash.errors[0], /Past simple/);
});

test('merge: the source name and aliases join the target aliases once', () => {
  const target = { name: 'Present perfect simple', aliases: ['present perfect'] };
  const source = { name: 'Present Perfect', aliases: ['befejezett jelen', 'have done'] };
  assert.deepEqual(mergedAliases(target, source), ['present perfect', 'befejezett jelen', 'have done']);
  assert.deepEqual(mergedAliases({ name: 'X topic' }, { name: 'x topic' }), []);
});

test('overview: newest day first, totals and the pool share', () => {
  const o = overviewOf([
    { id: '2026-11-27', sheets: 2, blocksServed: 0, blocksGenerated: 8 },
    { id: '2026-11-28', sheets: 3, blocksServed: 9, blocksGenerated: 3, swaps: 1 },
    { id: '2026-11-26' },
  ]);
  assert.deepEqual(o.rows.map((r) => r.day), ['2026-11-28', '2026-11-27', '2026-11-26']);
  assert.equal(o.rows[0].share, 0.75);
  assert.equal(o.rows[2].share, null);
  assert.equal(o.total.sheets, 5);
  assert.equal(o.total.share, 9 / 20);
});

test('reports: grouped per version, most reported first', () => {
  const g = groupReports([
    { blockKey: 'k1', version: 'v1', note: 'two right answers', at: 1 },
    { blockKey: 'k2', version: 'v9', note: '', at: 5 },
    { blockKey: 'k1', version: 'v1', note: '', at: 3 },
  ]);
  assert.deepEqual(g.map((x) => [x.key, x.version, x.count, x.notes]), [['k1', 'v1', 2, ['two right answers']], ['k2', 'v9', 1, []]]);
});
