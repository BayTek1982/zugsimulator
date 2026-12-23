/* FAHRT FREI – Fahrphysik, Signale, Sicherungstechnik (PZB, Sifa), Halte, Fahrplan und Wertung */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U, KMH = 3.6, G = 9.81;
  const hms = (t) => { t = Math.max(0, Math.round(t)); const h = Math.floor(t / 3600) % 24, m = Math.floor(t / 60) % 60, s = t % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; };
  const hm = (t) => hms(t).slice(0, 5);

  /* C: { path, tr, cons, stops:[Bahnhof-Nr.], sched, pzb, sifa, afb, tol, slack, clock0, late, holds:[{sig,dur,why}], wetK, strict, hornRule, auto, fast } */
  function create(C) {
    const path = C.path, tr = C.tr, cons = C.cons, m = cons.mass * 1000, me = m * 1.06, vmaxT = tr.vmax, wetK = C.wetK || 1;
    const air = tr.res[2] + (tr.freight ? (cons.cars.length - 1) * 1.1 : 0), pass = !tr.freight;
    const P = C.stops.map((k) => ({ st: path.stations[k], arr: 0, dep: 0, need: pass ? (path.stations[k].big ? 22 : 15) : 0, actArr: null, actDep: null, err: null, missed: false, done: false, opened: false, closed: false, cleared: false, said: false }));
    const lastSt = P[P.length - 1].st.idx;
    const sigs = path.signals.map((g) => ({ s: g.s, idx: g.idx, name: g.name, exit: g.exit, st: g.st, aspect: 'gruen', hold: null, released: false, stand: 0, told: false }));
    for (const h of C.holds || []) if (sigs[h.sig]) sigs[h.sig].hold = h;
    const byStation = {}; P.forEach((p) => { byStation[p.st.idx] = p; });
    // Lange Güterzüge starten etwas weiter vorn, damit auch der letzte Wagen auf dem Gleis steht (höchstens bis kurz vor das Ausfahrsignal)
    const s0 = Math.max(P[0].st.h, Math.min(cons.len + 6, P[0].st.h + 45)); P[0].stopS = s0;
    const S = {
      C, P, sigs, s: s0, v: 0, a: 0, lever: 0, brk: 0, eb: false, ebWhy: '', ebMan: false, t: 0, clock: C.clock0 || 8 * 3600,
      doors: pass && !C.fast ? 'auf' : 'zu', doorT: 0, board: 0, atStop: true, stopIdx: 0, sigIdx: 0, xIdx: 0, honked: false,
      lim: 0, overT: 0, pzb: { ack: 0, mon: -1, c500: false, l1000: false, l500: false }, sifa: 0, sifaStage: 0,
      ev: [], pen: { safe: {}, comf: {} }, done: false, fail: '', horn: false, hint: false, afbB: 0, dist: 0, harsh: 0, lastStopV: 0, auto: !!C.auto, autoT: 0, ready: false, zb: 0,
    };
    const say = (o) => { if (!C.fast) S.ev.push(o); };
    const pen = (kind, txt, pts) => { const o = S.pen[kind]; o[txt] = o[txt] || { n: 0, pts: 0 }; o[txt].n++; o[txt].pts += pts; };
    while (S.sigIdx < sigs.length && sigs[S.sigIdx].s <= S.s) S.sigIdx++;
    while (S.xIdx < path.cross.length && path.cross[S.xIdx] <= S.s) S.xIdx++;
    P[0].actArr = S.clock; P[0].err = 0; P[0].opened = S.doors === 'auf' || !pass; if (!pass) P[0].closed = true; S.board = pass ? Math.max(0, P[0].need - 9) : 0;

    // ----- Fahrplan: ein Probelauf mit dem Fahr-Automaten liefert die Fahrzeiten -----
    if (!C.fast) {
      const T = create(Object.assign({}, C, { fast: true, auto: true, holds: [], sched: false, late: 0 }));
      let guard = 0;
      while (!T.done && guard++ < 60000) T.step(0.25);
      let tt = S.clock + (pass ? 32 : 22);
      P.forEach((p, i) => {
        if (i === 0) { p.arr = S.clock; p.dep = tt; return; }
        const run = T.P[i].tA != null ? T.P[i].tA - (T.P[i - 1].tD || 0) : (p.st.h - (i === 1 ? s0 : P[i - 1].st.h)) / ((Math.min(path.def.vmax, vmaxT) / KMH) * 0.55);
        tt += Math.ceil((run * (C.slack || 1.15) + 12) / 10) * 10; p.arr = tt;
        tt += pass ? (p.st.big ? 50 : 30) : 40; p.dep = tt;
      });
      if (C.late) { S.clock += C.late; P[0].actArr = S.clock; }
    }

    const limNow = () => Math.min(path.limitAt(S.s), path.limitAt(Math.max(0, S.s - cons.len)), vmaxT);
    // erlaubtes Tempo mit Blick nach vorn (Bremskurven vor Tafeln, Halten und roten Signalen)
    function vAllow(aB, withStops) {
      const s = S.s, lagD = S.v * tr.lag * 0.8; let v = S.lim / KMH - 0.4;
      for (const L of path.limits) { if (L[0] <= s) continue; if (L[0] - s > 9000) break; const vl = Math.min(L[1], vmaxT) / KMH - 0.4; if (vl < v) v = Math.min(v, Math.sqrt(vl * vl + 2 * aB * Math.max(0, L[0] - s - lagD - 25))); }
      if (withStops) { const ps = P[S.stopIdx]; if (ps && !S.atStop) v = Math.min(v, Math.sqrt(2 * aB * Math.max(0, ps.st.h - s - lagD * 0.5 - 0.4))); }
      for (let k = S.sigIdx; k < sigs.length; k++) { const g = sigs[k]; if (g.s - s > 9000) break; if (g.aspect === 'rot') { v = Math.min(v, Math.sqrt(2 * aB * Math.max(0, g.s - s - lagD - 28))); break; } }
      return Math.max(0, v);
    }
    S.vAllow = vAllow;
    // nächstes Ziel für Anzeige und Bremshinweis
    function target() {
      const s = S.s; let best = null;
      const put = (kind, d, v, txt) => { const need = (S.v * S.v - v * v) / (2 * Math.max(1, d - S.v * tr.lag - 12)); if (!best || need > best.need) best = { kind, d, v, txt, need }; };
      let cur = S.lim; for (const L of path.limits) { if (L[0] <= s) continue; if (L[0] - s > 9000) break; const vl = Math.min(L[1], vmaxT); if (vl < cur) { put('lim', L[0] - s, vl / KMH, vl + ' km/h'); break; } cur = vl; }
      const ps = P[S.stopIdx]; if (ps && !S.atStop && ps.st.h - s < 6000) put('halt', ps.st.h - s, 0, ps.st.name);
      for (let k = S.sigIdx; k < sigs.length; k++) { const g = sigs[k]; if (g.s - s > 9000) break; if (g.aspect === 'rot') { put('sig', g.s - s - 20, 0, 'Signal ' + g.name); break; } }
      return best;
    }

    function zwang(why, txt) {
      if (S.eb && !S.ebMan) return;
      S.eb = true; S.ebMan = false; S.ebWhy = why; S.zb++;
      pen('safe', txt, why === 'Signal' ? 120 : why === 'Sifa' ? 40 : 60); pen('comf', 'Zwangsbremsung', 30);
      say({ t: 'zb', why, txt });
    }

    // Wie weit vorher muss ein Signal „Halt erwarten“ zeigen? (Bremsweg aus der Streckengeschwindigkeit)
    const vLine = Math.min(path.def.vmax, vmaxT) / KMH, dBrake = (vLine * vLine) / (2 * tr.brake * 0.6) + vLine * 5;
    function updSignals(dt) {
      let nr = -1;
      for (let k = sigs.length - 1; k >= 0; k--) {
        const g = sigs[k]; let red = false;
        if (g.exit) { const p = byStation[g.st]; if (g.st === lastSt) red = true; else if (p) red = !p.cleared; }
        if (g.hold && !g.released) {
          red = true; const d = g.s - S.s;
          if (d > 0 && d < 1600 && !g.told) { g.told = true; say({ t: 'radio', txt: 'Signal ' + g.name + ' zeigt Halt: ' + (g.hold.why || 'Strecke belegt') + '. Bitte davor anhalten und warten.' }); }
          if (d > 0 && d < 320 && S.v < 0.3) { g.stand += dt; if (g.stand >= g.hold.dur) { g.released = true; red = false; say({ t: 'radio', txt: 'Signal ' + g.name + ' zeigt Fahrt. Sie dürfen weiterfahren.' }); } }
        }
        const nx = sigs[k + 1];
        g.aspect = red ? 'rot' : nx && (nx.aspect === 'rot' || (nr >= 0 && nr - g.s < dBrake)) ? 'gelb' : 'gruen';
        if (red) nr = g.s;
      }
    }

    function autoDrive(dt) {
      const ps = P[S.stopIdx];
      if (S.atStop) {
        S.lever = -0.6; S.autoT += dt;
        if (C.fast) { ps.opened = ps.closed = ps.cleared = true; S.board = ps.need; }
        else if (pass) { if (S.doors === 'zu' && !ps.opened && S.autoT > 1.2) doorKey(); if (S.doors === 'auf' && S.ready) doorKey(); }
        if (ps.cleared && S.doors === 'zu') { S.lever = 0.5; }
        return;
      }
      S.autoT = 0;
      const vt = vAllow(tr.brake * (C.fast ? 0.6 : 0.55) * wetK, true), err = vt - S.v, d = ps ? ps.st.h - S.s : 1e9;
      let L = err > 0 ? U.clamp(err * 0.55, 0.06, 1) : U.clamp(err * 0.9, -1, -0.02);
      if (d < 2.2 && S.v < 2) L = -0.5; if (vt < 0.3 && S.v < 0.4) L = -0.5;
      S.lever = U.damp(S.lever, L, 4, dt);
    }

    function doorKey() {
      const ps = P[S.stopIdx];
      if (!pass) return;
      if (S.v > 0.05) { say({ t: 'msg', txt: 'Türen lassen sich nur im Stand öffnen.' }); return; }
      if (S.doors === 'zu') {
        if (!S.atStop || !ps) { say({ t: 'msg', txt: 'Hier ist kein Bahnsteig – die Türen bleiben zu.' }); return; }
        if (ps.closed) { ps.closed = false; ps.cleared = false; }
        S.doors = 'oeffnet'; S.doorT = 0; say({ t: 'door', st: 'oeffnet' });
      } else if (S.doors === 'auf') {
        if (S.board < ps.need) { say({ t: 'msg', txt: 'Fahrgäste steigen noch ein und aus.' }); return; }
        if (C.sched && ps.st.idx !== lastSt && S.clock < ps.dep - 12) { say({ t: 'msg', txt: 'Abfahrt erst um ' + hms(ps.dep) + ' – noch nicht schließen.' }); return; }
        if (ps.st.idx === lastSt) return;
        S.doors = 'schliesst'; S.doorT = 0; say({ t: 'door', st: 'schliesst' });
      }
    }

    function stations(dt) {
      // schon angefahren, aber die Ausfahrt war noch nicht frei: das Signal bleibt rot, bis die Abfahrtszeit da ist
      const pv = P[S.stopIdx - 1]; if (pv && !pv.cleared && (!C.sched || S.clock >= pv.dep - 4)) { pv.cleared = true; say({ t: 'radio', txt: 'Ausfahrt ' + pv.st.name + ' frei.' }); }
      const ps = P[S.stopIdx]; if (!ps) { finish(); return; }
      const st = ps.st, final = st.idx === lastSt;
      // Ansage vor dem Halt
      if (!ps.said && !S.atStop && st.h - S.s < Math.max(900, S.v * 28) && S.stopIdx > 0) { ps.said = true; if (pass) say({ t: 'say', txt: (final ? 'In Kürze erreichen wir ' + st.name + ', die Endstation. ' : 'Nächster Halt: ' + st.name + '. ') + 'Ausstieg in Fahrtrichtung rechts.' }); }
      if (!S.atStop) {
        if (S.s > st.h + 32) {                       // vorbeigefahren
          ps.missed = ps.done = ps.cleared = true; ps.err = S.s - st.h; S.stopIdx++; S.roundMissed = true;
          pen('safe', 'Halt ausgelassen', 50); say({ t: 'radio', txt: 'Sie haben den Halt ' + st.name + ' ausgelassen!' }); say({ t: 'missed', st: st.idx, name: st.name, final });
          if (final) finish();
          return;
        }
        if (S.v < 0.05 && S.s > st.h - Math.max(25, st.len - cons.len - 8)) {      // steht am Bahnsteig (lange Züge: Spitze nahe der H-Tafel)
          S.atStop = true; ps.stopS = S.s; ps.err = S.s - st.h; if (ps.actArr == null) ps.actArr = S.clock; S.ready = false; ps.tA = S.t;
          if (S.lastStopV > 0.62) pen('comf', 'Ruckartiger Halt', 8);
          say({ t: 'arrive', st: st.idx, err: ps.err, name: st.name });
          if (!pass || C.fast) { ps.opened = ps.closed = true; if (final) { ps.done = true; finish(); } }
        }
        return;
      }
      // am Bahnsteig
      if (S.v > 0.4 && S.doors === 'zu' && !ps.opened) { S.atStop = false; return; }      // noch einmal vorgezogen
      if (S.doors === 'oeffnet') { S.doorT += dt; if (S.doorT > 2.2) { S.doors = 'auf'; ps.opened = true; say({ t: 'door', st: 'auf', idx: st.idx }); if (final) { ps.done = true; finish(); } } }
      if (S.doors === 'schliesst') { S.doorT += dt; if (S.doorT > 3.4) { S.doors = 'zu'; ps.closed = true; say({ t: 'door', st: 'zu' }); } }
      if (S.doors === 'auf') {
        S.board = Math.min(ps.need, S.board + dt);
        const rdy = S.board >= ps.need && (!C.sched || S.clock >= ps.dep - 12) && !final;
        if (rdy && !S.ready) say({ t: 'ready' }); S.ready = rdy;
      } else S.ready = false;
      if (!ps.cleared && ps.closed && S.doors === 'zu' && (!C.sched || S.clock >= ps.dep - 4)) { ps.cleared = true; if (!final) say({ t: 'radio', txt: S.stopIdx === 0 ? 'Ausfahrt frei. Gute Fahrt!' : 'Ausfahrt ' + st.name + ' frei.' }); }
      if (!pass && !ps.cleared && (!C.sched || S.clock >= ps.dep - 4)) { ps.cleared = true; say({ t: 'radio', txt: 'Ausfahrt frei. Gute Fahrt!' }); }
      if (ps.opened && S.s > Math.max(st.h, ps.stopS) + 9 && S.doors === 'zu') {      // abgefahren (gemessen ab dem Ort, an dem der Zug wirklich stand)
        ps.actDep = S.clock; ps.tD = S.t; ps.done = true; S.atStop = false; S.stopIdx++; S.board = 0;
        const nx = P[S.stopIdx]; if (nx && pass) say({ t: 'say', txt: 'Willkommen an Bord. Nächster Halt: ' + nx.st.name + '.' });
      }
    }

    function finish() {
      if (S.done) return; S.done = true; S.result = result(); say({ t: 'done' });
    }
    S.finish = finish;

    function result() {
      const R = { stops: [], total: 0, stars: 0, parts: [] }, tol = C.tol || 8;
      let pT = 0, pH = 0, nT = 0, nH = 0;
      P.forEach((p, i) => {
        if (i === 0) return;
        const delay = p.actArr == null ? null : p.actArr - p.arr;
        const tp = p.missed || delay == null ? 0 : 100 * U.clamp(1 - Math.max(0, delay - 20) / 160, 0, 1);
        const hp = p.missed || p.err == null ? 0 : 100 * U.clamp(1 - Math.max(0, Math.abs(p.err) - tol / 3) / (tol * 2.2), 0, 1);
        if (p.done || p.actArr != null) { pT += tp; nT++; pH += hp; nH++; }
        R.stops.push({ name: p.st.name, arr: p.arr, act: p.actArr, delay, err: p.err, missed: p.missed, reached: p.actArr != null });
      });
      const sum = (o) => { let v = 0; for (const k in o) v += o[k].pts; return v; };
      const time = nT ? (pT / nT) * 3 : 0, halt = nH ? (pH / nH) * 2.5 : 0, safe = Math.max(0, 250 - sum(S.pen.safe)), comf = Math.max(0, 200 - sum(S.pen.comf));
      if (C.sched) R.parts.push(['Pünktlichkeit', time, 300]);
      R.parts.push(['Haltegenauigkeit', halt, 250], ['Sicherheit', safe, 250], ['Fahrkomfort', comf, 200]);
      let got = 0, max = 0; for (const p of R.parts) { got += p[1]; max += p[2]; }
      R.total = Math.round((got / max) * 1000); R.pen = S.pen; R.fail = S.fail; R.zb = S.zb;
      R.stars = S.fail ? 0 : R.total >= 940 ? 5 : R.total >= 840 ? 4 : R.total >= 700 ? 3 : R.total >= 520 ? 2 : 1;
      R.dist = S.dist; R.time = S.t; R.missed = P.filter((p) => p.missed).length; R.lastMissed = P[P.length - 1].missed;
      return R;
    }
    S.result0 = result;

    // inp: { lever (−1..1), horn, wach (einmal), door (einmal), eb (einmal), act (irgendeine Bedienung) }
    S.step = function (dt, inp) {
      if (S.done) return;
      inp = inp || {};
      S.t += dt; S.clock += dt;
      { const w = P[S.stopIdx]; S.waiting = !C.fast && !!w && S.atStop && S.doors === 'auf' && C.sched && S.board >= w.need && S.clock < w.dep - 14 && w.st.idx !== lastSt; if (S.waiting) S.clock += dt * 7; }   // Wartezeit am Bahnsteig läuft schneller
      S.lim = limNow();
      updSignals(dt);
      if (S.auto) autoDrive(dt);
      else {
        if (inp.lever != null) S.lever = inp.lever;
        if (inp.door) doorKey();
        if (inp.eb) { if (S.eb && S.ebMan) { S.eb = false; } else if (!S.eb) { S.eb = true; S.ebMan = true; S.ebWhy = 'Hand'; pen('comf', 'Schnellbremsung', 12); say({ t: 'zb', why: 'Hand', txt: 'Schnellbremsung' }); } }
        if (inp.wach) {
          S.sifa = 0; if (S.pzb.ack) { S.pzb.ack = 0; say({ t: 'pzbAck' }); }
          if (S.eb && !S.ebMan && S.v < 0.1) { S.eb = false; say({ t: 'msg', txt: 'Zwangsbremsung quittiert – weiter geht’s.' }); }
        }
        if (inp.act) S.sifa = 0;
        S.horn = !!inp.horn;
      }
      // ----- Kräfte -----
      const v = S.v, grade = path.gAt(Math.max(0, S.s - cons.len * 0.5));
      let L = S.lever, trac = 0, bT = 0; S.afbB = 0;
      if (S.eb) { L = 0; bT = tr.ebrake; }
      else if (L < 0) bT = -L * tr.brake;
      if (C.afb && !S.auto && !S.eb) {               // Tempo-Assistent: nimmt Kraft weg und bremst vor Tafeln und roten Signalen
        const vA = vAllow(tr.brake * 0.55 * wetK, false);
        if (L > 0) L *= U.clamp((vA - v) / 1.2, 0, 1);
        if (v > vA + 0.25) { S.afbB = U.clamp((v - vA) * 0.4 + 0.12, 0.12, tr.brake * 0.85); bT = Math.max(bT, S.afbB); L = Math.min(L, 0); }
      }
      if (S.doors !== 'zu' && L > 0) { L = 0; if (!S._dw) { S._dw = true; say({ t: 'msg', txt: 'Fahrsperre: Erst die Türen schließen (T).' }); } } else if (S.doors === 'zu') S._dw = false;
      if (S.doors !== 'zu' || (v < 0.05 && L <= 0)) bT = Math.max(bT, 0.42);      // Haltebremse: hält den Zug im Stand und bei offenen Türen fest
      if (L > 0) trac = Math.min(tr.f0 * 1000 * L * (wetK < 1 ? 0.88 : 1), (tr.power * 1000 * L) / Math.max(v, 1.5));
      S.brk += (bT - S.brk) * (1 - Math.exp(-dt / (tr.lag * (bT > S.brk ? 0.45 : 0.6))));
      const res = cons.mass * (tr.res[0] + tr.res[1] * v) + air * v * v, fb = m * S.brk * wetK;
      let a = (trac - m * G * grade) / me, dec = (res + fb) / me;
      let nv = v + a * dt;
      if (nv > 0) nv = Math.max(0, nv - dec * dt); else nv = 0;        // kein Zurückrollen
      if (v > 0 && nv === 0) S.lastStopV = S.brk;
      S.a = (nv - v) / dt; S.v = nv; S.s += nv * dt; S.dist += nv * dt;
      if (S.s > path.len - 32) { S.s = path.len - 32; if (S.v > 1) { pen('safe', 'Prellbock gerammt', 150); S.fail = 'Der Zug ist auf den Prellbock gefahren.'; } S.v = 0; finish(); return; }
      if (C.fast) { stations(dt); while (S.sigIdx < sigs.length && sigs[S.sigIdx].s <= S.s) S.sigIdx++; if (S.t > 4 * 3600) S.done = true; return; }

      // ----- Geschwindigkeit überwachen -----
      const over = S.v * KMH - S.lim;
      if (over > 3.5) {
        const was = S.overT; S.overT += dt; S.overSum = (S.overSum || 0) + dt; pen('safe', 'Zu schnell gefahren (Sekunden)', dt * (over > 10 ? 3 : 1.2)); S.pen.safe['Zu schnell gefahren (Sekunden)'].n = Math.max(1, Math.round(S.overSum));
        if (was < 1 && S.overT >= 1) say({ t: 'warn', txt: 'Zu schnell! Erlaubt sind ' + S.lim + ' km/h.' });
        if (over > (C.strict ? 9 : 15) && C.pzb) zwang('Tempo', 'Zwangsbremsung: zu schnell');
      } else if (over < 0) S.overT = Math.min(S.overT, 0.5);
      // ----- Signale, PZB -----
      while (S.sigIdx < sigs.length && sigs[S.sigIdx].s <= S.s) {
        const g = sigs[S.sigIdx]; S.sigIdx++;
        if (g.aspect === 'rot') { zwang('Signal', 'Halt zeigendes Signal überfahren'); say({ t: 'radio', txt: 'Sie haben das Halt zeigende Signal ' + g.name + ' überfahren! Zwangsbremsung.' }); }
        else if (g.aspect === 'gelb' && !S.auto) {
          let r = S.sigIdx; while (r < sigs.length && sigs[r].aspect !== 'rot') r++;
          S.pzb.mon = r < sigs.length ? r : -1; S.pzb.c500 = false; if (C.pzb) { S.pzb.ack = S.t + 4.5; say({ t: 'pzb' }); }
        }
      }
      const pz = S.pzb;
      if (pz.ack && S.t > pz.ack) { pz.ack = 0; zwang('Wachsam', 'Zwangsbremsung: Wachsam-Taste nicht gedrückt'); }
      pz.l1000 = pz.l500 = false;
      if (pz.mon >= 0) {
        const g = sigs[pz.mon];
        if (!g || g.aspect !== 'rot' || g.s <= S.s) pz.mon = -1;
        else {
          const d = g.s - S.s; pz.l1000 = d > 250; pz.l500 = d <= 250;
          if (C.pzb) {
            if (S.v > Math.sqrt(2 * tr.ebrake * 0.82 * wetK * Math.max(0, d - 14)) + 1.2) zwang('Bremskurve', 'Zwangsbremsung: zu schnell auf Halt-Signal zu');
            if (d <= 250 && !pz.c500) { pz.c500 = true; if (S.v * KMH > (pass ? 65 : 50)) zwang('500 Hz', 'Zwangsbremsung: 500-Hz-Magnet zu schnell überfahren'); }
          }
        }
      }
      // ----- Sifa (Totmann) -----
      if (C.sifa && !S.auto && S.v > 2.5 && !S.eb) { S.sifa += dt; const st = S.sifa > 35 ? 3 : S.sifa > 32.5 ? 2 : S.sifa > 30 ? 1 : 0; if (st !== S.sifaStage) { S.sifaStage = st; if (st === 2) say({ t: 'sifa' }); if (st === 3) { S.sifa = 0; zwang('Sifa', 'Zwangsbremsung: Sifa nicht bedient'); } } }
      else { S.sifa = 0; S.sifaStage = 0; }
      // ----- Bahnübergänge: Pfeifen -----
      if (S.xIdx < path.cross.length) {
        const x = path.cross[S.xIdx];
        if (S.s > x - 380 && S.horn) S.honked = true;
        if (S.s > x) { if (!S.honked && C.hornRule && !S.auto) { pen('safe', 'Pfeifsignal vergessen', 15); say({ t: 'warn', txt: 'Pfeifsignal vor dem Bahnübergang vergessen (H).' }); } S.honked = false; S.xIdx++; }
      }
      // ----- Komfort -----
      if (S.a < -1.12 && S.v > 1) { S.harsh += dt; if (S.harsh > 0.8) { S.harsh = -6; pen('comf', 'Starke Bremsung', 10); } } else if (S.harsh > 0) S.harsh = 0; else S.harsh = Math.min(0, S.harsh + dt);
      stations(dt);
      // ----- Hinweise -----
      const tg = target(); S.tg = tg;
      S.hint = !!tg && tg.need > 0.5 * tr.brake * wetK && S.brk < tg.need * 0.8 && S.v > 2;
    };

    // Für die Anzeige
    S.nextSig = () => sigs[S.sigIdx] || null;
    S.nextLimit = () => { for (const L of path.limits) if (L[0] > S.s) return L; return null; };
    S.stop = () => P[S.stopIdx] || null;
    S.jump = function (s, v) {           // Zug versetzen (Modus Präzisionshalt)
      S.s = s; S.v = v; S.lever = 0; S.brk = 0; S.eb = false; S.atStop = false; S.doors = 'zu'; S.sigIdx = 0; S.xIdx = 0; S.pzb.mon = -1; S.pzb.ack = 0;
      while (S.sigIdx < sigs.length && sigs[S.sigIdx].s <= S.s) S.sigIdx++;
      while (S.xIdx < path.cross.length && path.cross[S.xIdx] <= S.s) S.xIdx++;
    };
    // Übungsrunde (Präzisionshalt): zum nächsten Bahnhof springen
    S.nextRound = function (back, v) {
      if (S.roundMissed) S.roundMissed = false;      // ausgelassener Halt: schon weitergezählt
      else { const ps = P[S.stopIdx]; if (ps) { ps.done = true; ps.cleared = true; ps.actDep = S.clock; } S.stopIdx++; }
      const nx = P[S.stopIdx]; if (!nx) { finish(); return false; }
      S.jump(Math.max(P[S.stopIdx - 1].st.h + 90, nx.st.h - back), v); S.board = 0; S.ready = false; nx.said = true;
      return true;
    };
    if (!C.fast) {
      updSignals(0);
      if (C.late) say({ t: 'radio', txt: 'Achtung: Sie fahren mit ' + Math.round(C.late / 60) + ' Minuten Verspätung ab. Holen Sie auf – aber sicher!' });
    }
    return S;
  }
  ZS.Sim = { create, hms, hm };
})();
