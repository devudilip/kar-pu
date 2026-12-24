import { store } from '../store.js';
import { mySubjects, syllabus, pyqIndex } from '../data.js';
import { showTour } from './tour.js';
import { el, toast } from '../ui.js';
import { googleCalendarUrl, icsFile } from '../reminder.js';
import { themeControlHtml, bindThemeControl } from '../theme.js';
import { streamControlHtml, bindStreamControl } from './chapters.js';

export default async function settings(_parts, query = {}) {
  const st = store.get();
  const node = el(`<div>
    <h1>Settings</h1>
    <div class="card" id="streamCard"><h3 style="margin-top:0">My subjects</h3><p class="muted">Choose PCM for engineering, PCB if you study Biology, or PCMB for all four. Daily 10, tests, the study plan and progress follow this choice. Your saved answers are kept either way.</p>${streamControlHtml()}</div>
    <div class="card" id="themeCard"><h3 style="margin-top:0">Appearance</h3><p class="muted">Dark mode is easier on the eyes at night and saves battery on many phones. Auto follows your phone's setting.</p>${themeControlHtml()}</div>
    <div class="card" style="border-color:var(--primary)">
      <h3 style="margin-top:0">Feedback</h3>
      <p class="muted">Found a wrong answer or a typo, or have an idea? Tell us. It takes one minute.</p>
      <a class="btn" href="https://forms.gle/YW9CKJa22dX5C2ph8" target="_blank" rel="noopener">Open feedback form →</a>
      <div id="clarityBox" class="muted" style="margin-top:10px"></div>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Your progress</h3>
      <p class="muted">Everything is saved only on this phone. Export a backup before changing phones or clearing browser data.</p>
      <div class="row">
        <button class="btn secondary" id="exp">Export backup</button>
        <label class="btn secondary" for="impFile">Import backup</label><input type="file" id="impFile" accept="application/json" class="hidden">
        <button class="btn danger" id="reset">Reset all progress</button>
      </div>
    </div>
    <div class="card" id="remindCard">
      <h3 style="margin-top:0">Daily reminder</h3>
      <p class="muted">Pick a time. Your phone's calendar will remind you every day${store.plan()?.examDate ? ' until your exam' : ''}, even when this app is closed. The reminder is saved in your own calendar, not with us.</p>
      <label class="field">Remind me at <input type="time" id="remindTime" value="${store.get().settings.remindTime || '19:00'}"></label>
      <div class="row" style="margin-top:8px">
        <a class="btn" id="remindGoogle" target="_blank" rel="noopener" href="#">Add to Google Calendar</a>
        <button class="btn secondary" id="remindIcs">Other calendar</button>
      </div>
      <p class="muted" style="margin:8px 0 0">Tap Save in the calendar that opens. To stop the reminder, delete that event from your calendar.</p>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Offline use</h3>
      <p class="muted">Chapters you open are saved automatically. Tap below once on Wi-Fi to save every chapter and all 18 years of past papers (about 6 MB), then the whole app works without internet.</p>
      <button class="btn" id="saveAll">Save everything for offline</button>
      <div class="muted" id="saveStatus" style="margin-top:6px"></div>
    </div>
    <div class="card">
      <h3 style="margin-top:0">How to use this app well</h3>
      <button class="btn secondary small" id="tourBtn" style="margin-bottom:8px">Show the welcome tour again</button>
      <ol class="muted" style="padding-left:1.2rem">
        <li>Read the chapter <b>Notes</b> once, then attempt <b>Practice</b>. Read every explanation, even for correct answers.</li>
        <li>Finish a chapter, then re-attempt only your <b>Mistakes</b> two days later.</li>
        <li>Every week, take one full <b>mock</b> per subject with the timer on. Aim for under 60 seconds per question.</li>
        <li>In the last month, solve all <b>previous year papers</b>. KCET repeats concepts and often near-identical questions.</li>
        <li>Never skip in the real exam. There is no negative marking.</li>
      </ol>
    </div>
    <div class="card">
      <h3 style="margin-top:0">About this app</h3>
      <p class="muted">Free, non-profit and open source. No ads and no account. Your progress stays on this device only. We only count visits with Google Analytics. See <a href="#/privacy">Privacy</a>. Built to help Karnataka students, especially those far from coaching centres, prepare for KCET.</p>
      <p class="muted"><b>Not official.</b> This app is not affiliated with KEA or the PU Board. Past-paper answers follow the official KEA keys; other questions were written and checked by volunteers and AI assistants and <b>may contain mistakes</b>. Use "Report a mistake" under any question.</p>
      <p class="muted">Want to contribute questions, corrections or translations? <a href="https://github.com/devudilip/kar-pu" target="_blank" rel="noopener">github.com/devudilip/kar-pu</a></p>
    </div>
    <div class="card muted">
      <b>KCET Prep</b> by <a href="https://www.sirigannada.in/apps" target="_blank" rel="noopener">Sirigannada</a> · v1.2 · MIT / CC BY 4.0 · <a href="#/privacy">Privacy</a> · Official exam information: <a href="https://cetonline.karnataka.gov.in" target="_blank" rel="noopener">cetonline.karnataka.gov.in</a>
    </div>
  </div>`);
  node.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => { store.setSetting('lang', b.dataset.lang); toast('Language updated'); location.reload(); }));
  const cl = store.clarityList(); const unclear = cl.filter(([, v]) => v === -1).map(([id]) => id);
  if (cl.length) { const box = node.querySelector('#clarityBox'); box.innerHTML = `You rated ${cl.length} explanations: ${cl.length - unclear.length} clear, ${unclear.length} unclear.${unclear.length ? ' <button class="btn small secondary" id="copyUnclear">Copy unclear question IDs</button>' : ''}`; box.querySelector('#copyUnclear')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(unclear.join(', ')); toast('Copied. Paste into the feedback form.'); } catch { prompt('Copy these IDs:', unclear.join(', ')); } }); }
  node.querySelector('#tourBtn').addEventListener('click', () => showTour());
  // Daily reminder: a repeating event in the student's own calendar (js/reminder.js explains why).
  const rt = node.querySelector('#remindTime'), rg = node.querySelector('#remindGoogle');
  const until = () => store.plan()?.examDate || null;
  const setLink = () => { rg.href = googleCalendarUrl(rt.value, until()); };
  setLink();
  rt.addEventListener('change', () => { store.setSetting('remindTime', rt.value); setLink(); });
  rg.addEventListener('click', () => store.setSetting('remindTime', rt.value));
  node.querySelector('#remindIcs').addEventListener('click', () => {
    store.setSetting('remindTime', rt.value);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([icsFile(rt.value, until())], { type: 'text/calendar' })); a.download = 'kcet-prep-daily-reminder.ics'; a.click();
    toast('Open the downloaded file to add the reminder to your calendar');
  });
  node.querySelector('#saveAll').addEventListener('click', async (e) => {
    const btn = e.target, status = node.querySelector('#saveStatus');
    btn.disabled = true;
    try {
      const syl = await syllabus();
      const files = [];
      const SUBJECTS = mySubjects(); const hasExtras = () => true;
      for (const s of SUBJECTS) for (const c of syl[s.id] || []) { if (c.count) { files.push(`data/questions/${s.id}/${c.file}`); if (c.puc === 2 && hasExtras(s)) files.push(`data/board/${s.id}/${c.file}`); } files.push(`data/pyq/chapters/${s.id}/${c.slug}.json`); }
      for (const p of (await pyqIndex()).papers) if (SUBJECTS.some((s) => s.id === p.subject)) { files.push(`data/pyq/${p.file}`); for (const f of p.figs || []) files.push(f); } // figs: diagram pictures of that paper
      for (const s of SUBJECTS) { files.push(`data/flashcards/${s.id}.json`); files.push(`data/pools/${s.id}.json`); if (hasExtras(s)) { files.push(`data/concepts/${s.id}.json`); files.push(`data/likely/${s.id}.json`); } }
      let done = 0, failed = 0;
      for (const f of files) { try { const r = await fetch(f, { cache: 'reload' }); if (!r.ok) failed++; } catch { failed++; } done++; status.textContent = `Saving ${done}/${files.length}…`; }
      status.textContent = failed ? `${files.length - failed} of ${files.length} files saved; ${failed} failed. Tap again on a steady connection.` : `All ${files.length} files saved: chapters, past papers with their diagrams, and flashcards. You can use the app offline now.`;
      toast(failed ? 'Some files did not save' : 'Saved for offline');
    } catch (err) { status.textContent = 'Could not save: ' + err.message; }
    btn.disabled = false;
  });
  node.querySelector('#exp').addEventListener('click', () => {
    const blob = new Blob([store.export()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `kcet-prep-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  });
  node.querySelector('#impFile').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { store.import(await f.text()); toast('Backup restored'); location.hash = '#/'; } catch { alert('Invalid backup file'); }
  });
  node.querySelector('#reset').addEventListener('click', () => { if (confirm('Delete all your progress, tests and bookmarks on this device?')) { store.reset(); toast('Progress cleared'); location.hash = '#/'; } });
  bindStreamControl(node, () => window.dispatchEvent(new HashChangeEvent('hashchange')));
  bindThemeControl(node.querySelector('#themeCard'));
  if (query.remind) setTimeout(() => node.querySelector('#remindCard')?.scrollIntoView({ block: 'start' }), 50);
  return node;
}
