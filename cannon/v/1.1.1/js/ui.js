/* الواجهة: الشاشات، المتجر، المهام، المكافأة اليومية، التحديثات، التحكم، والحلقة الرئيسية */
(function (BB) {
  'use strict';
  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d'), bgc = $('bgc'), bgx = bgc.getContext('2d', {alpha: false}), Gm = BB.Game, S = BB.save, A = BB.Audio, W = BB.W, N = BB.Native;
  let H = 700, GY = 630, k = 1, dpr = 1;
  const offBg = {};
  /* الجودة: نسبة دقة طبقة اللعب. الخلفية تبقى بالدقة الكاملة لأنها تُرسم مرة واحدة */
  const QS = [1, 0.8, 0.66, 0.55], GFX = {auto: 'تلقائية', high: 'عالية', mid: 'متوازنة', low: 'سريعة'};
  const gfxLvl = () => S.gfx === 'high' ? 0 : S.gfx === 'mid' ? 1 : S.gfx === 'low' ? 3 : Math.min(3, Math.max(0, S.gfxLvl | 0));
  let bgMap = '', screen = 'home', ret = 'home', paused = false, lastRes = 'clear', confirmId = null, confirmTimer = 0;
  let reviveTimer = 0, ptr = null; const keys = new Set();
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));

  /* ---------- القياس والخلفية ---------- */
  function resize() {
    const r = $('app').getBoundingClientRect(); if (!r.width || !r.height) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const q = QS[gfxLvl()];
    H = r.height / r.width * W; GY = H - Math.max(64, H * 0.09);
    const qb = gfxLvl() >= 2 ? Math.max(q, 0.5) : 1;
    bgc.width = Math.round(r.width * dpr * qb); bgc.height = Math.round(r.height * dpr * qb);
    cv.width = Math.round(r.width * dpr * q); cv.height = Math.round(r.height * dpr * q);
    k = cv.width / W;
    if (BB.Art.k !== k) { BB.Art.k = k; BB.Art.clearCache(); }
    BB.Art.lite = gfxLvl() >= 2;
    Gm.resize(H, GY); buildBg(); coinTarget();
  }
  function buildBg() {
    const kb = bgc.width / W; bgx.setTransform(kb, 0, 0, kb, 0, 0); BB.Art.paintBg(bgx, W, H, GY, S.map); bgMap = S.map;
  }
  function coinTarget() {
    const a = $('app').getBoundingClientRect(), r = $('hCoinI').getBoundingClientRect();
    if (r.width) Gm.setCoinTarget((r.left + r.width / 2 - a.left) * W / a.width, (r.top + r.height / 2 - a.top) * W / a.width);
  }

  /* ---------- اليوم والمكافأة اليومية والمهام ---------- */
  const pad = n => (n < 10 ? '0' : '') + n;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dayNum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  function daily() {
    const t = today(), last = S.daily.last;
    if (last && dayNum(t) <= dayNum(last)) return {ready: false, day: Math.max(0, (S.daily.streak - 1) % 7)};   // أُخذت اليوم أو رجع تاريخ الجهاز للخلف
    const cont = !!last && dayNum(t) - dayNum(last) === 1;
    return {ready: true, day: cont ? S.daily.streak % 7 : 0, cont};
  }
  function claimDaily() {
    const d = daily(); if (!d.ready) return 0;
    const v = BB.dailyReward(d.day, S.best);
    S.coins += v; S.stats.earned += v; S.daily = {last: today(), streak: (d.cont ? S.daily.streak : 0) + 1}; BB.persist();
    return v;
  }
  const statVal = m => m.stat === 'best' ? S.best : m.stat === 'skins' ? S.skins.length : m.stat === 'maps' ? S.maps.length : (S.stats[m.stat] || 0);
  const misTier = m => Math.min(S.mis[m.id] || 0, m.tiers.length);
  const claimable = m => misTier(m) < m.tiers.length && statVal(m) >= m.tiers[misTier(m)];
  const missionsReady = () => BB.MISSIONS.filter(claimable).length;

  /* ---------- التحديثات ---------- */
  const U = {status: 'idle', m: null, prog: 0, err: ''};
  const cmpVer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
  const verOk = v => typeof v === 'string' && /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v);
  function checkUpdate(silent) {
    if (!N || U.status === 'checking' || U.status === 'downloading') return;
    U.status = 'checking'; U.err = ''; if (!silent && screen === 'about') rerender();
    N.check().then(m => {
      if (!m || !m.content || !verOk(m.content.version)) throw new Error('bad manifest');
      U.m = m; S.lastCheck = Date.now();
      const shellCode = N.info.shellCode || 0;
      if (cmpVer(m.content.version, BB.VERSION) > 0) U.status = shellCode < (m.content.minShell || 0) ? 'shell' : 'available';
      else if (m.shell && m.shell.code > shellCode) U.status = 'shell';
      else U.status = 'latest';
      S.upd = U.status === 'shell' ? 'shell' : U.status === 'available' ? m.content.version : '';
      BB.persist();
    }).catch(() => { U.status = 'error'; U.err = 'تعذّر الاتصال بخادم التحديثات. تأكد من الإنترنت ثم أعد المحاولة.'; })
      .then(() => { if (screen === 'about' || screen === 'home') rerender(); });
  }
  const setProg = (d, t) => { U.prog = t > 0 ? Math.min(1, d / t) : 0.5; const b = document.querySelector('#upbar i'); if (b) b.style.width = U.prog * 100 + '%'; };
  function applyUpdate() {
    const m = U.m; if (!m) return;
    U.status = 'downloading'; U.prog = 0; rerender();
    N.applyContent(m.content.version, m.content.files, m.content.filesSha256, setProg)
      .then(() => { U.status = 'ready'; S.upd = ''; BB.persist(); })
      .catch(() => { U.status = 'error'; U.err = 'فشل تنزيل التحديث أو التحقق منه، ولم يتغير شيء في اللعبة. حاول مرة أخرى.'; })
      .then(() => { if (screen === 'about') rerender(); });
  }
  function installShell() {
    const m = U.m; if (!m || !m.shell) return;
    U.status = 'downloading'; U.prog = 0; rerender();
    N.installApk(m.shell.apk, m.shell.sha256, setProg)
      .then(r => { U.status = r === 'perm' ? 'perm' : 'shellReady'; })
      .catch(() => { U.status = 'error'; U.err = 'تعذّر تنزيل التطبيق الجديد. يمكنك تنزيله من صفحة اللعبة.'; })
      .then(() => { if (screen === 'about') rerender(); });
  }
  const notesHtml = list => (list || []).map(n => `<div class="note"><div class="nh"><b>الإصدار ${esc(n.version)}</b><span>${esc(n.date || '')}</span></div>
      <ul>${(Array.isArray(n.items) ? n.items : []).map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('');

  /* ---------- الشريط العلوي ---------- */
  const EMPTY = [];
  let hudKey = '', pwKey = '', lastBumps = 0, lastScore = -1, scoreT = 0, bossShown = false, bossW = -1, hudOn = null, hintShown = null;
  function hud(holding) {
    const st = Gm.state(), inGame = st !== 'idle';
    const hintOn = screen === 'game' && !paused && st === 'play' && !holding;
    if (inGame !== hudOn) { hudOn = inGame; $('hud').hidden = !inGame; }
    if (hintOn !== hintShown) { hintShown = hintOn; $('hint').hidden = !hintOn; }
    const L = inGame ? Gm.level() : S.level, hero = Gm.mode() === 'hero';
    const key = inGame + '|' + L + '|' + Math.round(Gm.progress() * 200) + '|' + S.coins + '|' + hero;
    const sc = Gm.score();
    const tnow = performance.now();
    if (sc !== lastScore && (tnow - scoreT > 120 || sc === 0)) { lastScore = sc; scoreT = tnow; $('hScore').textContent = sc.toLocaleString('en-US'); }
    if (key !== hudKey) {
      hudKey = key;
      $('hLvl').textContent = hero ? 'الموجة ' + Gm.wave() : (BB.isBoss(L) ? 'الزعيم ' : 'المرحلة ') + L;
      $('hCrown').hidden = !BB.isBoss(L);
      $('hBar').style.transform = 'scaleX(' + Gm.progress().toFixed(3) + ')';
      $('hCoins').textContent = BB.fmt(S.coins);
    }
    if (Gm.bumps() !== lastBumps) { lastBumps = Gm.bumps(); const e = $('hCoinBox'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
    const boss = inGame ? Gm.boss() : null;
    if (!!boss !== bossShown) { bossShown = !!boss; $('bossBar').hidden = !boss; }
    if (boss) { const w = Math.round(boss.hp / boss.max * 200) / 200; if (w !== bossW) { bossW = w; $('bBar').style.transform = 'scaleX(' + w + ')'; } }
    const list = inGame ? Gm.powers() : EMPTY; let pk = ''; for (const p of list) pk += p.k;
    if (pk !== pwKey) {
      pwKey = pk;
      $('pws').innerHTML = list.map(p => `<div class="pw"><canvas data-k="${p.k}" width="36" height="36"></canvas><span>${BB.POWERS[p.k].name}</span><div class="t"><i style="background:${BB.POWERS[p.k].color}"></i></div></div>`).join('');
      for (const c of $('pws').querySelectorAll('canvas')) { const x = c.getContext('2d'); x.setTransform(2, 0, 0, 2, 0, 0); BB.Art.drawPowerIcon(x, c.dataset.k, 9, 9, 7.5, BB.POWERS[c.dataset.k].color); }
    }
    const bars = $('pws').querySelectorAll('.t i');
    list.forEach((p, i) => { if (bars[i]) bars[i].style.transform = 'scaleX(' + p.f.toFixed(2) + ')'; });
  }

  /* ---------- قطع الشاشات ---------- */
  const coinSvg = '<svg class="ci"><use href="#coin"/></svg>';
  const ic = n => `<svg class="i"><use href="#i-${n}"/></svg>`;
  const dot = on => on ? '<span class="dot"></span>' : '';
  const statsHtml = () => `<div class="stats"><span>${coinSvg}<b>${BB.fmt(S.coins)}</b></span><span>أفضل مرحلة <b>${S.best}</b></span></div>`;
  const head = t => `<div class="head"><button class="ib" data-act="back" aria-label="رجوع">${ic('back')}</button><h2>${t}</h2><div class="coins">${coinSvg}<span>${BB.fmt(S.coins)}</span></div></div>`;
  const nav = () => `<div class="nav4">
    <button data-act="upgrades">${ic('up')}الترقيات</button><button data-act="skins">${ic('target')}المدافع</button>
    <button data-act="maps">${ic('map')}الخرائط</button><button data-act="missions">${ic('trophy')}المهام${dot(missionsReady())}</button></div>`;
  const toggles = () => `<div class="toggles">
    <button class="tg" data-act="music" aria-pressed="${S.music}">${ic('music')}${S.music ? 'الموسيقى تعمل' : 'الموسيقى متوقفة'}</button>
    <button class="tg" data-act="sound" aria-pressed="${S.sound}">${ic(S.sound ? 'sound' : 'mute')}${S.sound ? 'المؤثرات تعمل' : 'المؤثرات متوقفة'}</button>
    <button class="tg" data-act="fpsm" aria-pressed="${!!S.fpsm}">${ic('gauge')}${S.fpsm ? 'عداد الأداء ظاهر' : 'عداد الأداء مخفي'}</button>
    <button class="tg" data-act="gfx" aria-pressed="true">${ic('gauge')}الرسوميات: ${GFX[S.gfx] || GFX.auto}${S.gfx === 'auto' ? ' (' + ['عالية', 'متوازنة', 'متوسطة', 'سريعة'][gfxLvl()] + ')' : ''}</button></div>`;
  function cards(list, kind) {
    const owned = kind === 'skin' ? S.skins : S.maps, cur = kind === 'skin' ? S.skin : S.map;
    return '<div class="cards">' + list.map(it => {
      const own = owned.includes(it.id), sel = cur === it.id, ask = confirmId === kind + ':' + it.id;
      const da = `data-kind="${kind}" data-id="${it.id}"`;
      const btn = sel ? `<button class="buy on" disabled>${ic('check')}مُختار</button>`
        : own ? `<button class="buy own" data-act="pick" ${da}>اختيار</button>`
        : ask ? `<button class="buy ask" data-act="buy" ${da}>اضغط للتأكيد</button>`
        : `<button class="buy" data-act="buy" ${da} ${S.coins < it.price ? 'disabled' : ''}>${coinSvg}<span class="n">${BB.fmt(it.price)}</span></button>`;
      return `<div class="card${sel ? ' sel' : ''}"><canvas data-prev="${kind}" data-id="${it.id}"></canvas><b>${it.name}</b><small>${it.desc}</small>${btn}</div>`;
    }).join('') + '</div>';
  }
  const SCREENS = {
    home() {
      const L = S.level, m = BB.map(S.map), s = BB.skin(S.skin), d = daily();
      return `<div class="toprow"><h1>مدفع الأحجار</h1><button class="ib" data-act="about" aria-label="حول اللعبة والتحديثات">${ic('info')}${dot(!!S.upd)}</button></div>${statsHtml()}
        ${d.ready ? `<button class="gift" data-act="daily">${ic('gift')}<span><b>مكافأتك اليومية جاهزة</b><small>اليوم ${d.day + 1} من 7</small></span></button>` : ''}
        <canvas class="prev" data-prev="home"></canvas>
        <div class="cap">الخريطة: <b>${m.name}</b>، والمدفع: <b>${s.name}</b></div>
        <button class="btn" data-act="play">${ic('play')}ابدأ المرحلة ${L}${BB.isBoss(L) ? '<span class="tag">زعيم</span>' : ''}</button>
        <div class="duo"><button class="btn3" data-act="levels">${ic('route')}خريطة المراحل</button>
        <button class="btn3 hero" data-act="hero">${ic('swords')}<span>طور البطل<small>أفضل موجة: ${S.hero.wave || 0}</small></span></button></div>
        ${nav()}${toggles()}`;
    },
    result() {
      if (lastRes === 'hero') {
        const rec = Gm.heroRecord;
        return `<h1>انتهى طور البطل</h1><p class="msg">${rec ? 'رقم قياسي جديد! ' : ''}صمدت حتى الموجة ${Gm.wave()}. أفضل رقم لك: الموجة ${S.hero.wave}.</p>
          ${rec ? `<div class="record">${ic('trophy')}رقم قياسي جديد</div>` : ''}
          <div class="tally"><div><small>النقاط</small><b class="cnt" data-count="${Gm.score()}">0</b></div><div><small>الموجات</small><b>${Gm.wave()}</b></div><div><small>العملات</small><b>${BB.fmt(Gm.earned())}</b></div></div>
          <button class="btn" data-act="hero">${ic('retry')}حاول من جديد</button>
          ${nav()}<button class="btn2" data-act="home">${ic('home')}القائمة الرئيسية</button>`;
      }
      const clear = lastRes === 'clear', L = S.level;
      const title = clear ? 'اجتزت ' + (BB.isBoss(L - 1) ? 'مرحلة الزعيم ' : 'المرحلة ') + (L - 1) : 'انتهت المحاولة';
      const msg = clear ? (BB.isBoss(L) ? 'المرحلة القادمة فيها زعيم، فاستعد جيداً.' : 'طوّر مدفعك ثم أكمل.')
                        : `وصلت إلى ${Math.round(Gm.progress() * 100)}% من المرحلة. العملات التي جمعتها محفوظة لك.`;
      return `<h1>${title}</h1><p class="msg">${msg}</p>
        <div class="tally"><div><small>النقاط</small><b class="cnt" data-count="${Gm.score()}">0</b></div><div><small>العملات</small><b class="cnt" data-count="${Gm.earned()}">0</b></div><div><small>أطول سلسلة</small><b>${Gm.bestCombo()}</b></div></div>
        ${clear && S.lvBest[L - 1] === Gm.score() && Gm.score() > 0 ? `<div class="record">${ic('trophy')}أفضل نقاط لهذه المرحلة</div>` : ''}
        <button class="btn" data-act="play">${ic(clear ? 'play' : 'retry')}${clear ? 'المرحلة ' + L : 'أعد المحاولة'}${clear && BB.isBoss(L) ? '<span class="tag">زعيم</span>' : ''}</button>
        ${nav()}<button class="btn2" data-act="home">${ic('home')}القائمة الرئيسية</button>`;
    },
    revive() {
      const c = BB.reviveCost(Gm.level()), can = S.coins >= c;
      return `<h1>كادت تنتهي</h1><p class="msg">وصلت إلى ${Math.round(Gm.progress() * 100)}% من المرحلة. استمر من حيث توقفت؟ تُدفع الكرات بعيداً وتحصل على حماية قصيرة.</p>
        <div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle class="run" cx="50" cy="50" r="44"/></svg>${ic('heart')}</div>
        <button class="btn" data-act="revive" ${can ? '' : 'disabled'}>${ic('heart')}استمر مقابل ${coinSvg}<span class="n">${BB.fmt(c)}</span></button>
        ${can ? '' : `<p class="msg center">رصيدك ${BB.fmt(S.coins)} عملة لا يكفي.</p>`}
        <button class="btn2" data-act="giveup">إنهاء المحاولة</button>`;
    },
    pause() {
      return `<h1>متوقفة مؤقتاً</h1><p class="msg">${BB.isBoss(Gm.level()) ? 'مرحلة الزعيم ' : 'المرحلة '}${Gm.level()}. خذ وقتك.</p>
        <button class="btn" data-act="resume">${ic('play')}متابعة</button>${toggles()}
        <button class="btn2" data-act="quit">${ic('home')}إنهاء المرحلة والعودة للقائمة</button>`;
    },
    upgrades() {
      return head('الترقيات') + '<p class="msg" style="margin:0 0 12px">الترقيات دائمة وتعمل مع كل المدافع والخرائط.</p><div class="cards up3">' + BB.UPGRADES.map(u => {
        const l = S[u.id], c = BB.upCost(u, l), max = l >= u.max;
        return `<div class="card"><div><b>${u.name}</b><small>المستوى ${l}، الحالي: <span class="nw">${u.val(l)}</span></small>
          <small class="nx">${max ? 'وصلت إلى الحد الأقصى' : 'بالترقية: <span class="nw">' + u.val(l + 1) + '</span>'}</small></div>
          ${max ? `<button class="buy on" disabled>${ic('check')}الأقصى</button>` : `<button class="buy" data-act="up" data-id="${u.id}" ${S.coins < c ? 'disabled' : ''}>${coinSvg}<span class="n">${BB.fmt(c)}</span></button>`}</div>`;
      }).join('') + '</div>';
    },
    skins() { return head('المدافع') + cards(BB.SKINS, 'skin'); },
    levels() {
      const cur = S.level, last = Math.max(cur + 12, 20), step = 92, top = 60, n = last, Hh = top * 2 + (n - 1) * step;
      const pos = L => ({x: 50 + 30 * Math.sin((L - 1) * 0.95), y: Hh - top - (L - 1) * step});
      let dDone = '', dNext = '';
      for (let L = 1; L <= n; L++) {
        const a = pos(L), seg = L === 1 ? `M${a.x} ${a.y}` : (() => { const b = pos(L - 1); return ` C${b.x} ${b.y - step / 2} ${a.x} ${a.y + step / 2} ${a.x} ${a.y}`; })();
        if (L <= cur) dDone += seg; if (L >= cur) dNext += L === cur ? `M${a.x} ${a.y}` : seg;
      }
      let nodes = '';
      for (let L = 1; L <= n; L++) {
        const a = pos(L), boss = BB.isBoss(L), st = L < cur ? 'done' : L === cur ? 'now' : 'lock', best = S.lvBest[L];
        if ((L - 1) % 5 === 0) nodes += `<div class="chap" style="top:${a.y + 34}px">الفصل ${(L - 1) / 5 + 1}</div>`;
        nodes += `<button class="lv ${st}${boss ? ' boss' : ''}" style="left:${a.x}%;top:${a.y}px" ${st === 'now' ? 'data-act="play"' : 'disabled'} aria-label="المرحلة ${L}">
          ${boss ? `<span class="crown">${ic('crown')}</span>` : ''}${st === 'lock' ? ic('lock') : `<b>${L}</b>`}
          ${st === 'done' && best ? `<small>${BB.fmt(best)}</small>` : st === 'now' ? '<small>العب</small>' : ''}</button>`;
      }
      return head('خريطة المراحل') + `<div class="path" style="height:${Hh}px">
        <svg viewBox="0 0 100 ${Hh}" preserveAspectRatio="none"><path class="pn" d="${dNext}"/><path class="pd" d="${dDone}"/></svg>${nodes}</div>`;
    },
    maps() { return head('الخرائط') + cards(BB.MAPS, 'map'); },
    missions() {
      return head('المهام') + '<div class="mlist">' + BB.MISSIONS.map(m => {
        const t = misTier(m), doneAll = t >= m.tiers.length, goal = m.tiers[Math.min(t, m.tiers.length - 1)], v = statVal(m), ok = claimable(m);
        return `<div class="mis${ok ? ' ok' : ''}"><div class="mt"><b>${m.name}</b><span class="lv">${t}/${m.tiers.length}</span></div>
          <small>${m.unit}: <span class="nw">${BB.fmt(Math.min(v, goal))} من ${BB.fmt(goal)}</span></small>
          <div class="bar"><i style="width:${doneAll ? 100 : Math.min(100, v / goal * 100)}%"></i></div>
          ${doneAll ? `<button class="buy on" disabled>${ic('check')}اكتملت</button>` : `<button class="buy${ok ? ' ask' : ''}" data-act="claim" data-id="${m.id}" ${ok ? '' : 'disabled'}>${coinSvg}<span class="n">${BB.fmt(BB.missionReward(t))}</span></button>`}</div>`;
      }).join('') + '</div>';
    },
    daily() {
      const d = daily();
      return head('المكافأة اليومية') + `<p class="msg" style="margin:0 0 12px">العب كل يوم لتكبر مكافأتك. إذا فاتك يوم تبدأ السلسلة من جديد.</p><div class="days">` +
        BB.DAILY.map((x, i) => {
          const past = d.ready ? i < d.day : i <= d.day, now = d.ready && i === d.day;
          return `<div class="day${past ? ' got' : ''}${now ? ' now' : ''}"><small>اليوم ${i + 1}</small>${past ? ic('check') : coinSvg}<b>${BB.fmt(BB.dailyReward(i, S.best))}</b></div>`;
        }).join('') + `</div>${d.ready ? `<button class="btn" data-act="claimDaily">${ic('gift')}استلم ${BB.fmt(BB.dailyReward(d.day, S.best))} عملة</button>` : '<p class="msg center">استلمت مكافأة اليوم. عد غداً.</p>'}`;
    },
    about() {
      const info = N ? N.info : null, u = U.status;
      let box = '';
      if (!N) box = '<p class="msg">التحديث التلقائي يعمل داخل تطبيق أندرويد. هذه نسخة المتصفح.</p>';
      else if (u === 'checking') box = '<p class="msg">جاري البحث عن تحديث...</p>';
      else if (u === 'latest') box = `<p class="msg ok">${ic('check')}لديك أحدث إصدار.</p>`;
      else if (u === 'error') box = `<p class="msg err">${esc(U.err || 'تعذّر الفحص.')}</p>`;
      else if (u === 'available' || u === 'shell') {
        const newer = (Array.isArray(U.m.notes) ? U.m.notes : []).filter(n => n && verOk(n.version) && cmpVer(n.version, BB.VERSION) > 0);
        box = `<div class="upd"><b>${u === 'shell' ? 'إصدار جديد من التطبيق' : 'تحديث جديد: الإصدار ' + esc(U.m.content.version)}</b>
          <small>${u === 'shell' ? 'هذا التحديث يحتاج تثبيت نسخة جديدة من التطبيق فوق الحالية. تقدمك محفوظ ولن يضيع.' : 'يُنزَّل داخل اللعبة دون إعادة تثبيت، وتقدمك محفوظ.'}</small>
          ${newer.length ? '<h3>ما الجديد</h3>' + notesHtml(newer) : ''}
          <button class="btn" data-act="${u === 'shell' ? 'shell' : 'apply'}">${ic('download')}${u === 'shell' ? 'تنزيل التطبيق الجديد' : 'تحديث الآن'}</button></div>`;
      } else if (u === 'downloading') box = `<div class="upd"><b>جاري التنزيل...</b><div class="bar" id="upbar"><i style="width:${U.prog * 100}%"></i></div></div>`;
      else if (u === 'ready') box = `<div class="upd"><b>اكتمل التحديث</b><small>أعد تشغيل اللعبة لتطبيقه.</small><button class="btn" data-act="restart">${ic('refresh')}إعادة التشغيل الآن</button></div>`;
      else if (u === 'shellReady') box = '<p class="msg ok">فُتحت شاشة التثبيت. اضغط «تحديث» فيها لإكمال التثبيت.</p>';
      else if (u === 'perm') box = `<div class="upd"><b>خطوة لمرة واحدة</b><small>فُتحت إعدادات أندرويد. فعّل «السماح من هذا المصدر» لمدفع الأحجار، ثم ارجع واضغط الزر مرة أخرى.</small><button class="btn" data-act="shell">${ic('download')}تنزيل التطبيق الجديد</button></div>`;
      return head('حول اللعبة') + `<div class="about"><div class="ver"><span>إصدار اللعبة</span><b>${esc(BB.VERSION)}</b></div>
        ${info ? `<div class="ver"><span>إصدار التطبيق</span><b>${esc(info.shell || '')}</b></div>` : ''}</div>
        ${box}
        ${N && !['checking', 'downloading', 'available', 'shell', 'ready'].includes(u) ? `<button class="btn2" data-act="check">${ic('refresh')}فحص التحديثات</button>` : ''}
        ${N ? `<button class="btn2" data-act="site">${ic('download')}صفحة اللعبة</button>` : ''}
        <h3>سجل التحديثات</h3>${notesHtml(BB.CHANGELOG) || '<p class="msg">لا توجد ملاحظات بعد.</p>'}
        <p class="credit">تصميم وبرمجة: جهاد زياد الثوابته، بمساهمة كبيرة من Claude (Anthropic).</p>`;
    },
    whatsnew() {
      const prev = S.seenVersion, list = BB.CHANGELOG.filter(n => !prev || cmpVer(n.version, prev) > 0);
      return `<h1>ما الجديد</h1><p class="msg">تم تحديث اللعبة إلى الإصدار ${esc(BB.VERSION)}.</p>${notesHtml(list.length ? list : BB.CHANGELOG.slice(0, 1))}
        <button class="btn" data-act="seen">${ic('play')}رائع، لنلعب</button>`;
    }
  };
  const SUB = ['upgrades', 'skins', 'maps', 'missions', 'daily', 'about', 'levels'];
  function show(name, keep) {
    if (!keep && SUB.includes(name) && !SUB.includes(screen)) ret = screen;
    const prev = screen, top = $('panel').scrollTop;
    screen = name;
    $('panel').innerHTML = SCREENS[name]();
    $('ov').hidden = false;
    $('panel').scrollTop = keep && prev === name ? top : 0;
    if (!keep) { const p = $('panel'); p.classList.remove('anim'); void p.offsetWidth; p.classList.add('anim'); }
    drawPreviews(); if (!keep) countUp();
    if (name === 'levels' && !keep) { const n = $('panel').querySelector('.lv.now'); if (n) $('panel').scrollTop = n.offsetTop - $('panel').clientHeight / 2 + 60; }
    if (!keep || name !== 'revive') clearTimeout(reviveTimer);
    if (name === 'revive' && !keep) reviveTimer = setTimeout(() => { if (screen === 'revive') endRun(); }, 7000);
  }
  const rerender = () => show(screen, true);
  function countUp() {
    for (const el of $('panel').querySelectorAll('[data-count]')) {
      const to = +el.dataset.count, t0 = performance.now(), d = Math.min(1200, 300 + to * 4);
      const step = now => { const p = Math.min(1, (now - t0) / d); el.textContent = BB.fmt(Math.round(to * (1 - (1 - p) ** 3))); if (p < 1 && el.isConnected) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  }

  /* ---------- المعاينات ---------- */
  function mapImage(id) {
    if (offBg[id]) return offBg[id];
    const c = document.createElement('canvas'), s = 2; c.width = W * s; c.height = 700 * s;
    const x = c.getContext('2d'); x.setTransform(s, 0, 0, s, 0, 0); BB.Art.paintBg(x, W, 700, 630, id);
    return (offBg[id] = c);
  }
  function drawPreviews() {
    for (const c of $('panel').querySelectorAll('canvas[data-prev]')) {
      const w = c.clientWidth, h = c.clientHeight; if (!w || !h) continue;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const x = c.getContext('2d'), kind = c.dataset.prev;
      if (kind === 'skin') {
        const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#222a5e'); g.addColorStop(1, '#0d1130');
        x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
        x.fillStyle = '#ff8a2a55'; x.fillRect(0, c.height * 0.86, c.width, 2 * dpr);
        const m = dpr * h * 0.8 / 78; x.setTransform(m, 0, 0, m, c.width / 2, c.height * 0.86);
        BB.Art.drawCannon(x, BB.skin(c.dataset.id), 0, 0, {wheel: 0.6, shield: c.dataset.id === 'guardian', t: 0});
        continue;
      }
      const id = kind === 'home' ? S.map : c.dataset.id, mp = BB.map(id);
      const kk = c.width / W, hv = c.height / kk, gy = hv - 22, img = mapImage(id), s = img.width / W;
      x.drawImage(img, 0, (652 - hv) * s, W * s, hv * s, 0, 0, c.width, c.height);
      x.setTransform(kk, 0, 0, kk, 0, 0);
      const spots = kind === 'home' ? [[70, gy - 70, 2, 0], [330, gy - 105, 3, 1]] : [[85, gy - 62, 3, 0], [215, gy - 108, 2, 1], [325, gy - 48, 1, 2]];
      for (const [bx, by, t, pi] of spots) {
        const hp = [0, 4, 12, 27][t], r = [0, 26, 36, 50][t];
        const b = {x: bx, y: Math.min(by, gy - r), t, hp, max: hp, boss: false, flash: 0, br: r, c: mp.pal[pi % mp.pal.length], shape: BB.Art.makeShape(mp.shape)};
        BB.Art.drawBall(x, b, r, gy, 0, false, 0);
      }
      if (kind === 'home') { const m = dpr * h * 0.55 / 78; x.setTransform(m, 0, 0, m, c.width / 2, gy * kk); BB.Art.drawCannon(x, BB.skin(S.skin), 0, 0, {wheel: 0.4}); }
    }
  }

  /* ---------- الإجراءات ---------- */
  function startGame(hero) {
    paused = false; screen = 'game'; $('ov').hidden = true; ptr = null; keys.clear(); clearTimeout(reviveTimer);
    if (bgMap !== S.map) buildBg();
    if (hero) Gm.startHero(); else Gm.start();
    A.setTrack(S.map, 'game'); hudKey = ''; pwKey = ''; lastScore = -1; coinTarget(); perf.reset();
    if (N) N.keepAwake(true);
  }
  function pause() {
    if (screen !== 'game' || paused || Gm.state() !== 'play') return;
    paused = true; ptr = null; keys.clear(); show('pause');
  }
  function resume() { paused = false; screen = 'game'; $('ov').hidden = true; }
  function toHome() { paused = false; Gm.idle(); A.setTrack(S.map, 'menu'); if (N) N.keepAwake(false); show('home'); }
  function endRun() { BB.persist(); A.setTrack(S.map, 'menu'); if (N) N.keepAwake(false); show('result'); }
  function select(kind, id) {
    if (kind === 'skin') S.skin = id;
    else { S.map = id; buildBg(); A.setTrack(S.map, 'menu'); }
    if (Gm.state() === 'idle' || Gm.state() === 'done') Gm.setLook();
  }
  Gm.onEnd = res => {
    BB.persist(); lastRes = res;
    if (res === 'over' && Gm.canRevive() && Gm.mode() === 'level') show('revive');
    else endRun();
  };

  $('panel').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    A.unlock(); const act = b.dataset.act, id = b.dataset.id, kind = b.dataset.kind;
    if (!['buy', 'up', 'claim', 'claimDaily'].includes(act)) A.sfx('click');
    switch (act) {
      case 'play': startGame(false); break;
      case 'hero': startGame(true); break;
      case 'levels': show('levels'); break;
      case 'fpsm': S.fpsm = !S.fpsm; BB.persist(); $('fpsm').hidden = !S.fpsm; rerender(); break;
      case 'gfx': S.gfx = {auto: 'high', high: 'mid', mid: 'low', low: 'auto'}[S.gfx] || 'auto'; BB.persist(); resize(); rerender(); break;
      case 'resume': resume(); break;
      case 'quit': case 'home': toHome(); break;
      case 'back': show(ret); break;
      case 'upgrades': case 'skins': case 'maps': case 'missions': case 'daily': case 'about':
        show(act); if (act === 'about' && N && (U.status === 'idle' || U.status === 'error')) checkUpdate(false); break;
      case 'music': S.music = !S.music; BB.persist(); A.apply(); rerender(); break;
      case 'sound': S.sound = !S.sound; BB.persist(); A.apply(); rerender(); break;
      case 'up': {
        const u = BB.UPGRADES.find(x => x.id === id), c = BB.upCost(u, S[u.id]);
        if (S.coins >= c && S[u.id] < u.max) { S.coins -= c; S[u.id]++; BB.persist(); A.sfx('buy'); }
        rerender(); break;
      }
      case 'buy': {
        const it = (kind === 'skin' ? BB.SKINS : BB.MAPS).find(x => x.id === id), owned = kind === 'skin' ? S.skins : S.maps, key = kind + ':' + id;
        if (!it || owned.includes(id) || S.coins < it.price) break;
        clearTimeout(confirmTimer);
        if (confirmId !== key) {                          // الضغطة الأولى تطلب التأكيد لتجنب الشراء بالخطأ
          confirmId = key; A.sfx('click');
          confirmTimer = setTimeout(() => { confirmId = null; if (screen === 'skins' || screen === 'maps') rerender(); }, 3500);
        } else { confirmId = null; S.coins -= it.price; owned.push(id); select(kind, id); BB.persist(); A.sfx('buy'); }
        rerender(); break;
      }
      case 'pick': select(kind, id); BB.persist(); rerender(); break;
      case 'claim': {
        const m = BB.MISSIONS.find(x => x.id === id);
        if (m && claimable(m)) { const v = BB.missionReward(misTier(m)); S.coins += v; S.stats.earned += v; S.mis[m.id] = misTier(m) + 1; BB.persist(); A.sfx('buy'); }
        rerender(); break;
      }
      case 'claimDaily': if (claimDaily()) A.sfx('win'); show('home'); break;
      case 'revive': {
        const c = BB.reviveCost(Gm.level());
        if (S.coins >= c && Gm.revive()) { S.coins -= c; BB.persist(); clearTimeout(reviveTimer); paused = false; screen = 'game'; $('ov').hidden = true; ptr = null; if (N) N.keepAwake(true); }
        break;
      }
      case 'giveup': endRun(); break;
      case 'check': checkUpdate(false); break;
      case 'apply': applyUpdate(); break;
      case 'shell': installShell(); break;
      case 'restart': if (N) N.reload(); break;
      case 'site': if (N) N.openSite(); break;
      case 'seen': S.seenVersion = BB.VERSION; BB.persist(); show(daily().ready ? 'daily' : 'home'); break;
    }
  });
  $('bPause').addEventListener('click', () => { A.unlock(); pause(); });

  /* زر الرجوع في أندرويد: يرجع true إن عالجته اللعبة، وfalse ليخرج التطبيق إلى الخلفية */
  BB.onBack = function () {
    if (screen === 'game') { if (!paused) pause(); return true; }
    if (screen === 'pause') { resume(); return true; }
    if (screen === 'revive') { endRun(); return true; }
    if (SUB.includes(screen)) { show(ret); return true; }
    if (screen === 'whatsnew') { S.seenVersion = BB.VERSION; BB.persist(); show('home'); return true; }
    if (screen === 'result') { toHome(); return true; }
    return false;
  };

  BB.appPause = () => { pause(); A.suspend(); BB.persist(); };
  BB.appResume = () => A.resume();

  /* ---------- التحكم ---------- */
  cv.addEventListener('pointerdown', e => {
    A.unlock();
    if (screen !== 'game' || paused) return;
    ptr = {id: e.pointerId, sx: e.clientX, scx: Gm.x()};
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
  cv.addEventListener('pointermove', e => {
    if (!ptr || e.pointerId !== ptr.id) return;
    Gm.setX(ptr.scx + (e.clientX - ptr.sx) * (W / cv.getBoundingClientRect().width) * 1.3);
  });
  const release = e => { if (ptr && e.pointerId === ptr.id) ptr = null; };
  cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
  addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key) && screen === 'game' && !paused) { keys.add(e.key); A.unlock(); e.preventDefault(); }
    if (e.key === 'Escape' || e.key === 'p') pause();
  });
  addEventListener('keyup', e => keys.delete(e.key));
  addEventListener('blur', () => { keys.clear(); ptr = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); A.suspend(); BB.persist(); } else A.resume(); });
  new ResizeObserver(() => { resize(); if (!$('ov').hidden) drawPreviews(); }).observe($('app'));

  /* ---------- الحلقة ---------- */
  /* الجودة التكيفية: إن كان متوسط الإطار أبطأ من 19ms (أقل من نحو 52 إطاراً) أثناء اللعب الفعلي،
     تنخفض دقة طبقة اللعب درجة وتُحفظ للجهاز. وإن بقي سريعاً جداً لفترة طويلة ترتفع درجة. */
  const perf = {sum: 0, n: 0, fast: 0, reset() { this.sum = 0; this.n = 0; }};
  function adapt(ms) {
    if (S.gfx !== 'auto' || ms > 250) return;
    perf.sum += ms; perf.n++;
    if (perf.n < 75) return;
    const avg = perf.sum / perf.n; perf.reset();
    if (avg > 19 && S.gfxLvl < 3) { S.gfxLvl = Math.min(3, S.gfxLvl + (avg > 28 ? 2 : 1)); perf.fast = 0; BB.persist(); resize(); }
    else if (avg < 13.5 && S.gfxLvl > 0) { if (++perf.fast >= 8) { S.gfxLvl--; perf.fast = 0; BB.persist(); resize(); } }
    else perf.fast = 0;
  }
  const fxEl = {d: $('fxDanger'), f: $('fxFreeze'), l: $('fxFlash')}, fxV = {d: -1, f: -1, l: -1};
  /* طبقات المؤثرات الكاملة: تُخفى تماماً عند عدم الحاجة كي لا يدفع المتصفح كلفة تركيبها */
  const setFx = (key, v) => {
    v = Math.round(v * 25) / 25;
    if (v === fxV[key]) return;
    const e = fxEl[key];
    if (v <= 0) e.style.display = 'none'; else { if (!(fxV[key] > 0)) e.style.display = 'block'; e.style.opacity = v; }
    fxV[key] = v;
  };
  /* عداد الأداء: متوسط الإطارات وأسوأ إطار خلال آخر نصف ثانية، لقياس الأداء على الجهاز الحقيقي */
  const fm = {n: 0, sum: 0, worst: 0, t: 0};
  function meter(ms, playing) {
    fm.n++; fm.sum += ms; if (ms > fm.worst) fm.worst = ms;
    if (performance.now() - fm.t < 500) return;
    $('fpsm').textContent = (playing ? '' : '(قائمة) ') + Math.round(1000 / (fm.sum / fm.n)) + ' fps · أسوأ ' + Math.round(fm.worst) + 'ms · جودة ' + gfxLvl() + ' · ' + cv.width + 'px';
    fm.n = 0; fm.sum = 0; fm.worst = 0; fm.t = performance.now();
  }
  let last = performance.now(), skip = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const ms = now - last, dt = Math.min(0.05, ms / 1000); last = now;
    const holding = !!ptr || keys.size > 0;
    const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    const playing = screen === 'game' && !paused;
    if (!paused) Gm.update(dt, holding, dir);
    if (playing && Gm.state() === 'play') { A.energy(Gm.combo() >= 25 ? 2 : 1); if (holding) adapt(ms); }
    /* خلف القوائم: رسم بنصف المعدل لتوفير البطارية */
    if (!playing && (skip = !skip)) return;
    Gm.draw(ctx, k, cv.width, cv.height);
    if (S.fpsm) meter(ms, playing);
    const f = Gm.fx();
    setFx('d', f.danger * (0.7 + 0.3 * Math.sin(now / 70))); setFx('f', f.frozen ? 1 : 0); setFx('l', Math.min(0.7, f.flash));
    hud(holding);
  }

  /* ---------- الإقلاع ---------- */
  if (S.lastDay !== today()) { S.lastDay = today(); S.stats.days++; BB.persist(); }
  $('fpsm').hidden = !S.fpsm;
  resize(); Gm.idle(); A.setTrack(S.map, 'menu');
  if (!S.seenVersion) { S.seenVersion = BB.VERSION; BB.persist(); show(daily().ready ? 'daily' : 'home'); }
  else if (S.seenVersion !== BB.VERSION && BB.CHANGELOG.length) show('whatsnew');
  else { if (S.seenVersion !== BB.VERSION) { S.seenVersion = BB.VERSION; BB.persist(); } show(daily().ready ? 'daily' : 'home'); }
  if (document.fonts) document.fonts.ready.then(() => { BB.Art.clearCache(); if (!$('ov').hidden) drawPreviews(); coinTarget(); });
  if (N && Date.now() - (S.lastCheck || 0) > 6 * 3600e3) setTimeout(() => checkUpdate(true), 2500);
  window.__bb = {Gm, S, U, show: n => show(n), get screen() { return screen; }, daily, claimable, gfx: () => ({lvl: gfxLvl(), k, w: cv.width, bw: bgc.width})};
  requestAnimationFrame(frame);
  if (N) N.bootOk();                                   // إشعار التطبيق بأن هذه النسخة أقلعت بنجاح
})(window.BB);
