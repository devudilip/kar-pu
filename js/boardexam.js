// Karnataka 2nd PUC board exam dates. Source: KSEAB final timetables dated 29-10-2026 (kseab.karnataka.gov.in).
// Update once a year when KSEAB publishes the next final timetable.
export const BOARD_EXAM = {
  year: 2027, start: '2027-02-27', end: '2027-03-18', time: '10:00 am to 1:00 pm', source: 'KSEAB final timetable dated 29 October 2026',
  exam1: { physics: '2027-03-04', chemistry: '2027-03-08', maths: '2027-03-12', biology: '2027-03-15' },
  exam2: { biology: '2027-05-04', chemistry: '2027-05-06', physics: '2027-05-08', maths: '2027-05-10' },
  marks: { physics: 70, chemistry: 70, maths: 80, biology: 70 },
};
const day0 = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const daysTo = (iso, now = new Date()) => Math.round((new Date(iso + 'T00:00:00') - day0(now)) / 86400000);
export const niceDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long' });
// The student's papers in date order: [{ subject, date, days }]. Papers already written are dropped.
export function boardPapers(subjectIds, now = new Date()) {
  return subjectIds.filter((s) => BOARD_EXAM.exam1[s]).map((s) => ({ subject: s, date: BOARD_EXAM.exam1[s], days: daysTo(BOARD_EXAM.exam1[s], now) })).filter((p) => p.days >= 0).sort((a, b) => a.date.localeCompare(b.date));
}
// Show the board exam on Home from 75 days before the first paper until the student's last paper.
// Not for a student who told the planner they write KCET in a later year (1st PUC now).
export function boardSeason(subjectIds, plan, now = new Date()) {
  if (plan?.examDate && plan.examDate > `${BOARD_EXAM.year}-12-31`) return null;
  const papers = boardPapers(subjectIds, now); if (!papers.length || daysTo(BOARD_EXAM.start, now) > 75) return null;
  return { papers, next: papers[0], started: daysTo(BOARD_EXAM.start, now) <= 0 };
}
export const whenText = (days) => days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
