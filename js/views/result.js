import { SUBJECTS, questionsByIds, pyqQuestions, syllabus } from '../data.js';
import { launchExam } from './tests.js';
import { store } from '../store.js';
import { resultLine } from '../classtest.js';
import { el, esc, math, fmtTime, fmtDate, optionButton, LETTERS, reasonChips, bindReasonChips, reportLink, bindReportLinks, questionHtml, toast } from '../ui.js';

export default async function result([id]) {
  const t = store.test(id);
  if (!t) throw new Error('Result not found');
  let lookup;
  // Results saved before past-paper questions had ids used <file>-<position>; keep both keys so old results still open.
  if (t.pyq) { const qs = await pyqQuestions(t.pyq); lookup = {}; qs.forEach((q, i) => { lookup[q.id] = q; lookup[`${t.pyq}-${i + 1}`] = q; }); }
  else { lookup = await questionsByIds(t.items.map((it) => it.qid)); }
  const syl = await syllabus();
  const pct = Math.round(100 * t.correct / t.total);

  // Per subject + per chapter breakdown
  const bySub = {}, byCh = {};
  for (const it of t.items) {
    const ok = it.chosen === it.correct || (it.also || []).includes(it.chosen) || (it.grace && it.chosen !== null);
    const s = bySub[it.subject] ||= { c: 0, n: 0 }; s.n++; if (ok) s.c++;
    if (it.chapter) { const k = it.subject + '/' + it.chapter; const c = byCh[k] ||= { c: 0, n: 0 }; c.n++; if (ok) c.c++; }
  }
  const isOk = (it) => it.chosen === it.correct || (it.also || []).includes(it.chosen) || (it.grace && it.chosen !== null);
  const retryIds = [...new Set(t.items.filter((it) => !isOk(it) && /^(kcet-|phy-|che-|mat-|bio-)/.test(it.qid)).map((it) => it.qid))];
  const weak = Object.entries(byCh).map(([k, v]) => ({ k, ...v, pct: v.c / v.n })).filter((x) => x.n >= 2 && x.pct < 0.6).sort((a, b) => a.pct - b.pct).slice(0, 5);

  // Where the time went. Tests taken before December 2026 have no per-question times.
  const timed = t.items.some((it) => it.sec > 0);
  const allowed = Math.round(((t.cfg?.minutes || 0) * 60) / t.total) || 80; // seconds the test allows per question
  const mmss = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`);
  const avg = (list) => (list.length ? Math.round(list.reduce((a, it) => a + (it.sec || 0), 0) / list.length) : null);
  const right = t.items.filter((it) => it.chosen !== null && isOk(it)), wrongs = t.items.filter((it) => it.chosen !== null && !isOk(it));
  const slow = t.items.map((it, i) => ({ it, i })).filter((x) => (x.it.sec || 0) >= Math.max(allowed * 1.5, 90)).sort((a, b) => b.it.sec - a.it.sec);
  const slowWasted = slow.filter((x) => !isOk(x.it));
  const notSeen = t.items.filter((it) => it.chosen === null && (it.sec || 0) < 3).length;
  const usedAll = t.timeTaken >= (t.cfg?.minutes || 0) * 60 - 20;
  const timeCard = !timed ? '' : `<div class="card">
      <h3 style="margin-top:0">Where your time went</h3>
      <div class="muted" style="margin-bottom:8px">This test allows about ${allowed} s for each question.</div>
      <div class="grid three">
        <div class="stat"><b>${avg(right) === null ? '-' : mmss(avg(right))}</b><span class="muted">on a correct answer</span></div>
        <div class="stat"><b>${avg(wrongs) === null ? '-' : mmss(avg(wrongs))}</b><span class="muted">on a wrong answer</span></div>
        <div class="stat"><b>${slow.length}</b><span class="muted">took too long</span></div>
      </div>
      ${slow.length ? `<p style="margin:10px 0 4px"><b>Slowest questions</b>${slowWasted.length ? `. ${slowWasted.length} of them ${slowWasted.length > 1 ? 'were' : 'was'} still wrong or left blank` : ''}:</p>
      <div>${slow.slice(0, 6).map((x) => `<div class="row spread"><a href="#" data-goto="${x.i}">Q${x.i + 1}</a><span>${mmss(x.it.sec)} <span class="pill ${isOk(x.it) && x.it.chosen !== null ? 'ok' : 'bad'}">${x.it.chosen === null ? 'skipped' : isOk(x.it) ? 'correct' : 'wrong'}</span></span></div>`).join('')}</div>
      <p class="muted" style="margin:8px 0 0">In the exam, if a question passes ${Math.round(allowed * 1.5)} s, mark your best guess and move on. Come back if time is left.</p>` : '<p class="muted" style="margin:10px 0 0">No question took too long. Good pacing.</p>'}
      ${notSeen && usedAll ? `<p style="margin:8px 0 0"><b>You ran out of time before reaching ${notSeen} question${notSeen > 1 ? 's' : ''}.</b> <span class="muted">There is no negative marking, so in the last two minutes mark an answer for every question that is left.</span></p>` : ''}
    </div>`;

  const node = el(`<div>
    <h1>Result</h1>
    <div class="card" style="text-align:center">
      <div class="muted">${esc(t.title)} · ${fmtDate(t.date)}</div>
      <div class="score-big">${t.correct} / ${t.total}</div>
      <div class="pill ${pct >= 70 ? 'ok' : pct >= 40 ? 'warn' : 'bad'}">${pct}%</div>
      <div class="grid three" style="margin-top:12px">
        <div class="stat"><b style="color:var(--ok)">${t.correct}</b><span class="muted">correct</span></div>
        <div class="stat"><b style="color:var(--bad)">${t.wrong}</b><span class="muted">wrong</span></div>
        <div class="stat"><b>${t.skipped}</b><span class="muted">skipped</span></div>
      </div>
      <div class="muted" style="margin-top:8px">Time: ${fmtTime(t.timeTaken)} · ${(t.timeTaken / t.total).toFixed(0)} s per question (KCET allows 80 s)</div>
    </div>
    ${t.cfg?.cls ? `<div class="card" id="clsCard" style="border-color:var(--primary)">
      <b>Send your result to your lecturer</b>
      <label class="field" style="margin-top:8px">Your name <input type="text" id="clsName" maxlength="40" value="${esc(store.get().settings.name || '')}" placeholder="Name and roll number"></label>
      <div class="muted" id="clsLine" style="margin:8px 0"></div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn" id="clsWa" target="_blank" rel="noopener" href="#">Send on WhatsApp</a><button class="btn secondary" id="clsCopy">Copy</button></div>
      <div class="muted" style="margin-top:8px;font-size:.85rem">Your name is saved only on this phone. It is sent only when you send this message yourself.</div>
    </div>` : ''}
    ${timeCard}
    ${Object.keys(bySub).length > 1 ? `<div class="card"><h3>By subject</h3>${Object.entries(bySub).map(([s, v]) => `<div class="row spread"><span>${SUBJECTS.find((x) => x.id === s)?.name || s}</span><b>${v.c}/${v.n}</b></div>`).join('')}</div>` : ''}
    ${weak.length ? `<div class="card"><h3>Chapters to revise</h3>${weak.map((w) => { const [s, slug] = w.k.split('/'); const m = syl[s]?.find((c) => c.slug === slug || c.title.toLowerCase() === slug.toLowerCase()); return `<div class="row spread"><a href="#/chapter/${s}/${m?.slug || slug}">${esc(m?.title || slug)}</a><span class="pill bad">${w.c}/${w.n}</span></div>`; }).join('')}</div>` : ''}
    ${retryIds.length ? `<div class="card" style="border-color:var(--primary)"><b>Fix your mistakes while they are fresh.</b><div class="muted">Read the explanations below, then answer the ${retryIds.length} question${retryIds.length > 1 ? 's' : ''} you got wrong or skipped again.</div><button class="btn" id="retry" style="margin-top:8px">Retry my ${retryIds.length} wrong & skipped →</button></div>` : ''}
    <div class="row">
      <a class="btn" href="#/tests">Another test</a>
      <a class="btn secondary" href="#/progress">Progress</a>
    </div>
    <h2>Review answers</h2>
    <div class="tabs"><button class="active" data-f="all">All</button><button data-f="wrong">Wrong</button><button data-f="skipped">Skipped</button></div>
    <div id="list"></div>
  </div>`);

  const list = node.querySelector('#list');
  function render(filter) {
    list.innerHTML = t.items.map((it, i) => {
      const q = lookup[it.qid]; if (!q) return '';
      const status = it.chosen === null ? 'skipped' : (it.chosen === it.correct || (it.also || []).includes(it.chosen) || it.grace) ? 'right' : 'wrong';
      if (filter === 'wrong' && status !== 'wrong') return ''; if (filter === 'skipped' && status !== 'skipped') return '';
      return `<div class="card" id="rq${i}">
        <div class="row spread muted"><span>Q${i + 1} · ${status === 'right' ? '✅ Correct' : status === 'wrong' ? '❌ Wrong' : '⚪ Skipped'}${it.sec ? ' · ' + mmss(it.sec) : ''}</span><button class="btn small ghost bm" data-q="${q.id}">${store.isBookmarked(q.id) ? '★ Saved' : '☆ Save'}</button></div>
        ${questionHtml(q)}
        <div class="options">${q.options.map((o, j) => optionButton(o, j, (j === it.correct || (it.also || []).includes(j)) ? 'correct' : j === it.chosen ? 'wrong' : '', true)).join('')}</div>
        <div class="explain"><b>Answer: ${LETTERS[it.correct]}${(it.also || []).length ? ' (KEA also accepted ' + it.also.map((j) => LETTERS[j]).join(', ') + ')' : ''}${q.grace ? ' · KEA awarded grace marks (any answer counted)' : ''}</b>${q.trick ? `<div class="trick">⚡ ${q.trick}</div>` : ''}${q.explanation ? (q.trick ? `<details ${status === 'right' ? '' : 'open'}><summary class="muted">Full working</summary><div>${q.explanation}</div></details>` : `<div>${q.explanation}</div>`) : ''}${q.disputed ? `<div class="muted" style="margin-top:6px">⚠️ Official key is disputed: ${esc(q.note || '')}</div>` : ''}</div>
        ${status === 'wrong' ? reasonChips(q.id) : ''}
        <div style="margin-top:6px">${reportLink(it.qid)}</div>
      </div>`;
    }).join('') || '<div class="empty">Nothing here.</div>';
    math(list); bindReasonChips(list); bindReportLinks(list);
    list.querySelectorAll('.bm').forEach((b) => b.addEventListener('click', () => { const on = store.toggleBookmark(b.dataset.q); b.textContent = on ? '★ Saved' : '☆ Save'; }));
  }
  render('all');
  node.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); node.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x.dataset.f === 'all')); render('all'); node.querySelector('#rq' + a.dataset.goto)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  if (t.cfg?.cls) {
    const nm = node.querySelector('#clsName'), line = node.querySelector('#clsLine'), wa = node.querySelector('#clsWa');
    const upd = () => { const s = resultLine(nm.value, t); line.textContent = s; wa.href = 'https://wa.me/?text=' + encodeURIComponent(s); };
    upd(); nm.addEventListener('input', () => { store.setSetting('name', nm.value.trim()); upd(); });
    node.querySelector('#clsCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(line.textContent); toast('Copied'); } catch { toast('Could not copy. Take a screenshot instead.'); } });
  }
  node.querySelector('#retry')?.addEventListener('click', () => launchExam({ title: `Retry: ${t.title}`, ids: retryIds, minutes: Math.max(5, Math.ceil(retryIds.length * 1.3)) }));
  node.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { node.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b)); render(b.dataset.f); }));
  return node;
}
