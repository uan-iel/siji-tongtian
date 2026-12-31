'use strict';
// ===== 四季同田 · 宠物：自己的家、吃饭、玩耍、心情与动画 =====
(function () {
  // ---- 物品与素材 ----
  Object.assign(G.ITEMS, {
    petbed: { name: '宠物窝', cat: 'place', price: 150, icon: 'petbed', place: 'petbed', desc: '摆在家附近，宠物晚上和中午会回窝里睡觉。没有窝的宠物睡不好，心情会变差。两只宠物可以挤一个窝。' },
    petbowl: { name: '宠物食盆', cat: 'place', price: 50, icon: 'petbowl', place: 'petbowl', desc: '拿着宠物粮对食盆按互动键加粮。宠物早上 7–9 点、傍晚 17–19 点会自己来吃。' },
    pet_food: { name: '宠物粮', cat: 'petcare', price: 8, icon: 'pet_food', desc: '倒进食盆（一包 = 3 顿），或者拿着对宠物按互动键直接喂。' },
    pet_treat: { name: '宠物零食', cat: 'petcare', price: 15, icon: 'pet_treat', desc: '拿着对宠物按互动键：它会高兴得转圈，心情大涨。不高兴跑出去的宠物，喂零食最容易哄回来。' },
    pet_ball: { name: '玩具球', cat: 'petcare', price: 40, icon: 'pet_ball', desc: '拿着按使用键扔出去，附近的宠物会追过去叼回来。小狗最喜欢。不会用掉。' },
    pet_yarn: { name: '毛线球', cat: 'petcare', price: 40, icon: 'pet_yarn', desc: '拿着按使用键扔出去，宠物会扑过去玩。小猫最喜欢。不会用掉。' }
  });
  G.PLACE.petbed = { w: 1, h: 1, block: false };
  G.PLACE.petbowl = { w: 1, h: 1, block: false };
  Object.assign(G.SHOP_PRICE, { petbed: 300, petbowl: 100, pet_food: 15, pet_treat: 30, pet_ball: 80, pet_yarn: 80 });
  for (const n of ['petbed', 'bowl_full', 'bowl_empty', 'ball', 'yarn', 'bone', 'foodbag', 'fishtreat']) G.Assets.LIST.push(['o_' + n, 'assets/obj/' + n + '.png']);
  const ICONK = { petbed: 'o_petbed', petbowl: 'o_bowl_full', pet_food: 'o_foodbag', pet_treat: 'o_bone', pet_ball: 'o_ball', pet_yarn: 'o_yarn' };
  const oldIK = G.Art.iconKey;
  G.Art.iconKey = function (id) { return ICONK[id] || oldIK.call(this, id); };

  const PH = { dog: 27, cat: 24 };
  const isToy = id => id === 'pet_ball' || id === 'pet_yarn';

  Object.assign(G.Game, {
    balls: [],
    petInit(pet) {
      if (pet.mood === undefined) pet.mood = 60;
      if (pet.hunger === undefined) pet.hunger = 80;
      pet.st = pet.st || 'idle'; pet.stT = 0; pet.mt = pet.mt || 0; pet.dir = pet.dir || 0; pet.wT = 0;
      pet.bubble = null; pet.ball = null; pet.carry = false;
    },
    petBeds() { return [...this.W.objs.values()].filter(o => o.t === 'place' && o.kind === 'petbed').sort((a, b) => a.id - b.id); },
    petHome(pet) {
      const beds = this.petBeds(), i = this.S.pets.indexOf(pet);
      if (beds.length) {
        const b = beds[i % beds.length], share = beds.length === 1 && this.S.pets.filter(q => q.owner >= 0).length > 1;
        return { x: b.x * 32 + 16 + (share ? (i ? 7 : -7) : 0), y: b.y * 32 + 33, bed: b };
      }
      const [dx, dy] = this.W.places.houseDoor;
      return { x: dx * 32 + (pet.kind === 'dog' ? -40 : 56), y: dy * 32 + 30, bed: null };
    },
    petBowl(pet) {
      const h = this.petHome(pet); let best = null, bd = 1e9;
      for (const o of this.W.objs.values()) if (o.t === 'place' && o.kind === 'petbowl') { const d = G.dist(o.x * 32, o.y * 32, h.x, h.y); if (d < bd) { bd = d; best = o; } }
      return best;
    },
    petGo(pet, tx, ty, sp, dt) {
      const d = G.dist(tx, ty, pet.x, pet.y);
      if (d < 3) { pet.moving = false; return true; }
      const s = Math.min(d, sp * dt);
      const vx = (tx - pet.x) / d, vy = (ty - pet.y) / d;
      pet.x += vx * s; pet.y += vy * s; pet.moving = true; pet.mt += dt * (sp / 60);
      if (Math.abs(vx) > 0.35) pet.dir = vx < 0 ? 1 : 2; else pet.dir = vy < 0 ? 3 : 0;
      if (d > 900) { pet.x = tx; pet.y = ty; }
      return false;
    },
    petSay(pet, text, dur) { pet.bubble = { text, t: 0, dur: dur || 2.4 }; },
    petMoodWord(pet) { return pet.mood >= 70 ? '开心' : pet.mood >= 40 ? '一般' : '不高兴'; },
    petStatusText(pet) {
      if (pet.owner < 0) return pet.name + '（' + (pet.kind === 'dog' ? '狗' : '猫') + '）还没人收养，在小屋旁等你';
      const mark = b => b ? '✓' : '○';
      return pet.name + '（' + (pet.kind === 'dog' ? '狗' : '猫') + '）心情' + this.petMoodWord(pet) + (pet.away ? ' · 跑出去生闷气了' : '') + ' · 今天：喂食' + mark(pet.fed) + ' 摸摸' + mark(pet.pt) + ' 玩耍' + mark(pet.pl) + (this.petBeds().length ? '' : ' · 还没有窝');
    },
    // ---- 每帧 ----
    updatePets(dt) {
      const S = this.S, h = S.minutes / 60;
      this.updateBalls(dt);
      for (const pet of S.pets) {
        if (pet.st === undefined || pet.mood === undefined) this.petInit(pet);
        if (pet.bubble) { pet.bubble.t += dt; if (pet.bubble.t > pet.bubble.dur) pet.bubble = null; }
        pet.stT -= dt; pet.moving = false;
        const home = this.petHome(pet);
        if (pet.owner < 0) {
          pet.wT -= dt;
          if (pet.wT <= 0) { pet.wT = 2 + Math.random() * 3; pet.wx = home.x + (Math.random() - 0.5) * 70; pet.wy = home.y + (Math.random() - 0.5) * 40; }
          this.petGo(pet, pet.wx, pet.wy, 30, dt); pet.st = 'idle'; continue;
        }
        // 正在进行的动作
        if (pet.st === 'petted' || pet.st === 'dance' || pet.st === 'eat') { if (pet.stT > 0) continue; pet.st = 'idle'; }
        if (pet.st === 'fetch' || pet.st === 'carry') { this.petFetch(pet, dt); continue; }
        const night = h >= 21 || h < 6.5;
        const nap = h >= 13 && h < 14.5 && pet.mood < 70;
        const meal = (h >= 7 && h < 9.5) ? 1 : (h >= 17 && h < 19.5) ? 2 : 0;
        if (pet.away) {
          if (this.petGo(pet, pet.away.x, pet.away.y, 70, dt)) pet.st = 'sulk'; else pet.st = 'walk';
          continue;
        }
        if (night || nap) {
          if (this.petGo(pet, home.x, home.y, 60, dt)) pet.st = 'sleep'; else pet.st = 'walk';
          continue;
        }
        if (meal && !pet['ate' + meal] && pet.hunger < 90) {
          const bowl = this.petBowl(pet);
          const bx = bowl ? bowl.x * 32 + 16 + (pet.kind === 'dog' ? -9 : 9) : home.x, by = bowl ? bowl.y * 32 + 30 : home.y;
          if (this.petGo(pet, bx, by, 70, dt)) {
            if (bowl && (bowl.food || 0) > 0) { bowl.food--; pet['ate' + meal] = true; pet.fed = true; pet.hunger = 100; pet.st = 'eat'; pet.stT = 3; pet.dir = pet.kind === 'dog' ? 2 : 1; G.Audio.sfx('eat'); }
            else { pet.st = 'beg'; if (!pet.begSaid) { pet.begSaid = true; this.toastOnce('beg' + pet.name, pet.name + (bowl ? '守着空食盆等饭吃，去倒点宠物粮吧。' : '饿了，在家门口等饭吃。买个食盆和宠物粮吧。')); } }
          } else pet.st = 'walk';
          continue;
        }
        pet.begSaid = false;
        // 小狗赶乌鸦
        if (pet.kind === 'dog' && pet.mood >= 40) {
          const c = this.crows.find(c => c.st === 'peck' && G.dist(c.x, c.y, home.x, home.y) < 420);
          if (c) { if (G.dist(c.x, c.y, pet.x, pet.y) < 30) { c.st = 'away'; c.t = 0; G.Audio.sfx('bark'); this.petSay(pet, '汪！', 1); } else this.petGo(pet, c.x, c.y, 150, dt); pet.st = 'run'; continue; }
        }
        // 闲逛：心情好会撒欢，不好就趴着
        pet.wT -= dt;
        if (pet.wT <= 0) {
          const happy = pet.mood >= 70, sad = pet.mood < 40;
          pet.wT = sad ? 5 + Math.random() * 5 : 2.5 + Math.random() * 3.5;
          const R = sad ? 30 : happy ? 110 : 75;
          pet.wx = home.x + (Math.random() - 0.5) * R * 2; pet.wy = home.y + 10 + (Math.random() - 0.3) * R;
          if (happy && Math.random() < 0.25) { pet.st = 'dance'; pet.stT = 1.2; if (Math.random() < 0.5) this.petSay(pet, pet.kind === 'dog' ? '汪♪' : '喵♪', 1); continue; }
        }
        const sp = pet.mood >= 70 ? 75 : pet.mood < 40 ? 22 : 45;
        pet.st = this.petGo(pet, pet.wx, pet.wy, sp, dt) ? (pet.mood < 40 ? 'lie' : 'idle') : (sp > 60 ? 'run' : 'walk');
      }
    },
    // ---- 每小时 ----
    petHour(hr) {
      const S = this.S;
      for (const pet of S.pets) {
        if (pet.owner < 0 || pet.mood === undefined) continue;
        if (pet.st !== 'sleep') pet.hunger = Math.max(0, pet.hunger - 5);
        if (pet.hunger < 20) pet.mood = Math.max(0, pet.mood - 2);
        if (!pet.pt && hr >= 15) pet.mood = Math.max(0, pet.mood - 1);
        if (hr === 12 && !pet.away) {
          if (pet.mood >= 70) {
            const L = pet.kind === 'dog' ? ['chestnut', 'mushroom', 'wildonion', 'acorn', 'boot'] : ['fish_loach', 'fish_crucian', 'shell', 'mushroom'];
            const it = L[Math.floor(Math.random() * L.length)];
            this.spawnDrop(it, 1, 0, pet.x + 14, pet.y + 6);
            pet.st = 'dance'; pet.stT = 2.4; this.petSay(pet, pet.kind === 'dog' ? '汪汪！给你！' : '喵～送你的', 2);
            this.toast(-1, pet.name + '中午心情特别好，叼来一份礼物（' + G.ITEMS[it].name + '），还开心地转了好几圈！');
            G.FX.add('spark', pet.x, pet.y - 20, { n: 14, c: '#F0B54C', sp: 50, life: 1 });
          } else if (pet.mood < 35) {
            const home = this.petHome(pet);
            const ang = Math.random() * Math.PI * 2, d = 12 + Math.random() * 8;
            const t = G.World.findWalkable(this.W, Math.round(home.x / 32 + Math.cos(ang) * d), Math.round(home.y / 32 + Math.sin(ang) * d), 8);
            if (t) { pet.away = { x: t[0] * 32 + 16, y: t[1] * 32 + 24 }; this.petSay(pet, '哼！', 1.6); this.toast(-1, pet.name + '中午不高兴，跑出去生闷气了（大地图上能看到它在哪）。去找到它，摸摸它或喂零食把它哄回来。'); G.Audio.sfx('no'); }
          } else if (pet.mood < 70) this.petSay(pet, '呼……困了', 1.6);
        }
      }
    },
    // ---- 夜里结算 ----
    petNight(S, w, ev) {
      for (const pet of S.pets) {
        if (pet.owner < 0 || pet.mood === undefined) continue;
        const hasBed = this.petBeds().length > 0;
        let d = (pet.fed ? 6 : -16) + (pet.pt ? 8 : -10) + (pet.pl ? 10 : -5) + (hasBed ? 4 : -6) + (pet.away ? -10 : 0);
        pet.mood = G.clamp(pet.mood + d, 0, 100);
        if (pet.fed && pet.pt && pet.pl) pet.aff = Math.min(100, (pet.aff || 0) + 3);
        if (!pet.fed) ev.push(pet.name + '今天没吃饱，有点委屈。');
        else if (!pet.pt && !pet.pl) ev.push(pet.name + '今天没人陪它玩，有点寂寞。');
        else if (pet.fed && pet.pt && pet.pl) ev.push(pet.name + '今天吃饱了也玩够了，睡得很香。');
        pet.fed = pet.pt = pet.pl = pet.ate1 = pet.ate2 = false; pet.away = null; pet.hunger = Math.max(25, pet.hunger - 25);
        const h = this.petHome(pet); pet.x = h.x; pet.y = h.y; pet.st = 'idle';
      }
    },
    // ---- 互动（互动键） ----
    petAct(p, fx, fy, held) {
      const S = this.S;
      let pet = null, bd = 30;
      for (const q of S.pets) { const d = G.dist(fx, fy, q.x, q.y - 10); if (d < bd) { bd = d; pet = q; } }
      if (!pet) return false;
      if (pet.mood === undefined) this.petInit(pet);
      if (pet.owner < 0) {
        pet.owner = p.id; pet.mood = 65; pet.hunger = 80;
        this.toast(-1, p.name + '收养了' + (pet.kind === 'dog' ? '小狗' : '小猫') + '「' + pet.name + '」！给它买个窝、食盆和玩具吧（杂货铺「宠物用品」）。');
        pet.st = 'dance'; pet.stT = 1.6; G.FX.add('heart', pet.x, pet.y - 30, { n: 3, c: '#C0705A', life: 1 }); G.Audio.sfx('pet'); return true;
      }
      if (pet.st === 'sleep') { this.petSay(pet, 'zZ…', 1.4); this.say(p, pet.name + '睡得正香，别吵醒它。', 1.6); return true; }
      if (held && held.id === 'pet_food') {
        this.take(p, p.sel); pet.hunger = 100; pet.fed = true; pet.st = 'eat'; pet.stT = 2.2; pet.mood = Math.min(100, pet.mood + 3);
        this.say(p, '喂了' + pet.name + '一顿。', 1.4); G.Audio.sfx('eat'); return true;
      }
      if (held && held.id === 'pet_treat') {
        this.take(p, p.sel); pet.mood = Math.min(100, pet.mood + 25); pet.aff = Math.min(100, (pet.aff || 0) + 3);
        if (pet.away) { pet.away = null; this.toast(-1, pet.name + '吃了零食，不生气了，跟着回家去。'); }
        pet.st = 'dance'; pet.stT = 1.8; this.petSay(pet, pet.kind === 'dog' ? '汪汪汪！' : '喵呜～', 1.6);
        G.FX.add('heart', pet.x, pet.y - 30, { n: 4, c: '#C0705A', life: 1.2 }); G.Audio.sfx('pet'); return true;
      }
      if (pet.away) {
        pet.away = null; pet.mood = Math.min(100, pet.mood + 10); pet.pt = true; pet.st = 'petted'; pet.stT = 1.4;
        this.say(p, '好啦好啦，跟我回家吧。', 1.8); this.petSay(pet, '……嗯。', 1.4); this.toast(-1, pet.name + '被哄好了，自己往家走。');
        G.FX.add('heart', pet.x, pet.y - 30, { n: 2, c: '#C0705A', life: 1 }); G.Audio.sfx('pet'); return true;
      }
      if (!pet.pt) { pet.pt = true; pet.mood = Math.min(100, pet.mood + 12); pet.aff = Math.min(100, (pet.aff || 0) + 3); }
      pet.st = 'petted'; pet.stT = 1.3;
      G.FX.add('heart', pet.x, pet.y - 30, { n: 2, c: '#C0705A', life: 1 }); G.Audio.sfx(pet.kind === 'dog' ? 'bark' : 'pet');
      return true;
    },
    // ---- 扔玩具 ----
    throwToy(p, id) {
      const [dx, dy] = this.dirVec(p.dir);
      const ex = p.x + dx * 140, ey = p.y + dy * 110;
      const b = { id, sx: p.x, sy: p.y - 8, ex, ey, x: p.x, y: p.y - 8, z: 20, t: 0, fl: 0.6, ph: 'fly', by: p.id, pet: null, life: 0 };
      this.balls.push(b); p.useT = 0.22; p.cool = 0.4; G.Audio.sfx('throw');
      let pet = null, bd = 360;
      for (const q of this.S.pets) { if (q.owner < 0 || q.st === 'sleep' || q.away || q.st === 'fetch' || q.st === 'carry') continue; const d = G.dist(q.x, q.y, ex, ey); if (d < bd) { bd = d; pet = q; } }
      if (pet) { b.pet = pet; pet.st = 'fetch'; pet.ballRef = b; this.petSay(pet, '!', 0.8); }
      else { const sl = this.S.pets.find(q => q.owner >= 0 && q.st === 'sleep' && G.dist(q.x, q.y, ex, ey) < 360); this.say(p, sl ? sl.name + '在睡觉，没理你。' : '附近没有宠物来追。', 1.6); }
    },
    updateBalls(dt) {
      for (const b of this.balls) {
        b.t += dt;
        if (b.ph === 'fly') { const k = Math.min(1, b.t / b.fl); b.x = G.lerp(b.sx, b.ex, k); b.y = G.lerp(b.sy, b.ey, k); b.z = 20 * (1 - k) + Math.sin(k * Math.PI) * 46; if (k >= 1) { b.ph = 'ground'; b.z = 0; b.bt = 0; G.Audio.sfx('drop'); } }
        else if (b.ph === 'ground') { b.bt += dt; b.z = Math.abs(Math.sin(b.bt * 9)) * 8 * Math.max(0, 1 - b.bt * 1.6); if (!b.pet) { b.life += dt; if (b.life > 1.6) b.gone = true; } }
      }
      this.balls = this.balls.filter(b => !b.gone);
    },
    petFetch(pet, dt) {
      const b = pet.ballRef;
      if (!b || b.gone) { pet.st = 'idle'; return; }
      const thrower = this.S.players[b.by];
      if (pet.st === 'fetch') {
        if (b.ph === 'fly') { this.petGo(pet, b.ex, b.ey, 150, dt); return; }
        if (this.petGo(pet, b.x, b.y + 4, 170, dt)) { pet.st = 'carry'; b.ph = 'carried'; G.Audio.sfx(pet.kind === 'dog' ? 'bark' : 'pet'); }
        return;
      }
      b.x = pet.x + (pet.dir === 1 ? -9 : 9); b.y = pet.y - 2; b.z = 9;
      const tx = thrower.inHouse ? pet.x : thrower.x, ty = thrower.inHouse ? pet.y : thrower.y + 18;
      if (this.petGo(pet, tx, ty, 140, dt)) {
        b.gone = true; pet.ballRef = null;
        const liked = (pet.kind === 'dog' && b.id === 'pet_ball') || (pet.kind === 'cat' && b.id === 'pet_yarn');
        if (!pet.pl) { pet.pl = true; pet.mood = Math.min(100, pet.mood + (liked ? 22 : 12)); pet.aff = Math.min(100, (pet.aff || 0) + 4); }
        else pet.mood = Math.min(100, pet.mood + 2);
        pet.st = 'dance'; pet.stT = liked ? 1.6 : 1;
        this.petSay(pet, liked ? (pet.kind === 'dog' ? '汪！再来！' : '喵！还要！') : (pet.kind === 'dog' ? '汪。' : '喵。'), 1.4);
        G.FX.add('heart', pet.x, pet.y - 30, { n: liked ? 3 : 1, c: '#C0705A', life: 1 });
      }
    }
  });

  // 钩子：每小时、使用键扔玩具、食盆/窝的互动
  const oh = G.Game.onHour; G.Game.onHour = function (h) { oh.call(this, h); this.petHour(h); };
  const du = G.Game.doUse; G.Game.doUse = function (p) { const it = this.held(p); if (it && isToy(it.id)) { this.throwToy(p, it.id); return; } return du.call(this, p); };
  const ap = G.Game.actPlace; G.Game.actPlace = function (p, o, held) {
    if (o.kind === 'petbowl') {
      if (held && held.id === 'pet_food') { G.Undo.rec(p, '加宠物粮', G.Undo.cellsOf(o)); o.food = (o.food || 0) + 3 * held.n; p.inv[p.sel] = null; this.say(p, '食盆里有 ' + o.food + ' 顿粮了。', 1.6); G.Audio.sfx('pop'); return true; }
      this.say(p, (o.food ? '食盆里还有 ' + o.food + ' 顿粮。' : '食盆空了。') + '拿着宠物粮按互动键加粮。', 2); return true;
    }
    if (o.kind === 'petbed') { const ps = this.S.pets.filter(q => q.owner >= 0); this.say(p, ps.length ? '这是' + ps.map(q => q.name).join('和') + '的窝。晚上和中午它们会回来睡。' : '宠物窝。收养宠物后它会回来睡。', 2.2); return true; }
    return ap.call(this, p, o, held);
  };

  // ---- 提示文字 ----
  const uh = G.UI.hint;
  G.UI.hint = function (p) {
    const r = uh.call(this, p); if (r) return r;
    const g = G.Game, S = G.S, k = this.keyName(p.id, 'act');
    const fx = p.x + g.dirVec(p.dir)[0] * 20, fy = p.y - 8 + g.dirVec(p.dir)[1] * 20;
    const held = g.held(p);
    for (const pet of S.pets) {
      if (G.dist(fx, fy, pet.x, pet.y - 10) >= 30) continue;
      if (pet.owner < 0) return k + ' 收养' + pet.name;
      if (pet.st === 'sleep') return pet.name + '在睡觉';
      if (held && held.id === 'pet_food') return k + ' 喂' + pet.name;
      if (held && held.id === 'pet_treat') return k + ' 喂零食';
      if (pet.away) return k + ' 哄' + pet.name + '回家';
      return k + ' 摸摸' + pet.name;
    }
    if (held && isToy(held.id)) return this.keyName(p.id, 'use') + ' 扔出去让宠物去追';
    return null;
  };

  // ---- 画宠物（全部用变形做动画） ----
  G.Render.drawPet = function (pet) {
    const ctx = this.ctx, t = G.Game.time, im = G.Assets.imgs[pet.kind === 'dog' ? 'o_dog' : 'o_cat'];
    if (!im) return;
    const H = PH[pet.kind], W = H * im.width / im.height;
    let sx = 1, sy = 1, rot = 0, dy = 0, filter = null, flip = pet.dir === 1, ph = (pet.mt || 0);
    const st = pet.owner < 0 ? (pet.moving ? 'walk' : 'idle') : pet.st;
    switch (st) {
      case 'walk': dy = -Math.abs(Math.sin(ph * 9)) * 2.2; rot = Math.sin(ph * 9) * 0.05; break;
      case 'run': case 'fetch': case 'carry': dy = -Math.abs(Math.sin(ph * 12)) * 4; rot = Math.sin(ph * 12) * 0.07 + (flip ? 0.05 : -0.05); sx = 1.04; break;
      case 'idle': sy = 1 + Math.sin(t * 2.2 + pet.x) * 0.02; if (pet.mood >= 70) { rot = Math.sin(t * 15) * 0.05; dy = -Math.max(0, Math.sin(t * 2.4 + pet.x) - 0.85) * 40; } break;
      case 'lie': sy = 0.8; sx = 1.1; dy = 2; filter = 'saturate(0.7)'; rot = Math.sin(t * 0.8) * 0.02; break;
      case 'sleep': sy = 0.7 + Math.sin(t * 1.6) * 0.025; sx = 1.14; dy = 1; filter = 'brightness(0.96)'; if (pet.y % 32 > 31 || pet.y % 32 < 2) dy -= 9; break;
      case 'eat': rot = (flip ? -1 : 1) * (0.12 + 0.14 * (0.5 + 0.5 * Math.sin(t * 11))); dy = 2; break;
      case 'beg': dy = -Math.abs(Math.sin(t * 5)) * 3; rot = Math.sin(t * 10) * 0.04; break;
      case 'sulk': sy = 0.84; sx = 1.06; dy = 1.5; filter = 'saturate(0.5) brightness(0.9)'; rot = Math.sin(t * 0.7) * 0.03; break;
      case 'petted': sx = 1 + Math.sin(t * 18) * 0.08; sy = 1 - Math.sin(t * 18) * 0.08; rot = Math.sin(t * 9) * 0.06; break;
      case 'dance': sx = Math.cos(t * 11); if (Math.abs(sx) < 0.4) sx = sx < 0 ? -0.4 : 0.4; dy = -Math.abs(Math.sin(t * 8)) * 8; break;
    }
    const lift = -dy > 0 ? -dy : 0;
    G.Art.shadow(ctx, pet.x, pet.y, 10 * (1 - lift / 30), 3.5 * (1 - lift / 30), 0.18);
    ctx.save(); ctx.translate(pet.x, pet.y + dy); ctx.rotate(rot); ctx.scale(sx * (flip ? -1 : 1), sy);
    if (filter) ctx.filter = filter;
    ctx.drawImage(im, -W / 2, -H, W, H);
    ctx.restore();
  };
  G.Render.petEmote = function (pet) {
    const ctx = this.ctx, t = G.Game.time, H = PH[pet.kind];
    const x = pet.x + 8, y = pet.y - H - 10 + Math.sin(t * 3 + pet.x) * 1.5;
    let em = null;
    if (pet.owner < 0) em = 'q';
    else if (pet.st === 'sleep') em = 'z';
    else if (pet.st === 'beg') em = 'bowl';
    else if (pet.st === 'sulk' || (pet.away && pet.st === 'walk')) em = 'cloud';
    else if (pet.st === 'dance' || pet.st === 'petted') em = 'heart';
    else if (pet.st === 'fetch') em = null;
    else if (pet.hunger < 25 && Math.sin(t * 1.3 + pet.x) > 0.3) em = 'bowl';
    else if (pet.mood >= 75 && Math.sin(t * 0.9 + pet.x) > 0.6) em = 'note';
    else if (pet.mood < 40 && pet.st === 'lie') em = 'cloud';
    if (!em) return;
    if (em === 'z') { for (let k = 0; k < 3; k++) { const ph = (t * 0.5 + k / 3) % 1; ctx.save(); ctx.globalAlpha = 1 - ph; ctx.font = G.font(7 + ph * 5, true); ctx.fillStyle = '#5E7FA8'; ctx.textAlign = 'center'; ctx.fillText(k === 2 ? 'Z' : 'z', x + ph * 9, y + 6 - ph * 14); ctx.restore(); } return; }
    // 纸片气泡
    ctx.save();
    ctx.fillStyle = 'rgba(246,240,226,0.96)'; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, 8.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 3, y + 7.5); ctx.lineTo(x - 6, y + 12); ctx.lineTo(x + 1, y + 8.3); ctx.fill();
    if (em === 'q') { ctx.fillStyle = G.PAL.rust; ctx.font = G.font(11, true); ctx.textAlign = 'center'; ctx.fillText('?', x, y + 4); }
    else if (em === 'note') { ctx.fillStyle = '#4F7C78'; ctx.font = G.font(11, true); ctx.textAlign = 'center'; ctx.fillText('♪', x, y + 4); }
    else if (em === 'heart') { const s = 1 + Math.sin(t * 8) * 0.12; ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = '#C0505A'; ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-7, -2, -3.5, -7, 0, -3); ctx.bezierCurveTo(3.5, -7, 7, -2, 0, 4); ctx.fill(); }
    else if (em === 'cloud') { ctx.fillStyle = '#8A93A3'; ctx.beginPath(); ctx.arc(x - 3, y - 1, 3.2, 0, 7); ctx.arc(x + 1, y - 2.5, 3.8, 0, 7); ctx.arc(x + 4, y, 2.8, 0, 7); ctx.fill(); ctx.strokeStyle = '#6E9CC8'; ctx.lineWidth = 1; for (let k = 0; k < 3; k++) { const ph = (t * 2 + k / 3) % 1; ctx.beginPath(); ctx.moveTo(x - 3 + k * 3, y + 2 + ph * 4); ctx.lineTo(x - 3.6 + k * 3, y + 4 + ph * 4); ctx.stroke(); } }
    else if (em === 'bowl') { const bi = G.Assets.imgs['o_bowl_empty']; if (bi) ctx.drawImage(bi, x - 6.5, y - 4, 13, 13 * bi.height / bi.width); }
    ctx.restore();
  };
  // 宠物窝、食盆
  const dp = G.Render.drawPlace;
  G.Render.drawPlace = function (o, bx, by, season, snow, sx) {
    if (o.kind === 'petbed') { G.Art.shadow(this.ctx, bx + 16, by - 6, 15, 5, 0.18); G.Art.draw(this.ctx, G.Art.spW('o_petbed', 34), bx + 16, by - 2); return; }
    if (o.kind === 'petbowl') { G.Art.draw(this.ctx, G.Art.spW('o_' + ((o.food || 0) > 0 ? 'bowl_full' : 'bowl_empty'), 20), bx + 16, by - 8); return; }
    return dp.call(this, o, bx, by, season, snow, sx);
  };
  G.Render.drawBalls = function () {
    const ctx = this.ctx;
    for (const b of G.Game.balls) {
      const im = G.Assets.imgs[b.id === 'pet_ball' ? 'o_ball' : 'o_yarn']; if (!im) continue;
      if (b.ph !== 'carried') G.Art.shadow(ctx, b.x, b.y, 4, 1.5, 0.18);
      const s = 10, sp = (b.t * 12) % 6.28;
      ctx.save(); ctx.translate(b.x, b.y - 5 - b.z); if (b.ph === 'fly' || b.ph === 'ground') ctx.rotate(sp);
      ctx.drawImage(im, -s / 2, -s / 2, s, s * im.height / im.width); ctx.restore();
    }
  };
  // 地图上标出宠物
  const drawPetMarks = (ox, oy, mw, mh, u, big) => {
    const ctx = G.Render.ctx;
    for (const pet of G.S.pets) {
      if (pet.owner < 0 && !big) continue;
      const px = ox + pet.x / 32 / G.MAP_W * mw, py = oy + pet.y / 32 / G.MAP_H * mh, r = (big ? 4.5 : 3) * u;
      ctx.fillStyle = pet.away ? '#8A93A3' : '#E8C27A'; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1 * u;
      ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); ctx.stroke();
      if (big) { ctx.font = G.font(10 * u, true); ctx.textAlign = 'center'; ctx.lineWidth = 3 * u; ctx.strokeStyle = G.PAL.paper; ctx.strokeText(pet.name + (pet.away ? '（生闷气）' : ''), px, py - 7 * u); ctx.fillStyle = pet.away ? G.PAL.red : G.PAL.ink2; ctx.fillText(pet.name + (pet.away ? '（生闷气）' : ''), px, py - 7 * u); }
    }
  };
  const dmb = G.UI.drawMapBig; G.UI.drawMapBig = function () { dmb.call(this); const B = this.bigMapRect(); drawPetMarks(B.mx, B.my, B.mw, B.mh, this.u, true); };
  const dmw = G.UI.drawMinimapWidget; G.UI.drawMinimapWidget = function () { dmw.call(this); const r = this.mapRect, u = this.u; if (!r) return; const mw = r.w - 12 * u; drawPetMarks(r.x + 6 * u, r.y + 24 * u, mw, mw * G.MAP_H / G.MAP_W, u, false); };
})();
