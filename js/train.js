/* FAHRT FREI – Züge (alle erfunden): Daten, Wagenkästen, Lackierung, Führerstand */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U, Gf = ZS.Gfx;

  // mass t · f0 Anfahrzugkraft kN · power kW · brake/ebrake m/s² · lag = Zeit, bis die Bremse greift · res: Fahrwiderstand (je t, je t·v, Luft)
  const TRAINS = [
    { id: 'falke', name: 'FALKE R4', kind: 'Regionalzug', desc: 'Wendiger Triebzug für den Nahverkehr. Zieht flott an und bremst gut – ideal zum Lernen.', vmax: 160, mass: 168, f0: 215, power: 3200, brake: 1.05, ebrake: 1.35, lag: 1.1, res: [12, 0.09, 6.2],
      c1: 0xc9261c, c2: 0xf1f0ec, op: 'TALBAHN', cons: ['A', 'M', 'M', 'B'], carLen: 24.6, nose: 'regio', elec: true },
    { id: 'pfeil', name: 'STURMPFEIL 300', kind: 'Hochgeschwindigkeitszug', desc: 'Acht Wagen, 300 km/h. Braucht lange Bremswege – wer hier fährt, muss weit vorausschauen.', vmax: 300, mass: 440, f0: 300, power: 8800, brake: 0.95, ebrake: 1.25, lag: 1.5, res: [11, 0.07, 9.4],
      c1: 0x1c4fb4, c2: 0xf4f4f1, op: 'NORDSTERN', cons: ['A', 'M', 'M', 'M', 'M', 'M', 'M', 'B'], carLen: 25.2, nose: 'speed', elec: true },
    { id: 'dachs', name: 'DACHS D2', kind: 'Dieseltriebwagen', desc: 'Kleiner Zweiteiler mit Dieselmotor. Gemütlich, wenig Leistung – am Berg zählt jeder Schwung.', vmax: 120, mass: 88, f0: 105, power: 780, brake: 1.0, ebrake: 1.3, lag: 1.1, res: [14, 0.1, 4.6],
      c1: 0x1f7f58, c2: 0xefe6cc, op: 'LANDBAHN', cons: ['A', 'B'], carLen: 23.4, nose: 'regio', elec: false },
    { id: 'bison', name: 'BISON G6', kind: 'Güterzug', desc: 'Schwere Lok mit langem Güterzug. Kommt langsam in Fahrt und braucht sehr lange zum Bremsen.', vmax: 100, mass: 88, wagonMass: 72, f0: 300, power: 6400, brake: 0.55, ebrake: 0.78, lag: 3.2, res: [14, 0.05, 5.5],
      c1: 0x1f4f78, c2: 0xe9b01f, op: 'KOMPASS CARGO', cons: ['L'], carLen: 19.2, nose: 'lok', elec: true, freight: true },
  ];
  const PROF = {
    regio: [[1.38, 0.42], [1.47, 0.95], [1.47, 2.75], [1.4, 3.35], [1.1, 3.78], [0.55, 3.98], [0, 4.03]],
    speed: [[1.3, 0.38], [1.46, 1.0], [1.47, 2.6], [1.36, 3.25], [1.0, 3.68], [0.5, 3.86], [0, 3.9]],
    lok: [[1.42, 0.5], [1.5, 1.0], [1.5, 3.0], [1.42, 3.5], [1.1, 3.85], [0.5, 4.02], [0, 4.05]],
  };
  const NOSE = {
    regio: { len: 2.3, w0: 0.74, h0: 0.82, pw: 0.7, ph: 0.8, lift: 0.3, eye: [0, 2.72, 1.75] },
    speed: { len: 6.8, w0: 0.22, h0: 0.36, pw: 0.75, ph: 1.0, lift: 0.25, eye: [0, 2.62, 5.0] },
    lok: { len: 1.2, w0: 0.9, h0: 0.94, pw: 0.8, ph: 0.8, lift: 0.1, eye: [-0.55, 2.9, 1.5] },
  };
  const GAP = 0.9, WAGONS = ['container', 'kessel', 'schuett', 'gedeckt'], WLEN = { container: 19.4, kessel: 16.4, schuett: 14.4, gedeckt: 17.6 };

  // Zusammenstellung: Liste der Wagen mit Abstand der Wagenmitte von der Zugspitze
  function consist(def, route) {
    const cars = []; let off = 0;
    const add = (type, len) => { cars.push({ type, len, off: off + len / 2 }); off += len + GAP; };
    for (const t of def.cons) add(t, def.carLen);
    let mass = def.mass;
    if (def.freight) { const r = U.rng(41), n = route ? route.def.freight : 14; for (let k = 0; k < n; k++) { const t = WAGONS[(r() * 4) | 0]; add(t, WLEN[t]); } mass += n * def.wagonMass; }
    return { cars, len: off - GAP, mass };
  }

  // ---------- Wagenkasten: Querschnitt entlang der Länge gezogen, mit geformter Nase ----------
  function ringOf(prof) {
    const ring = prof.map((p) => [p[0], p[1]]); for (let k = prof.length - 2; k >= 0; k--) ring.push([-prof[k][0], prof[k][1]]);
    const cum = [0]; for (let k = 1; k < ring.length; k++) cum.push(cum[k - 1] + Math.hypot(ring[k][0] - ring[k - 1][0], ring[k][1] - ring[k - 1][1]));
    return { ring, cum, total: cum[cum.length - 1] };
  }
  const TT = [0, 0.06, 0.16, 0.3, 0.48, 0.7, 1];
  function loft(len, prof, nf, nr) {
    const { ring, cum, total } = ringOf(prof), R = ring.length, secs = [];
    if (nf) for (const t of TT) secs.push({ z: len / 2 - nf.len * t, t, n: nf }); else secs.push({ z: len / 2, t: 1 });
    const zA = len / 2 - (nf ? nf.len : 0), zB = -len / 2 + (nr ? nr.len : 0);
    secs.push({ z: U.lerp(zA, zB, 0.33), t: 1 }, { z: U.lerp(zA, zB, 0.66), t: 1 });
    if (nr) for (let k = TT.length - 1; k >= 0; k--) secs.push({ z: -len / 2 + nr.len * TT[k], t: TT[k], n: nr }); else secs.push({ z: -len / 2, t: 1 });
    const pos = [], uv = [], idx = [], S = secs.length;
    const sp = (sec, k) => {
      let x = ring[k][0], y = ring[k][1];
      if (sec.n) { const n = sec.n, e = Math.sin((sec.t * Math.PI) / 2), w = n.w0 + (1 - n.w0) * Math.pow(e, n.pw), h = n.h0 + (1 - n.h0) * Math.pow(e, n.ph); x *= w; y = y > 1.15 ? 1.15 + (y - 1.15) * h : y + (1 - sec.t) * n.lift; }
      return [x, y, sec.z];
    };
    for (const sec of secs) for (let k = 0; k < R; k++) { const p = sp(sec, k); pos.push(p[0], p[1], p[2]); uv.push((sec.z + len / 2) / len, 0.2 + (0.8 * cum[k]) / total); }
    for (let j = 0; j < S - 1; j++) for (let k = 0; k < R - 1; k++) { const a = j * R + k, b = a + 1, c = a + R, d = c + 1; idx.push(a, c, b, b, c, d); }
    // Boden
    let base = pos.length / 3;
    for (const sec of secs) { const l = sp(sec, 0), r = sp(sec, R - 1); pos.push(l[0], l[1], l[2], r[0], r[1], r[2]); uv.push(0.3, 0.1, 0.3, 0.1); }
    for (let j = 0; j < S - 1; j++) { const a = base + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    // Stirnflächen
    for (const front of [true, false]) {
      const sec = front ? secs[0] : secs[S - 1], face = front ? nf : nr; base = pos.length / 3;
      const cuv = (x, y) => (face ? [0.125 + (front ? x : -x) * 0.075, 0.01 + (y / 4.2) * 0.17] : [0.3, 0.1]);
      let cy = 0; for (let k = 0; k < R; k++) cy += sp(sec, k)[1] / R;
      pos.push(0, cy, sec.z); uv.push(...cuv(0, cy));
      for (let k = 0; k < R; k++) { const p = sp(sec, k); pos.push(p[0], p[1], p[2]); uv.push(...cuv(p[0], p[1])); }
      for (let k = 0; k < R - 1; k++) { if (front) idx.push(base, base + 1 + k, base + 2 + k); else idx.push(base, base + 2 + k, base + 1 + k); }
      if (front) idx.push(base, base + R, base + 1); else idx.push(base, base + 1, base + R);       // unten schließen – sonst bleibt ein dreieckiges Loch in der Stirnseite
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // ---------- Lackierung (Farbe + Leuchtkarte für beleuchtete Fenster) ----------
  const hex = (h) => '#' + h.toString(16).padStart(6, '0');
  function livery(def, type) {
    const prof = PROF[def.nose], nose = NOSE[def.nose], len = def.carLen, Wc = 2048, Hc = 512, BH = Hc * 0.8, [c, g] = U.canvas(Wc, Hc), [c2, g2] = U.canvas(Wc, Hc);
    const { cum, total } = ringOf(prof);
    const vY = (y) => { for (let k = 1; k < prof.length; k++) if (y <= prof[k][1]) return (cum[k - 1] + ((y - prof[k - 1][1]) / (prof[k][1] - prof[k - 1][1] || 1)) * (cum[k] - cum[k - 1])) / total; return 0.5; };
    const m2u = (m) => m / len;                               // Meter → Anteil der Wagenlänge
    const rect = (ctx, u0, u1, y0, y1, col) => { const a = vY(y0), b = vY(y1); ctx.fillStyle = col; ctx.fillRect(u0 * Wc, (1 - b) * BH, (u1 - u0) * Wc, (b - a) * BH); ctx.fillRect(u0 * Wc, a * BH, (u1 - u0) * Wc, (b - a) * BH); };
    const text = (s, u, y, px, col) => {
      g.font = '900 ' + px + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col;
      g.save(); g.translate(u * Wc, (1 - vY(y)) * BH); g.scale(-1.9, 1); g.fillText(s, 0, 0); g.restore();
      g.save(); g.translate(u * Wc, vY(y) * BH); g.scale(1.9, -1); g.fillText(s, 0, 0); g.restore();
    };
    const c1 = hex(def.c1), cc2 = hex(def.c2), glass = '#141c26', lit = 'rgba(255,226,170,.85)';
    g.fillStyle = cc2; g.fillRect(0, 0, Wc, BH); g2.fillStyle = '#000'; g2.fillRect(0, 0, Wc, Hc);
    g.fillStyle = '#7f858c'; g.fillRect(0, vY(3.45) * BH, Wc, (1 - 2 * vY(3.45)) * BH);        // Dach
    const isA = type === 'A', loco = type === 'L', nl = m2u(nose.len);
    if (loco) {
      rect(g, 0, 1, 0.5, 3.45, c1); rect(g, 0, 1, 0.5, 1.0, '#26292e'); rect(g, 0, 1, 1.5, 1.75, cc2);
      for (let u = 0.26; u < 0.74; u += 0.012) rect(g, u, u + 0.007, 2.25, 3.05, '#15171a');     // Lüftergitter
      for (const e of [0, 1]) { const u0 = e ? 1 - m2u(2.7) : m2u(1.5), u1 = u0 + m2u(1.2); rect(g, u0, u1, 2.25, 3.1, glass); rect(g2, u0, u1, 2.25, 3.1, 'rgba(255,226,170,.25)'); }
      text(def.op, 0.5, 1.98, 30, cc2); text('G6 · 014', 0.14, 1.28, 15, '#d8dce0');
    } else {
      rect(g, 0, 1, 0.42, 0.92, '#26292e'); rect(g, 0, 1, 1.22, 1.58, c1); rect(g, 0, 1, 1.7, 2.74, glass);
      const doors = isA ? [0.23, 0.72] : [0.2, 0.8], dw = m2u(1.5) / 2, end = isA ? 1 - nl - m2u(2.6) : 0.975;
      for (let u = 0.03; u < end - m2u(1.5); u += m2u(1.78)) {                                    // Fensterscheiben
        if (doors.some((d) => u + m2u(1.5) > d - dw - 0.004 && u < d + dw + 0.004)) continue;
        rect(g, u, u + m2u(1.5), 1.78, 2.66, '#22303f'); rect(g2, u, u + m2u(1.5), 1.78, 2.66, lit);
      }
      for (const d of doors) { rect(g, d - dw, d + dw, 0.95, 3.0, c1); rect(g, d - dw + 0.004, d - 0.002, 1.75, 2.75, glass); rect(g, d + 0.002, d + dw - 0.004, 1.75, 2.75, glass); rect(g2, d - dw + 0.004, d + dw - 0.004, 1.75, 2.75, 'rgba(255,226,170,.5)'); rect(g, d - 0.0012, d + 0.0012, 0.95, 3.0, '#111'); }
      text(def.op, isA ? 0.47 : 0.5, 1.4, 22, cc2); text(def.name, isA ? 0.47 : 0.5, 3.12, 15, '#5c636b');
      if (isA) {
        const n0 = 1 - nl - m2u(def.nose === 'speed' ? 1.0 : 2.3);
        if (def.nose === 'speed') {
          g.fillStyle = c1; for (const sd of [0, 1]) { const ya = sd ? vY(0.42) * BH : (1 - vY(0.42)) * BH, yb = sd ? vY(3.4) * BH : (1 - vY(3.4)) * BH; g.beginPath(); g.moveTo((n0 - 0.09) * Wc, ya); g.lineTo(Wc, ya); g.lineTo(Wc, yb); g.lineTo((n0 + 0.02) * Wc, yb); g.fill(); }
          g.fillStyle = c1; g.fillRect((1 - nl * 0.3) * Wc, 0, nl * 0.3 * Wc, BH);
          // Frontscheibe liegt auf der schrägen Nase (Dachmitte des Bandes)
          const x0 = (1 - nl * 0.74) * Wc, x1 = (1 - nl * 0.28) * Wc, y0 = 0.33 * BH, y1 = 0.67 * BH; g.fillStyle = glass;
          g.beginPath(); g.moveTo(x0, 0.43 * BH); g.quadraticCurveTo(x0, y0, x0 + 60, y0 + 6); g.lineTo(x1, 0.4 * BH); g.lineTo(x1, 0.6 * BH); g.lineTo(x0 + 60, y1 - 6); g.quadraticCurveTo(x0, y1, x0, 0.57 * BH); g.fill();
          rect(g, n0 - m2u(0.3), n0 + m2u(0.9), 1.95, 2.7, glass);
        } else {
          rect(g, n0, 1, 0.42, 3.45, c1); g.fillStyle = c1; g.fillRect(n0 * Wc + 30, vY(3.45) * BH, Wc, (1 - 2 * vY(3.45)) * BH);
          rect(g, n0 + m2u(0.5), n0 + m2u(1.7), 1.85, 2.8, glass); rect(g, 1 - nl, 1, 2.0, 3.2, glass);
        }
      }
    }
    // Stirnseite (unten links in der Textur): x −1,5…1,5 m, y 0…4,2 m
    const fx = (x) => (0.125 + x * 0.075) * Wc, fy = (y) => (1 - (0.01 + (y / 4.2) * 0.17)) * Hc;
    g.fillStyle = loco || def.nose !== 'speed' ? c1 : c1; g.fillRect(0, BH, 0.26 * Wc, Hc - BH);
    g.fillStyle = '#1b1c1f'; g.fillRect(0.27 * Wc, BH, Wc, Hc - BH);
    if (def.nose !== 'speed') {
      g.fillStyle = glass; const r = 14; g.beginPath(); g.moveTo(fx(-1.12), fy(2.0)); g.lineTo(fx(-1.12), fy(3.2) + r); g.quadraticCurveTo(fx(-1.12), fy(3.2), fx(-1.12) + r, fy(3.2)); g.lineTo(fx(1.12) - r, fy(3.2)); g.quadraticCurveTo(fx(1.12), fy(3.2), fx(1.12), fy(3.2) + r); g.lineTo(fx(1.12), fy(2.0)); g.fill();
      g.fillStyle = '#0c0c0d'; g.fillRect(fx(-0.75), fy(3.62), fx(0.75) - fx(-0.75), fy(3.34) - fy(3.62));
      g.font = '700 9px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffa41c'; g.fillText(def.op, fx(0), (fy(3.62) + fy(3.34)) / 2);
      g2.fillStyle = '#ffa41c'; g2.fillText(def.op, fx(0), (fy(3.62) + fy(3.34)) / 2);
      g.fillStyle = cc2; g.fillRect(fx(-1.3), fy(1.75), fx(1.3) - fx(-1.3), fy(1.5) - fy(1.75));
      g.fillStyle = '#26292e'; g.fillRect(fx(-1.5), fy(0.95), fx(1.5) - fx(-1.5), fy(0) - fy(0.95));
    }
    // Glas heller machen und merken (es spiegelt später den Himmel); Glanz-Karte: G = Rauheit, B = Metall
    const img = g.getImageData(0, 0, Wc, Hc), d = img.data, [c3, g3] = U.canvas(Wc, Hc), im3 = g3.createImageData(Wc, Hc), d3 = im3.data;
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i], G2 = d[i + 1], Bc = d[i + 2];
      if (Bc - R >= 12 && R < 62 && G2 < 80 && Bc < 90) { d[i] = 62 + R * 0.5; d[i + 1] = 76 + G2 * 0.5; d[i + 2] = 92 + Bc * 0.5; d3[i + 1] = 10; d3[i + 2] = 255; }
      else { d3[i + 1] = 74; d3[i + 2] = 36; }
      d3[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); g3.putImageData(im3, 0, 0);
    // Schmutz: Bremsstaub unten, Regenfahnen vom Dach, Staub auf dem Dach
    g3.globalCompositeOperation = 'lighter';
    const dirt = (ya, yb, c0, c1, k) => { for (const sd of [0, 1]) { const a = vY(ya) * BH, b = vY(yb) * BH, y0 = sd ? a : BH - a, y1 = sd ? b : BH - b; for (const [ctx, ca, cb] of [[g, c0, c1], [g3, 'rgba(0,' + k + ',0,1)', 'rgba(0,0,0,1)']]) { const gr = ctx.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, ca); gr.addColorStop(1, cb); ctx.fillStyle = gr; ctx.fillRect(0, Math.min(y0, y1), Wc, Math.abs(y1 - y0)); } } };
    dirt(0.42, 1.55, 'rgba(74,62,48,.55)', 'rgba(74,62,48,0)', 120); dirt(3.5, 2.8, 'rgba(44,42,38,.24)', 'rgba(44,42,38,0)', 50);
    const rr = U.rng(def.id.length * 13 + type.charCodeAt(0)), yr = vY(3.4) * BH;
    for (let i = 0; i < 300; i++) { const x = rr() * Wc, sd = rr() < 0.5, l = 12 + rr() * 70; g.fillStyle = 'rgba(30,28,24,' + (0.04 + rr() * 0.1) + ')'; g.fillRect(x, sd ? yr - l : BH - yr, 1 + rr() * 2.5, l); }
    for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(' + (rr() < 0.6 ? '20,18,16' : '255,255,255') + ',' + rr() * 0.05 + ')'; g.fillRect(rr() * Wc, rr() * BH, 3 + rr() * 16, 2 + rr() * 5); }
    g.fillStyle = 'rgba(30,28,26,.3)'; g.fillRect(0, BH * 0.47, Wc, BH * 0.06);                // dunkler Streifen in Dachmitte (Abrieb vom Stromabnehmer)
    const map = U.tex(c), em = U.tex(c2), orm = U.tex(c3); map.keepTex = em.keepTex = orm.keepTex = true; orm.encoding = THREE.LinearEncoding;
    return { map, em, orm };
  }

  // ---------- Materialien / Bausteine (je Zugtyp einmal) ----------
  const cache = {}, env = { em: 0, hdr: 0 };
  const masked = (m) => Gf.inject(m, { key: 'mask', out: 'gl_FragColor.a = 0.0;' });
  const propMat = () => cache.prop || (cache.prop = masked(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.25 })));
  function glowMat(key, r, g, b) { return cache[key] || (cache[key] = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })); }
  const T = (g, hexc) => U.tint(g, hexc);
  const cylX = (r, w, n, x, y, z) => U.xf(new THREE.CylinderGeometry(r, r, w, n), x, y, z, 0, 0, Math.PI / 2);
  // Drehgestell: Rahmen, Achsen, Räder mit Spurkranz, Bremsscheiben, Achslager, Federn, Dämpfer
  function bogie(z) {
    const D = 0x24221f, D2 = 0x302d2a, ST = 0x56585c, p = [T(U.box(2.2, 0.3, 0.8, 0, 0.6, z), D), T(U.box(2.6, 0.16, 0.5, 0, 0.86, z), D2), T(U.box(2.1, 0.2, 0.26, 0, 0.62, z - 1.52), D2), T(U.box(2.1, 0.2, 0.26, 0, 0.62, z + 1.52), D2)];
    for (const x of [-1.0, 1.0]) { p.push(T(U.box(0.14, 0.24, 3.1, x, 0.62, z), D2), T(U.box(0.24, 0.36, 0.5, x, 0.52, z), D), T(U.beam(x * 1.13, 0.7, z - 0.95, x * 1.13, 0.98, z + 0.95, 0.07, 0.07), 0x6f7175)); }
    for (const dz of [-1.15, 1.15]) {
      p.push(T(cylX(0.085, 1.9, 8, 0, 0.46, z + dz), D2), T(cylX(0.3, 0.06, 12, 0.36, 0.46, z + dz), ST), T(cylX(0.3, 0.06, 12, -0.36, 0.46, z + dz), ST));
      for (const x of [-0.7525, 0.7525]) {
        const sg = Math.sign(x);
        p.push(T(cylX(0.46, 0.135, 18, x, 0.46, z + dz), 0x3b3c3f), T(cylX(0.49, 0.03, 18, x - sg * 0.07, 0.46, z + dz), 0x2c2d30), T(cylX(0.37, 0.02, 14, x + sg * 0.072, 0.46, z + dz), ST), T(cylX(0.12, 0.05, 8, x + sg * 0.09, 0.46, z + dz), 0x2a2b2e));
        p.push(T(U.box(0.24, 0.3, 0.34, x + sg * 0.26, 0.46, z + dz), D), T(U.xf(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 6), x + sg * 0.26, 0.75, z + dz), 0x6f7175));
      }
    }
    return p;
  }
  // Stromabnehmer: Grundrahmen auf Isolatoren, Unter- und Oberarm, Wippe mit zwei Schleifleisten
  function panto(z) {
    const c = 0x2c2f33, sl = 0x9a9da2, p = [T(U.box(1.3, 0.07, 1.9, 0, 4.24, z), c), T(U.beam(0, 4.28, z - 0.8, 0, 4.95, z + 0.55, 0.1, 0.1), c), T(U.beam(0.3, 4.28, z - 0.3, 0, 4.95, z + 0.55, 0.05, 0.05), c), T(U.beam(-0.3, 4.28, z - 0.3, 0, 4.95, z + 0.55, 0.05, 0.05), c),
      T(U.beam(0, 4.95, z + 0.55, 0, 5.42, z - 0.5, 0.06, 0.06), c), T(U.box(1.7, 0.04, 0.07, 0, 5.47, z - 0.38), sl), T(U.box(1.7, 0.04, 0.07, 0, 5.47, z - 0.62), sl)];
    for (const x of [-0.5, 0.5]) { p.push(T(U.box(0.04, 0.04, 0.3, x, 5.44, z - 0.5), c), T(U.beam(x * 1.7, 5.47, z - 0.5, x * 2.05, 5.34, z - 0.5, 0.035, 0.035), sl)); for (const dz of [-0.8, 0.8]) p.push(T(U.xf(new THREE.CylinderGeometry(0.06, 0.09, 0.2, 8), x * 1.1, 4.12, z + dz), 0x7a3b22)); }
    return p;
  }
  // Klimagerät auf dem Dach: Gehäuse, Lüftergitter, zwei Lüfter
  function aircon(z) {
    return [T(U.box(1.9, 0.3, 3.1, 0, 4.12, z), 0x9a9da2), T(U.box(1.6, 0.02, 2.5, 0, 4.28, z), 0x45484c), T(U.xf(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), 0, 4.295, z - 0.65), 0x2c2e31), T(U.xf(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 14), 0, 4.295, z + 0.65), 0x2c2e31)];
  }
  function parts(def, type, variant, pan) {      // pan = mit gehobenem Stromabnehmer
    const key = def.id + type + (type in WLEN ? variant : '') + (pan ? 'p' : ''); if (cache[key]) return cache[key];
    const len = type in WLEN ? WLEN[type] : def.carLen, p = [], hb = len / 2 - (type in WLEN ? 2.5 : 3.7);
    p.push(...bogie(hb), ...bogie(-hb));
    let body = null, mat = null;
    if (type in WLEN) {
      const r = U.rng(type.length * 7 + (cache.wn = (cache.wn || 0) + 1)), cols = [0xb2452f, 0x2f5f9a, 0x3f7f4e, 0xc7a02a, 0x6b6f76, 0x8a3a2a, 0xd8d8d2, 0x2a6f7a];
      p.push(T(U.box(2.7, 0.26, len - 0.6, 0, 1.08, 0), 0x2b2d31));
      if (type === 'container') { let z = -len / 2 + 0.6; for (const l of r() < 0.5 ? [6.06, 12.19] : [6.06, 6.06, 6.06]) { const cc = cols[(r() * cols.length) | 0]; p.push(T(U.box(2.44, 2.6, l - 0.12, 0, 2.52, z + l / 2), cc), T(U.box(2.5, 2.66, 0.14, 0, 2.52, z + 0.08), 0x202225), T(U.box(2.5, 2.66, 0.14, 0, 2.52, z + l - 0.08), 0x202225)); z += l + 0.12; } }
      else if (type === 'kessel') { const cc = [0xd9dadc, 0x55595e, 0x1f2123][(r() * 3) | 0]; p.push(T(U.xf(new THREE.CylinderGeometry(1.42, 1.42, len - 2.4, 18), 0, 2.72, 0, Math.PI / 2, 0, 0), cc), T(U.xf(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12), 0, 4.2, 0), cc), T(U.box(2.9, 0.2, 0.5, 0, 2.72, 0), 0xe07a1a), T(U.box(0.5, 2.6, 0.06, 1.2, 2.5, len / 2 - 1.3), 0x2b2d31)); }
      else if (type === 'schuett') { const cc = [0x6a3a2a, 0x4a4d52, 0x7a2f25][(r() * 3) | 0]; p.push(T(U.box(2.8, 2.0, len - 1.4, 0, 2.2, 0), cc), T(U.box(2.6, 0.3, len - 1.8, 0, 3.24, 0), 0x1a1a1b)); for (let z = -len / 2 + 1.4; z < len / 2 - 1; z += 1.6) p.push(T(U.box(2.9, 2.0, 0.12, 0, 2.2, z), 0x2b2d31)); }
      else { const cc = [0x7d3b2a, 0x8c5a2e, 0x5d6168][(r() * 3) | 0]; p.push(T(U.box(2.8, 2.5, len - 1.0, 0, 2.45, 0), cc), T(U.xf(new THREE.CylinderGeometry(1.75, 1.75, len - 0.9, 14, 1, false, -0.93, 1.86), 0, 2.72, 0, Math.PI / 2, 0, 0), 0xa8acb0), T(U.box(2.86, 2.3, 4.2, 0, 2.4, 0), 0x55301f)); }
    } else {
      const nose = NOSE[def.nose], lv = cache[def.id + 'lv' + type] || (cache[def.id + 'lv' + type] = livery(def, type));
      body = loft(len, PROF[def.nose], type === 'M' ? null : nose, type === 'L' ? nose : null);
      mat = masked(new THREE.MeshStandardMaterial({ map: lv.map, emissiveMap: lv.em, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, metalness: 1, roughness: 1, metalnessMap: lv.orm, roughnessMap: lv.orm, envMapIntensity: 1.15 }));
      mat.userData.lit = true; (cache.lit = cache.lit || []).push(mat);
      // Geräte unter dem Boden: einzelne Kästen
      const ur = U.rng(Math.round(len * 10) + type.charCodeAt(0)), ul = len - 9.6; let zz = -ul / 2;
      while (zz < ul / 2 - 0.5) { const l = Math.min(ul / 2 - zz, 0.9 + ur() * 1.9); p.push(T(U.box(2.3 + ur() * 0.34, 0.4 + ur() * 0.22, l - 0.12, 0, 0.6, zz + l / 2), [0x202226, 0x2a2c30, 0x35373b, 0x1a1b1e][(ur() * 4) | 0])); zz += l; }
      if (type !== 'L') {
        p.push(...aircon(type === 'M' ? 5 : -2), ...aircon(type === 'M' ? -5 : -8), T(U.box(0.22, 0.09, len - 9, 0.75, 4.02, 0), 0x6d7075));
        p.push(T(U.box(2.3, 2.85, 0.5, 0, 2.18, -len / 2 - 0.2), 0x17181a));          // Faltenbalg zum nächsten Wagen
        if (type === 'M') p.push(T(U.box(2.3, 2.85, 0.5, 0, 2.18, len / 2 + 0.2), 0x17181a));
      } else p.push(T(U.box(1.8, 0.2, 5.5, 0, 4.12, 0), 0x6d7075), T(U.box(0.22, 0.09, len - 4, 0.75, 4.1, 0), 0x55585d));
      if (type !== 'M') p.push(T(U.box(2.3, 0.34, 0.5, 0, 0.44, len / 2 - 0.75), 0x1b1c1f), T(U.box(0.3, 0.26, 0.8, 0, 0.8, len / 2 - 0.1), 0x151618));   // Schienenräumer und Kupplung an der Spitze
      if (type === 'L') p.push(T(U.box(2.3, 0.34, 0.5, 0, 0.44, -len / 2 + 0.75), 0x1b1c1f), T(U.box(0.3, 0.26, 0.8, 0, 0.8, -len / 2 + 0.1), 0x151618));
      if (pan) p.push(...panto(type === 'L' ? -5.5 : 2));
    }
    const gear = U.merge(p, true); for (const q of p) q.dispose();
    gear.keepGeo = true; if (body) body.keepGeo = true;
    return (cache[key] = { len, hb, body, mat, gear });
  }

  // ---------- Führerstand ----------
  // Pult-Oberfläche: Felder mit Tastern, zwei Zeiger-Instrumente, Schalter, Funkgerät (c = Mitte des Fahrerplatzes, 0…1 quer über das Pult)
  function deskTex(cu) {
    const Wd = 1024, Hd = 352, [c, g] = U.canvas(Wd, Hd), [c2, g2] = U.canvas(Wd, Hd), r = U.rng(7), cx = cu * Wd;
    g.fillStyle = '#3a3f46'; g.fillRect(0, 0, Wd, Hd); g2.fillStyle = '#000'; g2.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < 2500; i++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '0,0,0' : '255,255,255') + ',' + r() * 0.035 + ')'; g.fillRect(r() * Wd, r() * Hd, 1 + r() * 3, 1 + r() * 3); }
    const gr = g.createLinearGradient(0, Hd - 70, 0, Hd); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; g.fillRect(0, Hd - 70, Wd, 70);
    const panel = (x, y, w, h) => { g.fillStyle = '#23262b'; g.fillRect(x, y, w, h); g.strokeStyle = '#555b63'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2); g.fillStyle = '#7c828a'; for (const [sx, sy] of [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]]) { g.beginPath(); g.arc(x + sx, y + sy, 2.2, 0, 6.283); g.fill(); } };
    const label = (t, x, y, px) => { g.font = '700 ' + (px || 9) + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c9ced4'; g.fillText(t, x, y); };
    const button = (x, y, col, on, t) => { g.fillStyle = '#101214'; g.fillRect(x - 13, y - 13, 26, 26); g.fillStyle = col; g.fillRect(x - 10, y - 10, 20, 20); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 10, y - 10, 20, 6); if (on) { g2.fillStyle = col; g2.fillRect(x - 10, y - 10, 20, 20); } if (t) label(t, x, y + 22, 8); };
    const gauge = (x, y, rad, t, val) => {
      g.fillStyle = '#0c0d0f'; g.beginPath(); g.arc(x, y, rad + 5, 0, 6.283); g.fill(); g.fillStyle = '#e9e7df'; g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill();
      g2.fillStyle = '#4a4636'; g2.beginPath(); g2.arc(x, y, rad, 0, 6.283); g2.fill();
      g.strokeStyle = '#17181a'; g.lineWidth = 1.5; for (let k = 0; k <= 10; k++) { const a = 2.36 + (k / 10) * 4.71; g.beginPath(); g.moveTo(x + Math.cos(a) * rad * 0.78, y + Math.sin(a) * rad * 0.78); g.lineTo(x + Math.cos(a) * rad * 0.94, y + Math.sin(a) * rad * 0.94); g.stroke(); }
      g.strokeStyle = '#c0281c'; g.lineWidth = 2.5; const a = 2.36 + val * 4.71; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rad * 0.8, y + Math.sin(a) * rad * 0.8); g.stroke();
      g.fillStyle = '#17181a'; g.beginPath(); g.arc(x, y, 4, 0, 6.283); g.fill(); g.font = '700 7px Arial'; g.textAlign = 'center'; g.fillStyle = '#17181a'; g.fillText(t, x, y + rad * 0.5);
    };
    // Mitte: Instrumente
    panel(cx - 190, 26, 380, 120); gauge(cx - 130, 86, 40, 'HL bar', 0.55); gauge(cx - 40, 86, 40, 'HBL bar', 0.75); gauge(cx + 50, 86, 40, 'C bar', 0.1); gauge(cx + 138, 86, 34, 'kN', 0.35);
    // links: Taster-Felder
    panel(cx - 470, 150, 250, 150);
    [['SIFA', '#e9e7df', 0], ['PZB', '#3a78d8', 1], ['FREI', '#e9e7df', 0], ['BEFEHL', '#e9c229', 0], ['WACHSAM', '#e9e7df', 0], ['SAND', '#e9e7df', 0], ['LICHT', '#3fae5a', 1], ['PFEIFE', '#e9c229', 0]].forEach((b, i) => button(cx - 438 + (i % 4) * 60, 186 + Math.floor(i / 4) * 62, b[1], b[2], b[0]));
    // rechts: Türen, Störung, Funk
    panel(cx + 220, 150, 250, 150);
    [['TÜR L', '#3fae5a', 0], ['TÜR R', '#3fae5a', 1], ['ZWANG', '#c0281c', 0], ['STÖRUNG', '#c0281c', 0], ['HEIZUNG', '#e9e7df', 0], ['LÜFTER', '#e9e7df', 1], ['SA', '#e9c229', 0], ['NOT', '#c0281c', 0]].forEach((b, i) => button(cx + 252 + (i % 4) * 60, 186 + Math.floor(i / 4) * 62, b[1], b[2], b[0]));
    // vorn in der Mitte: Fahrschalter-Kulisse und Schlüsselschalter
    panel(cx - 200, 170, 150, 130); g.fillStyle = '#0c0d0f'; g.fillRect(cx - 135, 186, 16, 98); for (let k = 0; k < 7; k++) { g.fillStyle = '#c9ced4'; g.fillRect(cx - 112, 190 + k * 15, 10, 2); } label('FAHREN', cx - 160, 196, 8); label('BREMSEN', cx - 160, 276, 8);
    panel(cx + 50, 170, 150, 130); g.fillStyle = '#17181a'; g.beginPath(); g.arc(cx + 95, 228, 24, 0, 6.283); g.fill(); g.fillStyle = '#9aa0a8'; g.fillRect(cx + 92, 206, 6, 44); label('RICHTUNG', cx + 95, 270, 8);
    g.fillStyle = '#17181a'; g.beginPath(); g.arc(cx + 160, 228, 16, 0, 6.283); g.fill(); g.fillStyle = '#c9b458'; g.fillRect(cx + 157, 216, 6, 22); label('SCHLÜSSEL', cx + 158, 270, 8);
    const map = U.tex(c), em = U.tex(c2);
    return { map, em };
  }
  // zweiter Bildschirm (steht fest): Fahrplan-Zeilen
  function screenTex() {
    const [c, g] = U.canvas(256, 160); g.fillStyle = '#06101c'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#0d2c50'; g.fillRect(0, 0, 256, 22);
    g.font = '700 12px Arial'; g.fillStyle = '#d8e6f4'; g.textBaseline = 'middle'; g.fillText('EBuLa · Fahrplan', 8, 12);
    for (let k = 0; k < 7; k++) { g.fillStyle = k === 2 ? '#1c4f86' : k % 2 ? '#0a1826' : '#0c1c2e'; g.fillRect(0, 26 + k * 19, 256, 18); g.fillStyle = k === 2 ? '#ffffff' : '#8fb2d2'; g.fillRect(10, 32 + k * 19, 40, 5); g.fillRect(64, 32 + k * 19, 90 + ((k * 37) % 50), 5); g.fillRect(214, 32 + k * 19, 30, 5); }
    return U.tex(c);
  }
  function cabin(def, len) {
    const n = NOSE[def.nose], ex = n.eye[0], ey = n.eye[1], ez = len / 2 - n.eye[2], g = new THREE.Group();
    const std = (o) => masked(new THREE.MeshStandardMaterial(o)), wall = std({ color: U.col(0x8b8982), roughness: 0.92 }), dk = std({ color: U.col(0x26282c), roughness: 0.8 }), dk2 = std({ color: U.col(0x141518), roughness: 0.6 }), steel = std({ color: U.col(0x9a9da2), roughness: 0.4, metalness: 0.7 });
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); g.add(m); return m; };
    // Wände, Boden, Pultkörper
    add(U.merge([U.box(3.0, 1.2, 0.4, 0, ey - 1.08, ez + 1.52), U.box(0.07, 1.2, 2.9, 1.46, ey - 1.02, ez + 0.2), U.box(0.07, 1.2, 2.9, -1.46, ey - 1.02, ez + 0.2), U.box(0.07, 2.0, 0.9, 1.46, ey + 0.2, ez - 0.95), U.box(0.07, 2.0, 0.9, -1.46, ey + 0.2, ez - 0.95)]), wall);
    add(U.merge([U.box(3.0, 0.1, 2.9, 0, ey - 1.62, ez + 0.2), U.box(2.9, 0.5, 1.0, 0, ey - 0.84, ez + 0.9, -0.185), U.box(2.9, 0.06, 0.12, 0, ey - 0.66, ez + 0.4), U.box(0.5, 0.3, 0.9, 1.2, ey - 0.56, ez + 0.2), U.box(0.5, 0.3, 0.9, -1.2, ey - 0.56, ez + 0.2)]), dk);
    // Rahmen der Frontscheibe, Dach, Instrumenten-Haube, Bildschirm-Gehäuse
    add(U.merge([U.box(0.13, 1.7, 0.13, 1.3, ey + 0.16, ez + 1.5, -0.25), U.box(0.13, 1.7, 0.13, -1.3, ey + 0.16, ez + 1.5, -0.25), U.box(3.0, 0.3, 0.9, 0, ey + 0.87, ez + 1.0), U.box(3.0, 0.08, 2.4, 0, ey + 1.0, ez - 0.2), U.box(3.0, 0.07, 0.1, 0, ey - 0.47, ez + 1.62),
      U.box(0.1, 0.9, 0.1, 1.46, ey + 0.3, ez - 0.45), U.box(0.1, 0.9, 0.1, -1.46, ey + 0.3, ez - 0.45), U.box(1.2, 0.15, 0.3, ex, ey - 0.445, ez + 1.34, -0.3),
      U.box(0.58, 0.36, 0.05, ex + 0.73, ey - 0.3, ez + 1.34, 0.12, 0.45, 0), U.box(0.58, 0.36, 0.05, ex - 0.73, ey - 0.3, ez + 1.34, 0.12, -0.45, 0), U.box(0.06, 0.2, 0.06, ex + 0.73, ey - 0.47, ez + 1.36), U.box(0.06, 0.2, 0.06, ex - 0.73, ey - 0.47, ez + 1.36)]), dk2);
    // Pult-Oberfläche mit Instrumenten und Tastern (leuchten im Dunkeln schwach)
    const dt = deskTex(0.5 - ex / 2.9), desk = add(new THREE.PlaneGeometry(2.9, 1.0), std({ map: dt.map, emissiveMap: dt.em, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.55, roughness: 0.7 }));
    desk.position.set(0, ey - 0.558, ez + 0.9); desk.rotation.set(1.386, Math.PI, 0);
    // Anzeige links (wird laufend neu gemalt), Fahrplan-Bildschirm rechts
    const [cv, ctx] = U.canvas(512, 160), tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
    const scr = add(new THREE.PlaneGeometry(0.5, 0.156), masked(new THREE.MeshBasicMaterial({ map: tex })));
    scr.position.set(ex + 0.717, ey - 0.27, ez + 1.305); scr.rotation.set(0, Math.PI + 0.45, 0);
    const scr2 = add(new THREE.PlaneGeometry(0.5, 0.3), masked(new THREE.MeshBasicMaterial({ map: screenTex(), color: new THREE.Color(0.8, 0.8, 0.8) })));
    scr2.position.set(ex - 0.717, ey - 0.3, ez + 1.305); scr2.rotation.set(0, Math.PI - 0.45, 0);
    // Fahrhebel mit Griff, Funk-Hörer, Scheibenwischer
    const lever = add(U.merge([U.box(0.035, 0.2, 0.035, 0, 0.1, 0), U.xf(new THREE.SphereGeometry(0.04, 8, 6), 0, 0.22, 0)]), steel); lever.position.set(ex + 0.55, ey - 0.6, ez + 0.66);
    add(U.merge([U.box(0.07, 0.05, 0.24, ex - 1.2, ey - 0.39, ez + 0.25), U.box(0.09, 0.07, 0.07, ex - 1.2, ey - 0.38, ez + 0.36), U.box(0.09, 0.07, 0.07, ex - 1.2, ey - 0.38, ez + 0.14)]), dk2);
    const wiper = add(U.box(0.025, 0.85, 0.02, 0, 0.425, 0), dk2); wiper.position.set(ex, ey - 0.4, ez + 1.62); wiper.rotation.x = -0.25; wiper.visible = false;
    // Sonnenblende: getönter Streifen oben in der Scheibe
    const visor = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.17), new THREE.MeshBasicMaterial({ color: 0x0a120e, transparent: true, opacity: 0.5, depthWrite: false })); visor.position.set(0, ey + 0.64, ez + 1.47); visor.rotation.set(0, Math.PI, 0); visor.renderOrder = 5; g.add(visor);
    const rain = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.35), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uAmt: { value: 0 }, uWipe: { value: 0 }, uLum: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uT; uniform float uAmt; uniform float uWipe; uniform float uLum; varying vec2 vUv;\nfloat h(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }\n' +
        'void main(){ vec2 uv = vUv * vec2(30.0, 15.0), id = floor(uv), f = fract(uv) - 0.5; float r = h(id), life = fract(uT * (0.12 + r * 0.25) + r * 7.0);\n' +
        '  vec2 off = (vec2(h(id + 3.1), h(id + 5.7)) - 0.5) * 0.6; off.y += life * life * 0.4 * r;\n' +
        '  float d = length((f - off) * vec2(1.0, 0.75)), drop = smoothstep(0.17 * (0.35 + r), 0.0, d) * step(0.3, r) * smoothstep(0.0, 0.1, life);\n' +
        '  vec2 q = (vUv - vec2(0.5, 0.16)) * vec2(2.0, 1.0); float rad = length(q), sec = smoothstep(0.75, 0.68, rad) * step(0.0, q.y + 0.05);\n' +
        '  gl_FragColor = vec4(vec3(0.82, 0.88, 0.95) * uLum, drop * 0.55 * uAmt * (1.0 - 0.8 * sec * uWipe)); }',
    }));
    rain.position.set(0, ey + 0.12, ez + 1.66); rain.rotation.set(0.25, Math.PI, 0); rain.visible = false; rain.renderOrder = 6; g.add(rain);
    g.visible = false;
    return { group: g, eye: new THREE.Vector3(ex, ey, ez), ctx, tex, lever, wiper, rain };
  }

  // ---------- Zug bauen ----------
  function build(def, cons, opts) {
    opts = opts || {};
    const group = new THREE.Group(), cars = [], n = cons.cars.length;
    const white = glowMat('gw', 1, 0.96, 0.86), red = glowMat('gr', 1, 0.05, 0.03), lampG = cache.lampG || (cache.lampG = Object.assign(new THREE.BoxGeometry(0.24, 0.13, 0.06), { keepGeo: true }));
    setEnv(env.em, env.hdr);
    // Gehoben ist ein Stromabnehmer, bei langen Schnellzügen zwei
    const mid = cons.cars.map((c, k) => (c.type === 'M' || c.type === 'L' ? k : -1)).filter((k) => k >= 0), up = !def.elec ? [] : mid.length > 3 ? [mid[0], mid[mid.length - 1]] : mid.slice(0, 1);
    cons.cars.forEach((cd, k) => {
      const pr = parts(def, cd.type === 'B' ? 'A' : cd.type, k % 3, up.includes(k)), obj = new THREE.Group(), flip = cd.type === 'B';
      if (pr.body) { const m = new THREE.Mesh(pr.body, pr.mat); m.castShadow = true; m.receiveShadow = true; obj.add(m); }
      const gm = new THREE.Mesh(pr.gear, propMat()); gm.castShadow = true; obj.add(gm);
      const car = { obj, off: cd.off, hb: pr.hb, flip, len: pr.len };
      // Lichter: vorn weiß, am Zugschluss rot
      const ns = NOSE[def.nose], xn = 1.47 * ns.w0 * 0.86, mk = (mat, x, y, z) => { const m = new THREE.Mesh(lampG, mat); m.position.set(x, y, z); obj.add(m); };
      if (k === 0) for (const x of [-1, 1]) mk(white, x * xn, 1.34, pr.len / 2 + 0.03);
      if (k === n - 1) { const nosed = pr.body && (flip || cd.type === 'L'), z = flip ? pr.len / 2 + 0.03 : -pr.len / 2 - 0.03; for (const x of [-1, 1]) mk(red, x * (nosed ? xn : 1.05), nosed ? 1.56 : 1.4, z); }
      group.add(obj); cars.push(car);
    });
    const Tn = { group, cars, def, cons, len: cons.len, cab: null, spot: null };
    if (opts.player) {
      Tn.cab = cabin(def, cars[0].len); cars[0].obj.add(Tn.cab.group);
      const sp = new THREE.SpotLight(U.col(0xfff0d0), 0, 240, 0.36, 0.55, 1.1); sp.position.set(0, 2.2, cars[0].len / 2 + 0.3); sp.target.position.set(0, -1.5, cars[0].len / 2 + 70);
      cars[0].obj.add(sp, sp.target); Tn.spot = sp;
    }
    const A = { x: 0, y: 0, z: 0, h: 0 }, B = { x: 0, y: 0, z: 0, h: 0 };
    // sF = Ort der Zugspitze; lat = Gleis (0 oder Gleisabstand); dir = +1 in Streckenrichtung, −1 entgegen
    Tn.place = function (path, sF, lat, dir) {
      for (const car of cars) {
        const sc = sF - dir * car.off, f = car.flip ? -1 : 1;
        path.pos(sc + dir * f * car.hb, lat, A); path.pos(sc - dir * f * car.hb, lat, B);
        car.obj.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
        car.obj.rotation.set(-Math.atan2(A.y - B.y, Math.hypot(A.x - B.x, A.z - B.z)), Math.atan2(A.x - B.x, A.z - B.z), -dir * f * path.cantAt(sc), 'YXZ');
      }
    };
    Tn.dispose = function () { if (Tn.cab) { Tn.cab.tex.dispose(); Tn.cab.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const k of ['map', 'emissiveMap']) if (o.material[k]) o.material[k].dispose(); o.material.dispose(); } }); } };
    return Tn;
  }
  // Stimmung: beleuchtete Fenster und Lampen
  function setEnv(em, hdr) {
    env.em = em; env.hdr = hdr;
    for (const m of cache.lit || []) m.emissiveIntensity = em * (0.9 + hdr * 0.5);
    const k = (em > 0 ? 2.2 : 1.3) * (1 + hdr * 2.2);
    glowMat('gw', 1, 0.96, 0.86).color.setRGB(1 * k, 0.96 * k, 0.86 * k); glowMat('gr', 1, 0.05, 0.03).color.setRGB(k, 0.05 * k, 0.03 * k);
  }
  ZS.Train = { TRAINS, NOSE, consist, build, setEnv, get: (id) => TRAINS.find((t) => t.id === id) || TRAINS[0] };
})();
