/* 星海山海 · 像素精灵库（游戏与大厅共用）
 * 全部为原创山海经造型：炮台 6 种、异兽 7 种、星域镇守 5 位。
 * 所有绘制函数都以 (0,0) 为原点、用整数像素坐标画，调用方负责 translate / scale。 */
(function () {
  'use strict';

  // ==================== 五行 ====================
  const ELEM = {
    metal: { zh: '金', c: '#facc15', dark: '#a16207' },
    wood:  { zh: '木', c: '#4ade80', dark: '#15803d' },
    water: { zh: '水', c: '#38bdf8', dark: '#0369a1' },
    fire:  { zh: '火', c: '#fb923c', dark: '#c2410c' },
    earth: { zh: '土', c: '#e0a85a', dark: '#8a5a1c' }
  };
  const ORDER = ['wood', 'fire', 'earth', 'metal', 'water']; // 相生顺序：木→火→土→金→水→木
  const KE = { metal: 'wood', wood: 'earth', earth: 'water', water: 'fire', fire: 'metal' };      // 甲克乙
  const SHENG = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };   // 甲生乙
  function elemMult(att, def) {
    if (!att || !def) return 1;
    if (KE[att] === def) return 2;
    if (KE[def] === att) return 0.5;
    return 1;
  }
  const KE_BY = {}; Object.keys(KE).forEach(k => { KE_BY[KE[k]] = k; }); // 被谁克

  function painter(g, flash) {
    return (x, y, w, h, c) => { g.fillStyle = flash ? '#ffffff' : c; g.fillRect(x, y, w, h); };
  }

  // ==================== 轨道基座 ====================
  function drawPedestal(g, opts = {}) {
    const r = painter(g, false);
    const glow = opts.color || '#475569';
    r(-12, -2, 24, 6, '#1e1b3a');
    r(-10, -4, 20, 2, '#2c2870');
    r(-13, 0, 26, 3, '#2c2870');
    r(-10, 4, 20, 2, '#151233');
    if (opts.empty) {
      r(-8, -3, 16, 1, opts.hover ? '#ffd23f' : '#4c4a8a');
      if (opts.hover) { r(-1, -10, 2, 6, '#ffd23f'); r(-3, -8, 6, 2, '#ffd23f'); }
    } else {
      r(-9, -3, 18, 1, glow); r(-12, 1, 1, 1, glow); r(11, 1, 1, 1, glow);
    }
    if (opts.selected) { r(-14, -5, 2, 2, '#ffd23f'); r(12, -5, 2, 2, '#ffd23f'); r(-14, 5, 2, 2, '#ffd23f'); r(12, 5, 2, 2, '#ffd23f'); }
  }

  // ==================== 炮台 ====================
  // tower: { id, lv, aim, kick(0..1), t } ; 原点在基座中心
  function drawTower(g, id, o = {}) {
    const t = o.t || 0, lv = o.lv || 1, kick = o.kick || 0, flash = !!o.flash;
    const r = painter(g, flash);
    const trim = lv >= 2;
    if (lv >= 3 && !flash) {
      const c = o.glow || '#ffd23f';
      g.globalAlpha = 0.18 + 0.12 * Math.sin(t * 4);
      r(-12, -30, 24, 30, c);
      g.globalAlpha = 1;
    }
    if (id === 'bow') { // 后羿神弓（金）
      r(-6, -6, 12, 7, '#78350f'); r(-7, -7, 14, 2, trim ? '#facc15' : '#a16207');
      r(-3, -12, 6, 6, '#92400e'); r(-4, -13, 8, 2, '#facc15');
      g.save(); g.translate(0, -15); g.rotate(o.aim || 0);
      const G = trim ? '#fde047' : '#eab308';
      for (let y = -10; y <= 10; y += 2) { const x = 6 - Math.round((y * y) / 22); r(x, y - 1, 2, 2, G); }
      const pull = Math.round((1 - kick) * 4);
      r(1 - pull, -9, 1, 18, '#f8fafc');
      if (kick < 0.5) { r(-5 - pull, 0, 13, 1, '#e5e7eb'); r(8 - pull, -1, 3, 3, '#facc15'); r(-6 - pull, -1, 2, 3, '#ef4444'); }
      g.restore();
    } else if (id === 'drum') { // 雷泽神鼓（水）
      const hit = kick > 0.4;
      r(-9, -3, 2, 6, '#1e3a8a'); r(7, -3, 2, 6, '#1e3a8a');
      r(-10, -17 + (hit ? 1 : 0), 20, 3, hit ? '#ffffff' : '#bfdbfe');
      r(-9, -14, 18, 11, '#1d4ed8'); r(-9, -14, 18, 2, '#2563eb');
      r(-10, -15, 20, 2, '#e0f2fe'); r(-10, -4, 20, 2, '#e0f2fe');
      for (let x = -8; x <= 6; x += 4) { r(x, -12, 2, 1, '#facc15'); r(x, -6, 2, 1, '#facc15'); }
      r(-1, -12, 2, 2, '#fde047'); r(0, -10, 2, 2, '#fde047'); r(-1, -8, 2, 2, '#fde047');
      const b = Math.round(Math.sin(t * 2.4) * 1.5);
      r(-15, -22 + b, 6, 2, '#e0f2fe'); r(-14, -23 + b, 3, 1, '#f8fafc');
      r(9, -24 - b, 6, 2, '#e0f2fe'); r(10, -25 - b, 3, 1, '#f8fafc');
      if (trim) { r(-12, -10, 2, 2, '#facc15'); r(10, -10, 2, 2, '#facc15'); }
    } else if (id === 'tree') { // 建木灵根（木）
      const sw = Math.round(Math.sin(t * 1.5) * 1);
      r(-6, 1, 12, 2, '#5c3b1a'); r(-2, -14, 4, 15, '#78350f'); r(-1, -14, 1, 15, '#92400e');
      r(-9 + sw, -24, 18, 9, '#15803d'); r(-7 + sw, -28, 14, 5, '#16a34a'); r(-4 + sw, -31, 8, 4, '#22c55e');
      r(-6 + sw, -27, 3, 2, '#4ade80'); r(2 + sw, -23, 3, 2, '#4ade80');
      const glow = kick > 0.3 ? '#ffffff' : '#fde047';
      r(-6 + sw, -20, 2, 2, glow); r(4 + sw, -26, 2, 2, glow); if (trim) r(0 + sw, -30, 2, 2, glow);
    } else if (id === 'bird') { // 毕方火鸟（火）
      const flip = Math.cos(o.aim || 0) < 0 ? -1 : 1;
      r(-7, -6, 14, 2, '#b45309'); r(-6, -4, 12, 5, '#7c2d12');
      const fl = Math.round(Math.sin(t * 12) * 1);
      r(-4, -9 - fl, 8, 3, '#f97316'); r(-2, -11 - fl, 4, 2, '#fde047');
      g.save(); g.scale(flip, 1);
      r(0, -12, 1, 6, '#f8fafc');
      r(-4, -18, 9, 6, '#2563eb'); r(-3, -17, 2, 2, '#ef4444'); r(1, -16, 2, 2, '#ef4444');
      r(-7, -17, 3, 2, '#1e40af');
      r(4, -23, 2, 6, '#2563eb'); r(4, -26, 4, 3, '#2563eb'); r(8, -25, 4, 1, '#f8fafc'); r(6, -25, 1, 1, '#fde047');
      if (kick > 0.3) r(-3, -23, 7, 3, '#60a5fa'); else r(-3, -19, 7, 2, '#1d4ed8');
      if (trim) r(5, -28, 2, 2, '#ef4444');
      g.restore();
    } else if (id === 'stone') { // 息壤石灵（土）
      const sq = Math.round(kick * 3);
      r(-9, -6, 18, 8, '#8a5a1c'); r(-9, -6, 18, 1, '#a16207');
      r(-7, -14 + sq, 14, 8, '#a16207'); r(-7, -14 + sq, 14, 1, '#b7791f');
      r(-5, -21 + sq * 2, 10, 7, '#b7791f'); r(-3, -24 + sq * 2, 6, 3, '#e0a85a');
      r(-3, -18 + sq * 2, 2, 2, '#fde047'); r(1, -18 + sq * 2, 2, 2, '#fde047');
      r(-5, -10 + sq, 1, 3, '#5c3b1a'); r(4, -4, 1, 3, '#5c3b1a');
      if (trim) { r(-10, -2, 2, 2, '#4ade80'); r(8, -3, 2, 2, '#4ade80'); }
    } else if (id === 'turtle') { // 洛书灵龟（中）
      const bob = Math.round(Math.sin(t * 2) * 1);
      r(-9, -2, 3, 3, '#65a30d'); r(6, -2, 3, 3, '#65a30d'); r(8, -8 + bob, 4, 4, '#a3e635'); r(10, -7 + bob, 1, 1, '#111');
      r(-8, -12 + bob, 16, 10, '#0f766e'); r(-6, -14 + bob, 12, 2, '#14b8a6'); r(-9, -4 + bob, 18, 2, '#134e4a');
      for (let gx = -1; gx <= 1; gx++) for (let gy = 0; gy <= 2; gy++) {
        const on = (Math.floor(t * 2) + gx + gy * 3) % 3 === 0;
        r(gx * 4 - 1, -11 + gy * 3 + bob, 2, 2, on ? '#fef08a' : '#5eead4');
      }
      for (let k = 0; k < 4; k++) { const a = t * 1.5 + k * Math.PI / 2; r(Math.round(Math.cos(a) * 12) - 1, -20 + Math.round(Math.sin(a) * 3), 2, 2, '#fef08a'); }
    }
    if (o.stun > 0 && !flash) {
      for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; r(Math.round(Math.cos(a) * 8) - 1, -32 + Math.round(Math.sin(a) * 2), 2, 2, '#a5f3fc'); }
    }
  }

  // ==================== 异兽 ====================
  // 原点为身体中心，默认朝右
  function drawEnemy(g, kind, o = {}) {
    const t = o.t || 0, r = painter(g, !!o.flash);
    if (kind === 'ershu') { // 耳鼠：以耳为翼
      const f = Math.round(Math.sin(t * 16) * 2);
      r(-9, -10 - f, 7, 6, '#c8915a'); r(-8, -9 - f, 5, 4, '#f5c6a5');
      r(0, -11 + f, 7, 6, '#c8915a'); r(1, -10 + f, 5, 4, '#f5c6a5');
      r(-7, -4, 13, 9, '#a8743c'); r(-6, -5, 11, 1, '#c8915a'); r(-6, 4, 11, 2, '#7a5128');
      r(3, -4, 6, 6, '#a8743c'); r(8, -1, 2, 2, '#f472b6'); r(5, -3, 2, 2, '#111');
      r(-11, 0, 4, 1, '#7a5128'); r(-13, -1, 2, 1, '#7a5128');
      r(-4, 5, 2, 2, '#5c3b1a'); r(2, 5, 2, 2, '#5c3b1a');
    } else if (kind === 'xingtian') { // 刑天：以乳为目，以脐为口
      const st = Math.round(Math.sin(t * 6) * 1);
      r(-5, 6, 4, 7 + st, '#57534e'); r(1, 6, 4, 7 - st, '#57534e');
      r(-6, 12 + st, 5, 2, '#292524'); r(1, 12 - st, 5, 2, '#292524');
      r(-11, -15, 2, 18, '#78350f'); r(-15, -16, 5, 7, '#e5e7eb'); r(-15, -16, 1, 7, '#9ca3af');
      r(-10, -7, 3, 8, '#b45309');
      r(-7, -9, 14, 15, '#b45309'); r(-6, -8, 12, 2, '#d97706');
      r(-3, -11, 6, 2, '#7f1d1d');
      r(-6, -7, 4, 1, '#451a03'); r(2, -7, 4, 1, '#451a03');
      r(-5, -5, 3, 3, '#ffffff'); r(2, -5, 3, 3, '#ffffff'); r(-4, -4, 2, 2, '#111'); r(3, -4, 2, 2, '#111');
      r(-3, 1, 6, 2, '#450a0a'); r(-2, 1, 1, 1, '#fff'); r(1, 1, 1, 1, '#fff');
      r(-7, 5, 14, 3, '#44403c');
      r(6, -9, 6, 15, '#9ca3af'); r(7, -8, 4, 13, '#d1d5db'); r(8, -3, 2, 3, '#facc15');
    } else if (kind === 'wenyao') { // 文鳐鱼：鱼身鸟翼，苍文白首赤喙
      const up = Math.sin(t * 12) > 0;
      r(-9, -3, 15, 7, '#7dd3fc'); r(-8, -4, 13, 1, '#bae6fd'); r(-8, 4, 13, 1, '#0284c7');
      r(-5, -3, 1, 7, '#0369a1'); r(-1, -3, 1, 7, '#0369a1');
      r(5, -3, 5, 7, '#f1f5f9'); r(10, 0, 3, 2, '#ef4444'); r(7, -2, 2, 2, '#111');
      r(-13, -5, 4, 4, '#38bdf8'); r(-13, 2, 4, 4, '#38bdf8');
      if (up) { r(-4, -11, 9, 2, '#e0f2fe'); r(-3, -9, 7, 5, '#bae6fd'); }
      else { r(-4, 5, 9, 2, '#e0f2fe'); r(-3, 2, 7, 4, '#bae6fd'); }
    } else if (kind === 'jingwei') { // 精卫：状如乌，文首白喙赤足，衔石
      const f = Math.sin(t * 14) > 0 ? -3 : 0;
      r(-8, -2, 3, 2, '#111827');
      r(-5, -3, 10, 7, '#1f2937'); r(-4, 2, 8, 2, '#374151');
      r(-4, -7 + f, 8, 3, '#111827'); r(-3, -6 + f, 6, 1, '#374151');
      r(3, -7, 6, 6, '#1f2937'); r(4, -7, 4, 1, '#f97316'); r(3, -6, 1, 2, '#f97316'); r(6, -5, 1, 1, '#fde047');
      r(9, -5, 4, 2, '#f8fafc');
      r(-1, 4, 1, 3, '#ef4444'); r(2, 4, 1, 3, '#ef4444');
      r(-2, 7, 5, 3, '#9ca3af'); r(-1, 7, 2, 1, '#d1d5db');
    } else if (kind === 'jiuwei') { // 九尾狐：青丘之狐
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (0.62 + k * 0.095) + Math.sin(t * 3 + k) * 0.06;
        for (let s = 1; s <= 3; s++) {
          const x = -6 + Math.round(Math.cos(a) * s * 3.4), y = -1 - Math.round(Math.sin(a) * s * 3.4);
          r(x - 1, y - 1, 3, 3, s === 3 ? '#86efac' : '#fde68a');
        }
      }
      const st = Math.sin(t * 9) > 0 ? 1 : 0;
      r(-5, 3, 2, 3 + st, '#d97706'); r(3, 3, 2, 3 - st, '#d97706');
      r(-6, -3, 12, 7, '#fcd34d'); r(-5, 3, 10, 1, '#fef3c7');
      r(5, -8, 6, 6, '#fcd34d'); r(5, -10, 2, 2, '#fcd34d'); r(9, -10, 2, 2, '#fcd34d');
      r(11, -5, 3, 2, '#fef3c7'); r(8, -7, 1, 1, '#111'); r(7, -9, 1, 1, '#ef4444');
    } else if (kind === 'huhuo') { // 狐火
      const fl = Math.round(Math.sin(t * 18) * 1);
      r(-3, -2, 6, 6, '#fb923c'); r(-2, -5 - fl, 4, 4, '#fdba74'); r(-1, -7 - fl, 2, 2, '#fef3c7');
      r(-1, 0, 2, 2, '#fff7ed'); r(-2, 0, 1, 1, '#7c2d12'); r(1, 0, 1, 1, '#7c2d12');
    } else if (kind === 'pixiu') { // 貔貅宝船
      const f = Math.round(Math.sin(t * 8) * 2);
      r(-13, 5, 26, 4, '#e0e7ff'); r(-10, 3, 8, 3, '#f8fafc'); r(2, 3, 9, 3, '#f8fafc'); r(-14, 8, 28, 2, '#a5b4fc');
      r(-6, -12 - f, 7, 4, '#fef3c7');
      r(-8, -6, 14, 9, '#facc15'); r(-7, -6, 12, 2, '#fde68a'); r(-6, 1, 10, 2, '#ca8a04');
      r(4, -11, 8, 7, '#facc15'); r(7, -14, 2, 3, '#fde68a'); r(9, -9, 2, 2, '#111'); r(10, -6, 3, 1, '#7c2d12'); r(3, -10, 2, 6, '#f59e0b');
      r(-11, -5, 3, 2, '#f59e0b');
      for (let k = 0; k < 3; k++) { const a = t * 2.5 + k * 2.1; r(Math.round(Math.cos(a) * 15) - 2, -2 + Math.round(Math.sin(a) * 6) - 2, 4, 4, '#fde047'); }
    }
  }
  // 死亡碎片配色
  const PALETTE = {
    ershu: ['#a8743c', '#c8915a', '#f5c6a5'], xingtian: ['#b45309', '#9ca3af', '#e5e7eb'],
    wenyao: ['#7dd3fc', '#f1f5f9', '#0369a1'], jingwei: ['#1f2937', '#f97316', '#9ca3af'],
    jiuwei: ['#fcd34d', '#fde68a', '#86efac'], huhuo: ['#fb923c', '#fdba74', '#fef3c7'],
    pixiu: ['#facc15', '#fde68a', '#e0e7ff'],
    boss: [['#e2e8f0', '#a855f7', '#94a3b8'], ['#dc2626', '#f97316', '#facc15'], ['#f472b6', '#c084fc', '#db2777'], ['#94a3b8', '#22d3ee', '#475569'], ['#b91c1c', '#fca5a5', '#7c3aed']]
  };

  // ==================== 星域镇守（96×92 画框，脚底约 y=85） ====================
  function drawBoss(g, i, t, hot, opts = {}) {
    const flash = !!opts.flash;
    const r = (x, y, w, h, c) => { g.fillStyle = flash ? '#ffffff' : c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const oval = (cx, cy, rx, ry, c) => {
      for (let yy = -ry; yy < ry; yy += 2) {
        const k = (yy + 1) / ry, hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - k * k)));
        if (hw > 0) r(cx - hw, cy + yy, hw * 2, 2, c);
      }
    };
    if (opts.bg) {
      // 星空背景
      g.fillStyle = '#05041a'; g.fillRect(0, 0, 96, 92);
      const tint = ['#10b981', '#f97316', '#c084fc', '#38bdf8', '#f43f5e'][i];
      g.globalAlpha = 0.22; oval(48, 92, 60, 22, tint); g.globalAlpha = 1;
      for (let k = 0; k < 16; k++) {
        const sx = (k * 37 + i * 13) % 94, sy = (k * 23 + i * 31) % 64;
        g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + k * 2.1));
        r(sx, sy, k % 5 === 0 ? 2 : 1, k % 5 === 0 ? 2 : 1, k % 3 ? '#e0e7ff' : '#fde68a');
      }
      g.globalAlpha = 1;
    }
    if (opts.shadow !== false) { g.globalAlpha = 0.4; oval(48, 85, 26, 4, '#000'); g.globalAlpha = 1; }

    if (i === 0) { // 相柳：九头冰蛇
      oval(48, 76, 28, 9, '#64748b'); oval(48, 74, 26, 7, '#e2e8f0'); r(26, 78, 44, 2, '#c4b5fd');
      for (let k = 0; k < 4; k++) r(30 + k * 11, 70, 3, 2, '#a855f7');
      const heads = [];
      for (let k = 0; k < 5; k++) {
        const d = k - 2;
        const hx = 48 + d * 15 + Math.sin(t * 2.2 + k * 1.3) * 3;
        const hy = 24 + Math.abs(d) * 9 + Math.cos(t * 2.6 + k) * 2 - (hot && d === 0 ? 4 : 0);
        const bx = 48 + d * 6, by = 70;
        for (let s = 0; s <= 7; s++) {
          const u = s / 7;
          const nx = bx + (hx - bx) * u + Math.sin(u * Math.PI) * d * 3, ny = by + (hy - by) * u;
          r(nx - 3, ny - 3, 6, 6, s % 2 ? '#e2e8f0' : '#cbd5e1');
          if (s % 3 === 1) r(nx - 1, ny - 3, 2, 2, '#a855f7');
        }
        heads.push([hx, hy, d === 0]);
      }
      heads.forEach(([hx, hy, big]) => {
        const w = big ? 14 : 10, h = big ? 10 : 8;
        r(hx - w / 2, hy - h / 2, w, h, '#f8fafc');
        r(hx - w / 2, hy + h / 2 - 2, w, 2, '#94a3b8');
        r(hx - w / 2 + 2, hy - 2, 2, 2, '#f43f5e'); r(hx + w / 2 - 4, hy - 2, 2, 2, '#f43f5e');
        r(hx - 1, hy - h / 2 - 3, 2, 3, '#a855f7');
        if (big) r(hx - 2, hy - h / 2 + 1, 4, 3, '#c084fc');
        const puff = (t * 1.4 + hx * 0.1) % 1;
        g.globalAlpha = 1 - puff; r(hx - 1 + puff * 4, hy + h / 2 + puff * 8, 2, 2, '#a5f3fc'); g.globalAlpha = 1;
      });
      if (hot) {
        const [hx, hy] = heads[2];
        for (let s = 0; s < 12; s++) {
          const u = s / 11;
          r(hx - 2 + u * 40, hy + 6 + u * 60, 4, 4, s % 2 ? '#67e8f9' : '#ecfeff');
        }
        r(84 + Math.sin(t * 20) * 2, 80, 6, 6, '#a5f3fc');
      }
    } else if (i === 1) { // 祝融：火神巨人
      const step = Math.sin(t * 4) * 1.5;
      if (hot) { for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + t * 3; g.globalAlpha = 0.7; r(48 + Math.cos(a) * 30 - 2, 52 + Math.sin(a) * 30 - 2, 4, 6, k % 2 ? '#f97316' : '#facc15'); } g.globalAlpha = 1; }
      r(38, 66, 9, 16 + step, '#7f1d1d'); r(50, 66, 9, 16 - step, '#7f1d1d');
      r(36, 81 + step, 12, 4, '#451a03'); r(49, 81 - step, 12, 4, '#451a03');
      r(33, 40, 30, 28, '#dc2626');
      r(37, 44, 10, 8, '#f97316'); r(49, 44, 10, 8, '#f97316');
      r(40, 54, 6, 3, '#ea580c'); r(50, 54, 6, 3, '#ea580c'); r(40, 58, 6, 3, '#ea580c'); r(50, 58, 6, 3, '#ea580c');
      r(33, 62, 30, 5, '#facc15'); r(45, 62, 6, 5, '#fde047');
      const ay = hot ? -16 : 0;
      r(22, 42 + ay, 11, 20, '#dc2626'); r(63, 42 + ay, 11, 20, '#dc2626');
      r(21, 60 + ay, 12, 8, '#fb923c'); r(63, 60 + ay, 12, 8, '#fb923c');
      r(22, 44 + ay, 11, 3, '#facc15'); r(63, 44 + ay, 11, 3, '#facc15');
      r(40, 24, 16, 16, '#ef4444'); r(38, 30, 2, 6, '#b91c1c'); r(56, 30, 2, 6, '#b91c1c');
      r(43, 30, 4, 2, '#fef08a'); r(50, 30, 4, 2, '#fef08a');
      r(44, 35, 9, 2, '#450a0a');
      for (let k = 0; k < 7; k++) {
        const h = 9 + Math.sin(t * 11 + k * 1.7) * 4 + (hot ? 6 : 0) + (k === 3 ? 4 : 0);
        r(37 + k * 3.3, 25 - h, 4, h, k % 2 ? '#f97316' : '#facc15');
        r(38 + k * 3.3, 25 - h - 2, 2, 2, '#fef9c3');
      }
    } else if (i === 2) { // 混沌：无面肉团，四翅六足
      const s = Math.sin(t * 3) * 2;
      const flap = Math.sin(t * 9) * 4;
      if (hot) {
        for (let k = 0; k < 5; k++) {
          const a = t * 2.5 + k * 1.26, d = 34 - ((t * 18 + k * 7) % 22);
          oval(48 + Math.cos(a) * d, 56 + Math.sin(a) * d * 0.6, 3, 3, '#f9a8d4');
        }
      }
      for (const side of [-1, 1]) {
        r(48 + side * 22 - (side < 0 ? 14 : 0), 44 + s - flap, 14, 4, '#c084fc');
        r(48 + side * 22 - (side < 0 ? 10 : 0), 40 + s - flap * 1.4, 10, 4, '#e9d5ff');
        r(48 + side * 22 - (side < 0 ? 12 : 0), 54 + s + flap * 0.6, 12, 4, '#c084fc');
        r(48 + side * 22 - (side < 0 ? 8 : 0), 58 + s + flap, 8, 3, '#e9d5ff');
      }
      [30, 37, 44, 52, 59, 66].forEach((lx, k) => {
        const lift = Math.max(0, Math.sin(t * 6 + k * 1.1)) * 2;
        r(lx - 2, 72 + s - lift, 4, 12 - (72 + s - 72) + lift - 1, '#9d174d');
        r(lx - 3, 82 - lift * 0.5, 6, 2, '#831843');
      });
      oval(48, 56 + s, 24, 20, '#db2777');
      oval(48, 54 + s, 22, 18, '#f472b6');
      oval(44, 46 + s, 12, 7, '#f9a8d4');
      r(40, 42 + s, 4, 2, '#fff1f2');
      g.globalAlpha = 0.55;
      const sw = t * 2;
      for (let k = 0; k < 8; k++) { const a = sw + k * 0.8, d = 2 + k * 1.4; r(48 + Math.cos(a) * d - 1, 58 + s + Math.sin(a) * d - 1, 2, 2, '#be185d'); }
      g.globalAlpha = 1;
    } else if (i === 3) { // 饕餮：机械巨口
      const chew = hot ? 10 : (Math.sin(t * 3) > 0.2 ? 4 : 1);
      if (hot) {
        g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 30);
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + t; for (let d = 14; d < 46; d += 6) r(48 + Math.cos(a) * d - 1, 36 + Math.sin(a) * d - 1, 3, 3, '#fde047'); }
        g.globalAlpha = 1;
      }
      r(14, 16, 8, 6, '#cbd5e1'); r(10, 20, 6, 10, '#cbd5e1'); r(16, 22, 8, 10, '#94a3b8');
      r(74, 16, 8, 6, '#cbd5e1'); r(80, 20, 6, 10, '#cbd5e1'); r(72, 22, 8, 10, '#94a3b8');
      r(18, 28, 60, 32, '#475569'); r(20, 30, 56, 28, '#94a3b8');
      r(24, 32, 10, 2, '#334155'); r(24, 32, 2, 8, '#334155'); r(62, 32, 10, 2, '#334155'); r(70, 32, 2, 8, '#334155');
      r(44, 30, 8, 10, '#334155'); r(45, 31, 6, 7, hot ? '#fef9c3' : '#facc15');
      r(28, 40, 12, 8, '#0f172a'); r(56, 40, 12, 8, '#0f172a');
      const look = Math.round(Math.sin(t * 1.3) * 2);
      r(30, 41, 8, 6, '#22d3ee'); r(58, 41, 8, 6, '#22d3ee');
      r(33 + look, 43, 3, 3, '#0f172a'); r(61 + look, 43, 3, 3, '#0f172a');
      r(22, 54, 52, 6, '#64748b');
      for (let k = 0; k < 8; k++) r(25 + k * 6, 60, 4, 4, '#f8fafc');
      r(22, 60 + chew, 52, 4, '#1e1b4b');
      r(24, 60, 48, chew, '#450a0a');
      for (let k = 0; k < 7; k++) r(28 + k * 6, 60 + chew - 3, 4, 3, '#f8fafc');
      r(22, 63 + chew, 52, 10, '#64748b'); r(24, 65 + chew, 48, 4, '#94a3b8');
      r(26, 73 + chew, 8, 10 - chew, '#475569'); r(62, 73 + chew, 8, 10 - chew, '#475569');
      r(24, 81, 12, 3, '#334155'); r(60, 81, 12, 3, '#334155');
      const gear = Math.floor(t * 6) % 2;
      r(14, 44 + gear, 4, 4, '#facc15'); r(78, 44 + (1 - gear), 4, 4, '#facc15');
    } else { // 烛龙：人面赤龙衔烛
      const sway = Math.sin(t * 1.8) * 2;
      const pts = [[18, 80], [30, 84], [44, 80], [56, 72], [62, 62], [58, 52], [50, 46]];
      const N = (pts.length - 1) * 4;
      for (let n = 0; n <= N; n++) {
        const u = n / 4, k = Math.min(pts.length - 2, Math.floor(u)), f = u - k;
        const sw = sway * Math.max(0, (u - 2) / 4);
        const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f + sw + Math.sin(t * 3 + n * 0.5) * 0.8;
        const y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f;
        const sz = 11 - u * 0.5;
        r(x - sz / 2, y - sz / 2, sz, sz, '#b91c1c');
        r(x - sz / 2 + 1, y - sz / 2 + 1, sz - 2, 3, '#ef4444');
        if (n % 3 === 0) r(x - 1, y - sz / 2 - 3, 3, 3, '#7c3aed');
      }
      r(12, 78, 6, 4, '#ef4444'); r(8, 76, 4, 3, '#fca5a5');
      const hx = 48 + sway, hy = 30;
      r(hx - 12, hy - 12, 4, 20, '#7c3aed'); r(hx + 8, hy - 12, 4, 20, '#7c3aed');
      r(hx - 9, hy - 16, 18, 6, '#6d28d9');
      r(hx - 10, hy - 12, 20, 22, '#dc2626');
      r(hx - 8, hy - 8, 16, 14, '#fca5a5');
      const blink = (t % 4) > 3.75;
      if (blink) { r(hx - 6, hy - 3, 4, 1, '#450a0a'); r(hx + 2, hy - 3, 4, 1, '#450a0a'); }
      else { r(hx - 6, hy - 6, 4, 7, '#fde047'); r(hx + 2, hy - 6, 4, 7, '#fde047'); r(hx - 5, hy - 4, 2, 4, '#111'); r(hx + 3, hy - 4, 2, 4, '#111'); }
      r(hx - 3, hy + 3, 6, 2, '#7f1d1d');
      r(hx - 1, hy + 5, 3, 8, '#fef3c7');
      const fl = Math.sin(t * 14) * 1;
      r(hx - 2 + fl, hy + 13, 5, 5, '#f59e0b'); r(hx - 1 + fl, hy + 14, 3, 3, '#fef08a');
      if (hot) {
        const R = 8 + Math.sin(t * 8) * 2;
        oval(hx, 11, R, R * 0.9, '#701a75'); oval(hx, 11, R - 3, R * 0.9 - 3, '#a21caf');
        r(hx - 2, 8, 4, 4, '#f0abfc');
        g.globalAlpha = 0.6; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 - t * 4; r(hx + Math.cos(a) * (R + 5) - 1, 11 + Math.sin(a) * (R + 4) - 1, 2, 2, '#e879f9'); } g.globalAlpha = 1;
      }
    }
    }

  window.CSSprites = { ELEM, ORDER, KE, KE_BY, SHENG, elemMult, drawPedestal, drawTower, drawEnemy, drawBoss, PALETTE };
})();
