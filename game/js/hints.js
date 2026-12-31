'use strict';
// ===== 四季同田 · 交互指引：根据面向的格子，提示该用什么工具、按什么键 =====
G.Hints = {
  toolSlot(p, id) { return p.inv.findIndex(s => s && s.id === id); },
  mk(p, x, y, tool, text, extra) {
    const slot = tool ? this.toolSlot(p, tool) : -1;
    const held = G.Game.held(p);
    const selected = tool ? !!(held && held.id === tool) : true;
    return Object.assign({ tx: x, ty: y, tool, text, slot, selected, name: tool ? G.ITEMS[tool].name : '' }, extra || {});
  },
  // 返回最佳建议：先看面朝的那一格，没有再找身边四格
  suggest(p) {
    const g = G.Game, W = g.W, S = g.S;
    if (!W || !S || p.inHouse || p.fish) return null;
    const held = g.held(p), heldId = held ? held.id : null;
    const [fx, fy] = g.target(p);
    let r = this.tileHint(p, W, S, fx, fy, heldId, true);
    if (r) return r;
    const px = Math.floor(p.x / 32), py = Math.floor((p.y - 4) / 32);
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
      r = this.tileHint(p, W, S, px + dx, py + dy, heldId, false);
      if (r) return r;
    }
    return null;
  },
  tileHint(p, W, S, x, y, heldId, strict) {
    if (!G.inMap(x, y)) return null;
    const i = G.idx(x, y), o = G.World.objAt(W, x, y), cr = W.crops.get(i), so = W.soil.get(i), f = W.flat.get(i);
    const season = G.Game.season, H = this.mk.bind(this, p, x, y);
    if (o) {
      switch (o.t) {
        case 'tree': return H('axe', o.stage >= 2 ? '砍树' : '砍树苗');
        case 'stump': return H('axe', '挖树桩');
        case 'bush': return (season === 1 && o.berries !== false) ? H(null, '摘树莓', { act: true }) : H('axe', '砍灌木');
        case 'rock': return H('pick', '敲石头');
        case 'boulder': return H('pick', '敲大石头（两人一起）', { coop: true });
        case 'log': return H('axe', '锯原木（两人一起）', { coop: true });
        case 'weed': return H('scythe', '割杂草');
        case 'forage': return (o.tide && G.Sim.tide(S) > 0.55) ? null : H(null, '捡' + G.ITEMS[o.item].name, { act: true });
        case 'building': return H(null, o.kind === 'house' ? '回家（睡觉 / 做饭）' : o.kind === 'shop' ? '进杂货铺' : '敲门', { act: true });
        case 'board': return H(null, '看 / 交委托', { act: true });
        case 'bin': return H(null, '装箱出货', { act: true });
        case 'festival': return H(null, o.done ? '节日摊位' : '参加' + o.name, { act: true });
        case 'site': return H(null, '敲打建造', { act: true });
        case 'place':
          if (o.kind === 'chest') return H(null, '打开箱子', { act: true });
          if (o.kind === 'campfire') return H(null, '烤东西', { act: true });
          if (o.kind === 'jar') return H(null, o.ready ? '取出' + G.ITEMS[o.out].name : (o.input ? '腌制中' : '放入食材腌制'), { act: true });
          if (o.kind === 'beehive') return H(null, (o.days || 0) >= 4 ? '取蜂蜜' : '蜂箱', { act: true });
          if (o.kind === 'coop') return H(null, o.eggs ? '捡鸡蛋' : '鸡舍（喂干草 / 放小鸡）', { act: true });
          if (o.kind === 'barn') return H(null, o.milk ? '取牛奶' : o.wool ? '剪羊毛' : '畜棚（喂干草 / 放牛羊）', { act: true });
          if (o.kind === 'well') return H('can', '打水', { soft: true });
          return null;
      }
    }
    if (cr) {
      const st = G.Sim.cropStage(cr);
      if (cr.dead) return H('pick', '清理枯苗');
      if (st === 4) return H(null, '收获', { act: true });
      if (so && so.w < 20) return H('can', '浇水');
      return null;
    }
    if (so) {
      if (so.w < 20) return H('can', '浇水');
      if (heldId && G.ITEMS[heldId].cat === 'seed') return null;
      return H('pick', '收回耕地');
    }
    if (f === 'channel' && W.wetChannels && W.wetChannels.has(i)) return H('can', '打水', { soft: true });
    if (G.World.isWaterTile(W, x, y)) {
      if (G.World.isIce(W, x, y)) return S.holes.includes(i) ? H('rod', '冰钓') : H('pick', '凿冰洞');
      return H('rod', '钓鱼');
    }
    if (strict && heldId === 'hoe' && !o && !f && G.World.tillable(W, x, y)) return H('hoe', '开垦');
    return null;
  }
};