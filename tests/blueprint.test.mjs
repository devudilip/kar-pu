// Board paper blueprint (data/board/blueprint/<subject>.json) stays in step with the syllabus and the model paper pattern.
import fs from 'node:fs'; import assert from 'node:assert/strict'; import test from 'node:test';
const root = new URL('../', import.meta.url).pathname; const read = (p) => JSON.parse(fs.readFileSync(root + p, 'utf8'));
const syl = read('data/syllabus.json');
for (const s of ['physics', 'chemistry', 'maths', 'biology']) {
  const bp = read(`data/board/blueprint/${s}.json`); const paper = read(`data/board/papers/${s}.json`);
  const slugs = new Set(syl[s].filter((c) => c.puc === 2).map((c) => c.slug));
  test(`${s}: every question of the model paper is listed once, in a 2nd PUC chapter`, () => {
    assert.deepEqual(bp.official.map((q) => q.n), Array.from({ length: paper.papers[0].questions }, (_, i) => i + 1));
    for (const q of bp.official) { assert.ok(slugs.has(q.chapter), `Q${q.n} ${q.chapter}`); assert.ok(q.topic.length > 5 && !/[\u2013\u2014]/.test(q.topic)); assert.equal((q.topic.match(/\$/g) || []).length % 2, 0); }
  });
  test(`${s}: parts and marks match the pattern of our model papers`, () => {
    let n = 0;
    for (const p of paper.papers[0].parts) for (const sec of p.sections) for (let k = 0; k < sec.items.length; k++) { const q = bp.official[n++]; assert.equal(q.marks, sec.each, `Q${q.n} marks`); assert.equal(q.part[0], p.part[0], `Q${q.n} part`); }
  });
  test(`${s}: chapter marks in the model paper equal the board's official blueprint`, () => {
    const mine = {}; for (const q of bp.official) for (const ch of [q.chapter, q.alt ? q.alt.split(':')[0].trim() : null]) if (ch) { assert.ok(slugs.has(ch), ch); mine[ch] = (mine[ch] || 0) + q.marks; }
    assert.deepEqual(Object.keys(bp.marks).sort(), [...slugs].sort());
    for (const slug of slugs) assert.equal(mine[slug] || 0, bp.marks[slug], slug);
  });
  test(`${s}: topic lists belong to real chapters and are short`, () => {
    for (const [slug, by] of Object.entries(bp.topics)) { assert.ok(slugs.has(slug), slug); for (const list of Object.values(by)) { assert.ok(list.length && list.length <= 6); for (const t of list) assert.equal((t.match(/\$/g) || []).length % 2, 0, t); } }
  });
}
