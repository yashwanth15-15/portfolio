// Run: node --test tests/logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { bm25, browserEvent, desktopEvent, fuse, searchScenes, scoreModel } from '../logic.js';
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

test('FocusGuard events drop private fields and duplicate browser time', () => {
  assert.equal(desktopEvent({ path: 'C:\\x\\Chrome.exe', title: 'Docs' }), null);
  assert.deepEqual(desktopEvent({ path: 'C:\\Users\\sam\\Code.exe', title: 'app.py - D:\\work\\client' }), {
    source: 'system_agent', process: 'Code.exe', title: 'app.py - [redacted]',
  });
  for (const secret of ['a.b@example.com', '10.0.0.1', '?id=9', 'token: abc']) {
    const { title } = desktopEvent({ path: 'mail.exe', title: `Note ${secret}` });
    assert.equal(title, 'Note [redacted]');
  }
  assert.deepEqual(browserEvent({ url: 'https://www.example.com/a/b?q=secret#top', title: 'B' }), {
    source: 'extension', name: 'example.com', pathname: '/a/b', title: 'B',
  });
});
