// "Match List I with List II" questions are typed as one line of text. This reads the two lists out of that
// text so the app can show them side by side, the way the printed KCET paper does.
// matchLists(text) returns { intro, heads: [h1, h2], left: [[marker, text]], right: [...], tail } or null.
// It is strict on purpose: if the text does not fit the pattern exactly, it returns null and the app shows
// the question as plain text, unchanged. Nothing is ever dropped: intro + lists + tail hold all the words.
const FAMILIES = [['A', 'B', 'C', 'D', 'E', 'F'], ['a', 'b', 'c', 'd', 'e', 'f'], ['P', 'Q', 'R', 'S', 'T', 'U'], ['p', 'q', 'r', 's', 't', 'u'],
  ['1', '2', '3', '4', '5', '6'], ['m', 'n', 'o', 'p', 'q', 'r'], ['i', 'ii', 'iii', 'iv', 'v', 'vi'], ['I', 'II', 'III', 'IV', 'V', 'VI']];
const HEAD = /(List|Column)\s*[-\u2013]?\s*(II|I|2|1|B|A)\b([ \t]*\((?![A-Za-z]{1,3}\)|\d\))[^)]*\))?\s*[:.]?\s*/g;
const FIRST = /^(\(?)([A-Za-z]{1,3}|\d)([.)])\s+/; // "(a) ", "a) ", "a. ", "1. "
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Reads "1. x, 2. y, 3. z" (any of the marker styles) from the start of body. Returns { items, rest } or null.
function readItems(body) {
  const m = FIRST.exec(body); if (!m) return null;
  const [, open, first, close] = m;
  if (open && close !== ')') return null;
  const fam = FAMILIES.find((f) => f[0] === first); if (!fam) return null;
  const mark = (k) => new RegExp(`(^|[\\s,;.])${esc(open + fam[k] + close)}\\s+`, 'g');
  const cuts = [{ at: 0, len: m[0].length }];
  for (let k = 1; k < fam.length; k++) {
    const re = mark(k); re.lastIndex = cuts[k - 1].at + cuts[k - 1].len;
    const hit = re.exec(body); if (!hit) break;
    cuts.push({ at: hit.index + hit[1].length, len: hit[0].length - hit[1].length });
  }
  if (cuts.length < 2) return null;
  const items = cuts.map((c, k) => [open + fam[k] + close, body.slice(c.at + c.len, k + 1 < cuts.length ? cuts[k + 1].at : body.length)]);
  return { items, lastStart: cuts[cuts.length - 1].at + cuts[cuts.length - 1].len };
}
const tidy = (s) => s.trim().replace(/[,;]$/, '').trim();

// Other ways the same kind of question is typed. Only tried when the text says "match".
const LABEL = /(^|[.:;?\n]\s*)([A-Z][A-Za-z ]{0,28}?)\s*:\s*/g;
function looseLists(text) {
  if (!/\bmatch/i.test(text)) return null;
  // (1) two lists under their own short headings: "Hormone: a) ..; b) ..  Site of production: i) ..; ii) .."
  const hs = []; LABEL.lastIndex = 0; let h;
  while ((h = LABEL.exec(text))) { const at = h.index + h[1].length, end = h.index + h[0].length; if (readItems(text.slice(end))) hs.push({ at, end, label: h[2].trim() }); LABEL.lastIndex = h.index + Math.max(1, h[1].length); }
  if (hs.length === 2) return { h1: hs[0], h2: hs[1] };
  return null;
}
// (2) one pair on each line: "a. Phenol   i. 16"
function rowLists(text) {
  if (!/\bmatch/i.test(text)) return null;
  const lines = text.split('\n'); const first = lines.findIndex((l) => /^\(?[A-Za-z1]{1,3}[.)]\s+\S.*\s{2,}\(?[A-Za-z1]{1,3}[.)]\s+\S/.test(l.trim())); if (first < 1) return null;
  const left = [], right = [];
  for (const l of lines.slice(first)) { const m = /^(\(?[A-Za-z0-9]{1,3}[.)])\s+(\S.*?)\s{2,}(\(?[A-Za-z0-9]{1,3}[.)])\s+(\S.*)$/.exec(l.trim()); if (!m) return null; left.push([m[1], m[2].trim()]); right.push([m[3], m[4].trim()]); }
  return left.length >= 2 ? { intro: lines.slice(0, first).join('\n').trim(), heads: ['', ''], left, right, tail: '', glue: '' } : null;
}
// (3) "Match the following: I. x, II. y, III. z with i. p, ii. q, iii. r. Codes:"
function withLists(text) {
  const m = /^(.*?\bmatch[^:]*:)\s*/is.exec(text); if (!m) return null;
  const body = text.slice(m[0].length), a = readItems(body); if (!a) return null;
  const w = /\s+with\s+/.exec(body.slice(a.lastStart)); if (!w) return null;
  const cut = a.lastStart + w.index; const b = readItems(body.slice(cut + w[0].length)); if (!b) return null;
  const left = readItems(body.slice(0, cut)); if (!left) return null;
  return finish(m[1], ['', ''], left.items, b.items, 'with');
}
function finish(intro, heads, leftItems, rightItems, glue = '') {
  // The last item of the second list runs to the end of the text; cut off a closing instruction if there is one.
  const lastB = rightItems[rightItems.length - 1]; let tail = '';
  const cut = /\n|[.;:]\s+(?=(?:Choose|Select|Codes?|Which|The correct|Find|Pick|Identify|Mark)\b)/.exec(lastB[1]);
  if (cut) { tail = lastB[1].slice(cut.index).replace(/^[.;:\s]+/, '').trim(); lastB[1] = lastB[1].slice(0, cut.index); }
  const left = leftItems.map(([k, v]) => [k, tidy(v)]), right = rightItems.map(([k, v]) => [k, tidy(v)]);
  right[right.length - 1][1] = right[right.length - 1][1].replace(/\.$/, '').trim();
  left[left.length - 1][1] = left[left.length - 1][1].replace(/\.$/, '').trim();
  if ([...left, ...right].some(([, v]) => !v || v.length > 400)) return null;
  return { intro: intro.trim(), heads, left, right, tail, glue };
}

export function matchLists(text) {
  if (typeof text !== 'string' || !text) return null;
  if (!/(List|Column)\s*[-\u2013]?\s*(I|1|A)\b/.test(text) || !standardLists(text)) {
    const l = looseLists(text);
    if (l) { const a = readItems(text.slice(l.h1.end, l.h2.at)), b = readItems(text.slice(l.h2.end)); if (a && b) return finish(text.slice(0, l.h1.at), [l.h1.label, l.h2.label], a.items, b.items); }
    return rowLists(text) || withLists(text);
  }
  return standardLists(text);
}
function standardLists(text) {
  if (!/(List|Column)/.test(text)) return null;
  const heads = []; HEAD.lastIndex = 0; let h;
  while ((h = HEAD.exec(text))) heads.push({ at: h.index, end: h.index + h[0].length, kind: h[1], second: /^(II|2|B)$/.test(h[2]), label: text.slice(h.index, h.index + h[0].length).trim().replace(/[:.]$/, '').trim() });
  // The real headings are the ones followed straight away by the first item of a list.
  const real = heads.filter((x) => readItems(text.slice(x.end)));
  const h2 = real.filter((x) => x.second).pop(); if (!h2) return null;
  const h1 = real.filter((x) => !x.second && x.end <= h2.at).pop(); if (!h1) return null;
  const a = readItems(text.slice(h1.end, h2.at)), b = readItems(text.slice(h2.end)); if (!a || !b) return null;
  return finish(text.slice(0, h1.at), [h1.label, h2.label], a.items, b.items);
}

// The question as HTML: the two lists side by side when the text is a matching question, else the text as it is.
export function matchHtml(text) {
  const m = matchLists(text); if (!m) return null;
  const rows = Math.max(m.left.length, m.right.length);
  const cell = (it) => (it ? `<td class="mk">${it[0]}</td><td>${it[1]}</td>` : '<td></td><td></td>');
  return `${m.intro ? `<div>${m.intro}</div>` : ''}<div class="match-wrap"><table class="match">${m.heads[0] || m.heads[1] ? `<thead><tr><th colspan="2">${m.heads[0]}</th><th colspan="2">${m.heads[1]}</th></tr></thead>` : ''}<tbody>${Array.from({ length: rows }, (_, i) => `<tr>${cell(m.left[i])}${cell(m.right[i])}</tr>`).join('')}</tbody></table></div>${m.tail ? `<div>${m.tail}</div>` : ''}`;
}
