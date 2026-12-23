/* FAHRT FREI – Strecken (alle erfunden) und Berechnung des Streckenverlaufs */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U, DS = 5;

  // segs: [Länge m, Radius m (0 = gerade, + = Linkskurve, − = Rechtskurve), Steigung ‰]
  // stations: n Name, at = Haltepunkt der Zugspitze (H-Tafel), len = Bahnsteiglänge, big = großer Bahnhof, exp = Express hält
  const DEFS = [
    { id: 'lindental', name: 'Lindental-Bahn', tag: 'Flusstal · 14 km · bis 120 km/h', desc: 'Regionalstrecke durch ein grünes Tal: Dörfer, ein Tunnel, eine Flussbrücke. Ideal zum Einstieg.',
      theme: 'tal', elec: true, vmax: 120, block: 1300, cantK: 45, cf: 4.5, relief: 9, mtn: 55, wood: 0.5, freight: 16, seed: 11,
      segs: [[600, 0, 0], [500, 800, 2], [400, 0, 3], [600, -700, 4], [700, 0, 2], [500, 600, 0], [300, 0, -2], [700, -900, -3], [900, 0, 0], [600, 700, 5], [500, 0, 8], [800, -600, 6], [600, 0, 0], [500, 900, -4], [800, 0, -6], [600, -800, -3], [700, 0, 0], [500, 700, 2], [600, 0, 0], [700, -1000, 0], [900, 0, -2], [500, 800, 0], [800, 0, 0]],
      stations: [{ n: 'Lindental', at: 270, len: 225, exp: 1 }, { n: 'Mühlach', at: 2650, len: 225 }, { n: 'Auwiesen', at: 5050, len: 225 }, { n: 'Steinbrück', at: 7600, len: 225, exp: 1 }, { n: 'Rosenhang', at: 10200, len: 225 }, { n: 'Eichgrund', at: 12000, len: 225 }, { n: 'Talheim Hbf', at: 13900, len: 260, big: 1, exp: 1 }],
      limits: [[0, 60], [520, 100], [2100, 120], [5800, 90], [7700, 120], [13250, 80], [13650, 60]],
      tunnels: [[6400, 6950]], bridges: [[3380, 3520, 'fluss', 9]], cross: [1275, 9175, 11175], lake: [], city: [[13100, 14300]] },
    { id: 'seeufer', name: 'Seeufer-Linie', tag: 'Am See · 18 km · bis 140 km/h', desc: 'Immer am Wasser entlang: kleine Orte am Ufer, ein Tunnel durch die Landzunge und ein hoher Viadukt.',
      theme: 'see', elec: true, vmax: 140, block: 1500, cantK: 55, cf: 2.2, relief: 7, mtn: 30, wood: 0.44, freight: 18, seed: 23,
      segs: [[700, 0, 0], [600, -1200, 0], [900, 0, 0], [700, 1000, 0], [800, 0, 1], [600, -900, 0], [1000, 0, 0], [700, 1100, -1], [900, 0, 0], [600, -1000, 0], [800, 0, 3], [700, 900, 4], [600, 0, 0], [800, -1100, -4], [1000, 0, -3], [700, 1200, 0], [900, 0, 0], [600, -1000, 0], [800, 0, 0], [700, 1000, 0], [1100, 0, 0], [600, -1400, 0], [900, 0, 0]],
      stations: [{ n: 'Seehafen', at: 300, len: 230, big: 1, exp: 1 }, { n: 'Uferau', at: 2050, len: 225 }, { n: 'Schilfbach', at: 4950, len: 225 }, { n: 'Sonnbühl', at: 6750, len: 225, exp: 1 }, { n: 'Kapellen', at: 9350, len: 225 }, { n: 'Möwenstein', at: 11200, len: 225 }, { n: 'Weißenstrand', at: 14200, len: 225, exp: 1 }, { n: 'Hafenstadt Hbf', at: 17300, len: 280, big: 1, exp: 1 }],
      limits: [[0, 60], [600, 120], [2200, 140], [8300, 110], [10400, 140], [16300, 100], [16900, 60]],
      tunnels: [[8500, 8950]], bridges: [[12350, 12560, 'tal', 26]], cross: [9825, 15725], lake: [[1350, 8050, -1], [10350, 12120, -1], [12790, 15550, -1]], city: [[0, 900], [16500, 17700]] },
    { id: 'magistrale', name: 'Magistrale Nord–Süd', tag: 'Schnellfahrstrecke · 42 km · bis 300 km/h', desc: 'Lange Geraden, weite Bögen, große Brücken und zwei lange Tunnel. Hier zeigt der Schnellzug, was er kann.',
      theme: 'ebene', elec: true, vmax: 300, block: 4000, cantK: 330, cf: 6, relief: 6, mtn: 14, wood: 0.36, freight: 20, seed: 37,
      segs: [[1500, 0, 0], [1800, 5000, 0], [2500, 0, 2], [2000, -6000, 3], [3000, 0, 0], [2200, 7000, -3], [4000, 0, -2], [2500, -5000, 0], [3500, 0, 4], [2000, 6000, 6], [3000, 0, 0], [2400, -7000, -5], [3600, 0, -4], [2000, 5000, 0], [2500, 0, 0], [1800, -6000, 0], [1700, 0, 0]],
      stations: [{ n: 'Nordhafen Hbf', at: 480, len: 440, big: 1, exp: 1 }, { n: 'Wiesenfeld', at: 14800, len: 230 }, { n: 'Hohenbruck', at: 26600, len: 440, exp: 1 }, { n: 'Südstadt Hbf', at: 41300, len: 440, big: 1, exp: 1 }],
      limits: [[0, 80], [1200, 160], [3300, 250], [5800, 300], [24600, 200], [27400, 300], [37600, 200], [39900, 120], [40800, 80]],
      tunnels: [[8200, 10200], [29000, 30200]], bridges: [[18200, 18700, 'tal', 34], [35000, 35280, 'fluss', 12]], cross: [], lake: [], city: [[0, 1700], [40000, 42000]] },
    { id: 'felsenpass', name: 'Felsenpass-Bahn', tag: 'Gebirge · 11 km · bis 80 km/h', desc: 'Steile Rampen, enge Bögen, drei Tunnel und zwei Viadukte. Hier zählt Gefühl für Kraft und Bremse.',
      theme: 'berg', elec: true, vmax: 80, block: 1100, cantK: 32, cf: 7, relief: 16, mtn: 150, wood: 0.56, freight: 8, seed: 51,
      segs: [[500, 0, 0], [400, 400, 8], [500, 0, 15], [450, -350, 22], [400, 0, 6], [500, 380, 25], [300, 0, 20], [450, -400, 24], [600, 0, 5], [400, 350, 26], [500, 0, 22], [450, -380, 20], [700, 0, 4], [400, 400, -10], [500, 0, -22], [450, -350, -25], [400, 0, -6], [500, 380, -22], [600, 0, -18], [400, -420, -20], [500, 0, -5], [450, 400, -8], [700, 0, 0]],
      stations: [{ n: 'Talgrund', at: 260, len: 225, exp: 1 }, { n: 'Felsbach', at: 2110, len: 225 }, { n: 'Hochalm', at: 4000, len: 225 }, { n: 'Passhöhe', at: 5950, len: 225, exp: 1 }, { n: 'Lärchenwald', at: 7760, len: 225 }, { n: 'Klammstein', at: 9760, len: 225 }, { n: 'Bergheim', at: 10800, len: 225, big: 1, exp: 1 }],
      limits: [[0, 50], [420, 80], [1850, 70], [3050, 80], [5450, 60], [6150, 80], [9900, 70], [10350, 50]],
      tunnels: [[2800, 3040], [4520, 4980], [8420, 8980]], bridges: [[1450, 1650, 'tal', 30], [6600, 6800, 'tal', 38]], cross: [520], lake: [], city: [] },
  ];

  function blur(a, w, passes) {
    const n = a.length;
    for (let p = 0; p < passes; p++) {
      const cp = Float64Array.from(a); let sum = 0;
      for (let i = -w; i <= w; i++) sum += cp[U.clamp(i, 0, n - 1)];
      for (let i = 0; i < n; i++) { a[i] = sum / (2 * w + 1); sum += cp[U.clamp(i + w + 1, 0, n - 1)] - cp[U.clamp(i - w, 0, n - 1)]; }
    }
    return a;
  }

  function build(def) {
    let len = 0; for (const s of def.segs) len += s[0];
    const n = Math.floor(len / DS) + 1;
    const kv = new Float64Array(n), gr = new Float64Array(n), px = new Float64Array(n), py = new Float64Array(n), pz = new Float64Array(n), hd = new Float64Array(n);
    let i = 0, acc = 0;
    for (const sg of def.segs) { acc += sg[0]; const k = sg[1] ? 1 / sg[1] : 0; for (; i < n && i * DS < acc; i++) { kv[i] = k; gr[i] = sg[2] / 1000; } }
    for (; i < n; i++) { kv[i] = 0; gr[i] = 0; }
    blur(kv, def.vmax > 200 ? 30 : 9, 2); blur(gr, def.vmax > 200 ? 50 : 22, 2);
    for (i = 1; i < n; i++) {
      hd[i] = hd[i - 1] + (kv[i - 1] + kv[i]) * 0.5 * DS;
      const hm = (hd[i - 1] + hd[i]) * 0.5;
      px[i] = px[i - 1] + Math.sin(hm) * DS; pz[i] = pz[i - 1] + Math.cos(hm) * DS; py[i] = py[i - 1] + (gr[i - 1] + gr[i]) * 0.5 * DS;
    }
    const P = { def, id: def.id, len: (n - 1) * DS, n, DS, kv, gr, px, py, pz, hd, theme: def.theme };
    const fi = (s) => U.clamp(s / DS, 0, n - 1.0001);
    const at = (arr, s) => { const f = fi(s), a = f | 0; return arr[a] + (arr[a + 1] - arr[a]) * (f - a); };
    P.at = at;
    P.cantAt = (s) => U.clamp(at(kv, s) * def.cantK, -0.105, 0.105);
    P.cantI = (j) => U.clamp(kv[j] * def.cantK, -0.105, 0.105);
    // Punkt auf der Strecke; lat = Abstand nach links (m), ohne Überhöhung
    P.pos = function (s, lat, out) {
      const f = fi(s), a = f | 0, t = f - a, h = hd[a] + (hd[a + 1] - hd[a]) * t;
      out.x = px[a] + (px[a + 1] - px[a]) * t + Math.cos(h) * lat; out.z = pz[a] + (pz[a + 1] - pz[a]) * t - Math.sin(h) * lat;
      out.y = py[a] + (py[a + 1] - py[a]) * t; out.h = h;
      return out;
    };
    P.hAt = (s) => at(hd, s); P.yAt = (s) => at(py, s); P.gAt = (s) => at(gr, s); P.kAt = (s) => at(kv, s);

    // ----- Bahnhöfe -----
    P.stations = def.stations.map((st, k) => ({ idx: k, name: st.n, h: st.at, len: st.len, p0: st.at - st.len + 14, p1: st.at + 14, c: st.at - st.len / 2 + 14, big: !!st.big, exp: !!st.exp }));
    P.tunnels = def.tunnels; P.bridges = def.bridges; P.cross = def.cross;
    P.inTunnel = (s) => { for (const t of def.tunnels) if (s >= t[0] && s <= t[1]) return t; return null; };
    P.inBridge = (s) => { for (const b of def.bridges) if (s >= b[0] && s <= b[1]) return b; return null; };

    // ----- Gelände-Vorgaben je Abtastpunkt -----
    const cf = new Float32Array(n), tun = new Uint8Array(n), brd = new Uint8Array(n), stn = new Float32Array(n), town = new Float32Array(n), lakeF = new Float32Array(n), lakeS = new Int8Array(n), lakeY = new Float32Array(n), xr = new Float32Array(n);
    for (i = 0; i < n; i++) {
      const s = i * DS;
      let c = (U.fbm(s / 650 + def.seed, 3.7, 3) - 0.5) * 2 * def.cf;
      let sf = 0, tw = 0;
      for (const st of P.stations) {
        const d = Math.abs(s - st.c);
        sf = Math.max(sf, U.smooth(st.len / 2 + 240, st.len / 2 + 50, d));
        tw = Math.max(tw, st.big ? U.smooth(900, 350, d) : 0.75 * U.smooth(430, 140, d));
      }
      for (const z of def.city) tw = Math.max(tw, U.smooth(0, 150, Math.min(s - z[0], z[1] - s)));
      c = U.lerp(c, -0.15, sf);
      let xf = 0; for (const x of def.cross) xf = Math.max(xf, U.smooth(90, 25, Math.abs(s - x)));
      c = U.lerp(c, -0.12, xf);
      def.bridges.forEach((b, k) => {
        const ramp = b[2] === 'fluss' ? 45 : 150, d = s < b[0] ? b[0] - s : s > b[1] ? s - b[1] : 0;
        if (d === 0) brd[i] = k + 1;
        c = U.lerp(c, -b[3], U.smooth(ramp, 0, d)); if (d < ramp) tw *= U.smooth(0, ramp, d);
      });
      for (const t of def.tunnels) {
        if (s >= t[0] && s <= t[1]) { tun[i] = 1; const q = (s - t[0]) / (t[1] - t[0]); c = 12 + Math.min(70, (t[1] - t[0]) / 9) * Math.pow(Math.sin(Math.PI * q), 0.6); tw = 0; }
        else { const d = s < t[0] ? t[0] - s : s - t[1]; if (d < 170) { c = U.lerp(c, 10.5, U.smooth(170, 10, d)); tw *= U.smooth(40, 170, d); } }
      }
      cf[i] = c; stn[i] = sf; town[i] = tw; xr[i] = xf;
    }
    for (const lk of def.lake) {
      let lv = 1e9; for (i = Math.floor(lk[0] / DS); i <= Math.min(n - 1, Math.ceil(lk[1] / DS)); i++) lv = Math.min(lv, py[i]);
      for (i = 0; i < n; i++) { const s = i * DS, f = U.smooth(0, 260, Math.min(s - lk[0], lk[1] - s)); if (f > lakeF[i]) { lakeF[i] = f; lakeS[i] = lk[2]; lakeY[i] = lv - 2.7; } }
    }
    Object.assign(P, { cf, tun, brd, stn, town, lakeF, lakeS, lakeY, xr });

    // ----- Fluss: Abstand zur Brücke und Höhe des Betts (damit das Tal auch weit weg vom Gleis offen bleibt) -----
    const rivD = new Float32Array(n).fill(1e6), rivY = new Float32Array(n);
    for (const b of def.bridges) { if (b[2] !== 'fluss') continue; const y = py[Math.round(b[0] / DS)] - b[3]; for (i = 0; i < n; i++) { const s = i * DS, d = s < b[0] ? b[0] - s : s > b[1] ? s - b[1] : 0; if (d < rivD[i]) { rivD[i] = d; rivY[i] = y; } } }
    Object.assign(P, { rivD, rivY });

    // ----- Signale: hinter jedem Bahnsteig ein Ausfahrsignal, dazwischen Blocksignale -----
    const sig = [], exits = P.stations.map((st) => ({ s: st.h + 55, st: st.idx, exit: true }));
    const bad = (s) => { for (const t of def.tunnels) if (s > t[0] - 30 && s < t[1] + 90) return t[0] - 70; for (const b of def.bridges) if (s > b[0] - 20 && s < b[1] + 20) return b[0] - 40; return s; };
    exits.forEach((e, k) => {
      sig.push(e);
      if (k + 1 < exits.length) { const d = exits[k + 1].s - e.s, nb = Math.max(1, Math.round(d / def.block)); for (let j = 1; j < nb; j++) sig.push({ s: Math.round(bad(e.s + (j * d) / nb) / 10) * 10, st: -1, exit: false }); }
    });
    sig.sort((a, b) => a.s - b.s); sig.forEach((g, k) => { g.idx = k; g.name = (g.exit ? 'N' : 'B') + (k + 1); });
    P.signals = sig;

    // ----- Geschwindigkeiten -----
    P.baseLimits = def.limits.map((l) => [l[0], l[1]]);
    P.setLimits = function (tsr) {          // tsr: zusätzliche Langsamfahrstellen [s0, s1, v]
      let L = P.baseLimits.map((l) => l.slice());
      const base = (s) => { let v = L[0][1]; for (const l of P.baseLimits) if (l[0] <= s) v = l[1]; return v; };
      for (const t of tsr || []) {
        L = L.filter((l) => l[0] <= t[0] || l[0] >= t[1]);
        L.push([t[0], Math.min(t[2], base(t[0])), 1], [t[1], base(t[1])]);
      }
      L.sort((a, b) => a[0] - b[0]); P.limits = L;
    };
    P.setLimits(null);
    P.limitAt = (s) => { let v = P.limits[0][1]; for (const l of P.limits) { if (l[0] <= s) v = l[1]; else break; } return v; };

    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, minY = 1e9, maxY = -1e9;
    for (i = 0; i < n; i++) { minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]); minZ = Math.min(minZ, pz[i]); maxZ = Math.max(maxZ, pz[i]); minY = Math.min(minY, py[i]); maxY = Math.max(maxY, py[i]); }
    P.bbox = { minX, maxX, minZ, maxZ, minY, maxY };
    return P;
  }

  const cache = {};
  ZS.Routes = { DEFS, DS, get: (id) => cache[id] || (cache[id] = build(DEFS.find((d) => d.id === id) || DEFS[0])) };
})();
