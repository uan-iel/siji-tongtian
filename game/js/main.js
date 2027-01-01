'use strict';
// ===== 四季同田 · 主循环与画面 =====
G.Main = {
  mode: 'title', sel: 0, sub: null, metas: null, last: 0, msg: '',
  async boot() {
    G.Input.init();
    G.Render.init(document.getElementById('c'));
    const q = new URLSearchParams(location.search);
    await new Promise(res => G.Assets.load(() => res()));
    if (q.get('test') && q.get('test') !== 'flow') { document.getElementById('loading').remove(); return G.Test.run(q.get('test')); }
    if (q.get('test') === 'flow') setTimeout(() => G.Test.flow(), 300);
    document.getElementById('loading').remove();
    requestAnimationFrame(t => this.loop(t));
    await G.Save.init();
    this.metas = await G.Save.metas();
    return;
    requestAnimationFrame(t => this.loop(t));
  },
  loop(t) {
    const dt = Math.min(0.05, (t - (this.last || t)) / 1000);
    this.last = t; this.frames = (this.frames || 0) + 1;
    try { this.tick(dt); } catch (e) { console.error(e); window.__err = (window.__err || '') + e.stack + '\n'; }
    G.Input.endFrame();
    if (!this.manual) requestAnimationFrame(tt => this.loop(tt));
  },
  confirm() { const I = G.Input; return I.hit(0, 'use') || I.hit(1, 'use') || I.pressed.has('Space') || I.pressed.has('Enter') || I.pressed.has('NumpadEnter'); },
  back() { const I = G.Input; return I.pressed.has('Escape') || I.hit(0, 'menu') || I.hit(0, 'act') || I.hit(1, 'act'); },
  nav() { const I = G.Input; return I.hit(0, 'up') || I.hit(1, 'up') ? -1 : I.hit(0, 'down') || I.hit(1, 'down') ? 1 : 0; },
  tick(dt) {
    G.Input.pollPads();
    const I = G.Input;
    if (this.mode === 'game') {
      if (G.UI.mapOpen) { G.UI.mapInput(); G.Audio.update(dt); G.Render.frame(); G.UI.drawHUD(); G.UI.drawMapBig(); return; }
      if (G.Codex.open) { G.Codex.input(); G.Audio.update(dt); G.Render.frame(); G.UI.drawHUD(); if (G.Codex.open) G.Codex.draw(); return; }
      if (I.pressed.has('Escape') && !G.Game.trans) { G.Game.paused = !G.Game.paused; this.sel = 0; G.Audio.sfx('menu'); }
      if (G.Game.paused) { this.pauseInput(); }
      else G.Game.update(dt);
      G.Audio.update(dt);
      G.Render.frame();
      G.UI.drawHUD();
      if (G.Game.trans) G.UI.drawSleep();
      if (G.Game.paused) this.drawPause();
      if (!G.Game.paused && (G.UI.mapHover() || G.UI.codexHover() || (G.UI.hits && G.UI.hits.some(L => L.some(h => G.UI.inRect(h)))) || (G.UI.bagRect && [0, 1].some(k => G.UI.inRect(G.UI.bagRect[k]))))) G.Render.cv.style.cursor = 'pointer';
      return;
    }
    if (this.mode === 'title') { this.titleInput(); this.drawTitle(dt); return; }
    if (this.mode === 'keytest') { if (I.pressed.has('Escape')) this.mode = this.ret || 'title'; this.drawKeytest(); return; }
    if (this.mode === 'help') { if (I.pressed.has('Escape') || this.confirm()) this.mode = this.ret || 'title'; this.drawHelp(); return; }
  },

  // ===== 标题 =====
  titleItems() {
    const it = [];
    for (let k = 0; k < 3; k++) {
      if (!this.metas) { it.push({ k: 'wait', label: '存档 ' + (k + 1) + '　读取中……' }); continue; }
      const m = this.metas[k] && this.metas[k].main;
      it.push({ k: 'slot', slot: k, label: '存档 ' + (k + 1) + '　' + (m ? '第' + m.meta.year + '年 ' + G.SEASONS[m.meta.season] + ' 第' + m.meta.dom + '天 · ' + m.meta.money + ' 金' + (m.meta.two ? ' · 双人' : '') : '（空）') });
    }
    it.push({ k: 'import', label: '导入存档文件' }, { k: 'keytest', label: '按键测试（两人同时按）' }, { k: 'help', label: '操作说明' });
    return it;
  },
  titleInput() {
    const n = this.nav();
    if (this.sub) {
      const items = this.sub.items;
      if (n) { this.sub.sel = (this.sub.sel + n + items.length) % items.length; G.Audio.sfx('tick'); }
      if (this.back()) { this.sub = null; return; }
      if (this.confirm()) { G.Audio.unlock(); items[this.sub.sel].fn(); }
      return;
    }
    const items = this.titleItems();
    if (n) { this.sel = (this.sel + n + items.length) % items.length; G.Audio.sfx('tick'); }
    if (!this.confirm()) return;
    G.Audio.unlock(); G.Audio.sfx('menu');
    const it = items[this.sel];
    if (it.k === 'wait') return;
    if (it.k === 'slot') {
      const m = this.metas[it.slot];
      const newMenu = () => ({ title: '选择真实度', sel: 1, items: [
        { label: '轻松 —— 缺水不枯死，霜冻提前预警', fn: () => this.start(it.slot, 'easy') },
        { label: '标准 —— 连续 3 天缺水枯死，冬天要保暖（推荐）', fn: () => this.start(it.slot, 'standard') },
        { label: '硬核 —— 2 天缺水枯死，寒冷消耗更快', fn: () => this.start(it.slot, 'hard') },
        { label: '返回', fn: () => this.sub = null }] });
      if (!m.main) { this.sub = newMenu(); return; }
      const items2 = [{ label: '继续游戏', fn: () => this.loadSlot(it.slot, m.main) }];
      if (m.snap && m.snap.savedAt > m.main.savedAt) items2.push({ label: '恢复到关闭前（' + this.ago(m.snap.savedAt) + '的快照）', fn: () => this.loadSlot(it.slot, m.snap) });
      m.h.forEach((h, k) => { if (h) items2.push({ label: '回退到 ' + G.SEASONS[h.meta.season] + ' 第' + h.meta.dom + '天 早上', fn: () => this.loadSlot(it.slot, h) }); });
      items2.push({ label: '新游戏（覆盖这个存档位）', fn: () => this.sub = newMenu() }, { label: '返回', fn: () => this.sub = null });
      this.sub = { title: '存档 ' + (it.slot + 1), sel: 0, items: items2 };
    } else if (it.k === 'import') G.Save.importFile(d => { G.Save.slot = this.firstFree(); this.loadSlot(G.Save.slot, d); G.Save.save(); });
    else if (it.k === 'keytest') { this.ret = 'title'; this.mode = 'keytest'; }
    else if (it.k === 'help') { this.ret = 'title'; this.mode = 'help'; }
  },
  firstFree() { for (let k = 0; k < 3; k++) if (!this.metas[k].main) return k; return 0; },
  ago(t) { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? '刚刚' : m < 60 ? m + ' 分钟前' : Math.round(m / 60) + ' 小时前'; },
  start(slot, realism) {
    G.Save.slot = slot;
    G.Save.del('slot' + slot + '_h1'); G.Save.del('slot' + slot + '_h2'); G.Save.del('slot' + slot + '_h3');
    G.Game.newGame((Date.now() % 100000) + 7, realism);
    this.sub = null; this.mode = 'game'; G.Game.paused = false;
    G.Save.save();
  },
  loadSlot(slot, data) {
    G.Save.slot = slot; G.Save.load(data); this.sub = null; this.mode = 'game'; G.Game.paused = false;
    G.Game.toast(-1, '欢迎回来。今天是' + G.SEASONS[G.Game.season] + '季第 ' + G.Sim.dom(G.S) + ' 天，' + G.WEATHERS[G.S.weather].name + '。');
    G.Game.toast(-1, 'P2 按方向键加入。');
    if (G.S.quests && G.S.quests.length) G.Game.toast(-1, '今日委托 ' + G.S.quests.filter(q => !q.done).length + ' 条，交到溪谷村的布告栏。');
  },
  drawTitle(dt) {
    const R = G.Render, ctx = R.ctx, W = R.W, H = R.H, u = R.u, A = G.Art;
    this.tt = (this.tt || 0) + dt;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = G.PAL.paper; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = ctx.createPattern(A.paperTex(), 'repeat'); ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // 场景：远山、树、两位主角（高清单独绘制）
    const k = H / 900, U = 3.0 * k;
    const groundY = H * 0.8;
    const hill = (x) => groundY - 70 * k - Math.sin(x / W * 5 + 0.6) * 36 * k - Math.sin(x / W * 13) * 9 * k;
    ctx.fillStyle = 'rgba(157,176,138,0.5)'; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, hill(x)); ctx.lineTo(W, H); ctx.fill();
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.6 * u; ctx.beginPath(); for (let x = 0; x <= W; x += 16) x ? ctx.lineTo(x, hill(x)) : ctx.moveTo(x, hill(x)); ctx.stroke();
    ctx.fillStyle = '#AFC38E'; ctx.fillRect(0, groundY, W, H - groundY);
    ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();
    A.withZ(U, () => {
      const put = (s, x, y) => ctx.drawImage(s.c, x - s.ax * U, y - s.ay * U, s.w * U, s.h * U);
      put(A.tree({ id: 41, kind: 'oak', stage: 3 }, 0, false), W * 0.05, groundY + 6 * k);
      put(A.tree({ id: 42, kind: 'pine', stage: 3 }, 0, false), W * 0.95, groundY + 4 * k);
      put(A.tree({ id: 40, kind: 'oak', stage: 3 }, 0, false), W * 0.86, groundY + 8 * k);
      const bob = Math.abs(Math.sin(this.tt * 1.6)) * 3 * k;
      ctx.fillStyle = 'rgba(74,59,46,0.18)'; ctx.beginPath(); ctx.ellipse(W * 0.22, groundY + 44 * k, 40 * k, 11 * k, 0, 0, 7); ctx.ellipse(W * 0.32, groundY + 44 * k, 36 * k, 10 * k, 0, 0, 7); ctx.fill();
      put(A.fox(2, 0, 'idle'), W * 0.22, groundY + 44 * k);
      put(A.rabbit(1, 0, 'idle'), W * 0.32, groundY + 44 * k - bob);
      put(A.dog(2, Math.floor(this.tt * 4) % 4, false), W * 0.13, groundY + 52 * k);
      put(A.crop('sunflower', 4, 'ok'), W * 0.41, groundY + 40 * k);
      put(A.crop('pumpkin', 4, 'ok'), W * 0.45, groundY + 50 * k);
    });
    // 标题
    this.textC('四季同田', W * 0.28, H * 0.24, 96 * u, G.PAL.ink, true);
    this.textC('狐狸赤松 × 兔子白芽 · 同一键盘双人种田', W * 0.28, H * 0.24 + 50 * u, 20 * u, G.PAL.ink2);
    // 菜单
    const items = this.sub ? this.sub.items : this.titleItems(), sel = this.sub ? this.sub.sel : this.sel;
    const mw = 520 * u, mh = (items.length * 44 + 80) * u, mx = W * 0.6, my = H * 0.5 - mh / 2;
    G.UI.panel(mx, my, mw, mh);
    G.UI.text(this.sub ? this.sub.title : '开始', mx + 26 * u, my + 40 * u, 20, G.PAL.ink, 'left', true);
    items.forEach((it, i) => {
      const y = my + 64 * u + i * 44 * u;
      if (i === sel) { ctx.fillStyle = 'rgba(217,120,62,0.16)'; G.rr(ctx, mx + 14 * u, y, mw - 28 * u, 38 * u, 8 * u); ctx.fill(); }
      G.UI.text(it.label, mx + 28 * u, y + 26 * u, 15, i === sel ? G.PAL.ink : G.PAL.ink2, 'left', i === sel);
    });
    G.UI.text('W/S 或 ↑/↓ 选择 · F / . / 回车 确认 · Esc 返回', mx + mw / 2, my + mh + 30 * u, 13, G.PAL.ink2, 'center');
    G.UI.text('推荐使用 Chrome 或 Edge。存档保存在这台电脑的浏览器里，记得定期导出备份。', W / 2, H - 20 * u, 12, G.PAL.ink2, 'center');
  },
  textC(s, x, y, px, col, bold) { const ctx = G.Render.ctx; ctx.font = G.font(px, bold); ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.fillText(s, x, y); },

  // ===== 暂停 =====
  pauseItems() {
    const S = G.S;
    return [
      { label: '继续', fn: () => G.Game.paused = false },
      { label: '立即保存', fn: async () => { const ok = await G.Save.save(); this.msg = ok ? '已保存。' : '保存失败，请导出存档。'; } },
      { label: '导出存档文件（备份 / 换电脑）', fn: () => { G.Save.exportFile(); this.msg = '已导出到下载文件夹。'; } },
      { label: '导入存档文件', fn: () => G.Save.importFile(d => { G.Save.load(d); G.Save.save(); G.Game.paused = false; }) },
      { label: '真实度：' + G.REALISM[S.realism].name, fn: () => { const ks = Object.keys(G.REALISM); S.realism = ks[(ks.indexOf(S.realism) + 1) % 3]; } },
      { label: '一天时长：' + Math.round(S.dayLen / 60) + ' 分钟', fn: () => { const L = [600, 840, 1200]; S.dayLen = L[(L.indexOf(S.dayLen) + 1) % 3]; } },
      { label: '音量：' + Math.round((S.vol === undefined ? 0.8 : S.vol) * 100) + '%', fn: () => { const L = [0, 0.4, 0.6, 0.8, 1]; S.vol = L[(L.indexOf(S.vol === undefined ? 0.8 : S.vol) + 1) % 5]; G.Audio.setVol(S.vol); } },
      { label: '音乐：' + Math.round((S.music === undefined ? 0.6 : S.music) * 100) + '%', fn: () => { const L = [0, 0.3, 0.6, 1]; S.music = L[(L.indexOf(S.music === undefined ? 0.6 : S.music) + 1) % 4]; G.Audio.musicVol = S.music; if (G.Audio.ok) G.Audio.mus.gain.value = S.music * 0.35; } },
      { label: '按键测试', fn: () => { this.ret = 'game'; this.mode = 'keytest'; } },
      { label: '操作说明', fn: () => { this.ret = 'game'; this.mode = 'help'; } },
      { label: '保存并回到标题', fn: () => { this.metas = null; this.mode = 'title'; this.sel = G.Save.slot; G.Game.paused = false; G.Save.save().then(async () => { this.metas = await G.Save.metas(); }); } }
    ];
  },
  pauseInput() {
    const items = this.pauseItems(), n = this.nav();
    if (n) { this.sel = (this.sel + n + items.length) % items.length; G.Audio.sfx('tick'); }
    if (this.confirm()) { this.msg = ''; items[this.sel].fn(); G.Audio.sfx('menu'); }
  },
  drawPause() {
    const R = G.Render, ctx = R.ctx, W = R.W, H = R.H, u = R.u;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(40,34,30,0.35)'; ctx.fillRect(0, 0, W, H);
    const items = this.pauseItems();
    const mw = 460 * u, mh = (items.length * 38 + 90) * u, mx = W / 2 - mw / 2, my = H / 2 - mh / 2;
    G.UI.panel(mx, my, mw, mh);
    G.UI.text('暂停', mx + mw / 2, my + 40 * u, 22, G.PAL.ink, 'center', true);
    items.forEach((it, i) => {
      const y = my + 58 * u + i * 38 * u;
      if (i === this.sel) { ctx.fillStyle = 'rgba(217,120,62,0.16)'; G.rr(ctx, mx + 14 * u, y, mw - 28 * u, 33 * u, 8 * u); ctx.fill(); }
      G.UI.text(it.label, mx + 30 * u, y + 23 * u, 15, i === this.sel ? G.PAL.ink : G.PAL.ink2, 'left', i === this.sel);
    });
    if (this.msg) G.UI.text(this.msg, mx + mw / 2, my + mh - 14 * u, 13, '#4F7C78', 'center');
  },

  // ===== 按键测试 =====
  drawKeytest() {
    const R = G.Render, ctx = R.ctx, W = R.W, H = R.H, u = R.u, I = G.Input;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = G.PAL.paper; ctx.fillRect(0, 0, W, H);
    G.UI.text('按键测试', W / 2, 70 * u, 30, G.PAL.ink, 'center', true);
    G.UI.text('两人同时按住各自的「移动两个方向 + 使用」（比如 W+D+F 和 ↑+→+.），看看是否全部亮起。没亮的键说明这块键盘有串扰，可以改用手柄。', W / 2, 110 * u, 14, G.PAL.ink2, 'center');
    const names = { up: '上', down: '下', left: '左', right: '右', run: '奔跑', use: '使用', act: '互动', prev: '上一格', next: '下一格', menu: '背包', throw: '抛给队友' };
    for (let p = 0; p < 2; p++) {
      const x0 = p ? W * 0.53 : W * 0.07, y0 = 160 * u, col = p ? G.PAL.p2 : G.PAL.p1;
      G.UI.panel(x0, y0, W * 0.4, 520 * u, { border: col, lw: 2.4 });
      G.UI.text(p ? 'P2 兔子·白芽' : 'P1 狐狸·赤松', x0 + 24 * u, y0 + 40 * u, 18, col, 'left', true);
      Object.keys(names).forEach((a, i) => {
        const y = y0 + 80 * u + i * 38 * u, on = I.btn(p, a);
        ctx.fillStyle = on ? col : 'rgba(234,224,205,0.8)'; G.rr(ctx, x0 + 24 * u, y - 22 * u, 120 * u, 30 * u, 6 * u); ctx.fill();
        ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1.2 * u; G.rr(ctx, x0 + 24 * u, y - 22 * u, 120 * u, 30 * u, 6 * u); ctx.stroke();
        G.UI.text(G.KEYNAME[G.KEYS[p][a]], x0 + 84 * u, y, 15, on ? '#fff' : G.PAL.ink, 'center', true);
        G.UI.text(names[a], x0 + 160 * u, y, 15);
      });
    }
    G.UI.text('当前同时按下 ' + I.down.size + ' 个键  ·  Esc 返回', W / 2, H - 40 * u, 15, G.PAL.ink, 'center', true);
  },
  drawHelp() {
    const R = G.Render, ctx = R.ctx, W = R.W, H = R.H, u = R.u;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = G.PAL.paper; ctx.fillRect(0, 0, W, H);
    G.UI.text('操作说明', W / 2, 64 * u, 30, G.PAL.ink, 'center', true);
    const L = [
      ['', 'P1 狐狸·赤松', 'P2 兔子·白芽'], ['移动', 'W A S D', '↑ ↓ ← →'], ['奔跑', '左 Shift', '右 Shift'], ['使用工具 / 吃 / 摆放 / 播种', 'F', '.'],
      ['互动：收获、对话、开门、出货、建造', 'G', '/'], ['切换工具栏', 'Q / E', '; / \''], ['背包、制作、地图、技能、图鉴', 'R', 'Enter'], ['把手里的东西抛给队友', 'C', ','], ['撤回上一步（开垦、播种、浇水、摆放、收获、制作等）', 'X', '退格'], ['呼唤队友（连按两下互动）', 'G G', '/ /'], ['暂停 / 存档', 'Esc', 'Esc']
    ];
    L.forEach((r, i) => { const y = 120 * u + i * 34 * u; G.UI.text(r[0], W * 0.12, y, 15, G.PAL.ink, 'left', i === 0); G.UI.text(r[1], W * 0.56, y, 15, G.PAL.p1, 'center', true); G.UI.text(r[2], W * 0.78, y, 15, G.PAL.p2, 'center', true); });
    const tips = [
      '两人需要一起做的事：农场里的大石头（两人轮流用镐敲）、大原木（两人用斧头锯）、盖鸡舍和水井（一起按互动敲）、湖心的传说鱼（一人拉线一人抄网）。',
      '一人播种后 3 秒内另一人浇水，作物长得更快；两人在同一堆篝火边 10 秒内都下锅，能做出双人炖锅。',
      '作物按「每天的气温」生长：冷天长得慢，霜冻会冻死不耐霜的作物；种子说明里会写按当前气候大约几天成熟。',
      '下雨自动浇地；水渠连上河湖或水井，每天早上浇湿两侧的耕地。冬天连续严寒，湖面会结冰，可以凿洞冰钓。',
      '两人都回家（进屋）就会睡觉并自动存档；凌晨 2 点还在外面会累倒。Esc 菜单里可以导出存档备份。',
      '开垦错了、放错了、收错了：按撤回键（P1 是 X，P2 是退格），每人各自可以连续撤回最近 40 步，东西和种子都会还回来。',
      '村里四个人各管一件事：獾婆婆开杂货铺；鹿先生是农技员，讲作物生长的规则；水獭阿渡是渔夫，说今天能钓到什么鱼；刺猬小米是公告员，说今天的委托、明天天气和潮汐。',
      '回家进小屋：屋里可以自由走动。走到床边按互动键睡觉（两人都躺下就过夜）；走到灶台按互动键打开做饭菜单（15 道菜，部分要两人都在屋里一起做）；走到圆桌按互动键选育留种；走到书架按互动键看年鉴；走到门边按互动键出门。',
      '右上角是小地图：点一下（或按 Tab）放大成全图；全图上带名字的小圆点是传送点，鼠标移上去点一下，两个人一起传送过去。左上角是两人的体力和保暖。',
      '图鉴册：按 B（或点右上角小地图下面的「图鉴册」，或在小屋书架按互动键）打开。里面写着每样东西怎么用、怎么建、有什么习性；第一次拿到、看到、用到一样东西就会点亮，并奖励金币。「新手指南」一类开局就能看。',
      '宠物：小屋旁的狗和猫按互动键收养，它们有自己的窝、食盆和作息，不跟着你。每天喂饱、摸一摸、扔玩具（拿着玩具按使用键）陪玩，中午心情好会送礼物，心情差会离家出走，要去哄回来。宠物用品在杂货铺。',
      '工具升级：去溪谷村杂货铺，列表最下面「工具升级」一组，花钱升自己的斧头、镐、水壶、锄头、镰刀、鱼竿（各 3 级）。斧头每升一级砍树伤害 +1（3 级时 8 血的树 2 下就倒），镐同理；水壶每级容量 +20；锄头让开垦的地更肥；镰刀割草多掉材料；鱼竿钓鱼更稳。',
      '一个人进屋时画面分成两半：进屋那半显示房间，外面那半照常；两人都进屋就整屏显示房间。节日当天（春13播种节、夏14萤火夜、秋16丰收评比、冬10冰钓祭、冬28年灯）广场有节日摊位。',
      '杂货铺按「当季种子 / 材料 / 动物与树苗」分组；背包里按整理键（P1 是 X，P2 是退格）会自动排序合并同类。',
      '畜棚：在制作里做「畜棚（蓝图）」，两人一起敲好。杂货铺买奶牛、绵羊，拿着对畜棚按互动键放进去（最多 4 头）。喂干草（晴天白天它们自己吃草）；养 5 天后奶牛每天产奶，绵羊每 7 天长一份羊毛，对畜棚按互动键收取。',
      '选育：小屋里选「选育留种」，用两份同种作物（至少一份银星以上）培育品种，得到 4 颗选育种。品种每代有概率提升产量 / 生长 / 耐霜之一，种下去按品种加成生长和结果。',
      '指引：鼠标移到工具栏某个格子上，会弹出它是什么、怎么用、按哪个键切换；点一下就能换上。P1 也可以直接按数字键 1–9 选栏位。角色面向或靠近能动手的东西时，头顶会提示该用什么工具、按什么键（没换工具时会写「按 3 换上斧头」）。'
    ];
    let y = 120 * u + L.length * 34 * u + 20 * u;
    for (const t of tips) for (const l of G.UI.wrap('· ' + t, W * 0.76, 14)) { G.UI.text(l, W * 0.12, y, 14, G.PAL.ink2); y += 24 * u; }
    G.UI.text('Esc 返回', W / 2, H - 30 * u, 14, G.PAL.ink, 'center', true);
  }
};

// ===== 自动测试（仅 ?test= 时启用） =====
G.Test = {
  run(name) {
    const S = () => G.S;
    try {
      G.Game.newGame(12345, 'standard');
      G.Main.mode = 'game';
      const g = G.Game, p1 = g.S.players[0], p2 = g.S.players[1];
      p2.active = true; p2.inHouse = false; p2.x = p1.x + 44; p2.y = p1.y;
      const out = {};
      g.S.minutes = 10 * 60;
      const steps = n => { for (let i = 0; i < n; i++) { g.update(1 / 60); G.Input.endFrame(); } };
      if (name === 'farm' || name === 'all') {
        // 开垦播种浇水
        const W = g.W;
        for (let k = 0; k < 6; k++) { const x = 100 + k, y = 72; const o = G.World.objAt(W, x, y); if (o) G.World.removeObj(W, o.id); W.soil.set(G.idx(x, y), { w: k % 2 ? 100 : 0, f: 60, idle: 0 }); W.crops.set(G.idx(x, y), { type: ['radish', 'carrot', 'tomato', 'corn', 'pumpkin', 'sunflower'][k], g: [0.2, 3, 6, 12, 13, 9][k], dry: 0, vern: 0, by: 0, byT: -9, day: 1 }); }
        p1.x = 102 * 32; p1.y = 71 * 32 + 20; p1.dir = 0; p1.sel = 0;
        g.doUse(p1); out.tilled = W.soil.size;
        p1.sel = 6; g.doUse(p1);
        steps(30);
        g.Wdummy = 1;
      }

      if (name === 'play') {
        const W = g.W, I = G.Input, K = G.KEYS;
        const frame = (holds, taps) => { for (const [pid, a] of holds || []) I.down.add(K[pid][a]); for (const [pid, a] of taps || []) { I.down.add(K[pid][a]); I.pressed.add(K[pid][a]); } g.update(1 / 60); I.endFrame(); for (const [pid, a] of taps || []) I.down.delete(K[pid][a]); };
        const releaseAll = () => I.down.clear();
        const run = (n, holds) => { for (let i = 0; i < n; i++) frame(holds); releaseAll(); };
        const tap = (pid, a) => { frame([], [[pid, a]]); run(20); };
        const clear = (x, y) => { const o = G.World.objAt(W, x, y); if (o) G.World.removeObj(W, o.id); };
        // 站位：清出一块地
        for (let y = 70; y < 76; y++) for (let x = 98; x < 106; x++) clear(x, y);
        p1.x = 100 * 32 + 16; p1.y = 71 * 32 + 20; p1.dir = 0;
        p2.x = 101 * 32 + 16; p2.y = 71 * 32 + 20; p2.dir = 0;
        // 开垦
        p1.sel = 0; tap(0, 'use'); out.till = W.soil.has(G.idx(100, 72));
        // P1 播种，P2 走过去 3 秒内浇水 → 接力
        p1.sel = 6; tap(0, 'use'); out.plant = W.crops.has(G.idx(100, 72));
        p2.x = 100 * 32 + 16; p2.y = 71 * 32 + 22; p2.sel = 1; tap(1, 'use');
        out.relay = (W.crops.get(G.idx(100, 72)) || {}).bonus; out.combo1 = g.S.combo;
        // 撤回测试：开垦→撤回、摆放→撤回、收获→撤回
        { const W2 = g.W; const tx = 102, ty = 73; const o0 = G.World.objAt(W2, tx, ty); if (o0) G.World.removeObj(W2, o0.id);
          p1.x = tx * 32 + 16; p1.y = (ty - 1) * 32 + 20; p1.dir = 0; p1.sel = 0;
          tap(0, 'use'); out.undoTillMade = W2.soil.has(G.idx(tx, ty));
          tap(0, 'undo'); out.undoTillGone = !W2.soil.has(G.idx(tx, ty));
          // 播种再撤回：种子数应还原
          tap(0, 'use'); const seedsAfterTill = (p1.inv[6] || {}).n; p1.sel = 6; const before = (p1.inv[6] || {}).n; tap(0, 'use'); const planted = W2.crops.has(G.idx(tx, ty)); tap(0, 'undo'); out.undoPlant = planted && !W2.crops.has(G.idx(tx, ty)) && (p1.inv[6] || {}).n === before;
          // 摆放篝火→撤回
          g.give(p1, 'campfire', 1, 0); p1.sel = p1.inv.findIndex(s => s && s.id === 'campfire'); tap(0, 'use'); const placed = [...W2.objs.values()].some(o => o.kind === 'campfire' && o.x === tx && o.y === ty); tap(0, 'undo'); out.undoPlace = placed && ![...W2.objs.values()].some(o => o.kind === 'campfire' && o.x === tx && o.y === ty) && g.count(p1, 'campfire') === 1;
          // 收回耕地（镐）→撤回
          p1.sel = 3; tap(0, 'use'); const noSoil = !W2.soil.has(G.idx(tx, ty)); tap(0, 'undo'); out.undoPick = noSoil && W2.soil.has(G.idx(tx, ty));
          // 砍掉树桩→撤回还原
          const st = G.World.addObj(W2, 'stump', tx, ty, 1, 1, { hp: 1 }); p1.sel = 2; tap(0, 'use'); tap(0, 'use'); const gone = !W2.objs.has(st.id); tap(0, 'undo'); out.undoStump = gone && W2.objs.has(st.id) && W2.occ[G.idx(tx, ty)] === st.id;
          G.World.removeObj(W2, st.id); G.Undo.stacks[0].length = 0; g.removeItem(p1, 'campfire', 99); g.removeItem(p1, 'wood', 99); W2.drops.length = 0; p1.sel = 0; p1.stamina = 100;
        }
        // 走路测试
        const bx = p1.x; run(40, [[0, 'right']]); out.walked = Math.round(p1.x - bx);
        p1.x = 100 * 32 + 16; p1.dir = 0;
        // 过几天
        for (let d = 0; d < 7; d++) { for (const so of W.soil.values()) so.w = 100; G.Sim.endDay(g.S, W, []); }
        const cr = W.crops.get(G.idx(100, 72)); out.cropG = cr && +cr.g.toFixed(2); out.stage = cr && G.Sim.cropStage(cr); out.temps = g.S.tMean;
        g.S.minutes = 600;
        p1.dir = 0; p1.x = 100 * 32 + 16; p1.y = 71 * 32 + 20;
        const before = g.count(p1, 'radish'); tap(0, 'act'); run(60); out.harvested = g.count(p1, 'radish') + g.count(p2, 'radish') - before;
        // 合力敲巨石
        clear(103, 74); clear(104, 74); clear(103, 75); clear(104, 75);
        const bo = G.World.addObj(W, 'boulder', 103, 74, 2, 2, { hp: 3 });
        p1.x = 103 * 32 + 16; p1.y = 73 * 32 + 22; p1.dir = 0; p1.sel = 3; p1.stamina = 100;
        p2.x = 104 * 32 + 16; p2.y = 73 * 32 + 22; p2.dir = 0; p2.sel = 3; p2.stamina = 100;
        tap(0, 'use'); out.soloHp = bo.hp;
        for (let k = 0; k < 4; k++) { frame([], [[0, 'use']]); run(5); frame([], [[1, 'use']]); run(25); }
        out.boulderGone = !W.objs.has(bo.id); out.combo2 = g.S.combo;
        run(90);
        out.stoneP1 = g.count(p1, 'stone'); out.stoneP2 = g.count(p2, 'stone');
        // 抛接
        p1.x = 100 * 32; p1.y = 80 * 32; p1.dir = 2; p2.x = 100 * 32 + 140; p2.y = 80 * 32; p2.dir = 1;
        for (let y = 78; y < 82; y++) for (let x = 98; x < 106; x++) clear(x, y);
        p1.inv[11] = { id: 'egg', n: 3, q: 0 }; p1.sel = 11;
        const e2 = g.count(p2, 'egg'); frame([], [[0, 'throw']]); releaseAll(); run(60); out.caught = g.count(p2, 'egg') - e2; out.combo3 = g.S.combo;
        // 制作 + 摆放篝火
        for (let k = 9; k < 12; k++) p1.inv[k] = null;
        g.give(p1, 'wood', 40, 0); g.give(p1, 'stone', 40, 0);
        G.UI.craft(p1, G.RECIPES.find(r => r.out === 'campfire')); out.crafted = g.count(p1, 'campfire');
        p1.sel = p1.inv.findIndex(s => s && s.id === 'campfire'); p1.x = 100 * 32 + 16; p1.y = 79 * 32 + 20; p1.dir = 0; tap(0, 'use');
        out.campfire = [...W.objs.values()].some(o => o.kind === 'campfire');
        // 盖水井（工地 + 合力）
        g.give(p1, 'well_bp', 1, 0); p1.sel = p1.inv.findIndex(s => s && s.id === 'well_bp');
        p1.x = 103 * 32 + 16; p1.y = 79 * 32 + 20; p1.dir = 0; tap(0, 'use');
        const site = [...W.objs.values()].find(o => o.t === 'site'); out.site = !!site;
        if (site) { p2.x = (site.x + 1) * 32 + 16; p2.y = site.y * 32 - 6; p2.dir = 0; p1.x = site.x * 32 + 16; p1.y = site.y * 32 - 6; p1.dir = 0; for (let k = 0; k < 14; k++) { frame([], [[0, 'act']]); run(3); frame([], [[1, 'act']]); run(10); } }
        out.well = [...W.objs.values()].some(o => o.t === 'place' && o.kind === 'well');
        // 商店
        g.S.money = 500; G.UI.openMenu(p2, 'shop'); p2.menu.cur = 1; const sm = g.S.money; frame([], [[1, 'use']]); run(5); out.bought = sm - g.S.money; p2.menu = null;
        // 钓鱼：面向池塘
        let fx = -1, fy = -1;
        for (let y = 84; y < 97 && fx < 0; y++) for (let x = 120; x < 136; x++) if (G.World.isWaterTile(W, x, y) && G.World.walkable(W, x - 3, y) && !G.World.isWaterTile(W, x - 1, y) === false) {}
        for (let y = 86; y < 95 && fx < 0; y++) for (let x = 118; x < 126; x++) if (G.World.walkable(W, x, y) && G.World.isWaterTile(W, x + 2, y)) { fx = x; fy = y; break; }
        out.fishSpot = [fx, fy];
        g.S.minutes = 10 * 60;
        if (fx > 0) {
          p1.x = fx * 32 + 16; p1.y = fy * 32 + 22; p1.dir = 2; p1.sel = 5;
          frame([], [[0, 'use']]); for (let i = 0; i < 20; i++) frame([[0, 'use']]); releaseAll(); run(30);
          out.fishSt = p1.fish && p1.fish.st;
          let n = 0; while (p1.fish && p1.fish.st === 'wait' && p1.fish.t < p1.fish.biteAt + 0.05 && n < 900) { frame(); n++; }
          if (p1.fish && p1.fish.st === 'wait') frame([], [[0, 'use']]);
          out.hooked = p1.fish && p1.fish.st;
          let k = 0; while (p1.fish && p1.fish.st === 'fight' && k < 3000) { frame(p1.fish.ten < 0.52 ? [[0, 'use']] : []); releaseAll(); k++; }
          out.fishResult = p1.fish ? p1.fish.st : 'done'; out.fishBubble = p1.bubble && p1.bubble.text; out.invFree = p1.inv.filter(s => !s).length; out.dropFish = W.drops.filter(d => d.id.startsWith('fish_')).length; out.fishItems = p1.inv.filter(s => s && (s.id.startsWith('fish_') || s.id === 'trash' || s.id === 'boot')).map(s => s.id);
        }
        // 存档往返
        const data = G.Save.serialize(); const json = JSON.stringify(data); out.saveKB = Math.round(json.length / 1024);
        const objsN = W.objs.size, money = g.S.money, soilN = W.soil.size;
        G.Save.load(JSON.parse(json));
        out.reload = G.Game.W.objs.size === objsN && G.S.money === money && G.Game.W.soil.size === soilN; out.tuto = Object.assign({}, G.S.tuto);
        // 睡觉流程
        const gg = G.Game; for (const p of gg.S.players) { p.inHouse = true; p.resting = true; p.menu = null; }
        gg.checkSleep(); let t = 0; while (gg.trans && gg.trans.phase !== 'card' && t < 200) { gg.update(1 / 60); t++; }
        out.sleepPhase = gg.trans && gg.trans.phase; out.dayAfter = gg.S.day; out.summary = gg.trans && gg.trans.summary;
      }

      if (name === 'build' || name === 'perf') {
        const W = g.W;
        const clear = (x, y) => { const o = G.World.objAt(W, x, y); if (o && o.t !== 'building' && o.t !== 'bin') G.World.removeObj(W, o.id); };
        for (let y = 68; y < 92; y++) for (let x = 104; x < 132; x++) clear(x, y);
        const put = (k, x, y, extra) => { const pl = G.PLACE[k]; return G.World.addObj(W, 'place', x, y, pl.w, pl.h, Object.assign({ kind: k, day: 1 }, extra || {})); };
        for (let x = 110; x <= 122; x++) { put('fence', x, 70); put('fence', x, 80); }
        for (let y = 71; y < 80; y++) { put('fence', 110, y); if (y !== 75) put('fence', 122, y); }
        put('gate', 122, 75);
        const types = Object.keys(G.CROPS);
        let k = 0;
        for (let y = 72; y < 79; y++) for (let x = 112; x < 121; x++) {
          W.soil.set(G.idx(x, y), { w: (x + y) % 3 ? 100 : 0, f: 60, idle: 0 });
          const t = types[k % types.length], c = G.CROPS[t];
          if (y < 78) W.crops.set(G.idx(x, y), { type: t, g: c.days * [0.05, 0.2, 0.5, 0.8, 1, 1, 1][(x + y) % 7], dry: 0, vern: 99, by: 0, byT: -9, day: 1, dead: x === 120 && y === 77 });
          k++;
        }
        for (let x = 104; x < 110; x++) W.flat.set(G.idx(x, 82), 'stonepath');
        for (let y = 82; y < 88; y++) W.flat.set(G.idx(109, y), 'woodpath');
        for (let x = 116; x < 128; x++) W.flat.set(G.idx(x, 88), 'channel');
        for (let y = 81; y < 88; y++) W.flat.set(G.idx(116, y), 'channel');
        G.Sim.updateChannels(W);
        put('scarecrow', 116, 75 - 3); put('lamp', 124, 72); put('chest', 106, 72); put('beehive', 124, 76); put('jar', 125, 78, { ready: true }); put('campfire', 106, 76);
        const coop = put('coop', 124, 81, { chickens: [{ name: 'a', mood: 60, age: 9 }, { name: 'b', mood: 60, age: 9 }, { name: 'c', mood: 60, age: 9 }], hay: 3, eggs: 2 });
        G.World.addObj(W, 'site', 104, 84, 2, 2, { kind: 'well', work: 10, need: 24 });
        G.World.addObj(W, 'tree', 107, 79, 1, 1, { kind: 'fruit', fruit: 'apple', stage: 3, age: 90 });
        p1.x = 113 * 32 + 16; p1.y = 79 * 32 + 22; p1.dir = 3; p1.sel = 0; p1.useT = 0.15;
        p2.x = 118 * 32 + 16; p2.y = 79 * 32 + 26; p2.dir = 1; p2.sel = 1; p2.useT = 0.1;
        g.S.minutes = 11 * 60; S().weather = 'sunny';
        if (name === 'perf') {
          const t0 = performance.now(); for (let i = 0; i < 6; i++) G.World.renderChunk(W, 5 + i, 4, G.Render.Z); out.chunkMs = Math.round((performance.now() - t0) / 6);
          G.Render.frame(); const t1 = performance.now(); for (let i = 0; i < 30; i++) { g.update(1 / 60); G.Render.frame(); G.UI.drawHUD(); } out.frameMs = +((performance.now() - t1) / 30).toFixed(1);
          p2.x = p1.x + 1200; const t2 = performance.now(); for (let i = 0; i < 30; i++) { g.update(1 / 60); G.Render.frame(); G.UI.drawHUD(); } out.splitFrameMs = +((performance.now() - t2) / 30).toFixed(1);
          const t3 = performance.now(); G.Sim.endDay(g.S, W, []); out.endDayMs = Math.round(performance.now() - t3);
          out.objs = W.objs.size;
        }
      }
      if (name === 'feat') {
        const W = g.W, K = G.KEYS, I = G.Input;
        const frame = (holds, taps) => { for (const [pid, a] of holds || []) I.down.add(K[pid][a]); for (const [pid, a] of taps || []) { I.down.add(K[pid][a]); I.pressed.add(K[pid][a]); } g.update(1 / 60); I.endFrame(); for (const [pid, a] of taps || []) I.down.delete(K[pid][a]); };
        const run = (n) => { for (let i = 0; i < n; i++) frame(); };
        const tap = (pid, a) => { frame([], [[pid, a]]); run(20); };
        // 委托
        out.quests = S().quests.length; const q0 = S().quests[0];
        g.give(p1, q0.item, q0.n, 0); p1.x = 36 * 32; p1.y = 85 * 32; p1.dir = 3;
        const ob = [...W.objs.values()].find(o => o.t === 'board'); p1.x = (ob.x + 0) * 32 + 16; p1.y = (ob.y + 1) * 32 + 24; p1.dir = 3;
        const m0 = S().money; tap(0, 'act'); out.questDone = q0.done && S().money === m0 + q0.reward;
        // 节日
        S().day = 13; g.checkFestival(); const fo = [...W.objs.values()].find(o => o.t === 'festival'); out.fest = fo && fo.name;
        if (fo) { p1.x = fo.x * 32 + 16; p1.y = (fo.y + 1) * 32 + 22; p1.dir = 3; const mm = S().money; tap(0, 'act'); out.festReward = S().money - mm; out.festDone = fo.done; }
        // 小屋：P1 进屋 → 室内外分屏；P2 也进屋 → 全屏房间
        S().day = 2; g.checkFestival();
        const hb = [...W.objs.values()].find(o => o.kind === 'house'); p1.x = hb.door[0] * 32 + 16; p1.y = hb.door[1] * 32 + 24; p1.dir = 3; tap(0, 'act');
        out.inHouse = p1.inHouse && !p1.menu;
        let vv = G.Render.views(); out.splitTypes = vv.map(v => v.type).join(',');
        p1.ix = 740; p1.iy = 780; const hs = G.Rooms.nearest(p1); out.hs = hs && hs.k; g.doRoomAct(p1, hs); out.tab = p1.menu && p1.menu.type;
        g.give(p1, 'fish_crucian', 1, 0); g.cook(p1, G.Game.COOK[0]); out.cooked = g.count(p1, 'grilled_fish');
        g.give(p1, 'tomato', 2, 1); g.cook(p1, G.Game.COOK.find(r => r.out === 'tomato_soup')); out.soup = g.count(p1, 'tomato_soup');
        p1.menu = null;
        p1.ix = 500; p1.iy = 880; const ht = G.Rooms.nearest(p1); out.hs2 = ht && ht.k; g.doRoomAct(p1, ht); out.breedMenu = p1.menu && p1.menu.type; g.breed(p1, 'tomato'); out.variety2 = S().varieties.tomato && S().varieties.tomato.name; p1.menu = null;
        p1.ix = 360; p1.iy = 660; const hb2 = G.Rooms.nearest(p1); out.hs3 = hb2 && hb2.k;
        p2.x = hb.door[0] * 32 + 16 + 22; p2.y = hb.door[1] * 32 + 24; p2.dir = 3; g.doAct(p2);
        vv = G.Render.views(); out.bothTypes = vv.map(v => v.type).join(','); out.bothCount = vv.length;
        g.give(p1, 'potato', 2, 0); g.give(p1, 'fish_crucian', 1, 0); g.cook(p1, G.Game.COOK.find(r => r.out === 'hotpot')); out.hotpot = g.count(p1, 'hotpot') + g.count(p2, 'hotpot');
        p1.ix = 790; p1.iy = 845; const hd = G.Rooms.nearest(p1); out.hs4 = hd && hd.k; g.doRoomAct(p1, hd); out.leftHouse = !p1.inHouse;
        // 商店分组
        const sl = G.UI.shopList(); out.shopHeaders = sl.filter(e => e.h).map(e => e.h);
        // 背包整理
        p1.inv[11] = { id: 'seed_radish', n: 3, q: 0 }; p1.inv[10] = { id: 'wood', n: 5, q: 0 }; g.sortInv(p1);
        out.sorted = p1.inv.filter(s => s).map(s => s.id).join(',');
        // 新手任务
        out.tuto = S().tuto;
        out.tutoDone = S().tuto.done;
      }
      if (name === 'house') { S().minutes = 10 * 60; const hb = [...g.W.objs.values()].find(o => o.kind === 'house'); p1.x = hb.door[0] * 32 + 16; p1.y = hb.door[1] * 32 + 24; p1.dir = 3; g.doAct(p1); if (name === 'house' && location.search.includes('tab=cook')) { p1.menu.tab = 'cook'; } }
      if (name === 'fest') { S().day = 13; g.checkFestival(); S().minutes = 11 * 60; p1.x = 31 * 32 + 16; p1.y = 86 * 32 + 20; p1.dir = 3; p2.x = 32 * 32 + 30; p2.y = 86 * 32 + 20; p2.dir = 3; }
      if (name === 'hint') {
        S().minutes = 10 * 60; const W = g.W;
        for (let y = 69; y < 74; y++) for (let x = 98; x < 106; x++) { const o = G.World.objAt(W, x, y); if (o && o.t !== 'building') G.World.removeObj(W, o.id); }
        G.World.addObj(W, 'tree', 102, 71, 1, 1, { kind: 'oak', stage: 3, hp: 8, age: 99 });
        p1.x = 102 * 32 + 16; p1.y = 72 * 32 + 22; p1.dir = 3; p1.sel = 0;
        W.soil.set(G.idx(100, 71), { w: 30, f: 60, idle: 0 }); W.crops.set(G.idx(100, 71), { type: 'cabbage', g: 8, dry: 0, vern: 0, by: 0, byT: -9, day: 1 });
        p2.x = 100 * 32 + 16; p2.y = 72 * 32 + 22; p2.dir = 3; p2.sel = 0;
      }
      if (name === 'barn') {
        const W = g.W, S0 = S();
        for (let y = 69; y < 77; y++) for (let x = 96; x < 108; x++) { const o = G.World.objAt(W, x, y); if (o) G.World.removeObj(W, o.id); W.soil.delete(G.idx(x, y)); W.flat.delete(G.idx(x, y)); W.decor.delete(G.idx(x, y)); }
        p1.x = 100 * 32 + 16; p1.y = 74 * 32 + 20; p1.dir = 3; p1.sel = 0;
        g.give(p1, 'barn_bp', 1, 0); p1.sel = p1.inv.findIndex(s => s && s.id === 'barn_bp');
        g.doUse(p1); out.site = [...W.objs.values()].some(o => o.t === 'site' && o.kind === 'barn');
        const site = [...W.objs.values()].find(o => o.t === 'site' && o.kind === 'barn');
        site.work = site.need - 0.5; p2.x = site.x * 32 + 16; p2.y = site.y * 32 - 6; p2.dir = 0; g.doAct(p2);
        const barn = [...W.objs.values()].find(o => o.kind === 'barn'); out.barn = !!barn;
        g.give(p1, 'cow', 1, 0); g.give(p1, 'sheep', 1, 0);
        p1.x = (barn.x + 2) * 32 + 16; p1.y = (barn.y + 4) * 32 + 20; p1.dir = 3;
        p1.sel = p1.inv.findIndex(s => s && s.id === 'cow'); g.doUse(p1); out.cowHint = p1.bubble && p1.bubble.text; p1.bubble = null;
        g.doAct(p1);
        p1.sel = p1.inv.findIndex(s => s && s.id === 'sheep'); g.doAct(p1);
        out.animals = barn.animals.map(a => a.kind).join(',');
        barn.hay = 40;
        for (let d = 0; d < 12; d++) G.Sim.endDay(S0, W, []);
        out.milk = barn.milk; out.wool = barn.wool;
        p1.x = (barn.x + 2) * 32 + 16; p1.y = (barn.y + 4) * 32 + 20; p1.dir = 3;
        g.doAct(p1); out.gotMilk = g.count(p1, 'milk');
        g.doAct(p1); out.gotWool = g.count(p1, 'wool');
        for (let k = 9; k < 12; k++) p1.inv[k] = null;
        g.give(p1, 'tomato', 2, 2);
        const before = JSON.stringify(S0.varieties);
        out.breedList = g.breedList(p1).map(e => e.type).join(',');
        g.breed(p1, 'tomato'); out.variety = S0.varieties.tomato && S0.varieties.tomato.name; out.vseed = g.count(p1, 'vseed_tomato');
        out.vtraits = S0.varieties.tomato && (S0.varieties.tomato.yield + S0.varieties.tomato.speed + S0.varieties.tomato.hardy);
        G.Undo.undo(p1); out.breedUndo = JSON.stringify(S0.varieties) === before && g.count(p1, 'tomato') === 2;
        g.breed(p1, 'tomato');
        const tx = 105, ty = 75; W.soil.set(G.idx(tx, ty), { w: 100, f: 70, idle: 0 }); W.decor.delete(G.idx(tx, ty));
        p1.x = tx * 32 + 16; p1.y = (ty - 1) * 32 + 20; p1.dir = 0; p1.sel = p1.inv.findIndex(s => s && s.id === 'vseed_tomato'); g.doUse(p1);
        const cr = W.crops.get(G.idx(tx, ty)); out.plantedVar = cr && cr.var === true; out.tr = cr && cr.tr; out.est = G.Sim.estimateDays(S0, 'tomato');
      }
      if (name === 'breed') { S().minutes = 10 * 60; g.give(p1, 'tomato', 4, 2); const hb = [...g.W.objs.values()].find(o => o.kind === 'house'); p1.x = hb.door[0] * 32 + 16; p1.y = hb.door[1] * 32 + 24; p1.dir = 3; g.doAct(p1); g.breed(p1, 'tomato'); p1.menu.tab = 'breed'; p1.menu.cur = 0; }
      if (name === 'houseview') { S().minutes = 10 * 60; const hb = [...g.W.objs.values()].find(o => o.kind === 'house'); p1.x = hb.door[0] * 32 + 16; p1.y = (hb.y + hb.h) * 32 + 40; p1.dir = 0; p2.x = p1.x + 50; p2.y = p1.y; }
      if (name === 'room1b') { S().minutes = 10 * 60; const hb = [...g.W.objs.values()].find(o => o.kind === 'house'); p2.x = hb.door[0] * 32 + 16 + 22; p2.y = hb.door[1] * 32 + 24; p2.dir = 3; g.doAct(p2); p2.ix = 500; p2.iy = 880; p2.dir = 0; p1.x = hb.door[0] * 32 + 16 - 30; p1.y = hb.door[1] * 32 + 70; p1.dir = 0; }
      if (name === 'room1' || name === 'room2' || name === 'cookmenu') {
        S().minutes = 10 * 60; const hb = [...g.W.objs.values()].find(o => o.kind === 'house');
        p1.x = hb.door[0] * 32 + 16; p1.y = hb.door[1] * 32 + 24; p1.dir = 3; g.doAct(p1);
        p1.ix = 740; p1.iy = 790; p1.dir = 3;
        if (name !== 'room1') { p2.x = hb.door[0] * 32 + 16 + 22; p2.y = hb.door[1] * 32 + 24; p2.dir = 3; g.doAct(p2); p2.ix = 500; p2.iy = 880; p2.dir = 0; p1.ix = 390; p1.iy = 840; p1.dir = 0; }
        else { p2.x = hb.door[0] * 32 + 16 + 26; p2.y = hb.door[1] * 32 + 56; p2.dir = 0; }
        if (name === 'cookmenu') { g.give(p1, 'tomato', 2, 1); g.give(p1, 'egg', 2, 0); g.give(p1, 'milk', 1, 0); g.give(p1, 'fish_crucian', 1, 0); g.give(p1, 'lettuce', 1, 0); g.give(p1, 'strawberry', 1, 0); p1.ix = 740; p1.iy = 780; p1.dir = 3; g.doRoomAct(p1, G.Rooms.nearest(p1)); }
      }
      if (name === 'mapopen') { G.UI.openMap(); const B = G.UI.bigMapRect(); const [px, py] = G.UI.pinPos(G.TELEPORTS[1], 1, B); G.Input.mx = px; G.Input.my = py; }
      if (name === 'maptest') {
        G.UI.openMap(); const B = G.UI.bigMapRect(); const [px, py] = G.UI.pinPos(G.TELEPORTS[1], 1, B); G.Input.mx = px; G.Input.my = py; G.Input.clicked = true; G.UI.mapInput(); G.Input.clicked = false;
        out.open = G.UI.mapOpen; out.tp1 = Math.round(p1.x / 32) + ',' + Math.round(p1.y / 32); out.tp2 = Math.round(p2.x / 32) + ',' + Math.round(p2.y / 32); out.dist1 = Math.round(G.dist(p1.x, p1.y, 34 * 32, 86 * 32));
        p2.inHouse = true; p2.ix = 500; p2.iy = 880;
        G.UI.openMap(); const [qx, qy] = G.UI.pinPos(G.TELEPORTS[0], 0, G.UI.bigMapRect()); G.Input.mx = qx; G.Input.my = qy; G.Input.clicked = true; G.UI.mapInput(); G.Input.clicked = false;
        out.pulled = !p2.inHouse; out.tp0 = Math.round(p1.x / 32) + ',' + Math.round(p1.y / 32) + ' / ' + Math.round(p2.x / 32) + ',' + Math.round(p2.y / 32);
        G.UI.mapOpen = false; G.Render.frame(); G.UI.drawHUD(); const r0 = G.UI.mapRect; G.Input.mx = r0.x + r0.w / 2; G.Input.my = r0.y + r0.h / 2; G.Input.clicked = true; g.update(1 / 60); G.Input.clicked = false; out.clickOpen = G.UI.mapOpen; G.UI.closeMap(); G.Input.mx = -1; G.Input.my = -1;
      }
      if (name === 'sleepview' || name === 'sleepone') {
        S().minutes = 22 * 60; const hb = [...g.W.objs.values()].find(o => o.kind === 'house');
        p1.x = hb.door[0] * 32 + 16; p1.y = hb.door[1] * 32 + 24; p1.dir = 3; g.doAct(p1);
        p2.x = hb.door[0] * 32 + 16 + 22; p2.y = hb.door[1] * 32 + 24; p2.dir = 3; g.doAct(p2);
        p1.ix = 250; p1.iy = 860; p2.ix = 330; p2.iy = 860;
        p1.resting = true;
        if (name === 'sleepview') p2.resting = true; else { p2.ix = 380; p2.iy = 840; p2.dir = 1; }
      }
      if (name === 'upshop') { S().money = 2500; G.UI.openMenu(p1, 'shop'); const list = G.UI.shopList(); p1.menu.cur = list.findIndex(e => e.up === 'axe'); }
      if (name === 'upgtest') {
        S().money = 2500; const m0 = S().money; G.UI.buyUpgrade(p1, 'axe'); out.lvAxe = p1.toolLv.axe; out.cost = m0 - S().money;
        G.UI.buyUpgrade(p1, 'can'); out.wmax = G.Game.waterMax(p1);
        for (let k = 0; k < 4; k++) G.UI.buyUpgrade(p1, 'axe'); out.lvAxeMax = p1.toolLv.axe;
        // 砍树伤害：lv3 斧头，8 血的树 2 下倒
        const W = g.W; for (let y = 69; y < 74; y++) for (let x = 98; x < 106; x++) { const o = G.World.objAt(W, x, y); if (o && o.t !== 'building') G.World.removeObj(W, o.id); }
        const tr = G.World.addObj(W, 'tree', 102, 71, 1, 1, { kind: 'oak', stage: 3, hp: 8, age: 99 });
        p1.x = 102 * 32 + 16; p1.y = 72 * 32 + 22; p1.dir = 3; p1.sel = 2; p1.stamina = 100;
        g.doUse(p1); out.hpAfter1 = tr.hp; g.doUse(p1); out.treeGone = !W.objs.has(tr.id);
        // 商店分组里有工具升级
        out.upEntries = G.UI.shopList().filter(e => e.up).map(e => e.up).join(',');
      }
      if (name === 'codex' || name === 'codexview') {
        G.Codex.ensure(); out.total = G.Codex.list.length; out.start = G.Codex.count();
        const m0 = S().money; g.give(p1, 'fish_carp', 1, 0); g.give(p1, 'seed_tomato', 1, 0); g.update(1 / 60); G.Codex.tickT = 0; g.update(1 / 60);
        out.gold = S().money - m0; out.after = G.Codex.count(); out.carp = !!S().codex.fish_carp; out.npcSeen = Object.keys(S().codex).filter(k => k.startsWith('n_') || k.startsWith('b_')).length;
        out.cats = G.Codex.CATS.map(c => c + G.Codex.list.filter(e => e.cat === c).length).join(' ');
        if (name === 'codexview') { G.Codex.openBook(); const c1 = location.search.includes('c=1'); G.Codex.cat = c1 ? 1 : 5; G.Codex.sel = c1 ? 6 : 1; }
      }
      if (name === 'ranch') {
        const W = g.W, S0 = S();
        const put = (k, x, y, extra) => { const pl = G.PLACE[k]; for (let yy = y; yy < y + pl.h; yy++) for (let xx = x; xx < x + pl.w; xx++) { const o = G.World.objAt(W, xx, yy); if (o) G.World.removeObj(W, o.id); } return G.World.addObj(W, 'place', x, y, pl.w, pl.h, Object.assign({ kind: k, day: 1 }, extra || {})); };
        const barn = put('barn', 96, 74, { animals: [{ kind: 'cow', v: 0, name: '牛1', mood: 85, age: 9 }, { kind: 'cow', v: 1, name: '牛2', mood: 85, age: 9 }], hay: 80, milk: 0, wool: 0 });
        const coop = put('coop', 104, 74, { chickens: [{ name: 'a', mood: 60, age: 9 }], hay: 40, eggs: 0 });
        const jar = put('jar', 110, 74, {});
        p1.x = 98 * 32 + 16; p1.y = 78 * 32 + 22; p1.dir = 3;
        p1.inv[11] = null; g.doAct(p1); out.petted = barn.animals.every(a => a.petted);
        let preg = false, born = false;
        for (let d = 0; d < 40 && !born; d++) { for (const a of barn.animals) { a.petted = true; a.mood = 95; } G.Sim.endDay(S0, W, []); if (barn.preg) preg = true; if (barn.animals.length > 2) born = true; }
        out.preg = preg; out.born = born; out.baby = barn.animals.length > 2 && barn.animals[2].age < 5;
        out.milkQ = barn.milkQ;
        // 孵蛋
        p1.x = 106 * 32 + 16; p1.y = 77 * 32 + 22; p1.dir = 3; coop.eggs = 0;
        for (let k = 0; k < 12; k++) if (!p1.inv[k] || (p1.inv[k] && G.ITEMS[p1.inv[k].id].cat !== 'tool')) { p1.inv[k] = null; }
        g.give(p1, 'egg', 1, 0); p1.sel = p1.inv.findIndex(s => s && s.id === 'egg'); g.doAct(p1); out.incub = !!coop.incub;
        for (let d = 0; d < 7; d++) G.Sim.endDay(S0, W, []); out.chicks = coop.chickens.length;
        // 奶酪
        g.give(p1, 'milk', 1, 2); p1.x = 110 * 32 + 16; p1.y = 75 * 32 + 22; p1.dir = 3; p1.sel = p1.inv.findIndex(s => s && s.id === 'milk'); g.doAct(p1); out.jarIn = jar.input;
        for (let d = 0; d < 3; d++) G.Sim.endDay(S0, W, []); g.doAct(p1); out.cheese = g.count(p1, 'cheese'); out.cheeseQ = (p1.inv.find(s => s && s.id === 'cheese') || {}).q;
      }
      if (name === 'hintdown') {
        S().minutes = 10 * 60; const W = g.W;
        for (let y = 70; y < 80; y++) for (let x = 112; x < 124; x++) { const o = G.World.objAt(W, x, y); if (o) G.World.removeObj(W, o.id); W.decor.delete(G.idx(x, y)); }
        G.World.addObj(W, 'tree', 113, 76, 1, 1, { kind: 'oak', stage: 3, hp: 8, age: 99 });
        p1.x = 113 * 32 + 16; p1.y = 75 * 32 + 22; p1.dir = 0; p1.sel = 0;
        p2.x = 119 * 32 + 16; p2.y = 73 * 32 + 22; p2.dir = 0; p2.sel = 0;
        out.s1 = (G.Hints.suggest(p1) || {}).text; out.s2 = (G.Hints.suggest(p2) || {}).text;
        p2.sel = 6; out.s2seed = (G.Hints.suggest(p2) || {}).text || null;
        p2.sel = 0;
      }
      let R2;
      if (name === 'invtest') {
        const I = G.Input, K = G.KEYS;
        const tap = (pid, a) => { const k = K[pid][a]; I.down.add(k); I.pressed.add(k); try { g.update(1 / 60); } catch (e) { out.err1 = String(e.stack).slice(0, 300); } I.endFrame(); I.down.delete(k); for (let i = 0; i < 3; i++) { g.update(1 / 60); I.endFrame(); } };
        const log = [];
        tap(0, 'menu'); log.push('open:' + (p1.menu && p1.menu.type));
        tap(0, 'right'); log.push('cur:' + (p1.menu && p1.menu.cur));
        tap(0, 'down'); log.push('cur:' + (p1.menu && p1.menu.cur));
        tap(0, 'use'); log.push('sel:' + (p1.menu && p1.menu.sel));
        tap(0, 'next'); log.push('tab:' + (p1.menu && p1.menu.tab));
        tap(0, 'down'); log.push('craftcur:' + (p1.menu && p1.menu.cur));
        tap(0, 'menu'); log.push('closed:' + !p1.menu);
        tap(1, 'menu'); log.push('p2open:' + (p2.menu && p2.menu.type));
        tap(1, 'right'); log.push('p2cur:' + (p2.menu && p2.menu.cur));
        out.log = log.join(' | ');
        R2 = true;
      }
      if (name === 'mousetest') {
        const I = G.Input, R = G.Render, log = [];
        const draw = () => { R.frame(); G.UI.drawHUD(); };
        const click = (rect) => { I.mx = rect.x + rect.w / 2; I.my = rect.y + rect.h / 2; I.clicked = true; g.update(1 / 60); I.endFrame(); draw(); };
        const find = (pid, pred) => (G.UI.hits[pid] || []).find(pred);
        draw();
        click(G.UI.bagRect[0]); log.push('bag:' + (p1.menu && p1.menu.type));
        draw();
        const slots = G.UI.hits[0];
        log.push('hits:' + slots.length);
        // 点第 2 格（水壶）选中，再点第 8 格交换
        const s = slots.filter(h => Math.abs(h.w - h.h) < 1 && h.w > 30);
        click(s[1]); log.push('sel:' + p1.menu.sel);
        click(s[7]); log.push('swap:' + (p1.inv[7] && p1.inv[7].id) + '/' + (p1.inv[1] && p1.inv[1].id));
        // 点「制作」标签
        const tabs = slots.filter(h => h.h > 30 * G.UI.u && h.w > 80 && h.y < s[0].y); click(tabs[1]); log.push('tab:' + p1.menu.tab);
        // 点关闭按钮
        const closeR = G.UI.hits[0].find(h => Math.abs(h.w - h.h) < 1 && h.w < 30 * G.UI.u + 1 && h.y < s[0].y - 20); click(closeR); log.push('closed:' + !p1.menu);
        // P2 商店点两次买
        S().money = 500; G.UI.openMenu(p2, 'shop'); draw();
        const rows = G.UI.hits[1].filter(h => h.w > 100);
        const m0 = S().money; click(rows[0]); click(rows[0]); log.push('bought:' + (m0 - S().money));
        out.log = log.join(' | ');
      }
      if (name === 'pettest' || name === 'petview') {
        const W = g.W, S0 = S(), dog = S0.pets[0], cat = S0.pets[1];
        const [dx, dy] = W.places.houseDoor;
        const put = (k, x, y, extra) => { const o0 = G.World.objAt(W, x, y); if (o0) G.World.removeObj(W, o0.id); return G.World.addObj(W, 'place', x, y, 1, 1, Object.assign({ kind: k, day: 1 }, extra || {})); };
        for (let y = dy; y < dy + 5; y++) for (let x = dx - 4; x < dx + 4; x++) { const o = G.World.objAt(W, x, y); if (o && o.t !== 'building' && o.t !== 'bin') G.World.removeObj(W, o.id); }
        const bed = put('petbed', dx - 2, dy + 2); const bowl = put('petbowl', dx + 2, dy + 2, { food: 0 });
        p1.x = dog.x; p1.y = dog.y - 22; p1.dir = 0; g.petAct(p1, dog.x, dog.y - 10, null); out.adopt = dog.owner; g.petAct(p1, cat.x, cat.y - 10, null); out.adoptCat = cat.owner;
        out.home = Math.round(g.petHome(dog).x / 32) + ',' + Math.round(g.petHome(dog).y / 32) + ' bed ' + bed.x + ',' + bed.y;
        // 早上 7:30 没粮 → 守食盆
        S0.minutes = 7.5 * 60; for (let i = 0; i < 600; i++) g.updatePets(1 / 60); out.beg = dog.st;
        // 加粮 → 吃饭
        g.give(p1, 'pet_food', 2, 0); p1.sel = p1.inv.findIndex(s => s && s.id === 'pet_food'); g.actPlace(p1, bowl, g.held(p1)); out.bowlFood = bowl.food;
        for (let i = 0; i < 300; i++) g.updatePets(1 / 60); out.ate = dog.fed + '/' + dog.st;
        // 摸
        S0.minutes = 10 * 60; dog.st = 'idle'; p1.inv[p1.sel] = null; p1.x = dog.x; p1.y = dog.y - 22; g.petAct(p1, dog.x, dog.y - 10, null); out.pt = dog.pt + '/' + dog.st;
        // 扔球
        for (let i = 0; i < 120; i++) g.updatePets(1 / 60);
        g.give(p1, 'pet_ball', 1, 0); p1.sel = p1.inv.findIndex(s => s && s.id === 'pet_ball'); p1.dir = 2; dog.st = 'idle'; dog.x = p1.x + 20; dog.y = p1.y + 10;
        g.doUse(p1); out.fetchSt = dog.st; let k = 0; while ((dog.st === 'fetch' || dog.st === 'carry') && k < 900) { g.updatePets(1 / 60); k++; } out.played = dog.pl + '/' + dog.st + '/' + k + ' ballLeft ' + g.count(p1, 'pet_ball');
        // 晚上回窝睡
        S0.minutes = 22 * 60; for (let i = 0; i < 900; i++) g.updatePets(1 / 60); out.sleep = dog.st + ' at ' + Math.round(dog.x) + ',' + Math.round(dog.y);
        const m0 = dog.mood; G.Sim.endDay(S0, W, []); out.moodNight = m0 + '->' + dog.mood;
        // 中午：心情差 → 离家出走；喂零食哄回
        cat.mood = 20; S0.minutes = 11.9 * 60; g.petHour(12); out.away = !!cat.away;
        g.give(p1, 'pet_treat', 1, 0); p1.sel = p1.inv.findIndex(s => s && s.id === 'pet_treat'); for (let i = 0; i < 1200; i++) g.updatePets(1 / 60); out.catSt = cat.st;
        g.petAct(p1, cat.x, cat.y - 10, g.held(p1)); out.home2 = !cat.away + '/' + cat.st + '/' + cat.mood;
        // 中午：心情好 → 送礼
        dog.mood = 90; const d0 = W.drops.length; g.petHour(12); out.gift = W.drops.length - d0;
        // 地图
        const t0 = performance.now(); W._pm = null; G.World.minimap(W, true); out.mapMs = Math.round(performance.now() - t0);
        if (name === 'petview') {
          S0.minutes = 10 * 60; for (const q of S0.pets) { q.away = null; }
          dog.st = 'dance'; dog.stT = 99; dog.x = (dx - 1) * 32; dog.y = (dy + 3) * 32;
          cat.mood = 20; cat.st = 'lie'; cat.stT = 0; cat.x = (dx + 1) * 32 + 10; cat.y = (dy + 3) * 32 + 4; cat.wT = 99; cat.wx = cat.x; cat.wy = cat.y;
          p1.x = dx * 32 - 90; p1.y = (dy + 5) * 32 + 10; p2.x = dx * 32 + 120; p2.y = (dy + 5) * 32 + 10;
          bowl.food = 0; G.Game.balls = [{ id: 'pet_yarn', x: dx * 32 + 70, y: (dy + 4) * 32, z: 12, t: 1, ph: 'ground', bt: 2 }];
        }
      }
      if (name === 'mapview') { G.UI.openMap(); }
      if (name === 'shoplist') { const L = G.UI.shopList(); out.list = L.map(e => e.h ? '['+e.h+']' : e.id || ('up:'+e.up)).join(','); out.petItems = ['petbed','petbowl','pet_food','pet_treat','pet_ball','pet_yarn'].map(k => k + ':' + (G.ITEMS[k] ? G.UI.buyPrice(k) : 'MISSING')).join(','); G.UI.openMenu(p1, 'shop'); p1.menu.stab = 3; p1.menu.cur = 1; }
      if (name === 'assets') { out.n = Object.keys(G.Assets.imgs).length; out.total = G.Assets.LIST.length; out.hasCrop = !!G.Assets.imgs['crop_radish_3']; out.hasRadish = !!G.Assets.imgs['crop_radish_0']; out.sp = !!G.Art.crop('radish', 4, 'ready'); out.keys = Object.keys(G.Assets.imgs).filter(k => k.startsWith('crop')).slice(0, 4); }
      if (name === 'split') { p2.x = p1.x + 900; p2.y = p1.y + 300; }
      if (name === 'night') { S().minutes = 21.5 * 60; const W = g.W; G.World.addObj(W, 'place', 100, 70, 1, 1, { kind: 'lamp', day: 1 }); G.World.addObj(W, 'place', 108, 72, 1, 1, { kind: 'campfire', day: 1 }); }
      if (name === 'winter') { S().day = 90; S().weather = 'snow'; g.W.snow = 3; g.W.frozen = true; g.W.chunkVer++; }
      if (name === 'autumn') { S().day = 60; S().weather = 'windy'; g.W.chunkVer++; }
      if (name === 'rain') { S().day = 8; S().weather = 'rain'; }
      if (name === 'storm') { S().day = 40; S().weather = 'storm'; g.flash = 0.3; }
      if (name === 'fog') { S().day = 20; S().weather = 'fog'; }
      if (name === 'village') { S().minutes = 10 * 60; p1.x = 34 * 32; p1.y = 88 * 32; p2.x = 37 * 32; p2.y = 88 * 32; g.initNPCs(); }
      if (name === 'talk') { S().minutes = 14 * 60; g.initNPCs(); const ot = g.npcs.find(n => n.key === 'otter'); ot.hidden = false; ot.x = 40 * 32; ot.y = 88 * 32; p1.x = 40 * 32; p1.y = 89 * 32 + 8; p1.dir = 3; g.talk(p1, ot); const de = g.npcs.find(n => n.key === 'deer'); de.hidden = false; de.x = 38 * 32; de.y = 86 * 32; p2.x = 38 * 32; p2.y = 87 * 32 + 8; p2.dir = 3; g.talk(p2, de); }
      if (name === 'lake') { p1.x = 148 * 32; p1.y = 49 * 32; p2.x = 151 * 32; p2.y = 49 * 32; }
      if (name === 'beach') { p1.x = 120 * 32; p1.y = 126 * 32; p2.x = 123 * 32; p2.y = 126 * 32; }
      if (name === 'menu') { G.UI.openMenu(p1, 'inv'); G.UI.openMenu(p2, 'shop'); }
      if (name === 'sleep') { for (let d = 0; d < 30; d++) { G.Sim.endDay(S(), g.W, []); } out.day = S().day; out.season = g.season; out.money = S().money; out.temp = S().tMean; }
      if (name === 'chars') {
        G.Main.mode = 'chars';
      }
      if (name === 'sleepview') { out.st = G.S.players.map(p => (p.resting ? 'R' : '-') + (p.inHouse ? 'I' : '-') + p.ix + ',' + p.iy).join(' | '); out.img = !!G.Assets.imgs['o_sleep_rabbit'] + '/' + !!G.Assets.imgs['o_sleep_fox']; }
      if (name === 'hint') { steps(2); G.Render.frame(); G.UI.drawHUD(); const hh = G.UI.hot && G.UI.hot[0]; if (hh) { G.Input.mx = hh.hx + 2 * (hh.sz + hh.gap) + hh.sz / 2; G.Input.my = hh.hy + hh.sz / 2; } steps(3); out.hover = G.UI.hover[0]; out.sug1 = (G.Hints.suggest(p1) || {}).tool; out.sug2 = (G.Hints.suggest(p2) || {}).text; }
      else if (name !== 'build') steps(5); else { g.update(1 / 60); }
      const R = G.Render;
      if (name === 'title') { G.Main.mode = 'title'; G.Main.drawTitle(0.016); }
      else if (name === 'chars') {
        const ctx = R.ctx; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = G.PAL.paper; ctx.fillRect(0, 0, R.W, R.H);
        const A = G.Art, sc = 2.2;
        const d = (s, x, y) => ctx.drawImage(s.c, x - s.ax * sc, y - s.ay * sc, s.w * sc, s.h * sc);
        for (let dir = 0; dir < 4; dir++) for (let f = 0; f < 4; f++) { d(A.fox(dir, f, 'walk'), 120 + (dir * 4 + f) * 110, 260); d(A.rabbit(dir, f, 'walk'), 120 + (dir * 4 + f) * 110, 480); }
        for (let dir = 0; dir < 4; dir++) { d(A.fox(dir, 0, 'use'), 120 + dir * 110, 680); d(A.rabbit(dir, 0, 'use'), 600 + dir * 110, 680); }
        ['badger', 'deer', 'hedgehog', 'otter'].forEach((k, i) => d(A.npc(k, 0, 0), 1100 + i * 110, 700));
        d(A.dog(0, 0, false), 1100, 840); d(A.dog(2, 1, false), 1200, 840); d(A.cat(0, 0, false), 1320, 840); d(A.cat(2, 1, false), 1420, 840); d(A.chicken(2, 0), 1520, 840); d(A.crow(0, false), 1600, 840);
        const crops = Object.keys(G.CROPS);
        crops.forEach((c, i) => { d(A.crop(c, 4, 'ready'), 80 + i * 110, 1000); d(A.crop(c, 2, 'ok'), 80 + i * 110, 1120); d(A.crop(c, 3, 'dry'), 80 + i * 110, 1230); });
      } else { R.frame(); G.UI.drawHUD(); if (G.UI.mapOpen) G.UI.drawMapBig(); if (G.Codex.open) G.Codex.draw(); if (g.trans) G.UI.drawSleep(); }
      out.err = window.__err || null;
      out.cw = R.W; out.ch = R.H;
      let img = ''; try { img = ' IMG:' + R.cv.toDataURL('image/jpeg', 0.85) + ':IMGEND'; } catch (e) { img = ''; }
      document.getElementById('log').textContent = 'TESTOK ' + JSON.stringify(out) + img;
    } catch (e) {
      document.getElementById('log').textContent = 'TESTERR ' + e.stack;
    }
  }
};
G.Test.flow = async function () {
  const log = []; const L = s => log.push(s);
  G.Main.manual = true;
  const step = n => { for (let i = 0; i < n; i++) { try { G.Main.tick(1 / 60); } catch (e) { window.__err = (window.__err || '') + e.stack; } G.Input.endFrame(); G.Main.frames = (G.Main.frames || 0) + 1; } };
  const key = async (code, hold) => { dispatchEvent(new KeyboardEvent('keydown', { code })); step(Math.max(1, Math.round((hold || 30) / 16))); dispatchEvent(new KeyboardEvent('keyup', { code })); step(2); };
  const wait = ms => new Promise(r => { step(Math.round(ms / 16)); setTimeout(r, ms); });
  try {
    for (let i = 0; i < 40 && !G.Main.metas; i++) await wait(100);
    L('metas:' + !!G.Main.metas + ' db:' + !!G.Save.db + ' frames:' + G.Main.frames);
    await key('KeyF'); await wait(100); L('sub:' + (G.Main.sub && G.Main.sub.title));
    await key('KeyF'); await wait(400); L('mode:' + G.Main.mode + ' realism:' + (G.S && G.S.realism));
    await key('ArrowRight'); await wait(200); L('p2:' + G.S.players[1].active);
    const x0 = G.S.players[0].x, y0 = G.S.players[1].y;
    await key('KeyD', 600); await key('ArrowDown', 600); await wait(100);
    L('p1dx:' + Math.round(G.S.players[0].x - x0) + ' p2dy:' + Math.round(G.S.players[1].y - y0));
    await key('KeyR'); await wait(100); L('p1menu:' + (G.S.players[0].menu && G.S.players[0].menu.type));
    await key('KeyE'); await wait(100); L('tab:' + G.S.players[0].menu.tab);
    await key('KeyR'); await wait(100); L('closed:' + !G.S.players[0].menu);
    await key('Escape'); await wait(100); L('paused:' + G.Game.paused);
    for (let i = 0; i < 10; i++) await key('KeyS');
    await key('KeyF'); await wait(300); L('afterQuit mode:' + G.Main.mode); for (let i = 0; i < 80 && !G.Main.metas; i++) await wait(100);
    L('slot1:' + !!(G.Main.metas[0] && G.Main.metas[0].main));
    await key('KeyW'); await key('KeyW'); await key('KeyW'); await key('KeyW'); await key('KeyW'); await key('KeyW');
    await key('KeyF'); await wait(200); L('sub2:' + (G.Main.sub && G.Main.sub.items.map(i => i.label).join('|')));
    await key('KeyF'); await wait(500); L('reloaded mode:' + G.Main.mode + ' p2active:' + G.S.players[1].active);
  } catch (e) { L('ERR ' + e.stack); }
  document.getElementById('log').textContent = 'TESTOK ' + JSON.stringify(log) + ' err:' + (window.__err || '') + ' IMG:' + G.Render.cv.toDataURL('image/jpeg', 0.8) + ':IMGEND';
};
window.addEventListener('error', e => { const l = document.getElementById('log'); if (l) l.textContent += ' WINERR ' + e.message + ' @' + e.lineno; });
G.Main.boot();