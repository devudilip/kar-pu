// Run: node tests/pages.test.mjs — the public pages under kcet/ and sitemap.xml must match the data they are built from.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const out = execFileSync('node', [fileURLToPath(new URL('../tools/build-pages.mjs', import.meta.url)), '--check'], { encoding: 'utf8' });
console.log(out.trim());
console.log('1 tests passed');
