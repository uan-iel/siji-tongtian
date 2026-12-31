'use strict';
// ===== 四季同田 · 角色（水彩原画精灵） =====
(function () {
  const A = G.Art, AS = () => G.Assets.imgs;
  // 以高度定世界尺寸的图片精灵；flip / filter 由 A.draw 处理
  A.sp = function (name, h, opt) {
    const im = AS()[name]; if (!im) return null;
    opt = opt || {};
    const k = h / im.height, w = im.width * k;
    return { c: im, w, h, ax: w * (opt.ax === undefined ? 0.5 : opt.ax), ay: h * (opt.ay === undefined ? 1 : opt.ay), flip: !!opt.flip, filter: opt.filter || null, rot: opt.rot || 0 };
  };
  A.spW = function (name, ww, opt) {
    const im = AS()[name]; if (!im) return null;
    opt = opt || {};
    const k = ww / im.width, h = im.height * k;
    return { c: im, w: ww, h, ax: ww * (opt.ax === undefined ? 0.5 : opt.ax), ay: h * (opt.ay === undefined ? 1 : opt.ay), flip: !!opt.flip, filter: opt.filter || null, rot: opt.rot || 0 };
  };

  // 角色：dir 0 下 1 左 2 右 3 上；frame 0..3
  A.fox = function (dir, frame, pose) {
    const row = dir === 0 ? 0 : dir === 3 ? 2 : 1;
    const col = pose === 'walk' ? (frame | 0) % 4 : (pose === 'use' ? 1 : 0);
    return A.sp('fox_' + row + '_' + col, 60, { flip: dir === 1 });
  };
  A.rabbit = function (dir, frame, pose) {
    const row = dir === 0 ? 0 : dir === 3 ? 2 : 1;
    let col = pose === 'walk' ? (frame | 0) % 4 : (pose === 'use' ? 1 : 0);
    if (row === 1 && col === 2) col = 0; // 兔子侧面序列第 3 帧是正面，跳过
    return A.sp('rab_' + row + '_' + col, 56, { flip: dir === 1 });
  };
  A.handPos = function (who, dir, pose) {
    const fox = who === 0;
    if (dir === 0) return [fox ? 13 : 11, fox ? (pose === 'use' ? -26 : -18) : (pose === 'use' ? -20 : -14)];
    if (dir === 3) return [fox ? 13 : 11, fox ? -22 : -16];
    const s = dir === 2 ? 1 : -1;
    return [s * (pose === 'use' ? 14 : 8), fox ? (pose === 'use' ? -34 : -20) : (pose === 'use' ? -26 : -13)];
  };

  // 宠物与家畜（单张原画；走动时上下轻晃）
  A.dog = function (dir, frame, sit) { return A.sp('o_dog', 27, { flip: dir === 1 }); };
  A.cat = function (dir, frame, sit) { return A.sp('o_cat', 24, { flip: dir === 1 }); };
  A.chicken = function (dir, frame) { return A.sp('o_chicken', 20, { flip: dir === 1 }); };
  A.crow = function (frame, fly) { return A.sp('o_crow', fly ? 16 : 15, { flip: fly }); };

  // 村民（单张原画，正面）
  const NPCH = { badger: 50, deer: 58, hedgehog: 42, otter: 48 };
  A.npc = function (kind, dir, frame) { return A.sp('o_' + kind, NPCH[kind] || 48, { flip: dir === 1 }); };

  // 头像：从角色正面图裁头部
  A.portrait = function (who) {
    const key = 'portrait_img_' + who;
    let s = A.cache.get(key);
    if (s) return s;
    const im = AS()[who === 0 ? 'fox_0_0' : 'rab_0_0'];
    const c = G.canvas(88, 88), ctx = c.getContext('2d');
    if (im) {
      ctx.beginPath(); ctx.arc(44, 44, 40, 0, 7); ctx.fillStyle = who === 0 ? '#F1D9BE' : '#D6E7E1'; ctx.fill(); ctx.clip();
      const srcW = im.width, srcH = im.height;
      // 头部占精灵上方：兔子含长耳取上半 62%，狐狸取 58%
      const frac = who === 0 ? 0.6 : 0.66;
      const sh = srcH * frac, sw = Math.min(srcW, sh * 1.25);
      const sx = (srcW - sw) / 2, sy = 0;
      const k = who === 0 ? 1.0 : 1.0;
      const dw = 84 * k, dh = dw * sh / sw;
      ctx.drawImage(im, sx, sy, sw, sh, 44 - dw / 2, who === 0 ? 10 : 2, dw, dh);
    }
    ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(44, 44, 40, 0, 7); ctx.stroke();
    s = { c, w: 44, h: 44, ax: 22, ay: 22 };
    A.cache.set(key, s);
    return s;
  };
})();
