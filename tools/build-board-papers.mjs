#!/usr/bin/env node
// Builds data/board/papers/<subject>.json: full 2nd PUC model papers put together from our own question bank
// (data/board/<subject>/<slug>.json, plus easy practice MCQs for Part A) in the pattern of the KSEAB 2026-27
// model question papers. The questions are copied into the paper file so a phone needs one download per subject.
//   node tools/build-board-papers.mjs          write the files
//   node tools/build-board-papers.mjs --check  fail if the files are out of date
import fs from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const read = (p) => JSON.parse(fs.readFileSync(root + p, 'utf8'));
const syl = read('data/syllabus.json');
const PFX = { physics: 'phy', chemistry: 'che', maths: 'mat', biology: 'bio' };
const PAPERS = 3;
const INORG = ['d-and-f-block', 'coordination-compounds'], PHYSICAL = ['solutions', 'electrochemistry', 'chemical-kinetics'];
const ORGANIC = ['haloalkanes-and-haloarenes', 'alcohols-phenols-ethers', 'aldehydes-ketones-carboxylic-acids', 'amines', 'biomolecules'];
const num = (q) => q.type === 'numerical';
// print = questions printed, answer = how many the student must answer, each = marks for one.
export const PATTERN = {
  physics: { marks: 70, parts: [
    ['A', [{ kind: 'mcq', head: 'Pick the correct option among the given options for ALL of the following questions', print: 15, answer: 15, each: 1 },
           { kind: 'blank', head: 'Fill in the blanks by choosing the appropriate answer given in the bracket for ALL the following questions', print: 5, answer: 5, each: 1 }]],
    ['B', [{ head: 'Answer any FIVE of the following questions', print: 8, answer: 5, each: 2, pick: (q) => q.marks === 2 }]],
    ['C', [{ head: 'Answer any FIVE of the following questions', print: 8, answer: 5, each: 3, pick: (q) => q.marks === 3 }]],
    ['D', [{ head: 'Answer any THREE of the following questions', print: 5, answer: 3, each: 5, pick: (q) => q.marks === 5 && !num(q) },
           { head: 'Answer any TWO of the following questions', print: 4, answer: 2, each: 5, pick: (q) => q.marks === 5 && num(q) }]],
  ] },
  chemistry: { marks: 70, parts: [
    ['A', [{ kind: 'mcq', head: 'Select the correct option from the given choices', print: 15, answer: 15, each: 1 },
           { kind: 'blank', head: 'Fill in the blanks by choosing the appropriate word from those given in the brackets', print: 5, answer: 5, each: 1 }]],
    ['B', [{ head: 'Answer any THREE of the following. Each question carries 2 marks', print: 5, answer: 3, each: 2, pick: (q) => q.marks === 2 }]],
    ['C', [{ head: 'Answer any THREE of the following. Each question carries 3 marks', print: 5, answer: 3, each: 3, pick: (q, c) => q.marks === 3 && INORG.includes(c) },
           { head: 'Answer any TWO of the following. Each question carries 3 marks', print: 4, answer: 2, each: 3, pick: (q, c) => q.marks === 3 && !num(q) && PHYSICAL.includes(c) }]],
    ['D', [{ head: 'Answer any FOUR of the following. Each question carries 5 marks', print: 6, answer: 4, each: 5, pick: (q, c) => q.marks === 5 && ORGANIC.includes(c) }]],
    ['E (Problems)', [{ head: 'Answer any THREE of the following. Each question carries 3 marks', print: 6, answer: 3, each: 3, pick: (q, c) => q.marks === 3 && num(q) && PHYSICAL.includes(c) }]],
  ] },
  maths: { marks: 80, parts: [
    ['A', [{ kind: 'mcq', head: 'Answer ALL the multiple choice questions', print: 15, answer: 15, each: 1 },
           { kind: 'blank', head: 'Fill in the blanks by choosing the appropriate answer from those given in the bracket', print: 5, answer: 5, each: 1 }]],
    ['B', [{ head: 'Answer any SIX questions', print: 9, answer: 6, each: 2, pick: (q) => q.marks === 2 }]],
    ['C', [{ head: 'Answer any SIX questions', print: 9, answer: 6, each: 3, pick: (q) => q.marks === 3 }]],
    ['D', [{ head: 'Answer any FOUR questions', print: 7, answer: 4, each: 5, pick: (q) => q.marks === 5 }]],
    ['E', [{ kind: 'or', head: 'Answer the following questions', print: 1, answer: 1, each: 6, pick: (q, c) => q.marks === 6 && c === 'integrals', or: (q, c) => q.marks === 6 && c === 'linear-programming' },
           { kind: 'or', head: '', print: 1, answer: 1, each: 4, pick: (q, c) => q.marks === 4 && ['matrices', 'determinants'].includes(c), or: (q, c) => q.marks === 4 && c === 'continuity-and-differentiability' }]],
  ] },
  biology: { marks: 70, parts: [
    ['A', [{ kind: 'mcq', head: 'Select the correct alternative from the choices given below', print: 15, answer: 15, each: 1 },
           { kind: 'blank', head: 'Fill in the blanks by choosing the appropriate word or words from those given below', print: 5, answer: 5, each: 1 }]],
    ['B', [{ head: 'Answer any FIVE of the following questions in 3 to 5 sentences wherever applicable', print: 7, answer: 5, each: 2, pick: (q) => q.marks === 2 }]],
    ['C', [{ head: 'Answer any FIVE of the following questions in 40 to 80 words each wherever applicable', print: 7, answer: 5, each: 3, pick: (q) => q.marks === 3 }]],
    ['D', [{ head: 'Answer any FOUR of the following questions in about 200 to 250 words each wherever applicable', print: 7, answer: 4, each: 5, pick: (q) => q.marks === 5 },
           { head: 'Answer any ONE of the following questions in about 200 to 250 words wherever applicable', print: 3, answer: 1, each: 5, pick: (q) => q.marks === 5 }]],
  ] },
};
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const FREQ = { 'very often': 0, often: 1, sometimes: 2 };
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export function build(subject) {
  const pat = PATTERN[subject]; const chapters = syl[subject].filter((c) => c.puc === 2);
  const order = Object.fromEntries(chapters.map((c, i) => [c.slug, i]));
  const bank = [], blanks = [], mcqs = [];
  for (const c of chapters) {
    const b = read(`data/board/${subject}/${c.slug}.json`);
    for (const q of b.questions) bank.push({ ...q, chapter: c.slug });
    for (const q of b.blanks || []) blanks.push({ ...q, chapter: c.slug });
    const p = read(`data/questions/${subject}/${c.file || c.slug + '.json'}`);
    for (const q of p.questions) if (q.difficulty === 'easy' && !q.img && q.options?.length === 4 && (q.q + q.options.join('')).length < 330) mcqs.push({ ...q, chapter: c.slug });
  }
  const used = new Set(); const papers = [];
  for (let n = 1; n <= PAPERS; n++) {
    const rand = rng(n * 7919 + subject.length * 104729 + subject.charCodeAt(0));
    const seen = {}; // chapter -> questions already in this paper, to spread the chapters
    const norm = (w) => String(w).replace(/[$\s]/g, '').toLowerCase();
    const take = (pool, count, rot, distinct) => {
      const out = [];
      for (let k = 0; k < count; k++) {
        const free = pool.filter((q) => !used.has(q.id) && !(distinct && out.some((o) => norm(o.answer) === norm(q.answer)))); if (!free.length) break;
        const least = Math.min(...free.map((q) => seen[q.chapter] || 0));
        const chs = [...new Set(free.filter((q) => (seen[q.chapter] || 0) === least).map((q) => q.chapter))].sort((a, b) => ((order[a] + rot) % chapters.length) - ((order[b] + rot) % chapters.length));
        const inSection = (ch) => out.filter((q) => q.chapter === ch).length;
        chs.sort((a, b) => inSection(a) - inSection(b));
        const cand = free.filter((q) => q.chapter === chs[0]).map((q) => [(FREQ[q.frequency] ?? 1) + rand() * 0.9, q]).sort((a, b) => a[0] - b[0]);
        const q = cand[0][1]; used.add(q.id); seen[q.chapter] = (seen[q.chapter] || 0) + 1; out.push(q);
      }
      return out.sort((a, b) => order[a.chapter] - order[b.chapter]);
    };
    let sec = 0, qno = 0, total = 0; const parts = [];
    for (const [part, sections] of pat.parts) {
      const outSecs = [];
      for (const s of sections) {
        const rot = (n - 1) * 5 + sec * 3; let items;
        const slim = (q) => ({ id: q.id, chapter: q.chapter, q: q.q, answer: q.answer, ...(q.keywords ? { keywords: q.keywords } : {}) });
        if (s.kind === 'mcq') items = take(mcqs, s.print, rot).map((q) => ({ id: q.id, chapter: q.chapter, q: q.q, options: q.options, answer: q.answer, explanation: q.explanation }));
        else if (s.kind === 'blank') items = take(blanks, s.print, rot, true).map((q) => ({ id: q.id, chapter: q.chapter, q: q.q, answer: q.answer }));
        else if (s.kind === 'or') { const a = take(bank.filter((q) => s.pick(q, q.chapter)), 1, rot)[0], b = take(bank.filter((q) => s.or(q, q.chapter)), 1, rot)[0]; items = a && b ? [{ ...slim(a), or: slim(b) }] : []; }
        else items = take(bank.filter((q) => s.pick(q, q.chapter)), s.print, rot).map(slim);
        if (items.length < s.print) throw new Error(`${subject} paper ${n} part ${part}: only ${items.length} of ${s.print} questions for "${s.head || s.kind}"`);
        const o = { roman: ROMAN[sec], head: s.head, kind: s.kind || 'written', answer: s.answer, each: s.each, from: qno + 1, items };
        if (s.kind === 'blank') { // the bracket: the five answers and one extra, as in the board paper
          const mine = items.map((q) => q.answer); const extra = blanks.filter((q) => !mine.some((a) => norm(a) === norm(q.answer)));
          const pickExtra = extra[Math.floor(rand() * extra.length)].answer; o.words = [...mine, pickExtra].map((w) => [rand(), w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        }
        qno += items.length; total += s.answer * s.each; sec++; outSecs.push(o);
      }
      parts.push({ part, sections: outSecs });
    }
    if (total !== pat.marks) throw new Error(`${subject}: parts add up to ${total}, not ${pat.marks}`);
    papers.push({ n, questions: qno, parts });
  }
  return { subject, marks: pat.marks, minutes: 180, pattern: 'KSEAB 2026-27 model question paper', papers };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check'); let stale = 0, kb = 0;
  fs.mkdirSync(root + 'data/board/papers', { recursive: true });
  for (const s of Object.keys(PATTERN)) {
    const text = JSON.stringify(build(s)) + '\n'; const p = `${root}data/board/papers/${s}.json`; kb += text.length / 1024;
    if (check) { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== text) { console.log(`out of date: data/board/papers/${s}.json`); stale++; } }
    else fs.writeFileSync(p, text);
  }
  console.log(`build-board-papers${check ? ' --check' : ''}: ${Object.keys(PATTERN).length} subjects x ${PAPERS} papers (${Math.round(kb)} KB)${stale ? `, ${stale} out of date` : check ? ' up to date' : ''}`);
  process.exit(stale ? 1 : 0);
}
