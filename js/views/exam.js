import { SUBJECTS, questionsByIds, pyqQuestions, pyqChapter, shuffle, sampleQuestions, chapter } from '../data.js';
import { store } from '../store.js';
import { el, esc, math, fmtTime, optionButton, toast, questionHtml } from '../ui.js';

// The test in progress lives in localStorage, not sessionStorage: Android often kills a backgrounded app
// (or the installed app's tab), and an 80-minute mock must survive that. tests.js writes CONFIG_KEY to start one.
export const SAVE_KEY = 'kcet.examState';
export const CONFIG_KEY = 'kcet.examConfig';
export function savedExam() {
  try {
    for (const k of [SAVE_KEY, CONFIG_KEY]) { const v = sessionStorage.getItem(k); if (v && !localStorage.getItem(k)) localStorage.setItem(k, v); sessionStorage.removeItem(k); } // from older versions
    return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  } catch { return null; }
}
export function clearExam() { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(CONFIG_KEY); } catch {} }

// Pause is allowed for practice-style tests (chapter, custom, revision) but not for full mocks, past papers or class tests,
// which stay strict like the real exam.
export const isPausable = (cfg) => !!cfg && !cfg.pyq && !cfg.weighted && !cfg.cls; // cls = a class test: same clock for everyone

// Pure pause/resume helpers (tested in tests/exam-timer.test.mjs). They return a new state object.
export function applyPause(state, now) {
  if (state.paused) return state;
  return { ...state, paused: true, pausedAt: now };
}
export function applyResume(state, now) {
  if (!state.paused) return state;
  const d = Math.max(0, now - (state.pausedAt ?? now));
  return { ...state, paused: false, pausedAt: null, endAt: state.endAt + d, pausedMs: (state.pausedMs || 0) + d };
}
// Time spent on each question, in ms. Called every second and whenever the question on screen changes: the time
// since the last call goes to the question that was on screen. A gap longer than `cap` (app closed, phone asleep,
// tab in the background) is counted as `cap`, so time away from the test is never blamed on a question.
export function accrue(state, now, visible = true, cap = 2000) {
  const spent = state.spent || Array(state.qs.length).fill(0);
  const i = state.timedIdx ?? state.idx;
  if (!state.paused && visible && state.timedAt != null) spent[i] += Math.min(cap, Math.max(0, now - state.timedAt));
  return Object.assign(state, { spent, timedIdx: state.idx, timedAt: now });
}
// Seconds left on the clock; frozen at the moment of pausing while paused.
export const timeLeft = (state, now) => (state.endAt - (state.paused ? state.pausedAt : now)) / 1000;

function persistState(state) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { console.warn('exam save failed', e); } }

async function buildQuestions(cfg) {
  if (cfg.pyq) return pyqQuestions(cfg.pyq);
  if (cfg.pyqChapter) { // past KCET questions of one chapter, newest first; cfg.count keeps the latest N
    const c = await pyqChapter(cfg.pyqChapter.subject, cfg.pyqChapter.slug);
    const qs = (c?.questions || []).map((q) => ({ ...q, subject: c.subject, chapter: c.slug, pyq: true }));
    return cfg.count ? qs.slice(0, cfg.count) : qs;
  }
  if (cfg.ids) { const map = await questionsByIds(cfg.ids); return cfg.ids.map((id) => map[id]).filter(Boolean); }
  if (cfg.chapter) { const ch = await chapter(cfg.chapter.subject, cfg.chapter.slug); return shuffle(ch.questions).slice(0, cfg.count); }
  // Both full mocks and custom tests draw across chapters in proportion to KCET weight, loading only the chapters used.
  return sampleQuestions({ subjects: cfg.subjects, count: cfg.count, puc: cfg.puc || 0, difficulty: cfg.difficulty || '' });
}

export default async function exam() {
  let state = savedExam();
  if (!state) {
    let cfg = null; try { cfg = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null'); } catch {}
    if (!cfg) { location.hash = '#/tests'; return null; }
    const qs = await buildQuestions(cfg);
    if (!qs.length) { clearExam(); alert('No questions match this selection yet.'); location.hash = '#/tests'; return null; }
    state = { cfg, qs, answers: Array(qs.length).fill(null), review: Array(qs.length).fill(false), idx: 0, start: Date.now(), endAt: Date.now() + cfg.minutes * 60000 };
    persistState(state);
  }
  state.timedAt = null; state.timedIdx = state.idx; // time away (a reload, a closed tab) is not counted against a question
  const track = () => accrue(state, Date.now(), document.visibilityState !== 'hidden');
  const persist = () => persistState(state);
  const { qs } = state;
  const pausable = isPausable(state.cfg);
  if (!pausable && state.paused) state = applyResume(state, Date.now()); // never leave a strict test frozen

  const node = el(`<div>
    <div class="exam-top">
      <div><b>${esc(state.cfg.title)}</b><div class="muted" id="counter"></div></div>
      <div class="row"><span class="timer" id="timer"></span>${pausable ? '<button class="btn small ghost" id="pause">⏸ Pause</button>' : ''}<button class="btn small" id="submit">Submit</button></div>
    </div>
    <div id="q"></div>
    <div class="card">
      <div class="row spread"><b>Question palette</b><button class="btn small ghost" id="togglePal">Show</button></div>
      <div id="pal" class="hidden">
        <div class="legend"><span><i style="background:var(--ok-bg);border-color:var(--ok)"></i>Answered</span><span><i style="background:#ede9fe;border-color:#7c3aed"></i>Marked for review</span><span><i></i>Not answered</span></div>
        <div class="palette" id="palette"></div>
      </div>
    </div>
  </div>`);

  const qBox = node.querySelector('#q');
  function renderQ() {
    track(); // close the time of the question that was on screen
    const i = state.idx, q = qs[i], p = !!state.paused;
    const dis = p ? 'disabled' : '';
    node.querySelector('#counter').textContent = `Question ${i + 1} of ${qs.length}${q.subject ? ' · ' + SUBJECTS.find((s) => s.id === q.subject)?.name : ''}`;
    qBox.innerHTML = `<div class="card" style="position:relative">
      ${p ? `<div id="pausedOverlay" style="position:absolute;inset:0;z-index:5;background:var(--card);border-radius:var(--radius);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px;text-align:center">
        <div style="font-size:1.15rem"><b>Paused. Your time is saved</b></div>
        <button class="btn" id="resume" style="font-size:1.1rem;padding:14px 36px">▶ Resume</button>
      </div>` : ''}
      ${state.review[i] ? '<div style="margin-bottom:8px"><span class="badge-review">🔖 Marked for review</span></div>' : ''}
      ${questionHtml(q)}
      <div class="options">${q.options.map((o, j) => optionButton(o, j, state.answers[i] === j ? 'selected' : '', p)).join('')}</div>
      <div class="row spread" style="margin-top:12px">
        <button class="btn secondary" id="prev" ${i === 0 || p ? 'disabled' : ''}>← Prev</button>
        <button class="btn ghost" id="clear" ${state.answers[i] === null || p ? 'disabled' : ''}>Clear</button>
        <button class="btn ghost" id="mark" ${dis} style="${state.review[i] ? 'background:#ede9fe;color:#5b21b6;border-color:#c4b5fd' : ''}">${state.review[i] ? '🔖 Unmark' : '🔖 Mark for review & Next'}</button>
        <button class="btn" id="next" ${dis}>${i === qs.length - 1 ? 'Finish' : 'Save & Next →'}</button>
      </div>
    </div>`;
    math(qBox);
    if (p) {
      qBox.querySelector('#resume').addEventListener('click', resume);
    }
    const pauseBtn = node.querySelector('#pause');
    if (pauseBtn) pauseBtn.disabled = p;
    qBox.querySelectorAll('.option').forEach((b) => b.addEventListener('click', () => { if (state.paused) return; state.answers[i] = +b.dataset.i; persist(); renderQ(); renderPal(); }));
    qBox.querySelector('#prev').addEventListener('click', () => { state.idx--; persist(); renderQ(); renderPal(); });
    qBox.querySelector('#next').addEventListener('click', () => { if (i === qs.length - 1) return confirmSubmit(); state.idx++; persist(); renderQ(); renderPal(); });
    qBox.querySelector('#clear').addEventListener('click', () => { state.answers[i] = null; persist(); renderQ(); renderPal(); });
    qBox.querySelector('#mark').addEventListener('click', () => { const was = state.review[i]; state.review[i] = !was; if (!was && i < qs.length - 1) { toast('Marked for review. Come back to it from the palette'); state.idx++; } persist(); renderQ(); renderPal(); window.scrollTo(0, 0); });
  }
  const palBox = node.querySelector('#palette');
  function renderPal() {
    palBox.innerHTML = qs.map((_, i) => `<button ${state.paused ? 'disabled' : ''} class="${state.answers[i] !== null ? 'answered' : ''} ${state.review[i] ? 'review' : ''} ${i === state.idx ? 'current' : ''}" data-i="${i}">${i + 1}</button>`).join('');
    palBox.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { if (state.paused) return; state.idx = +b.dataset.i; persist(); renderQ(); renderPal(); window.scrollTo(0, 0); }));
  }
  node.querySelector('#togglePal').addEventListener('click', (e) => { const p = node.querySelector('#pal'); p.classList.toggle('hidden'); e.target.textContent = p.classList.contains('hidden') ? 'Show' : 'Hide'; });

  const timerEl = node.querySelector('#timer');
  let submitted = false;
  const tick = () => {
    track();
    const left = timeLeft(state, Date.now());
    timerEl.textContent = fmtTime(left);
    timerEl.classList.toggle('low', left < 300);
    if (left <= 0 && !submitted && !state.paused) { toast('Time is up. Submitting…'); finish(); }
  };
  const interval = setInterval(tick, 1000); tick();

  function pause() {
    if (!pausable || submitted || state.paused) return;
    state = applyPause(state, Date.now()); persist(); tick(); renderQ(); renderPal();
  }
  function resume() {
    if (!state.paused) return;
    state = applyResume(state, Date.now()); persist(); tick(); renderQ(); renderPal();
  }
  node.querySelector('#pause')?.addEventListener('click', pause);
  function onVisibility() { if (document.visibilityState === 'hidden') pause(); }
  if (pausable) document.addEventListener('visibilitychange', onVisibility);
  node._cleanup = () => { clearInterval(interval); document.removeEventListener('visibilitychange', onVisibility); };

  function confirmSubmit() {
    const unanswered = state.answers.filter((a) => a === null).length;
    if (confirm(`Submit test?${unanswered ? `\n\n${unanswered} question(s) unanswered. There is no negative marking in KCET, so answer every question.` : ''}`)) finish();
  }
  node.querySelector('#submit').addEventListener('click', confirmSubmit);

  function finish() {
    if (submitted) return; submitted = true; clearInterval(interval);
    document.removeEventListener('visibilitychange', onVisibility);
    track();
    if (state.paused) state = applyResume(state, Date.now());
    const pausedSec = Math.round((state.pausedMs || 0) / 1000);
    const items = qs.map((q, i) => ({ qid: q.id, subject: q.subject, chapter: q.chapter, chosen: state.answers[i], correct: q.answer, also: q.alsoCorrect || [], grace: !!q.grace, review: state.review[i], sec: Math.round((state.spent?.[i] || 0) / 1000) }));
    let correct = 0, wrong = 0, skipped = 0;
    for (const it of items) { const ok = it.chosen === it.correct || it.also.includes(it.chosen) || (it.grace && it.chosen !== null); if (it.chosen === null) skipped++; else if (ok) correct++; else wrong++; if (it.chosen !== null) store.recordAttempt(it.qid, ok); }
    const test = { id: 't' + Date.now(), title: state.cfg.title, date: Date.now(), cfg: state.cfg, total: qs.length, correct, wrong, skipped, timeTaken: Math.max(0, Math.round((Date.now() - state.start) / 1000) - pausedSec), pausedSec, items, pyq: state.cfg.pyq || null };
    store.saveTest(test);
    if (state.cfg.pyq) store.completePlanTask('pyq'); else if (state.cfg.weighted) store.completePlanTask('mock'); else if (state.cfg.plan) store.completePlanTask(state.cfg.plan);
    clearExam();
    location.hash = '#/result/' + test.id;
  }

  renderQ(); renderPal();
  return node;
}
