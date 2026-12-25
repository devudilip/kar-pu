// Run: node tests/match.test.mjs   Tests js/match.js, which lays out "Match List I with List II" questions side by side.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { matchLists, matchHtml } = await import('../js/match.js');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
let passed = 0; const t = (name, fn) => { fn(); passed++; console.log('ok  ', name); };

t('one-line question: lists, headings and closing line are separated', () => {
  const m = matchLists('Match the content of List I with List II: List I: 1. Polyembryony, 2. Perisperm, 3. False fruit, 4. Parthenocarpy. List II: p. Black pepper, q. Banana, r. Lemon, s. Apple. Choose the correct option from the following:');
  assert.equal(m.intro, 'Match the content of List I with List II:');
  assert.deepEqual(m.heads, ['List I', 'List II']);
  assert.deepEqual(m.left, [['1.', 'Polyembryony'], ['2.', 'Perisperm'], ['3.', 'False fruit'], ['4.', 'Parthenocarpy']]);
  assert.deepEqual(m.right, [['p.', 'Black pepper'], ['q.', 'Banana'], ['r.', 'Lemon'], ['s.', 'Apple']]);
  assert.equal(m.tail, 'Choose the correct option from the following:');
});
t('one item per line, titles in brackets, lists of different length', () => {
  const m = matchLists('Match.\nList-I\n(a) Torque\n(b) Capacitance\nList-II\n(i) $[ML^2T^{-2}]$\n(ii) $[M^{-1}L^{-2}T^4A^2]$\n(iii) Zero\nCodes:');
  assert.deepEqual(m.left.map((x) => x[0]), ['(a)', '(b)']); assert.equal(m.right.length, 3); assert.equal(m.right[2][1], 'Zero'); assert.equal(m.tail, 'Codes:');
  const k = matchLists('Match: Column I (Method): A. Chemical, B. IUDs. Column II (Examples): p. Jelly, q. Copper T, t. Calendar.');
  assert.deepEqual(k.heads, ['Column I (Method)', 'Column II (Examples)']);
  assert.equal(k.right.length, 2, 'stops when the markers stop running in order'); assert.match(k.right[1][1], /Copper T/);
});
t('other ways of typing a matching question', () => {
  const a = matchLists('Match the hormone with its site of production:\n\nHormone: a) hCG; b) Relaxin\n\nSite of production: i) Ovary; ii) Placenta');
  assert.deepEqual(a.heads, ['Hormone', 'Site of production']); assert.deepEqual(a.right, [['i)', 'Ovary'], ['ii)', 'Placenta']]);
  const b = matchLists('Match the following acids with their pKa values:\na. Phenol   i. 16\nb. Ethanol   ii. 10');
  assert.deepEqual(b.left, [['a.', 'Phenol'], ['b.', 'Ethanol']]); assert.deepEqual(b.right, [['i.', '16'], ['ii.', '10']]);
  const c = matchLists('Match the following: I. Zn$^{2+}$, II. Cu$^{2+}$ with i. d$^8$ configuration, ii. Colourless. Codes:');
  assert.deepEqual(c.left.map((x) => x[1]), ['Zn$^{2+}$', 'Cu$^{2+}$']); assert.equal(c.right[1][1], 'Colourless'); assert.equal(c.tail, 'Codes:');
  assert.equal(matchLists('Statement I: 1. this is true, 2. that is true. Statement II: a. one, b. two. Which is correct?'), null, 'needs the word match');
});
t('other questions are left alone', () => {
  for (const s of ['Which of the following is correctly matched?', 'In Column I of the periodic table, which element is largest?', 'List I: 1. only one item. List II: p. one', '', null]) assert.equal(matchLists(s), null);
  assert.equal(matchHtml('What is 2 + 2?'), null);
});
t('every matching question in the data keeps all its words', () => {
  const norm = (s) => [...s.replace(/[\s,;.:]/g, '')].sort().join(''); let seen = 0, laid = 0; // same letters, whatever the order
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!/^(raw|fig)$/.test(f)) walk(p); continue; } if (!f.endsWith('.json')) continue;
    let j; try { j = JSON.parse(readFileSync(p, 'utf8')); } catch { continue; }
    for (const q of Array.isArray(j.questions) ? j.questions : []) { if (typeof q.q !== 'string') continue; seen++; const m = matchLists(q.q); if (!m) continue; laid++;
      const back = norm(m.intro + m.heads[0] + m.left.map((i) => i.join('')).join('') + m.heads[1] + m.right.map((i) => i.join('')).join('') + m.tail + (m.glue || ''));
      assert.equal(back, norm(q.q), `${p} ${q.id || q.n}: words lost`);
      assert.ok(m.left.length >= 2 && m.right.length >= 2, `${p} ${q.id || q.n}`);
      const opts = (q.options || []).join(' '); for (const [k] of m.left) { const bare = k.replace(/[().]/g, ''); assert.ok(new RegExp(`(^|[^A-Za-z0-9])${bare}([^A-Za-z0-9]|$)`).test(opts), `${p} ${q.id || q.n}: marker ${k} is not used in the options`); } } } };
  for (const d of ['data/pyq', 'data/questions', 'data/pools']) walk(ROOT + d);
  assert.ok(laid >= 85, `only ${laid} matching questions laid out`); console.log(`     ${laid} of ${seen} questions are laid out side by side`);
});
console.log(`\n${passed} passed`);
