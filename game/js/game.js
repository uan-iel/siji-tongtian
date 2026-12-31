'use strict';
// ===== 四季同田 · 输入 =====
G.Input = {
  down: new Set(), pressed: new Set(), padPrev: [{}, {}], padNow: [{}, {}], anyPressed: false, mx: -1, my: -1, clicked: false,
  init() {
    const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Quote', 'Tab', 'Enter', 'Period', 'Comma', 'Semicolon', 'Backspace']);
    addEventListener('keydown', e => {
      if (block.has(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code); this.anyPressed = true;
      if (G.Audio) G.Audio.unlock();
    });
    addEventListener('keyup', e => { this.down.delete(e.code); });
    addEventListener('blur', () => this.down.clear());
    const cv = document.getElementById('c');
    const mm = e => { const r = cv.getBoundingClientRect(); if (!r.width) return; this.mx = (e.clientX - r.left) * cv.width / r.width; this.my = (e.clientY - r.top) * cv.height / r.height; };
    cv.addEventListener('mousemove', mm);
    cv.addEventListener('mousedown', e => { mm(e); this.clicked = true; if (G.Audio) G.Audio.unlock(); });
    cv.addEventListener('mouseleave', () => { this.mx = -1; this.my = -1; });
    addEventListener('mousedown', () => { if (G.Audio) G.Audio.unlock(); });
  },
  pollPads() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    for (let k = 0; k < 2; k++) {
      this.padPrev[k] = this.padNow[k];
      const pad = pads[k === 1 ? 0 : 1];
      const s = {};
      if (pad) {
        const b = i => pad.buttons[i] && pad.buttons[i].pressed;
        const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
        s.left = ax < -0.4 || b(14); s.right = ax > 0.4 || b(15); s.up = ay < -0.4 || b(12); s.down = ay > 0.4 || b(13);
        s.use = b(0); s.act = b(2); s.menu = b(3) || b(9); s.throw = b(1); s.prev = b(4); s.next = b(5); s.run = b(7) || b(6);
      }
      this.padNow[k] = s;
    }
  },
  btn(pid, a) { const k = G.KEYS[pid][a]; return this.down.has(k) || !!this.padNow[pid][a]; },
  hit(pid, a) { const k = G.KEYS[pid][a]; return this.pressed.has(k) || (!!this.padNow[pid][a] && !this.padPrev[pid][a]); },
  playerAny(pid) { for (const a in G.KEYS[pid]) if (this.hit(pid, a)) return true; return false; },
  endFrame() { this.pressed.clear(); this.anyPressed = false; this.clicked = false; }
};

// ===== 特效 =====
G.FX = {
  list: [], texts: [],
  add(type, x, y, o) {
    o = o || {};
    const n = o.n || 1;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = (o.sp || 40) * (0.4 + Math.random() * 0.8);
      this.list.push({ type, x: x + (Math.random() - 0.5) * (o.spread || 8), y: y + (Math.random() - 0.5) * (o.spread || 8), z: o.z || 0,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5, vz: o.vz !== undefined ? o.vz * (0.6 + Math.random() * 0.6) : 40 + Math.random() * 40,
        life: o.life || 0.6, t: 0, c: o.c || '#8A6A4C', s: o.s || 2 });
    }
  },
  text(x, y, s, c) { this.texts.push({ x, y, s, c: c || G.PAL.ink, t: 0 }); },
  update(dt) {
    for (const p of this.list) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 220 * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; } if (p.type === 'heart' || p.type === 'spark') { p.vz = 30; } }
    this.list = this.list.filter(p => p.t < p.life);
    for (const t of this.texts) t.t += dt;
    this.texts = this.texts.filter(t => t.t < 1.6);
  }
};

// ===== 撤回（每位玩家各自的历史栈） =====
G.Undo = {
  stacks: [[], []], MAX: 40,
  cellsOf(o) { const c = []; for (let yy = o.y; yy < o.y + o.h; yy++) for (let xx = o.x; xx < o.x + o.w; xx++) if (G.inMap(xx, yy)) c.push(G.idx(xx, yy)); return c; },
  rec(p, label, cells) {
    const W = G.Game.W, S = G.Game.S;
    cells = [...new Set((cells || []).filter(i => i !== undefined && i !== null))];
    const r = { label, cells, soil: {}, crops: {}, flat: {}, objs: {}, inv: JSON.parse(JSON.stringify(p.inv)), sel: p.sel, stamina: p.stamina, water: p.water, skills: JSON.stringify(p.skills), combo: S.combo, money: S.money, stats: JSON.stringify(S.stats), drops: W.drops.length, varieties: JSON.stringify(S.varieties || {}), codexGold: S.codexGold || 0 };
    for (const i of cells) {
      if (W.soil.has(i)) r.soil[i] = JSON.stringify(W.soil.get(i));
      if (W.crops.has(i)) r.crops[i] = JSON.stringify(W.crops.get(i));
      if (W.flat.has(i)) r.flat[i] = W.flat.get(i);
      const id = W.occ[i];
      if (id && !r.objs[id]) { const o = W.objs.get(id); if (o) r.objs[id] = JSON.stringify(o); }
    }
    const st = this.stacks[p.id]; st.push(r); if (st.length > this.MAX) st.shift();
  },
  undo(p) {
    const W = G.Game.W, S = G.Game.S, st = this.stacks[p.id];
    const r = st.pop();
    if (!r) { G.Game.toast(p.id, '没有可以撤回的操作。'); G.Audio.sfx('no'); return; }
    const ids = new Set();
    for (const i of r.cells) { const id = W.occ[i]; if (id) ids.add(id); }
    for (const id in r.objs) ids.add(+id);
    for (const id of ids) G.World.removeObj(W, id);
    for (const i of r.cells) {
      const k = +i;
      if (r.soil[k] !== undefined) W.soil.set(k, JSON.parse(r.soil[k])); else W.soil.delete(k);
      if (r.crops[k] !== undefined) W.crops.set(k, JSON.parse(r.crops[k])); else W.crops.delete(k);
      if (r.flat[k] !== undefined) W.flat.set(k, r.flat[k]); else W.flat.delete(k);
    }
    for (const id in r.objs) { const o = JSON.parse(r.objs[id]); W.objs.set(o.id, o); for (let yy = o.y; yy < o.y + o.h; yy++) for (let xx = o.x; xx < o.x + o.w; xx++) if (G.inMap(xx, yy)) W.occ[G.idx(xx, yy)] = o.id; }
    p.inv = r.inv; p.sel = r.sel; p.stamina = r.stamina; p.water = r.water; p.skills = JSON.parse(r.skills);
    S.combo = r.combo; S.money = r.money + ((S.codexGold || 0) - (r.codexGold || 0)); S.stats = JSON.parse(r.stats);
    if (r.varieties !== undefined) S.varieties = JSON.parse(r.varieties);
    if (W.drops.length > r.drops) W.drops.length = r.drops;
    G.Sim.updateChannels(W);
    G.Game.toast(p.id, '已撤回：' + r.label + '（还可撤回 ' + st.length + ' 步）');
    G.Audio.sfx('undo');
  }
};

// ===== 游戏主体 =====
G.Game = {
  S: null, W: null, time: 0, crows: [], chickens: [], npcs: [], trans: null, paused: false, pauseMenu: 0,
  get season() { return this.S ? G.Sim.season(this.S) : 0; },
  get hour() { return this.S ? this.S.minutes / 60 : 6; },

  newGame(seed, realism) {
    G.FX.list = []; G.FX.texts = [];
    this.W = G.World.create(seed);
    this.S = G.Sim.newState(seed, realism);
    const S = this.S;
    S.players = [this.makePlayer(0), this.makePlayer(1)];
    S.players[1].active = false;
    S.pets = [
      { kind: 'dog', owner: -1, x: 98 * 32, y: 67 * 32, name: '豆豆', aff: 20, mood: 60, hunger: 80 },
      { kind: 'cat', owner: -1, x: 112 * 32, y: 67 * 32 + 10, name: '团子', aff: 20, mood: 60, hunger: 80 }
    ];
    this.afterLoad();
    G.Sim.spawnForage(S, this.W, G.rng(seed + 5), false);
    this.toast(-1, '春季第 1 天。地里堆着石头和杂草，先清出一块地吧。');
    this.toast(-1, 'P2 按任意方向键加入游戏。');
  },
  afterLoad() {
    G.World.minimapC = null;
    this.crows = []; this.chickens = []; this.barnAnimals = []; this.trans = null;
    this.initNPCs();
    for (const pet of this.S.pets) { this.petInit(pet); }
    this.balls = [];
    for (const p of this.S.players) { p.menu = null; p.fish = null; p.useT = 0; p.cool = 0; p.bubble = null; p.lastHit = {}; p.animT = 0; p.moving = false; p.resting = false; }
    G.UI.mapOpen = false; G.UI._tpCache = null;
    for (const p of this.S.players) { if (p.ix === undefined) { p.ix = 790; p.iy = 845; } p.resting = false; if (!p.toolLv) p.toolLv = { axe: 0, pick: 0, can: 0, hoe: 0, scythe: 0, rod: 0 }; }
    if (!this.S.tuto) this.S.tuto = { till: false, plant: false, water: false, shop: false, ship: false, sleep: false, done: true };
    if (!this.S.varieties) this.S.varieties = {};
    if (!this.S.quests || !this.S.quests.length) G.Sim.makeQuests(this.S);
    this.checkFestival();
    G.Codex.ensure();
  },
  makePlayer(id) {
    const [dx, dy] = G.W.places.houseDoor;
    const inv = new Array(12).fill(null);
    const tools = ['hoe', 'can', 'axe', 'pick', 'scythe', 'rod'];
    tools.forEach((t, k) => inv[k] = { id: t, n: 1, q: 0 });
    if (id === 0) { inv[6] = { id: 'seed_radish', n: 10, q: 0 }; inv[7] = { id: 'seed_spinach', n: 5, q: 0 }; }
    else { inv[6] = { id: 'seed_radish', n: 8, q: 0 }; inv[7] = { id: 'seed_lettuce', n: 6, q: 0 }; }
    return {
      id, kind: id ? 'rabbit' : 'fox', name: id ? '白芽' : '赤松', x: dx * 32 + 16 + (id ? 22 : -22), y: dy * 32 + 26, dir: 0,
      inv, sel: 0, stamina: 100, maxSt: 100, warmth: 100, water: 40, active: true, inHouse: false, ix: 790, iy: 845,
      skills: { farm: 0, forage: 0, fish: 0, mine: 0, chop: 0 }, toolLv: { axe: 0, pick: 0, can: 0, hoe: 0, scythe: 0, rod: 0 }, pet: -1
    };
  },
  P(i) { return this.S.players[i]; },
  activePlayers() { return this.S.players.filter(p => p.active); },
  playerOnTile(x, y) {
    if (!this.S) return false;
    for (const p of this.S.players) if (p.active && !p.inHouse && Math.floor(p.x / 32) === x && Math.floor((p.y - 3) / 32) === y) return true;
    return false;
  },
  tlv(p, t) { return (p.toolLv && p.toolLv[t]) || 0; },
  waterMax(p) { return 40 + 20 * this.tlv(p, 'can'); },
  tuto() {
    const t = this.S.tuto; if (!t || t.done) return;
    if (t.till && t.plant && t.water && t.shop && t.ship && t.sleep) { t.done = true; this.S.money += 200; this.toast(-1, '新手任务全部完成！奖励 200 金。'); G.Audio.sfx('level'); }
  },
  questCount(p, q) { let c = 0; for (const s of p.inv) if (s && s.id === q.item) c += s.n; return c; },
  questText(q) {
    const nm = q.kind === 'crop' ? '当季作物（任意）' : G.ITEMS[q.item].name;
    return G.NPCS[q.npc].name + '要 ' + nm + ' × ' + q.n + '（' + q.reward + ' 金）';
  },
  submitQuest(p, q) {
    const S = this.S;
    let need = q.n;
    for (let k = 0; k < p.inv.length && need > 0; k++) { const s = p.inv[k]; if (s && s.id === q.item) { const m = Math.min(need, s.n); s.n -= m; need -= m; if (s.n <= 0) p.inv[k] = null; } }
    S.money += q.reward; q.done = true;
    this.toast(-1, '完成委托：' + G.NPCS[q.npc].name + ' 付了 ' + q.reward + ' 金。'); G.Audio.sfx('coin');
  },
  checkFestival() {
    const S = this.S, W = this.W;
    for (const o of [...W.objs.values()]) if (o.t === 'festival') G.World.removeObj(W, o.id);
    const f = G.FEST[G.Sim.season(S) * 28 + G.Sim.dom(S)];
    if (!f) return;
    const x = 31, y = 85;
    if (W.occ[G.idx(x, y)]) return;
    G.World.addObj(W, 'festival', x, y, 2, 1, { kind: f.kind, name: f.name, base: f.base, done: false, year: S.year });
    this.toast(-1, '今天是「' + f.name + '」！去溪谷村广场的节日摊位看看。');
  },
  doFestival(p, o) {
    const S = this.S;
    if (o.done) { this.say(p, o.name + '的奖品今天已经领过了，明年再来。', 2.6); return true; }
    let reward = o.base, msg = '';
    if (o.kind === 'plant') { const n = S.stats.plantedToday || 0; if (n >= 3) { reward += 100; msg = '今天种下了 ' + n + ' 颗种子，真能干！'; } else { reward = Math.round(reward * 0.4); msg = '今天只种了 ' + n + ' 颗种子，明年多种几颗拿大奖。'; } }
    else if (o.kind === 'firefly') { this.give(p, 'stew', 1, 0); const other = S.players[1 - p.id]; if (other.active) this.give(other, 'stew', 1, 0); msg = '满月下的萤火虫真美。送你们一人一份双人炖锅。'; }
    else if (o.kind === 'harvest') { const sc = S.stats.crops[0] + S.stats.crops[1]; reward = 100 + Math.min(sc, 30) * 15; msg = '今年一共收获了 ' + sc + ' 个作物。'; }
    else if (o.kind === 'icefish') { const sc = S.stats.fish.smelt || 0; reward = 100 + sc * 30; msg = '今年冰钓到 ' + sc + ' 条西太公鱼。'; }
    else if (o.kind === 'lantern') { reward = 300 + S.year * 50; msg = '第 ' + S.year + ' 年的年灯亮了。今年出货 ' + (S.stats.shipped[0] + S.stats.shipped[1]) + ' 金，默契 ' + S.combo + '。'; }
    S.money += reward; o.done = true;
    this.toast(-1, o.name + '：' + msg + ' 奖励 ' + reward + ' 金。');
    this.say(p, msg + ' 奖励 ' + reward + ' 金。', 4);
    G.FX.add('spark', p.x, p.y - 30, { n: 24, c: '#F0B54C', sp: 70, life: 1.1, spread: 30 });
    G.FX.add('heart', p.x, p.y - 40, { n: 3, c: '#C0705A', life: 1.2 });
    G.Audio.sfx('fanfare');
    return true;
  },
  toast(pid, text) {
    (this.toasts = this.toasts || []).push({ pid, text, t: 0 });
    if (this.toasts.length > 8) this.toasts.shift();
  },
  say(ent, text, dur) { ent.bubble = { text, t: 0, dur: dur || 2.2 }; },

  // ===== 每帧 =====
  update(dt) {
    const S = this.S, W = this.W;
    this.time += dt;
    if (this.trans) return this.updateTrans(dt);
    if (this.paused) return;
    if (G.Input.pressed.has('Tab')) { G.UI.openMap(); return; }
    if (G.Input.pressed.has('KeyB')) { G.Codex.openBook(); return; }
    if (G.UI.codexHover() && G.Input.clicked) { G.Codex.openBook(); return; }
    if (G.UI.mapHover() && G.Input.clicked) { G.UI.openMap(); return; }
    // 时间
    const prevH = Math.floor(S.minutes / 60);
    S.minutes += dt * 1200 / S.dayLen;
    const h = Math.floor(S.minutes / 60);
    if (h !== prevH) this.onHour(h);
    if (S.minutes >= 26 * 60) { this.sleep(true); return; }
    // P2 加入
    const p2 = S.players[1];
    if (!p2.active && G.Input.playerAny(1)) {
      p2.active = true; p2.inHouse = false;
      const p1 = S.players[0];
      if (p1.inHouse) { const [dx, dy] = this.W.places.houseDoor; p2.x = dx * 32 + 16 + 22; p2.y = dy * 32 + 26; } else { p2.x = p1.x + 20; p2.y = p1.y; }
      p2.dir = 0; p2.resting = false; p2.menu = null; p2.inHouse = false;
      this.toast(-1, '白芽加入了！'); G.Audio.sfx('join');
    }
    for (const p of S.players) if (p.active) this.updatePlayer(p, dt);
    this.updateDrops(dt);
    this.updatePets(dt);
    this.updateChickens(dt);
    this.updateBarnAnimals(dt);
    this.updateCrows(dt);
    this.updateNPCs(dt);
    G.FX.update(dt);
    G.Codex.tick(dt);
    for (const t of this.toasts || []) t.t += dt;
    if (this.toasts) this.toasts = this.toasts.filter(t => t.t < 4.5);
    // 雨水浇地
    if (G.Sim.isRaining(S)) for (const so of W.soil.values()) so.w = 100;
    // 雷击
    if (S.weather === 'storm' && Math.random() < dt * 0.04) this.lightning();
    // 保护性快照：每 2 分钟
    if (this.time - (this.lastSnap || 0) > 120) { this.lastSnap = this.time; G.Save.snapshot(); }
  },
  onHour(h) {
    const S = this.S;
    if (h === 7) this.planCrows();
    if (h === 10) this.crowsEat();
    if (h === 12) for (const o of this.W.objs.values()) if (o.t === 'place' && (o.kind === 'coop' || o.kind === 'barn')) { if (o.kind === 'coop') { for (const ch of o.chickens || []) if (this.chickensOut()) ch.grazed = true; } else if (this.chickensOut()) for (const a of o.animals || []) a.grazed = true; }
    if (h === 6 && G.REALISM[S.realism].frostWarn && S.tMin < 1) this.toast(-1, '今晨有霜。不耐霜的作物要小心。');
    if (h === 24) this.toast(-1, '已经午夜了。凌晨 2 点前要回家睡觉。');
    if (h === 25) this.toast(-1, '快凌晨 2 点了，再不睡就要累倒了！');
  },
  lightning() {
    const ps = this.activePlayers().filter(p => !p.inHouse);
    if (!ps.length) return;
    const p = ps[Math.floor(Math.random() * ps.length)];
    const x = Math.floor(p.x / 32) + G.rng(this.time * 1000)() * 30 - 15 | 0, y = Math.floor(p.y / 32) + Math.floor(Math.random() * 20 - 10);
    this.flash = 0.35; G.Audio.sfx('thunder');
    const o = G.World.objAt(this.W, x, y);
    if (o && o.t === 'tree' && o.stage === 3 && o.kind !== 'fruit') { G.World.removeObj(this.W, o.id); G.World.addObj(this.W, 'stump', x, y, 1, 1, { hp: 3, burnt: true }); G.FX.add('spark', x * 32 + 16, y * 32 + 10, { n: 14, c: '#F0B54C', sp: 60, life: 0.8 }); }
  },

  // ===== 玩家 =====
  updatePlayer(p, dt) {
    const S = this.S, W = this.W, I = G.Input, id = p.id;
    if (p.bubble) { p.bubble.t += dt; if (p.bubble.t > p.bubble.dur) p.bubble = null; }
    p.useT = Math.max(0, p.useT - dt); p.cool = Math.max(0, p.cool - dt);
    if (p.inHouse) { this.updateInside(p, dt); return; }
    if (p.menu) { G.UI.menuInput(p); return; }
    if (I.hit(id, 'undo')) { G.Undo.undo(p); return; }
    if (I.hit(id, 'menu')) { G.UI.openMenu(p, 'inv'); G.Audio.sfx('menu'); return; }
    if (p.fish) { this.updateFishing(p, dt); return; }
    // 移动
    let mx = 0, my = 0;
    if (I.btn(id, 'left')) mx--; if (I.btn(id, 'right')) mx++; if (I.btn(id, 'up')) my--; if (I.btn(id, 'down')) my++;
    p.moving = (mx || my) && p.useT <= 0;
    if (p.moving) {
      if (Math.abs(mx) > 0 && Math.abs(my) === 0) p.dir = mx < 0 ? 1 : 2;
      else if (my !== 0 && mx === 0) p.dir = my < 0 ? 3 : 0;
      else if (p.dir === 0 || p.dir === 3) p.dir = my < 0 ? 3 : 0; else p.dir = mx < 0 ? 1 : 2;
      const len = Math.hypot(mx, my);
      let sp = 105 * (p.kind === 'rabbit' ? 1.1 : 1);
      const other = S.players[1 - id];
      const nearPartner = other.active && !other.inHouse && G.dist(p.x, p.y, other.x, other.y) < 90;
      if (I.btn(id, 'run') && p.stamina > 5) { sp *= 1.45; if (!(nearPartner && S.combo >= 20)) p.stamina = Math.max(0, p.stamina - dt * 0.8); }
      if (p.stamina < 10) sp *= 0.7;
      const onPath = W.flat.has(G.idx(Math.floor(p.x / 32), Math.floor((p.y - 3) / 32))) || W.terr[G.idx(Math.floor(p.x / 32), Math.floor((p.y - 3) / 32))] === G.T.DIRT;
      if (onPath) sp *= 1.1;
      if (W.snow > 0 && !onPath) sp *= 0.88;
      this.moveBody(p, mx / len * sp * dt, my / len * sp * dt);
      p.animT += dt * (I.btn(id, 'run') ? 1.5 : 1);
      if (Math.floor(p.animT * 8) !== p.lastStep && Math.floor(p.animT * 8) % 2 === 0) { p.lastStep = Math.floor(p.animT * 8); G.Audio.step(p.kind, W.snow > 0); if (Math.random() < 0.3) G.FX.add('dust', p.x, p.y, { c: W.snow > 0 ? '#F3F0E8' : '#CDB48A', n: 1, sp: 10, vz: 10, life: 0.4 }); }
    } else p.animT = 0;
    // 保暖
    if (G.REALISM[S.realism].warmth) {
      const cold = this.season === 3 || (G.Sim.isRaining(S) && G.Sim.tempNow(S) < 12) || G.Sim.tempNow(S) < 3;
      const fire = G.Sim.near(W, Math.floor(p.x / 32), Math.floor(p.y / 32), 2, o => o.t === 'place' && o.kind === 'campfire');
      if (fire) { p.warmth = Math.min(100, p.warmth + dt * 12); p.stamina = Math.min(p.maxSt, p.stamina + dt * 0.8); }
      else if (cold) p.warmth = Math.max(0, p.warmth - dt * (G.Sim.isRaining(S) ? 0.5 : 0.35) * (S.realism === 'hard' ? 1.5 : 1));
      else p.warmth = Math.min(100, p.warmth + dt * 2);
      if (p.warmth < 25 && Math.random() < dt * 0.05) this.say(p, '好冷……靠近篝火暖一暖。');
    }
    // 鼠标：悬停工具栏显示提示，点击切换；P1 也可以按数字键 1–9
    const hs = G.UI.hoverSlot(id);
    G.UI.hover[id] = hs;
    if (id === 0) for (let k = 0; k < 9; k++) if (I.pressed.has('Digit' + (k + 1))) { p.sel = k; G.Audio.sfx('tick'); }
    if (hs >= 0 && I.clicked) { p.sel = hs; G.Audio.sfx('tick'); }
    if (I.clicked && G.UI.bagRect && G.UI.inRect(G.UI.bagRect[id])) { G.UI.openMenu(p, 'inv'); G.Audio.sfx('menu'); return; }
    if (G.Render.cv) G.Render.cv.style.cursor = hs >= 0 ? 'pointer' : 'default';
    // 切换物品
    if (I.hit(id, 'prev')) { p.sel = (p.sel + 11) % 12; G.Audio.sfx('tick'); }
    if (I.hit(id, 'next')) { p.sel = (p.sel + 1) % 12; G.Audio.sfx('tick'); }
    // 动作
    if (I.hit(id, 'use') && p.cool <= 0) this.doUse(p);
    if (I.hit(id, 'act')) this.doAct(p);
    if (I.btn(id, 'throw')) { p.throwT = (p.throwT || 0) - dt; if (p.throwT <= 0) { this.throwItem(p); p.throwT = 0.18; } } else p.throwT = 0;
  },
  moveBody(e, dx, dy) {
    const W = this.W, hw = 8, hh = 5;
    const ok = (x, y) => {
      for (const [ox, oy] of [[-hw, -hh], [hw, -hh], [-hw, hh - 2], [hw, hh - 2]]) {
        if (!G.World.walkable(W, Math.floor((x + ox) / 32), Math.floor((y - 3 + oy) / 32))) return false;
      }
      return true;
    };
    if (ok(e.x + dx, e.y)) e.x += dx;
    else if (dy === 0) { if (ok(e.x + dx, e.y - 6)) e.y -= 60 * Math.abs(dx) / 105; else if (ok(e.x + dx, e.y + 6)) e.y += 60 * Math.abs(dx) / 105; }
    if (ok(e.x, e.y + dy)) e.y += dy;
    else if (dx === 0) { if (ok(e.x - 6, e.y + dy)) e.x -= 60 * Math.abs(dy) / 105; else if (ok(e.x + 6, e.y + dy)) e.x += 60 * Math.abs(dy) / 105; }
    e.x = G.clamp(e.x, 12, G.MAP_W * 32 - 12); e.y = G.clamp(e.y, 16, G.MAP_H * 32 - 4);
  },
  dirVec(d) { return [[0, 1], [-1, 0], [1, 0], [0, -1]][d]; },
  target(p) {
    const [dx, dy] = this.dirVec(p.dir);
    return [Math.floor((p.x + dx * 22) / 32), Math.floor((p.y - 6 + dy * 24) / 32)];
  },
  held(p) { return p.inv[p.sel]; },
  cost(p, base, skill) {
    let c = base * (1 - (this.level(p, skill)) * 0.04);
    if (G.REALISM[this.S.realism].warmth && p.warmth < 25) c *= 1.5;
    p.stamina = Math.max(0, p.stamina - c);
    if (p.stamina <= 0 && !p.tiredSaid) { p.tiredSaid = true; this.say(p, '累坏了……吃点东西吧。'); }
    if (p.stamina > 20) p.tiredSaid = false;
  },
  LV: [0, 50, 130, 250, 420, 650, 950, 1350, 1850, 2500, 3300],
  level(p, sk) { const x = p.skills[sk] || 0; let l = 0; while (l < 10 && x >= this.LV[l + 1]) l++; return l; },
  xp(p, sk, n) {
    const before = this.level(p, sk);
    p.skills[sk] = (p.skills[sk] || 0) + n;
    if (this.level(p, sk) > before) { this.toast(p.id, { farm: '种植', forage: '采集', fish: '钓鱼', mine: '采石', chop: '伐木' }[sk] + '升到 ' + this.level(p, sk) + ' 级！'); G.Audio.sfx('level'); }
  },
  addItem(p, id, n, q) {
    if (G.Codex.list.length) G.Codex.onItem(id);
    q = q || 0;
    const it = G.ITEMS[id];
    if (it.cat !== 'tool') for (const s of p.inv) if (s && s.id === id && s.q === q && s.n < 99) { const k = Math.min(n, 99 - s.n); s.n += k; n -= k; if (!n) return 0; }
    for (let k = 0; k < p.inv.length && n > 0; k++) if (!p.inv[k]) { const m = it.cat === 'tool' ? 1 : Math.min(99, n); p.inv[k] = { id, n: m, q }; n -= m; }
    return n;
  },
  give(p, id, n, q) { const left = this.addItem(p, id, n, q); if (left > 0) { this.spawnDrop(id, left, q, p.x, p.y - 4, { noPick: 1.5 }); this.toast(p.id, '背包满了。'); } },
  take(p, slot, n) { const s = p.inv[slot]; if (!s) return; s.n -= (n || 1); if (s.n <= 0) p.inv[slot] = null; },
  count(p, id) { let c = 0; for (const s of p.inv) if (s && s.id === id) c += s.n; return c; },
  removeItem(p, id, n) { for (let k = 0; k < p.inv.length && n > 0; k++) { const s = p.inv[k]; if (s && s.id === id) { const m = Math.min(n, s.n); s.n -= m; n -= m; if (s.n <= 0) p.inv[k] = null; } } },

  doUse(p) {
    const S = this.S, W = this.W, it = this.held(p);
    if (!it) return;
    if (G.TOOL_UP[it.id]) G.Codex.unlock('tool_' + it.id);
    const def = G.ITEMS[it.id];
    const [tx, ty] = this.target(p), ti = G.idx(tx, ty);
    const cx = tx * 32 + 16, cy = ty * 32 + 16;
    const o = G.World.objAt(W, tx, ty);
    const swing = (snd) => { p.useT = 0.26; p.cool = 0.3; if (snd) G.Audio.sfx(snd); };
    if (def.cat === 'tool') {
      if (it.id === 'rod') { this.startFishing(p); return; }
      if (p.stamina <= 0 && Math.random() < 0.5) { this.say(p, '没力气了……'); p.cool = 0.5; return; }
    }
    switch (it.id) {
      case 'hoe': {
        swing('hoe');
        if (G.World.tillable(W, tx, ty)) {
          G.Undo.rec(p, '开垦', [ti]);
          W.decor.delete(ti);
          W.soil.set(ti, { w: 0, f: Math.min(100, 55 + Math.floor(G.hash(tx, ty, 9) * 20) + 5 * this.tlv(p, 'hoe')), idle: 0, fam: null });
          this.cost(p, 2, 'farm'); this.xp(p, 'farm', 1);
          if (S.tuto && !S.tuto.till) { S.tuto.till = true; this.tuto(); }
          G.FX.add('dust', cx, cy, { n: 6, c: G.PAL.soil, sp: 30 });
          if (Math.random() < 0.06) { this.spawnDrop('bait', 1, 0, cx, cy); }
        } else if (o && o.t === 'weed') this.say(p, '先用镰刀把草割了。');
        return;
      }
      case 'can': {
        swing();
        const water = this.waterNear(p);
        if (water) { p.water = this.waterMax(p); G.Audio.sfx('fill'); G.FX.add('water', water[0], water[1], { n: 8, c: '#9EC2BA' }); this.say(p, '水壶装满了。', 1); return; }
        const so = W.soil.get(ti);
        if (so) {
          if (p.water <= 0) { this.say(p, '水壶空了，去河边、池塘或水井装水。'); return; }
          G.Undo.rec(p, '浇水', [ti]);
          if (S.tuto && !S.tuto.water) { S.tuto.water = true; this.tuto(); }
          p.water--; so.w = 100; so.wBy = p.id; so.wT = this.time; this.cost(p, 1, 'farm'); G.Audio.sfx('water');
          G.FX.add('water', cx, cy, { n: 10, c: '#86B2AD', sp: 30 });
          const cr = W.crops.get(ti);
          if (cr && cr.by !== p.id && this.time - (cr.byT || -99) < 3 && !cr.bonus) { cr.bonus = 0.1; this.combo(p, 1, '接力播种'); }
        } else G.FX.add('water', cx, cy, { n: 6, c: '#86B2AD', sp: 30 });
        return;
      }
      case 'axe': {
        swing('chop');
        if (!o) return;
        this.cost(p, 2, 'chop');
        G.Undo.rec(p, o.t === 'tree' ? (o.stage < 1 ? '拔树苗' : '砍树') : o.t === 'log' ? '锯木头' : '砍灌木', G.Undo.cellsOf(o));
        if (o.t === 'tree') {
          o.shake = 0.3; o.hp = (o.hp || 1) - (1 + this.level(p, 'chop') * 0.08 + this.tlv(p, 'axe'));
          G.FX.add('chip', cx, cy - 8, { n: 4, c: '#B48C62', sp: 50 });
          if (o.hp <= 0) {
            G.World.removeObj(W, o.id);
            const wood = [0, 1, 3, 8][o.stage] + Math.floor(Math.random() * 4);
            if (o.stage === 0) this.spawnDrop(o.kind === 'pine' ? 'pinecone' : 'acorn', 1, 0, cx, cy);
            else { if (wood) this.spawnDrop('wood', wood, 0, cx, cy); if (o.stage === 3) { G.World.addObj(W, 'stump', tx, ty, 1, 1, { hp: 3 }); G.Audio.sfx('fall'); if (Math.random() < 0.4) this.spawnDrop(o.kind === 'pine' ? 'pinecone' : 'acorn', 1, 0, cx, cy); } }
            this.xp(p, 'chop', 3 + o.stage);
          }
        } else if (o.t === 'stump' || o.t === 'bush') {
          o.shake = 0.3; o.hp = (o.hp === undefined ? 2 : o.hp) - (1 + this.tlv(p, 'axe'));
          G.FX.add('chip', cx, cy, { n: 4, c: '#B48C62' });
          if (o.hp <= 0) { G.World.removeObj(W, o.id); this.spawnDrop(o.t === 'stump' ? 'wood' : 'fiber', o.t === 'stump' ? 3 : 2, 0, cx, cy); this.xp(p, 'chop', 2); }
        } else if (o.t === 'log') this.coopHit(p, o, 'wood', 18);
        return;
      }
      case 'pick': {
        swing('pick');
        if (G.World.isIce(W, tx, ty)) { if (!S.holes.includes(ti)) { S.holes.push(ti); G.FX.add('chip', cx, cy, { n: 8, c: '#DCE7E4' }); this.say(p, '凿开了一个冰洞。', 1.4); } return; }
        if (!o) {
          const cr = W.crops.get(ti);
          if (cr && cr.dead) { G.Undo.rec(p, '清理枯苗', [ti]); W.crops.delete(ti); return; }
          if (W.soil.has(ti) && !cr) { G.Undo.rec(p, '收回耕地', [ti]); W.soil.delete(ti); return; }
          const f = W.flat.get(ti);
          if (f && f !== 'bridge0') { G.Undo.rec(p, '收回' + (G.ITEMS[f] ? G.ITEMS[f].name : '铺设物'), [ti]); W.flat.delete(ti); this.give(p, f, 1, 0); G.Audio.sfx('pop'); }
          return;
        }
        this.cost(p, 2, 'mine');
        G.Undo.rec(p, o.t === 'rock' ? '敲石头' : o.t === 'boulder' ? '敲大石头' : o.t === 'tree' ? '拔树苗' : '收回' + (G.ITEMS[o.kind] ? G.ITEMS[o.kind].name : '物件'), G.Undo.cellsOf(o));
        if (o.t === 'rock') {
          o.shake = 0.3; o.hp -= 1 + this.tlv(p, 'pick');
          G.FX.add('chip', cx, cy, { n: 4, c: '#B3AA98' });
          if (o.hp <= 0) { G.World.removeObj(W, o.id); this.spawnDrop('stone', 2 + Math.floor(Math.random() * 3), 0, cx, cy); this.xp(p, 'mine', 2); }
        } else if (o.t === 'boulder') this.coopHit(p, o, 'stone', 16);
        else if (o.t === 'place' && !G.PLACE[o.kind].site) {
          if (o.kind === 'chest' && o.items && o.items.some(Boolean)) { this.say(p, '箱子里还有东西。'); return; }
          if (o.kind === 'coop' || o.kind === 'barn' || o.kind === 'well') { this.say(p, '建筑没法用镐收起来。'); return; }
          G.World.removeObj(W, o.id); this.give(p, o.kind, 1, 0); G.Audio.sfx('pop');
        } else if (o.t === 'tree' && o.stage === 0) { G.World.removeObj(W, o.id); this.give(p, o.kind === 'fruit' ? 'sap_' + o.fruit : (o.kind === 'pine' ? 'pinecone' : 'acorn'), 1, 0); }
        return;
      }
      case 'scythe': {
        swing('scythe');
        this.cost(p, 1, 'forage');
        G.Undo.rec(p, '割草/收割', this.arc(p, tx, ty).map(([ax, ay]) => G.idx(ax, ay)));
        for (const [ax, ay] of this.arc(p, tx, ty)) {
          const oo = G.World.objAt(W, ax, ay), ii = G.idx(ax, ay);
          if (oo && oo.t === 'weed') { G.World.removeObj(W, oo.id); G.FX.add('leaf', ax * 32 + 16, ay * 32 + 16, { n: 4, c: '#9DB08A' }); if (Math.random() < 0.6 + 0.15 * this.tlv(p, 'scythe')) this.spawnDrop('fiber', 1, 0, ax * 32 + 16, ay * 32 + 16); if (Math.random() < 0.25 + 0.15 * this.tlv(p, 'scythe')) this.spawnDrop('hay', 1, 0, ax * 32 + 16, ay * 32 + 16); this.xp(p, 'forage', 1); }
          const cr = W.crops.get(ii);
          if (cr) { if (cr.dead) W.crops.delete(ii); else if (G.Sim.cropStage(cr) === 4) this.harvest(p, ax, ay); }
        }
        return;
      }
    }
    // 非工具
    if (def.cat === 'seed') {
      const so = W.soil.get(ti);
      if (!so) { this.say(p, '种子要种在开垦过的地里。', 1.5); return; }
      if (W.crops.has(ti)) return;
      const c = G.CROPS[def.crop];
      const cr = { type: def.crop, g: 0, dry: 0, vern: 0, by: p.id, byT: this.time, day: S.day };
      if (def.bred) { cr.var = true; const v = S.varieties && S.varieties[def.crop]; if (v) { cr.tr = { y: v.yield, s: v.speed, h: v.hardy }; cr.gen = v.gen; this.say(p, '种下' + v.name + '（' + c.name + '）：' + this.traitText(v), 2.6); } }
      if (so.fam && so.fam === c.fam) { cr.sick = true; if (!p.rotSaid) { p.rotSaid = true; this.say(p, '这块地上一茬也是' + c.fam + '，连作会长得差些。', 3); } }
      G.Undo.rec(p, '播种', [ti]);
      S.plantedToday = (S.plantedToday || 0) + 1;
      if (S.tuto && !S.tuto.plant) { S.tuto.plant = true; this.tuto(); }
      W.crops.set(ti, cr);
      this.take(p, p.sel); p.useT = 0.2; p.cool = 0.2; G.Audio.sfx('plant'); this.xp(p, 'farm', 1);
      if (!c.seasons.includes(this.season)) this.say(p, '现在不是种' + c.name + '的季节，可能长不成。', 2.6);
      // 对方 3 秒内浇水 = 接力播种（也接受先浇后种）
      if (so.w >= 100 && so.wBy !== undefined && so.wBy !== p.id && this.time - so.wT < 3) { cr.bonus = 0.1; this.combo(p, 1, '接力播种'); }
      return;
    }
    if (it.id === 'cow' || it.id === 'sheep') { this.say(p, '拿着' + def.name + '对着畜棚按互动键放进去。', 2.2); return; }
    if (def.cat === 'place') return this.place(p, it, tx, ty);
    if (it.id === 'compost') { const so = W.soil.get(ti); if (so) { G.Undo.rec(p, '施肥', [ti]); so.f = Math.min(100, so.f + 20); this.take(p, p.sel); G.FX.add('dust', cx, cy, { n: 6, c: '#6E5440' }); this.say(p, '肥力 ' + Math.round(so.f), 1.2); } return; }
    if (def.energy) {
      if (p.stamina >= p.maxSt - 1) { this.say(p, '还不饿。', 1); return; }
      p.stamina = Math.min(p.maxSt, p.stamina + def.energy * [1, 1.3, 1.6][it.q || 0]);
      if (it.id === 'stew') p.warmth = 100;
      this.take(p, p.sel); G.Audio.sfx('eat'); p.cool = 0.5;
      this.say(p, '体力 +' + Math.round(def.energy * [1, 1.3, 1.6][it.q || 0]), 1.2);
    }
  },
  arc(p, tx, ty) {
    const r = [[tx, ty]];
    if (p.dir === 0 || p.dir === 3) r.push([tx - 1, ty], [tx + 1, ty]); else r.push([tx, ty - 1], [tx, ty + 1]);
    return r;
  },
  waterNear(p) {
    const W = this.W;
    const [tx, ty] = this.target(p);
    for (const [x, y] of [[tx, ty], [Math.floor(p.x / 32), Math.floor((p.y - 3) / 32)]]) {
      const o = G.World.objAt(W, x, y);
      if (o && o.t === 'place' && o.kind === 'well') return [x * 32 + 16, y * 32 + 16];
      if (G.World.isWaterTile(W, x, y) && (!G.World.isIce(W, x, y) || this.S.holes.includes(G.idx(x, y)))) return [x * 32 + 16, y * 32 + 16];
      const f = W.flat.get(G.idx(x, y));
      if (f === 'channel' && W.wetChannels && W.wetChannels.has(G.idx(x, y))) return [x * 32 + 16, y * 32 + 16];
    }
    return null;
  },
  coopHit(p, o, drop, xpN) {
    const other = this.S.players[1 - p.id];
    o.lastHit = o.lastHit || {};
    o.shake = 0.3;
    if (xpN > 0 && (o.t === 'log' || o.t === 'boulder')) G.Undo.rec(p, o.t === 'log' ? '锯木头' : '敲大石头', G.Undo.cellsOf(o));
    const solo = !other.active || other.inHouse;
    const now = this.time;
    const together = o.lastHit[other.id] && now - o.lastHit[other.id] < 0.9;
    o.lastHit[p.id] = now;
    const cx = (o.x + o.w / 2) * 32, cy = (o.y + o.h) * 32 - 10;
    if (together || solo) {
      const tl = this.tlv(p, drop === 'wood' ? 'axe' : 'pick');
      o.hp -= together ? (1 + tl) : 0.34;
      G.FX.add('chip', cx, cy - 10, { n: together ? 10 : 4, c: drop === 'wood' ? '#B48C62' : '#B3AA98', sp: 70 });
      if (together) { this.combo(p, 1, '合力'); o.lastHit[other.id] = 0; G.Audio.sfx('heavy'); }
      if (o.hp <= 0) {
        G.World.removeObj(this.W, o.id);
        this.spawnDrop(drop, xpN, 0, cx, cy);
        if (drop === 'stone' && Math.random() < 0.5) this.spawnDrop('stone', 6, 0, cx + 10, cy);
        this.xp(p, drop === 'wood' ? 'chop' : 'mine', 10); if (!solo) this.xp(other, drop === 'wood' ? 'chop' : 'mine', 10);
        G.FX.text(cx, cy - 40, drop === 'wood' ? '锯开了！' : '敲碎了！', G.PAL.rust);
      }
    } else if (now - (p.coopSaid || 0) > 3) {
      p.coopSaid = now;
      this.say(p, o.t === 'log' ? '这根原木太粗了，要两个人一起锯！' : '这块大石头要两个人一起敲！', 2.4);
    }
  },
  combo(p, n, label) {
    const S = this.S;
    const before = S.combo;
    S.combo += n; S.stats.combos += n;
    G.FX.text(p.x, p.y - 70, label + '  默契 +' + n, '#5FA39C');
    G.Audio.sfx('combo');
    for (const [v, s] of [[20, '并肩奔跑：两人靠近时奔跑不耗体力'], [50, '同步作息：两人一起睡觉，次日体力上限 +10'], [100, '心有灵犀：一起钓到传说鱼的概率更高']]) if (before < v && S.combo >= v) this.toast(-1, '默契达到 ' + v + '，解锁「' + s + '」');
  },
  place(p, it, tx, ty) {
    const W = this.W, def = G.ITEMS[it.id], kind = def.place;
    const pl = G.PLACE[kind];
    let [x, y] = this.placeOrigin(p, kind, tx, ty);
    if (!G.World.canPlace(W, kind, x, y)) { this.say(p, '这里放不下。', 1); G.Audio.sfx('no'); return; }
    const cells = []; for (let yy = y; yy < y + pl.h; yy++) for (let xx = x; xx < x + pl.w; xx++) cells.push(G.idx(xx, yy));
    G.Undo.rec(p, '摆放' + def.name, cells);
    for (const c of cells) W.decor.delete(c);
    if (pl.flat) W.flat.set(G.idx(x, y), kind);
    else if (pl.tree) G.World.addObj(W, 'tree', x, y, 1, 1, { kind: pl.tree, stage: 0, hp: 1, age: 0 });
    else if (pl.fruit) G.World.addObj(W, 'tree', x, y, 1, 1, { kind: 'fruit', fruit: pl.fruit, stage: 0, hp: 1, age: 0 });
    else if (pl.site) G.World.addObj(W, 'site', x, y, pl.w, pl.h, { kind, work: 0, need: pl.site });
    else {
      const o = G.World.addObj(W, 'place', x, y, pl.w, pl.h, { kind, day: this.S.day });
      if (kind === 'chest') o.items = new Array(24).fill(null);
    }
    this.take(p, p.sel); G.Audio.sfx('place'); p.useT = 0.2; p.cool = 0.25;
    G.FX.add('dust', x * 32 + pl.w * 16, y * 32 + pl.h * 32, { n: 6, c: '#CDB48A' });
    if (kind === 'channel') G.Sim.updateChannels(W);
  },
  placeOrigin(p, kind, tx, ty) {
    const pl = G.PLACE[kind];
    if (pl.w === 1 && pl.h === 1) return [tx, ty];
    switch (p.dir) {
      case 0: return [tx - Math.floor(pl.w / 2), ty];
      case 3: return [tx - Math.floor(pl.w / 2), ty - pl.h + 1];
      case 1: return [tx - pl.w + 1, ty - Math.floor(pl.h / 2)];
      default: return [tx, ty - Math.floor(pl.h / 2)];
    }
  },

  harvest(p, tx, ty) {
    const S = this.S, W = this.W, i = G.idx(tx, ty), cr = W.crops.get(i);
    if (!cr || cr.dead || G.Sim.cropStage(cr) !== 4) return false;
    const c = G.CROPS[cr.type], so = W.soil.get(i);
    G.Undo.rec(p, '收获', [i]);
    let n = c.yield[0] + Math.floor(Math.random() * (c.yield[1] - c.yield[0] + 1)) + ((cr.tr && cr.tr.y) || 0);
    let q = 0;
    const lv = this.level(p, 'farm');
    if (so && so.f > 70 && Math.random() < 0.5) q++;
    if (Math.random() < lv * 0.05 + (cr.bonus ? 0.25 : 0)) q++;
    if (cr.frosted) { q++; this.say(p, '霜打过，更甜了！', 1.6); }
    if (c.pollinate) { const bee = G.Sim.near(W, tx, ty, 6, o => o.t === 'place' && o.kind === 'beehive'); const flw = [...W.crops.entries()].some(([j, k]) => k.type === 'sunflower' && G.dist(j % G.MAP_W, (j / G.MAP_W) | 0, tx, ty) < 5); if (bee || flw) { q++; n++; } }
    if (c.windPollinate) {
      let nb = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const k = W.crops.get(G.idx(tx + dx, ty + dy)); if (k && k.type === 'corn') nb++; }
      if (nb < 3) { n = 1; q = 0; if (!S.cornSaid) { S.cornSaid = true; this.toast(p.id, '玉米靠风授粉，至少 4 株挨着种才结得满。'); } }
    }
    if (cr.bolted) { q = 0; this.say(p, '天太热，抽薹了，口感变差。', 2); }
    if (cr.sick) q = Math.max(0, q - 1);
    q = Math.min(2, q);
    this.spawnDrop(c.item, n, q, tx * 32 + 16, ty * 32 + 12);
    if (so) { so.f = Math.max(10, Math.min(100, so.f + (c.fixN ? 15 : -8))); so.fam = c.fam; }
    if (c.regrow) { cr.g = c.days - c.regrow * 0.9; cr.bonus = 0; } else W.crops.delete(i);
    S.stats.crops[p.id] += n;
    this.xp(p, 'farm', 4); G.Audio.sfx('harvest');
    G.FX.add('leaf', tx * 32 + 16, ty * 32 + 10, { n: 5, c: c.leaf });
    return true;
  },

  doAct(p) {
    const S = this.S, W = this.W;
    const [tx, ty] = this.target(p);
    const fx = p.x + this.dirVec(p.dir)[0] * 20, fy = p.y - 8 + this.dirVec(p.dir)[1] * 20;
    const held = this.held(p);
    const other = S.players[1 - p.id];
    // 传说鱼抄网
    if (other.active && other.fish && other.fish.st === 'net' && G.dist(p.x, p.y, other.fish.bx, other.fish.by) < 130) { this.catchFish(other, true, p); return; }
    // 村民
    for (const n of this.npcs) {
      if (n.hidden || G.dist(fx, fy, n.x, n.y - 14) > 38) continue;
      return this.talk(p, n);
    }
    // 鸡
    for (const ch of this.chickens) {
      if (G.dist(fx, fy, ch.x, ch.y - 8) > 26) continue;
      if (!ch.data.petted) { ch.data.petted = true; ch.data.mood = Math.min(100, (ch.data.mood || 50) + 12); }
      G.FX.add('heart', ch.x, ch.y - 22, { n: 1, c: '#C0705A', life: 1 }); G.Audio.sfx('cluck'); return;
    }
    // 牛羊（在外面吃草时）
    for (const a of (this.barnAnimals || [])) {
      if (G.dist(fx, fy, a.x, a.y - 14) > 34) continue;
      if (!a.data.petted) { G.Undo.rec(p, '摸' + a.data.name, []); a.data.petted = true; a.data.mood = Math.min(100, (a.data.mood || 50) + 12); }
      this.say(p, a.data.name + ' 心情 ' + Math.round(a.data.mood) + '。', 1.4);
      G.FX.add('heart', a.x, a.y - a.h - 4, { n: 2, c: '#C0705A', life: 1 }); G.Audio.sfx(a.data.kind === 'cow' ? 'moo' : 'baa'); return;
    }
    // 物件
    const cands = [[tx, ty], [Math.floor(fx / 32), Math.floor(fy / 32)]];
    for (const [x, y] of cands) {
      const o = G.World.objAt(W, x, y), i = G.idx(x, y);
      const cr = W.crops.get(i);
      if (cr && !cr.dead && G.Sim.cropStage(cr) === 4 && this.harvest(p, x, y)) return;
      if (!o) continue;
      if (this.actObj(p, o, held)) return;
    }
    // 宠物（放在物件之后，避免和收获、开门等抢按键）
    if (this.petAct(p, fx, fy, held)) return;
    // 呼唤队友
    if (this.time - (p.lastActT || 0) < 0.35) { p.ping = 3; this.say(p, '来这里！', 1.6); G.Audio.sfx('ping'); }
    p.lastActT = this.time;
  },
  actObj(p, o, held) {
    const S = this.S, W = this.W;
    switch (o.t) {
      case 'building':
        if (o.kind === 'house') { p.inHouse = true; p.resting = false; p.fish = null; p.menu = null; p.ix = G.Rooms.START[0]; p.iy = G.Rooms.START[1]; p.dir = 3; G.Audio.sfx('door'); return true; }
        if (o.kind === 'shop') { const b = this.npcs.find(n => n.key === 'badger'); if (b && !b.hidden) G.UI.openMenu(p, 'shop'); else this.say(p, '杂货铺 9:00–17:00 营业。'); return true; }
        if (o.kind === 'nhouse') { const n = this.npcs.find(k => k.key === o.npc); this.say(p, n && n.hidden ? G.NPCS[o.npc].name + '在家，已经休息了。' : G.NPCS[o.npc].name + '不在家。'); return true; }
        return false;
      case 'board': {
        const qs = S.quests || [];
        const q = qs.find(q => !q.done && this.questCount(p, q) >= q.n);
        if (q) { this.submitQuest(p, q); return true; }
        const txt = qs.map(q => (q.done ? '✓ ' : '') + this.questText(q)).join('；');
        this.say(p, '今日委托：' + (txt || '今天没有委托。') + '。带着东西来就能交。', 5);
        return true;
      }
      case 'festival': return this.doFestival(p, o);
      case 'bin':
        if (held && G.ITEMS[held.id].cat !== 'tool') {
          o.items.push({ id: held.id, n: held.n, q: held.q, by: p.id });
          const v = G.Sim.sellPrice(S, held.id, held.q) * held.n;
          p.inv[p.sel] = null; G.Audio.sfx('ship');
          if (S.tuto && !S.tuto.ship) { S.tuto.ship = true; this.tuto(); }
          this.say(p, '装箱 ' + G.ITEMS[held.id].name + '，明早结算约 ' + v + ' 金。', 1.6);
        } else this.say(p, '拿着要卖的东西按互动键装箱。夜里结算。');
        return true;
      case 'forage': {
        if (o.tide && G.Sim.tide(S) > 0.55) { this.say(p, '涨潮了，等退潮再来挖。'); return true; }
        G.Undo.rec(p, '捡起' + G.ITEMS[o.item].name, G.Undo.cellsOf(o));
        G.World.removeObj(W, o.id);
        const q = Math.random() < this.level(p, 'forage') * 0.06 ? 1 : 0;
        this.give(p, o.item, 1, q); this.xp(p, 'forage', 3); G.Audio.sfx('pop');
        return true;
      }
      case 'bush':
        if (this.season === 1 && o.berries !== false) { G.Undo.rec(p, '摘树莓', G.Undo.cellsOf(o)); o.berries = false; o.shake = 0.3; this.spawnDrop('raspberry', 2 + Math.floor(Math.random() * 2), 0, o.x * 32 + 16, o.y * 32 + 16); this.xp(p, 'forage', 2); return true; }
        return false;
      case 'tree':
        if (o.kind === 'fruit' && o.fruitReady) { G.Undo.rec(p, '摘' + G.ITEMS[o.fruit].name, G.Undo.cellsOf(o)); o.fruitReady = false; o.shake = 0.4; for (let k = 0; k < 3; k++) this.spawnDrop(o.fruit, 1, 0, o.x * 32 + 16 + (k - 1) * 14, o.y * 32 + 24); G.Audio.sfx('pop'); return true; }
        o.shake = 0.3; return false;
      case 'site': {
        G.Undo.rec(p, '建造' + (o.kind === 'coop' ? '鸡舍' : '水井'), G.Undo.cellsOf(o));
        const other = S.players[1 - p.id];
        const solo = !other.active || other.inHouse;
        const together = o.lastWork && o.lastWork[other.id] && this.time - o.lastWork[other.id] < 0.7;
        o.lastWork = o.lastWork || {}; o.lastWork[p.id] = this.time;
        o.work += together ? 2.5 : 1;
        if (together) { this.combo(p, 1, '一起盖'); o.lastWork[other.id] = 0; }
        else if (!solo && this.time - (p.siteSaid || 0) > 5) { p.siteSaid = this.time; this.say(p, '叫上队友一起敲，快得多！', 2); }
        p.useT = 0.22; this.cost(p, 1, 'chop'); G.Audio.sfx('hammer');
        G.FX.add('chip', (o.x + o.w / 2) * 32, (o.y + o.h) * 32 - 20, { n: 3, c: '#B48C62' });
        if (o.work >= o.need) {
          const k = o.kind, x = o.x, y = o.y, pl = G.PLACE[k];
          G.World.removeObj(W, o.id);
          const b = G.World.addObj(W, 'place', x, y, pl.w, pl.h, { kind: k, day: S.day });
          if (k === 'coop') { b.chickens = []; b.hay = 0; b.eggs = 0; }
          this.toast(-1, (k === 'coop' ? '鸡舍' : '水井') + '盖好了！'); G.Audio.sfx('level');
          if (k === 'well') G.Sim.updateChannels(W);
        }
        return true;
      }
      case 'place': return this.actPlace(p, o, held);
    }
    return false;
  },
  actPlace(p, o, held) {
    const S = this.S, W = this.W;
    switch (o.kind) {
      case 'chest': G.UI.openMenu(p, 'chest', o); return true;
      case 'gate': return false;
      case 'well': p.water = this.waterMax(p); G.Audio.sfx('fill'); this.say(p, '水壶装满了。', 1); return true;
      case 'campfire': {
        if (!held) { this.say(p, '暖和……拿着鱼或蔬菜可以烤着吃。', 1.6); return true; }
        const okFood = G.ITEMS[held.id].cat === 'fish' || ((G.ITEMS[held.id].veg || G.ITEMS[held.id].cat === 'forage') && G.ITEMS[held.id].energy && !G.ITEMS[held.id].fruit);
        if (okFood) G.Undo.rec(p, '烤东西', G.Undo.cellsOf(o));
        const def = G.ITEMS[held.id];
        let out = null;
        if (def.cat === 'fish') out = 'grilled_fish';
        else if ((def.veg || def.cat === 'forage') && def.energy && !def.fruit) out = 'roast_veg';
        if (!out) { this.say(p, '这个没法烤。', 1.2); return true; }
        this.take(p, p.sel);
        const other = S.players[1 - p.id];
        if (o.cook && o.cook.pid === other.id && this.time - o.cook.t < 10) {
          this.give(p, 'stew', 1, 0); this.give(other, 'stew', 1, 0); o.cook = null;
          p.warmth = other.warmth = 100;
          this.combo(p, 2, '双人炖锅');
          this.toast(-1, '两人一起下锅，做出了双人炖锅！');
        } else {
          this.give(p, out, 1, 0); o.cook = { pid: p.id, t: this.time };
          if (other.active && !other.inHouse && G.dist(other.x, other.y, p.x, p.y) < 160) this.say(p, '一起加点料？10 秒内放进来就能炖一锅！', 2.6);
        }
        G.Audio.sfx('sizzle'); G.FX.add('spark', o.x * 32 + 16, o.y * 32 + 10, { n: 8, c: '#F0B54C', life: 0.7 });
        return true;
      }
      case 'jar':
        if (o.ready) { G.Undo.rec(p, '取出' + G.ITEMS[o.out].name, G.Undo.cellsOf(o)); this.give(p, o.out, 1, o.outQ || 0); o.outQ = 0; const it = p.inv.find(s => s && s.id === o.out); o.input = null; o.ready = false; o.days = 0; G.Audio.sfx('pop'); return true; }
        if (o.input) { this.say(p, (o.input === 'milk' ? '奶酪还在发酵，' + (3 - (o.days || 0)) : '还在腌，' + (2 - (o.days || 0))) + ' 天后好。'); return true; }
        if (held) {
          const def = G.ITEMS[held.id];
          if (held.id === 'milk') {
            G.Undo.rec(p, '做奶酪', G.Undo.cellsOf(o));
            o.input = 'milk'; o.out = 'cheese'; o.days = 0; o.outQ = held.q || 0;
            this.take(p, p.sel); this.say(p, '牛奶倒进酱缸了，3 天后变成奶酪。', 1.8); G.Audio.sfx('plant'); return true;
          }
          if (def.fruit || def.veg) {
            G.Undo.rec(p, '腌制', G.Undo.cellsOf(o));
            o.input = held.id; o.out = def.fruit ? 'jam' : 'pickle'; o.days = 0;
            G.ITEMS[o.out].base = (G.ITEMS[o.out].base || 0);
            o.value = Math.round((def.price || 30) * 2 + 30);
            this.take(p, p.sel); this.say(p, '放进去了，2 天后来取。', 1.4); G.Audio.sfx('plant'); return true;
          }
        }
        this.say(p, '放入水果做果酱，放入蔬菜做腌菜，倒进牛奶做奶酪。'); return true;
      case 'beehive':
        if ((o.days || 0) >= 4) { G.Undo.rec(p, '取蜂蜜', G.Undo.cellsOf(o)); o.days = 0; this.give(p, 'honey', 1, 0); G.Audio.sfx('pop'); }
        else this.say(p, this.season === 3 ? '冬天蜜蜂不出巢。' : '蜂蜜还没满，' + (4 - (o.days || 0)) + ' 天后来。');
        return true;
      case 'barn': {
        o.animals = o.animals || []; o.hay = o.hay || 0; o.milk = o.milk || 0; o.wool = o.wool || 0;
        const cells = G.Undo.cellsOf(o);
        if (held && held.id === 'hay') { G.Undo.rec(p, '喂干草', cells); o.hay += held.n; p.inv[p.sel] = null; this.say(p, '食槽里有 ' + o.hay + ' 份干草。', 1.6); G.Audio.sfx('pop'); return true; }
        if (held && (held.id === 'cow' || held.id === 'sheep')) {
          if (o.animals.length >= 4) { this.say(p, '畜棚满了（最多 4 头）。', 1.8); return true; }
          G.Undo.rec(p, '放入' + G.ITEMS[held.id].name, cells);
          this.take(p, p.sel);
          const nm = (held.id === 'cow' ? '奶牛' : '绵羊') + (o.animals.length + 1);
          o.animals.push({ kind: held.id, v: Math.floor(Math.random() * 2), name: nm, mood: 60, age: 0, wool: 0 });
          this.toast(-1, '畜棚里多了一头' + nm + '。养大后' + (held.id === 'cow' ? '每天产奶' : '每 7 天长一份羊毛') + '。');
          G.Audio.sfx(held.id === 'cow' ? 'moo' : 'baa'); return true;
        }
        if (o.milk > 0) { G.Undo.rec(p, '取牛奶', cells); this.give(p, 'milk', o.milk, o.milkQ || 0); this.say(p, '取到 ' + o.milk + ' 瓶牛奶。', 1.8); o.milk = 0; o.milkQ = 0; G.Audio.sfx('pop'); return true; }
        if (o.wool > 0) { G.Undo.rec(p, '取羊毛', cells); this.give(p, 'wool', o.wool, o.woolQ || 0); o.woolQ = 0; this.say(p, '剪下 ' + o.wool + ' 份羊毛。', 1.8); o.wool = 0; G.Audio.sfx('scythe'); return true; }
        const unp = o.animals.filter(a => !a.petted);
        if (unp.length) { G.Undo.rec(p, '摸牛羊', cells); for (const a of unp) { a.petted = true; a.mood = Math.min(100, (a.mood || 50) + 10); } this.say(p, '挨个摸了摸，' + unp.length + ' 只牛羊心情变好了。', 2); G.FX.add('heart', (o.x + 2.5) * 32, o.y * 32 + 20, { n: 4, c: '#C0705A', life: 1.1 }); G.Audio.sfx(unp.some(a => a.kind === 'cow') ? 'moo' : 'baa'); return true; }
        const st = o.animals.map(a => a.name + '（' + (a.kind === 'cow' ? '牛' : '羊') + (a.age < 5 ? '·幼崽' : '') + '，心情 ' + Math.round(a.mood || 50) + '）').join('、') + (o.preg ? '；怀孕中，还有 ' + (10 - o.preg.days) + ' 天出生' : '');
        this.say(p, (o.animals.length ? st : '畜棚空着，去杂货铺买奶牛或绵羊。') + ' 干草 ' + o.hay + ' 份。', 2.8);
        return true;
      }
      case 'coop': {
        if (held && held.id === 'hay') { G.Undo.rec(p, '喂干草', G.Undo.cellsOf(o)); o.hay += held.n; p.inv[p.sel] = null; this.say(p, '食槽里有 ' + o.hay + ' 份干草。', 1.6); G.Audio.sfx('pop'); return true; }
        if (held && held.id === 'egg' && !o.eggs) {
          if (o.incub) { this.say(p, '孵蛋草窝里已经有一个蛋了，还要 ' + (7 - (o.incub.days || 0)) + ' 天出壳。', 2.2); return true; }
          if (o.chickens.length >= 6) { this.say(p, '鸡舍满了，孵出来也没地方住。', 2); return true; }
          G.Undo.rec(p, '孵蛋', G.Undo.cellsOf(o));
          this.take(p, p.sel); o.incub = { days: 0 };
          this.say(p, '把蛋放进孵蛋草窝了，7 天后出壳。', 2.2); G.Audio.sfx('cluck'); return true;
        }
        if (held && held.id === 'chick') {
          if (o.chickens.length >= 6) { this.say(p, '鸡舍满了。'); return true; }
          G.Undo.rec(p, '放小鸡', G.Undo.cellsOf(o));
          this.take(p, p.sel); o.chickens.push({ name: ['小白', '花花', '团团', '笃笃', '咕咕', '豆豆'][o.chickens.length], mood: 60, age: 0 });
          this.toast(-1, '鸡舍里多了一只小鸡。'); G.Audio.sfx('cluck'); return true;
        }
        if (o.eggs > 0) { G.Undo.rec(p, '捡鸡蛋', G.Undo.cellsOf(o)); this.give(p, 'egg', o.eggs, o.eggQ || 0); o.eggs = 0; o.eggQ = 0; G.Audio.sfx('pop'); return true; }
        const unc = o.chickens.filter(c => !c.petted);
        if (unc.length && !this.chickensOut()) { G.Undo.rec(p, '摸鸡', G.Undo.cellsOf(o)); for (const c of unc) { c.petted = true; c.mood = Math.min(100, (c.mood || 50) + 12); } this.say(p, '摸了摸 ' + unc.length + ' 只鸡。', 1.6); G.Audio.sfx('cluck'); return true; }
        this.say(p, (o.chickens.length ? o.chickens.length + ' 只鸡，干草 ' + o.hay + ' 份。冬天和雨天要喂干草。' : '鸡舍空着。去杂货铺买小鸡。') + (o.incub ? ' 孵蛋中，还有 ' + (7 - o.incub.days) + ' 天出壳。' : ' 拿着鸡蛋按互动键可以孵小鸡。'), 2.6);
        return true;
      }
    }
    return false;
  },
  talk(p, n) {
    const S = this.S, def = G.NPCS[n.key];
    n.face = p;
    if (n.key === 'badger') { G.UI.openMenu(p, 'shop'); return; }
    let text = '';
    if (n.key === 'deer') {
      const tips = G.AGRO_TIPS; n.li = ((n.li === undefined ? S.day + p.id : n.li) + 1) % tips.length;
      text = '我是农技员鹿先生：' + tips[n.li];
    } else if (n.key === 'otter') {
      const s = this.season, h = S.minutes / 60, dom = G.Sim.dom(S);
      const names = [];
      for (const k in G.FISH) { const f = G.FISH[k]; if (!f.s.includes(s) || f.legend) continue; let ok = false; for (let j = 0; j < f.h.length; j += 2) if (h >= f.h[j] && h < f.h[j + 1]) ok = true; if (ok) names.push(f.name); }
      let t = '我是渔夫阿渡：' + G.SEASONS[s] + '季' + (h < 12 ? '上午' : h < 18 ? '下午' : '夜里') + '，河、湖、池塘、山溪和海里能钓到：' + names.slice(0, 7).join('、') + '。';
      if (G.Sim.isRaining(S)) t += '雨天鲶鱼最活跃。';
      if (s === 3) t += '冬天湖面结冰，用镐凿个洞可以冰钓西太公鱼。';
      if (s === 2 && dom >= 13 && dom <= 15) t += '今晚满月，湖心有老青鲤，要两个人一起才拉得上来。';
      else if (s === 2 && dom < 13) t += '秋月十三到十五的满月夜，湖心会出现老青鲤。';
      t += '带上蚯蚓当饵，鱼咬钩更快。';
      text = t;
    } else if (n.key === 'hedgehog') {
      const qs = S.quests || [];
      let t = '我是公告员刺猬小米：';
      t += qs.length ? '今天的委托有 ' + qs.filter(q => !q.done).length + ' 条：' + qs.map(q => this.questText(q)).join('；') + '，交到布告栏。' : '今天没有委托。';
      t += ' 明天预报：' + G.WEATHERS[S.forecast].name + '。';
      const tide = G.Sim.tide(S);
      t += tide < 0.45 ? '现在退潮，可以去东边滩涂挖蛤蜊。' : '现在涨潮，滩涂被淹了，等退潮再去。';
      text = t;
    }
    this.say(n, text, 5.5);
    G.Audio.sfx('talk');
  },
  throwItem(p) {
    const it = this.held(p);
    if (!it || G.ITEMS[it.id].cat === 'tool') return;
    const [dx, dy] = this.dirVec(p.dir);
    const dist = 140;
    const d = { id: it.id, n: 1, q: it.q, x: p.x, y: p.y - 4, z: 26, flight: 0.55, ft: 0, sx: p.x, sy: p.y - 4, ex: p.x + dx * dist, ey: p.y - 4 + dy * dist, thrower: p.id, noPick: 0.5 };
    this.take(p, p.sel);
    this.W.drops.push(d); p.useT = 0.18; G.Audio.sfx('throw');
  },
  spawnDrop(id, n, q, x, y, o) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      this.W.drops.push({ id, n: 1, q: q || 0, x, y, z: 6, vx: Math.cos(a) * 40, vy: Math.sin(a) * 26, vz: 70 + Math.random() * 40, noPick: (o && o.noPick) || 0.35, t: 0 });
    }
  },
  updateDrops(dt) {
    const S = this.S, W = this.W;
    const keep = [];
    for (const d of W.drops) {
      d.t = (d.t || 0) + dt;
      if (d.flight) {
        d.ft += dt;
        const t = Math.min(1, d.ft / d.flight);
        d.x = G.lerp(d.sx, d.ex, t); d.y = G.lerp(d.sy, d.ey, t); d.z = 26 * (1 - t) + Math.sin(t * Math.PI) * 50;
        // 接住
        for (const p of S.players) {
          if (!p.active || p.inHouse || p.id === d.thrower) continue;
          if (G.dist(p.x, p.y - 4, d.x, d.y) < 30 && d.z < 60 && t > 0.35) {
            if (this.addItem(p, d.id, 1, d.q) === 0) { this.combo(p, 1, '接住了'); G.Audio.sfx('catch'); d.gone = true; break; }
          }
        }
        if (d.gone) continue;
        if (t >= 1) { d.flight = 0; d.z = 0; d.vz = 30; d.vx = 0; d.vy = 0; d.t = 0; G.Audio.sfx('drop'); if (G.World.isWaterTile(W, Math.floor(d.x / 32), Math.floor(d.y / 32)) && !G.World.isIce(W, Math.floor(d.x / 32), Math.floor(d.y / 32)) && !W.flat.has(G.idx(Math.floor(d.x / 32), Math.floor(d.y / 32)))) { G.FX.add('water', d.x, d.y, { n: 8, c: '#9EC2BA' }); continue; } }
        keep.push(d); continue;
      }
      if (d.vz !== undefined) { d.x += (d.vx || 0) * dt; d.y += (d.vy || 0) * dt; d.z += d.vz * dt; d.vz -= 300 * dt; if (d.z <= 0) { d.z = 0; d.vz = Math.abs(d.vz) > 40 ? -d.vz * 0.35 : 0; d.vx *= 0.5; d.vy *= 0.5; } }
      if (d.t > d.noPick) {
        let best = null, bd = 56;
        for (const p of S.players) { if (!p.active || p.inHouse) continue; if (d.thrower === p.id && d.t < 1.2) continue; const dd = G.dist(p.x, p.y - 6, d.x, d.y); if (dd < bd) { bd = dd; best = p; } }
        if (best) {
          const ang = Math.atan2(best.y - 6 - d.y, best.x - d.x);
          d.x += Math.cos(ang) * 260 * dt; d.y += Math.sin(ang) * 260 * dt;
          if (bd < 14) { if (this.addItem(best, d.id, d.n, d.q) === 0) { G.Audio.sfx('pickup'); continue; } else d.noPick = d.t + 2; }
        }
      }
      keep.push(d);
    }
    W.drops = keep;
  },

  // ===== 作物品种选育 =====
  traitText(v) { return '产量+' + v.yield + ' 生长+' + v.speed + ' 耐霜+' + v.hardy; },
  breedList(p) {
    const S = this.S, out = [];
    const types = {};
    for (const s of p.inv) if (s && G.CROPS[s.id]) { const t = types[s.id] || (types[s.id] = { n: 0, hi: 0 }); t.n += s.n; if (s.q >= 1) t.hi += s.n; }
    for (const k in types) if (types[k].n >= 2 && types[k].hi >= 1) out.push({ type: k, n: types[k].n, hi: types[k].hi });
    return out;
  },
  breed(p, type) {
    const S = this.S, c = G.CROPS[type];
    const slots = []; for (let k = 0; k < p.inv.length; k++) { const s = p.inv[k]; if (s && s.id === type) for (let n = 0; n < s.n; n++) slots.push({ k, q: s.q || 0 }); }
    if (slots.length < 2) { this.say(p, '需要两份同一种作物才能选育。', 2); G.Audio.sfx('no'); return; }
    slots.sort((a, b) => a.q - b.q);
    // 取一份品质最高的 + 一份任意（优先用低品质的）
    const hi = slots[slots.length - 1];
    if (hi.q < 1) { this.say(p, '至少要有一份银星或金星品质的' + c.name + '才能选育。', 2.6); G.Audio.sfx('no'); return; }
    const lo = slots[0] === hi ? slots[1] : slots[0];
    G.Undo.rec(p, '选育' + c.name, []);
    this.take(p, hi.k, 1); this.take(p, lo.k, 1);
    const v = S.varieties[type] || (S.varieties[type] = { gen: 0, yield: 0, speed: 0, hardy: 0, name: '' });
    const qsum = hi.q + lo.q;
    let chance = qsum >= 4 ? 0.55 : qsum >= 3 ? 0.42 : 0.28;
    let up = '';
    const cand = ['yield', 'speed', 'hardy'].filter(t => v[t] < 2);
    if (cand.length && Math.random() < chance) { const t = cand[Math.floor(Math.random() * cand.length)]; v[t]++; up = G.TRAIT_NAME[t]; }
    v.gen++; v.name = p.name + v.gen + '号';
    this.give(p, 'vseed_' + type, 4, 0);
    const msg = '选育出「' + v.name + '」' + c.name + '：第' + v.gen + '代，' + this.traitText(v) + (up ? '，本次提升：' + up : '，这次性状没变') + '。得到 4 颗选育种。';
    this.say(p, msg, 4); this.toast(p.id, msg); G.Audio.sfx('craft');
    G.FX.add('spark', p.x, p.y - 30, { n: 12, c: '#F0B54C', sp: 50, life: 0.9 });
  },

  // ===== 小屋做饭与背包整理 =====
  COOK: [
    { out: 'grilled_fish', name: '烤鱼', need: [{ kind: 'fish', n: 1, label: '任意鱼' }] },
    { out: 'roast_veg', name: '烤蔬菜', need: [{ kind: 'veg', n: 1, label: '任意蔬菜/采集' }] },
    { out: 'salad', name: '蔬菜沙拉', need: [{ ids: ['lettuce', 'cabbage'], n: 1, label: '生菜或白菜' }, { ids: ['tomato', 'carrot', 'radish'], n: 1, label: '番茄/胡萝卜/小萝卜' }] },
    { out: 'tomato_soup', name: '番茄浓汤', need: [{ ids: ['tomato'], n: 2, label: '番茄' }] },
    { out: 'fried_egg', name: '煎蛋', need: [{ ids: ['egg'], n: 1, label: '鸡蛋' }] },
    { out: 'fish_soup', name: '鲜鱼汤', need: [{ kind: 'fish', n: 1, label: '任意鱼' }, { kind: 'veg', n: 1, label: '任意蔬菜/采集' }] },
    { out: 'berry_shake', name: '草莓奶昔', need: [{ ids: ['strawberry'], n: 1, label: '草莓' }, { ids: ['milk'], n: 1, label: '牛奶' }] },
    { out: 'corn_soup', name: '玉米浓汤', need: [{ ids: ['corn'], n: 1, label: '玉米' }, { ids: ['milk'], n: 1, label: '牛奶' }] },
    { out: 'omelet', name: '蛋饼', need: [{ ids: ['egg'], n: 2, label: '鸡蛋' }, { ids: ['milk'], n: 1, label: '牛奶' }] },
    { out: 'veggie_stew', name: '田园炖菜', need: [{ ids: ['potato'], n: 1, label: '土豆' }, { ids: ['carrot'], n: 1, label: '胡萝卜' }, { ids: ['cabbage', 'radish'], n: 1, label: '白菜或小萝卜' }] },
    { out: 'baked_potato', name: '奶酪焗土豆', need: [{ ids: ['potato'], n: 1, label: '土豆' }, { ids: ['cheese'], n: 1, label: '奶酪' }] },
    { out: 'pancakes', name: '蜂蜜松饼', need: [{ ids: ['wheat'], n: 1, label: '小麦' }, { ids: ['egg'], n: 1, label: '鸡蛋' }, { ids: ['honey'], n: 1, label: '蜂蜜' }] },
    { out: 'pumpkin_pie', name: '南瓜派', need: [{ ids: ['pumpkin'], n: 1, label: '南瓜' }, { ids: ['wheat'], n: 1, label: '小麦' }, { ids: ['egg'], n: 1, label: '鸡蛋' }] },
    { out: 'stew', name: '双人热汤', need: [{ kind: 'crop', n: 1, label: '任意作物' }], both: true },
    { out: 'hotpot', name: '双人火锅', need: [{ kind: 'crop', n: 2, label: '任意作物' }, { kind: 'fish', n: 1, label: '任意鱼' }], both: true }
  ],
  reqOk(id, req) {
    if (req.ids) return req.ids.includes(id);
    const it = G.ITEMS[id]; if (!it) return false;
    if (req.kind === 'fish') return it.cat === 'fish';
    if (req.kind === 'veg') return (it.veg || (it.cat === 'forage' && it.energy)) && !it.fruit;
    if (req.kind === 'crop') return it.cat === 'crop' && it.veg;
    return false;
  },
  countReq(p, req) { let c = 0; for (const s of p.inv) if (s && this.reqOk(s.id, req)) c += s.n; return c; },
  canCook(p, r) { return r.need.every(req => this.countReq(p, req) >= req.n); },
  cook(p, r) {
    const S = this.S;
    if (r.both && !(S.players[0].inHouse && S.players[1].inHouse && S.players[1].active)) { this.say(p, r.name + '要两个人都在屋里才能做。', 2.4); G.Audio.sfx('no'); return; }
    if (!this.canCook(p, r)) { this.say(p, '食材不够。', 1.6); G.Audio.sfx('no'); return; }
    G.Undo.rec(p, '做' + r.name, []);
    for (const req of r.need) {
      let n = req.n;
      for (let k = 0; k < p.inv.length && n > 0; k++) { const s = p.inv[k]; if (s && this.reqOk(s.id, req)) { const m = Math.min(n, s.n); s.n -= m; n -= m; if (s.n <= 0) p.inv[k] = null; } }
    }
    if (r.both) { this.give(p, r.out, 1, 0); this.give(S.players[1 - p.id], r.out, 1, 0); this.combo(p, 2, '一起做饭'); }
    else this.give(p, r.out, 1, 0);
    G.Audio.sfx('craft'); this.say(p, '做好了：' + r.name + '（体力 +' + (G.ITEMS[r.out].energy || 0) + '）', 1.8);
    G.FX.add('spark', p.x, p.y - 30, { n: 6, c: '#F0B54C', sp: 30, life: 0.7 });
  },
  // ===== 室内走动 =====
  updateInside(p, dt) {
    const I = G.Input, id = p.id;
    if (p.bubble) { p.bubble.t += dt; if (p.bubble.t > p.bubble.dur) p.bubble = null; }
    p.useT = Math.max(0, p.useT - dt); p.cool = Math.max(0, p.cool - dt);
    if (p.menu) { G.UI.menuInput(p); return; }
    if (I.hit(id, 'undo')) { G.Undo.undo(p); return; }
    if (I.hit(id, 'menu')) { G.UI.openMenu(p, 'inv'); G.Audio.sfx('menu'); return; }
    if (p.resting) {
      if (I.hit(id, 'act') || I.hit(id, 'use') || I.hit(id, 'menu')) p.resting = false;
      return;
    }
    let mx = 0, my = 0;
    if (I.btn(id, 'left')) mx--; if (I.btn(id, 'right')) mx++; if (I.btn(id, 'up')) my--; if (I.btn(id, 'down')) my++;
    p.moving = !!(mx || my);
    if (p.moving) {
      if (Math.abs(mx) > 0 && Math.abs(my) === 0) p.dir = mx < 0 ? 1 : 2;
      else if (my !== 0 && mx === 0) p.dir = my < 0 ? 3 : 0;
      else if (p.dir === 0 || p.dir === 3) p.dir = my < 0 ? 3 : 0; else p.dir = mx < 0 ? 1 : 2;
      const len = Math.hypot(mx, my), sp = (p.kind === 'rabbit' ? 230 : 210) * (I.btn(id, 'run') ? 1.35 : 1);
      const nx = p.ix + mx / len * sp * dt, ny = p.iy + my / len * sp * dt;
      if (G.Rooms.canWalk(nx, p.iy)) p.ix = nx;
      if (G.Rooms.canWalk(p.ix, ny)) p.iy = ny;
      p.animT += dt;
      if (Math.floor(p.animT * 8) !== p.lastStep && Math.floor(p.animT * 8) % 2 === 0) { p.lastStep = Math.floor(p.animT * 8); G.Audio.step(p.kind, false); }
    } else p.animT = 0;
    if (I.hit(id, 'act') || I.hit(id, 'use')) { const hs = G.Rooms.nearest(p); if (hs) this.doRoomAct(p, hs); }
  },
  doRoomAct(p, hs) {
    if (hs.act === 'sleep') { if (!p.resting) { p.resting = true; this.say(p, '躺下睡了，等队友也来睡。', 2.2); this.checkSleep(); } return; }
    if (hs.act === 'cook') { G.UI.openMenu(p, 'cook'); G.Audio.sfx('menu'); return; }
    if (hs.act === 'breed') { G.UI.openMenu(p, 'breed'); G.Audio.sfx('menu'); return; }
    if (hs.act === 'book') { G.Codex.openBook(); return; }
    if (hs.act === 'exit') { p.inHouse = false; p.resting = false; p.menu = null; const [dx, dy] = this.W.places.houseDoor; p.x = dx * 32 + 16 + (p.id ? 22 : -22); p.y = dy * 32 + 26; p.dir = 0; G.Audio.sfx('door'); return; }
  },
  sortInv(p) {
    const order = ['tool', 'seed', 'crop', 'forage', 'fish', 'material', 'animal', 'artisan', 'food', 'place'];
    const rank = id => { const it = G.ITEMS[id]; const r = it ? order.indexOf(it.cat) : -1; return r < 0 ? 99 : r; };
    const tools = p.inv.filter(s => s && G.ITEMS[s.id].cat === 'tool');
    const rest = p.inv.filter(s => s && G.ITEMS[s.id].cat !== 'tool');
    rest.sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || a.q - b.q);
    const merged = [];
    for (const s of rest) { const t = merged.find(m => m.id === s.id && m.q === s.q && m.n < 99); if (t) { const k = Math.min(99 - t.n, s.n); t.n += k; s.n -= k; if (s.n > 0) merged.push(s); } else merged.push(s); }
    p.inv = new Array(12).fill(null);
    [...tools, ...merged].slice(0, 12).forEach((s, k) => p.inv[k] = s);
    p.sel = 0;
  },

  // ===== 钓鱼 =====
  startFishing(p) { p.fish = { st: 'charge', power: 0, t: 0 }; },
  bodyAt(x, y) {
    const W = this.W, i = G.idx(x, y);
    if (!G.World.isWaterTile(W, x, y)) return null;
    if (W.flat.get(i) === 'bridge' || W.flat.get(i) === 'bridge0') return null;
    if (G.World.isIce(W, x, y)) return this.S.holes.includes(i) ? 'ice' : null;
    return { 1: 'river', 2: 'lake', 3: 'sea', 4: 'pond', 5: 'stream' }[W.wb[i]] || 'river';
  },
  pickFish(body) {
    const S = this.S, h = S.minutes / 60, s = this.season, dom = G.Sim.dom(S);
    if (Math.random() < 0.07) return Math.random() < 0.5 ? 'trash' : 'boot';
    const list = [];
    for (const k in G.FISH) {
      const f = G.FISH[k];
      if (!f.w.includes(body) || !f.s.includes(s)) continue;
      const hs = f.h;
      let ok = false;
      for (let j = 0; j < hs.length; j += 2) if (h >= hs[j] && h < hs[j + 1]) ok = true;
      if (!ok) continue;
      if (f.cold && S.tMean > f.cold) continue;
      if (f.legend && (S.legendCaught || dom < 13 || dom > 15)) continue;
      let wgt = f.legend ? (S.combo >= 100 ? 0.6 : 0.35) * 10 : 10 - f.diff * 0.6;
      if (f.rain && G.Sim.isRaining(S)) wgt *= 2.5;
      list.push([k, wgt]);
    }
    if (body === 'stream' && S.tMean > 18) this.toastOnce('trout', '溪水太暖了，虹鳟躲去了上游深处。');
    if (!list.length) return 'trash';
    let tot = list.reduce((a, b) => a + b[1], 0), x = Math.random() * tot;
    for (const [k, wv] of list) { x -= wv; if (x <= 0) return k; }
    return list[0][0];
  },
  toastOnce(key, text) { this._once = this._once || {}; if (this._once[key] === this.S.day) return; this._once[key] = this.S.day; this.toast(-1, text); },
  updateFishing(p, dt) {
    const F = p.fish, I = G.Input, id = p.id, S = this.S;
    F.t += dt;
    if (I.hit(id, 'act') && F.st !== 'fight' && F.st !== 'net') { p.fish = null; return; }
    if (F.st === 'charge') {
      F.power = 0.5 - 0.5 * Math.cos(F.t * 3.2);
      if (!I.btn(id, 'use')) {
        const [dx, dy] = this.dirVec(p.dir);
        const wind = S.weather === 'windy' ? (Math.sin(this.time * 0.3) * 0.8) : 0;
        const dist = (1.4 + F.power * 4.4) * 32;
        F.bx = p.x + dx * dist + (dy ? wind * 32 : 0); F.by = p.y - 6 + dy * dist + (dx ? wind * 20 : 0);
        F.sx = p.x + dx * 14; F.sy = p.y - 40;
        F.st = 'cast'; F.t = 0; this.cost(p, 2, 'fish'); G.Audio.sfx('cast'); p.useT = 0.3;
      }
      return;
    }
    if (F.st === 'cast') {
      if (F.t > 0.45) {
        const tx = Math.floor(F.bx / 32), ty = Math.floor(F.by / 32);
        const body = this.bodyAt(tx, ty);
        if (!body) { this.say(p, G.World.isIce(this.W, tx, ty) ? '冰面上要先用镐凿个洞。' : '没抛进水里。', 1.4); p.fish = null; return; }
        F.body = body; F.st = 'wait'; F.t = 0; G.Audio.sfx('plop'); G.FX.add('water', F.bx, F.by, { n: 6, c: '#F6F0E2', sp: 20 });
        let wait = 2.5 + Math.random() * 6.5;
        if (this.count(p, 'bait') > 0) { wait *= 0.6; this.removeItem(p, 'bait', 1); }
        if (G.Sim.isRaining(S)) wait *= 0.85;
        F.biteAt = wait; F.cue = wait - (p.kind === 'fox' ? 0.4 : 0);
      }
      return;
    }
    if (F.st === 'wait') {
      if (I.hit(id, 'use')) { if (F.t < F.biteAt) { this.say(p, '收早了，鱼被吓跑了。', 1.4); p.fish = null; return; } }
      if (F.t >= F.biteAt && I.hit(id, 'use')) this.hook(p);
      else if (F.t > F.biteAt + 0.75) { this.say(p, '鱼跑了……', 1.2); p.fish = null; }
      if (F.t >= F.biteAt && !F.bitSnd) { F.bitSnd = true; G.Audio.sfx('bite'); }
      return;
    }
    if (F.st === 'fight') {
      const f = G.FISH[F.fish] || { diff: 1 };
      const hold = I.btn(id, 'use');
      F.ten += (hold ? 0.72 : -0.7) * dt;
      F.dashT -= dt;
      if (F.dashT <= 0) { if (Math.random() < 0.65) F.dash = 0.3 + Math.random() * 0.4; else F.rush = 0.25 + Math.random() * 0.35; F.dashT = (0.8 + Math.random() * 1.6) / (1 + f.diff * 0.08); }
      if (F.dash > 0) { F.dash -= dt; F.ten += (0.3 + f.diff * 0.08) * dt; }
      if (F.rush > 0) { F.rush -= dt; F.ten -= (0.2 + f.diff * 0.068) * dt; }
      const [lo, hi] = this.fishZone(p, f.diff);
      if (F.ten >= lo && F.ten <= hi) F.prog += (0.2 - f.diff * 0.0095 + this.tlv(p, 'rod') * 0.012) * dt; else F.prog -= (0.05 + f.diff * 0.004) * dt;
      if (F.ten < 0.06) F.slack += dt; else F.slack = 0;
      if (F.ten > 1) { this.say(p, '线断了！', 1.6); G.Audio.sfx('snap'); p.fish = null; return; }
      if (F.prog <= 0 || F.slack > 1.3) { this.say(p, '鱼脱钩了。', 1.6); p.fish = null; return; }
      F.ten = Math.max(0, F.ten);
      if (F.prog >= 1) {
        if (f.legend) {
          const other = S.players[1 - p.id];
          F.st = 'net'; F.t = 0; this.toast(-1, '老青鲤被拉到岸边了！队友快到旁边按互动键用抄网！');
          if (!other.active || other.inHouse) this.say(p, '一个人拉不上来……', 2);
        } else this.catchFish(p, false);
      }
      return;
    }
    if (F.st === 'net') {
      if (F.t > 4) { F.st = 'fight'; F.prog = 0.55; F.t = 0; this.say(p, '没抄到，它又挣回去了！', 1.6); }
    }
  },
  fishZone(p, diff) { const l = this.level(p, 'fish') * 0.012 + this.tlv(p, 'rod') * 0.02; return [0.3 + diff * 0.01 - l, 0.78 - diff * 0.01 + l]; },
  hook(p) {
    const F = p.fish;
    F.fish = this.pickFish(F.body);
    if (F.fish === 'trash' || F.fish === 'boot') { this.give(p, F.fish, 1, 0); this.say(p, '钓上来一个' + G.ITEMS[F.fish].name + '……', 1.6); p.fish = null; return; }
    F.st = 'fight'; F.ten = 0.5; F.prog = 0.25; F.dashT = 1; F.dash = 0; F.rush = 0; F.slack = 0; F.t = 0;
    G.Audio.sfx('hook');
  },
  catchFish(p, netted, helper) {
    const S = this.S, F = p.fish, f = G.FISH[F.fish];
    const size = Math.round(f.size[0] + (f.size[1] - f.size[0]) * Math.pow(Math.random(), 1.6));
    const rel = (size - f.size[0]) / (f.size[1] - f.size[0]);
    const q = rel > 0.8 ? 2 : rel > 0.5 ? 1 : 0;
    this.give(p, 'fish_' + F.fish, 1, q);
    S.stats.fish[F.fish] = Math.max(S.stats.fish[F.fish] || 0, size);
    if (!S.stats.bestFish || size > S.stats.bestFish.size) S.stats.bestFish = { fish: F.fish, size, by: p.id };
    this.say(p, '钓到了 ' + f.name + ' ' + size + 'cm！', 2.4);
    this.xp(p, 'fish', 5 + f.diff * 2);
    G.Audio.sfx('fanfare');
    if (f.legend) { S.legendCaught = true; this.combo(helper || p, 5, '传说鱼'); this.toast(-1, '两人合力钓起了传说中的老青鲤！'); }
    p.fish = null;
  },

  // ===== 宠物 =====
  updatePets(dt) {
    const S = this.S;
    for (const pet of S.pets) {
      pet.mt = (pet.mt || 0) + dt;
      pet.sit = Math.max(0, (pet.sit || 0) - dt);
      let tx, ty;
      const owner = pet.owner >= 0 ? S.players[pet.owner] : null;
      if (owner && owner.active && !owner.inHouse) { tx = owner.x + (pet.kind === 'dog' ? -26 : 26); ty = owner.y + 8; }
      else { const [dx, dy] = this.W.places.houseDoor; tx = dx * 32 + (pet.kind === 'dog' ? -40 : 56); ty = dy * 32 + 30; }
      // 狗赶乌鸦
      if (pet.kind === 'dog') for (const c of this.crows) if (c.st === 'peck' && G.dist(c.x, c.y, pet.x, pet.y) < 220) { tx = c.x; ty = c.y; if (G.dist(c.x, c.y, pet.x, pet.y) < 40) { c.st = 'away'; c.t = 0; G.Audio.sfx('bark'); this.say(pet, '汪！', 1); } break; }
      const d = G.dist(tx, ty, pet.x, pet.y);
      pet.moving = d > 30 && pet.sit <= 0;
      if (pet.moving) {
        const sp = Math.min(d * 2.2, 150);
        const vx = (tx - pet.x) / d * sp * dt, vy = (ty - pet.y) / d * sp * dt;
        pet.x += vx; pet.y += vy;
        pet.dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 1 : 2) : (vy < 0 ? 3 : 0);
        pet.frame = Math.floor(pet.mt * 9) % 4;
        if (d > 600) { pet.x = tx; pet.y = ty; }
      } else pet.frame = 0;
      if (pet.bubble) { pet.bubble.t += dt; if (pet.bubble.t > pet.bubble.dur) pet.bubble = null; }
    }
  },
  // ===== 鸡 =====
  chickensOut() { const h = this.hour; return h >= 8 && h < 18 && !G.Sim.isRaining(this.S) && this.S.weather !== 'snow' && this.season !== 3; },
  updateChickens(dt) {
    const out = this.chickensOut();
    const coops = [...this.W.objs.values()].filter(o => o.t === 'place' && o.kind === 'coop');
    const want = [];
    if (out) for (const c of coops) for (const ch of c.chickens || []) want.push([c, ch]);
    if (this.chickens.length !== want.length) {
      this.chickens = want.map(([c, ch], k) => ({ coop: c, data: ch, x: (c.x + 2) * 32 + (k % 3) * 10, y: (c.y + c.h) * 32 + 14, tx: 0, ty: 0, t: 0, dir: 0, frame: 0 }));
    }
    for (const ch of this.chickens) {
      ch.t -= dt;
      if (ch.t <= 0) { ch.t = 1.5 + Math.random() * 3; const c = ch.coop; ch.tx = (c.x + 2) * 32 + (Math.random() - 0.5) * 220; ch.ty = (c.y + c.h) * 32 + 20 + Math.random() * 120; ch.walk = Math.random() < 0.6; }
      if (ch.walk) {
        const d = G.dist(ch.tx, ch.ty, ch.x, ch.y);
        if (d > 4) { const vx = (ch.tx - ch.x) / d * 34 * dt, vy = (ch.ty - ch.y) / d * 34 * dt; const nx = ch.x + vx, ny = ch.y + vy; if (G.World.walkable(this.W, Math.floor(nx / 32), Math.floor((ny - 3) / 32))) { ch.x = nx; ch.y = ny; } else ch.walk = false; ch.dir = vx < 0 ? 1 : 2; ch.frame = Math.floor(this.time * 8) % 2; }
      }
    }
  },
  updateBarnAnimals(dt) {
    const out = this.chickensOut();
    const barns = [...this.W.objs.values()].filter(o => o.t === 'place' && o.kind === 'barn');
    const want = [];
    if (out) for (const b of barns) for (const a of b.animals || []) want.push([b, a]);
    if (this.barnAnimals.length !== want.length) this.barnAnimals = want.map(([b, a], k) => ({ barn: b, data: a, spr: a.kind === 'cow' ? 'o_cow' + (1 + (a.v || 0)) : 'o_sheep' + (1 + (a.v || 0)), h: (a.kind === 'cow' ? 40 : 34) * (a.age < 5 ? 0.62 : 1), x: (b.x + 2) * 32 + (k % 2) * 20, y: (b.y + b.h) * 32 + 16, tx: 0, ty: 0, t: 0, dir: 2, walk: false, mt: 0 }));
    for (const a of this.barnAnimals) {
      a.t -= dt;
      if (a.t <= 0) { a.t = 2.5 + Math.random() * 4; const b = a.barn; a.tx = (b.x + 2.5) * 32 + (Math.random() - 0.5) * 240; a.ty = (b.y + b.h) * 32 + 22 + Math.random() * 110; a.walk = Math.random() < 0.55; }
      if (a.walk) {
        const d = G.dist(a.tx, a.ty, a.x, a.y);
        if (d > 4) { const vx = (a.tx - a.x) / d * 26 * dt, vy = (a.ty - a.y) / d * 26 * dt; const nx = a.x + vx, ny = a.y + vy; if (G.World.walkable(this.W, Math.floor(nx / 32), Math.floor((ny - 3) / 32))) { a.x = nx; a.y = ny; a.mt += dt; a.dir = vx < 0 ? 1 : 2; } else a.walk = false; }
      }
    }
  },
  // ===== 乌鸦 =====
  planCrows() {
    const S = this.S, W = this.W;
    if (G.Sim.isRaining(S) || S.weather === 'snow') return;
    const crops = [...W.crops.entries()].filter(([i, c]) => !c.dead && G.Sim.cropStage(c) >= 2);
    if (crops.length < 6) return;
    const n = Math.min(3, Math.floor(crops.length / 12) + (Math.random() < 0.5 ? 1 : 0));
    const scares = [...W.objs.values()].filter(o => o.t === 'place' && o.kind === 'scarecrow');
    for (let k = 0; k < n; k++) {
      const [i] = crops[Math.floor(Math.random() * crops.length)];
      const x = i % G.MAP_W, y = (i / G.MAP_W) | 0;
      if (scares.some(s => G.dist(s.x, s.y, x, y) <= (S.day - s.day > 7 ? 3 : 6))) continue;
      this.crows.push({ i, x: x * 32 + 16 - 400, y: y * 32 + 16 - 300, tx: x * 32 + 16, ty: y * 32 + 18, st: 'in', t: 0 });
    }
    if (this.crows.length) G.Audio.sfx('caw');
  },
  crowsEat() {
    let eaten = 0;
    for (const c of this.crows) if (c.st === 'peck' && this.W.crops.has(c.i)) { this.W.crops.delete(c.i); eaten++; c.st = 'away'; c.t = 0; }
    if (eaten) this.toast(-1, '乌鸦吃掉了 ' + eaten + ' 株作物。放个稻草人，或者把它们赶走。');
  },
  updateCrows(dt) {
    for (const c of this.crows) {
      c.t += dt;
      if (c.st === 'in') { const d = G.dist(c.tx, c.ty, c.x, c.y); if (d < 6) { c.st = 'peck'; } else { c.x += (c.tx - c.x) / d * 160 * dt; c.y += (c.ty - c.y) / d * 160 * dt; } }
      else if (c.st === 'peck') {
        for (const p of this.S.players) if (p.active && !p.inHouse && G.dist(p.x, p.y, c.x, c.y) < 80) { c.st = 'away'; c.t = 0; G.Audio.sfx('caw'); }
        if (!this.W.crops.has(c.i)) { c.st = 'away'; c.t = 0; }
      } else { c.x += 200 * dt; c.y -= 160 * dt; }
    }
    this.crows = this.crows.filter(c => !(c.st === 'away' && c.t > 3));
  },
  // ===== 村民 =====
  initNPCs() {
    const W = this.W;
    const rx = Math.round(W.riverX(92));
    let ox = rx + 3;
    while (!G.World.walkable(W, ox, 92) && ox < rx + 8) ox++;
    this.npcs = [
      { key: 'badger', sched: [[9, 17, 29, 83.5, 0]] },
      { key: 'deer', sched: [[8, 12, 34, 87, 5], [12, 15, 37, 85, 1], [15, 18, 72, 84, 3], [18, 21, 34, 87, 4]] },
      { key: 'hedgehog', sched: [[9, 13, 30, 92, 7], [13, 17, 96, 80, 4]] },
      { key: 'otter', sched: [[6, 11, ox, 92.5, 0], [15, 19, ox, 92.5, 0], [11, 15, 44, 118, 4]] }
    ].map(n => Object.assign(n, { x: 0, y: 0, hidden: true, dir: 0, frame: 0, t: 0, mt: 0 }));
    for (const n of this.npcs) this.npcPlace(n, true);
  },
  npcSlot(n) { const h = this.hour; return n.sched.find(s => h >= s[0] && h < s[1]); },
  npcPlace(n, force) {
    const s = this.npcSlot(n);
    if (!s) { n.hidden = true; return; }
    if (n.hidden || force) { n.hidden = false; n.x = s[2] * 32 + 16; n.y = s[3] * 32 + 16; n.goal = [n.x, n.y]; }
  },
  updateNPCs(dt) {
    for (const n of this.npcs) {
      if (n.bubble) { n.bubble.t += dt; if (n.bubble.t > n.bubble.dur) n.bubble = null; }
      const s = this.npcSlot(n);
      if (!s) { n.hidden = true; continue; }
      if (n.hidden) { this.npcPlace(n, true); continue; }
      const base = [s[2] * 32 + 16, s[3] * 32 + 16];
      if (!n.slot || n.slot !== s) { n.slot = s; n.goal = base; n.stuck = 0; }
      n.t -= dt;
      if (n.t <= 0 && s[4] > 0) { n.t = 3 + Math.random() * 5; n.goal = [base[0] + (Math.random() - 0.5) * s[4] * 64, base[1] + (Math.random() - 0.5) * s[4] * 48]; }
      if (n.bubble) { if (n.face) { const dx = n.face.x - n.x, dy = n.face.y - n.y; n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); } n.frame = 0; continue; }
      const d = G.dist(n.goal[0], n.goal[1], n.x, n.y);
      if (d > 4) {
        const vx = (n.goal[0] - n.x) / d * 55 * dt, vy = (n.goal[1] - n.y) / d * 55 * dt;
        const ox = n.x, oy = n.y;
        this.moveBody(n, vx, vy);
        if (G.dist(ox, oy, n.x, n.y) < 0.2) { n.stuck += dt; if (n.stuck > 1.5) { if (G.dist(n.x, n.y, base[0], base[1]) > 200) { n.x = base[0]; n.y = base[1]; } n.goal = [n.x, n.y]; n.stuck = 0; } }
        n.mt += dt; n.frame = Math.floor(n.mt * 7) % 4;
        n.dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 1 : 2) : (vy < 0 ? 3 : 0);
      } else { n.frame = 0; if (s[4] === 0) n.dir = 0; }
    }
  },

  // ===== 睡觉 =====
  checkSleep() {
    const act = this.activePlayers();
    if (act.every(p => p.inHouse && p.resting)) this.sleep(false);
    else this.toast(-1, '等队友也回家，一起睡觉。');
  },
  sleep(forced) {
    if (this.trans) return;
    const passed = [];
    if (forced) for (const p of this.activePlayers()) if (!p.inHouse) passed.push(p.id);
    this.trans = { t: 0, phase: 'out', passed, forced };
    G.Audio.sfx('sleep');
  },
  updateTrans(dt) {
    const T = this.trans;
    T.t += dt;
    if (T.phase === 'out' && T.t > 1.2) {
      const S = this.S;
      const both = this.activePlayers().length === 2 && !T.forced;
      const res = G.Sim.endDay(S, this.W, T.passed);
      if (both && S.combo >= 50) for (const p of S.players) p.stamina = p.maxSt + 10;
      for (const p of S.players) { const [dx, dy] = this.W.places.houseDoor; p.inHouse = false; p.resting = false; p.x = dx * 32 + 16 + (p.id ? 22 : -22); p.y = dy * 32 + 26; p.dir = 0; p.fish = null; p.menu = null; }
      if (S.tuto && S.tuto.sleep && !S.tuto.done) this.tuto();
      this.checkFestival();
      if (!S.players[1].active) S.players[1].inHouse = false;
      this.drops = [];
      this.W.drops = this.W.drops.filter(d => !d.flight);
      this.crows = []; this.chickens = [];
      for (const n of this.npcs) n.hidden = true;
      if (T.passed.length) res.events.unshift('累倒在外面，被送回了家。今天体力只有一半。');
      T.summary = res; T.phase = 'card'; T.t = 0;
      G.Save.autosave();
    } else if (T.phase === 'card') {
      if (T.t > 1.2 && (G.Input.hit(0, 'use') || G.Input.hit(0, 'act') || G.Input.hit(1, 'use') || G.Input.hit(1, 'act') || G.Input.pressed.has('Space'))) { T.phase = 'in'; T.t = 0; }
    } else if (T.phase === 'in' && T.t > 1) this.trans = null;
  }
};