'use strict';
// ===== 四季同田 · 存档（IndexedDB，不可用时回退 localStorage） =====
G.Save = {
  VERSION: 1, slot: 0, db: null,
  withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); },
  async init() {
    try {
      this.db = await this.withTimeout(new Promise((res, rej) => {
        const r = indexedDB.open('siji-tongtian', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('saves');
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      }), 1500);
    } catch (e) { this.db = null; }
  },
  async put(key, val) {
    if (this.db) { try { await this.withTimeout(new Promise((res, rej) => { const tx = this.db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(val, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }), 3000); return true; } catch (e) { if (e && e.message === 'timeout') this.db = null; } }
    try { localStorage.setItem('sjtt_' + key, JSON.stringify(val)); return true; } catch (e) { return false; }
  },
  async get(key) {
    if (this.db) { try { const v = await this.withTimeout(new Promise((res, rej) => { const r = this.db.transaction('saves').objectStore('saves').get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }), 3000); if (v !== undefined) return v; } catch (e) { if (e && e.message === 'timeout') this.db = null; } }
    try { const s = localStorage.getItem('sjtt_' + key); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  },
  async del(key) {
    if (this.db) { try { await new Promise(res => { const tx = this.db.transaction('saves', 'readwrite'); tx.objectStore('saves').delete(key); tx.oncomplete = res; tx.onerror = res; }); } catch (e) { } }
    try { localStorage.removeItem('sjtt_' + key); } catch (e) { }
  },
  serialize() {
    const S = G.S, W = G.Game.W;
    const players = S.players.map(p => ({ id: p.id, kind: p.kind, name: p.name, x: p.x, y: p.y, dir: p.dir, inv: p.inv, sel: p.sel, stamina: p.stamina, maxSt: p.maxSt, warmth: p.warmth, water: p.water, active: p.active, inHouse: p.inHouse, ix: p.ix, iy: p.iy, skills: p.skills, toolLv: p.toolLv, pet: p.pet }));
    const objs = [];
    for (const o of W.objs.values()) { const c = Object.assign({}, o); delete c.shake; delete c.lastHit; delete c.lastWork; delete c.cook; objs.push(c); }
    const st = Object.assign({}, S); st.players = players;
    st.pets = S.pets.map(p => ({ kind: p.kind, owner: p.owner, x: p.x, y: p.y, name: p.name, aff: p.aff, mood: p.mood, hunger: p.hunger, fed: p.fed, pt: p.pt, pl: p.pl, ate1: p.ate1, ate2: p.ate2, away: p.away || null }));
    return {
      v: this.VERSION, savedAt: Date.now(),
      meta: { year: S.year, season: G.Sim.season(S), dom: G.Sim.dom(S), money: S.money, two: S.players[1].active, realism: S.realism },
      S: st,
      W: { seed: W.seed, objs, nextId: W.nextId, flat: [...W.flat.entries()], soil: [...W.soil.entries()], crops: [...W.crops.entries()].map(([i, c]) => [i, Object.assign({}, c, { byT: -99 })]), drops: W.drops.filter(d => !d.flight).map(d => ({ id: d.id, n: d.n, q: d.q, x: d.x, y: d.y })), frozen: W.frozen, snow: W.snow }
    };
  },
  migrate(data) {
    // 以后版本升级时在这里逐级迁移：if (data.v === 1) { …; data.v = 2; }
    return data;
  },
  load(data) {
    data = this.migrate(JSON.parse(JSON.stringify(data)));
    const w = G.World.create(data.W.seed);
    w.objs.clear(); w.occ.fill(0); w.flat.clear();
    for (const o of data.W.objs) { w.objs.set(o.id, o); for (let yy = o.y; yy < o.y + o.h; yy++) for (let xx = o.x; xx < o.x + o.w; xx++) if (G.inMap(xx, yy)) w.occ[G.idx(xx, yy)] = o.id; }
    w.nextId = data.W.nextId;
    for (const [i, k] of data.W.flat) w.flat.set(i, k);
    for (const [i, s] of data.W.soil) w.soil.set(i, s);
    for (const [i, c] of data.W.crops) w.crops.set(i, c);
    w.drops = (data.W.drops || []).map(d => Object.assign(d, { z: 0, t: 1, noPick: 0 }));
    w.frozen = data.W.frozen; w.snow = data.W.snow; w.chunkVer++;
    G.Sim.updateChannels(w);
    G.Game.W = w; G.Game.S = G.S = data.S;
    const p2 = G.S.players[1]; if (p2.active) { p2.active = false; p2.inHouse = true; }
    G.Game.afterLoad();
    G.Audio.musicVol = G.S.music === undefined ? 0.6 : G.S.music; G.Audio.setVol(G.S.vol === undefined ? 0.8 : G.S.vol);
    G.Render.chunkCache.clear();
  },
  async save(slot) {
    slot = slot === undefined ? this.slot : slot;
    const data = this.serialize();
    // 历史：保留最近 3 天
    const prev = await this.get('slot' + slot);
    if (prev && prev.meta && (prev.S.day !== data.S.day)) {
      const h2 = await this.get('slot' + slot + '_h2'); if (h2) await this.put('slot' + slot + '_h3', h2);
      const h1 = await this.get('slot' + slot + '_h1'); if (h1) await this.put('slot' + slot + '_h2', h1);
      await this.put('slot' + slot + '_h1', prev);
    }
    const ok = await this.put('slot' + slot, data);
    await this.del('snap' + slot);
    return ok;
  },
  autosave() { this.save().then(ok => { if (!ok) G.Game.toast(-1, '自动存档失败：浏览器存储不可用。请导出存档。'); }); },
  snapshot() { this.put('snap' + this.slot, this.serialize()); },
  async metas() {
    const one = async k => { const [main, snap, h1, h2, h3] = await Promise.all(['slot' + k, 'snap' + k, 'slot' + k + '_h1', 'slot' + k + '_h2', 'slot' + k + '_h3'].map(x => this.get(x))); return { main, snap, h: [h1, h2, h3] }; };
    return Promise.all([one(0), one(1), one(2)]);
  },
  exportFile() {
    const data = this.serialize();
    const S = G.S;
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '四季同田存档_第' + S.year + '年' + G.SEASONS[G.Sim.season(S)] + G.Sim.dom(S) + '日.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  importFile(cb) {
    const inp = document.getElementById('importer');
    inp.value = '';
    inp.onchange = () => {
      const f = inp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => { try { const d = JSON.parse(r.result); if (!d.W || !d.S) throw 0; cb(d); } catch (e) { alert('这个文件不是《四季同田》的存档。'); } };
      r.readAsText(f);
    };
    inp.click();
  }
};