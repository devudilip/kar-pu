import { mySubjects, PFX, syllabus, pyqIndex } from '../data.js';
import { store } from '../store.js';
import { el, esc, fmtDate } from '../ui.js';

const dkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

// Builds a day-by-day plan: learning phase (all chapters, weighted by KCET weight and weakness), then the last
// month (LAST_DAYS): no new chapters, only real past papers, the student's own mistakes, most likely questions and
// weak chapters. Weekly mock days throughout. opts.finalOnly makes the whole plan a last-month plan.
export const LAST_DAYS = 30;
export async function buildPlan(examDate, hoursPerDay, opts = {}) {
  const syl = await syllabus();
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(examDate + 'T00:00:00');
  const totalDays = Math.max(1, Math.round((end - start) / 86400000));
  // A long plan keeps its last 30 days for revision. A short one splits half and half, unless the student asks for revision only.
  const revisionDays = opts.finalOnly ? totalDays : totalDays >= 2 * LAST_DAYS ? LAST_DAYS : Math.max(Math.min(3, totalDays), Math.round(totalDays / 2));
  const learnDays = Math.max(0, totalDays - revisionDays);
  // Real papers for the last month, newest first, one subject after another.
  const papers = {}, paperAt = {};
  try { for (const p of (await pyqIndex()).papers) (papers[p.subject] ||= []).push(p); } catch {}
  for (const k of Object.keys(papers)) { papers[k].sort((a, b) => b.year - a.year); paperAt[k] = 0; }
  for (const s of mySubjects()) paperAt[s.id] ||= 0;

  // Chapter demand: weight × (1 + weakness). Weakness from accuracy so far; untouched chapters = 1.
  const SUBJECTS = mySubjects();
  const chapters = [];
  for (const s of SUBJECTS) for (const c of syl[s.id] || []) {
    const st = c.count ? store.prefixStats(`${PFX[s.id]}-${c.slug}-`, c.count) : { attempted: 0, correct: 0, total: 0 };
    const acc = st.attempted >= 5 ? st.correct / st.attempted : null;
    const weakness = acc === null ? 1 : acc >= 0.8 ? 0.2 : acc >= 0.6 ? 0.6 : 1.3;
    const done = acc !== null && acc >= 0.8 && st.attempted >= 10;
    chapters.push({ subject: s.id, slug: c.slug, title: c.title, weight: c.weight, puc: c.puc, weakness, acc, done, demand: c.weight * (1 + weakness) });
  }
  let learnHoursTotal = 0; for (let d = 0; d < learnDays; d++) learnHoursTotal += hoursPerDay - 0.3 - (d > 0 && d % 7 === 6 ? 2 : 0);
  learnHoursTotal = Math.max(1, learnHoursTotal * 0.95); // leave room for 0.5 h rounding
  const demandTotal = chapters.reduce((a, c) => a + c.demand, 0);
  chapters.forEach((c) => { c.hours = Math.max(0.5, Math.round(2 * learnHoursTotal * c.demand / demandTotal) / 2); c.left = c.hours; });

  // Order: rotate subjects, high-weight and weak first within each subject; chapters marked done go last.
  const queues = Object.fromEntries(SUBJECTS.map((s) => [s.id, chapters.filter((c) => c.subject === s.id).sort((a, b) => (a.done - b.done) || (b.demand - a.demand))]));
  const days = [];
  let si = 0;
  for (let d = 0; d < totalDays; d++) {
    const date = new Date(start); date.setDate(start.getDate() + d);
    const tasks = [];
    const isRevision = d >= learnDays;
    const weekly = d > 0 && d % 7 === 6;
    let budget = hoursPerDay;
    const dailyH = Math.min(0.3, hoursPerDay);
    tasks.push({ key: 'daily', type: 'daily', title: 'Daily 10 + flashcards due', hours: dailyH }); budget = Math.round((budget - dailyH) * 10) / 10;
    const minChunk = hoursPerDay < 1 ? 0.2 : 0.5; // students with under an hour still get a short chapter slot
    if (hoursPerDay >= 2 && weekly) {
      const s = SUBJECTS[si % SUBJECTS.length]; si++;
      tasks.push({ key: 'mock-' + s.id, type: 'mock', subject: s.id, title: `Full mock: ${s.name} (80 min) + review mistakes`, hours: 2 }); budget -= 2;
    }
    if (!isRevision) {
      let guard = 0;
      while (budget >= minChunk && guard++ < 12) {
        const s = SUBJECTS[(d + guard) % SUBJECTS.length].id;
        const q = queues[s].find((c) => c.left > 0) || SUBJECTS.map((x) => queues[x.id].find((c) => c.left > 0)).find(Boolean);
        if (!q) break;
        const h = Math.round(Math.min(q.left, budget, 2) * 10) / 10;
        if (h <= 0) break;
        q.left = Math.round((q.left - h) * 10) / 10; budget = Math.round((budget - h) * 10) / 10;
        tasks.push({ key: `ch-${q.subject}-${q.slug}`, type: 'chapter', subject: q.subject, slug: q.slug, title: `${q.title}: ${q.left > 0 ? 'notes + practice (part)' : 'finish practice'}`, hours: h });
      }
    } else {
      // Last month: no new chapters. Real past papers, the student's own mistakes, most likely questions, weak chapters.
      const r = d - learnDays; const hasMock = tasks.some((x) => x.type === 'mock');
      const sub = SUBJECTS[r % SUBJECTS.length];
      const add = (t, want) => { const h = Math.round(Math.min(want, budget) * 10) / 10; if (h < minChunk) return false; tasks.push({ ...t, hours: h }); budget = Math.round((budget - h) * 10) / 10; return true; };
      const paper = () => { const list = papers[sub.id] || []; const p = list.length ? list[(paperAt[sub.id]++) % list.length] : null;
        return p ? { key: `pyq-${p.file}`, type: 'pyq', subject: sub.id, file: p.file, title: `KCET ${p.year} ${sub.name} paper (80 min) + check your mistakes` } : { key: 'pyq', type: 'pyq', title: 'Previous year paper (timed) + review' }; };
      const mistakes = { key: 'mistakes', type: 'mistakes', title: 'Retry my mistakes' };
      const likely = { key: `likely-${sub.id}`, type: 'likely', subject: sub.id, title: `Most likely questions: ${sub.name}` };
      const weak = chapters.filter((c) => !c.done).sort((a, b) => b.demand - a.demand);
      const rev = (k) => { const c = weak.length ? weak[(r * 2 + k) % weak.length] : null; return c ? { key: `rev-${c.subject}-${c.slug}`, type: 'revise', subject: c.subject, slug: c.slug, title: `Revise ${c.title}: mistakes + flashcards` } : null; };
      if (d === totalDays - 1) { // the day before the exam
        add({ key: 'examday', type: 'examday', title: 'Light day: formula sheets, exam-day checklist, sleep early' }, 1);
      } else if (budget < 0.5) { // 15 to 30 minutes a day: one short task, a different kind each day
        const one = [mistakes, likely, rev(0) || mistakes][r % 3]; add(one, budget);
      } else {
        if (!hasMock && r % 2 === 0 && budget >= 1.5) add(paper(), 2);
        else if (!hasMock && hoursPerDay < 2 && r % 3 === 0) add({ key: 'pyq', type: 'pyq', title: 'Previous year paper: as many questions as your time allows' }, 1);
        add(mistakes, 0.5);
        add(likely, budget >= 1.5 ? 1 : 0.5);
        for (const k of [0, 1]) { const t = rev(k); if (t && !tasks.some((x) => x.key === t.key)) add(t, 1); }
      }
    }
    days.push({ date: dkey(date), tasks });
  }
  return { examDate, hoursPerDay, created: Date.now(), v: 2, finalOnly: !!opts.finalOnly, totalDays, learnDays, revisionDays, days };
}

export default async function planView(_parts, query = {}) {
  const plan = store.plan();
  const daysTo = (iso) => Math.round((new Date(iso + 'T00:00:00') - new Date(new Date().setHours(0, 0, 0, 0))) / 86400000);
  const startDate = plan?.examDate || defaultExam();
  const node = el(`<div>
    <h1>Study planner</h1>
    <div class="card" id="form">
      <p class="muted">Tell me your exam date and daily study hours. The plan covers every chapter in KCET-weight order, gives extra time to chapters you are weak in, adds a weekly full mock, and keeps the last weeks for revision and previous-year papers. Regenerate any time. It re-reads your progress.</p>
      <div class="stack">
        <label class="field">KCET exam date <input type="date" id="date" value="${plan?.examDate || defaultExam()}"></label>
        ${examNote() ? `<div class="muted">${examNote()}</div>` : ''}
        <label class="row" style="gap:8px"><input type="checkbox" id="noDate" ${plan?.estimated && !useAnnounced(plan) ? 'checked' : ''}> ${laterExam().label}</label>
        <label class="row" style="gap:8px"><input type="checkbox" id="lastOnly" ${plan?.finalOnly || query.last || daysTo(startDate) <= LAST_DAYS ? 'checked' : ''}> Revision only: no new chapters. Past papers, my mistakes and most likely questions. Best for the last month.</label>
        <label class="field">Time you can study each day <select id="hours">${hoursOptions(plan?.hoursPerDay || 1)}</select></label>
        <button class="btn block" id="gen">${plan ? 'Regenerate plan' : 'Build my plan'}</button>
      </div>
    </div>
    <div id="out"></div>
  </div>`);
  const out = node.querySelector('#out');
  const render = () => {
    const p = store.plan(); if (!p) return;
    const today = store.today();
    const total = p.days.reduce((a, d) => a + d.tasks.length, 0), done = p.days.reduce((a, d) => a + d.tasks.filter((t) => t.done).length, 0);
    out.innerHTML = `${useAnnounced(p) ? `<div class="card" style="border-color:var(--accent)"><b>KEA has announced the date: KCET ${KCET_EXAM.year} is on ${KCET_EXAM.label}.</b> <span class="muted">Your plan was made with a guessed date.</span><div style="margin-top:8px"><button class="btn" id="useReal">Update my plan to this date</button></div></div>` : p.estimated ? '<div class="card" style="border-color:var(--accent)"><b>Exam date is only an estimate.</b> <span class="muted">Set the real date above when KEA announces it and tap Regenerate.</span></div>' : ''}${p.v === 2 && p.revisionDays ? `<div class="card" style="border-left:5px solid var(--accent)"><b>${p.finalOnly ? 'Revision only.' : `The last ${p.revisionDays} days are for revision.`}</b> <span class="muted">${p.finalOnly ? 'No new chapters' : 'No new chapters then'}: real past papers, your own mistakes, most likely questions and your weak chapters.</span></div>` : !p.v ? '<div class="card" style="border-color:var(--accent)"><b>The planner has a new last-month mode.</b> <span class="muted">Tap Regenerate plan above to get it: no new chapters in the last 30 days.</span></div>' : ''}<div class="card"><div class="row spread"><b>${p.totalDays} days to exam</b><span class="pill">${p.learnDays} learning · ${p.revisionDays} revision</span></div><div class="muted">${done}/${total} tasks done · 🔥 ${store.streak()}-day streak (a day counts when all its tasks are done)</div><div class="progress" style="margin-top:6px"><span style="width:${100 * done / Math.max(1, total)}%"></span></div></div>
      ${p.days.filter((d) => d.date >= today).slice(0, 28).map((d) => `<div class="card" ${d.date === today ? 'style="border-color:var(--primary-2)"' : ''}>
        <div class="row spread"><b>${d.date === today ? 'Today' : fmtDate(new Date(d.date + 'T00:00:00'))}</b><span class="muted">${d.tasks.reduce((a, t) => a + t.hours, 0).toFixed(1)} h</span></div>
        ${d.tasks.map((t) => `<label class="row" style="margin:6px 0;align-items:flex-start"><input type="checkbox" data-d="${d.date}" data-k="${t.key}" ${t.done ? 'checked' : ''}> <span>${taskLink(t)} <span class="muted">· ${fmtH(t.hours)}</span></span></label>`).join('')}
      </div>`).join('')}
      <p class="muted">Showing the next 4 weeks.</p>`;
    out.querySelectorAll('input[type=checkbox]').forEach((c) => c.addEventListener('change', () => store.togglePlanTask(c.dataset.d, c.dataset.k)));
    out.querySelector('#useReal')?.addEventListener('click', async (e) => { e.target.disabled = true; store.setPlan({ ...(await buildPlan(KCET_EXAM.date, p.hoursPerDay)), estimated: false }); node.querySelector('#date').value = KCET_EXAM.date; node.querySelector('#noDate').checked = false; render(); });
  };
  node.querySelector('#gen').addEventListener('click', async () => {
    const est = node.querySelector('#noDate').checked;
    const date = est ? laterExam().date : node.querySelector('#date').value, hours = +node.querySelector('#hours').value;
    if (!date || new Date(date) <= new Date()) return alert('Pick a future exam date');
    store.setPlan({ ...(await buildPlan(date, hours, { finalOnly: node.querySelector('#lastOnly').checked })), estimated: est }); render(); window.scrollTo(0, 300);
  });
  node.querySelector('#date').addEventListener('change', (e) => { if (e.target.value) node.querySelector('#lastOnly').checked = daysTo(e.target.value) <= LAST_DAYS; });
  render();
  if (query.last) setTimeout(() => node.querySelector('#form').scrollIntoView({ block: 'start' }), 50);
  return node;
}
export function fmtH(h) { return h < 1 ? `${Math.round(h * 60)} min` : `${h} h`; }
export function taskLink(t) {
  if (t.type === 'chapter') return `<a href="#/chapter/${t.subject}/${t.slug}">${esc(t.title)}</a>`;
  if (t.type === 'revise') return `<a href="#/flashcards/${t.subject}/${t.slug}">${esc(t.title)}</a>`;
  if (t.type === 'mock') return `<a href="#/tests">${esc(t.title)}</a>`;
  if (t.type === 'pyq') return `<a href="${t.file ? '#/pyq/' + t.file : '#/pyq'}">${esc(t.title)}</a>`;
  if (t.type === 'mistakes') return `<a href="#/tests">${esc(t.title)}</a>`;
  if (t.type === 'likely') return `<a href="#/likely/${t.subject}">${esc(t.title)}</a>`;
  if (t.type === 'examday') return `<a href="#/examday">${esc(t.title)}</a>`;
  if (t.type === 'daily') return `<a href="#/today">${esc(t.title)}</a>`;
  return esc(t.title);
}
// A plan made with a guessed date for the exam KEA has now dated (not a plan for a later year).
export function useAnnounced(plan, now = new Date()) { const a = announcedExam(now); return !!(a && plan?.estimated && plan.examDate !== a.date && plan.examDate < `${a.year}-12-31`); }
export const HOURS = [[0.25, '15 minutes (Daily 10 only)'], [0.5, '30 minutes'], [1, '1 hour'], [2, '2 hours'], [3, '3 hours'], [4, '4 hours'], [6, '6 hours']];
export function hoursOptions(cur) { return HOURS.map(([v, l]) => `<option value="${v}" ${+cur === v ? 'selected' : ''}>${l}</option>`).join(''); }
// The KCET date KEA has announced (first day). Update this once a year when KEA announces the next one.
// 2027: announced 24 December 2026. Physics and Chemistry on the first day, Mathematics and Biology on the second.
export const KCET_EXAM = { year: 2027, date: '2027-04-16', label: '16 and 17 April 2027', apply: '10 January to 10 February 2027', papers: [['16 April', 'Physics and Chemistry'], ['17 April', 'Mathematics and Biology']] };
const dk = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// The announced date while it is still ahead, else null (after the exam, until next year's date is put in).
export function announcedExam(now = new Date()) { return KCET_EXAM.date > dk(now) ? KCET_EXAM : null; }
// The date the forms start with: the announced exam, or three months from today when none is announced.
export function defaultExam(now = new Date()) { const a = announcedExam(now); if (a) return a.date; const d = new Date(now); d.setMonth(d.getMonth() + 3); return dk(d); }
// For the "not this year" tick box: 1st PUC students write a year later, on a date KEA has not announced yet.
export function laterExam(now = new Date()) {
  const a = announcedExam(now);
  if (a) return { date: `${a.year + 1}-04-15`, label: `I am writing KCET in ${a.year + 1} (date not announced yet, plan up to April ${a.year + 1})` };
  return { date: defaultExam(now), label: "I don't know my exam date yet (plan for about 3 months)" };
}
// One line telling the student what the forms start with.
export function examNote(now = new Date()) { const a = announcedExam(now); return a ? `KCET ${a.year} is on ${a.label}. You can change the date.` : ''; }
