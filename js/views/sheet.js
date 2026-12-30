import { SUBJECTS, chapter, flashcards, syllabus } from '../data.js';
import { el, esc, math } from '../ui.js';

// #/sheet/<subject>/<slug>      one chapter: a formula sheet that prints on one A4 page
// #/sheet/<subject>?puc=1|2     every chapter of the subject (one page each), to print as a booklet
//
// On screen the sheet reads like a normal page. For printing, each chapter is laid out for A4 and its text
// size is chosen so the whole chapter fits one page (see fit()). The print layout is written once, in
// COMPACT below, and used both for measuring on screen and inside @media print.

const PAGE_W = 190, PAGE_H = 277;   // A4 (210 x 297 mm) minus a 10 mm margin on every side
const MAX_PT = 10, MIN_PT = 6.5;    // text is never printed smaller than 6.5 pt; a longer chapter takes two pages

// S is replaced by the selector of one chapter sheet. Every size is in em, so --fs scales the whole page.
const COMPACT = `
S { font-size: var(--fs, 9pt); line-height: 1.27; color: #000; }
S .sheet-header { border-bottom: 1.5px solid #000; padding-bottom: .3em; margin-bottom: .45em; }
S .sheet-header h1 { font-size: 1.75em; margin: 0 0 .2em; line-height: 1.1; }
S .sheet-meta { gap: .5em; }
S .pill { font-size: .8em; padding: .05em .6em; }
S .sheet-notes { font-size: 1em; column-count: 2; column-gap: 1.8em; }
S .sheet-notes h3 { font-size: 1.08em; margin: .55em 0 .15em; break-after: avoid; }
S .sheet-notes h3:first-child { margin-top: 0; }
S .sheet-notes ul, S .sheet-notes ol { padding-left: 1.15em; margin: .1em 0; }
S .sheet-notes li { margin: .08em 0; }
S .sheet-notes p { margin: .2em 0; }
S .sheet-notes table { font-size: .93em; margin: .3em 0; }
S .sheet-notes td, S .sheet-notes th { padding: .1em .4em; }
S h2 { font-size: 1.12em; margin: .6em 0 .2em; border-top: 1px solid #999; padding-top: .35em; }
S .sheet-must { column-count: 2; column-gap: 1.8em; }
S .sheet-must div { font-size: 1em; margin: .1em 0 .22em; break-inside: avoid; }
S .sheet-footer { font-size: .8em; margin-top: .6em; text-align: center; }
S .katex { font-size: 1em; }
S .katex-display { margin: .25em 0; }
`;

let cssReady = false;
function ensureCss() {
  if (!document.head.querySelector('link[href="css/sheet.css"]')) {
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'css/sheet.css'; document.head.appendChild(link);
  }
  if (cssReady) return; cssReady = true;
  const st = document.createElement('style');
  st.textContent = `${COMPACT.replace(/\bS\b/g, '.sheet-measure .sheet-one')}
.sheet-measure { position: absolute; left: -9999px; top: 0; width: ${PAGE_W}mm; visibility: hidden; }
@media print {
  @page { size: A4; margin: 10mm; }
  ${COMPACT.replace(/\bS\b/g, '.sheet-one')}
  .sheet-one { break-after: page; page-break-after: always; }
  .sheet-one:last-of-type { break-after: auto; page-break-after: auto; }
}`;
  document.head.appendChild(st);
}

function sheetHtml(subject, c, ch, cards) {
  const s = SUBJECTS.find((x) => x.id === subject);
  const perYear = ch.pyqAvg ?? c?.weight ?? ch.weight ?? null;
  return `<section class="sheet-one" data-slug="${esc(c?.slug || '')}">
    <div class="sheet-header">
      <h1>${esc(ch.title || c?.title || '')}</h1>
      <div class="row sheet-meta muted">
        <span class="pill">${s ? esc(s.name) : esc(subject)}</span>
        <span class="pill">${(ch.puc ?? c?.puc) === 1 ? '1st' : '2nd'} PUC</span>
        ${perYear ? `<span class="pill">KCET asks about ${perYear} question${perYear == 1 ? '' : 's'} a year</span>` : ''}
      </div>
    </div>
    <div class="sheet-notes">${ch.notes || '<p class="muted">Notes for this chapter are not written yet.</p>'}</div>
    ${cards.length ? `<h2>Must remember</h2><div class="sheet-must">${cards.map((k) => `<div><b>${k.f}</b> ${k.b}</div>`).join('')}</div>` : ''}
    <div class="sheet-footer muted">KCET Prep · pu.sirigannada.in · free practice</div>
  </section>`;
}

// Chooses, for each chapter sheet, the largest text size at which it fits one A4 page, and stores it in --fs.
// Returns how many of the sheets still need a second page at the smallest size.
export function fit(node) {
  const box = document.createElement('div'); box.className = 'sheet-measure'; document.body.appendChild(box);
  const ruler = document.createElement('div'); ruler.style.height = `${PAGE_H}mm`; box.appendChild(ruler);
  const pageH = ruler.getBoundingClientRect().height - 4; ruler.remove(); // 4 px to spare
  let over = 0;
  node.querySelectorAll('.sheet-one').forEach((sec) => {
    const copy = sec.cloneNode(true); box.appendChild(copy);
    const fits = (pt) => { copy.style.setProperty('--fs', pt + 'pt'); return copy.getBoundingClientRect().height <= pageH; };
    let pt = MIN_PT;
    if (fits(MAX_PT)) pt = MAX_PT;
    else if (fits(MIN_PT)) { let lo = MIN_PT, hi = MAX_PT; while (hi - lo > 0.2) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } pt = Math.floor(lo * 10) / 10; }
    else over++;
    sec.style.setProperty('--fs', pt + 'pt'); sec.dataset.pt = pt; sec.dataset.pages = fits(pt) ? 1 : 2;
    copy.remove();
  });
  box.remove();
  return over;
}

export default async function sheet([subject, slug], query = {}) {
  ensureCss();
  const s = SUBJECTS.find((x) => x.id === subject);
  if (!s) throw new Error('Unknown subject');
  const [syl, fc] = await Promise.all([syllabus(), flashcards(subject)]);
  const all = syl[subject] || [];
  const puc = +query.puc === 1 ? 1 : 2;
  const list = slug ? all.filter((c) => c.slug === slug) : all.filter((c) => c.puc === puc && c.count);
  if (slug && !list.length) list.push({ slug });
  const chapters = await Promise.all(list.map((c) => chapter(subject, c.slug).then((ch) => ({ c, ch }), () => null)));
  const pages = chapters.filter(Boolean).map(({ c, ch }) => sheetHtml(subject, c, ch, fc.chapters?.find((x) => x.slug === c.slug)?.cards || []));
  const many = !slug;

  const node = el(`<div class="sheet-page">
    <div class="no-print sheet-toolbar">
      ${many ? `<div class="breadcrumb" style="flex-basis:100%"><a href="#/subject/${subject}">${esc(s.name)}</a> › Formula sheets</div>
        <h1 style="flex-basis:100%;margin:0">${esc(s.name)} formula sheets</h1>
        <div class="row" style="flex-basis:100%;gap:6px"><a class="btn small ${puc === 1 ? '' : 'secondary'}" href="#/sheet/${subject}?puc=1">1st PUC</a><a class="btn small ${puc === 2 ? '' : 'secondary'}" href="#/sheet/${subject}?puc=2">2nd PUC</a></div>` : ''}
      <button class="btn" id="printBtn">🖨️ ${many ? `Print all ${pages.length} sheets` : 'Print / Save as PDF'}</button>
      ${many ? '' : `<a class="btn secondary" href="#/chapter/${subject}/${slug}">← Back to chapter</a><a class="btn secondary" href="#/sheet/${subject}?puc=${list[0]?.puc === 1 ? 1 : 2}">All ${esc(s.name)} sheets</a>`}
      <span class="muted sheet-tip" id="fitNote">One A4 page for each chapter. On a phone choose Print → Save as PDF, then share it on WhatsApp.</span>
    </div>
    ${pages.join('\n') || '<p class="muted">No chapters here yet.</p>'}
  </div>`);

  math(node);
  const refit = () => {
    const over = fit(node); const n = node.querySelectorAll('.sheet-one').length;
    node.querySelector('#fitNote').textContent = `${over ? `${n - over} of ${n} chapters print on one A4 page; ${over} long chapter${over > 1 ? 's take' : ' takes'} two.` : n > 1 ? `${n} chapters, one A4 page each.` : 'Prints on one A4 page.'} On a phone choose Print → Save as PDF, then share it on WhatsApp.`;
  };
  // Measure once the formulas and fonts are drawn, and again just before printing.
  const soon = () => { try { math(node); refit(); } catch (e) { console.warn('sheet fit', e); } };
  setTimeout(() => (document.fonts?.ready || Promise.resolve()).then(soon), 0);
  window.addEventListener('beforeprint', () => { if (document.body.contains(node)) soon(); });
  node.querySelector('#printBtn').addEventListener('click', () => { soon(); window.print(); });
  return node;
}
