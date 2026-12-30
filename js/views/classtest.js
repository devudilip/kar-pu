import { SUBJECTS, syllabus, chapter, pyqChapter, pyqIndex, KCET } from '../data.js';
import { store } from '../store.js';
import { el, esc, toast } from '../ui.js';
import { launchExam } from './tests.js';
import { decodeTest, encodeTest, examConfig, pickNumbers } from '../classtest.js';

// #/class            a lecturer makes a class test and gets one link to share
// #/class?k=...      a student opens the link: the same questions for everyone (js/classtest.js)
const pace = (n) => Math.max(5, Math.ceil(n * KCET.minutesPerSubject / KCET.questionsPerSubject)); // KCET pace: 80 minutes for 60 questions
const subjectName = (id) => SUBJECTS.find((s) => s.id === id)?.name || id;

export default async function classtest(_parts, query = {}) {
  return query.k ? take(query) : make();
}

// ---------- Student: open a shared test ----------
async function take(query) {
  const spec = decodeTest(query);
  const syl = await syllabus();
  let title = null, count = 0;
  if (spec?.k === 'y') {
    const p = (await pyqIndex()).papers.find((x) => x.file === `${spec.paper}.json`);
    if (p) { title = `KCET ${p.year} ${subjectName(p.subject)} paper`; count = p.count; }
  } else if (spec) {
    const c = (syl[spec.subject] || []).find((x) => x.slug === spec.slug);
    if (c && spec.k === 'c') { title = `${c.title} (${subjectName(spec.subject)})`; count = spec.nums.length; }
    if (c && spec.k === 'p') { const pc = await pyqChapter(spec.subject, spec.slug); count = Math.min(spec.n, pc?.questions?.length || 0); if (count) title = `${c.title}: past KCET questions`; }
  }
  if (!spec || !title) {
    return el(`<div><h1>Class test</h1><div class="card"><b>This test link does not work.</b><p class="muted">Part of the link may be missing. Ask your lecturer to send it again, and open the whole link.</p><a class="btn" href="#/">Go to Home</a></div></div>`);
  }
  const done = store.get().tests.find((t) => t.cfg?.cls === spec.code);
  const node = el(`<div>
    <h1>Class test</h1>
    <div class="card" style="border-color:var(--primary)">
      <div class="kicker">Shared by your lecturer</div>
      <h2 style="margin:4px 0 8px">${esc(title)}</h2>
      <div class="row" style="gap:6px;flex-wrap:wrap"><span class="pill">${count} questions</span><span class="pill">${spec.minutes} minutes</span><span class="pill">Test code ${spec.code}</span></div>
      <ul class="muted" style="padding-left:1.1rem;margin:12px 0">
        <li>Everyone in your class gets the same questions.</li>
        <li>The clock does not stop once you start. Keep ${spec.minutes} minutes free.</li>
        <li>No negative marking. Answer every question.</li>
        <li>At the end you can send your score to your lecturer.</li>
      </ul>
      ${done ? `<p><b>You have already taken this test: ${done.correct} out of ${done.total}.</b> <a href="#/result/${done.id}">See your result</a></p>` : ''}
      <button class="btn block" id="go" style="font-size:1.1rem;padding:14px">${done ? 'Take it again' : 'Start the test'}</button>
    </div>
  </div>`);
  node.querySelector('#go').addEventListener('click', () => launchExam(examConfig(spec, title)));
  return node;
}

// ---------- Lecturer: make a test ----------
async function make() {
  const [syl, idx] = await Promise.all([syllabus(), pyqIndex()]);
  const chaptersOf = (s) => (syl[s] || []).filter((c) => c.count);
  const papersOf = (s) => idx.papers.filter((p) => p.subject === s).sort((a, b) => b.year - a.year);
  const node = el(`<div>
    <div class="breadcrumb"><a href="#/tests">Tests</a> › Class test</div>
    <h1>Class test</h1>
    <p class="muted">For lecturers and study groups. Make a test, share one link on WhatsApp, and every student gets the same questions on their own phone. Nothing to install, no accounts.</p>
    <div class="card">
      <div class="stack">
        <label class="field">Subject <select id="sub">${SUBJECTS.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}</select></label>
        <label class="field">Questions from <select id="kind">
          <option value="c">Practice questions of one chapter</option>
          <option value="p">Past KCET questions of one chapter</option>
          <option value="y">One full past KCET paper</option>
        </select></label>
        <label class="field" id="chWrap">Chapter <select id="ch"></select></label>
        <label class="field hidden" id="ppWrap">Paper <select id="pp"></select></label>
        <label class="field" id="nWrap">Number of questions <select id="n"><option>10</option><option selected>20</option><option>30</option><option>40</option></select></label>
        <label class="field">Time (minutes) <input type="number" id="mins" min="1" max="240" value="${pace(20)}"></label>
        <button class="btn block" id="create">Make the test link</button>
      </div>
    </div>
    <div id="out"></div>
    <div class="card"><h3 style="margin-top:0">How it works</h3>
      <ol class="muted" style="padding-left:1.2rem;margin:0">
        <li>Send the link to your class group.</li>
        <li>Each student opens it, sees the same questions in the same order, and the clock starts when they tap Start.</li>
        <li>At the end the app gives the student a one-line result with the test code. Ask them to send it to you with a screenshot of the result page.</li>
        <li>The app has no server, so results come to you only when students send them. A student can take the test more than once.</li>
      </ol>
    </div>
  </div>`);
  const $ = (id) => node.querySelector('#' + id);
  const fill = (lists = true) => {
    const s = $('sub').value, k = $('kind').value;
    if (lists) $('ch').innerHTML = [1, 2].map((p) => `<optgroup label="${p === 1 ? '1st' : '2nd'} PUC">${chaptersOf(s).filter((c) => c.puc === p).map((c) => `<option value="${c.slug}">${esc(c.title)}</option>`).join('')}</optgroup>`).join('');
    if (lists) $('pp').innerHTML = papersOf(s).map((p) => `<option value="${p.file.replace('.json', '')}">KCET ${p.year} (${p.count} questions)</option>`).join('');
    $('chWrap').classList.toggle('hidden', k === 'y'); $('ppWrap').classList.toggle('hidden', k !== 'y'); $('nWrap').classList.toggle('hidden', k === 'y');
    $('mins').value = k === 'y' ? KCET.minutesPerSubject : pace(+$('n').value);
  };
  $('sub').addEventListener('change', () => fill(true)); ['kind', 'n'].forEach((id) => $(id).addEventListener('change', () => fill(false))); fill(true); // only a new subject refills the lists, so a chosen chapter is kept

  $('create').addEventListener('click', async () => {
    const s = $('sub').value, k = $('kind').value, slug = $('ch').value, want = +$('n').value;
    const minutes = Math.min(240, Math.max(1, Math.round(+$('mins').value) || pace(want)));
    let spec, title, count;
    try {
      if (k === 'y') { const p = papersOf(s).find((x) => x.file === `${$('pp').value}.json`); spec = { k, paper: $('pp').value, minutes }; title = `KCET ${p.year} ${subjectName(s)} paper`; count = p.count; }
      else {
        const c = chaptersOf(s).find((x) => x.slug === slug);
        if (k === 'c') { const ch = await chapter(s, slug); const nums = pickNumbers(ch.questions.map((q) => q.id), want); spec = { k, subject: s, slug, nums, minutes }; title = `${c.title} (${subjectName(s)})`; count = nums.length; }
        else { const pc = await pyqChapter(s, slug); count = Math.min(want, pc?.questions?.length || 0); if (!count) return alert('This chapter has no past KCET questions yet. Choose practice questions instead.'); spec = { k, subject: s, slug, n: count, minutes }; title = `${c.title}: past KCET questions`; }
      }
    } catch (e) { console.warn(e); return alert('Could not load the questions. Check your internet connection and try again.'); }
    const q = encodeTest(spec); const code = decodeTest(Object.fromEntries(new URLSearchParams(q))).code;
    const url = `${location.origin}${location.pathname.replace(/index\.html$/, '')}#/class?${q}`;
    const msg = `Class test: ${title}\n${count} questions, ${minutes} minutes. Test code ${code}.\nOpen this link on your phone and tap Start:\n${url}\nWhen you finish, send me your result.`;
    $('out').innerHTML = `<div class="card" style="border-color:var(--primary)">
      <div class="kicker">Your test is ready</div>
      <h3 style="margin:4px 0 6px">${esc(title)}</h3>
      <div class="row" style="gap:6px;flex-wrap:wrap"><span class="pill">${count} questions</span><span class="pill">${minutes} minutes</span><span class="pill">Test code ${code}</span></div>
      <textarea id="msg" readonly rows="6" style="width:100%;margin:10px 0;font:inherit;font-size:.9rem">${esc(msg)}</textarea>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <a class="btn" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Send on WhatsApp</a>
        <button class="btn secondary" id="copy">Copy message</button>
        <a class="btn secondary" href="#/class?${q}">Try it yourself</a>
      </div>
      <p class="muted" style="margin:10px 0 0">${k === 'c' ? 'Tap "Make the test link" again for a different set of questions from this chapter.' : k === 'p' ? 'These are the most recent past KCET questions of this chapter.' : 'The full paper, timed like the exam.'}</p>
    </div>`;
    $('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(msg); toast('Copied. Paste it in your class group.'); } catch { $('msg').select(); toast('Press and hold the text to copy it.'); } });
    $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  return node;
}
