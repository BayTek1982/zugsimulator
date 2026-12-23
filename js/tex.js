/* FAHRT FREI – eigene Texturen: Gleis, Bahnsteig, Häuser, Schilder, Berge am Horizont (alles im Code erzeugt) */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U, G = ZS.Gfx, { tn, tfbm, worley, dataTex, normalTex, cut, keep, TX } = G._;

  // ---------- Schotter ----------
  const stone = (u, v) => { const w = worley(u, v, 34, 3); return [U.smooth(0.62, 0.12, w[0]), w[1]]; };
  G.tBallast = function () {
    if (TX.ball) return TX.ball;
    TX.ball = dataTex(256, (u, v, o) => {
      const s = stone(u, v), f = tfbm(u, v, 5, 3, 2), g = 0.2 + s[0] * (0.3 + 0.3 * s[1]) + (f - 0.5) * 0.14;
      o[0] = g * 1.04; o[1] = g * 0.98; o[2] = g * 0.92;
    }, true);
    TX.ballN = normalTex(256, (u, v) => { const s = stone(u, v); return s[0] * (0.6 + 0.4 * s[1]); }, 2.2);
    return TX.ball;
  };
  G.tBallastN = function () { G.tBallast(); return TX.ballN; };

  // ---------- Schwellen (Beton) auf Schotter: 4 Schwellen je Kachel (2,4 m lang, 2,6 m breit) ----------
  G.tSleeper = function () {
    if (TX.sleep) return TX.sleep;
    const [c, g] = U.canvas(256, 512), r = U.rng(77), b = G.tBallast().image;
    for (let y = 0; y < 512; y += 256) g.drawImage(b, 0, y, 256, 256);
    // Rost- und Bremsstaub entlang der Schienen
    for (const x of [54, 202]) { const gr = g.createLinearGradient(x - 34, 0, x + 34, 0); gr.addColorStop(0, 'rgba(92,58,36,0)'); gr.addColorStop(0.5, 'rgba(92,58,36,.55)'); gr.addColorStop(1, 'rgba(92,58,36,0)'); g.fillStyle = gr; g.fillRect(x - 34, 0, 68, 512); }
    for (let k = 0; k < 4; k++) {
      const y = k * 128 + 36;
      const gr = g.createLinearGradient(0, y, 0, y + 56); gr.addColorStop(0, '#a9a498'); gr.addColorStop(0.5, '#989385'); gr.addColorStop(1, '#7d786c');
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(4, y + 3, 248, 58);
      g.fillStyle = gr; g.fillRect(6, y, 244, 56);
      g.fillStyle = 'rgba(70,66,58,.35)'; g.fillRect(96, y, 64, 56);                       // schmalere Mitte
      for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '30,28,24' : '235,232,222') + ',' + r() * 0.12 + ')'; g.fillRect(6 + r() * 240, y + r() * 54, 2 + r() * 8, 1 + r() * 3); }
      for (const x of [54, 202]) {                                                          // Schienenbefestigung
        g.fillStyle = '#4a3a2e'; g.fillRect(x - 17, y + 6, 34, 44);
        g.fillStyle = '#2b2622'; g.fillRect(x - 21, y + 14, 7, 28); g.fillRect(x + 14, y + 14, 7, 28);
      }
    }
    return (TX.sleep = keep(U.tex(c, { repeat: true })));
  };

  // ---------- Bahnsteig: u quer (0 = Kante am Gleis), v längs ----------
  G.tPlatform = function () {
    if (TX.plat) return TX.plat;
    const [c, g] = U.canvas(256, 256), r = U.rng(5);
    g.fillStyle = '#8d8f92'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) for (let x = 0; x < 256; x += 16) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '0,0,0' : '255,255,255') + ',' + r() * 0.07 + ')'; g.fillRect(x, y, 16, 16); }
    g.strokeStyle = 'rgba(30,30,32,.35)'; g.lineWidth = 1;
    for (let i = 0; i <= 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    g.fillStyle = '#b9bbbd'; g.fillRect(0, 0, 14, 256);                                     // Kantenstein
    g.fillStyle = '#f2f2ee'; g.fillRect(30, 0, 9, 256);                                     // weiße Linie
    g.fillStyle = '#dedcd2'; g.fillRect(42, 0, 14, 256);                                    // Blindenleitstreifen
    g.fillStyle = 'rgba(0,0,0,.22)'; for (let x = 44; x < 56; x += 4) g.fillRect(x, 0, 1.5, 256);
    return (TX.plat = keep(U.tex(c, { repeat: true })));
  };

  // ---------- Hauswand mit Fenstern (4 x 4 Felder, je 4 m breit und 3 m hoch) ----------
  // vier Bilder: Farbe, Leuchten bei Nacht, Glanz (G = Rauheit, B = Metall: Glas spiegelt den Himmel), Unebenheit (Laibung, Fensterbank, Läden)
  G.tHouse = function () {
    if (TX.house) return TX.house;
    const S = 1024, [c, g] = U.canvas(S, S), [c2, g2] = U.canvas(S, S), [c3, g3] = U.canvas(S, S), [c4, g4] = U.canvas(S, S), r = U.rng(17);
    g.fillStyle = '#efede6'; g.fillRect(0, 0, S, S); g2.fillStyle = '#000'; g2.fillRect(0, 0, S, S); g3.fillStyle = 'rgb(0,236,0)'; g3.fillRect(0, 0, S, S); g4.fillStyle = 'rgb(150,150,150)'; g4.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '0,0,0' : '255,255,255') + ',' + r() * 0.03 + ')'; g.fillRect(r() * S, r() * S, 2 + r() * 12, 2 + r() * 6); }
    for (let i = 0; i < 5000; i++) { const v = (128 + r() * 44) | 0; g4.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.5)'; g4.fillRect(r() * S, r() * S, 2 + r() * 5, 2 + r() * 5); }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const wx = x * 256 + 90, wy = y * 256 + 62, ww = 76, wh = 122, lit = r() < 0.38, sh = r() < 0.35, cur = r(), bar = (ctx) => { ctx.fillRect(wx + ww / 2 - 2.5, wy, 5, wh); ctx.fillRect(wx, wy + wh * 0.3 - 2, ww, 4); };
      const gr0 = g.createLinearGradient(0, wy + wh, 0, wy + wh + 74); gr0.addColorStop(0, 'rgba(60,55,48,.17)'); gr0.addColorStop(1, 'rgba(60,55,48,0)');
      g.fillStyle = gr0; g.fillRect(wx - 7, wy + wh + 8, 11, 66); g.fillRect(wx + ww - 4, wy + wh + 8, 11, 66);                   // Schmutzfahnen
      g.fillStyle = '#f8f7f2'; g.fillRect(wx - 9, wy - 9, ww + 18, wh + 14);                                                     // Fasche
      g.fillStyle = '#8f8c84'; g.fillRect(wx - 3, wy - 3, ww + 6, wh + 3);                                                       // Laibung
      const gg = g.createLinearGradient(0, wy, 0, wy + wh); gg.addColorStop(0, lit ? '#f8e6b8' : '#8399ae'); gg.addColorStop(1, lit ? '#dcb872' : '#4d6076');
      g.fillStyle = gg; g.fillRect(wx, wy, ww, wh);
      if (cur < 0.6) {                                                                                                           // Vorhänge
        g.fillStyle = lit ? 'rgba(255,250,235,.55)' : 'rgba(228,228,222,.32)';
        g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + 22, wy); g.quadraticCurveTo(wx + 14, wy + wh * 0.6, wx + 4, wy + wh); g.lineTo(wx, wy + wh); g.fill();
        g.beginPath(); g.moveTo(wx + ww, wy); g.lineTo(wx + ww - 22, wy); g.quadraticCurveTo(wx + ww - 14, wy + wh * 0.6, wx + ww - 4, wy + wh); g.lineTo(wx + ww, wy + wh); g.fill();
      }
      g.strokeStyle = '#f4f3ee'; g.lineWidth = 5; g.strokeRect(wx + 2.5, wy + 2.5, ww - 5, wh - 5); g.fillStyle = '#f4f3ee'; bar(g);       // Rahmen, Sprossen
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(wx, wy, ww, 7);
      g.fillStyle = '#d9d7cf'; g.fillRect(wx - 10, wy + wh, ww + 20, 8); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(wx - 10, wy + wh + 8, ww + 20, 5);   // Fensterbank
      if (lit) { g2.fillStyle = r() < 0.75 ? '#ffd596' : '#cfe4ff'; g2.fillRect(wx, wy, ww, wh); g2.fillStyle = '#000'; bar(g2); }
      g3.fillStyle = 'rgb(0,' + (lit ? 90 : 14) + ',' + (lit ? 50 : 255) + ')'; g3.fillRect(wx, wy, ww, wh); g3.fillStyle = 'rgb(0,150,0)'; bar(g3);
      g4.fillStyle = 'rgb(168,168,168)'; g4.fillRect(wx - 9, wy - 9, ww + 18, wh + 14); g4.fillStyle = 'rgb(40,40,40)'; g4.fillRect(wx, wy, ww, wh);
      g4.fillStyle = 'rgb(84,84,84)'; bar(g4); g4.fillStyle = 'rgb(220,220,220)'; g4.fillRect(wx - 10, wy + wh, ww + 20, 8);
      if (sh) {                                                                                                                  // Fensterläden
        const sc = r() < 0.5 ? '#3f6247' : r() < 0.5 ? '#6b4733' : '#3d5a78';
        for (const sx of [wx - 44, wx + ww + 10]) {
          g.fillStyle = sc; g.fillRect(sx, wy - 4, 34, wh + 8); g4.fillStyle = 'rgb(196,196,196)'; g4.fillRect(sx, wy - 4, 34, wh + 8); g3.fillStyle = 'rgb(0,165,0)'; g3.fillRect(sx, wy - 4, 34, wh + 8);
          for (let yy = wy; yy < wy + wh; yy += 7) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(sx + 3, yy, 28, 2); g4.fillStyle = 'rgb(168,168,168)'; g4.fillRect(sx + 3, yy, 28, 3); }
        }
      }
    }
    const hd = g4.getImageData(0, 0, S, S).data;
    TX.house = keep(U.tex(c, { repeat: true })); TX.houseE = keep(U.tex(c2, { repeat: true }));
    TX.houseR = keep(U.tex(c3, { repeat: true })); TX.houseR.encoding = THREE.LinearEncoding;
    TX.houseN = normalTex(S, (u, v) => hd[(Math.min(S - 1, (v * S) | 0) * S + Math.min(S - 1, (u * S) | 0)) * 4] / 255, 2.4);
    return TX.house;
  };
  G.tHouseE = function () { G.tHouse(); return TX.houseE; };
  G.tHouseR = function () { G.tHouse(); return TX.houseR; };
  G.tHouseN = function () { G.tHouse(); return TX.houseN; };

  // ---------- Dachziegel (2,4 m x 2,4 m je Kachel; hell und fast farblos, die Dachfarbe kommt vom Haus) ----------
  G.tRoof = function () {
    if (TX.roof) return TX.roof;
    const S = 256, H = new Float32Array(S * S), [c, g] = U.canvas(S, S), im = g.createImageData(S, S), d = im.data, r = U.rng(9), rows = 8, cols = 12, vr = [];
    for (let i = 0; i < rows * cols; i++) vr.push(r());
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const ry = (y / S) * rows, row = Math.floor(ry), fy = ry - row, cf = (x / S) * cols + (row % 2) * 0.5, fx = cf - Math.floor(cf), v = vr[row * cols + (Math.floor(cf) % cols)], round = Math.sin(fx * Math.PI);
      H[y * S + x] = (0.3 + 0.7 * fy) * (0.5 + 0.5 * round);
      const l = (0.62 + 0.28 * fy + 0.1 * round) * (0.8 + 0.34 * v) * (fy < 0.1 ? 0.6 : 1) * (fx < 0.05 || fx > 0.95 ? 0.72 : 1) + (U.hash2(x, y) - 0.5) * 0.07, q = (y * S + x) * 4;
      d[q] = l * 255 * (1 + (v - 0.5) * 0.12); d[q + 1] = l * 250; d[q + 2] = l * 244; d[q + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    TX.roof = keep(U.tex(c, { repeat: true }));
    TX.roofN = normalTex(S, (u, v) => H[Math.min(S - 1, (v * S) | 0) * S + Math.min(S - 1, (u * S) | 0)], 2.6);
    return TX.roof;
  };
  G.tRoofN = function () { G.tRoof(); return TX.roofN; };

  // ---------- Leuchtfleck (Signale, Lampen) ----------
  G.tGlow = function () {
    if (TX.glow) return TX.glow;
    const [c, g] = U.canvas(64, 64), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (TX.glow = keep(U.tex(c)));
  };

  // ---------- Schilder ----------
  const SG = {};
  G.sign = function (kind, txt) {
    const key = kind + '|' + txt; if (SG[key]) return SG[key];
    let c, g, w = 1, h = 1;
    const text = (s, x, y, px, col, font) => { g.font = (font || '900 ') + px + 'px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); };
    if (kind === 'lf7') {             // Geschwindigkeitstafel: weiß, schwarzer Rand
      [c, g] = U.canvas(128, 176); w = 0.8; h = 1.1;
      g.fillStyle = '#111'; g.fillRect(0, 0, 128, 176); g.fillStyle = '#f6f6f2'; g.fillRect(8, 8, 112, 160);
      text(txt, 64, 92, txt.length > 2 ? 62 : 84, '#111');
    } else if (kind === 'lf6') {      // Ankündigung: gelbes Dreieck, Spitze unten
      [c, g] = U.canvas(160, 144); w = 1.1; h = 1.0;
      g.fillStyle = '#111'; g.beginPath(); g.moveTo(0, 0); g.lineTo(160, 0); g.lineTo(80, 144); g.fill();
      g.fillStyle = '#f5c400'; g.beginPath(); g.moveTo(15, 9); g.lineTo(145, 9); g.lineTo(80, 126); g.fill();
      text(txt, 80, 46, txt.length > 2 ? 44 : 56, '#111');
    } else if (kind === 'H') {
      [c, g] = U.canvas(96, 128); w = 0.6; h = 0.8; g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, 96, 128); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(4, 4, 88, 120); text('H', 48, 68, 96, '#fff');
    } else if (kind === 'P') {
      [c, g] = U.canvas(96, 128); w = 0.6; h = 0.8; g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, 96, 128); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(3, 3, 90, 122); text('P', 48, 68, 96, '#111');
    } else if (kind === 'name') {     // Bahnhofsschild
      [c, g] = U.canvas(512, 96); w = 3.2; h = 0.6; g.fillStyle = '#0d2f6b'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(5, 5, 502, 86);
      let px = 52; g.font = '700 52px Arial, sans-serif'; while (g.measureText(txt).width > 470 && px > 22) { px -= 3; g.font = '700 ' + px + 'px Arial, sans-serif'; }
      text(txt, 256, 50, px, '#fff', '700 ');
    } else if (kind === 'gleis') {    // Gleisnummer
      [c, g] = U.canvas(96, 96); w = 0.7; h = 0.7; g.fillStyle = '#0d2f6b'; g.fillRect(0, 0, 96, 96); text(txt, 48, 52, 70, '#fff');
    }
    const tex = keep(U.tex(c)), mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: kind === 'lf6' ? 0.5 : 0, side: THREE.DoubleSide });
    // Rückseite: Bahnhofsschilder sind auch von hinten richtig lesbar, Tafeln zeigen dort graues Blech (keine Spiegelschrift)
    const both = kind === 'name' || kind === 'gleis';
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', both
        ? 'vec4 texelColor = texture2D(map, vec2(gl_FrontFacing ? vUv.x : 1.0 - vUv.x, vUv.y)); texelColor = mapTexelToLinear(texelColor); diffuseColor *= texelColor;'
        : '#include <map_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.23, 0.24, 0.25);');
    };
    mat.customProgramCacheKey = () => (both ? 'schild2' : 'schild1');
    return (SG[key] = { tex, w, h, mat });
  };

  // ---------- Berge am Horizont (Rundbild mit durchsichtigem Himmel) ----------
  G.tMountains = function (theme) {
    const key = 'mtn' + theme; if (TX[key]) return TX[key];
    const [c, g] = U.canvas(2048, 256);
    const P = { berg: [[150, 0.9, 82, 11], [105, 0.75, 70, 21], [62, 0.55, 58, 31]], tal: [[92, 0.5, 84, 12], [66, 0.42, 74, 22], [42, 0.36, 63, 32]], see: [[62, 0.42, 84, 13], [42, 0.36, 72, 23]], ebene: [[30, 0.3, 84, 14], [20, 0.28, 74, 24]] }[theme] || [];
    P.forEach(([amp, rough, lum, seed], li) => {
      const hAt = (x) => { const u = x / 2048; let v = 0, a = 1, n = 0, p = 4; for (let o = 0; o < 6; o++) { v += a * tn(u * p + seed * 7.3, seed * 1.7, p); n += a; a *= rough; p *= 2; } v /= n; return 256 - 10 - li * 3 - amp * (0.25 + 1.5 * Math.abs(v - 0.5) + 0.5 * v); };
      const gr = g.createLinearGradient(0, 256 - amp * 1.9, 0, 256); gr.addColorStop(0, 'hsl(212,' + (17 - li * 3) + '%,' + (lum - 3) + '%)'); gr.addColorStop(1, 'hsl(208,11%,' + Math.min(93, lum + 9) + '%)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 2048; x += 4) g.lineTo(x, hAt(x)); g.lineTo(2048, 256); g.fill();
      if (theme === 'berg' && li < 2) {                       // Schneekappen
        g.fillStyle = 'rgba(255,255,255,' + (0.85 - li * 0.25) + ')';
        for (let x = 0; x <= 2048; x += 4) { const y = hAt(x), cap = Math.max(0, (256 - 10 - amp * 1.1) - y) * 0.75; if (cap > 0) g.fillRect(x, y, 4, cap * (0.6 + 0.4 * tn(x * 0.07, li, 64))); }
      }
    });
    return (TX[key] = cut(c, true));
  };
})();
