// Board exam dates and when Home shows them.
import assert from 'node:assert/strict';
const { BOARD_EXAM, boardPapers, boardSeason, daysTo, whenText } = await import('../js/boardexam.js');
let passed = 0; const t = (name, fn) => { fn(); passed++; console.log('ok', name); };
const at = (iso) => new Date(iso + 'T09:00:00');
t('papers come in date order with days left; written papers drop off', () => {
  const p = boardPapers(['maths', 'physics', 'chemistry'], at('2026-12-30'));
  assert.deepEqual(p.map((x) => x.subject), ['physics', 'chemistry', 'maths']);
  assert.equal(p[0].days, 64); assert.equal(daysTo('2027-03-04', at('2027-03-04')), 0);
  assert.deepEqual(boardPapers(['maths', 'physics', 'chemistry'], at('2027-03-09')).map((x) => x.subject), ['maths']);
  assert.deepEqual(boardPapers(['physics', 'chemistry', 'biology'], at('2027-03-15')).map((x) => x.subject), ['biology']);
});
t('every exam date is a weekday inside the exam window', () => {
  for (const d of Object.values(BOARD_EXAM.exam1)) { assert.ok(d >= BOARD_EXAM.start && d <= BOARD_EXAM.end); assert.notEqual(new Date(d + 'T00:00:00').getDay(), 0); }
  assert.equal(new Date('2027-03-04T00:00:00').getDay(), 4); assert.equal(new Date('2027-03-12T00:00:00').getDay(), 5);
});
t('Home shows it from 75 days before until the last paper, and not to a student writing KCET in a later year', () => {
  const pcm = ['physics', 'chemistry', 'maths'];
  assert.equal(boardSeason(pcm, null, at('2026-12-01')), null);
  assert.ok(boardSeason(pcm, null, at('2026-12-30')));
  assert.ok(boardSeason(pcm, { examDate: '2027-04-16' }, at('2027-01-10')));
  assert.equal(boardSeason(pcm, { examDate: '2028-04-15' }, at('2027-01-10')), null);
  assert.equal(boardSeason(pcm, null, at('2027-03-12')).next.subject, 'maths');
  assert.equal(boardSeason(pcm, null, at('2027-03-13')), null);
  assert.ok(boardSeason(['physics', 'chemistry', 'biology'], null, at('2027-03-13')));
});
t('plain words for the days left', () => { assert.equal(whenText(0), 'today'); assert.equal(whenText(1), 'tomorrow'); assert.equal(whenText(9), 'in 9 days'); });
console.log(`\n${passed} passed`);
