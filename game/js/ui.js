'use strict';
// ===== 四季同田 · 界面 =====
G.UI = {
  hot: {}, hover: {},
  get ctx() { return G.Render.ctx; }, get u() { return G.Render.u; }, get W() { return G.Render.W; }, get H() { return G.Render.H; },
  panel(x, y, w, h, opt) {
    const ctx = this.ctx, u = this.u;
    opt = opt || {};
    ctx.fillStyle = 'rgba(74,59,46,0.18)'; G.rr(ctx, x + 3 * u, y + 4 * u, w, h, 10 * u); ctx.fill();
    ctx.fillStyle = opt.bg || 'rgba(246,240,226,0.97)'; G.rr(ctx, x, y, w, h, 10 * u); ctx.fill();
    ctx.save(); G.rr(ctx, x, y, w, h, 10 * u); ctx.clip(); ctx.globalAlpha = 0.35; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(G.Art.paperTex(), x, y, Math.max(w, 256), Math.max(h, 256)); ctx.restore();
    ctx.strokeStyle = opt.border || G.PAL.ink; ctx.lineWidth = (opt.lw || 1.6) * u; G.rr(ctx, x, y, w, h, 10 * u); ctx.stroke();
  },
  text(s, x, y, size, col, align, bold) {
    const ctx = this.ctx;
    ctx.font = G.font(size * this.u, bold); ctx.fillStyle = col || G.PAL.ink; ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(s, x, y);
  },
  wrap(s, maxW, size) {
    const ctx = this.ctx; ctx.font = G.font(size * this.u);
    const out = []; let cur = '';
    for (const ch of s) { if (ch === '\n') { out.push(cur); cur = ''; continue; } if (ctx.measureText(cur + ch).width > maxW) { out.push(cur); cur = ch; } else cur += ch; }
    if (cur) out.push(cur);
    return out;
  },
  icon(id, x, y, size) {
    const s = G.Art.icon(id), ctx = this.ctx;
    const k = size / Math.max(s.w, s.h);
    ctx.drawImage(s.c, x - s.w * k / 2, y - s.h * k / 2, s.w * k, s.h * k);
  },
  bar(x, y, w, h, k, col, label) {
    const ctx = this.ctx, u = this.u;
    ctx.fillStyle = 'rgba(74,59,46,0.12)'; G.rr(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = col; G.rr(ctx, x, y, Math.max(h, w * G.clamp(k, 0, 1)), h, h / 2); ctx.fill();
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.1 * u; G.rr(ctx, x, y, w, h, h / 2); ctx.stroke();
    if (label) this.text(label, x + w + 6 * u, y + h - 1 * u, 11, G.PAL.ink2);
  },
  keyName(pid, a) { return G.KEYNAME[G.KEYS[pid][a]] || G.KEYS[pid][a]; },
  qualityStar(x, y, q, s) {
    if (!q) return;
    const ctx = this.ctx;
    ctx.fillStyle = q === 2 ? '#D9A441' : '#B9BDC2'; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 0.8 * this.u;
    ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, r = k % 2 ? s * 0.45 : s; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
  },

  // ===== 互动提示 =====
  hint(p) {
    const game = G.Game, S = G.S, W = game.W;
    const k = this.keyName(p.id, 'act');
    const [tx, ty] = game.target(p);
    const fx = p.x + game.dirVec(p.dir)[0] * 20, fy = p.y - 8 + game.dirVec(p.dir)[1] * 20;
    const other = S.players[1 - p.id];
    if (other.active && other.fish && other.fish.st === 'net' && G.dist(p.x, p.y, other.fish.bx, other.fish.by) < 130) return k + ' 抄网！';
    for (const n of game.npcs) if (!n.hidden && G.dist(fx, fy, n.x, n.y - 14) < 38) return k + ' ' + (n.key === 'badger' ? '进杂货铺' : G.NPCS[n.key].role + G.NPCS[n.key].name);
    for (const [x, y] of [[tx, ty], [Math.floor(fx / 32), Math.floor(fy / 32)]]) {
      const cr = W.crops.get(G.idx(x, y));
      if (cr && !cr.dead && G.Sim.cropStage(cr) === 4) return k + ' 收获';
      const o = G.World.objAt(W, x, y);
      if (!o) continue;
      const held = game.held(p);
      if (o.t === 'building') return k + ' ' + ({ house: '回家', shop: '进店', nhouse: '敲门' }[o.kind] || '');
      if (o.t === 'board') return k + ' 看委托';
      if (o.t === 'bin') return held && G.ITEMS[held.id].cat !== 'tool' ? k + ' 装箱出货' : '出货箱';
      if (o.t === 'forage') return k + ' 捡起' + G.ITEMS[o.item].name;
      if (o.t === 'bush' && game.season === 1 && o.berries !== false) return k + ' 摘树莓';
      if (o.t === 'tree' && o.fruitReady) return k + ' 摇树';
      if (o.t === 'site') return k + ' 敲打建造';
      if (o.t === 'boulder' || o.t === 'log') return '两人一起' + (o.t === 'log' ? '用斧头锯' : '用镐敲');
      if (o.t === 'place') {
        const m = { chest: '打开箱子', well: '打水', campfire: '烤东西', jar: o.ready ? '取出' : '腌制', beehive: (o.days || 0) >= 4 ? '取蜂蜜' : '蜂箱', coop: o.eggs ? '捡鸡蛋' : '鸡舍', barn: o.milk ? '取牛奶' : o.wool ? '剪羊毛' : '畜棚' }[o.kind];
        if (m) return k + ' ' + m;
      }
    }
    return null;
  },

  // ===== HUD =====
  drawHUD() {
    const S = G.S, u = this.u, W = this.W, H = this.H, ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.hits = [[], []]; this.bagRect = this.bagRect || {};
    // 时钟卡
    const cw = 400 * u, ch = 78 * u, cx = W / 2 - cw / 2, cy = 10 * u;
    this.panel(cx, cy, cw, ch);
    const s = G.Game.season, dom = G.Sim.dom(S);
    const hh = Math.floor(S.minutes / 60) % 24, mm = Math.floor((S.minutes % 60) / 10) * 10;
    this.text('第' + S.year + '年 · ' + G.SEASONS[s] + ' · 第 ' + dom + ' 天', cx + 16 * u, cy + 27 * u, 16, G.PAL.ink, 'left', true);
    this.text((hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm, cx + cw - 16 * u, cy + 28 * u, 20, G.PAL.ink, 'right', true);
    this.weatherIcon(S.weather, cx + 26 * u, cy + 54 * u, 15 * u);
    this.text(G.WEATHERS[S.weather].name + ' ' + Math.round(G.Sim.tempNow(S)) + '°C', cx + 46 * u, cy + 60 * u, 13);
    this.text('明日 ' + G.WEATHERS[S.forecast].name, cx + 128 * u, cy + 60 * u, 12, G.PAL.ink2);
    ctx.fillStyle = G.PAL.gold; ctx.beginPath(); ctx.arc(cx + cw - 98 * u, cy + 55 * u, 7 * u, 0, 7); ctx.fill(); ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1 * u; ctx.stroke();
    this.text(S.money + ' 金', cx + cw - 86 * u, cy + 60 * u, 14, G.PAL.ink, 'left', true);
    this.text('默契 ' + S.combo, cx + 214 * u, cy + 60 * u, 12, '#4F7C78');
    ctx.strokeStyle = 'rgba(74,59,46,0.25)'; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.moveTo(cx + cw - 112 * u, cy + 44 * u); ctx.lineTo(cx + cw - 112 * u, cy + 66 * u); ctx.stroke();
    // 全局提示
    let ty = cy + ch + 22 * u;
    for (const t of (G.Game.toasts || []).filter(t => t.pid === -1).slice(-3)) {
      const a = Math.min(1, (4.5 - t.t) * 2);
      ctx.globalAlpha = a;
      ctx.font = G.font(14 * u);
      const tw = ctx.measureText(t.text).width + 26 * u;
      this.panel(W / 2 - tw / 2, ty - 18 * u, tw, 28 * u, { lw: 1.2 });
      this.text(t.text, W / 2, ty + 1 * u, 14, G.PAL.ink, 'center');
      ctx.globalAlpha = 1; ty += 34 * u;
    }
    // 左上：两人合在一起的状态面板（体力 / 保暖）
    this.drawPlayersPanel();
    // 右上：小地图（点击放大）
    this.drawMinimapWidget();
    // 新手任务清单
    if (S.tuto && !S.tuto.done) {
      const x0 = 12 * u, y0 = 126 * u, w0 = 300 * u;
      const steps = [['till', '用锄头开垦一块地'], ['plant', '把种子种下去'], ['water', '用水壶浇水'], ['shop', '去杂货铺买点东西'], ['ship', '把东西放进出货箱'], ['sleep', '回小屋睡觉']];
      this.panel(x0, y0, w0, (steps.length * 17 + 30) * u, { lw: 1.2 });
      this.text('新手任务（完成奖 200 金）', x0 + 10 * u, y0 + 17 * u, 12, G.PAL.ink, 'left', true);
      steps.forEach(([k, t], i) => { const on = S.tuto[k]; this.text((on ? '✓ ' : '○ ') + t, x0 + 10 * u, y0 + (34 + i * 17) * u, 12, on ? '#4F7C78' : G.PAL.ink2); });
    }
    // 两个玩家的工具栏等
    for (const p of S.players) this.playerHUD(p);
    // 分屏时指向队友
    const vs = G.Render.curViews;
    if (vs && vs.length === 2) for (const v of vs) {
      if (v.type === 'room') continue;
      const me = S.players[v.owner], other = S.players[1 - v.owner];
      if (other.inHouse) continue;
      const [sx, sy] = G.Render.toScreen(v, me.x, me.y);
      const ang = Math.atan2(other.y - me.y, other.x - me.x);
      const ax = sx + Math.cos(ang) * 130 * u, ay = sy + Math.sin(ang) * 100 * u;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = other.id ? G.PAL.p2 : G.PAL.p1; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.2 * u;
      ctx.beginPath(); ctx.moveTo(12 * u, 0); ctx.lineTo(-6 * u, -8 * u); ctx.lineTo(-2 * u, 0); ctx.lineTo(-6 * u, 8 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      this.text(Math.round(G.dist(me.x, me.y, other.x, other.y) / 32) + ' 格', ax, ay + 22 * u, 11, G.PAL.ink2, 'center');
    }
  },
  weatherIcon(k, x, y, r) {
    const ctx = this.ctx, u = this.u;
    ctx.lineWidth = 1.2 * u; ctx.strokeStyle = G.PAL.ink;
    if (k === 'sunny' || k === 'windy') { ctx.fillStyle = '#E9C46A'; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 7); ctx.fill(); ctx.stroke(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); } }
    if (k !== 'sunny') { ctx.fillStyle = k === 'storm' ? '#9AA0A8' : '#E8E4DA'; ctx.beginPath(); ctx.arc(x - r * 0.35, y, r * 0.45, 0, 7); ctx.arc(x + r * 0.2, y - r * 0.2, r * 0.55, 0, 7); ctx.arc(x + r * 0.6, y + r * 0.1, r * 0.38, 0, 7); ctx.fill(); ctx.stroke(); }
    if (k === 'rain' || k === 'storm') { ctx.strokeStyle = '#6E9C98'; for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(x + dx * u, y + r * 0.6); ctx.lineTo(x + dx * u - 3 * u, y + r * 1.1); ctx.stroke(); } }
    if (k === 'snow') { ctx.fillStyle = '#fff'; for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.arc(x + dx * u, y + r * 0.9, 1.8 * u, 0, 7); ctx.fill(); ctx.stroke(); } }
    if (k === 'fog') { ctx.strokeStyle = G.PAL.ink2; for (const dy of [0.6, 0.95]) { ctx.beginPath(); ctx.moveTo(x - r, y + r * dy); ctx.lineTo(x + r, y + r * dy); ctx.stroke(); } }
    if (k === 'windy') { ctx.strokeStyle = G.PAL.ink2; ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.7); ctx.quadraticCurveTo(x, y + r * 0.4, x + r, y + r * 0.8); ctx.stroke(); }
  },
  playerHUD(p) {
    const ctx = this.ctx, u = this.u, W = this.W, H = this.H, S = G.S;
    const right = p.id === 1;
    const col = p.id ? G.PAL.p2 : G.PAL.p1;
    if (!p.active) return;
    // 工具栏
    const n = 12, sz = 42 * u, gap = 4 * u, tw = n * (sz + gap) - gap;
    const both = S.players[1].active;
    let hx = both ? (right ? W * 0.75 - tw / 2 : W * 0.25 - tw / 2) : W / 2 - tw / 2;
    hx = G.clamp(hx, 8 * u, W - tw - 8 * u);
    const hy = H - sz - 14 * u;
    this.hot = this.hot || {}; this.hover = this.hover || {}; this.hot[p.id] = { hx, hy, sz, gap, n };
    this.panel(hx - 8 * u, hy - 8 * u, tw + 16 * u, sz + 16 * u, { border: col, lw: 1.6 });
    { const bw = 64 * u, bh = sz + 16 * u, bx = right ? hx + tw + 14 * u : hx - 14 * u - bw, by = hy - 8 * u; this.bagRect[p.id] = { x: bx, y: by, w: bw, h: bh }; const on = this.inRect(this.bagRect[p.id]) && !p.menu; this.panel(bx, by, bw, bh, { border: on ? G.PAL.rust : col, lw: 1.6 }); this.icon('chest', bx + bw / 2, by + bh * 0.4, 26 * u); this.text('背包 ' + this.keyName(p.id, 'menu'), bx + bw / 2, by + bh - 8 * u, 11, on ? G.PAL.rust : G.PAL.ink, 'center', true); }
    for (let k = 0; k < n; k++) {
      const x = hx + k * (sz + gap), it = p.inv[k];
      ctx.fillStyle = k === p.sel ? 'rgba(255,250,236,1)' : 'rgba(234,224,205,0.7)';
      G.rr(ctx, x, hy, sz, sz, 6 * u); ctx.fill();
      ctx.strokeStyle = k === p.sel ? col : 'rgba(74,59,46,0.35)'; ctx.lineWidth = (k === p.sel ? 2.6 : 1) * u; G.rr(ctx, x, hy, sz, sz, 6 * u); ctx.stroke();
      if (it) {
        this.icon(it.id, x + sz / 2, hy + sz / 2, sz * 0.92);
        if (it.n > 1) { ctx.font = G.font(12 * u, true); ctx.textAlign = 'right'; ctx.lineWidth = 3 * u; ctx.strokeStyle = G.PAL.paper; ctx.strokeText(it.n, x + sz - 3 * u, hy + sz - 4 * u); ctx.fillStyle = G.PAL.ink; ctx.fillText(it.n, x + sz - 3 * u, hy + sz - 4 * u); }
        this.qualityStar(x + 8 * u, hy + 8 * u, it.q, 5 * u);
        if (it.id === 'can') this.bar(x + 4 * u, hy + sz - 7 * u, sz - 8 * u, 4 * u, p.water / G.Game.waterMax(p), '#6E9C98');
      }
      if (p.id === 0 && k < 9) { ctx.globalAlpha = 0.75; this.text(String(k + 1), x + 4 * u, hy + sz - 4 * u, 10, k === p.sel ? col : G.PAL.ink2, 'left', true); ctx.globalAlpha = 1; }
      if (k === this.hover[p.id]) { ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = col; G.rr(ctx, x, hy, sz, sz, 6 * u); ctx.fill(); ctx.restore(); }
    }
    // 选中物品说明
    const it = p.inv[p.sel];
    let info = '';
    if (it) {
      const d = G.ITEMS[it.id];
      info = d.name + (it.q ? ['', '（银星）', '（金星）'][it.q] : '');
      if (d.cat === 'seed') { const est = G.Sim.estimateDays(S, d.crop); const c = G.CROPS[d.crop]; info += est > 0 ? ' · 按当前气候约 ' + est + ' 天成熟' : ' · 当季很难成熟'; if (c.frost === 'none') info += ' · 不耐霜'; }
      else if (d.cat === 'tool') info += ' · ' + this.keyName(p.id, 'use') + ' 使用';
      else if (d.energy) info += ' · ' + this.keyName(p.id, 'use') + ' 吃 · 体力 +' + d.energy;
      else if (d.cat === 'place') info += ' · ' + this.keyName(p.id, 'use') + ' 摆放';
      if (d.cat !== 'tool' && d.price) info += ' · 售价 ' + G.Sim.sellPrice(S, it.id, it.q);
    }
    const uk = this.keyName(p.id, 'undo');
    if (info) { info = uk + ' 撤回 · ' + info; ctx.font = G.font(12 * u); const iw = ctx.measureText(info).width + 20 * u; this.panel(hx + tw / 2 - iw / 2, hy - 42 * u, iw, 24 * u, { lw: 1 }); this.text(info, hx + tw / 2, hy - 25 * u, 12, G.PAL.ink, 'center'); }
    // 个人提示
    let yy = hy - 54 * u;
    for (const t of (G.Game.toasts || []).filter(t => t.pid === p.id).slice(-2)) { ctx.font = G.font(13 * u); const tw2 = ctx.measureText(t.text).width + 20 * u; this.panel(hx + tw / 2 - tw2 / 2, yy - 20 * u, tw2, 26 * u, { border: col, lw: 1.2 }); this.text(t.text, hx + tw / 2, yy - 2 * u, 13, G.PAL.ink, 'center'); yy -= 32 * u; }
    if (p.fish) this.fishHUD(p, hx + tw / 2, yy - 10 * u);
    const hv = this.hover[p.id];
    if (hv !== undefined && hv >= 0 && !p.menu) this.tooltip(p, hv, hx + hv * (sz + gap) + sz / 2, hy - 76 * u, hx, tw);
    if (p.menu) this.drawMenu(p);
  },
  // 左上角：两人合在一起的状态面板
  drawPlayersPanel() {
    const ctx = this.ctx, u = this.u, S = G.S;
    const x = 12 * u, y = 10 * u, w = 312 * u, rowH = 46 * u, h = 12 * u + rowH * 2 + 4 * u;
    this.panel(x, y, w, h);
    for (const p of S.players) {
      const col = p.id ? G.PAL.p2 : G.PAL.p1;
      const ry = y + 6 * u + p.id * (rowH + 2 * u);
      if (!p.active) {
        ctx.globalAlpha = 0.7;
        const pt = G.Art.portrait(1); ctx.drawImage(pt.c, x + 8 * u, ry + 3 * u, 38 * u, 38 * u);
        this.text('白芽 · P2', x + 52 * u, ry + 16 * u, 13, G.PAL.ink, 'left', true);
        this.text('按 ↑↓←→ 加入游戏', x + 52 * u, ry + 33 * u, 12, G.PAL.ink2);
        ctx.globalAlpha = 1;
        continue;
      }
      const pt = G.Art.portrait(p.id);
      ctx.drawImage(pt.c, x + 8 * u, ry + 3 * u, 38 * u, 38 * u);
      this.text(p.name + (p.inHouse ? ' · 在家' : ''), x + 52 * u, ry + 15 * u, 13, G.PAL.ink, 'left', true);
      this.text(p.id ? 'P2' : 'P1', x + w - 10 * u, ry + 15 * u, 11, col, 'right', true);
      this.bar(x + 52 * u, ry + 21 * u, 112 * u, 10 * u, p.stamina / p.maxSt, col);
      this.text('体力', x + 170 * u, ry + 30 * u, 11, G.PAL.ink2);
      if (G.REALISM[S.realism].warmth) {
        this.bar(x + 212 * u, ry + 21 * u, 56 * u, 10 * u, p.warmth / 100, '#9FB4C2');
        this.text('暖', x + 272 * u, ry + 30 * u, 11, G.PAL.ink2);
      }
    }
  },
  // 右上角：小地图（点击或按 Tab 放大）
  drawMinimapWidget() {
    const ctx = this.ctx, u = this.u, W = this.W, S = G.S;
    const mw = 188 * u, mh = mw * G.MAP_H / G.MAP_W, x = W - 12 * u - mw - 12 * u, y = 10 * u, ph = mh + 28 * u;
    this.mapRect = { x, y, w: mw + 12 * u, h: ph };
    const hv = this.mapHover();
    this.panel(x, y, mw + 12 * u, ph, { lw: 1.6, border: hv ? G.PAL.rust : G.PAL.ink });
    const mm = G.World.minimapC || (G.World.minimapC = G.World.minimap(G.Game.W));
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mm, x + 6 * u, y + 24 * u, mw, mh);
    ctx.imageSmoothingEnabled = true;
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.2 * u; ctx.strokeRect(x + 6 * u, y + 24 * u, mw, mh);
    this.text('地图 · 点击放大', x + 8 * u, y + 17 * u, 11, hv ? G.PAL.rust : G.PAL.ink, 'left', true);
    for (const p of S.players) if (p.active) {
      const tx = p.inHouse ? G.Game.W.places.houseDoor[0] : p.x / 32, ty = p.inHouse ? G.Game.W.places.houseDoor[1] : p.y / 32;
      const px = x + 6 * u + tx / G.MAP_W * mw, py = y + 24 * u + ty / G.MAP_H * mh;
      ctx.fillStyle = p.id ? G.PAL.p2 : G.PAL.p1; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1 * u;
      ctx.beginPath(); ctx.arc(px, py, 4.2 * u, 0, 7); ctx.fill(); ctx.stroke();
    }
    // 图鉴册入口
    G.Codex.ensure();
    const bx = x, by = y + ph + 6 * u, bw = mw + 12 * u, bh = 30 * u;
    this.codexRect = { x: bx, y: by, w: bw, h: bh };
    const hv2 = this.codexHover();
    const fresh = G.Codex.list.some(e => S.codex[e.id] && !S.codexSeen[e.id] && e.cat !== '新手指南');
    this.panel(bx, by, bw, bh, { lw: 1.4, border: hv2 ? G.PAL.rust : G.PAL.ink });
    this.icon('seed', bx + 16 * u, by + bh / 2, 20 * u);
    this.text('图鉴册 ' + G.Codex.count() + '/' + G.Codex.list.length + ' · 按 B', bx + 32 * u, by + 20 * u, 12, hv2 ? G.PAL.rust : G.PAL.ink, 'left', true);
    if (fresh) { ctx.fillStyle = G.PAL.rust; ctx.beginPath(); ctx.arc(bx + bw - 12 * u, by + bh / 2, 4.5 * u, 0, 7); ctx.fill(); }
  },
  codexHover() {
    const r = this.codexRect; if (!r) return false;
    const mx = G.Input.mx, my = G.Input.my;
    return mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
  },
  mapHover() {
    const r = this.mapRect; if (!r) return false;
    const mx = G.Input.mx, my = G.Input.my;
    return mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
  },
  openMap() { this.mapOpen = true; this._tpCache = null; G.World.minimapC = G.World.minimap(G.Game.W, true); G.Audio.sfx('menu'); },
  closeMap() { this.mapOpen = false; if (G.Render.cv) G.Render.cv.style.cursor = 'default'; },
  bigMapRect() {
    const u = this.u, W = this.W, H = this.H;
    const mw = Math.min(600 * u, W * 0.6), mh = mw * G.MAP_H / G.MAP_W;
    const w = mw + 36 * u, h = mh + 100 * u;
    return { x: W / 2 - w / 2, y: H / 2 - h / 2, w, h, mx: W / 2 - mw / 2, my: H / 2 - h / 2 + 46 * u, mw, mh };
  },
  tpTile(t, k) {
    if (!this._tpCache) this._tpCache = [];
    if (!this._tpCache[k]) this._tpCache[k] = G.World.findWalkable(G.Game.W, t.tx, t.ty, 16) || [t.tx, t.ty];
    return this._tpCache[k];
  },
  pinPos(t, k, B) { const p = this.tpTile(t, k); return [B.mx + (p[0] + 0.5) / G.MAP_W * B.mw, B.my + (p[1] + 0.5) / G.MAP_H * B.mh]; },
  drawMapBig() {
    const ctx = this.ctx, u = this.u, W = this.W, H = this.H, S = G.S;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(40,34,30,0.38)'; ctx.fillRect(0, 0, W, H);
    const B = this.bigMapRect();
    this.panel(B.x, B.y, B.w, B.h, { lw: 2 });
    this.text('地图 · 点击地点，两个人一起传送过去', B.x + 18 * u, B.y + 30 * u, 16, G.PAL.ink, 'left', true);
    this.text('Tab / Esc 关闭', B.x + B.w - 18 * u, B.y + 30 * u, 12, G.PAL.ink2, 'right');
    const mm = G.World.minimapC || (G.World.minimapC = G.World.minimap(G.Game.W));
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(mm, B.mx, B.my, B.mw, B.mh);
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.4 * u; ctx.strokeRect(B.mx, B.my, B.mw, B.mh);
    const lab = (s, tx, ty) => { const px = B.mx + tx / G.MAP_W * B.mw, py = B.my + ty / G.MAP_H * B.mh; ctx.font = G.font(11 * u, true); ctx.textAlign = 'center'; ctx.lineWidth = 3 * u; ctx.strokeStyle = G.PAL.paper; ctx.strokeText(s, px, py); ctx.fillStyle = G.PAL.ink2; ctx.fillText(s, px, py); };
    lab('农场', 118, 96); lab('溪谷村', 34, 69); lab('湖', 136, 22); lab('山地', 36, 13); lab('海滩·滩涂', 128, 138); lab('东林', 184, 88);
    const mx = G.Input.mx, my = G.Input.my;
    this.tpHover = -1;
    G.TELEPORTS.forEach((t, k) => {
      const [px, py] = this.pinPos(t, k, B);
      const on = Math.hypot(mx - px, my - py) < 24 * u;
      if (on) this.tpHover = k;
      const r = (on ? 9.5 : 6.5) * u;
      ctx.fillStyle = on ? G.PAL.rust : G.PAL.paper; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.6 * u;
      ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = on ? '#fff' : G.PAL.ink; ctx.beginPath(); ctx.arc(px, py, 2.2 * u, 0, 7); ctx.fill();
      ctx.font = G.font((on ? 13 : 11) * u, on); ctx.textAlign = 'center'; ctx.lineWidth = 3 * u; ctx.strokeStyle = G.PAL.paper;
      const ly = py - r - 5 * u; ctx.strokeText(t.name, px, ly); ctx.fillStyle = on ? G.PAL.rust : G.PAL.ink; ctx.fillText(t.name, px, ly);
    });
    for (const p of S.players) if (p.active) {
      const tx = p.inHouse ? G.Game.W.places.houseDoor[0] : p.x / 32, ty = p.inHouse ? G.Game.W.places.houseDoor[1] : p.y / 32;
      const px = B.mx + tx / G.MAP_W * B.mw, py = B.my + ty / G.MAP_H * B.mh;
      ctx.fillStyle = p.id ? G.PAL.p2 : G.PAL.p1; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.4 * u;
      ctx.beginPath(); ctx.arc(px, py, 5 * u, 0, 7); ctx.fill(); ctx.stroke();
    }
    this.text('小圆点是传送地点：鼠标移上去会放大，点一下两个人一起过去。', B.x + B.w / 2, B.y + B.h - 14 * u, 12, G.PAL.ink2, 'center');
  },
  mapInput() {
    const I = G.Input;
    if (I.pressed.has('Tab') || I.pressed.has('Escape')) { this.closeMap(); return; }
    const B = this.bigMapRect();
    const mx = I.mx, my = I.my;
    for (let k = 0; k < G.TELEPORTS.length; k++) { const [px, py] = this.pinPos(G.TELEPORTS[k], k, B); if (Math.hypot(mx - px, my - py) < 26 * this.u) { this.tpHover = k; if (I.clicked) this.teleport(k); if (G.Render.cv) G.Render.cv.style.cursor = 'pointer'; return; } }
    if (G.Render.cv) G.Render.cv.style.cursor = 'default';
    if (I.clicked && (mx < B.x || mx > B.x + B.w || my < B.y || my > B.y + B.h)) this.closeMap();
  },
  teleport(k) {
    const t = G.TELEPORTS[k], g = G.Game, S = G.S, W = g.W;
    const a = G.World.findWalkable(W, t.tx, t.ty, 16) || [t.tx, t.ty];
    const b = G.World.findWalkable(W, a[0] + 1, a[1], 6) || G.World.findWalkable(W, a[0] - 1, a[1], 6) || a;
    const pos = [[a[0] * 32 + 16, a[1] * 32 + 22], [b[0] * 32 + 16, b[1] * 32 + 22]];
    S.players.forEach((p, i) => {
      p.x = pos[i][0]; p.y = pos[i][1]; p.dir = 0; p.inHouse = false; p.resting = false; p.menu = null; p.fish = null; p.bubble = null; p.moving = false;
      G.FX.add('spark', p.x, p.y - 20, { n: 14, c: p.id ? '#5FA39C' : '#D9783E', sp: 60, life: 0.8 });
    });
    this.closeMap();
    g.toast(-1, '两人一起传送到了「' + t.name + '」。');
    G.Audio.sfx('join');
  },
  inRect(r) { const mx = G.Input.mx, my = G.Input.my; return !!r && mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h; },
  hit(pid, x, y, w, h, fn) { if (!this.hits) this.hits = [[], []]; this.hits[pid].push({ x, y, w, h, fn }); },
  btn(p, x, y, label, fn) {
    const ctx = this.ctx, u = this.u, col = p.id ? G.PAL.p2 : G.PAL.p1;
    ctx.font = G.font(12 * u, true); const w = ctx.measureText(label).width + 22 * u, h = 30 * u;
    const r = { x, y, w, h }, on = this.inRect(r);
    ctx.fillStyle = on ? 'rgba(217,120,62,0.18)' : 'rgba(234,224,205,0.8)'; G.rr(ctx, x, y, w, h, 8 * u); ctx.fill();
    ctx.strokeStyle = on ? G.PAL.rust : col; ctx.lineWidth = 1.4 * u; G.rr(ctx, x, y, w, h, 8 * u); ctx.stroke();
    this.text(label, x + w / 2, y + 20 * u, 12, G.PAL.ink, 'center', true);
    this.hit(p.id, x, y, w, h, fn); return w;
  },
  closeBtn(p, x, y, w) {
    const ctx = this.ctx, u = this.u, r = 13 * u, cx = x + w - 2 * u, cy = y + 2 * u;
    const rect = { x: cx - r, y: cy - r, w: r * 2, h: r * 2 }, on = this.inRect(rect);
    ctx.fillStyle = on ? G.PAL.rust : G.PAL.paper; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.6 * u;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = on ? '#fff' : G.PAL.ink; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(cx - 5 * u, cy - 5 * u); ctx.lineTo(cx + 5 * u, cy + 5 * u); ctx.moveTo(cx + 5 * u, cy - 5 * u); ctx.lineTo(cx - 5 * u, cy + 5 * u); ctx.stroke();
    this.hit(p.id, rect.x, rect.y, rect.w, rect.h, () => { p.menu.inject = 'menu'; });
  },
  hoverSlot(pid) {
    const h = this.hot && this.hot[pid]; if (!h) return -1;
    const mx = G.Input.mx, my = G.Input.my; if (mx < 0) return -1;
    if (my < h.hy || my > h.hy + h.sz) return -1;
    const k = Math.floor((mx - h.hx) / (h.sz + h.gap)); if (k < 0 || k >= h.n) return -1;
    const x = h.hx + k * (h.sz + h.gap); return (mx >= x && mx <= x + h.sz) ? k : -1;
  },
  tooltip(p, k, cx, by, hx, tw) {
    const ctx = this.ctx, u = this.u, col = p.id ? G.PAL.p2 : G.PAL.p1;
    const it = p.inv[k];
    const useK = this.keyName(p.id, 'use'), prevK = this.keyName(p.id, 'prev'), nextK = this.keyName(p.id, 'next');
    const lines = [];
    let title = '空栏位', desc = '';
    if (it) {
      const d = G.ITEMS[it.id];
      title = d.name + (it.q ? ' · ' + ['', '银星', '金星'][it.q] : '');
      desc = d.desc || ({ seed: '种在开垦过的地里', crop: '作物', forage: '采集物', fish: '鱼', material: '材料', place: '拿在手上按使用键摆放', food: '吃下恢复体力', animal: '畜产品', artisan: '加工品' }[d.cat] || '');
      if (d.cat === 'seed') { const est = G.Sim.estimateDays(G.S, d.crop); desc = '种在开垦过的地里 · 约 ' + (est > 0 ? est + ' 天' : '很难') + '成熟'; }
    } else desc = '这里还没有东西';
    const w = 250 * u, pad = 10 * u;
    const dl = desc ? this.wrap(desc, w - pad * 2, 11).slice(0, 2) : [];
    const h = (38 + dl.length * 15 + 18) * u;
    let bx = G.clamp(cx - w / 2, 6 * u, this.W - w - 6 * u), byy = by - h;
    this.panel(bx, byy, w, h, { border: col, lw: 1.4 });
    if (it) this.icon(it.id, bx + pad + 13 * u, byy + 20 * u, 26 * u);
    this.text(title + (k === p.sel ? '（当前）' : ''), bx + pad + (it ? 32 * u : 0), byy + 24 * u, 13, G.PAL.ink, 'left', true);
    let yy = byy + 42 * u;
    for (const l of dl) { this.text(l, bx + pad, yy, 11, G.PAL.ink2); yy += 15 * u; }
    const keys = p.id === 0 && k < 9 ? '按 ' + (k + 1) + ' 或 ' + prevK + ' / ' + nextK + ' 切换' : '点击 或 ' + prevK + ' / ' + nextK + ' 切换';
    this.text(keys + ' · ' + useK + ' 使用', bx + pad, byy + h - 9 * u, 11, col, 'left', true);
  },
  fishHUD(p, cx, by) {
    const F = p.fish, u = this.u, ctx = this.ctx;
    const w = 300 * u, h = 74 * u, x = cx - w / 2, y = by - h;
    const k = this.keyName(p.id, 'use');
    if (F.st === 'charge') { this.panel(x, y + 30 * u, w, 44 * u); this.text('蓄力，松开 ' + k + ' 抛竿', x + 14 * u, y + 56 * u, 13); this.bar(x + 160 * u, y + 46 * u, 120 * u, 12 * u, F.power, G.PAL.ochre); return; }
    if (F.st === 'wait' || F.st === 'cast') { this.panel(x, y + 40 * u, w, 34 * u); this.text('等鱼咬钩：浮漂下沉、出现「!」时按 ' + k, cx, y + 62 * u, 12, G.PAL.ink, 'center'); return; }
    if (F.st === 'net') { this.panel(x, y, w, h, { border: G.PAL.rust, lw: 2.4 }); this.text('老青鲤上岸了！队友快去旁边按互动键抄网', cx, y + 30 * u, 13, G.PAL.rust, 'center', true); this.bar(x + 20 * u, y + 46 * u, w - 40 * u, 10 * u, 1 - F.t / 4, G.PAL.rust); return; }
    const f = G.FISH[F.fish];
    this.panel(x, y, w, h);
    this.text(f ? (f.legend ? '传说鱼！' : '有鱼上钩') : '', x + 14 * u, y + 22 * u, 13, G.PAL.ink, 'left', true);
    this.text('按住 ' + k + ' 收线，松开放线', x + w - 14 * u, y + 22 * u, 11, G.PAL.ink2, 'right');
    const gx = x + 14 * u, gy = y + 32 * u, gw = w - 28 * u, gh = 14 * u;
    const [lo, hi] = G.Game.fishZone(p, f ? f.diff : 1);
    ctx.fillStyle = 'rgba(184,80,62,0.2)'; G.rr(ctx, gx, gy, gw, gh, 4 * u); ctx.fill();
    ctx.fillStyle = 'rgba(95,163,156,0.55)'; ctx.fillRect(gx + gw * lo, gy, gw * (hi - lo), gh);
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.2 * u; G.rr(ctx, gx, gy, gw, gh, 4 * u); ctx.stroke();
    const mx = gx + gw * G.clamp(F.ten, 0, 1);
    ctx.fillStyle = F.ten > hi ? G.PAL.red : G.PAL.ink; ctx.beginPath(); ctx.moveTo(mx, gy - 4 * u); ctx.lineTo(mx - 5 * u, gy - 10 * u); ctx.lineTo(mx + 5 * u, gy - 10 * u); ctx.fill(); ctx.fillRect(mx - 1.5 * u, gy, 3 * u, gh);
    this.text('张力', gx, gy + gh + 14 * u, 10, G.PAL.ink2);
    this.bar(gx + 34 * u, gy + gh + 6 * u, gw - 34 * u, 8 * u, F.prog, G.PAL.ochre);
  },

  // ===== 菜单 =====
  TABS: ['背包', '制作', '地图', '技能', '年鉴'],
  openMenu(p, type, obj) {
    p.menu = { type, tab: 0, cur: type === 'shop' ? 1 : 0, sel: null, obj, scroll: 0 };
    p.moving = false;
    if (type === 'inv') G.World.minimapC = G.World.minimap(G.Game.W);
  },
  menuRect(p) {
    const u = this.u, W = this.W, H = this.H;
    const both = G.S.players[0].active && G.S.players[1].active;
    const w = Math.min(both ? W * 0.47 : W * 0.6, 760 * u), h = Math.min(H * 0.66, 560 * u);
    const x = both ? (p.id ? W * 0.75 - w / 2 : W * 0.25 - w / 2) : W / 2 - w / 2;
    return [G.clamp(x, 6 * u, W - w - 6 * u), H * 0.13, w, h];
  },
  menuInput(p) {
    const I = G.Input, id = p.id, m = p.menu, S = G.S;
    if (I.clicked && this.hits && this.hits[id]) { for (let k = this.hits[id].length - 1; k >= 0; k--) { const h = this.hits[id][k]; if (this.inRect(h)) { h.fn(); break; } } }
    if (m.inject) { I.pressed.add(G.KEYS[id][m.inject]); m.inject = null; }
    if (m.type === 'cook') { this.cookInput(p); return; }
    if (m.type === 'breed') { this.breedInput(p); return; }
    if (m.type === 'book') { if (I.hit(id, 'menu') || I.hit(id, 'use') || I.hit(id, 'act')) p.menu = null; return; }
    const dir = I.hit(id, 'left') ? [-1, 0] : I.hit(id, 'right') ? [1, 0] : I.hit(id, 'up') ? [0, -1] : I.hit(id, 'down') ? [0, 1] : null;
    if (I.hit(id, 'menu') || I.hit(id, 'act')) { p.menu = null; G.Audio.sfx('menu'); return; }
    if (m.type === 'inv') {
      if (I.hit(id, 'prev')) { m.tab = (m.tab + 4) % 5; m.cur = 0; m.sel = null; G.Audio.sfx('tick'); }
      if (I.hit(id, 'next')) { m.tab = (m.tab + 1) % 5; m.cur = 0; m.sel = null; G.Audio.sfx('tick'); }
      const tab = this.TABS[m.tab];
      if (tab === '背包') {
        if (dir) { m.cur = G.clamp(m.cur + dir[0] + dir[1] * 4, 0, 11); G.Audio.sfx('tick'); }
        if (I.hit(id, 'use')) {
          if (m.sel === null) { if (p.inv[m.cur]) m.sel = m.cur; }
          else { const a = p.inv[m.sel], b = p.inv[m.cur]; if (b && a && a.id === b.id && a.q === b.q && G.ITEMS[a.id].cat !== 'tool' && m.sel !== m.cur) { b.n += a.n; p.inv[m.sel] = null; } else { p.inv[m.sel] = b; p.inv[m.cur] = a; } m.sel = null; }
          G.Audio.sfx('tick');
        }
        if (I.hit(id, 'undo')) { G.Game.sortInv(p); m.cur = 0; G.Audio.sfx('tick'); }
        if (I.hit(id, 'throw') && p.inv[m.cur]) { const it = p.inv[m.cur]; if (G.ITEMS[it.id].cat !== 'tool') { G.Game.spawnDrop(it.id, it.n, it.q, p.x, p.y + 10, { noPick: 2 }); p.inv[m.cur] = null; } }
      } else if (tab === '制作') {
        if (dir) { m.cur = G.clamp(m.cur + dir[1] + dir[0] * 8, 0, G.RECIPES.length - 1); G.Audio.sfx('tick'); }
        if (I.hit(id, 'use')) this.craft(p, G.RECIPES[m.cur]);
      }
      return;
    }
    if (m.type === 'shop') {
      m.stab = m.stab || 0;
      if (I.hit(id, 'prev') || I.hit(id, 'next')) { m.stab = (m.stab + (I.hit(id, 'next') ? 1 : this.SHOP_TABS.length - 1)) % this.SHOP_TABS.length; m.cur = 1; m.scroll = 0; G.Audio.sfx('tick'); }
      const list = this.shopList(m.stab);
      if (dir) { let c = m.cur; for (let k = 0; k < 12; k++) { c = G.clamp(c + dir[1], 0, list.length - 1); if (list[c].id || list[c].up) break; } m.cur = c; G.Audio.sfx('tick'); }
      const buy = I.hit(id, 'use') || (I.btn(id, 'use') && (m.hold = (m.hold || 0) + 1 / 60) > 0.4 && Math.floor(m.hold * 8) !== Math.floor((m.hold - 1 / 60) * 8));
      if (!I.btn(id, 'use')) m.hold = 0;
      if (buy && list[m.cur] && list[m.cur].up) { this.buyUpgrade(p, list[m.cur].up); return; }
      if (buy && list[m.cur] && list[m.cur].id) {
        const k = list[m.cur].id, price = this.buyPrice(k);
        if (S.money < price) { G.Audio.sfx('no'); G.Game.toast(p.id, '钱不够。'); return; }
        if (G.Game.addItem(p, k, 1, 0) > 0) { G.Game.toast(p.id, '背包满了。'); return; }
        S.money -= price; G.Audio.sfx('coin');
        if (S.tuto && !S.tuto.shop) { S.tuto.shop = true; G.Game.tuto(); }
      }
      return;
    }
    if (m.type === 'chest') {
      const ch = m.obj.items;
      if (dir) { let c = m.cur; const cols = 6; c += dir[0] + dir[1] * cols; m.cur = G.clamp(c, 0, 35); G.Audio.sfx('tick'); }
      if (I.hit(id, 'use')) {
        const fromChest = m.cur < 24;
        const src = fromChest ? ch : p.inv, si = fromChest ? m.cur : m.cur - 24;
        const it = src[si];
        if (!it) return;
        const dst = fromChest ? p.inv : ch;
        let n = it.n;
        for (const s of dst) if (s && s.id === it.id && s.q === it.q && G.ITEMS[it.id].cat !== 'tool' && n) { const k = Math.min(n, 99 - s.n); s.n += k; n -= k; }
        for (let k = 0; k < dst.length && n; k++) if (!dst[k]) { dst[k] = { id: it.id, n, q: it.q }; n = 0; }
        if (n) it.n = n; else src[si] = null;
        G.Audio.sfx('tick');
      }
    }
  },
  craft(p, r) {
    const g = G.Game;
    for (const k in r.need) if (g.count(p, k) < r.need[k]) { G.Audio.sfx('no'); g.toast(p.id, '材料不够。'); return; }
    G.Undo.rec(p, '制作' + G.ITEMS[r.out].name, []);
    for (const k in r.need) g.removeItem(p, k, r.need[k]);
    g.give(p, r.out, r.n, 0); G.Audio.sfx('craft');
    g.toast(p.id, '做好了：' + G.ITEMS[r.out].name + (r.n > 1 ? ' × ' + r.n : ''));
  },
  buyUpgrade(p, t) {
    const up = G.TOOL_UP[t], S = G.S, g = G.Game, lv = g.tlv(p, t);
    if (lv >= up.max) { G.Game.toast(p.id, up.name + '已经满级（Lv.' + up.max + '）。'); G.Audio.sfx('no'); return; }
    const cost = up.costs[lv];
    if (S.money < cost) { G.Audio.sfx('no'); G.Game.toast(p.id, '钱不够，升级' + up.name + '需要 ' + cost + ' 金。'); return; }
    S.money -= cost; p.toolLv[t] = lv + 1;
    G.Audio.sfx('level');
    G.Game.toast(p.id, '升级成功：' + up.name + ' Lv.' + (lv + 1) + ' —— ' + up.desc(lv + 1));
    G.FX.add('spark', p.x, p.y - 24, { n: 12, c: '#F0B54C', sp: 50, life: 0.8 });
  },
  SHOP_TABS: ['当季种子', '材料', '动物与树苗', '宠物用品', '工具升级'],
  shopList(tab) { const full = this.shopListAll(); if (tab === undefined) return full; const name = this.SHOP_TABS[tab]; const out = []; let on = false; for (const e of full) { if (e.h) { on = e.h.startsWith(name); if (on) out.push(e); continue; } if (on) out.push(e); } return out; },
  shopListAll() { const s = G.Game.season; const out = []; const add = (h, ids) => { out.push({ h }); for (const id of ids) out.push({ id }); }; add('当季种子', G.SHOP[s]); add('材料', ['hay', 'compost', 'bait']); add('动物与树苗', ['chick', 'cow', 'sheep', 'sap_apple', 'sap_persimmon', 'sap_peach']); add('宠物用品', ['petbed', 'petbowl', 'pet_food', 'pet_treat', 'pet_ball', 'pet_yarn']); out.push({ h: '工具升级（按你的工具等级）' }); for (const t of G.TOOL_ORDER) out.push({ up: t }); return out; },
  buyPrice(k) { const it = G.ITEMS[k]; return it.buy || G.SHOP_PRICE[k] || it.price * 2; },
  drawMenu(p) {
    const ctx = this.ctx, u = this.u, m = p.menu, S = G.S;
    const [x, y, w, h] = this.menuRect(p);
    const col = p.id ? G.PAL.p2 : G.PAL.p1;
    this.panel(x, y, w, h, { border: col, lw: 2.4 }); this.closeBtn(p, x, y, w);
    const kc = this.keyName(p.id, 'menu');
    if (m.type === 'inv') {
      // 标签
      const tw = w / 5;
      this.TABS.forEach((t, k) => {
        this.hit(p.id, x + k * tw, y + 6 * u, tw, 34 * u, () => { m.tab = k; m.cur = 0; m.sel = null; G.Audio.sfx('tick'); });
        const on = k === m.tab;
        if (on) { ctx.fillStyle = col; ctx.globalAlpha = 0.18; G.rr(ctx, x + k * tw + 6 * u, y + 8 * u, tw - 12 * u, 30 * u, 8 * u); ctx.fill(); ctx.globalAlpha = 1; }
        this.text(t, x + k * tw + tw / 2, y + 29 * u, 15, on ? G.PAL.ink : G.PAL.ink2, 'center', on);
      });
      this.text(this.keyName(p.id, 'prev') + ' / ' + this.keyName(p.id, 'next') + ' 切换  ·  ' + kc + ' 关闭', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
      const tab = this.TABS[m.tab], iy = y + 52 * u;
      if (tab === '背包') this.invTab(p, x, iy, w, h - 70 * u);
      else if (tab === '制作') this.craftTab(p, x, iy, w, h - 70 * u);
      else if (tab === '地图') this.mapTab(p, x, iy, w, h - 70 * u);
      else if (tab === '技能') this.skillTab(p, x, iy, w, h - 70 * u);
      else this.bookTab(p, x, iy, w, h - 70 * u);
      return;
    }
    if (m.type === 'cook') { this.drawCook(p); return; }
    if (m.type === 'breed') { this.drawBreed(p); return; }
    if (m.type === 'book') { this.drawBook(p); return; }
    if (m.type === 'shop') {
      this.text('獾婆婆的杂货铺 · ' + G.SEASONS[G.Game.season] + '季货架', x + 18 * u, y + 30 * u, 16, G.PAL.ink, 'left', true);
      { let tx = x + 14 * u; this.SHOP_TABS.forEach((t, k) => { ctx.font = G.font(12 * u, true); const tw = ctx.measureText(t).width + 18 * u, on = (m.stab || 0) === k, rr = { x: tx, y: y + 38 * u, w: tw, h: 22 * u }, hv = this.inRect(rr); ctx.fillStyle = on ? col : hv ? 'rgba(217,120,62,0.15)' : 'rgba(234,224,205,0.8)'; G.rr(ctx, rr.x, rr.y, rr.w, rr.h, 7 * u); ctx.fill(); this.text(t, tx + tw / 2, y + 54 * u, 12, on ? '#fff' : G.PAL.ink, 'center', true); this.hit(p.id, rr.x, rr.y, rr.w, rr.h, () => { m.stab = k; m.cur = 1; m.scroll = 0; G.Audio.sfx('tick'); }); tx += tw + 6 * u; }); }
      this.text('持有 ' + S.money + ' 金', x + w - 18 * u, y + 30 * u, 14, G.PAL.ink, 'right', true);
      const list = this.shopList(m.stab || 0), rh = 34 * u, hh = 24 * u;
      const top = y + 66 * u, avail = h - 86 * u;
      let st = G.clamp(m.scroll || 0, 0, list.length - 1);
      if (m.cur < st) st = m.cur;
      for (let k = st; k <= m.cur; k++) { /* 保证当前项可见 */ }
      let total = 0, end = st;
      while (end < list.length) { const hgt = list[end].h ? hh : rh; if (total + hgt > avail) break; total += hgt; end++; }
      while (m.cur >= end && st < m.cur) { st++; total = 0; end = st; while (end < list.length) { const hgt = list[end].h ? hh : rh; if (total + hgt > avail) break; total += hgt; end++; } }
      m.scroll = st;
      let ry = top;
      for (let k = st; k < end; k++) {
        const e = list[k];
        if (!e.h) { const yy = ry; this.hit(p.id, x + 10 * u, yy, w * 0.58, rh - 4 * u, () => { if (m.cur === k) m.inject = 'use'; else { m.cur = k; G.Audio.sfx('tick'); } }); }
        if (e.h) { this.text('— ' + e.h + ' —', x + 18 * u, ry + 16 * u, 12, G.PAL.rust, 'left', true); ry += hh; continue; }
        if (e.up) {
          const up = G.TOOL_UP[e.up], lv = G.Game.tlv(p, e.up), maxed = lv >= up.max, cost = maxed ? 0 : up.costs[lv];
          if (k === m.cur) { ctx.fillStyle = col; ctx.globalAlpha = 0.16; G.rr(ctx, x + 10 * u, ry, w * 0.58, rh - 4 * u, 6 * u); ctx.fill(); ctx.globalAlpha = 1; }
          this.icon(e.up, x + 30 * u, ry + rh / 2 - 2 * u, 28 * u);
          this.text(up.name + '  Lv.' + lv + (maxed ? '（已满级）' : ' → Lv.' + (lv + 1)), x + 50 * u, ry + 21 * u, 14, G.PAL.ink, 'left', true);
          if (!maxed) this.text(cost + ' 金', x + w * 0.58, ry + 21 * u, 13, S.money >= cost ? G.PAL.ink : G.PAL.red, 'right');
          ry += rh; continue;
        }
        const id = e.id, it = G.ITEMS[id];
        if (k === m.cur) { ctx.fillStyle = col; ctx.globalAlpha = 0.16; G.rr(ctx, x + 10 * u, ry, w * 0.58, rh - 4 * u, 6 * u); ctx.fill(); ctx.globalAlpha = 1; }
        this.icon(id, x + 30 * u, ry + rh / 2 - 2 * u, 28 * u);
        this.text(it.name, x + 50 * u, ry + 21 * u, 14);
        this.text(this.buyPrice(id) + ' 金', x + w * 0.58, ry + 21 * u, 13, S.money >= this.buyPrice(id) ? G.PAL.ink : G.PAL.red, 'right');
        ry += rh;
      }
      const curE = list[m.cur];
      if (curE && curE.up) {
        const dw = w * 0.35;
        const up = G.TOOL_UP[curE.up], lv = G.Game.tlv(p, curE.up), maxed = lv >= up.max;
        this.icon(curE.up, x + w * 0.62 + 22 * u, y + 76 * u, 40 * u);
        this.text(up.name + ' · 当前 Lv.' + lv, x + w * 0.62, y + 122 * u, 15, G.PAL.ink, 'left', true);
        let ly = y + 146 * u;
        for (const l of this.wrap('当前：' + up.desc(lv), dw, 12)) { this.text(l, x + w * 0.62, ly, 12, G.PAL.ink2); ly += 19 * u; }
        ly += 4 * u;
        for (const l of this.wrap(maxed ? '已经满级，不用再升了。' : '升级后：' + up.desc(lv + 1) + '。价格 ' + up.costs[lv] + ' 金，只升你自己的工具。', dw, 12)) { this.text(l, x + w * 0.62, ly, 12, maxed ? G.PAL.ink2 : G.PAL.rust); ly += 19 * u; }
        this.text(this.keyName(p.id, 'use') + ' 升级 · ' + kc + ' 离开', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
        return;
      }
      if (!curE || !curE.id) { this.text(this.keyName(p.id, 'use') + ' 买一份（按住连买）· ' + this.keyName(p.id, 'prev') + '/' + this.keyName(p.id, 'next') + ' 换分类 · 鼠标点一下选中、再点一下购买 · ' + kc + ' 离开', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right'); return; }
      const id = curE.id, it = G.ITEMS[id];
      const dx = x + w * 0.62, dw = w * 0.35;
      let lines = [];
      if (it.cat === 'seed') { const c = G.CROPS[it.crop]; const est = G.Sim.estimateDays(S, it.crop); lines = ['适合季节：' + c.seasons.map(s => G.SEASONS[s]).join('、'), '基础温度 ' + c.base + '°C，适温 ' + c.ref + '°C', '按当前气候约 ' + (est > 0 ? est + ' 天' : '很难') + '成熟', '耐霜：' + { none: '不耐霜', light: '耐轻霜（-4°C）', hardy: '耐寒' }[c.frost], '科属：' + c.fam + (c.regrow ? ' · 可连续采收' : '')]; if (c.vern) lines.push('需要冬天低温春化，来年开春才抽穗/分瓣'); if (c.windPollinate) lines.push('风媒授粉：至少 4 株挨着种'); if (c.pollinate) lines.push('附近有蜂箱或向日葵，品质更好'); if (c.fixN) lines.push('豆科：收获后肥力 +15'); if (c.frostSweet) lines.push('经霜后更甜'); }
      else lines = this.wrap(it.desc || '', dw, 12);
      this.text(it.name, dx, y + 70 * u, 15, G.PAL.ink, 'left', true);
      lines.forEach((l, k) => this.text(l, dx, y + 96 * u + k * 20 * u, 12, G.PAL.ink2));
      this.text(this.keyName(p.id, 'use') + ' 买一份（按住连买）· ' + this.keyName(p.id, 'prev') + '/' + this.keyName(p.id, 'next') + ' 换分类 · 鼠标点一下选中、再点一下购买 · ' + kc + ' 离开', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
      return;
    }
    if (m.type === 'chest') {
      this.text('箱子', x + 18 * u, y + 28 * u, 15, G.PAL.ink, 'left', true);
      const sz = Math.min(46 * u, (w - 40 * u) / 6 - 6 * u);
      const draw = (arr, k0, gy, label) => {
        this.text(label, x + 18 * u, gy - 8 * u, 12, G.PAL.ink2);
        arr.forEach((it, k) => {
          const cx = x + 18 * u + (k % 6) * (sz + 6 * u), cy = gy + Math.floor(k / 6) * (sz + 6 * u);
          const on = m.cur === k0 + k;
          this.hit(p.id, cx, cy, sz, sz, () => { m.cur = k0 + k; m.inject = 'use'; });
          ctx.fillStyle = on ? '#FFF9EA' : 'rgba(234,224,205,0.7)'; G.rr(ctx, cx, cy, sz, sz, 6 * u); ctx.fill();
          ctx.strokeStyle = on ? col : 'rgba(74,59,46,0.35)'; ctx.lineWidth = (on ? 2.4 : 1) * u; G.rr(ctx, cx, cy, sz, sz, 6 * u); ctx.stroke();
          if (it) { this.icon(it.id, cx + sz / 2, cy + sz / 2, sz * 0.9); if (it.n > 1) this.text(String(it.n), cx + sz - 3 * u, cy + sz - 4 * u, 11, G.PAL.ink, 'right', true); }
        });
      };
      draw(m.obj.items, 0, y + 56 * u, '箱子里');
      draw(p.inv, 24, y + 56 * u + 4 * (sz + 6 * u) + 30 * u, '背包');
      this.text(this.keyName(p.id, 'use') + ' 移动整组 · ' + kc + ' 关闭', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
    }
  },
  invTab(p, x, y, w, h) {
    const ctx = this.ctx, u = this.u, m = p.menu;
    const col = p.id ? G.PAL.p2 : G.PAL.p1;
    const sz = Math.min(62 * u, (w * 0.5) / 4 - 8 * u);
    for (let k = 0; k < 12; k++) {
      const cx = x + 20 * u + (k % 4) * (sz + 8 * u), cy = y + 10 * u + Math.floor(k / 4) * (sz + 8 * u), it = p.inv[k];
      const on = m.cur === k;
      this.hit(p.id, cx, cy, sz, sz, () => { m.cur = k; m.inject = 'use'; });
      ctx.fillStyle = m.sel === k ? 'rgba(217,164,65,0.35)' : on ? '#FFF9EA' : 'rgba(234,224,205,0.7)'; G.rr(ctx, cx, cy, sz, sz, 8 * u); ctx.fill();
      ctx.strokeStyle = on ? col : 'rgba(74,59,46,0.35)'; ctx.lineWidth = (on ? 2.6 : 1) * u; G.rr(ctx, cx, cy, sz, sz, 8 * u); ctx.stroke();
      if (it) { this.icon(it.id, cx + sz / 2, cy + sz / 2, sz * 0.86); if (it.n > 1) this.text(String(it.n), cx + sz - 4 * u, cy + sz - 5 * u, 13, G.PAL.ink, 'right', true); this.qualityStar(cx + 9 * u, cy + 9 * u, it.q, 6 * u); }
    }
    const it = p.inv[m.cur], dx = x + w * 0.56, dw = w * 0.4;
    { const by = y + 3 * (sz + 8 * u) + 16 * u; let bx = x + 20 * u; bx += this.btn(p, bx, by, '整理背包 (' + this.keyName(p.id, 'undo') + ')', () => { m.inject = 'undo'; }) + 8 * u; this.btn(p, bx, by, '丢在地上 (' + this.keyName(p.id, 'throw') + ')', () => { m.inject = 'throw'; });
      this.text('点格子选中，再点另一格交换位置；也可用 ' + this.keyName(p.id, 'use') + ' 键', x + 20 * u, by + 46 * u, 11, G.PAL.ink2); }
    if (!it) { this.text('空', dx, y + 30 * u, 14, G.PAL.ink2); return; }
    const d = G.ITEMS[it.id];
    this.icon(it.id, dx + 26 * u, y + 34 * u, 48 * u);
    this.text(d.name, dx + 60 * u, y + 32 * u, 17, G.PAL.ink, 'left', true);
    this.text({ tool: '工具', seed: '种子', crop: '作物', forage: '采集物', fish: '鱼', material: '材料', place: '可摆放', food: '料理', animal: '畜产品', artisan: '加工品', petcare: '宠物用品' }[d.cat] + (it.q ? ' · ' + ['', '银星', '金星'][it.q] : ''), dx + 60 * u, y + 52 * u, 12, G.PAL.ink2);
    let ly = y + 86 * u;
    const lines = [];
    if (d.desc) lines.push(...this.wrap(d.desc, dw, 12));
    if (d.cat === 'seed') { const est = G.Sim.estimateDays(G.S, d.crop); lines.push('按当前气候约 ' + (est > 0 ? est + ' 天' : '很难') + '成熟。'); if (d.bred) { const v = G.S.varieties && G.S.varieties[d.crop]; lines.push(v ? '品种「' + v.name + '」第' + v.gen + '代：' + G.Game.traitText(v) + '（产量每级 +1 个，生长每级 +8%，耐霜每级多抗 2°C）' : '选育种（还没有品种记录）'); } }
    if (d.energy) lines.push('可以吃：体力 +' + d.energy);
    if (d.price && d.cat !== 'tool') lines.push('售价：' + G.Sim.sellPrice(G.S, it.id, it.q) + ' 金（今日行情）');
    if (it.id === 'can') lines.push('水量：' + p.water + ' / ' + G.Game.waterMax(p) + '（水壶 Lv.' + G.Game.tlv(p, 'can') + '）');
    if (G.TOOL_UP[it.id]) { const lv = G.Game.tlv(p, it.id); lines.push('工具等级 Lv.' + lv + '：' + G.TOOL_UP[it.id].desc(lv) + (lv < G.TOOL_UP[it.id].max ? '（杂货铺可升级）' : '（已满级）')); }
    for (const l of lines) { this.text(l, dx, ly, 12, G.PAL.ink); ly += 20 * u; }
  },
  craftTab(p, x, y, w, h) {
    const ctx = this.ctx, u = this.u, m = p.menu, g = G.Game;
    const col = p.id ? G.PAL.p2 : G.PAL.p1;
    const rh = Math.min(38 * u, (h - 20 * u) / 8);
    const cw = (w - 30 * u) / 2;
    G.RECIPES.forEach((r, k) => {
      const cx = x + 12 * u + Math.floor(k / 8) * cw, cy = y + (k % 8) * rh;
      const can = Object.keys(r.need).every(q => g.count(p, q) >= r.need[q]);
      this.hit(p.id, cx, cy, cw - 8 * u, rh - 3 * u, () => { if (m.cur === k) m.inject = 'use'; else { m.cur = k; G.Audio.sfx('tick'); } });
      if (k === m.cur) { ctx.fillStyle = col; ctx.globalAlpha = 0.16; G.rr(ctx, cx, cy, cw - 8 * u, rh - 3 * u, 6 * u); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.globalAlpha = can ? 1 : 0.5;
      this.icon(r.out, cx + 18 * u, cy + rh / 2, rh * 0.8);
      this.text(G.ITEMS[r.out].name + (r.n > 1 ? ' ×' + r.n : ''), cx + 38 * u, cy + rh * 0.62, 13, G.PAL.ink, 'left', true);
      const need = Object.keys(r.need).map(q => G.ITEMS[q].name + ' ' + g.count(p, q) + '/' + r.need[q]).join('  ');
      this.text(need, cx + cw - 14 * u, cy + rh * 0.62, 11, can ? '#4F7C78' : G.PAL.red, 'right');
      ctx.globalAlpha = 1;
    });
    const r = G.RECIPES[m.cur], d = G.ITEMS[r.out];
    if (d.desc) { const ls = this.wrap(d.desc, w - 40 * u, 11); ls.slice(0, 2).forEach((l, k) => this.text(l, x + 16 * u, y + h - 26 * u + k * 16 * u, 11, G.PAL.ink2)); }
  },
  mapTab(p, x, y, w, h) {
    const ctx = this.ctx, u = this.u, S = G.S;
    const mm = G.World.minimapC || (G.World.minimapC = G.World.minimap(G.Game.W));
    const k = Math.min((w - 30 * u) / G.MAP_W, (h - 20 * u) / G.MAP_H);
    const mx = x + (w - G.MAP_W * k) / 2, my = y + 6 * u;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(mm, mx, my, G.MAP_W * k, G.MAP_H * k);
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.4 * u; ctx.strokeRect(mx, my, G.MAP_W * k, G.MAP_H * k);
    const lab = (s, tx, ty) => { ctx.font = G.font(12 * u, true); ctx.textAlign = 'center'; ctx.lineWidth = 3 * u; ctx.strokeStyle = G.PAL.paper; ctx.strokeText(s, mx + tx * k, my + ty * k); ctx.fillStyle = G.PAL.ink; ctx.fillText(s, mx + tx * k, my + ty * k); };
    lab('农场', 110, 74); lab('溪谷村', 34, 72); lab('湖', 146, 22); lab('湖心岛', 157, 30); lab('山地', 26, 18); lab('海滩·滩涂', 120, 128); lab('东林', 172, 80);
    for (const q of S.players) if (q.active) { const px = mx + q.x / 32 * k, py = my + q.y / 32 * k; ctx.fillStyle = q.id ? G.PAL.p2 : G.PAL.p1; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.arc(px, py, 5 * u, 0, 7); ctx.fill(); ctx.stroke(); }
  },
  skillTab(p, x, y, w, h) {
    const u = this.u, g = G.Game, S = G.S;
    const names = { farm: '种植', forage: '采集', fish: '钓鱼', mine: '采石', chop: '伐木' };
    let yy = y + 20 * u;
    this.text(p.name + ' 的技能（每级体力消耗 -4%）', x + 20 * u, yy, 14, G.PAL.ink, 'left', true); yy += 26 * u;
    for (const k in names) {
      const lv = g.level(p, k), xp = p.skills[k] || 0, a = g.LV[lv], b = g.LV[Math.min(10, lv + 1)];
      this.text(names[k], x + 20 * u, yy + 10 * u, 13);
      this.bar(x + 70 * u, yy, w * 0.34, 11 * u, lv >= 10 ? 1 : (xp - a) / (b - a), p.id ? G.PAL.p2 : G.PAL.p1, lv + ' 级');
      yy += 26 * u;
    }
    yy += 8 * u;
    this.text('默契 ' + S.combo, x + 20 * u, yy, 14, '#4F7C78', 'left', true); yy += 22 * u;
    for (const [v, s] of [[20, '并肩奔跑：两人靠近时奔跑不耗体力'], [50, '同步作息：两人一起睡，次日体力 +10'], [100, '心有灵犀：传说鱼更常出现']]) { this.text((S.combo >= v ? '● ' : '○ ') + v + '  ' + s, x + 20 * u, yy, 12, S.combo >= v ? G.PAL.ink : G.PAL.ink2); yy += 19 * u; }
    let ry = y + 20 * u; const rx = x + w * 0.56;
    this.text('村民能做什么', rx, ry, 14, G.PAL.ink, 'left', true); ry += 24 * u;
    for (const k in G.NPCS) { const n = G.NPCS[k]; this.text(n.name + ' · ' + n.role, rx, ry, 12, G.PAL.ink, 'left', true); ry += 17 * u; for (const l of this.wrap(n.fn, w * 0.4, 11)) { this.text(l, rx, ry, 11, G.PAL.ink2); ry += 15 * u; } ry += 6 * u; }
    this.text('宠物', rx, ry, 14, G.PAL.ink, 'left', true); ry += 22 * u;
    for (const pet of S.pets) { for (const l of this.wrap(G.Game.petStatusText(pet), w * 0.4, 12)) { this.text(l, rx, ry, 12); ry += 17 * u; } ry += 4 * u; }
  },
  bookTab(p, x, y, w, h) {
    const u = this.u, S = G.S;
    this.text('鱼类图鉴', x + 20 * u, y + 20 * u, 14, G.PAL.ink, 'left', true);
    let k = 0;
    for (const f in G.FISH) {
      const fx = x + 20 * u + (k % 2) * w * 0.25, fy = y + 44 * u + Math.floor(k / 2) * 21 * u;
      const got = S.stats.fish[f];
      this.text((got ? G.FISH[f].name + ' ' + got + 'cm' : '？？？'), fx, fy, 12, got ? G.PAL.ink : G.PAL.ink2);
      k++;
    }
    const rx = x + w * 0.56; let ry = y + 20 * u;
    this.text('第 ' + S.year + ' 年 年鉴', rx, ry, 14, G.PAL.ink, 'left', true); ry += 26 * u;
    const L = [
      '赤松 出货收入：' + S.stats.shipped[0] + ' 金', '白芽 出货收入：' + S.stats.shipped[1] + ' 金',
      '赤松 收获作物：' + S.stats.crops[0], '白芽 收获作物：' + S.stats.crops[1],
      '默契累计：' + S.stats.combos,
      '最大的鱼：' + (S.stats.bestFish ? G.FISH[S.stats.bestFish.fish].name + ' ' + S.stats.bestFish.size + 'cm（' + S.players[S.stats.bestFish.by].name + '）' : '还没有'),
      '真实度：' + G.REALISM[S.realism].name
    ];
    for (const l of L) { this.text(l, rx, ry, 12); ry += 21 * u; }
    if (S.quests && S.quests.length) { ry += 6 * u; this.text('今日委托（交到布告栏）', rx, ry, 14, G.PAL.ink, 'left', true); ry += 20 * u; for (const q of S.quests) { for (const l of this.wrap((q.done ? '✓ ' : '· ') + G.Game.questText(q), w * 0.4, 11)) { this.text(l, rx, ry, 11, q.done ? '#4F7C78' : G.PAL.ink2); ry += 15 * u; } } }
  },

  houseInput(p) {
    const I = G.Input, id = p.id, m = p.menu, S = G.S, g = G.Game;
    const dir = I.hit(id, 'up') ? -1 : I.hit(id, 'down') ? 1 : 0;
    const leave = () => { p.inHouse = false; p.menu = null; p.resting = false; const [dx, dy] = g.W.places.houseDoor; p.x = dx * 32 + 16; p.y = dy * 32 + 26; p.dir = 0; G.Audio.sfx('door'); };
    if (m.tab === 'main') {
      if (dir) { m.cur = (m.cur + dir + 5) % 5; G.Audio.sfx('tick'); }
      if (I.hit(id, 'menu')) { leave(); return; }
      if (I.hit(id, 'use') || I.hit(id, 'act')) {
        if (m.cur === 0) { p.resting = true; p.menu = null; g.checkSleep(); if (!g.trans) g.say(p, '躺下了，等队友也来睡。', 2); }
        else if (m.cur === 1) { m.tab = 'cook'; m.cur = 0; }
        else if (m.cur === 2) { m.tab = 'breed'; m.cur = 0; }
        else if (m.cur === 3) { m.tab = 'book'; }
        else leave();
        G.Audio.sfx('menu');
      }
      return;
    }
    if (m.tab === 'breed') {
      const L = g.breedList(p);
      if (dir && L.length) { m.cur = (m.cur + dir + L.length) % L.length; G.Audio.sfx('tick'); }
      if (I.hit(id, 'menu') || I.hit(id, 'act')) { m.tab = 'main'; m.cur = 2; return; }
      if (I.hit(id, 'use') && L.length) g.breed(p, L[Math.min(m.cur, L.length - 1)].type);
      return;
    }
    if (m.tab === 'cook') {
      const R = g.COOK;
      if (dir) { m.cur = (m.cur + dir + R.length) % R.length; G.Audio.sfx('tick'); }
      if (I.hit(id, 'menu') || I.hit(id, 'act')) { m.tab = 'main'; m.cur = 1; return; }
      if (I.hit(id, 'use')) g.cook(p, R[m.cur]);
      return;
    }
    if (m.tab === 'book') { if (I.hit(id, 'menu') || I.hit(id, 'use') || I.hit(id, 'act')) { m.tab = 'main'; m.cur = 2; } }
  },
  drawHouse(p) {
    const ctx = this.ctx, u = this.u, m = p.menu, col = p.id ? G.PAL.p2 : G.PAL.p1;
    const [x, y, w, h] = this.menuRect(p);
    this.panel(x, y, w, h, { border: col, lw: 2.4 }); this.closeBtn(p, x, y, w);
    const im = G.Assets.imgs['o_interior'];
    const ih = h * 0.6, iw = w - 16 * u;
    if (im) {
      ctx.save(); G.rr(ctx, x + 8 * u, y + 8 * u, iw, ih - 8 * u, 8 * u); ctx.clip();
      const k = Math.max(iw / im.width, (ih - 8 * u) / im.height), sw = iw / k, sh = (ih - 8 * u) / k;
      ctx.drawImage(im, (im.width - sw) / 2, (im.height - sh) * 0.45, sw, sh, x + 8 * u, y + 8 * u, iw, ih - 8 * u);
      ctx.restore();
    }
    const tag = s => { ctx.font = G.font(14 * u, true); const tw = ctx.measureText(s).width + 22 * u; this.panel(x + 12 * u, y + 10 * u, tw, 28 * u, { lw: 1.2 }); this.text(s, x + 23 * u, y + 30 * u, 14, G.PAL.ink, 'left', true); };
    tag(p.name + '的小屋');
    const by = y + ih + 4 * u;
    if (m.tab === 'main') {
      const opts = ['睡觉（两人都躺下就过夜）', '做饭（灶台）', '选育留种（培育自己的作物品种）', '看年鉴', '出门'];
      opts.forEach((o, k) => {
        const oy = by + k * 30 * u;
        if (k === m.cur) { ctx.fillStyle = col; ctx.globalAlpha = 0.16; G.rr(ctx, x + 12 * u, oy, w - 24 * u, 27 * u, 6 * u); ctx.fill(); ctx.globalAlpha = 1; }
        this.text((k === m.cur ? '▸ ' : '   ') + o, x + 24 * u, oy + 20 * u, 14, k === m.cur ? G.PAL.ink : G.PAL.ink2, 'left', k === m.cur);
      });
      this.text('↑↓ 选择 · ' + this.keyName(p.id, 'use') + ' 确认 · ' + this.keyName(p.id, 'menu') + ' 出门', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
    } else if (m.tab === 'breed') {
      tag('选育留种 · 同种作物两份，至少一份银星以上');
      const L = G.Game.breedList(p), S = G.S;
      if (!L.length) {
        this.text('背包里没有可以选育的作物。', x + 18 * u, by + 26 * u, 13, G.PAL.ink2);
        this.text('条件：同一种作物有 2 份以上，且其中至少 1 份是银星或金星。', x + 18 * u, by + 48 * u, 11, G.PAL.ink2);
        this.text('收获时多照料（肥力高的地、选育品种）更容易出高星。', x + 18 * u, by + 66 * u, 11, G.PAL.ink2);
      } else {
        L.forEach((e, k) => {
          const oy = by + k * 36 * u; const c = G.CROPS[e.type];
          if (k === m.cur) { ctx.fillStyle = col; ctx.globalAlpha = 0.16; G.rr(ctx, x + 12 * u, oy, w - 24 * u, 32 * u, 6 * u); ctx.fill(); ctx.globalAlpha = 1; }
          this.icon(e.type, x + 32 * u, oy + 16 * u, 26 * u);
          this.text(c.name + ' ×' + e.n + '（银星以上 ' + e.hi + '）', x + 52 * u, oy + 20 * u, 13, G.PAL.ink, 'left', true);
          const v = S.varieties && S.varieties[e.type];
          this.text(v ? '现有品种「' + v.name + '」第' + v.gen + '代 ' + G.Game.traitText(v) : '还没有品种', x + w * 0.5, oy + 20 * u, 11, G.PAL.ink2);
        });
      }
      this.text('↑↓ 选择 · ' + this.keyName(p.id, 'use') + ' 选育（消耗 2 份，得 4 颗选育种） · ' + this.keyName(p.id, 'menu') + ' 返回', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
    } else if (m.tab === 'cook') {
      tag('灶台 · 做饭');
      G.Game.COOK.forEach((r, k) => {
        const oy = by + k * 34 * u;
        if (k === m.cur) { ctx.fillStyle = col; ctx.globalAlpha = 0.16; G.rr(ctx, x + 12 * u, oy, w - 24 * u, 30 * u, 6 * u); ctx.fill(); ctx.globalAlpha = 1; }
        this.icon(r.out, x + 32 * u, oy + 15 * u, 26 * u);
        this.text(r.name, x + 52 * u, oy + 20 * u, 14, G.PAL.ink, 'left', true);
        this.text(r.desc, x + 132 * u, oy + 20 * u, 11, G.PAL.ink2);
      });
      this.text('↑↓ 选择 · ' + this.keyName(p.id, 'use') + ' 做一份 · ' + this.keyName(p.id, 'menu') + ' 返回', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
    } else {
      const S = G.S; let ry = by + 14 * u;
      tag('第 ' + S.year + ' 年 年鉴'); ry += 24 * u;
      const L = ['赤松 出货 ' + S.stats.shipped[0] + ' 金 · 收获 ' + S.stats.crops[0] + ' 个', '白芽 出货 ' + S.stats.shipped[1] + ' 金 · 收获 ' + S.stats.crops[1] + ' 个', '默契累计 ' + S.stats.combos + ' · 当前默契 ' + S.combo, '最大的鱼：' + (S.stats.bestFish ? G.FISH[S.stats.bestFish.fish].name + ' ' + S.stats.bestFish.size + 'cm（' + S.players[S.stats.bestFish.by].name + '）' : '还没有')];
      for (const l of L) { this.text(l, x + 18 * u, ry, 12, G.PAL.ink); ry += 19 * u; }
      this.text(this.keyName(p.id, 'menu') + ' 返回', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
    }
  },

  // ===== 房间里的三个面板：灶台做饭 / 圆桌选育 / 书架年鉴 =====
  cookInput(p) {
    const I = G.Input, id = p.id, m = p.menu, R = G.Game.COOK;
    const dir = I.hit(id, 'up') ? -1 : I.hit(id, 'down') ? 1 : 0;
    if (I.hit(id, 'menu') || I.hit(id, 'act')) { p.menu = null; G.Audio.sfx('menu'); return; }
    if (dir) { m.cur = (m.cur + dir + R.length) % R.length; G.Audio.sfx('tick'); }
    if (I.hit(id, 'use')) G.Game.cook(p, R[m.cur]);
  },
  breedInput(p) {
    const I = G.Input, id = p.id, m = p.menu, L = G.Game.breedList(p);
    const dir = I.hit(id, 'up') ? -1 : I.hit(id, 'down') ? 1 : 0;
    if (I.hit(id, 'menu') || I.hit(id, 'act')) { p.menu = null; G.Audio.sfx('menu'); return; }
    if (dir && L.length) { m.cur = (m.cur + dir + L.length) % L.length; G.Audio.sfx('tick'); }
    if (I.hit(id, 'use') && L.length) G.Game.breed(p, L[Math.min(m.cur, L.length - 1)].type);
  },
  drawCook(p) {
    const ctx = this.ctx, u = this.u, m = p.menu, col = p.id ? G.PAL.p2 : G.PAL.p1, S = G.S;
    const [x, y, w, h] = this.menuRect(p);
    this.panel(x, y, w, h, { border: col, lw: 2.4 }); this.closeBtn(p, x, y, w);
    const kc = this.keyName(p.id, 'menu'), ku = this.keyName(p.id, 'use');
    const bothIn = S.players[0].inHouse && S.players[1].inHouse && S.players[1].active;
    const R = G.Game.COOK;
    const nOk = R.filter(r => G.Game.canCook(p, r) && (!r.both || bothIn)).length;
    this.text('灶台 · 做饭', x + 18 * u, y + 30 * u, 16, G.PAL.ink, 'left', true);
    this.text('现在能做 ' + nOk + ' 道', x + w - 18 * u, y + 30 * u, 12, G.PAL.ink2, 'right');
    const rh = 34 * u, top = y + 42 * u, avail = h - 66 * u, vis = Math.max(1, Math.floor(avail / rh));
    let st = G.clamp(m.scroll || 0, 0, Math.max(0, R.length - 1));
    if (m.cur < st) st = m.cur;
    if (m.cur >= st + vis) st = m.cur - vis + 1;
    st = G.clamp(st, 0, Math.max(0, R.length - vis));
    m.scroll = st;
    for (let k = st; k < Math.min(R.length, st + vis); k++) {
      const r = R[k], oy = top + (k - st) * rh, ok = G.Game.canCook(p, r) && (!r.both || bothIn);
      this.hit(p.id, x + 10 * u, oy, w - 20 * u, rh - 3 * u, () => { if (m.cur === k) m.inject = 'use'; else { m.cur = k; G.Audio.sfx('tick'); } });
      if (k === m.cur) { ctx.fillStyle = col; ctx.globalAlpha = 0.16; G.rr(ctx, x + 10 * u, oy, w - 20 * u, rh - 3 * u, 6 * u); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.globalAlpha = ok ? 1 : 0.52;
      this.icon(r.out, x + 30 * u, oy + rh / 2 - 2 * u, 28 * u);
      this.text(r.name, x + 50 * u, oy + 21 * u, 14, G.PAL.ink, 'left', true);
      let nx = x + w * 0.31;
      for (const req of r.need) { const have = G.Game.countReq(p, req); const t = req.label + ' ' + Math.min(have, req.n) + '/' + req.n; this.text(t, nx, oy + 21 * u, 11, have >= req.n ? '#4F7C78' : G.PAL.red); nx += ctx.measureText(t).width + 10 * u; }
      this.text('+' + (G.ITEMS[r.out].energy || 0) + ' 体力' + (r.both ? ' · 双人' : ''), x + w - 14 * u, oy + 21 * u, 11, G.PAL.ink2, 'right');
      ctx.globalAlpha = 1;
    }
    this.text('↑↓ 选择 · ' + ku + ' 做一份 · ' + kc + ' 离开灶台', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
  },
  drawBreed(p) {
    const ctx = this.ctx, u = this.u, m = p.menu, col = p.id ? G.PAL.p2 : G.PAL.p1, S = G.S;
    const [x, y, w, h] = this.menuRect(p);
    this.panel(x, y, w, h, { border: col, lw: 2.4 }); this.closeBtn(p, x, y, w);
    const kc = this.keyName(p.id, 'menu'), ku = this.keyName(p.id, 'use');
    this.text('圆桌 · 选育留种', x + 18 * u, y + 30 * u, 16, G.PAL.ink, 'left', true);
    this.text('同种作物两份，至少一份银星以上', x + w - 18 * u, y + 30 * u, 12, G.PAL.ink2, 'right');
    const L = G.Game.breedList(p);
    if (!L.length) {
      this.text('背包里没有可以选育的作物。', x + 20 * u, y + 78 * u, 14, G.PAL.ink2);
      this.text('条件：同一种作物有 2 份以上，且其中至少 1 份是银星或金星。', x + 20 * u, y + 106 * u, 12, G.PAL.ink2);
      this.text('品质高的两份一起选育（如金星×金星）更容易提升性状。', x + 20 * u, y + 128 * u, 12, G.PAL.ink2);
    } else {
      L.forEach((e, k) => {
        const oy = y + 52 * u + k * 38 * u, c = G.CROPS[e.type];
        this.hit(p.id, x + 12 * u, oy, w - 24 * u, 34 * u, () => { if (m.cur === k) m.inject = 'use'; else { m.cur = k; G.Audio.sfx('tick'); } });
        if (k === m.cur) { ctx.fillStyle = col; ctx.globalAlpha = 0.16; G.rr(ctx, x + 12 * u, oy, w - 24 * u, 34 * u, 6 * u); ctx.fill(); ctx.globalAlpha = 1; }
        this.icon(e.type, x + 32 * u, oy + 17 * u, 28 * u);
        this.text(c.name + ' ×' + e.n + '（银星以上 ' + e.hi + '）', x + 52 * u, oy + 22 * u, 13, G.PAL.ink, 'left', true);
        const v = S.varieties && S.varieties[e.type];
        this.text(v ? '现有品种「' + v.name + '」第' + v.gen + '代 ' + G.Game.traitText(v) : '还没有品种', x + w * 0.52, oy + 22 * u, 11, G.PAL.ink2);
      });
    }
    this.text('↑↓ 选择 · ' + ku + ' 选育（消耗 2 份，得 4 颗选育种） · ' + kc + ' 离开', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
  },
  drawBook(p) {
    const ctx = this.ctx, u = this.u, col = p.id ? G.PAL.p2 : G.PAL.p1, S = G.S;
    const [x, y, w, h] = this.menuRect(p);
    this.panel(x, y, w, h, { border: col, lw: 2.4 }); this.closeBtn(p, x, y, w);
    this.text('书架 · 第 ' + S.year + ' 年 年鉴', x + 18 * u, y + 30 * u, 16, G.PAL.ink, 'left', true);
    let ry = y + 64 * u;
    const L = [
      '赤松：出货 ' + S.stats.shipped[0] + ' 金 · 收获 ' + S.stats.crops[0] + ' 个',
      '白芽：出货 ' + S.stats.shipped[1] + ' 金 · 收获 ' + S.stats.crops[1] + ' 个',
      '默契累计 ' + S.stats.combos + ' · 当前默契 ' + S.combo,
      '最大的鱼：' + (S.stats.bestFish ? G.FISH[S.stats.bestFish.fish].name + ' ' + S.stats.bestFish.size + 'cm（' + S.players[S.stats.bestFish.by].name + '）' : '还没有'),
      '已钓到的鱼：' + Object.keys(S.stats.fish).length + ' / ' + Object.keys(G.FISH).length + ' 种'
    ];
    for (const l of L) { this.text(l, x + 20 * u, ry, 13, G.PAL.ink); ry += 24 * u; }
    ry += 6 * u;
    this.text('今日委托（交到布告栏）', x + 20 * u, ry, 13, G.PAL.ink, 'left', true); ry += 22 * u;
    for (const q of (S.quests || [])) { for (const l of this.wrap((q.done ? '✓ ' : '· ') + G.Game.questText(q), w - 44 * u, 12)) { this.text(l, x + 20 * u, ry, 12, q.done ? '#4F7C78' : G.PAL.ink2); ry += 18 * u; } }
    this.text(this.keyName(p.id, 'menu') + ' 离开', x + w - 12 * u, y + h - 10 * u, 11, G.PAL.ink2, 'right');
  },

  // ===== 睡前结算 =====
  drawSleep() {
    const T = G.Game.trans, ctx = this.ctx, W = this.W, H = this.H, u = this.u, S = G.S;
    let a = T.phase === 'out' ? Math.min(1, T.t / 1.1) : T.phase === 'in' ? Math.max(0, 1 - T.t) : 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(30,34,58,' + a + ')'; ctx.fillRect(0, 0, W, H);
    if (T.phase !== 'card') return;
    const w = 560 * u, h = 380 * u, x = W / 2 - w / 2, y = H / 2 - h / 2;
    this.panel(x, y, w, h);
    const s = G.Game.season;
    this.text('第' + S.year + '年 · ' + G.SEASONS[s] + ' · 第 ' + G.Sim.dom(S) + ' 天 早上', W / 2, y + 44 * u, 20, G.PAL.ink, 'center', true);
    this.text('昨日出货收入：' + T.summary.earned + ' 金', W / 2, y + 84 * u, 16, G.PAL.ink, 'center');
    let yy = y + 122 * u;
    for (const e of T.summary.events.slice(0, 6)) { for (const l of this.wrap(e, w - 60 * u, 13)) { this.text(l, W / 2, yy, 13, G.PAL.ink2, 'center'); yy += 22 * u; } }
    this.text('今天：' + G.WEATHERS[S.weather].name + '，日均 ' + Math.round(S.tMean) + '°C，最低 ' + Math.round(S.tMin) + '°C', W / 2, y + h - 74 * u, 14, G.PAL.ink, 'center');
    this.text('明天预报：' + G.WEATHERS[S.forecast].name + '   ·   已自动存档', W / 2, y + h - 50 * u, 13, G.PAL.ink2, 'center');
    if (T.t > 1.2) this.text('按 F 或 . 开始新的一天', W / 2, y + h - 18 * u, 13, G.PAL.rust, 'center', true);
  }
};