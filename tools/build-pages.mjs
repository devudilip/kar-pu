#!/usr/bin/env node
// Generates static, crawlable HTML pages (one per chapter, one per past paper, plus indexes and sitemap.xml)
// from the same data files the app uses. No dependencies. Deterministic: same data in, same bytes out.
//
//   node tools/build-pages.mjs           # write kcet/** and sitemap.xml
//   node tools/build-pages.mjs --check   # regenerate in memory; exit 1 if any file on disk differs
//
// Re-run after any change to data/syllabus.json, data/questions/*, data/concepts/* or data/pyq/*.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchHtml } from '../js/match.js';

const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist';
const SITE = 'https://pu.sirigannada.in';
const FAMILY = 'https://www.sirigannada.in/apps';
const FEEDBACK = 'https://forms.gle/YW9CKJa22dX5C2ph8';
const FONTS = 'https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700&display=swap';
const SUBJECTS = [
  { id: 'physics', name: 'Physics' },
  { id: 'chemistry', name: 'Chemistry' },
  { id: 'maths', name: 'Mathematics' },
  { id: 'biology', name: 'Biology' }
];
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const PRACTICE_MIX = [['easy', 3], ['medium', 3], ['hard', 2]]; // 8 practice questions per chapter page
const MAX_PYQ = 5;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJSON = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const subjName = (id) => SUBJECTS.find((s) => s.id === id)?.name || id;
const pucLabel = (n) => (n === 1 ? '1st PUC' : '2nd PUC');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const fmtNum = (n) => String(Math.round(n * 10) / 10);

function fail(msg) { console.error('build-pages: ' + msg); process.exit(1); }

// ---------- data ----------
const syllabus = readJSON('data/syllabus.json');
const pyqIndex = readJSON('data/pyq/index.json');
const recentYears = (syllabus.pyqYears || []).slice().sort((a, b) => a - b);
const papers = pyqIndex.papers.map((p) => ({ ...p, data: readJSON(`data/pyq/${p.file}`), slug: p.file.replace(/\.json$/, '') }));

const chapters = {}; // subject -> [chapter with questions/notes]
for (const s of SUBJECTS) {
  const concepts = existsSync(join(ROOT, `data/concepts/${s.id}.json`)) ? readJSON(`data/concepts/${s.id}.json`).chapters || {} : {};
  chapters[s.id] = [];
  for (const c of syllabus[s.id] || []) {
    if (!c.file) continue;
    const d = readJSON(`data/questions/${s.id}/${c.file}`);
    if (!d.questions?.length) continue;
    chapters[s.id].push({ ...c, subject: s.id, notes: d.notes || '', questions: d.questions, concepts: concepts[c.slug]?.concepts || [] });
  }
}

// ---------- shared page frame ----------
const chapterPath = (c) => `/kcet/${c.subject}/${c.slug}/`;
const paperPath = (p) => `/kcet/papers/${p.slug}/`;

function page({ path, title, description, crumbs, body, math = false, track = 'lesson', ld = [] }) {
  const url = SITE + path;
  const breadcrumbLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE + c.path }))
  };
  const crumbHtml = crumbs.length > 1 ? `<nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map((c, i) => i === crumbs.length - 1
    ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${c.path}">${esc(c.name)}</a></li>`).join('')}</ol></nav>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="KCET Prep by Sirigannada">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta name="theme-color" content="#fbf1ec">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="/kcet/pages.css">
${math ? `<link rel="stylesheet" href="${KATEX}/katex.min.css" crossorigin="anonymous">\n` : ''}${[breadcrumbLd, ...ld].map(jsonLd).join('\n')}
</head>
<body>
<header class="top">
<a class="brand" href="/"><span class="logo" aria-hidden="true">K</span><span>KCET Prep</span></a>
<a class="by" href="${FAMILY}" rel="noopener">by Sirigannada</a>
<a class="open" href="/">Open the app</a>
</header>
<main class="wrap">
${crumbHtml}
${body}
</main>
<footer class="foot wrap">
<p>Free, non-profit, no ads. Not affiliated with KEA. Mistakes are possible; <a href="${FEEDBACK}" rel="noopener">report them</a>.</p>
<p><a href="/kcet/">All KCET pages</a> · <a href="/kcet/papers/">Past papers</a> · <a href="/#/privacy">Privacy</a> · <a href="${FAMILY}" rel="noopener">More free apps by Sirigannada</a></p>
</footer>
${math ? `<script defer src="${KATEX}/katex.min.js" crossorigin="anonymous"></script>
<script defer src="${KATEX}/contrib/auto-render.min.js" crossorigin="anonymous"></script>
<script>document.addEventListener('DOMContentLoaded', function () { if (window.renderMathInElement) renderMathInElement(document.body, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'], throwOnError: false }); });</script>
` : ''}<script type="module">import { initAnalytics, trackPage } from '/js/analytics.js'; initAnalytics(); trackPage('${track}');</script>
</body>
</html>
`;
}

// ---------- question rendering ----------
function optionsHtml(q) {
  return `<ol class="opts" type="A">${q.options.map((o) => `<li>${o}</li>`).join('')}</ol>`;
}

function practiceQuestion(q, i) {
  const diff = ['easy', 'medium', 'hard'].includes(q.difficulty) ? `<span class="pill ${q.difficulty}">${q.difficulty}</span>` : '';
  const trick = q.trick || q.tip;
  return `<article class="q" id="p${i + 1}">
<p class="qmeta">Practice Q${i + 1} ${diff}</p>
<div class="qtext">${matchHtml(q.q) || q.q}</div>
${q.img ? `<figure class="qfig"><img src="/${q.img}" alt="Diagram from the original KCET paper" loading="lazy"><figcaption>From the original paper.</figcaption></figure>\n` : ''}${optionsHtml(q)}
<details><summary>Show answer and explanation</summary><div class="ans">
<p><b>Answer: ${LETTERS[q.answer]}.</b> ${q.options[q.answer]}</p>
${trick ? `<p class="trick"><b>Trick:</b> ${trick}</p>` : ''}${q.explanation ? `<div>${q.explanation}</div>` : ''}
</div></details>
</article>`;
}

function pyqAnswer(q) {
  const also = (q.alsoCorrect || []).filter((k) => k !== q.answer);
  return `<details><summary>Show answer${q.explanation ? ' and explanation' : ''}</summary><div class="ans">
<p>${q.noKey ? '<b>No option is correct.</b>' : `<b>${q.disputed && !q.grace ? 'Official KEA key' : 'Answer'}: ${LETTERS[q.answer]}.</b> ${q.options[q.answer]}`}${also.length ? ` <span class="muted">(KEA also accepted ${also.map((k) => LETTERS[k]).join(', ')})</span>` : ''}</p>
${q.grace ? '<p class="muted">KEA awarded grace marks for this question (any answer counted).</p>\n' : ''}${q.explanation ? `<div>${q.explanation}</div>\n` : ''}${q.disputed ? `<p class="warn"><b>Official key disputed:</b> ${esc(q.note || 'the KEA key differs from the standard textbook answer.')}</p>\n` : q.note ? `<p class="muted">Note: ${esc(q.note)}</p>\n` : ''}</div></details>`;
}

function pyqQuestion(q, label, extra = '') {
  const flags = `${q.figure && !q.img ? ' <span class="pill warn">figure in original paper (not shown)</span>' : ''}${q.disputed ? ' <span class="pill warn">key disputed</span>' : ''}${q.grace ? ' <span class="pill warn">grace</span>' : ''}`;
  return `<article class="q">
<p class="qmeta">${label}${extra}${flags}</p>
<div class="qtext">${matchHtml(q.q) || q.q}</div>
${q.img ? `<figure class="qfig"><img src="/${q.img}" alt="Diagram from the original KCET paper" loading="lazy"><figcaption>From the original paper.</figcaption></figure>\n` : ''}${optionsHtml(q)}
${pyqAnswer(q)}
</article>`;
}

// Stable spread: per difficulty, evenly spaced picks in data order; top up from the rest if a level is short.
function pickPractice(qs) {
  const want = PRACTICE_MIX.reduce((a, [, n]) => a + n, 0);
  const chosen = new Set();
  const spaced = (arr, k) => { const out = []; for (let i = 0; i < k && i < arr.length; i++) out.push(arr[Math.floor(((i + 0.5) * arr.length) / Math.min(k, arr.length))]); return out; };
  for (const [d, n] of PRACTICE_MIX) spaced(qs.filter((q) => q.difficulty === d), n).forEach((q) => chosen.add(q));
  if (chosen.size < want) spaced(qs.filter((q) => !chosen.has(q)), want - chosen.size).forEach((q) => chosen.add(q));
  const rank = { easy: 0, medium: 1, hard: 2 };
  return qs.filter((q) => chosen.has(q)).sort((a, b) => (rank[a.difficulty] ?? 1) - (rank[b.difficulty] ?? 1) || qs.indexOf(a) - qs.indexOf(b));
}

// All past questions for a chapter, newest first.
function chapterPyqs(c) {
  const out = [];
  for (const p of papers) if (p.subject === c.subject) for (const q of p.data.questions) if (q.chapter === c.title) out.push({ q, year: p.year, paper: p });
  return out.sort((a, b) => b.year - a.year || a.q.n - b.q.n);
}
// Up to MAX_PYQ complete questions (no figure, grace or disputed key), one per year first, newest years first.
function pickPyqs(list) {
  const byYear = new Map();
  for (const x of list) if (!x.q.figure && !x.q.grace && !x.q.disputed) { if (!byYear.has(x.year)) byYear.set(x.year, []); byYear.get(x.year).push(x); }
  const picked = [];
  for (let round = 0; picked.length < MAX_PYQ; round++) {
    let any = false;
    for (const qs of byYear.values()) if (qs[round] && picked.length < MAX_PYQ) { picked.push(qs[round]); any = true; }
    if (!any) break;
  }
  return picked.sort((a, b) => b.year - a.year || a.q.n - b.q.n);
}

// Page names must be unique: maths has two "Relations and Functions" and two "Probability" (1st and 2nd PUC),
// and physics and chemistry both have "Thermodynamics".
const allCh = SUBJECTS.flatMap((s) => chapters[s.id]);
for (const c of allCh) {
  const same = allCh.filter((x) => x.title === c.title);
  c.name = same.length < 2 ? c.title
    : same.some((x) => x.subject === c.subject && x !== c) ? `${c.title} (${pucLabel(c.puc)})` : `${subjName(c.subject)} ${c.title}`;
}

const chapterByTitle = {};
for (const s of SUBJECTS) for (const c of chapters[s.id]) chapterByTitle[`${s.id}|${c.title}`] = c;

// ---------- pages ----------
const out = new Map(); // repo-relative path -> content
const sitemap = ['/'];
const add = (path, html) => { out.set(path.replace(/^\//, '') + 'index.html', html); sitemap.push(path); };

const homeCrumb = { name: 'KCET Prep', path: '/' };
const kcetCrumb = { name: 'KCET', path: '/kcet/' };
const subjCrumb = (s) => ({ name: subjName(s), path: `/kcet/${s}/` });
const papersCrumb = { name: 'Past papers', path: '/kcet/papers/' };

// Chapter pages
for (const s of SUBJECTS) {
  const list = chapters[s.id];
  list.forEach((c, idx) => {
    const path = chapterPath(c);
    const n = c.questions.length;
    const allPyq = chapterPyqs(c);
    const shownPyq = pickPyqs(allPyq);
    const practice = pickPractice(c.questions);
    const years = Object.keys(c.pyqYears || {}).map(Number).sort((a, b) => a - b);
    const avg = c.pyqAvg ?? c.weight;
    const range = recentYears.length ? `${recentYears[0]}–${recentYears[recentYears.length - 1]}` : '';
    const freq = avg > 0
      ? `KCET asks about ${fmtNum(avg)} question${avg === 1 ? '' : 's'} a year from this chapter${range ? ` (${range} average)` : ''}`
      : `Not asked in the last ${recentYears.length || 5} KCET papers${range ? ` (${range})` : ''}`;
    const askedIn = years.length ? ` · Asked in ${years.map((y) => `${y}${c.pyqYears[y] > 1 ? ` (${c.pyqYears[y]})` : ''}`).join(', ')}` : '';
    const prev = list[idx - 1]; const next = list[idx + 1];
    const appBase = `/#/chapter/${c.subject}/${c.slug}`;
    const title = `KCET ${c.name}: Practice Questions, Formulas and Solved Examples | Sirigannada`;
    const description = `Free KCET ${c.name} (${pucLabel(c.puc)} ${s.name}) preparation: formulas and notes, ${n} practice questions with answers, tricks and solutions${allPyq.length ? `, and ${allPyq.length} real past KCET questions` : ''}.`;
    const conceptsHtml = c.concepts.length ? `<section>
<h2>What KCET asks here</h2>
<p class="muted">Topics from this chapter that appeared in past KCET papers (2009–${papers.reduce((m, p) => Math.max(m, p.year), 0)}), most frequent first.</p>
<ul class="concepts">${c.concepts.map((k) => `<li><b>${k.name}</b>${k.years?.length ? `<span class="muted">: ${k.years.join(', ')}</span>` : ''}${k.master ? `<br><span class="muted">${k.master}</span>` : ''}</li>`).join('')}</ul>
</section>` : '';
    const body = `<h1>KCET ${esc(c.name)}: practice questions, formulas and solved examples</h1>
<p class="meta">${pucLabel(c.puc)} ${s.name} · ${freq}${askedIn}</p>
<p><a class="btn" href="${appBase}?tab=practice">Practise all ${n} questions free →</a></p>
<p class="links"><a href="${appBase}">Notes in the app</a> · <a href="${appBase}?tab=pyq">All past KCET questions in the app</a> · <a href="/kcet/${s.id}/">All ${s.name} chapters</a></p>
<section>
<h2>${esc(c.name)}: key formulas and notes</h2>
<div class="notes">${c.notes || '<p class="muted">Notes for this chapter are not written yet.</p>'}</div>
</section>
${conceptsHtml}
<section>
<h2>Practice questions written by Sirigannada</h2>
<p class="muted">${practice.length} of the ${n} questions in the app, from easy to hard. Try each one before opening the answer.</p>
${practice.map(practiceQuestion).join('\n')}
<p><a class="btn" href="${appBase}?tab=practice">Practise all ${n} questions free →</a></p>
</section>
${shownPyq.length ? `<section>
<h2>Official past KCET questions from ${esc(c.name)}</h2>
<p class="muted">Real questions from KEA's KCET papers, with the official KEA answer key. ${allPyq.length > shownPyq.length ? `${shownPyq.length} of ${allPyq.length} shown; <a href="${appBase}?tab=pyq">see all ${allPyq.length} in the app</a>.` : ''}</p>
${shownPyq.map(({ q, year, paper }) => pyqQuestion(q, `KCET ${year} Q${q.n}`, ` · <a href="${paperPath(paper)}">full ${year} paper</a>`)).join('\n')}
</section>` : ''}
<nav class="pager" aria-label="Chapters">
${prev ? `<a href="${chapterPath(prev)}">← ${esc(prev.title)}</a>` : '<span></span>'}
<a href="/kcet/${s.id}/">All ${s.name} chapters</a>
${next ? `<a href="${chapterPath(next)}">${esc(next.title)} →</a>` : '<span></span>'}
</nav>`;
    const ld = [{
      '@context': 'https://schema.org', '@type': 'LearningResource',
      name: `KCET ${c.name}: practice questions, formulas and solved examples`,
      description, url: SITE + path, inLanguage: 'en', isAccessibleForFree: true,
      learningResourceType: ['Practice questions', 'Notes'], educationalLevel: pucLabel(c.puc),
      about: { '@type': 'Thing', name: `${s.name}: ${c.title}` },
      teaches: c.title,
      educationalAlignment: { '@type': 'AlignmentObject', alignmentType: 'educationalSubject', targetName: `KCET ${s.name}` },
      publisher: { '@type': 'Organization', name: 'Sirigannada', url: FAMILY },
      license: 'https://creativecommons.org/licenses/by/4.0/'
    }];
    add(path, page({ path, title, description, math: true, track: 'lesson', ld, body,
      crumbs: [homeCrumb, kcetCrumb, subjCrumb(s.id), { name: c.name, path }] }));
  });
}

// Subject index pages
for (const s of SUBJECTS) {
  const path = `/kcet/${s.id}/`;
  const list = chapters[s.id];
  const total = list.reduce((a, c) => a + c.questions.length, 0);
  const group = (puc) => {
    const g = list.filter((c) => c.puc === puc);
    return g.length ? `<section><h2>${pucLabel(puc)}</h2><ul class="list">${g.map((c) => `<li><a href="${chapterPath(c)}"><span>${esc(c.title)}</span><span class="muted">${c.questions.length} questions${(c.pyqAvg ?? 0) > 0 ? ` · ~${fmtNum(c.pyqAvg)}/yr in KCET` : ''}</span></a></li>`).join('')}</ul></section>` : '';
  };
  const subjPapers = papers.filter((p) => p.subject === s.id).sort((a, b) => b.year - a.year);
  const body = `<h1>KCET ${s.name}: chapter-wise practice questions and notes</h1>
<p class="meta">${plural(list.length, 'chapter')} · ${total} practice questions with answers and solutions · 1st and 2nd PUC</p>
<p><a class="btn" href="/#/subject/${s.id}">Practise ${s.name} free in the app →</a></p>
${group(1)}
${group(2)}
${subjPapers.length ? `<section><h2>KCET ${s.name} past papers</h2><p class="chips">${subjPapers.map((p) => `<a href="${paperPath(p)}">${p.year}</a>`).join(' ')}</p></section>` : ''}`;
  add(path, page({ path, track: 'lesson',
    title: `KCET ${s.name} Chapter-wise Practice Questions and Notes (1st and 2nd PUC) | Sirigannada`,
    description: `Free KCET ${s.name} preparation, chapter by chapter: notes, formulas and ${total} practice questions with answers and solutions, plus past KCET questions for every chapter.`,
    crumbs: [homeCrumb, kcetCrumb, subjCrumb(s.id)], body }));
}

// Paper pages
for (const p of papers) {
  const path = paperPath(p);
  const s = subjName(p.subject);
  const qs = p.data.questions;
  const appFile = `/#/pyq/${p.file}`;
  const excluded = p.data.excluded || [];
  const disputed = qs.filter((q) => q.disputed).length;
  const body = `<h1>KCET ${p.year} ${s} question paper with answers and solutions</h1>
<p class="meta">${qs.length} questions${p.code ? ` · version code ${esc(p.code)}` : ''} · official KEA answer key${disputed ? ` · ${plural(disputed, 'disputed key')} marked` : ''}</p>
<p><a class="btn" href="/#/pyq">Attempt this paper as a timed test →</a></p>
<p class="links"><a href="${appFile}">Browse in the app</a> · <a href="/kcet/papers/">All past papers</a> · <a href="/kcet/${p.subject}/">${s} chapters</a></p>
<p class="muted">These are official past KCET questions published by KEA, transcribed with the official KEA answer key${p.data.source ? ` (${esc(p.data.source)})` : ''}. Where the key contradicts the standard textbook answer, the question is marked disputed and both are explained.${excluded.length ? ` ${plural(excluded.length, 'question')} that KEA excluded (${excluded.map((n) => 'Q' + n).join(', ')}) ${excluded.length === 1 ? 'is' : 'are'} omitted.` : ''}${p.note ? ' ' + esc(p.note) : ''}</p>
${qs.map((q) => { const c = chapterByTitle[`${p.subject}|${q.chapter}`]; return pyqQuestion(q, `KCET ${p.year} Q${q.n}`, q.chapter ? ` · ${c ? `<a href="${chapterPath(c)}">${esc(q.chapter)}</a>` : esc(q.chapter)}` : ''); }).join('\n')}
<p><a class="btn" href="/#/pyq">Attempt this paper as a timed test →</a></p>`;
  add(path, page({ path, math: true, track: 'paper',
    title: `KCET ${p.year} ${s} Question Paper with Answers and Solutions | Sirigannada`,
    description: `KCET ${p.year} ${s} question paper: all ${qs.length} questions with the official KEA answer key and worked solutions. Free, no login.`,
    crumbs: [homeCrumb, kcetCrumb, papersCrumb, { name: `KCET ${p.year} ${s}`, path }], body }));
}

// Papers index
{
  const path = '/kcet/papers/';
  const years = [...new Set(papers.map((p) => p.year))].sort((a, b) => b - a);
  const body = `<h1>KCET previous year question papers with answers</h1>
<p class="meta">${papers.length} papers · ${years[years.length - 1]}–${years[0]} · official KEA answer keys and worked solutions</p>
<p><a class="btn" href="/#/pyq">Attempt any paper as a timed test →</a></p>
${years.map((y) => `<section><h2>KCET ${y}</h2><ul class="list">${papers.filter((p) => p.year === y).sort((a, b) => SUBJECTS.findIndex((s) => s.id === a.subject) - SUBJECTS.findIndex((s) => s.id === b.subject)).map((p) => `<li><a href="${paperPath(p)}"><span>KCET ${y} ${subjName(p.subject)}</span><span class="muted">${p.data.questions.length} questions${p.code ? ` · code ${esc(p.code)}` : ''}</span></a></li>`).join('')}</ul></section>`).join('\n')}
${pyqIndex.note ? `<p class="muted">${esc(pyqIndex.note)}</p>` : ''}`;
  add(path, page({ path, track: 'lesson',
    title: `KCET Previous Year Question Papers with Answers (${years[years.length - 1]}–${years[0]}) | Sirigannada`,
    description: `Free KCET Physics, Chemistry and Mathematics question papers from ${years[years.length - 1]} to ${years[0]}, with the official KEA answer keys and worked solutions for every question.`,
    crumbs: [homeCrumb, kcetCrumb, papersCrumb], body }));
}

// KCET index
{
  const path = '/kcet/';
  const body = `<h1>KCET preparation: free chapter-wise practice, notes and past papers</h1>
<p class="meta">Physics, Chemistry, Mathematics and Biology for the Karnataka Common Entrance Test, 1st and 2nd PUC syllabus.</p>
<p><a class="btn" href="/">Open the free app →</a></p>
<ul class="list">${SUBJECTS.map((s) => `<li><a href="/kcet/${s.id}/"><span>KCET ${s.name}</span><span class="muted">${plural(chapters[s.id].length, 'chapter')} · ${chapters[s.id].reduce((a, c) => a + c.questions.length, 0)} questions</span></a></li>`).join('')}
<li><a href="/kcet/papers/"><span>KCET past papers with answers</span><span class="muted">${papers.length} papers</span></a></li></ul>`;
  add(path, page({ path, track: 'lesson',
    title: 'KCET Preparation: Free Chapter-wise Practice, Notes and Past Papers | Sirigannada',
    description: 'Free KCET preparation: chapter-wise notes and practice questions for Physics, Chemistry, Mathematics and Biology, and past KCET papers with official answer keys.',
    crumbs: [homeCrumb, kcetCrumb], body }));
}

// Stylesheet (colours from css/style.css)
out.set('kcet/pages.css', `/* Shared stylesheet for the static /kcet/ pages. Generated by tools/build-pages.mjs; edit there. Colours match css/style.css. */
:root { color-scheme: light dark; --bg: #fbf1ec; --card: #fffdf8; --text: #2a1a16; --muted: #6f534b; --border: #e6d6cf; --primary: #b8301c; --on-primary: #fff; --accent: #d9a441; --soft: #f1e3dc; --explain-bg: #f6ece6; --trick-bg: #fff7e6; --ok: #2f7d4f; --ok-bg: #e4f2e8; --bad-bg: #fbe3de; --warn-bg: #fbeed2; --warn-text: #92400e; --font: "Archivo", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; --font-head: Georgia, "Times New Roman", serif; }
@media (prefers-color-scheme: dark) { :root { --bg: #1b1512; --card: #241c18; --text: #f3e9e3; --muted: #b8a39a; --border: #3a2d27; --primary: #e0634b; --on-primary: #fff; --accent: #e2b35a; --soft: #33261f; --explain-bg: #2c221d; --trick-bg: #33291a; --ok: #5cb57e; --ok-bg: #1f3327; --bad-bg: #3a2320; --warn-bg: #3a301c; --warn-text: #f0c674; } }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; font-family: var(--font); background: var(--bg); color: var(--text); line-height: 1.55; }
a { color: var(--primary); }
h1 { font-family: var(--font-head); font-size: 1.55rem; line-height: 1.25; margin: .4rem 0 .5rem; }
h2 { font-family: var(--font-head); font-size: 1.2rem; margin: 1.6rem 0 .5rem; }
h3 { font-size: 1.05rem; margin: 1rem 0 .3rem; }
p { margin: .5rem 0; }
.wrap { max-width: 820px; margin: 0 auto; padding: 8px 16px 24px; }
.top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 6px 16px; border-bottom: 1px solid var(--border); }
.top a { display: inline-flex; align-items: center; min-height: 44px; text-decoration: none; }
.brand { gap: 8px; color: var(--text); font-weight: 700; }
.logo { background: var(--primary); color: var(--on-primary); width: 32px; height: 32px; border-radius: 8px; display: inline-grid; place-items: center; font-family: var(--font-head); font-weight: 800; }
.by { font-size: .7rem; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); font-weight: 600; }
.open { margin-left: auto; font-weight: 600; }
.crumbs ol { list-style: none; padding: 0; margin: 4px 0; display: flex; flex-wrap: wrap; font-size: .88rem; color: var(--muted); }
.crumbs li + li::before { content: "›"; padding: 0 6px; }
.crumbs a { color: var(--muted); display: inline-block; padding: 10px 0; }
.meta { color: var(--muted); }
.muted { color: var(--muted); font-size: .92rem; }
.links a, .chips a { display: inline-block; padding: 10px 2px; }
.chips a { padding: 10px 12px; margin: 0 4px 4px 0; border: 1px solid var(--border); border-radius: 999px; text-decoration: none; background: var(--card); }
.btn { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 10px 22px; border-radius: 999px; background: var(--primary); color: var(--on-primary); font-weight: 700; font-size: 1.05rem; text-decoration: none; }
.notes, .q { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 12px 16px; margin: 10px 0; overflow-x: auto; }
.notes h3 { color: var(--primary); font-family: var(--font-head); }
.notes ul, .concepts { padding-left: 1.2rem; }
.notes li, .concepts li { margin: .3rem 0; }
.notes table { border-collapse: collapse; font-size: .9rem; display: block; overflow-x: auto; max-width: 100%; }
.notes td, .notes th { border: 1px solid var(--border); padding: 4px 8px; text-align: left; white-space: nowrap; }
.qmeta { font-size: .85rem; color: var(--muted); margin: 0 0 6px; }
.qmeta a { display: inline-block; padding: 8px 0; }
.qtext { font-size: 1.05rem; white-space: pre-line; }
.match-wrap { overflow-x: auto; } .match { width: 100%; border-collapse: collapse; margin: .6rem 0; font-size: .95rem; } .match th { text-align: left; padding: 5px 8px; border-bottom: 2px solid var(--border, #ddd); } .match td { padding: 5px 8px; vertical-align: top; border-bottom: 1px solid var(--border, #ddd); } .match td.mk { white-space: nowrap; font-weight: 600; width: 1%; padding-right: 2px; }
.qfig { margin: .6rem 0; } .qfig img { display: block; max-width: 100%; height: auto; background: #fff; border: 1px solid var(--border, #ddd); border-radius: 8px; padding: 4px; } .qfig figcaption { font-size: .8rem; opacity: .75; }
.opts { padding-left: 1.8rem; margin: .5rem 0; }
.opts li { margin: .3rem 0; padding-left: .2rem; }
details { margin-top: 8px; }
summary { cursor: pointer; font-weight: 600; color: var(--primary); min-height: 44px; display: flex; align-items: center; }
.ans { padding: 10px 12px; background: var(--explain-bg); border-left: 4px solid var(--accent); border-radius: 8px; }
.trick { background: var(--trick-bg); border-left: 3px solid var(--accent); border-radius: 6px; padding: 6px 10px; }
.warn { background: var(--warn-bg); color: var(--warn-text); border-radius: 6px; padding: 6px 10px; }
.pill { display: inline-block; font-size: .75rem; padding: 1px 8px; border-radius: 999px; background: var(--soft); color: var(--primary); font-weight: 600; }
.pill.easy { background: var(--ok-bg); color: var(--ok); } .pill.medium, .pill.warn { background: var(--warn-bg); color: var(--warn-text); } .pill.hard { background: var(--bad-bg); color: var(--primary); }
.list { list-style: none; padding: 0; margin: 0; }
.list a { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; min-height: 48px; align-items: center; padding: 10px 14px; margin: 6px 0; background: var(--card); border: 1px solid var(--border); border-radius: 12px; text-decoration: none; color: var(--text); font-weight: 600; }
.list a .muted { font-weight: 400; }
.pager { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin: 24px 0 8px; }
.pager a { display: inline-flex; align-items: center; min-height: 44px; padding: 8px 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--card); text-decoration: none; max-width: 48%; }
.foot { border-top: 1px solid var(--border); font-size: .9rem; color: var(--muted); }
.foot a { display: inline-block; padding: 10px 0; }
.katex-display { overflow-x: auto; overflow-y: hidden; }
`);

// Sitemap
out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}
</urlset>
`);

// ---------- sanity + write ----------
// Template bugs show up as "undefined", "NaN" or "[object Object]". Data strings that legitimately contain those
// words (e.g. "the function is undefined at x = 2") are removed before the test.
const BAD = /\bundefined\b|\[object Object\]|\bNaN\b/;
const legit = new Set();
const walk = (v) => { if (typeof v === 'string') { if (BAD.test(v)) { legit.add(v); legit.add(esc(v)); } } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
for (const s of SUBJECTS) { walk(chapters[s.id]); }
walk(papers.map((p) => p.data));
for (const [f, html] of out) {
  let h = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  for (const s of legit) h = h.split(s).join('');
  if (BAD.test(h)) fail(`${f} contains "undefined", "NaN" or "[object Object]" near: ${h.slice(Math.max(0, h.search(BAD) - 80), h.search(BAD) + 40)}`);
}

const check = process.argv.includes('--check');
let bytes = 0; const stale = [];
for (const [f, content] of [...out].sort(([a], [b]) => a.localeCompare(b))) {
  bytes += Buffer.byteLength(content);
  const abs = join(ROOT, f);
  const same = existsSync(abs) && readFileSync(abs, 'utf8') === content;
  if (check) { if (!same) stale.push(f); continue; }
  if (!same) { mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, content); }
}
const pagesN = [...out.keys()].filter((f) => f.endsWith('.html')).length;
if (check) {
  if (stale.length) fail(`${stale.length} file(s) out of date, run node tools/build-pages.mjs: ${stale.slice(0, 5).join(', ')}${stale.length > 5 ? ' …' : ''}`);
  console.log(`build-pages --check: ${pagesN} pages + pages.css + sitemap.xml up to date (${(bytes / 1024).toFixed(0)} KB)`);
} else {
  console.log(`build-pages: ${pagesN} pages + pages.css + sitemap.xml (${sitemap.length} URLs), ${(bytes / 1024).toFixed(0)} KB total`);
}
