// KCET application reminder on Home.
// TEMPORARY: this card shows only up to APPLY.close and never after it (see applyNotice). Once that date has passed,
// delete this file, tests/apply.test.mjs, the #applyCard block in js/views/home.js and the './js/apply.js' entry in
// sw.js, or update the dates here for the next year.
// Dates as reported by news sites on 24 to 30 December 2026. KEA's own bulletin is the final word.
export const APPLY = { year: 2027, open: '2027-01-10', close: '2027-02-10', site: 'https://cetonline.karnataka.gov.in/kea/', key: 'applied2027' };
const LEAD = 21; // days before the opening date that the card starts to show
const days = (iso, now) => { const t = new Date(now); t.setHours(0, 0, 0, 0); return Math.round((new Date(iso + 'T00:00:00') - t) / 86400000); };
// null when there is nothing to show: too early, after the last date, the student said they applied,
// or their plan is for a later year (1st PUC now).
export function applyNotice(now = new Date(), plan = null, settings = {}) {
  if (settings[APPLY.key]) return null;
  if (plan?.examDate && plan.examDate > `${APPLY.year}-12-31`) return null;
  const toOpen = days(APPLY.open, now), toClose = days(APPLY.close, now);
  if (toClose < 0 || toOpen > LEAD) return null;
  if (toOpen > 0) return { state: 'soon', urgent: false, title: `KCET ${APPLY.year} applications open ${toOpen === 1 ? 'tomorrow' : `in ${toOpen} days`}`, line: 'From 10 January to 10 February. Keep your documents ready.' };
  return { state: 'open', urgent: toClose <= 5, title: toClose === 0 ? `Today is the last day to apply for KCET ${APPLY.year}` : toClose === 1 ? `Apply for KCET ${APPLY.year}: tomorrow is the last day` : `Apply for KCET ${APPLY.year}: ${toClose} days left`, line: 'Last date 10 February. If you do not apply, you cannot write the exam.' };
}
