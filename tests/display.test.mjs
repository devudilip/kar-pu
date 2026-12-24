// Run: node tests/display.test.mjs   Fails if any text in data/ would be hidden or shown as raw code (tools/scan-display.mjs).
import { execFileSync } from 'node:child_process';
const root = new URL('../', import.meta.url).pathname;
try { const out = execFileSync('node', [root + 'tools/scan-display.mjs'], { encoding: 'utf8' }); console.log(out.trim().split('\n').pop()); console.log('\n1 passed'); }
catch (e) { console.log(e.stdout); process.exit(1); }
