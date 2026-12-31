'use strict';
// ===== 四季同田 · 基础工具 =====
const G = window.G = {};
G.TILE = 32;
G.MAP_W = 200;
G.MAP_H = 150;
G.CHUNK = 16;

G.rng = function (seed) {
  let a = seed >>> 0;
  const f = function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = (lo, hi) => lo + Math.floor(f() * (hi - lo + 1));
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.chance = p => f() < p;
  return f;
};
G.hash = function (x, y, s) {
  let h = (x * 374761393 + y * 668265263 + (s || 0) * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

// 快速值噪声（查表 + 平滑插值）
G.makeNoise = function (seed) {
  const N = 256, tab = new Float32Array(N * N);
  const r = G.rng(seed);
  for (let i = 0; i < N * N; i++) tab[i] = r();
  const sm = t => t * t * (3 - 2 * t);
  const n = function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const x0 = xi & 255, y0 = yi & 255, x1 = (x0 + 1) & 255, y1 = (y0 + 1) & 255;
    const a = tab[y0 * N + x0], b = tab[y0 * N + x1], c = tab[y1 * N + x0], d = tab[y1 * N + x1];
    const u = sm(xf), v = sm(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  n.fbm = function (x, y, oct) {
    let s = 0, amp = 0.5, f = 1, tot = 0;
    for (let i = 0; i < (oct || 4); i++) { s += amp * n(x * f, y * f); tot += amp; amp *= 0.5; f *= 2.03; }
    return s / tot;
  };
  return n;
};

G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.lerp = (a, b, t) => a + (b - a) * t;
G.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
G.idx = (x, y) => y * G.MAP_W + x;
G.inMap = (x, y) => x >= 0 && y >= 0 && x < G.MAP_W && y < G.MAP_H;

G.hex = function (h) {
  const v = parseInt(h.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
G.rgb = (c, a) => a === undefined ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')' : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')';
G.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
G.shade = (c, f) => f >= 0 ? G.mix(c, [255, 252, 244], f) : G.mix(c, [40, 30, 24], -f);
G.toHex = c => '#' + c.map(v => Math.round(G.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
G.col = (h, f, a) => G.rgb(f ? G.shade(G.hex(h), f) : G.hex(h), a);

G.ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
G.FONT = '"Kaiti SC","STKaiti","KaiTi","LXGW WenKai","Songti SC",serif';
G.font = (px, bold) => (bold ? 'bold ' : '') + Math.round(px) + 'px ' + G.FONT;

// 圆角矩形路径
G.rr = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
G.canvas = function (w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
};