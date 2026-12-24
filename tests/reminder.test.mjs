// Run: node tests/reminder.test.mjs   Tests the calendar reminder builders in js/reminder.js.
import assert from 'node:assert/strict';
const { parseTime, googleCalendarUrl, icsFile } = await import('../js/reminder.js');
let passed = 0; const t = (name, fn) => { fn(); passed++; console.log('ok  ', name); };
const from = new Date(2026, 11, 24, 9, 0); // 24 Dec 2026

t('time is read, bad input falls back to 7 pm', () => {
  assert.deepEqual(parseTime('06:05'), { h: 6, m: 5 });
  assert.deepEqual(parseTime(''), { h: 19, m: 0 });
  assert.deepEqual(parseTime('25:00'), { h: 19, m: 0 });
});
t('Google Calendar link: daily event at the chosen time, ends on the exam date', () => {
  const u = new URL(googleCalendarUrl('19:30', '2027-04-18', from));
  assert.equal(u.hostname, 'calendar.google.com');
  assert.equal(u.searchParams.get('dates'), '20261224T193000/20261224T194000');
  assert.equal(u.searchParams.get('recur'), 'RRULE:FREQ=DAILY;UNTIL=20270418T235900');
  assert.match(u.searchParams.get('details'), /pu\.sirigannada\.in/);
});
t('no exam date: repeats without an end; event near midnight ends the next day', () => {
  const u = new URL(googleCalendarUrl('23:55', null, from));
  assert.equal(u.searchParams.get('recur'), 'RRULE:FREQ=DAILY');
  assert.equal(u.searchParams.get('dates'), '20261224T235500/20261225T000500');
});
t('ics file: one repeating event with an alarm, CRLF line ends', () => {
  const s = icsFile('07:00', '2027-04-18', from);
  assert.ok(s.startsWith('BEGIN:VCALENDAR\r\n') && s.endsWith('END:VCALENDAR\r\n'));
  for (const line of ['DTSTART:20261224T070000', 'DTEND:20261224T071000', 'RRULE:FREQ=DAILY;UNTIL=20270418T235900', 'BEGIN:VALARM', 'TRIGGER:PT0M']) assert.ok(s.includes(line + '\r\n'), line);
  assert.equal((s.match(/BEGIN:VEVENT/g) || []).length, 1);
});
console.log(`\n${passed} passed`);
