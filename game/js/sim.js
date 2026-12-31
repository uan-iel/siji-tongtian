'use strict';
// ===== 四季同田 · 世界规则模拟 =====
G.Sim = {
  newState(seed, realism) {
    const S = {
      v: 1, seed, day: 1, year: 1, minutes: 360, money: 500, realism: realism || 'standard',
      dayLen: 840, weather: 'sunny', tomorrow: 'cloudy', forecast: 'cloudy',
      tMean: 5, tMin: -1, coldRun: 0, combo: 0, comboLog: [], saturation: {}, quests: [], plantedToday: 0, varieties: {}, tuto: { till: false, plant: false, water: false, shop: false, ship: false, sleep: false, done: false },
      friends: {}, talked: {}, gifted: {}, stats: { shipped: [0, 0], fish: {}, bestFish: null, crops: [0, 0], combos: 0 },
      log: [], players: [], pets: [], coopAnimals: {}, holes: [], vol: 0.8, music: 0.6, lastSnap: 0, rngDay: 0
    };
    G.S = S;
    this.rollTemps(S);
    this.makeQuests(S);
    S.weather = 'sunny';
    S.tomorrow = this.nextWeather(S, 'sunny', S.day + 1);
    S.forecast = this.makeForecast(S);
    return S;
  },
  season(S) { return Math.floor(((S.day - 1) % 112) / 28); },
  dom(S) { return ((S.day - 1) % 28) + 1; },
  doy(S) { return ((S.day - 1) % 112) + 1; },
  rollTemps(S) {
    const r = G.rng(S.seed * 31 + S.day * 7);
    const base = G.climateMean(this.doy(S));
    S.tMean = Math.round((base + (r() + r() - 1) * 4) * 10) / 10;
    S.tMin = Math.round((S.tMean - 6 + (r() - 0.5) * 2) * 10) / 10;
  },
  tempNow(S) {
    const h = S.minutes / 60;
    return S.tMean + 6 * Math.sin(2 * Math.PI * (h - 8) / 24) - (S.weather === 'rain' || S.weather === 'storm' ? 2 : 0);
  },
  nextWeather(S, prev, day) {
    const r = G.rng(S.seed * 13 + day * 101);
    const s = Math.floor(((day - 1) % 112) / 28);
    if (r() < 0.42 && G.WEATHER_P[s][prev] > 0) return prev;
    const P = G.WEATHER_P[s];
    let tot = 0; for (const k in P) tot += P[k];
    let x = r() * tot;
    for (const k in P) { x -= P[k]; if (x <= 0) return k; }
    return 'sunny';
  },
  makeForecast(S) {
    const r = G.rng(S.seed * 17 + S.day * 3);
    if (r() < 0.85) return S.tomorrow;
    const s = this.season(S), keys = Object.keys(G.WEATHER_P[s]).filter(k => G.WEATHER_P[s][k] > 0);
    return keys[Math.floor(r() * keys.length)];
  },
  // 日出日落与天光（0 = 正午，1 = 最暗）
  darkness(S) {
    const s = this.season(S), [rise, set] = G.SUN[s];
    const h = S.minutes / 60;
    let d;
    if (h < rise - 1) d = 1; else if (h < rise + 0.3) d = 1 - (h - rise + 1) / 1.3;
    else if (h < set - 0.8) d = 0; else if (h < set + 1.2) d = (h - set + 0.8) / 2; else d = 1;
    d = G.clamp(d, 0, 1);
    const moon = Math.abs(this.dom(S) - 14) / 14; // 0 满月
    let night = 0.62 + moon * 0.14;
    let wx = { rain: 0.16, storm: 0.24, fog: 0.08, cloudy: 0.05, snow: 0.06 }[S.weather] || 0;
    return { night: d * night, day: wx * (1 - d), total: d * night + wx * (1 - d) };
  },
  tide(S) { // 0 低潮 1 高潮，每天两次
    const h = S.minutes / 60 + this.dom(S) * 0.8;
    return 0.5 + 0.5 * Math.cos(2 * Math.PI * h / 12.4);
  },
  isRaining(S) { return S.weather === 'rain' || S.weather === 'storm'; },

  // 估算种子在当前气候下的成熟天数
  estimateDays(S, type) {
    const c = G.CROPS[type];
    let g = 0, vern = 0, d = S.day;
    for (let k = 0; k < 120; k++) {
      const T = G.climateMean(((d + k - 1) % 112) + 1);
      if (c.vern && vern < c.vern) { if (T < 6) vern++; continue; }
      g += this.growth(c, T);
      if (g >= c.days) return k + 1;
    }
    return -1;
  },
  growth(c, T) {
    let r = G.clamp((T - c.base) / (c.ref - c.base), 0, 1.25);
    if (T > c.tmax) r *= 0.5;
    return r;
  },
  cropStage(cr) {
    const c = G.CROPS[cr.type];
    if (cr.dead) return 4;
    const f = cr.g / c.days;
    let st = 0;
    for (let k = 0; k < G.CROP_STAGE.length; k++) if (f >= G.CROP_STAGE[k]) st = k;
    if (c.vern && cr.vern < c.vern && st > 2) st = 2;
    return st;
  },
  frostLimit(c) { return c.frost === 'none' ? 0 : c.frost === 'light' ? -4 : -14; },

  near(w, x, y, r, pred) {
    for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) {
      if (!G.inMap(xx, yy)) continue;
      const o = G.World.objAt(w, xx, yy);
      if (o && pred(o)) return o;
    }
    return null;
  },

  // ===== 夜间结算 =====
  endDay(S, w, passedOut) {
    const R = G.REALISM[S.realism];
    const ev = [];
    const s = this.season(S);
    const rained = this.isRaining(S);
    // 1 出货
    let earned = 0;
    const bin = [...w.objs.values()].find(o => o.t === 'bin');
    if (bin && bin.items.length) {
      for (const it of bin.items) {
        const price = this.sellPrice(S, it.id, it.q) * it.n;
        earned += price;
        S.saturation[it.id] = (S.saturation[it.id] || 0) + it.n;
        S.stats.shipped[it.by || 0] += price;
      }
      bin.items = [];
    }
    S.money += earned;
    // 2 水渠：从水源连通
    this.updateChannels(w);
    // 3 作物
    let frostKill = 0, dryKill = 0;
    for (const [i, cr] of w.crops) {
      if (cr.dead) continue;
      const c = G.CROPS[cr.type];
      const soil = w.soil.get(i);
      const wet = rained || (soil && soil.w >= 20);
      // 霜冻
      const tr = cr.tr || null;
      if (S.tMin < this.frostLimit(c) - 2 * ((tr && tr.h) || 0)) { cr.dead = true; frostKill++; continue; }
      if (S.tMin < 0 && c.frostSweet && this.cropStage(cr) >= 3) cr.frosted = true;
      // 春化
      if (c.vern && cr.vern < c.vern) { if (S.tMean < 6) cr.vern++; }
      if (wet) {
        cr.dry = 0;
        if (!(c.vern && cr.vern < c.vern)) {
          let gr = this.growth(c, S.tMean) * (cr.sick ? 0.8 : 1) * (1 + (cr.bonus || 0)) * (1 + 0.08 * ((tr && tr.s) || 0));
          if (soil) gr *= 0.75 + soil.f / 200;
          cr.g = Math.min(c.days, cr.g + gr);
        } else cr.g = Math.min(c.days * 0.5, cr.g + this.growth(c, S.tMean) * 0.6);
        if (c.bolt && S.tMean > c.tmax && cr.g >= c.days * 0.75) cr.bolted = true;
      } else {
        cr.dry++;
        if (cr.dry >= R.dryDays) { cr.dead = true; dryKill++; }
      }
    }
    if (frostKill) ev.push('夜里结了霜，冻死了 ' + frostKill + ' 株不耐霜的作物。');
    if (dryKill) ev.push(dryKill + ' 株作物缺水枯死了。');
    // 4 土壤
    const evap = rained ? 0 : (S.weather === 'cloudy' || S.weather === 'fog' ? 12 : 22) + Math.max(0, S.tMean) * 1.1 + (S.weather === 'windy' ? 10 : 0);
    const toDel = [];
    for (const [i, so] of w.soil) {
      so.w = rained ? 100 : Math.max(0, so.w - evap);
      if (w.crops.has(i)) so.idle = 0;
      else if (++so.idle > 10) toDel.push(i);
    }
    for (const i of toDel) w.soil.delete(i);
    // 水渠浇灌（早上生效）
    for (const [i, f] of w.flat) {
      if (f !== 'channel' || !w.wetChannels || !w.wetChannels.has(i)) continue;
      const x = i % G.MAP_W, y = (i / G.MAP_W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = G.idx(x + dx, y + dy), so = w.soil.get(j);
        if (so) so.w = 100;
      }
    }
    // 5 树木生长、果实
    const r = G.rng(S.seed + S.day * 977);
    for (const o of w.objs.values()) {
      if (o.t === 'tree') {
        o.age = (o.age || 0) + 1;
        if (o.kind === 'fruit') {
          const ft = G.FRUIT_TREES[o.fruit];
          if (o.stage < 3 && o.age >= ft.grow * (o.stage + 1) / 3) o.stage++;
          if (o.stage === 3 && s === ft.season && !o.fruitReady && r() < 0.5) o.fruitReady = true;
          if (s !== ft.season) o.fruitReady = false;
        } else if (o.stage < 3 && s !== 3 && r() < 0.12) { o.stage++; o.hp = [1, 3, 5, 8][o.stage]; }
      } else if (o.t === 'bush') { if (s === 1 && o.berries === false && r() < 0.35) o.berries = true; }
      else if (o.t === 'place' && o.kind === 'beehive') { if (s !== 3) o.days = (o.days || 0) + 1; }
      else if (o.t === 'place' && o.kind === 'jar' && o.input && !o.ready) { o.days = (o.days || 0) + 1; if (o.days >= (o.input === 'milk' ? 3 : 2)) o.ready = true; }
    }
    // 6 杂草蔓延（农场范围）与森林自然更新
    const weeds = [];
    for (const o of w.objs.values()) if (o.t === 'weed' && w.region[G.idx(o.x, o.y)] === 1) weeds.push(o);
    if (s !== 3) for (const o of weeds) {
      if (r() < 0.08) {
        const x = o.x + r.int(-1, 1), y = o.y + r.int(-1, 1);
        if (G.inMap(x, y) && w.free && this.freeTile(w, x, y)) G.World.addObj(w, 'weed', x, y, 1, 1, { v: r.int(0, 2) });
      }
    }
    for (let k = 0; k < 30; k++) {
      const x = r.int(1, G.MAP_W - 2), y = r.int(1, G.MAP_H - 2), i = G.idx(x, y);
      if (w.terr[i] === G.T.FOREST && w.region[i] === 0 && this.freeTile(w, x, y) && r() < 0.3) G.World.addObj(w, 'tree', x, y, 1, 1, { kind: y < 55 ? 'pine' : 'oak', stage: 0, hp: 1, age: 0 });
    }
    // 7 采集物刷新
    this.spawnForage(S, w, r, rained);
    // 8 鸡舍
    const dl = G.SUN[s][1] - G.SUN[s][0];
    for (const o of w.objs.values()) if (o.t === 'place' && o.kind === 'coop') {
      o.eggs = o.eggs || 0;
      const lamp = this.near(w, o.x + 1, o.y + 1, 4, q => q.t === 'place' && q.kind === 'lamp');
      for (const ch of o.chickens || []) {
        let fed = false;
        if (s !== 3 && !rained && ch.grazed) fed = true;
        else if (o.hay > 0) { o.hay--; fed = true; }
        ch.grazed = false;
        if (!fed) { ch.mood = Math.max(0, (ch.mood || 50) - 15); continue; }
        ch.age = (ch.age || 0) + 1;
        if (ch.age < 5) continue;
        const p = (dl >= 12 || lamp) ? 0.95 : 0.3;
        if (r() < p) { o.eggs++; if ((ch.mood || 50) >= 90 && ch.petted) o.eggQ = 2; else if ((ch.mood || 50) >= 75) o.eggQ = Math.max(o.eggQ || 0, 1); }
      }
      for (const ch of o.chickens || []) { if (!ch.petted) ch.mood = Math.max(0, (ch.mood || 50) - 3); ch.petted = false; }
      // 孵蛋：7 天出壳
      if (o.incub) {
        o.incub.days = (o.incub.days || 0) + 1;
        if (o.incub.days >= 7) {
          if ((o.chickens || []).length < 6) { o.chickens.push({ name: '小鸡' + (o.chickens.length + 1), mood: 70, age: 0 }); ev.push('鸡舍里的蛋孵出了一只小鸡！'); }
          else ev.push('蛋孵好了，可鸡舍满了，小鸡没地方住。');
          o.incub = null;
        }
      }
    }
    // 8b 畜棚：奶牛产奶、绵羊长毛
    for (const o of w.objs.values()) if (o.t === 'place' && o.kind === 'barn') {
      o.animals = o.animals || []; o.hay = o.hay || 0; o.milk = o.milk || 0; o.wool = o.wool || 0;
      const winter = s === 3, rained2 = this.isRaining(S);
      for (const a of o.animals) {
        let fed = false;
        if (!winter && !rained2 && S.weather !== 'snow' && a.grazed) fed = true;
        else if (o.hay > 0) { o.hay--; fed = true; }
        a.grazed = false;
        if (!fed) { a.mood = Math.max(0, (a.mood || 50) - 15); continue; }
        a.mood = Math.min(100, (a.mood || 50) + 4);
        a.age = (a.age || 0) + 1;
        if (a.age < 5) continue;
        const q = (a.mood >= 90 && a.petted) ? 2 : a.mood >= 75 ? 1 : 0;
        if (a.kind === 'cow') { o.milk++; o.milkQ = Math.max(o.milkQ || 0, q); }
        else if (a.kind === 'sheep') { a.wool = (a.wool || 0) + 1; if (a.wool >= 7) { o.wool++; a.wool = 0; o.woolQ = Math.max(o.woolQ || 0, q); } }
      }
      for (const a of o.animals) { if (!a.petted) a.mood = Math.max(0, (a.mood || 50) - 3); else a.mood = Math.min(100, a.mood + 2); a.petted = false; }
      // 生崽：同种两头成年、心情都 ≥70，且畜棚有空位，怀孕 10 天后出生
      if (!o.preg && o.animals.length < 4 && s !== 3) for (const kind of ['cow', 'sheep']) {
        const ad = o.animals.filter(a => a.kind === kind && a.age >= 5 && a.mood >= 70);
        if (ad.length >= 2 && r() < 0.15) { o.preg = { kind, days: 0 }; ev.push('畜棚里的' + (kind === 'cow' ? '奶牛' : '绵羊') + '怀上宝宝了，大约 10 天后出生。'); break; }
      }
      if (o.preg) {
        o.preg.days++;
        if (o.preg.days >= 10) {
          if (o.animals.length < 4) { const k = o.preg.kind; o.animals.push({ kind: k, v: Math.floor(r() * 2), name: (k === 'cow' ? '小牛' : '小羊') + (o.animals.length + 1), mood: 70, age: 0, wool: 0, baby: true }); ev.push('畜棚里出生了一只' + (k === 'cow' ? '小牛' : '小羊') + '！养 5 天就长大了。'); }
          o.preg = null;
        }
      }
    }
    // 9 宠物
    if (G.Game && G.Game.petNight) G.Game.petNight(S, w, ev);

    // 10 市场饱和恢复
    for (const k in S.saturation) { S.saturation[k] *= 0.85; if (S.saturation[k] < 0.5) delete S.saturation[k]; }
    S.talked = {}; S.gifted = {};
    // 11 推进一天
    S.day++;
    const ns = this.season(S);
    if (ns !== s) ev.push('进入' + G.SEASONS[ns] + '季。');
    if (S.day % 7 === 0) ev.push('提醒：按 Esc →「导出存档」备份一份，换电脑或清理浏览器也不怕丢。');
    if (ns === 0 && s === 3) S.year++;
    S.weather = S.tomorrow;
    if (ns === 3 && S.weather === 'rain') S.weather = 'snow';
    if (ns !== 3 && S.weather === 'snow') S.weather = 'rain';
    this.rollTemps(S);
    if (S.weather === 'snow' && S.tMean > 3) S.weather = 'rain';
    if (S.weather === 'rain' && S.tMean < 0) S.weather = 'snow';
    S.tomorrow = this.nextWeather(S, S.weather, S.day + 1);
    S.forecast = this.makeForecast(S);
    // 雪与结冰
    const oldSnow = w.snow, oldFrozen = w.frozen;
    if (S.weather === 'snow') w.snow = 3;
    else if (w.snow > 0 && (S.tMean > 2 || ns !== 3)) w.snow = Math.max(0, w.snow - (S.tMean > 5 ? 3 : 1));
    S.coldRun = S.tMean < -1 ? S.coldRun + 1 : 0;
    if (S.coldRun >= 3) w.frozen = true;
    if (w.frozen && S.tMean > 3) w.frozen = false;
    if (w.frozen !== oldFrozen) ev.push(w.frozen ? '连续几天严寒，湖面和池塘冻住了。可以走上去，用镐凿洞冰钓。' : '湖面化冻了。');
    if ((oldSnow > 0) !== (w.snow > 0) || w.frozen !== oldFrozen || ns !== s) w.chunkVer++;
    S.holes = [];
    // 12 委托与每日计数
    S.plantedToday = 0;
    this.makeQuests(S);
    if (S.tuto && !S.tuto.sleep) { S.tuto.sleep = true; S.tutoDone = true; }
    S.minutes = 360;
    for (const p of S.players) { p.stamina = passedOut && passedOut.includes(p.id) ? p.maxSt * 0.5 : p.maxSt; p.warmth = 100; }
    S.crowsPlanned = false;
    return { earned, events: ev };
  },
  freeTile(w, x, y) {
    const i = G.idx(x, y), t = w.terr[i];
    if (w.occ[i] || w.flat.has(i) || w.soil.has(i)) return false;
    if (t === G.T.SHALLOW || t === G.T.DEEP || t === G.T.DIRT || t === G.T.PLAZA || t === G.T.MUD) return false;
    if (G.Game && G.Game.playerOnTile(x, y)) return false;
    return true;
  },
  spawnForage(S, w, r, rained) {
    const s = this.season(S);
    let cnt = 0;
    for (const o of w.objs.values()) if (o.t === 'forage') cnt++;
    const max = 70;
    for (let k = 0; k < 400 && cnt < max; k++) {
      const x = r.int(1, G.MAP_W - 2), y = r.int(1, G.MAP_H - 2), i = G.idx(x, y), t = w.terr[i];
      if (w.region[i] === 1 || w.region[i] === 2) continue;
      if (!this.freeTile(w, x, y) && !(t === G.T.SAND || t === G.T.MUD)) continue;
      if (w.occ[i]) continue;
      let item = null;
      if (t === G.T.FOREST) { const L = G.FORAGE[s].forest; item = L[Math.floor(r() * L.length)]; if (item === 'mushroom' && !rained && r() < 0.6) item = null; }
      else if (t === G.T.GRASS && r() < 0.5) { const L = G.FORAGE[s].grass; item = L[Math.floor(r() * L.length)]; }
      else if (t === G.T.SAND && r() < 0.5) item = 'shell';
      else if (t === G.T.MUD && r() < 0.6) item = 'clam';
      if (item === 'pinecone') item = r() < 0.5 ? 'pinecone' : 'winterroot';
      if (!item) continue;
      G.World.addObj(w, 'forage', x, y, 1, 1, { item, tide: t === G.T.MUD });
      cnt++;
    }
  },
  updateChannels(w) {
    const wet = new Set(), q = [];
    for (const [i, f] of w.flat) {
      if (f !== 'channel') continue;
      const x = i % G.MAP_W, y = (i / G.MAP_W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (!G.inMap(xx, yy)) continue;
        const o = G.World.objAt(w, xx, yy);
        if ((G.World.isWaterTile(w, xx, yy) && !G.World.isIce(w, xx, yy)) || (o && o.t === 'place' && o.kind === 'well')) { wet.add(i); q.push(i); break; }
      }
    }
    while (q.length) {
      const i = q.pop(), x = i % G.MAP_W, y = (i / G.MAP_W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = G.idx(x + dx, y + dy);
        if (G.inMap(x + dx, y + dy) && w.flat.get(j) === 'channel' && !wet.has(j)) { wet.add(j); q.push(j); }
      }
    }
    w.wetChannels = wet;
  },
  sellPrice(S, id, q) {
    const it = G.ITEMS[id];
    if (!it) return 0;
    let p = it.price || 0;
    p *= [1, 1.25, 1.5][q || 0];
    if (G.REALISM[S.realism].saturation) p *= Math.max(0.5, 1 - 0.02 * (S.saturation[id] || 0));
    return Math.max(0, Math.round(p));
  },
  makeQuests(S) {
    const r = G.rng(S.seed * 7 + S.day * 313);
    const s = this.season(S);
    const list = [];
    const npcs = ['deer', 'hedgehog', 'otter', 'badger'];
    // 1 收集委托：当季采集物 / 木材石头 / 蛋
    const forage = G.FORAGE[s].forest.filter(k => G.ITEMS[k]);
    let item, n;
    const pick1 = r();
    if (pick1 < 0.5) { item = forage[Math.floor(r() * forage.length)]; n = r.int(3, 5); }
    else if (pick1 < 0.75) { item = 'wood'; n = r.int(15, 25); }
    else if (pick1 < 0.9) { item = 'stone'; n = r.int(12, 20); }
    else { item = s === 3 ? 'egg' : 'egg'; n = r.int(2, 3); }
    list.push({ kind: 'item', item, n, npc: npcs[r.int(0, 3)], reward: Math.round(((G.ITEMS[item].price || 5) * n) * 1.6 + 50), done: false });
    // 2 渔获委托：当季能钓到的鱼
    const fishes = Object.keys(G.FISH).filter(k => G.FISH[k].s.includes(s) && !G.FISH[k].legend);
    const fk = fishes[Math.floor(r() * fishes.length)];
    list.push({ kind: 'fish', item: 'fish_' + fk, n: r.int(2, 3), npc: 'otter', reward: Math.round(G.FISH[fk].price * 2 * 1.6 + 40), done: false });
    // 3 作物委托（非冬季）
    if (s !== 3) {
      const crops = Object.keys(G.CROPS).filter(k => G.CROPS[k].seasons.includes(s));
      const ck = crops[Math.floor(r() * crops.length)];
      list.push({ kind: 'crop', item: ck, n: r.int(3, 6), npc: npcs[r.int(0, 3)], reward: Math.round((G.ITEMS[ck].price || 40) * 4 * 1.5 + 60), done: false });
    }
    S.quests = list;
  }
};