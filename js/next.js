// "What to study next": picks the chapters where practice will gain a student the most marks.
// Pure function, tested in tests/next.test.mjs.
//
// For a chapter the student has practised (at least MIN answers), the marks they are losing in the real paper
// is about (questions KCET asks from it each year) x (share they get wrong). Chapters are ranked by that.
// If fewer than n chapters need fixing, the list is filled with the highest-weight chapters not started yet.
export const MIN = 5;         // answers needed before we judge a chapter
export const GOOD = 0.75;     // at or above this share right, a chapter is not listed as one to fix

// chapters: [{ subject, slug, title, weight, count }]  (weight = KCET questions a year, count = practice questions)
// stats(subject, slug) -> { attempted, correct }  from the student's own answers
export function studyNext(chapters, stats, n = 3) {
  const rows = chapters.filter((c) => c.count && c.weight > 0).map((c) => {
    const s = stats(c.subject, c.slug) || { attempted: 0, correct: 0 };
    const acc = s.attempted ? s.correct / s.attempted : null;
    return { ...c, attempted: s.attempted, correct: s.correct, acc, lost: acc === null ? 0 : c.weight * (1 - acc) };
  });
  const fix = rows.filter((r) => r.attempted >= MIN && r.acc < GOOD).sort((a, b) => b.lost - a.lost || b.weight - a.weight).slice(0, n).map((r) => ({ ...r, kind: 'fix' }));
  if (fix.length >= n) return fix;
  const start = rows.filter((r) => r.attempted < MIN).sort((a, b) => b.weight - a.weight || (b.puc || 0) - (a.puc || 0)).slice(0, n - fix.length).map((r) => ({ ...r, kind: 'start' }));
  return [...fix, ...start];
}
// One plain line saying why the chapter is on the list.
export function whyLine(r) {
  const asks = `KCET asks about ${r.weight} question${r.weight == 1 ? '' : 's'} a year`;
  if (r.kind === 'fix') return `You got ${r.correct} of ${r.attempted} right. ${asks}.`;
  return r.attempted ? `Only ${r.attempted} answered so far. ${asks}.` : `Not started. ${asks}.`;
}
// Counts the student's answers by chapter in one pass over store attempts ({ qid: { last: 0|1 } }).
// Returns the stats(subject, slug) function studyNext() needs. Past-paper answers (kcet-...) are not counted here.
const SUB = { phy: 'physics', che: 'chemistry', mat: 'maths', bio: 'biology' };
export function chapterStats(attempts) {
  const by = {};
  for (const [id, a] of Object.entries(attempts || {})) {
    const m = /^(phy|che|mat|bio)-(.+)-\d{3}$/.exec(id); if (!m) continue;
    const k = SUB[m[1]] + '/' + m[2]; const r = (by[k] ||= { attempted: 0, correct: 0 }); r.attempted++; if (a.last) r.correct++;
  }
  return (subject, slug) => by[subject + '/' + slug] || { attempted: 0, correct: 0 };
}
