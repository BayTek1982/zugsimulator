/* FAHRT FREI – Kulisse je Abschnitt: Tunnel, Brücken, Bahnhöfe, Signale, Tafeln, Bahnübergänge, Häuser, Bäume, Wasser */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U, Gf = ZS.Gfx, { TG, FR, FL, DS, DCOL } = ZS.K;
  const Mx = new THREE.Matrix4(), My = new THREE.Matrix4(), P = { x: 0, y: 0, z: 0, h: 0 }, Q = { x: 0, y: 0, z: 0, h: 0 };
  // Punkt in den Achsen einer Matrix → Welt
  const pt = (M, x, y, z) => { const e = M.elements; return { x: e[0] * x + e[4] * y + e[8] * z + e[12], y: e[1] * x + e[5] * y + e[9] * z + e[13], z: e[2] * x + e[6] * y + e[10] * z + e[14] }; };
  const keepG = (g) => { g.keepGeo = true; return g; };

  // Tunnel-Querschnitt (seitlich, Höhe über Schienenoberkante)
  const TUBE = [[-4.6, -0.8]]; for (let k = 0; k <= 10; k++) { const a = Math.PI * (1 - k / 10); TUBE.push([2.25 + 6.85 * Math.cos(a), 3.0 + 4.5 * Math.sin(a)]); } TUBE.push([9.1, -0.8]);

  // Karten über Kreuz (Fichte, Gras, ferne Bäume); u0/u1/v0/v1 = Ausschnitt im Bild
  function cards(list, cy, top) {
    const pos = [], nor = [], uv = [], col = [], e = new THREE.Euler(), v = new THREE.Vector3();
    for (const c of list) {
      const v1 = c.v1 == null ? 1 : c.v1, u0 = c.u0 || 0, u1 = c.u1 == null ? 1 : c.u1, pts = [[-c.w / 2, 0, u0, c.v0 || 0], [c.w / 2, 0, u1, c.v0 || 0], [c.w / 2, c.h, u1, v1], [-c.w / 2, c.h, u0, v1]].map((p) => {
        v.set(p[0], p[1], 0).applyEuler(e.set(c.rx || 0, 0, 0)); v.y += c.y || 0; v.applyEuler(e.set(0, c.ry || 0, 0));
        const ny = v.y - cy + 1.2, nl = Math.hypot(v.x, ny, v.z) || 1, sh = 0.5 + 0.5 * U.clamp(v.y / top, 0, 1);
        return [v.x, v.y, v.z, v.x / nl, ny / nl, v.z / nl, p[2], p[3], sh];
      });
      for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { const p = pts[k]; pos.push(p[0], p[1], p[2]); nor.push(p[3], p[4], p[5]); uv.push(p[6], p[7]); col.push(p[8], p[8], p[8]); }
    }
    return geoOf(pos, nor, uv, col);
  }
  function geoOf(pos, nor, uv, col) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return keepG(g);
  }
  // Laubbaum oder Busch: Stamm und Äste als Körper, die Krone aus vielen kleinen Karten mit Blatt-Büscheln.
  // Die Karten bekommen die Richtung „von der Kronenmitte nach außen“ als Flächenrichtung – so wird die Krone wie eine Kugel beleuchtet.
  function treeGeo(seed, o) {
    const r = U.rng(seed), pos = [], nor = [], uv = [], col = [], A = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), N = new THREE.Vector3(), V = new THREE.Vector3();
    const cc = o.c, yLo = o.y0, yHi = o.y1;
    const vert = (x, y, z, u, w, sh, nx, ny, nz) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u, w); col.push(sh, sh, sh); };
    // Ast/Stamm: Kegelstumpf von a nach b
    const limb = (a, b, r0, r1, n) => {
      A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); X.set(1, 0, 0); if (Math.abs(A.x) > 0.9) X.set(0, 0, 1); Y.crossVectors(A, X).normalize(); X.crossVectors(Y, A);
      const ring = (p, rad, k) => { const an = (k / n) * 6.283, cx = Math.cos(an), sx = Math.sin(an); return [p[0] + (X.x * cx + Y.x * sx) * rad, p[1] + (X.y * cx + Y.y * sx) * rad, p[2] + (X.z * cx + Y.z * sx) * rad, X.x * cx + Y.x * sx, X.y * cx + Y.y * sx, X.z * cx + Y.z * sx, 0.02 + 0.21 * (k / n)]; };
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), vt = Math.min(0.44, len * 0.09);
      for (let k = 0; k < n; k++) {
        const p0 = ring(a, r0, k), p1 = ring(a, r0, k + 1), q0 = ring(b, r1, k), q1 = ring(b, r1, k + 1);
        for (const [p, w] of [[p0, 0.03], [p1, 0.03], [q1, 0.03 + vt], [p0, 0.03], [q1, 0.03 + vt], [q0, 0.03 + vt]]) vert(p[0], p[1], p[2], p[6], w, 0.9, p[3], p[4], p[5]);
      }
    };
    if (o.trunk) {
      limb([0, -0.5, 0], [0.05, 2.4, 0.03], 0.3, 0.2, 6); limb([0.05, 2.4, 0.03], [0, 4.9, 0], 0.2, 0.11, 6);
      for (const L of o.lobes.slice(1, 5)) limb([0, 2.6 + r() * 1.2, 0], [L[0] * 0.75, L[1] - 0.3, L[2] * 0.75], 0.1, 0.04, 4);
    }
    for (const L of o.lobes) {
      for (let k = 0; k < o.per; k++) {
        const az = r() * 6.283, el = (r() - 0.25) * 1.5, dx = Math.cos(az) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(az) * Math.cos(el), rad = L[3] * (0.35 + r() * 0.45);
        const cx = L[0] + dx * rad, cy = L[1] + dy * rad * 0.8, cz = L[2] + dz * rad, ha = az + (r() - 0.5) * 2.2;
        N.set(dx * 0.5 + Math.cos(ha) * 0.9, dy * 0.45 + (r() - 0.5) * 0.5, dz * 0.5 + Math.sin(ha) * 0.9).normalize();
        X.set(-N.z, 0, N.x).normalize(); Y.crossVectors(N, X);
        const roll = (r() - 0.5) * 1.2, cr = Math.cos(roll), sr = Math.sin(roll), sz = L[3] * (1.15 + r() * 0.45) * 0.5, cell = (r() * 4) | 0, u0 = cell * 0.25 + 0.006, u1 = u0 + 0.238;
        const P = [[-1, -1, u0, 0.512], [1, -1, u1, 0.512], [1, 1, u1, 0.988], [-1, 1, u0, 0.988]].map((q) => {
          const ax = (q[0] * cr - q[1] * sr) * sz, ay = (q[0] * sr + q[1] * cr) * sz;
          V.set(cx + X.x * ax + Y.x * ay, cy + X.y * ax + Y.y * ay, cz + X.z * ax + Y.z * ay);
          const nx = V.x - cc[0], ny = (V.y - cc[1]) * 0.9 + o.up, nz = V.z - cc[2], nl = Math.hypot(nx, ny, nz) || 1;
          const out = Math.min(1, Math.hypot(V.x - cc[0], V.z - cc[2]) / o.rad), sh = (0.5 + 0.5 * U.clamp((V.y - yLo) / (yHi - yLo), 0, 1)) * (0.78 + 0.22 * out);
          return [V.x, Math.max(V.y, o.floor), V.z, q[2], q[3], sh, nx / nl, ny / nl, nz / nl];
        });
        for (const i of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { const q = P[i]; vert(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]); }
      }
    }
    return geoOf(pos, nor, uv, col);
  }
  const white = (g) => { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return keepG(g); };

  // Mensch aus runden Teilen; vier Teile mit je eigener Farbe: Hose und Schuhe, Oberteil mit Armen, Haut, Haare
  function personParts() {
    const cyl = (rt, rb, h, n, x, y, z, rz) => U.xf(new THREE.CylinderGeometry(rt, rb, h, n, 1, true), x, y, z, 0, 0, rz || 0);
    const legs = U.merge([cyl(0.08, 0.062, 0.84, 6, 0.092, 0.46, 0), cyl(0.08, 0.062, 0.84, 6, -0.092, 0.46, 0), U.box(0.1, 0.075, 0.25, 0.092, 0.037, 0.045), U.box(0.1, 0.075, 0.25, -0.092, 0.037, 0.045),
      U.xf(new THREE.CylinderGeometry(0.15, 0.155, 0.22, 7), 0, 0.9, 0, 0, 0, 0, 1.15, 1, 0.72)]);
    const torso = U.merge([U.xf(new THREE.CylinderGeometry(0.165, 0.145, 0.52, 8), 0, 1.22, 0, 0, 0, 0, 1.22, 1, 0.72), U.xf(new THREE.SphereGeometry(0.165, 8, 4, 0, 6.283, 0, 1.571), 0, 1.48, 0, 0, 0, 0, 1.22, 0.45, 0.72),
      cyl(0.052, 0.042, 0.6, 5, 0.25, 1.17, 0, 0.09), cyl(0.052, 0.042, 0.6, 5, -0.25, 1.17, 0, -0.09)]);
    const skin = U.merge([U.xf(new THREE.SphereGeometry(0.105, 7, 6), 0, 1.63, 0.005, 0, 0, 0, 0.92, 1.1, 1), U.xf(new THREE.CylinderGeometry(0.045, 0.05, 0.1, 5), 0, 1.5, 0), U.xf(new THREE.SphereGeometry(0.046, 5, 3), 0.277, 0.85, 0), U.xf(new THREE.SphereGeometry(0.046, 5, 3), -0.277, 0.85, 0)]);
    const hair = U.merge([U.xf(new THREE.SphereGeometry(0.113, 7, 4, 0, 6.283, 0, 1.75), 0, 1.645, -0.012, -0.25, 0, 0, 0.95, 1.08, 1.04)]);
    return [legs, torso, skin, hair].map(keepG);
  }

  function shared(W) {
    const k = W.dimK, c = (hex, m) => U.col(hex).multiplyScalar(k * (m == null ? 1 : m)), path = W.path;
    const S = {
      conif: cards([{ w: 5.0, h: 10, ry: 0 }, { w: 5.0, h: 10, ry: 1.047 }, { w: 5.0, h: 10, ry: 2.094 }], 5, 10),
      leafyA: treeGeo(11, { trunk: true, per: 4, c: [0, 5.7, 0], y0: 3.4, y1: 8.6, rad: 3.6, up: 1.6, floor: 2.2, lobes: [[0, 6.3, 0, 2.5], [1.8, 5.3, 0.5, 1.9], [-1.6, 5.5, -0.9, 1.9], [0.2, 5.1, -1.9, 1.7], [-0.4, 5.1, 1.8, 1.7], [0.3, 7.6, 0.2, 1.6]] }),
      leafyB: treeGeo(23, { trunk: true, per: 4, c: [0, 5.9, 0], y0: 3.2, y1: 9.4, rad: 3.2, up: 1.6, floor: 2.0, lobes: [[0.1, 6.6, 0, 2.2], [1.4, 5.0, -0.7, 1.7], [-1.5, 5.3, 0.6, 1.8], [-0.3, 4.9, -1.6, 1.5], [0.5, 5.2, 1.6, 1.6], [-0.2, 8.2, 0.1, 1.7], [0.9, 7.2, 0.9, 1.3]] }),
      leafyF: cards([{ w: 8.4, h: 9.0, ry: 0, u0: 0.252, u1: 0.498, v0: 0.004, v1: 0.496 }, { w: 8.4, h: 9.0, ry: 1.047, u0: 0.502, u1: 0.748, v0: 0.004, v1: 0.496 }, { w: 8.4, h: 9.0, ry: 2.094, u0: 0.252, u1: 0.498, v0: 0.004, v1: 0.496 }], 5.4, 9),
      bush: treeGeo(37, { trunk: false, per: 3, c: [0, 0.5, 0], y0: 0, y1: 2.3, rad: 1.7, up: 1.3, floor: -0.2, lobes: [[0, 1.1, 0, 1.25], [0.9, 0.8, 0.3, 1.0], [-0.8, 0.85, -0.4, 1.0], [0.1, 0.8, -0.9, 0.9]] }),
      tuft: cards([{ w: 1.5, h: 0.95, ry: 0, u0: 0, u1: 0.5 }, { w: 1.5, h: 0.95, ry: 1.2, u0: 0.5, u1: 1 }, { w: 1.5, h: 0.95, ry: 2.3, u0: 0, u1: 0.5 }], 0.5, 0.95),
      plane: keepG(new THREE.PlaneGeometry(1, 1)), lamp: keepG(new THREE.CircleGeometry(0.105, 14)), hand: keepG(U.box(1, 1, 0.012, 0, 0.42, 0)),
      person: personParts(),
      tower: white(new THREE.CylinderGeometry(1.3, 2.3, 90, 10)), blade: white(new THREE.BoxGeometry(1.7, 40, 0.5)), hub: white(new THREE.BoxGeometry(3.4, 3.6, 9)),
      depth: {},
      col: { brick: c(0x8a4a38), bench: c(0x7a5a3a), machine: c(0x1f4f9a), amber: c(0xff9a1c), plinth: c(0x77736b), kerb: c(0x8e8b84), conc: c(0xa9a59d), concD: c(0x6f6c66), steel: c(0x4d6a72), dark: c(0x1b1c1f), post: c(0x6e7478), white: c(0xf0f0ec), red: c(0xc8261c), roof: c(0x4c4f55), asphalt: c(0x35373b), wood: c(0x6b4a30), skin: c(0xe3bd98), black: c(0x0b0b0c), yellow: c(0xe8b82a) },
      walls: [0xf2efe6, 0xe9dfc8, 0xf0e3b0, 0xd9c8a8, 0xc9d3d6, 0xe7b9a0, 0xa9654a, 0xdedede].map((h) => c(h)), roofs: [0x9a3f2c, 0x7d2f22, 0x4a4d52, 0x5d3a2a, 0x8c4a35].map((h) => c(h)),
      cars: [0xc5281c, 0x2456a8, 0xe6e6e6, 0x1d1f22, 0x8a9096, 0xd9a520, 0x2f7d4a].map((h) => c(h)), shirts: [0x8a3a35, 0x34507a, 0xcfcac0, 0x2a2d33, 0x4a6a52, 0xa88a4a, 0x5d4f72, 0x4f7480, 0x8a8f96, 0x1f3a5c, 0x6b4038, 0x3d4a3a, 0xb9b4a6, 0x23262c].map((h) => c(h)),
      trousers: [0x25324a, 0x1c1d21, 0x4a4d52, 0x5a4634, 0x7d7458, 0x2f3d2e].map((h) => c(h)), skins: [0xe6c3a2, 0xd9a981, 0xb98660, 0x8a5c3c, 0xf0d2b8].map((h) => c(h)), hairs: [0x1a1512, 0x3d2a1c, 0x6b4a2a, 0xb89858, 0x8d8d8d, 0x7a3418].map((h) => c(h)),
    };
    if (W.snow) {      // Schnee auf Dächern, Straßen und Autodächern
      const sn = c(0xeef2f7), so = (o, t) => o.lerp(sn, t);
      S.roofs.forEach((o) => { so(o, 0.8); o.multiplyScalar(1.5); }); so(S.col.roof, 0.85); so(S.col.asphalt, 0.3); so(S.col.kerb, 0.7);
      S.col.car = sn;
    }
    if (W.q.shadows) for (const nm of ['leafy', 'conif']) S.depth[nm] = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: W.mats[nm].map, alphaTest: 0.4 });
    // Tafeln entlang der Strecke
    const B = []; let prev = path.limits[0][1];
    for (let j = 1; j < path.limits.length; j++) {
      const s = path.limits[j][0], v = path.limits[j][1];
      B.push({ s, kind: 'lf7', txt: String(v) });
      if (v < prev) { const d = U.clamp(Math.round((((prev / 3.6) ** 2 - (v / 3.6) ** 2) / 0.9) / 50) * 50 + 150, 300, 3200); if (s - d > 60) B.push({ s: s - d, kind: 'lf6', txt: String(v) }); }
      prev = v;
    }
    for (const x of path.cross) B.push({ s: Math.max(x - 380, path.stations[0].h + 80), kind: 'P', txt: '' });      // nie hinter dem Startpunkt
    for (const st of path.stations) B.push({ s: st.h, kind: 'H', txt: '', lat: -2.95, y: 2.5 });
    // Ankündigungen und Pfeiftafeln weichen anderen Tafeln und Signalen nach hinten aus
    for (const b of B) if (b.kind === 'lf6' || b.kind === 'P') { let g = 0; while (g++ < 20 && (B.some((o) => o !== b && Math.abs(o.s - b.s) < 14) || path.signals.some((o) => Math.abs(o.s - b.s) < 14))) b.s -= 15; }
    S.boards = B;
    return S;
  }

  // ---------- Tunnel ----------
  function tunnels(W, C, S) {
    const path = W.path, { tun, px, py, pz, hd } = path, day = W.pal.dim;
    let run = [];
    const lightAt = (s) => { let d = 1e9; for (const t of path.tunnels) d = Math.min(d, Math.abs(s - t[0]), Math.abs(s - t[1])); return d; };
    const flush = () => {
      if (run.length > 1) {
        const g = ZS.grid(run, TUBE.length, (i, j, o) => {
          const lat = TUBE[j][0], ch = Math.cos(hd[i]), sh = Math.sin(hd[i]), s = i * DS;
          o.x = px[i] + ch * lat; o.z = pz[i] - sh * lat; o.y = py[i] + TUBE[j][1];
          const lamp = 0.5 * Math.exp(-Math.abs(((s + 15) % 30) - 15) / 6) * (j < 4 || j > 8 ? 1 : 0.55), out = 0.55 * day * Math.exp(-lightAt(s) / 16), n = 0.035 + 0.02 * U.hash2(i, j);
          o.r = n + lamp + out; o.g = n + lamp * 0.82 + out; o.b = n + lamp * 0.55 + out * 1.05;
        }, 0, run.length - 1, 1);
        C.group.add(new THREE.Mesh(g, W.mats.tube));
      }
      run = [];
    };
    for (let i = C.i0; i <= C.i1; i += 2) { if (tun[i]) { run.push(i); if (i % 6 === 0) for (const lat of [-4.1, 8.6]) { W.frameM(i * DS, lat, 4.3, 0, Mx); C.BG.box(Mx, 0.12, 0.22, 1.1, 0, 0, 0, _c.setRGB(1, 0.8, 0.5).multiplyScalar(1.4 * W.glowK)); } } else flush(); }
    flush();
    for (const t of path.tunnels) for (const end of [0, 1]) {
      const s = t[end], i = Math.round(s / DS); if (i < C.i0 || i >= C.i1) continue;
      const H = path.cf[i] + 0.7, sh = new THREE.Shape(), hole = new THREE.Path();
      sh.moveTo(FR - 0.8, -1.5); sh.lineTo(FL + 0.8, -1.5); sh.lineTo(FL + 0.8, H); sh.lineTo(FR - 0.8, H); sh.lineTo(FR - 0.8, -1.5);
      hole.moveTo(TUBE[0][0], TUBE[0][1]); for (let k = 1; k < TUBE.length; k++) hole.lineTo(TUBE[k][0], TUBE[k][1]); hole.lineTo(TUBE[0][0], TUBE[0][1]);
      sh.holes.push(hole);
      const g = new THREE.ShapeGeometry(sh); W.frameM(s + (end ? 0.25 : -0.25), 0, 0, 0, Mx);
      C.B2.geo(g, Mx, S.col.conc); g.dispose();
      C.B.box(Mx, FL - FR + 2.6, 0.7, 1.4, 2.25, H + 0.2, 0, S.col.concD);
    }
  }
  const _c = new THREE.Color();

  // ---------- Brücken ----------
  function bridges(W, C, S) {
    const path = W.path, { brd, py, cf, n } = path, B = C.B, A = { x: 0, y: 0, z: 0, h: 0 }, E = { x: 0, y: 0, z: 0, h: 0 };
    for (let i = C.i0; i < C.i1; i += 2) {
      if (!brd[i]) continue;
      const b = path.bridges[brd[i] - 1], truss = b[2] === 'fluss', th = truss ? 1.0 : 2.4, i2 = Math.min(i + 2, n - 1), s = i * DS, s2 = i2 * DS;
      const seg = (lat, yA, yB, w, h, col) => { path.pos(s, lat, A); path.pos(s2, lat, E); B.beam(A.x, A.y + yA, A.z, E.x, E.y + yB, E.z, w, h, col); };
      if (brd[i2]) {
        seg(2.25, -0.8 - th / 2, -0.8 - th / 2, FL - FR - 0.5, th, S.col.conc);
        for (const lat of [FR + 0.25, FL - 0.25]) seg(lat, -0.25, -0.25, 0.2, 1.1, truss ? S.col.steel : S.col.conc);
        if (truss) for (const lat of [FR + 0.1, FL - 0.1]) {
          seg(lat, 8.4, 8.4, 0.42, 0.5, S.col.steel);
          if ((i / 2) & 1) seg(lat, -0.9, 8.4, 0.3, 0.3, S.col.steel); else seg(lat, 8.4, -0.9, 0.3, 0.3, S.col.steel);
        }
      }
      if (truss) {
        path.pos(s, FR + 0.1, A); path.pos(s, FL - 0.1, E);
        B.beam(A.x, A.y + 8.4, A.z, E.x, E.y + 8.4, E.z, 0.3, 0.4, S.col.steel);
        B.beam(A.x, A.y - 0.9, A.z, A.x, A.y + 8.4, A.z, 0.3, 0.3, S.col.steel); B.beam(E.x, E.y - 0.9, E.z, E.x, E.y + 8.4, E.z, 0.3, 0.3, S.col.steel);
      }
      if (i % (truss ? 12 : 8) === 0) {            // Pfeiler
        const top = -0.8 - th, bot = cf[i] - 1.5, h = top - bot;
        if (h > 2) { W.frameM(s, 2.25, 0, 0, Mx); B.box(Mx, truss ? 13 : 9.5, h, truss ? 2.2 : 3.4, 0, (top + bot) / 2, 0, S.col.conc); B.box(Mx, FL - FR - 1, 0.8, 4.2, 0, top - 0.4, 0, S.col.concD); }
      }
    }
    for (const b of path.bridges) for (const end of [0, 1]) {   // Widerlager
      const s = b[end], i = Math.round(s / DS); if (i < C.i0 || i >= C.i1) continue;
      const bot = cf[i] - 1.5; W.frameM(s + (end ? 1.2 : -1.2), 2.25, 0, 0, Mx);
      B.box(Mx, FL - FR + 1.5, -0.8 - bot, 2.4, 0, (-0.8 + bot) / 2, 0, S.col.conc);
    }
  }

  // ---------- Wasser: See am Ufer, Fluss unter der Brücke ----------
  function water(W, C) {
    const path = W.path, { lakeF, lakeS, lakeY, px, py, pz, hd, n } = path, LD = [9, 60, 220, 700];
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const side = lakeS[run[0]];
        const g = ZS.grid(run, 4, (i, j, o) => { const d = Math.min(LD[j], W.dMax(i, side)), lat = side > 0 ? FL + d : FR - d; o.x = px[i] + Math.cos(hd[i]) * lat; o.z = pz[i] - Math.sin(hd[i]) * lat; o.y = lakeY[i]; o.u = o.x * 0.03; o.v = o.z * 0.03; }, 0, run.length - 1, side);
        C.group.add(new THREE.Mesh(g, W.mats.water));
      }
      run = [];
    };
    for (let i = C.i0; i <= C.i1; i += 2) { if (lakeF[i] > 0.02) run.push(i); else flush(); }
    flush();
    for (const b of path.bridges) {
      const i0 = Math.round(b[0] / DS); if (b[2] !== 'fluss' || i0 < C.i0 || i0 >= C.i1) continue;
      const rows = [], y = py[i0] - b[3] + 1.7, LAT = [-700, -250, -5, 9.5, 250, 700];
      for (let i = Math.max(0, i0 - 8); i <= Math.min(n - 1, Math.round(b[1] / DS) + 8); i += 2) rows.push(i);
      const g = ZS.grid(rows, 6, (i, j, o) => { const lat = LAT[j]; o.x = px[i] + Math.cos(hd[i]) * lat; o.z = pz[i] - Math.sin(hd[i]) * lat; o.y = y; o.u = o.x * 0.03; o.v = o.z * 0.03; }, 0, rows.length - 1, 1);
      C.group.add(new THREE.Mesh(g, W.mats.water));
    }
  }

  // ---------- Haus: Wände mit Fenstern, Sockel, Ziegeldach mit Schornstein oder Flachdach mit Brüstung ----------
  let SC = null;
  const PLAIN = [0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01];
  function house(C, M, w, d, h, roofH, wall, roof, plain) {
    const BH = C.BH, B = C.B, hw = w / 2, hd2 = d / 2, u0 = Math.floor(Math.random() * 4) * 0.25, v0 = Math.floor(Math.random() * 4) * 0.25;
    const c = [pt(M, -hw, 0, -hd2), pt(M, hw, 0, -hd2), pt(M, hw, 0, hd2), pt(M, -hw, 0, hd2)], t = [pt(M, -hw, h, -hd2), pt(M, hw, h, -hd2), pt(M, hw, h, hd2), pt(M, -hw, h, hd2)];
    for (let k = 0; k < 4; k++) {
      const a = k, b = (k + 3) % 4, len = k % 2 ? w : d;      // Wand von Ecke a nach Ecke b (außen gegen den Uhrzeigersinn)
      BH.quad(c[a], c[b], t[b], t[a], wall, plain ? PLAIN : [u0, v0, u0 + len / 16, v0, u0 + len / 16, v0 + h / 12, u0, v0 + h / 12]);
    }
    B.box(M, w + 0.16, 3.1, d + 0.16, 0, -1.05, 0, SC.plinth);                                    // Sockel (reicht in den Boden)
    if (!plain) { B.box(M, 1.05, 2.1, 0.1, hw * 0.3, 1.55, hd2 + 0.03, SC.wood); B.box(M, 1.5, 0.18, 0.7, hw * 0.3, 0.52, hd2 + 0.36, SC.conc); }   // Haustür mit Stufe
    if (roofH > 0) {
      const o = 0.5, sl = Math.hypot(hd2 + o, roofH + 0.15) / 2.4, rl = (w + 2 * o) / 2.4, r0 = pt(M, -hw - o, h + roofH, 0), r1 = pt(M, hw + o, h + roofH, 0);
      const e = [pt(M, -hw - o, h - 0.15, -hd2 - o), pt(M, hw + o, h - 0.15, -hd2 - o), pt(M, hw + o, h - 0.15, hd2 + o), pt(M, -hw - o, h - 0.15, hd2 + o)];
      C.BR.quad(e[1], e[0], r0, r1, roof, [rl, 0, 0, 0, 0, sl, rl, sl]); C.BR.quad(e[3], e[2], r1, r0, roof, [rl, 0, 0, 0, 0, sl, rl, sl]);
      BH.tri(t[0], t[3], pt(M, -hw, h + roofH, 0), wall); BH.tri(t[2], t[1], pt(M, hw, h + roofH, 0), wall);
      B.box(M, w + 2 * o + 0.1, 0.14, 0.3, 0, h + roofH + 0.02, 0, roof);                          // First
      for (const sz of [-1, 1]) B.box(M, w + 2 * o, 0.1, 0.12, 0, h - 0.17, sz * (hd2 + o), SC.white);   // Dachrinne
      if (w < 30 && !plain) { const cx = hw * (Math.random() < 0.5 ? -0.45 : 0.45), cz = hd2 * 0.3; B.box(M, 0.6, roofH * 0.75 + 0.9, 0.6, cx, h + roofH * 0.5 + 0.45, cz, SC.brick); B.box(M, 0.72, 0.1, 0.72, cx, h + roofH * 0.875 + 0.95, cz, SC.concD); }
    } else {
      B.quad(t[0], t[3], t[2], t[1], roof);
      if (!plain) for (const sz of [-1, 1]) { B.box(M, w + 0.3, 0.5, 0.25, 0, h + 0.2, sz * hd2, SC.concD); B.box(M, 0.25, 0.5, d + 0.3, sz * hw, h + 0.2, 0, SC.concD); }   // Brüstung
      if (!plain) B.box(M, 2.2, 1.3, 2.2, hw * 0.4, h + 0.65, 0, SC.post);                                    // Aufbau (Lüftung/Aufzug)
    }
  }

  // ---------- Bahnhöfe ----------
  function stations(W, C, S) {
    const path = W.path, B = C.B, col = S.col, rnd = U.rng(77 + C.ci);
    for (const st of path.stations) {
      if (st.p1 + 120 < C.s0 || st.p0 - 120 >= C.s1) continue;
      // Bahnsteige
      const rows = []; for (let i = Math.max(C.i0, Math.ceil(st.p0 / DS)); i <= Math.min(C.i1, Math.floor(st.p1 / DS)); i++) rows.push(i);
      if (rows.length > 1) for (const side of [-1, 1]) {
        const e = side < 0 ? -1.68 : TG + 1.68, bk = side < 0 ? -7.2 : TG + 7.2;
        const COLS = [[e, -0.6, 0.02], [e, 0.76, 0.02], [e, 0.76, 0], [bk, 0.76, 1], [bk, 0.76, 0.95], [bk, -1.6, 0.95]];
        const g = ZS.grid(rows, 6, (i, j, o) => { const k = COLS[j]; o.x = path.px[i] + Math.cos(path.hd[i]) * k[0]; o.z = path.pz[i] - Math.sin(path.hd[i]) * k[0]; o.y = path.py[i] + k[1]; o.u = k[2]; o.v = (i * DS) / 4; }, 0, rows.length - 1, side);
        const m = new THREE.Mesh(g, W.mats.plat); m.receiveShadow = true; C.group.add(m);
      }
      // Lichtfleck auf dem Bahnsteig (nur wenn die Lampen brennen); wird am Bahnsteigrand abgeschnitten
      const pool = (s, side) => {
        if (!(W.pal.em > 0)) return; const q = 0.17 * W.pal.em * W.glowK; _c.setRGB(q, q * 0.86, q * 0.62);
        const at = (ds, lat) => { path.pos(s + ds, lat, P); return { x: P.x, y: P.y + 0.785, z: P.z }; }, l0 = side < 0 ? -7.15 : TG + 1.7, l1 = side < 0 ? -1.7 : TG + 7.15;
        C.BL.quad(at(5, l1), at(-5, l1), at(-5, l0), at(5, l0), _c, [1, 1, 0, 1, 0, 0, 1, 0]);
      };
      const shed = st.big, canopy = shed ? 0 : 34, PL = [[], []], em = W.pal.em > 0, hw = (st.big ? 64 : 28) / 2 + 5;
      for (let sp = st.p0 + 5, k = 0; sp < st.p1 - 2; sp += 10, k++) {
        if (sp < C.s0 || sp >= C.s1) continue;
        const dc = Math.abs(sp - st.c);
        for (const side of [-1, 1]) {
          const lat = side < 0 ? -4.7 : TG + 4.7, bk = side < 0 ? -6.95 : TG + 6.95; W.frameM(sp, lat, 0, 0, Mx);
          if (dc < canopy) {       // Bahnsteigdach mit Trägern
            B.box(Mx, 4.6, 0.14, 10.2, 0, 4.52, 0, col.roof); B.box(Mx, 4.7, 0.3, 0.1, 0, 4.36, -5.05, col.white); B.box(Mx, 4.7, 0.3, 0.1, 0, 4.36, 5.05, col.white);
            B.box(Mx, 0.2, 3.7, 0.2, -side * 0.2, 2.61, 0, col.post); B.box(Mx, 4.2, 0.22, 0.14, 0, 4.34, 0, col.post); B.box(Mx, 0.14, 0.2, 10.2, -side * 0.2, 4.34, 0, col.post);
            C.BG.box(Mx, 0.25, 0.06, 1.6, 0, 4.2, 0, _c.setRGB(1, 0.93, 0.78).multiplyScalar((em ? 1.5 : 0.25) * W.glowK));
            pool(sp, side * 1);
            if (k % 2 === 0) {     // Wetterschutz aus Glas (Rückwand am Zaun, offen zum Gleis)
              C.BW.box(Mx, 0.03, 1.9, 4.4, side * 1.9, 1.75, 0, col.white); for (const dz of [-2.2, 2.2]) { C.BW.box(Mx, 1.3, 1.9, 0.03, side * 1.25, 1.75, dz, col.white); B.box(Mx, 0.07, 2.1, 0.07, side * 1.9, 1.81, dz, col.post); B.box(Mx, 0.07, 2.1, 0.07, side * 0.6, 1.81, dz, col.post); }
              B.box(Mx, 0.06, 0.06, 4.4, side * 1.9, 2.84, 0, col.post); B.box(Mx, 0.42, 0.05, 3.6, side * 1.6, 1.21, 0, col.bench); B.box(Mx, 0.06, 0.45, 0.06, side * 1.6, 0.98, -1.5, col.dark); B.box(Mx, 0.06, 0.45, 0.06, side * 1.6, 0.98, 1.5, col.dark);
            } else {               // Zuganzeiger
              B.box(Mx, 0.14, 0.5, 1.7, 0, 3.55, 0, col.black); B.box(Mx, 0.05, 0.5, 0.05, 0, 4.05, -0.6, col.post); B.box(Mx, 0.05, 0.5, 0.05, 0, 4.05, 0.6, col.post);
              for (const sx of [-1, 1]) { C.BG.box(Mx, 0.02, 0.07, 1.3, sx * 0.075, 3.66, 0, _c.copy(col.amber).multiplyScalar(1.3 * W.glowK)); C.BG.box(Mx, 0.02, 0.05, 0.9, sx * 0.075, 3.5, -0.2, _c.copy(col.amber).multiplyScalar(0.8 * W.glowK)); }
            }
          } else if (k % 2 === 0 && !shed) {          // Lampe
            B.box(Mx, 0.12, 4.4, 0.12, side * 1.9, 2.96, 0, col.post); B.box(Mx, 1.5, 0.08, 0.22, side * 1.2, 5.14, 0, col.post);
            pool(sp, side); C.BG.box(Mx, 0.6, 0.05, 0.16, side * 0.8, 5.08, 0, _c.setRGB(1, 0.93, 0.78).multiplyScalar((em ? 1.6 : 0.2) * W.glowK));
          }
          // hinten: Zaun; dazu Bank und Papierkorb
          W.frameM(sp, bk, 0.76, 0, Mx);
          if (!(side < 0 && dc < hw)) { for (const dz of [-3.75, -1.25, 1.25, 3.75]) B.box(Mx, 0.06, 1.1, 0.06, 0, 0.55, dz, col.post); B.box(Mx, 0.04, 0.05, 10, 0, 1.05, 0, col.post); B.box(Mx, 0.04, 0.05, 10, 0, 0.58, 0, col.post); }
          if (k % 2 === 1 && !(dc < canopy)) {
            const tx = -side * 0.55; B.box(Mx, 0.44, 0.05, 1.7, tx, 0.45, 0, col.bench); B.box(Mx, 0.05, 0.42, 1.7, tx + side * 0.22, 0.74, 0, col.bench, 0, 0, side * 0.14);
            for (const dz of [-0.7, 0.7]) { B.box(Mx, 0.42, 0.44, 0.05, tx, 0.22, dz, col.dark); B.box(Mx, 0.05, 0.5, 0.05, tx + side * 0.2, 0.7, dz, col.dark); }
            B.box(Mx, 0.36, 0.72, 0.36, tx, 0.36, 1.7, col.steel); B.box(Mx, 0.4, 0.06, 0.4, tx, 0.75, 1.7, col.dark);
          }
        }
        if (shed && dc <= 78) {      // Bahnhofshalle: Stahlbögen
          let pa = null;
          for (let a = 0; a <= 12; a++) { const th = Math.PI * (1 - a / 12); path.pos(sp, 2.25 + 11.2 * Math.cos(th), P); const pb = { x: P.x, y: P.y + 1.0 + 10.6 * Math.sin(th), z: P.z }; if (pa) B.beam(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z, 0.4, 0.5, col.steel); pa = pb; }
          for (const lat of [2.25 - 11.2, 2.25 + 11.2]) { W.frameM(sp, lat, 0, 0, Mx); B.box(Mx, 0.5, 2.9, 0.6, 0, -0.3, 0, col.steel); B.box(Mx, 1.1, 1.6, 1.2, 0, -1.2, 0, col.conc); pool(sp, lat < 0 ? -1 : 1); }      // Stützen und Fundament
        }
        // Wartende
        const cnt = st.big ? 5 : (k % 2 ? 2 : 3);
        for (let q = 0; q < cnt; q++) {
          const side = q % 3 === 2 ? 1 : -1, lat = side < 0 ? -2.9 - rnd() * 3.6 : TG + 2.9 + rnd() * 3.6;
          W.frameM(sp + (rnd() - 0.5) * 9, lat, 0.76, rnd() * 6.28, My);
          const sh = 0.9 + rnd() * 0.2, sw = sh * (0.9 + rnd() * 0.28), pick = (a) => a[(rnd() * a.length) | 0];
          PL[side < 0 ? 0 : 1].push({ m: My.clone().scale(_v.set(sw, sh, sw)), c: [pick(S.trousers), pick(S.shirts), pick(S.skins), pick(S.hairs)] });
        }
      }
      PL.forEach((list, gi) => {
        if (!list.length) return;
        const meshes = S.person.map((geo, pi) => {
          const im = new THREE.InstancedMesh(geo, W.mats.person, list.length);
          list.forEach((p, k) => { im.setMatrixAt(k, p.m); im.setColorAt(k, p.c[pi]); });
          im.frustumCulled = false; im.receiveShadow = true; C.group.add(im); if (W.q.shadows) C.casters.push(im);
          return im;
        });
        if (gi === 0) C.people.push({ st: st.idx, meshes, n: list.length });
      });
      // Uhr und Fahrkartenautomat in Bahnsteigmitte
      if (st.c >= C.s0 && st.c < C.s1) {
        for (const lat of [-6.3, TG + 6.3]) {
          W.frameM(st.c + 4, lat, 0.76, 0, Mx); B.box(Mx, 0.1, 3.0, 0.1, 0, 1.5, 0, col.post); B.box(Mx, 0.72, 0.72, 0.2, 0, 3.3, 0, col.dark);
          for (const sz of [-1, 1]) { (em ? C.BG : B).box(Mx, 0.6, 0.6, 0.02, 0, 3.3, sz * 0.1, em ? _c.setRGB(1, 0.97, 0.9).multiplyScalar(0.3 * W.glowK) : col.white);
            for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832, l = k % 3 ? 0.035 : 0.07; B.box(Mx, k % 3 ? 0.014 : 0.024, l, 0.012, Math.sin(a) * 0.25, 3.3 + Math.cos(a) * 0.25, sz * 0.112, col.black, 0, 0, -a); }
            const cg = new THREE.Group(); cg.matrixAutoUpdate = false; cg.matrix.copy(Mx); C.group.add(cg);      // Zeiger folgen der Spielzeit
            for (const hour of [true, false]) { const m = new THREE.Mesh(S.hand, W.mats.hand); m.scale.set(hour ? 0.036 : 0.024, hour ? 0.17 : 0.25, 1); m.position.set(0, 3.3, sz * (hour ? 0.122 : 0.128)); m.matrixAutoUpdate = false; cg.add(m); C.hands.push({ m, hour, f: sz }); }
          }
        }
        W.frameM(st.c - 7, -6.4, 0.76, 0, Mx); B.box(Mx, 0.55, 1.8, 0.8, 0, 0.9, 0, col.machine); C.BG.box(Mx, 0.02, 0.3, 0.4, 0.285, 1.25, 0, _c.setRGB(0.55, 0.8, 1).multiplyScalar((em ? 1.2 : 0.5) * W.glowK));
      }
      // Hallendach aus Glas
      if (shed) {
        const rr = []; for (let i = Math.max(C.i0, Math.ceil((st.c - 75) / DS)); i <= Math.min(C.i1, Math.floor((st.c + 85) / DS)); i += 2) rr.push(i);
        if (rr.length > 1) {
          const g = ZS.grid(rr, 13, (i, j, o) => { const th = Math.PI * (1 - j / 12), lat = 2.25 + 11.3 * Math.cos(th); o.x = path.px[i] + Math.cos(path.hd[i]) * lat; o.z = path.pz[i] - Math.sin(path.hd[i]) * lat; o.y = path.py[i] + 1.0 + 10.7 * Math.sin(th); }, 0, rr.length - 1, 1);
          const m = new THREE.Mesh(g, W.mats.glass); m.renderOrder = 3; C.group.add(m);
        }
      }
      // Bahnhofsschilder
      const nm = Gf.sign('name', st.name);
      for (const [sp, lat, y, yaw] of [[st.p0 + 28, -6.9, 3.0, Math.PI / 2], [st.c, -6.9, 3.0, Math.PI / 2], [st.p1 - 38, -6.9, 3.0, Math.PI / 2], [st.p0 + 3, -5.6, 3.3, Math.PI * 0.88], [st.c, TG + 6.9, 3.0, -Math.PI / 2]]) {
        if (sp < C.s0 || sp >= C.s1) continue;
        W.frameM(sp, lat, y, yaw, Mx); const m = new THREE.Mesh(S.plane, nm.mat); m.matrixAutoUpdate = false; m.matrix.copy(Mx).scale(_v.set(nm.w, nm.h, 1)); C.group.add(m);
        W.frameM(sp, lat, 0, yaw, Mx); B.box(Mx, 0.1, 2.5, 0.1, -1.4, 1.95, -0.06, col.post); B.box(Mx, 0.1, 2.5, 0.1, 1.4, 1.95, -0.06, col.post);
      }
      // Empfangsgebäude
      if (st.c >= C.s0 && st.c < C.s1) {
        const w = st.big ? 64 : 28, h = st.big ? 12 : 6;
        W.frameM(st.c, -7.2 - 4 - (st.big ? 8 : 5), -0.3, Math.PI / 2, Mx);
        house(C, Mx, w, st.big ? 16 : 10, h, st.big ? 0 : 3, S.walls[st.idx % 4], st.big ? S.col.roof : S.roofs[st.idx % 3]);
        if (st.big) { W.frameM(st.c, -7.2 - 12, -0.3, 0, Mx); house(C, Mx, 8, 8, 22, 5, S.walls[1], S.roofs[2], true); }
      }
    }
    // Streckenende: Prellböcke
    const se = path.len - 25;
    if (se >= C.s0 && se < C.s1) for (const Tc of [0, TG]) {
      W.frameM(se, Tc, 0, 0, Mx); B.box(Mx, 2.6, 0.5, 0.4, 0, 1.0, 0, col.red); B.box(Mx, 0.25, 1.3, 1.6, -0.9, 0.5, 0.7, col.dark, 0.5); B.box(Mx, 0.25, 1.3, 1.6, 0.9, 0.5, 0.7, col.dark, 0.5);
      C.BG.box(Mx, 0.2, 0.2, 0.1, 0, 1.5, -0.2, _c.setRGB(1, 0.05, 0.02).multiplyScalar(2 * W.glowK));
    }
  }
  const _v = new THREE.Vector3();

  // ---------- Signale ----------
  function signals(W, C, S) {
    const path = W.path, col = S.col;
    for (const sg of path.signals) {
      if (sg.s < C.s0 || sg.s >= C.s1) continue;
      W.frameM(sg.s, -3.3, 0, Math.PI, Mx);
      C.B.box(Mx, 0.14, 6.1, 0.14, 0, 2.25, 0, col.post); C.B.box(Mx, 0.68, 1.6, 0.1, 0, 5.3, 0.08, col.black); C.B.box(Mx, 0.84, 0.06, 0.34, 0, 6.13, 0.2, col.black);
      C.B.box(Mx, 0.3, 0.52, 0.05, 0, 3.3, 0.09, col.white); C.B.box(Mx, 0.3, 0.18, 0.06, 0, 3.3, 0.09, col.red);
      const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(Mx);
      const lamps = [5.75, 5.3, 4.85].map((y) => { const m = new THREE.Mesh(S.lamp, new THREE.MeshBasicMaterial({ color: 0x050505 })); m.material.ownMat = true; m.position.set(0, y, 0.14); g.add(m); return m; });
      const gm = new THREE.SpriteMaterial({ map: Gf.tGlow(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }); gm.ownMat = true;
      const glow = new THREE.Sprite(gm); glow.position.set(0, 5.3, 0.3); g.add(glow);
      C.group.add(g);
      W.sigVis[sg.idx] = { lamps, glow, asp: null, pos: new THREE.Vector3().setFromMatrixPosition(Mx).setY(Mx.elements[13] + 5.3) };
      C.sig.push(sg.idx);
    }
  }

  // ---------- Tafeln ----------
  function boards(W, C, S) {
    for (const b of S.boards) {
      if (b.s < C.s0 || b.s >= C.s1) continue;
      const sg = Gf.sign(b.kind, b.txt), lat = b.lat || -3.35, y = b.y || 2.0;
      W.frameM(b.s, lat, y, Math.PI, Mx);
      const m = new THREE.Mesh(S.plane, sg.mat); m.matrixAutoUpdate = false; m.matrix.copy(Mx).scale(_v.set(sg.w, sg.h, 1)); C.group.add(m);
      W.frameM(b.s, lat, 0, Math.PI, Mx); C.B.box(Mx, 0.09, y + 0.8, 0.09, 0, (y - 0.8) / 2, -0.07, S.col.post);
    }
  }

  // ---------- Bahnübergänge ----------
  function crossings(W, C, S) {
    const path = W.path, B = C.B, col = S.col, rnd = U.rng(31 + C.ci);
    for (const x of path.cross) {
      if (x < C.s0 || x >= C.s1) continue;
      W.frameM(x, 2.25, 0, 0, Mx); B.box(Mx, FL - FR + 0.4, 0.12, 7.4, 0, -0.07, 0, col.asphalt);
      const ty = path.yAt(x), at = (s, lat) => { W.groundAt(s, lat, Q); return { x: Q.x, y: U.lerp(ty - 0.02, Q.y + 0.14, U.smooth(0, 14, Q.d)), z: Q.z }; };
      for (const side of [-1, 1]) for (let k = 0; k < 13; k++) {
        const l0 = side < 0 ? FR - (k + 1) * 6 : FL + k * 6, l1 = l0 + 6;
        B.quad(at(x - 3.7, l0), at(x + 3.7, l0), at(x + 3.7, l1), at(x - 3.7, l1), col.asphalt);
      }
      for (const [lat, dir] of [[-4.5, 1], [TG + 4.5, -1]]) {
        W.frameM(x, lat, 0, 0, Mx);
        for (let k = 0; k < 6; k++) B.box(Mx, 0.1, 0.12, 1.24, 0, 1.0, -3.1 + k * 1.24, k % 2 ? col.white : col.red);        // Schranke (geschlossen)
        B.box(Mx, 0.3, 1.3, 0.3, 0, 0.35, -3.95, col.post);
        for (const sz of [-4.6, 4.6]) {                                                                                       // Andreaskreuz + Blinklicht
          B.box(Mx, 0.1, 3.0, 0.1, -dir * 0.9, 1.0, sz, col.post);
          B.box(Mx, 0.06, 1.3, 0.16, -dir * 0.9, 2.45, sz, col.white, 0.9); B.box(Mx, 0.06, 1.3, 0.16, -dir * 0.9, 2.45, sz, col.red, -0.9);
          const m = new THREE.Mesh(S.lamp, new THREE.MeshBasicMaterial({ color: 0xff0000 })); m.material.ownMat = true; m.col = new THREE.Color(1, 0.05, 0.02).multiplyScalar(1.8 * W.glowK); m.ph = sz > 0 ? 1 : 0;
          m.matrixAutoUpdate = false; m.matrix.copy(Mx).multiply(My.makeRotationY(-dir * Math.PI / 2).setPosition(-dir * 0.96, 1.75, sz)); C.group.add(m); C.blink.push(m);
        }
        // wartendes Auto
        const cc = S.cars[(rnd() * S.cars.length) | 0], dl = -dir * (5.5 + rnd() * 2);
        W.frameM(x + dir * 1.7, lat + dl, at(x, lat + dl).y - ty, dir * Math.PI / 2, My);
        B.box(My, 1.76, 0.56, 4.25, 0, 0.6, 0, cc); B.box(My, 1.6, 0.5, 2.3, 0, 1.12, -0.3, col.dark); B.box(My, 1.5, W.snow ? 0.14 : 0.07, 1.9, 0, 1.4, -0.3, S.col.car || cc); B.box(My, 1.62, 0.5, 0.1, 0, 1.1, -0.3, cc); B.box(My, 1.8, 0.16, 0.2, 0, 0.42, 2.1, col.black); B.box(My, 1.8, 0.16, 0.2, 0, 0.42, -2.1, col.black);
        for (const wx of [-0.82, 0.82]) for (const wz of [-1.35, 1.35]) B.box(My, 0.22, 0.64, 0.64, wx, 0.32, wz, col.black);
        C.BG.box(My, 0.3, 0.1, 0.04, 0.6, 0.7, -2.14, _c.setRGB(1, 0.04, 0.02).multiplyScalar(0.9 * W.glowK)); C.BG.box(My, 0.3, 0.1, 0.04, -0.6, 0.7, -2.14, _c.setRGB(1, 0.04, 0.02).multiplyScalar(0.9 * W.glowK));
        if (W.pal.em > 0) C.BG.box(My, 1.3, 0.12, 0.05, 0, 0.6, 2.12, _c.setRGB(1, 0.95, 0.8).multiplyScalar(1.6 * W.glowK));
      }
    }
  }

  // ---------- Häuser, Straßen, Gärten ----------
  // Punkt auf dem Gelände-Netz (Zeile i, Abstand d von der Schotterkante): liegt genau auf den Dreiecken des Bodens
  function onMesh(W, i, side, d, lift) {
    const path = W.path; let j = 0; while (j < DCOL.length - 2 && DCOL[j + 1] <= d) j++;
    const ch = Math.cos(path.hd[i]), sh = Math.sin(path.hd[i]), at = (dd) => { const lat = side > 0 ? FL + dd : FR - dd, x = path.px[i] + ch * lat, z = path.pz[i] - sh * lat; return [x, W.groundH(i, dd, side, x, z), z]; };
    const A = at(DCOL[j]), B = at(DCOL[j + 1]), t = (d - DCOL[j]) / (DCOL[j + 1] - DCOL[j]);
    return { x: U.lerp(A[0], B[0], t), y: U.lerp(A[1], B[1], t) + lift, z: U.lerp(A[2], B[2], t) };
  }
  // Viereck, das immer nach oben zeigt
  function flat(B, a, b, c, d, col) { if ((b.z - a.z) * (d.x - a.x) - (b.x - a.x) * (d.z - a.z) > 0) B.quad(a, b, c, d, col); else B.quad(a, d, c, b, col); }
  // Belegte Rechtecke entlang der Strecke (s = Ort, d = Abstand): Häuser, Kirche – nichts wird doppelt bebaut oder bepflanzt
  const hit = (C, side, s, d, a, b, gap) => C.occ.some((o) => o[0] === side && Math.abs(o[1] - s) < o[3] + a + gap && Math.abs(o[2] - d) < o[4] + b + gap);
  const roadD = (big) => (big ? 36 : 33.5);
  // Liegt der Punkt auf einer Ortsstraße? (längs hinter der ersten Häuserreihe, quer alle 80 m)
  function onRoad(W, i, s, d, gap) {
    const tw = W.path.town[i]; if (tw < 0.14) return false; const d0 = roadD(W.path.def.city.some((z) => i * DS >= z[0] && i * DS <= z[1]));
    return Math.abs(d - d0) < 4 + gap || (tw > 0.35 && d > d0 && Math.abs(s - Math.round(s / 80) * 80) < 3.6 + gap);
  }
  function houses(W, C, S) {
    const path = W.path, { town, stn, tun, brd, lakeF, lakeS, lakeY, xr, n } = path, city = (s) => path.def.city.some((z) => s >= z[0] && s <= z[1]);
    C.garden = []; C.occ = [];
    // Platz für die Kirche zuerst freihalten (zwischen zwei Querstraßen)
    const church = [];
    for (const st of path.stations) {
      const s = Math.floor((st.c + 160) / 80) * 80 + 42; if (st.big || s < C.s0 - 30 || s >= C.s1 + 30 || s > path.len - 50 || path.inTunnel(s) || path.inBridge(s)) continue;
      const i = Math.round(s / DS), side = lakeS[i] > 0 ? -1 : 1; if (W.dMax(i, side) < 110) continue;
      if (s >= C.s0 && s < C.s1) church.push([s, side]); C.occ.push([side, s - 3, 78, 15, 9]);
    }
    for (let i = C.i0 - (C.i0 % 4) + 4; i < C.i1; i += 4) {
      const tw = town[i]; if (tw < 0.12 || tun[i] || brd[i] || xr[i] > 0.5) continue;
      const s0 = i * DS, big = city(s0);
      for (const side of [-1, 1]) {
        const nr = 1 + Math.floor(tw * (big ? 6 : 4.2));
        for (let r = 0; r < nr; r++) {
          const hsh = U.hash2(i * 7 + r, side * 13 + path.def.seed), h2 = U.hash2(i + 91, r * 5 + side);
          if (hsh > tw * (0.92 - r * 0.08) || (r > 0 && i % 16 === 0)) continue;                      // alle 80 m bleibt Platz für eine Querstraße
          let d = (stn[i] > 0.2 && side < 0 ? 40 : 18) + r * (big ? 30 : 25) + h2 * 6;
          const block = big && r < 4 && hsh * 31 % 1 < 0.6, ww = block ? 16 : 8 + Math.floor(h2 * 2) * 4, dd = block ? 12 : 7.5, turn = !(hsh * 97 % 1 < 0.5);
          const d0 = roadD(big);      // halbe Maße quer (hq) und längs (hl) zum Gleis, mit Dachüberstand
          const hq = turn ? dd / 2 + 1.2 : ww / 2 + 1.2, hl = turn ? ww / 2 + 1.2 : dd / 2 + 1.2;
          if (Math.abs(d - d0) < hq + 4.3) d = d < d0 && d0 - hq - 4.3 > hq + 7 ? d0 - hq - 4.3 : d0 + hq + 4.3;      // Abstand zur Straße längs
          if (d > W.dMax(i, side) - 25) continue;
          const lat = side < 0 ? FR - d : FL + d, s = s0 + (h2 - 0.5) * 8; W.groundAt(s, lat, Q);
          if (lakeF[i] > 0.2 && side === lakeS[i] && Q.y < lakeY[i] + 1.2) continue;
          if ((path.rivD[i] < 250 && Q.y < path.rivY[i] + 3) || s - hl < C.s0 + 0.3 || s + hl > C.s1 - 0.3 || hit(C, side, s, d, hl, hq, 0.6) || (tw > 0.3 && d > d0 && Math.abs(s - Math.round(s / 80) * 80) < hl + 3.8)) continue;
          C.occ.push([side, s, d, hl, hq]);
          W.frameM(s, lat, Q.y - path.yAt(s) - 0.35, (turn ? Math.PI / 2 : 0) + (h2 - 0.5) * 0.2, Mx);
          if (block) house(C, Mx, 16, 12, 9 + Math.floor(h2 * 4) * 3, 0, S.walls[(hsh * 53 | 0) % 6], S.col.roof);
          else { house(C, Mx, ww, dd, 5.6 + (h2 > 0.6 ? 3 : 0), 2.4 + h2 * 1.4, S.walls[(hsh * 53 | 0) % S.walls.length], S.roofs[(h2 * 29 | 0) % S.roofs.length]); C.garden.push([s, d, side]); }
        }
      }
    }
    // Straßen im Ort: je Seite eine Straße längs hinter der ersten Häuserreihe (mit Gehwegen), alle 80 m eine Querstraße
    const cA = S.col.asphalt, cK = S.col.kerb, B = C.B;
    for (const side of [-1, 1]) {
      let prev = null;
      for (let i = C.i0; i <= C.i1; i += 2) {
        const dm = W.dMax(i, side), ok = town[i] > 0.16 && !tun[i] && !brd[i] && dm > 62 && !(lakeF[i] > 0.15 && side === lakeS[i]);
        if (!ok) { prev = null; continue; }
        const d0 = roadD(city(i * DS)), row = [d0 - 4, d0 - 2.7, d0 + 2.7, d0 + 4].map((d) => onMesh(W, i, side, d, 0.13));
        if (prev) { flat(B, prev[0], row[0], row[1], prev[1], cK); flat(B, prev[1], row[1], row[2], prev[2], cA); flat(B, prev[2], row[2], row[3], prev[3], cK); }
        prev = row;
        if (i % 16 === 0 && i + 1 < n && town[i] > 0.4 && dm > 125) {
          const far = d0 + 4 + 25 * Math.floor(town[i] * (city(i * DS) ? 5 : 3.2)), ds = [d0 + 4]; for (const c of DCOL) if (c > d0 + 4 && c < far) ds.push(c); ds.push(far);
          let pa = null;
          for (const d of ds) {
            const m = onMesh(W, i, side, d, 0.13), ch = Math.cos(path.hd[i]), sh = Math.sin(path.hd[i]), pb = [-3.6, -2.5, 2.5, 3.6].map((o) => ({ x: m.x + sh * o, y: m.y, z: m.z + ch * o }));
            if (pa) { flat(B, pa[0], pb[0], pb[1], pa[1], cK); flat(B, pa[1], pb[1], pb[2], pa[2], cA); flat(B, pa[2], pb[2], pb[3], pa[3], cK); }
            pa = pb;
          }
        }
      }
    }
    for (const [s, side] of church) {            // Kirche im Dorf
      const lat = side < 0 ? FR - 78 : FL + 78;
      W.groundAt(s, lat, Q); const yy = Q.y - path.yAt(s) - 0.3;
      W.frameM(s, lat, yy, 0.3, Mx); house(C, Mx, 20, 9, 8, 5.5, S.walls[0], S.roofs[1], true);
      W.frameM(s - 12.5, lat - 1.2, yy, 0.3, Mx); house(C, Mx, 5, 5, 19, 0, S.walls[0], S.roofs[1], true);
      const ap = pt(Mx, 0, 29, 0), e = [pt(Mx, -2.9, 19, -2.9), pt(Mx, 2.9, 19, -2.9), pt(Mx, 2.9, 19, 2.9), pt(Mx, -2.9, 19, 2.9)];
      for (let k = 0; k < 4; k++) C.B.tri(e[(k + 1) % 4], e[k], ap, S.roofs[2]);
    }
  }

  // ---------- Bäume, Büsche und Gras ----------
  const _m4 = new THREE.Matrix4(), _qt = new THREE.Quaternion(), _ps = new THREE.Vector3(), _sc = new THREE.Vector3(), _eu = new THREE.Euler(), _tc = new THREE.Color();
  const _wh = new THREE.Color(1, 1, 1), LEAF = [[1, 1, 1], [1.14, 1.06, 0.78], [0.84, 0.94, 0.9], [1.06, 0.98, 0.66], [0.92, 1.04, 0.84]], MATOF = { leafyA: 'leafy', leafyB: 'leafy', leafyF: 'leafy', bush: 'leafy', conif: 'conif', tuft: 'tuft' };
  function plants(W, C, S) {
    const path = W.path, { town, stn, tun, brd, lakeF, lakeS, lakeY, py, n } = path, q = W.q, rnd = U.rng(5000 + C.ci * 13 + path.def.seed), th = path.def.theme;
    const conShare = { berg: 0.8, tal: 0.35, see: 0.2, ebene: 0.15 }[th], L = { leafyA: [], leafyB: [], leafyF: [], conif: [], bush: [], tuft: [] }, dim = W.night ? 0.3 : 1;
    const nearX = (s) => path.cross.some((x) => Math.abs(s - x) < 8.5);
    const blocked = (i, side, d, s) => (stn[i] > 0.35 && d < 48) || (brd[i] && (path.bridges[brd[i] - 1][2] === 'fluss' || d < 14)) || (tun[i] && d < 3) || nearX(s) || (lakeF[i] > 0.1 && side === lakeS[i] && Q.y < lakeY[i] + 1.0) || (path.rivD[i] < 250 && Q.y < path.rivY[i] + 2.4);
    // Rechts vom Gleis bleibt ein Streifen frei, dort fährt die Seitenkamera
    const lane = (side, d, r) => side < 0 && d < 10.5 + r;
    const N = Math.round(q.trees * 300);
    for (let k = 0; k < N; k++) {
      const s = C.s0 + rnd() * (C.s1 - C.s0), side = rnd() < 0.5 ? -1 : 1, r = rnd(), d = 8 + 680 * Math.pow(r, 2.3), i = U.clamp(Math.round(s / DS), 0, n - 1), r2 = rnd(), r3 = rnd();
      if (d > W.dMax(i, side) - 4) continue;
      W.groundAt(s, side < 0 ? FR - d : FL + d, Q);
      const f = W.forest(Q.x, Q.z), hh = Q.y - py[i];
      if (!(f > 0 || r2 < 0.05 || (d < 26 && r2 < 0.2))) continue;
      if ((town[i] > 0.45 && r2 > 0.25 && d < 240) || blocked(i, side, d, s) || hh > 100 || lane(side, d, 6) || onRoad(W, i, s, d, 2) || hit(C, side, s, d, 0, 0, 2.6)) continue;
      const con = r3 < conShare + (hh > 45 ? 0.3 : 0), sc = 0.8 + rnd() * 0.85, t = [Q.x, Q.y - 0.25, Q.z, rnd() * 6.283, sc, sc * (0.9 + rnd() * 0.35), rnd(), rnd()];
      (con ? L.conif : d > 150 ? L.leafyF : rnd() < 0.5 ? L.leafyA : L.leafyB).push(t);
    }
    // Büsche: am Bahndamm, als Hecken und am Waldrand
    const NB = Math.round(q.trees * 130);
    for (let k = 0; k < NB; k++) {
      const s = C.s0 + rnd() * (C.s1 - C.s0), side = rnd() < 0.5 ? -1 : 1, d = 5.5 + 70 * Math.pow(rnd(), 2), i = U.clamp(Math.round(s / DS), 0, n - 1), r2 = rnd(), sc = 0.7 + rnd() * 1.1;
      if (d > W.dMax(i, side) - 4) continue;
      W.groundAt(s, side < 0 ? FR - d : FL + d, Q);
      const hedge = U.fbm(s / 55 + side * 7.3, d / 26 + 2, 2);
      if (!(hedge > 0.56 || W.forest(Q.x, Q.z) > -0.04 || r2 < 0.06) || blocked(i, side, d, s) || (town[i] > 0.5 && d > 14) || lane(side, d, 3) || onRoad(W, i, s, d, 1.2) || hit(C, side, s, d, 0, 0, 1.2)) continue;
      L.bush.push([Q.x, Q.y - 0.1, Q.z, rnd() * 6.283, sc, sc * (0.75 + rnd() * 0.5), rnd(), rnd()]);
    }
    // Gärten: Hecken und ein Baum am Haus
    for (const gdn of C.garden || []) {
      const i = U.clamp(Math.round(gdn[0] / DS), 0, n - 1), side = gdn[2];
      for (let k = 0; k < 5; k++) {
        const s = gdn[0] + (rnd() - 0.5) * 22, d = gdn[1] + (rnd() < 0.5 ? -1 : 1) * (6.5 + rnd() * 3.5), sc = 0.6 + rnd() * 0.6;
        if (d < 8 || d > W.dMax(i, side) - 4 || lane(side, d, k ? 3 : 6) || onRoad(W, i, s, d, 1.4) || hit(C, side, s, d, 0, 0, k ? 0.9 : 2)) continue;
        W.groundAt(s, side < 0 ? FR - d : FL + d, Q);
        if (k === 0 && rnd() < 0.55) { const ts = 0.5 + rnd() * 0.35; (rnd() < 0.5 ? L.leafyA : L.leafyB).push([Q.x, Q.y - 0.25, Q.z, rnd() * 6.283, ts, ts * (0.9 + rnd() * 0.3), rnd(), rnd()]); }
        else L.bush.push([Q.x, Q.y - 0.1, Q.z, rnd() * 6.283, sc, sc * (0.7 + rnd() * 0.4), rnd(), rnd()]);
      }
    }
    // Gras: dicht am Gleis, lockerer bis 30 m – die Farbe kommt vom Boden an der Stelle
    const NT = Math.round((q.tufts || 0) * 1300);
    for (let k = 0; k < NT; k++) {
      const s = C.s0 + rnd() * (C.s1 - C.s0), side = rnd() < 0.5 ? -1 : 1, d = rnd() < 0.6 ? 1.3 + 6.5 * rnd() : 7 + 23 * rnd(), i = U.clamp(Math.round(s / DS), 0, n - 1), sc = 0.55 + rnd() * 1.0, rr = rnd(), ry = rnd() * 6.283;
      if (tun[i] || brd[i] || stn[i] > 0.4 || nearX(s) || d > W.dMax(i, side) - 2) continue;
      W.groundAt(s, side < 0 ? FR - d : FL + d, Q); W.tint(i, d, side, Q);
      if (Q.u > 0.5 || (lakeF[i] > 0.1 && side === lakeS[i] && Q.y < lakeY[i] + 0.6)) continue;
      const kk = 1.55 * (0.8 + 0.4 * rr) * (W.night ? 0.6 : 1);
      L.tuft.push([Q.x, Q.y - 0.06, Q.z, ry, sc * (0.8 + rnd() * 0.5), sc, Q.r * kk * (1 + 0.2 * rr), Q.g * kk, Q.b * kk]);
    }
    for (const nm in L) {
      const list = L[nm]; if (!list.length) continue;
      const mk = MATOF[nm], im = new THREE.InstancedMesh(S[nm], W.mats[mk], list.length);
      list.forEach((t, k) => {
        _qt.setFromEuler(_eu.set(0, t[3], 0)); im.setMatrixAt(k, _m4.compose(_ps.set(t[0], t[1], t[2]), _qt, _sc.set(t[4], t[5], t[4])));
        if (nm === 'tuft') _tc.setRGB(t[6], t[7], t[8]);
        else { const lf = nm === 'conif' ? LEAF[0] : LEAF[(t[7] * LEAF.length) | 0], b = (0.78 + t[6] * 0.44) * dim; _tc.setRGB(lf[0] * b, lf[1] * b, lf[2] * b); if (W.snow) _tc.lerp(_wh, 0.45); }
        im.setColorAt(k, _tc);
      });
      im.frustumCulled = false; im.receiveShadow = false; C.group.add(im);
      if (nm === 'leafyA' || nm === 'leafyB' || nm === 'bush') C.lod.push({ im, geo: S[nm], bush: nm === 'bush' });
      if (nm === 'tuft') C.tuft = im;
      else if (nm !== 'leafyF' && S.depth[mk]) { im.customDepthMaterial = S.depth[mk]; C.casters.push(im); }
    }
  }

  // ---------- Windräder (nur in der Ebene) ----------
  function extras(W, C, S) {
    const path = W.path, im = Math.min(path.n - 1, C.i0 + 20), h = U.hash2(C.ci, 7 + path.def.seed);
    if (path.def.theme !== 'ebene' || h > 0.36 || path.town[im] > 0.1 || path.tun[im] || path.brd[im]) return;
    const side = h * 17 % 1 < 0.5 ? -1 : 1, d = 170 + (h * 41 % 1) * 300; W.groundAt(im * DS, side < 0 ? FR - d : FL + d, Q);
    const g = new THREE.Group(); g.position.set(Q.x, Q.y, Q.z); g.rotation.y = 0.6;
    const tw = new THREE.Mesh(S.tower, W.mats.prop); tw.position.y = 45; const hub = new THREE.Mesh(S.hub, W.mats.prop); hub.position.set(0, 90, 1.5);
    const rot = new THREE.Group(); rot.position.set(0, 90, 6.4); rot.userData.w = 0.7 + h;
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(S.blade, W.mats.prop); b.rotation.z = (k * Math.PI * 2) / 3; b.position.set(-Math.sin(b.rotation.z) * 21, Math.cos(b.rotation.z) * 21, 0); rot.add(b); }
    g.add(tw, hub, rot); C.group.add(g); C.spin.push(rot);
  }

  ZS.Scenery = {
    build(W, C) {
      const S = W.sh || (W.sh = shared(W));
      C.people = []; C.casters = []; SC = S.col;
      tunnels(W, C, S); bridges(W, C, S); water(W, C); stations(W, C, S); signals(W, C, S); boards(W, C, S); crossings(W, C, S); houses(W, C, S); plants(W, C, S); extras(W, C, S);
    },
  };
})();
