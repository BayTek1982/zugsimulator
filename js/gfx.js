/* FAHRT FREI – Grafik-Bausteine (aus dem Formel-Simulator übernommen): erzeugte Texturen, Material-Erweiterungen, Himmel */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U;
  const TX = {};
  const keep = (t) => { t.keepTex = true; return t; };
  // gemeinsame Werte für alle Materialien (werden pro Bild von main.js / post.js gesetzt)
  const G = (ZS.Gfx = {
    pbr: true, liveOn: false,
    u: { uWet: { value: 0 }, uTime: { value: 0 }, tLive: { value: null }, uLive: { value: 0 }, tRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, tDet: { value: null }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunK: { value: 1 } },
  });

  // Dunst: setzt früher ein und wächst weich an – ferne Hügel und Bäume verblassen wie auf einem Foto
  THREE.ShaderChunk.fog_fragment = ['#ifdef USE_FOG', '  #ifdef FOG_EXP2', '    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDepth * fogDepth );', '  #else',
    '    float fogX = clamp((fogDepth - fogNear) / (fogFar - fogNear), 0.0, 1.0);', '    float fogFactor = max(1.0 - exp(-2.3 * pow(fogX, 1.2)), smoothstep(0.7, 1.0, fogX));', '  #endif',
    '  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', '#endif'].join('\n');

  // ---------- kachelbares Rauschen ----------
  function tn(x, y, p) {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = U.mod(xi, p), x1 = (x0 + 1) % p, y0 = U.mod(yi, p), y1 = (y0 + 1) % p;
    const a = U.hash2(x0, y0), b = U.hash2(x1, y0), c = U.hash2(x0, y1), d = U.hash2(x1, y1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function tfbm(u, v, p, oct, seed) {
    let s = 0, a = 0.5, n = 0;
    for (let i = 0; i < oct; i++) { s += a * tn(u * p + seed * 31, v * p + seed * 57, p); n += a; a *= 0.5; p *= 2; }
    return s / n;
  }
  // Zell-Rauschen (Steinchen): liefert [Abstand zum nächsten Punkt, Zufallswert der Zelle]
  const _w = [0, 0];
  function worley(u, v, cells, seed) {
    const x = u * cells, y = v * cells, xi = Math.floor(x), yi = Math.floor(y);
    let best = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = xi + dx, cy = yi + dy, wx = U.mod(cx, cells) + seed * 101, wy = U.mod(cy, cells) + seed * 53;
      const px = cx + 0.15 + 0.7 * U.hash2(wx, wy), py = cy + 0.15 + 0.7 * U.hash2(wy + 19, wx + 7), d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d < best) { best = d; id = U.hash2(wx + 3, wy + 11); }
    }
    _w[0] = Math.sqrt(best); _w[1] = id;
    return _w;
  }
  function dataTex(size, fn, srgb) {
    const [c, g] = U.canvas(size, size), im = g.createImageData(size, size), d = im.data, o = [0, 0, 0];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      fn(x / size, y / size, o, x, y);
      const q = (y * size + x) * 4;
      d[q] = U.clamp(o[0], 0, 1) * 255; d[q + 1] = U.clamp(o[1], 0, 1) * 255; d[q + 2] = U.clamp(o[2], 0, 1) * 255; d[q + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const t = keep(U.tex(c, { repeat: true }));
    if (!srgb) t.encoding = THREE.LinearEncoding;
    return t;
  }
  // Höhenfeld → Normalenkarte
  function normalTex(size, hf, str) {
    const H = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = hf(x / size, y / size);
    const at = (x, y) => H[U.mod(y, size) * size + U.mod(x, size)];
    return dataTex(size, (u, v, o, x, y) => {
      const nx = (at(x - 1, y) - at(x + 1, y)) * str, ny = (at(x, y + 1) - at(x, y - 1)) * str, l = 1 / Math.hypot(nx, ny, 1);
      o[0] = nx * l * 0.5 + 0.5; o[1] = ny * l * 0.5 + 0.5; o[2] = l * 0.5 + 0.5;
    });
  }

  // ---------- Boden-Texturen ----------
  // Detailkarte: R = Gras, G = Kies/Sand, B = Beton/Fels (alle um 0,5)
  G.tDetail = function () {
    if (TX.det) return TX.det;
    TX.det = dataTex(512, (u, v, o) => {
      const f = tfbm(u, v, 8, 4, 1), blade = tn(u * 256, v * 96 + f * 6, 256) * 0.5 + tn(u * 110 + 40, v * 250, 256) * 0.5;
      o[0] = 0.5 + (blade - 0.5) * 0.75 + (f - 0.5) * 0.55;
      const w = worley(u, v, 72, 2), st = U.smooth(0.62, 0.28, w[0]);
      o[1] = 0.3 + st * (0.18 + 0.42 * w[1]) + (tfbm(u, v, 16, 3, 3) - 0.5) * 0.2;
      o[2] = 0.5 + (tfbm(u, v, 6, 6, 4) - 0.5) * 0.7 + (tn(u * 256, v * 256, 256) - 0.5) * 0.16;
    });
    G.u.tDet.value = TX.det;
    return TX.det;
  };

  // feine Unebenheit für Wiese und Erde (Halme, Büschel)
  G.tGroundN = function () {
    if (TX.grN) return TX.grN;
    return (TX.grN = normalTex(256, (u, v) => tn(u * 128, v * 48 + tfbm(u, v, 8, 2, 5) * 5, 128) * 0.55 + tn(u * 52 + 9, v * 120, 128) * 0.45 + tfbm(u, v, 6, 3, 7) * 1.6, 3.2));
  };

  // Bild mit durchsichtigen Stellen: die Farbe wird über den Rand hinaus fortgesetzt, sonst entstehen beim Verkleinern dunkle Säume
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  function cut(c, repeat) {
    const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data, d = new Uint8Array(w * h * 4);
    let ar = 0, ag = 0, ab = 0, an = 0, done = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {       // Zeilen umdrehen (wie bei Leinwand-Texturen)
      const s = ((h - 1 - y) * w + x) * 4, q = (y * w + x) * 4, a = src[s + 3];
      d[q] = src[s]; d[q + 1] = src[s + 1]; d[q + 2] = src[s + 2]; d[q + 3] = a; done[y * w + x] = a > 24 ? 1 : 0;
      if (a > 200) { ar += src[s]; ag += src[s + 1]; ab += src[s + 2]; an++; }
    }
    an = an || 1; ar /= an; ag /= an; ab /= an;
    for (let pass = 0; pass < 4; pass++) {
      const nx = done.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (done[i]) continue;
        let r = 0, g = 0, b = 0, n = 0;
        for (let k = 0; k < 8; k++) { const xx = (x + NB[k][0] + w) % w, yy = y + NB[k][1]; if (yy < 0 || yy >= h) continue; const j = yy * w + xx; if (done[j]) { r += d[j * 4]; g += d[j * 4 + 1]; b += d[j * 4 + 2]; n++; } }
        if (n) { d[i * 4] = r / n; d[i * 4 + 1] = g / n; d[i * 4 + 2] = b / n; nx[i] = 1; }
      }
      done = nx;
    }
    for (let i = 0; i < w * h; i++) if (!done[i]) { d[i * 4] = ar; d[i * 4 + 1] = ag; d[i * 4 + 2] = ab; }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
    t.encoding = THREE.sRGBEncoding; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = U.maxAniso || 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
    return keep(t);
  }

  // ---------- Kulisse: Laub, Nadeln, Gras ----------
  // ein Büschel Blätter: innen dunkel, oben hell, Rand ausgefranst
  function leafClump(g, r, cx, cy, R, hue, n, sz, twigs) {
    g.lineCap = 'round'; g.strokeStyle = 'rgb(44,34,25)';
    for (let k = 0; k < (twigs || 0); k++) { const a = r() * 6.283, l = R * (0.4 + r() * 0.55); g.lineWidth = 1.2 + r() * 2; g.beginPath(); g.moveTo(cx, cy + R * 0.3); g.quadraticCurveTo(cx + Math.cos(a) * l * 0.3, cy + Math.sin(a) * l * 0.2, cx + Math.cos(a) * l, cy + Math.sin(a) * l * 0.85); g.stroke(); }
    const list = [], ph = r() * 6.283;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, edge = 0.8 + 0.14 * Math.sin(a * 3 + ph) + 0.08 * Math.sin(a * 7 + ph * 2), q = Math.pow(r(), 0.58), rad = q * R * edge;
      const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad * 0.92;
      const lit = U.clamp(0.5 - (y - cy) / (R * 2.2) - (x - cx) / (R * 5) + (r() - 0.5) * 0.6 - 0.22 * (1 - q), 0, 1);
      list.push([lit, x, y, a + (r() - 0.5) * 1.8]);
    }
    list.sort((p, q) => p[0] - q[0]);
    for (const [lit, x, y, a] of list) {
      g.fillStyle = 'hsl(' + (hue + r() * 22 - lit * 12) + ',' + (30 + r() * 16) + '%,' + (10 + lit * 20) + '%)';
      const l = sz * (0.75 + r() * 0.7);
      g.beginPath(); g.ellipse(x, y, l, l * (0.4 + r() * 0.22), a, 0, 6.283); g.fill();
    }
  }
  // Laub-Bild (1024 x 512): oben 4 Blatt-Büschel; unten Rinde, zwei ganze Bäume (für die Ferne), ein Busch
  G.tLeafy = function () {
    if (TX.leafy) return TX.leafy;
    const [c, g] = U.canvas(1024, 512), r = U.rng(31);
    for (let k = 0; k < 4; k++) leafClump(g, r, k * 256 + 128, 128, 112, 84 + k * 5, k === 3 ? 620 : 900, k === 3 ? 6.2 : 5.4, k === 3 ? 7 : 3);
    // Rinde
    g.fillStyle = 'hsl(28,16%,19%)'; g.fillRect(0, 256, 256, 256);
    for (let i = 0; i < 900; i++) { g.fillStyle = 'hsl(' + (22 + r() * 16) + ',' + (8 + r() * 14) + '%,' + (9 + r() * 20) + '%)'; g.fillRect(r() * 256, 256 + r() * 256, 1.5 + r() * 3.5, 8 + r() * 44); }
    // ganze Bäume
    for (let k = 0; k < 2; k++) {
      const x0 = 256 + k * 256, cx = x0 + 128;
      g.strokeStyle = 'rgb(48,37,27)'; g.lineCap = 'round';
      g.lineWidth = 12 - k * 2; g.beginPath(); g.moveTo(cx, 512); g.lineTo(cx - 1, 400); g.stroke();
      for (const [bx, by, w] of [[-52, 368, 5], [50, 372, 5], [0, 340, 6], [-30, 392, 3], [34, 396, 3]]) { g.lineWidth = w; g.beginPath(); g.moveTo(cx, 430); g.quadraticCurveTo(cx, 396, cx + bx, by); g.stroke(); }
      const lobes = k ? [[0, 352, 60], [-50, 384, 44], [52, 388, 44], [-10, 316, 44], [22, 330, 40], [0, 404, 46]] : [[0, 344, 64], [-46, 372, 48], [48, 376, 48], [-18, 310, 40], [26, 314, 40], [2, 396, 52]];
      for (const [lx, ly, lr] of lobes) leafClump(g, r, cx + lx, ly, lr, 86 + k * 6, 520, 3.3, 0);
    }
    // Busch
    for (const [lx, ly, lr] of [[896, 452, 62], [846, 468, 44], [948, 470, 44], [886, 420, 46], [918, 424, 42]]) leafClump(g, r, lx, ly, lr, 92, 420, 3.6, 2);
    return (TX.leafy = cut(c));
  };
  // Fichte: Stamm mit hängenden Ästen in Stufen
  G.tConifer = function () {
    if (TX.conif) return TX.conif;
    const [c, g] = U.canvas(256, 512), r = U.rng(41), tiers = 16;
    g.fillStyle = '#281f17'; g.fillRect(123, 40, 9, 472); g.lineCap = 'round';
    for (let k = 0; k < tiers; k++) {
      const t = k / (tiers - 1), y0 = 6 + t * 404, hw = (9 + t * 104) * (0.8 + r() * 0.32);
      for (const sd of [-1, 1]) for (let b = 0; b < (k > 3 ? 4 : 2); b++) {
        const len = hw * (0.5 + r() * 0.55), droop = 10 + r() * 26 + t * 16, yb = y0 + r() * 26, n = 20 + len * 1.9;
        for (let i = 0; i < n; i++) {
          const u = r(), x = 128 + sd * u * len, y = yb + u * u * droop + (r() - 0.3) * (4 + 9 * (1 - u));
          const lit = U.clamp(0.62 - u * 0.1 - sd * 0.22 + (r() - 0.5) * 0.55 - t * 0.12, 0, 1);
          g.strokeStyle = 'hsl(' + (108 + r() * 30) + ',' + (26 + r() * 16) + '%,' + (9 + lit * 21) + '%)'; g.lineWidth = 1.3 + r() * 2;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + sd * (3 + r() * 7), y + 3 + r() * 10); g.stroke();
        }
      }
    }
    return (TX.conif = cut(c));
  };
  // Grasbüschel (hell und fast farblos: die Farbe kommt vom Boden darunter); rechts ein Büschel mit Rispen
  G.tTuft = function () {
    if (TX.tuft) return TX.tuft;
    const [c, g] = U.canvas(256, 128), r = U.rng(61);
    g.lineCap = 'round';
    for (let v = 0; v < 2; v++) for (let i = 0; i < 210; i++) {
      const cx = 64 + v * 128, x = cx + (r() + r() + r() - 1.5) * 66, edge = Math.abs(x - cx) / 64, h = (22 + r() * (v ? 96 : 78)) * (1 - 0.72 * edge * edge), lean = (r() - 0.5) * 36 + (x - cx) * 0.3, l = 52 + r() * 40;
      g.strokeStyle = 'hsl(' + (64 + r() * 26) + ',' + (6 + r() * 12) + '%,' + l + '%)'; g.lineWidth = 1.1 + r() * 1.5;
      g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + lean * 0.2, 128 - h * 0.6, x + lean, 128 - h); g.stroke();
      if (v && r() < 0.22 && h > 60) { g.fillStyle = 'hsl(44,' + (18 + r() * 14) + '%,' + (62 + r() * 22) + '%)'; g.beginPath(); g.ellipse(x + lean, 128 - h + 2, 1.6, 6 + r() * 5, lean * 0.02, 0, 6.283); g.fill(); }
    }
    return (TX.tuft = cut(c));
  };
  // weicher Schatten (Fleck) unter dem Auto
  G.tBlob = function () {
    if (TX.blob) return TX.blob;
    const [c, g] = U.canvas(64, 128), im = g.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
      const dx = Math.max(0, Math.abs(x - 31.5) / 31.5 - 0.42) / 0.58, dy = Math.max(0, Math.abs(y - 63.5) / 63.5 - 0.6) / 0.4, d = Math.min(1, Math.hypot(dx, dy)), q = (y * 64 + x) * 4;
      im.data[q + 3] = 255 * Math.pow(1 - d, 1.7);
    }
    g.putImageData(im, 0, 0);
    return (TX.blob = keep(U.tex(c)));
  };
  // Wasser-Wellen
  G.tWaterN = function () {
    if (TX.watN) return TX.watN;
    return (TX.watN = normalTex(256, (u, v) => tfbm(u, v, 5, 5, 8) * 1.5 + 0.35 * Math.abs(tfbm(u, v, 9, 3, 9) - 0.5), 5));
  };
  // Glasfassade: Farbe + Karte für Glanz (G = Rauheit, B = Metall)
  G.tFacade = function () {
    if (TX.fac) return TX.fac;
    const [c, g] = U.canvas(256, 256), [c2, g2] = U.canvas(256, 256), [c3, g3] = U.canvas(256, 256), r = U.rng(21);
    g.fillStyle = '#8f949b'; g.fillRect(0, 0, 256, 256); g2.fillStyle = '#000'; g2.fillRect(0, 0, 256, 256); g3.fillStyle = 'rgb(0,225,0)'; g3.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const lit = r() < 0.4, px = x * 32 + 4, py = y * 32 + 5;
      const gr = g.createLinearGradient(0, py, 0, py + 23); gr.addColorStop(0, lit ? '#ffedc4' : '#31465c'); gr.addColorStop(1, lit ? '#e8c98e' : '#1a2836');
      g.fillStyle = gr; g.fillRect(px, py, 24, 23);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(px + 11.5, py, 1.2, 23);
      if (lit) { g2.fillStyle = r() < 0.8 ? '#ffd58a' : '#bfe3ff'; g2.fillRect(px, py, 24, 23); }
      g3.fillStyle = 'rgb(0,' + (lit ? 60 : 18) + ',' + (lit ? 40 : 235) + ')'; g3.fillRect(px, py, 24, 23);
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(0,0,0,' + r() * 0.05 + ')'; g.fillRect(r() * 256, r() * 256, 2 + r() * 5, 6 + r() * 30); }
    TX.fac = keep(U.tex(c, { repeat: true })); TX.facE = keep(U.tex(c2, { repeat: true }));
    TX.facR = keep(U.tex(c3, { repeat: true })); TX.facR.encoding = THREE.LinearEncoding;
    return TX.fac;
  };
  G.tFacadeE = function () { G.tFacade(); return TX.facE; };
  G.tFacadeR = function () { G.tFacade(); return TX.facR; };
  // ---------- Material-Erweiterungen ----------
  // hängt eigene Zeilen in die eingebauten Three.js-Shader ein
  G.inject = function (mat, o) {
    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, o.uniforms || {});
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\n' + (o.vsPars || ''))
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_INSTANCING\nvWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif\n' + (o.vsMain || ''));
      let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\n' + (o.fsPars || ''));
      if (o.color) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
      if (o.rough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
      if (o.normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
      if (o.light) f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + o.light);
      if (o.out) f = f.replace('#include <tonemapping_fragment>', o.out + '\n#include <tonemapping_fragment>');
      sh.fragmentShader = f;
    };
    mat.customProgramCacheKey = function () { return o.key; };
    return mat;
  };
  // Material je nach Grafikstufe: mit Glanz und Umgebungslicht (Hoch/Mittel) oder einfach (Niedrig)
  G.mat = function (p) {
    if (G.pbr) return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, p));
    const o = {};
    for (const k in p) if (!/^(roughness|metalness|normalMap|normalScale|roughnessMap|metalnessMap|envMapIntensity|flatShading)$/.test(k)) o[k] = p[k];
    return new THREE.MeshLambertMaterial(o);
  };
  const PARS = 'uniform sampler2D tDet; uniform float uWet;\n';
  // Wiese, Kies, Sand, Beton: Struktur aus der Detailkarte, Belag kommt aus uv.x (0 Gras, 1 Kies/Sand, 2 Beton/Fels);
  // uv.y = 1, wo Felder liegen dürfen – die Felder selbst (Weizen, Raps, Acker …) entstehen hier aus dem Ort in der Welt, mit scharfen Rändern und Saatreihen
  G.ground = function (p, o) {
    o = o || {};
    G.tDetail();
    return G.inject(G.mat(Object.assign({ vertexColors: true, roughness: 0.96 }, p)), {
      key: 'ground' + (o.share > 0 ? 'F' : ''), uniforms: { tDet: G.u.tDet, uWet: G.u.uWet, tGrN: { value: G.tGroundN() }, uField: { value: o.share || 0 }, uDim: { value: o.dim == null ? 1 : o.dim } },
      vsPars: 'varying float vKind; varying float vFld;', vsMain: 'vKind = uv.x; vFld = uv.y;',
      fsPars: (o.share > 0 ? '#define FIELDS\n' : '') + PARS + 'uniform sampler2D tGrN; uniform float uField; uniform float uDim; varying float vKind; varying float vFld;\nfloat gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n',
      color: [
        'vec2 gp = vWPos.xz; float gd = distance(vWPos, cameraPosition), gFld = 0.0;',
        'vec3 gk = vec3(1.0 - smoothstep(0.0, 1.0, vKind), 1.0 - min(1.0, abs(vKind - 1.0)), smoothstep(1.0, 2.0, vKind));',
        'float gA = dot(texture2D(tDet, gp * 0.37).rgb, gk), gB = dot(texture2D(tDet, gp * 0.043 + 0.31).rgb, gk);',
        'vec3 gM = texture2D(tDet, gp * 0.0047 + 0.7).rgb, gM2 = texture2D(tDet, gp * 0.019 + 0.13).rgb;',
        '#ifdef FIELDS',
        'float fm = smoothstep(0.42, 0.58, vFld + (gM2.g - 0.4) * 0.25) * gk.x;',
        'if (fm > 0.0) {',
        '  vec2 fp = vec2(0.819 * gp.x + 0.574 * gp.y, -0.574 * gp.x + 0.819 * gp.y) / vec2(176.0, 94.0); fp.x += 0.5 * mod(floor(fp.y), 2.0);',
        '  vec2 fi = floor(fp), ff = fract(fp); float fh = gh(fi), fh2 = gh(fi + 17.3);',
        '  float fe = min(min(ff.x, 1.0 - ff.x) * 176.0, min(ff.y, 1.0 - ff.y) * 94.0);',
        '  float fin = smoothstep(1.0, 2.2, fe + (gM2.r - 0.5) * 1.2);',
        '  if (fh < uField) {',
        '    float ft = fh / uField, plough = step(0.74, ft) * step(ft, 0.87);',
        '    vec3 fc = ft < 0.3 ? vec3(0.46, 0.36, 0.13) : ft < 0.46 ? vec3(0.56, 0.47, 0.03) : ft < 0.74 ? vec3(0.13, 0.26, 0.055) : ft < 0.87 ? vec3(0.17, 0.115, 0.075) : vec3(0.25, 0.31, 0.09);',
        '    float rw = mix(0.7, 1.5, plough), rr = sin((fh2 < 0.5 ? ff.x * 176.0 : ff.y * 94.0) * 6.2832 / rw);',
        '    fc *= 1.0 + rr * mix(0.12, 0.3, plough) * (1.0 - smoothstep(30.0, 220.0, gd));',
        '    fc *= (0.82 + 0.36 * fh2) * (0.8 + 0.4 * gM2.b) * uDim;',
        '    gFld = fm * fin; diffuseColor.rgb = mix(diffuseColor.rgb, fc, gFld);',
        '  }',
        '}',
        '#endif',
        'float gf = smoothstep(18.0, 140.0, gd);',
        'diffuseColor.rgb *= mix(gA * 2.0, 1.0, gf * 0.75) * mix(1.0, gB * 2.0, 0.55 * (1.0 - 0.85 * smoothstep(110.0, 520.0, gd))) * (0.74 + 0.52 * gM.b);',
        'float gG = gk.x * (1.0 - gFld);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.34, 1.14, 0.6), gG * smoothstep(0.47, 0.62, gM.r * 0.6 + gB * 0.4) * 0.8);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.82, 0.58), gG * smoothstep(0.4, 0.6, gM2.g * 0.55 + gM.g * 0.45) * 0.9);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.15, 0.1) * uDim * (0.6 + 0.8 * gA), gG * smoothstep(0.58, 0.72, gM2.b * 0.7 + gB * 0.3) * 0.5 * (1.0 - smoothstep(60.0, 300.0, gd)));',
        'diffuseColor.rgb *= mix(1.0, 0.7, uWet);',
      ].join('\n'),
      rough: 'roughnessFactor = mix(roughnessFactor, mix(0.5, 0.8, gk.x), uWet * 0.75);',
      normal: [
        'vec2 gn1 = texture2D(tGrN, gp * 0.43).xy * 2.0 - 1.0, gn2 = texture2D(tGrN, gp * 0.058 + 0.4).xy * 2.0 - 1.0;',
        'vec2 gnn = gn1 * 0.5 * (1.0 - smoothstep(8.0, 70.0, gd)) + gn2 * 0.38 * (1.0 - smoothstep(70.0, 420.0, gd));',
        'normal = normalize(normal + mat3(viewMatrix) * vec3(gnn.x, 0.0, gnn.y) * (1.0 - 0.6 * gk.z));',
      ].join('\n'),
    });
  };
  // Laub und Gras: wenig Glanz; gegen die Sonne gesehen leuchten die Blätter durch
  G.leaf = function (map, p) {
    return G.inject(G.mat(Object.assign({ map, alphaTest: 0.4, vertexColors: true, roughness: 0.92, envMapIntensity: 0.25 }, p || {})), {
      key: 'leaf', uniforms: { uSun: G.u.uSun, uSunK: G.u.uSunK }, fsPars: 'uniform vec3 uSun; uniform float uSunK;\n',
      color: 'float lb = pow(max(dot(normalize(vWPos - cameraPosition), uSun), 0.0), 2.0); diffuseColor.rgb *= 1.0 + uSunK * lb * vec3(1.1, 1.5, 0.4);',
      light: 'reflectedLight.directSpecular *= 0.12; reflectedLight.indirectSpecular *= 0.3;',
    });
  };

  // ---------- Himmel ----------
  G.sky = function (pal, o) {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, defines: { OCT: o.oct || 4 },
      uniforms: {
        top: { value: U.col(pal.top) }, hor: { value: U.col(pal.hor) }, bot: { value: U.col(pal.bot) }, sunDir: { value: o.dir }, sunCol: { value: U.col(pal.disc) },
        cloudCol: { value: U.col(pal.cloud).multiplyScalar(pal.cloudI) }, cloudShade: { value: U.col(pal.cloudS) },
        sunAmt: { value: pal.discAmt }, discI: { value: pal.discI }, flash: { value: 0 }, uTime: G.u.uTime, cover: { value: pal.cover }, stars: { value: o.stars || 0 }, envCap: { value: 0 },
      },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 cloudCol; uniform vec3 cloudShade;',
        'uniform float sunAmt; uniform float discI; uniform float flash; uniform float uTime; uniform float cover; uniform float stars; uniform float envCap; varying vec3 vDir;',
        'float h21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }',
        'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }',
        'float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < OCT; i++){ v += a * vn(p); p = p * 2.07 + vec2(13.7, 7.3); a *= 0.5; } return v; }',
        'void main(){',
        '  vec3 d = normalize(vDir); float h = d.y, hp = max(h, 0.0);',
        '  vec3 c = h > 0.0 ? mix(hor, top, pow(hp, 0.45)) : mix(hor, bot, pow(min(1.0, -h * 5.0), 0.7));',
        '  float sd = max(dot(d, sunDir), 0.0), hz = pow(1.0 - hp, 5.0);',
        '  c += sunCol * sunAmt * (pow(sd, 5.0) * 0.1 + pow(sd, 48.0) * 0.3 + hz * pow(sd, 2.5) * 0.3);',
        '  if (stars > 0.0 && h > 0.0) { vec2 sp = d.xz / (h + 0.35) * 85.0, ip = floor(sp); float r = h21(ip);',
        '    vec2 fp = fract(sp) - 0.5 - (vec2(h21(ip + 3.1), h21(ip + 7.7)) - 0.5) * 0.6;',
        '    c += vec3(0.8, 0.88, 1.0) * smoothstep(0.1, 0.0, length(fp)) * step(0.9, r) * stars * (0.5 + 3.0 * fract(r * 37.0)) * smoothstep(0.0, 0.25, h); }',
        '  float cl = 0.0;',
        '  if (h > -0.02 && cover > 0.0) {',
        '    vec2 p = d.xz / (hp + 0.11) * 0.55 + vec2(uTime * 0.004, uTime * 0.0015);',
        '    float n = fbm(p), n2 = fbm(p + sunDir.xz * 0.1);',
        '    float dens = smoothstep(1.0 - cover, 1.0 - cover + 0.26, n + 0.22 * fbm(p * 3.1 + 5.0) - 0.1);',
        '    vec3 cc = mix(cloudShade, cloudCol, clamp(0.5 + (n - n2) * 4.5, 0.0, 1.0)) + sunCol * sunAmt * pow(sd, 10.0) * 0.6 * (1.0 - dens * 0.7);',
        '    cl = dens * smoothstep(-0.02, 0.08, h);',
        '    c = mix(c, mix(hor, cc, smoothstep(0.0, 0.2, hp) * 0.85 + 0.15), cl);',
        '  }',
        '  c += sunCol * smoothstep(0.99972, 0.99992, sd) * sunAmt * discI * (1.0 - cl) * (1.0 - envCap * 0.95);',
        '  c += vec3(0.75, 0.8, 1.0) * flash;',
        '  gl_FragColor = vec4(c, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <encodings_fragment>',
        '}',
      ].join('\n'),
    });
  };
  G._ = { tn, tfbm, worley, dataTex, normalTex, cut, keep, TX };
})();
