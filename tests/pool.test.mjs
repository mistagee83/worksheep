// The pool decision (engines/pool.js, SPEC 5.1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POOL, decide, decideAll, retirees } from '../engines/pool.js';

const ids = (n, from = 1) => Array.from({ length: n }, (_, i) => `v${from + i}`);
const first = () => 0;

test('first request: generate below 10 active, serve at 10', () => {
  assert.equal(decide({ active: ids(9), seen: [] }).action, 'generate');
  assert.deepEqual(decide({ active: ids(10), seen: [] }, first), { action: 'serve', version: 'v1' });
});

test('later request: serve from 5 active if one is unseen, else generate', () => {
  assert.equal(decide({ active: ids(4), seen: ['v1'] }).action, 'generate');
  assert.deepEqual(decide({ active: ids(5), seen: ['v1'] }, first), { action: 'serve', version: 'v2' });
  assert.equal(decide({ active: ids(5), seen: ids(5) }).action, 'generate');
  assert.equal(decide({ active: ids(10), seen: ids(10) }).action, 'generate');
  // a retired version the teacher got still makes it a later request
  assert.equal(decide({ active: ids(6, 2), seen: ['v1'] }, first).version, 'v2');
});

test('serves only unseen versions, picked at random', () => {
  const active = ids(10);
  const seen = ids(7);
  const got = new Set(Array.from({ length: 200 }, () => decide({ active, seen }).version));
  assert.deepEqual([...got].sort(), ['v10', 'v8', 'v9']);
});

test('the same key twice on one sheet: two different versions, or generate then a later request', () => {
  const two = decideAll({ active: ids(10), seen: [] }, 2, first);
  assert.deepEqual(two.map((d) => d.version), ['v1', 'v2']);
  const grow = decideAll({ active: ids(6), seen: [] }, 2, first);
  assert.deepEqual(grow.map((d) => d.action), ['generate', 'serve']); // the 2nd is a later request: 6 >= 5
  assert.deepEqual(decideAll({ active: ids(3), seen: [] }, 2).map((d) => d.action), ['generate', 'generate']);
});

test('ceiling: retire the most reported, otherwise the oldest, only when over 10', () => {
  const v = (id, createdAt, reports = 0) => ({ id, createdAt, reports });
  const ten = Array.from({ length: 10 }, (_, i) => v(`v${i + 1}`, 100 + i));
  assert.deepEqual(retirees(ten.slice(0, 9), 1), []);
  assert.deepEqual(retirees(ten, 1), ['v1']);
  assert.deepEqual(retirees(ten, 2), ['v1', 'v2']);
  const reported = ten.map((x) => (x.id === 'v7' ? { ...x, reports: 2 } : x.id === 'v4' ? { ...x, reports: 1 } : x));
  assert.deepEqual(retirees(reported, 2), ['v7', 'v4']);
  assert.equal(POOL.max, 10);
});

test('simulation: many teachers on one key fill it to 10 and then mostly get it from the pool', () => {
  // 30 teachers ask for the same key 3 times each, in turns. Generated versions join the pool; the ceiling holds.
  let active = [];
  let n = 0;
  const seen = new Map();
  let served = 0;
  let total = 0;
  for (let round = 0; round < 3; round += 1) {
    for (let t = 0; t < 30; t += 1) {
      const s = seen.get(t) ?? [];
      const d = decide({ active: active.map((x) => x.id), seen: s });
      total += 1;
      if (d.action === 'serve') { served += 1; s.push(d.version); } else {
        const out = new Set(retirees(active, 1));
        active = active.filter((x) => !out.has(x.id));
        n += 1;
        active.push({ id: `g${n}`, createdAt: n, reports: 0 });
        s.push(`g${n}`);
      }
      seen.set(t, s);
      assert.ok(active.length <= POOL.max);
    }
  }
  assert.equal(n, 10); // the key fills up, then everyone is served
  assert.equal(served, total - 10);
});
