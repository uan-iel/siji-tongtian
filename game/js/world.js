'use strict';
// ===== 四季同田 · 世界：地图生成、数据、地面渲染 =====
const T = G.T = { GRASS: 0, FOREST: 1, DIRT: 2, SAND: 3, MUD: 4, SHALLOW: 5, DEEP: 6, STONE: 7, PLAZA: 8 };
const WB = G.WB = { NONE: 0, RIVER: 1, LAKE: 2, SEA: 3, POND: 4, STREAM: 5 };

G.World = {
  create(seed) {
    const W = G.MAP_W, H = G.MAP_H, N = W * H;
    const w = {
      seed, terr: new Uint8Array(N), wb: new Uint8Array(N), occ: new Int32Array(N),
      objs: new Map(), flat: new Map(), soil: new Map(), crops: new Map(), drops: [], nextId: 1, decor: new Map(),
      region: new Uint8Array(N), // 1 农场 2 村庄 3 湖心岛
      frozen: false, snow: 0, chunkVer: 1, places: {}
    };
    G.W = w;
    this.generate(w);
    return w;
  },

  generate(w) {
    const W = G.MAP_W, H = G.MAP_H;
    const n1 = G.makeNoise(w.seed), n2 = G.makeNoise(w.seed + 11), n3 = G.makeNoise(w.seed + 23);
    const r = G.rng(w.seed + 99);
    const terr = w.terr, wb = w.wb;
    const coastY = x => 133 + 6 * (n3.fbm(x * 0.03, 3.1, 3) - 0.5) * 2 + 2.5 * Math.sin(x * 0.06);
    const riverX = y => 66 + 8 * Math.sin(y * 0.05 + 1) + 12 * (n3.fbm(y * 0.022, 7.3, 3) - 0.5) * 2;
    w.riverX = riverX; w.coastY = coastY;
    const set = (x, y, t) => { if (G.inMap(x, y)) terr[G.idx(x, y)] = t; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = G.idx(x, y);
      const f = n1.fbm(x * 0.045, y * 0.045, 4);
      let t = f > 0.53 ? T.FOREST : T.GRASS;
      const m = 1 - G.dist(x, y, 22, 14) / 58 + (n2.fbm(x * 0.06, y * 0.06, 3) - 0.5) * 0.55;
      if (m > 0.42) t = T.STONE;
      terr[i] = t;
    }
    const ell = (x, y, cx, cy, rx, ry, nz) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (nz ? (n2(x * 0.12, y * 0.12) - 0.5) * nz : 0);
    // 农场与村庄空地
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = G.idx(x, y);
      if (ell(x, y, 110, 78, 27, 21, 0.35) < 1) { terr[i] = T.GRASS; w.region[i] = 1; }
      if (ell(x, y, 34, 86, 21, 15, 0.3) < 1) { terr[i] = T.GRASS; w.region[i] = 2; }
      if (ell(x, y, 34, 86, 8.5, 5.5, 0) < 1) terr[i] = T.PLAZA;
      if (ell(x, y, 140, 112, 16, 9, 0.4) < 1 && terr[i] === T.FOREST) terr[i] = T.GRASS;
    }
    // 海岸
    for (let x = 0; x < W; x++) {
      const cy = coastY(x);
      for (let y = Math.floor(cy) - 5; y < H; y++) {
        if (y < 0) continue;
        const i = G.idx(x, y);
        const d = y - cy;
        if (d < -0.5) { if (terr[i] !== T.PLAZA) terr[i] = T.SAND; }
        else if (x > 100 && d < 3) terr[i] = T.MUD;
        else if (d < (x > 100 ? 6 : 3.5)) { terr[i] = T.SHALLOW; wb[i] = WB.SEA; }
        else { terr[i] = T.DEEP; wb[i] = WB.SEA; }
      }
    }
    // 河
    for (let y = 0; y < H; y++) {
      const cx = riverX(y);
      if (y > coastY(Math.round(cx)) + 1) break;
      const hw = y < 45 ? 1.25 : 1.7 + (y - 45) / 90 * 1.6;
      for (let x = Math.floor(cx - hw - 1); x <= Math.ceil(cx + hw + 1); x++) {
        if (!G.inMap(x, y)) continue;
        const d = Math.abs(x + 0.5 - cx), i = G.idx(x, y);
        if (d < hw) {
          terr[i] = (hw > 1.6 && d < hw - 1) ? T.DEEP : T.SHALLOW;
          wb[i] = y < 45 ? WB.STREAM : WB.RIVER;
        } else if (d < hw + 1 && terr[i] === T.STONE && y > 40) terr[i] = T.GRASS;
      }
    }
    // 湖与湖心岛
    for (let y = 0; y < 70; y++) for (let x = 110; x < W; x++) {
      const i = G.idx(x, y);
      const e = ell(x, y, 152, 34, 18, 12, 0.45);
      if (e < 1) {
        terr[i] = e > 0.62 ? T.SHALLOW : T.DEEP; wb[i] = WB.LAKE;
        if (ell(x, y, 157, 34, 3.4, 2.6, 0) < 1) { terr[i] = T.GRASS; wb[i] = 0; w.region[i] = 3; }
        else if (ell(x, y, 157, 34, 4.6, 3.6, 0) < 1) { terr[i] = T.SHALLOW; }
      } else if (e < 1.25 && terr[i] !== T.STONE) terr[i] = T.GRASS;
    }
    // 农场池塘
    for (let y = 84; y < 97; y++) for (let x = 120; x < 136; x++) {
      const e = ell(x, y, 128, 90, 3.6, 2.8, 0.2), i = G.idx(x, y);
      if (e < 1) { terr[i] = e > 0.5 ? T.SHALLOW : T.DEEP; wb[i] = WB.POND; }
    }
    // 道路
    const isWaterT = t => t === T.SHALLOW || t === T.DEEP;
    const bridges = [];
    const road = pts => {
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
        const steps = Math.ceil(G.dist(ax, ay, bx, by) * 2);
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const jx = (n1(ax * 0.3 + s * 0.05, 1.7) - 0.5) * 1.6, jy = (n1(ay * 0.3 + s * 0.05, 5.1) - 0.5) * 1.6;
          const x = Math.round(G.lerp(ax, bx, t) + jx), y = Math.round(G.lerp(ay, by, t) + jy);
          for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            const xx = x + dx, yy = y + dy;
            if (!G.inMap(xx, yy)) continue;
            const i = G.idx(xx, yy), tt = terr[i];
            if (isWaterT(tt)) { if (wb[i] === WB.RIVER || wb[i] === WB.STREAM) bridges.push(i); }
            else if (tt !== T.PLAZA && tt !== T.SAND && tt !== T.MUD) terr[i] = T.DIRT;
          }
        }
      }
    };
    const rx82 = riverX(84);
    road([[105, 67], [104, 80], [88, 83], [rx82 + 6, 84], [rx82 - 6, 84], [44, 86]]);
    road([[112, 63], [124, 54], [138, 50], [148, 49]]);
    road([[108, 82], [112, 100], [108, 118], [106, Math.floor(coastY(106)) - 2]]);
    road([[30, 82], [34, 70], [42, 52], [36, 34]]);
    road([[118, 80], [138, 80], [160, 86], [190, 92]]);
    road([[34, 92], [40, 110], [44, Math.floor(coastY(44)) - 2]]);
    for (const i of bridges) w.flat.set(i, 'bridge0');
    // 补全桥面（河道整宽）
    for (const i of bridges) {
      const y = Math.floor(i / W), x0 = i % W;
      for (let x = x0 - 3; x <= x0 + 3; x++) { const j = G.idx(x, y); if (isWaterT(terr[j]) && (wb[j] === WB.RIVER || wb[j] === WB.STREAM)) w.flat.set(j, 'bridge0'); }
    }
    // 建筑
    const B = this;
    w.places.house = B.addObj(w, 'building', 103, 62, 5, 4, { kind: 'house', door: [105, 66] }).id;
    B.addObj(w, 'bin', 109, 65, 2, 1, { items: [] });
    B.addObj(w, 'building', 26, 78, 6, 4, { kind: 'shop', door: [29, 82], npc: 'badger' });
    B.addObj(w, 'building', 40, 76, 5, 4, { kind: 'nhouse', roof: '#6E9C98', door: [42, 80], npc: 'deer' });
    B.addObj(w, 'building', 17, 88, 4, 3, { kind: 'nhouse', roof: '#C9A66B', door: [19, 91], npc: 'hedgehog' });
    B.addObj(w, 'building', 50, 96, 4, 3, { kind: 'nhouse', roof: '#3F5D8C', door: [52, 99], npc: 'otter' });
    B.addObj(w, 'board', 36, 83, 2, 1, {});
    w.places.shopDoor = [29, 83]; w.places.houseDoor = [105, 66];
    // 保留区
    const reserved = new Uint8Array(W * H);
    const reserve = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (G.inMap(x, y)) reserved[G.idx(x, y)] = 1; };
    reserve(99, 59, 113, 70); reserve(14, 74, 56, 102);
    // 湖心岛：一棵老柿子树
    B.addObj(w, 'tree', 157, 34, 1, 1, { kind: 'fruit', fruit: 'persimmon', stage: 3, hp: 10, age: 99 });
    // 自然物
    const free = (x, y, ww, hh) => {
      for (let yy = y; yy < y + hh; yy++) for (let xx = x; xx < x + ww; xx++) {
        if (!G.inMap(xx, yy)) return false;
        const i = G.idx(xx, yy), t = terr[i];
        if (reserved[i] || w.occ[i] || w.flat.has(i) || t === T.DIRT || t === T.PLAZA || isWaterT(t) || t === T.MUD) return false;
      }
      return true;
    };
    w.free = free;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = G.idx(x, y), t = terr[i], reg = w.region[i];
      if (!free(x, y, 1, 1)) continue;
      const rr = r();
      if (reg === 1) {
        if (G.dist(x, y, 105, 70) < 7) continue;
        if (rr < 0.13) B.addObj(w, 'weed', x, y, 1, 1, { v: r.int(0, 2) });
        else if (rr < 0.18) B.addObj(w, 'rock', x, y, 1, 1, { hp: 2, v: r.int(0, 3) });
        else if (rr < 0.20) B.addObj(w, 'stump', x, y, 1, 1, { hp: 3 });
        else if (rr < 0.215) B.addObj(w, 'tree', x, y, 1, 1, { kind: 'oak', stage: 2, hp: 3, age: 10 });
        continue;
      }
      if (reg === 2) { if (rr < 0.02 && G.dist(x, y, 34, 86) > 12) B.addObj(w, 'tree', x, y, 1, 1, { kind: 'oak', stage: 3, hp: 8, age: 99 }); continue; }
      if (reg === 3) continue;
      if (t === T.FOREST) {
        if (rr < 0.36) B.addObj(w, 'tree', x, y, 1, 1, { kind: (y < 55 || r() < 0.3) ? 'pine' : 'oak', stage: 3, hp: 8, age: 99 });
        else if (rr < 0.38) B.addObj(w, 'rock', x, y, 1, 1, { hp: 2, v: r.int(0, 3) });
        else if (rr < 0.40) B.addObj(w, 'bush', x, y, 1, 1, {});
        else if (rr < 0.406 && free(x, y, 2, 1)) B.addObj(w, 'log', x, y, 2, 1, { hp: 6 });
      } else if (t === T.STONE) {
        if (rr < 0.11) B.addObj(w, 'rock', x, y, 1, 1, { hp: 2, v: r.int(0, 3) });
        else if (rr < 0.13 && free(x, y, 2, 2)) B.addObj(w, 'boulder', x, y, 2, 2, { hp: 6 });
        else if (rr < 0.19) B.addObj(w, 'tree', x, y, 1, 1, { kind: 'pine', stage: 3, hp: 8, age: 99 });
      } else if (t === T.GRASS) {
        if (rr < 0.045) B.addObj(w, 'tree', x, y, 1, 1, { kind: r() < 0.75 ? 'oak' : 'pine', stage: 3, hp: 8, age: 99 });
        else if (rr < 0.055) B.addObj(w, 'rock', x, y, 1, 1, { hp: 2, v: r.int(0, 3) });
        else if (rr < 0.065) B.addObj(w, 'bush', x, y, 1, 1, {});
        else if (rr < 0.08) B.addObj(w, 'weed', x, y, 1, 1, { v: r.int(0, 2) });
      }
    }
    this.genDecor(w);
    // 农场里的大石头与大原木（需要两人合力）
    const farmBig = [['boulder', 2, 2], ['boulder', 2, 2], ['boulder', 2, 2], ['log', 2, 1], ['log', 2, 1]];
    for (const [k, ww, hh] of farmBig) {
      for (let tries = 0; tries < 200; tries++) {
        const x = r.int(88, 132), y = r.int(64, 96);
        if (G.dist(x, y, 105, 70) < 8) continue;
        let ok = true;
        for (let yy = y; yy < y + hh; yy++) for (let xx = x; xx < x + ww; xx++) {
          const i = G.idx(xx, yy);
          if (w.region[i] !== 1 || terr[i] === T.DIRT || isWaterT(terr[i])) ok = false;
          else if (w.occ[i]) { const o = w.objs.get(w.occ[i]); if (o && o.t !== 'weed') ok = false; }
        }
        if (!ok) continue;
        for (let yy = y; yy < y + hh; yy++) for (let xx = x; xx < x + ww; xx++) { const o = this.objAt(w, xx, yy); if (o) this.removeObj(w, o.id); }
        B.addObj(w, k, x, y, ww, hh, { hp: 6 });
        break;
      }
    }
  },

  // 水边与草地的小景（纯装饰，可被开垦/摆放覆盖）
  genDecor(w) {
    const W = G.MAP_W, H = G.MAP_H, r = G.rng(w.seed + 777), d = w.decor;
    const terr = w.terr, wb = w.wb;
    const water = (x, y) => G.inMap(x, y) && (terr[G.idx(x, y)] === T.SHALLOW || terr[G.idx(x, y)] === T.DEEP);
    const put = (i, k) => { if (!w.occ[i] && !w.flat.has(i) && !w.soil.has(i)) d.set(i, k); };
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = G.idx(x, y), t = terr[i];
      if (t === T.SHALLOW) {
        const nearLand = !water(x + 1, y) || !water(x - 1, y) || !water(x, y + 1) || !water(x, y - 1);
        if (nearLand && r() < 0.07) put(i, 'lily');
        else if (r() < 0.02) put(i, 'lily');
      } else if (t === T.GRASS || t === T.FOREST || t === T.SAND) {
        const nearWater = water(x + 1, y) || water(x - 1, y) || water(x, y + 1) || water(x, y - 1);
        if (nearWater) { const q = r(); if (q < 0.14) put(i, 'reeds'); else if (q < 0.2) put(i, 'shorestones'); else if (q < 0.24) put(i, 'watergrass'); }
        else if (t === T.GRASS) { const q = r(); if (q < 0.035) put(i, 'tuft'); else if (q < 0.055) put(i, 'wildflowers'); else if (q < 0.067) put(i, 'clover'); else if (q < 0.077) put(i, 'fern'); }
        else if (t === T.FOREST) { const q = r(); if (q < 0.035) put(i, 'fern'); else if (q < 0.06) put(i, 'tuft'); else if (q < 0.07) put(i, 'clover'); }
      }
    }
  },
  addObj(w, t, x, y, ww, hh, props) {
    const o = Object.assign({ id: w.nextId++, t, x, y, w: ww, h: hh }, props || {});
    w.objs.set(o.id, o);
    for (let yy = y; yy < y + hh; yy++) for (let xx = x; xx < x + ww; xx++) if (G.inMap(xx, yy)) w.occ[G.idx(xx, yy)] = o.id;
    return o;
  },
  removeObj(w, id) {
    const o = w.objs.get(id);
    if (!o) return;
    for (let yy = o.y; yy < o.y + o.h; yy++) for (let xx = o.x; xx < o.x + o.w; xx++) if (G.inMap(xx, yy) && w.occ[G.idx(xx, yy)] === id) w.occ[G.idx(xx, yy)] = 0;
    w.objs.delete(id);
  },
  objAt(w, x, y) { if (!G.inMap(x, y)) return null; const id = w.occ[G.idx(x, y)]; return id ? w.objs.get(id) : null; },

  isWaterTile(w, x, y) {
    if (!G.inMap(x, y)) return false;
    const t = w.terr[G.idx(x, y)];
    return t === T.SHALLOW || t === T.DEEP;
  },
  isIce(w, x, y) {
    if (!w.frozen || !this.isWaterTile(w, x, y)) return false;
    const b = w.wb[G.idx(x, y)];
    return b === WB.LAKE || b === WB.POND;
  },
  findWalkable(w, tx, ty, maxR) {
    maxR = maxR || 12;
    for (let r = 0; r <= maxR; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = tx + dx, y = ty + dy;
      if (G.inMap(x, y) && this.walkable(w, x, y)) return [x, y];
    }
    return null;
  },
  blocks(o) {
    if (!o) return false;
    switch (o.t) {
      case 'weed': case 'forage': case 'site0': return false;
      case 'tree': return o.stage >= 2;
      case 'place': return !!(G.PLACE[o.kind] && G.PLACE[o.kind].block);
      default: return true;
    }
  },
  walkable(w, x, y) {
    if (!G.inMap(x, y)) return false;
    const i = G.idx(x, y);
    const f = w.flat.get(i);
    if (f === 'bridge' || f === 'bridge0') return !this.blocks(this.objAt(w, x, y));
    if (this.isWaterTile(w, x, y) && !this.isIce(w, x, y)) return false;
    return !this.blocks(this.objAt(w, x, y));
  },
  // 地块是否可以开垦
  tillable(w, x, y) {
    if (!G.inMap(x, y)) return false;
    const i = G.idx(x, y), t = w.terr[i];
    if (w.occ[i] || w.flat.has(i) || w.soil.has(i)) return false;
    return t === T.GRASS || t === T.FOREST || t === T.DIRT || t === T.STONE;
  },
  canPlace(w, kind, x, y) {
    const p = G.PLACE[kind];
    for (let yy = y; yy < y + p.h; yy++) for (let xx = x; xx < x + p.w; xx++) {
      if (!G.inMap(xx, yy)) return false;
      const i = G.idx(xx, yy);
      if (w.occ[i]) return false;
      if (G.Game && G.Game.playerOnTile(xx, yy) && p.block) return false;
      const water = this.isWaterTile(w, xx, yy);
      if (p.water) { if (!water || w.flat.has(i)) return false; continue; }
      if (water) return false;
      if (p.flat) { if (w.flat.has(i) || w.crops.has(i)) return false; if (kind === 'channel' && w.soil.has(i)) return false; continue; }
      if (w.crops.has(i)) return false;
      const f = w.flat.get(i);
      if (f === 'bridge' || f === 'bridge0' || f === 'channel') return false;
    }
    return true;
  },

  // ===== 地面分块渲染（水彩） =====
  colors(w) {
    const s = G.Game ? G.Game.season : 0, snow = w.snow > 0;
    const grass = snow ? '#EFEBE2' : ['#AEC485', '#9DBB76', '#C8B06C', '#B8B390'][s];
    const forest = snow ? '#E6E3D9' : ['#96B17C', '#86A66E', '#B39E66', '#ABA78E'][s];
    const c = {};
    c[T.GRASS] = grass; c[T.FOREST] = forest; c[T.DIRT] = snow ? '#E8DFCE' : '#D2B98F'; c[T.SAND] = snow ? '#EEE6D6' : '#E8D6AA';
    c[T.MUD] = '#BBA986'; c[T.SHALLOW] = '#9EC2BA'; c[T.DEEP] = '#78A5A1'; c[T.STONE] = snow ? '#E7E3DA' : '#C3B9A5'; c[T.PLAZA] = '#D9CBAE';
    const out = {};
    for (const k in c) out[k] = G.hex(c[k]);
    out.ice = G.hex('#DCE7E4'); out.iceDeep = G.hex('#C9DBD8');
    out.blot = G.hex(snow ? '#DCE3E6' : ['#C9CF8E', '#B7C27A', '#D2A869', '#C9BFA0'][s]);
    return out;
  },
  noises(w) {
    if (!w._nz) w._nz = { a: G.makeNoise(w.seed + 501), b: G.makeNoise(w.seed + 502), c: G.makeNoise(w.seed + 503) };
    return w._nz;
  },
  waterVal(w, x, y) { // 0/1，冰面也算水（单独着色）
    x = G.clamp(x, 0, G.MAP_W - 1); y = G.clamp(y, 0, G.MAP_H - 1);
    const t = w.terr[y * G.MAP_W + x];
    return (t === T.SHALLOW || t === T.DEEP) ? 1 : 0;
  },
  // 每种地面的模糊指示场（让边界变成圆润曲线）
  fields(w) {
    if (w._fields) return w._fields;
    const Wd = G.MAP_W, Ht = G.MAP_H, N = Wd * Ht, F = [];
    const blur = src => {
      const tmp = new Float32Array(N), out = new Float32Array(N);
      for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) { const l = src[y * Wd + Math.max(0, x - 1)], c = src[y * Wd + x], r = src[y * Wd + Math.min(Wd - 1, x + 1)]; tmp[y * Wd + x] = (l + 2 * c + r) / 4; }
      for (let y = 0; y < Ht; y++) for (let x = 0; x < Wd; x++) { const u = tmp[Math.max(0, y - 1) * Wd + x], c = tmp[y * Wd + x], d = tmp[Math.min(Ht - 1, y + 1) * Wd + x]; out[y * Wd + x] = (u + 2 * c + d) / 4; }
      return out;
    };
    for (let t = 0; t <= 8; t++) { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = w.terr[i] === t ? 1 : 0; F[t] = blur(a); }
    const wa = new Float32Array(N); for (let i = 0; i < N; i++) wa[i] = (w.terr[i] === T.SHALLOW || w.terr[i] === T.DEEP) ? 1 : 0;
    F.water = blur(blur(wa));
    w._fields = F;
    return F;
  },
  renderChunk(w, cx, cy, Z) {
    const CS = G.CHUNK * G.TILE;
    const R = 2, S = CS / R;
    const field = G.canvas(S, S);
    const fctx = field.getContext('2d');
    const img = fctx.createImageData(S, S);
    const d = img.data;
    const col = this.colors(w), nz = this.noises(w), F = this.fields(w);
    const Wd = G.MAP_W, Ht = G.MAP_H, TL = G.TILE;
    const x0 = cx * CS, y0 = cy * CS, terr = w.terr;
    const bil = (arr, wx, wy) => {
      const fx = G.clamp(wx / TL - 0.5, 0, Wd - 1.001), fy = G.clamp(wy / TL - 0.5, 0, Ht - 1.001);
      const ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, i = iy * Wd + ix;
      return arr[i] * (1 - u) * (1 - v) + arr[i + 1] * u * (1 - v) + arr[i + Wd] * (1 - u) * v + arr[i + Wd + 1] * u * v;
    };
    const wf = (wx, wy) => bil(F.water, wx, wy);
    const LAND = [T.GRASS, T.FOREST, T.DIRT, T.SAND, T.MUD, T.STONE, T.PLAZA];
    const cls = (wx, wy) => {
      if (wf(wx, wy) > 0.5) return bil(F[T.DEEP], wx, wy) > bil(F[T.SHALLOW], wx, wy) * 0.9 ? T.DEEP : T.SHALLOW;
      // 只看附近四格出现过的类型
      const tx = G.clamp(Math.floor(wx / TL - 0.5), 0, Wd - 2), ty = G.clamp(Math.floor(wy / TL - 0.5), 0, Ht - 2), i = ty * Wd + tx;
      const cand = [w.terr[i], w.terr[i + 1], w.terr[i + Wd], w.terr[i + Wd + 1]];
      let best = T.GRASS, bv = -1;
      for (const t of cand) { if (t === T.SHALLOW || t === T.DEEP) continue; const v = bil(F[t], wx, wy) * (t === T.DIRT || t === T.PLAZA ? 1.08 : 1); if (v > bv) { bv = v; best = t; } }
      if (bv < 0) best = T.SAND;
      return best;
    };
    const warpX = (x, y) => x + (nz.a(x * 0.02, y * 0.02) - 0.5) * 22;
    const warpY = (x, y) => y + (nz.b(x * 0.02, y * 0.02) - 0.5) * 22;
    const frozen = w.frozen;
    const C = new Uint8Array(S * S), FW = new Float32Array(S * S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = x0 + i * R + 1, y = y0 + j * R + 1;
      const wx = warpX(x, y), wy = warpY(x, y);
      C[j * S + i] = cls(wx, wy); FW[j * S + i] = wf(wx, wy);
    }
    const E = 3;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const k = j * S + i, t = C[k], fw = FW[k];
      const x = x0 + i * R + 1, y = y0 + j * R + 1;
      let c;
      if (t === T.SHALLOW || t === T.DEEP) {
        const tx = G.clamp(Math.floor(x / TL), 0, Wd - 1), ty = G.clamp(Math.floor(y / TL), 0, Ht - 1);
        const b = w.wb[ty * Wd + tx];
        c = (frozen && (b === WB.LAKE || b === WB.POND)) ? (t === T.DEEP ? col.iceDeep : col.ice) : col[t];
        const depth = G.clamp((fw - 0.5) * 2.2, 0, 1);
        c = G.shade(c, -0.1 * depth + 0.07 * (1 - depth));
      } else {
        c = col[t];
        if (fw > 0.3) c = G.shade(c, -0.12 * (fw - 0.3) / 0.2);
      }
      const bl = nz.c.fbm(x * 0.006, y * 0.006, 3);
      if (t === T.GRASS || t === T.FOREST) c = G.mix(c, col.blot, G.clamp((bl - 0.5) * 1.6, 0, 0.45));
      let kk = (bl - 0.5) * 0.16 + (G.hash(i + cx * S, j + cy * S, 7) - 0.5) * 0.045;
      const n1 = i + E < S ? C[k + E] : t, n2 = i - E >= 0 ? C[k - E] : t, n3 = j + E < S ? C[k + E * S] : t, n4 = j - E >= 0 ? C[k - E * S] : t;
      if (n1 !== t || n2 !== t || n3 !== t || n4 !== t) kk -= 0.075;
      const cc = G.shade(c, kk);
      const p = k * 4;
      d[p] = cc[0]; d[p + 1] = cc[1]; d[p + 2] = cc[2]; d[p + 3] = 255;
    }
    fctx.putImageData(img, 0, 0);
    const cv = G.canvas(CS * Z, CS * Z);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(field, 0, 0, cv.width, cv.height);
    // 纸纹
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = ctx.createPattern(G.Art.paperTex(), 'repeat');
    ctx.save(); ctx.translate(-(x0 * Z) % 256, -(y0 * Z) % 256); ctx.fillRect(0, 0, cv.width + 256, cv.height + 256); ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.scale(Z, Z);
    // 岸线墨线：行进方格
    const st = 4, M = CS / st;
    const g = new Float32Array((M + 1) * (M + 1));
    for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) {
      const x = x0 + i * st, y = y0 + j * st;
      g[j * (M + 1) + i] = wf(warpX(x, y), warpY(x, y));
    }
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    const L = 0.5;
    const ip = (a, b) => (L - a) / (b - a);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const a = g[j * (M + 1) + i], b = g[j * (M + 1) + i + 1], c = g[(j + 1) * (M + 1) + i + 1], e = g[(j + 1) * (M + 1) + i];
      const code = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (e > L ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const px = i * st, py = j * st;
      const top = [px + st * ip(a, b), py], right = [px + st, py + st * ip(b, c)], bot = [px + st * ip(e, c), py + st], left = [px, py + st * ip(a, e)];
      const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
      switch (code) {
        case 1: case 14: seg(left, bot); break;
        case 2: case 13: seg(bot, right); break;
        case 3: case 12: seg(left, right); break;
        case 4: case 11: seg(top, right); break;
        case 5: seg(left, top); seg(bot, right); break;
        case 6: case 9: seg(top, bot); break;
        case 7: case 8: seg(left, top); break;
        case 10: seg(left, bot); seg(top, right); break;
      }
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    // 细节笔触
    const s = G.Game ? G.Game.season : 0, snow = w.snow > 0;
    for (let ty = cy * G.CHUNK; ty < (cy + 1) * G.CHUNK; ty++) for (let tx = cx * G.CHUNK; tx < (cx + 1) * G.CHUNK; tx++) {
      if (!G.inMap(tx, ty)) continue;
      const t = terr[G.idx(tx, ty)];
      const bx = tx * TL - x0, by = ty * TL - y0;
      const h1 = G.hash(tx, ty, 1), h2 = G.hash(tx, ty, 2), h3 = G.hash(tx, ty, 3);
      if ((t === T.GRASS || t === T.FOREST) && !snow) {
        if (h1 < (t === T.FOREST ? 0.3 : 0.2)) G.Art.tuft(ctx, bx + 6 + h2 * 20, by + 10 + h3 * 18, s, t === T.FOREST);
        if (s === 0 && h2 < 0.07) G.Art.flower(ctx, bx + 8 + h1 * 16, by + 8 + h3 * 16, ['#E9C46A', '#F2EDE4', '#D9A0A6'][Math.floor(h3 * 3)]);
        if (s === 1 && h2 < 0.03) G.Art.flower(ctx, bx + 8 + h1 * 16, by + 8 + h3 * 16, '#E9C46A');
        if (s === 2 && h2 < 0.18) G.Art.leaf(ctx, bx + 4 + h3 * 24, by + 4 + h1 * 24, h2 * 6, ['#C8642F', '#D9A441', '#B8503E'][Math.floor(h1 * 3)]);
      } else if (t === T.SAND && h1 < 0.25) {
        ctx.fillStyle = G.col(G.PAL.ink, 0, 0.25); ctx.beginPath(); ctx.arc(bx + h2 * 30, by + h3 * 30, 0.9, 0, 7); ctx.fill();
      } else if (t === T.STONE && h1 < 0.3 && !snow) {
        ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.45); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(bx + 6 + h2 * 20, by + 8 + h3 * 18, 3 + h1 * 6, 2 + h1 * 3, 0, 0, 7); ctx.stroke();
      } else if (t === T.DIRT && h1 < 0.3) {
        ctx.fillStyle = G.col(G.PAL.ink, 0, 0.18); ctx.beginPath(); ctx.ellipse(bx + h2 * 28 + 2, by + h3 * 28 + 2, 1.6, 1.1, 0, 0, 7); ctx.fill();
      } else if (t === T.PLAZA) {
        ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.2); ctx.lineWidth = 1;
        G.rr(ctx, bx + 2 + h1 * 3, by + 2 + h2 * 3, 14, 12, 5); ctx.stroke();
        G.rr(ctx, bx + 17, by + 16 + h3 * 3, 12, 12, 5); ctx.stroke();
      } else if ((t === T.SHALLOW || t === T.DEEP) && h1 < 0.12 && !this.isIce(w, tx, ty)) {
        ctx.strokeStyle = G.col('#F6F0E2', 0, 0.55); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(bx + 16, by + 16, 5 + h2 * 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      } else if (snow && (t === T.GRASS || t === T.FOREST) && h1 < 0.2) {
        ctx.strokeStyle = G.col('#9FB4C2', 0, 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bx + h2 * 28, by + h3 * 28, 3 + h1 * 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      }
    }
    return cv;
  },

  minimap(w) {
    const c = G.canvas(G.MAP_W, G.MAP_H), ctx = c.getContext('2d');
    const img = ctx.createImageData(G.MAP_W, G.MAP_H);
    const col = this.colors(w);
    for (let i = 0; i < G.MAP_W * G.MAP_H; i++) {
      let cc = col[w.terr[i]];
      if (w.flat.has(i)) cc = G.hex('#A0805C');
      const o = w.occ[i] ? w.objs.get(w.occ[i]) : null;
      if (o) {
        if (o.t === 'tree' && o.stage >= 2) cc = G.shade(cc, -0.28);
        else if (o.t === 'building' || (o.t === 'place' && G.PLACE[o.kind] && G.PLACE[o.kind].w > 1)) cc = G.hex(G.PAL.terra);
        else if (o.t === 'rock' || o.t === 'boulder') cc = G.shade(cc, -0.15);
      }
      if (w.soil.has(i)) cc = G.hex(G.PAL.soil);
      img.data[i * 4] = cc[0]; img.data[i * 4 + 1] = cc[1]; img.data[i * 4 + 2] = cc[2]; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
};