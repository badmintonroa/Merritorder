// Jahre zusammensetzen: 2025/2026 aus echten Daten, ab 2027 Fortschreibung mit echtem Wetterjahr und Ausbaupfad.
const World = (() => {
  const H = Model.H, YEARS = [2025,2026,2027,2028,2029,2030,2031,2032,2033,2034,2035];
  // Fortschreibung ab 2027 (Jahresmittel). Gas 2027 bis 2029 und Strom-Vergleich: Terminmarkt vom 25.11.2026.
  const PATH = {
    on:[76.5,82,88,95,101,107,113,119,125], off:[12.6,14,16,19,23,27,30,33,36], pv:[131,145,159,173,186,198,210,221,232],
    load:[5,11,19,29,40,52,64,76,88], batGW:[8,11,14,17,21,25,29,33,36], batGWh:[18,25,32,40,50,60,70,80,90],
    lig:[1,1,.97,.78,.72,.65,.58,.5,.42], coal:[.95,.87,.78,.66,.56,.46,.38,.3,.24], newGas:[0,0,0,1,4,9,12,12,12],
    gas:[66.8,38.2,28.2,25.6,25.5,25.5,25.5,25.5,25.5], co2:[86,90,95,101,108,115,122,130,138], coalP:[17.5,16.5,15.5,15,15,15,15,15,15]
  };
  const SEAS = [1.06,1.05,1.0,.97,.96,.96,.97,.98,.99,1.01,1.02,1.03];
  const INST = { 2025:{ lig:14.9, coal:16, gas:36, bat:2.2 }, 2026:{ lig:14.9, coal:15.1, gas:36.2, bat:4 } };
  let D, base = {};
  const dec = (s, k) => { const b = typeof Buffer !== 'undefined' ? Buffer.from(s, 'base64') : Uint8Array.from(atob(s), c => c.charCodeAt(0)); const a = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); return Float64Array.from(a, v => v / k); };
  function load(json) { D = json; for (const y of [2025, 2026]) { const d = D[y], o = base[y] = {}; for (const k of ['load','on','off','pv','fo','fe']) o[k] = dec(d[k], 100); o.price = dec(d.price, 10); for (const k of ['hyd','bio','oth','wa','ligA','coalA','cap','n','gasD','real']) o[k] = d[k]; } }
  const mean2 = k => base[2025][k].map((v, i) => (v + base[2026][k][i]) / 2);
  // sc: { gasK, co2, build:{nuc,ccgt,gt,bat,on,off,pv}, demand (TWh), wx (Wetterjahr für die Zukunft) }
  function year(y, sc = {}) {
    const real = y <= 2026, wy = real ? y : (sc.wx || 2026), b = base[wy], i = y - 2027, P = PATH, add = { nuc:0, ccgt:0, gt:0, bat:0, on:0, off:0, pv:0, ...(sc.build || {}) }, gk = sc.gasK || 1, F = Model.FUEL;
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
    o.gasK = 1; o.cap = { nuc: add.nuc, ccgt: add.ccgt + (real ? 0 : P.newGas[i]), gt: add.gt };
    o.bats = [real ? { gw: INST[y].bat, gwh: y === 2025 ? 3 : 7.5 } : { gw: P.batGW[i], gwh: P.batGWh[i] }, { gw: add.bat, gwh: add.bat * (sc.batH || 4) }];
    o.inst = { on: (real ? b.cap.on[11] : P.on[i]) + add.on, off: (real ? b.cap.off[11] : P.off[i]) + add.off, pv: (real ? b.cap.pv[11] : P.pv[i]) + add.pv, nuc: add.nuc, bat: o.bats[0].gw + add.bat,
      lig: real ? INST[y].lig : INST[2026].lig * P.lig[i], coal: real ? INST[y].coal : INST[2026].coal * P.coal[i], gas: (real ? INST[y].gas : 36.2 + P.newGas[i]) + add.ccgt + add.gt };
    return o;
  }
  const run = (y, sc) => { const Y = year(y, sc), r = Model.run(Y); r.y = Y; return r; };
  return { load, year, run, YEARS, PATH, base, INST };
})();
if (typeof module !== 'undefined') module.exports = World;
