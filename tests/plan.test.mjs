// Run: node tests/plan.test.mjs   — tests buildPlan() in js/views/plan.js with a fake clock, fake localStorage and fetch reading data/ from disk.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const mem = {}; globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
globalThis.fetch = async (url) => {
  try { const txt = await readFile(ROOT + String(url).replace(/^\.?\//, ''), 'utf8'); return { ok: true, status: 200, json: async () => JSON.parse(txt) }; }
  catch { return { ok: false, status: 404, json: async () => { throw new Error('404 ' + url); } }; }
};
if (!globalThis.window) globalThis.window = { dispatchEvent() {}, addEventListener() {}, scrollTo() {} };
if (!globalThis.CustomEvent) globalThis.CustomEvent = class { constructor(type, o) { this.type = type; this.detail = o?.detail; } };

const RealDate = Date; const now = new RealDate(2027, 0, 10, 9, 0, 0).getTime();
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
const examIn = (days) => { const d = new RealDate(now); d.setDate(d.getDate() + days); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

const { buildPlan } = await import('../js/views/plan.js');
const { store } = await import('../js/store.js');
const { syllabus, mySubjects, PFX } = await import('../js/data.js');
const SUBJECTS = mySubjects(); // the planner follows the student's subjects (PCM unless they chose Biology)
const syl = await syllabus();

// KNOWN_BUGS: test names whose failure is a confirmed bug in js/views/plan.js (not fixed here). Remove once plan.js is fixed.
const KNOWN_BUGS = {};
let passed = 0, known = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log('ok  ', name); if (KNOWN_BUGS[name]) console.log('     note: listed as KNOWN BUG but now passes — remove it from KNOWN_BUGS'); }
  catch (e) { if (KNOWN_BUGS[name]) { known++; console.log('skip', name, '\n     KNOWN BUG:', KNOWN_BUGS[name], '\n     (' + e.message.split('\n')[0] + ')'); } else throw e; }
};
const dayHours = (d) => d.tasks.reduce((a, x) => a + x.hours, 0);
const chHours = (plan, subject, slug) => plan.days.flatMap((d) => d.tasks).filter((x) => x.type === 'chapter' && x.subject === subject && x.slug === slug).reduce((a, x) => a + x.hours, 0);

const fresh = await buildPlan(examIn(120), 3);

await t('120 days, 3 h/day: every chapter with questions gets at least one chapter task', () => {
  assert.equal(fresh.totalDays, 120);
  const keys = new Set(fresh.days.flatMap((d) => d.tasks).filter((x) => x.type === 'chapter').map((x) => x.subject + '/' + x.slug));
  for (const s of SUBJECTS) for (const c of syl[s.id]) if (c.count > 0) assert.ok(keys.has(s.id + '/' + c.slug), `missing chapter task for ${s.id}/${c.slug}`);
});

await t('the last 30 days have no new chapters: revise tasks only', () => {
  assert.equal(fresh.revisionDays, 30);
  assert.equal(fresh.learnDays + fresh.revisionDays, fresh.totalDays);
  const rev = fresh.days.slice(fresh.learnDays);
  assert.equal(rev.length, fresh.revisionDays);
  for (const d of rev) assert.ok(!d.tasks.some((x) => x.type === 'chapter'), `chapter task in revision day ${d.date}`);
  const types = new Set(rev.flatMap((d) => d.tasks.map((x) => x.type)));
  assert.ok(types.has('revise'), 'no revise tasks');
  for (const d of fresh.days.slice(0, fresh.learnDays)) assert.ok(!d.tasks.some((x) => x.type === 'revise' || x.type === 'pyq'), `revise/pyq task in learning day ${d.date}`);
});

await t('revision phase includes previous-year paper (pyq) tasks', () => {
  assert.ok(fresh.days.slice(fresh.learnDays).some((d) => d.tasks.some((x) => x.type === 'pyq')), 'no pyq task in any revision day at 3 h/day');
});

await t('last month: named past papers newest first, own mistakes, most likely questions, a light last day', () => {
  const rev = fresh.days.slice(fresh.learnDays); const all = rev.flatMap((d) => d.tasks);
  const paperTasks = all.filter((x) => x.type === 'pyq' && x.file);
  assert.ok(paperTasks.length >= 8, `only ${paperTasks.length} named papers in 30 days at 3 h/day`);
  assert.equal(new Set(paperTasks.map((x) => x.file)).size, paperTasks.length, 'the same paper is given twice');
  for (const s of SUBJECTS) { const mine = paperTasks.filter((x) => x.subject === s.id).map((x) => +x.file.slice(0, 4)); assert.ok(mine.length >= 2, `no papers for ${s.id}`); assert.deepEqual(mine, [...mine].sort((a, b) => b - a), `${s.id} papers are not newest first`); }
  assert.ok(rev.filter((d) => d.tasks.some((x) => x.type === 'mistakes')).length >= 20, 'mistakes are not a near-daily task');
  for (const s of SUBJECTS) assert.ok(all.some((x) => x.type === 'likely' && x.subject === s.id), `no most-likely task for ${s.id}`);
  const last = rev[rev.length - 1].tasks.map((x) => x.type); assert.deepEqual(last, ['daily', 'examday']);
  for (const d of rev) { assert.equal(new Set(d.tasks.map((x) => x.key)).size, d.tasks.length, `duplicate task key on ${d.date}`); assert.ok(dayHours(d) <= 3 + 1e-9, `over 3 h on ${d.date}`); }
  assert.equal(fresh.v, 2);
});

await t('a short plan splits half and half; "revision only" makes every day a last-month day', async () => {
  const half = await buildPlan(examIn(20), 2); assert.equal(half.learnDays, 10); assert.equal(half.revisionDays, 10);
  const only = await buildPlan(examIn(20), 2, { finalOnly: true });
  assert.equal(only.learnDays, 0); assert.equal(only.finalOnly, true);
  assert.ok(!only.days.some((d) => d.tasks.some((x) => x.type === 'chapter')), 'a chapter task in a revision-only plan');
  assert.ok(only.days.every((d) => d.tasks.length >= 2), 'an empty day');
  const tiny = await buildPlan(examIn(20), 0.5, { finalOnly: true });
  const kinds = new Set(tiny.days.flatMap((d) => d.tasks.map((x) => x.type))); for (const k of ['mistakes', 'likely']) assert.ok(kinds.has(k), `30-minute student never gets ${k}`);
  for (const d of tiny.days) assert.ok(dayHours(d) <= 0.5 + 1e-9, `over 30 minutes on ${d.date}`);
});

await t('every 7th day has a mock', () => {
  for (let i = 6; i < fresh.days.length; i += 7) assert.ok(fresh.days[i].tasks.some((x) => x.type === 'mock'), `no mock on day ${i} (${fresh.days[i].date})`);
});

await t('no day exceeds hoursPerDay', () => {
  for (const d of fresh.days) assert.ok(dayHours(d) <= 3 + 0.05, `${d.date}: ${dayHours(d).toFixed(2)} h > 3 h (${d.tasks.map((x) => x.type + ':' + x.hours).join(', ')})`);
});

await t('all task hours are multiples of 0.1 (no float garbage)', () => {
  for (const d of fresh.days) for (const x of d.tasks) assert.ok(x.hours > 0 && Math.abs(x.hours * 10 - Math.round(x.hours * 10)) < 1e-9 && String(x.hours).length <= 4, `${d.date} ${x.key}: hours=${x.hours}`);
});

await t('10 days to exam: valid plan, every learning day has a chapter task', async () => {
  const p = await buildPlan(examIn(10), 3);
  assert.equal(p.totalDays, 10); assert.equal(p.days.length, 10);
  assert.ok(p.learnDays >= 1 && p.revisionDays >= 1 && p.learnDays + p.revisionDays === 10);
  for (const d of p.days.slice(0, p.learnDays)) assert.ok(d.tasks.some((x) => x.type === 'chapter'), `no chapter task on ${d.date}`);
  for (const d of p.days) for (const x of d.tasks) assert.ok(Number.isFinite(x.hours) && x.hours > 0, `${d.date} ${x.key}: hours=${x.hours}`);
});

await t('a chapter answered 10/10 correct gets fewer hours than for a fresh student', async () => {
  const s = 'physics', c = syl.physics.find((x) => x.count >= 10);
  const before = chHours(fresh, s, c.slug);
  for (let i = 1; i <= 10; i++) store.recordAttempt(`${PFX[s]}-${c.slug}-${String(i).padStart(3, '0')}`, true, 30000);
  const after = chHours(await buildPlan(examIn(120), 3), s, c.slug);
  assert.ok(before > 0, 'fresh plan has no hours for the chapter');
  assert.ok(after < before, `expected fewer hours after 10/10 correct: before ${before}, after ${after}`);
});

for (const h of [0.25, 0.5, 1]) {
  await t(`${h} h/day: plan builds, no task longer than the day, no 2-hour mock, every day has Daily 10`, async () => {
    const p = await buildPlan(examIn(90), h);
    assert.equal(p.days.length, 90);
    for (const d of p.days) {
      assert.ok(d.tasks.some((x) => x.type === 'daily'), 'day without Daily 10');
      assert.ok(!d.tasks.some((x) => x.type === 'mock'), 'short-time student got a 2-hour mock');
      for (const x of d.tasks) assert.ok(x.hours > 0 && x.hours <= h + 1e-9, `task ${x.key} is ${x.hours} h on a ${h} h day`);
      assert.ok(dayHours(d) <= h + 1e-9, `day ${d.date} totals ${dayHours(d)} h, more than ${h}`);
    }
    if (h >= 0.5) assert.ok(p.days.some((d) => d.tasks.some((x) => x.type === 'chapter')), 'no chapter study scheduled');
  });
}
await t('practice position and Daily 10 progress are saved and restored', () => {
  store.setPos('physics/current-electricity', { i: 7 }); assert.equal(store.pos('physics/current-electricity').i, 7);
  store.setPos('physics/current-electricity', null); assert.equal(store.pos('physics/current-electricity'), null);
  store.setDailyRun({ date: '2027-01-10', i: 6, correct: 4 });
  assert.deepEqual(store.dailyRun('2027-01-10'), { date: '2027-01-10', i: 6, correct: 4 });
  assert.equal(store.dailyRun('2027-01-11'), null, 'yesterday\'s unfinished Daily must not resume today');
  assert.ok(JSON.parse(localStorage.getItem('kcet.prep.v1')).dailyRun, 'not written to storage');
});

// ---- The KCET date KEA has announced is the default; students writing a year later can still choose ----
{
  const { KCET_EXAM, announcedExam, defaultExam, laterExam, useAnnounced, examNote } = await import('../js/views/plan.js');
  const before = new Date(2026, 11, 25), onDay = new Date(2027, 3, 16), after = new Date(2027, 4, 1);
  assert.equal(KCET_EXAM.date, '2027-04-16');
  assert.equal(defaultExam(before), '2027-04-16', 'announced date is the default');
  assert.match(examNote(before), /16 and 17 April 2027/);
  assert.equal(laterExam(before).date, '2028-04-15', '1st PUC students plan up to April of the next year');
  assert.match(laterExam(before).label, /2028/);
  assert.equal(announcedExam(onDay), null, 'on the exam day the date is no longer ahead');
  assert.equal(defaultExam(after), '2027-08-01', 'after the exam: three months from today');
  assert.equal(examNote(after), '');
  assert.match(laterExam(after).label, /don't know/);
  assert.equal(useAnnounced({ estimated: true, examDate: '2027-03-20' }, before), true, 'a guessed 2027 date is offered the real one');
  assert.equal(useAnnounced({ estimated: true, examDate: '2028-04-15' }, before), false, 'a 2028 plan is left alone');
  assert.equal(useAnnounced({ estimated: false, examDate: '2027-03-20' }, before), false, 'a date the student chose is left alone');
  assert.equal(useAnnounced(null, before), false);
  passed++; console.log('ok   announced KCET date is the default, a later year can be chosen');
}

console.log(`\n${passed} tests passed${known ? `, ${known} skipped (KNOWN BUG)` : ''}`);
