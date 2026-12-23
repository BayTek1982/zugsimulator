/* FAHRT FREI – Welt: Himmel, Licht, Gelände, Gleise, Oberleitung. Die Landschaft entsteht abschnittsweise (je 200 m) um den Zug herum. */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U, Gf = ZS.Gfx, DS = 5;
  // TG = Gleisabstand; FR/FL = rechte/linke Kante des Schotterbetts (seitlich, links = +); CH = Abtastpunkte je Abschnitt
  const TG = 4.5, FR = -5.0, FL = 9.5, CH = 40;
  const DCOL = [0, 1.5, 4, 8, 14, 24, 40, 65, 105, 170, 280, 450, 700];
  ZS.K = { TG, FR, FL, CH, DS, DCOL };

  // ---------- Sammelkorb: viele kleine Teile zu einem Netz ----------
  const BX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), BOXP = BX.attributes.position.array, BOXN = BX.attributes.normal.array;
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
  function Batch() { this.p = []; this.n = []; this.c = []; this.u = []; }
  Batch.prototype.raw = function (P, N, UV, m, col, CA) {
    const e = m.elements, p = this.p, n = this.n, c = this.c, u = this.u, cnt = P.length / 3;
    const sx = 1 / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]), sy = 1 / (e[4] * e[4] + e[5] * e[5] + e[6] * e[6]), sz = 1 / (e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
    for (let i = 0; i < cnt; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3] * sx, b = N[i * 3 + 1] * sy, d = N[i * 3 + 2] * sz;
      p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const nx = e[0] * a + e[4] * b + e[8] * d, ny = e[1] * a + e[5] * b + e[9] * d, nz = e[2] * a + e[6] * b + e[10] * d, l = 1 / (Math.hypot(nx, ny, nz) || 1);
      n.push(nx * l, ny * l, nz * l);
      if (CA) c.push(CA[i * 3] * col.r, CA[i * 3 + 1] * col.g, CA[i * 3 + 2] * col.b); else c.push(col.r, col.g, col.b);
      if (UV) u.push(UV[i * 2], UV[i * 2 + 1]); else u.push(0, 0);
    }
  };
  // Quader in den Achsen von M (x = links, y = oben, z = vorn); Mitte bei (x, y, z)
  Batch.prototype.box = function (M, w, h, d, x, y, z, col, rx, ry, rz) {
    _m2.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, 'YXZ')), _s.set(w, h, d));
    this.raw(BOXP, BOXN, null, _m.multiplyMatrices(M, _m2), col);
  };
  Batch.prototype.geo = function (g, M, col) {
    const gg = g.index ? g.toNonIndexed() : g;
    this.raw(gg.attributes.position.array, gg.attributes.normal.array, gg.attributes.uv ? gg.attributes.uv.array : null, M, col, gg.attributes.color ? gg.attributes.color.array : null);
  };
  // Balken zwischen zwei Punkten (Weltkoordinaten)
  Batch.prototype.beam = function (ax, ay, az, bx, by, bz, w, h, col) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
    _m.compose(_p.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _q.setFromEuler(_e.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ')), _s.set(w, h, len));
    this.raw(BOXP, BOXN, null, _m, col);
  };
  // Viereck a-b-c-d (gegen den Uhrzeigersinn von vorn gesehen)
  Batch.prototype.quad = function (a, b, c, d, col, uv) {
    _a.set(b.x - a.x, b.y - a.y, b.z - a.z); _b.set(d.x - a.x, d.y - a.y, d.z - a.z); _a.cross(_b).normalize();
    const o = [a, b, c, a, c, d], t = uv ? [0, 1, 2, 0, 2, 3] : null;
    for (let k = 0; k < 6; k++) { this.p.push(o[k].x, o[k].y, o[k].z); this.n.push(_a.x, _a.y, _a.z); this.c.push(col.r, col.g, col.b); if (uv) this.u.push(uv[t[k] * 2], uv[t[k] * 2 + 1]); else this.u.push(0, 0); }
  };
  Batch.prototype.tri = function (a, b, c, col) {
    _a.set(b.x - a.x, b.y - a.y, b.z - a.z); _b.set(c.x - a.x, c.y - a.y, c.z - a.z); _a.cross(_b).normalize();
    for (const o of [a, b, c]) { this.p.push(o.x, o.y, o.z); this.n.push(_a.x, _a.y, _a.z); this.c.push(col.r, col.g, col.b); this.u.push(0, 0); }
  };
  Batch.prototype.mesh = function (mat, cast, recv) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    const m = new THREE.Mesh(g, mat); m.castShadow = !!cast; m.receiveShadow = !!recv;
    return m;
  };
  ZS.Batch = Batch;

  // ---------- Gitter-Fläche ----------
  // rows: Abtast-Indizes, nc Spalten; fx(i, j, o) liefert o.x/y/z, o.u/v, o.r/g/b; ausgegeben werden die Zeilen e0..e1; ori = ±1 dreht die Vorderseite
  const O = { x: 0, y: 0, z: 0, u: 0, v: 0, r: 1, g: 1, b: 1 };
  function grid(rows, nc, fx, e0, e1, ori) {
    const nr = rows.length, P = new Float32Array(nr * nc * 3), C = new Float32Array(nr * nc * 3), UV = new Float32Array(nr * nc * 2), N = new Float32Array(nr * nc * 3);
    for (let r = 0; r < nr; r++) for (let j = 0; j < nc; j++) {
      O.u = O.v = 0; O.r = O.g = O.b = 1; fx(rows[r], j, O);
      const q = (r * nc + j) * 3; P[q] = O.x; P[q + 1] = O.y; P[q + 2] = O.z; C[q] = O.r; C[q + 1] = O.g; C[q + 2] = O.b; UV[(r * nc + j) * 2] = O.u; UV[(r * nc + j) * 2 + 1] = O.v;
    }
    for (let r = 0; r < nr; r++) for (let j = 0; j < nc; j++) {
      const r0 = Math.max(0, r - 1), r1 = Math.min(nr - 1, r + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nc - 1, j + 1);
      const A = (r1 * nc + j) * 3, B = (r0 * nc + j) * 3, Cc = (r * nc + j1) * 3, D = (r * nc + j0) * 3;
      const ax = P[A] - P[B], ay = P[A + 1] - P[B + 1], az = P[A + 2] - P[B + 2], bx = P[Cc] - P[D], by = P[Cc + 1] - P[D + 1], bz = P[Cc + 2] - P[D + 2];
      let nx = (ay * bz - az * by) * ori, ny = (az * bx - ax * bz) * ori, nz = (ax * by - ay * bx) * ori; const l = Math.hypot(nx, ny, nz);
      const q = (r * nc + j) * 3;
      if (l < 1e-9) { N[q] = 0; N[q + 1] = 1; N[q + 2] = 0; } else { N[q] = nx / l; N[q + 1] = ny / l; N[q + 2] = nz / l; }
    }
    const ne = e1 - e0 + 1, idx = [], g = new THREE.BufferGeometry(), sl = (a, k) => a.slice(e0 * nc * k, (e1 + 1) * nc * k);
    for (let r = 0; r < ne - 1; r++) for (let j = 0; j < nc - 1; j++) {
      const a = r * nc + j, b = a + nc, c = a + 1, d = b + 1;
      if (ori > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    g.setAttribute('position', new THREE.BufferAttribute(sl(P, 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(sl(N, 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(sl(C, 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(sl(UV, 2), 2));
    g.setIndex(idx);
    return g;
  }
  ZS.grid = grid;

  // ---------- Stimmung je Tageszeit und Wetter ----------
  const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
  function palette(env) {
    const t = env.time, w = env.weather, grey = w !== 'clear', night = t === 'night';
    let p;
    if (night) p = { top: 0x04060d, hor: 0x0e1524, bot: 0x07080c, sun: 0xdfe9ff, sunI: 1.3, hemiS: 0x42527c, hemiG: 0x17171d, hemiI: 0.6, fogN: 150, fogF: 2400, el: 58, az: 0.7, disc: 0xcfd8ff, discAmt: 0.55, discEl: 26, dim: 0.14, cloud: 0x2a3348, em: 1,
      cover: 0.36, cloudI: 1, cloudS: 0x080a10, discI: 9, stars: 1, look: { exp: 1.15, bloom: 0.55, thr: 1.5, sat: 1.06, con: 1.06, tint: [0.97, 1, 1.05] } };
    else if (t === 'dusk') p = { top: 0x27407d, hor: 0xff9d5c, bot: 0x40302a, sun: 0xffa262, sunI: 2.5, hemiS: 0x9388c8, hemiG: 0x4a3624, hemiI: 0.62, fogN: 250, fogF: 3600, el: 9, az: 2.2, disc: 0xffb070, discAmt: 1, dim: 0.72, cloud: 0xffb48a, em: 0.55,
      cover: 0.5, cloudI: 1.5, cloudS: 0x4a3f5e, discI: 34, stars: 0, look: { exp: 1, bloom: 0.45, thr: 2.6, sat: 1.12, con: 1.06, tint: [1.04, 1, 0.95] } };
    else p = { top: 0x2c66c8, hor: 0xc3dcf2, bot: 0x8b9ca8, sun: 0xfff0dc, sunI: 2.9, hemiS: 0xbdd6ff, hemiG: 0x5c5a48, hemiI: 0.72, fogN: 350, fogF: 4600, el: 48, az: 0.9, disc: 0xfff4e0, discAmt: 1, dim: 1, cloud: 0xffffff, em: 0,
      cover: 0.45, cloudI: 1.7, cloudS: 0x8aa0bc, discI: 50, stars: 0, look: { exp: 0.86, bloom: 0.45, thr: 2.8, sat: 1.0, con: 1.08, tint: [1.015, 1, 0.985] } };
    if (grey) {
      const g = w === 'cloudy' ? 0.62 : 0.88, wet = w !== 'cloudy';
      p.top = mixHex(p.top, night ? 0x0a0c10 : 0x68717b, g); p.hor = mixHex(p.hor, night ? 0x12151b : w === 'snow' || w === 'fog' ? 0xc3c9cf : 0xa7afb8, g);
      if (!night) { p.sunI *= wet ? 0.2 : 0.5; p.hemiI *= 1.25; } else p.sunI *= 0.8;
      p.fogF *= { cloudy: 0.7, rain: 0.34, snow: 0.24, fog: 0.085 }[w]; p.fogN *= w === 'fog' ? 0.03 : 0.4; p.discAmt *= wet ? 0 : 0.3;
      p.cloud = mixHex(p.cloud, night ? 0x10131a : 0x7b838d, 0.8); p.dim *= wet ? 0.6 : 0.8;
      p.cover = wet ? 1.3 : 0.8; p.cloudI = night ? 0.7 : wet ? 0.6 : 1; p.cloudS = mixHex(p.cloudS, night ? 0x05060a : 0x353b44, 0.85); p.stars *= 0.2;
      p.look.sat *= wet ? 0.86 : 0.95; p.look.thr *= wet ? 0.7 : 0.85;
      if (w === 'snow' && !night) { p.hemiG = 0xaab2be; p.hemiI *= 1.12; }
    }
    p.grey = grey; p.wet = w === 'rain';
    return p;
  }

  function create(path, env, renderer, q) {
    const def = path.def, pal = palette(env), night = env.time === 'night', snow = env.weather === 'snow', hdr = Gf.hdr ? 1 : 0;
    const { px, py, pz, hd, kv, cf, tun, brd, stn, town, lakeF, lakeS, lakeY, rivD, rivY, n } = path;
    const root = new THREE.Group(), rnd = U.rng(900 + def.seed), P = { x: 0, y: 0, z: 0, h: 0 };
    const W = { group: root, path, def, env, pal, q, chunks: new Map(), sigVis: {}, dark: 0, K: ZS.K, grid, night, snow, hdr };
    const nCh = Math.ceil((n - 1) / CH);
    W.ahead = U.clamp(pal.fogF * 0.92, 500, 3400) * (q.view || 1); W.behind = 700;

    // ----- Himmel, Umgebungslicht, Sonne -----
    const elR = (pal.el * Math.PI) / 180, lightDir = new THREE.Vector3(Math.cos(elR) * Math.sin(pal.az), Math.sin(elR), Math.cos(elR) * Math.cos(pal.az));
    const dEl = ((pal.discEl || pal.el) * Math.PI) / 180, discDir = new THREE.Vector3(Math.cos(dEl) * Math.sin(pal.az + (night ? 2 : 0)), Math.sin(dEl), Math.cos(dEl) * Math.cos(pal.az + (night ? 2 : 0)));
    const skyMat = Gf.sky(pal, { dir: discDir, oct: q.skyOct || 4, stars: pal.stars });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(6500, 32, 16), skyMat);
    sky.renderOrder = -10; sky.frustumCulled = false; root.add(sky);
    try {
      const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
      es.add(new THREE.Mesh(sky.geometry, skyMat)); skyMat.uniforms.envCap.value = 1;
      W.envRT = pm.fromScene(es, 0, 1, 8000); pm.dispose(); skyMat.uniforms.envCap.value = 0;
    } catch (e) { W.envRT = null; }
    const sun = new THREE.DirectionalLight(U.col(pal.sun), pal.sunI);
    sun.castShadow = !!q.shadows;
    if (q.shadows) {
      const R = q.shadowR || 80, sc = sun.shadow.camera;
      sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 20; sc.far = 620;
      sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
    }
    const hemiI = pal.hemiI * (Gf.pbr ? 0.5 : 1), hemi = new THREE.HemisphereLight(U.col(pal.hemiS), U.col(pal.hemiG), hemiI);
    root.add(sun, sun.target, hemi);
    const fogCol = U.col(pal.hor), fogDark = U.col(0x040507);
    W.fog = new THREE.Fog(fogCol.clone(), pal.fogN, pal.fogF); W.sun = sun; W.lightDir = lightDir;
    // Berge am Horizont
    let ring = null;
    if (pal.fogF > 1500) {
      const mt = Gf.tMountains(def.theme); mt.repeat.set(3, 1);
      ring = new THREE.Mesh(new THREE.CylinderGeometry(6000, 6000, 1100, 64, 1, true), new THREE.MeshBasicMaterial({ map: mt, alphaTest: 0.5, side: THREE.BackSide, fog: false, depthWrite: false, color: new THREE.Color(pal.hor).lerp(new THREE.Color(night ? 0x05070c : 0xb9c8da), 0.5).convertSRGBToLinear() }));
      ring.renderOrder = -9; ring.frustumCulled = false; root.add(ring);
    }

    // ----- Materialien (für alle Abschnitte gemeinsam) -----
    const share = { ebene: 0.72, tal: 0.4, see: 0.34, berg: 0 }[def.theme], dimK = night ? 0.5 : 1; W.dimK = dimK;
    Gf.u.uSun.value.copy(lightDir); Gf.u.uSunK.value = night ? 0 : pal.grey ? 0.2 : 1;
    const leaf = (map) => Gf.leaf(map);
    const M = (W.mats = {
      ground: Gf.ground({}, { share: snow ? 0 : share, dim: dimK }),
      ballast: Gf.inject(Gf.mat({ map: Gf.tBallast(), normalMap: Gf.tBallastN(), vertexColors: true, roughness: 0.95 }), { key: 'ballast', uniforms: { tDet: Gf.u.tDet, uWet: Gf.u.uWet }, fsPars: 'uniform sampler2D tDet; uniform float uWet;\n',
        color: 'vec3 bM = texture2D(tDet, vWPos.xz * 0.013).rgb; diffuseColor.rgb *= (0.8 + 0.4 * bM.b) * mix(vec3(1.0), vec3(1.1, 0.96, 0.82), smoothstep(0.42, 0.62, bM.r)) * mix(1.0, 0.6, uWet);', rough: 'roughnessFactor = mix(roughnessFactor, 0.42, uWet * 0.7);' }),
      sleeper: Gf.mat({ map: Gf.tSleeper(), roughness: 0.9 }),
      rail: Gf.mat({ vertexColors: true, metalness: 0.85, roughness: 0.3, envMapIntensity: 1.2 }),
      prop: Gf.mat({ vertexColors: true, roughness: 0.82 }),
      prop2: Gf.mat({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }),
      tube: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),      // Tunnelwand: Licht ist eingerechnet (Lampen, Tageslicht am Portal)
      glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
      wire: new THREE.LineBasicMaterial({ color: U.col(night ? 0x0c0d0f : 0x26282b) }),
      house: Gf.mat({ map: Gf.tHouse(), vertexColors: true, emissiveMap: Gf.tHouseE(), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: pal.em * (1.1 + hdr * 0.5), roughness: 1, metalness: 1, roughnessMap: Gf.tHouseR(), metalnessMap: Gf.tHouseR(), normalMap: Gf.tHouseN(), normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 1.25 }),
      roof: Gf.mat({ map: Gf.tRoof(), normalMap: Gf.tRoofN(), vertexColors: true, roughness: 0.78, side: THREE.DoubleSide }),
      plat: Gf.mat({ map: Gf.tPlatform(), roughness: 0.85 }),
      // Wasser: drei Wellen-Lagen in verschiedener Größe laufen gegeneinander (keine sichtbare Wiederholung), in der Ferne ruhiger
      water: Gf.inject(new THREE.MeshStandardMaterial({ color: U.col(night ? 0x061425 : pal.grey ? 0x2a4656 : 0x1c4f74), roughness: 0.08, metalness: 0.6, envMapIntensity: 1.5 }), { key: 'water', uniforms: { tWN: { value: Gf.tWaterN() }, uTime: Gf.u.uTime }, fsPars: 'uniform sampler2D tWN; uniform float uTime;\n',
        normal: ['vec2 wp = vWPos.xz; float wd = distance(vWPos, cameraPosition);',
          'vec2 w1 = texture2D(tWN, wp * 0.085 + vec2(uTime * 0.021, uTime * 0.013)).xy * 2.0 - 1.0, w2 = texture2D(tWN, wp * 0.019 - vec2(uTime * 0.006, uTime * 0.009) + 0.37).xy * 2.0 - 1.0, w3 = texture2D(tWN, wp * 0.33 + vec2(-uTime * 0.03, uTime * 0.045)).xy * 2.0 - 1.0;',
          'vec2 wn = (w1 * 0.3 + w2 * 0.22 + w3 * 0.22 * (1.0 - smoothstep(15.0, 140.0, wd))) * (1.0 - 0.65 * smoothstep(150.0, 1100.0, wd));',
          'normal = normalize(mat3(viewMatrix) * normalize(vec3(wn.x, 1.0, wn.y)));'].join('\n') }),
      glass: new THREE.MeshStandardMaterial({ color: U.col(0x9fb4c4), transparent: true, opacity: 0.3, roughness: 0.12, metalness: 0.6, side: THREE.DoubleSide, depthWrite: false }),
      leafy: leaf(Gf.tLeafy()), conif: leaf(Gf.tConifer()), tuft: leaf(Gf.tTuft()),
      person: Gf.mat({ roughness: 0.82 }),
      hand: new THREE.MeshBasicMaterial({ color: 0x08090a }),
      // Lichtflecken unter den Bahnsteiglampen
      pool: new THREE.MeshBasicMaterial({ map: Gf.tGlow(), vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }),
    });
    if (snow) M.plat.color.setRGB(1.9, 1.98, 2.08);      // Schnee auf dem Bahnsteig
    const envMats = []; for (const k in M) if (M[k].envMapIntensity != null) envMats.push([M[k], M[k].envMapIntensity]);
    W.glowK = 1 + hdr * 2.2;

    // ----- Gelände-Höhe -----
    // d = Abstand von der Schotterbett-Kante nach außen, side = −1 rechts / +1 links, (x, z) = Ort in der Welt
    const thr = 0.72 - def.wood * 0.5;
    W.forest = (x, z) => U.fbm(x / 190 + 3, z / 190 + 1, 3) - thr;
    function natural(i, d, side, x, z) {
      const ty = py[i]; let h = ty + cf[i];
      const rel = (U.fbm(x / 260 + 5, z / 260 + 9, 4) - 0.5) * 2;
      h += rel * def.relief * U.smooth(8, 220, d) * (1 - 0.85 * stn[i]) * (brd[i] ? 0.3 : 1);
      if (def.mtn) h += def.mtn * U.smooth(110, 700, d) * (0.3 + 1.4 * U.fbm(x / 800 + 3, z / 800 + 1, 3));
      if (lakeF[i] > 0 && side === lakeS[i]) h = U.lerp(h, U.lerp(Math.min(h, lakeY[i] + 1.4), lakeY[i] - 3.5, U.smooth(9, 36, d)), lakeF[i]);
      if (tun[i]) h = Math.max(h, ty + 9.6);
      if (rivD[i] < 400) { const rf = U.smooth(45 + 170 * U.smooth(50, 350, d), 0, rivD[i]); if (rf > 0) h = U.lerp(h, Math.min(h, rivY[i] - 0.4), rf); }      // Flusstal bleibt offen
      return h;
    }
    function groundH(i, d, side, x, z) {
      const nat = natural(i, d, side, x, z);
      if (tun[i] || brd[i]) return nat;
      const edge = py[i] - 0.8;
      return U.lerp(edge, nat, U.smooth(0, U.clamp(Math.abs(nat - edge) * 2 + 3, 5, 90), d));
    }
    W.groundH = groundH;
    // Höhe an einer beliebigen Stelle (s, seitlicher Abstand lat); liefert auch den Ort in P
    W.groundAt = function (s, lat, out) {
      path.pos(s, lat, out); const i = U.clamp(Math.round(s / DS), 0, n - 1), side = lat < 2.25 ? -1 : 1, d = side < 0 ? FR - lat : lat - FL;
      out.y = d < 0 ? py[i] - 0.8 : groundH(i, d, side, out.x, out.z); out.d = d; out.side = side; out.i = i;
      return out;
    };
    // seitliche Grenze an der Innenseite enger Bögen (sonst überschlägt sich das Gelände)
    W.dMax = (i, side) => { const kk = kv[i] * side; return kk > 1e-5 ? Math.max(0, 0.82 / kk - (side > 0 ? FL : -FR)) : 1e9; };

    // ----- Gelände-Farbe -----
    const cG1 = U.col(0x4f6c38), cG2 = U.col(0x3a552b), cG3 = U.col(0x727f42), cDry = U.col(0x7d7448), cGravel = U.col(0x6f665c), cRock = U.col(0x7b766f), cSand = U.col(0xb5a47c), cSnow = U.col(0xe9eef4), cWood = U.col(0x2c4424);
    const tc = new THREE.Color();
    function tint(i, d, side, o) {
      const ty = py[i], x = o.x, z = o.z, hh = o.y - ty; let kind = 0, sn = snow ? 0.86 : 0, fld = 0;
      tc.copy(cG1).lerp(cG2, U.fbm(x / 70 + 1, z / 70 + 2, 2)).lerp(cG3, U.smooth(0.45, 0.75, U.fbm(x / 210 + 7, z / 210 + 4, 2)) * 0.7);
      const wd = W.forest(x, z);
      if (share > 0 && d > 30 && town[i] < 0.45 && !tun[i] && wd < 0.02) fld = 1;
      if (wd > 0 && d > 6) tc.lerp(cWood, 0.6);
      if (d < 7 && !tun[i]) tc.lerp(cDry, 0.45 * (1 - d / 7));                                   // am Bahndamm ist das Gras trockener
      if (def.theme === 'berg' && hh > 20 + 26 * U.fbm(x / 60, z / 60, 2)) { tc.copy(cRock).multiplyScalar(0.8 + 0.4 * U.fbm(x / 23, z / 23, 2)); kind = 2; fld = 0; sn = Math.max(sn * 0.7, U.smooth(70, 120, hh) * 0.9); }
      if (tun[i] && d < 14) { tc.lerp(cRock, 0.6); kind = 1.4; }
      if (lakeF[i] > 0.4 && side === lakeS[i] && o.y < lakeY[i] + 0.9) { tc.copy(cSand); kind = 1; fld = 0; sn *= 0.3; }
      if (d < 1.8 && !tun[i] && !brd[i]) { tc.copy(cGravel); kind = 1; sn *= 0.5; }
      if (brd[i] && path.bridges[brd[i] - 1][2] === 'fluss') { tc.copy(cSand).multiplyScalar(0.6); kind = 1; fld = 0; sn = 0; }
      if (sn > 0) tc.lerp(cSnow, sn);
      o.r = tc.r * dimK; o.g = tc.g * dimK; o.b = tc.b * dimK; o.u = kind; o.v = fld;
    }
    W.tint = tint;

    // Achsen an einer Stelle der Strecke: x = links, y = oben, z = in Fahrtrichtung (yaw dreht zusätzlich)
    W.frameM = function (s, lat, y, yaw, out) {
      path.pos(s, lat, P); const h = P.h + (yaw || 0), c = Math.cos(h), sn = Math.sin(h);
      return out.set(c, 0, sn, P.x, 0, 1, 0, P.y + y, -sn, 0, c, P.z, 0, 0, 0, 1);
    };
    const Mx = new THREE.Matrix4();

    // ----- Gelände eines Abschnitts -----
    function terrain(C) {
      const rows = []; for (let i = Math.max(0, C.i0 - 2); i <= Math.min(n - 1, C.i1 + 2); i += 2) rows.push(i);
      if (rows[rows.length - 1] < C.i1) rows.push(C.i1);
      const e0 = rows.indexOf(C.i0), e1 = rows.indexOf(C.i1);
      for (const side of [-1, 1]) {
        const g = grid(rows, DCOL.length, (i, j, o) => {
          const d = Math.min(DCOL[j], W.dMax(i, side)), lat = side > 0 ? FL + d : FR - d, ch = Math.cos(hd[i]), sh = Math.sin(hd[i]);
          o.x = px[i] + ch * lat; o.z = pz[i] - sh * lat; o.y = groundH(i, d, side, o.x, o.z); tint(i, d, side, o);
        }, e0, e1, side);
        const m = new THREE.Mesh(g, M.ground); m.receiveShadow = true; m.castShadow = !!q.shadows; C.group.add(m);
      }
      // Deckel über Tunneln, Talboden unter Brücken
      const er = rows.slice(e0, e1 + 1), LAT = [FR, -0.5, 5, FL];
      for (const flag of [tun, brd]) {
        let run = [];
        const flush = () => {
          if (run.length > 1) {
            const g = grid(run, 4, (i, j, o) => { const lat = LAT[j], ch = Math.cos(hd[i]), sh = Math.sin(hd[i]); o.x = px[i] + ch * lat; o.z = pz[i] - sh * lat; o.y = py[i] + cf[i]; tint(i, 0, j < 2 ? -1 : 1, o); }, 0, run.length - 1, 1);
            const m = new THREE.Mesh(g, M.ground); m.receiveShadow = true; m.castShadow = !!q.shadows; C.group.add(m);
          }
          run = [];
        };
        for (const i of er) { if (flag[i]) run.push(i); else flush(); }
        flush();
      }
    }

    // ----- Schotterbett, Schwellen, Schienen -----
    const PROF = [[FR, -0.8, 0], [-2.9, -0.78, 0], [-2.05, 0, 1], [-1.35, 0, 1], [1.35, 0, 1], [2.25, -0.21, 0], [3.15, 0, 2], [5.85, 0, 2], [6.55, 0, 2], [7.4, -0.78, 0], [FL, -0.8, 0]];
    const cRust = U.col(0x3a271d), cSteel = U.col(0xc4c8cd);
    function track(C) {
      const rows = []; for (let i = C.i0; i <= C.i1; i++) rows.push(i);
      const bk = (snow ? 1.5 : 1) * dimK;
      let g = grid(rows, PROF.length, (i, j, o) => {
        const pr = PROF[j], lat = pr[0], c = path.cantI(i), ch = Math.cos(hd[i]), sh = Math.sin(hd[i]);
        o.x = px[i] + ch * lat; o.z = pz[i] - sh * lat; o.y = py[i] + (pr[2] === 1 ? -0.21 - c * lat : pr[2] === 2 ? -0.21 - c * (lat - TG) : pr[1]);
        const e = pr[2] ? 1 : 0.8; o.r = e * bk; o.g = e * 0.96 * bk; o.b = e * 0.9 * bk; o.u = lat / 3.2; o.v = (i * DS) / 3.2;
      }, 0, rows.length - 1, 1);
      let m = new THREE.Mesh(g, M.ballast); m.receiveShadow = true; C.group.add(m);
      for (const Tc of [0, TG]) {
        g = grid(rows, 2, (i, j, o) => {
          const lat = Tc + (j ? 1.3 : -1.3), c = path.cantI(i), ch = Math.cos(hd[i]), sh = Math.sin(hd[i]);
          o.x = px[i] + ch * lat; o.z = pz[i] - sh * lat; o.y = py[i] - 0.168 - c * (lat - Tc); o.u = j; o.v = (i * DS) / 2.4;
        }, 0, rows.length - 1, 1);
        m = new THREE.Mesh(g, M.sleeper); m.receiveShadow = true; C.group.add(m);
      }
      // Schienen: je Schiene drei Flächen (außen, Kopf, innen)
      const nr = rows.length, Pp = new Float32Array(4 * nr * 18), Nn = new Float32Array(4 * nr * 18), Cc = new Float32Array(4 * nr * 18), idx = [];
      let v = 0;
      for (let r = 0; r < 4; r++) {
        const Tc = r < 2 ? 0 : TG, off = (r % 2 ? 1 : -1) * 0.7525, base = v / 3;
        const pts = [[off + 0.075, -0.165, 1, 0], [off + 0.036, 0, 1, 0], [off + 0.036, 0, 0, 1], [off - 0.036, 0, 0, 1], [off - 0.036, 0, -1, 0], [off - 0.075, -0.165, -1, 0]];
        for (const i of rows) {
          const c = path.cantI(i), ch = Math.cos(hd[i]), sh = Math.sin(hd[i]);
          for (let k = 0; k < 6; k++) {
            const pt = pts[k], lat = Tc + pt[0], top = k === 2 || k === 3, col = top ? cSteel : cRust;
            Pp[v] = px[i] + ch * lat; Pp[v + 1] = py[i] - c * pt[0] + pt[1]; Pp[v + 2] = pz[i] - sh * lat;
            Nn[v] = ch * pt[2]; Nn[v + 1] = pt[3]; Nn[v + 2] = -sh * pt[2];
            Cc[v] = col.r * dimK; Cc[v + 1] = col.g * dimK; Cc[v + 2] = col.b * dimK; v += 3;
          }
        }
        for (let j = 0; j < nr - 1; j++) for (let f = 0; f < 3; f++) { const a = base + j * 6 + f * 2, b = a + 1, c2 = a + 6, d = c2 + 1; idx.push(a, b, c2, b, d, c2); }
      }
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); g.setIndex(idx);
      m = new THREE.Mesh(g, M.rail); m.receiveShadow = true; C.group.add(m);
    }

    // ----- Oberleitung: Masten alle 50 m, Fahrdraht im Zickzack, Tragseil mit Hängern -----
    const cMast = U.col(0x75827c).multiplyScalar(dimK), cIso = U.col(0x5a3526).multiplyScalar(dimK);
    function wires(C) {
      const lp = [], B = C.B, A = { x: 0, y: 0, z: 0, h: 0 }, Bp = { x: 0, y: 0, z: 0, h: 0 };
      for (let i = C.i0; i < C.i1; i += 10) {
        const i2 = Math.min(i + 10, n - 1), tA = tun[i], tB = tun[i2];
        if (!tA) for (const [lat, dir] of [[-4.3, 1], [TG + 3.35, -1]]) {
          const x = dir > 0 ? 0.95 : 0;      // rechts steht der Mast weiter außen, damit er keine Tafel und kein Signal verdeckt
          W.frameM(i * DS, lat, 0, 0, Mx);
          B.box(Mx, 0.2, 8.6, 0.24, 0, 3.5, 0, cMast);
          B.box(Mx, 3.6 + x, 0.07, 0.07, dir * (1.8 + x / 2), 6.95, 0, cMast);
          B.box(Mx, 3.4 + x, 0.06, 0.06, dir * (1.5 + x / 2), 6.1, 0, cMast, 0, 0, dir * (x ? 0.38 : 0.49));
          B.box(Mx, 1.3, 0.05, 0.05, dir * (2.75 + x), 5.62, 0, cMast, 0, 0, dir * -0.12);
          B.box(Mx, 0.13, 0.32, 0.13, dir * 0.4, 6.95, 0, cIso);
        }
        for (const Tc of [0, TG]) {
          const z0 = ((i / 10) & 1 ? 0.3 : -0.3) * (Tc ? -1 : 1), yA = tA ? 6.3 : 6.95, yB = tB ? 6.3 : 6.95;
          for (let k = 0; k < 4; k++) {
            const t0 = k / 4, t1 = (k + 1) / 4, sA = (i + (i2 - i) * t0) * DS, sB = (i + (i2 - i) * t1) * DS;
            path.pos(sA, Tc + z0 * (1 - 2 * t0), A); path.pos(sB, Tc + z0 * (1 - 2 * t1), Bp);
            const mA = U.lerp(yA, yB, t0) - 3.2 * t0 * (1 - t0), mB = U.lerp(yA, yB, t1) - 3.2 * t1 * (1 - t1);
            lp.push(A.x, A.y + 5.5, A.z, Bp.x, Bp.y + 5.5, Bp.z, A.x, A.y + mA, A.z, Bp.x, Bp.y + mB, Bp.z);
            if (k) lp.push(A.x, A.y + 5.5, A.z, A.x, A.y + mA, A.z);
          }
        }
      }
      if (!lp.length) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      C.group.add(new THREE.LineSegments(g, M.wire));
    }

    // ----- Abschnitte bauen und abräumen -----
    function buildChunk(ci) {
      const i0 = ci * CH, i1 = Math.min(i0 + CH, n - 1);
      const C = { ci, i0, i1, s0: i0 * DS, s1: i1 * DS, group: new THREE.Group(), B: new Batch(), B2: new Batch(), BG: new Batch(), BH: new Batch(), BR: new Batch(), BW: new Batch(), BL: new Batch(), hands: [], lod: [], sig: [], spin: [], blink: [], people: [], casters: [] };
      terrain(C); track(C); if (def.elec) wires(C);
      ZS.Scenery.build(W, C);
      const add = (b, mat, cast, recv) => { const m = b.mesh(mat, cast, recv); if (m) C.group.add(m); return m; };
      add(C.B, M.prop, q.shadows, true); add(C.B2, M.prop2, q.shadows, true); add(C.BG, M.glow); add(C.BH, M.house, q.shadows, true); add(C.BR, M.roof, q.shadows, true);
      const gw = add(C.BW, M.glass); if (gw) gw.renderOrder = 3;
      const gl = add(C.BL, M.pool); if (gl) gl.renderOrder = 2;
      C.ends = []; for (const i of [i0, i1]) for (const lat of [-700, 700]) { path.pos(i * DS, lat, P); C.ends.push(new THREE.Vector3(P.x, P.y, P.z)); }
      root.add(C.group);
      return C;
    }
    function dropChunk(C) {
      root.remove(C.group);
      C.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.keepGeo) o.geometry.dispose(); if (o.material && o.material.ownMat) o.material.dispose(); });
      for (const k of C.sig) delete W.sigVis[k];
    }

    // ----- Regen / Schnee -----
    let fx = null;
    const wx = env.weather, nFx = wx === 'rain' ? q.rain : wx === 'snow' ? Math.round(q.rain * 1.6) : 0, BOXS = [44, 24, 44];
    if (nFx) {
      const base = new Float32Array(nFx * 3); for (let i = 0; i < nFx * 3; i++) base[i] = rnd();
      const g = new THREE.BufferGeometry(), per = wx === 'rain' ? 2 : 1;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nFx * per * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const obj = wx === 'rain' ? new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: U.col(0xb9c8d8), transparent: true, opacity: night ? 0.22 : 0.4, depthWrite: false }))
        : new THREE.Points(g, new THREE.PointsMaterial({ color: U.col(night ? 0x8d97a6 : 0xffffff), size: 0.12, map: Gf.tGlow(), transparent: true, opacity: 0.95, depthWrite: false }));
      obj.frustumCulled = false; obj.renderOrder = 5; root.add(obj);
      fx = { base, g, obj, per, vel: wx === 'rain' ? [1.2, -11, 0.6] : [0.9, -1.5, 0.4] };
    }

    const camP = new THREE.Vector3(), lastCam = new THREE.Vector3(), camV = new THREE.Vector3(), camF = new THREE.Vector3();
    W.update = function (camS, cam, dt, time, force) {
      const L = CH * DS, cc = Math.floor(camS / L), c0 = Math.max(0, Math.floor((camS - W.behind) / L)), c1 = Math.min(nCh - 1, Math.floor((camS + W.ahead) / L));
      let built = 0;
      for (let k = 0; k <= c1 - c0; k++) {
        for (const c of k ? [cc + k, cc - k] : [cc]) {
          if (c < c0 || c > c1 || W.chunks.has(c)) continue;
          if (built && !force) continue;
          W.chunks.set(c, buildChunk(c)); built++;
        }
      }
      for (const [c, C] of W.chunks) if (c < c0 - 1 || c > c1 + 1) { dropChunk(C); W.chunks.delete(c); }
      // Schatten nur für nahe Abschnitte (spart Zeit)
      camP.setFromMatrixPosition(cam.matrixWorld);
      sky.position.copy(camP); if (ring) ring.position.set(camP.x, camP.y + 420, camP.z);
      sun.position.copy(camP).addScaledVector(lightDir, 300); sun.target.position.copy(camP); sun.target.updateMatrixWorld();
      // Tunnel: Himmelslicht weg, Augen gewöhnen sich an die Dunkelheit
      const inT = path.inTunnel(camS) ? 1 : 0; W.dark = U.damp(W.dark, inT, inT ? 4 : 2.2, dt);
      const lit = 1 - 0.93 * W.dark;
      hemi.intensity = hemiI * lit; for (const em of envMats) em[0].envMapIntensity = em[1] * lit;
      sun.intensity = pal.sunI * lit;
      W.fog.color.copy(fogCol).lerp(fogDark, W.dark);
      // Bewegtes: Wasser, Blinklichter, Windräder, Signal-Schein
      const on = Math.floor(time * 1.7) % 2; cam.getWorldDirection(camF);
      for (const C of W.chunks.values()) {
        for (const b of C.blink) b.material.color.setScalar(((b.ph + on) % 2 ? 1 : 0.04)).multiply(b.col);
        for (const r of C.spin) r.rotation.z += dt * r.userData.w;
        const near = Math.abs(C.ci - cc) <= 1; for (const im of C.casters) im.castShadow = near;
        if (C.tuft) C.tuft.visible = Math.abs(C.ci - cc) <= 2;
        // ganz hinter der Kamera: nicht zeichnen; weit weg: Bäume mit wenigen Flächen, keine Büsche
        let vis = near; if (!vis) for (const e of C.ends) if ((e.x - camP.x) * camF.x + (e.y - camP.y) * camF.y + (e.z - camP.z) * camF.z > -20) { vis = true; break; }
        C.group.visible = vis;
        const far = Math.abs(C.ci - cc) > 3; if (C.far !== far) { C.far = far; for (const l of C.lod) { if (l.bush) l.im.visible = !far; else l.im.geometry = far ? W.sh.leafyF : l.geo; } }
      }
      for (const k in W.sigVis) { const v = W.sigVis[k], d = camP.distanceTo(v.pos), sc = U.clamp(d * 0.011, 0.45, 13); v.glow.scale.set(sc, sc, 1); }
      // Niederschlag: Tropfen stehen in der Welt, der Kasten wandert mit der Kamera
      if (fx) {
        if (dt > 0) camV.subVectors(camP, lastCam).divideScalar(dt); lastCam.copy(camP);
        if (camV.length() > 120) camV.set(0, 0, 0);
        const a = fx.g.attributes.position.array, b = fx.base, v = fx.vel, tau = 0.028;
        const rx = (v[0] - camV.x) * tau, ry = (v[1] - camV.y) * tau, rz = (v[2] - camV.z) * tau;
        for (let i = 0, o = 0; i < nFx; i++) {
          const x = camP.x + U.mod(b[i * 3] * BOXS[0] + v[0] * time - camP.x + BOXS[0] / 2, BOXS[0]) - BOXS[0] / 2;
          const y = camP.y + U.mod(b[i * 3 + 1] * BOXS[1] + v[1] * time - camP.y + BOXS[1] / 2, BOXS[1]) - BOXS[1] / 2;
          const z = camP.z + U.mod(b[i * 3 + 2] * BOXS[2] + v[2] * time - camP.z + BOXS[2] / 2, BOXS[2]) - BOXS[2] / 2;
          a[o++] = x; a[o++] = y; a[o++] = z;
          if (fx.per === 2) { a[o++] = x - rx; a[o++] = y - ry; a[o++] = z - rz; }
        }
        fx.g.attributes.position.needsUpdate = true; fx.obj.visible = W.dark < 0.5;
      }
    };
    // Signalbild setzen: 'rot' | 'gelb' | 'gruen'
    const SC = { rot: [1, 0.05, 0.02], gelb: [1, 0.66, 0.04], gruen: [0.08, 1, 0.32] }, ORD = ['rot', 'gelb', 'gruen'];
    W.setSignal = function (idx, asp) {
      const v = W.sigVis[idx]; if (!v || v.asp === asp) return; v.asp = asp;
      const c = SC[asp], k = (night ? 1.3 : 1.7) * W.glowK;
      ORD.forEach((nm, j) => { if (nm === asp) v.lamps[j].material.color.setRGB(c[0] * k, c[1] * k, c[2] * k); else v.lamps[j].material.color.setRGB(0.02, 0.02, 0.02); });
      v.glow.material.color.setRGB(c[0], c[1], c[2]); v.glow.material.opacity = night ? 0.95 : 0.7;
    };
    // Bahnhofsuhren: Zeiger auf die Spielzeit stellen (einmal je Spielsekunde)
    let clk = -1;
    W.setClock = function (sec) {
      sec = Math.floor(sec); const neu = sec !== clk; clk = sec;
      for (const C of W.chunks.values()) if (C.hands.length && (neu || !C.handsOk)) {
        C.handsOk = true;
        for (const h of C.hands) { h.m.rotation.z = -h.f * 2 * Math.PI * (h.hour ? (sec / 43200) % 1 : (sec / 3600) % 1); h.m.updateMatrix(); }
      }
    };
    // Fahrgäste steigen ein: der Bahnsteig leert sich (frac 0..1)
    W.board = function (st, frac) {
      for (const C of W.chunks.values()) for (const p of C.people) if (p.st === st) for (const m of p.meshes) m.count = Math.round(p.n * (1 - U.clamp(frac, 0, 1)));
    };
    W.dispose = function () {
      for (const C of W.chunks.values()) dropChunk(C); W.chunks.clear();
      if (sun.shadow.dispose) sun.shadow.dispose(); else if (sun.shadow.map) sun.shadow.map.dispose();      // Schattenbild freigeben (bis 96 MB)
      if (sun.dispose) sun.dispose();
      U.disposeTree(root); if (W.envRT) W.envRT.dispose();
      for (const k in M) M[k].dispose();
      if (W.sh) { for (const k of ['conif', 'leafyA', 'leafyB', 'leafyF', 'bush', 'tuft', 'plane', 'lamp', 'hand', 'tower', 'blade', 'hub']) W.sh[k].dispose(); for (const g of W.sh.person) g.dispose(); for (const k in W.sh.depth) W.sh.depth[k].dispose(); }
    };
    return W;
  }
  ZS.World = { create, palette };
})();
