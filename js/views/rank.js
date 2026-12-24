import { rankData, stream } from '../data.js';
import { store } from '../store.js';
import { el, esc } from '../ui.js';

// Which merit list: KEA makes separate lists, each from 50% 2nd PUC marks + 50% KCET marks in that course's subjects.
const LISTS = {
  eng: { name: 'Engineering', low: 'engineering', subs: 'Physics + Chemistry + Maths', short: 'PCM', board: 300, cet: 180, n: 3 },
  pcb: { name: 'Vet · BNYS · Pharm', low: 'veterinary, BNYS and B.Pharm', subs: 'Physics + Chemistry + Biology', short: 'PCB', board: 300, cet: 180, n: 3 },
  farm: { name: 'Agriculture', low: 'agriculture and farm science', subs: 'Physics + Chemistry + Maths + Biology', short: 'PCMB', board: 400, cet: 240, n: 4 }
};

export default async function rank(_parts, query = {}) {
  const data = await rankData();
  const st = store.get();
  const lastMock = st.tests.find((t) => t.cfg?.weighted);
  const which = LISTS[query.list] ? query.list : stream() === 'pcb' ? 'pcb' : 'eng';
  const L = LISTS[which]; const eng = which === 'eng';
  const node = el(`<div>
    <h1>Rank calculator</h1>
    <div class="tabs">${Object.entries(LISTS).map(([k, v]) => `<a href="#/rank?list=${k}" class="${k === which ? 'active' : ''}" style="text-decoration:none">${v.name}</a>`).join('')}</div>
    <div class="card">
      <p class="muted">The KCET ${esc(L.low)} merit list uses <b>50% of your 2nd PUC ${L.short} percentage + 50% of your KCET ${L.short} percentage</b>. Board marks count as much as the entrance test.${eng ? ' This estimate is approximate. Use it to set targets, not to predict seats.' : ''}${which === 'pcb' ? ' B.Pharm uses PCM or PCB, whichever is better for you.' : ''}</p>
      <div class="stack">
        <label class="field">2nd PUC marks in ${L.subs} (out of ${L.board}) <input type="number" id="board" min="0" max="${L.board}" placeholder="e.g. ${Math.round(L.board * 0.85)}"></label>
        <label class="field">KCET marks in ${L.short} (out of ${L.cet}) <input type="number" id="cet" min="0" max="${L.cet}" placeholder="e.g. ${Math.round(L.cet * 0.66)}" value="${lastMock ? Math.round(lastMock.correct * L.n) : ''}"></label>
        ${lastMock ? `<div class="muted">Prefilled from your last full mock (${lastMock.correct}/60, scaled to ${L.n} subjects).</div>` : ''}
        <button class="btn block" id="calc">${eng ? 'Estimate my rank' : 'Work out my merit score'}</button>
      </div>
      <div id="res" style="margin-top:12px"></div>
    </div>
    ${eng ? `<div class="card">
      <h3 style="margin-top:0">Target a college</h3>
      <p class="muted">Approximate General Merit closing ranks for CSE from recent rounds. Other branches close at higher ranks. Verify on the KEA cutoff PDF.</p>
      <table class="table"><thead><tr><th>College</th><th>CSE rank ≈</th><th>Needs</th></tr></thead><tbody id="colleges">${data.colleges.map((c) => `<tr><td>${esc(c.name)}</td><td>${c.cse.toLocaleString('en-IN')}</td><td class="need" data-r="${c.cse}">-</td></tr>`).join('')}</tbody></table>
    </div>
    <p class="muted">${esc(data.note)}</p>` : `<div class="card"><h3 style="margin-top:0">Why there is no rank number here</h3><p class="muted" style="margin:0">We only have reliable closing ranks for engineering. For ${esc(L.low)}, this page gives your merit score, which is what KEA ranks you on. Compare it with last year's cut-offs in the KEA information bulletin, and check the bulletin for the exact rule for your course and category.</p></div>`}
  </div>`);
  const bandFor = (score) => data.bands.find((b) => score >= b.min);
  const scoreForRank = (r) => { const b = [...data.bands].reverse().find((x) => x.rank <= r) || data.bands[0]; return b.min; };
  node.querySelector('#calc').addEventListener('click', () => {
    const board = +node.querySelector('#board').value, cet = +node.querySelector('#cet').value;
    if (!board || !cet) return alert('Enter both marks');
    if (board > L.board || cet > L.cet) return alert(`Board marks are out of ${L.board} and KCET marks out of ${L.cet}`);
    const bp = 100 * board / L.board, cp = 100 * cet / L.cet, comp = 0.5 * bp + 0.5 * cp;
    const perMark = 50 / L.cet, perBoard = 50 / L.board;
    const head = `<div>Board ${bp.toFixed(1)}% · CET ${cp.toFixed(1)}% → <b>merit score ${comp.toFixed(1)}%</b></div>`;
    const tip = `<div class="muted">Every extra 6 marks in KCET lifts your merit score by about ${(6 * perMark).toFixed(1)}%. Every extra 10 board marks in ${L.short} lifts it by about ${(10 * perBoard).toFixed(1)}%. Do not neglect the board exam.</div>`;
    if (!eng) { node.querySelector('#res').innerHTML = `<div class="explain">${head}<div class="score-big" style="font-size:1.8rem">${comp.toFixed(1)} out of 100</div>${tip}</div>`; return; }
    const band = bandFor(comp);
    node.querySelector('#res').innerHTML = `<div class="explain">${head}<div class="score-big" style="font-size:1.8rem">Rank ≈ ${band.rank.toLocaleString('en-IN')} or better</div>${tip}</div>`;
    node.querySelectorAll('.need').forEach((td) => {
      const need = scoreForRank(+td.dataset.r);
      const cetNeeded = Math.ceil(((2 * need - bp) / 100) * 180);
      td.innerHTML = cetNeeded <= cet ? '<span class="pill ok">on track</span>' : cetNeeded > 180 ? '<span class="pill bad">raise board marks</span>' : `<span class="pill warn">${cetNeeded}/180 in CET</span>`;
    });
  });
  return node;
}
