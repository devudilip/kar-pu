// Run: node tests/next.test.mjs   Tests js/next.js (the "What to study next" list).
import assert from 'node:assert/strict';
const { studyNext, whyLine, chapterStats } = await import('../js/next.js');
let passed = 0; const t = (name, fn) => { fn(); passed++; console.log('ok  ', name); };
const ch = (slug, weight, extra = {}) => ({ subject: 'physics', slug, title: slug, weight, count: 40, puc: 2, ...extra });
const from = (o) => (s, slug) => o[slug];

t('ranks by marks being lost: weight times share wrong', () => {
  const list = studyNext([ch('a', 1), ch('b', 4), ch('c', 3), ch('d', 5)], from({ a: { attempted: 10, correct: 1 }, b: { attempted: 10, correct: 5 }, c: { attempted: 10, correct: 2 }, d: { attempted: 20, correct: 16 } }));
  assert.deepEqual(list.map((r) => r.slug), ['c', 'b', 'a']); // lost: c 2.4, b 2.0, a 0.9; d is at 80% so it is not listed
  assert.ok(list.every((r) => r.kind === 'fix'));
});
t('a few answers are not enough to judge a chapter', () => {
  const list = studyNext([ch('a', 5), ch('b', 2)], from({ a: { attempted: 3, correct: 0 }, b: { attempted: 8, correct: 2 } }));
  assert.deepEqual(list.map((r) => [r.slug, r.kind]), [['b', 'fix'], ['a', 'start']]);
});
t('fills with the highest-weight chapters not started; skips chapters with no questions or no weight', () => {
  const list = studyNext([ch('a', 2), ch('b', 6), ch('c', 4), ch('empty', 9, { count: 0 }), ch('zero', 0)], from({}));
  assert.deepEqual(list.map((r) => r.slug), ['b', 'c', 'a']);
  assert.ok(list.every((r) => r.kind === 'start'));
});
t('nothing to say when every chapter is strong', () => {
  assert.deepEqual(studyNext([ch('a', 3)], from({ a: { attempted: 30, correct: 28 } })), []);
});
t('the reason is a plain sentence', () => {
  assert.equal(whyLine({ kind: 'fix', correct: 4, attempted: 10, weight: 3 }), 'You got 4 of 10 right. KCET asks about 3 questions a year.');
  assert.equal(whyLine({ kind: 'start', attempted: 0, weight: 1 }), 'Not started. KCET asks about 1 question a year.');
});
t('answers are counted by chapter; past-paper answers are left out', () => {
  const st = chapterStats({ 'phy-current-electricity-001': { last: 1 }, 'phy-current-electricity-002': { last: 0 }, 'mat-matrices-010': { last: 1 }, 'kcet-2025-phy-3': { last: 0 }, junk: { last: 1 } });
  assert.deepEqual(st('physics', 'current-electricity'), { attempted: 2, correct: 1 });
  assert.deepEqual(st('maths', 'matrices'), { attempted: 1, correct: 1 });
  assert.deepEqual(st('biology', 'evolution'), { attempted: 0, correct: 0 });
});
console.log(`\n${passed} passed`);
