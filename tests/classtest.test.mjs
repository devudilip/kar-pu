// Run: node tests/classtest.test.mjs   Tests js/classtest.js (class test links).
import assert from 'node:assert/strict';
const { encodeTest, decodeTest, testCode, questionIds, examConfig, pickNumbers, resultLine } = await import('../js/classtest.js');
let passed = 0; const t = (name, fn) => { fn(); passed++; console.log('ok  ', name); };
const q = (s) => Object.fromEntries(new URLSearchParams(s));

t('a chapter test link carries the exact questions, in order', () => {
  const link = encodeTest({ k: 'c', subject: 'physics', slug: 'current-electricity', nums: [12, 45, 3], minutes: 25 });
  assert.equal(link, 'k=c&c=physics/current-electricity&q=12.45.3&m=25');
  const spec = decodeTest(q(link));
  assert.deepEqual(questionIds(spec), ['phy-current-electricity-012', 'phy-current-electricity-045', 'phy-current-electricity-003']);
  const cfg = examConfig(spec, 'Current Electricity');
  assert.equal(cfg.title, 'Class test: Current Electricity'); assert.equal(cfg.minutes, 25); assert.equal(cfg.cls, spec.code);
});
t('past-question and full-paper links', () => {
  const a = decodeTest(q(encodeTest({ k: 'p', subject: 'biology', slug: 'evolution', n: 20, minutes: 27 })));
  assert.deepEqual(examConfig(a, 'x').pyqChapter, { subject: 'biology', slug: 'evolution' }); assert.equal(examConfig(a, 'x').count, 20);
  const b = decodeTest(q(encodeTest({ k: 'y', paper: '2025-physics', minutes: 80 })));
  assert.equal(examConfig(b, 'x').pyq, '2025-physics.json'); assert.equal(b.year, 2025);
});
t('everyone with the same link gets the same code; a different test gets a different one', () => {
  const a = decodeTest(q('k=c&c=maths/matrices&q=1.2.3&m=10')), b = decodeTest(q('m=10&q=1.2.3&c=maths/matrices&k=c')), c = decodeTest(q('k=c&c=maths/matrices&q=1.2.4&m=10'));
  assert.equal(a.code, b.code); assert.notEqual(a.code, c.code); assert.match(a.code, /^[0-9A-Z]{4}$/); assert.equal(testCode('x').length, 4);
});
t('a broken or tampered link is refused', () => {
  for (const s of ['', 'k=c', 'k=c&c=physics/current-electricity&q=12&m=0', 'k=c&c=physics/../secret&q=1&m=5', 'k=c&c=history/x&q=1&m=5', 'k=c&c=physics/a&q=1.1&m=5',
    'k=c&c=physics/a&q=1.x&m=5', 'k=c&c=physics/a&q=0&m=5', 'k=c&c=physics/a/b&q=1&m=5', 'k=y&p=2025-physics.json&m=80', 'k=y&p=<b>&m=80', 'k=z&m=5', 'k=p&c=physics/a&n=0&m=5',
    'k=c&c=physics/<img>&q=1&m=5', `k=c&c=physics/a&q=${Array.from({ length: 61 }, (_, i) => i + 1).join('.')}&m=5`]) assert.equal(decodeTest(q(s)), null, s);
  assert.equal(decodeTest(null), null);
});
t('picks numbers only from questions the chapter has', () => {
  const ids = ['phy-a-001', 'phy-a-002', 'phy-a-005', 'phy-a-009'];
  const nums = pickNumbers(ids, 3, () => 0.5);
  assert.equal(nums.length, 3); assert.ok(nums.every((n) => [1, 2, 5, 9].includes(n))); assert.equal(new Set(nums).size, 3);
  assert.equal(pickNumbers(ids, 10).length, 4);
});
t('the result line a student sends', () => {
  const line = resultLine(' Asha ', { correct: 14, total: 20, wrong: 4, skipped: 2, timeTaken: 754, title: 'Class test: Matrices', cfg: { cls: 'AB12' } });
  assert.equal(line, 'Asha: 14 out of 20 in "Class test: Matrices" (test code AB12). Time 12:34. Wrong 4, skipped 2.');
});
console.log(`\n${passed} passed`);
