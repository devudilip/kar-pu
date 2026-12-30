// Chapters: pick a subject, then a chapter. This is where the teaching lives, so it has its own tab.
import { STREAMS, stream, mySubjects, PFX, syllabus } from '../data.js';
import { store } from '../store.js';
import { el, toast } from '../ui.js';
import { searchBox, bindSearchBox } from './search.js';

const ICO = { physics: '⚛️', chemistry: '🧪', maths: '📐', biology: '🧬' };

// "My subjects" switch: PCM, PCB or all four. Daily 10, the planner, tests and progress follow it.
export function streamControlHtml(first = false) {
  const cur = stream();
  const seg = `<div class="seg" role="group" aria-label="My subjects">${Object.entries(STREAMS).map(([k, v]) => `<button type="button" data-stream="${k}" aria-pressed="${cur === k}" title="${v.long}">${first ? v.ask : v.name}</button>`).join('')}</div>`;
  // First visit: asked once, in words, right above the Start button.
  if (first) return `<div style="margin:0 0 14px"><div style="font-weight:600;margin-bottom:6px">What are you studying?</div>${seg}</div>`;
  return `<div class="row" style="align-items:center;gap:8px;flex-wrap:wrap"><span class="muted">My subjects</span>${seg}</div>`;
}
export function bindStreamControl(root, onChange) {
  root.querySelectorAll('[data-stream]').forEach((b) => b.addEventListener('click', () => {
    if (stream() === b.dataset.stream) return;
    store.setSetting('stream', b.dataset.stream);
    toast(`Showing ${STREAMS[b.dataset.stream].long}`);
    onChange?.();
  }));
}

export function subjectCards(syl, st) {
  return mySubjects().map((s) => { const ch = syl[s.id] || []; const tot = ch.reduce((a, c) => a + (c.count || 0), 0); const done = Object.keys(st.attempts).filter((id) => id.startsWith(PFX[s.id] + '-')).length; return `<a class="card link subject-card" data-s="${s.id}" href="#/subject/${s.id}">
      <div class="row" style="align-items:center"><span class="sub-ico ${s.id}">${ICO[s.id]}</span><span style="flex:1"><b style="font-size:1.1rem">${s.name}</b><div class="muted">${ch.length} chapters · ${done} of ${tot} questions done</div></span><span class="go" style="color:var(--primary);font-weight:700">Open →</span></div>
      <div class="progress" style="margin-top:8px"><span style="width:${Math.min(100, 100 * done / Math.max(1, tot))}%"></span></div>
    </a>`; }).join('');
}

export default async function chapters() {
  const syl = await syllabus(); const st = store.get();
  const due = Object.values(st.cards || {}).filter((k) => k.lvl > 0 && k.next <= Date.now()).length;
  const node = el(`<div>
    <h1>Chapters</h1>
    <p class="muted">Pick a subject. Every chapter has short notes, practice questions with explanations, and real KCET questions.</p>
    <div style="margin:0 0 10px">${searchBox('Search a chapter or topic, e.g. Doppler, pH')}</div>
    <div style="margin:0 0 10px">${streamControlHtml()}</div>
    <div id="subjectList">${subjectCards(syl, st)}</div>
    <h2>Revise</h2>
    <a class="card link" href="#/flashcards"><b>🃏 Flashcards</b><div class="muted">${due ? `${due} cards are due for review today.` : 'Formulas and facts, one tap to flip.'}</div></a>
    <a class="card link" href="#/board"><b>🏫 2nd PUC board exam</b><div class="muted">Exam dates and the questions asked most in the board paper, with model answers.</div></a>
    <div class="card"><b>🖨 Formula sheets to print</b><div class="muted" style="margin:2px 0 8px">One A4 page for each chapter: formulas and must-remember facts.</div><div class="row" style="gap:6px;flex-wrap:wrap">${mySubjects().map((x) => `<a class="btn small secondary" href="#/sheet/${x.id}?puc=2">${x.name}</a>`).join('')}</div></div>
    <a class="card link" href="#/likely"><b>🎯 Most likely questions</b><div class="muted">Question types KCET repeats, from 18 years of papers.</div></a>
  </div>`);
  bindSearchBox(node);
  bindStreamControl(node, () => { node.querySelector('#subjectList').innerHTML = subjectCards(syl, st); node.querySelectorAll('[data-stream]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.stream === stream()))); });
  return node;
}
