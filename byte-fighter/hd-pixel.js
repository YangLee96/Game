/*
 * 热血字节 · 高精度像素渲染层（HD Pixel）
 * 不用 3D 引擎：家具用「切片堆叠」画出立体感，地毯会被走过的人刷出痕迹，
 * 再叠一层实时光影（窗外光柱、显示器蓝光、夜里的霓虹、攻击闪光）。
 *
 * 所有背景先画在 640x360 的「美术画布」上（1 个美术像素 = 屏幕 2 像素），再整数放大，
 * 保证所有东西都在同一个像素网格上。
 *
 *   HBBHD.drawArena(ctx, floor, theme, t, phase, elevatorOpen)   背景：窗外、墙、地面、地毯痕迹、装饰
 *   HBBHD.drawObstacle(ctx, o, t, floor)                         切片堆叠的家具（参与 y 排序）
 *   HBBHD.brush(x, y, dx, dy, strong)                            有人走过：在地毯上刷出痕迹
 *   HBBHD.flash(x, y, color, r)                                  一次性闪光（打击、爆炸）
 *   HBBHD.post(ctx, floor, t, scene)                             光影后期：光柱、灰尘、夜间光照、辉光、暗角
 */
(function () {
  'use strict';
  const W = 1280, H = 720, S = 2, AW = W / S, AH = H / S, FT = 102;   // FT：地面起始（美术像素）
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb = (c, a) => (a === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const mul = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const hash = (x, y, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.47);

  // 每层楼的材质和光照氛围
  const STYLE = [null,
    { kind: 'carpet', base: '#71819b', alt: '#697a94', seam: '#56657e', light: 'day', sky: ['#5fb4f5', '#d6efff'] },
    { kind: 'wood', base: '#b08458', alt: '#a07549', seam: '#6f4f30', light: 'day', sky: ['#4f9cf0', '#d8e9ff'] },
    { kind: 'carpet', base: '#3f8c86', alt: '#39817b', seam: '#2b6763', light: 'day', sky: ['#43b3e6', '#d3f6ff'] },
    { kind: 'stone', base: '#c9ccd4', alt: '#bdc1ca', seam: '#9ca2ae', light: 'golden', sky: ['#f6a35c', '#ffe1b0'] },
    { kind: 'carpet', base: '#6c5fa7', alt: '#63579c', seam: '#4b4182', light: 'golden', sky: ['#f08a3c', '#ffd98a'] },
    { kind: 'carpet', base: '#8f3f58', alt: '#833950', seam: '#64283b', light: 'dusk', sky: ['#7a4bc2', '#f58bb5'] },
    { kind: 'raised', base: '#2c3445', alt: '#27303f', seam: '#171d2a', light: 'night', sky: ['#120f3a', '#2e2a78'] },
    { kind: 'marble', base: '#2d2832', alt: '#27232b', seam: '#c9a15a', light: 'night', sky: ['#24165a', '#5a1f7a'] },
    { kind: 'carpet', base: '#21304f', alt: '#1d2a46', seam: '#141f38', light: 'night', sky: ['#070d25', '#1d3478'] },
    { kind: 'roof', base: '#2b303b', alt: '#262b35', seam: '#3c4353', light: 'night', sky: ['#01030f', '#101a36'] }
  ];
  const isNight = (f) => STYLE[f].light === 'night';

  // ---------------------------------------------------------------- 背景缓存（每层楼生成一次）
  const BG = {};
  function sky(g, st, f) {
    const a = hex(st.sky[0]), b = hex(st.sky[1]);
    for (let y = 0; y < 76; y++) for (let x = 0; x < AW; x++) {
      // 有序抖动做出像素渐变
      const t = y / 75 + BAYER[(y & 3) * 4 + (x & 3)] * 0.09;
      const k = Math.max(0, Math.min(1, Math.round(t * 7) / 7));
      g.fillStyle = rgb(mix(a, b, k)); g.fillRect(x, y, 1, 1);
    }
    const night = isNight(f);
    if (night) for (let i = 0; i < 70; i++) { g.fillStyle = hash(i, 2) < 0.2 ? '#fde68a' : '#e0e7ff'; g.fillRect((hash(i, 1) * AW) | 0, (hash(i, 3) * 40) | 0, 1, 1); }
    else {
      const sx = st.light === 'day' ? 470 : 520, sy = st.light === 'day' ? 18 : 48;
      for (let r = 14; r > 0; r--) { g.fillStyle = rgb(mix(hex('#fff7d6'), b, r / 14), 0.9); g.beginPath(); g.arc(sx, sy, r + 6, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(sx, sy, 7, 0, Math.PI * 2); g.fill();
    }
    // 三层城市剪影
    const layers = night ? [['#1d2457', 40], ['#151a40', 52], ['#0d1130', 64]] : [[rgb(mix(b, a, 0.35)), 46], [rgb(mix(b, a, 0.55)), 56], [rgb(mix(b, a, 0.8)), 66]];
    layers.forEach(([col, base], li) => {
      let x = -((li * 37) % 50);
      while (x < AW) {
        const w = 10 + ((hash(x, li, f) * 26) | 0), h = 8 + ((hash(x, li + 9, f) * (24 + li * 6)) | 0);
        g.fillStyle = col; g.fillRect(x, base + 12 - h, w, h + 14);
        if (night || li === 2) for (let wy = base + 14 - h; wy < base + 22; wy += 3) for (let wx = x + 2; wx < x + w - 2; wx += 3) {
          if (hash(wx, wy, li) < (night ? 0.35 : 0.12)) { g.fillStyle = night ? (hash(wx, wy) < 0.7 ? '#fcd34d' : '#67e8f9') : 'rgba(255,255,255,0.35)'; g.fillRect(wx, wy, 1, 1); }
        }
        x += w + ((hash(x, 5, li) * 4) | 0);
      }
    });
  }
  function wall(g, theme, f) {
    const night = isNight(f);
    // 窗框：竖梃 + 横梁
    for (let x = 0; x < AW; x += 55) { g.fillStyle = night ? '#1e2638' : '#8794a8'; g.fillRect(x, 0, 3, 76); g.fillStyle = night ? '#2c3650' : '#b4bfcf'; g.fillRect(x, 0, 1, 76); }
    g.fillStyle = night ? '#1e2638' : '#8794a8'; g.fillRect(0, 36, AW, 2);
    // 玻璃反光斜条
    for (let x = 10; x < AW; x += 110) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 14, 0); g.lineTo(x - 24, 76); g.lineTo(x - 38, 76); g.fill(); }
    // 墙面和踢脚线
    const wc = hex(night ? '#232b3d' : theme.wall);
    for (let y = 76; y < FT; y++) for (let x = 0; x < AW; x++) { g.fillStyle = rgb(mul(wc, 0.92 + hash(x, y) * 0.06 + (y - 76) / 26 * -0.08)); g.fillRect(x, y, 1, 1); }
    g.fillStyle = night ? '#0f1422' : rgb(mul(wc, 0.62)); g.fillRect(0, 76, AW, 2);
    g.fillStyle = night ? '#141a2a' : rgb(mul(wc, 0.7)); g.fillRect(0, FT - 3, AW, 3);
    // 墙上的彩条和装饰框
    ['#3b82f6', '#06b6d4', '#14b8a6', '#34d399'].forEach((c, i) => { g.fillStyle = c; g.fillRect(65 + i * 6, 81, 4, 13); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(65 + i * 6, 81, 1, 13); });
    for (const fx of [150, 470]) { g.fillStyle = night ? '#0b0f1a' : '#475569'; g.fillRect(fx, 80, 26, 15); g.fillStyle = night ? '#1f6f8b' : '#e2e8f0'; g.fillRect(fx + 2, 82, 22, 11); g.fillStyle = night ? '#38bdf8' : '#94a3b8'; for (let k = 0; k < 3; k++) g.fillRect(fx + 4, 84 + k * 3, 6 + ((hash(fx, k) * 12) | 0), 1); }
  }
  function floorTex(g, st, f) {
    const a = hex(st.base), b = hex(st.alt), s = hex(st.seam);
    const img = g.createImageData(AW, AH - FT), d = img.data;
    for (let y = 0; y < AH - FT; y++) for (let x = 0; x < AW; x++) {
      let c;
      const n = hash(x, y, f);
      if (st.kind === 'carpet') {
        // 方块地毯：相邻块绒毛方向不同，深浅交错；细斜纹 + 接缝
        const tx = Math.floor(x / 24), ty = Math.floor(y / 24), alt = (tx + ty) % 2;
        c = alt ? b : a;
        const pile = alt ? ((x + y) % 3 === 0) : ((x - y + 300) % 3 === 0);
        c = mul(c, (pile ? 0.94 : 1.0) * (0.95 + n * 0.08));
        if (x % 24 === 0 || y % 24 === 0) c = mix(c, s, 0.55);
      } else if (st.kind === 'wood') {
        const row = Math.floor(y / 7), off = (row * 37) % 60, px = (x + off) % 60;
        c = mul(row % 2 ? a : b, 0.92 + hash(row, Math.floor((x + off) / 60)) * 0.14);
        c = mul(c, 0.96 + Math.sin((x + row * 13) * 0.35 + hash(row, 1) * 6) * 0.03 + n * 0.03);
        if (y % 7 === 0 || px === 0) c = mix(c, s, 0.7);
        if (y % 7 === 1) c = mul(c, 1.06);
      } else if (st.kind === 'stone') {
        const tx = Math.floor(x / 40), ty = Math.floor(y / 40);
        c = mul((tx + ty) % 2 ? a : b, 0.97 + n * 0.05);
        const vein = Math.sin((x + y * 0.6) * 0.09 + hash(tx, ty) * 9) + Math.sin((x * 0.7 - y) * 0.05);
        if (Math.abs(vein) < 0.04) c = mul(c, 0.9);
        if (x % 40 === 0 || y % 40 === 0) c = s;
      } else if (st.kind === 'raised') {
        const tx = x % 30, ty = y % 30, vent = hash(Math.floor(x / 30), Math.floor(y / 30), 3) < 0.28;
        c = mul((Math.floor(x / 30) + Math.floor(y / 30)) % 2 ? a : b, 0.95 + n * 0.06);
        if (tx < 1 || ty < 1) c = mul(c, 1.35); else if (tx > 28 || ty > 28) c = s;
        if (vent && tx > 3 && tx < 27 && ty > 3 && ty < 27 && tx % 3 === 0 && ty % 3 === 0) c = [56, 189, 248];
      } else if (st.kind === 'marble') {
        c = mul(a, 0.93 + n * 0.1);
        const vein = Math.sin(x * 0.045 + Math.sin(y * 0.08) * 2.2 + hash(1, 2) * 5) * Math.sin(y * 0.03 + x * 0.01);
        if (Math.abs(vein) < 0.03) c = mix(c, [220, 214, 228], 0.45);
        if (x % 64 === 0 || y % 64 === 0) c = s;
      } else {
        c = mul((Math.floor(x / 48) + Math.floor(y / 48)) % 2 ? a : b, 0.92 + n * 0.12);
        if (x % 48 === 0 || y % 48 === 0) c = mul(c, 0.8);
      }
      // 远处（靠墙）略暗、近处略亮，加一点景深
      c = mul(c, 0.9 + (y / (AH - FT)) * 0.12);
      const i = (y * AW + x) * 4;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
    g.putImageData(img, 0, FT);
    // 墙根的环境光遮蔽
    const ao = g.createLinearGradient(0, FT, 0, FT + 16);
    ao.addColorStop(0, 'rgba(0,0,0,0.35)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ao; g.fillRect(0, FT, AW, 16);
    if (st.kind === 'roof') {
      // 天台：中央停机坪圆标 + 积水
      g.strokeStyle = 'rgba(253,224,71,0.55)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(AW / 2, FT + 140, 70, 46, 0, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(253,224,71,0.45)'; g.font = '900 40px monospace'; g.textAlign = 'center'; g.fillText('H', AW / 2, FT + 154);
      for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(120,150,220,0.18)'; g.beginPath(); g.ellipse(hash(i, 4) * AW, FT + 30 + hash(i, 6) * 220, 14 + hash(i, 7) * 22, 4 + hash(i, 8) * 5, 0, 0, Math.PI * 2); g.fill(); }
    }
  }
  function getBG(f, theme) {
    if (BG[f]) return BG[f];
    const c = cv(AW, AH), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const st = STYLE[f];
    sky(g, st, f); wall(g, theme, f); floorTex(g, st, f);
    return (BG[f] = c);
  }

  // ---------------------------------------------------------------- 切片堆叠
  // painter(g, layer, L, w, d)：在 w×d 的切片上画第 layer 层（俯视）；切片自下而上，每层上移 1 美术像素
  function stack(w, d, L, painter) {
    const c = cv(w, d + L), g = c.getContext('2d');
    const sl = cv(w, d), sg = sl.getContext('2d');
    for (let i = 0; i < L; i++) {
      sg.clearRect(0, 0, w, d);
      painter(sg, i, L, w, d);
      // 下层暗（环境遮蔽），每层最前面一排更暗 = 侧面
      const img = sg.getImageData(0, 0, w, d), p = img.data;
      const ao = 0.72 + 0.28 * (i / Math.max(1, L - 1));
      for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4;
        if (!p[k + 3]) continue;
        const front = y === d - 1 || !p[((y + 1) * w + x) * 4 + 3];
        const m = ao * (front ? 0.78 : 1);
        p[k] *= m; p[k + 1] *= m; p[k + 2] *= m;
      }
      sg.putImageData(img, 0, 0);
      g.drawImage(sl, 0, L - 1 - i);
    }
    c.L = L;
    return c;
  }
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const STACKS = {};
  function deskStack(w, d, f) {
    const night = f >= 7;
    const top = night ? '#3a4255' : f % 2 ? '#e7e2d6' : '#d8c3a0';
    return stack(w, d + 10, 30, (g, i, L, W2, D2) => {
      const dd = d;
      if (i < 14) {   // 桌腿 + 挡板
        for (const [x, y] of [[2, 2], [W2 - 4, 2], [2, dd - 4], [W2 - 4, dd - 4]]) R(g, x, y, 2, 2, '#4b5563');
        R(g, 3, 3, W2 - 6, 1, '#6b7280');
        if (i < 9) { R(g, 10, dd + 3, 9, 6, '#1f2937'); R(g, W2 - 19, dd + 3, 9, 6, '#1f2937'); }   // 椅子底座
        if (i >= 9 && i < 12) { R(g, 9, dd + 2, 11, 8, '#334155'); R(g, W2 - 20, dd + 2, 11, 8, '#334155'); }  // 椅面
      } else if (i < 17) {
        R(g, 0, 0, W2, dd, top);
        if (i === 16) { R(g, 0, 0, W2, 1, 'rgba(255,255,255,0.6)'); R(g, 1, dd - 1, W2 - 2, 1, 'rgba(0,0,0,0.25)'); }
        if (i >= 14) { R(g, 9, dd + 8, 11, 2, '#334155'); R(g, W2 - 20, dd + 8, 11, 2, '#334155'); }  // 椅背
      } else {
        // 两台显示器（屏幕朝向镜头）+ 键盘 + 杯子 + 小绿植
        const mh = i - 17;
        if (mh < 12) {
          for (const mx of [8, W2 / 2 + 4]) {
            R(g, mx, 2, 22, 2, '#111827');
            const sc = mh < 1 || mh > 10 ? '#111827' : (hash(mx, mh, f) < 0.55 ? (night ? '#22d3ee' : '#38bdf8') : (hash(mx + 1, mh) < 0.5 ? '#a5f3fc' : '#0ea5e9'));
            R(g, mx + 1, 3, 20, 1, sc);
          }
        }
        if (mh === 0) { R(g, 14, dd - 9, 18, 4, '#1f2937'); R(g, 15, dd - 8, 16, 2, '#4b5563'); R(g, W2 - 28, dd - 9, 14, 4, '#1f2937'); }
        if (mh < 4) { R(g, W2 - 9, dd - 8, 3, 3, '#f8fafc'); if (mh === 3) R(g, W2 - 8, dd - 7, 1, 1, '#7c2d12'); }
        if (mh < 7) { const r = mh < 3 ? 1 : 2; R(g, 4 - r + 2, dd - 9 - r + 2, r * 2, r * 2, mh < 3 ? '#c2410c' : (mh % 2 ? '#22c55e' : '#16a34a')); }
      }
    });
  }
  function tableStack(w, d, f) {
    const wood = f >= 7 ? '#3b3046' : '#a06b3d';
    return stack(w, d + 16, 22, (g, i, L, W2) => {
      const dd = d;
      if (i < 12) {
        for (const x of [4, W2 - 6]) for (const y of [4, dd - 6]) R(g, x, y, 2, 2, '#3f3f46');
        // 两排椅子
        for (let cx = 8; cx < W2 - 10; cx += 22) { if (i < 7) R(g, cx + 3, dd + 6, 4, 4, '#18181b'); else if (i < 9) R(g, cx, dd + 4, 11, 8, '#475569'); }
      } else if (i < 15) {
        R(g, 0, 0, W2, dd, wood);
        if (i === 14) { R(g, 0, 0, W2, 1, 'rgba(255,255,255,0.35)'); for (let x = 6; x < W2; x += 17) R(g, x, 2, 1, dd - 4, 'rgba(0,0,0,0.12)'); }
        for (let cx = 8; cx < W2 - 10; cx += 22) R(g, cx, dd + 13, 11, 2, '#334155');
      } else {
        const mh = i - 15;
        // 桌上的笔记本电脑和水瓶
        for (let k = 0; k < 3; k++) {
          const lx = 10 + k * Math.floor((W2 - 30) / 2);
          if (mh === 0) R(g, lx, dd / 2 - 3, 14, 8, '#94a3b8');
          if (mh > 0 && mh < 6) R(g, lx, dd / 2 - 4, 14, 1, mh === 5 ? '#1f2937' : (hash(lx, mh) < 0.6 ? '#38bdf8' : '#bae6fd'));
          if (mh < 5) R(g, lx + 18, dd / 2 - 1, 2, 2, mh === 4 ? '#3b82f6' : 'rgba(186,230,253,0.85)');
        }
      }
    });
  }
  function serverStack(w, d) {
    return stack(w, d, 44, (g, i, L, W2, D2) => {
      R(g, 0, 0, W2, D2, i === L - 1 ? '#334155' : '#1e293b');
      if (i === L - 1) for (let x = 3; x < W2 - 3; x += 3) R(g, x, 3, 1, D2 - 6, '#0f172a');
      // 正面：一格一格的机架、通风孔
      const row = i % 6;
      R(g, 1, D2 - 1, W2 - 2, 1, row === 0 ? '#0b1220' : row === 5 ? '#475569' : (hash(i, 3) < 0.5 ? '#111827' : '#1f2937'));
      for (let x = 4; x < W2 - 4; x += 6) if (row === 2 || row === 3) R(g, x, D2 - 1, 3, 1, '#0b1220');
    });
  }
  function pillarStack(w, d) {
    const r = Math.min(w, d * 1.4) / 2;
    return stack(w, d, 56, (g, i, L, W2, D2) => {
      const band = i % 18 === 16;
      g.fillStyle = band ? '#22d3ee' : (i > L - 3 ? '#94a3b8' : (i % 2 ? '#3b4558' : '#353e50'));
      g.beginPath(); g.ellipse(W2 / 2, D2 / 2, r - (i > L - 3 ? 0 : 1), D2 / 2 - 1, 0, 0, Math.PI * 2); g.fill();
      if (!band && i <= L - 3) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(Math.round(W2 / 2 - r * 0.55), 1, 2, D2 - 2); }
    });
  }
  function getStack(o, f) {
    const w = Math.round(o.w / S), d = Math.round(o.h / S);
    const key = `${o.type}|${w}|${d}|${f >= 7 ? 'n' : f % 2}`;
    if (STACKS[key]) return STACKS[key];
    let c;
    if (o.type === 'server') c = serverStack(w, d);
    else if (o.type === 'pillar') c = pillarStack(w, d);
    else if (o.type === 'table') c = tableStack(w, d, f);
    else c = deskStack(w, d, f);
    return (STACKS[key] = c);
  }

  // ---------------------------------------------------------------- 会晃的大盆绿植（切片单独画，上层摆得多）
  const PLANT = (() => {
    const L = 34, slices = [];
    for (let i = 0; i < L; i++) {
      const c = cv(24, 14), g = c.getContext('2d');
      if (i < 8) { g.fillStyle = i < 7 ? '#b45309' : '#78350f'; g.beginPath(); g.ellipse(12, 7, 6 - (i > 5 ? 0 : 1), 4, 0, 0, Math.PI * 2); g.fill(); if (i === 7) { g.fillStyle = '#3f2a14'; g.beginPath(); g.ellipse(12, 7, 5, 3, 0, 0, Math.PI * 2); g.fill(); } }
      else {
        const t = (i - 8) / (L - 8), rr = 3 + Math.sin(t * Math.PI) * 9;
        for (let k = 0; k < 5; k++) {
          const a = k * 1.3 + i * 0.4, lx = 12 + Math.cos(a) * rr * 0.75, ly = 7 + Math.sin(a) * rr * 0.4;
          g.fillStyle = hash(i, k) < 0.5 ? '#15803d' : (hash(k, i) < 0.5 ? '#22c55e' : '#166534');
          g.beginPath(); g.ellipse(lx, ly, 3, 1.6, a, 0, Math.PI * 2); g.fill();
        }
      }
      slices.push(c);
    }
    return slices;
  })();
  function drawPlant(g, x, y, t, ph, sway) {
    for (let i = 0; i < PLANT.length; i++) {
      const k = Math.max(0, (i - 8) / (PLANT.length - 8));
      const ox = Math.round(Math.sin(t * 1.3 + ph + i * 0.08) * sway * k * k);
      g.drawImage(PLANT[i], x - 12 + ox, y - 7 - i);
    }
  }
  const DECOR = { 1: [40, 250, 380, 600], 2: [30, 220, 400, 610], 3: [44, 260, 390, 596], 4: [36, 240, 410, 604], 5: [40, 230, 380, 600], 6: [50, 250, 400, 590], 7: [], 8: [36, 604], 9: [40, 250, 390, 600], 10: [] };

  // ---------------------------------------------------------------- 地毯痕迹（绒毛被刷过的方向）
  const FW = 160, FH = Math.ceil((AH - FT) / 4);
  const nap = new Float32Array(FW * FH);
  const napCv = cv(FW, FH), napG = napCv.getContext('2d'), napImg = napG.createImageData(FW, FH);
  let lastNapT = 0;
  function brush(x, y, dx, dy, strong) {
    const len = Math.hypot(dx, dy);
    if (len < 0.4) return;
    const dir = (dx * 0.8 + dy * 0.45) / len;
    const cx = x / S / 4, cy = (y / S - FT) / 4, rad = strong ? 2.4 : 1.5;
    for (let j = Math.floor(cy - rad); j <= Math.ceil(cy + rad); j++) for (let i = Math.floor(cx - rad); i <= Math.ceil(cx + rad); i++) {
      if (i < 0 || j < 0 || i >= FW || j >= FH) continue;
      const fall = 1 - Math.hypot(i - cx, j - cy) / rad;
      if (fall <= 0) continue;
      const k = j * FW + i;
      nap[k] = Math.max(-1, Math.min(1, nap[k] + dir * fall * (strong ? 0.4 : 0.16)));
    }
  }
  function napTexture(t) {
    const dt = Math.min(0.1, Math.max(0, t - lastNapT)); lastNapT = t;
    const decay = Math.pow(0.86, dt), d = napImg.data;
    for (let k = 0; k < nap.length; k++) {
      const v = (nap[k] *= decay);
      const o = k * 4;
      if (v > 0) { d[o] = 255; d[o + 1] = 250; d[o + 2] = 235; d[o + 3] = Math.min(255, v * 42); }
      else { d[o] = 0; d[o + 1] = 0; d[o + 2] = 20; d[o + 3] = Math.min(255, -v * 52); }
    }
    napG.putImageData(napImg, 0, 0);
    return napCv;
  }

  // ---------------------------------------------------------------- 背景合成
  const art = cv(AW, AH), ag = art.getContext('2d');
  ag.imageSmoothingEnabled = false;
  let curFloor = 0;
  function drawArena(ctx, f, theme, t, phase, elevatorOpen) {
    if (f !== curFloor) { nap.fill(0); curFloor = f; }
    const st = STYLE[f];
    ag.imageSmoothingEnabled = false;
    ag.drawImage(getBG(f, theme), 0, 0);
    // 窗外的云慢慢飘
    if (!isNight(f)) {
      for (let i = 0; i < 3; i++) {
        const cx = ((t * (3 + i) + i * 230) % (AW + 120)) - 60, cy = 10 + i * 9;
        ag.fillStyle = 'rgba(255,255,255,0.55)';
        ag.fillRect(cx | 0, cy, 36, 5); ag.fillRect((cx + 7) | 0, cy - 3, 20, 3); ag.fillRect((cx + 24) | 0, cy - 1, 10, 2);
      }
      for (let x = 0; x < AW; x += 55) { ag.fillStyle = '#8794a8'; ag.fillRect(x, 0, 3, 76); }
    } else {
      // 夜里城市的灯会闪
      for (let i = 0; i < 26; i++) if (Math.sin(t * 2 + i * 7.3) > 0.85) { ag.fillStyle = '#fde68a'; ag.fillRect((hash(i, 8) * AW) | 0, 40 + ((hash(i, 9) * 30) | 0), 1, 1); }
    }
    // 电梯
    const ex = 298, ey = 60;
    ag.fillStyle = '#1e293b'; ag.fillRect(ex - 3, ey - 3, 50, 46);
    ag.fillStyle = '#475569'; ag.fillRect(ex - 2, ey - 2, 48, 44);
    ag.fillStyle = phase === 'ELEVATOR' ? '#0f172a' : '#1e293b'; ag.fillRect(ex, ey, 44, 41);
    const dw = Math.round(21 * (1 - elevatorOpen));
    const steel = (x, w) => { for (let k = 0; k < w; k++) { ag.fillStyle = k % 3 === 0 ? '#cbd5e1' : '#94a3b8'; ag.fillRect(x + k, ey + 1, 1, 39); } };
    steel(ex + 1, dw); steel(ex + 43 - dw, dw);
    ag.fillStyle = phase === 'ELEVATOR' ? '#34d399' : '#f97316'; ag.fillRect(ex + 18, ey - 7, 8, 3);
    if (phase === 'ELEVATOR') { ag.fillStyle = 'rgba(52,211,153,0.35)'; ag.fillRect(ex + 9, ey + 10, 26, 26); }
    // 地毯被刷过的痕迹
    if (st.kind === 'carpet') { ag.imageSmoothingEnabled = true; ag.drawImage(napTexture(t), 0, FT, AW, FH * 4); ag.imageSmoothingEnabled = false; }
    else napTexture(t);
    // 靠墙的大盆绿植，会跟着空调风轻轻晃
    (DECOR[f] || []).forEach((x, i) => drawPlant(ag, x, FT + 6, t, i * 1.7, f === 10 ? 4 : 1.6));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, 0, 0, W, H);
    // 标语保持矢量文字，清晰
    ctx.fillStyle = isNight(f) ? '#67e8f9' : '#334155';
    ctx.font = '900 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(theme.slogan, W / 2 + 240, 182);
    if (phase === 'ELEVATOR') { ctx.fillStyle = '#34d399'; ctx.font = '900 13px sans-serif'; ctx.fillText('▲ 上楼', W / 2, 174); }
  }

  // ---------------------------------------------------------------- 家具
  function drawObstacle(ctx, o, t, f) {
    const c = getStack(o, f);
    const x = Math.round(o.x / S) * S, y = Math.round(o.y / S) * S;
    // 软阴影（往右下）
    ctx.fillStyle = 'rgba(10,14,30,0.16)';
    for (let k = 0; k < 3; k++) ctx.fillRect(x + 6 - k * 2, y + o.h - 6 - k * 2, o.w + k * 4, 12 + k * 4);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, x, y - (c.L - 1) * S, c.width * S, c.height * S);
    if (o.type === 'server') {
      // 机柜指示灯一闪一闪
      for (let k = 0; k < 14; k++) {
        const lx = x + 8 + (k % 7) * Math.floor((o.w - 16) / 6), ly = y + o.h - 12 - Math.floor(k / 7) * 30 - 20;
        const on = Math.sin(t * (3 + (k % 5)) + k * 2.1) > 0.2;
        ctx.fillStyle = on ? (k % 3 ? '#22c55e' : '#38bdf8') : '#14532d';
        ctx.fillRect(lx, ly, 4, 2);
      }
    }
  }

  // ---------------------------------------------------------------- 光影后期
  const LW = 320, LH = 180, light = cv(LW, LH), lg = light.getContext('2d');
  const flashes = [];
  function flash(x, y, color, r) { if (flashes.length < 40) flashes.push({ x, y, color, r: r || 90, life: 0.22, max: 0.22 }); }
  const motes = Array.from({ length: 70 }, (_, i) => ({ x: Math.random() * W, y: 210 + Math.random() * 480, s: 0.3 + Math.random() * 0.7, p: Math.random() * 6 }));
  function glow(g, x, y, r, color, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color.replace('ALPHA', a)); gr.addColorStop(1, color.replace('ALPHA', 0));
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  let lastPostT = 0;
  function post(ctx, f, t, scene) {
    const st = STYLE[f], night = st.light === 'night';
    const dt = Math.min(0.1, Math.max(0, t - lastPostT)); lastPostT = t;
    for (const fl of flashes) fl.life -= dt;
    for (let i = flashes.length - 1; i >= 0; i--) if (flashes[i].life <= 0) flashes.splice(i, 1);
    const obstacles = scene.obstacles || [];
    if (!night) {
      // 白天：窗外斜射进来的光柱 + 光柱里的灰尘
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tint = st.light === 'day' ? '255,244,214' : st.light === 'golden' ? '255,196,120' : '255,150,190';
      for (let k = 0; k < 4; k++) {
        const x0 = 120 + k * 300;
        const gr = ctx.createLinearGradient(0, 150, 0, 700);
        gr.addColorStop(0, `rgba(${tint},0.16)`); gr.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(x0, 150); ctx.lineTo(x0 + 110, 150); ctx.lineTo(x0 + 330, 700); ctx.lineTo(x0 + 160, 700); ctx.fill();
      }
      for (const m of motes) {
        m.x += Math.sin(t * 0.4 + m.p) * 0.15 + 0.08; m.y -= 0.05 * m.s;
        if (m.y < 200) m.y = 690; if (m.x > W) m.x = 0;
        const a = 0.25 + 0.35 * Math.abs(Math.sin(t * 1.2 + m.p));
        ctx.fillStyle = `rgba(${tint},${a})`; ctx.fillRect(Math.round(m.x / S) * S, Math.round(m.y / S) * S, S, S);
      }
      ctx.restore();
      // 黄昏 / 金色时刻：整体压一层暖色
      if (st.light !== 'day') {
        ctx.save(); ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = st.light === 'golden' ? 'rgba(255,226,190,1)' : 'rgba(236,196,214,1)';
        ctx.fillRect(0, 0, W, H); ctx.restore();
      }
    } else {
      // 夜里：先把全场压暗，再用各种光源把局部照亮
      lg.globalCompositeOperation = 'source-over';
      lg.fillStyle = f === 7 ? '#3d4a6e' : f === 8 ? '#4a3b66' : '#36406a';
      lg.fillRect(0, 0, LW, LH);
      lg.globalCompositeOperation = 'lighter';
      const q = LW / W;
      for (const o of obstacles) {
        if (o.type === 'server') { glow(lg, (o.x + o.w / 2) * q, (o.y + o.h) * q, 40, 'rgba(56,189,248,ALPHA)', 0.55); }
        else if (o.type === 'pillar') glow(lg, (o.x + o.w / 2) * q, (o.y) * q, 40, 'rgba(34,211,238,ALPHA)', 0.4);
        else { glow(lg, (o.x + o.w * 0.3) * q, (o.y - 10) * q, 34, 'rgba(56,189,248,ALPHA)', 0.6); glow(lg, (o.x + o.w * 0.7) * q, (o.y - 10) * q, 34, 'rgba(56,189,248,ALPHA)', 0.6); }
      }
      if (scene.player) glow(lg, scene.player.x * q, (scene.player.y - 20) * q, 46, 'rgba(255,240,210,ALPHA)', 0.75);
      if (scene.boss) glow(lg, scene.boss.x * q, (scene.boss.y - 30) * q, 60, 'rgba(255,90,90,ALPHA)', 0.6);
      for (const p of scene.projectiles || []) glow(lg, p.x * q, p.y * q, 12, p.fromPlayer ? 'rgba(125,211,252,ALPHA)' : 'rgba(251,113,133,ALPHA)', 0.7);
      glow(lg, (W / 2) * q, 160 * q, 50, 'rgba(255,200,140,ALPHA)', 0.45);
      for (const fl of flashes) glow(lg, fl.x * q, fl.y * q, fl.r * q * 1.4, fl.color.startsWith('#') ? hexA(fl.color) : fl.color, 0.9 * fl.life / fl.max);
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(light, 0, 0, W, H);
      ctx.restore();
      // 辉光：显示器、霓虹柱、机柜
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const o of obstacles) {
        if (o.type === 'pillar') glow(ctx, o.x + o.w / 2, o.y - 40, 60, 'rgba(34,211,238,ALPHA)', 0.07);
        else if (o.type !== 'server') glow(ctx, o.x + o.w / 2, o.y - 22, 70, 'rgba(56,189,248,ALPHA)', 0.12);
      }
      ctx.restore();
    }
    // 打击闪光（白天也有）
    if (!night && flashes.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const fl of flashes) glow(ctx, fl.x, fl.y, fl.r, fl.color.startsWith('#') ? hexA(fl.color) : fl.color, 0.35 * fl.life / fl.max);
      ctx.restore();
    }
    // 暗角
    const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, H * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, night ? 'rgba(0,0,10,0.45)' : 'rgba(10,20,40,0.22)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }
  const hexA = (h) => { const c = hex(h); return `rgba(${c[0]},${c[1]},${c[2]},ALPHA)`; };

  window.HBBHD = { drawArena, drawObstacle, brush, flash, post, STYLE };
})();
