// Merit-Order-Modell des deutschen Strommarkts: 8760 Stunden je Jahr, reines JavaScript ohne Abhängigkeiten.
// Eingang sind echte Stundenwerte (Last, Wind, Sonne, Nachbarländer). Echte Preise fließen NICHT in die Rechnung ein.
const Model = (() => {
  const H = 8760, MD = [31,28,31,30,31,30,31,31,30,31,30,31];
  const month = new Uint8Array(H), mStart = [];
  { let h = 0; MD.forEach((d, m) => { mStart.push(h); for (let i = 0; i < d * 24; i++) month[h++] = m; }); }
  const P0 = -150, P1 = 1500, PN = P1 - P0 + 1;
  // Brennstoffpreise je Monat. Gas TTF €/MWh, CO2 €/t, Kohle €/MWh Brennstoff
  const FUEL = {
    2025: { gas:[48.3,50.5,41.7,35.5,35.1,36.9,33.9,32.7,32.2,31.9,30.3,27.5], co2:[77,76,70,64,71,73,71,72,76,79,81,84], coal:[15.1,13.9,13,12.5,12.3,12.8,13.1,12,11.5,11.7,12,11.9] },
    2026: { gas:[34.11,32.50,52.87,44.98,47.09,44.97,53.22,61.96,75.28,86.21,88.42,74.99], co2:[88,73,70,73,75,77,80,82.3,85.6,87,85,83], coal:[12.3,12.5,14.5,14.5,14.7,14.8,15.3,16.1,17,17.5,18,17.8] }
  };
  // Stellgrößen, an 2026 angepasst (siehe fit.js)
  const TH = /*TH*/{kc:0.9348,ligE0:0.4566,ligE1:0.3367,ligMin:0.3513,coE0:0.4733,coE1:0.3721,coMin:0.2232,chp:2.696,chpW:1.4192,chpK:0.4408,gE0:0.5585,gE1:0.3873,gCap:25.8607,gtE0:0.4235,gtE1:0.2196,gtCap:2.1076,gMk:0.0845,gtMk:0.3734,scA:1.6179,scW:12.6762,k0:0.1124,k1:0.4813,k2:0.6834,k3:0.7956,k4:1.0934,k5:1.5106,k6:1.153,ramp:0.6303,fW:3.4275,gx:0.9963,fE:0.1576,fR:0.5488,fSea:-0.8035,SL:3.9062,NTC:15.1029,neg:0.2,vom:3.7272,balance:2.3702,fHy:-19.9623,pk:0.0,stm:8.402,pump:1.5}/*TH*/;
  const EF = { lig:.399, coal:.338, gas:.202, oil:.267 };
  const mc = (f, ef, co, eta, v) => (f + ef * co) / eta + v;
  // Tageswerte aus Monatsmitteln, stetig und mittelwerttreu
  function daily(mm) { const a = [...mm], out = new Float64Array(365); for (let k = 0; k < 12; k++) { let d = 0; for (let m = 0; m < 12; m++) { let s = 0; for (let i = 0; i < MD[m]; i++, d++) { const x = (i + .5) / MD[m] - .5, o = x < 0 ? Math.max(0, m - 1) : Math.min(11, m + 1), w = Math.abs(x); out[d] = a[m] * (1 - w) + a[o] * w; s += out[d]; } a[m] += mm[m] - s / MD[m]; } } return out; }
  const WINT = [1,1,.7,.35,.15,.05,0,0,.1,.4,.8,1];
  // Angebotsblöcke eines Tages: [Technik, GW, Gebot €/MWh]
  function blocks(y, m, gas, co, cp, th) {
    const B = [], add = (t, gw, p) => { if (gw > 1e-6) B.push([t, gw, p]); };
    const spread = (t, gw, n, e0, e1, f, bid) => { for (let i = 0; i < n; i++) { const x = (i + .5) / n, p = f(e0 + (e1 - e0) * x); add(t, gw / n, bid ? bid(p, x) : p); } };
    add('oth', y.oth[m], -90); add('hyd', y.hyd[m], -70); add('bio', y.bio[m], -40);
    const nuc = y.cap.nuc * .9; add('nuc', nuc * .4, -20); add('nuc', nuc * .6, 11);
    const lig = y.lig[m], coal = y.coal[m] * th.kc, lm = lig * th.ligMin, cm = coal * th.coMin;
    add('lig', lm * .5, -12); add('lig', lm * .5, 5); spread('lig', lig - lm, 8, th.ligE0, th.ligE1, e => mc(5.5, EF.lig, co, e, 3));
    add('coal', cm, 10); spread('coal', coal - cm, 6, th.coE0, th.coE1, e => mc(cp, EF.coal, co, e, 4));
    const chp = Math.min(th.chp + th.chpW * WINT[m], th.gCap * .8), k = y.gasK;
    for (let i = 0; i < 6; i++) add('ccgt', chp / 6, mc(gas, EF.gas, co, .56, 3) * (th.chpK * (.25 + .15 * i)));
    spread('ccgt', th.gCap * k - chp, 10, th.gE0, th.gE1, e => mc(gas, EF.gas, co, e, th.vom), (p, x) => p * (1 + th.gMk * x * x));
    if (y.cap.ccgt > 0) spread('ccgt', y.cap.ccgt * .9, 4, .61, .58, e => mc(gas, EF.gas, co, e, th.vom));
    spread('gt', th.gtCap * k, 8, th.gtE0, th.gtE1, e => mc(gas, EF.gas, co, e, 5), (p, x) => p * (1 + th.gtMk * x * x));
    for (let i = 0; i < 4; i++) if (y.cap.flex) add('flex', y.cap.flex / 4, 120 + 33 * i); // Industrie, die gegen Bezahlung Last senkt
    if (y.cap.gt > 0) spread('gt', y.cap.gt * .92, 3, .40, .38, e => mc(gas, EF.gas, co, e, 5));
    // Knappheit: Reserven, Ölanlagen und Verbraucher, die bei hohen Preisen abschalten
    const g0 = mc(gas, EF.gas, co, th.gtE1, 5) * (1 + th.gtMk);
    for (let i = 0; i < 10; i++) add(i < 2 ? 'oil' : 'flex', th.scW / 10, Math.min(1450, g0 * (1 + th.scA * Math.pow((i + 1) / 10, 1.6) * 2)));
    for (let i = 0; i < 6; i++) if (y.dsm) add('flex', y.dsm / 6, 100 + 30 * i); // neue Verbraucher, die bei hohen Preisen pausieren
    return B.sort((a, b) => a[2] - b[2]);
  }
  const q = new Float64Array(PN);
  function table(B, th, out, off) {
    q.fill(0);
    const add = (p, gw, w) => { const a = Math.max(0, Math.floor(p - w - P0)), b = Math.min(PN - 1, Math.ceil(p + w - P0)); if (b <= a) { q[Math.min(PN - 1, a)] += gw; return; } const n = b - a; for (let i = a + 1; i <= b; i++) q[i] += gw / n; };
    for (const b of B) add(b[2], b[1], b[2] < 20 ? 6 : 5);
    const k = th.neg; add(-.5, 10 * k, 1); add(-5, 12 * k, 4); add(-20, 14 * k, 14); add(-75, 60, 45); // Abregelung von Ökostrom
    let s = -(36 * k + 60); for (let i = 0; i < PN; i++) { s += q[i]; out[off + i] = s; }
  }
  const TB = new Float32Array(365 * PN);

  // y: { load,on,off,pv (GW, fertig skaliert), fo, hyd,bio,oth,lig,coal je Monat, gas,co2,coalP je Monat, cap:{nuc,ccgt,gt}, gasK, pump, bats:[{gw,gwh}], foRef }
  function run(y, th = TH, light) {
    const gD = y.gasD || daily(y.gas), cD = daily(y.co2), pD = daily(y.coalP), BL = [];
    for (let d = 0; d < 365; d++) { const b = blocks(y, month[d * 24], gD[d], cD[d], pD[d], th); BL.push(b); table(b, th, TB, d * PN); }
    const KN = [th.k0, th.k1, th.k2, th.k3, th.k4, th.k5, th.k6];
    const res = new Float64Array(H), pf = new Float64Array(H), price = new Float64Array(H), stor = new Float64Array(H);
    const FO = new Float64Array(H), cF = new Float64Array(H + 1); // Restlast der Nachbarn; Alpen/Osten (fe) und kurze Spitzen eigens gewichtet
    for (let h = 0; h < H; h++) { FO[h] = y.fo[h] + th.fE * (y.fe[h] - 22); cF[h + 1] = cF[h] + FO[h]; }
    for (let h = 0; h < H; h++) { const d = h / 24 | 0, m = month[h], fa = Math.max(0, h - 9), fb = Math.min(H, h + 10);
      res[h] = y.load[h] - y.on[h] - y.off[h] - y.pv[h] + th.balance;
      const g = 100 * Math.pow(mc(gD[d], EF.gas, cD[d], .52, 3) / 100, th.gx), f = Math.min(5.99, Math.max(0, (FO[h] + th.fR * (FO[h] - (cF[fb] - cF[fa]) / (fb - fa)) + th.fHy * WINT[m] + th.fW * (14 - y.wa[m]) + 8) / 16)), i = f | 0; // Knappheit bei den Nachbarn, 16-GW-Stufen
      pf[h] = g * (KN[i] + (KN[i + 1] - KN[i]) * (f - i)) + th.fSea * WINT[m]; }
    // Anfahrkosten: kurze Spitzen werden teurer, kurze Täler billiger als der Tagesschnitt (±9 Stunden), steile Abend- und Morgenspitzen zusätzlich (±3 Stunden)
    const cum = new Float64Array(H + 1), KS = 1 + th.ramp * 18 / 19 + th.pk * 6 / 7; // KS: Speicher glätten auch diesen Aufschlag
    for (let h = 0; h < H; h++) cum[h + 1] = cum[h] + res[h];
    for (let h = 0; h < H; h++) { const x = res[h], a = Math.max(0, h - 9), b = Math.min(H, h + 10), c = Math.max(0, h - 3), e = Math.min(H, h + 4); res[h] = x + th.ramp * (x - (cum[b] - cum[a]) / (b - a)) + th.pk * (x - (cum[e] - cum[c]) / (e - c)); }
    const SL = th.SL, N = th.NTC;
    const imp = (p, h) => { const g = p - pf[h], x = g / (SL * (1 + Math.max(0, pf[h]) / 150)); return x > N ? N : x < -N ? -N : x; };
    const solve = (r, h) => { const o = (h / 24 | 0) * PN; let lo = 0, hi = PN - 1; if (TB[o + hi] + imp(P1, h) < r) return P1; while (lo < hi) { const k = lo + hi >> 1; TB[o + k] + imp(P0 + k, h) >= r ? hi = k : lo = k + 1; }
      if (!lo) return P0; const a = TB[o + lo - 1] + imp(P0 + lo - 1, h), b = TB[o + lo] + imp(P0 + lo, h); return P0 + lo - 1 + (b > a ? (r - a) / (b - a) : 1); };
    for (let h = 0; h < H; h++) price[h] = solve(res[h], h);
    // Speicher: jeden Tag billig laden und teuer entladen, solange der Abstand die Verluste deckt
    const net = new Float64Array(24), soc = new Float64Array(25);
    for (const u of [{ gw: th.pump, gwh: th.pump * 6.4, eta: .76 }, ...y.bats]) { if (!(u.gw > 0)) continue; const eta = u.eta || .87, step = Math.max(.25, u.gwh / 20);
      for (let d = 0; d < 365; d++) { const s = d * 24; net.fill(0); soc.fill(u.gwh / 2);
        for (let it = 0; it < 120; it++) { let bi = -1, bj = -1, best = th.stm;
          for (let i = 0; i < 24; i++) { if (net[i] < 0 || net[i] + step > u.gw + 1e-9 && net[i] > 0) continue; const pi = price[s + i] >= 0 ? price[s + i] / eta : price[s + i];
            if (step > u.gw + 1e-9 && net[i] > 0) continue;
            let mx = -1e9, mn = 1e9;
            for (let j = i + 1; j < 24; j++) { if (soc[j] > mx) mx = soc[j]; if (mx + step > u.gwh + 1e-9) break; if (net[j] > 0 || (net[j] < 0 && -net[j] + step > u.gw + 1e-9)) continue; const v = price[s + j] - pi; if (v > best) { best = v; bi = i; bj = j; } }
            for (let j = i - 1; j >= 0; j--) { if (soc[j + 1] < mn) mn = soc[j + 1]; if (mn - step < -1e-9) break; if (net[j] > 0 || (net[j] < 0 && -net[j] + step > u.gw + 1e-9)) continue; const v = price[s + j] - pi; if (v > best) { best = v; bi = i; bj = j; } } }
          if (bi < 0) break;
          const a = s + bi, b = s + bj; net[bi] += step; net[bj] -= step;
          if (bi < bj) for (let k = bi + 1; k <= bj; k++) soc[k] += step; else for (let k = bj + 1; k <= bi; k++) soc[k] -= step;
          res[a] += step / eta * KS; stor[a] += step / eta; res[b] -= step * KS; stor[b] -= step; price[a] = solve(res[a], a); price[b] = solve(res[b], b);
        } } }
    const imps = new Float64Array(H); for (let h = 0; h < H; h++) imps[h] = imp(price[h], h);
    return light ? { price, imps } : finish(y, price, stor, imps, BL);
  }
  const EFM = { lig: EF.lig / .37, coal: EF.coal / .40, ccgt: EF.gas / .53, gt: EF.gas / .35, oil: EF.oil / .33 };
  function finish(y, price, stor, imps, BL) {
    const gen = { on:0, off:0, pv:0, oth:0, bio:0, hyd:0, nuc:0, lig:0, coal:0, ccgt:0, gt:0, oil:0, flex:0 }, setter = {}, day = new Float64Array(365), mon = new Float64Array(12);
    let co2 = 0, cost = 0, neg = 0, hi = 0, top = 0, im = 0, ex = 0, curt = 0, avg = 0, max = -1e9, spread = 0, L = 0;
    for (let h = 0; h < H; h++) { const p = price[h], d = h / 24 | 0, B = BL[d], x = imps[h]; x > 0 ? im += x : ex -= x;
      const re = y.on[h] + y.off[h] + y.pv[h]; let need = y.load[h] + stor[h] - x, use = re;
      if (p < 0) { neg++; let must = 0; for (const b of B) if (b[2] <= p) must += b[1]; use = Math.max(0, Math.min(re, need - must)); curt += re - use; }
      const f = re ? use / re : 0; gen.on += y.on[h] * f; gen.off += y.off[h] * f; gen.pv += y.pv[h] * f; need -= use;
      let last = 're'; for (const b of B) { if (need <= 0) break; const v = b[1] < need ? b[1] : need; gen[b[0]] += v; need -= v; last = b[0]; if (EFM[last]) co2 += v * EFM[last]; }
      setter[last] = (setter[last] || 0) + 1; if (p > 200) hi++; if (p > 500) top++;
      cost += p * y.load[h]; L += y.load[h]; day[d] += p / 24; mon[month[h]] += p / (MD[month[h]] * 24); avg += p / H; if (p > max) max = p; }
    for (let d = 0; d < 365; d++) { let a = 1e9, b = -1e9; for (let i = 0; i < 24; i++) { const p = price[d * 24 + i]; if (p < a) a = p; if (p > b) b = p; } spread += (b - a) / 365; }
    let eve = 0; for (let d = 0; d < 365; d++) { const a = d * 24 + (d >= 87 && d < 297 ? 17 : 18); for (let h = a; h < a + 4; h++) eve += price[h]; } // Abend: 18 bis 22 Uhr Ortszeit
    for (const k in gen) gen[k] /= 1000;
    const peak = Float64Array.from(price).sort().slice(-100).reduce((s, v) => s + v, 0) / 100; // Mittel der 100 teuersten Stunden
    return { price, stor, imps, BL, gen, setter, day, mon, avg, max, neg, hi, top, spread, co2: co2 / 1000, cost: cost / 1e6, eve: eve / 1460, load: L / 1000, im: im / 1000, ex: ex / 1000, curt: curt / 1000, peak, rev: revenue(y, price) };
  }
  // Was 1 GW Neubau im Jahr am Markt verdient (Mrd. €, nach Brennstoff und CO₂)
  function revenue(y, price) {
    const r = { nuc:0, ccgt:0, gt:0, bat:0, psp:0, flex:0, on:0, off:0, pv:0 }, gD = y.gasD || daily(y.gas), cD = daily(y.co2), I = y.inst || { on:1, off:1, pv:1 };
    for (let d = 0; d < 365; d++) { const a = mc(gD[d], EF.gas, cD[d], .595, 3), b = mc(gD[d], EF.gas, cD[d], .39, 5), s = d * 24;
      for (let h = s; h < s + 24; h++) { const p = price[h], q = Math.max(0, p); for (const k of ['on','off','pv']) r[k] += q * y[k][h] / I[k];
        r.nuc += .9 * Math.max(0, p - 11); r.ccgt += .9 * Math.max(0, p - a); r.gt += .92 * Math.max(0, p - b); r.flex += Math.max(0, p - 170); }
      const o = Array.from(price.slice(s, s + 24)).sort((u, v) => u - v);
      for (let i = 0; i < 5; i++) { const lo = o[i], hi = o[23 - i]; if (i < 4) r.bat += Math.max(0, hi - (lo > 0 ? lo / .87 : lo)); r.psp += Math.max(0, hi - (lo > 0 ? lo / .76 : lo)); } }
    for (const k in r) r[k] /= 1e6; return r;
  }
  // Güte: Anteil des Preises, der getroffen wird = 1 − Summe |Fehler| / Summe |echter Preis|
  function score(sim, real, n) { const f = w => { let e = 0, s = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0, k = 0; for (let a = 0; a < n; ) { const z = Math.min(n, w === 720 ? mStart[month[a] + 1] || H : a + w); let u = 0, v = 0; for (let h = a; h < z; h++) { u += sim[h]; v += real[h]; } u /= z - a; v /= z - a; const g = z - a; e += g * Math.abs(u - v); s += g * Math.abs(v); k++; sx += u; sy += v; xx += u * u; yy += v * v; xy += u * v; a = z; }
      return { hit: 1 - e / s, r: (k * xy - sx * sy) / Math.sqrt((k * xx - sx * sx) * (k * yy - sy * sy)) }; };
    return { hour: f(1), day: f(24), week: f(168), month: f(720), year: f(H) }; }
  return { run, blocks, score, daily, TH, FUEL, H, MD, month, mStart, WINT };
})();
if (typeof module !== 'undefined') module.exports = Model;
