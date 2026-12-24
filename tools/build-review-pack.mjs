#!/usr/bin/env node
// Builds a printable review pack for a subject lecturer: a sample of practice questions with answers and
// explanations, and board model answers, each with boxes to mark it right or wrong.
// Usage: node tools/build-review-pack.mjs [subject=biology] [--full] [--chapters slug,slug,...] [--out file.html]
// The default is a 30-minute sample: 8 questions and 4 board answers from each of the 4 highest-weight chapters.
// --full puts every question and board answer of the chosen chapters in the pack. Output goes to local/ (not in git).
import fs from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const args = process.argv.slice(2); const flag = (n) => args.includes('--' + n); const opt = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : null; };
const subject = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--chapters' && args[args.indexOf(a) - 1] !== '--out') || 'biology';
const full = flag('full');
const syl = JSON.parse(fs.readFileSync(root + 'data/syllabus.json', 'utf8'))[subject];
if (!syl) { console.log('unknown subject', subject); process.exit(2); }
const pick = opt('chapters') ? opt('chapters').split(',') : [...syl].sort((a, b) => (b.weight || 0) - (a.weight || 0) || (b.puc || 0) - (a.puc || 0)).slice(0, 4).map((c) => c.slug);
const LET = ['A', 'B', 'C', 'D'];
const spread = (list, n) => (list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)])); // evenly through the chapter, so easy and hard are both sampled
let items = 0;
const box = '<span class="box"></span>';
const sections = pick.map((slug) => {
  const ch = syl.find((c) => c.slug === slug); if (!ch) { console.log('unknown chapter', slug); process.exit(2); }
  const d = JSON.parse(fs.readFileSync(`${root}data/questions/${subject}/${ch.file || slug + '.json'}`, 'utf8'));
  const bp = `${root}data/board/${subject}/${slug}.json`; const board = fs.existsSync(bp) ? JSON.parse(fs.readFileSync(bp, 'utf8')).questions : [];
  const qs = full ? d.questions : spread(d.questions, 8); const bs = full ? board : spread(board, 4);
  items += qs.length + bs.length;
  return `<section><h2>${ch.title} <span class="small">(${ch.puc === 2 ? '2nd' : '1st'} PUC)</span></h2>
<h3>Practice questions (multiple choice)</h3>
${qs.map((q) => `<div class="item"><div class="id">${q.id} · ${q.difficulty || ''}</div><div class="q">${q.q}</div>
<ol type="A">${q.options.map((o, i) => `<li${i === q.answer ? ' class="ans"' : ''}>${o}</li>`).join('')}</ol>
<div class="exp"><b>Our answer: ${LET[q.answer]}.</b> ${q.explanation || ''}${q.trick ? ` <i>Tip given to students:</i> ${q.trick}` : ''}</div>
<div class="mark">${box} All correct &nbsp; ${box} Answer wrong &nbsp; ${box} Explanation wrong or unclear &nbsp; ${box} Not in syllabus<div class="lines">Correction:</div></div></div>`).join('\n')}
${bs.length ? `<h3>Board exam model answers</h3>
${bs.map((q) => `<div class="item"><div class="id">${q.id} · ${q.marks} mark${q.marks > 1 ? 's' : ''}</div><div class="q">${q.q}</div>
<div class="exp"><b>Our model answer:</b> ${q.answer}</div>
<div class="mark">${box} Would get full marks &nbsp; ${box} Fact wrong &nbsp; ${box} Points missing &nbsp; ${box} Not in syllabus<div class="lines">Correction:</div></div></div>`).join('\n')}` : ''}</section>`;
}).join('\n');
const name = subject[0].toUpperCase() + subject.slice(1);
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>KCET Prep: ${name} review pack</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" onload="renderMathInElement(document.body,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false}],throwOnError:false})"></script>
<style>
body { font: 11.5pt/1.45 Georgia, serif; max-width: 780px; margin: 24px auto; padding: 0 16px; color: #111; }
h1 { font-size: 20pt; margin: 0 0 6px; } h2 { font-size: 15pt; margin: 26px 0 6px; border-bottom: 2px solid #111; padding-bottom: 3px; } h3 { font-size: 12pt; margin: 16px 0 6px; }
.small { font-size: 10pt; font-weight: normal; } .intro { border: 1px solid #999; padding: 10px 14px; border-radius: 6px; }
.item { border-top: 1px solid #bbb; padding: 8px 0 10px; break-inside: avoid; }
.id { font: 8.5pt/1.2 Menlo, monospace; color: #555; } .q { font-weight: 600; margin: 3px 0; white-space: pre-line; }
ol { margin: 4px 0 4px 22px; padding: 0; } li.ans { font-weight: 700; text-decoration: underline; }
.exp { font-size: 10.5pt; background: #f3f3f3; padding: 5px 8px; border-radius: 4px; }
.mark { font-size: 10pt; margin-top: 6px; } .box { display: inline-block; width: 11px; height: 11px; border: 1.3px solid #111; vertical-align: -1px; margin-right: 3px; }
.lines { margin-top: 6px; height: 34px; border-bottom: 1px dotted #777; color: #555; }
@media print { body { margin: 0; max-width: none; } .noprint { display: none; } }
</style></head><body>
<h1>KCET Prep: ${name} review pack</h1>
<div class="intro">
<p><b>Thank you for checking this.</b> KCET Prep (pu.sirigannada.in) is a free practice app for Karnataka PUC students. The ${name} questions and answers below were written with computer help and checked only by computer. Before more students rely on them, we need a ${name} teacher to tell us where they are wrong.</p>
<p><b>What to do:</b> read each item and tick one box. If something is wrong, write the correction on the dotted line. A few words are enough. The code above each item (for example <span class="id">${subject.slice(0, 3)}-evolution-012</span>) tells us which question you mean, so you can also just send a message with the code and the correction.</p>
<p><b>What we most want to know:</b> a wrong answer; a fact that disagrees with the NCERT textbook; a question outside the current Karnataka PUC syllabus; a board answer that would lose marks.</p>
<p class="small">${full ? `Full pack: every question and board answer of ${pick.length} chapter${pick.length > 1 ? 's' : ''}` : `30-minute sample: ${pick.length} chapters, 8 practice questions and up to 4 board answers from each`} · ${items} items · made on ${new Date().toISOString().slice(0, 10)} · the underlined option is the answer the app shows</p>
<p class="noprint small">To print or save as PDF: use your browser's Print command. Formulas need an internet connection the first time this page is opened.</p>
</div>
${sections}
<h2>Overall</h2>
<div class="mark">${box} Safe for students as it is &nbsp; ${box} Safe after the corrections above &nbsp; ${box} Needs a full check before students use it<div class="lines">Reviewer name and college (optional):</div><div class="lines">Anything else we should fix:</div></div>
</body></html>`;
fs.mkdirSync(root + 'local', { recursive: true });
const out = opt('out') || `${root}local/${subject}-review-pack${full ? '-full' : ''}.html`;
fs.writeFileSync(out, html);
console.log(`${out}: ${pick.length} chapters (${pick.join(', ')}), ${items} items, ${Math.round(html.length / 1024)} KB`);
