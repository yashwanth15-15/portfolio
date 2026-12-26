// Run: node --test tests/logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { bm25, fuse, searchScenes, scoreModel } from '../logic.js';
import { question, passages, semantic, reranked } from '../sample.js';

test('sample ranks tell the story the page describes', () => {
  const keyword = bm25(question, passages);
  assert.equal(keyword[0], 'C');
  assert.ok(!keyword.includes('B'));
  const fused = fuse([keyword, semantic]);
  assert.ok(fused.indexOf('C') < fused.indexOf('B'));
  assert.deepEqual(reranked.slice(0, 2), ['B', 'A']);
  for (const list of [semantic, fused, reranked]) assert.deepEqual([...list].sort(), passages.map((p) => p.id));
});

test('fusion rewards agreement and breaks ties on best rank', () => {
  assert.deepEqual(fuse([['x', 'y'], ['y', 'z']]), ['y', 'x', 'z']);
  assert.deepEqual(fuse([['a', 'b', 'c'], ['c', 'b', 'a']])[2], 'b');
});

test('binary search finds every value and reports a miss', () => {
  const values = [3, 8, 14, 21, 27, 35, 42, 58, 66];
  for (const target of values) {
    const last = searchScenes({ values, target }).at(-1);
    assert.equal(values[last.mid], target);
  }
  for (const target of [1, 30, 99]) assert.equal(searchScenes({ values, target }).at(-1).result, 'not found');
});

test('model scores', () => {
  const base = { total: 100, leavers: 16 };
  assert.deepEqual(scoreModel({ ...base, caught: 0, falseAlarms: 0 }), { accuracy: 0.84, recall: 0, precision: null });
  assert.deepEqual(scoreModel({ ...base, caught: 12, falseAlarms: 12 }), { accuracy: 0.84, recall: 0.75, precision: 0.5 });
});
