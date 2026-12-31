// Links to the board's own files: shape only (the network is not touched in tests).
import assert from 'node:assert/strict'; import test from 'node:test';
globalThis.document = { createElement: () => ({}) }; globalThis.localStorage = { getItem: () => null, setItem() {} };
test('every subject has the board links, all on the board site', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../js/views/board.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('const KSEAB ='), src.indexOf('const WARN ='));
  const officialLinks = new Function(body.replace('export function', 'function') + '; return officialLinks;')();
  for (const s of ['physics', 'chemistry', 'maths', 'biology']) {
    const o = officialLinks(s); assert.equal(o.exams.length, 5); assert.equal(o.model.length, 4);
    for (const u of [...o.exams.flatMap((e) => [e.paper, e.answers]), ...o.model, o.blueprint, o.bank, o.centum, o.corner]) { assert.match(u, /^https:\/\/dpue-exam\.karnataka\.gov\.in\//); assert.ok(!/\s/.test(u), u); }
  }
  assert.equal(officialLinks('kannada'), null);
});
