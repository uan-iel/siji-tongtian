'use strict';
// ===== 四季同田 · 美术：清晰线水彩（等粗墨线 + 平涂 + 纸纹） =====
const A = G.Art = {
  Z: 2, cache: new Map(), LW: 1.3,
  withZ(z, fn) { const oc = this.cache, oz = this.Z; this.cache = this.hiCache || (this.hiCache = new Map()); if (this.hiZ !== z) { this.cache.clear(); this.hiZ = z; } this.Z = z; try { return fn(); } finally { this.cache = oc; this.Z = oz; } },
  setZ(z) { if (z !== this.Z) { this.Z = z; this.cache.clear(); } },
  paperTex() {
    if (this._paper) return this._paper;
    const S = 256, c = G.canvas(S, S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S), n = G.makeNoise(7);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const v = 0.86 + n.fbm(x * 0.05, y * 0.05, 3) * 0.1 + (G.hash(x, y, 3) - 0.5) * 0.08;
      const p = (y * S + x) * 4, k = Math.min(255, v * 255);
      img.data[p] = k; img.data[p + 1] = k * 0.985; img.data[p + 2] = k * 0.95; img.data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = 'rgba(120,100,80,0.08)'; ctx.lineWidth = 0.7;
    const r = G.rng(5);
    for (let i = 0; i < 260; i++) { const x = r() * S, y = r() * S, a = r() * 6.3, l = 4 + r() * 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
    this._paper = c;
    return c;
  },
  // 生成并缓存精灵：w/h 世界单位，(ax, ay) 锚点
  sprite(key, w, h, ax, ay, draw) {
    let s = this.cache.get(key);
    if (s) return s;
    const Z = this.Z, c = G.canvas(w * Z, h * Z), ctx = c.getContext('2d');
    ctx.scale(Z, Z); ctx.translate(ax, ay);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    draw(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-atop'; ctx.globalAlpha = 0.28;
    ctx.drawImage(this.paperTex(), 0, 0, c.width, c.height);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    s = { c, w, h, ax, ay };
    this.cache.set(key, s);
    return s;
  },
  draw(ctx, s, x, y, alpha, size) {
    if (!s) return;
    const al = alpha === undefined ? 1 : alpha;
    if (al <= 0) return;
    let w = s.w, h = s.h, ax = s.ax, ay = s.ay;
    if (size) { const k = size / Math.max(s.w, s.h); w = s.w * k; h = s.h * k; ax = s.ax * k; ay = s.ay * k; }
    if (s.rot) { ctx.save(); if (s.filter) ctx.filter = s.filter; ctx.globalAlpha = al; ctx.translate(x + w / 2, y + h / 2); ctx.rotate(s.rot); ctx.drawImage(s.c, -w / 2, -h / 2, w, h); ctx.restore(); return; }
    if (s.filter || s.flip || al < 1) {
      ctx.save(); if (s.filter) ctx.filter = s.filter; if (al < 1) ctx.globalAlpha = al;
      if (s.flip) { ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(s.c, -ax, -ay, w, h); }
      else ctx.drawImage(s.c, x - ax, y - ay, w, h);
      ctx.restore();
    } else ctx.drawImage(s.c, x - ax, y - ay, w, h);
  },
  // 用路径函数平涂 + 水彩浓淡 + 墨线
  wash(ctx, path, color, opt) {
    opt = opt || {};
    const c = G.hex(color);
    ctx.save();
    path(ctx); ctx.fillStyle = G.rgb(c); ctx.fill();
    path(ctx); ctx.clip();
    const b = opt.box || [-40, -80, 80, 100];
    const g = ctx.createLinearGradient(b[0], b[1], b[0] + b[2] * 0.6, b[1] + b[3]);
    g.addColorStop(0, G.rgb(G.shade(c, 0.16), 0.55)); g.addColorStop(0.55, G.rgb(c, 0)); g.addColorStop(1, G.rgb(G.shade(c, -0.14), 0.5));
    ctx.fillStyle = g; ctx.fillRect(b[0], b[1], b[2], b[3]);
    ctx.lineWidth = 3.2; ctx.strokeStyle = G.rgb(G.shade(c, -0.18), 0.35); path(ctx); ctx.stroke();
    ctx.restore();
    if (opt.ink !== false) { ctx.lineWidth = opt.lw || A.LW; ctx.strokeStyle = G.PAL.ink; path(ctx); ctx.stroke(); }
  },
  ink(ctx, lw, alpha) { ctx.lineWidth = lw || A.LW; ctx.strokeStyle = alpha ? G.col(G.PAL.ink, 0, alpha) : G.PAL.ink; },
  // 多圆合并成一团（树冠、灌木）
  blob(ctx, circles, color, light) {
    const c = G.hex(color);
    ctx.save();
    const minR = Math.min(...circles.map(c => c[2]));
    ctx.lineWidth = Math.min(A.LW * 2, Math.max(0.9, minR * 0.32)); ctx.strokeStyle = G.PAL.ink;
    for (const [x, y, r] of circles) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); }
    ctx.fillStyle = G.rgb(c);
    for (const [x, y, r] of circles) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    ctx.beginPath(); for (const [x, y, r] of circles) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); } ctx.clip();
    for (const [x, y, r] of circles) {
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, G.rgb(G.shade(c, light === undefined ? 0.18 : light), 0.55)); g.addColorStop(1, G.rgb(c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    let minY = 1e9, maxY = -1e9, minX = 1e9, maxX = -1e9;
    for (const [x, y, r] of circles) { minY = Math.min(minY, y - r); maxY = Math.max(maxY, y + r); minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r); }
    const g2 = ctx.createLinearGradient(0, minY, 0, maxY);
    g2.addColorStop(0, G.rgb(c, 0)); g2.addColorStop(0.6, G.rgb(c, 0)); g2.addColorStop(1, G.rgb(G.shade(c, -0.22), 0.6));
    ctx.fillStyle = g2; ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
    ctx.restore();
  },
  tuft(ctx, x, y, s, forest) {
    ctx.strokeStyle = G.col(G.PAL.ink, 0, forest ? 0.38 : 0.3); ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(x - 3, y); ctx.quadraticCurveTo(x - 3, y - 3, x - 5, y - 5);
    ctx.moveTo(x, y); ctx.lineTo(x, y - 6);
    ctx.moveTo(x + 3, y); ctx.quadraticCurveTo(x + 3, y - 3, x + 5, y - 5);
    ctx.stroke();
  },
  flower(ctx, x, y, c) {
    ctx.fillStyle = c; ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.7); ctx.lineWidth = 0.8;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 2, y + Math.sin(a) * 2, 1.7, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#E2B84E'; ctx.beginPath(); ctx.arc(x, y, 1.2, 0, 7); ctx.fill();
  },
  leaf(ctx, x, y, a, c) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = c; ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.6); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(0, 0, 3.2, 1.6, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  },
  shadow(ctx, x, y, rx, ry, a) {
    a = a === undefined ? 0.16 : a;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
    g.addColorStop(0, 'rgba(52,40,30,' + a + ')'); g.addColorStop(0.62, 'rgba(52,40,30,' + (a * 0.6) + ')'); g.addColorStop(1, 'rgba(52,40,30,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 7); ctx.fill(); ctx.restore();
  },

  // ===== 植物 =====
  tree(o, season, snow) {
    let filter = null;
    if (season === 2) filter = 'sepia(0.35) saturate(1.5) hue-rotate(-24deg)';
    else if (season === 3) filter = snow ? 'grayscale(0.45) brightness(1.06)' : 'grayscale(0.7) sepia(0.22) brightness(0.98)';
    const st = o.stage | 0;
    const wtr = season === 3;
    if (o.kind === 'fruit') {
      if (st < 2 || wtr) return A.sp(wtr ? 'o_snowoak' : 'o_plaintree', [0, 20, 46, 88][st] || 88, { filter: (!wtr && st > 0) ? filter : null });
      if (!o.fruitReady) return A.sp('o_plaintree', [0, 24, 52, 94][st] || 94, { filter: null });
      const nm = o.fruit === 'apple' ? 'o_apple' : o.fruit === 'peach' ? 'o_peach' : 'o_persimmon';
      return A.sp(nm, [0, 24, 52, 96][st] || 96, { filter: null });
    }
    if (o.kind === 'pine') return A.sp(wtr ? 'o_snowpine' : 'o_pine', [0, 34, 68, 116][st] || 116, { filter: null });
    return A.sp(wtr ? 'o_snowoak' : 'o_oak', [0, 28, 58, 106][st] || 106, { filter: wtr ? null : filter });
  },
  stump() {
    return this.sprite('stump', 36, 30, 18, 24, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-11, -4); c.lineTo(-10, -14); c.lineTo(10, -14); c.lineTo(11, -4); c.quadraticCurveTo(0, 2, -11, -4); }, '#8A6A4C');
      this.wash(ctx, c => { c.beginPath(); c.ellipse(0, -14, 10, 4.5, 0, 0, 7); }, '#D2B98F');
      ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.5); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.ellipse(0, -14, 5, 2, 0, 0, 7); ctx.stroke();
    });
  },
  rock(v, snow) {
    return this.sprite('rock_' + v + '_' + (snow ? 1 : 0), 36, 30, 18, 24, ctx => {
      const pts = [[[-11, -2], [-12, -10], [-5, -16], [6, -15], [12, -7], [10, -1]], [[-10, -1], [-9, -12], [1, -17], [11, -11], [11, -2]], [[-12, -2], [-8, -9], [-2, -13], [8, -12], [12, -3]], [[-9, -1], [-10, -8], [-3, -15], [9, -13], [11, -1]]][v % 4];
      const path = c => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) { const p = pts[k], q = pts[k - 1]; c.quadraticCurveTo(q[0], q[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); } c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); c.quadraticCurveTo(0, 3, pts[0][0], pts[0][1]); };
      this.wash(ctx, path, '#B3AA98');
      ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.5); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-3, -12); ctx.quadraticCurveTo(1, -8, 0, -3); ctx.stroke();
      if (snow) this.wash(ctx, c => { c.beginPath(); c.ellipse(0, -13, 8, 3, 0, 0, 7); }, '#F6F3EC');
    });
  },
  boulder(snow) {
    return this.sprite('boulder_' + (snow ? 1 : 0), 72, 64, 36, 58, ctx => {
      const path = c => { c.beginPath(); c.moveTo(-30, -4); c.quadraticCurveTo(-34, -28, -16, -40); c.quadraticCurveTo(2, -50, 20, -40); c.quadraticCurveTo(34, -30, 30, -6); c.quadraticCurveTo(0, 4, -30, -4); };
      this.wash(ctx, path, '#A99F8C', { box: [-36, -52, 72, 58] });
      ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.55); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-10, -38); ctx.quadraticCurveTo(-4, -24, -12, -10); ctx.moveTo(8, -42); ctx.quadraticCurveTo(14, -30, 22, -26); ctx.stroke();
      if (snow) this.wash(ctx, c => { c.beginPath(); c.ellipse(0, -40, 20, 7, 0, 0, 7); }, '#F6F3EC');
    });
  },
  log(snow) {
    return this.sprite('log_' + (snow ? 1 : 0), 72, 40, 36, 30, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-26, -20); c.lineTo(24, -20); c.quadraticCurveTo(31, -12, 24, -3); c.lineTo(-26, -3); c.closePath(); }, '#8A6A4C', { box: [-30, -24, 64, 24] });
      this.wash(ctx, c => { c.beginPath(); c.ellipse(-26, -11.5, 6, 8.5, 0, 0, 7); }, '#D2B98F');
      ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.5); ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.ellipse(-26, -11.5, 3, 4.5, 0, 0, 7); ctx.moveTo(-14, -15); ctx.lineTo(10, -15); ctx.moveTo(-6, -8); ctx.lineTo(18, -8); ctx.stroke();
      if (snow) this.wash(ctx, c => { c.beginPath(); c.ellipse(0, -20, 22, 3, 0, 0, 7); }, '#F6F3EC');
    });
  },
  weed(v, season) {
    return this.sprite('weed_' + v + '_' + season, 30, 26, 15, 22, ctx => {
      const c = ['#8FAE74', '#7FA06A', '#B9A46A', '#A99C7E'][season];
      for (let k = -1; k <= 1; k++) this.wash(ctx, cc => { cc.beginPath(); cc.moveTo(k * 4, 0); cc.quadraticCurveTo(k * 9 - 2, -8, k * 7 + (v - 1) * 2, -14 - (k === 0 ? 3 : 0)); cc.quadraticCurveTo(k * 5 + 2, -6, k * 4 + 2, 0); cc.closePath(); }, c, { box: [-12, -20, 24, 22] });
    });
  },
  bush(o, season, snow) {
    const berries = season === 1 && o.berries !== false;
    return this.sprite('bush_' + season + '_' + (berries ? 1 : 0) + '_' + (snow ? 1 : 0), 48, 40, 24, 34, ctx => {
      const c = ['#8FAE74', '#6F9A5E', '#B98A4E', '#9C9A80'][season];
      this.blob(ctx, [[-9, -12, 10], [8, -13, 10], [0, -20, 11]], c);
      if (berries) for (const [x, y] of [[-8, -16], [6, -20], [10, -10], [-2, -9], [2, -24]]) this.wash(ctx, cc => { cc.beginPath(); cc.arc(x, y, 2.4, 0, 7); }, '#B8414E', { box: [x - 3, y - 3, 6, 6] });
      if (snow) this.wash(ctx, cc => { cc.beginPath(); cc.ellipse(0, -28, 9, 3, 0, 0, 7); }, '#F6F3EC');
    });
  },

  // ===== 建筑 =====
  house(kind, roof, w, h, door) {
    const key = 'bld_' + kind + '_' + roof + '_' + w + '_' + h;
    const W = w * 32, H = h * 32;
    return this.sprite(key, W + 16, H + 96, 8, H + 88, ctx => {
      // 原点在占地左下角
      const wallH = kind === 'shop' ? 58 : 52;
      const wallTop = -wallH;
      const roofC = roof || G.PAL.terra;
      // 墙
      this.wash(ctx, c => { c.beginPath(); c.rect(4, wallTop, W - 8, wallH); }, '#EFE4CF', { box: [0, wallTop, W, wallH] });
      // 屋顶
      const ry = wallTop, rh = H * 0.55 + 34;
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-6, ry + 4); c.lineTo(W * 0.5, ry - rh); c.lineTo(W + 6, ry + 4); c.quadraticCurveTo(W * 0.5, ry + 10, -6, ry + 4); c.closePath(); }, roofC, { box: [-6, ry - rh, W + 12, rh + 12] });
      ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.45); ctx.lineWidth = 1;
      for (let k = 1; k < 5; k++) { const t = k / 5; ctx.beginPath(); ctx.moveTo(G.lerp(-6, W * 0.5, t) + 2, G.lerp(ry + 4, ry - rh, t)); ctx.lineTo(G.lerp(W + 6, W * 0.5, t) - 2, G.lerp(ry + 4, ry - rh, t)); ctx.stroke(); }
      if (kind === 'house') {
        this.wash(ctx, c => { c.beginPath(); c.rect(W * 0.72, ry - rh * 0.72, 12, 26); }, '#B3AA98');
      }
      // 门
      const dx = (door[0] - 0) * 32 + 16;
      this.wash(ctx, c => { c.beginPath(); c.moveTo(dx - 11, 0); c.lineTo(dx - 11, -30); c.quadraticCurveTo(dx, -40, dx + 11, -30); c.lineTo(dx + 11, 0); c.closePath(); }, kind === 'shop' ? '#6E9C98' : '#8A6A4C', { box: [dx - 12, -40, 24, 40] });
      ctx.fillStyle = G.PAL.ink; ctx.beginPath(); ctx.arc(dx + 6, -15, 1.4, 0, 7); ctx.fill();
      // 窗
      const wins = [];
      if (dx > 50) wins.push(dx - 36); if (dx < W - 50) wins.push(dx + 36);
      for (const wx of wins) {
        this.wash(ctx, c => { c.beginPath(); c.rect(wx - 10, wallTop + 14, 20, 18); }, '#A9C6C2');
        ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(wx, wallTop + 14); ctx.lineTo(wx, wallTop + 32); ctx.moveTo(wx - 10, wallTop + 23); ctx.lineTo(wx + 10, wallTop + 23); ctx.stroke();
      }
      if (kind === 'shop') {
        // 遮阳棚
        this.wash(ctx, c => { c.beginPath(); c.moveTo(4, wallTop + 2); c.lineTo(W - 4, wallTop + 2); c.lineTo(W + 2, wallTop + 14); c.lineTo(-2, wallTop + 14); c.closePath(); }, '#9DB08A');
        ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1;
        for (let x = 14; x < W; x += 16) { ctx.beginPath(); ctx.moveTo(x, wallTop + 2); ctx.lineTo(x + 2, wallTop + 14); ctx.stroke(); }
        // 招牌
        this.wash(ctx, c => { c.beginPath(); c.rect(W / 2 - 22, ry - 22, 44, 16); }, '#F3EBDD');
        ctx.fillStyle = G.PAL.ink; ctx.font = G.font(11); ctx.textAlign = 'center'; ctx.fillText('杂货铺', W / 2, ry - 10);
      }
    });
  },
  board() {
    return this.sprite('board', 72, 64, 4, 58, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.rect(8, -36, 4, 36); c.rect(52, -36, 4, 36); }, '#8A6A4C');
      this.wash(ctx, c => { c.beginPath(); c.rect(2, -50, 60, 32); }, '#C9A66B');
      for (const [x, y, r] of [[12, -44, 0.05], [30, -46, -0.08], [44, -42, 0.1]]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(r);
        this.wash(ctx, c => { c.beginPath(); c.rect(0, 0, 12, 14); }, '#F6F0E2');
        ctx.restore();
      }
    });
  },
  bin() {
    return this.sprite('bin', 72, 50, 4, 42, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.rect(2, -26, 60, 26); }, '#9C7A57');
      this.wash(ctx, c => { c.beginPath(); c.moveTo(0, -26); c.lineTo(64, -26); c.lineTo(60, -36); c.lineTo(4, -36); c.closePath(); }, '#B48C62');
      ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.5); ctx.lineWidth = 1;
      for (let x = 14; x < 62; x += 12) { ctx.beginPath(); ctx.moveTo(x, -24); ctx.lineTo(x, -2); ctx.stroke(); }
    });
  },
  coop(season, snow) {
    return this.sprite('coop_' + (snow ? 1 : 0), 140, 130, 6, 120, ctx => {
      const W = 128;
      this.wash(ctx, c => { c.beginPath(); c.rect(4, -50, W - 8, 50); }, '#D7B98E', { box: [0, -50, W, 50] });
      ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.35); ctx.lineWidth = 1;
      for (let y = -42; y < 0; y += 9) { ctx.beginPath(); ctx.moveTo(5, y); ctx.lineTo(W - 5, y); ctx.stroke(); }
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-4, -46); c.lineTo(W / 2, -96); c.lineTo(W + 4, -46); c.closePath(); }, snow ? '#F1EEE6' : '#B8503E', { box: [-4, -96, W + 8, 52] });
      this.wash(ctx, c => { c.beginPath(); c.moveTo(W / 2 - 10, 0); c.lineTo(W / 2 - 10, -22); c.lineTo(W / 2 + 10, -22); c.lineTo(W / 2 + 10, 0); c.closePath(); }, '#5E4634');
      this.wash(ctx, c => { c.beginPath(); c.moveTo(W / 2 - 10, 0); c.lineTo(W / 2 + 22, 10); c.lineTo(W / 2 + 22, 6); c.lineTo(W / 2 + 10, -2); c.closePath(); }, '#9C7A57');
      this.wash(ctx, c => { c.beginPath(); c.arc(W / 2, -66, 7, 0, 7); }, '#5E4634');
    });
  },
  well() {
    return this.sprite('well', 76, 100, 6, 92, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.ellipse(32, -14, 26, 12, 0, 0, 7); }, '#B3AA98');
      this.wash(ctx, c => { c.beginPath(); c.ellipse(32, -18, 18, 7, 0, 0, 7); }, '#4F7C78');
      this.wash(ctx, c => { c.beginPath(); c.rect(8, -60, 5, 46); c.rect(51, -60, 5, 46); }, '#8A6A4C');
      this.wash(ctx, c => { c.beginPath(); c.moveTo(0, -56); c.lineTo(32, -80); c.lineTo(64, -56); c.closePath(); }, '#C0705A');
      ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(32, -56); ctx.lineTo(32, -30); ctx.stroke();
      this.wash(ctx, c => { c.beginPath(); c.rect(27, -32, 10, 8); }, '#9C7A57');
    });
  },
  site(w, h, prog) {
    const q = Math.floor(prog * 4);
    return this.sprite('site_' + w + '_' + h + '_' + q, w * 32 + 12, h * 32 + 60, 6, h * 32 + 50, ctx => {
      const W = w * 32, H = h * 32;
      this.wash(ctx, c => { c.beginPath(); c.rect(2, -H + 6, W - 4, H - 6); }, '#D2B98F', { box: [0, -H, W, H] });
      ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 2;
      const up = 18 + q * 10;
      for (let x = 6; x <= W - 6; x += (W - 12) / 3) { ctx.beginPath(); ctx.moveTo(x, -4); ctx.lineTo(x, -up); ctx.stroke(); }
      if (q >= 1) { ctx.beginPath(); ctx.moveTo(6, -up + 2); ctx.lineTo(W - 6, -up + 2); ctx.stroke(); }
      if (q >= 2) { ctx.beginPath(); ctx.moveTo(6, -up / 2); ctx.lineTo(W - 6, -up / 2); ctx.moveTo(6, -4); ctx.lineTo(W / 3, -up); ctx.stroke(); }
      for (let k = 0; k < 3; k++) this.wash(ctx, c => { c.beginPath(); c.rect(10 + k * 9, -10 - k * 3, 26, 5); }, '#B48C62');
    });
  },

  // ===== 摆放物 =====
  fence(mask, gate, snow) {
    return this.sprite('fence_' + mask + '_' + (gate ? 1 : 0) + '_' + (snow ? 1 : 0), 58, 66, 4, 38, ctx => {
      // 原点在格子左下角
      const post = (x) => { this.wash(ctx, c => { c.beginPath(); c.moveTo(x - 3, 0); c.lineTo(x - 3, -22); c.lineTo(x, -25); c.lineTo(x + 3, -22); c.lineTo(x + 3, 0); c.closePath(); }, '#A07E5A', { box: [x - 4, -26, 8, 26] }); };
      if (gate) {
        this.wash(ctx, c => { c.beginPath(); c.rect(4, -18, 24, 3); c.rect(4, -9, 24, 3); }, '#B48C62');
        post(3); post(29);
        return;
      }
      if (mask & 1) this.wash(ctx, c => { c.beginPath(); c.rect(16, -19, 32, 3); c.rect(16, -10, 32, 3); }, '#B48C62', { box: [16, -20, 32, 14] });
      if (mask & 2) this.wash(ctx, c => { c.beginPath(); c.rect(14.5, -14, 3, 32); }, '#B48C62', { box: [14, -14, 4, 32] });
      post(16);
      if (snow) this.wash(ctx, c => { c.beginPath(); c.ellipse(16, -25, 4, 1.8, 0, 0, 7); }, '#F6F3EC');
    });
  },
  chest() {
    return this.sprite('chest', 36, 34, 18, 28, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.rect(-12, -18, 24, 16); }, '#A07E5A');
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-13, -18); c.quadraticCurveTo(0, -27, 13, -18); c.closePath(); }, '#B48C62');
      this.wash(ctx, c => { c.beginPath(); c.rect(-2.5, -20, 5, 6); }, '#D9A441');
    });
  },
  scarecrow(season) {
    return this.sprite('scarecrow_' + season, 40, 64, 20, 58, ctx => {
      ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -44); ctx.moveTo(-14, -32); ctx.lineTo(14, -32); ctx.stroke();
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-9, -36); c.lineTo(9, -36); c.lineTo(11, -14); c.lineTo(-11, -14); c.closePath(); }, '#6E9C98');
      this.wash(ctx, c => { c.beginPath(); c.arc(0, -42, 7, 0, 7); }, '#E5D4A8');
      this.wash(ctx, c => { c.beginPath(); c.ellipse(0, -48, 12, 3, 0, 0, 7); c.moveTo(-6, -48); c.ellipse(0, -50, 6, 4, 0, Math.PI, 0); }, '#D9B866');
      ctx.fillStyle = G.PAL.ink; ctx.beginPath(); ctx.arc(-2.5, -42, 1, 0, 7); ctx.arc(2.5, -42, 1, 0, 7); ctx.fill();
    });
  },
  lamp(on) {
    return this.sprite('lamp_' + (on ? 1 : 0), 24, 72, 12, 66, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.rect(-2, -48, 4, 48); }, '#5E4634');
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-7, -48); c.lineTo(7, -48); c.lineTo(5, -60); c.lineTo(-5, -60); c.closePath(); }, on ? '#F2D27A' : '#D9D2BE');
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-8, -60); c.lineTo(0, -66); c.lineTo(8, -60); c.closePath(); }, '#3F5D8C');
    });
  },
  campfireBase() {
    return this.sprite('campfire', 40, 30, 20, 22, ctx => {
      for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; this.wash(ctx, c => { c.beginPath(); c.ellipse(Math.cos(a) * 11, -6 + Math.sin(a) * 5, 4, 3, 0, 0, 7); }, '#A99F8C', { box: [-20, -14, 40, 20] }); }
      ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(8, -10); ctx.moveTo(-8, -10); ctx.lineTo(8, -3); ctx.stroke();
      ctx.strokeStyle = '#8A6A4C'; ctx.lineWidth = 2; ctx.stroke();
    });
  },
  flame(ctx, x, y, t, s) {
    s = s || 1;
    for (let k = 0; k < 3; k++) {
      const ph = t * 6 + k * 2.1, h = (14 + Math.sin(ph) * 3) * s * (1 - k * 0.25), wv = (6 - k * 1.5) * s;
      ctx.fillStyle = ['#E08A3A', '#F0B54C', '#F7E2A0'][k];
      ctx.beginPath(); ctx.moveTo(x - wv, y); ctx.quadraticCurveTo(x - wv, y - h * 0.6, x + Math.sin(ph * 1.3) * 2, y - h); ctx.quadraticCurveTo(x + wv, y - h * 0.6, x + wv, y); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.6); ctx.lineWidth = 1;
    const h = (14 + Math.sin(t * 6) * 3) * s;
    ctx.beginPath(); ctx.moveTo(x - 6 * s, y); ctx.quadraticCurveTo(x - 6 * s, y - h * 0.6, x + Math.sin(t * 7.8) * 2, y - h); ctx.quadraticCurveTo(x + 6 * s, y - h * 0.6, x + 6 * s, y); ctx.stroke();
  },
  beehive(season) {
    return this.sprite('beehive', 36, 46, 18, 40, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.rect(-10, -6, 20, 6); }, '#8A6A4C');
      for (let k = 0; k < 3; k++) this.wash(ctx, c => { c.beginPath(); c.rect(-11, -14 - k * 8, 22, 8); }, k === 1 ? '#E5C98C' : '#D9B866', { box: [-11, -30, 22, 24] });
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-13, -30); c.lineTo(0, -38); c.lineTo(13, -30); c.closePath(); }, '#C0705A');
      ctx.fillStyle = G.PAL.ink; ctx.beginPath(); ctx.ellipse(0, -9, 3, 1.4, 0, 0, 7); ctx.fill();
    });
  },
  jar(ready) {
    return this.sprite('jar_' + (ready ? 1 : 0), 34, 40, 17, 34, ctx => {
      this.wash(ctx, c => { c.beginPath(); c.moveTo(-8, -26); c.quadraticCurveTo(-15, -14, -9, 0); c.lineTo(9, 0); c.quadraticCurveTo(15, -14, 8, -26); c.closePath(); }, '#8A5A44');
      this.wash(ctx, c => { c.beginPath(); c.ellipse(0, -26, 9, 3.5, 0, 0, 7); }, ready ? '#D9A441' : '#5E4634');
      ctx.strokeStyle = G.col(G.PAL.ink, 0, 0.45); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(12, -14); ctx.stroke();
    });
  },
  // ===== 贴地层 =====
  soil(mask, wet, snow) {
    const filt = (wet ? 'brightness(0.72) saturate(1.1)' : 'brightness(1.0) saturate(0.92)') + (snow ? ' brightness(1.06)' : '');
    return A.spW('o_soil_tile', 32, { ax: 0, ay: 0, filter: filt });
  },
  flatTile(kind, mask, v) {
    if (kind === 'woodpath' || kind === 'stonepath' || kind === 'bridge' || kind === 'bridge0') return A.spW('p_' + (kind === 'bridge0' ? 'bridge' : kind), 32, { ax: 0, ay: 0 });
    if (kind === 'channel') {
      const horiz = (mask & 10) && !(mask & 5);
      return A.spW('p_channel', 32, { ax: 0, ay: 0, rot: horiz ? Math.PI / 2 : 0 });
    }
    return A.spW('p_woodpath', 32, { ax: 0, ay: 0 });
  }
};