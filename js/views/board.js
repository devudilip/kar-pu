import { mySubjects, syllabus, board, boardPapers as loadPapers, boardBlueprint } from '../data.js';
import { el, esc, math, questionHtml, askedHtml } from '../ui.js';
import { BOARD_EXAM, boardPapers, niceDate, whenText, daysTo } from '../boardexam.js';

// Everything below is on the board's own site (KSEAB II PUC Student Corner). We link to it and copy nothing.
// Refresh every year: the folder names carry the exam year.
const KSEAB = 'https://dpue-exam.karnataka.gov.in/kseabdpueqpue/';
const OFF = {
  physics: { code: '33', name: 'PHYSICS', qb: 'qp2026/33_PHYSICS_QB_KM_2025_26.pdf', q25: ['QP/33(NS)%20-%20PHYSICS.pdf', '24042025%20to%2006052025QPPDF/33%20Physics%2004-2025.pdf', 'exam3June2025QPPDF/33%20Physics.pdf'], e3: '2025%20E3%2033%20PHYSICS%20SOV%20REVISED.pdf' },
  chemistry: { code: '34', name: 'CHEMISTRY', qb: 'qp2026/34_CHEMISTRY_QB_05112025.pdf', q25: ['QP/34(NS)%20-%20CHEMISTRY.pdf', '24042025%20to%2006052025QPPDF/34%20Chemistry%2004-2025.pdf', 'exam3June2025QPPDF/34%20Chemistry.pdf'], e3: '2025%20E3%2034%20CHEMISTRY%20SOV%20156225.pdf' },
  maths: { code: '35', name: 'MATHEMATICS', qb: 'qp2026/35_MATHEMATICS_QB_2025_26.pdf', q25: ['QP/35(NS)%20-%20MATHEMATICS.pdf', '24042025%20to%2006052025QPPDF/35%20Mathematics%2004-2025.pdf', 'exam3June2025QPPDF/35%20Mathematics.pdf'], e3: '2025%20E3%2035%20MATHEMATICS%20%20SOV%201606225.pdf' },
  biology: { code: '36', name: 'BIOLOGY', qb: 'qp2026/36_BIOLOGY_QB_2025_26.pdf', q25: ['QP/36(NS)%20-%20BIOLOGY.pdf', '24042025%20to%2006052025QPPDF/36%20Biology%2004-2025.pdf', 'exam3June2025QPPDF/36%20Biology.pdf'], e3: '2025%20E3%2036%20BIOLOGY%20SOV%20156225.pdf' },
};
const D25 = 'https://dpue-exam.karnataka.gov.in/';
export function officialLinks(subject) {
  const o = OFF[subject]; if (!o) return null;
  return {
    exams: [
      { name: 'March 2026, Exam 1', paper: `${KSEAB}QPMA2027/${o.code}_QP_EX1_2027.pdf`, answers: `${KSEAB}QPMA2027/${o.code}_MP_EX1_2027.pdf` },
      { name: '2026, Exam 2', paper: `${KSEAB}QPMA2027/${o.code}_QP_EX2_2027.pdf`, answers: `${KSEAB}QPMA2027/${o.code}_MP_EX2_2027.pdf` },
      { name: 'March 2025, Exam 1', paper: `${D25}ModelQp2025/${o.q25[0]}`, answers: `${D25}sovdpue2025exam1/sov2025exam-1/${o.code}.pdf` },
      { name: '2025, Exam 2', paper: `${D25}ModelQp2025/${o.q25[1]}`, answers: `${D25}sovdpue2025exam2/2025%20II%20PU%20EAXM%20-2/${o.code}.pdf` },
      { name: '2025, Exam 3', paper: `${D25}ModelQp2025/${o.q25[2]}`, answers: `${D25}sovdpue2025exam3/EXM3SOV2025/${o.e3}` },
    ],
    model: [1, 2, 3, 4].map((k) => `${KSEAB}2027MQP/${o.code}_${o.name}_MQP_${k}.pdf`),
    blueprint: `${KSEAB}2027BP/${o.code}_${o.name}_BP.pdf`,
    bank: `${KSEAB}${o.qb}`,
    centum: `${KSEAB}CentumAnswerPaper2027`,
    corner: `${KSEAB}StudentCorner2026`,
  };
}

const WARN = `<div class="card" style="border-left:5px solid var(--warn-text, #b45309)"><div class="kicker">Please read before you use this</div>
  <ul style="margin:6px 0 0;padding-left:18px">
    <li><b>For practice only.</b> These are not official board questions or answers. They may contain mistakes.</li>
    <li><b>Model answers are for remembering the key points.</b> In the exam, write in your own words with the steps, diagrams and units your teacher taught.</li>
    <li>Follow your textbook and teacher first.</li>
  </ul></div>`;

// #/board            the board exam page: dates, and board questions chapter by chapter
// #/board/<subject>  the questions marked "asked very often" for one subject, biggest marks first
// #/board/<subject>/paper/<n>  a full practice paper in the board's pattern (ours; the official KSEAB model papers are linked, not copied)
// #/board/<subject>/official   links to the board's own papers, answers, blueprint and question bank
// #/board/<subject>/blueprint  which chapter and topic each question of the paper comes from
export default async function boardView([subjectId, what, n]) {
  const subs = mySubjects(); const syl = await syllabus();
  const subject = subs.find((s) => s.id === subjectId);
  if (subject && what === 'blueprint') return blueprint(subject, (syl[subject.id] || []).filter((c) => c.puc === 2));
  if (subject && what === 'official') return official(subject);
  if (subject && what === 'paper') return modelPaper(subject, +n || 1, syl[subject.id] || []);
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
    <div class="card"><b>What is on this page</b>
      <ul style="margin:6px 0 0;padding-left:18px">
        <li><b>From the board</b> means the paper or answer was made by KSEAB, the board that runs your exam. It is official. It opens on the board's website and needs internet.</li>
        <li><b>Practice papers</b>, the <b>paper blueprint</b>, <b>asked very often</b> and the chapter questions are <b>made by us</b> (KCET Prep) to give you more practice. They are not official and may have mistakes.</li>
        <li>If the two ever differ, follow the board.</li>
      </ul></div>
    <div class="card"><b>How to use the days you have</b>
      <ol style="margin:6px 0 0;padding-left:20px">
        <li>Start with "Asked very often" for the paper that comes first.</li>
        <li>Cover the answer, write it on paper, then open the model answer and check the points the examiner looks for.</li>
        <li>Do the 5-mark and 3-mark questions first. They carry most of the paper.</li>
        <li>Keep the Daily 10 going. It takes 8 minutes and keeps KCET practice alive.</li>
      </ol></div>
    ${subs.map((s) => { const chs = (syl[s.id] || []).filter((c) => c.puc === 2); const p = papers.find((x) => x.subject === s.id); return chs.length ? `
      <h2>${esc(s.name)} ${p ? `<span class="muted" style="font-weight:400;font-size:.9rem">· ${niceDate(p.date)}</span>` : ''}</h2>
      <div class="card"><b>Practice papers: ${esc(s.name)}</b><div class="muted" style="margin:2px 0 8px">Full ${BOARD_EXAM.marks[s.id]}-mark papers in the board's pattern, with answers. Made by us for practice. Keep 3 hours and write on paper.</div><div class="row" style="gap:6px;flex-wrap:wrap">${[1, 2, 3].map((k) => `<a class="btn small" href="#/board/${s.id}/paper/${k}">Paper ${k}</a>`).join('')}</div></div>
      <a class="card link" href="#/board/${s.id}/official" style="border-color:var(--ok, #2f7d4f)"><b>From the board: ${esc(s.name)} exam papers and answers</b><div class="muted">The real 2026 and 2025 board papers with the board's own answers, the board's model papers, blueprint and question bank.</div></a>
      <a class="card link" href="#/board/${s.id}/blueprint"><b>Paper blueprint: ${esc(s.name)}</b><div class="muted">Which chapter and topic each question number comes from, and the marks each chapter carries.</div></a>
      <a class="card link" href="#/board/${s.id}" style="border-color:var(--primary-2)"><b>Asked very often: ${esc(s.name)}</b><div class="muted">The questions that come most in the board paper, from every chapter, with model answers.</div></a>
      <div class="card" style="padding:4px 14px">${chs.map((c, i) => `<a class="row spread" href="#/chapter/${s.id}/${c.slug}?tab=board" style="padding:10px 0;${i ? 'border-top:1px solid var(--border);' : ''}text-decoration:none;color:inherit"><span>${esc(c.title)}</span><span class="muted">→</span></a>`).join('')}</div>` : ''; }).join('')}
    ${WARN}
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">${subs.map((s) => `<a class="btn small secondary" href="#/sheet/${s.id}?puc=2">Formula sheets: ${esc(s.name)}</a>`).join('')}</div>
  </div>`);
  return node;
}

async function mostAsked(subject, chapters) {
  const node = el(`<div><a href="#/board" class="muted">← Board exam</a><h1>Asked very often: ${esc(subject.name)}</h1><div id="out" class="boardq"><div class="loading"><div class="spin"></div>Loading…</div></div></div>`);
  const out = node.querySelector('#out');
  const files = await Promise.all(chapters.map(async (c) => ({ c, b: await board(subject.id, c.slug) })));
  const got = files.filter((f) => f.b); const all = got.flatMap(({ c, b }) => b.questions.filter((q) => q.frequency === 'very often' || q.asked?.length).map((q) => ({ ...q, chapter: c })));
  if (!all.length) { out.innerHTML = '<div class="card empty">Could not load the questions. Connect to the internet once and open this page again.</div>'; return node; }
  const groups = [6, 5, 4, 3, 2, 1].map((m) => [m, all.filter((q) => q.marks === m)]).filter(([, qs]) => qs.length);
  out.innerHTML = `
    <div class="card"><b>${all.length} questions from ${got.length} chapters.</b> <span class="muted">Write each answer on paper first, then open the model answer.</span>${got.length < chapters.length ? `<div class="muted" style="margin-top:4px">${chapters.length - got.length} chapters did not load. Connect to the internet once to get them.</div>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${groups.map(([m, qs]) => `<a class="btn small secondary" href="#" data-jump="m${m}">${m}-mark · ${qs.length}</a>`).join('')}</div></div>
    ${WARN}
    ${groups.map(([m, qs]) => `<h2 id="m${m}">${m}-mark questions <span class="muted" style="font-weight:400;font-size:.9rem">· ${qs.length}</span></h2>
      ${qs.map((q) => `<div class="card">
        <div class="muted" style="font-size:.85rem;margin-bottom:4px"><a href="#/chapter/${subject.id}/${q.chapter.slug}?tab=board">${esc(q.chapter.title)}</a></div>
        ${questionHtml(q, 'margin-bottom:6px')}
        ${askedHtml(q)}
        <div class="muted" style="font-size:.85rem">${esc(q.type || '')}${q.keywords?.length ? ' · examiner looks for: ' + q.keywords.map(esc).join(', ') : ''}</div>
        <details style="margin-top:8px"><summary class="btn small secondary" style="display:inline-flex">Show model answer</summary><div class="explain">${q.answer}</div></details>
      </div>`).join('')}`).join('')}
    <p class="muted">Written in the Karnataka PU pattern by teachers with AI assistance, for practice only. Not official PU Board material. Found an error? Use the feedback form in Settings.</p>`;
  out.querySelectorAll('[data-jump]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); out.querySelector('#' + a.dataset.jump).scrollIntoView({ block: 'start' }); }));
  math(out);
  return node;
}

const PAPER_CSS = `.paper .pq{margin:12px 0;break-inside:avoid}.paper .pq .question{display:inline}.paper .opts{display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;margin:4px 0 0 22px}.paper .parthead{text-align:center;font-weight:700;margin:18px 0 6px;letter-spacing:.04em}.paper .sechead{font-weight:600;margin:10px 0 4px;display:flex;justify-content:space-between;gap:10px}.paper .orline{text-align:center;font-weight:700;margin:6px 0}.paper .pq details{margin:4px 0 0 22px}
@media (max-width:420px){.paper .opts{grid-template-columns:1fr}}
@media print{.paper details:not([open]){display:none}.paper details[open]>summary{display:none}.paper{font-size:10.5pt}.paper .card{border:0;padding:0;box-shadow:none}}`;
const INSTRUCTIONS = {
  all: ['All parts are compulsory.', 'For Part A, only the first written answer is considered.'],
  physics: ['Answers without the relevant diagram, figure or circuit, wherever necessary, will not carry marks.', 'Direct answers to numerical problems without the formula and detailed solution will not carry marks.'],
  chemistry: ['Write balanced chemical equations and draw neat labelled diagrams and graphs wherever necessary.', 'Direct answers to numerical problems without detailed steps will not carry marks.'],
  maths: ['Part A has 15 multiple choice questions and 5 fill in the blanks of 1 mark each.', 'Use a graph sheet for the question on linear programming in Part E.'],
  biology: ['Draw neat labelled diagrams wherever asked.', 'Keep to the word limits given for each part.'],
};
async function modelPaper(subject, n, chapters) {
  if (!document.head.querySelector('link[href="css/sheet.css"]')) { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'css/sheet.css'; document.head.appendChild(link); }
  if (!document.getElementById('paperCss')) { const st = document.createElement('style'); st.id = 'paperCss'; st.textContent = PAPER_CSS; document.head.appendChild(st); }
  const data = await loadPapers(subject.id); const paper = data?.papers.find((p) => p.n === n);
  if (!paper) return el(`<div><a href="#/board" class="muted">← Board exam</a><h1>Practice paper</h1><div class="card empty">Could not load this paper. Connect to the internet once and open it again.</div></div>`);
  const title = (slug) => chapters.find((c) => c.slug === slug)?.title || '';
  const L = 'abcd'; let no = 0;
  const ans = (inner, q) => `<details><summary class="muted" style="cursor:pointer">Answer</summary><div class="explain">${inner}${q.keywords?.length ? `<div class="muted" style="font-size:.85rem;margin-top:6px">Examiner looks for: ${q.keywords.map(esc).join(', ')}</div>` : ''}<div class="muted" style="font-size:.8rem;margin-top:4px">${esc(title(q.chapter))}</div></div></details>`;
  const body = (q, kind) => kind === 'mcq' ? `${questionHtml(q)}<div class="opts">${q.options.map((o, i) => `<span>(${L[i]}) ${o}</span>`).join('')}</div>${ans(`<b>(${L[q.answer]})</b> ${q.options[q.answer]}${q.explanation ? `<div style="margin-top:4px">${q.explanation}</div>` : ''}`, q)}`
    : kind === 'blank' ? `<span class="question">${q.q}</span>${ans(`<b>${q.answer}</b>`, q)}` : `${questionHtml(q)}${ans(q.answer, q)}`;
  const item = (q, s) => { no++; return `<div class="pq"><b>${no}.</b> ${body(q, s.kind)}${q.or ? `<div class="orline">OR</div><div style="margin-left:22px">${body(q.or, 'written')}</div>` : ''}</div>`; };
  const node = el(`<div class="paper">
    <a href="#/board" class="muted no-print">← Board exam</a>
    <h1 style="margin-bottom:4px">${esc(subject.name)}: practice paper ${n}</h1>
    <div class="row spread" style="font-weight:600;flex-wrap:wrap;gap:6px"><span>Time: 3 hours</span><span>Maximum marks: ${data.marks}</span><span>Questions: ${paper.questions}</span></div>
    <div class="card no-print" style="margin-top:10px"><b>How to use this paper</b>
      <ol style="margin:6px 0 8px;padding-left:20px"><li>Keep 3 hours free. Write the answers on paper, like the real exam.</li><li>Do not open the answers until you finish.</li><li>Then open each answer and give yourself marks for the points you wrote.</li></ol>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn small" id="print">Print the paper</button><button class="btn small secondary" id="showAll">Show all answers</button>${[1, 2, 3].filter((k) => k !== n && data.papers.some((p) => p.n === k)).map((k) => `<a class="btn small secondary" href="#/board/${subject.id}/paper/${k}">Paper ${k}</a>`).join('')}</div>
      <div class="muted" style="margin-top:8px;font-size:.85rem">Printing with the answers closed prints only the questions. Tap "Show all answers" first to print the answers too.</div></div>
    <div class="card no-print" style="border-left:5px solid var(--warn-text, #b45309)"><b>Made by us, for practice only.</b> <span class="muted">This is not an official board paper. For the real papers and the board's own answers, open <a href="#/board/${subject.id}/official">From the board</a>. The parts, the number of questions and the marks follow the ${esc(data.pattern)}. The questions and model answers are ours and may contain mistakes. The real paper may ask different chapters in each part. Follow your textbook and teacher first.</span></div>
    <div class="card"><b>General instructions</b><ol style="margin:6px 0 0;padding-left:20px">${[...INSTRUCTIONS.all, ...(INSTRUCTIONS[subject.id] || [])].map((x) => `<li>${x}</li>`).join('')}</ol>
    ${paper.parts.map((p) => `<div class="parthead">PART ${esc(p.part.toUpperCase())}</div>${p.sections.map((s) => `
      ${s.head ? `<div class="sechead"><span>${s.roman}. ${esc(s.head)}${s.kind === 'blank' ? `<br><span style="font-weight:400">(${s.words.join(', ')})</span>` : ''}</span><span style="white-space:nowrap">${s.kind === 'or' ? `${s.each} marks` : `${s.answer} × ${s.each} = ${s.answer * s.each}`}</span></div>` : `<div class="sechead"><span></span><span>${s.each} marks</span></div>`}
      ${s.items.map((q) => item(q, s)).join('')}`).join('')}`).join('')}
    </div>
    <p class="muted" style="font-size:.85rem;text-align:center">Practice paper from KCET Prep (pu.sirigannada.in). Not an official board paper.</p>
    <p class="muted no-print">Found a mistake? Use the feedback form in Settings and mention "${esc(subject.name)} practice paper ${n}" with the question number.</p>
  </div>`);
  node.querySelector('#print').addEventListener('click', () => window.print());
  const all = node.querySelector('#showAll'); let open = false;
  all.addEventListener('click', () => { open = !open; node.querySelectorAll('.pq details').forEach((d) => { d.open = open; }); all.textContent = open ? 'Hide all answers' : 'Show all answers'; });
  math(node);
  return node;
}

const BP_CSS = `
.bp table { width: 100%; border-collapse: collapse; font-size: .92rem; }
.bp th, .bp td { border: 1px solid var(--border); padding: 6px 8px; text-align: left; vertical-align: top; }
.bp th { background: var(--soft, #eee); font-weight: 600; }
.bp td.n, .bp th.n { white-space: nowrap; text-align: center; width: 1%; }
.bp .bar { height: 8px; border-radius: 4px; background: var(--primary); min-width: 2px; }
.bp .scroll { overflow-x: auto; }
.bp details { border-top: 1px solid var(--border); padding: 8px 0; }
.bp details:first-of-type { border-top: 0; }
.bp summary { cursor: pointer; font-weight: 600; }
.bp details ul { margin: 6px 0 0; padding-left: 20px; }
@media print { .bp details > *:not(summary) { display: block !important; } .bp .card { border: 0; padding: 0; box-shadow: none; } .bp h2 { break-after: avoid; } .bp tr { break-inside: avoid; } }`;

async function blueprint(subject, chapters) {
  if (!document.head.querySelector('link[href="css/sheet.css"]')) { const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'css/sheet.css'; document.head.appendChild(link); }
  if (!document.getElementById('bpCss')) { const st = document.createElement('style'); st.id = 'bpCss'; st.textContent = BP_CSS; document.head.appendChild(st); }
  const [bp, papers] = await Promise.all([boardBlueprint(subject.id), loadPapers(subject.id)]);
  if (!bp) return el(`<div><a href="#/board" class="muted">← Board exam</a><h1>Paper blueprint</h1><div class="card empty">Could not load the blueprint. Connect to the internet once and open it again.</div></div>`);
  const title = (slug) => chapters.find((c) => c.slug === slug)?.title || slug;
  const link = (slug) => `<a href="#/chapter/${subject.id}/${slug}?tab=board">${esc(title(slug))}</a>`;
  // Sections of the paper: runs of questions with the same part and marks, matched to the pattern by first question number
  const pattern = (papers?.papers[0]?.parts || []).flatMap((p) => p.sections.map((s) => ({ ...s, part: p.part, print: s.items.length })));
  const runs = [];
  if (pattern.length && pattern.reduce((a, x) => a + x.print, 0) === bp.official.length) { let i = 0; for (const pat of pattern) { const qs = bp.official.slice(i, i + pat.print); i += pat.print; runs.push({ part: qs[0].part, marks: qs[0].marks, qs, pat }); } }
  else for (const q of bp.official) { const last = runs.at(-1); if (last && last.part === q.part && last.marks === q.marks) last.qs.push(q); else runs.push({ part: q.part, marks: q.marks, qs: [q] }); }
  // Marks printed in the model paper for each chapter (choice questions included)
  const altOf = (q) => q.alt ? q.alt.split(':')[0].trim() : null;
  const byCh = {}; for (const q of bp.official) for (const ch of [q.chapter, altOf(q)]) if (ch) byCh[ch] = (byCh[ch] || 0) + q.marks;
  const rows = chapters.map((c) => ({ c, m: bp.marks?.[c.slug] ?? byCh[c.slug] ?? 0, n: bp.official.filter((q) => q.chapter === c.slug || altOf(q) === c.slug).length })).sort((a, b) => b.m - a.m);
  const top = Math.max(1, ...rows.map((r) => r.m)); const printed = rows.reduce((a, r) => a + r.m, 0);
  const kind = (r) => r.pat?.kind === 'mcq' ? 'Multiple choice' : r.pat?.kind === 'blank' ? 'Fill in the blanks' : r.pat?.kind === 'or' ? `${r.marks}-mark question with a choice` : `${r.marks}-mark questions`;
  const node = el(`<div class="bp">
    <a href="#/board" class="muted no-print">← Board exam</a>
    <h1 style="margin-bottom:4px">Paper blueprint: ${esc(subject.name)}</h1>
    <p class="muted" style="margin:0 0 10px">2nd PUC board exam · ${papers?.marks || BOARD_EXAM.marks[subject.id]} marks · 3 hours</p>
    <div class="card" style="border-left:5px solid var(--warn-text, #b45309)"><b>Made by us as a study guide.</b> <span class="muted">The marks for each chapter follow the board's official 2026-27 blueprint (<a href="${officialLinks(subject.id)?.blueprint}" target="_blank" rel="noopener">open the board's blueprint</a>). The question-by-question list comes from one paper, the ${esc(bp.source)}: the real paper keeps the same parts and chapter marks, but a question number can come from a different chapter and will ask a different topic. The topic lists come from our own question bank and may have mistakes. Do not skip a chapter because of this page.</span></div>
    <div class="row no-print" style="gap:8px;flex-wrap:wrap;margin:10px 0"><button class="btn small" id="print">Print this page</button>${[1, 2, 3].map((k) => `<a class="btn small secondary" href="#/board/${subject.id}/paper/${k}">Practice paper ${k}</a>`).join('')}</div>
    <h2>The paper at a glance</h2>
    <div class="card scroll"><table><tr><th class="n">Part</th><th>Questions</th><th class="n">You answer</th><th class="n">Marks</th></tr>
      ${runs.map((r) => { const ans = r.pat ? r.pat.answer : r.qs.length; return `<tr><td class="n">${esc(r.part)}</td><td>${kind(r)}<div class="muted" style="font-size:.85rem">Q${r.qs[0].n}${r.qs.length > 1 ? ` to Q${r.qs.at(-1).n}` : ''}</div></td><td class="n">${ans === r.qs.length ? (ans === 1 ? '1' : `all ${ans}`) : `any ${ans} of ${r.qs.length}`}</td><td class="n">${ans * r.marks}</td></tr>`; }).join('')}
      <tr><td></td><td><b>Total</b></td><td></td><td class="n"><b>${runs.reduce((a, r) => a + (r.pat ? r.pat.answer : r.qs.length) * r.marks, 0)}</b></td></tr>
    </table></div>
    <h2>Marks from each chapter</h2>
    <div class="card"><div class="muted" style="margin-bottom:8px">From the board's official 2026-27 blueprint. These are the marks printed for each chapter, choice questions included: ${printed} marks are printed and you answer ${papers?.marks || ''}. The official model paper follows the same marks.</div>
      <table>${rows.map((r) => `<tr><td>${link(r.c.slug)}<div class="bar" style="width:${Math.round(r.m / top * 100)}%;margin-top:4px"></div></td><td class="n"><b>${r.m}</b> marks<div class="muted" style="font-size:.8rem">${r.n} question${r.n === 1 ? '' : 's'}</div></td></tr>`).join('')}</table></div>
    ${runs.map((r, i) => { const chs = chapters.map((c) => ({ c, t: bp.topics?.[c.slug]?.[r.marks] || [] })).filter((x) => x.t.length); const written = !['mcq', 'blank'].includes(r.pat?.kind); return `
    <h2>Part ${esc(r.part)}: ${kind(r)}${r.pat ? ` <span class="muted" style="font-weight:400;font-size:.9rem">· answer ${r.pat.answer === r.qs.length ? 'all' : `any ${r.pat.answer} of ${r.qs.length}`}</span>` : ''}</h2>
    <div class="card scroll"><div class="kicker">In the official model paper</div>
      <table style="margin-top:6px"><tr><th class="n">Q</th><th>Chapter</th><th>What was asked</th></tr>
      ${r.qs.map((q) => `<tr><td class="n">${q.n}</td><td>${link(q.chapter)}</td><td>${q.topic}${q.alt ? `<div class="muted" style="font-size:.85rem">OR ${esc(title(altOf(q)))}: ${q.alt.slice(q.alt.indexOf(':') + 1).trim()}</div>` : ''}</td></tr>`).join('')}</table></div>
    ${written && chs.length && !runs.slice(i + 1).some((x) => x.marks === r.marks && x.part === r.part) ? `<div class="card"><div class="kicker">${r.marks}-mark topics to prepare, chapter by chapter</div>
      ${chs.map((x) => `<details><summary>${esc(x.c.title)}</summary><ul>${x.t.map((t) => `<li>${t}</li>`).join('')}</ul><a class="muted" style="font-size:.85rem" href="#/chapter/${subject.id}/${x.c.slug}?tab=board">Open these questions with model answers →</a></details>`).join('')}</div>` : ''}`; }).join('')}
    ${bp.notes?.length ? `<h2>Good to know</h2><div class="card"><ul style="margin:0;padding-left:20px">${bp.notes.map((x) => `<li>${x}</li>`).join('')}</ul></div>` : ''}
    <p class="muted" style="font-size:.85rem;text-align:center">Blueprint from KCET Prep (pu.sirigannada.in). A study guide, not an official document.</p>
  </div>`);
  node.querySelector('#print').addEventListener('click', () => { node.querySelectorAll('details').forEach((d) => { d.open = true; }); window.print(); });
  math(node);
  return node;
}

function official(subject) {
  const o = officialLinks(subject.id);
  if (!o) return el(`<div><a href="#/board" class="muted">← Board exam</a><h1>From the board</h1><div class="card empty">No official links for this subject yet.</div></div>`);
  const a = (href, text, cls = 'secondary') => `<a class="btn small ${cls}" href="${href}" target="_blank" rel="noopener">${text}</a>`;
  return el(`<div>
    <a href="#/board" class="muted">← Board exam</a>
    <h1 style="margin-bottom:4px">From the board: ${esc(subject.name)}</h1>
    <p class="muted" style="margin:0 0 10px">Official papers and answers from KSEAB, the board that runs the 2nd PUC exam.</p>
    <div class="card" style="border-left:5px solid var(--ok, #2f7d4f)"><b>These are official.</b> <span class="muted">Every button on this page opens a PDF on the board's own website. We did not write or change anything in them. They need internet, and some files are large. Some papers have Kannada first and English after it, so scroll down.</span></div>

    <h2>1. Real exam papers with the board's answers</h2>
    <div class="card"><div class="muted" style="margin-bottom:8px"><b>Question paper</b> is the paper students wrote in the exam hall. <b>Board's answers</b> is the "scheme of evaluation": the answer and the marks for each step that examiners used to give marks. This is the best way to learn what to write.</div>
      ${o.exams.map((e, i) => `<div class="row spread" style="padding:8px 0;gap:8px;flex-wrap:wrap;${i ? 'border-top:1px solid var(--border)' : ''}"><b>${e.name}</b><span class="row" style="gap:6px">${a(e.paper, 'Question paper')}${a(e.answers, "Board's answers", '')}</span></div>`).join('')}
      <div class="muted" style="margin-top:8px;font-size:.85rem">How to use: write the paper in 3 hours without looking. Then open the board's answers and give yourself marks step by step.</div></div>

    <h2>2. The board's model papers for ${BOARD_EXAM.year}</h2>
    <div class="card"><div class="muted" style="margin-bottom:8px">Sample papers the board made to show this year's pattern. They are not past exam papers, and they have questions only, no answers.</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${o.model.map((u, i) => a(u, `Model paper ${i + 1}`)).join('')}</div></div>

    <h2>3. The board's blueprint</h2>
    <div class="card"><div class="muted" style="margin-bottom:8px">One page from the board that says how many marks and how many questions of each kind come from each chapter this year.</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${a(o.blueprint, "Board's blueprint")}<a class="btn small secondary" href="#/board/${subject.id}/blueprint">Our easy guide to it</a></div></div>

    <h2>4. The board's question bank</h2>
    <div class="card"><div class="muted" style="margin-bottom:8px">A long list of questions for every chapter, made by the board. Exam questions are close to these. Questions only.</div>
      ${a(o.bank, "Board's question bank")}</div>

    <h2>5. Answer papers that scored 100</h2>
    <div class="card"><div class="muted" style="margin-bottom:8px">Scanned answer booklets of students who got full marks in 2026. See how they write steps, draw diagrams and use the page. Pick your subject from the board's list.</div>
      ${a(o.centum, '100-mark answer papers')}</div>

    <h2>Made by us, for more practice</h2>
    <div class="card"><div class="muted" style="margin-bottom:8px">These are not official. We made them so you have more to practise after the board's papers.</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${[1, 2, 3].map((k) => `<a class="btn small secondary" href="#/board/${subject.id}/paper/${k}">Practice paper ${k}</a>`).join('')}<a class="btn small secondary" href="#/board/${subject.id}">Asked very often</a></div></div>
    <p class="muted" style="font-size:.85rem">All official files are from the board's <a href="${o.corner}" target="_blank" rel="noopener">II PUC Student Corner</a>. If a button does not open, look there. Tell us through the feedback form in Settings.</p>
  </div>`);
}
