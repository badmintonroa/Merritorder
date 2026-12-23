// Jahre zusammensetzen: 2025/2026 aus echten Daten, ab 2027 Fortschreibung mit echtem Wetterjahr und Ausbaupfad.
const World = (() => {
  const H = Model.H, YEARS = [2025,2026,2027,2028,2029,2030,2031,2032,2033,2034,2035];
  // Ausbaupfade ab 2027 (Jahresmittel in GW, load = zusätzliche TWh gegenüber 2026). Quellen stehen im README und im Spiel unter „Ausbau“.
  const COMMON = {
    // Braunkohle: Stilllegungstermine je Block (Kohleausstiegsgesetz, UBA-Liste). Gas bis 2029: Terminmarkt 25.11.2026, danach Übergang auf die Annahme der Bundesnetzagentur. CO₂: Bundesnetzagentur 2026.
    lig:[1,.96,.84,.45,.395,.395,.395,.395,.325],
    gas:[66.8,38.2,28.2,32,34.5,36.5,37,37.4,37.8], co2:[86,89,92,105,126,148,169,190,212], coalP:[17.5,16.5,15.5,15,15,15,15,15,15]
  };
  const PATHS = {
    trend: { ...COMMON, on:[77,84,92,99,107,113,119,125,131], off:[12.2,14,16.6,18.8,20.3,23.8,29.1,32,33.5], pv:[131,146,161,176,191,204,217,230,243],
      load:[4,12,22,33,54,75,96,117,138], batGW:[6.7,14,22,31,34,37,40.6,44.2,47.7], batGWh:[14,33,55,81,92,104,118,133,143],
      coal:[.9,.7,.5,.32,.3,.3,.25,.2,.15], newGas:[0,0,0,.6,5.2,9,11,11,11] },
    ziel: { ...COMMON, on:[79,91,103,115,127,138,145,151,157], off:[12.2,14,16.6,18.8,20.3,25,31,36,40], pv:[135,155,175,196,215,234,250,266,281],
      load:[6,22,38,55,84,114,152,190,230], batGW:[7,16,26,35.5,40,44.6,49,54,58.4], batGWh:[14,38,65,92,108,125,142,162,175],
      coal:[.9,.85,.78,.69,.6,.5,.4,.3,.2], newGas:[0,0,0,1,5.2,11,17,22,25.3] }
  };
  const FLEX = .25; // eigene Annahme: je ein Viertel des neuen Verbrauchs pausiert bei hohen Preisen (Elektrolyse) oder verschiebt sich um Stunden (Laden, Wärme)
  const SEAS = [1.06,1.05,1.0,.97,.96,.96,.97,.98,.99,1.01,1.02,1.03];
  const INST = { 2025:{ lig:14.9, coal:16, gas:36, bat:2.2 }, 2026:{ lig:14.9, coal:15.1, gas:36.2, bat:4 } };
  let D, base = {};
  const dec = (s, k) => { const b = typeof Buffer !== 'undefined' ? Buffer.from(s, 'base64') : Uint8Array.from(atob(s), c => c.charCodeAt(0)); const a = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); return Float64Array.from(a, v => v / k); };
  function load(json) { D = json; for (const y of [2025, 2026]) { const d = D[y], o = base[y] = {}; for (const k of ['load','on','off','pv','fo','fe']) o[k] = dec(d[k], 100); o.price = dec(d.price, 10); for (const k of ['hyd','bio','oth','wa','ligA','coalA','cap','n','gasD','real']) o[k] = d[k]; } }
  const mean2 = k => base[2025][k].map((v, i) => (v + base[2026][k][i]) / 2);
  // sc: { path:'trend'|'ziel', gasK, co2, build:{nuc,ccgt,gt,bat,psp,flex,on,off,pv}, demand (TWh), wx (Wetterjahr für die Zukunft) }
  function year(y, sc = {}) {
    const real = y <= 2026, wy = real ? y : (sc.wx || 2026), b = base[wy], i = y - 2027, P = PATHS[sc.path || 'trend'], add = { nuc:0, ccgt:0, gt:0, bat:0, psp:0, flex:0, on:0, off:0, pv:0, ...(sc.build || {}) }, gk = sc.gasK || 1, F = Model.FUEL;
    const o = { year: y, real, n: b.n, load: new Float64Array(H), on: new Float64Array(H), off: new Float64Array(H), pv: new Float64Array(H), fo: new Float64Array(H), fe: new Float64Array(H) };
    const sum = b.load.reduce((s, v) => s + v, 0), kl = real ? 1 : 1 + P.load[i] * 1000 / sum, ex = (sc.demand || 0) * 1000 / H;
    for (let h = 0; h < H; h++) { const m = Model.month[h];
      const f = k => ((real ? b.cap[k][m] : P[k][i]) + add[k]) / b.cap[k][m];
      o.on[h] = b.on[h] * f('on'); o.off[h] = b.off[h] * f('off'); o.pv[h] = b.pv[h] * f('pv'); o.load[h] = b.load[h] * kl + ex;
      const g = real ? 0 : (i + 1) * (.05 * b.pv[h] + .04 * b.on[h] - .45); // auch die Nachbarn bauen Wind und Sonne aus
      o.fo[h] = b.fo[h] - g; o.fe[h] = b.fe[h] - g * .35; }
    for (const k of ['hyd','bio','oth','wa']) o[k] = real ? b[k] : mean2(k);
    o.lig = real ? b.ligA : mean2('ligA').map(v => v * P.lig[i]); o.coal = real ? b.coalA : mean2('coalA').map(v => v * P.coal[i]);
    const gasM = real ? F[y].gas : SEAS.map(s => s * P.gas[i]);
    if (real && b.gasD) o.gasD = b.gasD.map(v => v * gk); o.gas = gasM.map(v => v * gk);
    const cM = real ? F[y].co2 : Array(12).fill(P.co2[i]); o.co2 = sc.co2 == null ? cM : cM.map(v => v * sc.co2); o.coalP = real ? F[y].coal : Array(12).fill(P.coalP[i]);
    o.gasK = 1; o.cap = { nuc: add.nuc, ccgt: add.ccgt + (real ? 0 : P.newGas[i]), gt: add.gt, flex: Math.min(7, add.flex) };
    o.dsm = real ? 0 : FLEX * P.load[i] * 1000 / H;
    const sh = 2 * o.dsm; o.bats = [real ? { gw: INST[y].bat, gwh: y === 2025 ? 3 : 7.5 } : { gw: P.batGW[i], gwh: P.batGWh[i] }, { gw: add.bat, gwh: add.bat * (sc.batH || 4) }, { gw: sh, gwh: sh * 6, eta: .97 }, { gw: add.psp, gwh: add.psp * 5, eta: .76 }];
    o.inst = { on: (real ? b.cap.on[11] : P.on[i]) + add.on, off: (real ? b.cap.off[11] : P.off[i]) + add.off, pv: (real ? b.cap.pv[11] : P.pv[i]) + add.pv, nuc: add.nuc, bat: o.bats[0].gw + add.bat + add.psp, flex: Math.min(7, add.flex),
      lig: real ? INST[y].lig : INST[2026].lig * P.lig[i], coal: real ? INST[y].coal : INST[2026].coal * P.coal[i], gas: (real ? INST[y].gas : 36.2 + P.newGas[i]) + add.ccgt + add.gt };
    return o;
  }
  const run = (y, sc) => { const Y = year(y, sc), r = Model.run(Y); r.y = Y; return r; };
  return { load, year, run, YEARS, PATHS, FLEX, base, INST };
})();
if (typeof module !== 'undefined') module.exports = World;
