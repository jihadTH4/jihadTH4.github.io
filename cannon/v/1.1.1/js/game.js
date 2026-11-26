/* المحرك: الفيزياء، الإطلاق، التصادم، القدرات، الزعيم، السلاسل، النقاط، طور البطل، والمؤثرات */
(function (BB) {
  'use strict';
  const Gm = BB.Game = {};
  const {clamp, rnd} = BB;
  const W = BB.W, GRAV = 560, BV = 900;
  const R = [0, 21, 31, 43, 57, 84];          // نصف القطر الأساسي لكل درجة (5 = الزعيم)، أكبر لتسهيل التصويب
  const MULT = [0, 1, 1.8, 3, 4.6];
  const COMBO_GAP = 0.9;
  const BOSS_PAL = ['#ff7a7a', '#8e1022', '#2a0207'];
  const MAX_PARTS = 420;
  let H = 700, GY = 630;

  let state = 'idle', mode = 'level', map = BB.MAPS[0], skin = BB.SKINS[0], st = null, level = 1, shape = null, wave = 0, waveT = 0;
  let cx = W / 2, balls = [], bullets = [], coins = [], parts = [], items = [], texts = [], queue = [], rings = [], flyers = [];
  let total = 1, done = 0, spawnT = 0, fireAcc = 0, alt = 1, recoil = 0, muzzle = 0, invuln = 0, shake = 0, endT = 0;
  let earned = 0, time = 0, shieldsLeft = 0, banner = null, died = false, revived = false, result = '';
  let coinUnit = 1, coinCarry = 0, combo = 0, comboT = 0, bestCombo = 0, slowT = 0, flash = 0, danger = 0, idleT = 0, score = 0;
  let coinTarget = {x: 300, y: 20}, bumps = 0;
  const pw = {}, pwMax = {};
  const pick = a => a[(Math.random() * a.length) | 0];
  /* حذف العناصر المنتهية في المكان نفسه: لا مصفوفات جديدة في كل إطار، فلا توقفات تنظيف ذاكرة */
  function compact(a, keep) { let j = 0; for (let i = 0; i < a.length; i++) { const o = a[i]; if (keep(o)) a[j++] = o; } a.length = j; }
  const keepBullet = u => u.y > -20 && u.x > -20 && u.x < W + 20, keepBall = b => !b.dead, keepLife = o => o.life > 0,
        keepRing = g => g.t < g.life, keepText = t => t.t > 0, keepFlyer = f => f.t < 1;
  const rad = b => R[b.t] * (b.boss ? 0.75 + 0.25 * b.hp / b.max : 0.62 + 0.38 * b.hp / b.max);
  const comboMul = () => 1 + Math.min(0.5, Math.floor(combo / 25) * 0.1);
  const vib = ms => { if (BB.Native) BB.Native.vibrate(ms); else try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
  const fx = n => Math.max(1, Math.round(n * (BB.Art.lite ? 0.45 : 1)));
  const A_lite = () => BB.Art.lite;

  function childSpec(t, hp, boss) {
    if (boss) return {t: 3, hp: hp / 8};
    if (t > 1) return {t: t - 1, hp: hp / 2};
    return null;
  }
  const bounceV = (b, r) => Math.sqrt(2 * GRAV * (b.boss ? Math.min(230, GY - r - 110) : Math.min(200 + b.t * 75, GY - r - 90)));
  const pieceW = (t, boss) => boss ? 14 : t + 1;
  function weightOf(t, boss) { const c = childSpec(t, 1, boss); return pieceW(t, boss) + (c ? 2 * weightOf(c.t, false) : 0); }
  const subTotal = (t, boss) => boss ? 1 + 2 * 3 / 8 : t;

  /* ---------- واجهة المحرك ---------- */
  Gm.resize = (h, gy) => { H = h; GY = gy; cx = clamp(cx, 26, W - 26); };
  Gm.setLook = () => { map = BB.map(BB.save.map); skin = BB.skin(BB.save.skin); };
  Gm.idle = () => { Gm.setLook(); clearAll(); state = 'idle'; mode = 'level'; cx = W / 2; died = false; idleT = 0; };
  Gm.state = () => state;
  Gm.mode = () => mode;
  Gm.wave = () => wave;
  Gm.score = () => Math.floor(score);
  Gm.result = () => result;
  Gm.earned = () => Math.floor(earned);
  Gm.progress = () => clamp(done / total, 0, 1);
  Gm.level = () => level;
  Gm.combo = () => combo;
  Gm.bestCombo = () => bestCombo;
  const pwList = [];                                  // تُعاد القائمة نفسها في كل إطار دون إنشاء كائنات جديدة
  Gm.powers = () => {
    let n = 0;
    for (const k of BB.POWER_KEYS) if (pw[k] > 0) { const o = pwList[n] || (pwList[n] = {k: '', f: 0}); o.k = k; o.f = pw[k] / pwMax[k]; n++; }
    pwList.length = n; return pwList;
  };
  Gm.boss = () => (state === 'idle' ? null : balls.find(b => b.boss) || null);
  Gm.setX = x => { cx = clamp(x, 26, W - 26); };
  Gm.x = () => cx;
  Gm.setCoinTarget = (x, y) => { coinTarget = {x, y}; };
  Gm.bumps = () => bumps;
  Gm.canRevive = () => !revived && mode === 'level';
  Gm.fx = () => ({danger: state === 'play' ? danger : 0, frozen: state === 'play' && pw.freeze > 0, flash, shake});
  Gm.debug = {
    get balls() { return balls.length; }, get xs() { return balls.map(b => [Math.round(b.x), Math.round(b.y), b.entering]); },
    get total() { return total; }, get done() { return done; }, get items() { return items.length; }, get parts() { return parts.length; }, get kills() { return BB.save.stats.destroyed; },
    set inv(v) { invuln = v; }, set nofx(v) { noFx = v; }, give(k) { applyPower(k); }, drop(k) { items.push({type: k, x: cx, y: GY - 120, vy: 0, life: 9}); },
    kill() { for (const b of balls) { b.x = cx; b.y = GY - 30; b.vy = 0; } invuln = 0; pw.shield = 0; shieldsLeft = 0; },
    nuke() { for (const b of balls) if (!b.dead) { b.hp = 0.001; hit(b, 1); } }
  };

  function clearAll() {
    balls = []; bullets = []; coins = []; parts = []; items = []; texts = []; queue = []; rings = []; flyers = [];
    banner = null; combo = 0; comboT = 0; slowT = 0; flash = 0; danger = 0; score = 0;
    for (const k of BB.POWER_KEYS) { pw[k] = 0; pwMax[k] = 1; }
  }
  function stats() {
    const sv = BB.save;
    st = {
      rate: BB.fireRate(sv.rate) * (skin.rate || 1), dmg: BB.dmgOf(sv.dmg) * (skin.dmg || 1),
      streams: skin.streams || 1, pierce: skin.pierce || 0, magnet: 75 * (skin.magnet || 1),
      dur: BB.durMul(sv.dur) * (skin.dur || 1), drop: 0.09 * (skin.drop || 1)
    };
  }

  /* بناء دفعة كرات بصلابة كلية محددة، موزعة حسب درجاتها */
  function makeBatch(L) {
    const shp = BB.levelShape(L), target = BB.levelTotal(L), out = [];
    if (BB.isBoss(L)) {
      const side = Math.max(1, shp.maxT - 1), sideHp = target * 0.4 / (2 * subTotal(side));
      out.push({t: 5, boss: true, hp: target * 0.6 / subTotal(5, true)}, {t: side, hp: sideHp}, {t: side, hp: sideHp});
    } else {
      const list = [];
      for (let i = 0; i < shp.count; i++) list.push({t: Math.max(1, shp.maxT - (i % 3 === 2 ? 1 : 0)), w: rnd(0.85, 1.15)});
      for (let i = list.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [list[i], list[j]] = [list[j], list[i]]; }
      const denom = list.reduce((s, b) => s + subTotal(b.t) * MULT[b.t] * b.w, 0);
      for (const b of list) out.push({t: b.t, hp: target * MULT[b.t] * b.w / denom});
    }
    return {items: out, shape: shp, total: out.reduce((s, q) => s + q.hp * subTotal(q.t, q.boss), 0), wsum: out.reduce((s, q) => s + weightOf(q.t, q.boss), 0)};
  }
  function prewarm(maxT, boss) {
    const radii = []; for (let t = 1; t <= maxT; t++) radii.push(R[t]);
    if (boss) radii.push(R[3]);
    BB.Art.prewarm(map.shape, map.pal, radii, boss ? BOSS_PAL : null, R[5]);
  }
  Gm.prewarm = () => prewarm(4, false);
  function begin() {
    Gm.setLook(); stats(); clearAll();
    shieldsLeft = skin.shield || 0; done = 0; coinCarry = 0;
    spawnT = 0.5; invuln = 1.5; earned = 0; cx = W / 2; fireAcc = 0; time = 0; died = false; revived = false; result = ''; bestCombo = 0;
    state = 'play';
  }
  Gm.start = function () {
    mode = 'level'; level = BB.save.level; begin();
    const bt = makeBatch(level);
    queue = bt.items; shape = bt.shape; total = bt.total;
    prewarm(Math.max(...bt.items.map(q => q.boss ? 3 : q.t)), BB.isBoss(level));
    coinUnit = BB.levelIncome(level) * map.coin * (skin.coin || 1) / bt.wsum;
    banner = {text: BB.isBoss(level) ? 'مرحلة الزعيم ' + level : 'المرحلة ' + level, t: 1.6, max: 1.6, boss: BB.isBoss(level)};
  };
  /* طور البطل: موجات متدفقة بلا توقف، والزعيم كل 5 موجات */
  Gm.startHero = function () {
    mode = 'hero'; level = 1; wave = 0; begin(); total = 1; nextWave();
  };
  function nextWave() {
    wave++; level = wave;
    const bt = makeBatch(wave);
    queue = queue.concat(bt.items); shape = bt.shape; total = bt.total; done = 0;
    prewarm(Math.max(...bt.items.map(q => q.boss ? 3 : q.t)), BB.isBoss(wave));
    coinUnit = BB.levelIncome(wave) * 0.5 * map.coin * (skin.coin || 1) / bt.wsum;
    spawnT = Math.min(spawnT, 0.8);
    banner = {text: BB.isBoss(wave) ? 'موجة الزعيم ' + wave : 'الموجة ' + wave, t: 1.4, max: 1.4, boss: BB.isBoss(wave)};
    if (wave > 1) { score += wave * 50; BB.Audio.sfx('power'); }
  }

  function newBall(t, hp, x, y, vx, vy, c, boss) {
    return {t, hp, max: hp, boss: !!boss, x, y, vx, vy, c: boss ? BOSS_PAL : c || pick(map.pal), shape: BB.Art.makeShape(map.shape),
            br: R[t], entering: false, flash: 0, dead: false, sq: 0, minT: 4, mouth: 0, pts: 0};
  }
  function spawn(q) {
    const left = Math.random() < 0.5, r = R[q.t], sp = q.boss ? 48 : shape.speed * rnd(0.85, 1.15);
    const b = newBall(q.t, q.hp, left ? -r : W + r, q.boss ? 190 : rnd(120, 200), (left ? 1 : -1) * sp, 0, null, q.boss);
    b.entering = true; balls.push(b);
    if (q.boss) { banner = {text: 'الزعيم قادم', t: 2.2, max: 2.2, boss: true}; shake = 8; BB.Audio.sfx('boss'); BB.Audio.setTrack(map.id, 'boss'); vib(80); }
  }
  function minion(b) {
    const hp = Math.max(1, b.max * 0.03); total += hp; b.mouth = 1;
    balls.push(newBall(1, hp, clamp(b.x, R[1], W - R[1]), b.y + R[5] * 0.45, rnd(60, 95) * (Math.random() < 0.5 ? -1 : 1), -160));
  }

  /* ---------- الإطلاق ---------- */
  function shot(x, y, a) { bullets.push({x, y, vx: Math.sin(a) * BV, vy: -Math.cos(a) * BV, p: st.pierce, last: null}); }
  function volley(n) {
    const y = GY - 62;
    if (n === 1) { alt = -alt; shot(cx + alt * 3, y, 0); }
    else if (n === 2) { shot(cx - 7, y, 0); shot(cx + 7, y, 0); }
    else if (n === 3) { shot(cx - 8, y, -0.13); shot(cx, y, 0); shot(cx + 8, y, 0.13); }
    else for (const d of [-13, -5, 5, 13]) shot(cx + d, y, 0);
    recoil = 4; muzzle = 0.05; BB.Audio.sfx('shot');
  }
  function fire(dt) {
    const iv = 1 / (st.rate * (pw.rapid > 0 ? 2 : 1));
    const n = pw.triple > 0 ? 3 : pw.double > 0 ? (st.streams >= 2 ? 4 : 2) : st.streams;
    fireAcc += dt;
    while (fireAcc >= iv) { fireAcc -= iv; volley(n); }
  }

  /* ---------- المؤثرات ---------- */
  let noFx = false;
  function addPart(p) { if (!noFx && parts.length < MAX_PARTS) parts.push(p); }
  function burst(x, y, cols, n, sp, sz) {
    for (let i = 0; i < fx(n); i++) { const a = rnd(0, 6.28), v = rnd(60, sp); addPart({k: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rnd(0.4, 0.9), max: 0.9, c: cols[i % cols.length], s: rnd(2, sz)}); }
  }
  /* تحطيم ملون: وهج، شظايا دوّارة، شرارات مضيئة، ونجوم صغيرة */
  function shatter(b, r) {
    const cols = b.c, big = b.boss ? 2.2 : 1;
    addPart({k: 3, x: b.x, y: b.y, life: 0.22, max: 0.22, s: r * 1.5 * big, c: cols[1]});
    for (let i = 0; i < fx(5 + b.t * 2) * big; i++) {
      const a = rnd(0, 6.28), v = rnd(90, 300) * big;
      addPart({k: 1, x: b.x + Math.cos(a) * r * 0.4, y: b.y + Math.sin(a) * r * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: rnd(0.5, 0.9), max: 0.9,
               c: cols[i % 3], s: rnd(r * 0.18, r * 0.36), rot: rnd(0, 6.28), vr: rnd(-12, 12)});
    }
    for (let i = 0; i < fx(10) * big; i++) {
      const a = rnd(0, 6.28), v = rnd(250, 520) * big;
      addPart({k: 2, x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.22, 0.42), max: 0.42, c: i % 3 === 0 ? '#ffffff' : cols[0], s: rnd(1.6, 3)});
    }
    for (let i = 0; i < (A_lite() ? 0 : 3) * big; i++) {
      const a = rnd(0, 6.28), v = rnd(40, 140);
      addPart({k: 4, x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rnd(0.5, 0.9), max: 0.9, c: '#fff6c8', s: rnd(4, 7), rot: rnd(0, 6.28), vr: rnd(-5, 5)});
    }
  }
  function confetti() {
    const cols = ['#ffd34a', '#ff5d73', '#3ddc97', '#4aa8ff', '#b57bff', '#ffffff'];
    for (let i = 0; i < fx(70); i++) addPart({k: 5, x: rnd(0, W), y: rnd(-60, -10), vx: rnd(-40, 40), vy: rnd(40, 160), life: rnd(1.6, 2.6), max: 2.6, c: cols[i % 6], s: rnd(4, 7), rot: rnd(0, 6), vr: rnd(-8, 8)});
  }
  function say(text, color, x, y, big) { texts.push({text, color, x: clamp(x, 70, W - 70), y, t: 1.2, big}); }

  /* ---------- الضرب والتحطيم ---------- */
  function hit(b, d) {
    const a = Math.min(d, b.hp); b.hp -= a; done += a; b.flash = 0.06; if (!b.boss) b.vy -= 2.5;
    combo++; comboT = COMBO_GAP; if (combo > bestCombo) bestCombo = combo;
    const pts = a * 10 * comboMul(); score += pts; b.pts += pts;
    if (Math.random() < 0.3) addPart({k: 0, x: b.x + rnd(-6, 6), y: b.y + rad(b) * 0.8, vx: rnd(-60, 60), vy: rnd(40, 120), life: 0.25, max: 0.25, c: '#ffe7a3', s: 2});
    BB.Audio.sfx('hit');
    if (b.hp <= 1e-6) { b.hp = 0; destroy(b); }
  }
  function dropItem(x, y) {
    let sum = 0; for (const k of BB.POWER_KEYS) sum += BB.POWERS[k].w;
    let r = Math.random() * sum, type = 'double';
    for (const k of BB.POWER_KEYS) { r -= BB.POWERS[k].w; if (r <= 0) { type = k; break; } }
    items.push({type, x: clamp(x, 16, W - 16), y, vy: -170, life: 9});
  }
  function destroy(b) {
    b.dead = true;
    const rr = rad(b) || R[b.t];
    shatter(b, Math.max(rr, R[b.t] * 0.7));
    rings.push({x: b.x, y: b.y, r: rr * 0.6, max: rr * (b.boss ? 4 : 2.4), life: b.boss ? 0.7 : 0.35, t: 0, c: b.c[0]});
    shake = Math.max(shake, b.boss ? 18 : 3 + b.t * 1.5);
    BB.save.stats.destroyed++;
    const bonus = (b.boss ? 2000 : 25 * b.t) * comboMul(); score += bonus;
    if (b.pts + bonus >= 1) texts.push({text: '+' + BB.fmt(b.pts + bonus), color: '#ffe08a', x: clamp(b.x, 40, W - 40), y: b.y - rr * 0.4, t: 0.9, num: true});
    const val = pieceW(b.t, b.boss) * coinUnit * comboMul() + coinCarry;
    const whole = Math.floor(val); coinCarry = val - whole;
    const n = Math.min(whole, b.boss ? 14 : b.t + 1);
    for (let i = 0; i < n; i++) coins.push({x: b.x, y: b.y, vx: rnd(-110, 110), vy: rnd(-300, -120), life: 7, v: Math.floor(whole / n) + (i < whole % n ? 1 : 0)});
    if (b.boss) { dropItem(b.x - 24, b.y); dropItem(b.x + 24, b.y); }
    else if (Math.random() < st.drop) dropItem(b.x, b.y);
    const c = childSpec(b.t, b.max, b.boss);
    if (c) for (const s of [-1, 1]) balls.push(newBall(c.t, c.hp, clamp(b.x + s * R[b.t] * 0.4, R[c.t], W - R[c.t]), Math.min(b.y, GY - R[c.t] - 4), s * rnd(65, 95), -300, b.boss ? null : b.c));
    if (b.boss) {
      BB.save.stats.bosses++; slowT = 0.9; flash = 0.5; vib(150);
      BB.Audio.sfx('bossDie'); BB.Audio.setTrack(map.id, 'game'); say('هزمت الزعيم', '#ffd34a', W / 2, H * 0.4, true);
    } else BB.Audio.sfx('pop', b.t);
    if (mode === 'level' && !queue.length && balls.every(x => x.dead)) slowT = Math.max(slowT, 0.6);
  }
  function applyPower(type) {
    const d = BB.POWERS[type].dur * (st ? st.dur : 1);
    pw[type] = d; pwMax[type] = d; BB.save.stats.powers++;
    BB.Audio.sfx(type === 'freeze' ? 'freeze' : type === 'shield' ? 'shield' : 'power');
    say(BB.POWERS[type].name, BB.POWERS[type].color, cx, GY - 90);
    rings.push({x: cx, y: GY - 30, r: 10, max: 70, life: 0.4, t: 0, c: BB.POWERS[type].color});
  }
  function die() {
    state = 'dead'; died = true; endT = 1.1; shake = 14; flash = 0.35;
    burst(cx, GY - 30, ['#ff8a2a', '#e8ecff', skin.body[0]], 44, 340, 5);
    rings.push({x: cx, y: GY - 30, r: 10, max: 160, life: 0.6, t: 0, c: '#ff8a2a'});
    BB.Audio.sfx('boom'); vib(250);
  }
  Gm.revive = function () {
    if (!Gm.canRevive() || state !== 'done' || result !== 'over') return false;
    revived = true; died = false; state = 'play'; result = ''; invuln = 2.5; BB.save.stats.revives++;
    for (const b of balls) { const r = rad(b); b.vy = -bounceV(b, r); if (Math.abs(b.x - cx) < 140) b.vx = (b.x < cx ? -1 : 1) * Math.max(80, Math.abs(b.vx)); }
    rings.push({x: cx, y: GY - 30, r: 10, max: 220, life: 0.6, t: 0, c: '#d6b8ff'}); shake = 8;
    BB.Audio.setTrack(map.id, Gm.boss() ? 'boss' : 'game'); BB.Audio.sfx('shield');
    return true;
  };
  function collect(c) { c.life = 0; flyers.push({x: c.x, y: c.y, v: c.v, t: 0}); BB.Audio.sfx('coin'); }
  function landFlyers(all) {
    for (const f of flyers) if (all || f.t >= 1) { BB.save.coins += f.v; BB.save.stats.earned += f.v; earned += f.v; bumps++; f.t = 1; }
    compact(flyers, keepFlyer);
  }

  /* ---------- التحديث: خطوات فيزيائية ثابتة الحجم حتى لو انخفض معدل الإطارات ---------- */
  Gm.update = function (dtReal, holding, dir) {
    shake = Math.max(0, shake - dtReal * 30);
    flash = Math.max(0, flash - dtReal);
    for (const f of flyers) f.t += dtReal * 2.2;
    landFlyers(false);
    if (state === 'idle') { idle(dtReal); return; }
    if (state === 'done') { time += dtReal; stepFx(dtReal); return; }
    if (state === 'play' && !holding) return;            // العالم يتجمد عند رفع الإصبع
    if (banner) { banner.t -= dtReal; if (banner.t <= 0) banner = null; }
    const n = Math.min(2, Math.ceil(dtReal / 0.0175));
    for (let i = 0; i < n; i++) step(dtReal / n, dir);
  };
  function step(dtReal, dir) {
    let dt = dtReal;
    if (slowT > 0) { slowT -= dtReal; dt *= 0.3; }
    time += dt;
    const frozen = pw.freeze > 0;

    if (state === 'play') {
      if (dir) cx = clamp(cx + dir * 330 * dt, 26, W - 26);
      invuln = Math.max(0, invuln - dt);
      for (const k of BB.POWER_KEYS) if (pw[k] > 0) pw[k] = Math.max(0, pw[k] - dt);
      comboT -= dt; if (comboT <= 0 && combo) { if (combo >= 25) say('سلسلة ' + combo, '#ffd34a', W / 2, H * 0.3); combo = 0; }
      /* الظهور يستمر حتى أثناء التجميد: الكرة الجديدة تدخل من الجانب ثم تتجمد هناك */
      spawnT -= dt;
      if (queue.length && (spawnT <= 0 || balls.length === 0)) { const q = queue.shift(); spawn(q); spawnT = q.boss ? 6 : shape.gap * (mode === 'hero' ? 0.85 : 1); }
      if (mode === 'hero' && !queue.length) {
        let live = 0, bossAlive = false; for (const b of balls) if (!b.dead) { live++; if (b.boss) bossAlive = true; }
        if (!bossAlive && live <= (BB.isBoss(wave + 1) ? 0 : 2)) { waveT += dt; if (waveT > 0.9) { waveT = 0; nextWave(); } } else waveT = 0;
      }
      fire(dt);
    }
    recoil = Math.max(0, recoil - dt * 40); muzzle = Math.max(0, muzzle - dt);

    for (const u of bullets) { u.x += u.vx * dt; u.y += u.vy * dt; }
    compact(bullets, keepBullet);

    danger = 0;
    for (const b of balls) {
      b.flash = Math.max(0, b.flash - dt); b.sq = Math.max(0, b.sq - dt * 6); b.mouth = Math.max(0, b.mouth - dt * 1.5);
      const r = rad(b);
      if (frozen && state === 'play' && b.entering) {
        const stopX = b.vx > 0 ? r + 2 : W - r - 2;
        b.x += b.vx * dt;
        if ((b.vx > 0 && b.x >= stopX) || (b.vx < 0 && b.x <= stopX)) { b.x = stopX; b.entering = false; }
      } else if (!(frozen && state === 'play')) {
        b.vy += GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        const s = b.shape;
        if (s.style === 'rock') s.rot += b.vx * dt / r; else if (s.spin) s.rot += s.spin * dt;
        if (b.entering) { if (b.x > r && b.x < W - r) b.entering = false; }
        else if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); }
        else if (b.x > W - r) { b.x = W - r; b.vx = -Math.abs(b.vx); }
        if (b.y > GY - r) { b.y = GY - r; b.vy = -bounceV(b, r); b.sq = 1; }
        if (b.y < r + 60 && b.vy < 0) b.vy = 0;
        if (b.boss && state === 'play' && !b.entering) { b.minT -= dt; if (b.minT <= 0) { b.minT = 7; minion(b); } }
      }
      if (state === 'play') {
        const gap = Math.hypot(b.x - cx, b.y - (GY - 25)) - r - 25;
        danger = Math.max(danger, clamp(1 - gap / 110, 0, 1));
      }
    }

    if (state === 'play') {
      const d = st.dmg * (pw.power > 0 ? 2 : 1);
      for (const u of bullets) {
        for (const b of balls) {
          if (b.dead || b === u.last) continue;
          const r = rad(b) + 3, dx = u.x - b.x, dy = u.y - b.y;
          if (dx * dx + dy * dy < r * r) { hit(b, d); if (u.p > 0) { u.p--; u.last = b; } else { u.y = -99; break; } }
        }
      }
      if (invuln <= 0) for (const b of balls) {
        if (b.dead) continue;
        const r = rad(b) - 4, nx = clamp(b.x, cx - 22, cx + 22), ny = clamp(b.y, GY - 40, GY);
        if ((b.x - nx) ** 2 + (b.y - ny) ** 2 >= r * r) continue;
        if (pw.shield > 0 || shieldsLeft > 0) {
          if (pw.shield > 0) pw.shield = 0; else shieldsLeft--;
          invuln = 1.2; shake = 7; b.vy = -bounceV(b, rad(b)); b.vx = (b.x < cx ? -1 : 1) * Math.max(70, Math.abs(b.vx));
          burst(cx, GY - 30, ['#d6b8ff', '#b57bff'], 18, 220, 4); BB.Audio.sfx('shield'); vib(40);
          rings.push({x: cx, y: GY - 30, r: 20, max: 90, life: 0.4, t: 0, c: '#d6b8ff'}); say('الدرع صدّ الضربة', '#d6b8ff', cx, GY - 90);
        } else die();
        break;
      }
    }
    compact(balls, keepBall);

    for (const it of items) {
      it.life -= dt; it.vy += 420 * dt; it.y += it.vy * dt;
      if (it.y > GY - 14) { it.y = GY - 14; it.vy = 0; }
      if (state === 'play' && Math.abs(it.x - cx) < 30 && it.y > GY - 78) { it.life = 0; applyPower(it.type); }
    }
    compact(items, keepLife);

    for (const c of coins) {
      c.life -= dt; const dx = cx - c.x, dy = GY - 22 - c.y, dist = Math.hypot(dx, dy) || 1;
      if (state === 'clear' || (state === 'play' && dist < st.magnet)) { c.x += dx / dist * 560 * dt; c.y += dy / dist * 560 * dt; }
      else {
        c.vy += 700 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.y > GY - 7) { c.y = GY - 7; c.vy *= -0.45; c.vx *= 0.7; }
        if (c.x < 7 || c.x > W - 7) { c.vx = -c.vx; c.x = clamp(c.x, 7, W - 7); }
      }
      if (state !== 'dead' && dist < 24) collect(c);
    }
    compact(coins, keepLife);
    stepFx(dt);

    if (mode === 'level' && state === 'play' && !queue.length && !balls.length) { state = 'clear'; endT = 1.6; BB.Audio.sfx('win'); confetti(); vib(30); }
    if (state === 'clear' || state === 'dead') {
      endT -= dtReal;
      if (endT <= 0 && (state === 'dead' || !coins.length || endT < -1.5)) {
        const sv = BB.save;
        if (state === 'clear') {
          for (const c of coins) collect(c); coins = []; landFlyers(true);
          sv.level = level + 1; sv.best = Math.max(sv.best, sv.level); result = 'clear';
          sv.lvBest[level] = Math.max(sv.lvBest[level] || 0, Math.floor(score));
        } else { landFlyers(true); result = mode === 'hero' ? 'hero' : 'over'; }
        if (mode === 'hero') {
          Gm.heroRecord = wave > (sv.hero.wave || 0) || (wave === sv.hero.wave && score > sv.hero.score);
          if (wave > (sv.hero.wave || 0)) sv.hero.wave = wave;
          if (score > (sv.hero.score || 0)) sv.hero.score = Math.floor(score);
        }
        sv.stats.maxCombo = Math.max(sv.stats.maxCombo, bestCombo);
        state = 'done';
        if (Gm.onEnd) Gm.onEnd(result);
      }
    }
  }
  function stepFx(dt) {
    for (const p of parts) {
      p.life -= dt;
      if (p.k === 3) continue;
      if (p.k === 5) { p.vx += Math.sin(p.life * 4 + p.rot) * 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; continue; }
      if (p.k === 2) { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; p.x += p.vx * dt; p.y += p.vy * dt; continue; }
      p.vy += (p.k === 4 ? 120 : 600) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.rot != null) p.rot += p.vr * dt;
      if (p.y > GY) { p.y = GY; p.vy *= -0.3; p.vx *= 0.6; }
    }
    compact(parts, keepLife);
    for (const g of rings) g.t += dt;
    compact(rings, keepRing);
    for (const t of texts) { t.t -= dt; t.y -= 45 * dt; }
    compact(texts, keepText);
  }
  /* خلف القوائم: كرات زخرفية تقفز بهدوء */
  function idle(dt) {
    time += dt; idleT -= dt;
    if (idleT <= 0 && balls.length < 3) {
      idleT = 2.5; const left = Math.random() < 0.5, t = 1 + ((Math.random() * 3) | 0);
      const b = newBall(t, [0, 3, 8, 15][t], left ? -R[t] : W + R[t], rnd(120, 220), (left ? 1 : -1) * rnd(40, 60), 0); b.entering = true; balls.push(b);
    }
    for (const b of balls) {
      const r = rad(b); b.vy += GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.sq = Math.max(0, b.sq - dt * 6);
      const s = b.shape; if (s.style === 'rock') s.rot += b.vx * dt / r; else if (s.spin) s.rot += s.spin * dt;
      if (b.entering) { if (b.x > r && b.x < W - r) b.entering = false; }
      else if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); }
      else if (b.x > W - r) { b.x = W - r; b.vx = -Math.abs(b.vx); }
      if (b.y > GY - r) { b.y = GY - r; b.vy = -bounceV(b, r); b.sq = 1; }
    }
    stepFx(dt);
  }

  /* ---------- الرسم (طبقة اللعب فقط؛ الخلفية والمؤثرات الكاملة طبقات مستقلة) ---------- */
  Gm.draw = function (c, k, cw, ch) {
    const A = BB.Art;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch);
    const sx = shake ? rnd(-shake, shake) : 0, sy = shake ? rnd(-shake, shake) : 0;
    c.setTransform(k, 0, 0, k, sx * k, sy * k);
    const frozen = pw.freeze > 0 && state === 'play';
    if (bullets.length) {
      const col = skin.bullet;
      c.fillStyle = col + '40'; c.beginPath(); for (const u of bullets) c.rect(u.x - 3, u.y, 6, 26); c.fill();
      c.fillStyle = col; c.beginPath(); for (const u of bullets) c.rect(u.x - 1.5, u.y, 3, 13); c.fill();
    }
    for (const b of balls) {
      const r = rad(b);
      if (b.sq > 0.02 || b.flash > 0) {
        const s = 1 + (b.flash > 0 ? 0.05 : 0), sxq = s * (1 + 0.16 * b.sq), syq = s * (1 - 0.16 * b.sq);
        c.save(); c.translate(b.x, b.y + r); c.scale(sxq, syq); c.translate(-b.x, -(b.y + r)); A.drawBall(c, b, r, GY, time, frozen, cx); c.restore();
      } else A.drawBall(c, b, r, GY, time, frozen, cx);
    }
    for (const g of rings) {
      const p = g.t / g.life; c.globalAlpha = (1 - p) * 0.8; c.strokeStyle = g.c; c.lineWidth = 4 * (1 - p) + 1;
      c.beginPath(); c.arc(g.x, g.y, g.r + (g.max - g.r) * (1 - (1 - p) ** 3), 0, 6.283); c.stroke();
    }
    c.globalAlpha = 1;
    for (const it of items) { c.globalAlpha = it.life < 2 && Math.floor(it.life * 8) % 2 ? 0.35 : 1; A.blit(c, A.powerSprite(it.type), it.x, it.y + Math.sin(time * 5 + it.x) * 2); }
    const coinS = A.coinSprite();
    for (const co of coins) { c.globalAlpha = Math.min(1, co.life); A.blit(c, coinS, co.x, co.y); }
    c.globalAlpha = 1;
    if (muzzle > 0 && state === 'play') A.blit(c, A.muzzleSprite(), cx, GY - 64);
    if (!died) {
      const cs = A.cannonSprites(skin), al = invuln > 0 && state === 'play' && Math.floor(invuln * 10) % 2 ? 0.45 : 1;
      c.globalAlpha = al;
      A.blit(c, cs.barrel, cx, GY + recoil); A.blit(c, cs.body, cx, GY);
      A.drawCannon(c, skin, cx, GY, {part: 'wheels', wheel: cx / 11, t: time, alpha: al, shield: state !== 'idle' && (pw.shield > 0 || shieldsLeft > 0)});
      c.globalAlpha = 1;
    }
    drawParts(c);
    c.setTransform(k, 0, 0, k, 0, 0);
    for (const f of flyers) {
      const e = f.t * f.t * (3 - 2 * f.t), x = f.x + (coinTarget.x - f.x) * e, y = f.y + (coinTarget.y - f.y) * e - Math.sin(f.t * Math.PI) * 60;
      A.blit(c, coinS, x, y);
    }
    for (const t of texts) { c.globalAlpha = clamp(t.t * 1.6, 0, 1); if (t.num) A.num(c, t.text, t.x, t.y, 15, t.color); else A.text(c, t.text, t.x, t.y, t.big ? 30 : 16, t.color); }
    c.globalAlpha = 1;
    if (combo >= 10 && state === 'play') {
      const m = comboMul(), x = 48, y = 150, p = clamp(comboT / COMBO_GAP, 0, 1);
      c.fillStyle = 'rgba(13,17,48,.8)'; c.beginPath(); c.arc(x, y, 30, 0, 6.283); c.fill();
      c.strokeStyle = m > 1 ? '#ffd34a' : '#8d95d6'; c.lineWidth = 3.5; c.beginPath(); c.arc(x, y, 30, -1.5708, -1.5708 + p * 6.283); c.stroke();
      A.num(c, String(combo), x, y - 4, 17); A.num(c, 'x' + m.toFixed(1), x, y + 13, 11, m > 1 ? '#ffd34a' : '#aab3d6');
    }
    if (banner) {
      const p = 1 - banner.t / banner.max, sc = p < 0.15 ? 1.5 - p / 0.15 * 0.5 : 1;
      c.globalAlpha = clamp(banner.t * 1.6, 0, 1) * clamp(p / 0.08, 0, 1);
      c.save(); c.translate(W / 2, H * 0.36); c.scale(sc, sc); A.text(c, banner.text, 0, 0, 34, banner.boss ? '#ff5d73' : '#ffffff'); c.restore();
    }
    c.globalAlpha = 1;
  };
  function drawParts(c) {
    const A = BB.Art;
    for (const p of parts) {
      const a = clamp(p.life / p.max * 1.5, 0, 1);
      if (p.k === 3) {                                         // وهج الانفجار
        const q = 1 - p.life / p.max, s = p.s * (0.4 + q * 0.8);
        c.save(); if (!A.lite) c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - q) * (1 - q) * 0.75;
        c.drawImage(A.glowSprite(p.c).cv, p.x - s, p.y - s, s * 2, s * 2); c.restore(); continue;
      }
      c.globalAlpha = a; c.fillStyle = p.c;
      if (p.k === 1) {                                         // شظية مثلثة دوّارة
        const cs = Math.cos(p.rot) * p.s, sn = Math.sin(p.rot) * p.s;
        c.beginPath(); c.moveTo(p.x + cs, p.y + sn); c.lineTo(p.x - sn * 0.8 - cs * 0.5, p.y + cs * 0.8 - sn * 0.5); c.lineTo(p.x + sn * 0.6 - cs * 0.6, p.y - cs * 0.6 - sn * 0.6); c.fill();
      } else if (p.k === 2) {                                  // شرارة ممتدة باتجاه الحركة
        c.strokeStyle = p.c; c.lineWidth = p.s; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); c.stroke();
      } else if (p.k === 4) {                                  // نجمة لامعة
        const s = p.s * a; c.beginPath(); c.moveTo(p.x, p.y - s); c.lineTo(p.x + s * 0.25, p.y - s * 0.25); c.lineTo(p.x + s, p.y); c.lineTo(p.x + s * 0.25, p.y + s * 0.25);
        c.lineTo(p.x, p.y + s); c.lineTo(p.x - s * 0.25, p.y + s * 0.25); c.lineTo(p.x - s, p.y); c.lineTo(p.x - s * 0.25, p.y - s * 0.25); c.fill();
      } else if (p.k === 5) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); }
      else c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    c.globalAlpha = 1;
  }
})(window.BB);
