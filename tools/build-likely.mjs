#!/usr/bin/env node
// Builds data/likely/<subject>.json (the "Most likely questions" page) from research/prediction/predict-<year>-<subject>.json.
// Run after `node tools/predict-backtest.mjs --predict <year>`. Usage: node tools/build-likely.mjs [year]
import fs from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const year = +(process.argv[2] || 2027);
const syl = JSON.parse(fs.readFileSync(root + 'data/syllabus.json', 'utf8'));
fs.mkdirSync(root + 'data/likely', { recursive: true });
// Share of the real paper matched in backtests by the top 60 / 120 / 200 entries (tools/predict-backtest.mjs).
// Biology is grouped by topic, not by narrow question type: the same topic returns, usually with a different fact asked.
const COVERAGE = { default: { 60: 26, 120: 50, 200: 78 }, biology: { 60: 32, 120: 60, 200: 80 } };
for (const s of ['physics', 'chemistry', 'maths', 'biology']) {
  const p = JSON.parse(fs.readFileSync(`${root}research/prediction/predict-${year}-${s}.json`, 'utf8'));
  const slug = Object.fromEntries(syl[s].map((c) => [c.title, c.slug]));
  const chapters = {};
  for (const x of p.practiceList) {
    if (x.chapter.startsWith('Old syllabus')) continue;
    const ch = (chapters[x.chapter] ||= { title: x.chapter, slug: slug[x.chapter] || null, expected: Math.round(((p.chapterQuota[x.chapter] || 0) * 60) / p.method.list), items: [] });
    const [y, , n] = x.sample.split('-');
    ch.items.push({ id: x.template, name: x.name, desc: x.desc, p: x.probability, asked: x.timesAsked, last: x.lastAsked, sample: { file: `${y}-${s}.json`, n: +n } });
  }
  const list = Object.values(chapters).sort((a, b) => b.expected - a.expected || b.items.length - a.items.length);
  const total = list.reduce((a, c) => a + c.items.length, 0);
  fs.writeFileSync(`${root}data/likely/${s}.json`, JSON.stringify({ subject: s, basedOn: `${Object.keys(p.chapterQuota).length ? 18 : 0} KCET papers 2009-${year - 1}`, total, coverage: COVERAGE[s] || COVERAGE.default, ...(s === 'biology' ? { topics: true } : {}), chapters: list }));
  console.log(s, list.length, 'chapters', total, 'question types');
}
