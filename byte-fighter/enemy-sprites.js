/*
 * 热血字节 · 小怪像素精灵库
 * 游戏本体 (byte-fighter/index.html) 与游戏大厅预览画面 (/index.html) 共用。
 * 每种小怪都有独立造型、待机/行走动画、出招前摇姿势，以及 T1→T4 的外观进化。
 *
 * 用法：HBBSprites.drawEnemy(ctx, e, t)
 *   e: { kind, x, y, facing, tier, uid, walkAnim, moving, hitFlash,
 *        windup(0~1), dashT, sprintT, slamT, frontShield, spawnT, squash, alpha }
 *   t: 世界时间（秒）
 */
(function (root) {
  'use strict';

  const OL = '#0f172a';

  const ROSTER = {
    bug: {
      name: '野生Bug精', tag: 'MINI',
      bio: '上线前夜从代码缝里钻出来的小东西，你一复现它就不见了。',
      skill: '高阶会突然闪现贴脸',
      lines: ['404!', '在我电脑上是好的', 'NullPointer!', '复现不了吧~', '我是 feature'],
      death: ['已修复', '…又会回来的', 'Fixed!']
    },
    bot: {
      name: '扫地机器人', tag: 'MINI',
      bio: '行政采购的智能清洁设备，路径规划有点激进。背上的猫不归它管。',
      skill: '亮红灯后直线冲撞，撞墙会反弹',
      lines: ['滴滴——', '清扫路径规划中', '检测到障碍物：你', '电量 100%'],
      death: ['电量耗尽…', '回充失败', '滴…']
    },
    pm: {
      name: '需求PM', tag: 'STD',
      bio: '耳麦永远在线，便利贴永远贴满。需求文档会自己飞到你脸上。',
      skill: '举起需求板后投掷文档，高阶召唤需求变更红圈',
      lines: ['这个需求很简单', '明天能上线吗？', '要五彩斑斓的黑', '对齐一下颗粒度', '老板很关注'],
      death: ['需求砍了', '下期再做…', '先这样吧']
    },
    intern: {
      name: '卷王实习生', tag: 'STD',
      bio: '工牌还没捂热，已经连续通宵三天。功能饮料就是血液。',
      skill: '原地发抖蓄力后爆发冲刺',
      lines: ['我不累！', '今晚通宵！', '转正就靠这把', '卷起来！', '再来一杯！'],
      death: ['我先下班了…', '转正失败', '好困…']
    },
    pot: {
      name: '甩锅侠', tag: 'STD',
      bio: '随身带着一口大铁锅，用来挡刀，也用来甩给你。',
      skill: '甩出旋转铁锅，高阶举锅正面减伤',
      lines: ['这锅不是我的', '是上游的问题', '我只是转达', '当时没人说啊', '你来背一下'],
      death: ['锅…还给你', '我背了…', '不关我事']
    },
    brute: {
      name: '健身架构师', tag: 'BRUTE',
      bio: '系统架构和肱二头肌都要高可用。举起哑铃时请立刻远离。',
      skill: '高举哑铃原地砸地，红圈范围伤害',
      lines: ['再来一组！', '架构要有肌肉', '蛋白粉管够', '高可用！', '核心收紧！'],
      death: ['练废了…', '今天练腿日…', '抽筋了']
    },
    printer: {
      name: '暴走打印机', tag: 'MECH',
      bio: '卡纸多年后终于觉醒，开始向全场派发 A4 纸。',
      skill: '剧烈抖动后环形喷射 A4 纸弹幕',
      lines: ['卡纸！卡纸！', 'PC LOAD LETTER', '缺墨中…', '打印 8000 份！', '嘀——咔咔咔'],
      death: ['缺纸…', '已离线', '咔…']
    }
  };

  // 精灵头顶高度（未缩放，用于血条与对话气泡定位）
  function topY(e) {
    switch (e.kind) {
      case 'bug': return 26;
      case 'bot': return e.tier >= 2 ? 34 : 24;
      case 'brute': return 70;
      case 'printer': return 52;
      default: return 54;
    }
  }

  // ==================== 像素光栅 ====================
  // 所有角色先栅格化到同一个 1:1 像素网格，再统一做一遍「像素画收尾」：
  // 圆角、单像素外描边、左上光源的明暗、彩色内描边。最后不插值地贴到画布上。
  const RW = 240, RH = 190, OX = 120, OY = 158;
  const RGB = new Uint8ClampedArray(RW * RH * 4), KIND = new Uint8Array(RW * RH), KIND2 = new Uint8Array(RW * RH);  // 0 空 1 实心 2 描边 3 半透明特效
  let bx0 = RW, by0 = RH, bx1 = 0, by1 = 0;
  const colorCache = new Map();
  function parse(c) {
    let v = colorCache.get(c);
    if (v) return v;
    if (c[0] === '#') {
      const h = c.length === 4 ? c.replace(/[0-9a-f]/gi, '$&$&') : c, n = parseInt(h.slice(1), 16);
      v = [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
    } else { const m = c.match(/[\d.]+/g).map(Number); v = [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; }
    if (colorCache.size > 800) colorCache.clear();
    colorCache.set(c, v);
    return v;
  }
  const NAVY = [15, 23, 42];
  function clearRaster() {
    if (bx1 > bx0) for (let y = by0; y < by1; y++) { KIND.fill(0, y * RW + bx0, y * RW + bx1); RGB.fill(0, (y * RW + bx0) * 4, (y * RW + bx1) * 4); }
    bx0 = RW; by0 = RH; bx1 = 0; by1 = 0;
  }
  // 假的 ctx：精灵函数里的 translate / rotate 记下来，栅格化和贴图时再用
  function raster(sc, face, flash, silhouette) {
    clearRaster();
    const st = { tx: 0, ty: 0, rot: 0 };
    const g = { translate(x, y) { st.tx += x; st.ty += y; }, rotate(a) { st.rot += a; }, save() {}, restore() {} };
    const p = (x, y, w, h, c) => {
      const v = parse(c);
      if (silhouette && v[3] < 1) return;
      let x0 = Math.round((x + st.tx) * sc), x1 = Math.round((x + st.tx + w) * sc);
      let y0 = Math.round((y + st.ty) * sc), y1 = Math.round((y + st.ty + h) * sc);
      if (x1 <= x0) x1 = x0 + 1;
      if (y1 <= y0) y1 = y0 + 1;
      if (face < 0) { const a = -x1; x1 = -x0; x0 = a; }
      x0 = Math.max(1, x0 + OX); x1 = Math.min(RW - 1, x1 + OX); y0 = Math.max(1, y0 + OY); y1 = Math.min(RH - 1, y1 + OY);
      if (x0 >= x1 || y0 >= y1) return;
      if (x0 < bx0) bx0 = x0; if (y0 < by0) by0 = y0; if (x1 > bx1) bx1 = x1; if (y1 > by1) by1 = y1;
      const isOL = c === OL, a = v[3];
      let r = v[0], gg = v[1], b = v[2];
      if (silhouette) { r = isOL ? 30 : 59; gg = isOL ? 41 : 74; b = isOL ? 59 : 102; }
      else if (flash && !isOL && a === 1) r = gg = b = 255;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
        const k = yy * RW + xx, o = k * 4;
        if (a < 1) {
          if (KIND[k] && KIND[k] !== 3) { RGB[o] += (r - RGB[o]) * a; RGB[o + 1] += (gg - RGB[o + 1]) * a; RGB[o + 2] += (b - RGB[o + 2]) * a; }
          else { RGB[o] = r; RGB[o + 1] = gg; RGB[o + 2] = b; RGB[o + 3] = Math.max(RGB[o + 3], a * 255); KIND[k] = 3; }
        } else { RGB[o] = r; RGB[o + 1] = gg; RGB[o + 2] = b; RGB[o + 3] = 255; KIND[k] = isOL ? 2 : 1; }
      }
    };
    return { g, p, st };
  }
  const solid = (k) => KIND[k] === 1 || KIND[k] === 2;
  function finish(plain) {
    if (bx1 <= bx0) return;
    const D = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    // 1. 圆角：剪掉外轮廓的直角，再把里面那一格补成描边
    KIND2.set(KIND);
    for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) {
      const k = y * RW + x;
      if (KIND2[k] !== 2) continue;
      for (const [dx, dy] of D) {
        const sx = dx, sy = dy * RW, em = (q) => KIND2[q] === 0 || KIND2[q] === 3;
        if (!(em(k + sx) && em(k + sy) && em(k + sx + sy))) continue;
        const ol = (q) => KIND2[q] === 2;
        if (!(ol(k - sx) && ol(k - sy))) continue;
        KIND[k] = 0; RGB[k * 4 + 3] = 0;
        if (KIND2[k - sx - sy] === 1 && ol(k - sx * 2) && ol(k - sx * 3) && ol(k - sx * 4) && ol(k - sx * 5) && ol(k - sy * 2) && ol(k - sy * 3) && ol(k - sy * 4) && ol(k - sy * 5)) {
          const q = k - sx - sy; KIND[q] = 2; RGB[q * 4] = NAVY[0]; RGB[q * 4 + 1] = NAVY[1]; RGB[q * 4 + 2] = NAVY[2];
        }
        break;
      }
    }
    if (plain) return;
    // 2. 明暗：贴着上 / 左描边的像素提亮，贴着下 / 右的压暗；小零件不动，免得糊掉细节
    KIND2.set(KIND);
    const edge = (q) => KIND2[q] !== 1;
    const run = (k, d, n) => { for (let i = 1; i <= n; i++) if (KIND2[k + d * i] !== 1) return false; return true; };
    const tone = (o, r, gg, b, a) => { RGB[o] += (r - RGB[o]) * a; RGB[o + 1] += (gg - RGB[o + 1]) * a; RGB[o + 2] += (b - RGB[o + 2]) * a; };
    for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) {
      const k = y * RW + x, o = k * 4;
      if (KIND2[k] !== 1) continue;
      const up = edge(k - RW), dn = edge(k + RW), lf = edge(k - 1), rt = edge(k + 1);
      if (up && run(k, RW, 4)) tone(o, 255, 246, 214, 0.34);
      else if (lf && run(k, 1, 4)) tone(o, 255, 246, 214, 0.2);
      else if (dn && run(k, -RW, 4)) tone(o, 38, 20, 78, 0.34);
      else if (rt && run(k, -1, 4)) tone(o, 38, 20, 78, 0.26);
      else if (edge(k + RW * 2) && run(k, -RW, 6)) tone(o, 38, 20, 78, 0.16);
      else if (edge(k + 2) && run(k, -1, 6)) tone(o, 38, 20, 78, 0.12);
    }
    // 3. 内描边换成旁边颜色的深色，外轮廓保持深蓝
    for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) {
      const k = y * RW + x, o = k * 4;
      if (KIND2[k] !== 2) continue;
      if (!solid(k - 1) || !solid(k + 1) || !solid(k - RW) || !solid(k + RW)) continue;
      let r = 0, gg = 0, b = 0, n = 0;
      for (const q of [k - 1, k + 1, k - RW, k + RW]) if (KIND2[q] === 1) { r += RGB[q * 4]; gg += RGB[q * 4 + 1]; b += RGB[q * 4 + 2]; n++; }
      if (n) { RGB[o] = NAVY[0] * 0.55 + (r / n) * 0.3; RGB[o + 1] = NAVY[1] * 0.55 + (gg / n) * 0.26; RGB[o + 2] = NAVY[2] * 0.6 + (b / n) * 0.34; }
    }
  }
  const makeCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let outCv = null, outG = null;
  // 把光栅贴到画布。带旋转 / 压扁时用最近邻采样，像素不糊
  function stamp(ctx, rot, sx, sy) {
    if (bx1 <= bx0) return;
    if (!outCv) { outCv = makeCv(RW, RH); outG = outCv.getContext('2d', { willReadFrequently: true }); }
    const w = bx1 - bx0, h = by1 - by0;
    const img = outG.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(RGB.subarray(((by0 + y) * RW + bx0) * 4, ((by0 + y) * RW + bx1) * 4), y * w * 4);
    outG.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (rot) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.drawImage(outCv, 0, 0, w, h, bx0 - OX, by0 - OY, w, h);
  }
  function snapshot() {
    const w = bx1 - bx0, h = by1 - by0, d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) d.set(RGB.subarray(((by0 + y) * RW + bx0) * 4, ((by0 + y) * RW + bx1) * 4), y * w * 4);
    return { w, h, ox: OX - bx0, oy: OY - by0, d };
  }

  // 像素椭圆：一行一行填，没有抗锯齿的毛边
  function disc(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    x = Math.round(x); y = Math.round(y);
    for (let j = -Math.floor(ry); j <= Math.floor(ry); j++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ry + 0.35) * (ry + 0.35)))));
      if (w > 0) ctx.fillRect(x - w, y + j, w * 2, 1);
    }
  }
  function ring(ctx, x, y, rx, ry, th, color) {
    ctx.fillStyle = color;
    x = Math.round(x); y = Math.round(y);
    const half = (r, q, j) => (Math.abs(j) > q ? 0 : Math.round(r * Math.sqrt(Math.max(0, 1 - (j * j) / ((q + 0.35) * (q + 0.35))))));
    const R = Math.floor(ry), th2 = th * (ry / rx) < 1 ? 1 : th * (ry / rx);
    for (let j = -R; j <= R; j++) {
      const a = half(rx, ry, j), b = half(rx - th, ry - th2, j);
      if (b <= 0) { ctx.fillRect(x - a, y + j, a * 2, 1); continue; }
      const w = Math.max(1, a - b);
      ctx.fillRect(x - a, y + j, w, 1); ctx.fillRect(x + a - w, y + j, w, 1);
    }
  }
  function shadow(ctx, rx, ry) { disc(ctx, 0, 0, rx + 2, ry + 1, 'rgba(15,16,40,0.16)'); disc(ctx, 0, 0, rx, ry, 'rgba(15,16,40,0.3)'); }

  // T4 精英光环
  function eliteAura(ctx, t, rx) {
    ring(ctx, 0, 0, rx + 5, (rx + 5) * 0.36, 2, Math.floor(t * 8) % 2 ? '#ef4444' : '#f97316');
  }

  // ==================== 通用人形骨架 ====================
  function humanoid(p, o) {
    const lg = o.moving ? Math.round(Math.sin(o.walk) * 3) : 0;
    // 腿
    const la = Math.max(0, lg), lb = Math.max(0, -lg);   // 抬起来的那只脚
    p(-7, -11, 6, 11 - la, OL); p(-6, -11, 4, 8 - la, o.pants); p(-7, -3 - la, 7, 3, OL); p(-6, -3 - la, 5, 2, o.shoe || '#475569');
    p(1, -11, 6, 11 - lb, OL);  p(2, -11, 4, 8 - lb, o.pants);  p(1, -3 - lb, 7, 3, OL);  p(2, -3 - lb, 5, 2, o.shoe || '#475569');
    // 后臂
    const arm = o.moving ? Math.round(Math.sin(o.walk + Math.PI) * 2) : 0;
    p(-11, -27 + arm, 4, 12, OL); p(-10, -26 + arm, 2, 10, o.topShade);
    // 躯干
    p(-9, -29, 18, 19, OL); p(-8, -28, 16, 17, o.top); p(-8, -14, 16, 3, o.topShade);
    // 头
    p(-8, -44, 16, 16, OL); p(-7, -43, 14, 14, o.skin || '#fde68a');
    p(-7, -31, 14, 2, o.skinShade || '#f5c66b');
    p(-4, -38, 2, 3, o.skinShade || '#f0b458');      // 耳朵
    p(-10, -17 + arm, 2, 2, o.skin || '#fde68a');     // 后手
    p(-8, -11, 16, 1, o.belt || '#1f2937');
  }

  // ==================== 1. 野生Bug精 ====================
  function drawBug(ctx, p, e, t) {
    const w = e.walkAnim || 0;
    const hop = Math.round(Math.abs(Math.sin(w * 1.4)) * 2);
    const tier = e.tier || 1;
    const shell = tier >= 4 ? '#15803d' : tier >= 2 ? '#16a34a' : '#22c55e';
    const hi = '#86efac', dark = '#14532d';
    // 故障闪烁：RGB 错位残影
    const glitch = ((t * 6 + (e.uid || 0) * 1.37) % 4) < 0.16 || (e.windup || 0) > 0.6;
    if (glitch) {
      p(-13, -16 - hop, 18, 11, 'rgba(236,72,153,0.55)');
      p(-6, -15 - hop, 18, 11, 'rgba(34,211,238,0.55)');
    }
    // 六条腿交替爬行
    for (let i = 0; i < 3; i++) {
      const ph = Math.sin(w * 2.2 + i * 2.1) > 0 ? 1 : 0;
      p(-8 + i * 6, -5, 2, 4 + ph, OL);
      p(-7 + i * 6 + (ph ? 1 : -1), -1 + ph, 2, 1, OL);
    }
    // 甲壳
    p(-10, -17 - hop, 18, 13, OL);
    p(-9, -16 - hop, 16, 11, shell);
    p(-7, -15 - hop, 5, 2, hi);
    p(-2, -16 - hop, 1, 11, dark);
    p(-6, -11 - hop, 2, 2, dark); p(2, -12 - hop, 2, 2, dark); p(-4, -8 - hop, 2, 2, dark);
    if (tier >= 2) { // 背上的 </> 代码纹
      p(-8, -10 - hop, 1, 1, '#fde047'); p(-9, -9 - hop, 1, 1, '#fde047'); p(-8, -8 - hop, 1, 1, '#fde047');
      p(4, -10 - hop, 1, 1, '#fde047'); p(5, -9 - hop, 1, 1, '#fde047'); p(4, -8 - hop, 1, 1, '#fde047');
    }
    if (tier >= 3) { // 背刺
      p(-8, -19 - hop, 2, 2, '#facc15'); p(-3, -20 - hop, 2, 3, '#facc15'); p(2, -19 - hop, 2, 2, '#facc15');
    }
    // 头部
    p(6, -15 - hop, 8, 10, OL);
    p(7, -14 - hop, 6, 8, '#1e293b');
    p(8, -13 - hop, 4, 4, '#ffffff');
    p(10, -12 - hop, 2, 2, tier >= 4 ? '#ef4444' : '#dc2626');
    p(13, -8 - hop, 2, 2, OL); // 口器
    // 触角
    const a = Math.round(Math.sin(t * 12 + (e.uid || 0)));
    p(8, -19 - hop + a, 1, 4, OL); p(12, -19 - hop - a, 1, 4, OL);
    p(7, -21 - hop + a, 2, 2, '#fde047'); p(12, -21 - hop - a, 2, 2, '#fde047');
  }

  // ==================== 2. 扫地机器人 ====================
  function drawBot(ctx, p, e, t) {
    const tier = e.tier || 1;
    const dashing = (e.dashT || 0) > 0;
    const wind = e.windup || 0;
    const top = '#e2e8f0', side = '#64748b';
    const jit = wind > 0 ? Math.round((Math.random() - 0.5) * 2 * wind) : 0;
    ctx.translate(jit, 0);
    // 移动尘雾
    if (e.moving || dashing) {
      for (let k = 0; k < 3; k++) {
        const dp = (t * (dashing ? 5 : 2.5) + k / 3) % 1;
        p(-16 - dp * 12, -4 - dp * 5, 3, 3, `rgba(148,163,184,${(1 - dp) * 0.8})`);
      }
    }
    // 盘体轮廓
    p(-10, -15, 20, 2, OL); p(-13, -13, 26, 2, OL); p(-15, -11, 30, 9, OL); p(-13, -2, 26, 2, OL);
    p(-10, -14, 20, 2, top); p(-13, -12, 26, 3, top);
    p(-14, -9, 28, 6, side); p(-14, -5, 28, 1, '#334155');
    p(-8, -13, 5, 1, '#ffffff');
    // 扫描 LED
    const scan = Math.round(Math.sin(t * (dashing ? 14 : 4) + (e.uid || 0)) * 6);
    const red = wind > 0.15 || dashing || tier >= 4;
    const led = red ? ((Math.floor(t * 16) % 2) ? '#ef4444' : '#fca5a5') : '#22d3ee';
    p(-3 + scan, -11, 6, 2, led);
    // 前侧旋转边刷
    const sa = t * (dashing ? 40 : 18);
    for (let k = 0; k < 3; k++) {
      const ang = sa + k * 2.094;
      p(12 + Math.cos(ang) * 4, -3 + Math.sin(ang) * 2, 2, 1, '#94a3b8');
    }
    // T3 胶带固定的水果刀
    if (tier >= 3) {
      p(13, -8, 9, 2, '#e2e8f0'); p(21, -8, 1, 1, '#ffffff');
      p(10, -8, 4, 2, '#78350f'); p(12, -9, 1, 4, '#fde68a');
    }
    // T2 背上的猫主子
    if (tier >= 2) {
      const cat = '#fb923c', catD = '#c2410c';
      const tail = Math.round(Math.sin(t * 5 + (e.uid || 0)) * 2);
      p(-9 + tail, -23, 2, 6, OL); p(-11 + tail, -25, 3, 3, OL);
      p(-6, -22, 10, 8, OL); p(-5, -21, 8, 6, cat); p(-4, -19, 2, 3, catD);
      p(0, -28, 8, 7, OL); p(1, -27, 6, 5, cat);
      p(0, -30, 2, 2, OL); p(6, -30, 2, 2, OL);
      if (tier >= 4) { p(2, -26, 5, 2, OL); } // 墨镜猫
      else { p(5, -26, 1, 2, OL); p(2, -26, 1, 2, OL); }
      p(4, -24, 1, 1, '#f472b6');
    }
    // T4 车顶警灯
    if (tier >= 4) {
      const on = Math.floor(t * 8) % 2;
      p(-12, -17, 4, 3, OL); p(-11, -16, 2, 2, on ? '#ef4444' : '#3b82f6');
    }
  }

  // ==================== 3. 需求PM ====================
  function drawPM(ctx, p, e, t) {
    const tier = e.tier || 1;
    const wind = e.windup || 0;
    humanoid(p, {
      moving: e.moving, walk: e.walkAnim || 0,
      pants: '#334155', top: '#a855f7', topShade: '#7e22ce'
    });
    const hair = '#7c2d12';
    // 发髻 + 后发
    p(-9, -46, 16, 5, OL); p(-8, -45, 14, 4, hair);
    p(-10, -44, 4, 11, OL); p(-9, -43, 2, 9, hair);
    p(-10, -51, 7, 6, OL); p(-9, -50, 5, 4, hair);
    p(-8, -50, 2, 1, '#f472b6'); // 发簪
    // 耳麦
    p(-3, -41, 3, 6, '#111827'); p(-2, -46, 1, 5, '#111827');
    p(0, -35, 6, 1, '#111827'); p(6, -36, 2, 2, (Math.floor(t * 3) % 2) ? '#ef4444' : '#f87171');
    // 眼睛与嘴
    p(3, -39, 2, 3, OL); p(2, -41, 4, 1, hair);
    if ((e.talkT || 0) > 0) p(4, -33, 3, Math.floor(t * 12) % 2 ? 2 : 1, OL);
    else p(4, -33, 3, 1, '#9a3412');
    // 工牌挂绳
    p(-1, -28, 1, 8, tier >= 3 ? '#facc15' : '#38bdf8'); p(-2, -21, 3, 4, '#f8fafc');
    // 便利贴
    p(-7, -25, 3, 3, '#fde047'); p(-6, -19, 3, 3, '#f472b6');
    if (tier >= 2) { p(4, -26, 3, 3, '#86efac'); p(-7, -15, 3, 2, '#7dd3fc'); }
    // 前臂 + 需求板：前摇时高举过头
    const raise = wind > 0.25;
    const cx = raise ? 2 : 7, cy = raise ? -60 : -26;
    if (raise) { p(5, -46, 4, 18, OL); p(6, -45, 2, 16, '#a855f7'); }
    else { p(5, -27, 4, 11, OL); p(6, -26, 2, 9, '#a855f7'); }
    p(cx, cy, 10, 13, OL); p(cx + 1, cy + 1, 8, 11, '#f8fafc');
    p(cx + 2, cy + 3, 6, 1, '#94a3b8'); p(cx + 2, cy + 5, 6, 1, '#94a3b8'); p(cx + 2, cy + 7, 4, 1, '#94a3b8');
    p(cx + 2, cy + 9, 5, 2, '#ef4444'); // 「紧急」红章
    p(cx + 3, cy - 1, 4, 2, '#94a3b8');
    if (tier >= 4) { p(3, -39, 2, 2, '#ef4444'); }
  }

  // ==================== 4. 卷王实习生 ====================
  function drawIntern(ctx, p, e, t) {
    const tier = e.tier || 1;
    const wind = e.windup || 0;
    const sprint = (e.sprintT || 0) > 0;
    if (wind > 0) ctx.translate(Math.round((Math.random() - 0.5) * 3 * wind), 0);
    if (sprint) {
      // 速度线
      for (let k = 0; k < 4; k++) {
        const len = 10 + ((k * 7 + Math.floor(t * 30)) % 9);
        p(-18 - len, -40 + k * 9, len, 2, 'rgba(125,211,252,0.75)');
      }
      ctx.rotate(0.12);
    }
    // 背包（在身体之后）
    p(-15, -30, 7, 15, OL); p(-14, -29, 5, 13, '#f97316'); p(-14, -24, 5, 1, '#c2410c');
    humanoid(p, {
      moving: e.moving || sprint, walk: (e.walkAnim || 0) * (sprint ? 1.6 : 1),
      pants: '#1e293b', top: '#3b82f6', topShade: '#1d4ed8', shoe: '#f8fafc'
    });
    // 帽衫抽绳
    p(-3, -28, 1, 5, '#e2e8f0'); p(2, -28, 1, 5, '#e2e8f0');
    // 实习工牌
    p(-7, -22, 4, 3, '#f8fafc'); p(-6, -21, 2, 1, '#3b82f6');
    // 乱发
    const hair = '#1f2937';
    p(-8, -46, 16, 5, OL); p(-7, -45, 14, 4, hair);
    p(-6, -48, 2, 2, hair); p(-1, -49, 2, 3, hair); p(4, -48, 2, 2, hair);
    // 「卷」字头带
    const band = tier >= 3 ? '#facc15' : '#ef4444';
    const fl = Math.round(Math.sin(t * (sprint ? 22 : 9)) * 1.5);
    p(-7, -42, 14, 3, band); p(1, -42, 3, 3, '#ffffff');
    p(-11, -42 + fl, 4, 2, band); p(-14, -41 - fl, 3, 2, band);
    // 黑眼圈大眼
    p(2, -39, 4, 4, '#ffffff'); p(4, -38, 2, 3, tier >= 4 ? '#ef4444' : OL);
    p(2, -35, 4, 1, '#818cf8');
    p(4, -32, 3, 1, OL);
    // 功能饮料
    p(5, -27, 4, 11, OL); p(6, -26, 2, 9, '#3b82f6');
    p(7, -26, 5, 8, OL); p(8, -25, 3, 6, '#22c55e'); p(8, -25, 3, 1, '#d1d5db');
    // 汗滴 / 高阶头顶蒸汽
    if (sprint || wind > 0.3) p(-7, -40 + (t * 20 % 4), 2, 3, '#7dd3fc');
    if (tier >= 4) {
      const s = (t * 1.5) % 1;
      p(-2 + Math.sin(t * 4) * 2, -52 - s * 10, 3, 3, `rgba(226,232,240,${1 - s})`);
    }
  }

  // ==================== 5. 甩锅侠 ====================
  function drawPot(ctx, p, e, t) {
    const tier = e.tier || 1;
    const wind = e.windup || 0;
    const shield = !!e.frontShield;
    // 背上的锅（无举锅时）
    if (!shield && wind < 0.35) {
      p(-17, -36, 9, 18, OL); p(-16, -35, 7, 16, '#374151'); p(-15, -33, 2, 10, '#6b7280');
      p(-14, -40, 3, 5, '#78350f');
    }
    humanoid(p, {
      moving: e.moving, walk: e.walkAnim || 0,
      pants: '#44403c', top: '#f59e0b', topShade: '#b45309'
    });
    // 衬衫领带
    p(-1, -28, 3, 3, '#f8fafc'); p(0, -25, 2, 8, '#1e3a8a');
    if (tier >= 3) { p(-6, -28, 12, 1, '#facc15'); p(-1, -27, 2, 2, '#facc15'); } // 金链
    // 油头
    p(-8, -46, 16, 5, OL); p(-7, -45, 14, 4, '#292524'); p(-8, -43, 3, 5, '#292524');
    p(3, -45, 3, 1, '#57534e');
    // 左右飘忽的眼神
    const look = Math.sin(t * 2.6 + (e.uid || 0)) > 0 ? 1 : 0;
    p(0, -39, 7, 3, '#ffffff'); p(look ? 4 : 0, -39, 3, 3, tier >= 4 ? '#ef4444' : OL);
    p(0, -41, 7, 1, '#292524');
    p(2, -33, 4, 1, OL); p(5, -34, 1, 1, OL); // 心虚坏笑
    // 冷汗
    const sw = (t * 1.2 + (e.uid || 0) * 0.3) % 1;
    p(-6, -42 + sw * 6, 2, 3, `rgba(125,211,252,${1 - sw * 0.6})`);
    // 前臂
    if (wind > 0.35 && !shield) {
      // 抡锅蓄力：锅举在头后
      p(-4, -50, 4, 20, OL); p(-3, -49, 2, 18, '#f59e0b');
      p(-12, -58, 14, 9, OL); p(-11, -57, 12, 7, '#374151'); p(-10, -56, 4, 2, '#6b7280');
    } else {
      p(5, -27, 4, 11, OL); p(6, -26, 2, 9, '#f59e0b');
    }
    // T2+ 举锅当盾
    if (shield) {
      p(9, -37, 7, 30, OL); p(10, -36, 5, 28, '#1f2937'); p(11, -34, 2, 22, '#4b5563');
      p(9, -37, 7, 2, '#6b7280');
      p(5, -23, 5, 2, '#78350f');
      if (tier >= 3) p(12, -24, 2, 2, '#facc15');
    }
  }

  // ==================== 6. 健身架构师 ====================
  function drawBrute(ctx, p, e, t) {
    const tier = e.tier || 1;
    const slam = (e.slamT || 0) > 0;
    const wind = e.windup || 0;
    const skin = '#f6c29f', shade = '#d9956b';
    const top = tier >= 4 ? '#7f1d1d' : '#ef4444', topD = tier >= 4 ? '#450a0a' : '#b91c1c';
    const lg = e.moving && !slam ? Math.round(Math.sin(e.walkAnim || 0) * 3) : 0;
    const crouch = slam ? Math.round(wind * 3) : 0;
    ctx.translate(0, crouch);
    // 粗腿 + 白跑鞋
    const la = Math.max(0, lg), lb = Math.max(0, -lg);
    p(-10, -14, 8, 14 - la, OL); p(-9, -13, 6, 10 - la, '#1e293b'); p(-10, -3 - la, 8, 3, '#f8fafc');
    p(2, -14, 8, 14 - lb, OL);  p(3, -13, 6, 10 - lb, '#1e293b');  p(2, -3 - lb, 9, 3, '#f8fafc');
    // 躯干（背心 + 露出的大块肌肉）
    p(-14, -36, 28, 24, OL); p(-13, -35, 26, 22, skin);
    p(-8, -35, 16, 22, top); p(-8, -35, 2, 3, skin); p(6, -35, 2, 3, skin);
    p(-7, -30, 6, 1, topD); p(1, -30, 6, 1, topD); p(-6, -29, 1, 2, topD); p(5, -29, 1, 2, topD);
    p(-5, -24, 10, 1, topD); p(-4, -20, 8, 1, topD);
    p(-13, -16, 26, 3, '#1e293b'); // 腰带
    p(-2, -16, 4, 3, tier >= 3 ? '#facc15' : '#94a3b8');
    // 头：寸头 + 吸汗带 + 架构师眼镜
    p(-7, -49, 14, 14, OL); p(-6, -48, 12, 12, skin);
    p(-7, -50, 14, 3, '#1f2937');
    p(-6, -46, 12, 2, tier >= 3 ? '#facc15' : '#f8fafc');
    p(0, -42, 7, 3, OL); p(1, -41, 5, 1, '#67e8f9');
    p(2, -38, 4, 1, OL);
    if (tier >= 4) p(2, -41, 2, 1, '#ef4444');
    p(-7, -36, 14, 2, shade); // 粗脖子
    if (slam && wind > 0.05) {
      // 双臂高举哑铃，准备砸地
      const lift = Math.round(wind * 6);
      p(-15, -58 - lift, 6, 24, OL); p(-14, -57 - lift, 4, 22, skin);
      p(9, -58 - lift, 6, 24, OL);  p(10, -57 - lift, 4, 22, skin);
      p(-18, -62 - lift, 36, 4, OL); p(-17, -61 - lift, 34, 2, '#475569');
      p(-21, -67 - lift, 6, 14, OL); p(-20, -66 - lift, 4, 12, '#334155');
      p(15, -67 - lift, 6, 14, OL);  p(16, -66 - lift, 4, 12, '#334155');
    } else {
      // 后臂
      p(-19, -35, 7, 17, OL); p(-18, -34, 5, 15, skin); p(-18, -31, 5, 4, shade);
      // 前臂做弯举
      const curl = Math.round((Math.sin(t * 4 + (e.uid || 0)) + 1) * 4);
      p(11, -35, 8, 12, OL); p(12, -34, 6, 10, skin); p(13, -33, 4, 4, shade);
      p(13, -25 - curl, 6, 10, OL); p(14, -24 - curl, 4, 8, skin);
      const dy = -18 - curl;
      p(9, dy, 14, 3, OL); p(10, dy + 1, 12, 1, '#475569');
      p(7, dy - 4, 5, 11, OL); p(8, dy - 3, 3, 9, '#334155');
      p(20, dy - 4, 5, 11, OL); p(21, dy - 3, 3, 9, '#334155');
    }
  }

  // ==================== 7. 暴走打印机 ====================
  function drawPrinter(ctx, p, e, t) {
    const tier = e.tier || 1;
    const wind = e.windup || 0;
    if (wind > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4 * wind), Math.round((Math.random() - 0.5) * 2 * wind));
    const body = tier >= 4 ? '#b8a7a7' : '#cbd5e1', bodyD = tier >= 4 ? '#7f6b6b' : '#94a3b8';
    const lg = e.moving ? Math.round(Math.sin(e.walkAnim || 0) * 3) : 0;
    // 机械短腿
    p(-15, -10 + lg, 7, 10, OL); p(-14, -9 + lg, 5, 7, '#475569'); p(-16, -2 + lg, 9, 2, OL);
    p(8, -10 - lg, 7, 10, OL);  p(9, -9 - lg, 5, 7, '#475569');  p(7, -2 - lg, 9, 2, OL);
    // 机身
    p(-22, -38, 44, 30, OL); p(-21, -37, 42, 28, body); p(-21, -15, 42, 6, bodyD);
    p(-19, -36, 10, 2, '#f1f5f9');
    // 扫描盖：一张一合像在咀嚼
    const chomp = Math.floor(t * (wind > 0 ? 18 : 3)) % 2;
    p(-23, -44 - chomp * 2, 46, 6, OL); p(-22, -43 - chomp * 2, 44, 4, '#e2e8f0');
    // LCD 怒脸
    const lcd = wind > 0.2 ? '#ef4444' : (tier >= 3 ? '#f97316' : '#22c55e');
    p(2, -33, 17, 10, OL); p(3, -32, 15, 8, '#0f172a');
    p(5, -31, 3, 1, lcd); p(6, -30, 2, 1, lcd);       // 左怒眉
    p(14, -31, 3, 1, lcd); p(13, -30, 2, 1, lcd);     // 右怒眉
    p(6, -28, 2, 2, lcd); p(13, -28, 2, 2, lcd);
    p(8, -25, 5, 1, lcd);
    // 状态灯
    p(-18, -31, 3, 3, '#22c55e');
    p(-13, -31, 3, 3, (Math.floor(t * 6) % 2) ? '#ef4444' : '#7f1d1d');
    p(-8, -31, 3, 3, '#fde047');
    // 出纸口 + 伸出的纸舌头
    p(-17, -19, 34, 5, OL);
    const flap = Math.round(Math.sin(t * (wind > 0 ? 30 : 8)) * 2);
    p(-12, -16 + flap, 24, 9, OL); p(-11, -15 + flap, 22, 7, '#f8fafc');
    p(-9, -13 + flap, 16, 1, '#94a3b8'); p(-9, -11 + flap, 12, 1, '#94a3b8');
    // 锯齿“牙”
    for (let k = -15; k < 15; k += 5) p(k, -19, 2, 2, '#ffffff');
    // 高阶：冒烟 / 着火
    if (tier >= 3) {
      for (let k = 0; k < 2; k++) {
        const s = (t * 0.9 + k * 0.5) % 1;
        p(-14 + k * 20 + Math.sin(t * 3 + k) * 2, -48 - s * 18, 4 + s * 3, 4 + s * 3, `rgba(100,116,139,${0.7 * (1 - s)})`);
      }
    }
    if (tier >= 4) {
      const f = Math.floor(t * 12) % 2;
      p(-6, -48 - f, 3, 4, '#f97316'); p(-2, -50 + f, 3, 6, '#fde047'); p(2, -48 - f, 3, 4, '#f97316');
    }
  }


  // ==================== Boss：1F-10F 专属造型 ====================
  // 通用：前臂姿势
  function frontArm(p, color, pose) {
    if (pose === 'up') { p(5, -48, 4, 21, OL); p(6, -47, 2, 19, color); }
    else if (pose === 'forward') { p(5, -28, 12, 4, OL); p(6, -27, 10, 2, color); }
    else { p(5, -27, 4, 11, OL); p(6, -26, 2, 7, color); p(6, -19, 2, 2, '#fde68a'); }
  }
  function casting(b) { return b.state === 'ATTACK' && Math.hypot(b.vx || 0, b.vy || 0) < 120; }

  // 1F 一线组长：踩滑板车的年轻 TL
  function boss1(ctx, p, b, t) {
    const zoom = b.state === 'ATTACK' && !casting(b);
    if (zoom || b.state === 'INTRO') {
      for (let k = 0; k < 4; k++) {
        const len = 8 + ((k * 5 + Math.floor(t * 24)) % 10);
        p(-22 - len, -34 + k * 8, len, 2, 'rgba(148,163,184,0.7)');
      }
    }
    // 滑板车
    p(-15, -4, 32, 4, OL); p(-14, -3, 30, 2, '#f97316');
    const spin = Math.floor(t * 20) % 2;
    p(-15, -1, 7, 7, OL); p(-14, 0, 5, 5, spin ? '#94a3b8' : '#cbd5e1');
    p(11, -1, 7, 7, OL);  p(12, 0, 5, 5, spin ? '#cbd5e1' : '#94a3b8');
    p(15, -38, 3, 35, OL); p(16, -37, 1, 33, '#e2e8f0');
    p(11, -40, 10, 3, OL);
    const bob = Math.round(Math.sin((b.walkAnim || 0) * 0.6));
    ctx.translate(0, -4 + bob);
    humanoid(p, { moving: false, pants: '#1e293b', top: '#3b82f6', topShade: '#1d4ed8', shoe: '#f8fafc' });
    // 卫衣抽绳 + 工牌
    p(-3, -28, 1, 5, '#e2e8f0'); p(2, -28, 1, 5, '#e2e8f0');
    p(-6, -22, 4, 5, '#f8fafc'); p(-5, -21, 2, 1, '#3b82f6');
    // 乱发 + 挂脖耳机
    p(-8, -46, 16, 5, OL); p(-7, -45, 14, 4, '#1f2937'); p(-3, -48, 3, 2, '#1f2937'); p(3, -47, 3, 2, '#1f2937');
    p(-7, -30, 14, 2, '#111827'); p(-8, -32, 3, 4, '#ef4444'); p(5, -32, 3, 4, '#ef4444');
    p(3, -39, 2, 3, OL); p(3, -34, 4, 1, OL); p(6, -35, 1, 1, OL);
    frontArm(p, '#3b82f6', 'forward');
  }

  // 2F 直属主管：端咖啡、夹周报的西装主管
  function boss2(ctx, p, b, t) {
    p(-14, -26, 6, 11, OL); p(-13, -25, 4, 9, '#fde047'); p(-13, -22, 4, 1, '#a16207'); // 周报夹
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#334155', top: '#0ea5e9', topShade: '#0369a1', shoe: '#111827' });
    p(-2, -28, 4, 11, '#f8fafc'); p(-1, -27, 2, 9, '#dc2626');
    p(-8, -46, 16, 5, OL); p(-7, -45, 14, 4, '#78350f'); p(-8, -43, 3, 6, '#78350f'); p(1, -45, 6, 1, '#a16207');
    p(1, -40, 7, 3, OL); p(2, -39, 5, 1, '#bae6fd');
    p(3, -34, 5, 1, '#78350f');
    const sip = casting(b);
    if (sip) { frontArm(p, '#0ea5e9', 'up'); }
    else frontArm(p, '#0ea5e9', 'down');
    const cx = sip ? 4 : 7, cy = sip ? -56 : -31;
    p(cx, cy, 7, 9, OL); p(cx + 1, cy + 1, 5, 7, '#f8fafc'); p(cx + 1, cy + 3, 5, 2, '#92400e'); p(cx + 7, cy + 2, 2, 4, OL);
    for (let k = 0; k < 2; k++) {
      const s = (t * 0.8 + k * 0.5) % 1;
      p(cx + 2 + k * 2 + Math.sin(t * 4 + k) * 1.5, cy - 3 - s * 9, 2, 2, `rgba(226,232,240,${0.9 * (1 - s)})`);
    }
  }

  // 3F 资深总监：高领毛衣 + 银发 + 激光笔
  function boss3(ctx, p, b, t) {
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#1e1b4b', top: '#6366f1', topShade: '#4338ca', shoe: '#111827' });
    p(-4, -30, 8, 3, '#111827'); p(-3, -28, 6, 10, '#111827');
    p(-6, -25, 3, 2, '#f43f5e'); // 口袋巾
    p(-8, -46, 16, 4, OL); p(-7, -45, 14, 3, '#e2e8f0'); p(-9, -44, 4, 7, '#cbd5e1'); p(-8, -43, 2, 5, '#e2e8f0');
    p(1, -41, 4, 4, OL); p(2, -40, 2, 2, '#e0e7ff'); p(5, -40, 3, 1, OL);
    p(1, -34, 7, 4, '#94a3b8'); p(3, -33, 3, 1, OL);
    frontArm(p, '#6366f1', 'forward');
    p(15, -28, 7, 3, OL); p(16, -27, 5, 1, '#94a3b8');
    if (casting(b) || b.state === 'INTRO') {
      p(22, -27, 30, 1, 'rgba(239,68,68,0.85)');
      p(51, -28, 3, 3, '#ef4444');
    }
  }

  // 4F 部门负责人：教练哨 + KPI 平板
  function boss4(ctx, p, b, t) {
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#1e293b', top: '#8b5cf6', topShade: '#6d28d9', shoe: '#f8fafc' });
    p(-1, -28, 1, 7, '#fde047'); p(-2, -21, 4, 3, '#e2e8f0');
    p(-8, -46, 16, 4, OL); p(-7, -45, 14, 3, '#111827');
    p(1, -42, 7, 2, OL); p(3, -39, 2, 3, OL); p(2, -34, 5, 1, OL);
    frontArm(p, '#8b5cf6', casting(b) ? 'up' : 'down');
    const tx = casting(b) ? 2 : 6, ty = casting(b) ? -66 : -38;
    p(tx, ty, 14, 17, OL); p(tx + 1, ty + 1, 12, 15, '#0f172a');
    for (let i = 0; i < 3; i++) {
      const h = Math.max(2, Math.round(3 + i * 3 + Math.sin(t * 5 + i) * 1.5));
      p(tx + 2 + i * 4, ty + 14 - h, 3, h, '#34d399');
    }
    p(tx + 10, ty + 2, 2, 2, '#f43f5e'); p(tx + 11, ty + 1, 1, 1, '#f43f5e');
  }

  // 5F 业务线总裁：飞行员墨镜 + 头顶无人机
  function boss5(ctx, p, b, t) {
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#164e63', top: '#06b6d4', topShade: '#0e7490', shoe: '#111827' });
    p(-3, -28, 6, 12, '#f8fafc'); p(-3, -28, 1, 12, '#0e7490'); p(2, -28, 1, 12, '#0e7490');
    p(-8, -46, 16, 5, OL); p(-7, -45, 14, 4, '#1f2937'); p(-4, -45, 5, 1, '#475569');
    p(0, -40, 9, 4, OL); p(1, -39, 3, 2, '#fbbf24'); p(5, -39, 3, 2, '#fbbf24');
    p(-4, -38, 2, 4, '#e2e8f0');
    p(3, -34, 4, 1, OL);
    frontArm(p, '#06b6d4', casting(b) ? 'up' : 'down');
    // 无人机
    const dy = -62 + Math.round(Math.sin(t * 3) * 2);
    const dx = casting(b) ? 8 : -2;
    p(dx - 8, dy, 16, 5, OL); p(dx - 7, dy + 1, 14, 3, '#e2e8f0');
    p(dx - 1, dy + 4, 2, 2, (Math.floor(t * 6) % 2) ? '#ef4444' : '#22c55e');
    const pw = (Math.floor(t * 30) % 2) ? 8 : 4;
    p(dx - 10 - pw / 2 + 2, dy - 2, pw, 1, '#94a3b8'); p(dx + 8 - pw / 2 + 2, dy - 2, pw, 1, '#94a3b8');
    p(dx - 9, dy - 1, 2, 2, OL); p(dx + 7, dy - 1, 2, 2, OL);
  }

  // 6F 绩效大总管：大波浪 + 猫眼镜 + 巨型审批章
  function boss6(ctx, p, b, t) {
    const hair = '#7c2d12';
    p(-12, -46, 8, 18, OL); p(-11, -45, 6, 16, hair);
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#4c0519', top: '#ec4899', topShade: '#be185d', shoe: '#be123c' });
    p(-2, -28, 4, 4, '#f8fafc');
    p(-10, -49, 19, 7, OL); p(-9, -48, 17, 5, hair); p(-6, -54, 10, 6, OL); p(-5, -53, 8, 4, hair);
    p(-9, -43, 3, 4, hair);
    p(0, -41, 9, 4, OL); p(1, -40, 3, 2, '#fbcfe8'); p(5, -40, 3, 2, '#fbcfe8'); p(9, -42, 2, 2, OL);
    p(-1, -37, 1, 7, '#fde047');
    p(4, -33, 3, 1, '#be123c');
    const raise = casting(b) || b.state === 'CHARGE_PREP';
    frontArm(p, '#ec4899', raise ? 'up' : 'down');
    if (raise) {
      p(3, -62, 8, 10, OL); p(4, -61, 6, 8, '#78350f');
      p(0, -54, 14, 6, OL); p(1, -53, 12, 4, '#dc2626');
    } else {
      p(8, -32, 5, 9, OL); p(9, -31, 3, 7, '#78350f');
      p(5, -24, 12, 6, OL); p(6, -23, 10, 4, '#dc2626');
    }
  }

  // 7F 集团 CTO：兜帽 + 绿光笔记本
  function boss7(ctx, p, b, t) {
    for (let k = 0; k < 5; k++) {
      const s = (t * 0.7 + k * 0.21) % 1;
      p(-18 + k * 9, -36 - s * 30, 2, 3, `rgba(34,197,94,${0.9 * (1 - s)})`);
    }
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#111827', top: '#10b981', topShade: '#047857', shoe: '#f8fafc' });
    p(-10, -48, 19, 21, OL); p(-9, -47, 17, 19, '#10b981'); p(-9, -47, 4, 19, '#047857');
    p(-8, -49, 14, 2, OL); p(-7, -48, 12, 1, '#10b981');
    p(-1, -43, 9, 14, '#fde68a'); p(-1, -32, 9, 3, '#bbf7d0');
    p(-1, -44, 9, 2, '#111827');
    p(1, -40, 7, 3, OL); p(2, -39, 2, 1, '#4ade80'); p(6, -39, 2, 1, '#4ade80');
    p(3, -34, 3, 1, '#166534');
    p(-1, -28, 1, 6, '#ecfdf5'); p(3, -28, 1, 6, '#ecfdf5');
    frontArm(p, '#10b981', 'forward');
    p(6, -36, 14, 11, OL); p(7, -35, 12, 8, '#052e16');
    const scroll = Math.floor(t * 6) % 3;
    for (let i = 0; i < 3; i++) p(8, -34 + i * 2, 3 + ((i + scroll) * 5) % 8, 1, '#22c55e');
    p(5, -26, 16, 2, OL);
  }

  // 8F 商业化 VP：金西装 + 金链 + 公文包 + 环绕金币
  function boss8(ctx, p, b, t) {
    const coins = [];
    for (let k = 0; k < 4; k++) {
      const a = t * 3 + k * Math.PI / 2;
      coins.push({ x: Math.cos(a) * 22, y: -30 + Math.sin(a) * 7, front: Math.sin(a) > 0 });
    }
    const coin = (c) => { p(c.x - 3, c.y - 3, 6, 6, OL); p(c.x - 2, c.y - 2, 4, 4, '#fde047'); p(c.x - 1, c.y - 1, 1, 2, '#a16207'); };
    coins.filter(c => !c.front).forEach(coin);
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#78350f', top: '#f59e0b', topShade: '#b45309', shoe: '#111827' });
    // 啤酒肚
    p(-10, -25, 21, 14, OL); p(-9, -24, 19, 12, '#f59e0b'); p(-9, -14, 19, 2, '#b45309'); p(-1, -24, 3, 10, '#111827');
    p(-2, -28, 4, 5, '#111827');
    p(-5, -28, 10, 1, '#fde047'); p(-5, -27, 1, 3, '#fde047'); p(4, -27, 1, 3, '#fde047'); p(-1, -25, 3, 3, '#fde047');
    p(-8, -46, 16, 5, OL); p(-7, -45, 14, 4, '#111827'); p(-3, -45, 4, 1, '#475569'); p(-8, -43, 3, 4, '#111827');
    p(2, -39, 3, 2, OL); p(2, -41, 4, 1, OL);
    p(3, -34, 4, 1, OL); p(5, -34, 1, 1, '#fde047');
    frontArm(p, '#f59e0b', 'down');
    p(6, -20, 13, 10, OL); p(7, -19, 11, 8, '#78350f'); p(7, -19, 11, 1, '#92400e'); p(11, -21, 3, 3, OL); p(12, -19, 1, 1, '#fde047');
    coins.filter(c => c.front).forEach(coin);
  }

  // 9F 集团 CEO：发布会耳麦 + 高领 + 斗篷，二阶段红光
  function boss9(ctx, p, b, t) {
    const rage = !!b.phase2;
    const flap = Math.round(Math.sin(t * 6) * 2);
    p(-16, -32, 11, 32, OL); p(-15, -31, 9, 30, rage ? '#7f1d1d' : '#991b1b');
    p(-17 + flap, -4, 6, 4, OL); p(-16 + flap, -3, 4, 2, rage ? '#7f1d1d' : '#991b1b');
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#1e293b', top: '#334155', topShade: '#1e293b', shoe: '#111827' });
    p(-4, -30, 8, 3, '#0b0f19'); p(-3, -28, 6, 11, '#0b0f19');
    p(-8, -46, 16, 4, OL); p(-7, -45, 14, 3, '#e2e8f0'); p(-8, -43, 3, 5, '#cbd5e1');
    p(-3, -42, 2, 6, '#111827'); p(-1, -36, 7, 1, '#111827'); p(6, -37, 2, 2, '#e2e8f0');
    p(3, -39, rage ? 4 : 2, rage ? 2 : 3, rage ? '#ef4444' : OL);
    p(3, -33, 4, 1, OL);
    frontArm(p, '#334155', casting(b) ? 'forward' : 'down');
    if (casting(b)) { p(16, -28, 4, 4, OL); p(17, -27, 2, 2, '#111827'); }
    else { p(6, -17, 4, 4, OL); }
  }

  // 10F 终极 Boss（第一形态）：极简毛衣 + 四色棱镜环绕
  function boss10(ctx, p, b, t) {
    const cols = ['#3b82f6', '#06b6d4', '#14b8a6', '#34d399'];
    const cubes = cols.map((c, i) => {
      const a = t * 2.4 + i * Math.PI / 2;
      return { x: Math.cos(a) * 26, y: -32 + Math.sin(a) * 9, c, front: Math.sin(a) > 0 };
    });
    const cube = (q) => { p(q.x - 4, q.y - 5, 8, 10, OL); p(q.x - 3, q.y - 4, 6, 8, q.c); p(q.x - 3, q.y - 4, 2, 2, '#ffffff'); };
    // 斗篷
    p(-15, -31, 10, 31, OL); p(-14, -30, 8, 29, '#0f172a'); p(-14, -30, 1, 29, '#22d3ee');
    cubes.filter(q => !q.front).forEach(cube);
    humanoid(p, { moving: b.state !== 'CHARGE_PREP', walk: b.walkAnim || 0, pants: '#0f172a', top: '#1e293b', topShade: '#0f172a', shoe: '#f8fafc' });
    p(-3, -29, 6, 3, '#f8fafc'); p(-2, -26, 4, 1, '#e2e8f0');
    p(-8, -46, 16, 4, OL); p(-7, -45, 14, 3, '#111827'); p(-8, -43, 3, 4, '#111827');
    p(0, -40, 9, 3, OL); p(1, -39, 3, 1, '#67e8f9'); p(5, -39, 3, 1, '#67e8f9');
    p(3, -34, 4, 1, OL);
    frontArm(p, '#1e293b', casting(b) ? 'up' : 'down');
    const phx = casting(b) ? 4 : 7, phy = casting(b) ? -60 : -21;
    p(phx, phy, 6, 9, OL); p(phx + 1, phy + 1, 4, 7, cols[Math.floor(t * 6) % 4]);
    cubes.filter(q => q.front).forEach(cube);
  }

  const BOSS_DRAWERS = [null, boss1, boss2, boss3, boss4, boss5, boss6, boss7, boss8, boss9, boss10];
  const BOSS_HEADROOM = [0, 52, 56, 52, 52, 68, 58, 52, 52, 52, 54];

  function bossScale(b) { return (b.floor >= 10 ? 1.5 : b.floor === 9 ? 1.46 : 1.38 + b.floor * 0.008) * (b.scale || 1); }
  function bossTopY(b) {
    let h = BOSS_HEADROOM[b.floor] || 54;
    if (b.floor === 1) h += 4;
    if (b.floor === 4 && casting(b)) h = 68;
    if (b.floor === 6 && (casting(b) || b.state === 'CHARGE_PREP')) h = 64;
    return h * bossScale(b);
  }

  function drawBoss(ctx, b, t) {
    const fn = b.muscleForm ? muscleBoss : BOSS_DRAWERS[b.floor];
    if (!fn) return;
    const sc = b.muscleForm ? 1.7 * (b.scale || 1) : bossScale(b);
    ctx.save();
    ctx.translate(Math.round(b.x), Math.round(b.y));
    if (b.alpha != null) ctx.globalAlpha = b.alpha;
    if (!b.silhouette) {
      shadow(ctx, Math.round(18 * sc), Math.round(6 * sc));
      if (b.muscleForm) ring(ctx, 0, 0, 44 + Math.sin(t * 10) * 3, 15, 2, '#fde047');
      if (b.phase2 && b.floor === 9) ring(ctx, 0, 0, 36 + Math.sin(t * 10) * 3, 13, 3, '#ef4444');
    }
    let rot = 0;
    if (b.state === 'CHARGE_PREP') { ctx.translate(Math.round((Math.random() - 0.5) * 3), 2); rot = 0.1; }
    else if (b.state === 'ATTACK' && !casting(b)) rot = 0.18;
    const hit = (b.hitFlash || 0) > 0, face = b.facing < 0 ? -1 : 1;
    const flash = hit || b.state === 'CHARGE_PREP' && Math.floor(t * 10) % 2 === 0;
    const r = raster(sc, face, flash, !!b.silhouette);
    fn(r.g, r.p, b, t);
    finish(flash || b.silhouette);
    stamp(ctx, (rot + r.st.rot) * face, hit ? 1.06 : 1, hit ? 0.93 : 1);
    ctx.restore();
  }

  // 10F 第二形态：爆肌
  function muscleBoss(ctx, p, b, t) {
    const skin = '#f0b48c', sh = '#cf8a62', dk = '#a8623f';
    const lg = Math.round(Math.sin(b.walkAnim || 0) * 3), br = Math.round(Math.sin(t * 5));
    const up = b.state === 'ATTACK' || b.state === 'CHARGE_PREP';
    const la = Math.max(0, lg), lb = Math.max(0, -lg);
    p(-9, -13, 8, 13 - la, OL); p(-8, -12, 6, 9 - la, '#1e293b'); p(-9, -3 - la, 9, 3, '#f8fafc');
    p(1, -13, 8, 13 - lb, OL); p(2, -12, 6, 9 - lb, '#1e293b'); p(1, -3 - lb, 9, 3, '#f8fafc');
    ctx.translate(0, br);
    if (up) { p(-21, -54, 9, 22, OL); p(-20, -53, 7, 20, skin); p(-20, -44, 7, 3, sh); p(-22, -59, 10, 8, OL); p(-21, -58, 8, 6, '#fde047'); }
    else { p(-22, -36, 9, 20, OL); p(-21, -35, 7, 18, skin); p(-21, -28, 7, 2, sh); p(-23, -20, 10, 8, OL); p(-22, -19, 8, 6, '#fde047'); }
    p(-15, -37, 30, 17, OL); p(-14, -36, 28, 15, skin);
    p(-10, -23, 20, 12, OL); p(-9, -24, 18, 12, skin);
    p(-12, -34, 11, 7, '#f8c7a2'); p(1, -34, 11, 7, '#f8c7a2'); p(-12, -28, 11, 1, dk); p(1, -28, 11, 1, dk); p(-1, -34, 2, 8, sh);
    for (let k = 0; k < 3; k++) { p(-6, -25 + k * 4, 5, 3, '#f8c7a2'); p(1, -25 + k * 4, 5, 3, '#f8c7a2'); p(-6, -22 + k * 4, 5, 1, dk); p(1, -22 + k * 4, 5, 1, dk); }
    p(-9, -13, 18, 2, '#111827'); p(-2, -13, 4, 2, '#fde047');
    p(-5, -39, 10, 4, sh);
    p(-8, -54, 16, 16, OL); p(-7, -53, 14, 14, skin); p(-7, -40, 14, 1, sh);
    p(-8, -56, 16, 5, OL); p(-7, -55, 14, 4, '#1f2937'); p(-8, -52, 3, 5, '#1f2937');
    p(1, -47, 3, 3, '#ffffff'); p(5, -47, 2, 3, '#ffffff'); p(2, -46, 2, 2, '#ef4444'); p(6, -46, 1, 2, '#ef4444'); p(0, -49, 4, 1, OL); p(5, -49, 3, 1, OL);
    p(2, -42, 5, 1, OL);
    if (up) { p(12, -54, 9, 22, OL); p(13, -53, 7, 20, skin); p(13, -44, 7, 3, sh); p(12, -59, 10, 8, OL); p(13, -58, 8, 6, '#fde047'); }
    else { p(13, -36, 9, 20, OL); p(14, -35, 7, 18, skin); p(14, -28, 7, 2, sh); p(13, -20, 10, 8, OL); p(14, -19, 8, 6, '#fde047'); }
  }

  // ==================== 主角 ====================
  function hero(ctx, p, h, t) {
    const hood = h.tint || '#0ea5e9', hoodD = h.tint || '#0369a1', hoodL = h.tint || '#38bdf8', jean = h.tint || '#334155', skin = h.tint || '#ffdcb0', skinD = h.tint || '#eeb27a', hair = h.tint || '#2b1f3a', hairL = h.tint || '#574a78', white = h.tint || '#f8fafc';
    const w = h.walkAnim || 0, m = h.moving;
    const a = m ? Math.sin(w) : 0, lift = m ? Math.max(0, Math.cos(w)) * 2 : 0, lift2 = m ? Math.max(0, -Math.cos(w)) * 2 : 0;
    const bob = m ? Math.round(Math.abs(Math.cos(w)) * 1.4) : (Math.sin(t * 3.2) > 0.2 ? 0 : 1);
    // 腿和球鞋
    const foot = (x, l) => { x = Math.round(x); l = Math.round(l);
      p(x - 3, -11 - l, 7, 9, OL); p(x - 2, -11 - l, 5, 8, jean);
      p(x - 3, -4 - l, 9, 4, OL); p(x - 2, -4 - l, 7, 2, '#ef4444'); p(x - 2, -2 - l, 7, 1, white); };
    foot(-4 - a * 4, lift2); foot(3 + a * 4, lift);
    ctx.translate(0, bob);
    // 双肩包
    p(-14, -30, 8, 17, OL); p(-13, -29, 7, 15, '#f59e0b'); p(-13, -22, 6, 1, '#b45309'); p(-12, -20, 3, 4, '#fbbf24');
    // 卫衣
    p(-10, -30, 20, 20, OL); p(-9, -29, 18, 18, hood); p(-9, -14, 18, 3, hoodD);
    p(-9, -29, 4, 13, hoodD); p(-2, -21, 9, 6, hoodD); p(-1, -20, 7, 4, hood);
    p(1, -29, 1, 6, white); p(5, -29, 1, 6, white);
    p(6, -26, 2, 7, '#facc15'); p(5, -20, 4, 5, white); p(6, -19, 2, 1, '#3b82f6'); p(6, -17, 2, 1, '#94a3b8');
    // 后面那只手
    p(-9, -26 + Math.round(-a * 2), 5, 12, OL); p(-8, -25 + Math.round(-a * 2), 3, 8, hoodL); p(-8, -17 + Math.round(-a * 2), 3, 2, skin);
    // 帽兜
    p(-11, -33, 17, 5, OL); p(-10, -32, 15, 3, hoodL);
    // 头
    p(-10, -49, 21, 19, OL); p(-9, -48, 19, 17, skin); p(-9, -33, 19, 2, skinD);
    // 头发：后脑、刘海、一撮翘起来的呆毛
    p(-11, -53, 21, 10, OL); p(-10, -52, 19, 8, hair); p(-10, -45, 6, 9, hair); p(-4, -45, 3, 4, hair); p(1, -45, 3, 2, hair); p(6, -45, 3, 3, hair);
    p(-3, -57, 5, 5, OL); p(-2, -56, 3, 4, hair); p(1, -57, 4, 3, OL); p(1, -56, 3, 2, hair);
    p(-6, -51, 9, 2, hairL); p(-8, -49, 3, 1, hairL);
    // 耳机
    p(-7, -44, 6, 9, OL); p(-6, -43, 4, 7, '#22d3ee'); p(-6, -43, 1, 7, '#a5f3fc'); p(-6, -54, 12, 2, OL); p(-5, -54, 10, 1, '#0891b2');
    // 眼睛会眨
    const blink = (t % 3.4) < 0.12;
    if (blink) { p(1, -39, 3, 1, OL); p(7, -39, 2, 1, OL); }
    else { p(1, -42, 3, 5, OL); p(1, -42, 1, 2, white); p(7, -42, 2, 5, OL); p(7, -42, 1, 2, white); }
    p(0, -44, 4, 1, hair); p(7, -44, 3, 1, hair);
    p(-1, -36, 2, 1, '#fb9c8c'); p(8, -36, 2, 1, '#fb9c8c');
    if (h.slash > 0) { p(4, -35, 3, 2, '#7f1d1d'); } else p(4, -35, 3, 1, '#a8623f');
  }

  // 武器：握柄在原点，朝右。先画好再按角度做最近邻旋转并缓存
  const WEAPON_ART = {
    keyboard(p) { p(-3, -4, 28, 9, OL); p(-2, -3, 26, 7, '#475569'); for (let i = 0; i < 8; i++) { p(-1 + i * 3, -2, 2, 2, i % 3 ? '#e2e8f0' : '#38bdf8'); p(-1 + i * 3, 1, 2, 2, i === 5 ? '#f43f5e' : '#cbd5e1'); } p(-8, 0, 6, 1, '#94a3b8'); },
    stapler(p) { p(-2, -5, 22, 5, OL); p(-1, -4, 20, 3, '#f97316'); p(-1, -4, 20, 1, '#fdba74'); p(-2, 0, 20, 4, OL); p(-1, 1, 18, 2, '#64748b'); p(17, -1, 4, 3, OL); p(18, 0, 2, 1, '#e2e8f0'); p(-3, -3, 3, 6, OL); },
    thermos(p) { p(-2, -4, 21, 9, OL); p(-1, -3, 14, 7, '#ef4444'); p(-1, -3, 14, 2, '#fca5a5'); p(9, -3, 1, 7, '#7f1d1d'); p(13, -3, 5, 7, '#cbd5e1'); p(13, -3, 5, 2, '#f8fafc'); p(18, -2, 2, 5, OL); },
    chair(p) { p(-2, -1, 14, 3, OL); p(-1, 0, 12, 1, '#94a3b8'); p(10, -9, 6, 19, OL); p(11, -8, 4, 17, '#a855f7'); p(15, 5, 14, 5, OL); p(16, 6, 12, 3, '#7e22ce'); p(15, -11, 3, 23, OL); p(26, -9, 4, 4, OL); p(26, 9, 4, 4, OL); p(16, -9, 12, 2, '#64748b'); },
    monitor(p) { p(-2, -2, 9, 5, OL); p(-1, -1, 8, 3, '#64748b'); p(6, -11, 9, 23, OL); p(7, -10, 7, 21, '#0f766e'); p(8, -9, 5, 19, '#2dd4bf'); p(9, -7, 3, 2, '#ccfbf1'); p(9, -3, 3, 1, '#0f766e'); p(9, 0, 3, 3, '#99f6e4'); p(15, -9, 8, 19, OL); p(16, -8, 6, 17, '#0f766e'); p(17, -7, 4, 15, '#5eead4'); },
    laser(p) { p(-3, -3, 19, 6, OL); p(-2, -2, 17, 4, '#334155'); p(-2, -2, 17, 1, '#94a3b8'); p(3, -2, 3, 2, '#ef4444'); p(15, -2, 3, 4, OL); p(15, -1, 2, 2, '#22d3ee'); },
    sword(p) { p(-7, -2, 10, 5, OL); p(-6, -1, 8, 3, '#92400e'); p(-8, -3, 3, 7, OL); p(-7, -2, 1, 5, '#f59e0b'); p(2, -7, 5, 15, OL); p(3, -6, 3, 13, '#f59e0b'); p(3, -6, 1, 13, '#fde68a'); p(6, -5, 33, 11, OL); p(7, -4, 30, 9, '#fde047'); p(7, -4, 30, 2, '#fffbeb'); p(7, 0, 28, 1, '#ca8a04'); p(7, 3, 28, 2, '#eab308'); p(37, -3, 4, 7, OL); p(37, -2, 3, 5, '#fde047'); p(40, -1, 3, 3, OL); },
    fist(p) { p(-3, -4, 9, 9, OL); p(-2, -3, 7, 7, '#ffdcb0'); p(1, -1, 4, 1, '#d9956b'); p(1, 1, 4, 1, '#d9956b'); p(-3, -3, 3, 7, '#38bdf8'); }
  };
  const PROJ_ART = {
    doc(p) { p(-9, -11, 18, 22, OL); p(-8, -10, 16, 20, '#f8fafc'); p(-6, -7, 11, 1, '#64748b'); p(-6, -4, 12, 1, '#94a3b8'); p(-6, -1, 8, 1, '#94a3b8'); p(-6, 3, 9, 5, '#ef4444'); p(-5, 5, 7, 1, '#fecaca'); },
    pot(p) { p(-9, -11, 18, 22, OL); p(-11, -9, 22, 18, OL); p(-8, -10, 16, 20, '#374151'); p(-10, -8, 20, 16, '#374151'); p(-6, -7, 12, 14, '#1f2937'); p(-6, -7, 5, 2, '#6b7280'); p(10, -3, 13, 6, OL); p(11, -2, 11, 4, '#92400e'); },
    paper(p) { p(-7, -6, 14, 12, OL); p(-6, -5, 12, 10, '#f8fafc'); p(-4, -3, 8, 1, '#94a3b8'); p(-4, 0, 6, 1, '#94a3b8'); p(2, 2, 4, 3, '#cbd5e1'); },
    fist(p) { p(-11, -10, 22, 20, OL); p(-10, -9, 20, 18, '#f97316'); p(-8, -7, 14, 14, '#fdba74'); p(-2, -6, 8, 2, '#c2410c'); p(-2, -2, 8, 2, '#c2410c'); p(-2, 2, 8, 2, '#c2410c'); },
    prism(p) { p(-7, -3, 14, 6, OL); p(-5, -5, 10, 10, OL); p(-3, -7, 6, 14, OL); p(-5, -2, 10, 4, '#34d399'); p(-3, -5, 6, 10, '#34d399'); p(-3, -5, 3, 6, '#a7f3d0'); p(1, 1, 3, 3, '#059669'); },
    orb(p) { p(-8, -5, 16, 10, OL); p(-5, -8, 10, 16, OL); p(-7, -4, 14, 8, '#f43f5e'); p(-4, -7, 8, 14, '#f43f5e'); p(-4, -5, 6, 5, '#fecdd3'); p(-3, -4, 2, 2, '#ffffff'); },
    staple(p) { p(-7, -3, 14, 6, OL); p(-6, -2, 12, 4, '#cbd5e1'); p(-6, -2, 12, 1, '#ffffff'); p(4, -1, 2, 2, '#f97316'); },
    laser(p) { p(-13, -2, 26, 4, '#0891b2'); p(-11, -1, 24, 2, '#a5f3fc'); p(4, -1, 9, 2, '#ffffff'); },
    wave(p) { p(-4, -17, 7, 34, OL); p(0, -13, 8, 26, OL); p(4, -8, 7, 16, OL); p(-3, -16, 5, 32, '#38bdf8'); p(1, -12, 6, 24, '#38bdf8'); p(5, -7, 5, 14, '#bae6fd'); p(3, -8, 3, 16, '#ffffff'); },
    goldwave(p) { p(-4, -17, 7, 34, OL); p(0, -13, 8, 26, OL); p(4, -8, 7, 16, OL); p(-3, -16, 5, 32, '#f59e0b'); p(1, -12, 6, 24, '#fde047'); p(5, -7, 5, 14, '#fef9c3'); p(3, -8, 3, 16, '#ffffff'); }
  };
  const artBase = {}, artRot = new Map(), QN = 32;
  function rotated(kind, table, ang) {
    const q = ((Math.round(ang / (Math.PI * 2) * QN) % QN) + QN) % QN, key = (table === PROJ_ART ? 'p' : 'w') + kind + q, bk = (table === PROJ_ART ? 'p' : 'w') + kind;
    let c = artRot.get(key);
    if (c) return c;
    let b = artBase[bk];
    if (!b) { const r = raster(1, 1, false, false); table[kind](r.p); finish(kind === 'laser'); b = artBase[bk] = snapshot(); }
    const R = Math.ceil(Math.hypot(Math.max(b.ox, b.w - b.ox), Math.max(b.oy, b.h - b.oy))) + 1, n = R * 2 + 1;
    c = makeCv(n, n); c.R = R;
    const g = c.getContext('2d'), img = g.createImageData(n, n), a = q / QN * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x - R, dy = y - R, u = Math.round(dx * cs + dy * sn) + b.ox, v = Math.round(-dx * sn + dy * cs) + b.oy;
      if (u < 0 || v < 0 || u >= b.w || v >= b.h) continue;
      const o = (v * b.w + u) * 4, d = (y * n + x) * 4;
      img.data[d] = b.d[o]; img.data[d + 1] = b.d[o + 1]; img.data[d + 2] = b.d[o + 2]; img.data[d + 3] = b.d[o + 3];
    }
    g.putImageData(img, 0, 0);
    artRot.set(key, c);
    return c;
  }
  function blitRot(ctx, table, kind, x, y, ang) {
    const c = rotated(kind, table, ang);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, Math.round(x) - c.R, Math.round(y) - c.R);
  }
  function drawWeapon(ctx, id, x, y, ang) { blitRot(ctx, WEAPON_ART, WEAPON_ART[id] ? id : 'fist', x, y, ang); }

  // 挥砍：月牙形的像素刀光，随进度从头扫到尾
  const slashCache = new Map();
  function drawSlash(ctx, x, y, ang, R, prog, heavy, color) {
    const f = Math.min(4, Math.floor(prog * 5)), q = ((Math.round(ang / (Math.PI * 2) * 24) % 24) + 24) % 24;
    R = Math.round(R / 6) * 6;
    const key = `${f}|${q}|${R}|${heavy ? 1 : 0}|${color}`;
    let c = slashCache.get(key);
    if (!c) {
      const n = R * 2 + 5, m = R + 2, col = parse(color), a0 = q / 24 * Math.PI * 2;
      c = makeCv(n, n); c.m = m;
      const g = c.getContext('2d'), img = g.createImageData(n, n);
      const head = -1.25 + (f + 1) * 0.56, tail = head - (f < 1 ? 0.9 : f < 3 ? 1.9 : 1.2), thick = heavy ? 0.42 : 0.3;
      for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
        const dx = xx - m, dy = yy - m, r = Math.hypot(dx, dy);
        if (r > R || r < R * 0.4) continue;
        let a = Math.atan2(dy, dx) - a0;
        while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2;
        if (a > head || a < tail) continue;
        const u = (a - tail) / (head - tail), w = R * thick * Math.pow(u, 0.8) * (f === 4 ? 0.5 : 1), inn = R - w;
        if (r < inn) continue;
        const e = (r - inn) / Math.max(1, w);
        let px = e > 0.72 ? [255, 255, 255] : e > 0.36 ? [(col[0] + 255) / 2, (col[1] + 255) / 2, (col[2] + 255) / 2] : col;
        if (f >= 3 && ((xx + yy) & 1) && u < 0.6) continue;     // 收尾用棋盘格抖动淡出
        const d = (yy * n + xx) * 4;
        img.data[d] = px[0]; img.data[d + 1] = px[1]; img.data[d + 2] = px[2]; img.data[d + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      if (slashCache.size > 160) slashCache.clear();
      slashCache.set(key, c);
    }
    ctx.drawImage(c, Math.round(x) - c.m, Math.round(y) - c.m);
  }

  // h: { x, y, facing, aim, walkAnim, moving, weapon, slash(剩余 0~1), dash, alpha, tint, hurt }
  function drawHero(ctx, h, t) {
    ctx.save();
    ctx.translate(Math.round(h.x), Math.round(h.y));
    if (h.alpha != null) ctx.globalAlpha = h.alpha;
    if (!h.tint) shadow(ctx, 14, 5);
    const face = h.facing < 0 ? -1 : 1;
    let ang = h.aim === undefined ? (face > 0 ? 0 : Math.PI) : h.aim;
    const sw = h.slash > 0 ? 1 - h.slash : -1;
    const hold = ang + (sw >= 0 ? (-1.35 + sw * 2.5) : (h.weapon ? -0.35 * face : 0)) * (sw >= 0 ? 1 : 1);
    const reach = sw >= 0 ? 15 : 9, hx = Math.cos(hold) * reach + face * 3, hy = -21 + Math.sin(hold) * reach * 0.7;
    const behind = Math.sin(hold) < -0.35;
    const weapon = () => {
      if (h.tint) return;
      drawWeapon(ctx, h.weapon || 'fist', hx, hy, hold);
      if (h.weapon) { ctx.fillStyle = OL; ctx.fillRect(Math.round(hx) - 3, Math.round(hy) - 3, 6, 6); ctx.fillStyle = '#ffdcb0'; ctx.fillRect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4); }
    };
    if (behind) weapon();
    const r = raster(1, face, !!h.hurt, false);
    hero(r.g, r.p, h, t);
    finish(!!h.tint || !!h.hurt);
    ctx.save(); stamp(ctx, h.dash ? 0.22 * face : 0, 1, 1); ctx.restore();
    if (!behind) weapon();
    ctx.restore();
  }

  const DRAWERS = { bug: drawBug, bot: drawBot, pm: drawPM, intern: drawIntern, pot: drawPot, brute: drawBrute, printer: drawPrinter };
  const SCALES = { brute: 1.3 };

  function drawEnemy(ctx, e, t) {
    const fn = DRAWERS[e.kind];
    if (!fn) return;
    const sc = (SCALES[e.kind] || 1) * (e.scale || 1);
    ctx.save();
    ctx.translate(Math.round(e.x), Math.round(e.y));
    if (e.alpha != null) ctx.globalAlpha = Math.max(0, Math.min(1, e.alpha));
    const rx = e.kind === 'printer' ? 24 : e.kind === 'brute' ? 18 : e.kind === 'bot' ? 16 : 13;
    shadow(ctx, rx, rx * 0.34);
    if ((e.tier || 1) >= 4) eliteAura(ctx, t, rx);
    // 出生弹出 & 受击压扁
    let sx = 1, sy = 1;
    if ((e.spawnT || 0) > 0) {
      const k = 1 - e.spawnT / 0.3;
      sx = sy = k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15;
    }
    if ((e.hitFlash || 0) > 0) { sx *= 1.08; sy *= 0.9; }
    if (e.squash != null) { sx *= 1 + (1 - e.squash) * 0.6; sy *= e.squash; }
    const face = e.facing < 0 ? -1 : 1, flash = (e.hitFlash || 0) > 0;
    const r = raster(sc, face, flash, false);
    fn(r.g, r.p, e, t);
    finish(flash);
    stamp(ctx, r.st.rot * face, sx, sy);
    ctx.restore();
  }

  // 像素对话气泡
  function drawBubble(ctx, x, y, text, accent) {
    ctx.save();
    ctx.font = '900 11px "PingFang SC","Microsoft YaHei",sans-serif';
    const w = Math.ceil(ctx.measureText(text).width) + 14;
    const h = 20;
    const bx = Math.round(x - w / 2), by = Math.round(y - h - 6);
    ctx.fillStyle = OL;
    ctx.fillRect(bx - 2, by - 2, w + 4, h + 4);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(bx, by, w, h);
    ctx.fillStyle = accent || '#38bdf8';
    ctx.fillRect(bx, by + h - 3, w, 3);
    // 尾巴
    ctx.fillStyle = OL;
    ctx.fillRect(Math.round(x) - 3, by + h + 2, 6, 3);
    ctx.fillRect(Math.round(x) - 1, by + h + 5, 2, 2);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, Math.round(x), by + h / 2 - 1);
    ctx.restore();
  }

  // 弹幕造型（敌我共用）
  function drawProjectile(ctx, p, t) {
    let kind = p.kind === 'wave' && p.color === '#fde047' ? 'goldwave' : p.kind;
    if (!PROJ_ART[kind]) kind = 'orb';
    const dir = Math.atan2(p.vy || 0, p.vx || 0);
    const ang = kind === 'pot' ? t * 14 : kind === 'doc' ? Math.sin(t * 10 + p.x * 0.01) * 0.35 : kind === 'paper' || kind === 'prism' ? t * 7 : kind === 'orb' ? 0 : dir;
    blitRot(ctx, PROJ_ART, kind, p.x, p.y, ang);
    return true;
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  root.HBBSprites = { drawHero, drawWeapon, drawSlash, disc, ring, ROSTER, drawEnemy, drawBubble, drawProjectile, topY, pick, SCALES, drawBoss, bossTopY };
})(typeof window !== 'undefined' ? window : this);
