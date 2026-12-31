'use strict';
// ===== 四季同田 · 渲染 =====
G.Render = {
  cv: null, ctx: null, W: 0, H: 0, Z: 2, chunkCache: new Map(), budget: 0, lightC: null, weatherP: [],
  init(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.resize();
    addEventListener('resize', () => this.resize());
  },
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.W = this.cv.width = Math.floor(innerWidth * dpr);
    this.H = this.cv.height = Math.floor(innerHeight * dpr);
    this.cv.style.width = innerWidth + 'px'; this.cv.style.height = innerHeight + 'px';
    const z = Math.round(this.H / (19 * 32) * 20) / 20;
    this.Z = G.clamp(z, 1, 3.2);
    G.Art.setZ(this.Z);
    this.chunkCache.clear();
    this.lightC = G.canvas(this.W / 2, this.H / 2);
    this.u = this.H / 900;
  },
  chunk(cx, cy, force) {
    const w = G.Game.W, key = cx + ',' + cy;
    let c = this.chunkCache.get(key);
    if (c && c.ver === w.chunkVer) { this.chunkCache.delete(key); this.chunkCache.set(key, c); return c.cv; }
    if (!force && this.budget <= 0) return c ? c.cv : null;
    this.budget--;
    const cv = G.World.renderChunk(w, cx, cy, this.Z);
    this.chunkCache.set(key, { cv, ver: w.chunkVer });
    while (this.chunkCache.size > 30) this.chunkCache.delete(this.chunkCache.keys().next().value);
    return cv;
  },
  // ===== 镜头与分屏 =====
  clampC(x, y) {
    const Z = this.Z, W = this.W, H = this.H;
    const hw = W / 2 / Z, hh = H / 2 / Z;
    return [G.clamp(x, hw, G.MAP_W * 32 - hw), G.clamp(y, hh, G.MAP_H * 32 - hh)];
  },
  views() {
    const S = G.S, Z = this.Z, W = this.W, H = this.H;
    const act = S.players.filter(p => p.active);
    const inside = act.filter(p => p.inHouse), outside = act.filter(p => !p.inHouse);
    // 全在屋里：整屏房间
    if (inside.length && inside.length === act.length) return [{ type: 'room', clip: null, owner: -1 }];
    // 一个在屋里一个在外面：固定左右分屏（P1 左、P2 右），屋里那半显示房间
    if (inside.length && outside.length) {
      const L = [[0, 0], [W / 2, 0], [W / 2, H], [0, H]], R = [[W / 2, 0], [W, 0], [W, H], [W / 2, H]];
      const half = (W / 4) / Z; // 半屏中心相对整屏中心的偏移
      const mk = (p, clip, dir) => {
        if (p.inHouse) return { type: 'room', clip, owner: p.id, n: [1, 0] };
        // 室外玩家放在自己那半屏的正中间：左半屏镜头向右偏，右半屏镜头向左偏
        const [cx, cy] = this.clampC(p.x + dir * half, p.y - 20);
        return { type: 'world', cx, cy, clip, owner: p.id, n: [1, 0] };
      };
      return [mk(S.players[0], L, 1), mk(S.players[1], R, -1)];
    }
    // 全在外面：原来的共享镜头 / 动态分屏
    const ps = outside;
    if (ps.length < 2) {
      let x, y;
      if (ps.length) { x = ps[0].x; y = ps[0].y - 20; } else { const [dx, dy] = G.Game.W.places.houseDoor; x = dx * 32 + 16; y = dy * 32; }
      const [cx, cy] = this.clampC(x, y);
      return [{ type: 'world', cx, cy, clip: null, owner: ps.length ? ps[0].id : -1 }];
    }
    const [a, b] = ps;
    const dx = (b.x - a.x) * Z, dy = (b.y - a.y) * Z, dl = Math.hypot(dx, dy);
    const split = Math.min(W, H) * 0.72;
    if (dl < split) {
      const [cx, cy] = this.clampC((a.x + b.x) / 2, (a.y + b.y) / 2 - 20);
      return [{ type: 'world', cx, cy, clip: null, owner: -1 }];
    }
    const nx = dx / dl, ny = dy / dl, K = split / 2 / Z;
    const va = { type: 'world', cx: a.x + nx * K, cy: a.y - 20 + ny * K, owner: a.id, n: [-nx, -ny] };
    const vb = { type: 'world', cx: b.x - nx * K, cy: b.y - 20 - ny * K, owner: b.id, n: [nx, ny] };
    va.clip = this.halfPlane(va.n); vb.clip = this.halfPlane(vb.n);
    return [va, vb];
  },
  halfPlane(n) {
    // 屏幕矩形与半平面 {p | (p - c)·n >= 0} 的交
    const W = this.W, H = this.H, c = [W / 2, H / 2];
    const rect = [[0, 0], [W, 0], [W, H], [0, H]];
    const f = p => (p[0] - c[0]) * n[0] + (p[1] - c[1]) * n[1];
    const out = [];
    for (let i = 0; i < 4; i++) {
      const p = rect[i], q = rect[(i + 1) % 4], fp = f(p), fq = f(q);
      if (fp >= 0) out.push(p);
      if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  },
  toScreen(v, x, y) { return [(x - v.cx) * this.Z + this.W / 2, (y - v.cy) * this.Z + this.H / 2]; },

  frame() {
    const ctx = this.ctx, S = G.S;
    this.budget = 3;
    const vs = this.views();
    this.curViews = vs;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = G.PAL.paper; ctx.fillRect(0, 0, this.W, this.H);
    for (const v of vs) {
      ctx.save();
      if (v.clip) { ctx.beginPath(); v.clip.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.clip(); }
      this.drawView(v);
      ctx.restore();
    }
    if (vs.length === 2) {
      // 分屏线
      const n = vs[0].n, c = [this.W / 2, this.H / 2], t = [-n[1], n[0]], L = Math.hypot(this.W, this.H);
      ctx.lineCap = 'round';
      ctx.strokeStyle = G.PAL.paper; ctx.lineWidth = 7 * this.u;
      ctx.beginPath(); ctx.moveTo(c[0] - t[0] * L, c[1] - t[1] * L); ctx.lineTo(c[0] + t[0] * L, c[1] + t[1] * L); ctx.stroke();
      ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 2 * this.u; ctx.stroke();
    }
    if (G.Game.flash > 0) { ctx.fillStyle = 'rgba(255,252,240,' + Math.min(0.7, G.Game.flash * 2) + ')'; ctx.fillRect(0, 0, this.W, this.H); G.Game.flash -= 1 / 60; }
  },

  drawView(v) {
    if (v.type === 'room') { this.drawRoom(v); return; }
    const ctx = this.ctx, Z = this.Z, w = G.Game.W, S = G.S, game = G.Game;
    const W = this.W, H = this.H;
    const x0 = v.cx - W / 2 / Z, y0 = v.cy - H / 2 / Z, x1 = v.cx + W / 2 / Z, y1 = v.cy + H / 2 / Z;
    ctx.setTransform(Z, 0, 0, Z, W / 2 - v.cx * Z, H / 2 - v.cy * Z);
    // 地面分块
    const CS = G.CHUNK * 32;
    const c0x = Math.max(0, Math.floor(x0 / CS)), c1x = Math.min(Math.ceil(G.MAP_W / G.CHUNK) - 1, Math.floor(x1 / CS));
    const c0y = Math.max(0, Math.floor(y0 / CS)), c1y = Math.min(Math.ceil(G.MAP_H / G.CHUNK) - 1, Math.floor(y1 / CS));
    for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) {
      const c = this.chunk(cx, cy, true);
      if (c) ctx.drawImage(c, cx * CS, cy * CS, CS, CS);
    }
    // 预热周边
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const cx = Math.floor(v.cx / CS) + dx * 2, cy = Math.floor(v.cy / CS) + dy * 2; if (cx >= 0 && cy >= 0 && cx < 13 && cy < 10) this.chunk(cx, cy, false); }
    const tx0 = Math.max(0, Math.floor(x0 / 32) - 1), tx1 = Math.min(G.MAP_W - 1, Math.floor(x1 / 32) + 1);
    const ty0 = Math.max(0, Math.floor(y0 / 32) - 1), ty1 = Math.min(G.MAP_H - 1, Math.floor(y1 / 32) + 4);
    const t = game.time, snow = w.snow > 0, season = game.season;
    // 潮汐、冰洞、水面闪光
    const tide = G.Sim.tide(S);
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = G.idx(x, y), tt = w.terr[i];
      if (tt === G.T.MUD && tide > 0.35) { ctx.fillStyle = 'rgba(150,190,184,' + ((tide - 0.35) * 1.2).toFixed(3) + ')'; ctx.fillRect(x * 32 - 1, y * 32 - 1, 34, 34); }
      else if ((tt === G.T.SHALLOW || tt === G.T.DEEP)) {
        if (S.holes.includes(i)) { ctx.fillStyle = '#4F7C78'; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x * 32 + 16, y * 32 + 16, 10, 7, 0, 0, 7); ctx.fill(); ctx.stroke(); }
        else if (!G.World.isIce(w, x, y)) {
          const h = G.hash(x, y, 11);
          if (h < 0.1) { const ph = (t * 0.6 + h * 10) % 1; ctx.strokeStyle = 'rgba(246,240,226,' + (0.6 * Math.sin(ph * Math.PI)).toFixed(3) + ')'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(x * 32 + 6 + ph * 10, y * 32 + 12 + h * 60 % 10); ctx.lineTo(x * 32 + 16 + ph * 10, y * 32 + 12 + h * 60 % 10); ctx.stroke(); }
        }
      }
    }
    // 贴地层：路、桥、水渠
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = G.idx(x, y), f = w.flat.get(i);
      if (!f) continue;
      let mask = 0;
      const same = (xx, yy) => { const g2 = w.flat.get(G.idx(xx, yy)); if (f === 'channel') return g2 === 'channel' || (G.World.isWaterTile(w, xx, yy)); if (f === 'bridge' || f === 'bridge0') return g2 === 'bridge' || g2 === 'bridge0' || !G.World.isWaterTile(w, xx, yy); return g2 === f; };
      if (same(x, y - 1)) mask |= 1; if (same(x + 1, y)) mask |= 2; if (same(x, y + 1)) mask |= 4; if (same(x - 1, y)) mask |= 8;
      if (f === 'bridge' || f === 'bridge0') { mask = 0; const isB = (xx, yy) => { const g2 = w.flat.get(G.idx(xx, yy)); return g2 === 'bridge' || g2 === 'bridge0'; }; const vert = isB(x, y - 1) || isB(x, y + 1); if (vert) { if (isB(x - 1, y)) mask |= 8; if (isB(x + 1, y)) mask |= 2; } else mask = 10; }
      const sp = G.Art.flatTile(f, mask, f === 'channel' ? (w.wetChannels && w.wetChannels.has(i) ? 1 : 0) : (i % 4));
      G.Art.draw(ctx, sp, x * 32, y * 32);
    }
    // 耕地
    const rain = G.Sim.isRaining(S);
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = G.idx(x, y), so = w.soil.get(i);
      if (!so) continue;
      let mask = 0;
      if (w.soil.has(G.idx(x, y - 1))) mask |= 1; if (w.soil.has(G.idx(x + 1, y))) mask |= 2; if (w.soil.has(G.idx(x, y + 1))) mask |= 4; if (w.soil.has(G.idx(x - 1, y))) mask |= 8;
      G.Art.draw(ctx, G.Art.soil(mask, so.w >= 20 || rain, snow), x * 32, y * 32);
      ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath();
      const bx = x * 32, by = y * 32;
      if (!(mask & 1)) { ctx.moveTo(bx + 3, by + 1); ctx.lineTo(bx + 29, by + 1); }
      if (!(mask & 4)) { ctx.moveTo(bx + 3, by + 31); ctx.lineTo(bx + 29, by + 31); }
      if (!(mask & 8)) { ctx.moveTo(bx + 1, by + 3); ctx.lineTo(bx + 1, by + 29); }
      if (!(mask & 2)) { ctx.moveTo(bx + 31, by + 3); ctx.lineTo(bx + 31, by + 29); }
      ctx.stroke();
    }
    // 目标格提示
    for (const p of S.players) {
      if (!p.active || p.inHouse || p.menu || p.fish) continue;
      const it = game.held(p);
      if (!it) continue;
      const def = G.ITEMS[it.id];
      const [tx, ty] = game.target(p);
      const col = p.id ? G.PAL.p2 : G.PAL.p1;
      if (def.cat === 'place') {
        const kind = def.place, pl = G.PLACE[kind];
        const [ox, oy] = game.placeOrigin(p, kind, tx, ty);
        const ok = G.World.canPlace(w, kind, ox, oy);
        ctx.fillStyle = ok ? 'rgba(95,163,156,0.28)' : 'rgba(184,80,62,0.28)';
        ctx.strokeStyle = ok ? '#4F7C78' : '#B8503E'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
        G.rr(ctx, ox * 32 + 1, oy * 32 + 1, pl.w * 32 - 2, pl.h * 32 - 2, 4); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      } else if (def.cat === 'tool' || def.cat === 'seed' || it.id === 'compost') {
        if (it.id === 'rod') continue;
        ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.85;
        G.rr(ctx, tx * 32 + 2, ty * 32 + 2, 28, 28, 6); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    // 指引：面朝或身边有可交互的东西时，框出目标格
    for (const p of S.players) {
      if (!p.active || p.inHouse || p.menu || p.fish || p.bubble) continue;
      const sg = G.Hints.suggest(p);
      if (!sg) continue;
      const col = p.id ? G.PAL.p2 : G.PAL.p1;
      const pulse = 0.55 + 0.35 * Math.sin(game.time * 5);
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = sg.selected || sg.act ? 0.95 : pulse; ctx.setLineDash(sg.selected || sg.act ? [] : [5, 3]);
      G.rr(ctx, sg.tx * 32 + 1, sg.ty * 32 + 1, 30, 30, 6); ctx.stroke(); ctx.restore();
    }
    // ===== Y 排序 =====
    const L = [];
    const seen = new Set();
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = G.idx(x, y);
      const id = w.occ[i];
      if (id && !seen.has(id)) { seen.add(id); const o = w.objs.get(id); if (o) L.push({ y: (o.y + o.h) * 32 - (o.t === 'forage' ? 8 : 0), o }); }
      const cr = w.crops.get(i);
      if (cr) L.push({ y: y * 32 + 26, crop: cr, x, ty: y });
    }
    for (const p of S.players) if (p.active && !p.inHouse) L.push({ y: p.y, p });
    for (const pet of S.pets) L.push({ y: pet.y, pet });
    for (const ch of game.chickens) L.push({ y: ch.y, ch });
    for (const a of (game.barnAnimals || [])) if (a.x > x0 - 60 && a.x < x1 + 60 && a.y > y0 - 60 && a.y < y1 + 80) L.push({ y: a.y, banim: a });
    for (const n of game.npcs) if (!n.hidden) L.push({ y: n.y, npc: n });
    for (const c of game.crows) if (c.st === 'peck') L.push({ y: c.y, crow: c });
    for (const d of w.drops) if (d.x > x0 - 40 && d.x < x1 + 40 && d.y > y0 - 40 && d.y < y1 + 60) L.push({ y: d.y + (d.flight ? 200 : 0), drop: d });
    if (w.decor && w.decor.size) for (const [i, k] of w.decor) {
      const dx = i % G.MAP_W, dy = (i / G.MAP_W) | 0;
      if (dx < tx0 || dx > tx1 || dy < ty0 || dy > ty1) continue;
      if (w.soil.has(i) || w.flat.has(i)) continue;
      if (k === 'lily' && !(w.terr[i] === G.T.SHALLOW)) continue;
      L.push({ y: dy * 32 + (k === 'lily' ? 10 : 26), decor: k, dx: dx * 32 + 16, dy: dy * 32 + (k === 'lily' ? 24 : 28) });
    }
    L.sort((a, b) => a.y - b.y);
    const players = S.players.filter(p => p.active && !p.inHouse);
    for (const e of L) {
      if (e.o) this.drawObj(e.o, players, season, snow);
      else if (e.crop) this.drawCrop(e.crop, e.x, e.ty, rain);
      else if (e.p) this.drawPlayer(e.p);
      else if (e.pet) this.drawPet(e.pet);
      else if (e.ch) { G.Art.shadow(ctx, e.ch.x, e.ch.y, 8, 3); G.Art.draw(ctx, G.Art.chicken(e.ch.dir, e.ch.frame), e.ch.x, e.ch.y); }
      else if (e.banim) { const a = e.banim; G.Art.shadow(ctx, a.x, a.y, a.h * 0.34, a.h * 0.11); G.Art.draw(ctx, G.Art.sp(a.spr, a.h, { flip: a.dir === 1 }), a.x, a.y + (a.walk ? Math.sin(a.mt * 10) * 1.2 : 0)); }
      else if (e.npc) { G.Art.shadow(ctx, e.npc.x, e.npc.y, 11, 4); G.Art.draw(ctx, G.Art.npc(e.npc.key, e.npc.dir, e.npc.frame), e.npc.x, e.npc.y); }
      else if (e.crow) G.Art.draw(ctx, G.Art.crow(Math.floor(t * 4) % 2, false), e.crow.x, e.crow.y);
      else if (e.drop) this.drawDrop(e.drop);
      else if (e.decor) this.drawDecor(e.decor, e.dx, e.dy, season, snow);
    }
    // 特效
    for (const p of G.FX.list) this.drawFX(p);
    this.drawBalls();
    for (const c of game.crows) if (c.st !== 'peck') G.Art.draw(ctx, G.Art.crow(Math.floor(t * 8) % 2, true), c.x, c.y);
    // 钓线
    for (const p of players) if (p.fish && p.fish.st !== 'charge') this.drawLine(p);
    // 天气（世界层）
    this.drawWeatherWorld(v, x0, y0, x1, y1);
    // 灯光
    this.drawLight(v, x0, y0, x1, y1);
    // 气泡与提示（在灯光之上）
    ctx.setTransform(Z, 0, 0, Z, W / 2 - v.cx * Z, H / 2 - v.cy * Z);
    for (const p of players) {
      if (p.bubble) this.bubble(p.x, p.y - (p.kind === 'fox' ? 78 : 74), p.bubble.text, p.id ? G.PAL.p2 : G.PAL.p1);
      else if (!p.menu && !p.fish) {
        const sg = G.Hints.suggest(p);
        if (sg) this.contextTag(p, sg); else { const h = G.UI.hint(p); if (h) this.hintTag(p.x, p.y - (p.kind === 'fox' ? 76 : 72), h, p.id); }
      }
      if (p.fish && p.fish.st === 'wait' && p.fish.t >= p.fish.cue) this.bang(p.fish.bx, p.fish.by - 22);
      if (p.ping > 0) { p.ping -= 1 / 60; }
    }
    for (const n of game.npcs) if (!n.hidden && n.bubble) this.bubble(n.x, n.y - 78, n.bubble.text, null, G.NPCS[n.key].name);
    for (const pet of S.pets) { this.petEmote(pet); if (pet.bubble) this.bubble(pet.x, pet.y - 44, pet.bubble.text); }
    for (const tx of G.FX.texts) { ctx.font = G.font(12, true); ctx.textAlign = 'center'; ctx.globalAlpha = Math.max(0, 1 - tx.t / 1.6); ctx.lineWidth = 3; ctx.strokeStyle = G.PAL.paper; ctx.strokeText(tx.s, tx.x, tx.y - tx.t * 26); ctx.fillStyle = tx.c; ctx.fillText(tx.s, tx.x, tx.y - tx.t * 26); ctx.globalAlpha = 1; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawWeatherScreen(v);
  },

  // ===== 室内房间渲染 =====
  roomLayout(v) {
    const W = this.W, H = this.H;
    let rx0 = 0, ry0 = 0, rx1 = W, ry1 = H;
    if (v.clip) { rx0 = Math.min(...v.clip.map(p => p[0])); rx1 = Math.max(...v.clip.map(p => p[0])); ry0 = Math.min(...v.clip.map(p => p[1])); ry1 = Math.max(...v.clip.map(p => p[1])); }
    const cw = rx1 - rx0, ch = ry1 - ry0, cx = (rx0 + rx1) / 2, cy = (ry0 + ry1) / 2;
    const size = Math.min(cw, ch) * 0.97;
    return { rx0, ry0, cw, ch, cx, cy, size, ox: cx - size / 2, oy: cy - size / 2 };
  },
  drawRoom(v) {
    const ctx = this.ctx, W = this.W, H = this.H, S = G.S, u = this.u;
    const L = this.roomLayout(v), ox = L.ox, oy = L.oy, size = L.size;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = G.PAL.paper; ctx.fillRect(L.rx0, L.ry0, L.cw, L.ch);
    ctx.save(); ctx.beginPath(); ctx.rect(L.rx0, L.ry0, L.cw, L.ch); ctx.clip();
    ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = ctx.createPattern(G.Art.paperTex(), 'repeat'); ctx.fillRect(L.rx0, L.ry0, L.cw, L.ch);
    ctx.restore();
    // 画框 + 室内原画
    const im = G.Assets.imgs['o_interior'];
    ctx.save(); ctx.shadowColor = 'rgba(60,48,38,0.28)'; ctx.shadowBlur = 16 * u; ctx.shadowOffsetY = 5 * u; ctx.fillStyle = '#EFE4CF'; G.rr(ctx, ox - 5 * u, oy - 5 * u, size + 10 * u, size + 10 * u, 12 * u); ctx.fill(); ctx.restore();
    ctx.save(); G.rr(ctx, ox, oy, size, size, 9 * u); ctx.clip(); if (im) ctx.drawImage(im, ox, oy, size, size); ctx.restore();
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 2.2 * u; G.rr(ctx, ox, oy, size, size, 9 * u); ctx.stroke();
    // 屋里的人（按 y 排序）；躺下的人画在床上
    const inside = S.players.filter(p => p.active && p.inHouse).map(p => ({ p, x: ox + p.ix / 1000 * size, y: oy + p.iy / 1000 * size })).sort((a, b) => a.p.iy - b.p.iy);
    const hpx = size * 0.14;
    const resting = inside.filter(e => e.p.resting);
    const walkers = inside.filter(e => !e.p.resting);
    for (const e of walkers) {
      const p = e.p, col = p.id ? G.PAL.p2 : G.PAL.p1;
      const pose = p.useT > 0 ? 'use' : (p.moving ? 'walk' : 'idle');
      const frame = pose === 'walk' ? Math.floor(p.animT * 9) % 4 : 0;
      const sp = p.kind === 'fox' ? G.Art.fox(p.dir, frame, pose) : G.Art.rabbit(p.dir, frame, pose);
      ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha = 0.3; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.ellipse(e.x, e.y, hpx * 0.27, hpx * 0.1, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 0.95; ctx.lineWidth = 1.4 * u; ctx.stroke(); ctx.restore();
      ctx.save(); ctx.fillStyle = 'rgba(52,40,30,0.2)'; ctx.beginPath(); ctx.ellipse(e.x, e.y, hpx * 0.2, hpx * 0.06, 0, 0, 7); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(e.x, e.y); const k = hpx / sp.h; ctx.scale(k, k); if (sp.flip) ctx.scale(-1, 1); ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore();
    }
    // 躺在床上睡觉的人：枕头位置画睡觉头像 + 呼吸起伏 + 飘 zZ
    const t = G.Game.time;
    const bedSlot = p => {
      const both = resting.length > 1;
      const rx = both ? (p.id === 0 ? 210 : 294) : 250;
      const ry = both ? (p.id === 0 ? 590 : 602) : 598;
      return [ox + rx / 1000 * size, oy + ry / 1000 * size];
    };
    for (const e of resting.sort((a, b) => a.p.id - b.p.id)) {
      const p = e.p, col = p.id ? G.PAL.p2 : G.PAL.p1;
      const [sx, sy] = bedSlot(p);
      const im = G.Assets.imgs[p.kind === 'fox' ? 'o_sleep_fox' : 'o_sleep_rabbit'];
      const sh = size * (resting.length > 1 ? 0.104 : 0.128);
      const sw = im ? sh * im.width / im.height : sh;
      const br = 1 + Math.sin(t * 1.9 + p.id * 1.7) * 0.018;
      if (im) {
        ctx.save(); ctx.translate(sx, sy); ctx.scale(1, br); ctx.drawImage(im, -sw / 2, -sh, sw, sh); ctx.restore();
      }
      // 飘起的 z z Z
      for (let k = 0; k < 3; k++) {
        const ph = ((t * 0.45 + k / 3 + p.id * 0.17) % 1);
        const fs = sh * (0.2 + ph * 0.16);
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - ph) * 0.9;
        ctx.font = G.font(fs, true); ctx.textAlign = 'center'; ctx.fillStyle = col;
        ctx.fillText(k === 2 ? 'Z' : 'z', sx + sw * 0.26 + ph * sh * 0.34 + Math.sin(t * 2 + k) * fs * 0.12, sy - sh * 0.86 - ph * sh * 0.55);
        ctx.restore();
      }
    }
    // 交互提示（在灯光之上）
    for (const e of inside) {
      const p = e.p, col = p.id ? G.PAL.p2 : G.PAL.p1;
      if (p.resting) { if (p.bubble) { const [sx, sy] = bedSlot(p); this.roomBubble(sx, sy - size * 0.135, p.bubble.text, col, size, L); } continue; }
      if (p.bubble) { this.roomBubble(e.x, e.y - hpx * 1.08, p.bubble.text, col, size, L); continue; }
      if (p.menu) continue;
      const hs = G.Rooms.nearest(p);
      if (hs) this.roomTag(hs, e.x, e.y - hpx * 1.02, p, size, col, L);
    }
    // 分屏时的标题与指向（室内这半屏）
    if (v.clip) { ctx.font = G.font(13 * u, true); ctx.textAlign = 'center'; ctx.fillStyle = G.PAL.ink2; ctx.fillText('小屋 · ' + (v.owner === 0 ? '赤松' : '白芽'), L.cx, L.oy - 12 * u); }
  },
  roomTag(hs, x, y, p, size, col, L) {
    const ctx = this.ctx;
    const AK = G.KEYNAME[G.KEYS[p.id].act];
    let text = '[' + AK + '] ' + hs.label;
    if (hs.act === 'sleep') text = '[' + AK + '] 睡觉（两人都躺下就过夜）';
    if (hs.act === 'cook') text = '[' + AK + '] 灶台 · 做饭';
    if (hs.act === 'breed') text = '[' + AK + '] 圆桌 · 选育留种';
    if (hs.act === 'book') text = '[' + AK + '] 书架 · 图鉴册';
    if (hs.act === 'exit') text = '[' + AK + '] 出门';
    const fs = size * 0.024;
    ctx.font = G.font(fs, true); const tw = ctx.measureText(text).width + fs * 1.4;
    let bx = G.clamp(x - tw / 2, L.ox + 4, L.ox + size - tw - 4), by = Math.max(L.oy + 4, y - fs * 1.9);
    ctx.save(); ctx.fillStyle = 'rgba(246,240,226,0.96)'; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, size * 0.003); G.rr(ctx, bx, by, tw, fs * 1.7, fs * 0.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = G.PAL.ink; ctx.textAlign = 'left'; ctx.fillText(text, bx + fs * 0.7, by + fs * 1.22); ctx.restore();
  },
  roomBubble(x, y, text, col, size, L) {
    const ctx = this.ctx, fs = size * 0.023;
    ctx.font = G.font(fs);
    const maxW = size * 0.42, lines = []; let cur = '';
    for (const ch of text) { if (ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch; }
    if (cur) lines.push(cur);
    const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + fs * 1.4, h = lines.length * fs * 1.35 + fs * 0.9;
    let bx = G.clamp(x - w / 2, L.ox + 4, L.ox + size - w - 4), by = Math.max(L.oy + 4, y - h);
    ctx.save(); ctx.fillStyle = 'rgba(246,240,226,0.96)'; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, size * 0.003); G.rr(ctx, bx, by, w, h, fs * 0.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = G.PAL.ink; ctx.textAlign = 'left'; ctx.font = G.font(fs);
    lines.forEach((l, i) => ctx.fillText(l, bx + fs * 0.7, by + fs * 1.15 + i * fs * 1.35));
    ctx.restore();
  },

  drawObj(o, players, season, snow) {
    const ctx = this.ctx, A = G.Art, t = G.Game.time;
    const bx = o.x * 32, by = (o.y + o.h) * 32;
    let sx = 0;
    if (o.shake > 0) { o.shake -= 1 / 60; sx = Math.sin(t * 60) * 2 * o.shake / 0.3; }
    switch (o.t) {
      case 'tree': {
        const sp = A.tree(o, season, snow);
        let alpha = 1;
        if (o.stage >= 2) for (const p of players) if (p.y < by - 4 && p.y > by - 110 && Math.abs(p.x - (bx + 16)) < 40) alpha = 0.5;
        if (o.stage >= 2) A.shadow(ctx, bx + 16, by - 4, 18 + o.stage * 4, 6);
        A.draw(ctx, sp, bx + 16 + sx, by - 4, alpha); break;
      }
      case 'stump': A.shadow(ctx, bx + 16, by - 5, 12, 4); A.draw(ctx, A.sp('o_stump', 24), bx + 16 + sx, by - 3); break;
      case 'rock': A.shadow(ctx, bx + 16, by - 5, 11, 4); A.draw(ctx, A.sp('o_rock', 17), bx + 16 + sx, by - 4); break;
      case 'boulder': A.shadow(ctx, bx + 32, by - 6, 30, 8); A.draw(ctx, A.sp('o_boulder', 40), bx + 32 + sx, by - 3); break;
      case 'log': A.shadow(ctx, bx + 32, by - 5, 28, 6); A.draw(ctx, A.spW('o_log', 60), bx + 32 + sx, by - 1); break;
      case 'weed': A.draw(ctx, A.sp('o_weeds', 14), bx + 16 + sx, by - 3); break;
      case 'bush': A.shadow(ctx, bx + 16, by - 3, 13, 4, 0.22); A.draw(ctx, A.sp('o_bush', 22), bx + 16 + sx, by - 1); break;
      case 'forage': {
        if (o.tide && G.Sim.tide(G.S) > 0.55) break;
        const bob = Math.sin(t * 2 + o.id) * 1;
        A.shadow(ctx, bx + 16, by - 12, 8, 3);
        ctx.save(); ctx.translate(bx + 16, by - 16 + bob); const ic = A.icon(o.item); A.draw(ctx, ic, 0, 0, 1, 15); ctx.restore();
        break;
      }
      case 'building':
        if (o.kind === 'house') { A.shadow(ctx, bx + o.w * 16, by - 2, 60, 12, 0.34); A.draw(ctx, A.sp('o_house', 150), bx + o.w * 16, by + 1); }
        else if (o.kind === 'shop') { A.shadow(ctx, bx + o.w * 16, by - 2, 58, 12, 0.34); A.draw(ctx, A.sp('o_shop', 150), bx + o.w * 16, by + 1); }
        else if (o.kind === 'nhouse') { A.shadow(ctx, bx + o.w * 16, by - 2, 46, 9, 0.32); const filt = o.roof === '#6E9C98' ? 'hue-rotate(140deg) saturate(0.8)' : o.roof === '#C9A66B' ? 'hue-rotate(35deg) saturate(0.9)' : 'hue-rotate(190deg) saturate(0.7)'; A.draw(ctx, A.sp('o_house', 112, { filter: filt }), bx + o.w * 16, by + 1); }
        break;
      case 'bin': A.shadow(ctx, bx + 32, by - 2, 30, 7, 0.3); A.draw(ctx, A.sp('o_bin', 44), bx + 32, by + 1); break;
      case 'board': {
        A.shadow(ctx, bx + 32, by - 2, 18, 5, 0.3);
        A.draw(ctx, A.sp('o_board', 52), bx + 32, by);
        if (G.S.quests && G.S.quests.some(q => !q.done)) { ctx.fillStyle = G.PAL.rust; ctx.font = G.font(15, true); ctx.textAlign = 'center'; ctx.fillText('!', bx + 32, by - 58 + Math.sin(t * 3) * 2); }
        break;
      }
      case 'site': {
        const cx = bx + o.w * 16, cy = by - 2, k = o.work / o.need;
        ctx.save(); ctx.fillStyle = 'rgba(243,235,221,0.55)'; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.3; ctx.setLineDash([5, 4]);
        G.rr(ctx, bx + 3, by - o.h * 32 + 8, o.w * 32 - 6, o.h * 32 - 10, 6); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        const ghost = A.sp('o_' + o.kind, o.kind === 'coop' ? 100 : 70);
        A.draw(ctx, ghost, cx, cy, 0.28 + k * 0.35);
        this.progressBar(cx, by - o.h * 32 - 6, k);
        break;
      }
      case 'place': this.drawPlace(o, bx, by, season, snow, sx); break;
      case 'festival': {
        A.shadow(ctx, bx + 32, by - 4, 42, 9, 0.16);
        A.draw(ctx, A.sp('o_stall', 118), bx + 32, by);
        if (!o.done) { ctx.fillStyle = G.PAL.rust; ctx.font = G.font(18, true); ctx.textAlign = 'center'; ctx.fillText('!', bx + 32, by - 128 + Math.sin(t * 3) * 3); }
        for (let k = 0; k < 3; k++) { const ph = (t * 0.5 + k * 0.33) % 1; ctx.fillStyle = 'rgba(240,181,76,' + (0.7 * (1 - ph)) + ')'; ctx.beginPath(); ctx.arc(bx + 10 + k * 22 + Math.sin(t * 2 + k) * 6, by - 90 - ph * 30, 1.6, 0, 7); ctx.fill(); }
        break;
      }
    }
  },
  drawPlace(o, bx, by, season, snow, sx) {
    const ctx = this.ctx, A = G.Art, t = G.Game.time;
    switch (o.kind) {
      case 'fence': A.draw(ctx, A.sp('p_fence', 34), bx + 16, by); break;
      case 'gate': A.draw(ctx, A.sp('p_gate', 34), bx + 16, by); break;
      case 'chest': A.shadow(ctx, bx + 16, by - 3, 12, 4); A.draw(ctx, A.sp('p_chest', 30), bx + 16, by - 1); break;
      case 'scarecrow': A.shadow(ctx, bx + 16, by - 3, 10, 4); A.draw(ctx, A.sp('p_scarecrow', 54), bx + 16, by); break;
      case 'lamp': A.shadow(ctx, bx + 16, by - 3, 8, 3); A.draw(ctx, A.sp('p_lamp', 60), bx + 16, by); break;
      case 'campfire': A.shadow(ctx, bx + 16, by - 4, 14, 5); A.draw(ctx, A.sp('p_campfire', 34), bx + 16, by - 1); if (Math.random() < 0.06) G.FX.add('spark', bx + 16, by - 22, { c: '#F0B54C', life: 0.8, sp: 10, vz: 30 }); break;
      case 'beehive': A.draw(ctx, A.sp('p_beehive', 34), bx + 16, by); if (season !== 3 && G.Game.hour < 18) for (let k = 0; k < 3; k++) { const a = t * 3 + k * 2.1; ctx.fillStyle = '#4A3B2E'; ctx.beginPath(); ctx.arc(bx + 16 + Math.cos(a) * 15, by - 26 + Math.sin(a * 1.3) * 8, 1.2, 0, 7); ctx.fill(); } break;
      case 'jar': A.draw(ctx, A.sp('p_jar', 27), bx + 16, by); break;
      case 'coop': A.shadow(ctx, bx + 64, by - 2, 56, 11, 0.32); A.draw(ctx, A.sp('o_coop', 104), bx + 64, by + 1); if (o.eggs > 0) { ctx.save(); ctx.translate(bx + 64, by - 108 + Math.sin(t * 3) * 3); const e = A.icon('egg'); A.draw(ctx, e, 0, 0, 1, 16); ctx.restore(); } break;
      case 'well': A.shadow(ctx, bx + 32, by - 2, 26, 7, 0.3); A.draw(ctx, A.sp('o_well', 74), bx + 32, by + 1); break;
      case 'barn': A.shadow(ctx, bx + 80, by - 2, 70, 13, 0.34); A.draw(ctx, A.sp('o_barn', 132), bx + 80, by + 1); if (o.milk > 0) { ctx.save(); ctx.translate(bx + 80, by - 136 + Math.sin(t * 3) * 3); const e = A.icon('milk'); A.draw(ctx, e, 0, 0, 1, 18); ctx.restore(); } if (o.wool > 0) { ctx.save(); ctx.translate(bx + 104, by - 130 + Math.sin(t * 3 + 1) * 3); const e = A.icon('wool'); A.draw(ctx, e, 0, 0, 1, 18); ctx.restore(); } break;
    }
  },
  drawDecor(k, x, y, season, snow) {
    const A = G.Art, ctx = this.ctx;
    if (snow && (k === 'tuft' || k === 'wildflowers' || k === 'clover' || k === 'fern' || k === 'watergrass')) return;
    const H = { lily: 17, reeds: 36, shorestones: 19, watergrass: 22, tuft: 17, wildflowers: 21, clover: 19, fern: 24 }[k] || 20;
    if (k === 'reeds' || k === 'shorestones') { ctx.save(); A.draw(ctx, A.sp('o_' + k, H, { filter: season === 2 ? 'sepia(0.25) saturate(1.2)' : null }), x, y); ctx.restore(); return; }
    A.draw(ctx, A.sp('o_' + k, H), x, y);
  },
  drawCrop(cr, x, y, rain) {
    const w = G.Game.W, so = w.soil.get(G.idx(x, y));
    const st = G.Sim.cropStage(cr);
    let state = cr.dead ? 'dead' : (so && so.w < 20 && !rain && st > 0 ? 'dry' : (st === 4 ? 'ready' : 'ok'));
    const sp = G.Art.crop(cr.type, cr.dead ? Math.max(2, st) : st, state);
    G.Art.draw(this.ctx, sp, x * 32 + 16, y * 32 + 30);
    if (state === 'ready') {
      const c = this.ctx, t = G.Game.time, px = x * 32 + 24, py = y * 32 - 22 + Math.sin(t * 3 + x) * 2;
      c.save(); c.translate(px, py); c.fillStyle = 'rgba(255,248,220,0.95)'; c.strokeStyle = G.PAL.ink; c.lineWidth = 0.9;
      c.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, rr = k % 2 ? 2.2 : 4.6; c.lineTo(Math.sin(a) * rr, -Math.cos(a) * rr); } c.closePath(); c.fill(); c.stroke(); c.restore();
    }
  },
  drawPlayer(p) {
    const ctx = this.ctx, A = G.Art, t = G.Game.time;
    const col = p.id ? G.PAL.p2 : G.PAL.p1;
    A.shadow(ctx, p.x, p.y, 12, 4.5);
    // 光环
    ctx.save();
    ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, 15, 6, 0, 0, 7); ctx.stroke();
    ctx.globalAlpha = 0.95; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
    const pose = p.useT > 0 || (p.fish && p.fish.st !== 'wait') ? 'use' : (p.moving ? 'walk' : 'idle');
    const frame = pose === 'walk' ? Math.floor(p.animT * 9) % 4 : 0;
    const sp = p.kind === 'fox' ? A.fox(p.dir, frame, pose) : A.rabbit(p.dir, frame, pose);
    const it = G.Game.held(p);
    const showTool = it && G.ITEMS[it.id].cat === 'tool' && (p.useT > 0 || p.fish);
    const bobY = pose === 'walk' && (frame === 1 || frame === 3) ? -1.5 : 0;
    if (showTool && p.dir === 3) this.drawTool(p, it);
    A.draw(ctx, sp, p.x, p.y + bobY);
    if (showTool && p.dir !== 3) this.drawTool(p, it);
    if (it && G.ITEMS[it.id].cat !== 'tool' && p.useT > 0) { ctx.save(); ctx.translate(p.x, p.y - 64); const ic = A.icon(it.id); A.draw(ctx, ic, 0, 0, 1, 13); ctx.restore(); }
    if (p.ping > 0) { ctx.strokeStyle = col; ctx.lineWidth = 2; const r = 20 + ((t * 40) % 30); ctx.globalAlpha = 1 - ((t * 40) % 30) / 30; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.4, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  },
  drawTool(p, it) {
    const ctx = this.ctx, A = G.Art;
    const pose = p.useT > 0 || p.fish ? 'use' : 'idle';
    const [hx, hy] = A.handPos(p.id, p.dir, pose);
    const k = p.useT > 0 ? 1 - p.useT / 0.26 : 0.5;
    let ang;
    if (it.id === 'rod') ang = p.dir === 1 ? -0.9 : p.dir === 2 ? 0.9 : (p.dir === 3 ? 0 : 0.5);
    else ang = (p.dir === 1 ? -1 : 1) * G.lerp(-1.3, 0.9, G.ease(k));
    ctx.save(); ctx.translate(p.x + hx, p.y + hy); ctx.rotate(ang);
    const ic = A.icon(it.id); A.draw(ctx, ic, 8, -9, 1, 17);
    ctx.restore();
  },
  drawLine(p) {
    const ctx = this.ctx, F = p.fish, t = G.Game.time;
    const [dx] = G.Game.dirVec(p.dir);
    const rx = p.x + (dx || 0.6) * 26, ry = p.y - 54;
    let bx = F.bx, by = F.by;
    if (F.st === 'cast') { const k = Math.min(1, F.t / 0.45); bx = G.lerp(rx, F.bx, k); by = G.lerp(ry, F.by, k) - Math.sin(k * Math.PI) * 50; }
    let dip = 0;
    if (F.st === 'wait') { dip = Math.sin(t * 3) * 1.2; if (F.t >= F.cue - 0.2 && F.t < F.biteAt) dip += Math.sin(t * 30) * 1.5; if (F.t >= F.biteAt) dip = 5; }
    if (F.st === 'fight' || F.st === 'net') { bx += Math.sin(t * 7) * 6; dip = 4; }
    ctx.strokeStyle = 'rgba(74,59,46,0.8)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.quadraticCurveTo((rx + bx) / 2, Math.max(ry, by) + (F.st === 'fight' ? -10 : 20), bx, by + dip); ctx.stroke();
    if (F.st !== 'cast') { ctx.strokeStyle = 'rgba(246,240,226,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(bx, by + 3, 8 + Math.sin(t * 2) * 2, 3, 0, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#C0503E'; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bx, by + dip, 3.2, 0, 7); ctx.fill(); ctx.stroke();
    if (F.st === 'net' || (F.st === 'fight' && G.FISH[F.fish] && G.FISH[F.fish].legend)) { ctx.fillStyle = 'rgba(63,93,140,0.5)'; ctx.beginPath(); ctx.ellipse(bx, by + 8, 26, 8, 0, 0, 7); ctx.fill(); }
  },
  drawPet(pet) {
    const A = G.Art;
    A.shadow(this.ctx, pet.x, pet.y, 10, 3.5);
    const sit = !pet.moving;
    A.draw(this.ctx, pet.kind === 'dog' ? A.dog(pet.dir, pet.moving ? pet.frame : 0, sit) : A.cat(pet.dir, pet.moving ? pet.frame : 0, sit), pet.x, pet.y + (pet.moving ? Math.sin(pet.mt * 14) * 1.5 : 0));
    if (pet.owner === -1) { const t = G.Game.time; this.ctx.fillStyle = G.PAL.rust; this.ctx.font = G.font(12, true); this.ctx.textAlign = 'center'; this.ctx.fillText('?', pet.x, pet.y - 40 + Math.sin(t * 3) * 2); }
  },
  drawDrop(d) {
    const ctx = this.ctx, A = G.Art;
    A.shadow(ctx, d.x, d.y, 7, 2.5, 0.12);
    ctx.save(); ctx.translate(d.x, d.y - 9 - d.z + (d.flight ? 0 : Math.sin(G.Game.time * 4 + d.x) * 1));
    A.draw(ctx, A.icon(d.id), 0, 0, 1, 17); ctx.restore();
  },
  drawFX(p) {
    const ctx = this.ctx, a = 1 - p.t / p.life;
    ctx.globalAlpha = Math.max(0, a);
    if (p.type === 'heart') {
      ctx.fillStyle = p.c; ctx.save(); ctx.translate(p.x, p.y - p.z); ctx.scale(0.6, 0.6); ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-8, -3, -4, -9, 0, -4); ctx.bezierCurveTo(4, -9, 8, -3, 0, 4); ctx.fill(); ctx.restore();
    } else if (p.type === 'water') { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y - p.z, 1.6, 0, 7); ctx.fill(); }
    else if (p.type === 'leaf') { G.Art.leaf(ctx, p.x, p.y - p.z, p.t * 8, p.c); }
    else if (p.type === 'spark') { ctx.fillStyle = p.c; ctx.fillRect(p.x - 1, p.y - p.z - 1, 2, 2); }
    else { ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y - p.z, p.type === 'chip' ? 1.8 : 2.4, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  },
  progressBar(x, y, k) {
    const ctx = this.ctx;
    ctx.fillStyle = G.PAL.paper; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1;
    G.rr(ctx, x - 24, y, 48, 7, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = G.PAL.ochre; G.rr(ctx, x - 23, y + 1, 46 * G.clamp(k, 0, 1), 5, 2.5); ctx.fill();
  },
  bubble(x, y, text, col, name) {
    const ctx = this.ctx;
    ctx.font = G.font(11);
    const maxW = 150;
    const lines = [];
    let cur = '';
    for (const ch of text) { if (ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; } else cur += ch; }
    if (cur) lines.push(cur);
    const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 14, h = lines.length * 14 + 10 + (name ? 13 : 0);
    const bx = x - w / 2, by = y - h;
    ctx.fillStyle = 'rgba(246,240,226,0.96)'; ctx.strokeStyle = col || G.PAL.ink; ctx.lineWidth = 1.2;
    G.rr(ctx, bx, by, w, h, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 5, by + h); ctx.lineTo(x, by + h + 6); ctx.lineTo(x + 5, by + h); ctx.fill();
    ctx.textAlign = 'left'; let yy = by + 14;
    if (name) { ctx.font = G.font(10, true); ctx.fillStyle = G.PAL.rust; ctx.fillText(name, bx + 7, yy); yy += 13; ctx.font = G.font(11); }
    ctx.fillStyle = G.PAL.ink;
    for (const l of lines) { ctx.fillText(l, bx + 7, yy); yy += 14; }
  },
  contextTag(p, c) {
    const ctx = this.ctx, col = p.id ? G.PAL.p2 : G.PAL.p1;
    const K = G.KEYNAME[G.KEYS[p.id].use], AK = G.KEYNAME[G.KEYS[p.id].act];
    let main, sub = '';
    if (c.act) main = '[' + AK + '] ' + c.text;
    else if (c.selected) main = '[' + K + '] ' + c.text;
    else if (c.soft) main = c.text + '（拿水壶按 ' + K + '）';
    else if (c.slot >= 0) {
      main = c.text;
      sub = (p.id === 0 && c.slot < 9 ? '按 ' + (c.slot + 1) + ' 换上' + c.name : '点工具栏换上' + c.name) + (c.coop ? '，两人一起' : '，再按 ' + K);
    } else { main = c.text; sub = '需要' + c.name; }
    ctx.font = G.font(11, true); const w1 = ctx.measureText(main).width;
    ctx.font = G.font(10); const w2 = sub ? ctx.measureText(sub).width : 0;
    const hasIcon = !!c.tool, iw = hasIcon ? 16 : 0;
    const w = Math.max(w1, w2) + iw + 14, h = sub ? 30 : 19;
    // 放在角色头顶上方，永远不挡住角色；目标格用虚线框单独标出
    const headY = p.y - (p.kind === 'fox' ? 66 : 64);
    let x = p.x - w / 2, y = Math.min(headY, c.ty * 32 - 2) - h - 6;
    x = G.clamp(x, 2, G.MAP_W * 32 - w - 2); if (y < 2) y = 2;
    ctx.save();
    ctx.globalAlpha = 0.95; ctx.fillStyle = G.PAL.paper; ctx.strokeStyle = col; ctx.lineWidth = 1.2;
    G.rr(ctx, x, y, w, h, 5); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1;
    if (hasIcon) { const ic = G.Art.icon(c.tool); const k = 14 / Math.max(ic.w, ic.h); ctx.drawImage(ic.c, x + 5, y + (h - ic.h * k) / 2, ic.w * k, ic.h * k); }
    ctx.textAlign = 'left'; ctx.font = G.font(11, true); ctx.fillStyle = G.PAL.ink;
    ctx.fillText(main, x + 7 + iw, y + 14);
    if (sub) { ctx.font = G.font(10); ctx.fillStyle = c.selected ? G.PAL.ink2 : G.PAL.rust; ctx.fillText(sub, x + 7 + iw, y + 26); }
    ctx.restore();
  },
  hintTag(x, y, text, pid) {
    const ctx = this.ctx;
    ctx.font = G.font(10);
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = 'rgba(246,240,226,0.88)'; ctx.strokeStyle = pid ? G.PAL.p2 : G.PAL.p1; ctx.lineWidth = 1;
    G.rr(ctx, x - w / 2, y - 14, w, 16, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = G.PAL.ink; ctx.textAlign = 'center'; ctx.fillText(text, x, y - 2);
  },
  bang(x, y) {
    const ctx = this.ctx;
    ctx.font = G.font(20, true); ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = G.PAL.paper; ctx.strokeText('!', x, y); ctx.fillStyle = G.PAL.rust; ctx.fillText('!', x, y);
  },
  // ===== 天气 =====
  snowSpr() {
    if (this._snow) return this._snow;
    const c = G.canvas(64, 64), x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(250,252,255,0.96)'); g.addColorStop(0.7, 'rgba(150,178,214,0.55)'); g.addColorStop(1, 'rgba(150,178,214,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this._snow = c; return c;
  },
  fogSpr() {
    if (this._fog) return this._fog;
    const c = G.canvas(256, 128), x = c.getContext('2d');
    x.save(); x.translate(128, 64); x.scale(1, 0.5);
    const g = x.createRadialGradient(0, 0, 8, 0, 0, 128);
    g.addColorStop(0, 'rgba(244,242,236,0.9)'); g.addColorStop(0.55, 'rgba(244,242,236,0.45)'); g.addColorStop(1, 'rgba(244,242,236,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, 128, 0, 7); x.fill(); x.restore();
    this._fog = c; return c;
  },
  // 世界层：雨点落地水花、落叶、风
  drawWeatherWorld(v, x0, y0, x1, y1) {
    const ctx = this.ctx, S = G.S, t = G.Game.time, wx = S.weather;
    const w = x1 - x0, h = y1 - y0;
    if (wx === 'rain' || wx === 'storm') {
      const n = wx === 'storm' ? 90 : 55;
      for (let k = 0; k < n; k++) {
        const h1 = G.hash(k, 1, 51), h2 = G.hash(k, 2, 52), h3 = G.hash(k, 3, 53);
        const period = 0.42 + h3 * 0.3, ph = ((t + h1 * 9) / period + h2 * 5) % 1;
        const x = x0 + ((h1 * 997 + k * 173) % w), y = y0 + ((h2 * 991 + k * 131) % h);
        const rx = (1.6 + ph * 7.5), ry = rx * 0.38;
        ctx.strokeStyle = 'rgba(236,244,248,' + ((1 - ph) * 0.55).toFixed(3) + ')'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.stroke();
        if (ph < 0.5) { ctx.beginPath(); ctx.ellipse(x, y, rx * 0.5, ry * 0.5, 0, 0, 7); ctx.stroke(); }
      }
    }
    // 云影（晴天和阴天缓慢飘过）
    if (wx === 'cloudy' || wx === 'sunny' || wx === 'windy') {
      const n = wx === 'cloudy' ? 4 : 2, sp = wx === 'windy' ? 46 : 14;
      for (let k = 0; k < n; k++) {
        const cx = ((k * 977 + t * sp) % 2600) - 700 + Math.floor((x0 + 700) / 2600) * 2600, cy = y0 + ((k * 613) % 900) + 120;
        for (let q = 0; q < 3; q++) {
          const ox = cx + q * 95 - 95, oy = cy + (q % 2) * 26, rx = 150, ry = 78;
          ctx.save(); ctx.translate(ox, oy); ctx.scale(1, ry / rx);
          const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
          g.addColorStop(0, 'rgba(60,66,86,0.10)'); g.addColorStop(0.6, 'rgba(60,66,86,0.06)'); g.addColorStop(1, 'rgba(60,66,86,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 7); ctx.fill(); ctx.restore();
        }
      }
    }
    // 秋天与大风的落叶（带飘摆）
    if ((G.Game.season === 2 || wx === 'windy') && wx !== 'snow' && wx !== 'rain' && wx !== 'storm') {
      for (let k = 0; k < 26; k++) {
        const h = G.hash(k, 3, 9);
        const px = x0 + ((h * 5000 + t * (46 + h * 34)) % (w + 200)) - 100;
        const py = y0 + ((h * 7000 + t * 26 + Math.sin(t * 1.6 + k * 1.3) * 26) % (h + 100)) - 50;
        G.Art.leaf(ctx, px, py, t * 2.4 + k * 1.1 + Math.sin(t * 3 + k) * 0.6, G.Game.season === 2 ? ['#C8642F', '#D9A441', '#B8503E'][k % 3] : '#9DB08A');
      }
    }
  },
  // 屏幕层：雨丝、雪花、雾、风、闪电
  drawWeatherScreen(v) {
    const ctx = this.ctx, S = G.S, t = G.Game.time, W = this.W, H = this.H, u = this.u, wx = S.weather;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (wx === 'rain' || wx === 'storm') {
      const storm = wx === 'storm';
      // 两层雨丝：远层细密偏暗，近层粗亮偏快
      const layers = [[storm ? 150 : 90, 0.32, 640, 1.0, 1.0], [storm ? 90 : 50, 0.55, 980, 1.7, 1.6]];
      for (let L = 0; L < 2; L++) {
        const [n, al, spd0, lw, lf] = layers[L];
        ctx.strokeStyle = 'rgba(222,236,244,' + al + ')'; ctx.lineWidth = lw * u; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k < n; k++) {
          const h1 = G.hash(k, L * 7 + 1, 21), h2 = G.hash(k, L * 7 + 2, 22), h3 = G.hash(k, 3, 23);
          const spd = spd0 * (0.8 + h3 * 0.45) * u;
          const y = ((h2 * (H + 120) + t * spd) % (H + 120)) - 60;
          const x = ((h1 * (W + 240) + t * spd * 0.22) % (W + 240)) - 120;
          const len = (L ? 24 : 15) * (0.7 + h3 * 0.6) * u * lf;
          ctx.moveTo(x, y); ctx.lineTo(x - len * 0.26, y + len);
        }
        ctx.stroke();
      }
      // 冷色雨幕
      ctx.fillStyle = storm ? 'rgba(54,70,100,0.20)' : 'rgba(78,98,124,0.10)'; ctx.fillRect(0, 0, W, H);
      // 雷暴闪电
      if (storm && G.Game.flash > 0.05) {
        const k = Math.floor(G.Game.time * 3) % 5;
        const x0 = (0.2 + G.hash(k, 9, 77) * 0.6) * W, yEnd = H * (0.45 + G.hash(k, 8, 77) * 0.2);
        ctx.save(); ctx.strokeStyle = 'rgba(255,252,236,' + Math.min(1, G.Game.flash * 3.2) + ')'; ctx.lineWidth = 2.6 * u; ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(255,250,220,0.9)'; ctx.shadowBlur = 18 * u;
        ctx.beginPath(); ctx.moveTo(x0, 0);
        let x = x0, y = 0;
        for (let s = 1; s <= 7; s++) { const ny = yEnd * s / 7; const nx = x0 + (G.hash(k * 13 + s, 4, 78) - 0.5) * 90 * u * (s / 3); x = nx; y = ny; ctx.lineTo(x, y); if (s === 4) { ctx.moveTo(x, y); ctx.lineTo(x + 26 * u, y + 36 * u); ctx.moveTo(x, y); } }
        ctx.stroke(); ctx.restore();
      }
      return;
    }
    if (wx === 'snow') {
      ctx.fillStyle = 'rgba(150,176,212,0.16)'; ctx.fillRect(0, 0, W, H);
      const spr = this.snowSpr();
      const layers = [[86, 0.7, 26, 24, 0.8], [56, 1.3, 48, 40, 0.95], [28, 2.2, 80, 58, 1]];
      for (const [n, sz, fall, sway, al] of layers) {
        for (let k = 0; k < n; k++) {
          const h1 = G.hash(k, 11, 41), h2 = G.hash(k, 12, 42), h3 = G.hash(k, 13, 43);
          const s = sz * (0.75 + h3 * 0.5) * u * 6.0;
          const y = ((h2 * (H + 80) + t * fall * (0.8 + h1 * 0.4) * u) % (H + 80)) - 40;
          const x = ((h1 * (W + 120) + Math.sin(t * (0.55 + h3 * 0.75) + k * 1.7) * sway * u + t * 10 * u) % (W + 120)) - 60;
          ctx.globalAlpha = al * (0.55 + h3 * 0.45);
          ctx.drawImage(spr, x - s / 2, y - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
      return;
    }
    if (wx === 'fog') {
      const spr = this.fogSpr();
      for (let k = 0; k < 9; k++) {
        const dir = k % 2 ? 1 : -1, sp = 16 + (k % 3) * 9;
        const x = ((k * 317 + dir * t * sp) % (W + 700) + (W + 700)) % (W + 700) - 350;
        const y = (0.1 + (k * 0.37) % 0.85) * H + Math.sin(t * 0.2 + k) * 14 * u;
        const ww = (460 + (k % 3) * 170) * u, hh = ww * 0.5;
        ctx.globalAlpha = 0.42 + 0.12 * Math.sin(t * 0.35 + k * 1.3);
        ctx.drawImage(spr, x - ww / 2, y - hh / 2, ww, hh);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(236,232,224,0.26)'; ctx.fillRect(0, 0, W, H);
      return;
    }
    if (wx === 'windy') {
      ctx.lineCap = 'round';
      for (let k = 0; k < 9; k++) {
        const h = G.hash(k, 7, 61), sp = 240 + h * 160;
        const x = ((t * sp + k * 431) % (W + 520)) - 260, y = (0.08 + ((k * 0.29) % 0.86)) * H + Math.sin(t * 0.8 + k) * 16 * u;
        const len = (130 + (k % 4) * 55) * u;
        ctx.strokeStyle = 'rgba(255,253,244,' + (0.20 + 0.16 * Math.sin(t * 1.3 + k * 2)) + ')'; ctx.lineWidth = 1.5 * u;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len * 0.5, y - 14 * u, x + len, y + 2 * u); ctx.stroke();
        if (k % 3 === 0) { ctx.beginPath(); ctx.moveTo(x + len * 0.72, y - 6 * u); ctx.quadraticCurveTo(x + len * 0.88, y - 20 * u, x + len * 1.02, y - 8 * u); ctx.stroke(); }
      }
      return;
    }
    if (wx === 'cloudy') { ctx.fillStyle = 'rgba(110,118,134,0.06)'; ctx.fillRect(0, 0, W, H); }
  },
  drawLight(v, x0, y0, x1, y1) {
    const S = G.S, dk = G.Sim.darkness(S);
    if (dk.total < 0.02) return;
    const L = this.lightC, lc = L.getContext('2d'), Z = this.Z, k = 0.5;
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, L.width, L.height);
    lc.fillStyle = dk.night > dk.day ? 'rgba(28,34,72,' + dk.total + ')' : 'rgba(70,74,90,' + dk.total + ')';
    lc.fillRect(0, 0, L.width, L.height);
    if (dk.night > 0.08) {
      lc.globalCompositeOperation = 'destination-out';
      const light = (x, y, r, a) => {
        const sx = ((x - v.cx) * Z + this.W / 2) * k, sy = ((y - v.cy) * Z + this.H / 2) * k, rr = r * Z * k;
        const g = lc.createRadialGradient(sx, sy, 0, sx, sy, rr);
        g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
        lc.fillStyle = g; lc.beginPath(); lc.arc(sx, sy, rr, 0, 7); lc.fill();
      };
      const w = G.Game.W;
      for (const o of w.objs.values()) {
        if (o.x * 32 < x0 - 200 || o.x * 32 > x1 + 200 || o.y * 32 < y0 - 200 || o.y * 32 > y1 + 200) continue;
        if (o.t === 'place' && o.kind === 'lamp') light(o.x * 32 + 16, o.y * 32 - 20, 150, 0.95);
        if (o.t === 'place' && o.kind === 'campfire') light(o.x * 32 + 16, o.y * 32 + 10, 130 + Math.sin(G.Game.time * 9) * 6, 1);
        if (o.t === 'building' && o.kind !== 'board') light((o.door[0]) * 32 + 16, o.door[1] * 32 - 10, 90, 0.7);
        if (o.t === 'place' && o.kind === 'coop') light((o.x + 2) * 32, (o.y + 3) * 32, 60, 0.5);
      }
      for (const p of S.players) if (p.active && !p.inHouse) light(p.x, p.y - 20, p.kind === 'fox' ? 150 : 95, 0.75);
    }
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.drawImage(L, 0, 0, this.W, this.H);
    // 暖光
    if (dk.night > 0.15) {
      const ctx = this.ctx;
      ctx.globalCompositeOperation = 'lighter';
      const w = G.Game.W;
      for (const o of w.objs.values()) {
        if (!(o.t === 'place' && (o.kind === 'lamp' || o.kind === 'campfire'))) continue;
        const [sx, sy] = this.toScreen(v, o.x * 32 + 16, o.y * 32 + (o.kind === 'lamp' ? -20 : 10));
        if (sx < -300 || sx > this.W + 300 || sy < -300 || sy > this.H + 300) continue;
        const r = 90 * Z;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
        g.addColorStop(0, 'rgba(240,170,80,' + (0.22 * dk.night) + ')'); g.addColorStop(1, 'rgba(240,170,80,0)');
        ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }
};