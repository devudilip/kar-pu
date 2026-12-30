import { mySubjects, syllabus, board } from '../data.js';
import { el, esc, math, questionHtml } from '../ui.js';
import { BOARD_EXAM, boardPapers, niceDate, whenText, daysTo } from '../boardexam.js';

const WARN = `<div class="card" style="border-left:5px solid var(--warn-text, #b45309)"><div class="kicker">Please read before you use this</div>
  <ul style="margin:6px 0 0;padding-left:18px">
    <li><b>For practice only.</b> These are not official board questions or answers. They may contain mistakes.</li>
    <li><b>Model answers are for remembering the key points.</b> In the exam, write in your own words with the steps, diagrams and units your teacher taught.</li>
    <li>Follow your textbook and teacher first.</li>
  </ul></div>`;

// #/board            the board exam page: dates, and board questions chapter by chapter
// #/board/<subject>  the questions marked "asked very often" for one subject, biggest marks first
export default async function boardView([subjectId]) {
  const subs = mySubjects(); const syl = await syllabus();
  const subject = subs.find((s) => s.id === subjectId);
  if (subject) return mostAsked(subject, (syl[subject.id] || []).filter((c) => c.puc === 2));
  const papers = boardPapers(subs.map((s) => s.id)); const name = (id) => subs.find((s) => s.id === id)?.name || id;
  const over = daysTo(BOARD_EXAM.end) < 0;
  const node = el(`<div>
    <h1>2nd PUC board exam</h1>
    <div class="card" style="border-color:var(--primary)">
      <div class="kicker">Exam 1 · ${BOARD_EXAM.year}</div>
      ${over ? '<p style="margin:6px 0">Exam 1 is over. The questions below stay here for Exam 2 and for next year.</p>' : `
      <table style="width:100%;border-collapse:collapse;margin-top:6px">${papers.map((p) => `<tr><td style="padding:6px 0"><b>${esc(name(p.subject))}</b><div class="muted" style="font-size:.85rem">${BOARD_EXAM.marks[p.subject]} marks written paper</div></td><td style="padding:6px 0;text-align:right">${niceDate(p.date)}<div class="muted" style="font-size:.85rem">${whenText(p.days)}</div></td></tr>`).join('')}</table>
      <p class="muted" style="margin:8px 0 0">Each paper is from ${BOARD_EXAM.time}. Exam 1 runs from 27 February to 18 March.</p>`}
      <p class="muted" style="margin:6px 0 0;font-size:.85rem">Exam 2 (to improve marks): ${subs.filter((s) => BOARD_EXAM.exam2[s.id]).map((s) => `${esc(s.name)} ${niceDate(BOARD_EXAM.exam2[s.id]).replace(/^\w+,? /, '')}`).join(', ')}. Source: ${BOARD_EXAM.source}. Check your hall ticket and <a href="https://kseab.karnataka.gov.in/" target="_blank" rel="noopener">kseab.karnataka.gov.in</a> for any change.</p>
    </div>
    <div class="card"><b>Why the board exam matters for KCET</b><div class="muted" style="margin-top:4px">Your KCET rank is 50% board marks and 50% CET marks in your subjects. A good board paper lifts your rank as much as a good CET paper.</div></div>
    <div class="card"><b>How to use the days you have</b>
      <ol style="margin:6px 0 0;padding-left:20px">
        <li>Start with "Asked very often" for the paper that comes first.</li>
        <li>Cover the answer, write it on paper, then open the model answer and check the points the examiner looks for.</li>
        <li>Do the 5-mark and 3-mark questions first. They carry most of the paper.</li>
        <li>Keep the Daily 10 going. It takes 8 minutes and keeps KCET practice alive.</li>
      </ol></div>
    ${subs.map((s) => { const chs = (syl[s.id] || []).filter((c) => c.puc === 2); const p = papers.find((x) => x.subject === s.id); return chs.length ? `
      <h2>${esc(s.name)} ${p ? `<span class="muted" style="font-weight:400;font-size:.9rem">· ${niceDate(p.date)}</span>` : ''}</h2>
      <a class="card link" href="#/board/${s.id}" style="border-color:var(--primary-2)"><b>Asked very often: ${esc(s.name)}</b><div class="muted">The questions that come most in the board paper, from every chapter, with model answers.</div></a>
      <div class="card" style="padding:4px 14px">${chs.map((c, i) => `<a class="row spread" href="#/chapter/${s.id}/${c.slug}?tab=board" style="padding:10px 0;${i ? 'border-top:1px solid var(--border);' : ''}text-decoration:none;color:inherit"><span>${esc(c.title)}</span><span class="muted">→</span></a>`).join('')}</div>` : ''; }).join('')}
    ${WARN}
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">${subs.map((s) => `<a class="btn small secondary" href="#/sheet/${s.id}?puc=2">Formula sheets: ${esc(s.name)}</a>`).join('')}</div>
  </div>`);
  return node;
}

async function mostAsked(subject, chapters) {
  const node = el(`<div><a href="#/board" class="muted">← Board exam</a><h1>Asked very often: ${esc(subject.name)}</h1><div id="out"><div class="loading"><div class="spin"></div>Loading…</div></div></div>`);
  const out = node.querySelector('#out');
  const files = await Promise.all(chapters.map(async (c) => ({ c, b: await board(subject.id, c.slug) })));
  const got = files.filter((f) => f.b); const all = got.flatMap(({ c, b }) => b.questions.filter((q) => q.frequency === 'very often').map((q) => ({ ...q, chapter: c })));
  if (!all.length) { out.innerHTML = '<div class="card empty">Could not load the questions. Connect to the internet once and open this page again.</div>'; return node; }
  const groups = [5, 3, 2, 1].map((m) => [m, all.filter((q) => q.marks === m)]).filter(([, qs]) => qs.length);
  out.innerHTML = `
    <div class="card"><b>${all.length} questions from ${got.length} chapters.</b> <span class="muted">Write each answer on paper first, then open the model answer.</span>${got.length < chapters.length ? `<div class="muted" style="margin-top:4px">${chapters.length - got.length} chapters did not load. Connect to the internet once to get them.</div>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${groups.map(([m, qs]) => `<a class="btn small secondary" href="#" data-jump="m${m}">${m}-mark · ${qs.length}</a>`).join('')}</div></div>
    ${WARN}
    ${groups.map(([m, qs]) => `<h2 id="m${m}">${m}-mark questions <span class="muted" style="font-weight:400;font-size:.9rem">· ${qs.length}</span></h2>
      ${qs.map((q) => `<div class="card">
        <div class="muted" style="font-size:.85rem;margin-bottom:4px"><a href="#/chapter/${subject.id}/${q.chapter.slug}?tab=board">${esc(q.chapter.title)}</a></div>
        ${questionHtml(q, 'margin-bottom:6px')}
        <div class="muted" style="font-size:.85rem">${esc(q.type || '')}${q.keywords?.length ? ' · examiner looks for: ' + q.keywords.map(esc).join(', ') : ''}</div>
        <details style="margin-top:8px"><summary class="btn small secondary" style="display:inline-flex">Show model answer</summary><div class="explain">${q.answer}</div></details>
      </div>`).join('')}`).join('')}
    <p class="muted">Written in the Karnataka PU pattern by teachers with AI assistance, for practice only. Not official PU Board material. Found an error? Use the feedback form in Settings.</p>`;
  out.querySelectorAll('[data-jump]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); out.querySelector('#' + a.dataset.jump).scrollIntoView({ block: 'start' }); }));
  math(out);
  return node;
}
