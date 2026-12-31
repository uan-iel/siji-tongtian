'use strict';
// ===== 四季同田 · 手绘水彩小地图（替换原来的像素小地图） =====
(function () {
  const T = G.T, K = 4; // 每格 4 像素
  function sig(w) { return w.chunkVer + ':' + w.soil.size + ':' + w.objs.size + ':' + w.flat.size + ':' + (G.Game ? G.Game.season : 0) + ':' + w.snow; }
  G.World.minimap = function (w, force) {
    const now = G.Game ? G.Game.time : 0, s = sig(w);
    if (w._pm && (w._pmSig === s || (!force && now - (w._pmT || 0) < 8))) return w._pm;
    w._pm = this.prettyMap(w); w._pmSig = s; w._pmT = now;
    return w._pm;
  };
  G.World.prettyMap = function (w) {
    const MW = G.MAP_W, MH = G.MAP_H, PW = MW * K, PH = MH * K;
    const F = this.fields(w), col = this.colors(w), nz = this.noises(w);
    const c = G.canvas(PW, PH), ctx = c.getContext('2d');
    const img = ctx.createImageData(PW, PH), d = img.data;
    const bil = (arr, fx, fy) => {
      fx = G.clamp(fx - 0.5, 0, MW - 1.001); fy = G.clamp(fy - 0.5, 0, MH - 1.001);
      const ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, i = iy * MW + ix;
      return arr[i] * (1 - u) * (1 - v) + arr[i + 1] * u * (1 - v) + arr[i + MW] * (1 - u) * v + arr[i + MW + 1] * u * v;
    };
    const pale = cc => G.mix(cc, [246, 240, 226], 0.18);
    for (let py = 0; py < PH; py++) for (let px = 0; px < PW; px++) {
      const wx0 = (px + 0.5) / K, wy0 = (py + 0.5) / K;
      const wx = wx0 + (nz.a(wx0 * 0.35, wy0 * 0.35) - 0.5) * 0.9, wy = wy0 + (nz.b(wx0 * 0.35, wy0 * 0.35) - 0.5) * 0.9;
      const fw = bil(F.water, wx, wy);
      let cc;
      if (fw > 0.5) {
        const tx = G.clamp(wx | 0, 0, MW - 1), ty = G.clamp(wy | 0, 0, MH - 1), b = w.wb[ty * MW + tx];
        const frozen = w.frozen && (b === G.WB.LAKE || b === G.WB.POND);
        const depth = G.clamp((fw - 0.5) * 2.4, 0, 1);
        cc = frozen ? col.ice : G.mix(col[T.SHALLOW], col[T.DEEP], depth * 0.9);
      } else {
        const tx = G.clamp(Math.floor(wx - 0.5), 0, MW - 2), ty = G.clamp(Math.floor(wy - 0.5), 0, MH - 2), i = ty * MW + tx;
        let best = T.GRASS, bv = -1;
        for (const t of [w.terr[i], w.terr[i + 1], w.terr[i + MW], w.terr[i + MW + 1]]) { if (t === T.SHALLOW || t === T.DEEP) continue; const v = bil(F[t], wx, wy) * (t === T.DIRT ? 1.15 : 1); if (v > bv) { bv = v; best = t; } }
        if (bv < 0) best = T.SAND;
        cc = col[best];
        if (fw > 0.3) cc = G.shade(cc, -0.14 * (fw - 0.3) / 0.2);
      }
      const bl = nz.c.fbm(wx0 * 0.08, wy0 * 0.08, 3);
      cc = G.shade(pale(cc), (bl - 0.5) * 0.2 + (G.hash(px, py, 5) - 0.5) * 0.03);
      const p = (py * PW + px) * 4; d[p] = cc[0]; d[p + 1] = cc[1]; d[p + 2] = cc[2]; d[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // 纸纹
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.55;
    ctx.fillStyle = ctx.createPattern(G.Art.paperTex(), 'repeat'); ctx.fillRect(0, 0, PW, PH);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // 水岸墨线（行进方格，半格一取样）
    const st = 0.5, GW = Math.ceil(MW / st) + 1, GH = Math.ceil(MH / st) + 1, g = new Float32Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = i * st, y = j * st; g[j * GW + i] = bil(F.water, x + (nz.a(x * 0.35, y * 0.35) - 0.5) * 0.9, y + (nz.b(x * 0.35, y * 0.35) - 0.5) * 0.9); }
    ctx.strokeStyle = 'rgba(74,59,46,0.75)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath();
    const L = 0.5, ip = (a, b) => (L - a) / (b - a), S = st * K;
    for (let j = 0; j < GH - 1; j++) for (let i = 0; i < GW - 1; i++) {
      const a = g[j * GW + i], b = g[j * GW + i + 1], cq = g[(j + 1) * GW + i + 1], e = g[(j + 1) * GW + i];
      const code = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (cq > L ? 2 : 0) | (e > L ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const px = i * S, py = j * S;
      const top = [px + S * ip(a, b), py], right = [px + S, py + S * ip(b, cq)], bot = [px + S * ip(e, cq), py + S], left = [px, py + S * ip(a, e)];
      const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
      switch (code) { case 1: case 14: seg(left, bot); break; case 2: case 13: seg(bot, right); break; case 3: case 12: seg(left, right); break; case 4: case 11: seg(top, right); break; case 5: seg(left, top); seg(bot, right); break; case 6: case 9: seg(top, bot); break; case 7: case 8: seg(left, top); break; case 10: seg(left, bot); seg(top, right); break; }
    }
    ctx.stroke();
    // 水面小波纹
    ctx.strokeStyle = 'rgba(246,240,226,0.6)'; ctx.lineWidth = 0.8;
    for (let y = 2; y < MH; y += 3) for (let x = (y % 2) * 2; x < MW; x += 4) if (w.terr[G.idx(x, y)] === T.DEEP && G.hash(x, y, 31) < 0.4) { ctx.beginPath(); ctx.arc(x * K + 2, y * K + 2, 2.4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    // 耕地、路、桥
    for (const [i] of w.soil) { const x = i % MW, y = (i / MW) | 0; ctx.fillStyle = w.crops.has(i) ? '#7E8F58' : '#9C7A57'; G.rr(ctx, x * K + 0.3, y * K + 0.3, K - 0.6, K - 0.6, 1.2); ctx.fill(); }
    for (const [i, f] of w.flat) { const x = i % MW, y = (i / MW) | 0; ctx.fillStyle = f === 'channel' ? '#86B2AD' : (f === 'bridge' || f === 'bridge0') ? '#B48C62' : '#C9AE84'; ctx.fillRect(x * K, y * K, K, K); }
    // 树（小树冠）、石头
    const trees = [], rocks = [], bigs = [];
    for (const o of w.objs.values()) {
      if (o.t === 'tree' && o.stage >= 2) trees.push(o);
      else if (o.t === 'rock' || o.t === 'boulder') rocks.push(o);
      else if (o.t === 'building' || (o.t === 'place' && (o.kind === 'coop' || o.kind === 'barn' || o.kind === 'well')) || o.t === 'festival') bigs.push(o);
    }
    trees.sort((a, b) => a.y - b.y);
    const season = G.Game ? G.Game.season : 0, snow = w.snow > 0;
    const leaf = snow ? '#E7ECEB' : ['#7FA06A', '#6F9A5E', '#C8853E', '#8E9A86'][season], pine = snow ? '#DDE6E6' : '#557C66';
    for (const o of trees) {
      const x = o.x * K + K / 2 + (G.hash(o.x, o.y, 41) - 0.5) * K * 0.9, y = o.y * K + K / 2 + (G.hash(o.x, o.y, 42) - 0.5) * K * 0.9, r = (o.stage === 3 ? 2.4 : 1.8) + G.hash(o.x, o.y, 43) * 0.8;
      ctx.fillStyle = 'rgba(52,40,30,0.18)'; ctx.beginPath(); ctx.ellipse(x + 0.6, y + 1.4, r, r * 0.55, 0, 0, 7); ctx.fill();
      ctx.fillStyle = o.kind === 'pine' ? pine : o.kind === 'fruit' && o.fruitReady ? '#C9643E' : leaf;
      ctx.beginPath(); if (o.kind === 'pine') { ctx.moveTo(x, y - r * 1.4); ctx.lineTo(x + r, y + r * 0.7); ctx.lineTo(x - r, y + r * 0.7); ctx.closePath(); } else ctx.arc(x, y - 0.5, r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(74,59,46,0.45)'; ctx.lineWidth = 0.6; ctx.stroke();
    }
    ctx.fillStyle = '#A99F8C';
    for (const o of rocks) { ctx.beginPath(); ctx.arc(o.x * K + K * o.w / 2, o.y * K + K * o.h / 2, o.t === 'boulder' ? 3 : 1.3, 0, 7); ctx.fill(); }
    // 建筑：用原画的小缩略图
    const IMG = { house: 'o_house', shop: 'o_shop', nhouse: 'o_house', coop: 'o_coop', barn: 'o_barn', well: 'o_well' };
    for (const o of bigs) {
      const nm = o.t === 'festival' ? 'o_stall' : IMG[o.kind] || null, im = nm && G.Assets.imgs[nm];
      const cx = (o.x + o.w / 2) * K, by = (o.y + o.h) * K;
      if (im) { const hh = Math.max(o.w, o.h) * K * 1.35, ww = hh * im.width / im.height; ctx.fillStyle = 'rgba(52,40,30,0.22)'; ctx.beginPath(); ctx.ellipse(cx, by - 1, ww * 0.42, 2.4, 0, 0, 7); ctx.fill(); ctx.drawImage(im, cx - ww / 2, by - hh, ww, hh); }
      else if (o.t === 'board') { ctx.fillStyle = '#B48C62'; ctx.fillRect(cx - 3, by - 6, 6, 5); }
    }
    // 外框：纸边晕染
    const gr = ctx.createRadialGradient(PW / 2, PH / 2, Math.min(PW, PH) * 0.38, PW / 2, PH / 2, Math.max(PW, PH) * 0.62);
    gr.addColorStop(0, 'rgba(120,96,70,0)'); gr.addColorStop(1, 'rgba(120,96,70,0.22)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, PW, PH);
    c.k = K;
    return c;
  };
})();
