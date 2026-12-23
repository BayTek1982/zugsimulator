/* FAHRT FREI – Anzeigen während der Fahrt: Tacho, Fahrhebel, Fahrplan, Signal-Vorschau, Halte-Hilfe, Bildschirm im Führerstand */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U, KMH = 3.6, $ = (id) => document.getElementById(id);
  const E = {}; let sx, rx, rBase = null, info = null, dialMax = 180, banT = 0, banSticky = false, radT = 0, bigT = 0, camT = 0, planKey = '', cabAcc = 0, arrT = 0, radAge = 0, radMin = 0;
  const radQ = [];      // wartende Funksprüche

  const dist = (d) => (d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : d >= 100 ? Math.round(d / 10) * 10 + ' m' : Math.max(0, Math.round(d)) + ' m');
  const dly = (s) => { const a = Math.abs(Math.round(s)), m = Math.floor(a / 60), r = a % 60; return (s < 0 ? '−' : '+') + m + ':' + (r < 10 ? '0' : '') + r; };
  const mmss = (s) => { const a = Math.max(0, Math.round(s)), m = Math.floor(a / 60), r = a % 60; return m + ':' + (r < 10 ? '0' : '') + r; };
  const show = (el, on) => { if (el._h !== !on) { el._h = !on; el.classList.toggle('hidden', !on); } };
  const txt = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } };
  const html = (el, s) => { if (el._t !== s) { el._t = s; el.innerHTML = s; } };
  const cls = (el, c) => { if (el._c !== c) { el._c = c; el.className = c; } };
  const sty = (el, k, v) => { const key = '_s' + k; if (el[key] !== v) { el[key] = v; el.style[k] = v; } };
  const ASP = { rot: 'HALT', gelb: 'HALT ERWARTEN', gruen: 'FAHRT' };

  function init() {
    for (const id of ['plan', 'planTitle', 'clock', 'planRows', 'planInfo', 'planDelay', 'lPzb1', 'lPzb5', 'lSifa', 'lDoor', 'lAfb', 'radio', 'radioTxt', 'radioFrom', 'bigMsg', 'bigLbl', 'bigVal', 'bigSub', 'banner', 'brakeHint', 'coach',
      'stopAid', 'saTxt', 'saZone', 'saH', 'saPos', 'routeBox', 'routeCv', 'rtFrom', 'rtKm', 'rtTo', 'lvP', 'lvB', 'lvA', 'lvKnob', 'lvTxt', 'speedo', 'nxSig', 'nxLim', 'nxStop', 'camName', 'stDoor', 'stGrade', 'stKm', 'bSound']) E[id] = $(id);
    sx = E.speedo.getContext('2d'); rx = E.routeCv.getContext('2d');
    for (const k of ['nxSig', 'nxLim', 'nxStop']) { const el = E[k]; el.I = el.querySelector('i'); el.B = el.querySelector('b'); el.S = el.querySelector('span'); }
    E.stDoor.B = E.stDoor.querySelector('b'); E.stGrade.B = E.stGrade.querySelector('b'); E.stKm.B = E.stKm.querySelector('b');
  }

  // inf: { tr, path, hints (0–2), sched, title, tol }
  function begin(S, inf) {
    info = inf; planKey = ''; banT = radT = bigT = 0; banSticky = false; arrT = 0; radQ.length = 0;
    dialMax = inf.tr.vmax <= 120 ? 140 : inf.tr.vmax <= 160 ? 180 : 330;
    for (const k of ['radio', 'bigMsg', 'banner', 'brakeHint', 'coach', 'stopAid']) show(E[k], false);
    txt(E.planTitle, inf.title || 'FAHRPLAN');
    // Streckenband: Höhenverlauf, Tunnel, Bahnhöfe (einmal gemalt, der Zug kommt je Bild dazu)
    const p = inf.path, [cv, c] = U.canvas(600, 124), bb = p.bbox, span = Math.max(30, bb.maxY - bb.minY), X = (s) => 10 + (s / p.len) * 580, Y = (y) => 92 - ((y - bb.minY) / span) * 56;
    c.beginPath(); c.moveTo(X(0), 110);
    for (let i = 0; i < p.n; i += 4) c.lineTo(X(i * p.DS), Y(p.py[i]));
    c.lineTo(X(p.len), Y(p.py[p.n - 1])); c.lineTo(X(p.len), 110); c.closePath();
    const g = c.createLinearGradient(0, 30, 0, 110); g.addColorStop(0, 'rgba(70,120,90,.75)'); g.addColorStop(1, 'rgba(30,45,40,.75)'); c.fillStyle = g; c.fill();
    for (const t of p.tunnels) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(X(t[0]), 30, Math.max(2, X(t[1]) - X(t[0])), 80); }
    for (const b of p.bridges) { c.fillStyle = 'rgba(120,170,220,.6)'; c.fillRect(X(b[0]), 100, Math.max(2, X(b[1]) - X(b[0])), 10); }
    c.beginPath(); for (let i = 0; i < p.n; i += 4) { const x = X(i * p.DS), y = Y(p.py[i]); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.5; c.stroke();
    const stops = {}; S.P.forEach((q) => { stops[q.st.idx] = 1; });
    for (const st of p.stations) {
      const x = X(st.h), y = Y(p.yAt(st.h)), on = stops[st.idx];
      c.beginPath(); c.moveTo(x, y); c.lineTo(x, 112); c.strokeStyle = on ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.25)'; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.arc(x, y, on ? 6 : 3.5, 0, 6.2832); c.fillStyle = on ? '#fff' : '#8d97a6'; c.fill();
    }
    rBase = { cv, X, Y };
    txt(E.rtFrom, S.P[0].st.name); txt(E.rtTo, S.P[S.P.length - 1].st.name);
  }

  function speedo(S) {
    const c = sx, W = 392, R = W / 2, a0 = Math.PI * 0.75, sw = Math.PI * 1.5, ang = (k) => a0 + sw * U.clamp(k / dialMax, 0, 1), v = S.v * KMH, lim = Math.min(S.lim, dialMax);
    c.clearRect(0, 0, W, W);
    c.beginPath(); c.arc(R, R, R - 3, 0, 6.2832); c.fillStyle = 'rgba(9,11,14,.92)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.16)'; c.stroke();
    c.lineWidth = 12; c.lineCap = 'butt';
    c.beginPath(); c.arc(R, R, R - 15, a0, ang(lim)); c.strokeStyle = 'rgba(47,224,109,.55)'; c.stroke();
    if (lim < dialMax) { c.beginPath(); c.arc(R, R, R - 15, ang(lim), a0 + sw); c.strokeStyle = 'rgba(255,59,48,.6)'; c.stroke(); }
    const st = dialMax > 200 ? 10 : 5, lab = dialMax > 200 ? 50 : 20;
    c.fillStyle = '#e9edf2'; c.font = '700 23px "Titillium Web", "Segoe UI", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let k = 0; k <= dialMax; k += st) {
      const a = ang(k), big = k % lab === 0, mid = k % (lab / 2) === 0, r0 = R - 25, r1 = r0 - (big ? 20 : mid ? 13 : 7), ca = Math.cos(a), sa = Math.sin(a);
      c.beginPath(); c.moveTo(R + ca * r0, R + sa * r0); c.lineTo(R + ca * r1, R + sa * r1); c.lineWidth = big ? 4 : 2; c.strokeStyle = big ? '#fff' : 'rgba(255,255,255,.5)'; c.stroke();
      if (big) c.fillText(String(k), R + ca * (r1 - 22), R + sa * (r1 - 22));
    }
    const mark = (k, col, fill) => {      // Dreieck am Rand
      const a = ang(k), r = R - 6; c.save(); c.translate(R + Math.cos(a) * r, R + Math.sin(a) * r); c.rotate(a);
      c.beginPath(); c.moveTo(-22, 0); c.lineTo(4, -11); c.lineTo(4, 11); c.closePath(); if (fill) { c.fillStyle = col; c.fill(); } else { c.lineWidth = 3; c.strokeStyle = col; c.stroke(); } c.restore();
    };
    const tg = S.tg; if (info.hints > 0 && tg && tg.kind !== 'lim' && tg.d < 1500) mark(0, '#ffd23f', false);
    if (info.hints > 0 && tg && tg.kind === 'lim') mark(tg.v * KMH, '#ffd23f', false);
    mark(lim, '#ff3b30', true);
    const over = v > S.lim + 3.5, a = ang(v), ca = Math.cos(a), sa = Math.sin(a);
    c.beginPath(); c.moveTo(R - ca * 22, R - sa * 22); c.lineTo(R + ca * (R - 44), R + sa * (R - 44)); c.lineWidth = 7; c.lineCap = 'round'; c.strokeStyle = over ? '#ff5c52' : '#fff'; c.stroke();
    c.beginPath(); c.arc(R, R, 15, 0, 6.2832); c.fillStyle = '#1b2028'; c.fill(); c.lineWidth = 3; c.strokeStyle = over ? '#ff5c52' : '#fff'; c.stroke();
    c.fillStyle = over ? '#ff7a70' : '#fff'; c.font = '900 74px "Titillium Web", "Segoe UI", sans-serif'; c.fillText(String(Math.round(v)), R, R + 92);
    c.fillStyle = '#98a2b1'; c.font = '700 19px "Titillium Web", "Segoe UI", sans-serif'; c.fillText('km/h', R, R + 140);
  }

  function plan(S) {
    const P = S.P, k0 = S.stopIdx, n = P.length, max = window.innerHeight < 520 || window.innerWidth < 560 ? 3 : 7;      // kleines Display: nur die nächsten Halte
    let a = 0, b = n;
    if (n > max) { a = U.clamp(k0 - 2, 0, n - max); b = a + max; }
    const key = [k0, a, S.atStop ? 1 : 0, P.map((p) => (p.done ? 1 : 0) + (p.missed ? 2 : 0) + (p.actArr != null ? 4 : 0)).join('')].join('|');
    if (key === planKey) return; planKey = key;
    let h = '';
    if (a > 0) h += '<div class="more">▲ ' + a + ' weitere</div>';
    for (let k = a; k < b; k++) {
      const p = P[k], c = p.missed ? 'miss' : p.done ? 'done' : k === k0 ? 'cur' : '';
      let d = '';
      if (info.sched && k > 0 && p.actArr != null && !p.missed) { const x = p.actArr - p.arr; d = '<u class="' + (x > 30 ? 'late' : x < -45 ? 'early' : 'ok') + '">' + (Math.abs(x) < 10 ? '✓' : dly(x)) + '</u>'; }
      else if (!info.sched && p.err != null && k > 0 && !p.missed) d = '<u class="' + (Math.abs(p.err) <= info.tol ? 'ok' : 'late') + '">' + Math.abs(p.err).toFixed(1).replace('.', ',') + ' m</u>';
      else d = '<u></u>';
      h += '<div class="row ' + c + '"><i></i><b>' + U.esc(p.st.name) + '</b><span>' + (info.sched ? ZS.Sim.hm(k === 0 ? p.dep : p.arr) : '') + '</span>' + d + '</div>';
    }
    if (b < n) h += '<div class="more">▼ ' + (n - b) + ' weitere</div>';
    E.planRows.innerHTML = h;
  }

  function showRadio(t, from) {
    txt(E.radioFrom, from); txt(E.radioTxt, t); E.radio.classList.remove('hidden'); E.radio._h = false; E.radio.style.animation = 'none'; void E.radio.offsetWidth; E.radio.style.animation = '';
    radT = 5 + t.length * 0.055; radAge = 0; radMin = 2 + t.length * 0.035;
  }
  const H = {
    init, begin,
    banner(t, c, dur) { txt(E.banner, U.keys(t)); E.banner.className = E.banner._c = c || ''; E.banner._h = false; banT = dur || 3; banSticky = false; },
    // Funksprüche kommen nacheinander, damit man jeden lesen kann; Meldungen der Zugsicherung (now) sofort
    radio(t, from, now) {
      t = U.keys(t); from = from || 'FUNK · FAHRDIENSTLEITER';
      if (now) radQ.length = 0;
      if (!now && radT > 0 && (radAge < radMin || radQ.length)) { radQ.push([t, from]); if (radQ.length > 4) radQ.shift(); } else showRadio(t, from);
    },
    big(lbl, val, sub, dur) { txt(E.bigLbl, lbl); txt(E.bigVal, val); txt(E.bigSub, sub || ''); show(E.bigMsg, true); bigT = dur || 5; },
    coach(h) { if (!h) { show(E.coach, false); return; } html(E.coach, U.keys(h)); show(E.coach, true); },
    cam(name) { txt(E.camName, name); E.camName.style.opacity = 1; camT = 2.6; },
    sound(on) { txt(E.bSound, on ? 'TON AN' : 'TON AUS'); },
    arrived() { arrT = 5; },

    update(S, dt) {
      if (!info) return;
      const C = S.C, tr = info.tr, ps = S.stop(), hints = info.hints, v = S.v;
      speedo(S);
      // Fahrhebel
      const L = S.lever;
      sty(E.lvP, 'height', (Math.max(0, L) * 50).toFixed(1) + '%'); sty(E.lvB, 'height', (Math.max(0, -L) * 50).toFixed(1) + '%');
      sty(E.lvKnob, 'top', (50 - L * 50).toFixed(1) + '%'); sty(E.lvA, 'height', (U.clamp(S.brk / tr.ebrake, 0, 1) * 50).toFixed(1) + '%');
      if (S.eb) { html(E.lvTxt, S.ebMan ? 'SCHNELL-<br>BREMSUNG' : 'ZWANGS-<br>BREMSUNG'); cls(E.lvTxt, 'e'); }
      else if (S.afbB > 0.05 && L >= 0) { html(E.lvTxt, 'AFB<br>BREMST'); cls(E.lvTxt, 'b'); }
      else if (L > 0.02) { html(E.lvTxt, 'FAHREN<br>' + Math.round(L * 100) + ' %'); cls(E.lvTxt, 'p'); }
      else if (L < -0.02) { html(E.lvTxt, 'BREMSEN<br>' + Math.round(-L * 100) + ' %'); cls(E.lvTxt, 'b'); }
      else { html(E.lvTxt, 'ROLLEN'); cls(E.lvTxt, ''); }
      // Lampen
      const pz = S.pzb;
      cls(E.lPzb1, pz.ack ? 'yel blink' : pz.l1000 ? 'yel' : ''); cls(E.lPzb5, pz.l500 ? 'red' : '');
      cls(E.lSifa, S.sifaStage >= 2 ? 'wht blink' : S.sifaStage === 1 ? 'wht' : '');
      cls(E.lDoor, S.doors === 'auf' ? 'grn' : S.doors === 'zu' ? '' : 'grn blink'); cls(E.lAfb, C.afb ? (S.afbB > 0.05 ? 'blu blink' : 'blu') : '');
      sty(E.lPzb1, 'display', C.pzb ? '' : 'none'); sty(E.lPzb5, 'display', C.pzb ? '' : 'none'); sty(E.lSifa, 'display', C.sifa ? '' : 'none'); sty(E.lAfb, 'display', C.afb ? '' : 'none');
      // Uhr und Fahrplan
      txt(E.clock, ZS.Sim.hms(S.clock)); plan(S);
      const final = ps && ps === S.P[S.P.length - 1];
      if (ps && S.atStop) {
        if (final) { txt(E.planInfo, 'Endstation erreicht'); txt(E.planDelay, ''); }
        else if (info.sched) { const r = ps.dep - S.clock; txt(E.planInfo, r > 0 ? 'Abfahrt in ' + mmss(r) : 'Abfahrt seit ' + mmss(-r)); txt(E.planDelay, r > -20 ? '' : dly(-r)); cls(E.planDelay, 'bad'); }
        else { txt(E.planInfo, S.doors === 'auf' ? 'Fahrgastwechsel' : 'Am Bahnsteig'); txt(E.planDelay, ''); }
      } else if (ps) {
        const d = ps.st.h - S.s;
        if (info.sched) {
          const pv = S.P[S.stopIdx - 1], vPlan = pv ? (ps.st.h - pv.st.h) / Math.max(20, ps.arr - pv.dep) : 15, lage = S.clock + d / Math.max(4, vPlan) - ps.arr;      // Lage zum Fahrplan, gemessen am Plan-Durchschnitt
          txt(E.planInfo, 'Plan-Ankunft ' + ZS.Sim.hms(ps.arr)); txt(E.planDelay, lage > 25 ? dly(lage) : 'im Plan'); cls(E.planDelay, lage > 25 ? 'bad' : 'good');
        } else { txt(E.planInfo, 'bis ' + ps.st.name); txt(E.planDelay, dist(d)); cls(E.planDelay, ''); }
      } else { txt(E.planInfo, ''); txt(E.planDelay, ''); }
      // Vorschau: Signal, Tempo, Halt
      const g = S.nextSig();
      if (g && hints > 0) { cls(E.nxSig, 'nx ' + g.aspect); txt(E.nxSig.B, ASP[g.aspect]); txt(E.nxSig.S, g.name + ' · in ' + dist(g.s - S.s)); }
      else { cls(E.nxSig, 'nx'); txt(E.nxSig.B, g ? 'selbst schauen' : '—'); txt(E.nxSig.S, g ? 'Meister-Stufe' : ''); }
      const nl = S.nextLimit();
      if (nl) { const nv = Math.min(nl[1], tr.vmax); cls(E.nxLim, nv < S.lim ? 'nx' : 'nx up'); txt(E.nxLim.I, String(nv)); txt(E.nxLim.B, (nv < S.lim ? '↓ ' : nv > S.lim ? '↑ ' : '') + nv + ' km/h'); txt(E.nxLim.S, 'in ' + dist(nl[0] - S.s) + (nl[2] ? ' · Baustelle' : '')); }
      else { cls(E.nxLim, 'nx up'); txt(E.nxLim.I, String(S.lim)); txt(E.nxLim.B, S.lim + ' km/h'); txt(E.nxLim.S, 'bis zum Ziel'); }
      if (ps) {
        txt(E.nxStop.B, ps.st.name);
        if (S.atStop) txt(E.nxStop.S, U.keys(S.doors === 'auf' ? (S.ready ? 'abfahrbereit – T schließt' : S.board < ps.need ? 'Fahrgäste steigen um …' : final ? 'Ziel erreicht' : 'warten auf Abfahrtszeit') : S.doors === 'zu' ? (ps.opened || !C.sched && !ps.need ? (ps.cleared ? 'Ausfahrt frei' : 'warten auf Ausfahrt') : 'T öffnet die Türen') : 'Türen bewegen sich'));
        else txt(E.nxStop.S, 'in ' + dist(ps.st.h - S.s) + (info.sched ? ' · an ' + ZS.Sim.hms(ps.arr) : ''));
      } else { txt(E.nxStop.B, '—'); txt(E.nxStop.S, ''); }
      // Halte-Hilfe
      arrT -= dt;
      const dH = ps ? ps.st.h - S.s : 1e9, aid = hints > 0 && ps && ((!S.atStop && dH < 230 && v < 30) || (S.atStop && arrT > 0));
      show(E.stopAid, aid);
      if (aid) {
        const tol = info.tol, pct = (x) => (U.clamp((230 - x) / 262, 0, 1) * 100).toFixed(2) + '%';
        sty(E.saPos, 'left', pct(dH)); sty(E.saH, 'left', pct(0)); sty(E.saZone, 'left', pct(tol)); sty(E.saZone, 'width', ((2 * tol) / 262 * 100).toFixed(2) + '%');
        const m = Math.abs(dH), ms = m < 20 ? m.toFixed(1).replace('.', ',') : String(Math.round(m));
        html(E.saTxt, S.atStop ? 'Halt: <b>' + ms + ' m</b> ' + (dH >= 0 ? 'vor' : 'hinter') + ' der H-Tafel' + (m <= tol ? ' ✓' : '') : dH >= 0 ? 'Noch <b>' + ms + ' m</b> bis zur H-Tafel' : '<b>' + ms + ' m</b> über die H-Tafel hinaus');
      }
      show(E.brakeHint, hints > 1 && S.hint && !S.eb);
      // Zwangsbremsung bleibt stehen, bis sie gelöst ist
      if (S.eb) {
        const t = S.ebMan ? 'SCHNELLBREMSUNG · Q LÖST' : v > 0.1 ? 'ZWANGSBREMSUNG' : 'ZWANGSBREMSUNG · LEERTASTE LÖST';
        txt(E.banner, U.keys(t)); cls(E.banner, ''); banSticky = true; show(E.banner, true);
      } else {
        if (banSticky) { banSticky = false; banT = 0; }
        banT -= dt; show(E.banner, banT > 0);
      }
      if (radT > 0) { radT -= dt; radAge += dt; if (radQ.length && radAge >= radMin) showRadio(...radQ.shift()); else if (radT <= 0) show(E.radio, false); }
      if (bigT > 0) { bigT -= dt; if (bigT <= 0) show(E.bigMsg, false); }
      if (camT > 0) { camT -= dt; if (camT <= 0) E.camName.style.opacity = 0; }
      // Status unten rechts
      txt(E.stDoor.B, S.doors === 'zu' ? 'ZU' : S.doors === 'auf' ? 'AUF' : '…'); cls(E.stDoor.B, S.doors === 'zu' ? '' : S.doors === 'auf' ? 'auf' : 'bew');
      const gr = Math.round(info.path.gAt(S.s) * 1000); txt(E.stGrade.B, (gr > 0 ? '↗ ' : gr < 0 ? '↘ ' : '') + Math.abs(gr) + ' ‰');
      const last = S.P[S.P.length - 1].st.h; txt(E.stKm.B, (Math.max(0, last - S.s) / 1000).toFixed(1).replace('.', ',') + ' km');
      // Streckenband
      if (rBase) {
        const c = rx, x = rBase.X(S.s), y = rBase.Y(info.path.yAt(S.s));
        c.clearRect(0, 0, 600, 124); c.drawImage(rBase.cv, 0, 0);
        c.fillStyle = 'rgba(47,224,109,.25)'; c.fillRect(10, 112, x - 10, 5);
        const sg = S.nextSig(); if (sg && hints > 0) { const gx = rBase.X(sg.s); c.fillStyle = sg.aspect === 'rot' ? '#ff3020' : sg.aspect === 'gelb' ? '#ffb81a' : '#22e06a'; c.fillRect(gx - 2, 14, 4, 12); }
        c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x - 9, y - 24); c.lineTo(x + 9, y - 24); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke();
        txt(E.rtKm, 'km ' + (S.s / 1000).toFixed(1).replace('.', ','));
      }
    },

    // Bildschirm im Führerstand (kleine Textur): Tempo, erlaubtes Tempo, Hebel, nächster Halt
    cab(cab, S, dt) {
      cabAcc += dt; if (cabAcc < 0.12) return; cabAcc = 0;
      const c = cab.ctx, v = Math.round(S.v * KMH), over = v > S.lim + 3, ps = S.stop();
      c.fillStyle = '#05090c'; c.fillRect(0, 0, 512, 160);
      c.fillStyle = '#0d1a14'; c.fillRect(6, 6, 170, 148); c.fillRect(182, 6, 100, 148); c.fillRect(288, 6, 218, 148);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = over ? '#ff6a5c' : '#e8fff0'; c.font = '900 84px "Titillium Web", "Segoe UI", sans-serif'; c.fillText(String(v), 91, 72);
      c.fillStyle = '#6fae8a'; c.font = '700 20px "Titillium Web", "Segoe UI", sans-serif'; c.fillText('km/h', 91, 132);
      c.beginPath(); c.arc(232, 56, 38, 0, 6.2832); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 9; c.strokeStyle = '#e2241a'; c.stroke();
      c.fillStyle = '#111'; c.font = '900 32px "Titillium Web", "Segoe UI", sans-serif'; c.fillText(String(S.lim), 232, 58);
      const L = S.lever; c.fillStyle = '#1c2a24'; c.fillRect(196, 112, 72, 30);
      c.fillStyle = L >= 0 ? '#2fe06d' : '#ff8a4c'; c.fillRect(L >= 0 ? 232 : 232 + L * 36, 112, Math.abs(L) * 36, 30); c.fillStyle = '#fff'; c.fillRect(231, 108, 2, 38);
      c.textAlign = 'left'; c.fillStyle = '#6fae8a'; c.font = '700 17px "Titillium Web", "Segoe UI", sans-serif'; c.fillText(S.atStop ? 'AM BAHNSTEIG' : 'NÄCHSTER HALT', 300, 28);
      c.fillStyle = '#e8fff0'; c.font = '900 27px "Titillium Web", "Segoe UI", sans-serif'; c.fillText(ps ? ps.st.name.slice(0, 15) : '—', 300, 62);
      c.fillStyle = '#b8e6c8'; c.font = '700 22px "Titillium Web", "Segoe UI", sans-serif'; c.fillText(ps && !S.atStop ? dist(ps.st.h - S.s) : S.doors === 'zu' ? 'Türen zu' : 'Türen offen', 300, 98);
      c.fillStyle = '#6fae8a'; c.fillText(ZS.Sim.hms(S.clock), 300, 132);
      const g = S.nextSig(); if (g && info && info.hints > 0) { c.beginPath(); c.arc(478, 122, 15, 0, 6.2832); c.fillStyle = g.aspect === 'rot' ? '#ff3020' : g.aspect === 'gelb' ? '#ffb81a' : '#22e06a'; c.fill(); }
      cab.tex.needsUpdate = true;
    },
  };
  ZS.Hud = H;
})();
