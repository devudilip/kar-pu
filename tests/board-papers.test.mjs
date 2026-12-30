// Board model papers: built files are current, follow the official pattern, and add up to the full marks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { build, PATTERN } = await import('../tools/build-board-papers.mjs');
let passed = 0; const t = (name, fn) => { fn(); passed++; console.log('ok', name); };
const root = new URL('../', import.meta.url).pathname;
const files = Object.fromEntries(Object.keys(PATTERN).map((s) => [s, JSON.parse(fs.readFileSync(`${root}data/board/papers/${s}.json`, 'utf8'))]));
t('paper files match the question bank (run node tools/build-board-papers.mjs after editing data/board)', () => {
  for (const s of Object.keys(PATTERN)) assert.equal(fs.readFileSync(`${root}data/board/papers/${s}.json`, 'utf8'), JSON.stringify(build(s)) + '\n', s);
});
t('question counts and marks follow the KSEAB 2026-27 model papers', () => {
  const want = { physics: [70, 45], chemistry: [70, 46], maths: [80, 47], biology: [70, 44] };
  for (const [s, d] of Object.entries(files)) { assert.equal(d.papers.length, 3);
    for (const p of d.papers) { const secs = p.parts.flatMap((x) => x.sections);
      assert.equal(secs.reduce((a, x) => a + x.answer * x.each, 0), want[s][0], `${s} paper ${p.n} marks`); assert.equal(d.marks, want[s][0]);
      assert.equal(p.questions, want[s][1], `${s} paper ${p.n} questions`); assert.equal(secs.reduce((a, x) => a + x.items.length, 0), want[s][1]);
      assert.equal(secs[0].kind, 'mcq'); assert.equal(secs[0].items.length, 15); assert.equal(secs[1].kind, 'blank'); assert.equal(secs[1].items.length, 5); } }
});
t('no question is used twice; every 2nd PUC chapter appears in every paper', () => {
  const syl = JSON.parse(fs.readFileSync(root + 'data/syllabus.json', 'utf8'));
  for (const [s, d] of Object.entries(files)) { const seen = new Set();
    for (const p of d.papers) { const ch = new Set();
      for (const q of p.parts.flatMap((x) => x.sections).flatMap((x) => x.items.flatMap((i) => i.or ? [i, i.or] : [i]))) { assert.ok(!seen.has(q.id), `${q.id} twice`); seen.add(q.id); ch.add(q.chapter); assert.ok(q.q && q.answer !== undefined && q.answer !== ''); }
      for (const c of syl[s].filter((x) => x.puc === 2)) assert.ok(ch.has(c.slug), `${s} paper ${p.n} has nothing from ${c.slug}`); } }
});
t('the bracket for the blanks has the five answers and one extra, all different', () => {
  for (const [s, d] of Object.entries(files)) for (const p of d.papers) { const sec = p.parts[0].sections[1];
    assert.equal(sec.words.length, 6); assert.equal(new Set(sec.words.map((w) => w.toLowerCase())).size, 6, `${s} paper ${p.n}: ${sec.words}`);
    for (const q of sec.items) { assert.ok(sec.words.includes(q.answer)); assert.equal((q.q.match(/_{4,}/g) || []).length, 1); } }
});
t('multiple choice answers point at a real option; maths Part E has an "or" for both questions', () => {
  for (const d of Object.values(files)) for (const p of d.papers) for (const q of p.parts[0].sections[0].items) assert.ok(Number.isInteger(q.answer) && q.options[q.answer] !== undefined, q.id);
  for (const p of files.maths.papers) { const e = p.parts.at(-1).sections; assert.deepEqual(e.map((x) => x.each), [6, 4]); for (const x of e) assert.ok(x.items[0].or?.q); }
});
console.log(`\n${passed} passed`);
