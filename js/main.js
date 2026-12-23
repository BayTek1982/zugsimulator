/* FAHRT FREI – Hauptprogramm: Menü, Fahrt, Kameras, Gegenzüge, Bildschleife */
(function () {
  'use strict';
  const ZS = window.ZS, U = ZS.U, Gf = ZS.Gfx, A = ZS.Audio, H = ZS.Hud, KMH = 3.6, TG = ZS.K.TG;
  const $ = (id) => document.getElementById(id);

  const QUAL = {
    hoch: { pr: 1.6, shadows: true, shadowSize: 4096, shadowR: 110, trees: 1, rain: 1500, post: 2, msaa: 4, pbr: true, tufts: 1, skyOct: 5, view: 1 },
    mittel: { pr: 1.2, shadows: true, shadowSize: 2048, shadowR: 80, trees: 0.7, rain: 900, post: 1, msaa: 4, pbr: true, tufts: 0.5, skyOct: 4, view: 0.85 },
    niedrig: { pr: 1, shadows: false, shadowSize: 1024, shadowR: 60, trees: 0.4, rain: 400, post: 0, msaa: 0, pbr: false, tufts: 0, skyOct: 3, view: 0.6 },
  };
  const MODES = [
    { id: 'schule', name: 'FAHRSCHULE', icon: '🎓', tag: 'LERNEN', desc: 'Schritt für Schritt: anfahren, rollen, bremsen und genau am Bahnsteig halten.' },
    { id: 'regio', name: 'REGIONALBAHN', icon: '🚆', tag: 'FAHRPLAN', desc: 'Alle Halte nach Fahrplan bedienen – pünktlich, genau und sanft.' },
    { id: 'express', name: 'FERNEXPRESS', icon: '🚄', tag: 'FAHRPLAN', desc: 'Nur die großen Bahnhöfe. Hohes Tempo, lange Bremswege.' },
    { id: 'gueter', name: 'GÜTERZUG', icon: '🚂', tag: 'SCHWER', desc: 'Über tausend Tonnen am Haken: vorausschauend fahren, sehr früh bremsen.' },
    { id: 'halt', name: 'PRÄZISIONSHALT', icon: '🎯', tag: 'ÜBUNG', desc: 'Nur das Anhalten üben: Bahnhof für Bahnhof – wie nah kommst du an die H-Tafel?' },
    { id: 'stoerung', name: 'STÖRUNGSDIENST', icon: '⚠️', tag: 'KNIFFLIG', desc: 'Rote Signale, eine Baustelle mit Langsamfahrt und Funksprüche – bleib ruhig.' },
    { id: 'aufholen', name: 'VERSPÄTUNG AUFHOLEN', icon: '⏱️', tag: 'ZEITDRUCK', desc: 'Du fährst zu spät ab. Hol die Minuten wieder rein – ohne Regeln zu brechen.' },
    { id: 'frei', name: 'FREIE FAHRT', icon: '🌄', tag: 'ENTSPANNT', desc: 'Ohne Fahrplan und ohne Zwischenhalt von Anfang bis Ende die Strecke genießen.' },
  ];
  const DIFF = [
    { name: 'EINSTEIGER', afb: true, pzb: false, sifa: false, tol: 12, hints: 2, hornRule: false, strict: false, note: '<b>Einsteiger:</b> Der Tempo-Assistent (AFB) verhindert zu schnelles Fahren und bremst vor roten Signalen. Viele Hinweise, großzügige Halte-Toleranz (12 m).' },
    { name: 'LOKFÜHRER', afb: false, pzb: true, sifa: false, tol: 8, hints: 2, hornRule: true, strict: false, note: '<b>Lokführer:</b> Du regelst das Tempo selbst. Die Zugsicherung PZB ist aktiv: gelbe Signale mit der Leertaste bestätigen. Hinweise helfen beim Bremsen (Toleranz 8 m).' },
    { name: 'PROFI', afb: false, pzb: true, sifa: true, tol: 5, hints: 1, hornRule: true, strict: true, note: '<b>Profi:</b> PZB und Sifa aktiv (alle 30 Sekunden zeigen, dass du wach bist). Kein Brems-Hinweis mehr, strengere Tempo-Überwachung, Toleranz 5 m.' },
    { name: 'MEISTER', afb: false, pzb: true, sifa: true, tol: 3, hints: 0, hornRule: true, strict: true, note: '<b>Meister:</b> Keine Signal-Vorschau, keine Halte-Hilfe: Du schaust selbst auf Signale und Tafeln. Toleranz 3 m.' },
  ];
  const WEATHER = [['clear', 'Sonnig'], ['cloudy', 'Bewölkt'], ['rain', 'Regen'], ['fog', 'Nebel'], ['snow', 'Schnee']];
  const TIMES = [['day', 'Tag'], ['dusk', 'Abend'], ['night', 'Nacht']];
  const CAMS = [['cab', 'Führerstand'], ['chase', 'Außen hinten'], ['side', 'Seitenansicht'], ['front', 'Bugkamera'], ['bird', 'Vogelblick'], ['track', 'Streckenkamera']];
  const ATT = ['chase', 'track', 'side', 'bird', 'track'];
  const label = (list, v) => (list.find((x) => x[0] === v) || list[0])[1];

  const cfg = Object.assign({ mode: 'regio', diff: 1, route: 'lindental', train: 'falke', weather: 'clear', time: 'day', quality: 'auto', sound: true, speech: true, cam: 0 }, U.store.get('cfg', {}));
  // Handy oder Tablet? Dann gleich die Knöpfe auf dem Bildschirm zeigen
  const phone = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  if (!cfg.qv) { cfg.qv = 1; if (cfg.quality === 'hoch') cfg.quality = 'auto'; }      // früher stand überall fest „hoch“
  if (!MODES.some((m) => m.id === cfg.mode)) cfg.mode = 'regio';
  if (!ZS.Routes.DEFS.some((d) => d.id === cfg.route)) cfg.route = 'lindental';
  if (!ZS.Train.TRAINS.some((d) => d.id === cfg.train)) cfg.train = 'falke';
  if (cfg.quality !== 'auto' && !QUAL[cfg.quality]) cfg.quality = 'auto';
  // Grafikstufe: „Automatisch“ beginnt am PC mit hoch, am Handy mit mittel und geht nach ruckelnden Fahrten eine Stufe herunter
  const STEPS = ['niedrig', 'mittel', 'hoch'];
  let autoQ = U.store.get('autoQ', phone ? 'mittel' : 'hoch'); if (!QUAL[autoQ]) autoQ = 'mittel';
  let prScale = 1, slowT = 0, slowN = 0, fpsT = 0, fpsN = 0;
  const qual = () => (cfg.quality === 'auto' ? autoQ : cfg.quality);
  const lowerAuto = () => { const k = STEPS.indexOf(autoQ); if (k > 0) { autoQ = STEPS[k - 1]; U.store.set('autoQ', autoQ); } };
  cfg.diff = U.clamp(cfg.diff | 0, 0, 3); cfg.cam = U.clamp(cfg.cam | 0, 0, CAMS.length - 1);

  let renderer, post, scene, camera, world = null, path = null, worldKey = '', state = 'menu', paused = false;
  let sim = null, train = null, trDef = null, cons = null, mats = [], ai = [], aiT = 20, time = 0, last = 0, camMode = 0, camS = 0, look = 0, lookT = 0, lastFov = 0, lastNear = 0;
  let trackCam = null, attT = 0, attCam = 0, sess = null, school = 0, haltT = 0, lever = 0, hold = 0, detent = false, padLever = false, padHorn = false, touchHorn = false, busy = false, menuT = 0;
  const inp = { lever: 0, horn: false, wach: false, door: false, eb: false, act: false }, keys = {}, padPrev = {};
  const effTrain = () => (cfg.mode === 'gueter' ? 'bison' : cfg.train === 'bison' ? 'falke' : cfg.train);

  // Verständliche Meldung, wenn die Grafik fehlt oder abgestürzt ist
  let lost = false;
  function trouble(title, text) { $('loading').classList.add('hidden'); $('troubleTitle').textContent = title; $('troubleText').textContent = text; $('trouble').classList.remove('hidden'); $('bReload').onclick = () => location.reload(); }
  // Merker am Seitenanfang: während der Fahrt ist der Knopf „‹ Start“ ausgeblendet, in Menü und Pause ist er da
  const uiState = () => { document.documentElement.classList.toggle('fahrt', state === 'result' || (state === 'drive' && !paused)); };
  function touchOn() { if (U.touch) return; U.touch = true; $('app').classList.add('touch'); $('touch').classList.remove('hidden'); }

  // =================== Aufbau ===================
  function init() {
    const canvas = $('gl');
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { console.error(e); trouble('3D-GRAFIK FEHLT', 'Dein Browser kann hier keine 3D-Grafik (WebGL) anzeigen. Bitte Browser und Grafiktreiber aktualisieren, die Hardwarebeschleunigung einschalten oder einen anderen Browser nehmen.'); return; }
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); lost = true; A.silence(); A.hush(); if (cfg.quality === 'auto') lowerAuto();
      trouble('GRAFIK ANGEHALTEN', 'Das Gerät hat die 3D-Grafik beendet, meist weil der Speicher knapp war. Lade das Spiel neu' + (cfg.quality === 'auto' ? ' – es startet dann mit einfacherer Grafik.' : ' und stelle im SETUP eine niedrigere Grafik ein.'));
    });
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    post = ZS.Post.create(renderer);
    U.maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(60, 1, 0.5, 9000); scene.add(camera);
    if (phone) touchOn();
    H.init(); A.setMuted(!cfg.sound); A.setSpeech(cfg.speech); H.sound(cfg.sound);
    buildMenu(); resize(); window.addEventListener('resize', resize); bindInput();
    buildWorld(null); setupAttract();
    $('loading').classList.add('hidden');
    last = performance.now(); requestAnimationFrame(frame);
  }
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUAL[qual()].pr) * (cfg.quality === 'auto' ? prScale : 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // im Menü rückt das Bild nach rechts, damit der Zug neben der Auswahl zu sehen ist
    if (state === 'menu' && w > 900) camera.setViewOffset(w, h, -Math.min(580, w) / 2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    post.setSize();
  }
  const wKey = (tsr) => [cfg.route, cfg.time, cfg.weather, qual(), tsr ? JSON.stringify(tsr) : ''].join('|');
  function clearTrains() {
    if (train) { scene.remove(train.group); train.dispose(); train = null; }
    for (const a of ai) { scene.remove(a.tn.group); a.tn.dispose(); }
    ai = []; aiT = 14 + Math.random() * 20; trackCam = null;
  }
  function buildWorld(tsr) {
    const q = QUAL[qual()];
    clearTrains();
    if (world) { scene.remove(world.group); world.dispose(); world = null; }
    path = ZS.Routes.get(cfg.route); path.setLimits(tsr || null);
    renderer.shadowMap.enabled = q.shadows;
    post.configure(q.post, q.msaa, false);
    Gf.pbr = !!q.pbr; Gf.hdr = post.on; Gf.liveOn = false;
    world = ZS.World.create(path, { time: cfg.time, weather: cfg.weather }, renderer, q);
    for (const k in world.pal.look) { if (k === 'tint') post.look.tint.fromArray(world.pal.look.tint); else post.look[k] = world.pal.look[k]; }
    scene.add(world.group); scene.fog = world.fog; scene.environment = world.envRT ? world.envRT.texture : null;
    ZS.Train.setEnv(world.pal.em, post.on ? 1 : 0);
    Gf.u.uWet.value = cfg.weather === 'rain' ? 0.85 : 0;
    worldKey = wKey(tsr);
    resize();
  }
  function makeTrain(def) {
    trDef = def; cons = ZS.Train.consist(def, path);
    train = ZS.Train.build(def, cons, { player: true }); scene.add(train.group);
    mats = []; noteMats(train.group);
  }
  // Zug-Materialien merken: im Tunnel spiegeln sie keinen Himmel
  function noteMats(root) {
    root.traverse((o) => { const m = o.material; if (m && m.envMapIntensity != null && !mats.some((x) => x[0] === m)) { if (m.userData.env0 == null) m.userData.env0 = m.envMapIntensity; mats.push([m, m.userData.env0]); } });
  }

  // =================== Menü-Hintergrund: ein Zug fährt von selbst ===================
  function setupAttract() {
    clearTrains();
    const def = ZS.Train.get(effTrain()), all = path.stations.map((s) => s.idx);
    makeTrain(def);
    sim = ZS.Sim.create({ path, tr: def, cons, stops: def.freight ? [0, all.length - 1] : all, sched: false, pzb: false, sifa: false, afb: false, tol: 10, clock0: 9 * 3600, wetK: 1, auto: true, fast: false });
    attT = 0; attCam = 0; lever = 0;
    $('liveName').textContent = def.name; $('liveTag').textContent = path.def.name + ' · ' + def.kind;
    placeAll(0); world.update(camS, camera, 0, time, true);
  }

  // =================== Fahrt starten ===================
  function veil(text, fn) {
    if (busy) return; busy = true;
    const f = $('fade'); f.textContent = text; f.classList.add('on');
    setTimeout(() => { try { fn(); } catch (e) { fail(e); } setTimeout(() => { f.classList.remove('on'); busy = false; }, 150); }, 400);
  }
  function startDrive() {
    A.resume(); prScale = 1; slowT = slowN = fpsT = fpsN = 0;
    veil('Strecke wird aufgebaut …', () => {
      const mode = cfg.mode, D = mode === 'schule' ? Object.assign({}, DIFF[0]) : DIFF[cfg.diff];
      const r = ZS.Routes.get(cfg.route), n = r.stations.length, all = r.stations.map((s) => s.idx), exp = r.stations.filter((s) => s.exp).map((s) => s.idx);
      const def = ZS.Train.get(effTrain());
      let stops = all, sched = true, late = 0, holds = [], tsr = null, slack = 1.2, title = 'FAHRPLAN';
      if (mode === 'schule') { stops = all.slice(0, 3); sched = false; title = 'FAHRSCHULE'; }
      else if (mode === 'express') { stops = exp; title = 'FERNEXPRESS'; }
      else if (mode === 'gueter') { const mid = exp[Math.floor(exp.length / 2)]; stops = mid > 0 && mid < n - 1 ? [0, mid, n - 1] : [0, n - 1]; slack = 1.3; title = 'GÜTERZUG'; }
      else if (mode === 'halt') { sched = false; title = 'PRÄZISIONSHALT'; }
      else if (mode === 'frei') { stops = [0, n - 1]; sched = false; title = 'FREIE FAHRT'; }
      else if (mode === 'aufholen') { late = Math.round(U.clamp(r.len / 90, 120, 300) / 10) * 10; slack = 1.34; title = 'VERSPÄTUNG'; }
      else if (mode === 'stoerung') {
        const bl = r.signals.filter((g) => !g.exit && g.s > 1200 && g.s < r.len - 2000), pick = [];
        if (bl.length) pick.push(bl[Math.floor(bl.length * 0.25)]); if (bl.length > 2) pick.push(bl[Math.floor(bl.length * 0.8)]);
        holds = pick.map((g, k) => ({ sig: g.idx, dur: k ? 12 : 18, why: k ? 'der Zug vor Ihnen hat den Abschnitt noch nicht geräumt' : 'ein Gegenzug kreuzt Ihren Fahrweg' }));
        const free = (s) => !r.inTunnel(s - 150) && !r.inTunnel(s + 700) && !r.inBridge(s) && !r.inBridge(s + 500) && r.stations.every((st) => Math.abs(st.h - s - 250) > 900) && pick.every((g) => Math.abs(g.s - s - 250) > 500);
        let s0 = Math.round((r.len * 0.52) / 100) * 100; for (let k = 0; k < 60 && !free(s0); k++) s0 += 100;
        if (s0 + 600 < r.len - 1500) tsr = [[s0, s0 + 500, 40]];
        slack = 1.3; title = 'STÖRUNGSDIENST';
      }
      if (worldKey !== wKey(tsr)) buildWorld(tsr); else { clearTrains(); path.setLimits(tsr); }
      makeTrain(def);
      const base = { day: 9 * 3600 + 12 * 60, dusk: 18 * 3600 + 34 * 60, night: 22 * 3600 + 6 * 60 }[cfg.time];
      const wetK = cfg.weather === 'rain' ? 0.85 : cfg.weather === 'snow' ? 0.76 : 1;
      sim = ZS.Sim.create({ path, tr: def, cons, stops, sched, pzb: D.pzb, sifa: D.sifa, afb: D.afb, tol: D.tol, slack, clock0: base, late, holds, wetK, strict: D.strict, hornRule: D.hornRule });
      sess = { mode, D, def, sched, title, hints: D.hints, tol: D.tol, pass: !def.freight, last: path.stations[stops[stops.length - 1]].name, first: path.stations[stops[0]].name };
      state = 'drive'; paused = false; lever = 0; hold = 0; detent = false; school = 0; haltT = 0; look = lookT = 0; time = 0;
      camMode = cfg.cam; trackCam = null; uiState();
      $('app').classList.remove('menu'); $('menu').classList.add('hidden'); $('results').classList.add('hidden'); $('pause').classList.add('hidden');
      H.begin(sim, { tr: def, path, hints: D.hints, sched, title, tol: D.tol });
      if (mode === 'halt') nextHaltRound(true);
      resize(); placeAll(0); world.update(camS, camera, 0, time, true);
      H.cam(CAMS[camMode][1]);
      // Begrüßung über Funk
      const dep = ZS.Sim.hms(sim.P[0].dep), p = sess.pass;
      const hello = { day: 'Guten Morgen', dusk: 'Guten Abend', night: 'Guten Abend' }[cfg.time];
      const txt = mode === 'schule' ? hello + '! Hier ist dein Fahrlehrer. Keine Sorge – ich sage dir jeden Schritt an.'
        : mode === 'halt' ? 'Übung Präzisionshalt: Bremsen Sie rechtzeitig und halten Sie mit der Zugspitze an der H-Tafel. Danach die Türen öffnen.'
        : mode === 'frei' ? hello + '! Freie Fahrt bis ' + sess.last + '. ' + (p ? 'Türen schließen, dann geht es los.' : 'Sie dürfen abfahren.')
        : mode === 'stoerung' ? hello + '. Heute ist einiges los: Rechnen Sie mit Halt zeigenden Signalen' + (tsr ? ' und einer Baustelle mit 40 km/h bei Kilometer ' + (tsr[0][0] / 1000).toFixed(1).replace('.', ',') : '') + '.'
        : mode === 'aufholen' ? null
        : hello + '! ' + (p ? 'Ihr Zug nach ' + sess.last + ' fährt um ' + dep + ' ab. Rechtzeitig die Türen schließen.' : 'Güterzug nach ' + sess.last + ', Abfahrt ' + dep + '. Denken Sie an den langen Bremsweg.');
      if (txt) { H.radio(txt, mode === 'schule' ? 'FAHRLEHRER' : undefined); A.radio(); }
      sim.ev.forEach((e) => { if (e.t === 'radio') { H.radio(e.txt); A.radio(); } }); sim.ev.length = 0;
    });
  }
  function nextHaltRound(first) {
    const k = sim.stopIdx + (sim.roundMissed ? 0 : 1), nx = sim.P[k]; if (!nx) return;
    const vl = Math.min(path.limitAt(nx.st.h - 700), trDef.vmax, 100) / KMH * 0.92, back = (vl * vl) / (2 * 0.42 * trDef.brake) + 380;
    sim.nextRound(back, vl); lever = 0; trackCam = null;
    H.big('ÜBUNG ' + k + ' VON ' + (sim.P.length - 1), nx.st.name, 'Halte an der H-Tafel – Toleranz ' + sess.tol + ' m', 6);
    if (!first) { placeAll(0); world.update(camS, camera, 0, time, true); }
  }
  function toMenu() {
    A.hush(); A.silence();
    veil('', () => {
      state = 'menu'; paused = false; sess = null; uiState();
      $('app').classList.add('menu'); $('menu').classList.remove('hidden'); $('results').classList.add('hidden'); $('pause').classList.add('hidden');
      if (worldKey !== wKey(null)) buildWorld(null); else path.setLimits(null);
      setupAttract(); resize(); refresh();
    });
  }
  function togglePause(force) {
    if (state !== 'drive') return;
    paused = force != null ? force : !paused; uiState();
    $('pause').classList.toggle('hidden', !paused);
    if (paused) { A.silence(); A.hush(); $('pauseSub').textContent = MODES.find((m) => m.id === sess.mode).name + ' · ' + path.def.name + ' · ' + trDef.name + ' · ' + sess.D.name; }
  }

  // =================== Ereignisse aus der Fahrt ===================
  function handleEvents() {
    for (const e of sim.ev) {
      switch (e.t) {
        case 'radio': H.radio(e.txt); A.radio(); break;
        case 'say': H.radio(e.txt, 'DURCHSAGE IM ZUG'); A.say(e.txt, true); break;
        case 'msg': H.banner(e.txt, 'dark', 3.2); A.click(); break;
        case 'warn': H.banner(e.txt, 'yel', 3.5); A.warn(); break;
        case 'zb': A.alarm(); lever = 0; if (e.why !== 'Hand') H.radio(e.txt + '. Nach dem Stillstand mit der Leertaste lösen.', 'ZUGSICHERUNG', true); break;
        case 'pzb': H.banner('GELBES SIGNAL · WACHSAM DRÜCKEN (LEERTASTE)', 'yel', 4.5); break;
        case 'pzbAck': H.banner('Wachsam bestätigt – Halt erwarten', 'dark', 2); A.click(); break;
        case 'sifa': H.banner('SIFA · LEERTASTE DRÜCKEN', 'yel', 2.6); break;
        case 'door': if (e.st === 'oeffnet') A.doorOpen(); else if (e.st === 'schliesst') A.doorClose(); else if (e.st === 'auf' && sess.mode === 'halt') haltT = 2.4; break;
        case 'ready': H.banner('ABFAHRBEREIT · TÜREN SCHLIESSEN (T)', 'grn', 3.5); break;
        case 'arrive': {
          const m = Math.abs(e.err), good = m <= sess.tol, ps = sim.P[sim.stopIdx], dl = ps && sess.sched ? ps.actArr - ps.arr : null;
          const pos = m.toFixed(1).replace('.', ',') + ' m ' + (e.err < 0 ? 'vor' : 'hinter') + ' der H-Tafel';
          const tm = dl == null ? '' : ' · ' + (dl > 30 ? Math.round(dl) + ' s zu spät' : dl < -60 ? 'zu früh' : 'pünktlich');
          H.arrived(); H.big(good ? (m < 1 ? 'PUNKTLANDUNG' : 'GUTER HALT') : 'HALT', e.name, pos + tm, 6);
          if (good) A.ok(); else A.bad();
          break;
        }
        case 'missed': if (sess.mode === 'halt' && !e.final) { H.big('VORBEIGEFAHREN', e.name, 'Weiter geht es mit dem nächsten Bahnhof', 3); A.bad(); haltT = 2.2; } break;
        case 'done': finishDrive(); break;
      }
    }
    sim.ev.length = 0;
  }

  // Hinweise des Fahrlehrers (Fahrschule) und kurze Tipps (Einsteiger, Lokführer)
  const SCHOOL = [
    { t: 'Willkommen in der Fahrschule! Du fährst von <b>{a}</b> über <b>{b}</b> nach <b>{c}</b>. Zuerst die Türen schließen: <kbd>T</kbd>', ok: (S) => S.doors !== 'auf' },
    { t: 'Die Türen schließen sich … gleich meldet der Fahrdienstleiter „Ausfahrt frei“.', ok: (S) => S.doors === 'zu' && S.P[0].cleared },
    { t: 'Ausfahrt frei! Halte <kbd>W</kbd> gedrückt: Der Fahrhebel geht nach vorn und der Zug fährt an.', m: 'Ausfahrt frei! Schiebe den Fahrhebel rechts nach oben auf <b>FAHREN</b> – der Zug fährt an.', ok: (S) => S.v > 4 },
    { t: 'Sehr gut! Das <b>rote Dreieck</b> am Rand des Tachos zeigt das erlaubte Tempo. Beschleunige weiter – der Tempo-Assistent (AFB) passt auf, dass du nicht zu schnell wirst.', ok: (S) => S.v * KMH > S.lim * 0.82 || S.P[1].st.h - S.s < 1500 },
    { t: 'Jetzt rollen lassen: <kbd>X</kbd> stellt den Hebel in die Mitte. Ein Zug rollt sehr weit – das spart Kraft.', m: 'Jetzt rollen lassen: Stelle den Fahrhebel in die Mitte, er rastet dort ein. Ein Zug rollt sehr weit – das spart Kraft.', ok: (S) => Math.abs(S.lever) < 0.03 || S.P[1].st.h - S.s < 1100 },
    { t: 'Rechts neben dem Tacho siehst du, was kommt: Signal, Tempo und der nächste Halt <b>{b}</b>. Fahre weiter, bis es noch etwa 800 m sind.', ok: (S) => S.P[1].st.h - S.s < 850 },
    { t: 'Jetzt bremsen: Halte <kbd>S</kbd>, bis der Hebel im orangen Bereich steht. Züge brauchen lange Bremswege!', m: 'Jetzt bremsen: Ziehe den Fahrhebel nach unten in den roten Bereich. Züge brauchen lange Bremswege!', ok: (S) => S.brk > 0.15 || S.P[1].st.h - S.s < 260 },
    { t: 'Ziele auf die <b>H-Tafel</b> am Ende des Bahnsteigs – die Halte-Hilfe zeigt die Meter. Kurz vor dem Stillstand die Bremse etwas lösen (<kbd>W</kbd>), dann hält der Zug sanft.', m: 'Ziele auf die <b>H-Tafel</b> am Ende des Bahnsteigs – die Halte-Hilfe zeigt die Meter. Kurz vor dem Stillstand den Hebel etwas nach oben schieben, dann hält der Zug sanft.', ok: (S) => S.stopIdx > 1 || (S.atStop && S.stopIdx === 1) },
    { t: 'Angehalten! Jetzt die Türen öffnen: <kbd>T</kbd>', ok: (S) => S.doors === 'auf' || S.stopIdx > 1 },
    { t: 'Die Fahrgäste steigen aus und ein. Wenn „Abfahrbereit“ erscheint, schließt <kbd>T</kbd> die Türen – dann wieder <kbd>W</kbd>.', m: 'Die Fahrgäste steigen aus und ein. Wenn „Abfahrbereit“ erscheint, tippe auf <kbd>TÜREN</kbd> und schiebe dann den Hebel wieder nach oben.', ok: (S) => S.stopIdx > 1 },
    { t: 'Nun allein bis <b>{c}</b>: anfahren, rollen, rechtzeitig bremsen, an der H-Tafel halten und die Türen öffnen. Viel Erfolg!', ok: (S) => S.done },
  ];
  function coach() {
    const S = sim, ps = S.stop();
    if (S.eb && !S.ebMan) return S.v > 0.1 ? 'Zwangsbremsung! Der Zug hält jetzt von selbst an.' : 'Zwangsbremsung lösen: <kbd>Leertaste</kbd>';
    if (S.pzb.ack) return 'Gelbes Signal: jetzt <kbd>Leertaste</kbd> (Wachsam) drücken!';
    if (sess.mode === 'schule') {
      while (school < SCHOOL.length - 1 && SCHOOL[school].ok(S)) school++;
      const P = S.P;
      return ((U.touch && SCHOOL[school].m) || SCHOOL[school].t).replace('{a}', P[0].st.name).replace('{b}', P[1].st.name).replace('{c}', P[2].st.name);
    }
    if (sess.hints < 2 || !ps) return null;
    if (S.atStop) {
      const final = ps === S.P[S.P.length - 1];
      if (sess.pass && S.doors === 'zu' && !ps.opened) return 'Am Bahnsteig: <kbd>T</kbd> öffnet die Türen.';
      if (S.doors === 'auf' && S.ready) return 'Abfahrbereit: <kbd>T</kbd> schließt die Türen.';
      if (S.doors === 'auf' && S.waiting) return 'Warten auf die Abfahrtszeit – die Uhr läuft schneller.';
      if (!final && S.doors === 'zu' && ps.cleared && S.v < 0.3 && S.lever <= 0.02) return 'Ausfahrt frei: Fahrhebel nach vorn mit <kbd>W</kbd>.';
      return null;
    }
    if (S.sifaStage >= 1) return 'Sifa: kurz die <kbd>Leertaste</kbd> drücken.';
    const x = path.cross[S.xIdx]; if (sess.D.hornRule && x != null && x - S.s < 380 && x - S.s > 0 && !S.honked) return 'P-Tafel: vor dem Bahnübergang pfeifen mit <kbd>H</kbd>.';
    return null;
  }

  // =================== Ergebnis ===================
  // Bestwert je Modus, Strecke, Stufe und Zug (in der Fahrschule spielt die Stufe keine Rolle)
  const bestKey = (train) => ['best', cfg.mode, cfg.route, cfg.mode === 'schule' ? 'x' : cfg.diff, train].join('.');
  function getBest() {
    const t = effTrain(), v = U.store.get(bestKey(t), 0); if (v || (t !== 'falke' && t !== 'bison')) return v;
    return U.store.get(['best', cfg.mode, cfg.route, cfg.diff].join('.'), 0);      // alte Bestwerte ohne Zug zählen für den Standardzug
  }
  function finishDrive() {
    const R = sim.result, mode = sess.mode; state = 'result'; uiState(); A.silence(); A.hush();
    const key = bestKey(effTrain()), best = getBest(), rec = !R.fail && R.total > best;
    if (rec) U.store.set(key, R.total);
    $('resTitle').innerHTML = R.fail ? 'FAHRT <span>BEENDET</span>' : R.missed ? (mode === 'schule' ? 'FAHRSCHULE <span>WIEDERHOLEN</span>' : mode === 'halt' ? 'ÜBUNG <span>BEENDET</span>' : R.lastMissed ? 'ZIEL <span>VERPASST</span>' : 'ZIEL <span>MIT LÜCKEN ERREICHT</span>')
      : mode === 'schule' ? 'FAHRSCHULE <span>BESTANDEN</span>' : mode === 'halt' ? 'ÜBUNG <span>GESCHAFFT</span>' : 'ZIEL <span>ERREICHT</span>';
    let st = ''; for (let k = 0; k < 5; k++) st += k < R.stars ? '★' : '<s>★</s>';
    $('stars').innerHTML = st + '<b>' + R.total + ' / 1000</b>';
    const tSec = Math.round(R.time), mins = Math.floor(tSec / 60), secs = tSec % 60;
    $('resLead').textContent = (R.fail ? R.fail + ' ' : '') + MODES.find((m) => m.id === mode).name + ' · ' + path.def.name + ' · ' + trDef.name + ' · ' + sess.D.name + ' · ' + (R.dist / 1000).toFixed(1).replace('.', ',') + ' km in ' + mins + ':' + (secs < 10 ? '0' : '') + secs + ' min' + (R.missed ? ' · ' + R.missed + (R.missed === 1 ? ' Halt' : ' Halte') + ' ausgelassen' : '') + (rec ? ' · NEUER BESTWERT!' : best ? ' · Bestwert ' + best : '');
    let t = '<table class="res"><tr><th>HALT</th>' + (sess.sched ? '<th class="r">SOLL</th><th class="r">IST</th><th class="r">ZEIT</th>' : '') + '<th class="r">HALTEPUNKT</th></tr>';
    for (const s of R.stops) {
      t += '<tr><td>' + U.esc(s.name) + '</td>';
      if (sess.sched) {
        const d = s.delay, c = d == null || s.missed ? 'b' : d <= 30 ? 'g' : d <= 100 ? 'y' : 'b';
        t += '<td class="r">' + ZS.Sim.hms(s.arr) + '</td><td class="r">' + (s.act != null ? ZS.Sim.hms(s.act) : '–') + '</td><td class="r ' + c + '">' + (d == null ? '–' : d <= 30 && d >= -60 ? 'pünktlich' : d < -60 ? 'zu früh' : '+' + Math.round(d) + ' s') + '</td>';
      }
      const m = s.err == null ? null : Math.abs(s.err), c2 = s.missed || m == null ? 'b' : m <= sess.tol ? 'g' : m <= sess.tol * 2 ? 'y' : 'b';
      t += '<td class="r ' + c2 + '">' + (s.missed ? 'ausgelassen' : m == null ? 'nicht erreicht' : m.toFixed(1).replace('.', ',') + ' m ' + (s.err < 0 ? 'davor' : 'dahinter')) + '</td></tr>';
    }
    t += '</table>';
    let p = '';
    for (const q of R.parts) p += '<div class="part"><span>' + q[0] + '<b>' + Math.round(q[1]) + ' / ' + q[2] + '</b></span><s><q style="width:' + ((q[1] / q[2]) * 100).toFixed(0) + '%"></q></s></div>';
    let pl = '';
    for (const kind of ['safe', 'comf']) for (const k in R.pen[kind]) { const o = R.pen[kind][k]; pl += '<li><span>' + U.esc(k) + (o.n > 1 ? ' ×' + o.n : '') + '</span><b>−' + Math.round(o.pts) + '</b></li>'; }
    $('resGrid').innerHTML = '<div>' + t + '</div><div>' + p + (pl ? '<ul class="pens">' + pl + '</ul>' : '<p class="note">Keine Abzüge – tadellose Fahrt!</p>') + '</div>';
    // Tipp: woran es am meisten lag
    let worst = null; for (const q of R.parts) if (!worst || q[1] / q[2] < worst[1] / worst[2]) worst = q;
    const tips = { 'Pünktlichkeit': 'Zügig bis ans erlaubte Tempo beschleunigen und später, dafür kräftiger bremsen – so holst du Zeit, ohne zu schnell zu fahren.', 'Haltegenauigkeit': 'Früh anbremsen und die letzten 50 Meter mit wenig Bremse „heranrollen“. Die Halte-Hilfe zeigt die Meter bis zur H-Tafel.',
      'Sicherheit': 'Gelbe Signale sofort mit der Leertaste bestätigen und abbremsen. Die roten Tempo-Tafeln gelten ab der Tafel – vorher bremsen!', 'Fahrkomfort': 'Sanft bremsen: früh beginnen und kurz vor dem Stillstand die Bremse etwas lösen, dann ruckt der Zug nicht.' };
    const tip = $('resTip'); tip.classList.toggle('hidden', !worst || worst[1] / worst[2] > 0.93);
    if (worst) tip.innerHTML = '<b>Tipp:</b> ' + U.keys(tips[worst[0]]);
    $('results').classList.remove('hidden');
    for (let k = 0; k < R.stars; k++) setTimeout(() => A.star(k), 350 + k * 260);
  }

  // =================== Eingaben ===================
  function nextCam() { if (state !== 'drive') return; camMode = (camMode + 1) % CAMS.length; cfg.cam = camMode; U.store.set('cfg', cfg); trackCam = null; H.cam(CAMS[camMode][1]); A.click(); }
  function toggleSound() { cfg.sound = !cfg.sound; A.setMuted(!cfg.sound); H.sound(cfg.sound); U.store.set('cfg', cfg); refresh(); }
  // ----- Gamepad: einmal je Bild lesen; padE = gerade eben gedrückte Tasten -----
  let gp = null; const padE = {};
  const pb = (i) => (gp && gp.buttons[i] ? gp.buttons[i].value : 0);
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; gp = null;
    for (const g of pads) if (g && g.connected) { gp = g; break; }
    for (let i = 0; i < 16; i++) { const on = pb(i) > 0.5; padE[i] = on && !padPrev[i]; padPrev[i] = on; }
  }
  // Menü, Pause und Ergebnis mit dem Gamepad: Steuerkreuz wählt, A drückt, B geht zurück, Start fährt los oder weiter, LB/RB wechselt den Reiter
  let padSel = null;
  const padMark = (b) => { if (padSel) padSel.classList.remove('padsel'); padSel = b; if (b) { b.classList.add('padsel'); b.scrollIntoView({ block: 'nearest' }); } };
  function padMenu() {
    if (!gp || busy) return;
    const box = state === 'menu' ? $('menu') : state === 'result' ? $('results') : $('pause'), main = state === 'menu' ? $('bStart') : state === 'result' ? $('bAgain') : $('bResume');
    const list = [...box.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent);
    if (padSel && !list.includes(padSel)) padMark(null);
    if (padE[9]) { padMark(null); main.click(); return; }
    if (padE[1]) { padMark(null); if (state === 'result') toMenu(); else if (state === 'drive') togglePause(false); return; }
    if (state === 'menu' && (padE[4] || padE[5])) { const tb = [...$('tabs').children], k = tb.findIndex((b) => b.classList.contains('sel')); padMark(null); tb[U.mod(k + (padE[5] ? 1 : -1), tb.length)].click(); return; }
    if (padE[0]) { (padSel || main).click(); return; }
    const dx = (padE[15] ? 1 : 0) - (padE[14] ? 1 : 0), dy = (padE[13] ? 1 : 0) - (padE[12] ? 1 : 0); if (!dx && !dy) return;
    if (!padSel) { padMark(list.find((b) => b.classList.contains('sel') && b.classList.contains('card')) || main); return; }
    const r = padSel.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bd = 1e9;
    for (const b of list) {
      if (b === padSel) continue; const q = b.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, along = dx * x + dy * y, side = Math.abs(dx ? y : x);
      if (along > 4 && side < along * 1.3 + 12 && along + side * 2.5 < bd) { bd = along + side * 2.5; best = b; }
    }
    if (best) padMark(best);
  }
  let kbNav = false;      // wurde mit der Tab-Taste ein Knopf ausgewählt?
  // Enter: ein mit Tab gewählter Knopf wird normal ausgelöst, sonst startet die Fahrt
  function enterStart(e) { const el = document.activeElement; if (kbNav && el && /^(BUTTON|A)$/.test(el.tagName)) return; e.preventDefault(); startDrive(); }
  function bindInput() {
    window.addEventListener('pointerdown', () => { kbNav = false; padMark(null); }, true);
    $('topBtns').addEventListener('click', () => { if (document.activeElement) document.activeElement.blur(); });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { if (state === 'drive' && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); return; }
      keys[e.code] = true; A.resume(); if (e.code === 'Tab') kbNav = true;
      if (state === 'menu') { if (e.code === 'Enter') enterStart(e); return; }
      if (state === 'result') { if (e.code === 'Enter') enterStart(e); else if (e.code === 'Escape') toMenu(); return; }
      if (/^Arrow/.test(e.code) || (e.code === 'Space' && !paused)) e.preventDefault();
      switch (e.code) {
        case 'Escape': case 'KeyP': togglePause(); break;
        case 'KeyC': nextCam(); break;
        case 'KeyM': toggleSound(); break;
      }
      if (paused) return;
      switch (e.code) {
        case 'Space': inp.wach = true; inp.act = true; break;
        case 'KeyT': inp.door = true; inp.act = true; break;
        case 'KeyQ': inp.eb = true; break;
        case 'KeyX': lever = 0; detent = true; inp.act = true; break;
        case 'KeyH': inp.act = true; break;
      }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'drive') togglePause(true); });
    $('gl').addEventListener('wheel', (e) => { if (state === 'drive' && !paused) { lever = U.clamp(lever - Math.sign(e.deltaY) * 0.08, -1, 1); if (Math.abs(lever) < 0.04) lever = 0; inp.act = true; } }, { passive: true });
    $('bCam').onclick = nextCam; $('bSound').onclick = toggleSound; $('bPause').onclick = () => togglePause();
    $('bResume').onclick = () => togglePause(false); $('bRestart').onclick = () => { $('pause').classList.add('hidden'); startDrive(); }; $('bQuit').onclick = toMenu;
    $('bAgain').onclick = startDrive; $('bMenu').onclick = toMenu; $('bStart').onclick = startDrive;
    // Tasten und Fahrhebel auf dem Bildschirm
    window.addEventListener('touchstart', touchOn, { passive: true });
    const press = (id, down, up) => {
      const b = $(id);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); A.resume(); down(); });
      const off = () => { b.classList.remove('on'); if (up) up(); };
      b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    };
    press('tWach', () => { inp.wach = true; inp.act = true; }); press('tDoor', () => { inp.door = true; inp.act = true; }); press('tEb', () => { inp.eb = true; });
    press('tHorn', () => { touchHorn = true; inp.act = true; }, () => { touchHorn = false; });
    const tl = $('tLever'), setL = (e) => { const r = tl.getBoundingClientRect(); let x = 1 - 2 * U.clamp((e.clientY - r.top) / r.height, 0, 1); if (Math.abs(x) < 0.1) x = 0; else x = Math.sign(x) * (Math.abs(x) - 0.1) / 0.9; lever = x; inp.act = true; };
    let drag = false;
    tl.addEventListener('pointerdown', (e) => { e.preventDefault(); drag = true; tl.setPointerCapture(e.pointerId); A.resume(); setL(e); });
    tl.addEventListener('pointermove', (e) => { if (drag) setL(e); });
    tl.addEventListener('pointerup', () => { drag = false; }); tl.addEventListener('pointercancel', () => { drag = false; });
  }
  function readInput(dt) {
    // Fahrhebel: W/S bewegen ihn, in der Mitte rastet er ein
    const dir = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    if (!dir) { hold = 0; detent = false; }
    else if (!detent) {
      hold += dt; const prev = lever;
      lever = U.clamp(lever + dir * (0.5 + Math.min(1, hold) * 0.7) * dt, -1, 1);
      if ((prev > 0 && lever <= 0) || (prev < 0 && lever >= 0)) { lever = 0; detent = true; }
      inp.act = true;
    }
    lookT = ((keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0)) * 1.15;
    // Gamepad
    if (gp) {
      const rt = pb(7), lt = pb(6), use = rt > 0.05 || lt > 0.05;
      if (use || padLever) { lever = U.clamp(rt - lt, -1, 1); if (use) inp.act = true; } padLever = use;
      if (padE[0]) { inp.wach = true; inp.act = true; } if (padE[2]) { inp.door = true; inp.act = true; } if (padE[1]) inp.eb = true;
      padHorn = pb(3) > 0.5; if (padE[9]) togglePause(); if (padE[5]) nextCam();
      if (Math.abs(gp.axes[2] || 0) > 0.25) lookT = -gp.axes[2] * 1.15;
    } else padHorn = false;
    if (sim.eb) lever = Math.min(lever, 0);
    inp.lever = lever; inp.horn = !!(keys.KeyH || touchHorn || padHorn);
    const tk = $('tKnob'); if (tk) tk.style.top = (50 - lever * 44).toFixed(1) + '%';
  }

  // =================== Gegenzüge ===================
  function updateAI(dt) {
    aiT -= dt;
    if (aiT <= 0 && ai.length < 2 && sim.s < path.len - 2500) {
      aiT = 45 + Math.random() * 75;
      const pool = ZS.Train.TRAINS.filter((t) => !(t.vmax > 200 && path.def.vmax < 150) && !(t.freight && path.def.vmax > 200)), d = pool[(Math.random() * pool.length) | 0];
      const c = ZS.Train.consist(d, path), tn = ZS.Train.build(d, c, {}); scene.add(tn.group); noteMats(tn.group);
      ai.push({ tn, len: c.len, s: Math.min(path.len - 40, sim.s + world.ahead + 500 + Math.random() * 500), v: 0, vmax: Math.min(d.vmax, path.def.vmax) * (0.78 + Math.random() * 0.18), passed: false });
    }
    for (let k = ai.length - 1; k >= 0; k--) {
      const a = ai[k];
      a.v = U.damp(a.v || 20, Math.min(a.vmax, path.limitAt(a.s) * 0.95) / KMH, 0.4, dt); a.s -= a.v * dt;
      a.tn.place(path, a.s, TG, -1);
      a.tn.group.visible = a.s - camS < world.ahead + 400 && camS - (a.s + a.len) < 900;
      if (!a.passed && a.s < sim.s + 8) { a.passed = true; if (state === 'drive' && !paused) A.pass(U.clamp(a.len / (a.v + sim.v + 1), 0.4, 6)); }
      if (a.s + a.len < sim.s - 1000 || a.s < 20) { scene.remove(a.tn.group); a.tn.dispose(); ai.splice(k, 1); }
    }
  }

  // =================== Kameras ===================
  const cp = { x: 0, y: 0, z: 0, h: 0 }, cq = { x: 0, y: 0, z: 0, h: 0 }, V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3();
  // Punkt neben dem Gleis (lat = Abstand nach links, hgt = Höhe über der Schiene); bleibt über dem Boden und im Tunnel in der Röhre
  function camPoint(s, lat, hgt, out) {
    s = U.clamp(s, 2, path.len - 2);
    if (path.inTunnel(s) || path.inTunnel(s + 30) || path.inTunnel(s - 30)) { lat = U.clamp(lat, -2.9, 7.4); hgt = Math.min(hgt, 4.5); }
    path.pos(s, lat, cp);
    let y = cp.y + hgt;
    if (lat < ZS.K.FR - 0.3 || lat > ZS.K.FL + 0.3) { world.groundAt(s, lat, cq); y = Math.max(y, cq.y + 1.7); }
    return out.set(cp.x, y, cp.z);
  }
  // Wie nah ist die Stelle an einer Bahnhofshalle (hall) bzw. einem Empfangsgebäude (haus)? 0 … 1
  const nearSt = { hall: 0, haus: 0, steig: 0 };
  function stationAt(s) {
    nearSt.hall = nearSt.haus = nearSt.steig = 0;
    for (const st of path.stations) {
      const d = Math.abs(s - st.c); if (d > 400) continue;
      nearSt.haus = Math.max(nearSt.haus, U.smooth((st.big ? 90 : 22) + 30, (st.big ? 90 : 22) + 4, d)); if (st.big) nearSt.hall = Math.max(nearSt.hall, U.smooth(118, 90, d));
      nearSt.steig = Math.max(nearSt.steig, d < st.len / 2 + 25 ? 1 : 0);
    }
    return nearSt;
  }
  const aim = (s, lat, hgt, out) => { path.pos(U.clamp(s, 0, path.len), lat, cp); return out.set(cp.x, cp.y + hgt, cp.z); };
  function updateCamera(dt) {
    const s = sim.s, v = sim.v, id = state === 'menu' ? ATT[attCam] : CAMS[camMode][0], cab = train.cab;
    let fov = 58, near = 0.5;
    cab.group.visible = id === 'cab';
    camera.up.set(0, 1, 0);
    if (id === 'cab') {
      const car = train.cars[0].obj; car.updateMatrixWorld(true);
      look = U.damp(look, lookT, 6, dt);
      V1.copy(cab.eye); car.localToWorld(V1);
      V2.set(Math.sin(look), -0.045, Math.cos(look)).applyQuaternion(car.quaternion); V3.set(0, 1, 0).applyQuaternion(car.quaternion);
      camera.position.copy(V1); camera.up.copy(V3); camera.lookAt(V1.x + V2.x * 60, V1.y + V2.y * 60, V1.z + V2.z * 60);
      fov = 62 + Math.min(8, v * 0.09); near = 0.12; camS = s - 2;
    } else if (id === 'chase') {
      const hl = stationAt(s - 40).hall; camPoint(s - 40, U.lerp(-7.4, -6.3, hl), U.lerp(6.4, 4.7, hl), V1); aim(s + 34, 0.4, 2.0, V2); camera.position.copy(V1); camera.lookAt(V2); fov = 58; camS = s - 40;
    } else if (id === 'side') {
      const b = Math.min(24, cons.len * 0.42); camPoint(s - b, U.lerp(-15.5, -10.2, stationAt(s - b).haus), 2.5, V1); aim(s - b + 9, 0, 2.1, V2); camera.position.copy(V1); camera.lookAt(V2); fov = 56; camS = s - b;
    } else if (id === 'front') {
      aim(s + 1.1, 0, 1.5, V1); aim(s + 70, 0, 1.3, V2); camera.position.copy(V1); camera.lookAt(V2); fov = 76; near = 0.3; camS = s;
    } else if (id === 'bird') {
      camPoint(s - 62, -36, 58, V1); aim(s + 26, 0, 0, V2); camera.position.copy(V1); camera.lookAt(V2); fov = 50; camS = s - 30;
    } else {
      if (!trackCam || s - cons.len * 0.6 > trackCam.s + 70 || trackCam.s - s > 1100) {
        const ts = Math.min(path.len - 12, s + 190 + v * 4.5), pl = stationAt(ts).steig;      // am Bahnhof: zwischen Zaun und Gebäude, etwas höher
        trackCam = { s: ts, lat: pl || Math.random() < 0.6 ? -7.7 : -11, h: (pl ? 3.1 : 1.7) + Math.random() * (pl ? 0.7 : 2.6) };
      }
      camPoint(trackCam.s, trackCam.lat, trackCam.h, V1); aim(s - Math.min(14, cons.len * 0.3), 0, 2.2, V2); camera.position.copy(V1); camera.lookAt(V2);
      fov = U.clamp((2 * Math.atan(17 / Math.max(1, V1.distanceTo(V2))) * 180) / Math.PI, 9, 58); camS = trackCam.s;
    }
    if (Math.abs(fov - lastFov) > 0.02 || near !== lastNear) { lastFov = camera.fov = fov; lastNear = camera.near = near; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  }
  function placeAll(dt) { train.place(path, sim.s, 0, 1); updateCamera(dt); }

  // Automatische Grafik: ruckelt es länger, wird zuerst feiner gerechnet als gezeichnet, dann gilt ab der nächsten Fahrt eine Stufe weniger
  function watchFps(raw) {
    if (cfg.quality !== 'auto' || raw > 0.5 || time < 3) return;
    fpsT += raw; fpsN++; if (fpsT < 2) return;
    const fps = fpsN / fpsT; fpsT = fpsN = 0; slowN = fps < 28 ? slowN + 1 : 0;
    if (slowN < 3) return; slowN = 0;
    if (prScale > 0.65) { prScale *= 0.8; resize(); } else if (!slowT) { slowT = 1; lowerAuto(); }
  }

  // =================== Bildschleife ===================
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = U.clamp(raw, 0.001, 0.3); last = now;      // bis 3 Bilder je Sekunde bleibt die Zeit echt
    if (lost || !world || !sim || !train || document.hidden) return;
    try {
      const drive = state === 'drive' && !paused, run = drive || state === 'menu';
      const nSub = Math.ceil(dt / 0.05);      // bei wenig Bildern rechnet die Fahrphysik in mehreren kleinen Schritten
      pollPad(); if (!drive) padMenu();
      if (drive && !busy) {
        watchFps(raw);
        readInput(dt);
        for (let k = 0; k < nSub && state === 'drive' && !paused; k++) { sim.step(dt / nSub, inp); inp.wach = inp.door = inp.eb = inp.act = false; handleEvents(); inp.lever = lever; }
        if (state === 'drive') {
          H.coach(coach());
          if (haltT > 0) { haltT -= dt; if (haltT <= 0 && !sim.done) veil('Nächster Bahnhof …', () => nextHaltRound(false)); }
        }
      } else if (state === 'menu') {
        for (let k = 0; k < nSub; k++) sim.step(dt / nSub);
        sim.ev.length = 0; world.setClock(sim.clock);
        attT += dt; if (attT > 10) { attT = 0; attCam = (attCam + 1) % ATT.length; trackCam = null; }
        if (sim.done || sim.s > path.len - 400) setupAttract();
      }
      if (run) { time += dt; updateAI(dt); }
      placeAll(run ? dt : 0);
      world.update(camS, camera, run ? dt : 0, time);
      for (const k in world.sigVis) world.setSignal(k, sim.sigs[k].aspect);
      // Fahrgäste steigen ein
      const ps = sim.stop(); if (ps && sim.atStop && sim.doors === 'auf' && ps.need) world.board(ps.st.idx, sim.board / ps.need);
      // Licht am Zug
      const lit = 1 - 0.93 * world.dark, cab = train.cab, inCab = cab.group.visible, wet = cfg.weather === 'rain' ? 1 : cfg.weather === 'snow' ? 0.5 : 0;
      for (const m of mats) m[0].envMapIntensity = m[1] * lit;
      train.spot.intensity = (cfg.time === 'night' ? 3 : cfg.time === 'dusk' ? 1.4 : 0) + world.dark * 2.6;
      if (inCab) {
        cab.lever.rotation.x = -sim.lever * 0.6;
        const rain = wet > 0 && world.dark < 0.6; cab.rain.visible = rain; cab.wiper.visible = rain;
        if (rain) { cab.rain.material.uniforms.uT.value = time; cab.rain.material.uniforms.uAmt.value = wet; cab.rain.material.uniforms.uWipe.value = 1; cab.rain.material.uniforms.uLum.value = (cfg.time === 'night' ? 0.16 : cfg.time === 'dusk' ? 0.5 : 0.85) * (post.on ? 1 : 0.8); cab.wiper.rotation.z = Math.sin(time * 3.4) * 0.95; }
      }
      Gf.u.uTime.value = time;
      if (state === 'drive') { world.setClock(sim.clock); H.update(sim, run ? dt : 0); if (inCab) H.cab(cab, sim, dt); }
      A.update({ on: drive, v: sim.v, lever: sim.doors === 'zu' ? sim.lever : 0, brk: sim.brk, eb: sim.eb, tunnel: world.dark, inside: inCab ? 1 : 0, rain: cfg.weather === 'rain' ? 1 : 0, diesel: !trDef.elec, freight: !!trDef.freight,
        fast: trDef.vmax > 200, horn: drive && sim.horn, buzz: drive && sim.sifaStage >= 2, pzb: drive && !!sim.pzb.ack, joints: path.def.vmax > 200 ? 0 : 25 }, dt);
      post.render(scene, camera);
    } catch (e) { fail(e); }
  }
  function fail(e) {
    let el = $('err'); if (!el) { el = document.createElement('div'); el.id = 'err'; $('app').appendChild(el); }
    el.textContent = 'Fehler: ' + (e && e.stack ? e.stack : e); console.error(e);
  }

  // =================== Menü ===================
  const segs = [];
  function seg(id, items, get, set) {
    const el = $(id);
    items.forEach(([v, lab]) => { const b = document.createElement('button'); b.textContent = lab; b.dataset.v = String(v); b.onclick = () => { set(v); A.resume(); A.click(); refresh(true); }; el.appendChild(b); });
    el._upd = () => { for (const b of el.children) b.classList.toggle('sel', String(get()) === b.dataset.v); };
    segs.push(el);
  }
  const hex = (h) => '#' + ('00000' + h.toString(16)).slice(-6);
  function drawRoute(cv, d) {
    const c = cv.getContext('2d'), p = ZS.Routes.get(d.id), bb = p.bbox, W = cv.width, Hh = cv.height, mh = Hh * 0.62;
    const sc = Math.min((W - 40) / Math.max(1, bb.maxX - bb.minX), (mh - 24) / Math.max(1, bb.maxZ - bb.minZ)), sc2 = Math.min((W - 40) / Math.max(1, bb.maxZ - bb.minZ), (mh - 24) / Math.max(1, bb.maxX - bb.minX));
    const rot = sc2 > sc, k = rot ? sc2 : sc, cx = (bb.minX + bb.maxX) / 2, cz = (bb.minZ + bb.maxZ) / 2;
    const X = (i) => W / 2 + (rot ? p.pz[i] - cz : p.px[i] - cx) * k, Y = (i) => mh / 2 + (rot ? p.px[i] - cx : -(p.pz[i] - cz)) * k;
    c.lineJoin = c.lineCap = 'round';
    c.beginPath(); for (let i = 0; i < p.n; i += 6) { if (i) c.lineTo(X(i), Y(i)); else c.moveTo(X(i), Y(i)); } c.strokeStyle = '#1fd16a'; c.lineWidth = 5; c.stroke();
    for (const t of p.tunnels) { c.beginPath(); for (let i = Math.floor(t[0] / p.DS); i <= Math.floor(t[1] / p.DS); i += 3) c.lineTo(X(i), Y(i)); c.strokeStyle = '#0b0d11'; c.lineWidth = 3; c.stroke(); }
    for (const st of p.stations) { const i = Math.round(st.h / p.DS); c.beginPath(); c.arc(X(i), Y(i), st.big ? 9 : 6, 0, 6.2832); c.fillStyle = st.exp ? '#fff' : '#b9c2cd'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#0b0d11'; c.stroke(); }
    // Höhenverlauf darunter
    const y0 = Hh - 8, span = Math.max(40, bb.maxY - bb.minY), PX = (i) => 14 + (i / (p.n - 1)) * (W - 28), PY = (i) => y0 - 6 - ((p.py[i] - bb.minY) / span) * (Hh - mh - 22);
    c.beginPath(); c.moveTo(PX(0), y0); for (let i = 0; i < p.n; i += 6) c.lineTo(PX(i), PY(i)); c.lineTo(PX(p.n - 1), PY(p.n - 1)); c.lineTo(PX(p.n - 1), y0); c.closePath(); c.fillStyle = 'rgba(31,209,106,.28)'; c.fill();
    c.beginPath(); for (let i = 0; i < p.n; i += 6) { if (i) c.lineTo(PX(i), PY(i)); else c.moveTo(PX(i), PY(i)); } c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.stroke();
  }
  function drawTrain(cv, d) {
    const c = cv.getContext('2d'), W = cv.width, Hh = cv.height, y0 = Hh * 0.76, hh = Hh * 0.44, gap = 6;
    c.fillStyle = '#3a4048'; c.fillRect(0, y0 + 12, W, 4);
    const wheels = (x0, x1) => { c.fillStyle = '#15171a'; for (const f of [0.14, 0.24, 0.76, 0.86]) { c.beginPath(); c.arc(x0 + (x1 - x0) * f, y0 + 6, 7, 0, 6.2832); c.fill(); } };
    const body = (x0, x1, nose) => {
      const nl = !nose ? 0 : d.nose === 'speed' ? hh * 2.4 : d.nose === 'lok' ? hh * 0.3 : hh * 0.8;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - nl * 0.2, y0);
      if (nose) { c.quadraticCurveTo(x1 + 2, y0 - hh * 0.12, x1 - nl * 0.3, y0 - hh * 0.6); c.quadraticCurveTo(x1 - nl * 0.62, y0 - hh, x1 - nl, y0 - hh); } else c.lineTo(x1, y0 - hh);
      c.lineTo(x0, y0 - hh); c.closePath();
      c.save(); c.clip();
      c.fillStyle = hex(d.c2); c.fillRect(x0, y0 - hh, x1 - x0, hh); c.fillStyle = hex(d.c1); c.fillRect(x0, y0 - hh * 0.4, x1 - x0, hh * 0.4);
      if (d.nose === 'lok') { c.fillStyle = hex(d.c1); c.fillRect(x0, y0 - hh, x1 - x0, hh); c.fillStyle = hex(d.c2); c.fillRect(x0, y0 - hh * 0.3, x1 - x0, hh * 0.12); }
      c.fillStyle = '#16202a'; if (d.nose === 'lok') { c.fillRect(x1 - hh * 0.9, y0 - hh * 0.86, hh * 0.6, hh * 0.3); c.fillRect(x0 + hh * 0.3, y0 - hh * 0.86, hh * 0.6, hh * 0.3); } else c.fillRect(x0 + 10, y0 - hh * 0.84, x1 - x0 - 20 - nl * 0.75, hh * 0.3);
      if (nose && d.nose !== 'lok') { c.beginPath(); c.moveTo(x1 - nl * 0.34, y0 - hh * 0.56); c.lineTo(x1 - nl * 0.64, y0 - hh * 0.93); c.lineTo(x1 - nl * 0.95, y0 - hh * 0.93); c.lineTo(x1 - nl * 0.72, y0 - hh * 0.56); c.closePath(); c.fill(); }
      c.restore(); wheels(x0, x1);
    };
    if (d.freight) {
      const lw = W * 0.26; body(W - 12 - lw, W - 12, true);
      const cols = ['#8a4a2a', '#4a5560', '#9a8a4a', '#6a3a30'], ww = W * 0.22;
      for (let k = 0; k < 3; k++) { const x1 = W - 12 - lw - gap - k * (ww + gap), x0 = x1 - ww; c.fillStyle = cols[k]; if (k === 1) { c.beginPath(); c.ellipse((x0 + x1) / 2, y0 - hh * 0.42, ww / 2, hh * 0.4, 0, 0, 6.2832); c.fill(); } else c.fillRect(x0, y0 - hh * (k ? 0.7 : 0.86), ww, hh * (k ? 0.7 : 0.86)); wheels(x0, x1); }
    } else {
      const n = Math.min(3, d.cons.length), cw = (W - 24 - gap * (n - 1)) / n;
      for (let k = 0; k < n; k++) { const x1 = W - 12 - k * (cw + gap); body(x1 - cw, x1, k === 0); }
    }
  }
  function buildMenu() {
    const mc = $('modeCards');
    MODES.forEach((m) => { const b = document.createElement('button'); b.className = 'card'; b.dataset.v = m.id; b.innerHTML = '<i>' + m.tag + '</i><em>' + m.icon + '</em><b>' + m.name + '</b><small>' + m.desc + '</small>'; b.onclick = () => { cfg.mode = m.id; A.resume(); A.select(); refresh(true); }; mc.appendChild(b); });
    seg('segDiff', DIFF.map((d, k) => [k, d.name]), () => cfg.diff, (v) => { cfg.diff = +v; });
    const rc = $('routeCards');
    ZS.Routes.DEFS.forEach((d) => { const b = document.createElement('button'); b.className = 'card tcard'; b.dataset.v = d.id; b.innerHTML = '<canvas width="520" height="172"></canvas><b>' + d.name + '</b><u>' + d.tag + '</u><small>' + d.desc + '</small>'; b.onclick = () => { cfg.route = d.id; A.resume(); A.select(); refresh(true); }; rc.appendChild(b); drawRoute(b.querySelector('canvas'), d); });
    seg('segWeather', WEATHER, () => cfg.weather, (v) => { cfg.weather = v; });
    seg('segTime', TIMES, () => cfg.time, (v) => { cfg.time = v; });
    const tc = $('trainCards');
    ZS.Train.TRAINS.forEach((d) => {
      const b = document.createElement('button'); b.className = 'card zcard'; b.dataset.v = d.id;
      const pull = d.f0 / (d.mass + (d.freight ? 14 * d.wagonMass : 0)), bar = (lab, x) => '<span class="stat">' + lab + '<s><q style="width:' + Math.round(U.clamp(x, 0.06, 1) * 100) + '%"></q></s></span>';
      b.innerHTML = '<canvas width="520" height="124"></canvas><b>' + d.name + '</b><u>' + d.kind + ' · ' + d.vmax + ' km/h</u><small>' + d.desc + '</small>' + bar('TEMPO', d.vmax / 300) + bar('ANZUG', pull / 1.3) + bar('BREMSE', d.brake / 1.1);
      b.onclick = () => { if (d.freight) cfg.mode = 'gueter'; else { cfg.train = d.id; if (cfg.mode === 'gueter') cfg.mode = 'regio'; } A.resume(); A.select(); refresh(true); };
      tc.appendChild(b); drawTrain(b.querySelector('canvas'), d);
    });
    const ot = $('optsTech'), row = (lab, id) => { const r = document.createElement('div'); r.className = 'optRow'; r.innerHTML = '<span>' + lab + '</span><div class="seg" id="' + id + '"></div>'; ot.appendChild(r); };
    row('Grafik', 'segQual'); row('Ton', 'segSound'); row('Ansagen', 'segSpeech');
    seg('segQual', [['auto', 'Automatisch'], ['hoch', 'Hoch'], ['mittel', 'Mittel'], ['niedrig', 'Niedrig']], () => cfg.quality, (v) => { cfg.quality = v; if (v === 'auto') { autoQ = phone ? 'mittel' : 'hoch'; U.store.set('autoQ', autoQ); } });
    seg('segSound', [['1', 'An'], ['0', 'Aus']], () => (cfg.sound ? '1' : '0'), (v) => { cfg.sound = v === '1'; A.setMuted(!cfg.sound); H.sound(cfg.sound); });
    seg('segSpeech', [['1', 'Gesprochen'], ['0', 'Nur Text']], () => (cfg.speech ? '1' : '0'), (v) => { cfg.speech = v === '1'; A.setSpeech(cfg.speech); });
    for (const b of $('tabs').children) b.onclick = () => { for (const x of $('tabs').children) x.classList.toggle('sel', x === b); for (const p of $('panes').children) p.classList.toggle('sel', p.dataset.pane === b.dataset.tab); A.resume(); A.click(); };
    refresh(false);
  }
  function refresh(changed) {
    const eff = effTrain(), m = MODES.find((x) => x.id === cfg.mode), d = ZS.Routes.DEFS.find((x) => x.id === cfg.route), t = ZS.Train.get(eff), school = cfg.mode === 'schule';
    for (const b of $('modeCards').children) b.classList.toggle('sel', b.dataset.v === cfg.mode);
    for (const b of $('routeCards').children) b.classList.toggle('sel', b.dataset.v === cfg.route);
    for (const b of $('trainCards').children) b.classList.toggle('sel', b.dataset.v === eff);
    for (const el of segs) el._upd();
    for (const b of $('segDiff').children) b.disabled = school;
    $('diffNote').innerHTML = school ? '<b>Fahrschule:</b> immer mit Tempo-Assistent und allen Hinweisen – die Schwierigkeit spielt hier keine Rolle.' : U.keys(DIFF[cfg.diff].note);
    $('trainNote').innerHTML = cfg.mode === 'gueter' ? 'Im Modus <b>Güterzug</b> fährst du immer den BISON G6 mit ' + d.freight + ' Wagen. Ein anderer Zug schaltet zurück auf die Regionalbahn.' : 'Der <b>BISON G6</b> gehört zum Modus Güterzug – ein Klick darauf wählt diesen Modus.';
    $('tabMode').textContent = m.name + (school ? '' : ' · ' + DIFF[cfg.diff].name); $('tabRoute').textContent = d.name; $('tabTrain').textContent = t.name; $('tabSetup').textContent = 'Grafik ' + label([['auto', 'automatisch'], ['hoch', 'hoch'], ['mittel', 'mittel'], ['niedrig', 'niedrig']], cfg.quality);
    const best = getBest();
    $('summary').innerHTML = '<b>' + m.name + '</b> · ' + d.name + ' · ' + t.name + ' · ' + label(WEATHER, cfg.weather) + ', ' + label(TIMES, cfg.time) + (school ? '' : ' · ' + DIFF[cfg.diff].name) + (best ? ' · Bestwert <b>' + best + '</b>' : '');
    U.store.set('cfg', cfg);
    if (changed && state === 'menu') {
      clearTimeout(menuT);
      menuT = setTimeout(() => { if (state !== 'menu' || busy) return; try { if (worldKey !== wKey(null)) buildWorld(null); if (!trDef || trDef.id !== effTrain() || !train) setupAttract(); else if (!sim || sim.C.path !== path) setupAttract(); } catch (e) { fail(e); } }, 260);
    }
  }

  window.addEventListener('error', (e) => fail(e.error || e.message));
  ZS.dbg = () => ({ sim, world, train, cfg, path, sess, state, camera, renderer, post, ai, setCam: (k) => { camMode = k; trackCam = null; }, start: startDrive,
    warp: (s, v) => { sim.jump(s, v || 0); trackCam = null; placeAll(0); world.update(camS, camera, 0, time, true); } });      // nur zum Prüfen
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
