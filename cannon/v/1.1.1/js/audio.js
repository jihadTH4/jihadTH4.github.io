/* الصوت: موسيقى أركيد إلكترونية مؤلفة أصلياً لكل خريطة، تتفاعل مع اللعب، ومؤثرات صوتية.
   كل الألحان أدناه مكتوبة لهذه اللعبة، وتُعزف بمُركِّب WebAudio دون أي ملفات صوتية. */
(function (BB) {
  'use strict';
  const S = BB.Audio = {};
  const MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], HIJAZ = [0, 1, 4, 5, 7, 8, 10];

  /* اللحن: 4 مازورات × 16 خطوة. الرمز = درجة في السلم (0-9 ثم a=10, b=11, c=12)، '-' إطالة، '.' سكون */
  const SONGS = {
    night: {bpm: 124, gain: 1,  root: 57, scale: MINOR, prog: [0, 5, 2, 6], lead: 'saw',
      hook: ['4-.4.5.7-..5.4.2', '5-.5.7.9-..7.5.4', '4-.4.2.4-..5.7.9', '8---7-.6.4---...']},
    desert: {bpm: 118, gain: 1,  root: 50, scale: HIJAZ, prog: [0, 0, 6, 1], lead: 'square', darbuka: true,
      hook: ['7-.8.7.5.4---...', '4.5.4.2.1.0---..', '6-.7.6.4.2---...', '1.2.4.5.4-1-0---']},
    neon: {bpm: 128, gain: 0.95,  root: 57, scale: MINOR, prog: [0, 5, 2, 6], lead: 'saw',
      hook: ['7..7..9.a..9..7.', '9..9..a.c..a..9.', '7..7..6.4..6..7.', '8..8..9.b---a-9-']},
    cave: {bpm: 120, gain: 0.95,  root: 52, scale: DORIAN, prog: [0, 3, 0, 4], lead: 'square',
      hook: ['4.7.b.7.4.7.b.9.', '5.8.a.8.5.8.a.c.', '4.7.b.7.4.7.9.7.', '6.8.b.8.6---4---']},
    sea: {bpm: 112, gain: 1.05,  root: 53, scale: MINOR, prog: [0, 3, 5, 4], lead: 'tri',
      hook: ['7---9-7-4---2---', '5---7-8-7---5---', '7---9-b-9---7---', '6---4-6-7-------']}
  };
  const VOL = {menu: 0.55, game: 0.9, boss: 1};

  let ac = null, master, musicG, sfxG, padBus, leadBus, revSend, delay, noiseBuf = null, timer = null;
  let song = null, songId = '', notes = [], nextT = 0, step = 0, mode = 'menu', energy = 0, lastHit = 0, lastShot = 0, lastPop = 0, lastCoin = 0;
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);

  S.unlock = function () {
    if (!ac) {
      try { build(); } catch (e) { ac = null; return; }
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    apply();
  };
  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = 0.9; master.connect(comp);
    musicG = ac.createGain(); musicG.gain.value = 0; musicG.connect(master);
    sfxG = ac.createGain(); sfxG.connect(master);
    /* صدى خفيف بخطَّي تأخير قصيرين بدل الالتفاف (Convolver) المكلف على معالجات الهواتف الضعيفة */
    revSend = ac.createGain(); revSend.gain.value = 0.22;
    for (const [t, g] of [[0.067, 0.42], [0.109, 0.36]]) {
      const d = ac.createDelay(0.2), fb = ac.createGain(), lp = ac.createBiquadFilter();
      d.delayTime.value = t; fb.gain.value = g; lp.type = 'lowpass'; lp.frequency.value = 2400;
      revSend.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(musicG);
    }
    /* ترديد (Delay) بإيقاع ثلاثة أرباع الضربة */
    delay = ac.createDelay(1); const fb = ac.createGain(), dw = ac.createGain();
    fb.gain.value = 0.32; dw.gain.value = 0.22; delay.connect(fb); fb.connect(delay); delay.connect(dw); dw.connect(musicG);
    /* حافلة الأوتار تنضغط مع كل ضربة طبل (Sidechain) */
    padBus = ac.createGain(); padBus.connect(musicG); padBus.connect(revSend);
    leadBus = ac.createGain(); leadBus.connect(musicG); leadBus.connect(revSend); leadBus.connect(delay);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  S.ready = () => !!ac && ac.state === 'running';
  S.suspend = () => { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); };
  S.resume = () => { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); };

  function apply() {
    if (!ac) return;
    sfxG.gain.value = BB.save.sound ? 1 : 0;
    musicG.gain.cancelScheduledValues(ac.currentTime);
    musicG.gain.setTargetAtTime(BB.save.music ? VOL[mode] * (song ? song.gain : 1) : 0, ac.currentTime, 0.3);
    if (BB.save.music && song && !timer) { nextT = ac.currentTime + 0.06; timer = setInterval(tick, 25); }
    if (!BB.save.music && timer) { clearInterval(timer); timer = null; }
  }
  S.apply = apply;

  /* mode: menu (هادئ) أو game أو boss. الطاقة: 0 قائمة، 1 لعب، 2 ذروة (سلسلة طويلة أو زعيم) */
  S.setTrack = function (mapId, m) {
    mode = m || 'menu';
    energy = mode === 'menu' ? 0 : mode === 'boss' ? 2 : 1;
    if (songId !== mapId) { songId = mapId; song = SONGS[mapId] || SONGS.night; notes = parse(song.hook); step = 0; }
    apply();
  };
  S._tap = () => (ac ? {ac, master} : null);          // للاختبار والتسجيل فقط
  S.energy = e => { if (mode === 'game') energy = e; };

  function parse(bars) {
    const out = [];
    for (const bar of bars) {
      const s = (bar + '................').slice(0, 16);
      for (let i = 0; i < 16; i++) {
        const ch = s[i];
        if (ch === '.' || ch === '-') { out.push(null); continue; }
        let len = 1; while (i + len < 16 && s[i + len] === '-') len++;
        out.push({d: parseInt(ch, 16), len});
      }
    }
    return out;
  }
  const deg = (d) => { const n = song.scale.length; return song.scale[((d % n) + n) % n] + 12 * Math.floor(d / n); };

  function tick() {
    if (!ac || !song || ac.state !== 'running') return;
    const spb = 60 / (song.bpm * (mode === 'boss' ? 1.05 : 1)) / 4;
    if (nextT < ac.currentTime - 0.2) nextT = ac.currentTime + 0.03;
    while (nextT < ac.currentTime + 0.15) { play(step, nextT, spb); nextT += spb; step = (step + 1) % 64; }
  }

  /* ---------- الآلات ---------- */
  function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function synth(m, t, dur, type, vol, dest, cut, detune) {
    const g = ac.createGain(), f = ac.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(cut * 1.8, t); f.frequency.exponentialRampToValueAtTime(cut, t + dur * 0.6); f.Q.value = 2;
    f.connect(g); g.connect(dest); env(g, t, 0.008, vol, dur);
    for (const dt of detune && !BB.Art.lite ? [-detune, detune] : [0]) {
      const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(midi(m), t); o.detune.value = dt;
      o.connect(f); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  function kick(t, vol, dest) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.3);
  }
  function noise(t, dur, vol, type, freq, dest, q) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  function duck(t, spb) {                                     // ضغط الأوتار والباص مع الطبل ليعطي إحساس «النبض»
    padBus.gain.cancelScheduledValues(t);
    padBus.gain.setValueAtTime(0.25, t); padBus.gain.linearRampToValueAtTime(1, t + spb * 3);
  }

  function play(s, t, spb) {
    const bar = (s >> 4) & 3, i = s & 15, out = musicG, boss = mode === 'boss';
    const prog = boss ? [0, 1, 0, 6] : song.prog, root = prog[bar];
    const chord = [root, root + 2, root + 4].map(d => song.root + deg(d));
    const E = energy;
    /* أوتار ممتدة */
    if (i === 0) for (const m of BB.Art.lite ? chord.slice(0, 2) : chord) synth(m, t, spb * 16, 'sawtooth', E ? 0.028 : 0.035, padBus, E ? 1400 : 900, 9);
    /* الإيقاع */
    if (E >= 1) {
      if (i % 4 === 0) { kick(t, 0.42, out); duck(t, spb); }
      if (song.darbuka) { if (i === 6 || i === 14) noise(t, 0.05, 0.14, 'bandpass', 3400, out, 3); if (i === 10) kick(t + 0.001, 0.2, out); }
      if (i === 4 || i === 12) { noise(t, 0.14, 0.2, 'bandpass', 1500, out, 0.8); noise(t + 0.012, 0.1, 0.12, 'bandpass', 1900, out, 0.8); }
      if (i % 4 === 2) noise(t, 0.05, 0.07, 'highpass', 8000, out);
      if (E >= 2 && i % 2 === 1) noise(t, 0.025, 0.04, 'highpass', 9500, out);
      if (E >= 2 && i === 14) noise(t, 0.2, 0.06, 'highpass', 7000, out);
      if (E >= 2 && bar === 3 && i >= 12) noise(t, 0.08, 0.05 + (i - 12) * 0.03, 'bandpass', 1500 + (i - 12) * 600, out, 0.8);   // صعود قبل العودة
    }
    /* الباص: نبض على النصف الثاني من كل ضربة */
    if (E >= 1 ? i % 4 === 2 || (E >= 2 && i % 4 === 3) : i === 0) synth(chord[0] - 12, t, E ? spb * 1.6 : spb * 14, E ? 'sawtooth' : 'sine', E ? 0.13 : 0.1, out, E ? 520 : 300, E ? 6 : 0);
    /* الأربيجيو */
    if (i % 2 === 0) synth(chord[(i >> 1) % 3] + 12, t, spb * 1.2, 'square', E ? 0.018 : 0.022, padBus, E ? 2400 : 1500, 0);
    /* اللحن الرئيسي */
    const n = notes[s];
    if (n && E >= 1) {
      const m = song.root + 12 + deg(n.d), dur = spb * n.len + 0.05, type = song.lead === 'saw' ? 'sawtooth' : song.lead === 'tri' ? 'triangle' : 'square';
      synth(m, t, dur, type, 0.05, leadBus, 3200, 7);
      if (E >= 2) synth(m + 12, t, dur, 'square', 0.02, leadBus, 4200, 0);
    }
  }

  /* ---------- المؤثرات ---------- */
  function tone(f, t, dur, type, vol, dest, lp) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); env(g, t, 0.01, vol, dur);
    let n = o; if (lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; }
    n.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  S.sfx = function (kind, arg) {
    if (!ac || ac.state !== 'running' || !BB.save.sound) return;
    const t = ac.currentTime, o = sfxG;
    switch (kind) {
      case 'shot': if (t - lastShot < 0.09) return; lastShot = t; tone(520, t, 0.04, 'square', 0.01, o); break;
      case 'hit': if (t - lastHit < 0.06) return; lastHit = t; tone(300 + Math.random() * 80, t, 0.05, 'triangle', 0.035, o); break;
      case 'pop': if (t - lastPop < 0.05) return; lastPop = t; tone(260 - (arg || 1) * 30, t, 0.28, 'triangle', 0.13, o); noise(t, 0.12, 0.08, 'bandpass', 900, o); break;
      case 'coin': if (t - lastCoin < 0.045) return; lastCoin = t; tone(1250, t, 0.08, 'sine', 0.045, o); tone(1870, t + 0.05, 0.08, 'sine', 0.035, o); break;
      case 'power': [0, 4, 7, 12].forEach((d, k) => tone(midi(72 + d), t + k * 0.06, 0.14, 'square', 0.035, o)); break;
      case 'shield': noise(t, 0.3, 0.2, 'bandpass', 1400, o); tone(600, t, 0.3, 'sine', 0.08, o); break;
      case 'freeze': noise(t, 0.5, 0.12, 'highpass', 5000, o); tone(1600, t, 0.4, 'sine', 0.04, o); break;
      case 'boom': kick(t, 0.6, o); noise(t, 0.7, 0.25, 'lowpass', 700, o); break;
      case 'boss': [0, 1, 0, -2].forEach((d, k) => tone(midi(45 + d), t + k * 0.22, 0.3, 'sawtooth', 0.08, o, 900)); break;
      case 'bossDie': kick(t, 0.7, o); noise(t, 1.2, 0.3, 'lowpass', 900, o); [0, 4, 7, 12, 16].forEach((d, k) => tone(midi(67 + d), t + 0.3 + k * 0.08, 0.2, 'square', 0.04, o)); break;
      case 'win': [0, 4, 7].forEach((d, k) => tone(midi(72 + d), t + k * 0.12, 0.25, 'square', 0.04, o)); break;
      case 'buy': tone(880, t, 0.08, 'triangle', 0.06, o); tone(1320, t + 0.08, 0.14, 'triangle', 0.06, o); break;
      case 'click': tone(700, t, 0.04, 'triangle', 0.03, o); break;
    }
  };
})(window.BB);
