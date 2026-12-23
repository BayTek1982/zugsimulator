/* FAHRT FREI – Ton: alles wird im Browser erzeugt (Motor, Rollen, Fahrtwind, Bremsen, Horn, Warntöne, Ansagen) */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U;
  let ctx = null, master, comp, noiseBuf, V = null, muted = false, speech = true, vol = 0.8, jointD = 0, lastBrk = 0, voice = null, hornOn = false, buzzOn = false, pzbOn = false;

  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to || master); return g; };
  const filt = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; b.connect(to); return b; };
  const osc = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
  const noise = (to, rate) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = rate || 1; s.connect(to); s.start(); return s; };
  const set = (p, v, tc) => p.setTargetAtTime(v, ctx.currentTime, tc || 0.07);

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = muted ? 0 : vol;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    V = {};
    // Rollgeräusch und tiefes Poltern
    V.rollG = gain(0); V.rollF = filt('bandpass', 300, 0.6, V.rollG); noise(V.rollF);
    V.rumG = gain(0); V.rumF = filt('lowpass', 95, 0.8, V.rumG); noise(V.rumF, 0.6);
    // Fahrtwind
    V.windG = gain(0); V.windF = filt('bandpass', 900, 0.4, V.windG); noise(V.windF, 1.3);
    // Elektrischer Antrieb: Umrichter-Singen und Getriebe
    V.motG = gain(0); V.motF = filt('lowpass', 1500, 1.2, V.motG);
    V.mo1 = osc('sawtooth', 120, V.motF); V.mo2 = osc('square', 60, gain(0.35, V.motF)); V.mo3 = osc('triangle', 240, gain(0.5, V.motF));
    // Diesel
    V.dieG = gain(0); V.dieF = filt('lowpass', 240, 1.5, V.dieG);
    V.di1 = osc('sawtooth', 38, V.dieF); V.di2 = osc('sawtooth', 57.3, gain(0.6, V.dieF)); V.diN = gain(0.5, V.dieF); noise(filt('lowpass', 180, 0.7, V.diN), 0.5);
    // Bremsen: Quietschen im Stand-Bereich, Luft zischt
    V.sqG = gain(0); V.sq1 = osc('sine', 2380, V.sqG); V.sq2 = osc('sine', 3170, gain(0.5, V.sqG)); V.sq3 = osc('triangle', 1840, gain(0.25, V.sqG));
    V.hisG = gain(0); noise(filt('highpass', 3200, 0.7, V.hisG), 1.4);
    // Regen aufs Dach
    V.rainG = gain(0); noise(filt('bandpass', 2600, 0.35, V.rainG), 1.1);
    // Horn (zwei Töne), Sifa-Summer, PZB-Ton
    V.hornG = gain(0); V.hornF = filt('lowpass', 2100, 0.8, V.hornG);
    V.h1 = osc('sawtooth', 370, V.hornF); V.h2 = osc('sawtooth', 466, gain(0.8, V.hornF)); V.h3 = osc('square', 185, gain(0.25, V.hornF));
    V.buzG = gain(0); osc('square', 620, filt('lowpass', 2400, 0.7, V.buzG));
    V.pzbG = gain(0); osc('sine', 1000, V.pzbG);       // (der Takt wird in update gesetzt)
    // Begegnung mit einem anderen Zug
    V.passG = gain(0); V.passF = filt('bandpass', 500, 0.5, V.passG); noise(V.passF, 0.9);
    pickVoice();
    if (window.speechSynthesis) speechSynthesis.onvoiceschanged = pickVoice;
    return true;
  }
  function resume() { if (init() && ctx.state === 'suspended') ctx.resume(); }
  function pickVoice() {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices().filter((v) => /^de/i.test(v.lang));
    voice = vs.find((v) => /natural|online|neural/i.test(v.name)) || vs.find((v) => /de-DE/i.test(v.lang)) || vs[0] || null;
  }

  // Einzeltöne
  function tone(f, dur, when, v, type, f2) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (when || 0), g = ctx.createGain(), o = ctx.createOscillator();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v || 0.2, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(f, q, dur, when, v, type) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + (when || 0), g = ctx.createGain(), b = ctx.createBiquadFilter(), s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true; b.type = type || 'bandpass'; b.frequency.value = f; b.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  let sayT = 0;      // geplante Ansage (kommt nach dem Gong)
  const quiet = () => { clearTimeout(sayT); if (window.speechSynthesis) speechSynthesis.cancel(); };
  const A = {
    init, resume,
    get muted() { return muted; },
    setMuted(m) { muted = m; if (ctx) set(master.gain, m ? 0 : vol, 0.05); if (m) quiet(); },
    setSpeech(b) { speech = b; if (!b) quiet(); },
    click() { tone(880, 0.05, 0, 0.08, 'triangle'); },
    select() { tone(660, 0.07, 0, 0.1, 'triangle'); tone(990, 0.09, 0.06, 0.08, 'triangle'); },
    radio() { tone(1320, 0.07, 0, 0.1, 'square'); tone(1760, 0.09, 0.09, 0.08, 'square'); burst(1800, 0.8, 0.25, 0.02, 0.06); },
    warn() { tone(880, 0.16, 0, 0.16, 'square'); tone(880, 0.16, 0.24, 0.16, 'square'); },
    alarm() { for (let k = 0; k < 4; k++) tone(1250, 0.14, k * 0.2, 0.2, 'square', 900); burst(2600, 0.5, 1.6, 0, 0.3, 'highpass'); },
    gong() { tone(659, 0.9, 0, 0.16); tone(523, 1.0, 0.32, 0.16); tone(392, 1.4, 0.64, 0.17); },
    ok() { tone(784, 0.12, 0, 0.14); tone(1047, 0.12, 0.11, 0.14); tone(1319, 0.25, 0.22, 0.14); },
    bad() { tone(330, 0.25, 0, 0.16, 'sawtooth', 220); },
    doorOpen() { burst(900, 0.6, 0.5, 0, 0.12); tone(1568, 0.1, 0, 0.1); tone(1568, 0.1, 0.16, 0.1); burst(300, 1, 1.4, 0.3, 0.1, 'lowpass'); },
    doorClose() { for (let k = 0; k < 6; k++) tone(1976, 0.11, k * 0.24, 0.12, 'square'); burst(300, 1, 1.2, 1.6, 0.12, 'lowpass'); tone(90, 0.25, 2.9, 0.3, 'sine', 50); },
    joint(v) { const g = U.clamp(v / 22, 0.15, 1) * 0.3; burst(170, 2.5, 0.09, 0, g, 'bandpass'); tone(72, 0.1, 0, g * 0.9, 'sine', 48); burst(170, 2.5, 0.09, 0.055 + 1.6 / Math.max(v, 3), g * 0.8, 'bandpass'); },
    pass(dur) { if (!ctx || muted) return; const t = ctx.currentTime, g = V.passG.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(0.75, t + 0.18); g.setValueAtTime(0.75, t + Math.max(0.2, dur)); g.exponentialRampToValueAtTime(0.0008, t + dur + 0.7); },
    star(k) { tone(880 + k * 130, 0.3, 0, 0.14, 'triangle'); },
    say(txt, withGong) {
      if (muted || !speech || !window.speechSynthesis) return;
      try {
        if (withGong) A.gong();
        const u = new SpeechSynthesisUtterance(txt); u.lang = 'de-DE'; u.rate = 1.0; u.pitch = 1; u.volume = 0.95; if (voice) u.voice = voice;
        if (speechSynthesis.pending) speechSynthesis.cancel();
        clearTimeout(sayT); sayT = setTimeout(() => { try { speechSynthesis.speak(u); } catch (e) { /* egal */ } }, withGong ? 1500 : 0);
      } catch (e) { /* Sprachausgabe fehlt – kein Problem */ }
    },
    hush() { quiet(); },
    // st: { v, lever, brk, eb, tunnel 0..1, inside 0..1, rain 0..1, diesel, freight, horn, buzz, pzb, s, joints, on }
    update(st, dt) {
      if (!ctx || !V) return;
      const on = st.on ? 1 : 0, v = st.v, inside = st.inside, k = on * (inside ? 0.75 : 1), tn = 1 + st.tunnel * 0.9;
      const sp = U.clamp(v / 45, 0, 1);
      set(V.rollG.gain, k * Math.pow(sp, 0.8) * 0.34 * tn * (st.freight ? 1.3 : 1)); set(V.rollF.frequency, (inside ? 190 : 260) + v * 11);
      set(V.rumG.gain, k * Math.min(1, v / 14) * 0.5 * tn); set(V.rumF.frequency, 70 + v * 1.6);
      set(V.windG.gain, k * Math.pow(U.clamp(v / 85, 0, 1), 1.9) * (inside ? 0.5 : 0.75)); set(V.windF.frequency, 500 + v * 14);
      const load = st.eb ? 0 : Math.max(st.lever > 0 ? st.lever : 0, Math.min(1, st.brk * 0.7) * (v > 3 ? 0.7 : 0));
      if (st.diesel) {
        const rpm = 0.25 + 0.75 * Math.max(st.lever > 0 ? st.lever : 0, Math.min(0.5, v / 60));
        set(V.dieG.gain, on * (0.2 + 0.3 * rpm) * (inside ? 0.8 : 1), 0.2); set(V.di1.frequency, 30 + rpm * 46, 0.35); set(V.di2.frequency, (30 + rpm * 46) * 1.51, 0.35); set(V.dieF.frequency, 170 + rpm * 260, 0.3);
        set(V.motG.gain, 0);
      } else {
        // Umrichter: die Tonhöhe springt in Stufen, wie bei echten Drehstrom-Antrieben
        const stage = v < 4 ? 0 : v < 9 ? 1 : v < 16 ? 2 : 3, f = [140 + v * 60, 250 + (v - 4) * 44, 330 + (v - 9) * 30, 380 + v * 7][stage];
        set(V.mo1.frequency, f, 0.05); set(V.mo2.frequency, 46 + v * 21, 0.08); set(V.mo3.frequency, f * 2.01, 0.05);
        set(V.motG.gain, on * (0.012 + 0.085 * load) * (inside ? 0.9 : 1) * (v > 0.3 || load > 0 ? 1 : 0), 0.12); set(V.motF.frequency, 900 + load * 1500);
        set(V.dieG.gain, 0);
      }
      const sq = v > 0.2 && v < 7 ? U.clamp(st.brk * 1.2, 0, 1) * U.smooth(7, 3, v) * U.smooth(0.2, 1.2, v) : 0;
      set(V.sqG.gain, on * sq * (st.freight ? 0.07 : 0.028)); set(V.sq1.frequency, 2380 - v * 40);
      const db = (st.brk - lastBrk) / Math.max(dt, 0.001); lastBrk = st.brk;
      set(V.hisG.gain, on * U.clamp(Math.abs(db) * 0.5, 0, 0.16) + (st.eb && v > 0.5 ? 0.1 * on : 0), 0.1);
      set(V.rainG.gain, on * st.rain * (inside ? 0.16 : 0.1) * (1 - st.tunnel));
      if (st.horn !== hornOn) { hornOn = st.horn; const f = st.freight ? 0.62 : st.fast ? 1.12 : 1; set(V.h1.frequency, 370 * f, 0.01); set(V.h2.frequency, 466 * f, 0.01); set(V.h3.frequency, 185 * f, 0.01); set(V.hornG.gain, hornOn && on ? 0.3 : 0, hornOn ? 0.03 : 0.09); }
      if (st.buzz !== buzzOn) { buzzOn = st.buzz; set(V.buzG.gain, buzzOn && on ? 0.1 : 0, 0.02); }
      const pz = st.pzb && Math.floor(ctx.currentTime * 5) % 2 === 0;
      if (pz !== pzbOn) { pzbOn = pz; set(V.pzbG.gain, pz && on ? 0.12 : 0, 0.01); }
      // Schienenstöße
      if (st.joints && on && v > 1) { jointD += v * dt; if (jointD > st.joints) { jointD = 0; A.joint(v); } }
    },
    silence() { if (!ctx || !V) return; for (const k of ['rollG', 'rumG', 'windG', 'motG', 'dieG', 'sqG', 'hisG', 'rainG', 'hornG', 'buzG', 'pzbG', 'passG']) set(V[k].gain, 0, 0.05); hornOn = buzzOn = pzbOn = false; },
  };
  ZS.Audio = A;
})();
