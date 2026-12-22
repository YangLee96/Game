/*
 * 鹈鹕狂飙 · 场景美术库
 * 天空、海面、植被、房子、岛屿、车辆全部由代码生成。风格：干净的色块 + 柔和的明暗过渡，边缘清楚、不靠贴图。
 * 主脚本把 THREE 和几何小工具传进来：createArt({ THREE, LOW, part, merge, Cy, Sp, Bx, Co, shadeHex })
 */
export function createArt({ THREE, LOW, part, merge, Cy, Sp, Bx, Co, shadeHex }) {
  const U = { time: { value: 0 }, wind: { value: 1 } };
  let far = false;   // 正在生成的是不是「远处用的简化版」
  const h1 = (n) => { const x = Math.sin(n * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); };

  // ---------------------------------------------------------------- 小工具
  // 越靠近地面越暗：便宜又有效的环境遮蔽
  function ao(g, h = 2, k = 0.55) {
    const p = g.attributes.position, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const t = Math.min(1, Math.max(0, p.getY(i) / h)), m = k + (1 - k) * t * (2 - t);
      c.setXYZ(i, c.getX(i) * m, c.getY(i) * m, c.getZ(i) * m);
    }
    return g;
  }
  // 自由三角形：v 是 [x,y,z] 的列表（三个一组），col 是每个顶点的颜色
  function tris(v, col, up = 0) {
    const n = v.length, pos = new Float32Array(n * 3), c = new Float32Array(n * 3), C = new THREE.Color();
    v.forEach((q, i) => { pos.set(q, i * 3); C.set(col[i % col.length]); c.set([C.r, C.g, C.b], i * 3); });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.computeVertexNormals();
    if (up) { const m = g.attributes.normal; for (let i = 0; i < n; i++) { let x = m.getX(i), y = Math.abs(m.getY(i)) + up, z = m.getZ(i); const l = Math.hypot(x, y, z); m.setXYZ(i, x / l, y / l, z / l); } }
    return g;
  }
  // 人字屋顶：尖朝上的三棱柱
  const prism = (w, h, d, col, x, y, z, ry = 0) => {
    const g = part(Cy(1, 1, 1, 3), col, 0, 0, 0, -Math.PI / 2, 0, 0, w / 1.732, d, h / 1.5);
    g.rotateY(ry); g.translate(x, y + h / 3, z);
    return g;
  };
  // 一团灌木 / 树冠：几个球叠在一起，上亮下暗
  function blob(list, dark, mid, light) {
    return list.map(([x, y, z, r, sy = 0.85], i) => part(far ? Sp(1, 6, 4) : Sp(1, 11, 7), (a, b) => (b > 0.45 ? light : b > -0.15 ? mid : dark), x, y, z, 0, i * 1.3, 0, r, r * sy, r));
  }

  // ---------------------------------------------------------------- 棕榈
  function frond(L, w, az, up, droop, n, c1, c2, c3) {
    const ca = Math.cos(az), sa = Math.sin(az), v = [], col = [];
    const sp = (t) => [L * t * (1 - 0.12 * t * t), up * t - droop * t * t];
    for (let j = 0; j < n; j++) {
      const t0 = j / n, t1 = (j + 1) / n, tt = Math.min(1.08, t0 + 2.1 / n);
      const [r0, y0] = sp(t0), [r1, y1] = sp(t1), [rt, yt] = sp(tt);
      const ww = w * Math.pow(Math.sin(Math.PI * (0.12 + 0.8 * t0)), 0.7);
      const a = [ca * r0, y0, sa * r0], b = [ca * r1, y1, sa * r1];
      for (const s of [-1, 1]) {
        const e = [ca * rt - sa * s * ww, yt - ww * 0.42, sa * rt + ca * s * ww];
        if (s > 0) v.push(a, b, e); else v.push(b, a, e);
        const base = t0 < 0.35 ? c1 : t0 < 0.75 ? c2 : c3;
        col.push(base, base, c3);
      }
    }
    return tris(v, col, 0.9);
  }
  function palm(seed) {
    const ps = [], bend = 0.9 + h1(seed) * 1.3, H = 8.2 + h1(seed + 1) * 1.8, N = far ? 4 : 8;
    const at = (t) => [bend * t * t, H * t];
    for (let i = 0; i < N; i++) {
      const [x0, y0] = at(i / N), [x1, y1] = at((i + 1) / N), r = 0.27 - i * 0.013, ang = Math.atan2(x1 - x0, y1 - y0);
      ps.push(part(Cy(r * 0.86, r * 1.06, Math.hypot(x1 - x0, y1 - y0) * 1.04, far ? 5 : 7), (x, y) => (y > 0.28 ? '#6f4a29' : i % 2 ? '#a5754a' : '#987047'), (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, -ang));
    }
    ps.push(part(Cy(0.3, 0.5, 0.5, 8), '#8a6340', 0, 0.2, 0));
    const [tx, ty] = at(1), n = far ? 4 : LOW ? 7 : 10;
    const leaves = [];
    for (let k = 0; k < 8; k++) leaves.push(frond(3.7 + h1(seed + k) * 0.7, 0.92, k / 8 * 6.283 + seed, 1.25, 3.3 + h1(k + seed) * 0.9, n, '#1f7a43', '#2f9d50', '#7cc957'));
    for (let k = 0; k < (far ? 3 : 6); k++) leaves.push(frond(2.9 + h1(seed + k * 3) * 0.6, 0.72, k / (far ? 3 : 6) * 6.283 + seed + 0.4, 2.5, 2.9, n, '#2c8f4b', '#4bb45a', '#a7dd6a'));
    leaves.forEach((g) => { g.translate(tx, ty, 0); ps.push(g); });
    if (!far) for (let k = 0; k < 4; k++) ps.push(part(Sp(0.2, 6, 4), (x, y) => (y > 0 ? '#8a5a2e' : '#5c3a1c'), tx + Math.cos(k * 1.3) * 0.28, ty - 0.22, Math.sin(k * 1.3) * 0.28));
    return ao(merge(ps), 1.6, 0.6);
  }
  function pine(seed) {
    const ps = [part(Cy(0.16, 0.26, 2, 7), '#6b4528', 0, 1, 0)];
    for (let k = 0; k < 5; k++) {
      const r = 2.1 - k * 0.36, y = 1.7 + k * 1.15;
      ps.push(part(Co(r, 1.9, 9), (x, yy) => (yy < -0.4 ? '#174f38' : k > 2 ? '#3b9a62' : '#2a7d50'), h1(seed + k) * 0.16 - 0.08, y + 0.6, 0, 0, k * 0.7, 0));
    }
    return ao(merge(ps), 3, 0.55);
  }
  const bush = (seed) => ao(merge(blob([[0, 0.55, 0, 0.95], [0.8, 0.4, 0.2, 0.65], [-0.75, 0.42, -0.1, 0.7], [0.1, 0.45, 0.7, 0.6]], '#23683a', '#38944a', '#7cc95a')
    .concat(Array.from({ length: far ? 0 : 8 }, (_, k) => part(new THREE.OctahedronGeometry(0.1), ['#ff6f91', '#ffd166', '#ffffff'][(k + seed) % 3], Math.cos(k * 2.4) * 0.8, 0.75 + h1(k) * 0.45, Math.sin(k * 2.4) * 0.65)))), 1.1, 0.5);
  function tree(seed) {
    const ps = [part(Cy(0.16, 0.26, 2.4, 7), '#7a5233', 0, 1.2, 0)];
    return ao(merge(ps.concat(blob([[0, 3.5, 0, 1.6], [1.0, 3.0, 0.3, 1.1], [-1.0, 3.1, -0.2, 1.15], [0.1, 3.0, 1.0, 1.0], [0, 4.5, 0, 1.05]], '#1f6b3b', '#379449', '#86cf5e'))), 3, 0.6);
  }
  // 草丛：几片弯弯的叶子
  function grass(n, H, c1, c2) {
    const v = [], col = [];
    for (let k = 0; k < n; k++) {
      const a = k * 2.399, r = 0.05 + h1(k) * 0.16, x = Math.cos(a) * r, z = Math.sin(a) * r, h = H * (0.65 + h1(k + 9) * 0.5), lean = 0.22 + h1(k + 3) * 0.25, w = 0.055;
      const px = -Math.sin(a) * w, pz = Math.cos(a) * w, mx = x + Math.cos(a) * lean * 0.4, mz = z + Math.sin(a) * lean * 0.4, ex = x + Math.cos(a) * lean, ez = z + Math.sin(a) * lean;
      v.push([x - px, 0, z - pz], [x + px, 0, z + pz], [mx + px * 0.7, h * 0.6, mz + pz * 0.7]); col.push(c1, c1, c2);
      v.push([x - px, 0, z - pz], [mx + px * 0.7, h * 0.6, mz + pz * 0.7], [mx - px * 0.7, h * 0.6, mz - pz * 0.7]); col.push(c1, c2, c2);
      v.push([mx - px * 0.7, h * 0.6, mz - pz * 0.7], [mx + px * 0.7, h * 0.6, mz + pz * 0.7], [ex, h, ez]); col.push(c2, c2, c2);
    }
    const g = tris(v, col, 2); g.userData.keep = true; return g;
  }

  // ---------------------------------------------------------------- 房子（四种，前后左右都有门窗）
  const HOUSES = [
    { wall: '#fdf3e1', roof: '#e2673f', trim: '#2f8f9d', w: 6.4, d: 6.2, f: 2 },
    { wall: '#ffd9c2', roof: '#c8553d', trim: '#ffffff', w: 5.6, d: 7, f: 1 },
    { wall: '#cfeae6', roof: '#e07a3f', trim: '#f4f1de', w: 6, d: 5.6, f: 2 },
    { wall: '#ffe9a8', roof: '#3d7ea6', trim: '#ffffff', w: 5.8, d: 6.4, f: 1 }
  ];
  function house(k, glow) {
    const { wall, roof, trim, w, d, f } = HOUSES[k % 4], ps = [], H = 0.4 + f * 2.8;
    ps.push(part(Bx(w + 0.3, 0.5, d + 0.3), '#a79f94', 0, 0.25, 0));
    ps.push(part(Bx(w, H, d), wall, 0, H / 2 + 0.2, 0));
    ps.push(part(Bx(w + 0.14, 0.16, d + 0.14), trim, 0, 3.1, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ps.push(part(Bx(0.26, H, 0.26), trim, sx * w / 2, H / 2 + 0.2, sz * d / 2));
    // 屋顶：山墙 + 两片一排排瓦的斜面，挑出屋檐
    const y = H + 0.2, rh = w * 0.36, sl = Math.hypot(w / 2 + 0.55, rh * (w / 2 + 0.55) / (w / 2)), an = Math.atan2(rh, w / 2);
    ps.push(prism(w, rh, d, wall, 0, y, 0));
    const RN = far ? 2 : 6;
    for (const s of [-1, 1]) for (let r = 0; r < RN; r++) {
      const t = (r + 0.5) / RN, cx = s * (w / 2 + 0.55) * t, cy = y + rh + 0.12 - Math.tan(an) * (w / 2 + 0.55) * t;
      ps.push(part(Bx(sl / RN + 0.06, 0.16, d + 1), shadeHex(roof, r % 2 ? 0.1 : -0.06), cx, cy, 0, 0, 0, -s * (an - 0.05)));
    }
    ps.push(part(Bx(0.34, 0.2, d + 1.05), shadeHex(roof, -0.2), 0, y + rh + 0.2, 0));
    ps.push(part(Bx(0.7, 1.6, 0.7), '#b9694c', w * 0.24, y + rh * 0.9, d * 0.2), part(Bx(0.9, 0.18, 0.9), '#8f4c36', w * 0.24, y + rh * 0.9 + 0.85, d * 0.2));
    const win = (x, yy, z, ry) => {
      const c = Math.cos(ry), s = Math.sin(ry), P = (lx, ly, lz, bw, bh, bd, col, list) => list.push(part(Bx(bw, bh, bd), col, x + c * lx + s * lz, yy + ly, z - s * lx + c * lz, 0, ry, 0));
      if (!far) P(0, 0, 0.03, 1.24, 1.44, 0.1, trim, ps); P(0, 0, 0.07, 0.98, 1.18, 0.08, '#ffffff', glow);
      if (far) { P(0, 0, 0.02, 2.1, 1.3, 0.08, shadeHex(roof, -0.1), ps); return; }
      P(0, 0, 0.12, 0.07, 1.18, 0.06, trim, ps); P(0, 0.1, 0.12, 0.98, 0.07, 0.06, trim, ps);
      for (const q of [-1, 1]) P(q * 0.86, 0, 0.08, 0.44, 1.3, 0.09, shadeHex(roof, -0.1), ps);
      P(0, -0.82, 0.2, 1.3, 0.22, 0.34, '#9a6b43', ps);
      for (let q = 0; q < 4; q++) ps.push(part(new THREE.OctahedronGeometry(0.17), ['#ff5d8f', '#4caf50', '#ffd166'][q % 3], x + c * (q * 0.32 - 0.48) + s * 0.24, yy - 0.64, z - s * (q * 0.32 - 0.48) + c * 0.24));
    };
    for (const s of [-1, 1]) {
      const ry = s > 0 ? 0 : Math.PI;
      ps.push(part(Bx(1.36, 2.4, 0.14), trim, 0, 1.6, s * d / 2), part(Bx(1.08, 2.15, 0.16), shadeHex(roof, -0.25), 0, 1.5, s * (d / 2 + 0.03)), part(new THREE.OctahedronGeometry(0.08), '#ffd166', 0.36, 1.45, s * (d / 2 + 0.14)));
      ps.push(part(Bx(1.8, 0.2, 0.9), '#c9c2b6', 0, 0.35, s * (d / 2 + 0.5)));
      if (!far) for (let q = 0; q < 6; q++) ps.push(part(Bx(0.36, 0.08, 1.25), q % 2 ? '#ffffff' : roof, -0.9 + q * 0.36, 2.98, s * (d / 2 + 0.6), s * 0.32, 0, 0));
      for (const x of [-w * 0.32, w * 0.32]) { win(x, 1.95, s * d / 2, ry); if (f > 1) win(x, 4.7, s * d / 2, ry); }
      if (f > 1) win(0, 4.7, s * d / 2, ry);
      for (const z of [-d * 0.24, d * 0.24]) { win(s * w / 2, 1.95, z, s * Math.PI / 2); if (f > 1) win(s * w / 2, 4.7, z, s * Math.PI / 2); }
    }
    return ao(merge(ps), 2.4, 0.72);
  }

  // ---------------------------------------------------------------- 其他路边物件
  function rock(seed) {
    const mk = (r, s) => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (h1(Math.round(x * 50) + Math.round(y * 70) * 3 + Math.round(z * 90) * 7 + s) - 0.5) * 0.42; p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
    const col = (x, y) => (y > 0.45 ? '#c3beb2' : y > -0.1 ? '#9b978f' : '#6f6e6c');
    return ao(merge([part(mk(1, seed), col, 0, 0.6, 0, 0, seed, 0, 1.7, 1.15, 1.3), part(mk(1, seed + 5), col, 1.5, 0.3, 0.5, 0, 1, 0, 0.8, 0.6, 0.7), part(mk(1, seed + 9), col, -1.3, 0.25, -0.5, 0, 2, 0, 0.6, 0.5, 0.6)]), 1.2, 0.55);
  }
  const wood = ['#b98350', '#a87343', '#c69160'];
  const PROPS = {
    palm: () => palm(1), palm1: () => palm(4), palm2: () => palm(9),
    pine: () => pine(1), pine1: () => pine(6), tree: () => tree(1), bush: () => bush(0), bush1: () => bush(1),
    rock: () => rock(2), rock1: () => rock(7),
    umbrella: () => {
      const ps = [part(Cy(0.05, 0.05, 2.7, 6), '#ffffff', 0, 1.35, 0)], v = [], col = [];
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, b = (k + 1) / 12 * 6.283, c = k % 2 ? '#ffffff' : '#ff5a5f', R = 1.8, m = (a + b) / 2; v.push([0, 3.15, 0], [Math.cos(b) * R, 2.45, Math.sin(b) * R], [Math.cos(a) * R, 2.45, Math.sin(a) * R]); v.push([Math.cos(a) * R, 2.45, Math.sin(a) * R], [Math.cos(b) * R, 2.45, Math.sin(b) * R], [Math.cos(m) * R, 2.22, Math.sin(m) * R]); col.push(c, c, c, c, c, c); }
      ps.push(tris(v, col, 0.6), part(Sp(0.09, 6, 5), '#ffd166', 0, 3.2, 0));
      for (const s of [-1, 1]) { ps.push(part(Bx(0.75, 0.1, 1.7), s > 0 ? '#4cc9f0' : '#ffd166', s * 1.1, 0.42, 0.2), part(Bx(0.75, 0.1, 0.8), s > 0 ? '#4cc9f0' : '#ffd166', s * 1.1, 0.68, -0.92, 0.75, 0, 0)); for (const z of [-0.5, 0.9]) ps.push(part(Bx(0.65, 0.42, 0.07), '#ffffff', s * 1.1, 0.21, z)); }
      ps.push(part(Sp(0.3, 12, 8), (x, y, z) => (Math.floor((Math.atan2(z, x) + 3.15) * 0.96) % 2 ? '#ffffff' : '#ff5a5f'), 0.2, 0.3, 1.5));
      return ao(merge(ps), 0.7, 0.75);
    },
    board: () => ao(merge([-1, 0, 1].map((k) => part(Sp(1, 14, 10), (x) => (Math.abs(x) < 0.14 ? '#ffffff' : ['#ff5d8f', '#4cc9f0', '#ffb703'][k + 1]), k * 0.75, 1.2, k * 0.1, 0, k * 0.2, k * -0.06, 0.32, 1.25, 0.07)).concat([part(Bx(2.6, 0.14, 0.14), wood[0], 0, 0.9, -0.14), part(Bx(0.14, 1.1, 0.14), wood[1], -1.2, 0.5, -0.14), part(Bx(0.14, 1.1, 0.14), wood[1], 1.2, 0.5, -0.14)])), 0.8, 0.7),
    buoy: () => merge([part(Cy(0.07, 0.09, 2, 6), '#ffffff', 0, 1, 0), part(new THREE.TorusGeometry(0.45, 0.14, 6, 16), (x, y) => (Math.floor((Math.atan2(y, x) + 3.15) / 0.785) % 2 ? '#ffffff' : '#ff4d4d'), 0, 1.6, 0.1)]),
    stall: () => {
      const ps = [part(Bx(4.2, 1, 1.4), '#ffffff', 0, 0.55, 0), part(Bx(4.5, 0.14, 1.7), wood[2], 0, 1.12, 0)];
      for (let k = 0; k < 7; k++) ps.push(part(Bx(0.56, 0.96, 0.06), k % 2 ? '#36b5c0' : '#ffffff', -1.8 + k * 0.6, 0.55, 0.73), part(Bx(0.56, 0.96, 0.06), k % 2 ? '#36b5c0' : '#ffffff', -1.8 + k * 0.6, 0.55, -0.73));
      for (const sx of [-2.05, 2.05]) for (const sz of [-0.7, 0.7]) ps.push(part(Cy(0.07, 0.07, 3.1, 6), wood[1], sx, 1.55, sz));
      for (let k = 0; k < 10; k++) { const c = k % 2 ? '#ffffff' : '#ff5a5f', x = -2.16 + k * 0.48; ps.push(part(Bx(0.48, 0.1, 1.5), c, x, 3.18, 0.62, 0.35, 0, 0), part(Bx(0.48, 0.1, 1.5), c, x, 3.18, -0.62, -0.35, 0, 0), part(Cy(0.24, 0.24, 0.08, 10), c, x, 2.84, 1.34, Math.PI / 2, 0, 0), part(Cy(0.24, 0.24, 0.08, 10), c, x, 2.84, -1.34, Math.PI / 2, 0, 0)); }
      for (let k = 0; k < 12; k++) ps.push(part(Sp(0.17, 7, 5), ['#ff9f1c', '#e63946', '#7bc950', '#ffd166'][k % 4], -1.8 + (k % 6) * 0.7, 1.3, k < 6 ? -0.3 : 0.3));
      return ao(merge(ps), 1, 0.7);
    },
    crate: () => { const b = (x, y, z, r, c) => [part(Bx(1, 1, 1), c, x, y, z, 0, r, 0), part(Bx(1.06, 0.14, 1.06), shadeHex(c, -0.25), x, y + 0.45, z, 0, r, 0), part(Bx(1.06, 0.14, 1.06), shadeHex(c, -0.25), x, y - 0.45, z, 0, r, 0)]; return ao(merge([...b(-0.6, 0.52, 0, 0.1, wood[0]), ...b(0.6, 0.52, 0.15, -0.15, wood[1]), ...b(0, 1.55, 0.05, 0.35, wood[2]), part(Cy(0.42, 0.42, 1.1, 10), '#3a86a8', 1.6, 0.55, -0.5)]), 1, 0.6); },
    boat: () => {
      const hull = new THREE.BoxGeometry(6.4, 1.3, 2.3, 8, 2, 2), p = hull.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = Math.abs(x) / 3.2, n = 1 - Math.pow(t, 2.4) * (x > 0 ? 0.95 : 0.35); p.setZ(i, p.getZ(i) * n * (y < 0 ? 0.62 : 1)); p.setY(i, y + (y > 0 ? t * t * 0.45 : 0)); }
      hull.computeVertexNormals();
      return merge([part(hull, (x, y) => (y > 0.25 ? '#ffffff' : y > -0.2 ? '#e8505b' : '#1f4e79'), 0, 0.55, 0), part(Bx(1.9, 1.2, 1.4), '#fff8ea', -1.1, 1.75, 0), part(Bx(2.2, 0.14, 1.7), '#2f8f9d', -1.1, 2.4, 0), part(Bx(0.06, 0.5, 1.0), '#7fd3f0', -0.13, 1.9, 0),
        part(Cy(0.06, 0.08, 6, 6), '#8a6340', 0.9, 4, 0), tris([[0.95, 6.8, 0], [0.95, 1.6, 0], [3.0, 1.7, 0.2], [0.85, 6.4, 0], [-0.9, 2.9, -0.2], [0.85, 2.7, 0]], ['#fffdf5', '#fff3dc', '#ffe3bd'], 0.2)]);
    },
    container: () => { const ps = []; const box = (x, y, z, r) => { for (let k = 0; k < 20; k++) ps.push(part(Bx(0.31, 2.5, 2.4 - (k % 2) * 0.14), k % 2 ? '#c9ccd2' : '#ffffff', x + Math.cos(r) * (-2.95 + k * 0.31), y, z - Math.sin(r) * (-2.95 + k * 0.31), 0, r, 0)); for (const s of [-1, 1]) ps.push(part(Bx(6.3, 0.16, 2.5), '#aeb3bb', x, y + s * 1.25, z, 0, r, 0)); }; box(0, 1.35, 0, 0); box(0.3, 3.95, 0.1, 0.1); return ao(merge(ps), 2, 0.6); },
    crane: () => {
      const y1 = '#f6b73c', ps = [];
      for (const sx of [-3, 3]) { for (const sz of [-1.4, 1.4]) ps.push(part(Bx(0.5, 22, 0.5), y1, sx, 11, sz)); for (let k = 0; k < 6; k++) ps.push(part(Bx(0.22, 4.4, 0.22), shadeHex(y1, -0.12), sx, 2.4 + k * 3.5, 0, (k % 2 ? 1 : -1) * 0.68, 0, 0)); }
      ps.push(part(Bx(7, 0.9, 3.4), y1, 0, 14, 0), part(Bx(1.1, 1.1, 26), y1, 0, 22.4, -6), part(Bx(3, 2.6, 3), '#e8505b', 0, 23.4, 4), part(Bx(2.6, 0.9, 0.1), '#9adcf2', 0, 23.6, 5.52), part(Cy(0.05, 0.05, 9, 4), '#333a44', 0, 18, -16), part(Bx(2.4, 1.2, 1.4), '#36b5c0', 0, 13, -16));
      return ao(merge(ps), 4, 0.7);
    },
    warnR: () => warn(1), warnL: () => warn(-1),
    lamp: (glow) => { glow.push(part(Bx(0.62, 0.08, 0.3), '#ffffff', -1.3, 5.86, 0)); return ao(merge([part(Cy(0.09, 0.15, 6, 8), '#46505f', 0, 3, 0), part(Cy(0.24, 0.3, 0.5, 8), '#5a6575', 0, 0.25, 0), part(Bx(1.3, 0.11, 0.11), '#46505f', -0.62, 5.98, 0, 0, 0, 0.05), part(Bx(0.8, 0.16, 0.42), '#2f3743', -1.3, 5.98, 0)]), 1.5, 0.7); },
    lighthouse: (glow) => { glow.push(part(Cy(0.95, 0.95, 1.4, 14), '#ffffff', 0, 15.1, 0)); return ao(merge([0, 1, 2, 3, 4, 5].map((k) => part(Cy(1.85 - (k + 1) * 0.11, 1.85 - k * 0.11, 2.35, 18), k % 2 ? '#ffffff' : '#e8505b', 0, 1.2 + k * 2.35, 0)).concat([part(Cy(1.8, 1.6, 0.3, 18), '#38424f', 0, 14.3, 0), part(Co(1.35, 1.3, 16), '#e8505b', 0, 16.4, 0), part(Sp(0.18, 8, 6), '#ffd166', 0, 17.15, 0), part(Cy(3, 3.6, 0.9, 14), '#a79f94', 0, 0.2, 0)])), 3, 0.75); },
    pillar: (glow) => { glow.push(part(Sp(0.4, 8, 6), '#ff5a5a', 0, 35.6, 0)); return merge([part(Bx(1.6, 34, 1.6), '#e8edf2', 0, 17, 0), part(Bx(1.2, 34, 1.8), '#cfd7df', 0, 17, 0), part(Bx(2.2, 1.5, 2.2), '#e8505b', 0, 34.5, 0), part(Bx(2.1, 3, 2.1), '#c3ccd6', 0, 1, 0)]); },
    post: () => merge([part(Cy(0.07, 0.09, 0.9, 6), '#ffffff', 0, 0.45, 0), part(Cy(0.095, 0.095, 0.2, 6), '#f2545b', 0, 0.72, 0)]),
    // 看热闹的海鸟：举着小旗，会跳
    fan: () => merge([part(Sp(1, 8, 6), '#ffffff', 0, 0.62, 0, 0, 0, 0, 0.36, 0.5, 0.36), part(Sp(1, 8, 5), '#ffffff', 0, 1.22, 0.02, 0, 0, 0, 0.24, 0.24, 0.24), part(Co(0.09, 0.34, 6), '#ff9f1c', 0, 1.2, 0.36, Math.PI / 2, 0, 0), part(new THREE.OctahedronGeometry(0.05), '#1b1d24', 0.12, 1.28, 0.19), part(new THREE.OctahedronGeometry(0.05), '#1b1d24', -0.12, 1.28, 0.19), part(Cy(0.03, 0.03, 0.3, 4), '#ff9f1c', 0.12, 0.1, 0), part(Cy(0.03, 0.03, 0.3, 4), '#ff9f1c', -0.12, 0.1, 0), part(Sp(1, 5, 4), '#d9dee6', 0.44, 0.92, 0, 0, 0, -0.8, 0.1, 0.36, 0.2), part(Sp(1, 5, 4), '#d9dee6', -0.44, 0.92, 0, 0, 0, 0.8, 0.1, 0.36, 0.2), part(Cy(0.02, 0.02, 1.1, 4), '#8a6340', 0.68, 1.6, 0), tris([[0.69, 2.12, 0], [0.69, 1.68, 0], [1.3, 1.9, 0]], ['#ff5a5f'], 0.5)])
  };
  function warn(d) {
    const ps = [part(Cy(0.07, 0.07, 1.5, 6), '#5a6575', -0.7, 0.75, 0), part(Cy(0.07, 0.07, 1.5, 6), '#5a6575', 0.7, 0.75, 0), part(Bx(2.3, 1.15, 0.12), '#ffd60a', 0, 1.75, 0), part(Bx(2.42, 1.27, 0.08), '#1d2129', 0, 1.75, 0)];
    for (const ox of [-0.65, 0.05]) for (const s of [-1, 1]) ps.push(part(Bx(0.66, 0.17, 0.06), '#1d2129', (ox + 0.28) * d, 1.75 + s * 0.2, 0.08, 0, 0, -s * 0.75 * d));
    return merge(ps);
  }
  const VARIANTS = { palm: ['palm', 'palm1', 'palm2'], pine: ['pine', 'pine1'], bush: ['bush', 'bush1'], rock: ['rock', 'rock1'], house: ['house0', 'house1', 'house2', 'house3'] };
  const LEAFY = /^(palm|pine|bush|tree|tuft|dune|flower)/;
  const cache = {};
  function prop(type) {
    if (cache[type]) return cache[type];
    const mk = (f) => { far = f; const glow = [], g = type.startsWith('house') ? house(+type[5], glow) : (PROPS[type] || PROPS.crate)(glow); far = false; return [g, glow.length ? merge(glow) : null]; };
    const [geo, glow] = mk(false), lod = /^(house|palm|tree|bush)/.test(type) ? mk(true) : [geo, glow];
    return (cache[type] = { geo, glow, lod: lod[0], glowLod: lod[1], leafy: LEAFY.test(type) });
  }

  // ---------------------------------------------------------------- 材质
  const rim = (m, k) => {   // 边缘亮光：把角色从背景里「提」出来
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimK = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);\n outgoingLight += vec3(1.0, 0.97, 0.9) * rimK * ${k.toFixed(2)} * (0.35 + max(0.0, normal.y));\n#include <opaque_fragment>`); };
    return m;
  };
  const sway = (m, hop) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = U.time; s.uniforms.uWind = U.wind;
      s.vertexShader = 'uniform float uTime; uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float wph = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;
          ${hop ? 'transformed.y += abs(sin(uTime * 5.0 + wph * 9.0)) * 0.38;' : 'float wk = position.y * position.y * 0.0042 + position.y * 0.02; transformed.x += (sin(uTime * 1.7 + wph) + 0.4 * sin(uTime * 4.3 + wph * 3.0 + position.z)) * wk * uWind; transformed.z += cos(uTime * 1.3 + wph) * wk * 0.6 * uWind;'}
        #endif`);
    };
    return m;
  };
  let M = null;
  const mats = () => M || (M = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    leaf: sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), false),
    fan: sway(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), true),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true })
  });

  // ---------------------------------------------------------------- 天空：画一次、烤进立方体贴图，之后每帧零成本
  const NOISE = `
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= 0.5; } return s; }`;
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, cloudC: { value: new THREE.Color() }, shadeC: { value: new THREE.Color() }, cover: { value: 0.5 }, night: { value: 0 }, sunK: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform vec3 top, hor, low, sunC, sunD, cloudC, shadeC; uniform float cover, night, sunK; ${NOISE}
      void main(){
        vec3 d = normalize(vD); float y = d.y;
        float s = max(dot(d, sunD), 0.0);
        vec3 c = mix(hor, top, pow(clamp(y, 0.0, 1.0), 0.62));
        c = mix(c, low, smoothstep(0.02, -0.12, y));
        float toSun = max(dot(normalize(vec3(d.x, 0.001, d.z)), normalize(vec3(sunD.x, 0.001, sunD.z))), 0.0);
        c += sunC * pow(toSun, 5.0) * exp(-max(y, 0.0) * 5.0) * 0.22 * sunK;
        c += sunC * (pow(s, 8.0) * 0.10 + pow(s, 90.0) * 0.35) * sunK;
        if (night > 0.5 && y > 0.0) { vec2 q = d.xz / (y + 0.35) * 90.0; float st = h21(floor(q)); vec2 f = fract(q) - 0.5; c += vec3(0.9, 0.95, 1.0) * step(0.965, st) * smoothstep(0.22, 0.0, length(f)) * (0.35 + fract(st * 91.0)) * smoothstep(0.0, 0.25, y); }
        c += sunC * smoothstep(0.99925, 0.99955, s) * 3.0 * sunK;
        if (y > 0.015) {
          vec2 p = d.xz / (y + 0.16) * 1.15;
          float n = fbm(p + 3.7), th = 1.0 - cover;
          float den = smoothstep(th, th + 0.17, n);
          float lit = clamp((n - fbm(p + 3.7 + sunD.xz * 0.16)) * 3.2 + 0.62, 0.0, 1.0);
          vec3 cc = mix(shadeC, cloudC, lit) + sunC * pow(s, 12.0) * 0.25 * sunK;
          c = mix(c, cc, den * smoothstep(0.015, 0.14, y) * 0.96);
        }
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  let skyRT = null, skyCam = null; const skyScene = new THREE.Scene();
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMat));
  function bakeSky(renderer, T, sunDir) {
    const u = skyMat.uniforms, dim = T.rain ? 0.55 : 1;
    u.top.value.set(T.sky[0]); u.hor.value.set(T.sky[1]); u.low.value.set(T.fog); u.sunC.value.set(T.moon ? '#cfdcff' : T.sunColor); u.sunD.value.copy(sunDir);
    u.cloudC.value.set(T.cloudLit || '#ffffff').multiplyScalar(dim); u.shadeC.value.set(T.cloudShade || '#a9c4e4');
    u.cover.value = T.cover ?? 0.46; u.night.value = T.night && !T.rain ? 1 : 0; u.sunK.value = T.rain ? 0 : T.night ? 0.5 : 1;
    if (!skyRT) { skyRT = new THREE.WebGLCubeRenderTarget(LOW ? 768 : 1280, { type: THREE.HalfFloatType, generateMipmaps: false }); skyCam = new THREE.CubeCamera(0.1, 50, skyRT); }
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    skyCam.update(renderer, skyScene); renderer.toneMapping = tm;
    return skyRT.texture;
  }

  // ---------------------------------------------------------------- 海：两层波纹法线 + 菲涅尔反射天空 + 太阳碎光 + 浪尖白沫
  function makeWater(normalTex) {
    const m = new THREE.ShaderMaterial({
      uniforms: { nT: { value: normalTex }, t: U.time, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, skyH: { value: new THREE.Color() }, skyT: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3() }, fogC: { value: new THREE.Color() }, fogN: { value: 100 }, fogF: { value: 700 }, sunK: { value: 1 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW; uniform sampler2D nT; uniform float t, fogN, fogF, sunK; uniform vec3 deep, shal, skyH, skyT, sunC, sunD, fogC;
        void main(){
          vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
          vec3 a = texture2D(nT, vW.xz * 0.045 + vec2(t * 0.012, t * 0.02)).xyz * 2.0 - 1.0;
          vec3 b = texture2D(nT, vW.xz * 0.013 - vec2(t * 0.009, t * 0.004)).xyz * 2.0 - 1.0;
          float k = 0.30 / (1.0 + dist * 0.012);
          vec3 N = normalize(vec3((a.x + b.x) * k, 1.0, (a.y + b.y) * k));
          float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0);
          vec3 R = reflect(-V, N);
          vec3 c = mix(deep, shal, clamp(0.32 + (a.x + b.y) * 0.26, 0.0, 1.0));
          c = mix(c, mix(skyH, skyT, clamp(R.y * 1.6, 0.0, 1.0)), clamp(fr * 0.85 + 0.06, 0.0, 0.8));
          float g = max(dot(normalize(R), sunD), 0.0);
          c += sunC * (pow(g, 260.0) * 2.4 + pow(g, 24.0) * 0.10) * sunK;
          float crest = smoothstep(0.62, 0.86, a.x * 0.6 + b.x * 0.7) * smoothstep(420.0, 40.0, dist);
          c = mix(c, vec3(0.95, 0.99, 1.0), crest * 0.35);
          c = mix(c, fogC, smoothstep(fogN, fogF, dist) * 0.92);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    return m;
  }
  // 岸边：浅滩的青绿色过渡 + 一道道推上沙滩的泡沫。uv.x：0 = 岸线内侧，1 = 深水
  const shoreMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: { t: U.time, shal: { value: new THREE.Color('#5fe0d8') }, foam: { value: new THREE.Color('#ffffff') }, fogC: { value: new THREE.Color() }, fogN: { value: 100 }, fogF: { value: 700 } },
    vertexShader: 'varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 vU; varying float vD; uniform float t, fogN, fogF; uniform vec3 shal, foam, fogC; ${NOISE}
      void main(){
        float w = vn(vec2(vU.y * 1.3, t * 0.25)) * 0.16 + vn(vec2(vU.y * 5.0, t * 0.5)) * 0.05;
        float f = 0.0;
        for (int i = 0; i < 3; i++) { float ph = fract(t * 0.075 + float(i) / 3.0); float x = mix(0.78, 0.08, ph) + w - 0.1; f += smoothstep(0.045, 0.0, abs(vU.x - x)) * sin(ph * 3.1416); }
        float edge = smoothstep(0.16, 0.05, abs(vU.x - 0.10 - w * 0.6));
        float lace = vn(vec2(vU.x * 26.0, vU.y * 9.0 + t * 0.3));
        f = clamp(f * (0.55 + lace * 0.7) + edge * (0.35 + lace * 0.6), 0.0, 1.0);
        float body = smoothstep(0.03, 0.16, vU.x) * smoothstep(1.0, 0.25, vU.x) * 0.62;
        vec3 c = mix(shal, foam, f); float a = max(body, f * 0.95);
        c = mix(c, fogC, smoothstep(fogN, fogF, vD)); gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });

  // ---------------------------------------------------------------- 远处的岛：有沙滩、树林和岩顶的小山
  const ISLES = {};
  function island(k, T) {
    const key = k + T.en; if (ISLES[key]) return ISLES[key];
    const R = 9, S = 26, v = [], col = [], base = new THREE.Color(T.island), C = (r, s) => {
      const t = r / R, a = s / S * 6.2832, n = 0.72 + 0.34 * Math.sin(a * 2 + k * 2.1) * Math.cos(a * 3 - k) + 0.16 * Math.sin(a * 7 + k);
      const hgt = t >= 1 ? -0.05 : Math.pow(1 - t, 1.25) * (0.72 + 0.4 * h1((s % S) * 3.1 + r * 7.7 + k)) + (1 - t) * 0.12;
      return [Math.cos(a) * t * (0.75 + 0.32 * n), r === 0 ? 1.02 : hgt, Math.sin(a) * t * (0.75 + 0.32 * n)];
    };
    const shade = (y) => { const c = base.clone(); if (y < 0.07) return T.night ? c.multiplyScalar(1.3).getStyle() : '#efdcab'; if (y > 0.72) return c.lerp(new THREE.Color(T.rockC[0]), 0.65).getStyle(); return c.multiplyScalar(0.82 + y * 0.6 + (h1(y * 991) - 0.5) * 0.16).getStyle(); };
    for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) {
      const a = C(r, s), b = C(r, s + 1), c = C(r + 1, s), d = C(r + 1, s + 1);
      const q = shade((a[1] + c[1] + d[1]) / 3), w = shade((a[1] + b[1] + d[1]) / 3);
      v.push(a, d, c); col.push(q, q, q);
      if (r) { v.push(a, b, d); col.push(w, w, w); }
    }
    const g = tris(v, col); return (ISLES[key] = g);
  }

  return { U, ao, tris, prop, mats, rim, grass, VARIANTS, bakeSky, makeWater, shoreMat, island, h1, warn, blob, prism };
}
