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

  function painter(ctx, flash) {
    return (x, y, w, h, c) => {
      ctx.fillStyle = (flash && c !== OL) ? '#ffffff' : c;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
  }

  function shadow(ctx, rx, ry) {
    ctx.fillStyle = 'rgba(15,23,42,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  // T4 精英光环
  function eliteAura(ctx, t, rx) {
    const pulse = 0.45 + Math.sin(t * 8) * 0.25;
    ctx.strokeStyle = `rgba(239,68,68,${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, rx + 4, (rx + 4) * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // ==================== 通用人形骨架 ====================
  function humanoid(p, o) {
    const lg = o.moving ? Math.round(Math.sin(o.walk) * 3) : 0;
    // 腿
    p(-6, -11 + lg, 5, 11, OL); p(-5, -10 + lg, 3, 7, o.pants); p(-6, -2 + lg, 6, 2, o.shoe || '#1f2937');
    p(1, -11 - lg, 5, 11, OL);  p(2, -10 - lg, 3, 7, o.pants);  p(1, -2 - lg, 6, 2, o.shoe || '#1f2937');
    // 后臂
    const arm = o.moving ? Math.round(Math.sin(o.walk + Math.PI) * 2) : 0;
    p(-11, -27 + arm, 4, 12, OL); p(-10, -26 + arm, 2, 10, o.topShade);
    // 躯干
    p(-9, -29, 18, 19, OL); p(-8, -28, 16, 17, o.top); p(-8, -14, 16, 3, o.topShade);
    // 头
    p(-8, -44, 16, 16, OL); p(-7, -43, 14, 14, o.skin || '#fde68a');
    p(-7, -31, 14, 2, o.skinShade || '#f5c66b');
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
    p(-10, -14 + lg, 8, 14, OL); p(-9, -13 + lg, 6, 10, '#1e293b'); p(-10, -3 + lg, 8, 3, '#f8fafc');
    p(2, -14 - lg, 8, 14, OL);  p(3, -13 - lg, 6, 10, '#1e293b');  p(2, -3 - lg, 9, 3, '#f8fafc');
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
      const s = k < 0.7 ? k / 0.7 * 1.15 : 1.15 - (k - 0.7) / 0.3 * 0.15;
      sx = s; sy = s;
    }
    if ((e.hitFlash || 0) > 0) { sx *= 1.08; sy *= 0.9; }
    if (e.squash != null) { sx *= 1 + (1 - e.squash) * 0.6; sy *= e.squash; }
    ctx.scale((e.facing || 1) * sc * sx, sc * sy);
    const p = painter(ctx, (e.hitFlash || 0) > 0);
    fn(ctx, p, e, t);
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

  // 敌方弹幕造型
  function drawProjectile(ctx, p, t) {
    const P = painter(ctx, false);
    if (p.kind === 'doc') {
      ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(Math.sin(t * 10 + p.x * 0.01) * 0.35);
      P(-8, -10, 16, 20, OL); P(-7, -9, 14, 18, '#f8fafc');
      P(-5, -6, 10, 1, '#94a3b8'); P(-5, -3, 10, 1, '#94a3b8'); P(-5, 0, 7, 1, '#94a3b8');
      P(-5, 3, 9, 4, '#ef4444');
      ctx.restore();
      return true;
    }
    if (p.kind === 'pot') {
      ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(t * 14);
      ctx.fillStyle = OL; ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#374151'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b7280'; ctx.fillRect(-4, -5, 3, 3);
      P(8, -2, 9, 4, OL); P(9, -1, 7, 2, '#78350f');
      ctx.restore();
      return true;
    }
    return false;
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  root.HBBSprites = { ROSTER, drawEnemy, drawBubble, drawProjectile, topY, pick, SCALES };
})(typeof window !== 'undefined' ? window : this);
