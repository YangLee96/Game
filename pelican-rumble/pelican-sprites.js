/* 鹈鹕狂飙 · 鹈鹕骑手像素精灵库（游戏与游戏厅大厅共用）
 * 全部为原创造型：玩家 + 7 位对手，各有头饰和机车配色。
 *
 * 用法：PRSprites.get(def) → { n, l, r, sl, sr, fly, bike } 各姿势的离屏 canvas
 *   n 正常 / l 左倾 / r 右倾 / sl 向左扇翅 / sr 向右扇翅 / fly 摔飞 / bike 倒地的车
 *   骑手 canvas 为 56x64，底部中点是车轮着地点。 */
(function () {
  'use strict';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function shade(hex, k) {
    const c = hexRgb(hex);
    const f = (v) => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255);
    return `rgb(${f(c[0])},${f(c[1])},${f(c[2])})`;
  }
  function mk(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'));
    return c;
  }
  function R(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function E(g, cx, cy, rx, ry, c) {
    g.fillStyle = c;
    for (let y = -ry; y <= ry; y++) {
      const k = Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)));
      const hw = Math.round(rx * k);
      g.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2 + 1, 1);
    }
  }

  const PLAYER_DEF = { name: '你', color: '#1e90ff', bike: '#00c2d1', gear: 'helmet', hp: 100 };
  const RIVALS = [
    { name: '大嘴阿炳', color: '#e63946', bike: '#1d3557', gear: 'bandana', skill: 0.90, aggro: 0.85, hp: 75,
      hi: ['这条路我说了算！', '新来的？先交过路鱼！'], ko: ['嘎！我的发型！', '你给我等着！'], grudge: '上次那一翅膀，我记了一整晚！' },
    { name: '喉囊女王·莎莎', color: '#ff5fa2', bike: '#ffd6e8', gear: 'shades', skill: 0.95, aggro: 0.5, hp: 65,
      hi: ['女王的喉囊，装得下整片海。', '跟紧点，别吃我尾气～'], ko: ['我的墨镜！！', '这不优雅！'], grudge: '女王不记仇……女王只记账。' },
    { name: '咸鱼哥', color: '#8d99ae', bike: '#6c757d', gear: 'cap', skill: 0.84, aggro: 0.25, hp: 110,
      hi: ['躺平也能赢……吧？', '慢慢骑，鱼不会跑。'], ko: ['正好躺会儿。', '翻身失败。'], grudge: '我很少生气，你做到了。' },
    { name: '老渔夫', color: '#f4a261', bike: '#2a9d8f', gear: 'strawhat', skill: 0.88, aggro: 0.4, hp: 80, spitter: true,
      hi: ['年轻人，看我一口吐准。', '这片海的鱼，都认识我。'], ko: ['老腰啊……', '鱼篓翻啦！'], grudge: '老头子我今天专吐你一个。' },
    { name: '快递鹈小黄', color: '#ffd60a', bike: '#ffb703', gear: 'helmet', box: true, skill: 0.97, aggro: 0.3, hp: 55,
      hi: ['送件中，请让道！', '超时扣钱的，别挡我！'], ko: ['我的件！差评了！', '客户要投诉了……'], grudge: '上次你害我超时，这单我跟你没完！' },
    { name: '网红鹈 Mimi', color: '#9b5de5', bike: '#f15bb5', gear: 'phone', skill: 0.91, aggro: 0.45, hp: 65,
      hi: ['家人们！直播飙车！', '点赞过万我就开大！'], ko: ['这段给我剪掉！', '直播事故了！'], grudge: '家人们，就是他！上次扇我那个！' },
    { name: '铁喙', color: '#2b2b2b', bike: '#111111', gear: 'jacket', jacket: true, skill: 1.0, aggro: 0.9, hp: 120, boss: true,
      hi: ['……', '公路之王，只有一个。'], ko: ['……有点意思。', '不可能！'], grudge: '你，是第一个让我下车的鹈鹕。' }
  ];

  function gear(g, p, px, hy) {
    const c = p.color;
    switch (p.gear) {
      case 'helmet':
        E(g, px, hy - 3, 8, 5, c); R(g, px - 8, hy - 3, 16, 4, c);
        R(g, px + 2, hy - 2, 6, 2, '#9be7ff'); R(g, px - 5, hy - 7, 4, 1, shade(c, 0.45));
        R(g, px - 8, hy + 1, 16, 1, shade(c, -0.35));
        break;
      case 'bandana':
        R(g, px - 7, hy - 6, 14, 4, c); R(g, px - 5, hy - 8, 10, 2, c);
        R(g, px - 11, hy - 4, 4, 2, c); R(g, px - 13, hy - 2, 3, 2, c);
        R(g, px - 3, hy - 6, 2, 1, '#fff'); R(g, px + 2, hy - 5, 2, 1, '#fff');
        break;
      case 'shades':
        R(g, px + 1, hy - 3, 8, 3, '#111'); R(g, px - 6, hy - 2, 8, 1, '#111');
        R(g, px - 6, hy - 9, 5, 3, c); R(g, px - 1, hy - 9, 5, 3, c); R(g, px - 2, hy - 8, 3, 2, shade(c, -0.3));
        break;
      case 'cap':
        E(g, px, hy - 4, 7, 4, c); R(g, px + 3, hy - 3, 9, 2, shade(c, -0.25));
        break;
      case 'strawhat':
        R(g, px - 12, hy - 4, 24, 2, '#e9c46a'); E(g, px, hy - 7, 6, 3, '#e9c46a'); R(g, px - 6, hy - 5, 12, 1, '#bc6c25');
        break;
      case 'phone':
        R(g, px - 6, hy - 7, 12, 3, c);
        R(g, px - 13, hy - 16, 1, 22, '#666'); R(g, px - 16, hy - 22, 7, 8, '#1a1a1a'); R(g, px - 15, hy - 21, 5, 6, '#7fdcff');
        break;
      case 'jacket':
        R(g, px - 7, hy - 7, 14, 3, '#111'); R(g, px + 1, hy - 3, 9, 2, '#111'); R(g, px - 2, hy - 8, 2, 1, '#e63946');
        break;
    }
  }

  // 背面骑车造型：56x64，底部中点 = 车轮着地点
  function riderSprite(p, pose) {
    return mk(56, 64, (g) => {
      const lean = pose === 'l' ? -1 : pose === 'r' ? 1 : 0;
      const bx = 28, px = bx + lean * 3;
      const dk = shade(p.bike, -0.4);
      // 车
      R(g, bx - 5, 50, 10, 14, '#141414');
      for (let y = 52; y < 63; y += 3) R(g, bx - 4, y, 8, 1, '#2e2e2e');
      R(g, bx - 10, 42, 20, 7, p.bike); E(g, bx, 42, 10, 3, p.bike); R(g, bx - 10, 48, 20, 2, dk);
      R(g, bx - 4, 44, 8, 2, '#ff3046'); R(g, bx - 3, 44, 6, 1, '#ffc2ca');
      R(g, bx - 3, 50, 6, 3, '#f1f1f1');
      R(g, bx - 16, 46, 6, 3, '#a0a6ad'); R(g, bx + 10, 46, 6, 3, '#a0a6ad');
      R(g, bx - 16, 46, 6, 1, '#e1e5ea'); R(g, bx + 10, 46, 6, 1, '#e1e5ea');
      R(g, bx - 16 + lean * 2, 28, 32, 2, '#262626');
      R(g, bx - 18 + lean * 2, 27, 3, 4, '#444'); R(g, bx + 15 + lean * 2, 27, 3, 4, '#444');
      // 鹈鹕身体
      E(g, px, 40, 7, 3, '#cfd4d9');
      E(g, px, 31, 11, 11, p.jacket ? '#1d1d1d' : '#ffffff');
      if (!p.jacket) E(g, px + 4, 34, 6, 7, '#eef1f4');
      else { R(g, px - 1, 22, 2, 18, '#3a3a3a'); R(g, px - 7, 26, 3, 3, '#c0c0c0'); }
      const sl = pose === 'sl', sr = pose === 'sr';
      const wingC = p.jacket ? '#262626' : '#e4e7ea';
      if (!sl) { E(g, px - 10, 31, 4, 9, wingC); R(g, px - 13, 36, 3, 5, '#1e1e1e'); }
      if (!sr) { E(g, px + 10, 31, 4, 9, wingC); R(g, px + 11, 36, 3, 5, '#1e1e1e'); }
      const wing = (x, d) => {
        for (let i = 0; i < 20; i++) {
          const h = Math.max(2, 9 - (i >> 2));
          R(g, x + d * i - (d < 0 ? 1 : 0), 21 + (i >> 3), 2, h, i > 15 ? '#1e1e1e' : (p.jacket ? '#2e2e2e' : '#f7f7f7'));
        }
      };
      if (sl) wing(px - 8, -1);
      if (sr) wing(px + 8, 1);
      if (p.box) { R(g, px - 8, 35, 16, 10, '#c8935a'); R(g, px - 8, 39, 16, 2, '#9c6a38'); R(g, px - 1, 35, 2, 10, '#9c6a38'); }
      // 脖子和头
      R(g, px - 3, 14, 6, 10, '#ffffff');
      E(g, px, 11, 7, 6, '#ffffff');
      R(g, px - 2, 3, 3, 3, '#f2cc5b'); R(g, px - 4, 5, 2, 2, '#f2cc5b');
      for (let i = 0; i < 17; i++) R(g, px + 5 + i, 9 + (i >> 3), 1, 3, i > 13 ? '#e76f51' : '#f4a261');
      R(g, px + 5, 12, 15, 1, '#d9843f');
      E(g, px + 12, 15, 6, 2, '#f6bd60');
      R(g, px + 3, 8, 2, 2, '#141414');
      gear(g, p, px, 11);
    });
  }
  // 摔飞造型（正面张开翅膀）
  function flySprite(p) {
    return mk(64, 56, (g) => {
      for (let i = 0; i < 24; i++) {
        const h = Math.max(3, 12 - (i >> 1));
        const c = i > 19 ? '#1e1e1e' : '#f7f7f7';
        R(g, 23 - i, 17 + (i >> 2), 2, h, c); R(g, 39 + i, 17 + (i >> 2), 2, h, c);
      }
      E(g, 32, 30, 10, 13, '#ffffff');
      R(g, 26, 42, 4, 8, '#f4a261'); R(g, 34, 42, 4, 8, '#f4a261');
      R(g, 24, 49, 7, 2, '#f4a261'); R(g, 33, 49, 7, 2, '#f4a261');
      E(g, 32, 12, 7, 7, '#ffffff');
      R(g, 27, 9, 3, 1, '#111'); R(g, 28, 8, 1, 3, '#111'); R(g, 34, 9, 3, 1, '#111'); R(g, 35, 8, 1, 3, '#111');
      R(g, 30, 15, 4, 15, '#f4a261'); E(g, 32, 26, 6, 5, '#f6bd60'); R(g, 31, 29, 2, 2, '#e76f51');
      gear(g, p, 32, 12);
    });
  }
  function bikeSprite(p) {
    return mk(64, 26, (g) => {
      E(g, 13, 18, 7, 7, '#151515'); E(g, 13, 18, 3, 3, '#999');
      E(g, 51, 18, 7, 7, '#151515'); E(g, 51, 18, 3, 3, '#999');
      R(g, 13, 10, 38, 6, p.bike); R(g, 13, 15, 38, 1, shade(p.bike, -0.4));
      R(g, 22, 6, 16, 4, '#222'); R(g, 44, 3, 3, 9, '#444'); R(g, 45, 2, 9, 2, '#333');
      R(g, 4, 12, 9, 3, '#a0a6ad'); R(g, 50, 10, 4, 3, '#fff6a6');
    });
  }
  function spritesFor(def) {
    if (!def._spr) {
      def._spr = {
        n: riderSprite(def, 'n'), l: riderSprite(def, 'l'), r: riderSprite(def, 'r'),
        sl: riderSprite(def, 'sl'), sr: riderSprite(def, 'sr'), fly: flySprite(def), bike: bikeSprite(def)
      };
    }
    return def._spr;
  }

  window.PRSprites = { PLAYER: PLAYER_DEF, RIVALS, get: spritesFor };
})();
