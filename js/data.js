// Loads syllabus and chapter question files (cached in memory; service worker caches on disk).
import { store } from './store.js';
const cache = new Map();
async function getJSON(url) {
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); });
  cache.set(url, p);
  try { return await p; } catch (e) { cache.delete(url); throw e; }
}

export const SUBJECTS = [
  { id: 'physics', name: 'Physics', short: 'PHY' },
  { id: 'chemistry', name: 'Chemistry', short: 'CHE' },
  { id: 'maths', name: 'Mathematics', short: 'MAT' },
  { id: 'biology', name: 'Biology', short: 'BIO' }
];
export const PFX = { physics: 'phy', chemistry: 'che', maths: 'mat', biology: 'bio' };
export const SUB_OF = Object.fromEntries(Object.entries(PFX).map(([s, p]) => [p, s]));
// A student studies PCM (engineering), PCB (medical, agriculture, pharmacy) or all four. Saved in settings; PCM by default.
export const STREAMS = {
  pcm: { name: 'PCM', ask: 'PCM (Maths)', long: 'Physics, Chemistry, Maths', ids: ['physics', 'chemistry', 'maths'], daily: { physics: 4, chemistry: 3, maths: 3 } },
  pcb: { name: 'PCB', ask: 'PCB (Biology)', long: 'Physics, Chemistry, Biology', ids: ['physics', 'chemistry', 'biology'], daily: { physics: 3, chemistry: 3, biology: 4 } },
  pcmb: { name: 'PCMB', ask: 'PCMB (both)', long: 'All four subjects', ids: ['physics', 'chemistry', 'maths', 'biology'], daily: { physics: 3, chemistry: 2, maths: 2, biology: 3 } }
};
export const stream = () => STREAMS[store.get().settings.stream] ? store.get().settings.stream : 'pcm';
export const mySubjects = () => SUBJECTS.filter((s) => STREAMS[stream()].ids.includes(s.id));
export const KCET = { questionsPerSubject: 60, minutesPerSubject: 80, marksPerQuestion: 1, negative: 0 };

export async function syllabus() { return getJSON('data/syllabus.json'); }
export async function chapter(subject, slug) {
  const syl = await syllabus();
  const meta = syl[subject].find((c) => c.slug === slug);
  if (!meta) throw new Error('Unknown chapter');
  let content = { notes: '', questions: [] };
  if (meta.file) {
    try { content = await getJSON(`data/questions/${subject}/${meta.file}`); } catch (e) { console.warn(e); }
  }
  let kn = null;
  if (store.lang() === 'kn') { try { kn = await getJSON(`data/kn/${subject}/${meta.file}`); } catch { kn = null; } }
  const questions = (content.questions || []).map((q) => {
    const out = { ...q, subject, chapter: slug };
    if (kn?.explanations?.[q.id]) { out.explanation_en = q.explanation; out.explanation = kn.explanations[q.id]; }
    if (kn?.questions?.[q.id]) { out.q_en = q.q; out.q = kn.questions[q.id]; }
    return out;
  });
  return { ...meta, subject, notes: (kn?.notes) || content.notes || '', notes_en: content.notes || '', questions, kn: !!kn };
}
export async function allQuestions(subjects) {
  const syl = await syllabus();
  const out = [];
  for (const s of subjects) {
    for (const c of syl[s]) { if (!c.count) continue; const ch = await chapter(s, c.slug); out.push(...ch.questions); }
  }
  return out;
}
// Past-paper question id: kcet-<year>-<pfx>-<nn> (also built by tools/build-pyq-chapters.mjs). Attempts and bookmarks use it.
export const pyqId = (year, subject, n) => `kcet-${year}-${PFX[subject]}-${String(n).padStart(2, '0')}`;
// Questions of one paper with their stable ids, subject and chapter slug filled in.
export async function pyqQuestions(file) {
  const [p, syl] = await Promise.all([pyqPaper(file), syllabus()]);
  const subject = p.subject, year = p.year || +file.slice(0, 4);
  return p.questions.map((q) => ({ ...q, id: pyqId(year, subject, q.n), subject, chapter: slugForTitle(syl, subject, q.chapter), chapterTitle: q.chapter, year, file, pyq: true }));
}
// PYQ chapter tags are titles; two maths titles exist in both PUC years, so prefer the 2nd PUC chapter.
function slugForTitle(syl, subject, title) {
  const t = String(title || '').toLowerCase().trim(); const m = (syl[subject] || []).filter((c) => c.title.toLowerCase() === t);
  return (m.find((c) => c.puc === 2) || m[0])?.slug || '';
}
// Load only the files needed for a list of question ids: chapter files for <pfx>-<slug>-<nnn>, paper files for kcet-<year>-<pfx>-<nn>.
export async function questionsByIds(ids) {
  const bySub = SUB_OF;
  const groups = {};
  for (const id of ids) {
    let m = /^(phy|che|mat|bio)-(.+)-\d{3}$/.exec(id); if (m) { (groups[bySub[m[1]] + '/' + m[2]] ||= []).push(id); continue; }
    m = /^kcet-(\d{4})-(phy|che|mat|bio)-\d+$/.exec(id); if (m) (groups['pyq:' + m[1] + '-' + bySub[m[2]] + '.json'] ||= []).push(id);
  }
  const out = {}; const keys = Object.keys(groups); let done = 0;
  progress(0, keys.length, 'Loading questions');
  await Promise.all(keys.map(async (k) => {
    try {
      const list = k.startsWith('pyq:') ? await pyqQuestions(k.slice(4)) : (await chapter(...k.split('/'))).questions;
      for (const q of list) if (groups[k].includes(q.id)) out[q.id] = q;
    } catch {}
    progress(++done, keys.length, 'Loading questions');
  }));
  return out;
}
// Pick `count` questions across chapters in proportion to KCET weight, loading only the chapters used.
export async function sampleQuestions({ subjects, count, puc = 0, difficulty = '', rnd = Math.random }) {
  const syl = await syllabus();
  const chapters = [];
  for (const s of subjects) for (const c of syl[s] || []) if (c.count && (!puc || c.puc === puc)) chapters.push({ s, c, w: c.weight || 1 });
  const totalW = chapters.reduce((a, x) => a + x.w, 0);
  // allocate counts: expected share, then distribute remainder randomly
  let alloc = chapters.map((x) => ({ x, n: Math.floor(count * x.w / totalW), frac: (count * x.w / totalW) % 1 }));
  let left = count - alloc.reduce((a, y) => a + y.n, 0);
  const order = alloc.slice().sort((a, b) => (b.frac + rnd() * 0.5) - (a.frac + rnd() * 0.5));
  for (const y of order) { if (left <= 0) break; y.n++; left--; }
  alloc = alloc.filter((y) => y.n > 0);
  // Full single-subject mock: draw from the one-file pool (data/pools/<subject>.json) instead of ~28 chapter files.
  if (subjects.length === 1 && count >= 40 && !difficulty && !puc && store.lang() !== 'kn') {
    let p = null;
    progress(0, 1, 'Loading questions');
    try { p = await pool(subjects[0]); } catch (e) { console.warn(e); }
    if (p) {
      const byCh = {};
      for (const q of p.questions || []) (byCh[q.chapter] ||= []).push(q);
      const short = alloc.filter((y) => (byCh[y.x.c.slug] || []).length < y.n);
      let done = 1; progress(done, 1 + short.length, 'Loading questions');
      const picked = [];
      await Promise.all(alloc.map(async (y) => {
        let src = byCh[y.x.c.slug] || [];
        if (src.length < y.n) { try { src = (await chapter(y.x.s, y.x.c.slug)).questions; } catch {} progress(++done, 1 + short.length, 'Loading questions'); }
        picked.push(...shuffleWith(src, rnd).slice(0, y.n));
      }));
      return shuffleWith(picked, rnd).slice(0, count);
    }
  }
  let done = 0; progress(0, alloc.length, 'Loading chapters');
  const picked = [];
  await Promise.all(alloc.map(async (y) => {
    try { const ch = await chapter(y.x.s, y.x.c.slug); let pool = ch.questions; if (difficulty) pool = pool.filter((q) => q.difficulty === difficulty); picked.push(...shuffleWith(pool, rnd).slice(0, y.n)); } catch {}
    progress(++done, alloc.length, 'Loading chapters');
  }));
  return shuffleWith(picked, rnd).slice(0, count);
}
// Pre-built stratified sample (~300 questions) for one subject; see tools/build-pools.mjs.
export async function pool(subject) { return getJSON(`data/pools/${subject}.json`); }
export function shuffleWith(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function progress(done, total, label) { window.dispatchEvent(new CustomEvent('kcet:loading', { detail: { done, total, label } })); }
export async function questionById(id) {
  // ids look like phy-um-001; find via all chapters (cheap thanks to cache)
  const all = await allQuestions(SUBJECTS.map((s) => s.id));
  return all.find((q) => q.id === id);
}
export async function flashcards(subject) { try { return await getJSON(`data/flashcards/${subject}.json`); } catch { return { chapters: [] }; } }
export function seededRandom(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
export function seededShuffle(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export async function pyqIndex() { return getJSON('data/pyq/index.json'); }
export async function pyqPaper(file) { return getJSON(`data/pyq/${file}`); }
// Every past KCET question tagged with one chapter, newest first (built by tools/build-pyq-chapters.mjs).
export async function pyqChapter(subject, slug) { try { return await getChapterPyq(subject, slug); } catch { return null; } }
export function getChapterPyq(subject, slug) { return getJSON(`data/pyq/chapters/${subject}/${slug}.json`); }

export function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// Chapter weightage from real previous-year papers (needs question.chapter = slug or chapter title in the PYQ files).
export async function pyqWeights() {
  const idx = await pyqIndex();
  const syl = await syllabus();
  const out = { physics: {}, chemistry: {}, maths: {}, biology: {}, years: [] };
  for (const p of idx.papers) {
    let paper; try { paper = await pyqPaper(p.file); } catch { continue; }
    if (!out.years.includes(p.year)) out.years.push(p.year);
    const chapters = syl[p.subject] || [];
    for (const q of paper.questions) {
      if (!q.chapter) continue;
      const key = String(q.chapter).toLowerCase().trim();
      const matches = chapters.filter((x) => x.slug === key || x.title.toLowerCase() === key || x.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') === key);
      const c = matches.length > 1 ? (matches.find((x) => x.puc === 2) || matches[0]) : matches[0];
      if (!c) continue;
      const w = out[p.subject][c.slug] ||= {};
      w[p.year] = (w[p.year] || 0) + 1;
    }
  }
  out.years.sort((a, b) => b - a);
  return out;
}
export async function concepts(subject) { try { return await getJSON(`data/concepts/${subject}.json`); } catch { return { chapters: {} }; } }
export async function likely(subject) { try { return await getJSON(`data/likely/${subject}.json`); } catch { return null; } }
export async function boardPapers(subject) { try { return await getJSON(`data/board/papers/${subject}.json`); } catch { return null; } }
export async function boardBlueprint(subject) { try { return await getJSON(`data/board/blueprint/${subject}.json`); } catch { return null; } }
export async function board(subject, slug) { try { return await getJSON(`data/board/${subject}/${slug}.json`); } catch { return null; } }
export async function rankData() { return getJSON('data/rank-bands.json'); }
