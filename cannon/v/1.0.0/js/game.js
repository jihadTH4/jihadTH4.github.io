/* المحرك: الفيزياء، الإطلاق، التصادم، القدرات، الزعيم، السلاسل، والمؤثرات */
(function (BB) {
  'use strict';
  const Gm = BB.Game = {};
  const {clamp, rnd} = BB;
  const W = BB.W, GRAV = 560, BV = 900;
  const R = [0, 17, 25, 35, 47, 74];          // نصف القطر الأساسي لكل درجة (5 = الزعيم)
  const MULT = [0, 1, 1.8, 3, 4.6];
  const COMBO_GAP = 0.9;                      // ثوانٍ دون ضربة تنهي السلسلة
  let H = 700, GY = 630;

  let state = 'idle', map = BB.MAPS[0], skin = BB.SKINS[0], st = null, level = 1, shape = null;
  let cx = W / 2, balls = [], bullets = [], coins = [], parts = [], items = [], texts = [], queue = [], rings = [], flyers = [];
  let total = 1, done = 0, spawnT = 0, fireAcc = 0, alt = 1, recoil = 0, muzzle = 0, invuln = 0, shake = 0, endT = 0;
  let earned = 0, time = 0, shieldsLeft = 0, banner = null, died = false, revived = false, result = '';
  let coinUnit = 1, coinCarry = 0, combo = 0, comboT = 0, bestCombo = 0, slowT = 0, flash = 0, danger = 0, idleT = 0;
  let coinTarget = {x: 300, y: 20}, bumps = 0;
  const pw = {}, pwMax = {};
  const pick = a => a[(Math.random() * a.length) | 0];
  const rad = b => R[b.t] * (b.boss ? 0.75 + 0.25 * b.hp / b.max : 0.6 + 0.4 * b.hp / b.max);
  const comboMul = () => 1 + Math.min(0.5, Math.floor(combo / 25) * 0.1);
  const vib = ms => { if (BB.Native) BB.Native.vibrate(ms); else try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  function childSpec(t, hp, boss) {
    if (boss) return {t: 3, hp: hp / 8};
    if (t > 1) return {t: t - 1, hp: hp / 2};
    return null;
  }
  const bounceV = (b, r) => Math.sqrt(2 * GRAV * (b.boss ? Math.min(230, GY - r - 110) : Math.min(200 + b.t * 75, GY - r - 90)));
  /* وزن العملات لكل قطعة: الدرجة + 1، والزعيم 14 */
  const pieceW = (t, boss) => boss ? 14 : t + 1;
  function weightOf(t, boss) { const c = childSpec(t, 1, boss); return pieceW(t, boss) + (c ? 2 * weightOf(c.t, false) : 0); }
  /* مجموع الصلابة لكرة مع كل ما ينقسم عنها (لكل وحدة من رقمها): العادية = الدرجة، والزعيم = 1.75 */
  const subTotal = (t, boss) => boss ? 1 + 2 * 3 / 8 : t;

  /* ---------- واجهة المحرك ---------- */
  Gm.resize = (h, gy) => { H = h; GY = gy; cx = clamp(cx, 26, W - 26); };
  Gm.setLook = () => { map = BB.map(BB.save.map); skin = BB.skin(BB.save.skin); };
  Gm.idle = () => { Gm.setLook(); clearAll(); state = 'idle'; cx = W / 2; died = false; idleT = 0; };
  Gm.state = () => state;
  Gm.result = () => result;
  Gm.earned = () => Math.floor(earned);
  Gm.progress = () => clamp(done / total, 0, 1);
  Gm.level = () => level;
  Gm.combo = () => combo;
  Gm.bestCombo = () => bestCombo;
  Gm.powers = () => BB.POWER_KEYS.filter(k => pw[k] > 0).map(k => ({k, f: pw[k] / pwMax[k]}));
  Gm.boss = () => (state === 'idle' ? null : balls.find(b => b.boss) || null);
  Gm.setX = x => { cx = clamp(x, 26, W - 26); };
  Gm.x = () => cx;
  Gm.setCoinTarget = (x, y) => { coinTarget = {x, y}; };
  Gm.bumps = () => bumps;
  Gm.canRevive = () => !revived;
  Gm.debug = {
    get balls() { return balls.length; }, get xs() { return balls.map(b => [Math.round(b.x), Math.round(b.y), b.entering]); }, get total() { return total; }, get done() { return done; }, get items() { return items.length; },
    set inv(v) { invuln = v; }, give(k) { applyPower(k); }, drop(k) { items.push({type: k, x: cx, y: GY - 120, vy: 0, life: 9}); },
    kill() { for (const b of balls) { b.x = cx; b.y = GY - 30; b.vy = 0; } invuln = 0; pw.shield = 0; shieldsLeft = 0; }
  };

  function clearAll() {
    balls = []; bullets = []; coins = []; parts = []; items = []; texts = []; queue = []; rings = []; flyers = [];
    banner = null; combo = 0; comboT = 0; slowT = 0; flash = 0; danger = 0;
    for (const k of BB.POWER_KEYS) { pw[k] = 0; pwMax[k] = 1; }
  }

  /* بناء المرحلة: الصلابة الكلية هدف محدد، ثم تُوزَّع على الكرات حسب درجاتها */
  Gm.start = function () {
    const sv = BB.save; Gm.setLook(); level = sv.level;
    st = {
      rate: BB.fireRate(sv.rate) * (skin.rate || 1),
      dmg: BB.dmgOf(sv.dmg) * (skin.dmg || 1),
      streams: skin.streams || 1, pierce: skin.pierce || 0,
      magnet: 75 * (skin.magnet || 1),
      dur: BB.durMul(sv.dur) * (skin.dur || 1),
      drop: 0.09 * (skin.drop || 1)
    };
    clearAll();
    shieldsLeft = skin.shield || 0;
    shape = BB.levelShape(level);
    const target = BB.levelTotal(level);
    if (BB.isBoss(level)) {
      const side = Math.max(1, shape.maxT - 1);
      const sideHp = target * 0.4 / (2 * subTotal(side));
      queue.push({t: 5, boss: true, hp: target * 0.6 / subTotal(5, true)});
      queue.push({t: side, hp: sideHp}, {t: side, hp: sideHp});
    } else {
      const list = [];
      for (let i = 0; i < shape.count; i++) list.push({t: Math.max(1, shape.maxT - (i % 3 === 2 ? 1 : 0)), w: rnd(0.85, 1.15)});
      for (let i = list.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [list[i], list[j]] = [list[j], list[i]]; }
      const denom = list.reduce((s, b) => s + subTotal(b.t) * MULT[b.t] * b.w, 0);
      for (const b of list) queue.push({t: b.t, hp: target * MULT[b.t] * b.w / denom});
    }
    total = queue.reduce((s, q) => s + q.hp * subTotal(q.t, q.boss), 0);
    const wsum = queue.reduce((s, q) => s + weightOf(q.t, q.boss), 0);
    coinUnit = BB.levelIncome(level) * map.coin * (skin.coin || 1) / wsum;
    coinCarry = 0; done = 0;
    spawnT = 0.5; invuln = 1.5; earned = 0; cx = W / 2; fireAcc = 0; time = 0; died = false; revived = false; result = ''; bestCombo = 0;
    banner = {text: BB.isBoss(level) ? 'مرحلة الزعيم ' + level : 'المرحلة ' + level, t: 1.6, max: 1.6, boss: BB.isBoss(level)};
    state = 'play';
  };

  function newBall(t, hp, x, y, vx, vy, c, boss) {
    return {t, hp, max: hp, boss: !!boss, x, y, vx, vy, c: c || pick(map.pal), shape: BB.Art.makeShape(map.shape),
            entering: false, flash: 0, dead: false, sq: 0, minT: 4};
  }
  function spawn(q) {
    const left = Math.random() < 0.5, r = R[q.t], sp = q.boss ? 48 : shape.speed * rnd(0.85, 1.15);
    const b = newBall(q.t, q.hp, left ? -r : W + r, q.boss ? 175 : rnd(110, 190), (left ? 1 : -1) * sp, 0, null, q.boss);
    b.entering = true; balls.push(b);
    if (q.boss) { banner = {text: 'الزعيم قادم', t: 2.2, max: 2.2, boss: true}; shake = 7; BB.Audio.sfx('boss'); BB.Audio.setTrack(map.id, 'boss'); vib(60); }
  }
  function minion(b) {
    const hp = Math.max(1, b.max * 0.03); total += hp;
    balls.push(newBall(1, hp, clamp(b.x, R[1], W - R[1]), b.y + R[5] * 0.4, rnd(60, 95) * (Math.random() < 0.5 ? -1 : 1), -160));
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

  /* ---------- الضرب والتحطيم ---------- */
  function burst(x, y, cols, n, sp, sz) {
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(60, sp); parts.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: rnd(0.4, 0.9), max: 0.9, c: cols[i % cols.length], s: rnd(2, sz)}); }
  }
  function confetti() {
    const cols = ['#ffd34a', '#ff5d73', '#3ddc97', '#4aa8ff', '#b57bff', '#ffffff'];
    for (let i = 0; i < 70; i++) parts.push({x: rnd(0, W), y: rnd(-60, -10), vx: rnd(-40, 40), vy: rnd(40, 160), life: rnd(1.6, 2.6), max: 2.6, c: cols[i % 6], s: rnd(4, 7), rot: rnd(0, 6), vr: rnd(-8, 8), conf: true});
  }
  function say(text, color, x, y, big) { texts.push({text, color, x: clamp(x, 70, W - 70), y, t: 1.3, big}); }
  function hit(b, d) {
    const a = Math.min(d, b.hp); b.hp -= a; done += a; b.flash = 0.06; if (!b.boss) b.vy -= 2.5;
    combo++; comboT = COMBO_GAP; if (combo > bestCombo) bestCombo = combo;
    if (Math.random() < 0.35) parts.push({x: b.x + rnd(-6, 6), y: b.y + rad(b) * 0.8, vx: rnd(-60, 60), vy: rnd(40, 120), life: 0.25, max: 0.25, c: '#ffe7a3', s: 2});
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
    const rr = R[b.t];
    burst(b.x, b.y, b.c, b.boss ? 60 : 10 + b.t * 5, b.boss ? 380 : 260, b.boss ? 7 : 4 + b.t);
    rings.push({x: b.x, y: b.y, r: rr * 0.6, max: rr * (b.boss ? 4 : 2.2), life: b.boss ? 0.7 : 0.35, t: 0, c: b.c[0]});
    shake = Math.max(shake, b.boss ? 18 : 3 + b.t * 1.5);
    BB.save.stats.destroyed++;
    /* العملات: قيمة القطعة بالضبط مع حمل الكسور، ومضاعف السلسلة */
    const val = pieceW(b.t, b.boss) * coinUnit * comboMul() + coinCarry;
    const whole = Math.floor(val); coinCarry = val - whole;
    const n = Math.min(whole, b.boss ? 14 : b.t + 1);
    for (let i = 0; i < n; i++) coins.push({x: b.x, y: b.y, vx: rnd(-110, 110), vy: rnd(-300, -120), life: 7, v: Math.floor(whole / n) + (i < whole % n ? 1 : 0)});
    if (b.boss) { dropItem(b.x - 24, b.y); dropItem(b.x + 24, b.y); }
    else if (Math.random() < st.drop) dropItem(b.x, b.y);
    const c = childSpec(b.t, b.max, b.boss);
    if (c) for (const s of [-1, 1]) balls.push(newBall(c.t, c.hp, clamp(b.x + s * rr * 0.4, R[c.t], W - R[c.t]), Math.min(b.y, GY - R[c.t] - 4), s * rnd(65, 95), -300, b.boss ? null : b.c));
    if (b.boss) {
      BB.save.stats.bosses++; slowT = 0.9; flash = 0.5; vib(120);
      BB.Audio.sfx('bossDie'); BB.Audio.setTrack(map.id, 'game'); say('هزمت الزعيم', '#ffd34a', W / 2, H * 0.4, true);
    } else BB.Audio.sfx('pop', b.t);
    if (!queue.length && balls.every(x => x.dead)) slowT = Math.max(slowT, 0.6);     // لقطة الضربة الأخيرة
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
  /* الاستمرار بعد الخسارة: مرة واحدة في كل مرحلة، يدفع الكرات بعيداً ويمنح حماية مؤقتة */
  Gm.revive = function () {
    if (revived || state !== 'done' || result !== 'over') return false;
    revived = true; died = false; state = 'play'; result = ''; invuln = 2.5; BB.save.stats.revives++;
    for (const b of balls) { const r = rad(b); b.vy = -bounceV(b, r); if (Math.abs(b.x - cx) < 140) b.vx = (b.x < cx ? -1 : 1) * Math.max(80, Math.abs(b.vx)); }
    rings.push({x: cx, y: GY - 30, r: 10, max: 220, life: 0.6, t: 0, c: '#d6b8ff'}); shake = 8;
    BB.Audio.setTrack(map.id, Gm.boss() ? 'boss' : 'game'); BB.Audio.sfx('shield');
    return true;
  };
  function collect(c) { c.life = 0; flyers.push({x: c.x, y: c.y, v: c.v, t: 0}); BB.Audio.sfx('coin'); }
  function landFlyers(all) {
    for (const f of flyers) if (all || f.t >= 1) { BB.save.coins += f.v; BB.save.stats.earned += f.v; earned += f.v; bumps++; f.t = 1; }
    flyers = flyers.filter(f => f.t < 1);
  }

  /* ---------- التحديث ---------- */
  Gm.update = function (dtReal, holding, dir) {
    shake = Math.max(0, shake - dtReal * 30);
    flash = Math.max(0, flash - dtReal);
    for (const f of flyers) f.t += dtReal * 2.2;
    landFlyers(false);
    if (state === 'idle') { idle(dtReal); return; }
    if (state === 'done') { time += dtReal; stepFx(dtReal); return; }
    if (state === 'play' && !holding) return;            // العالم يتجمد عند رفع الإصبع
    let dt = dtReal;
    if (slowT > 0) { slowT -= dtReal; dt *= 0.3; }
    time += dt;
    if (banner) { banner.t -= dtReal; if (banner.t <= 0) banner = null; }
    const frozen = pw.freeze > 0;

    if (state === 'play') {
      if (dir) cx = clamp(cx + dir * 330 * dt, 26, W - 26);
      invuln = Math.max(0, invuln - dt);
      for (const k of BB.POWER_KEYS) if (pw[k] > 0) pw[k] = Math.max(0, pw[k] - dt);
      comboT -= dt; if (comboT <= 0 && combo) { if (combo >= 25) say('سلسلة ' + combo, '#ffd34a', W / 2, H * 0.3); combo = 0; }
      /* الظهور يستمر حتى أثناء التجميد: الكرة الجديدة تدخل من الجانب ثم تتجمد هناك */
      spawnT -= dt;
      if (queue.length && (spawnT <= 0 || balls.length === 0)) { const q = queue.shift(); spawn(q); spawnT = q.boss ? 6 : shape.gap; }
      fire(dt);
    }
    recoil = Math.max(0, recoil - dt * 40); muzzle = Math.max(0, muzzle - dt);

    for (const u of bullets) { u.x += u.vx * dt; u.y += u.vy * dt; }
    bullets = bullets.filter(u => u.y > -20 && u.x > -20 && u.x < W + 20);

    danger = 0;
    for (const b of balls) {
      b.flash = Math.max(0, b.flash - dt); b.sq = Math.max(0, b.sq - dt * 6);
      const r = rad(b);
      if (frozen && state === 'play' && b.entering) {
        /* أثناء التجميد: تنزلق أفقياً حتى تظهر كاملة عند الحافة ثم تتوقف */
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
        const r = rad(b) - 3, nx = clamp(b.x, cx - 22, cx + 22), ny = clamp(b.y, GY - 40, GY);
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
    balls = balls.filter(b => !b.dead);

    for (const it of items) {
      it.life -= dt; it.vy += 420 * dt; it.y += it.vy * dt;
      if (it.y > GY - 14) { it.y = GY - 14; it.vy = 0; }
      if (state === 'play' && Math.abs(it.x - cx) < 30 && it.y > GY - 78) { it.life = 0; applyPower(it.type); }
    }
    items = items.filter(it => it.life > 0);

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
    coins = coins.filter(c => c.life > 0);
    stepFx(dt);

    if (state === 'play' && !queue.length && !balls.length) { state = 'clear'; endT = 1.6; BB.Audio.sfx('win'); confetti(); vib(30); }
    if (state === 'clear' || state === 'dead') {
      endT -= dtReal;
      if (endT <= 0 && (state === 'dead' || !coins.length || endT < -1.5)) {
        if (state === 'clear') {
          for (const c of coins) collect(c); coins = []; landFlyers(true);
          BB.save.level = level + 1; BB.save.best = Math.max(BB.save.best, BB.save.level); result = 'clear';
        } else { landFlyers(true); result = 'over'; }
        BB.save.stats.maxCombo = Math.max(BB.save.stats.maxCombo, bestCombo);
        state = 'done';
        if (Gm.onEnd) Gm.onEnd(result);
      }
    }
  };
  function stepFx(dt) {
    for (const p of parts) {
      p.life -= dt;
      if (p.conf) { p.vx += Math.sin(p.life * 4 + p.rot) * 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; continue; }
      p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > GY) { p.y = GY; p.vy *= -0.3; p.vx *= 0.6; }
    }
    parts = parts.filter(p => p.life > 0);
    for (const g of rings) g.t += dt;
    rings = rings.filter(g => g.t < g.life);
    for (const t of texts) { t.t -= dt; t.y -= 40 * dt; }
    texts = texts.filter(t => t.t > 0);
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

  /* ---------- الرسم ---------- */
  Gm.draw = function (c, k, bg) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg, 0, 0);
    const sx = shake ? rnd(-shake, shake) : 0, sy = shake ? rnd(-shake, shake) : 0;
    c.setTransform(k, 0, 0, k, sx * k, sy * k);
    const frozen = pw.freeze > 0 && state === 'play';
    /* الطلقات بذيل متوهج */
    c.fillStyle = skin.bullet + '33'; for (const u of bullets) c.fillRect(u.x - 3, u.y, 6, 26);
    c.fillStyle = skin.bullet + '77'; for (const u of bullets) c.fillRect(u.x - 2.5, u.y - 2, 5, 16);
    c.fillStyle = skin.bullet; for (const u of bullets) c.fillRect(u.x - 1.5, u.y, 3, 12);
    for (const b of balls) {
      const r = rad(b), s = 1 + (b.flash > 0 ? 0.05 : 0);
      const sxq = s * (1 + 0.16 * b.sq), syq = s * (1 - 0.16 * b.sq);
      if (sxq !== 1 || syq !== 1) { c.save(); c.translate(b.x, b.y + r); c.scale(sxq, syq); c.translate(-b.x, -(b.y + r)); BB.Art.drawBall(c, b, r, GY, time, frozen, cx); c.restore(); }
      else BB.Art.drawBall(c, b, r, GY, time, frozen, cx);
    }
    for (const g of rings) {
      const p = g.t / g.life; c.globalAlpha = (1 - p) * 0.8; c.strokeStyle = g.c; c.lineWidth = 4 * (1 - p) + 1;
      c.beginPath(); c.arc(g.x, g.y, g.r + (g.max - g.r) * (1 - (1 - p) ** 3), 0, 6.283); c.stroke();
    }
    c.globalAlpha = 1;
    for (const it of items) BB.Art.drawPower(c, it.type, it.x, it.y + Math.sin(time * 5 + it.x) * 2, 14, it.life < 2 ? (Math.floor(it.life * 8) % 2 ? 0.35 : 1) : 1, time);
    for (const co of coins) { c.globalAlpha = Math.min(1, co.life); BB.Art.drawCoin(c, co.x, co.y, 7); }
    c.globalAlpha = 1;
    if (muzzle > 0 && state === 'play') {
      const g = c.createRadialGradient(cx, GY - 64, 0, cx, GY - 64, 16); g.addColorStop(0, '#fff8d0'); g.addColorStop(1, '#ffb34700');
      c.fillStyle = g; c.beginPath(); c.arc(cx, GY - 64, 16, 0, 6.283); c.fill();
    }
    if (!died) BB.Art.drawCannon(c, skin, cx, GY, {recoil, wheel: cx / 11, t: time, shield: state !== 'idle' && (pw.shield > 0 || shieldsLeft > 0),
      alpha: invuln > 0 && state === 'play' && Math.floor(invuln * 10) % 2 ? 0.45 : 1});
    for (const p of parts) {
      c.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1); c.fillStyle = p.c;
      if (p.conf) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); }
      else c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    c.globalAlpha = 1;
    c.setTransform(k, 0, 0, k, 0, 0);
    /* العملات الطائرة إلى العداد */
    for (const f of flyers) {
      const e = f.t * f.t * (3 - 2 * f.t), x = f.x + (coinTarget.x - f.x) * e, y = f.y + (coinTarget.y - f.y) * e - Math.sin(f.t * Math.PI) * 60;
      BB.Art.drawCoin(c, x, y, 7 - f.t * 2);
    }
    if (frozen) { c.fillStyle = '#9be7ff14'; c.fillRect(0, 0, W, H); }
    if (danger > 0.05 && state === 'play') {
      const g = c.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, H * 0.8);
      g.addColorStop(0, 'rgba(255,42,74,0)'); g.addColorStop(1, `rgba(255,42,74,${(danger * 0.45 * (0.75 + 0.25 * Math.sin(time * 14))).toFixed(3)})`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    if (flash > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(0.7, flash).toFixed(3)})`; c.fillRect(0, 0, W, H); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.lineJoin = 'round';
    for (const t of texts) {
      c.globalAlpha = clamp(t.t * 1.5, 0, 1); c.font = `900 ${t.big ? 30 : 16}px Cairo, Tahoma, sans-serif`;
      c.lineWidth = 4; c.strokeStyle = '#000000aa'; c.strokeText(t.text, t.x, t.y); c.fillStyle = t.color; c.fillText(t.text, t.x, t.y);
    }
    if (combo >= 10 && state === 'play') {
      const m = comboMul(), x = 48, y = 150, p = clamp(comboT / COMBO_GAP, 0, 1);
      c.globalAlpha = 0.95; c.fillStyle = '#0d1130cc'; c.beginPath(); c.arc(x, y, 30, 0, 6.283); c.fill();
      c.strokeStyle = m > 1 ? '#ffd34a' : '#8d95d6'; c.lineWidth = 3.5; c.beginPath(); c.arc(x, y, 30, -1.5708, -1.5708 + p * 6.283); c.stroke();
      c.fillStyle = '#fff'; c.font = '900 17px Cairo, Tahoma, sans-serif'; c.direction = 'ltr'; c.fillText(String(combo), x, y - 4);
      c.font = '800 11px Cairo, Tahoma, sans-serif'; c.fillStyle = m > 1 ? '#ffd34a' : '#aab3d6'; c.fillText('x' + m.toFixed(1), x, y + 13);
      c.direction = 'rtl';
    }
    if (banner) {
      const p = 1 - banner.t / banner.max, sc = p < 0.15 ? 1.5 - p / 0.15 * 0.5 : 1;
      c.globalAlpha = clamp(banner.t * 1.6, 0, 1) * clamp(p / 0.08, 0, 1);
      c.save(); c.translate(W / 2, H * 0.36); c.scale(sc, sc);
      c.font = '900 34px Cairo, Tahoma, sans-serif'; c.lineWidth = 6; c.strokeStyle = '#000000aa'; c.strokeText(banner.text, 0, 0);
      c.fillStyle = banner.boss ? '#ff5d73' : '#ffffff'; c.fillText(banner.text, 0, 0); c.restore();
    }
    c.globalAlpha = 1;
  };
})(window.BB);
