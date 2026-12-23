{
const $ = id => document.getElementById(id), H = 8760;
const nf = (v, d = 0) => (Math.abs(v) < .5 * 10 ** -d ? 0 : v).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }), sg = (v, d = 0) => (v >= .5 * 10 ** -d ? '+' : v <= -.5 * 10 ** -d ? '−' : '±') + nf(Math.abs(v), d);
const nb = s => s.replace(/(Mrd\.|Mio\.) (?=€|t\b)/g, '$1\u00a0').replace(/(\d) (?=€|%|GW|Mrd\.|Mio\.|Mt|Punkte)/g, '$1\u00a0');
const NOW = 2026, NOWH = 356 * 24 + 14, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
// Techniken im Spiel. Kosten: Mitte der Spannen der ISE-Studie 2024 in Mrd. € je GW, Leben in Jahren, om = Betrieb je Jahr als Anteil
const T = {
  nuc: { n:'Kernkraft', step:1.4, capex:11, life:45, om:.02, lead:9, c:'--nuc' },
  ccgt:{ n:'Gas, effizient', step:1, capex:1.1, life:30, om:.025, lead:5, c:'--gas' },
  gt:  { n:'Gas, Spitzenlast', step:1, capex:.575, life:30, om:.025, lead:3, c:'--res' },
  bat: { n:'Batteriespeicher', step:1, capex:2, life:15, om:.015, lead:2, c:'--bat' },
  psp: { n:'Pumpspeicher', step:.5, capex:1.56, life:50, om:.015, lead:6, c:'--water' },
  flex:{ n:'Flexible Industrie', step:1, capex:.3, life:15, om:.05, lead:3, c:'--res' },
  on:  { n:'Wind an Land', step:2, capex:1.6, life:25, om:.025, lead:5, c:'--wind' },
  off: { n:'Wind auf See', step:1, capex:2.8, life:25, om:.03, lead:7, c:'--wind' },
  pv:  { n:'Solar', step:5, capex:.8, life:30, om:.017, lead:2, c:'--sun' }
};
// Investitionsgruppen: Anteil am Geld je Technik
const GR = {
  ee:  { n:'Erneuerbare', c:'--wind', w:{ on:.45, pv:.3, off:.25 }, d:'Drückt den Preis, wenn Wind weht oder die Sonne scheint, und spart am meisten CO₂. Hilft kaum in dunklen, windstillen Wochen.' },
  flex:{ n:'Speicher und Flexibilität', c:'--bat', w:{ bat:.75, psp:.15, flex:.1 }, d:'Kauft mittags billig und verkauft abends teuer. Darum sinkt vor allem der Abendpreis, der Durchschnitt oft kaum. Hält nur Stunden durch, keine windstille Woche.' },
  gas: { n:'Gaskraftwerke', c:'--gas', w:{ ccgt:.6, gt:.4 }, d:'Sichere Leistung für knappe Stunden. Der Preis bleibt am Gas und am CO₂-Preis hängen.' },
  nuc: { n:'Kernkraft', c:'--nuc', w:{ nuc:1 }, d:'Läuft fast immer und ohne CO₂, kostet aber je GW rund zehnmal so viel wie Gas.' },
  mix: { n:'Ausgewogener Mix', c:'--ink', w:{}, d:'Zur Hälfte Erneuerbare, je ein Viertel Speicher und Gaskraftwerke.' }
};
for (const [g, s] of [['ee', .5], ['flex', .25], ['gas', .25]]) for (const k in GR[g].w) GR.mix.w[k] = GR[g].w[k] * s;
const CLS = [['pv','Solar','--sun'],['wind','Wind','--wind'],['ren','Wasser, Bio, Müll','--water'],['nuc','Kernkraft','--nuc'],['lig','Braunkohle','--lig'],['coal','Steinkohle','--coal'],['gas','Gas','--gas'],['res','Reserve, Öl, Abschaltung','--res']];
const cls = t => ({ on:'wind', off:'wind', pv:'pv', bio:'ren', hyd:'ren', oth:'ren', ccgt:'gas', gt:'gas', oil:'res', flex:'res' })[t] || t;
const NAME = { nuc:'Ein Kernkraftwerk', lig:'Ein Braunkohlekraftwerk', coal:'Ein Steinkohlekraftwerk', gas:'Ein Gaskraftwerk', res:'Die Reserve', ren:'Wasser, Biomasse und Müll', re:'Wind und Sonne' };
const MIS = [
  { n:'Freies Spiel' },
  { n:'Gasschock 2027', y:2027, gasK:2, bud:50, txt:'Gas kostet 2027 doppelt so viel wie erwartet.', ok:[['Ø unter 195 €', r => r.avg < 195, r => nf(r.avg) + ' €']] },
  { n:'Dunkelflaute 2026', y:2026, bud:4, txt:'Im November und Dezember 2026 fehlten Wind und Sonne.', ok:[['keine Stunde über 450 €', r => r.max < 450, r => 'teuerste ' + nf(r.max) + ' €']] },
  { n:'Klimaziel 2030', y:2030, bud:50, txt:'Weniger CO₂ und trotzdem günstiger Strom.', ok:[['CO₂ unter 50 Mio. t', r => r.co2 < 50, r => nf(r.co2, 1)],['Ø unter 75 €', r => r.avg < 75, r => nf(r.avg, 1) + ' €']] }
];
// --- Zustand
let S = { y: NOW, h: NOWH, play: !still, sp: 1, gasK: 1, co2: 1, demand: 0, wx: 2026, lead: 0, mis: 0, orders: [], path: 'trend', aim: 'billig', amt: 10, tab: 'markt', pane: 'kurve' };
const KEY = 'merit-order-spiel-1';
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.orders) S = { ...S, ...o, play: S.play }; } catch (e) {}
{ const d = window.claude?.hot?.data; if (d && d.S) S = { ...S, ...d.S }; }
window.claude?.hot?.snapshot?.(() => ({ S }));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const T0 = () => { const b = {}; for (const k in T) b[k] = 0; return b; };
const addG = (b, g, e, ok) => { for (const k in GR[g].w) if (!ok || ok(k)) b[k] += e * GR[g].w[k] / T[k].capex; return b; }; // e Mrd. € in eine Gruppe
const builds = (y, all) => { const b = T0(); for (const o of S.orders) { const ok = k => all || !S.lead || o.y + T[k].lead <= y; if (o.g) addG(b, o.g, o.e, ok); else if (ok(o.k)) b[o.k] += T[o.k].step; } return b; };
const sc = y => ({ path: S.path, gasK: S.gasK, co2: S.co2, demand: S.demand, wx: S.wx, build: builds(y) });
const spent = () => S.orders.reduce((s, o) => s + (o.g ? o.e : T[o.k].step * T[o.k].capex), 0);
const touched = () => S.gasK !== 1 || S.co2 !== 1 || S.demand !== 0 || S.orders.length > 0;

// --- Rechnen im Hintergrund
let post, worker, cur = null, ref = null, refs = {}, own = {}, refKey = '', levs = {}, seq = 0;
const slim = r => ({ avg: r.avg, max: r.max, neg: r.neg, hi: r.hi, top: r.top, spread: r.spread, eve: r.eve, co2: r.co2, peak: r.peak, rev: r.rev, cost: r.cost, load: r.load, gen: r.gen, im: r.im, ex: r.ex, mon: [...r.mon], day: r.day });
function job(m, out) { const r = World.run(m.y, m.sc); if (m.full) { r.y = { on: r.y.on, off: r.y.off, pv: r.y.pv, load: r.y.load, inst: r.y.inst, gas: r.y.gas, gasD: r.y.gasD, co2: r.y.co2 }; out({ ...m, r }); } else out({ ...m, r: slim(r) }); }
function got(m) {
  if (m.id !== seq && m.t !== 'fit') return;
  if (m.t === 'cur') { cur = m.r; own[m.y] = slim(m.r); maxGW = 0; document.body.classList.remove('busy'); changed(); }
  if (m.t === 'ref') { ref = m.r; refs[m.y] = m.r; changed(); }
  if (m.t === 'refs') { refs[m.y] = m.r; drawOut(); }
  if (m.t === 'own') { own[m.y] = m.r; drawOut(); }
  if (m.t === 'lev') { levs[m.k] = m.r; if (Object.keys(levs).length === 5) drawLev(); }
  if (m.t === 'plan') planGot(m);
}
let queue = [], busy = false;
function pump() { if (busy || !queue.length) return; busy = true; const m = queue.shift(); if (worker) worker.postMessage(m); else setTimeout(() => { job(m, r => { busy = false; got(r); pump(); }); }, 15); }
function recalc(now) {
  seq++; const id = seq, y = S.y; document.body.classList.add('busy'); own = {}; levs = {};
  const q = [{ id, t:'cur', y, sc: sc(y), full: true }], rk = S.wx + S.path; if (rk !== refKey) { refs = {}; refKey = rk; }
  const plain = { wx: S.wx, path: S.path }; if (refs[y]) ref = refs[y]; else q.push({ id, t:'ref', y, sc: plain });
  for (const g in GR) { const s = sc(y); addG(s.build, g, 10); q.push({ id, t:'lev', k: g, y, sc: s }); }
  for (const v of World.YEARS) if (v !== y) q.push({ id, t:'own', y: v, sc: sc(v) });
  for (const v of World.YEARS) if (v !== y && !refs[v]) q.push({ id, t:'refs', y: v, sc: plain });
  plan = null; planUi();
  queue = q; pump(); save(); ui();
}
let deb; const soon = () => { ui(); clearTimeout(deb); deb = setTimeout(recalc, 120); };

// --- Datum
const DAYS = ['So','Mo','Di','Mi','Do','Fr','Sa'], MON = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const dst = h => h >= 2088 && h < 7128; // Sommerzeit näherungsweise
const date = h => { const d = new Date(Date.UTC(2026, 0, 1) + (h + (dst(h) ? 1 : 0)) * 36e5); return d; }; // Jahreskalender von 2026, Schalttage entfallen
const fmtD = h => { const d = date(h), w = S.y === 2026 ? d.getUTCDay() : (d.getUTCDay() + 6) % 7; return `${S.y > 2026 ? '' : DAYS[w] + ', '}${d.getUTCDate()}. ${MON[d.getUTCMonth()]}`; }, day = d => { const x = date(d * 24 + 12); return `${x.getUTCDate()}. ${MON[x.getUTCMonth()]}`; };

// --- Karte
const my = l => Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)), xy = (lo, la) => [MAPBOX[0] + (lo - 5.866) / 9.176 * (MAPBOX[1] - MAPBOX[0]), MAPBOX[2] + (my(55.058) - my(la)) / (my(55.058) - my(47.27)) * (MAPBOX[3] - MAPBOX[2])];
const SITES = {
  lig: [[6.61,51.04],[6.67,51.0],[14.45,51.83],[14.35,51.53],[14.57,51.42],[12.37,51.18],[11.95,51.4]],
  coal:[[7.33,51.63],[6.72,51.53],[8.3,49.01],[8.5,49.44],[8.13,53.57],[7.48,51.62],[12.13,54.14],[9.2,49.1],[13.24,52.54]],
  gas: [[11.58,48.77],[7.31,52.48],[6.85,50.86],[6.96,50.99],[6.73,51.22],[13.53,52.55],[13.35,52.49],[12.39,51.34],[8.24,50.03],[11.55,48.11],[13.71,51.05],[7.97,51.68],[7.19,51.55],[9.95,53.52],[9.73,52.39],[8.62,50.08],[6.8,51.45],[11.03,49.42]],
  hyd: [[11.02,50.5],[8.0,47.65],[12.8,48.2],[10.8,47.9],[9.4,51.2],[13.6,48.5]],
  on:  [[8.9,54.6],[9.3,54.3],[9.7,54.1],[7.6,53.5],[8.4,53.4],[9.1,53.4],[10.4,53.0],[11.6,53.6],[12.6,53.7],[13.6,53.5],[13.8,53.0],[12.2,52.9],[11.6,52.3],[12.0,51.9],[13.4,51.9],[8.8,51.6],[8.3,52.4],[7.4,49.9],[9.9,50.8],[10.6,51.2],[9.9,49.5],[7.0,50.4]],
  off: [[6.3,54.05],[6.8,54.2],[6.5,54.4],[7.5,54.4],[7.75,54.55],[13.9,54.85],[14.05,54.75]],
  pv:  [[12.6,48.9],[12.2,48.5],[11.4,48.5],[10.7,48.3],[11.0,49.1],[10.4,49.3],[11.8,49.4],[12.9,48.5],[9.7,48.4],[8.9,48.3],[9.0,48.9],[13.9,52.2],[13.0,51.7],[12.8,52.3],[14.1,51.6],[11.9,51.7],[12.9,51.2],[11.9,53.3],[13.2,53.7],[8.0,49.6],[7.7,48.3],[9.5,50.1],[11.0,50.9],[8.6,52.1],[9.5,52.6]],
  nuc: [[12.29,48.61],[9.34,53.85],[7.32,52.47],[9.41,52.03],[9.18,49.04],[8.44,49.25],[10.4,48.51],[10.18,49.98],[10.41,53.41]],
  bat: [[12.1,51.9],[8.6,51.9],[10.0,49.8],[9.4,53.7],[11.7,48.9],[7.1,51.4],[13.2,52.3],[8.8,48.7],[10.9,52.2],[12.4,53.9],[8.0,50.5],[10.7,50.6]]
};
const icon = { wind: c => `<g class="rot"><circle r="13" fill="transparent"/>${[0,120,240].map(a => `<path d="M0 0 L-2.2 -4 L0 -13 L2 -4z" fill="${c}" transform="rotate(${a})"/>`).join('')}</g><circle r="2" fill="${c}"/>`,
  pv: c => `<path d="M-9 6 L-5 -6 H11 L7 6z" fill="${c}"/><path d="M-7 0H9M-1.7 6 L2.3 -6" stroke="var(--land)" stroke-width="1.4"/>`,
  nuc: c => `<path d="M-9 13 C-4 3 -5 -3 -7 -12 H7 C5 -3 4 3 9 13z" fill="${c}"/><path d="M-6 -12H6" stroke="var(--bg)" stroke-width="2"/>`,
  lig: c => `<path d="M-13 11V-3H-6V-13H-1V-3H4V-13H9V-3H13V11z" fill="${c}"/>`, coal: c => `<path d="M-10 9V-2H-3V-12H3V-2H10V9z" fill="${c}"/>`,
  gas: c => `<path d="M0 -12C7 -4 9 0 8 4A8 8 0 0 1 -8 4C-8 0 -4 -2 0 -12z" fill="${c}"/>`, gt: c => `<path d="M0 -12C7 -4 9 0 8 4A8 8 0 0 1 -8 4C-8 0 -4 -2 0 -12z" fill="none" stroke="${c}" stroke-width="4"/>`,
  hyd: c => `<path d="M-9 -7H9L4 8H-4z" fill="${c}"/>`, bat: c => `<path d="M-7 -9H-3V-12H3V-9H7V12H-7z" fill="${c}"/><path d="M-4 3H4M0 -1V7" stroke="var(--bg)" stroke-width="2.4"/>` };
const icOf = { on:'wind', off:'wind', pv:'pv', nuc:'nuc', lig:'lig', coal:'coal', gas:'gas', gt:'gt', hyd:'hyd', bat:'bat', ccgt:'gas', psp:'hyd' }, colOf = { on:'--wind', off:'--wind', pv:'--sun', nuc:'--nuc', lig:'--lig', coal:'--coal', gas:'--gas', gt:'--res', hyd:'--water', bat:'--bat', ccgt:'--gas', psp:'--water' };
let shown = '';
function drawMap() {
  const b = builds(S.y), key = JSON.stringify([b, S.path, S.y > 2026 ? S.y : 0]); if (key === shown) return; const first = !shown; shown = key;
  let s = Object.entries(MAP).map(([k, d]) => `<path class="st" d="${d}"/>`).join('');
  const put = (k, [lo, la], z, isNew, j = 0) => { const [x, y] = xy(lo, la); return `<g transform="translate(${(x + j).toFixed(1)} ${(y + j).toFixed(1)}) scale(${z})"><g class="m-${k}${isNew && !first ? ' pop' : ''}">${isNew ? `<circle r="19" fill="var(--bg)" stroke="var(${colOf[k]})" stroke-width="3"/>` : ''}${icon[icOf[k]](`var(${colOf[k]})`)}</g></g>`; };
  const P = World.PATHS[S.path], i = S.y - 2027, keep = (k, a) => i < 0 ? a : a.slice(0, Math.max(1, Math.round(a.length * P[k][i])));
  for (const k of ['pv','on','off','hyd','gas']) for (const p of SITES[k]) s += put(k, p, k === 'gas' ? .95 : 1.15);
  for (const k of ['coal','lig']) for (const p of keep(k, SITES[k])) s += put(k, p, 1.15);
  // Neubau: Symbole mit hellem Kreis
  const neu = { nuc: [SITES.nuc, 1], ccgt: [SITES.gas, 2], gt: [SITES.gas.slice(5), 2], bat: [SITES.bat, 1], psp: [SITES.hyd, 1], on: [SITES.on, 4], off: [SITES.off, 1], pv: [SITES.pv, 5] };
  for (const k in neu) { const n = Math.min(neu[k][0].length, Math.ceil(b[k] / T[k].step / (neu[k][1] > 1 ? Math.max(1, neu[k][1] / T[k].step) : 1))); for (let q = 0; q < n; q++) s += put(k, neu[k][0][q], 1.05, true, k === 'gt' ? 12 : k === 'ccgt' ? -10 : 0); }
  const L = xy(6.2, 54.72); s += `<text x="${L[0] - 6}" y="${L[1]}">Nordsee</text>`;
  $('map').setAttribute('viewBox', '-10 -8 640 808'); $('map').innerHTML = s;
}
let lastMap = '';
function lightMap(m, h) {
  const c = cur.y.inst, r = (a, b) => Math.min(1, a / Math.max(.1, b)), o = { pv: r(cur.y.pv[h], c.pv * .55), on: r(cur.y.on[h], c.on * .6), off: r(cur.y.off[h], c.off * .7), lig: r(m.lig, c.lig * .85), coal: r(m.coal, c.coal * .5), gas: r(m.gas, c.gas * .55), ccgt: r(m.gas, c.gas * .55), gt: r(m.gas - c.gas * .35, c.gas * .2), nuc: 1, bat: r(Math.abs(cur.stor[h]), 6 + c.bat * .6), hyd: .8 };
  const s = $('map').style, k2 = Object.keys(o).map(k => Math.round(o[k] * 12)).join(); if (k2 === lastMap) return; lastMap = k2;
  let t = ''; for (const k in o) t += `.m-${k}{opacity:${(.3 + .7 * Math.max(0, o[k])).toFixed(2)}}`; for (const k of ['on','off']) t += `.m-${k} .rot{--t:${[14,8,5,3.2,2.2][Math.min(4, o[k] * 5 | 0)]}s;animation-play-state:${o[k] < .03 || !S.play ? 'paused' : 'running'}}`;
  $('mapcss').textContent = t;
}
document.head.append(Object.assign(document.createElement('style'), { id: 'mapcss' }));

// --- Stunde auswerten
function mix(h) { const p = cur.price[h], B = cur.BL[h / 24 | 0], m = { nuc:0, lig:0, coal:0, gas:0, ren:0, res:0 }; let need = cur.y.load[h] + cur.stor[h] - cur.imps[h] - cur.y.on[h] - cur.y.off[h] - cur.y.pv[h]; for (const [t, gw] of B) { if (need <= 0) break; const v = Math.min(gw, need); m[cls(t)] += v; need -= v; } return m; }
let vmax = 300, maxGW = 0, hit = [];
function drawStack(h) {
  const c = $('stack'); if (!c.clientWidth) return; const w = c.clientWidth, hh = c.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (c.width !== w * dpr || c.height !== hh * dpr) { c.width = w * dpr; c.height = hh * dpr; }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hh);
  const B = cur.BL[h / 24 | 0], p = cur.price[h], y = cur.y, { ink, mut, line, bg } = INK;
  if (!maxGW) { let a = 0; for (let i = 0; i < H; i += 3) a = Math.max(a, y.on[i] + y.off[i] + y.pv[i]); maxGW = Math.ceil((a + cur.BL[0].reduce((s, b) => s + b[1], 0) * .82) / 20) * 20; }
  const want = Math.max(220, Math.min(1500, p * 1.25), B.filter(b => cls(b[0]) === 'gas').reduce((m, b) => Math.max(m, b[2]), 0) * .75); vmax += (want - vmax) * (S.play ? .18 : 1);
  const L = 46, R = 8, Tt = 26, Bo = 30, X = v => L + v / maxGW * (w - L - R), Y = v => hh - Bo - Math.max(-6, Math.min(vmax * 1.02, v)) / vmax * (hh - Tt - Bo);
  g.font = '14px Barlow,sans-serif'; g.fillStyle = mut; g.strokeStyle = line; g.lineWidth = 1; g.textAlign = 'right';
  const st = vmax > 900 ? 300 : vmax > 450 ? 150 : vmax > 280 ? 100 : 50; for (let v = 0; v <= vmax; v += st) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(w - R, Y(v)); g.stroke(); g.fillText(v, L - 7, Y(v) + 5); }
  g.textAlign = 'center'; for (let v = 0; v <= maxGW; v += maxGW > 200 ? 50 : 25) g.fillText(v + (v ? '' : ' GW'), Math.max(L + 14, X(v)), hh - 9);
  g.textAlign = 'left'; g.fillText('Gebot in €/MWh', 4, 14);
  hit = []; let x = 0, bx = 0; const list = [['pv', y.pv[h], 0], ['on', y.on[h] + y.off[h], 0], ...B], spans = {};
  for (const [t, gw, bid] of list) { const k = cls(t), a = X(x), b = X(x + gw), on = bid <= p + .5, yy = Math.min(Y(Math.max(bid, 0)), hh - Bo - 7); g.globalAlpha = on ? 1 : .3; g.fillStyle = COL[k]; if (a < w - R) g.fillRect(a, yy, Math.max(.6, Math.min(b, w - R) - a - (b - a > 4 ? 1 : 0)), hh - Bo - yy); hit.push([a, b, k, gw, bid, on]); x += gw; if (on) bx = x; (spans[k] ??= [a, b, yy])[1] = b; spans[k][2] = Math.min(spans[k][2], yy); }
  g.globalAlpha = 1; const px = X(bx), py = Y(Math.max(p, 0));
  g.strokeStyle = ink; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(L, py); g.lineTo(px, py); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(px, Tt - 4); g.lineTo(px, hh - Bo); g.stroke();
  g.fillStyle = ink; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); g.strokeStyle = bg; g.stroke();
  g.font = '600 15px Barlow,sans-serif'; const lab = (s, lx, ly, al) => { g.textAlign = al; g.lineWidth = 4; g.strokeStyle = bg; g.strokeText(s, lx, ly); g.fillStyle = ink; g.fillText(s, lx, ly); };
  lab(nf(p) + ' €', Math.max(L + 6, Math.min(px - 70, L + 6)), Math.max(Tt + 14, py - 8), 'left'); lab('Nachfrage', px > w - 90 ? px - 6 : px + 6, 14, px > w - 90 ? 'right' : 'left');
}
// light-dark() muss für das Canvas zu einer echten Farbe aufgelöst werden
const COL = {}, INK = {}, probe = document.createElement('i'); probe.style.display = 'none'; document.body.append(probe); let theme = '';
const resolve = n => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };
function themeCheck() { const t = getComputedStyle(document.body).backgroundColor; if (t === theme) return; theme = t; for (const [k, , v] of CLS) COL[k] = resolve(v); for (const v of ['ink','mut','line','bg']) INK[v] = resolve('--' + v); }
function tick() {
  if (!cur) return; themeCheck(); const h = Math.min(H - 1, S.h | 0), p = cur.price[h], m = mix(h), x = cur.imps[h];
  $('clock').textContent = `${fmtD(h)} ${S.y}, ${String(date(h).getUTCHours()).padStart(2, '0')} Uhr`;
  const n = World.base[2026].n; $('phase').textContent = S.y < 2026 || (S.y === 2026 && h < n) ? (touched() ? 'Was wäre gewesen, wenn' : `echter Preis: ${nf(World.base[S.y].price[h])} €`) : 'Prognose';
  $('price').textContent = nf(p) + ' €'; 
  let last = 're'; if (p >= 0) for (const [t, , bid] of cur.BL[h / 24 | 0]) if (bid <= p + .5) last = cls(t);
  $('setter').innerHTML = p < 0 ? `<b>Zu viel Strom.</b> Wind und Sonne liefern ${nf(cur.y.on[h] + cur.y.off[h] + cur.y.pv[h])} GW, der Preis wird negativ.` : `<b>${NAME[last]}</b> ${last === 'ren' || last === 're' ? 'setzen' : 'setzt'} den Preis. Verbrauch gerade: ${nf(cur.y.load[h], 1)} GW.`;
  $('flow').innerHTML = `${x >= 0 ? 'Import' : 'Export'} ${nf(Math.abs(x), 1)} GW<br>Speicher ${cur.stor[h] > .1 ? 'laden' : cur.stor[h] < -.1 ? 'liefern' : 'ruhen'}${Math.abs(cur.stor[h]) > .1 ? ' ' + nf(Math.abs(cur.stor[h]), 1) + ' GW' : ''}`;
  const val = { pv: cur.y.pv[h], wind: cur.y.on[h] + cur.y.off[h], ...m }; for (const [k] of CLS) $('k-' + k).textContent = nf(val[k], 1);
  $('scrub').value = h; lightMap(m, h); drawStack(h); cursor(h);
}
// --- Diagramme
const nice = v => { const s = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map(k => k * s).find(k => k >= v); };
const vis = id => $(id).clientWidth > 0;
function frame(el, lo, hi, L = 44, R = 10, T0 = 14, B = 28) { const w = el.clientWidth, h = el.clientHeight; el.setAttribute('viewBox', `0 0 ${w} ${h}`); const st = nice((hi - lo) / 5), y0 = Math.floor(lo / st) * st, y1 = Math.ceil(hi / st) * st, Y = v => h - B - (v - y0) / (y1 - y0) * (h - T0 - B); let s = ''; for (let v = y0; v <= y1 + 1e-6; v += st) s += `<line class="g" x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 7}" y="${Y(v) + 5}" text-anchor="end">${nf(v)}</text>`; return { w, h, L, R, B, T0, Y, s }; }
const path = (a, X, Y) => 'M' + [...a].map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('L');
const realDay = y => { const b = World.base[y]; if (!b) return null; const n = b.n / 24 | 0, o = []; for (let d = 0; d < n; d++) { let s = 0; for (let i = 0; i < 24; i++) s += b.price[d * 24 + i]; o.push(s / 24); } return o; };
let yf = null;
function drawYear() {
  if (!cur || !vis('year')) return; const real = realDay(S.y), t = touched(), arr = [cur.day, ...(ref ? [ref.day] : []), ...(real ? [real] : [])]; let hi = 0, lo = 0; for (const a of arr) for (const v of a) { if (v > hi) hi = v; if (v < lo) lo = v; }
  const f = frame($('year'), lo, hi), X = d => f.L + d / 364 * (f.w - f.L - f.R); let s = f.s; Model.MD.reduce((a, n, m) => { s += `<text x="${X(a + n / 2)}" y="${f.h - 8}" text-anchor="middle">${f.w < 560 ? MON[m][0] : MON[m]}</text>`; return a + n; }, 0);
  if (real && !t) s += `<path d="${path(real, X, f.Y)}" fill="none" stroke="var(--mut)" stroke-width="2"/>`; if (t && ref) s += `<path d="${path(ref.day, X, f.Y)}" fill="none" stroke="var(--mut)" stroke-width="2"/>`;
  s += `<path d="${path(cur.day, X, f.Y)}" fill="none" stroke="var(--me)" stroke-width="2" stroke-linejoin="round"/><line id="cur" y1="${f.T0}" y2="${f.h - f.B}" stroke="var(--ink)" stroke-width="1.5"/>`; $('year').innerHTML = s; yf = { X, f, real, t }; cursor(S.h | 0);
  $('yearh').textContent = `Strompreis ${S.y}, Tagesmittel in €/MWh`; $('leg1').innerHTML = `<span><i class="l" style="background:var(--me)"></i>${t ? 'dein Szenario' : 'Modell'}</span>` + (t ? '<span><i class="l" style="background:var(--mut)"></i>ohne Eingriffe</span>' : real ? '<span><i class="l" style="background:var(--mut)"></i>echter Börsenpreis</span>' : '');
}
const cursor = h => { const l = $('cur'); if (l && yf) { const x = yf.X(h / 24); l.setAttribute('x1', x); l.setAttribute('x2', x); } };
function drawFacts() {
  const r = cur, b = ref || cur, re = r.gen.on + r.gen.off + r.gen.pv + r.gen.bio + r.gen.hyd; const d = (k, u, n, dg = 0) => touched() ? ` (${sg(r[k] - b[k], dg)})` : '';
  $('facts').innerHTML = [[nf(r.max) + ' €', 'teuerste Stunde' + d('max')], [nf(r.eve) + ' €', 'Abendpreis, 18 bis 22 Uhr' + d('eve')], [nf(r.spread) + ' €', 'Abstand billigste zu teuerste Stunde am Tag' + d('spread')], [nf(r.neg), 'Stunden mit negativem Preis' + d('neg')], [nf(r.top), 'Stunden über 500 €' + d('top')], [nf(r.co2) + ' Mio. t', 'CO₂ der Kraftwerke' + d('co2')], [nf(re / r.load * 100) + ' %', 'Erneuerbare am Verbrauch'], [sg(r.im - r.ex) + ' TWh', r.im >= r.ex ? 'Import überwiegt' : 'Export überwiegt'], [nf(r.cost) + ' Mrd. €', 'Stromeinkauf an der Börse' + d('cost')]].map(([a, t]) => `<div><strong>${a}</strong><span>${t}</span></div>`).join('');
}
const RY = { 2025: 0, 2026: 0 }, FUT = { 2027: 144.33, 2028: 100.36, 2029: 86.14 }, RANGE = [[2030, 54, 120, 'Prognos 2024', -9], [2030, 65, 101, 'Agora / Aurora 2025', 9]];
let of = null;
function drawOut() {
  drawPath(); if (!vis('out')) return;
  const Ys = World.YEARS, has = v => own[v] && refs[v]; let hi = 150; for (const v of Ys) hi = Math.max(hi, own[v]?.avg || 0, refs[v]?.avg || 0);
  const f = frame($('out'), 0, hi, 44, 14), X = v => f.L + 22 + (v - 2025) / 10 * (f.w - f.L - f.R - 44); let s = f.s; const t = touched();
  s += `<rect x="${X(S.y) - 18}" y="${f.T0}" width="36" height="${f.h - f.T0 - f.B}" fill="var(--ink)" opacity=".08"/>`;
  for (const v of Ys) s += `<text class="${v === S.y ? 'sel' : ''}" x="${X(v)}" y="${f.h - 8}" text-anchor="middle">${f.w < 620 ? '’' + (v - 2000) : v}</text>`;
  for (const [v, a, b, , o] of RANGE) s += `<line x1="${X(v) + o}" x2="${X(v) + o}" y1="${f.Y(a)}" y2="${f.Y(b)}" stroke="var(--water)" stroke-width="7" stroke-linecap="round" opacity="${o < 0 ? .45 : .85}"/>`;
  const ln = (o, c) => { const a = Ys.filter(v => o[v]); if (a.length > 1) s += `<path d="M${a.map(v => X(v) + ' ' + f.Y(o[v].avg)).join('L')}" fill="none" stroke="${c}" stroke-width="2.5"/>` + a.map(v => `<circle cx="${X(v)}" cy="${f.Y(o[v].avg)}" r="4.5" fill="${c}" stroke="var(--alt)" stroke-width="2"/>`).join(''); };
  if (t) ln(refs, 'var(--mut)'); ln(own, 'var(--me)');
  for (const v in RY) s += `<rect x="${X(+v) - 6}" y="${f.Y(RY[v]) - 6}" width="12" height="12" fill="none" stroke="var(--ink)" stroke-width="2.5"/>`; for (const v in FUT) s += `<path d="M${X(+v)} ${f.Y(FUT[v]) - 8}l8 8-8 8-8-8z" fill="none" stroke="var(--wind)" stroke-width="2.5"/>`;
  $('out').innerHTML = s; of = { X, f };
  $('leg2').innerHTML = `<span><i class="l" style="background:var(--me)"></i>${t ? 'dein Szenario' : 'Modell'}</span>${t ? '<span><i class="l" style="background:var(--mut)"></i>ohne Eingriffe</span>' : ''}<span><i style="border:2.5px solid var(--ink);border-radius:0"></i>echt</span><span><i style="border:2.5px solid var(--wind);border-radius:0;transform:rotate(45deg) scale(.85)"></i>Terminmarkt</span><span><i class="d" style="background:var(--water)"></i>Studien 2030</span>`;
}
const ann = k => { const t = T[k], z = .06; return t.capex * (z / (1 - Math.pow(1 + z, -t.life)) + t.om); }; // Mrd. € je GW und Jahr
// Wirkung von e Mrd. € in Gruppe g: a vorher, b nachher
function effect(g, e, a, b) { let cost = 0, sub = 0; for (const k in GR[g].w) { const gw = e * GR[g].w[k] / T[k].capex, c = gw * ann(k); cost += c; sub += Math.max(0, c - gw * b.rev[k]); } return { d: a.avg - b.avg, co: a.co2 - b.co2, peak: a.peak - b.peak, eve: a.eve - b.eve, spr: a.spread - b.spread, cost, sub, net: a.cost - b.cost - sub }; }
const AIM = { billig: { n:'Günstig', t:'günstigen Strom' }, klima: { n:'Klima', t:'weniger CO₂' }, spitze: { n:'Spitzen', t:'weniger Preisspitzen' }, tag: { n:'Tag', t:'kleinere Schwankungen am Tag' }, alles: { n:'Alles', t:'alle drei Ziele zusammen' } };
function score(list) { const m = k => Math.max(1e-6, ...list.map(x => x[k])), md = m('d'), mc = m('co'), mp = m('peak'), c = v => Math.max(-1, v); for (const x of list) x.s = { billig: x.d, klima: x.co, spitze: x.peak, tag: x.spr, alles: (c(x.d / md) + c(x.co / mc) + c(x.peak / mp)) / 3 * 100 }[S.aim]; return list.sort((a, b) => b.s - a.s); }
const val = x => ({ billig: () => `${sg(-x.d, 1)} €`, klima: () => `${sg(-x.co, 1)} Mt`, spitze: () => `${sg(-x.peak)} €`, tag: () => `${sg(-x.spr)} €`, alles: () => `${nf(Math.max(0, x.s))} Punkte` })[S.aim]();
const gwTxt = (g, e) => Object.entries(GR[g].w).map(([k, w]) => `${nf(e * w / T[k].capex, 1)} GW ${T[k].n}`).join(', ');
let openG = '';
function drawLev() {
  if (!cur || Object.keys(levs).length < 5) return;
  const a = score(Object.keys(GR).map(g => ({ g, ...effect(g, 10, cur, levs[g]) }))), mx = Math.max(1e-6, a[0].s), b = a[0];
  const unit = { billig: `senken den Schnitt um ${nf(b.d, 1)} € je MWh`, klima: `sparen ${nf(b.co, 1)} Mio. t CO₂ im Jahr`, spitze: `machen die 100 teuersten Stunden im Mittel ${nf(b.peak)} € billiger`, tag: `verkleinern den Abstand zwischen billigster und teuerster Stunde am Tag um ${nf(b.spr)} €`, alles: 'treffen Preis, CO₂ und Spitzen am besten zusammen' }[S.aim];
  $('levp').innerHTML = nb(b.s <= 0 ? 'Für dieses Ziel bringt hier keine Gruppe etwas.' : `Für ${AIM[S.aim].t} im Jahr ${S.y} steht vorn: <b>${GR[b.g].n}</b>. 10 Mrd. € ${unit}.` + (b.net < 0 ? ' Es kostet aber mehr, als es spart.' : S.aim !== 'klima' && b.co < -.5 ? ` Der CO₂-Ausstoß steigt dabei um ${nf(-b.co, 1)} Mio. t.` : ''));
  $('lev').innerHTML = nb(a.map(x => { const G = GR[x.g], parts = [S.aim !== 'billig' && `Preis ${sg(-x.d, 1)} €`, S.aim !== 'klima' && `CO₂ ${sg(-x.co, 1)} Mt`, `Abendpreis ${sg(-x.eve, 1)} €`, S.aim !== 'tag' && `Tagesabstand ${sg(-x.spr)} €`, `Nutzen ${sg(x.net, 1)} Mrd. € im Jahr`].filter(Boolean).map(t => `<span>${t}</span>`).join(' ');
    return `<div class="g"><details data-g="${x.g}"${openG === x.g ? ' open' : ''}><summary><span class="t">${G.n}<strong>${val(x)}</strong></span><span class="track" style="display:block"><i style="width:${Math.max(0, x.s) / mx * 100}%;background:var(${G.c})"></i></span><small>${parts}</small></summary><div class="d"><span>${G.d}</span><span><b>10 Mrd. € sind:</b> ${gwTxt(x.g, 10)}.</span><span><b>Kosten:</b> ${nf(x.cost, 1)} Mrd. € im Jahr, davon ${x.sub < .05 ? 'nichts' : nf(x.sub, 1) + ' Mrd. €'} als Zuschuss, der Rest kommt vom Markt.</span><span><b>Preisspitzen:</b> ${sg(-x.peak)} € in den 100 teuersten Stunden.</span></div></details><button class="plus" data-inv="${x.g}" aria-label="In ${G.n} investieren">+</button></div>`; }).join(''));
  invUi();
}
// Bestes Paket: 5-mal 10 Mrd. €, jedes Mal in die Gruppe, die dem Ziel am meisten bringt
const G4 = ['ee', 'flex', 'gas', 'nuc'];
let plan = null;
function planStep() { const b = { ...plan.b }; for (const g of G4) queue.push({ id: seq, t:'plan', k: g, y: S.y, sc: { ...sc(S.y), build: addG({ ...b }, g, 10) } }); pump(); }
function planGot(m) { if (!plan) return; plan.r[m.k] = m.r; if (Object.keys(plan.r).length < 4) return; const l = G4.map(g => ({ g, ...effect(g, 10, plan.a, plan.r[g]) })); let w = score(l)[0];
  if (S.aim === 'alles') { plan.m ??= { avg: Math.max(.1, ...l.map(x => x.d)), co2: Math.max(.1, ...l.map(x => x.co)), peak: Math.max(1, ...l.map(x => x.peak)) }; const f = v => v > 0 ? Math.sqrt(v) : v; // abnehmender Nutzen je Ziel, damit keins zu kurz kommt
    for (const x of l) x.s = Object.keys(plan.m).reduce((s, k) => s + f((plan.s[k] - plan.r[x.g][k]) / plan.m[k]), 0); w = l.sort((x, y) => y.s - x.s)[0]; }
  plan.pick.push(w.g); plan.a = plan.r[w.g]; addG(plan.b, w.g, 10); plan.r = {}; plan.done = plan.pick.length === 5; if (!plan.done) planStep(); planUi(); }
function planUi() {
  const f = $('find'); f.disabled = !!plan && !plan.done; $('take').hidden = !plan?.done; f.className = plan?.done ? '' : 'pri'; f.textContent = !plan ? 'Paket berechnen' : plan.done ? 'Neu berechnen' : `Schritt ${plan.pick.length + 1} von 5`;
  if (!plan) { $('best').innerHTML = ''; $('bestp').textContent = 'Das Spiel verteilt 50 Mrd. € in fünf Schritten auf die Gruppen, die deinem Ziel am meisten bringen.'; return; }
  const n = {}; for (const g of plan.pick) n[g] = (n[g] || 0) + 10; const e = Object.entries(n).sort((a, b) => b[1] - a[1]);
  $('best').innerHTML = e.length ? `<div class="bl">${e.map(([g, v]) => `<i style="flex:${v};background:var(${GR[g].c})"></i>`).join('')}</div><ul>${e.map(([g, v]) => `<li><i style="background:var(${GR[g].c})"></i>${GR[g].n}<b>${v} Mrd. €</b></li>`).join('')}</ul>` : '';
  if (plan.done) $('bestp').innerHTML = nb(`Für ${AIM[S.aim].t} im Jahr ${S.y}: Schnitt <b>${sg(plan.a.avg - plan.s.avg, 1)} €</b>, CO₂ <b>${sg(plan.a.co2 - plan.s.co2, 1)} Mt</b>, Spitzen <b>${sg(plan.a.peak - plan.s.peak)} €</b>, Abendpreis <b>${sg(plan.a.eve - plan.s.eve, 1)} €</b>, Tagesabstand <b>${sg(plan.a.spread - plan.s.spread)} €</b>.`);
}
// Ausbau
const EV = [
  [2026, 'He Dreiht, Borkum Riffgrund 3 und Windanker', '+2,2 GW Wind auf See, im Bau oder gerade ans Netz gegangen', '--wind', 'off'],
  [2027, 'Jänschwalde B schließt', '−0,5 GW Braunkohle', '--lig', 'uba'],
  [2027, 'Nordseecluster', '+0,7 GW Wind auf See', '--wind', 'off'],
  [2027, 'A-Nord und SuedOstLink', 'neue Leitungen von Nord nach Süd, im Preis nicht modelliert', '--mut', 'netz'],
  [2028, 'Jänschwalde C, D und Weisweiler G schließen', '−1,8 GW Braunkohle', '--lig', 'uba'],
  [2028, 'Nordlicht I und II', '+1,7 GW Wind auf See', '--wind', 'off'],
  [2028, 'SuedLink', 'neue Leitung von Nord nach Süd, im Preis nicht modelliert', '--mut', 'netz'],
  [2029, 'Boxberg N, P, Niederaußem G, H und Weisweiler H schließen', '−3,2 GW Braunkohle', '--lig', 'uba'],
  [2030, 'Neurath F, G und Niederaußem K schließen', '−3,2 GW Braunkohle', '--lig', 'uba'],
  [2030, 'Rund 31 GW Großbatterien', 'heute 4,5 GW, Trend der Bundesnetzagentur', '--bat', 'bna'],
  [2031, 'Elf Gaskraftwerke aus der ersten Ausschreibung', '+5,2 GW Gas, etwa in Jänschwalde, Boxberg und Weisweiler', '--gas', 'gas'],
  [2032, 'Größter Schub auf See', '+6 GW Wind auf See in einem Jahr geplant', '--wind', 'off'],
  [2034, 'Schkopau A und B schließen', '−1,0 GW Braunkohle', '--lig', 'uba'],
  [2035, 'Lippendorf R und S schließen', '−1,9 GW Braunkohle', '--lig', 'uba']
];
const EVL = { off: ['Deutsche WindGuard', 'https://www.offshore-stiftung.de/dokumente/publikationen/Status_des_Offshore-Windenergieausbaus_Erstes_Halbjahr_2026.pdf'], uba: ['Umweltbundesamt', 'https://umweltbundesamt.de/sites/default/files/medien/3630/bilder/dateien/4_tab_braunkohlekraftwerke-gem-kohleausstiegsgesetz_2024-12-17.pdf'], netz: ['Cleanthinking', 'https://www.cleanthinking.de/netzausbau/'], bna: ['Bundesnetzagentur', 'https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/Versorgungssicherheit/Monitoring_Strom/DL/Bericht2026.pdf?__blob=publicationFile&v=2'], gas: ['BDEW', 'https://www.bdew.de/energie/erste-stromvkg-ausschreibung-deutlich-ueberzeichnet/'] };
$('events').innerHTML = EV.map(([y, a, b, c, q], i) => `<div class="ev"><strong>${i && EV[i - 1][0] === y ? '' : y}</strong><i style="background:var(${c})"></i><div><b>${a}</b><small>${b}, <a href="${EVL[q][1]}">${EVL[q][0]}</a></small></div></div>`).join('');
function drawPath() {
  const P = World.PATHS[S.path], Y = [2026, 2030, 2035], I = World.INST[2026], cap = World.base[2026]?.cap; if (!cap) return; const v = (a, k) => [a, P[k][3], P[k][8]], B = S.lead ? builds(2035) : builds(2030), z = (n, r, add = 0) => `<tr><td>${n}</td>${r.map((x, i) => `<td>${nf(x + (i ? add : 0), x < 20 ? 1 : 0)}</td>`).join('')}</tr>`;
  $('caps').innerHTML = `<thead><tr><th></th>${Y.map(y => `<th>${y}</th>`).join('')}</tr></thead><tbody>` + z('Solar', v(cap.pv[11], 'pv')) + z('Wind an Land', v(cap.on[11], 'on')) + z('Wind auf See', v(cap.off[11], 'off')) + z('Großbatterien', v(4.5, 'batGW')) + z('Neue Gaskraftwerke', v(0, 'newGas')) + z('Braunkohle', [1, P.lig[3], P.lig[8]].map(x => x * I.lig)) + z('Steinkohle, mit Reserve', [1, P.coal[3], P.coal[8]].map(x => x * I.coal)) + z('Mehr Verbrauch, TWh', v(0, 'load')) + '</tbody>';
  $('pathp').innerHTML = (S.path === 'trend' ? 'Trend: Wind und Solar nach der Prognose der Netzbetreiber, Wind auf See nach WindGuard, Batterien, Kohle und neues Gas nach dem Trendszenario der Bundesnetzagentur, Verbrauch nach McKinsey.' : 'Ausbauziele erreicht: gesetzliche Ziele für Wind und Solar, Batterien und Gas nach dem Planszenario der Bundesnetzagentur, dazu ihr höherer Trendverbrauch.') + ' Jahresmittel, Zwischenjahre geschätzt, ohne deine Investitionen.';
  const Ys = World.YEARS.filter(y => y > 2026); if (!Ys.every(y => own[y])) return; const lo = Ys.reduce((m, y) => own[y].avg < own[m].avg ? y : m, 2027), e = own[2035].avg, l = own[lo].avg;
  $('outp').innerHTML = nb((touched() ? 'Mit deinen Eingriffen: ' : '') + (e - l > 8 && lo < 2034 ? `Der Preis fällt bis ${lo} auf <b>${nf(l)} €</b> und steigt bis 2035 wieder auf <b>${nf(e)} €</b>. Gründe im Modell: Kohle schließt schneller, als neue sichere Leistung dazukommt, der Verbrauch wächst und CO₂ wird teurer.` : `Der Preis fällt von ${nf(own[2027].avg)} € im Jahr 2027 auf <b>${nf(l)} €</b> im Jahr ${lo} und liegt 2035 bei <b>${nf(e)} €</b>.`));
}
function drawFit() {
  const res = {}, tot = { e: 0, s: 0 }, pr = { e: 0, s: 0 }; for (const y of [2025, 2026]) { const b = World.base[y], r = World.run(y, {}); RY[y] = b.price.slice(0, b.n).reduce((s, v) => s + v, 0) / b.n; res[y] = { s: Model.score(r.price, b.price, b.n), r, b };
    for (let d = 0; d < b.n / 24; d++) { let u = 0, v = 0; for (let i = 0; i < 24; i++) { u += r.price[d * 24 + i]; v += b.price[d * 24 + i]; } const e = Math.abs(u - v), a = Math.abs(v); tot.e += e; tot.s += a; if ((d / 7 | 0) % 2) { pr.e += e; pr.s += a; } } }
  const all = 1 - tot.e / tot.s, chk = 1 - pr.e / pr.s, N = [['hour','jede Stunde'],['day','Tagesmittel'],['week','Wochenmittel'],['month','Monatsmittel'],['year','ganzer Zeitraum']];
  $('fitp').innerHTML = nb(`Bei den Tagespreisen 2025 und 2026 erreicht das Modell <b>${nf(all * 100, 1)} % Trefferquote</b>, in den Prüfwochen allein ${nf(chk * 100, 1)} %. Einzelne Stunden trifft es zu rund ${nf((res[2025].s.hour.hit + res[2026].s.hour.hit) * 50)} %.`);
  $('fit').innerHTML = `<thead><tr><th>Trefferquote</th>${N.map(n => `<th>${n[1]}</th>`).join('')}</tr></thead><tbody>` + [2025, 2026].map(y => `<tr><td>${y}${y === 2026 ? ' (bis 22.12.)' : ''}</td>${N.map(([k]) => `<td class="${res[y].s[k].hit >= .9 ? 'ok' : ''}">${nf(res[y].s[k].hit * 100, 1)} %</td>`).join('')}</tr>`).join('') + '</tbody>';
  const mo = []; for (const y of [2025, 2026]) { const { r, b } = res[y]; for (let m = 0; m < 12; m++) { const a = Model.mStart[m], e = Math.min(b.n, a + Model.MD[m] * 24); let u = 0, v = 0; for (let h = a; h < e; h++) { u += r.price[h]; v += b.price[h]; } mo.push([u / (e - a), v / (e - a), m, y]); } } fitM = mo; drawMon();
}
let fitM = [], mf = null;
function drawMon() { if (!fitM.length || !vis('mon')) return; const f = frame($('mon'), 0, Math.max(...fitM.flat().filter(v => v < 1000)), 44, 14), X = i => f.L + 12 + i / 23 * (f.w - f.L - f.R - 24); let s = f.s; fitM.forEach(([, , m, y], i) => { if (m % (f.w < 620 ? 6 : 2) === 0) s += `<text x="${X(i)}" y="${f.h - 8}" text-anchor="middle">${MON[m]}${m ? '' : ' ’' + (y - 2000)}</text>`; }); for (const [j, c] of [[1, 'var(--mut)'], [0, 'var(--me)']]) s += `<path d="${path(fitM.map(a => a[j]), X, f.Y)}" fill="none" stroke="${c}" stroke-width="2.5"/>`; $('mon').innerHTML = s; mf = { X, f }; $('leg4').innerHTML = '<span><i class="l" style="background:var(--me)"></i>Modell, Monatsmittel in €/MWh</span><span><i class="l" style="background:var(--mut)"></i>echter Börsenpreis</span>'; }

// --- Oberfläche
const SL = [
  { k:'gasK', n:'Gaspreis', min:.2, max:4, step:.05, f: () => `${nf(gasAvg() * S.gasK)} €/MWh`, p: () => S.gasK === 1 ? `Jahresmittel ${S.y} wie am Markt` : `${nf(S.gasK, 2)}-mal der Marktpreis, in allen Jahren` },
  { k:'co2', n:'CO₂-Preis', min:0, max:3, step:.05, f: () => `${nf(co2Avg() * S.co2)} €/t`, p: () => S.co2 === 1 ? 'Emissionshandel wie erwartet' : `${nf(S.co2, 2)}-mal der erwartete Preis` },
  { k:'demand', n:'Stromverbrauch', min:-60, max:120, step:5, f: () => `${sg(S.demand)} TWh`, p: () => 'mehr oder weniger als erwartet, etwa durch Rechenzentren und Wärmepumpen' }
];
const mean = a => a.reduce((s, v) => s + v, 0) / a.length, gasAvg = () => S.y <= 2026 ? mean(Model.FUEL[S.y].gas) : World.PATHS[S.path].gas[S.y - 2027], co2Avg = () => S.y <= 2026 ? mean(Model.FUEL[S.y].co2) : World.PATHS[S.path].co2[S.y - 2027];
const slH = s => `<div class="sl"><label for="s-${s.k}">${s.n}<output id="o-${s.k}"></output></label><input type="range" id="s-${s.k}" min="${s.min}" max="${s.max}" step="${s.step}"><p id="p-${s.k}"></p></div>`;
$('sl-main').innerHTML = slH(SL[0]); $('sl-more').innerHTML = slH(SL[1]) + slH(SL[2]);
$('cards').innerHTML = Object.entries(T).map(([k, t]) => `<div class="st2"><span>${t.n}<small>${nf(t.step * t.capex, 1)} Mrd. € je ${nf(t.step, t.step % 1 ? 1 : 0)} GW, Bauzeit ${t.lead} Jahre</small></span><button data-r="${k}" aria-label="${t.n} abbauen">−</button><b id="b-${k}"></b><button data-a="${k}" aria-label="${t.n} bauen">+</button></div>`).join('');
$('aim').innerHTML = Object.entries(AIM).map(([k, v]) => `<button data-aim="${k}">${v.n}</button>`).join('');
$('keys').innerHTML = CLS.map(([k, n, c]) => `<span><i style="background:var(${c})"></i>${n} <b id="k-${k}">0</b></span>`).join('') + '<span>GW</span>';
$('mission').innerHTML = MIS.map((m, i) => `<option value="${i}">${m.n}</option>`).join('');
const SP = [['langsam', .15], ['1 Tag/s', 1], ['1 Woche/s', 7]];
$('speed').innerHTML = SP.map(([n, v]) => `<option value="${v}">Tempo: ${n}</option>`).join('');
const JMP = [['Heute', 2026, NOWH], ['Dunkelflaute', 2026, 312 * 24 + 5], ['Sommertag', 0, 171 * 24 + 12]];
$('jump').innerHTML = '<option value="">Springe zu …</option>' + JMP.map(([n], i) => `<option value="${i}">${n}</option>`).join('');
const go = (y, h) => { const n = y !== S.y; S.y = y; S.h = h; if (n) recalc(); else { tick(); save(); } };
function ui() {
  for (const s of SL) { $('s-' + s.k).value = S[s.k]; $('o-' + s.k).textContent = s.f(); $('p-' + s.k).textContent = s.p(); $('s-' + s.k).setAttribute('aria-valuetext', s.f()); }
  const n = T0(); for (const o of S.orders) if (o.k) n[o.k] += T[o.k].step;
  const left = budget(); for (const k in T) { $('b-' + k).textContent = n[k] ? `${nf(n[k], n[k] % 1 ? 1 : 0)} GW` : '0'; document.querySelector(`[data-r=${k}]`).disabled = !n[k]; document.querySelector(`[data-a=${k}]`).disabled = T[k].step * T[k].capex > left + 1e-6; }
  const pg = {}; for (const o of S.orders) if (o.g) pg[o.g] = (pg[o.g] || 0) + o.e;
  $('spent').textContent = spent() ? `Dein Plan: ${nf(spent(), spent() % 1 ? 1 : 0)} Mrd. €` : 'Dein Plan ist leer'; $('reset').hidden = !touched();
  const on = builds(S.y), all = builds(S.y, true), wait = Object.keys(T).filter(k => all[k] > on[k] + .01);
  $('plan').innerHTML = nb(Object.keys(GR).filter(g => pg[g]).map(g => `<div class="st2"><span>${GR[g].n}</span><button data-out="${g}" aria-label="Weniger ${GR[g].n}">−</button><b>${nf(pg[g])} Mrd. €</b><button data-inv="${g}" aria-label="Mehr ${GR[g].n}">+</button></div>`).join('') + (spent() ? `<p>Am Netz ${S.y}: ${Object.keys(T).filter(k => on[k] > .04).map(k => `${nf(on[k], 1)} GW ${T[k].n}`).join(', ') || 'noch nichts'}.${wait.length ? ` Noch im Bau: ${wait.map(k => T[k].n).join(', ')}.` : ''}</p>` : '<p>Drück bei einer Gruppe auf Plus. Alles kommt zusätzlich zum erwarteten Ausbau.</p>'));
  for (const k of ['mission', 'wx', 'lead', 'amt']) $(k).value = k === 'mission' ? S.mis : S[k]; $('speed').value = S.sp; $('yr').textContent = S.y; $('yprev').disabled = S.y <= 2025; $('ynext').disabled = S.y >= 2035;
  for (const [id, key, d] of [['aim', 'aim', 'aim'], ['path', 'path', 'path'], ['pane', 'pane', 'p']]) for (const x of $(id).children) x.setAttribute('aria-pressed', x.dataset[d] === S[key]);
  for (const x of $('tabs').children) x.dataset.tab === S.tab ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current');
  for (const x of document.querySelectorAll('[data-v]')) x.hidden = x.dataset.v !== S.tab; document.querySelector('.mk').dataset.p = S.pane;
  $('play').textContent = S.play ? '❚❚' : '▶'; $('play').setAttribute('aria-label', S.play ? 'Simulation anhalten' : 'Simulation starten'); invUi(); drawMap(); goal();
}
const budget = () => MIS[S.mis].bud ? MIS[S.mis].bud - spent() : 1e9;
function invUi() { for (const x of document.querySelectorAll('[data-inv]')) x.disabled = S.amt > budget() + 1e-6; }
const redraw = () => { drawYear(); drawOut(); drawMon(); if (cur) tick(); };
let won = '';
function goal() { const M = MIS[S.mis], g = $('goal'); g.hidden = !S.mis; if (!S.mis) return; const r = cur && own[M.y], done = r && S.y === M.y && M.ok.every(o => o[1](r)) && spent() <= M.bud + 1e-6; g.innerHTML = `${done ? '<b>Geschafft!</b> ' : ''}${M.txt} <b>Ziel in ${M.y}:</b> ` + M.ok.map(o => `<span>${r ? (o[1](r) ? '✓ ' : '✗ ') : ''}${o[0]}${r ? ' (' + o[2](r) + ')' : ''}</span>`).join('') + `<span>Budget: noch ${nf(M.bud - spent(), 1)} von ${M.bud} Mrd. €</span>`;
  if (done && won !== S.mis + '') { won = S.mis + ''; toast(`Auftrag „${M.n}“ geschafft, ${nf(M.bud - spent(), 1)} Mrd. € übrig.`); } if (r && !done) won = ''; }
let tt; const toast = s => { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 5200); };
function changed() { $('avg').textContent = nf(cur.avg, 1) + ' €'; const t = touched() && ref, d = t ? cur.avg - ref.avg : 0; $('diff').textContent = t ? `${sg(d, 1)} € durch deine Eingriffe` : S.y <= 2026 ? `Modell, echter Schnitt ${RY[S.y] ? nf(RY[S.y], 1) : '…'} €` : `Prognose, Pfad „${S.path === 'trend' ? 'Trend' : 'Ausbauziele erreicht'}“`; drawYear(); drawFacts(); drawOut(); goal(); tick(); }
document.addEventListener('input', e => { const k = e.target.id; if (k.startsWith('s-')) { S[k.slice(2)] = +e.target.value; soon(); } if (k === 'scrub') { S.h = +e.target.value; tick(); } });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'wx' || t.id === 'lead') { S[t.id] = +t.value; recalc(); } if (t.id === 'amt') { S.amt = +t.value; ui(); save(); }
  if (t.id === 'speed') { S.sp = +t.value; S.play = true; lastMap = ''; ui(); } if (t.id === 'jump' && t.value) { const [, y, h] = JMP[+t.value]; t.value = ''; go(y || S.y, h); }
  if (t.id === 'mission') { const M = MIS[+t.value]; won = ''; S = { ...S, mis: +t.value, orders: [], gasK: M.gasK || 1, co2: 1, demand: 0, lead: 0, amt: M.bud && M.bud < 10 ? 1 : 10 }; if (M.y) { S.h = M.y === 2026 ? 312 * 24 : 0; S.y = M.y; } recalc(); } });
document.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.a) { S.orders.push({ k: t.dataset.a, y: S.y }); soon(); } if (t.dataset.r) { for (let i = S.orders.length - 1; i >= 0; i--) if (S.orders[i].k === t.dataset.r) { S.orders.splice(i, 1); break; } soon(); }
  const D = t.dataset;
  if (D.inv) { const o = S.orders.find(o => o.g === D.inv && o.y === S.y); o ? o.e += S.amt : S.orders.push({ g: D.inv, e: S.amt, y: S.y }); toast(`${S.amt} Mrd. € in ${GR[D.inv].n}`); soon(); }
  if (D.out) { let e = S.amt; for (let i = S.orders.length - 1; i >= 0 && e > 0; i--) { const o = S.orders[i]; if (o.g !== D.out) continue; const x = Math.min(e, o.e); o.e -= x; e -= x; if (o.e < 1e-9) S.orders.splice(i, 1); } soon(); }
  if (D.tab) { S.tab = D.tab; ui(); save(); scrollTo(0, 0); redraw(); } if (D.p) { S.pane = D.p; ui(); save(); redraw(); } if (D.path) { S.path = D.path; recalc(); }
  if (D.aim) { S.aim = D.aim; if (plan) { plan = null; queue = queue.filter(m => m.t !== 'plan'); planUi(); } ui(); save(); drawLev(); }
  if (t.id === 'yprev') go(S.y - 1, S.h); if (t.id === 'ynext') go(S.y + 1, S.h);
  if (t.id === 'find' && cur) { plan = { a: cur, s: cur, b: builds(S.y), r: {}, pick: [] }; planUi(); planStep(); }
  if (t.id === 'take' && plan?.done) { const left = budget(); let e = 0; for (const g of plan.pick) { if (e + 10 > left + 1e-6) break; e += 10; const o = S.orders.find(o => o.g === g && o.y === S.y); o ? o.e += 10 : S.orders.push({ g, e: 10, y: S.y }); } toast(e ? `${e} Mrd. € in deinen Plan übernommen.` : 'Dafür reicht das Budget nicht.'); recalc(); }
  if (t.id === 'play') { S.play = !S.play; lastMap = ''; ui(); tick(); } if (t.id === 'reset') { S = { ...S, orders: [], gasK: MIS[S.mis].gasK || 1, co2: 1, demand: 0 }; recalc(); } });
document.addEventListener('toggle', e => { if (e.target.dataset?.g) openG = e.target.open ? e.target.dataset.g : openG === e.target.dataset.g ? '' : openG; }, true);
// Tooltips
const tipAt = (id, el, x, html) => { const t = $(id); t.innerHTML = html; t.hidden = false; const w = t.offsetWidth; t.style.left = Math.max(0, Math.min(el.clientWidth - w, x - w / 2)) + 'px'; t.style.top = '4px'; };
const hov = (id, tip, f) => { const el = $(id); el.addEventListener('pointermove', e => { const x = e.clientX - el.getBoundingClientRect().left, r = f(x, el); r ? tipAt(tip, el, x, r) : $(tip).hidden = true; }); el.addEventListener('pointerleave', () => $(tip).hidden = true); };
hov('stack', 'tip1', x => { const b = hit.find(b => x >= b[0] && x < b[1]); if (!b) return ''; const n = CLS.find(c => c[0] === b[2])[1]; return `${n}: ${nf(b[3], 1)} GW<br>${b[4] <= 0 ? 'läuft fast umsonst' : 'Gebot ' + nf(b[4]) + ' €/MWh'}, ${b[5] ? 'in Betrieb' : 'nicht gebraucht'}`; });
hov('year', 'tip2', (x, el) => { if (!yf) return ''; const d = Math.round((x - yf.f.L) / (yf.f.w - yf.f.L - yf.f.R) * 364); if (d < 0 || d > 364) return ''; return `${day(d)}<br>${yf.t ? 'Szenario' : 'Modell'} ${nf(cur.day[d])} €` + (yf.t && ref ? `<br>ohne Eingriffe ${nf(ref.day[d])} €` : '') + (yf.real && yf.real[d] != null ? `<br>echt ${nf(yf.real[d])} €` : ''); });
const yAt = x => { const v = Math.round(2025 + (x - of.X(2025)) / (of.X(2035) - of.X(2025)) * 10); return v >= 2025 && v <= 2035 ? v : 0; };
hov('out', 'tip3', x => { const v = of && yAt(x); if (!v || !own[v]) return ''; return `${v}: ${nf(own[v].avg, 1)} €/MWh` + (touched() && refs[v] ? `<br>ohne Eingriffe ${nf(refs[v].avg, 1)} €` : '') + (RY[v] ? `<br>echt ${nf(RY[v], 1)} €` : '') + (FUT[v] ? `<br>Terminmarkt ${nf(FUT[v], 1)} €` : '') + (v === 2030 ? RANGE.map(r => `<br>${r[3]}: ${r[1]} bis ${r[2]} €`).join('') : ''); });
hov('mon', 'tip4', x => { if (!mf) return ''; const i = Math.round((x - mf.X(0)) / (mf.X(23) - mf.X(0)) * 23), a = fitM[i]; return a ? `${MON[a[2]]} ${a[3]}<br>Modell ${nf(a[0])} €<br>echt ${nf(a[1])} €` : ''; });
$('year').addEventListener('click', e => { if (!yf) return; const d = Math.round((e.clientX - $('year').getBoundingClientRect().left - yf.f.L) / (yf.f.w - yf.f.L - yf.f.R) * 364); if (d >= 0 && d < 365) { S.h = d * 24 + 12; tick(); } });
$('out').addEventListener('click', e => { const v = of && yAt(e.clientX - $('out').getBoundingClientRect().left); if (v) go(v, S.h); });

const LINK = (u, t) => `<a href="${u}">${t}</a>`;
$('studies').innerHTML = [
  ['Gas ist der größte Preistreiber', 'Herbst 2026: Steigt Gas um 1 €, steigt Strom um rund 1,5 €. Gas erklärt 72 € des Anstiegs um 91 €/MWh.', 'Das Spiel kommt für 2026 ebenfalls auf rund 1,5 €.', LINK('https://www.cleanthinking.de/gaspreis-treibt-strompreis', 'Fraunhofer ISE, Bericht bei Cleanthinking, Dez. 2026')],
  ['Batterien glätten, senken den Schnitt aber kaum', '20 GW Batterien hätten 2025 den Tagesabstand zwischen billig und teuer von 130 auf 53 €/MWh gedrückt und negative Stunden von 575 auf 271 gesenkt.', 'Das Spiel kommt für 2025 auf einen Rückgang von 111 auf 57 €, der Durchschnitt bleibt fast gleich. Negative Stunden verschwinden im Spiel stärker als in der Studie.', LINK('https://www.ise.fraunhofer.de/content/dam/ise/de/documents/presseinformationen/2026/Dokumentation_Batteriespeicher_Strommarkt_2025.pdf', 'Fraunhofer ISE 2026')],
  ['Großspeicher ersetzen Gaskraftwerke', 'Großbatterien senken den Großhandelspreis 2030 bis 2050 im Schnitt um etwa 1 €/MWh und sparen bis 2030 rund 9 GW zusätzliche Gaskraftwerke.', 'Auch im Spiel ist der Effekt auf den Durchschnitt klein.', LINK('https://www.frontier-economics.com/media/jmxlrpul/frontier-economics_wert-von-bess-im-deutschen-stromsystem_-final-report.pdf', 'Frontier Economics 2023')],
  ['Drei Kernkraftwerke hätten 1 bis 7 € gebracht', 'Mit Weiterbetrieb der letzten drei Anlagen (rund 4 GW) wäre Strom 2023 um 1 bis 8 % billiger gewesen.', 'Das Spiel liegt mit 4 GW bei etwa 7 € für 2025 und 11 € für 2026, also am oberen Rand oder darüber.', LINK('https://iwh-halle.de/fileadmin/user_upload/publications/wirtschaft_im_wandel/wiwa_2024-03_Atomausstieg.pdf', 'IWH Halle 2024')],
  ['Mehr Wind und Solar: rund 20 € weniger', 'Mit planmäßigem Ausbau kostet Strom 2030 im Schnitt 65 bis 81 €/MWh, bei gedrosseltem Ausbau 85 bis 101 €.', 'Im Spiel ist es 2030 ohne Eingriffe teurer, rund 95 € im Trend und 86 € mit erreichten Zielen, vor allem wegen höherer CO₂-Preise und knapper sicherer Leistung.', LINK('https://www.agora-energiewende.de/publikationen/erneuerbare-energien-senken-strompreise-unabhaengig-von-der-nachfrage', 'Agora Energiewende und Aurora 2025')],
  ['Langfristprognose der Prognos AG', '2030 je nach Gaspreis etwa 54, 86 oder 120 €/MWh, 2045 im mittleren Pfad etwa 73 € (Preise von 2022).', 'Der Abstand zwischen den Pfaden kommt vor allem vom Gaspreis, wie im Spiel.', LINK('https://www.vbw-bayern.de/Redaktion/Frei-zugaengliche-Medien/Abteilungen-GS/Wirtschaftspolitik/2024/Downloads/Strompreisprognose_2024_v4-(002).pdf', 'Prognos für vbw 2024')]
].map(([h, a, b, l]) => `<div><h3>${h}</h3><p>${a}</p><p>${b}</p><p>${l}</p></div>`).join('');
$('src').innerHTML = `Daten: ${LINK('https://www.energy-charts.info', 'Energy-Charts, Fraunhofer ISE')} und ${LINK('https://www.smard.de', 'SMARD, Bundesnetzagentur')} (CC BY 4.0), stündlich gemittelt. Gas: ${LINK('https://finance.yahoo.com/quote/TTF=F/history/', 'TTF-Schlusskurse')}, einzelne Tage im November 2026 geschätzt. CO₂- und Kohlepreise als gerundete Monatswerte. Terminmarkt: ${LINK('https://deutsche-energien-partner.de/marktbericht-november-2026/', 'Marktbericht vom 25.11.2026')}. Baukosten: ${LINK('https://www.ise.fraunhofer.de/content/dam/ise/de/documents/publications/studies/DE2024_ISE_Studie_Stromgestehungskosten_Erneuerbare_Energien.pdf', 'Fraunhofer ISE 2024')}, Mitte der Spannen, Bauzeiten geschätzt. Pumpspeicher nach den Kosten von ${LINK('https://www.cleanthinking.de/pumpspeicherkraftwerk/', 'Happurg')}, flexible Industrie mit 0,3 Mrd. € je GW ist eine eigene Annahme, begrenzt auf 7 GW nach ${LINK('https://www.mckinsey.com/de/publikationen/2026-09-07-flexibilisierung', 'McKinsey 2026')}. Ausbau: ${LINK(EVL.bna[1], 'Bundesnetzagentur, Versorgungssicherheit 2026')}, ${LINK('https://www.netztransparenz.de/cdn/files/c654078a-f020-4b40-a69b-08df22d1ba8a/20261026%20ver%C3%B6ffentlichung%20eeg-finanzierungsbedarf%202027.pdf', 'Prognose der Netzbetreiber, Okt. 2026')}, ${LINK('https://www.ffe.de/veroeffentlichungen/mittelfristprognose-mehr-erneuerbarer-strom-aber-ab-2030-sinkende-eeg-foerderzahlungen/', 'Mittelfristprognose, FfE')}, ${LINK(EVL.off[1], 'WindGuard')}, Kohle: ${LINK(EVL.uba[1], 'Umweltbundesamt')}, Verbrauch: ${LINK('https://www.bundestag.de/resource/blob/1201230/WD-5-050-26.pdf', 'McKinsey, zitiert vom Bundestag 2026')}. Karte: @svg-maps/germany, Victor Cazanave (CC BY 4.0). Standorte sind eine Auswahl.`;

// --- Start
let lastT = 0; function loop(t) { const dt = Math.min(.1, (t - lastT) / 1000 || 0); lastT = t; if (S.play && S.tab === 'markt' && cur && !document.hidden && !document.body.classList.contains('busy')) { S.h += dt * 24 * S.sp; if (S.h >= H) { const a = own[S.y]; if (S.y < 2035) { toast(`${S.y} ist zu Ende: im Schnitt ${nf(a.avg, 1)} €/MWh.`); S.y++; S.h = 0; recalc(); } else { S.h = H - 1; S.play = false; toast(`2035 erreicht: im Schnitt ${nf(a.avg, 1)} €/MWh.`); ui(); } } tick(); } requestAnimationFrame(loop); }
const ro = new ResizeObserver(() => { if (cur) redraw(); }); for (const i of ['year', 'out', 'mon', 'stack']) ro.observe($(i));
new MutationObserver(() => tick()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
addEventListener('pagehide', save);
(async () => {
  let data, src; try { data = await (await fetch('data.json')).json(); src = await Promise.all(['model.js', 'world.js'].map(async f => (await fetch(f)).text())); } catch (e) { $('clock').textContent = 'Daten konnten nicht geladen werden. Bitte neu laden.'; return; }
  World.load(data); ui();
  try { const w = new Worker(URL.createObjectURL(new Blob([src.join('\n') + `\n${slim.toString().replace(/^/, 'const slim=')};${job.toString()};onmessage=e=>{if(e.data.data){World.load(e.data.data);postMessage({t:'ready'})}else job(e.data,r=>postMessage(r))}`], { type: 'text/javascript' })));
    await new Promise((ok, no) => { w.onmessage = ok; w.onerror = no; w.postMessage({ data }); setTimeout(no, 6000); }); w.onmessage = e => { busy = false; got(e.data); pump(); }; w.onerror = () => { worker = null; busy = false; recalc(); }; worker = w; } catch (e) { worker = null; }
  recalc(); requestAnimationFrame(loop); setTimeout(() => { drawFit(); drawOut(); if (cur) changed(); }, 60);
})();
}
