/*
 * 热血字节 · 像素场景层
 *
 * 全场只有一个像素网格：1 个世界单位 = 1 个美术像素，整块画面再按整数倍 k 放大到屏幕物理像素，
 * 所以不会有「一半大一半小」的像素，也没有插值带来的糊。背景、家具、角色、特效、光照都画在这张画布上；
 * 只有文字用屏幕分辨率单独画。镜头跟着主角走。
 *
 *   PX.fit()                                算出整数倍率和视野大小（窗口变化时调用）
 *   PX.camera(dt, target)                   更新镜头
 *   PX.begin() → ctx                        开始画世界（坐标 = 世界坐标）
 *   PX.arena / obstacle / light / telegraph / burst ...
 *   PX.end()                                放大到屏幕，返回屏幕层 ctx（世界坐标，文字用）
 */
(function () {
  'use strict';
  const W = 1280, H = 720, FT = 205;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  // 提亮偏暖、压暗偏紫，颜色不发灰
  const lit = (h, t) => css(mix(hex(h), [255, 244, 208], t)), dim = (h, t) => css(mix(hex(h), [26, 16, 62], t));
  const hash = (x, y, s = 0) => { let n = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const OL = '#141a33';

  const STYLE = [null,
    { kind: 'carpet', a: '#6d86ad', b: '#6680a8', light: 'day', sky: ['#4aa3f0', '#8fd0fb', '#dff4ff'], wall: '#e9edf5', trim: '#3b82f6', rug: '#4f6fb0' },
    { kind: 'wood', a: '#c08a55', b: '#b57f4b', light: 'day', sky: ['#3f8fe8', '#86c4fa', '#e2f2ff'], wall: '#f2ead9', trim: '#0ea5e9', rug: '#3f7fae' },
    { kind: 'carpet', a: '#46998f', b: '#409086', light: 'day', sky: ['#36a7e0', '#84d6f2', '#dcfaff'], wall: '#e3f3f1', trim: '#14b8a6', rug: '#2f7f8c' },
    { kind: 'stone', a: '#c3c8d6', b: '#b8bdcd', light: 'golden', sky: ['#e9774a', '#f9ab5e', '#ffe2a6'], wall: '#efe6dc', trim: '#f97316', rug: '#a0566a' },
    { kind: 'carpet', a: '#7a68b5', b: '#7362ad', light: 'golden', sky: ['#d9632f', '#f59b43', '#ffdf92'], wall: '#eee7f2', trim: '#8b5cf6', rug: '#594796' },
    { kind: 'carpet', a: '#a04b66', b: '#97455f', light: 'dusk', sky: ['#5b37a6', '#b25cb8', '#ff9fae'], wall: '#efe1ec', trim: '#ec4899', rug: '#7a3158' },
    { kind: 'raised', a: '#3a4560', b: '#364058', light: 'night', sky: ['#0d0b2e', '#1d1a55', '#37318c'], wall: '#2a3350', trim: '#22d3ee', rug: '#2b3a63' },
    { kind: 'marble', a: '#3a3348', b: '#352f43', light: 'night', sky: ['#160d3e', '#3a1a68', '#7a2f92'], wall: '#33294a', trim: '#f5b942', rug: '#5a2350' },
    { kind: 'carpet', a: '#2c4272', b: '#293e6b', light: 'night', sky: ['#050a20', '#10235a', '#2a4c9e'], wall: '#26304f', trim: '#60a5fa', rug: '#7a1f35' },
    { kind: 'roof', a: '#454d63', b: '#40485d', light: 'night', sky: ['#02030f', '#0c1533', '#1e2f63'], wall: '#2a3147', trim: '#34d399', rug: '#3a4260' }
  ];
  const night = (f) => STYLE[f].light === 'night';

  // ================================================================ 视野与放大
  const V = { k: 2, w: 640, h: 360, x: 320, y: 300, fx: 0, fy: 0 };
  let main = null, mg = null, dpr = 1;
  const art = cv(8, 8), ag = art.getContext('2d');
  function fit(canvas) {
    if (canvas) { main = canvas; mg = canvas.getContext('2d'); }
    const box = main.parentElement;
    dpr = window.devicePixelRatio || 1;
    const dw = Math.max(320, Math.round(box.clientWidth * dpr)), dh = Math.max(180, Math.round(box.clientHeight * dpr));
    V.k = Math.max(1, Math.floor(dw / 760 + 0.55));
    V.w = Math.min(W, Math.ceil(dw / V.k)); V.h = Math.min(H, Math.ceil(dh / V.k));
    if (main.width !== V.w * V.k || main.height !== V.h * V.k) { main.width = V.w * V.k; main.height = V.h * V.k; }
    main.style.width = `${main.width / dpr}px`; main.style.height = `${main.height / dpr}px`;
    if (art.width !== V.w + 2 || art.height !== V.h + 2) { art.width = V.w + 2; art.height = V.h + 2; lightCv.width = art.width; lightCv.height = art.height; }
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  function camera(dt, x, y, snap) {
    const tx = clamp(x - V.w / 2, 0, W - V.w), ty = clamp(y - V.h / 2, 0, H - V.h), k = snap ? 1 : 1 - Math.exp(-dt * 7);
    V.x += (tx - V.x) * k; V.y += (ty - V.y) * k;
  }
  // 大厅预览用：不接管整块画布，直接指定视野、倍率和镜头位置
  function mount(ctx, w, h, k, x, y) {
    mg = ctx; V.k = k; V.w = w; V.h = h; V.x = x; V.y = y;
    if (art.width !== w + 2 || art.height !== h + 2) { art.width = w + 2; art.height = h + 2; lightCv.width = w + 2; lightCv.height = h + 2; }
  }
  let sx = 0, sy = 0, ox = 0, oy = 0;
  function begin(shx, shy) {
    sx = clamp(V.x + (shx || 0), 0, W - V.w); sy = clamp(V.y + (shy || 0), 0, H - V.h);
    ox = Math.floor(sx); oy = Math.floor(sy);
    ag.setTransform(1, 0, 0, 1, 0, 0);
    ag.imageSmoothingEnabled = false; ag.globalAlpha = 1; ag.globalCompositeOperation = 'source-over';
    ag.setTransform(1, 0, 0, 1, -ox, -oy);
    return ag;
  }
  // 整数倍放大；镜头的小数部分按屏幕像素补，平移才顺滑
  function end() {
    const k = V.k, dx = -Math.round((sx - ox) * k), dy = -Math.round((sy - oy) * k);
    mg.setTransform(1, 0, 0, 1, 0, 0);
    mg.imageSmoothingEnabled = false; mg.globalAlpha = 1;
    mg.drawImage(art, 0, 0, art.width, art.height, dx, dy, art.width * k, art.height * k);
    mg.setTransform(k, 0, 0, k, dx - ox * k, dy - oy * k);
    return mg;
  }
  const screen = () => { mg.setTransform(V.k, 0, 0, V.k, 0, 0); return mg; };
  const seen = (x, y, m) => x > ox - m && x < ox + V.w + m && y > oy - m && y < oy + V.h + m;

  // ================================================================ 天空
  const SKY = {};
  function skyCv(f) {
    if (SKY[f]) return SKY[f];
    const st = STYLE[f], n = night(f), c = cv(W, 152), g = c.getContext('2d'), cols = st.sky.map(hex);
    const img = g.createImageData(W, 152);
    for (let y = 0; y < 152; y++) for (let x = 0; x < W; x++) {
      const t = y / 151 * 9, b = Math.min(9, Math.floor(t + BAYER[(y & 3) * 4 + (x & 3)])) / 9;
      const q = b < 0.5 ? mix(cols[0], cols[1], b * 2) : mix(cols[1], cols[2], b * 2 - 1), i = (y * W + x) * 4;
      img.data[i] = q[0]; img.data[i + 1] = q[1]; img.data[i + 2] = q[2]; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    if (n) {
      for (let i = 0; i < 150; i++) { const x = (hash(i, 1) * W) | 0, y = (hash(i, 2) * 80) | 0; R(g, x, y, 1, 1, i % 5 ? '#aab4e8' : '#ffffff'); if (i % 17 === 0) { R(g, x - 1, y, 3, 1, '#8490d0'); R(g, x, y - 1, 1, 3, '#8490d0'); R(g, x, y, 1, 1, '#fff'); } }
      HBBSprites.disc(g, 960, 34, 15, 15, '#fdf3c8'); HBBSprites.disc(g, 955, 31, 4, 3, '#e8d79a'); HBBSprites.disc(g, 966, 40, 3, 2, '#e8d79a');
    } else {
      const y = st.light === 'day' ? 30 : 84;
      HBBSprites.disc(g, 960, y, 24, 24, css(mix(cols[2], [255, 255, 255], 0.35), 0.35)); HBBSprites.disc(g, 960, y, 17, 17, '#fff3c4'); HBBSprites.disc(g, 960, y, 13, 13, '#fffdf0');
    }
    // 三层楼群：越近越深，窗户一格一格
    const far = cols[2], ink = n ? [16, 14, 46] : mix(cols[0], [40, 40, 110], 0.45);
    [[0.3, 96, 30, 44], [0.55, 112, 34, 52], [0.82, 130, 40, 46]].forEach(([d, base, bw, bh], li) => {
      let x = -((li * 23) % 40);
      while (x < W) {
        const w = bw * 0.6 + hash(x, li, f) * bw | 0, h = 14 + hash(x, li + 7, f) * bh | 0, top = base - h, col = mix(far, ink, d);
        R(g, x, top, w, 160 - top, css(col)); R(g, x, top, 1, 160 - top, css(mix(col, [255, 255, 255], n ? 0.1 : 0.2))); R(g, x, top, w, 1, css(mix(col, [255, 255, 255], n ? 0.16 : 0.3))); R(g, x + w - 3, top + 1, 3, 160, css(mix(col, [10, 8, 40], 0.16)));
        const kind = hash(x, li, 3);
        if (kind < 0.3) { R(g, x + (w >> 1), top - 8, 1, 8, css(col)); if (n) R(g, x + (w >> 1), top - 9, 1, 1, '#ff5a6e'); } else if (kind < 0.55) R(g, x + 3, top - 4, w - 6, 4, css(col));
        for (let wy = top + 4; wy < 146; wy += 5) for (let wx = x + 3; wx < x + w - 4; wx += 4) {
          const on = hash(wx, wy, li + f);
          if (n ? on < 0.42 : on < 0.6) R(g, wx, wy, 2, 2, n ? (on < 0.05 ? '#67e8f9' : on < 0.28 ? '#ffd27a' : css(mix(col, [90, 90, 160], 0.4))) : css(mix(col, [255, 255, 255], on < 0.12 ? 0.6 : 0.2)));
        }
        x += w + (hash(x, 4, li) * 6 | 0);
      }
    });
    return (SKY[f] = c);
  }
  const CLOUD = [0, 1, 2].map((s) => {
    const c = cv(96, 34), g = c.getContext('2d'), P = [];
    for (let i = 0; i < 8; i++) P.push([14 + i * 9.5, 22 - Math.sin((i + 0.6) / 8 * Math.PI) * 9 + hash(i, s) * 3, 7 + hash(i, s, 2) * 6]);
    for (const [col, ddy, dr] of [['#b9d3f2', 3, 0], ['#e4f0fd', 1, 0], ['#ffffff', -1, -2]]) for (const [x, y, r] of P) HBBSprites.disc(g, x, y + ddy, r + dr, (r + dr) * 0.72, col);
    g.clearRect(0, 28, 96, 8);
    return c;
  });

  // ================================================================ 场景：墙、窗、地面、边上的陈设（每层烤一次）
  const BG = {};
  function floorPixels(g, f) {
    const st = STYLE[f], a = hex(st.a), b = hex(st.b), hiC = [255, 246, 218], loC = [30, 20, 72];
    const img = g.createImageData(W, H - FT), d = img.data, win = st.light !== 'night' && st.kind !== 'roof';
    const gold = [214, 168, 86];
    for (let y = 0; y < H - FT; y++) for (let x = 0; x < W; x++) {
      let c, hi = 0, lo = 0;
      if (st.kind === 'carpet') {
        const tx = Math.floor(x / 40), ty = Math.floor(y / 40), u = x % 40, v = y % 40;
        c = (tx + ty) & 1 ? a : b;
        if (u === 0 || v === 0) lo = 0.16; else if (u === 1 || v === 1) hi = 0.07;
        // 绒毛：每块地毯朝一个方向的短划，成片出现
        else if ((tx + ty) & 1 ? (v % 5 === 3 && (u + (v * 3)) % 8 < 3) : (u % 5 === 3 && (v + u * 3) % 8 < 3)) lo = 0.055;
        const q = hash(x >> 1, y >> 1, f); if (q < 0.004) hi = 0.18; else if (q > 0.996) lo = 0.14;
      } else if (st.kind === 'wood') {
        const row = Math.floor(y / 14), off = Math.floor(hash(row, 1) * 110), pi = Math.floor((x + off) / 110), u = (x + off) % 110, v = y % 14, tone = hash(row, pi, f);
        c = mix(a, b, tone); if (tone > 0.72) lo = 0.08; else if (tone < 0.18) hi = 0.07;
        if (v === 0 || u === 0) lo = 0.34; else if (v === 1) hi = 0.16;
        else if ((v === 5 && (u + tone * 90) % 60 < 34) || (v === 9 && (u + tone * 50) % 74 < 22)) lo = 0.11;
        if (tone > 0.9 && Math.abs(u - 60) + Math.abs(v - 7) * 2 < 6) lo = 0.24;
      } else if (st.kind === 'stone') {
        const tx = Math.floor(x / 64), ty = Math.floor(y / 64), u = x % 64, v = y % 64;
        c = (tx + ty) & 1 ? a : b;
        if (u === 0 || v === 0) lo = 0.3; else if (u === 1 || v === 1) hi = 0.4;
        else if ((u + v > 44 && u + v < 52) || (u + v > 56 && u + v < 59)) hi = 0.16;
        if (hash(tx, ty, 5) < 0.4 && Math.abs(u - v * 0.4 - 12 - 4 * Math.sin(v * 0.22)) < 0.6) lo = 0.12;
      } else if (st.kind === 'raised') {
        const tx = Math.floor(x / 48), ty = Math.floor(y / 48), u = x % 48, v = y % 48, vent = hash(tx, ty, 9) < 0.2;
        c = (tx + ty) & 1 ? a : b;
        if (u === 0 || v === 0) lo = 0.5; else if (u === 1 || v === 1) hi = 0.16; else if (u === 47 || v === 47) lo = 0.22;
        else if ((u === 5 || u === 43) && (v === 5 || v === 43)) hi = 0.4;
        if (vent && u > 9 && u < 40 && v > 9 && v < 40) { if (v % 5 < 3 && u % 11 < 9) c = v % 5 === 0 ? [14, 116, 144] : [10, 16, 40]; }
      } else if (st.kind === 'marble') {
        const u = x % 80, v = y % 80, tx = Math.floor(x / 80), ty = Math.floor(y / 80);
        c = (tx + ty) & 1 ? a : b;
        const vein = Math.sin((x + ty * 31) * 0.05 + Math.sin(y * 0.07) * 1.8 + tx);
        if (Math.abs(vein) < 0.035) hi = 0.22; if (u + v > 60 && u + v < 66) hi = Math.max(hi, 0.08);
        if (u === 0 || v === 0) c = gold; else if (u === 1 || v === 1) lo = 0.4;
        if (u + v < 7 || (u > 73 && v < 7 && u - v > 73) || (v > 73 && u < 7 && v - u > 73) || u + v > 152) c = gold;
      } else {
        const u = x % 96, v = y % 96; c = (Math.floor(x / 96) + Math.floor(y / 96)) & 1 ? a : b;
        if (u < 2 || v < 2) lo = 0.35; else if (u === 2 || v === 2) hi = 0.1;
        const q = hash(x >> 1, y >> 1, 2); if (q < 0.02) lo = Math.max(lo, 0.1); else if (q > 0.985) hi = Math.max(hi, 0.09);
      }
      // 窗光：一格格斜着落在地上，边缘是硬的
      if (win && y > 14 && y < 176) {
        const p = x - 26 - y * 0.42, m = ((p % 110) + 110) % 110, bar = Math.abs(y - 92) < 4;
        if (p > 0 && p < 1100 && m > 10 && m < 92 && !bar) hi = Math.max(hi, 0) + (y < 130 || ((x + y) & 1) ? 0.17 : 0);
      }
      if (y < 5) lo += 0.34; else if (y < 11) lo += 0.18; else if (y < 14 && ((x + y) & 1)) lo += 0.12;   // 墙根阴影
      if (hi) c = mix(c, hiC, Math.min(0.6, hi)); if (lo) c = mix(c, loC, Math.min(0.7, lo));
      const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    g.putImageData(img, 0, FT);
  }
  const FONT = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111', F: '111100111100100' };
  function decal(g, f) {
    // 中间一块地毯 / 地坪漆，印着楼层号
    const st = STYLE[f], x0 = 470, y0 = 300, w = 340, h = 232, c = hex(st.rug);
    if (st.kind === 'roof') {
      HBBSprites.ring(g, 640, 420, 150, 96, 6, '#c9a23a'); HBBSprites.ring(g, 640, 420, 132, 84, 2, '#8d7330');
      R(g, 604, 380, 12, 80, '#c9a23a'); R(g, 664, 380, 12, 80, '#c9a23a'); R(g, 616, 413, 48, 13, '#c9a23a');
      for (let i = 0; i < 9; i++) { const px = 120 + hash(i, 4) * 1040 | 0, py = 250 + hash(i, 6) * 390 | 0, r = 16 + hash(i, 7) * 26; HBBSprites.disc(g, px, py, r, r * 0.3, '#333b57'); HBBSprites.disc(g, px + 2, py + 1, r - 4, r * 0.3 - 2, '#3d4a74'); R(g, px - r * 0.4 | 0, py - 2, r * 0.5 | 0, 1, '#8fa4e0'); }
      return;
    }
    const edge = (x, y, ww, hh, col) => { R(g, x + 4, y, ww - 8, hh, col); R(g, x, y + 4, ww, hh - 8, col); R(g, x + 2, y + 2, ww - 4, hh - 4, col); };
    g.globalAlpha = 0.92; edge(x0, y0, w, h, css(mix(c, [20, 12, 50], 0.3))); edge(x0 + 2, y0 + 2, w - 4, h - 4, css(c)); g.globalAlpha = 1;
    edge(x0 + 10, y0 + 10, w - 20, h - 20, css(mix(c, [255, 244, 210], 0.2))); edge(x0 + 13, y0 + 13, w - 26, h - 26, css(c));
    for (let y = y0 + 18; y < y0 + h - 18; y += 8) for (let x = x0 + 18 + (y >> 3 & 1) * 6; x < x0 + w - 18; x += 12) R(g, x, y, 2, 1, css(mix(c, [255, 244, 210], 0.09)));
    const s = `${f}F`, u = 13, col = css(mix(c, [255, 244, 210], 0.2)), sh = css(mix(c, [20, 12, 50], 0.22)); let x = 640 - (s.length * 4 - 1) * u / 2 | 0;
    for (const ch of s) { const m = FONT[ch]; for (let i = 0; i < 15; i++) if (m[i] === '1') { R(g, x + (i % 3) * u + 2, 384 + (i / 3 | 0) * u + 2, u, u, sh); } for (let i = 0; i < 15; i++) if (m[i] === '1') R(g, x + (i % 3) * u, 384 + (i / 3 | 0) * u, u, u, col); x += 4 * u; }
  }
  // ---- 小件陈设（底边中点在 x, y）
  const sh = (g, x, y, w) => { g.globalAlpha = 0.28; HBBSprites.disc(g, x + 3, y, w, Math.max(3, w * 0.28), '#140f38'); g.globalAlpha = 1; };
  function box(g, x, y, w, h, top, c) {   // 正面 + 顶面的小箱体
    R(g, x - 1, y - h - top - 1, w + 2, h + top + 2, OL); R(g, x, y - h - top, w, top, lit(c, 0.42)); R(g, x, y - h, w, h, c); R(g, x, y - h, w, 1, lit(c, 0.2)); R(g, x, y - h, 1, h, lit(c, 0.16)); R(g, x + w - 2, y - h, 2, h, dim(c, 0.22)); R(g, x, y - 2, w, 2, dim(c, 0.3));
  }
  const PROPS = {
    plant(g, x, y, s) {
      sh(g, x, y, 15); R(g, x - 9, y - 17, 18, 17, OL); R(g, x - 8, y - 16, 16, 15, '#d9734a'); R(g, x - 8, y - 16, 16, 3, '#f2a06d'); R(g, x + 4, y - 13, 4, 12, '#a94c34'); R(g, x - 7, y - 18, 14, 2, '#3a2230');
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k - 4) * 0.36, L = 24 + hash(k, s) * 14, n = 9;
        for (let pass = 0; pass < 2; pass++) for (let i = 2; i < n; i++) { const t = i / n, px = x + Math.cos(a) * L * t * 0.95, py = y - 17 + Math.sin(a) * L * t + t * t * Math.abs(k - 4) * 3.4, w = Math.round(6 * Math.sin(t * 2.7) + 2); if (!pass) R(g, (px - w / 2 | 0) - 1, (py | 0) - 1, w + 2, 6, '#0f3b33'); else { R(g, px - w / 2 | 0, py | 0, w, 4, k % 3 === 0 ? '#1f8a57' : k % 3 === 1 ? '#2fb269' : '#27a05f'); R(g, px - w / 2 | 0, py | 0, Math.max(1, w >> 1), 2, '#7be08a'); } }
      }
    },
    cooler(g, x, y) { sh(g, x, y, 14); box(g, x - 11, y, 22, 34, 3, '#e6ecf5'); R(g, x - 7, y - 28, 14, 9, '#8fa1bd'); R(g, x - 5, y - 26, 3, 4, '#38bdf8'); R(g, x + 2, y - 26, 3, 4, '#ef4444'); R(g, x - 8, y - 58, 16, 22, OL); R(g, x - 7, y - 57, 14, 20, '#7cc8f5'); R(g, x - 7, y - 50, 14, 13, '#4aa5e6'); R(g, x - 5, y - 56, 3, 17, '#d6f1ff'); },
    vend(g, x, y) { sh(g, x, y, 26); box(g, x - 23, y, 46, 78, 5, '#e2394f'); R(g, x - 19, y - 72, 28, 52, OL); R(g, x - 18, y - 71, 26, 50, '#16264d'); for (let r = 0; r < 4; r++) { for (let i = 0; i < 5; i++) { const c = ['#38bdf8', '#fde047', '#f472b6', '#34d399', '#fb923c'][(i + r) % 5]; R(g, x - 16 + i * 5, y - 68 + r * 12, 3, 8, c); R(g, x - 16 + i * 5, y - 68 + r * 12, 1, 8, lit(c, 0.6)); } R(g, x - 18, y - 59 + r * 12, 26, 1, '#6b7fb0'); } R(g, x + 12, y - 66, 8, 12, '#0f1836'); R(g, x + 13, y - 64, 6, 2, '#4ade80'); R(g, x + 13, y - 50, 6, 10, '#b8c4d8'); R(g, x - 18, y - 16, 26, 9, '#0f1836'); g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 26; i++) g.fillRect(x - 14 + (i >> 1), y - 46 - i, 4, 1); },
    shelf(g, x, y, s) { sh(g, x, y, 32); box(g, x - 30, y, 60, 70, 4, '#a9713f'); for (let r = 0; r < 4; r++) { R(g, x - 27, y - 66 + r * 16, 54, 14, '#3d2436'); let bx = x - 26; while (bx < x + 22) { const w = 3 + (hash(bx, r, s) * 4 | 0), h = 9 + (hash(bx, r, s + 1) * 4 | 0), c = ['#ef4444', '#38bdf8', '#fde047', '#34d399', '#a78bfa', '#f8fafc', '#fb923c'][hash(bx, r, s + 2) * 7 | 0]; if (hash(bx, r, s + 4) < 0.86) { R(g, bx, y - 52 + r * 16 - h, w, h, c); R(g, bx, y - 52 + r * 16 - h, 1, h, lit(c, 0.5)); R(g, bx, y - 50 + r * 16 - h, w, 1, dim(c, 0.35)); } bx += w + 1; } } },
    sofa(g, x, y, s) { const c = ['#f59e0b', '#14b8a6', '#ec4899', '#6366f1'][s % 4]; sh(g, x, y, 38); R(g, x - 38, y - 36, 76, 36, OL); R(g, x - 37, y - 35, 74, 18, c); R(g, x - 37, y - 35, 74, 3, lit(c, 0.45)); R(g, x - 29, y - 19, 58, 13, lit(c, 0.2)); R(g, x - 29, y - 19, 58, 2, lit(c, 0.5)); R(g, x, y - 32, 1, 26, dim(c, 0.35)); R(g, x - 29, y - 7, 58, 6, dim(c, 0.28)); for (const q of [-37, 29]) { R(g, x + q, y - 26, 8, 24, c); R(g, x + q, y - 26, 8, 3, lit(c, 0.5)); R(g, x + q + 6, y - 23, 2, 21, dim(c, 0.25)); } R(g, x - 22, y - 30, 14, 11, '#f8fafc'); R(g, x - 22, y - 21, 14, 2, '#b9c3d8'); },
    copier(g, x, y) { sh(g, x, y, 24); box(g, x - 22, y, 44, 34, 8, '#cfd8e6'); R(g, x - 19, y - 28, 30, 3, '#5b6a88'); R(g, x - 19, y - 20, 38, 1, '#94a3bd'); R(g, x - 19, y - 11, 38, 1, '#94a3bd'); R(g, x + 12, y - 40, 8, 5, '#0f1836'); R(g, x + 13, y - 39, 5, 2, '#4ade80'); R(g, x - 17, y - 46, 26, 5, OL); R(g, x - 16, y - 45, 24, 3, '#f8fafc'); },
    boxes(g, x, y, s) { sh(g, x, y, 24); const b = (bx, by, w, h) => { box(g, bx, by, w, h, 5, '#cf9a5f'); R(g, bx + (w >> 1) - 2, by - h - 5, 4, h * 0.6 | 0, '#f0d3a0'); }; b(x - 24, y, 26, 20); b(x + 4, y - 1, 20, 15); b(x - 18, y - 25, 21, 15); },
    lamp(g, x, y) { sh(g, x, y, 9); R(g, x - 7, y - 3, 14, 4, OL); R(g, x - 1, y - 62, 3, 60, OL); R(g, x, y - 62, 1, 60, '#94a3b8'); R(g, x - 11, y - 76, 22, 16, OL); R(g, x - 10, y - 75, 20, 14, '#ffe08a'); R(g, x - 10, y - 75, 20, 4, '#fff7d6'); R(g, x + 5, y - 71, 5, 10, '#f5b942'); },
    rack(g, x, y, s) { sh(g, x, y, 24); box(g, x - 22, y, 44, 88, 6, '#33405f'); for (let r = 0; r < 11; r++) { R(g, x - 19, y - 84 + r * 7, 38, 6, r % 3 === 2 ? '#1a2342' : '#232e50'); R(g, x - 19, y - 84 + r * 7, 38, 1, '#4b5b86'); for (let i = 0; i < 5; i++) if (hash(i, r, s) < 0.6) R(g, x - 16 + i * 4, y - 82 + r * 7, 2, 2, hash(r, i, s) < 0.7 ? '#4ade80' : '#38bdf8'); R(g, x + 6, y - 82 + r * 7, 11, 2, '#0d1330'); } },
    planter(g, x, y, s) { R(g, x - 57, y - 20, 114, 21, OL); R(g, x - 56, y - 19, 112, 5, '#f4efe4'); R(g, x - 56, y - 14, 112, 14, '#cbbfa8'); R(g, x - 56, y - 5, 112, 5, '#a59478'); for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 19; i++) { const px = x - 50 + i * 5.6 | 0, r = 7 + hash(i, s) * 5, py = y - 22 - hash(i, s, 3) * 8; if (pass === 0) HBBSprites.disc(g, px, py, r + 1, r, '#12403a'); else if (pass === 1) HBBSprites.disc(g, px, py, r, r - 1, i % 3 ? '#248f5a' : '#1d7a52'); else { HBBSprites.disc(g, px - 2, py - 3, r * 0.45, r * 0.35, '#62d27f'); if (hash(i, s, 8) < 0.22) { R(g, px, py - 4, 3, 3, '#ffd6e6'); R(g, px + 1, py - 3, 1, 1, '#fde047'); } } } },
    rail(g, x, y) { R(g, x - 60, y - 34, 120, 3, OL); R(g, x - 60, y - 33, 120, 1, '#9fb0d8'); for (let i = -60; i <= 60; i += 30) { R(g, x + i, y - 34, 3, 34, OL); R(g, x + i + 1, y - 33, 1, 33, '#8494bd'); } g.fillStyle = 'rgba(130,170,255,.16)'; g.fillRect(x - 60, y - 30, 120, 28); }
  };
  function wallArt(g, f) {
    const st = STYLE[f], n = night(f), wc = st.wall, fr = n ? '#3b4668' : '#8c9ab8';
    if (st.kind === 'roof') {   // 天台：矮护墙 + 城市夜景，没有窗
      R(g, 0, 150, W, 55, wc); R(g, 0, 150, W, 5, lit(wc, 0.3)); R(g, 0, 155, W, 2, dim(wc, 0.5)); R(g, 0, 198, W, 7, dim(wc, 0.45));
      for (let x = 0; x < W; x += 64) { R(g, x, 157, 1, 41, dim(wc, 0.4)); R(g, x + 1, 157, 1, 41, lit(wc, 0.12)); }
      for (let x = 20; x < W; x += 128) { R(g, x, 166, 26, 5, '#0b7a5a'); R(g, x, 167, 26, 2, '#6ee7b7'); }
    } else {
      // 窗框（玻璃处透明，能看见会动的天空）
      R(g, 0, 0, W, 5, dim(fr, 0.3)); R(g, 0, 5, W, 1, lit(fr, 0.3));
      for (let x = 20; x < W; x += 110) { R(g, x, 0, 10, 150, dim(fr, 0.35)); R(g, x + 1, 0, 8, 150, fr); R(g, x + 1, 0, 2, 150, lit(fr, 0.45)); R(g, x + 8, 0, 1, 150, dim(fr, 0.25)); }
      R(g, 0, 70, W, 5, dim(fr, 0.3)); R(g, 0, 70, W, 2, lit(fr, 0.25));
      g.fillStyle = n ? 'rgba(150,170,255,.07)' : 'rgba(255,255,255,.16)';
      for (let x = 20; x < W; x += 110) for (let i = 0; i < 60; i++) { g.fillRect(x + 80 - i, 10 + i, 12, 1); if (i > 8) g.fillRect(x + 100 - i, 78 + i, 5, 1); }
      // 窗台、墙板、踢脚线
      R(g, 0, 146, W, 10, dim(fr, 0.4)); R(g, 0, 146, W, 7, lit(wc, n ? 0.18 : 0.5)); R(g, 0, 153, W, 2, dim(wc, 0.24));
      R(g, 0, 155, W, 50, wc); for (let x = 0; x < W; x += 80) { R(g, x, 156, 1, 41, dim(wc, 0.18)); R(g, x + 1, 156, 1, 41, lit(wc, n ? 0.12 : 0.6)); }
      R(g, 0, 155, W, 3, dim(wc, 0.2)); R(g, 0, 196, W, 9, dim(wc, 0.36)); R(g, 0, 196, W, 2, dim(wc, 0.12)); R(g, 0, 192, W, 2, st.trim); R(g, 0, 203, W, 2, dim(wc, 0.65));
    }
    // 四色斜条
    [['#3b82f6', 22], ['#06b6d4', 30], ['#14b8a6', 24], ['#34d399', 32]].forEach(([c, h], i) => { const x = 150 + i * 11; R(g, x - 1, 193 - h - 1, 10, h + 1, OL); R(g, x, 193 - h, 8, h, c); R(g, x, 193 - h, 2, h, lit(c, 0.5)); R(g, x + 6, 193 - h, 2, h, dim(c, 0.25)); });
    // 白板、海报、屏幕、挂钟
    const frame = (x, w, h, c) => { R(g, x - 2, 158, w + 4, h + 4, OL); R(g, x - 1, 159, w + 2, h + 2, '#64748b'); R(g, x, 160, w, h, c); };
    frame(300, 74, 28, '#f8fafc'); R(g, 304, 164, 22, 1, '#ef4444'); R(g, 304, 168, 34, 1, '#64748b'); R(g, 304, 172, 28, 1, '#64748b'); R(g, 304, 176, 31, 1, '#64748b'); [['#fde047', 344], ['#f472b6', 352], ['#7dd3fc', 360]].forEach(([c, x], i) => { R(g, x, 164 + (i % 2) * 3, 7, 7, c); R(g, x + 1, 176, 6, 7, ['#86efac', '#fde047', '#fca5a5'][i]); });
    frame(430, 58, 28, '#101a3a'); for (let i = 0; i < 9; i++) { const h = 4 + ((hash(i, f) * 17) | 0); R(g, 434 + i * 6, 185 - h, 4, h, i % 2 ? '#38bdf8' : '#34d399'); R(g, 434 + i * 6, 185 - h, 4, 1, '#e0faff'); }
    frame(1040, 46, 28, n ? '#2a1746' : '#ffe9b8'); HBBSprites.disc(g, 1063, 176, 9, 9, st.trim); HBBSprites.disc(g, 1060, 173, 3, 3, '#ffffff'); R(g, 1044, 164, 12, 2, OL);
    HBBSprites.disc(g, 1130, 174, 13, 13, OL); HBBSprites.disc(g, 1130, 174, 11, 11, '#f8fafc'); R(g, 1130, 165, 1, 10, OL); R(g, 1130, 174, 7, 1, '#ef4444');
  }
  function bg(f) {
    if (BG[f]) return BG[f];
    const c = cv(W, H), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    floorPixels(g, f); decal(g, f); wallArt(g, f);
    const n = f >= 7, P = [];
    const roof = f === 10;
    // 靠墙
    [[118, 'plant'], [530, n ? 'rack' : 'plant'], [770, 'plant'], [246, n ? 'rack' : 'cooler'], [404, n ? 'rack' : 'boxes'], [820, n ? 'rack' : 'vend'], [900, n ? 'rack' : 'copier'], [986, 'plant'], [1180, 'plant']].forEach(([x, k], i) => { if (!roof || k === 'plant') P.push([x, 214 + (i % 2) * 3, k, i + f]); });
    // 左右两侧
    [[42, 300], [42, 390], [42, 480], [42, 566], [42, 650], [1238, 300], [1238, 390], [1238, 480], [1238, 566], [1238, 650]].forEach(([x, y], i) => P.push([x, y, roof ? (i % 2 ? 'plant' : 'boxes') : n ? ['rack', 'plant', 'rack', 'boxes', 'rack'][(i + f) % 5] : ['shelf', 'sofa', 'plant', 'boxes', 'lamp'][(i * 2 + f + (i > 4 ? 1 : 0)) % 5], i + f]));
    // 前景一排花箱 / 护栏
    for (let x = 60, i = 0; x < W; x += 116, i++) P.push([x, 716, roof ? 'rail' : 'planter', i + f * 3]);
    P.sort((a, b) => a[1] - b[1]).forEach(([x, y, k, s]) => PROPS[k](g, x, y, s));
    return (BG[f] = c);
  }

  function arena(f, t, phase, open) {
    const g = ag, n = night(f);
    if (oy < 152) {
      const sk = skyCv(f), par = Math.round(ox * 0.18);
      g.drawImage(sk, par, 0);
      if (!n) for (let i = 0; i < 5; i++) { const x = Math.round((t * (4 + i * 1.5) + i * 290) % (W + 200)) - 110; g.globalAlpha = STYLE[f].light === 'day' ? 1 : 0.55; g.drawImage(CLOUD[i % 3], x + par, 4 + (i * 17) % 44); g.globalAlpha = 1; }
      else for (let i = 0; i < 30; i++) if (Math.sin(t * 2 + i * 7.3) > 0.8) R(g, (hash(i, 8) * W | 0) + par, 70 + (hash(i, 9) * 60 | 0), 2, 2, '#fff1b8');
    }
    g.drawImage(bg(f), ox, oy, V.w + 2, V.h + 2, ox, oy, V.w + 2, V.h + 2);
    if (oy < 215) {   // 电梯
      const x = 594, up = phase === 'ELEVATOR';
      R(g, x - 7, 104, 106, 101, OL); R(g, x - 6, 105, 104, 100, '#7c8aa8'); R(g, x - 6, 105, 104, 3, '#c5d0e4'); R(g, x - 6, 105, 3, 100, '#a9b6cf'); R(g, x + 95, 105, 3, 100, '#56627f');
      R(g, x, 122, 92, 83, '#1a2140'); R(g, x + 4, 126, 84, 70, up ? '#1f5f52' : '#262f55'); R(g, x + 4, 190, 84, 15, '#39446e'); if (up) { R(g, x + 30, 140, 32, 34, '#34d399'); for (let i = 0; i < 12; i++) R(g, x + 46 - i, 146 + i, i * 2 + 1, 1, '#ecfdf5'); R(g, x + 42, 158, 9, 12, '#ecfdf5'); }
      const dw = Math.round(46 * (1 - open));
      for (const [dx, s] of [[x, 1], [x + 92 - dw, -1]]) if (dw > 0) { R(g, dx, 122, dw, 83, '#b4c0d6'); for (let i = 5; i < dw; i += 9) { R(g, dx + i, 122, 1, 83, '#93a1bc'); R(g, dx + i + 1, 122, 1, 83, '#dbe4f2'); } R(g, s > 0 ? dx + dw - 2 : dx, 122, 2, 83, '#5a6788'); R(g, dx, 122, dw, 3, '#5a6788'); }
      R(g, x + 26, 109, 40, 11, '#10162e'); const tx = `${f}F`; let fx = x + 46 - (tx.length * 4 - 1); for (const ch of tx) { for (let i = 0; i < 15; i++) if (FONT[ch][i] === '1') R(g, fx + (i % 3) * 2, 110 + (i / 3 | 0) * 2 - 0, 2, 2, up ? '#4ade80' : '#fb923c'); fx += 8; }
      if (n) R(g, x - 3, 204, 98, 1, STYLE[f].trim);
    }
  }

  // ================================================================ 家具
  const FURN = {};
  function monitor(g, x, y, w, h, s, frame) {   // 底边中点
    R(g, x - 5, y - 3, 10, 3, OL); R(g, x - 2, y - 7, 4, 5, '#475272');
    const X = x - (w >> 1), Y = y - 6 - h; R(g, X - 1, Y - 1, w + 2, h + 2, OL); R(g, X, Y, w, h, '#3a4566'); R(g, X, Y, w, 1, '#7a88b0'); R(g, X + 2, Y + 2, w - 4, h - 4, '#0f1c46');
    const C = ['#38bdf8', '#34d399', '#fde047', '#f472b6', '#c4b5fd', '#e2e8f0'];
    if (s % 3 === 1) { for (let i = 0; i < 6; i++) { const bh = 3 + ((hash(i, s, frame) * (h - 9)) | 0); R(g, X + 4 + i * ((w - 8) / 6 | 0), Y + h - 3 - bh, 3, bh, C[i % 3]); } }
    else for (let r = 0; r < (h - 6) / 3; r++) { const q = r + frame; let lx = X + 4 + (hash(q, s, 1) * 3 | 0) * 2; for (let i = 0; i < 3; i++) { const lw = 3 + (hash(q, i, s) * 7 | 0); if (lx + lw > X + w - 4) break; R(g, lx, Y + 4 + r * 3, lw, 1, C[(hash(q, i, s + 9) * 6) | 0]); lx += lw + 2; } }
    R(g, X + 2, Y + 2, 5, 1, '#4d69a8');
  }
  const ITEM = {
    kb(g, x, y) { R(g, x - 13, y - 5, 26, 7, OL); R(g, x - 12, y - 4, 24, 5, '#5a678a'); for (let i = 0; i < 11; i++) { R(g, x - 11 + i * 2, y - 3, 1, 1, '#e2e8f0'); R(g, x - 11 + i * 2, y - 1, 1, 1, '#cbd5e1'); } R(g, x + 15, y - 4, 4, 5, OL); R(g, x + 16, y - 3, 2, 3, '#e2e8f0'); },
    mug(g, x, y) { R(g, x - 4, y - 8, 8, 9, OL); R(g, x - 3, y - 7, 6, 7, '#f43f5e'); R(g, x - 3, y - 7, 2, 7, '#fda4af'); R(g, x - 3, y - 7, 6, 1, '#4a2420'); R(g, x + 4, y - 6, 2, 4, OL); },
    cactus(g, x, y) { R(g, x - 5, y - 6, 10, 7, OL); R(g, x - 4, y - 5, 8, 5, '#f59e0b'); R(g, x - 4, y - 15, 8, 10, OL); R(g, x - 3, y - 14, 6, 9, '#22a45f'); R(g, x - 2, y - 14, 1, 8, '#86efac'); R(g, x + 1, y - 17, 3, 3, '#f472b6'); },
    paper(g, x, y) { R(g, x - 9, y - 6, 18, 8, OL); R(g, x - 8, y - 5, 16, 6, '#f8fafc'); R(g, x - 6, y - 4, 10, 1, '#94a3b8'); R(g, x - 6, y - 2, 12, 1, '#94a3b8'); R(g, x + 4, y - 5, 4, 2, '#ef4444'); },
    duck(g, x, y) { R(g, x - 5, y - 6, 11, 7, OL); R(g, x - 4, y - 5, 9, 5, '#fde047'); R(g, x, y - 11, 6, 6, OL); R(g, x + 1, y - 10, 4, 5, '#fde047'); R(g, x + 3, y - 9, 1, 1, OL); R(g, x + 5, y - 8, 3, 2, '#f97316'); },
    can(g, x, y) { R(g, x - 3, y - 9, 7, 10, OL); R(g, x - 2, y - 8, 5, 8, '#e11d2e'); R(g, x - 2, y - 8, 1, 8, '#ff8a92'); R(g, x - 2, y - 5, 5, 1, '#fff'); R(g, x - 2, y - 8, 5, 1, '#dbe2ee'); },
    laptop(g, x, y, s, fr) { R(g, x - 13, y - 5, 26, 7, OL); R(g, x - 12, y - 4, 24, 5, '#b7c2d8'); R(g, x - 10, y - 3, 20, 2, '#64748b'); R(g, x - 12, y - 21, 24, 17, OL); R(g, x - 11, y - 20, 22, 15, '#8b99b8'); R(g, x - 10, y - 19, 20, 13, '#11204e'); for (let r = 0; r < 4; r++) R(g, x - 8, y - 17 + r * 3, 5 + (hash(r + fr, s) * 11 | 0), 1, ['#38bdf8', '#34d399', '#fde047'][(r + fr + s) % 3]); }
  };
  function chair(g, x, y, c) { R(g, x - 1, y - 8, 3, 7, OL); R(g, x - 9, y - 3, 19, 3, OL); R(g, x - 8, y - 1, 3, 2, OL); R(g, x + 6, y - 1, 3, 2, OL); R(g, x - 12, y - 33, 25, 26, OL); R(g, x - 11, y - 32, 23, 21, c); R(g, x - 11, y - 32, 23, 3, lit(c, 0.42)); R(g, x - 11, y - 29, 2, 18, lit(c, 0.22)); R(g, x + 9, y - 29, 3, 18, dim(c, 0.3)); R(g, x - 7, y - 26, 15, 1, dim(c, 0.3)); R(g, x - 11, y - 11, 23, 3, dim(c, 0.45)); }
  function furniture(o, f, frame) {
    const key = `${o.type}|${o.w}|${o.h}|${f}|${frame}|${o.x > 640 ? 1 : 0}`;
    if (FURN[key]) return FURN[key];
    const up = 86, c = cv(o.w + 12, o.h + up + 8), g = c.getContext('2d'); g.translate(6, up);
    const w = o.w, h = o.h, n = f >= 7, s0 = (o.x > 640 ? 7 : 1) + f * 3;
    if (o.type === 'server') {
      const top = 66, bays = Math.round(w / 38), bw = w / bays, m = '#3a4872';
      R(g, -1, -top + 8, w + 2, h + top - 8 + 1, OL); R(g, 0, -top + 9, w, 18, lit(m, 0.28)); R(g, 0, -top + 9, w, 2, lit(m, 0.6)); for (let x = 5; x < w - 6; x += 5) R(g, x, -top + 15, 3, 7, dim(m, 0.55));
      for (let b = 0; b < bays; b++) {
        const x = Math.round(b * bw), bb = Math.round(bw) - 1, y0 = -top + 27;
        R(g, x, y0, bb + 1, h - y0, OL); R(g, x + 1, y0, bb - 1, h - y0 - 1, dim(m, 0.25)); R(g, x + 1, y0, 1, h - y0 - 1, lit(m, 0.35));
        for (let y = y0 + 3, r = 0; y < h - 8; y += 9, r++) { R(g, x + 4, y, bb - 7, 8, r % 4 === 3 ? '#10183a' : '#1b2650'); R(g, x + 4, y, bb - 7, 1, '#5a6da6'); R(g, x + 4, y + 7, bb - 7, 1, '#0a0f28'); if (r % 4 === 3) for (let i = 0; i < 6; i++) R(g, x + 6 + i * 4, y + 3, 2, 3, '#33447c'); else { R(g, x + bb - 13, y + 3, 8, 1, '#0a0f28'); R(g, x + bb - 13, y + 5, 8, 1, '#0a0f28'); for (let i = 0; i < 4; i++) { const on = hash(i + b * 5, r + frame * 7, s0); if (on < 0.7) R(g, x + 6 + i * 4, y + 3, 2, 2, on < 0.42 ? '#4ade80' : on < 0.6 ? '#38bdf8' : '#fb923c'); } } }
      }
      R(g, 0, h - 5, w, 4, '#22d3ee'); R(g, 0, h - 5, w, 1, '#cffafe');
    } else if (o.type === 'pillar') {
      const top = 78, m = hex('#4a5678');
      R(g, -3, h - 13, w + 6, 14, OL); R(g, -2, h - 12, w + 4, 12, '#323c5a'); R(g, -2, h - 12, w + 4, 2, '#7a8bb8');
      R(g, 3, -top, w - 6, h + top - 12, OL);
      for (let x = 4; x < w - 4; x++) { const u = (x - 4) / (w - 9), b = Math.sin((u * 0.92 + 0.12) * Math.PI), q = Math.floor(b * 5) / 5; R(g, x, -top + 1, 1, h + top - 14, css(mix([28, 26, 66], mix(m, [220, 232, 255], 0.35), q))); }
      for (const y of [-60, -26, 8]) { R(g, 4, y, w - 8, 7, '#0e7490'); R(g, 4, y + 1, w - 8, 4, '#22d3ee'); R(g, 10, y + 1, 18, 2, '#ecfeff'); }
      R(g, 0, -top - 5, w, 9, OL); R(g, 1, -top - 4, w - 2, 7, '#6b7aa6'); R(g, 1, -top - 4, w - 2, 2, '#c3d0f0');
    } else {
      const table = o.type === 'table', wood = table ? (n ? '#5a4470' : '#b9774a') : f % 2 ? '#e8dcc4' : '#d9b98a', T = -22, bot = h - 20;   // 桌面 T..bot，正面 bot..h
      // 腿和挡板
      R(g, 2, bot, w - 4, h - bot - 2, OL); R(g, 5, bot, w - 10, 13, dim(wood, 0.42)); R(g, 5, bot + 12, w - 10, 1, dim(wood, 0.6)); for (const x of [3, w - 9]) { R(g, x, bot, 6, h - bot, OL); R(g, x + 1, bot, 4, h - bot - 1, '#7787a8'); R(g, x + 1, bot, 1, h - bot - 1, '#c9d4ea'); }
      R(g, 9, bot + 13, w - 18, h - bot - 14, 'rgba(12,8,36,.55)');
      if (!table) { R(g, w - 42, bot + 1, 30, h - bot - 3, OL); R(g, w - 41, bot + 1, 28, h - bot - 4, dim(wood, 0.12)); for (const y of [bot + 2, bot + 9]) { R(g, w - 41, y, 28, 1, lit(wood, 0.3)); R(g, w - 30, y + 3, 6, 1, OL); } }
      // 桌面
      R(g, -1, T - 1, w + 2, bot - T + 5, OL); R(g, 0, T, w, bot - T, wood); R(g, 0, T, w, 1, lit(wood, 0.65)); R(g, 0, bot, w, 3, dim(wood, 0.3)); R(g, 0, bot, w, 1, lit(wood, 0.25));
      for (let y = T + 5; y < bot - 2; y += 6) for (let i = 0; i < 4; i++) { const x = hash(i, y, 2) * (w - 40) | 0; R(g, x + 3, y, 12 + (hash(y, i) * 22 | 0), 1, dim(wood, 0.1)); }
      if (table) {
        const k = Math.max(2, Math.round(w / 62));
        for (let i = 0; i < k; i++) { const x = Math.round((i + 0.5) * w / k); ITEM.laptop(g, x - 8, T + 26, i + s0, frame); (i % 2 ? ITEM.can : ITEM.mug)(g, x + 14, T + 20); if (h > 60) ITEM.paper(g, x, T + 42); }
      } else {
        const two = w > 124; monitor(g, two ? 32 : w >> 1, T + 14, 40, 27, s0, frame); if (two) monitor(g, 78, T + 14, 40, 27, s0 + 1, frame);
        ITEM.kb(g, two ? 38 : (w >> 1) - 4, T + 27); if (two) { ITEM.cactus(g, 112, T + 15); ITEM.paper(g, 92, T + 27); }
        const last = [ITEM.duck, ITEM.can, ITEM.mug][s0 % 3]; last(g, w - 12, T + 26);
        if (two) { ITEM.mug(g, w - 26, T + 14); }
      }
      const cc = n ? '#6d5bd0' : STYLE[f].trim;
      if (table) for (let x = 26; x < w - 14; x += 44) chair(g, x, h + 2, cc); else chair(g, w > 124 ? 44 : 34, h + 2, cc);
    }
    return (FURN[key] = c);
  }
  function obstacle(o, t, f, who) {
    if (!seen(o.x + o.w / 2, o.y, 180)) return;
    ag.fillStyle = 'rgba(18,12,52,.3)';
    for (let i = 0; i < 14; i++) ag.fillRect(o.x + 4 + i, o.y + o.h - 13 + i, o.w, 1);
    // 主角走到高家具后面时，家具变半透明
    if (who && o.type !== 'desk' && o.type !== 'table' && who.x > o.x - 14 && who.x < o.x + o.w + 14 && who.y < o.y + o.h && who.y > o.y - 74) ag.globalAlpha = 0.5;
    ag.drawImage(furniture(o, f, Math.floor(t * 2.5 + (o.x > 640 ? 0.5 : 0)) % 4), Math.round(o.x) - 6, Math.round(o.y) - 86);
    ag.globalAlpha = 1;
  }

  // ================================================================ 光照：分级 + 抖动的光斑，跟画面同一个网格
  const lightCv = cv(8, 8), lg = lightCv.getContext('2d');
  const GLOW = new Map(), flashes = [];
  function glow(color, r) {
    const key = color + r; let c = GLOW.get(key);
    if (c) return c;
    const n = r * 2, q = hex(color); c = cv(n, n);
    const g = c.getContext('2d'), img = g.createImageData(n, n), L = 5;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - r + 0.5, (y - r + 0.5) * 1.25) / r; if (d >= 1) continue;
      const v = Math.min(L, Math.floor(Math.pow(1 - d, 1.25) * L + BAYER[(y & 3) * 4 + (x & 3)] * 0.9)) / L, i = (y * n + x) * 4;
      img.data[i] = q[0]; img.data[i + 1] = q[1]; img.data[i + 2] = q[2]; img.data[i + 3] = v * 255;
    }
    g.putImageData(img, 0, 0); if (GLOW.size > 80) GLOW.clear(); GLOW.set(key, c); return c;
  }
  const put = (g, x, y, r, color, a) => { if (!seen(x, y, r)) return; g.globalAlpha = a; g.drawImage(glow(color, r), Math.round(x) - r, Math.round(y) - r); };
  function flash(x, y, color, r) { if (flashes.length < 24) flashes.push({ x, y, color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#ffffff', r: r > 90 ? 96 : 56, life: 0.14 }); }
  function light(f, t, dt, sc) {
    for (let i = flashes.length - 1; i >= 0; i--) if ((flashes[i].life -= dt) <= 0) flashes.splice(i, 1);
    const st = STYLE[f];
    if (!night(f)) {
      if (st.light !== 'day') { ag.globalCompositeOperation = 'multiply'; ag.fillStyle = st.light === 'golden' ? '#ffe6cc' : '#f2cfe6'; ag.fillRect(ox, oy, V.w + 2, V.h + 2); ag.globalCompositeOperation = 'source-over'; }
      return;
    }
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over'; lg.imageSmoothingEnabled = false;
    lg.fillStyle = f === 8 ? '#b3a2d8' : f === 9 ? '#a4b4e2' : '#a2b0de'; lg.fillRect(0, 0, lightCv.width, lightCv.height);
    lg.setTransform(1, 0, 0, 1, -ox, -oy); lg.globalCompositeOperation = 'lighter';
    for (const o of sc.obstacles || []) put(lg, o.x + o.w / 2, o.y + o.h - 4, 128, o.type === 'table' ? '#ffcf8a' : '#38d6f8', 0.45);
    put(lg, 640, 205, 150, sc.lift ? '#4ade80' : '#ffb870', 0.5);
    for (const x of [118, 770, 1180]) put(lg, x, 200, 96, '#ffcf8a', 0.35);
    if (sc.player) put(lg, sc.player.x, sc.player.y - 18, 128, '#ffe9c4', 0.5);
    if (sc.boss) put(lg, sc.boss.x, sc.boss.y - 30, 150, '#ff7a7a', 0.45);
    for (const p of sc.projectiles || []) put(lg, p.x, p.y, 40, p.fromPlayer ? '#7dd3fc' : '#fb7185', 0.7);
    for (const q of flashes) put(lg, q.x, q.y, q.r, q.color, 0.7);
    lg.globalAlpha = 1;
    ag.globalCompositeOperation = 'multiply'; ag.drawImage(lightCv, ox, oy); ag.globalCompositeOperation = 'source-over';
  }

  // ================================================================ 预警、特效、文字
  let hatch = null;
  function telegraph(x, y, r, ratio, color, t) {
    if (!seen(x, y, r)) return;
    if (!hatch) { const c = cv(12, 12), g = c.getContext('2d'); for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) if ((i + j) % 12 < 5) R(g, i, j, 1, 1, '#fff'); hatch = c; }
    ag.globalAlpha = 0.24; HBBSprites.disc(ag, x, y, r, r, color); ag.globalAlpha = 1;
    // 斜纹从中心往外涨，涨满就炸
    const q = Math.round(r * ratio); ag.fillStyle = color; ag.globalAlpha = 0.5;
    const off = Math.floor(t * 20) % 12;
    for (let j = -q; j <= q; j += 1) { const w = Math.round(Math.sqrt(q * q - j * j)); for (let i = -w - ((((-w + j + off) % 12) + 12) % 12); i < w; i += 12) { const a = Math.max(-w, i), b = Math.min(w, i + 5); if (b > a) ag.fillRect(Math.round(x) + a, Math.round(y) + j, b - a, 1); } }
    ag.globalAlpha = 1;
    HBBSprites.ring(ag, x, y, r, r, 2, Math.floor(t * 14) % 2 ? '#ffffff' : color); HBBSprites.ring(ag, x, y, Math.max(2, q), Math.max(2, q), 2, color);
  }
  function line(x1, y1, x2, y2, w, color, dash, off) {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / Math.max(1, w * 0.6))), h = w >> 1; ag.fillStyle = color;
    for (let i = 0; i <= n; i++) { if (dash && (i + (off || 0)) % (dash * 2) >= dash) continue; ag.fillRect(Math.round(x1 + (x2 - x1) * i / n) - h, Math.round(y1 + (y2 - y1) * i / n) - h, w, w); }
  }
  // 5×7 数字，自带描边
  const NUM = { '0': '01110100011000110001100011000101110', '1': '00100011000010000100001000010001110', '2': '01110100010000100110010001000011111', '3': '11110000010000101110000010000111110', '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110', '6': '01110100001000011110100011000101110', '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110', '9': '01110100011000101111000010000101110', '!': '00100001000010000100001000000000100', '+': '00000001000010011111001000010000000', '-': '00000000000000011111000000000000000' };
  const numCache = new Map();
  function number(x, y, str, color, big) {
    const u = big ? 2 : 1, key = str + color + u; let c = numCache.get(key);
    if (!c) {
      c = cv(str.length * 6 * u + 4, 7 * u + 5); const g = c.getContext('2d');
      const each = (fn) => { let cx = 2; for (const ch of str) { const m = NUM[ch] || NUM['0']; for (let i = 0; i < 35; i++) if (m[i] === '1') fn(cx + (i % 5) * u, 2 + (i / 5 | 0) * u, i); cx += 6 * u; } };
      each((px, py) => R(g, px - 1, py - 1, u + 2, u + 3, '#10142c')); each((px, py, i) => R(g, px, py, u, u, i < 15 ? css(mix(hex(color), [255, 255, 255], 0.45)) : color));
      if (numCache.size > 300) numCache.clear(); numCache.set(key, c);
    }
    ag.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height));
  }
  // 屏幕外的敌人：边缘小箭头
  function pointer(x, y, color) {
    const m = 14, cx = ox + V.w / 2, cy = oy + V.h / 2;
    if (x > ox + 6 && x < ox + V.w - 6 && y > oy + 6 && y - 40 < oy + V.h - 6) return;
    const dx = x - cx, dy = y - 20 - cy, s = Math.min((V.w / 2 - m) / Math.max(1, Math.abs(dx)), (V.h / 2 - m) / Math.max(1, Math.abs(dy)));
    const px = Math.round(cx + dx * s), py = Math.round(cy + dy * s), a = Math.atan2(dy, dx), h = Math.abs(dx * V.h) > Math.abs(dy * V.w), sg = h ? Math.sign(dx) : Math.sign(dy);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 7; i++) { const w = pass ? 7 - i : 9 - i, k = (i - 3) * sg; ag.fillStyle = pass ? color : OL; if (h) ag.fillRect(px + k, py - w + (pass ? 1 : 0), 1 + (pass ? 0 : 1), w * 2 - (pass ? 1 : -1)); else ag.fillRect(px - w + (pass ? 1 : 0), py + k, w * 2 - (pass ? 1 : -1), 1 + (pass ? 0 : 1)); }
    return a;
  }
  function label(g, x, y, text, size, color, align) {   // 屏幕分辨率的文字：深色描边
    g.font = `900 ${size}px "PingFang SC","Microsoft YaHei",sans-serif`; g.textAlign = align || 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    g.lineWidth = Math.max(2.5, size * 0.28); g.strokeStyle = '#10142c'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
  }
  function spark(x, y, s, color) { x = Math.round(x); y = Math.round(y); s = Math.max(1, Math.round(s)); R(ag, x, y, s, s, color); if (s > 2) R(ag, x, y, s - 1, 1, '#ffffff'); }
  function orb(x, y, t) { x = Math.round(x); y = Math.round(y + Math.sin(t * 5 + x) * 1.5); R(ag, x - 5, y - 3, 10, 6, OL); R(ag, x - 3, y - 5, 6, 10, OL); R(ag, x - 4, y - 2, 8, 4, '#34d399'); R(ag, x - 2, y - 4, 4, 8, '#34d399'); R(ag, x - 2, y - 3, 2, 3, '#d1fae5'); }

  window.PX = { V, fit, mount, camera, begin, end, screen, seen, arena, obstacle, light, flash, telegraph, line, number, pointer, label, spark, orb, bg, put: (x, y, r, c, a) => { ag.globalCompositeOperation = 'lighter'; put(ag, x, y, r, c, a); ag.globalAlpha = 1; ag.globalCompositeOperation = 'source-over'; }, off: () => [ox, oy] };
})();
