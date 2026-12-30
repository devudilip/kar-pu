// KCET application reminder: it must stop on its own after the last date.
import assert from 'node:assert/strict';
const { applyNotice, APPLY } = await import('../js/apply.js');
let passed = 0; const t = (name, fn) => { fn(); passed++; console.log('ok', name); };
const at = (iso, h = 9) => new Date(`${iso}T${String(h).padStart(2, '0')}:00:00`);
t('not shown too early; shown from 21 days before opening', () => {
  assert.equal(applyNotice(at('2026-12-19')), null);
  assert.equal(applyNotice(at('2026-12-20')).state, 'soon');
  assert.match(applyNotice(at('2026-12-30')).title, /open in 11 days/);
  assert.match(applyNotice(at('2027-01-09')).title, /open tomorrow/);
});
t('while open it counts down to the last date and turns urgent in the last days', () => {
  const a = applyNotice(at('2027-01-10')); assert.equal(a.state, 'open'); assert.match(a.title, /31 days left/); assert.equal(a.urgent, false);
  assert.equal(applyNotice(at('2027-02-05')).urgent, true);
  assert.match(applyNotice(at('2027-02-09')).title, /tomorrow is the last day/);
  assert.match(applyNotice(at('2027-02-10', 23)).title, /Today is the last day/);
});
t('never shown after the last date', () => {
  for (const d of ['2027-02-11', '2027-03-01', '2027-04-16', '2027-12-25', '2028-01-15', '2030-06-01']) assert.equal(applyNotice(at(d, 0)), null, d);
  assert.equal(APPLY.close, '2027-02-10');
});
t('hidden once the student says they applied, and for a student writing in a later year', () => {
  assert.equal(applyNotice(at('2027-01-15'), null, { [APPLY.key]: true }), null);
  assert.equal(applyNotice(at('2027-01-15'), { examDate: '2028-04-15' }), null);
  assert.ok(applyNotice(at('2027-01-15'), { examDate: '2027-04-16' }, {}));
});
console.log(`\n${passed} passed`);
