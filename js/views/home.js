import { syllabus, mySubjects } from '../data.js';
import { applyNotice, APPLY } from '../apply.js';
import { boardSeason, niceDate, whenText } from '../boardexam.js';
import { studyNext, whyLine, chapterStats } from '../next.js';
import { store } from '../store.js';
import { el, esc, fmtDate, toast, fmtTime } from '../ui.js';
import { buildPlan, taskLink, hoursOptions, defaultExam, laterExam, examNote, fmtH, useAnnounced, KCET_EXAM } from './plan.js';
import { weekStats } from './report.js';
import { searchBox, bindSearchBox } from './search.js';
import { subjectCards, streamControlHtml, bindStreamControl } from './chapters.js';
import { savedExam, timeLeft } from './exam.js';

const FEEDBACK = 'https://forms.gle/YW9CKJa22dX5C2ph8';

// Chapter name from a plan task title. Only the known endings are removed, because chapter names can contain ': '.
// Plans saved on phones before December 2026 use a long dash (\u2014) in place of the colon.
const planTaskName = (title) => title.replace(/(?: \u2014|:) (?:notes \+ practice \(part\)|finish practice|mistakes \+ flashcards)$/, '');

export default async function home() {
  const syl = await syllabus();
  const st = store.get();
  const plan = store.plan();
  const today = store.today();
  const dailyDone = !!store.daily(today);
  const attempted = Object.keys(st.attempts).length;
  const streak = store.streak();

  // Cards due today: computed from locally stored card states (no deck downloads on the home page)
  const due = Object.values(st.cards || {}).filter((k) => k.lvl > 0 && k.next <= Date.now()).length;

  const todayPlan = plan?.days.find((d) => d.date === today);
  const chapterTask = todayPlan?.tasks.find((t) => ['chapter', 'revise', 'mistakes', 'likely', 'examday'].includes(t.type));
  const STEP_SUB = { chapter: 'Read the notes, then practise the questions', revise: 'Revise: mistakes + flashcards', mistakes: 'A short test of the questions you got wrong', likely: 'Question types KCET repeats', examday: 'No new topics today' };
  const inLastMonth = !!(plan?.v === 2 && todayPlan && plan.days.indexOf(todayPlan) >= plan.learnDays);
  const oldPlanLate = !!(plan && !plan.v && plan.days.filter((d) => d.date >= today).length <= 30);
  const mockTask = todayPlan?.tasks.find((t) => t.type === 'mock' || t.type === 'pyq');
  const daysLeft = plan ? plan.days.filter((d) => d.date >= today).length : null;
  // Continue: an unfinished test beats a remembered chapter/deck
  let cont = null;
  try { const ex = savedExam(); if (ex && ex.qs) { const left = Math.max(0, Math.round(timeLeft(ex, Date.now()))); const answered = ex.answers.filter((a) => a !== null).length; cont = left > 0 ? { href: '#/exam', title: ex.cfg.title, sub: `${answered} of ${ex.qs.length} answered · ${fmtTime(left)} left${ex.paused ? ' · paused' : ''}`, cta: 'Resume test' } : { href: '#/exam', title: ex.cfg.title, sub: `Time is up · ${answered} of ${ex.qs.length} answered`, cta: 'See result' }; } } catch {}
  const last = store.last();
  if (!cont && last && Date.now() - last.t < 7 * 86400000) cont = { href: last.href, title: last.title, sub: last.sub, cta: 'Continue' };

  // What to study next: the chapters where practice gains the most marks (js/next.js). Shown once there is something to go on.
  const nextUp = attempted >= 10 ? studyNext(mySubjects().flatMap((s) => (syl[s.id] || []).map((c) => ({ ...c, subject: s.id, subjectName: s.name }))), chapterStats(st.attempts), 3) : [];
  const applyNow = applyNotice(new Date(), plan, st.settings); // temporary: stops by itself after the last date (js/apply.js)
  const boardNow = boardSeason(mySubjects().map((s) => s.id), plan);
  const isNew = attempted === 0 && !plan && !cont;            // first visit: one sentence, one button
  const run = dailyDone ? null : store.dailyRun(today);        // Daily 10 started but not finished
  const afterFirstSet = attempted >= 10;                       // install and plan prompts wait until the student has practised
  const isSunday = new Date().getDay() === 0; const ws = weekStats(); const reportSeen = st.settings.reportSeen === today;
  const node = el(`<div>
    ${isNew ? `<div class="card hero" style="text-align:center">
      <div class="kicker">Free for every Karnataka student</div>
      <h1 style="margin:6px 0">Practise for KCET free.</h1>
      <p class="muted" style="margin:0 0 14px">No login and no fees. Works on any phone.</p>
      ${streamControlHtml(true)}
      <a class="btn block" href="#/today?start=1" style="font-size:1.15rem;padding:16px 18px">Start 10 questions · 8 min</a>
      <div class="row" style="margin-top:10px;gap:8px"><a class="btn secondary" href="#/" data-scroll="subjects" style="flex:1">Choose a chapter</a><a class="btn secondary" href="#/pyq" style="flex:1">Solve a past paper</a></div>
    </div>` : `
    ${cont ? `<a class="card link" href="${cont.href}" style="border-color:var(--primary);background:var(--selected-bg)"><div class="kicker">Continue where you left off</div><div class="row spread" style="align-items:center"><span><b style="font-size:1.1rem">${esc(cont.title)}</b><div class="muted">${esc(cont.sub)}</div></span><span class="btn">${cont.cta} →</span></div></a>` : ''}
    ${dailyDone ? '' : `<a class="card link" href="#/today?start=1" style="border-color:var(--primary)"><div class="row spread" style="align-items:center"><span><b style="font-size:1.1rem">${run ? `Daily 10 · question ${run.i + 1} of 10` : "Today's 10 questions"}</b><div class="muted">${run ? 'Pick up where you stopped.' : 'Takes 8 minutes.'}</div></span><span class="btn">${run ? 'Continue' : 'Start'} →</span></div></a>`}
    <div class="row" style="margin:2px 0 10px">${plan ? `<span class="pill">📅 ${daysLeft} days to exam</span>` : ''}${streak ? `<span class="pill ok">🔥 ${streak}-day streak</span>` : ''}<span class="pill">${attempted} questions done</span></div>
    ${nextUp.length ? `<div class="card" id="nextUp">
      <div class="kicker">What to study next</div>
      <div class="muted" style="margin:2px 0 6px">${nextUp.some((r) => r.kind === 'fix') ? 'Picked from your own answers: these chapters can gain you the most marks.' : 'The chapters KCET asks the most from that you have not started.'}</div>
      ${nextUp.map((r, i) => `<a class="row spread" href="#/chapter/${r.subject}/${r.slug}${r.kind === 'fix' ? '?tab=practice' : ''}" style="align-items:center;gap:10px;padding:9px 0;${i ? 'border-top:1px solid var(--border);' : ''}text-decoration:none;color:inherit">
        <span><b>${esc(r.title)}</b> <span class="muted">· ${esc(r.subjectName)}</span><div class="muted" style="font-size:.9rem">${whyLine(r)}</div></span>
        <span class="pill ${r.kind === 'fix' ? 'bad' : ''}" style="white-space:nowrap">${r.kind === 'fix' ? 'Practise →' : 'Start →'}</span></a>`).join('')}
    </div>` : ''}
    ${applyNow ? `<div class="card" id="applyCard" style="border-color:${applyNow.urgent ? 'var(--bad, #b91c1c)' : 'var(--accent)'};background:var(--trick-bg)">
      <b>${esc(applyNow.title)}</b><div class="muted" style="margin:2px 0 6px">${esc(applyNow.line)}</div>
      <details><summary class="muted" style="cursor:pointer">What to keep ready</summary><ul style="margin:6px 0 0;padding-left:18px">
        <li>Recent passport photo, your signature and left thumb impression, as image files on the phone.</li>
        <li>SSLC marks card (for your name, date of birth and register number).</li>
        <li>Caste and income certificate numbers, if you claim reservation.</li>
        <li>Certificates for any quota you claim: rural, Kannada medium, Kalyana Karnataka and others.</li>
        <li>A mobile number and email that will work until admission is over.</li>
        <li class="muted">This list is from earlier years. Read the KEA bulletin for the exact list and the fee. Dates as reported in the news: check the KEA site.</li></ul></details>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">${applyNow.state === 'open' ? `<a class="btn small" href="${APPLY.site}" target="_blank" rel="noopener">Open the KEA site</a><button class="btn small secondary" id="applied">I have applied</button>` : `<a class="btn small secondary" href="${APPLY.site}" target="_blank" rel="noopener">KEA site</a>`}</div>
    </div>` : ''}
    ${boardNow ? `<a class="card link" id="boardCard" href="#/board"><div class="kicker">2nd PUC board exam</div><b>${esc(mySubjects().find((s) => s.id === boardNow.next.subject)?.name || '')} paper ${whenText(boardNow.next.days)}</b> <span class="muted">· ${niceDate(boardNow.next.date)}</span><div class="muted" style="margin-top:2px">Board marks are half of your KCET rank. Dates and the questions asked most, with model answers →</div></a>` : ''}
    ${store.streakAtRisk() ? `<a class="card link" href="#/today" style="border-color:var(--bad);background:var(--bad-bg)"><b>🔥 Your ${streak}-day streak ends at midnight.</b> <span class="muted">Finish today's tasks →</span></a>` : ''}
    ${isSunday && ws.n && !reportSeen ? `<a class="card link" href="#/report" style="border-color:var(--accent);background:var(--trick-bg)"><div class="kicker">Sunday</div><div class="row spread" style="align-items:center"><span><b style="font-size:1.1rem">Your weekly report card is ready</b><div class="muted">${ws.n} questions this week · ${Math.round(100 * ws.c / Math.max(1, ws.n))}% correct</div></span><span class="btn small">Open →</span></div></a>` : ''}
    ${plan && daysLeft !== null && daysLeft <= 10 ? `<a class="card link" href="#/examday" style="border-color:var(--accent);background:var(--trick-bg)"><b>🎒 ${daysLeft} days to go.</b> <span class="muted">Open your last-week plan and exam-day checklist →</span></a>` : ''}
    ${useAnnounced(plan) ? `<a class="card link" href="#/plan" style="border-color:var(--accent)"><b>KCET ${KCET_EXAM.year} is on ${KCET_EXAM.label}.</b> <span class="muted">Your plan uses a guessed date. Update it →</span></a>` : ''}
    ${!plan && afterFirstSet ? `<div class="card">
      <div class="kicker">Want a daily plan?</div>
      <p class="muted" style="margin:4px 0 8px">Tell us how much time you have. We will tell you what to study each day.</p>
      <div class="stack">
        <select id="hours">${hoursOptions(1)}</select>
        <input type="date" id="examDate" value="${defaultExam()}">
        ${examNote() ? `<div class="muted">${examNote()}</div>` : ''}
        <label class="row muted" style="gap:8px"><input type="checkbox" id="noDate" ${examNote() ? '' : 'checked'}> ${laterExam().label}</label>
        <button class="btn block" id="makePlan">Make my plan →</button>
      </div>
    </div>` : ''}
    ${afterFirstSet ? installBanner() : ''}`}

    ${oldPlanLate ? `<a class="card link" href="#/plan?last=1" style="border-color:var(--accent);background:var(--trick-bg)"><b>${daysLeft} days to KCET. Switch to the last-month plan.</b> <span class="muted">No new chapters: past papers, your mistakes and most likely questions →</span></a>` : ''}
    ${plan ? `    <div class="kicker" style="margin:14px 0 6px">Today's plan${inLastMonth ? ' · last month: no new chapters' : ''}</div>
    <div class="steps">
      <a class="step ${dailyDone ? 'done' : ''}" href="#/today"><span class="num">${dailyDone ? '✓' : '1'}</span><span><b>Daily 10</b><span class="muted">${dailyDone ? 'Done for today. Come back tomorrow to keep the streak.' : 'Ten questions. Takes 8 minutes and keeps your streak.'}</span></span><span class="go">Go →</span></a>
      ${chapterTask ? `<a class="step ${chapterTask.done ? 'done' : ''}" href="${linkOf(chapterTask)}"><span class="num">${chapterTask.done ? '✓' : '2'}</span><span><b>${esc(planTaskName(chapterTask.title))}</b><span class="muted">${STEP_SUB[chapterTask.type]} · ${fmtH(chapterTask.hours)}</span></span><span class="go">Open →</span></a>`
                     : ''}
      ${mockTask ? `<a class="step ${mockTask.done ? 'done' : ''}" href="${linkOf(mockTask)}"><span class="num">${mockTask.done ? '✓' : '3'}</span><span><b>${esc(mockTask.title.split(' (')[0])}</b><span class="muted">Timed like the real exam · ${fmtH(mockTask.hours)}</span></span><span class="go">Start →</span></a>`
                  : (due ? `<a class="step" href="#/flashcards"><span class="num">3</span><span><b>Revise flashcards</b><span class="muted">${due} cards are due for review today.</span></span><span class="go">Revise →</span></a>` : '')}
    </div>

` : ''}
    <div style="margin:14px 0 4px">${searchBox('Search a chapter or topic, e.g. Doppler, pH, integrals')}</div>
    <div class="row spread" style="align-items:center;flex-wrap:wrap"><h2 id="subjects">Subjects</h2>${streamControlHtml()}</div>
    <div id="subjectList">${subjectCards(syl, st)}</div>

    <details class="more" open><summary class="btn secondary block" style="margin-top:10px">More: past papers, tests, plan, rank</summary>
    <div class="grid two" style="margin-top:10px">
      <a class="card link" href="#/pyq"><b>📚 Past papers</b><div class="muted">The real KCET papers, 2009 to 2026, timed, with answers.</div></a>
      <a class="card link" href="#/tests"><b>📝 Practice tests</b><div class="muted">Full 60-question practice papers made by us, in the exam pattern.</div></a>
      <a class="card link" href="#/speed"><b>⏱ Speed training</b><div class="muted">60-second drills. Learn to skip and return.</div></a>
      <a class="card link" href="#/rank"><b>🎯 Rank calculator</b><div class="muted">Board marks + CET marks → rank estimate.</div></a>
      <a class="card link" href="#/plan"><b>📆 My study plan</b><div class="muted">${plan ? `${daysLeft} days left · edit plan` : 'Day-by-day schedule to your exam.'}</div></a>
      <a class="card link" href="#/progress"><b>📈 Progress & mistakes</b><div class="muted">Weak chapters and why you go wrong.</div></a>
      <a class="card link" href="#/likely"><b>🎯 Most likely questions</b><div class="muted">The question types KCET asks again and again, from 18 years of papers. Tick them off as you practise.</div></a>
      <a class="card link" href="#/examday"><b>🎒 Last 7 days & exam day</b><div class="muted">Final-week plan, what to carry, hall strategy.</div></a>
      <a class="card link" href="#/report"><b>🗂 Weekly report card</b><div class="muted">This week's score, shareable as an image.</div></a>
    </div>

    <div class="card">
      <b>Remember</b>
      <ul class="muted" style="padding-left:1.2rem;margin:6px 0 0">
        <li>60 questions per subject, 80 minutes, 1 mark each. <b>No negative marking</b>, so answer everything.</li>
        <li>Rank = 50% board PCM marks + 50% CET marks. The board exam matters just as much.</li>
      </ul>
    </div>
    </details>
    ${attempted ? '<p class="muted" style="text-align:center">✓ Your progress is saved on this phone. <a href="#/settings">Back it up</a></p>' : ''}
    <p class="muted" style="text-align:center">Free · non-profit · no ads · not affiliated with KEA · <a href="${FEEDBACK}" target="_blank" rel="noopener">Report a mistake</a> · <a href="/kcet/">All lessons and papers</a> · <a href="#/settings">About & settings</a></p>
  </div>`);

  bindSearchBox(node);
  node.querySelector('#installNow')?.addEventListener('click', async () => { const p = window.__installPrompt; if (!p) return; p.prompt(); const { outcome } = await p.userChoice; if (outcome === 'accepted') { toast('Installed. Open it from your home screen.'); node.querySelector('#installBanner')?.remove(); } });
  node.querySelector('#installLater')?.addEventListener('click', () => { localStorage.setItem('kcet.installDismissed', String(Date.now())); node.querySelector('#installBanner')?.remove(); });
  window.addEventListener('kcet:installable', () => { const b = node.querySelector('#installBanner'); if (b) { b.querySelector('#installNow')?.classList.remove('hidden'); b.querySelector('.install-how')?.classList.add('hidden'); } }, { once: true });
  node.querySelectorAll('[data-scroll]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); node.querySelector('#' + a.dataset.scroll)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  node.querySelector('#makePlan')?.addEventListener('click', async (e) => {
    const est = node.querySelector('#noDate').checked;
    const date = est ? laterExam().date : node.querySelector('#examDate').value, hours = +node.querySelector('#hours').value;
    if (!date || new Date(date) <= new Date()) return alert('Please pick a future exam date');
    e.target.disabled = true; e.target.textContent = 'Building…';
    store.setPlan({ ...(await buildPlan(date, hours)), estimated: est });
    toast('Your plan is ready.');
    location.reload();
  });
  bindStreamControl(node, () => window.dispatchEvent(new HashChangeEvent('hashchange')));
  node.querySelector('#applied')?.addEventListener('click', () => { store.setSetting(APPLY.key, true); node.querySelector('#applyCard').remove(); toast('Good. All the best.'); });
  return node;
}
function linkOf(t) { return t.type === 'chapter' ? `#/chapter/${t.subject}/${t.slug}` : t.type === 'revise' ? `#/flashcards/${t.subject}/${t.slug}` : t.type === 'mock' || t.type === 'mistakes' ? '#/tests' : t.type === 'pyq' ? (t.file ? `#/pyq/${t.file}` : '#/pyq') : t.type === 'likely' ? `#/likely/${t.subject}` : t.type === 'examday' ? '#/examday' : '#/today'; }

function installBanner() {
  const standalone = window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const dismissed = +localStorage.getItem('kcet.installDismissed') || 0;
  if (standalone || Date.now() - dismissed < 7 * 86400000) return '';
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/.test(ua);
  const canPrompt = !!window.__installPrompt;
  const how = isIOS ? 'Tap the <b>Share</b> button (square with arrow) → <b>Add to Home Screen</b>.'
    : isAndroid ? 'Tap the browser <b>⋮ menu</b> → <b>Add to Home screen</b> / <b>Install app</b>.'
    : 'In Chrome or Edge: click the <b>install icon</b> in the address bar, or menu → <b>Install KCET Prep</b>.';
  return `<div class="card install-banner" id="installBanner">
    <div class="row spread" style="align-items:center;gap:10px">
      <span><b>📲 Install the app</b><div class="muted">Opens full-screen, works offline, no store needed.</div><div class="muted install-how ${canPrompt ? 'hidden' : ''}" style="margin-top:4px">${how}</div></span>
      <span class="row" style="gap:6px"><button class="btn small ${canPrompt ? '' : 'hidden'}" id="installNow">Install</button><button class="btn small ghost" id="installLater">Later</button></span>
    </div></div>`;
}
