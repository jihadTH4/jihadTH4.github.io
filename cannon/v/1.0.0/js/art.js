/* الرسم: خلفيات الخرائط، أشكال الكرات، المدافع، القدرات */
(function (BB) {
  'use strict';
  const A = BB.Art = {};
  const TAU = Math.PI * 2;
  const seeded = s => () => (s = (s * 9301 + 49297) % 233280) / 233280;

  /* ================= الخلفيات ================= */
  function vgrad(c, y0, y1, stops) { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }
  function hills(c, W, GY, base, amp, f, ph, col) {
    c.fillStyle = col; c.beginPath(); c.moveTo(0, GY);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, base - amp * (Math.sin(x * f + ph) * 0.6 + Math.sin(x * f * 2.3 + ph * 2) * 0.4));
    c.lineTo(W, GY); c.closePath(); c.fill();
  }
  function stars(c, W, top, bottom, n, r, alpha) {
    c.fillStyle = '#fff';
    for (let i = 0; i < n; i++) { c.globalAlpha = (0.25 + r() * 0.6) * alpha; c.beginPath(); c.arc(r() * W, top + r() * (bottom - top), r() * 1.3 + 0.3, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  function ground(c, W, H, GY, top, bot, edge) {
    c.fillStyle = vgrad(c, GY, H, [top, bot]); c.fillRect(0, GY, W, H - GY);
    c.fillStyle = edge; c.fillRect(0, GY, W, 3);
  }
  const PAINT = {
    night(c, W, H, GY, r) {
      c.fillStyle = vgrad(c, 0, GY, ['#0a0f2b', '#1a1d4d', '#2d2160']); c.fillRect(0, 0, W, H);
      stars(c, W, 0, GY * 0.75, 70, r, 1);
      c.fillStyle = '#f4ecc8'; c.beginPath(); c.arc(318, 120, 26, 0, TAU); c.fill();
      c.fillStyle = '#1b1e4f'; c.beginPath(); c.arc(330, 112, 23, 0, TAU); c.fill();
      hills(c, W, GY, GY - 90, 40, 0.012, 1, '#251c56'); hills(c, W, GY, GY - 40, 26, 0.02, 3, '#1b1544');
      ground(c, W, H, GY, '#2a1f5c', '#120d2e', '#ff8a2a');
      c.fillStyle = '#ffffff10';
      for (let x = -20; x < W; x += 34) { c.beginPath(); c.moveTo(x, GY + 3); c.lineTo(x + 16, GY + 3); c.lineTo(x + 40, H); c.lineTo(x + 24, H); c.fill(); }
    },
    desert(c, W, H, GY, r) {
      c.fillStyle = vgrad(c, 0, GY, ['#2a1745', '#8e2f5c', '#f06c4e', '#ffb36b']); c.fillRect(0, 0, W, H);
      stars(c, W, 0, GY * 0.3, 30, r, 0.6);
      const sx = 120, sy = GY - 105;
      let g = c.createRadialGradient(sx, sy, 10, sx, sy, 130); g.addColorStop(0, '#ffe9a855'); g.addColorStop(1, '#ffe9a800');
      c.fillStyle = g; c.fillRect(0, 0, W, GY);
      g = c.createLinearGradient(0, sy - 55, 0, sy + 55); g.addColorStop(0, '#fff3b8'); g.addColorStop(1, '#ff9f45');
      c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 55, 0, TAU); c.fill();
      c.fillStyle = '#6d2a4f';
      for (const [x, w, h] of [[230, 90, 70], [300, 60, 95], [20, 70, 50]]) {
        c.beginPath(); c.moveTo(x - 12, GY - 40); c.lineTo(x, GY - 40 - h); c.lineTo(x + w, GY - 40 - h); c.lineTo(x + w + 12, GY - 40); c.fill();
      }
      hills(c, W, GY, GY - 52, 22, 0.015, 2, '#b8513f'); hills(c, W, GY, GY - 22, 16, 0.022, 5, '#d9744a');
      c.fillStyle = '#5a2238';
      for (const [x, h] of [[44, 58], [356, 44]]) {
        c.fillRect(x - 5, GY - h, 10, h);
        c.fillRect(x - 17, GY - h * 0.7, 6, h * 0.35); c.fillRect(x - 17, GY - h * 0.45, 14, 6);
        c.fillRect(x + 11, GY - h * 0.85, 6, h * 0.4); c.fillRect(x + 3, GY - h * 0.5, 14, 6);
        c.beginPath(); c.arc(x, GY - h, 5, 0, TAU); c.fill();
      }
      ground(c, W, H, GY, '#e59a5a', '#8a4528', '#ffd59a');
      c.strokeStyle = '#ffffff22'; c.lineWidth = 1.5;
      for (let y = GY + 14; y < H; y += 14) { c.beginPath(); for (let x = 0; x <= W; x += 10) c.lineTo(x, y + Math.sin(x * 0.05 + y) * 2.5); c.stroke(); }
    },
    neon(c, W, H, GY, r) {
      c.fillStyle = vgrad(c, 0, GY, ['#090221', '#2b0a4f', '#5a0f6b']); c.fillRect(0, 0, W, H);
      stars(c, W, 0, GY * 0.55, 50, r, 0.8);
      const sx = W / 2, sy = GY - 60, sr = 85;
      c.save(); c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.clip();
      c.fillStyle = vgrad(c, sy - sr, sy + sr, ['#ffe04a', '#ff7a3d', '#ff2f9b']); c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      c.fillStyle = '#4a0d62';
      for (let i = 0; i < 7; i++) { const y = sy + i * 12, h = 1 + i * 1.3; c.fillRect(sx - sr, y, sr * 2, h); }
      c.restore();
      c.fillStyle = '#14052b'; c.strokeStyle = '#ff2fd0'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(0, GY);
      const pk = [[0, 70], [40, 40], [80, 95], [120, 55], [150, 30], [250, 30], [280, 60], [320, 100], [360, 50], [400, 80]];
      for (const [x, h] of pk) c.lineTo(x, GY - h);
      c.lineTo(W, GY); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#0d0220'; c.fillRect(0, GY, W, H - GY);
      c.strokeStyle = '#00e5ff55'; c.lineWidth = 1;
      for (let i = 1; i <= 7; i++) { const y = GY + (H - GY) * (i / 7) ** 1.8; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      for (let x = -400; x <= 800; x += 50) { c.beginPath(); c.moveTo(W / 2 + (x - W / 2) * 0.12, GY); c.lineTo(x, H); c.stroke(); }
      c.fillStyle = '#ff2fd0'; c.fillRect(0, GY, W, 3);
    },
    cave(c, W, H, GY, r) {
      c.fillStyle = vgrad(c, 0, GY, ['#0d0b1f', '#1d1238', '#251648']); c.fillRect(0, 0, W, H);
      for (let i = 0; i < 6; i++) {
        const x = r() * W, y = r() * GY, rad = 60 + r() * 90, col = i % 2 ? '#1ed79a' : '#a24dff';
        const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, col + '30'); g.addColorStop(1, col + '00');
        c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      stars(c, W, 0, GY, 40, r, 0.35);
      hills(c, W, GY, GY - 110, 45, 0.017, 4, '#170f2e');
      c.fillStyle = '#0a0718';
      for (let i = 0; i < 13; i++) {
        const x = i * 33 + r() * 16 - 6, w = 14 + r() * 20, h = 30 + r() * 90;
        c.beginPath(); c.moveTo(x - w / 2, 0); c.lineTo(x + w / 2, 0); c.lineTo(x + r() * 4 - 2, h); c.closePath(); c.fill();
      }
      const crystal = (x, h, w, a, cols) => {
        c.save(); c.translate(x, GY); c.rotate(a);
        const g = c.createRadialGradient(0, -h * 0.4, 0, 0, -h * 0.4, h); g.addColorStop(0, cols[1] + '44'); g.addColorStop(1, cols[1] + '00');
        c.fillStyle = g; c.fillRect(-h, -h * 1.4, h * 2, h * 1.6);
        c.fillStyle = vgrad(c, -h, 0, [cols[0], cols[1], cols[2]]);
        c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, -h * 0.7); c.lineTo(0, -h); c.lineTo(w / 2, -h * 0.7); c.lineTo(w / 2, 0); c.closePath(); c.fill();
        c.fillStyle = '#ffffff33'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h); c.lineTo(w / 2, -h * 0.7); c.lineTo(w / 2, 0); c.fill();
        c.restore();
      };
      const P = BB.map('cave').pal;
      for (const [x, h, w, a, p] of [[22, 60, 16, -0.3, 0], [40, 42, 12, 0.2, 0], [8, 34, 10, 0.1, 1], [372, 66, 18, 0.25, 1], [352, 40, 12, -0.2, 2], [392, 36, 10, 0.15, 0]]) crystal(x, h, w, a, P[p]);
      ground(c, W, H, GY, '#1b1233', '#0c0819', '#7cf2e0');
    },
    sea(c, W, H, GY, r) {
      c.fillStyle = vgrad(c, 0, GY, ['#0d5a80', '#073a5c', '#03213a']); c.fillRect(0, 0, W, H);
      c.fillStyle = '#ffffff0d';
      for (let i = 0; i < 5; i++) { const x = 30 + i * 85; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 40, 0); c.lineTo(x + 120, GY); c.lineTo(x + 50, GY); c.fill(); }
      c.fillStyle = '#ffffff22';
      for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(r() * W, r() * GY, r() * 1.4 + 0.3, 0, TAU); c.fill(); }
      hills(c, W, GY, GY - 70, 30, 0.014, 2, '#06304a'); hills(c, W, GY, GY - 30, 18, 0.025, 1, '#052538');
      c.lineCap = 'round';
      for (const [x, h, wdt] of [[18, 130, 6], [34, 90, 5], [60, 60, 4], [345, 120, 6], [368, 150, 7], [388, 80, 5], [200, 40, 4]]) {
        c.strokeStyle = '#0e6b55'; c.lineWidth = wdt; c.beginPath(); c.moveTo(x, GY);
        for (let y = 0; y <= h; y += 10) c.lineTo(x + Math.sin(y * 0.08 + x) * 8, GY - y);
        c.stroke();
      }
      c.strokeStyle = '#ffffff40'; c.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(r() * W, GY * 0.3 + r() * GY * 0.65, 2 + r() * 5, 0, TAU); c.stroke(); }
      ground(c, W, H, GY, '#2f5566', '#0f2430', '#6fd3ff');
      c.fillStyle = '#ffffff18';
      for (let i = 0; i < 30; i++) { c.beginPath(); c.ellipse(r() * W, GY + 8 + r() * (H - GY - 10), 3 + r() * 4, 1.5 + r() * 2, 0, 0, TAU); c.fill(); }
    }
  };
  A.paintBg = (c, W, H, GY, mapId) => (PAINT[mapId] || PAINT.night)(c, W, H, GY, seeded(7));

  /* ================= أشكال الكرات ================= */
  A.makeShape = function (style) {
    const s = {style, rot: Math.random() * TAU, ph: Math.random() * TAU, spin: 0, v: []};
    if (style === 'rock') {
      const n = 10 + (Math.random() * 4 | 0);
      for (let i = 0; i < n; i++) s.v.push({a: i / n * TAU, f: BB.rnd(0.8, 1)});
      s.cr = [0, 1, 2].map(() => ({a: Math.random() * TAU, d: BB.rnd(0.15, 0.55), s: BB.rnd(0.12, 0.22)}));
    } else if (style === 'poly') {
      const n = 3 + (Math.random() * 5 | 0);
      for (let i = 0; i < n; i++) s.v.push({a: (i + BB.rnd(-0.25, 0.25)) / n * TAU, f: BB.rnd(0.85, 1.08)});
      s.spin = BB.rnd(0.8, 1.8) * (Math.random() < 0.5 ? -1 : 1);
    } else if (style === 'gem') {
      const n = 6 + (Math.random() * 3 | 0);
      for (let i = 0; i < n; i++) s.v.push({a: (i + BB.rnd(-0.12, 0.12)) / n * TAU, f: BB.rnd(0.88, 1)});
      s.spin = BB.rnd(0.3, 0.7) * (Math.random() < 0.5 ? -1 : 1);
    }
    return s;
  };
  function polyPath(c, x, y, r, v, rot, sc = 1) {
    c.beginPath();
    v.forEach((p, i) => { const a = p.a + rot, rr = r * p.f * sc; i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); });
    c.closePath();
  }
  function blobPath(c, x, y, r, ph, t) {
    c.beginPath();
    for (let i = 0; i <= 18; i++) {
      const a = i / 18 * TAU, rr = r * (1 + 0.06 * Math.sin(t * 3 + i * 1.7 + ph)), py = y + Math.sin(a) * rr * (a > 0 && a < Math.PI ? 0.78 : 1);
      i ? c.lineTo(x + Math.cos(a) * rr, py) : c.moveTo(x + Math.cos(a) * rr, py);
    }
    c.closePath();
  }
  function shapePath(c, b, r, t) {
    const s = b.shape;
    if (s.style === 'rock' || s.style === 'poly' || s.style === 'gem') polyPath(c, b.x, b.y, r, s.v, s.rot);
    else if (s.style === 'blob') blobPath(c, b.x, b.y, r, s.ph, t);
    else { c.beginPath(); c.arc(b.x, b.y, r, 0, TAU); }
  }
  function radial(c, x, y, r, col) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, col[0]); g.addColorStop(0.55, col[1]); g.addColorStop(1, col[2]); return g;
  }

  A.drawBall = function (c, b, r, GY, t, frozen, lookX) {
    const {x, y} = b, s = b.shape, col = b.c;
    const h = BB.clamp((GY - y) / 400, 0, 1);
    c.fillStyle = `rgba(0,0,0,${0.32 - h * 0.22})`; c.beginPath(); c.ellipse(x, GY + 2, r * (1 - h * 0.5), r * 0.22 * (1 - h * 0.5), 0, 0, TAU); c.fill();

    if (s.style === 'ball') {
      c.fillStyle = radial(c, x, y, r, col); shapePath(c, b, r, t); c.fill();
      c.lineWidth = 2; c.strokeStyle = col[2]; c.stroke();
      c.fillStyle = '#ffffff55'; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.45, r * 0.25, r * 0.14, -0.6, 0, TAU); c.fill();
    } else if (s.style === 'rock') {
      c.fillStyle = radial(c, x, y, r, col); shapePath(c, b, r, t); c.fill();
      c.lineWidth = 2.5; c.strokeStyle = col[2]; c.stroke();
      for (const k of s.cr) {
        const a = k.a + s.rot, cx = x + Math.cos(a) * r * k.d, cy = y + Math.sin(a) * r * k.d;
        c.fillStyle = col[2] + '88'; c.beginPath(); c.arc(cx, cy, r * k.s, 0, TAU); c.fill();
        c.strokeStyle = col[0] + '66'; c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy, r * k.s, 0.2, 1.8); c.stroke();
      }
    } else if (s.style === 'poly') {
      shapePath(c, b, r, t);
      c.globalAlpha = 0.25; c.fillStyle = col[1]; c.fill();
      c.globalAlpha = 0.35; c.lineWidth = 8; c.strokeStyle = col[1]; c.lineJoin = 'round'; c.stroke();
      c.globalAlpha = 1; c.lineWidth = 2.5; c.strokeStyle = col[0]; c.stroke();
      polyPath(c, x, y, r, s.v, s.rot, 0.62); c.globalAlpha = 0.4; c.lineWidth = 1.5; c.strokeStyle = col[1]; c.stroke(); c.globalAlpha = 1;
    } else if (s.style === 'gem') {
      c.fillStyle = col[1]; shapePath(c, b, r, t); c.fill();
      const n = s.v.length, px = x + r * 0.08, py = y - r * 0.12;
      for (let i = 0; i < n; i++) {
        const p = s.v[i], q = s.v[(i + 1) % n];
        c.fillStyle = i % 3 === 0 ? col[0] + '88' : i % 3 === 1 ? col[2] + '66' : col[1] + '00';
        c.beginPath(); c.moveTo(px, py);
        c.lineTo(x + Math.cos(p.a + s.rot) * r * p.f, y + Math.sin(p.a + s.rot) * r * p.f);
        c.lineTo(x + Math.cos(q.a + s.rot) * r * q.f, y + Math.sin(q.a + s.rot) * r * q.f); c.closePath(); c.fill();
      }
      polyPath(c, px, py, r, s.v, s.rot, 0.42); c.fillStyle = col[0] + '55'; c.fill();
      shapePath(c, b, r, t); c.lineWidth = 2; c.strokeStyle = col[0]; c.stroke();
    } else if (s.style === 'blob') {
      c.strokeStyle = col[1] + 'aa'; c.lineWidth = Math.max(2, r * 0.09); c.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const tx = x + (i - 1.5) * r * 0.42; c.beginPath(); c.moveTo(tx, y + r * 0.5);
        for (let k = 1; k <= 5; k++) c.lineTo(tx + Math.sin(t * 4 + k + i + s.ph) * r * 0.1, y + r * 0.5 + k * r * 0.16);
        c.stroke();
      }
      c.globalAlpha = 0.9; c.fillStyle = radial(c, x, y, r, col); shapePath(c, b, r, t); c.fill(); c.globalAlpha = 1;
      c.lineWidth = 2; c.strokeStyle = col[0] + 'aa'; c.stroke();
      c.fillStyle = '#ffffff66'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.38, r * 0.22, r * 0.12, -0.5, 0, TAU); c.fill();
      c.fillStyle = '#ffffff22'; c.beginPath(); c.arc(x + r * 0.3, y - r * 0.1, r * 0.12, 0, TAU); c.arc(x - r * 0.1, y + r * 0.2, r * 0.08, 0, TAU); c.fill();
    }

    if (frozen) {
      shapePath(c, b, r, t); c.fillStyle = '#c8f2ff77'; c.fill(); c.strokeStyle = '#ffffffcc'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = '#ffffff88'; c.lineWidth = 1.2; c.beginPath();
      c.moveTo(x - r * 0.5, y - r * 0.2); c.lineTo(x - r * 0.1, y); c.lineTo(x - r * 0.25, y + r * 0.4);
      c.moveTo(x + r * 0.2, y - r * 0.5); c.lineTo(x + r * 0.35, y - r * 0.1); c.stroke();
    }
    if (b.flash > 0) { shapePath(c, b, r, t); c.fillStyle = '#ffffffaa'; c.fill(); }

    let ty = y + 1, fsMul = 1;
    if (b.boss) {
      const cy = y - r * 0.95;
      c.fillStyle = '#ffd34a'; c.strokeStyle = '#8a5a00'; c.lineWidth = 2; c.beginPath();
      c.moveTo(x - r * 0.42, cy + r * 0.22); c.lineTo(x - r * 0.46, cy - r * 0.18); c.lineTo(x - r * 0.22, cy + r * 0.02); c.lineTo(x, cy - r * 0.28);
      c.lineTo(x + r * 0.22, cy + r * 0.02); c.lineTo(x + r * 0.46, cy - r * 0.18); c.lineTo(x + r * 0.42, cy + r * 0.22); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#ff3d63'; c.beginPath(); c.arc(x, cy + r * 0.06, r * 0.05, 0, TAU); c.fill();
      const look = BB.clamp((lookX - x) / 200, -1, 1);
      for (const sgn of [-1, 1]) {
        const ex = x + sgn * r * 0.3, ey = y - r * 0.15;
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ex, ey, r * 0.17, r * 0.2, 0, 0, TAU); c.fill();
        c.fillStyle = '#1a1030'; c.beginPath(); c.arc(ex + look * r * 0.07, ey + r * 0.06, r * 0.08, 0, TAU); c.fill();
        c.strokeStyle = '#1a1030'; c.lineWidth = r * 0.07; c.lineCap = 'round'; c.beginPath();
        c.moveTo(ex - sgn * r * 0.18, ey - r * 0.32); c.lineTo(ex + sgn * r * 0.14, ey - r * 0.22); c.stroke();
      }
      ty = y + r * 0.42; fsMul = 0.55;
    }
    const txt = BB.fmt(b.hp);
    const fs = r * (txt.length > 3 ? 0.58 : txt.length > 2 ? 0.7 : 0.85) * fsMul;
    c.font = `900 ${Math.max(11, fs)}px Cairo, Tahoma, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#00000077'; c.strokeText(txt, x, ty); c.fillStyle = '#fff'; c.fillText(txt, x, ty);
  };

  /* ================= المدافع ================= */
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); }
  function steel(c, x0, x1, gold) {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    if (gold) { g.addColorStop(0, '#b8862a'); g.addColorStop(0.5, '#ffe9a8'); g.addColorStop(1, '#a0701c'); }
    else { g.addColorStop(0, '#9aa3d6'); g.addColorStop(0.5, '#f1f3ff'); g.addColorStop(1, '#8a93c8'); }
    return g;
  }
  A.drawCannon = function (c, sk, x, y, o) {
    o = o || {};
    const rec = o.recoil || 0;
    c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha;
    c.fillStyle = '#00000055'; c.beginPath(); c.ellipse(x, y + 3, 30, 5, 0, 0, TAU); c.fill();
    const band = '#4b5390';
    switch (sk.barrel) {
      case 'long':
        c.fillStyle = steel(c, x - 6, x + 6); rr(c, x - 6, y - 76 + rec, 12, 46, 4);
        c.fillStyle = sk.body[1]; c.fillRect(x - 7, y - 74 + rec, 14, 4); c.fillRect(x - 7, y - 60 + rec, 14, 3); break;
      case 'heavy':
        c.fillStyle = steel(c, x - 11, x + 11); rr(c, x - 11, y - 56 + rec, 22, 26, 5);
        c.fillStyle = '#3a2030'; c.fillRect(x - 13, y - 58 + rec, 26, 7); c.fillRect(x - 12, y - 44 + rec, 24, 3); break;
      case 'magnet':
        c.fillStyle = steel(c, x - 12, x + 12); rr(c, x - 12, y - 40 + rec, 24, 8, 3);
        for (const dx of [-12, 5]) { c.fillStyle = steel(c, x + dx, x + dx + 7); rr(c, x + dx, y - 62 + rec, 7, 26, 2); c.fillStyle = '#ff3d55'; rr(c, x + dx, y - 64 + rec, 7, 9, 2); }
        break;
      case 'twin':
        for (const dx of [-13, 3]) { c.fillStyle = steel(c, x + dx, x + dx + 10); rr(c, x + dx, y - 62 + rec, 10, 32, 3); c.fillStyle = band; c.fillRect(x + dx - 1, y - 60 + rec, 12, 4); }
        break;
      case 'coil':
        c.fillStyle = steel(c, x - 8, x + 8); rr(c, x - 8, y - 64 + rec, 16, 34, 4);
        c.fillStyle = '#ffe066'; for (let i = 0; i < 3; i++) rr(c, x - 10, y - 60 + i * 9 + rec, 20, 4, 2); break;
      case 'dragon':
        c.fillStyle = steel(c, x - 12, x + 12, true); c.beginPath();
        c.moveTo(x - 7, y - 32); c.lineTo(x - 12, y - 64 + rec); c.lineTo(x + 12, y - 64 + rec); c.lineTo(x + 7, y - 32); c.closePath(); c.fill();
        c.fillStyle = '#7a1f0a'; c.fillRect(x - 12, y - 64 + rec, 24, 4);
        c.fillStyle = sk.body[1];
        for (const dx of [-20, -8, 4, 16]) { c.beginPath(); c.moveTo(x + dx, y - 35); c.lineTo(x + dx + 2, y - 44); c.lineTo(x + dx + 5, y - 35); c.fill(); }
        break;
      default:
        c.fillStyle = steel(c, x - 8, x + 8); rr(c, x - 8, y - 62 + rec, 16, 32, 4);
        c.fillStyle = band; c.fillRect(x - 9, y - 60 + rec, 18, 4);
    }
    const g = c.createLinearGradient(0, y - 36, 0, y - 14); g.addColorStop(0, sk.body[0]); g.addColorStop(1, sk.body[1]);
    c.fillStyle = g; rr(c, x - 24, y - 36, 48, 22, 9);
    c.fillStyle = '#ffffff38'; rr(c, x - 18, y - 33, 36, 5, 3);
    if (sk.barrel === 'dome') {
      c.fillStyle = '#ffffff22'; c.strokeStyle = sk.body[0]; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y - 30, 20, Math.PI, 0); c.fill(); c.stroke();
      c.fillStyle = steel(c, x - 7, x + 7); rr(c, x - 7, y - 64 + rec, 14, 18, 4);
    }
    const wa = o.wheel || 0;
    for (const wx of [x - 15, x + 15]) {
      c.fillStyle = '#20254d'; c.beginPath(); c.arc(wx, y - 11, 11, 0, TAU); c.fill();
      c.strokeStyle = sk.wheel; c.lineWidth = 2.5; c.stroke();
      c.globalAlpha *= 0.75; c.lineWidth = 2; c.beginPath();
      for (let i = 0; i < 3; i++) { const a = wa + i * 2.094; c.moveTo(wx, y - 11); c.lineTo(wx + Math.cos(a) * 9, y - 11 + Math.sin(a) * 9); }
      c.stroke(); c.globalAlpha /= 0.75;
    }
    if (o.shield) {
      const p = 0.75 + 0.25 * Math.sin((o.t || 0) * 6);
      c.globalAlpha = 0.16 * p; c.fillStyle = '#b57bff'; c.beginPath(); c.arc(x, y - 30, 42, 0, TAU); c.fill();
      c.globalAlpha = 0.8 * p; c.strokeStyle = '#d6b8ff'; c.lineWidth = 2.5; c.stroke();
    }
    c.restore();
  };

  /* ================= القدرات والعملات ================= */
  A.drawPowerIcon = function (c, type, x, y, s, col) {
    c.save(); c.translate(x, y); c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
    if (type === 'double') { rr(c, -s * 0.48, -s * 0.6, s * 0.3, s * 1.2, s * 0.12); rr(c, s * 0.18, -s * 0.6, s * 0.3, s * 1.2, s * 0.12); }
    else if (type === 'triple') { for (const a of [-0.42, 0, 0.42]) { c.save(); c.translate(0, s * 0.6); c.rotate(a); rr(c, -s * 0.12, -s * 1.25, s * 0.24, s * 1.05, s * 0.1); c.restore(); } }
    else if (type === 'rapid') { c.beginPath(); [[0.2, -1], [-0.55, 0.12], [-0.05, 0.12], [-0.2, 1], [0.55, -0.18], [0.05, -0.18]].forEach(([px, py], i) => i ? c.lineTo(px * s, py * s) : c.moveTo(px * s, py * s)); c.closePath(); c.fill(); }
    else if (type === 'freeze') {
      c.lineWidth = s * 0.16; c.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI / 3, dx = Math.cos(a) * s, dy = Math.sin(a) * s; c.moveTo(-dx, -dy); c.lineTo(dx, dy);
        for (const sg of [-1, 1]) { const bx = dx * 0.6 * sg, by = dy * 0.6 * sg, b1 = a + sg * Math.PI * 0.82;
          c.moveTo(bx, by); c.lineTo(bx + Math.cos(b1 + 0.6) * s * 0.3 * sg, by + Math.sin(b1 + 0.6) * s * 0.3 * sg);
          c.moveTo(bx, by); c.lineTo(bx + Math.cos(b1 - 0.6) * s * 0.3 * sg, by + Math.sin(b1 - 0.6) * s * 0.3 * sg); }
      }
      c.stroke();
    }
    else if (type === 'power') { c.font = `900 ${s * 1.25}px Cairo, Tahoma, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillText('x2', 0, s * 0.08); }
    else if (type === 'shield') {
      c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.82, -s * 0.62); c.quadraticCurveTo(s * 0.82, s * 0.5, 0, s); c.quadraticCurveTo(-s * 0.82, s * 0.5, -s * 0.82, -s * 0.62); c.closePath(); c.fill();
    }
    c.restore();
  };
  A.drawPower = function (c, type, x, y, s, alpha, t) {
    const col = BB.POWERS[type].color;
    c.save(); c.globalAlpha = alpha;
    const g = c.createRadialGradient(x, y, s * 0.6, x, y, s * 1.7); g.addColorStop(0, col + '55'); g.addColorStop(1, col + '00');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, s * 1.7, 0, TAU); c.fill();
    c.fillStyle = '#0d1130'; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
    c.lineWidth = 3; c.strokeStyle = col; c.stroke();
    A.drawPowerIcon(c, type, x, y, s * 0.55, col);
    c.restore();
  };
  A.drawCoin = function (c, x, y, r) {
    c.fillStyle = '#ffc83d'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = '#b9780a'; c.lineWidth = r * 0.18; c.beginPath(); c.arc(x, y, r * 0.68, 0, TAU); c.stroke();
    c.fillStyle = '#fff6'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, TAU); c.fill();
  };
})(window.BB);
