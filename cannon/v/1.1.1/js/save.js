/* الحفظ المحلي على الجهاز، مع ترحيل حفظ النسخة الأولى */
(function (BB) {
  'use strict';
  const KEY = 'ball-blast-ar.v2', OLD = 'ball-blast-ar.v1';
  const DEF = {coins: 0, rate: 1, dmg: 1, dur: 1, level: 1, best: 1, sound: true, music: true,
               skin: 'classic', skins: ['classic'], map: 'night', maps: ['night', 'desert'],
               stats: {destroyed: 0, bosses: 0, powers: 0, maxCombo: 0, earned: 0, days: 0, revives: 0},
               mis: {}, daily: {last: '', streak: 0}, lvBest: {}, hero: {wave: 0, score: 0}, gfx: 'auto', gfxLvl: 0, fpsm: false, lastDay: '', seenVersion: '', lastCheck: 0, upd: ''};
  const save = JSON.parse(JSON.stringify(DEF));

  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw) {
      const o = JSON.parse(localStorage.getItem(OLD));
      if (o && typeof o === 'object') raw = {coins: o.coins, rate: o.rate, dmg: o.dmg, level: o.level, best: o.best, sound: o.sound};
    }
  } catch (e) { raw = null; }

  if (raw && typeof raw === 'object') {
    for (const k in DEF) {
      const v = raw[k], d = DEF[k];
      if (Array.isArray(d)) { if (Array.isArray(v)) save[k] = v.filter(x => typeof x === 'string'); }
      else if (d && typeof d === 'object') {
        if (v && typeof v === 'object' && !Array.isArray(v)) for (const kk in v) {
          const vv = v[kk];
          if (typeof vv === 'number' ? Number.isFinite(vv) : typeof vv === 'string') save[k][kk] = vv;
        }
      }
      else if (typeof d === 'number') { if (Number.isFinite(v)) save[k] = Math.max(['coins', 'gfxLvl', 'lastCheck'].includes(k) ? 0 : 1, Math.floor(v)); }
      else if (typeof v === typeof d) save[k] = v;
    }
  }
  /* ضمان الاتساق: العناصر المجانية مملوكة دائماً، والمختار يجب أن يكون مملوكاً */
  for (const s of BB.SKINS) if (!s.price && !save.skins.includes(s.id)) save.skins.push(s.id);
  for (const m of BB.MAPS) if (!m.price && !save.maps.includes(m.id)) save.maps.push(m.id);
  save.skins = save.skins.filter(id => BB.SKINS.some(s => s.id === id));
  save.maps = save.maps.filter(id => BB.MAPS.some(m => m.id === id));
  if (!save.skins.includes(save.skin)) save.skin = 'classic';
  if (!save.maps.includes(save.map)) save.map = 'night';
  save.best = Math.max(save.best, save.level);
  save.rate = Math.min(save.rate, BB.RATE_MAX); save.dur = Math.min(save.dur, 8);

  BB.save = save;
  BB.persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
})(window.BB);
