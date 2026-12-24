#!/usr/bin/env node
// Finds text in data/ that will not display as written:
//  1. "<" directly before a letter (for example $0<x<1$): the browser reads it as an HTML tag and hides what follows.
//     Write \lt inside $...$, or &lt; in plain text.
//  2. A LaTeX command outside $...$ (for example 3 \times 10^6): it is shown as raw code.
//  3. An odd number of $ in one text: the formula never closes.
import fs from 'node:fs'; import path from 'node:path';
const root = new URL('../', import.meta.url).pathname;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (['raw', 'fig'].includes(e.name) ? [] : walk(path.join(d, e.name))) : e.name.endsWith('.json') ? [path.join(d, e.name)] : []);
const TAG = /<\/?[a-z][a-z0-9]*(\s[^<>]*)?\/?>/gi; // a real, complete HTML tag such as <i>, </sub>, <br>, <table class="x">
let found = 0;
const report = (f, p, what, v, at) => { found++; console.log(`${path.relative(root, f)} ${p}: ${what}: "${v.slice(Math.max(0, at - 25), at + 30).replace(/\n/g, ' ')}"`); };
for (const f of walk(root + 'data')) {
  let data; try { data = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log('PARSE ERROR', f, e.message); found++; continue; }
  const visit = (v, p) => {
    if (typeof v === 'string') {
      const noTags = v.replace(TAG, (m) => ' '.repeat(m.length));
      const lt = noTags.search(/<[A-Za-z/!]/); if (lt >= 0) report(f, p, '"<" before a letter', v, lt);
      const outside = v.replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, (m) => ' '.repeat(m.length));
      const cmd = outside.search(/\\[A-Za-z]{2,}/); if (cmd >= 0) report(f, p, 'LaTeX outside $...$', v, cmd);
      if ((v.match(/\$/g) || []).length % 2) report(f, p, 'odd number of $', v, v.lastIndexOf('$'));
    } else if (Array.isArray(v)) v.forEach((x, i) => visit(x, `${p}[${i}]`));
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) visit(v[k], `${p}.${k}`);
  };
  visit(data, '');
}
console.log(`\n${found} display problems found`);
process.exit(found ? 1 : 0);
