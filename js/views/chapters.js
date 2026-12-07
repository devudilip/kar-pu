// Chapters: pick a subject, then a chapter. This is where the teaching lives, so it has its own tab.
import { SUBJECTS, PFX, syllabus } from '../data.js';
import { store } from '../store.js';
import { el } from '../ui.js';
import { searchBox, bindSearchBox } from './search.js';

const ICO = { physics: '⚛️', chemistry: '🧪', maths: '📐' };

export function subjectCards(syl, st) {
  return SUBJECTS.map((s) => { const ch = syl[s.id]; const tot = ch.reduce((a, c) => a + (c.count || 0), 0); const done = Object.keys(st.attempts).filter((id) => id.startsWith(PFX[s.id] + '-')).length; return `<a class="card link subject-card" data-s="${s.id}" href="#/subject/${s.id}">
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
    ${subjectCards(syl, st)}
    <h2>Revise</h2>
    <a class="card link" href="#/flashcards"><b>🃏 Flashcards</b><div class="muted">${due ? `${due} cards are due for review today.` : 'Formulas and facts, one tap to flip.'}</div></a>
    <a class="card link" href="#/likely"><b>🎯 Most likely questions</b><div class="muted">Question types KCET repeats, from 18 years of papers.</div></a>
  </div>`);
  bindSearchBox(node);
  return node;
}
