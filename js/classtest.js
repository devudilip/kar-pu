// Class test links: a lecturer makes one link, and every student who opens it gets the same questions.
// There is no server. The link itself says which questions, so nothing is stored anywhere.
// Pure helpers, tested in tests/classtest.test.mjs.
//
//   #/class?k=c&c=physics/current-electricity&q=12.45.3&m=25   chosen practice questions of one chapter
//   #/class?k=p&c=physics/current-electricity&n=20&m=27        the latest n past KCET questions of one chapter
//   #/class?k=y&p=2025-physics&m=80                            one full past paper
export const PFX = { physics: 'phy', chemistry: 'che', maths: 'mat', biology: 'bio' };
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const int = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };

// A short code for a test, so a lecturer can see that every result is from the same test.
export function testCode(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(-4); }

// The part of the link after "#/class?". spec: { k, subject, slug, nums, n, paper, minutes }
export function encodeTest(spec) {
  const m = `&m=${spec.minutes}`;
  if (spec.k === 'c') return `k=c&c=${spec.subject}/${spec.slug}&q=${spec.nums.join('.')}${m}`;
  if (spec.k === 'p') return `k=p&c=${spec.subject}/${spec.slug}&n=${spec.n}${m}`;
  if (spec.k === 'y') return `k=y&p=${spec.paper}${m}`;
  throw new Error('unknown kind');
}
// Reads a link's query. Returns the same spec plus { code, canon }, or null if anything in it is not as expected.
// Nothing from the link is ever shown as text or run: only subjects, chapter names, paper names and numbers pass.
export function decodeTest(query) {
  if (!query || typeof query !== 'object') return null;
  const minutes = int(query.m, 1, 240); if (!minutes) return null;
  let spec = null;
  if (query.k === 'c' || query.k === 'p') {
    const [subject, slug, extra] = String(query.c || '').split('/');
    if (extra !== undefined || !PFX[subject] || !SLUG.test(slug || '')) return null;
    if (query.k === 'c') {
      const nums = String(query.q || '').split('.').map((x) => int(x, 1, 999));
      if (!nums.length || nums.length > 60 || nums.includes(null) || new Set(nums).size !== nums.length) return null;
      spec = { k: 'c', subject, slug, nums, minutes };
    } else {
      const n = int(query.n, 1, 200); if (!n) return null;
      spec = { k: 'p', subject, slug, n, minutes };
    }
  } else if (query.k === 'y') {
    const m = /^(20\d\d)-(physics|chemistry|maths|biology)$/.exec(String(query.p || '')); if (!m) return null;
    spec = { k: 'y', paper: m[0], year: +m[1], subject: m[2], minutes };
  } else return null;
  const canon = encodeTest(spec);
  return { ...spec, canon, code: testCode(canon) };
}
// Question ids for a chapter test: 12 -> "phy-current-electricity-012"
export const questionIds = (spec) => spec.nums.map((n) => `${PFX[spec.subject]}-${spec.slug}-${String(n).padStart(3, '0')}`);
// What the exam view needs to run the test.
export function examConfig(spec, title) {
  const base = { title: `Class test: ${title}`, minutes: spec.minutes, cls: spec.code };
  if (spec.k === 'c') return { ...base, ids: questionIds(spec) };
  if (spec.k === 'p') return { ...base, pyqChapter: { subject: spec.subject, slug: spec.slug }, count: spec.n };
  return { ...base, pyq: `${spec.paper}.json` };
}
// Picks `count` question numbers out of the ids a chapter really has. rand is injectable for tests.
export function pickNumbers(ids, count, rand = Math.random) {
  const nums = ids.map((id) => +(/-(\d{3})$/.exec(id) || [])[1]).filter((n) => n > 0);
  for (let i = nums.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [nums[i], nums[j]] = [nums[j], nums[i]]; }
  return nums.slice(0, count);
}
// The line a student sends back to the lecturer.
export function resultLine(name, t) {
  const mm = Math.floor(t.timeTaken / 60), ss = String(t.timeTaken % 60).padStart(2, '0');
  return `${(name || '').trim() || 'My result'}: ${t.correct} out of ${t.total} in "${t.title}" (test code ${t.cfg.cls}). Time ${mm}:${ss}. Wrong ${t.wrong}, skipped ${t.skipped}.`;
}
