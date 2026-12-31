'use strict';
// ===== 四季同田 · 作物与物品图标（水彩原画） =====
(function () {
  const A = G.Art, AS = () => G.Assets.imgs;
  const STAGE_COL = [0, 1, 2, 2, 3]; // 游戏 5 个阶段 → 4 张原画
  A.crop = function (type, stage, state) {
    const name = 'crop_' + type + '_' + STAGE_COL[G.clamp(stage | 0, 0, 4)];
    let filter = null;
    if (state === 'dry') filter = 'saturate(0.55) sepia(0.35) brightness(1.02)';
    if (state === 'dead') filter = 'grayscale(0.85) brightness(0.82)';
    return A.sp(name, 42, { filter });
  };
  // 物品 → 素材名
  A.iconKey = function (id) {
    const it = G.ITEMS[id];
    if (!it) return null;
    if (it.cat === 'seed') return 'crop_' + it.crop + '_3';
    if (it.cat === 'crop' && G.CROPS[id]) return 'crop_' + id + '_3';
    if (it.cat === 'fish') return it.fish === 'legend' ? 'o_fish_legend' : 'i_' + it.fish;
    if (['hoe', 'can', 'axe', 'pick', 'scythe', 'rod'].includes(id)) return 'i_' + id;
    if (['wood', 'stone', 'fiber', 'hay', 'compost', 'bait', 'acorn', 'pinecone', 'egg', 'honey', 'jam', 'pickle', 'grilled_fish', 'roast_veg', 'stew', 'milk', 'wool', 'cheese', 'salad', 'tomato_soup', 'corn_soup', 'baked_potato', 'fried_egg', 'omelet', 'fish_soup', 'pancakes', 'pumpkin_pie', 'berry_shake', 'veggie_stew', 'hotpot'].includes(id)) return 'i_' + id;
    if (['wildonion', 'dandelion', 'raspberry', 'mushroom', 'chestnut', 'grape', 'winterroot', 'shell', 'clam'].includes(id)) return 'i_' + id;
    if (['apple', 'persimmon', 'peach'].includes(id)) return 'i_fruit_' + id;
    if (id === 'trash') return 'o_twig';
    if (id === 'boot') return 'o_boot';
    if (id === 'chick') return 'o_chick';
    if (id === 'sap_apple' || id === 'sap_persimmon' || id === 'sap_peach') return 'o_sapling';
    if (id === 'well_bp') return 'o_well';
    if (id === 'coop_bp') return 'o_coop';
    if (id === 'barn_bp') return 'o_barn';
    if (id === 'cow') return 'o_cow1';
    if (id === 'sheep') return 'o_sheep1';
    if (G.PLACE[id]) return 'p_' + id;
    return null;
  };
  A.icon = function (id) {
    const key = 'ic_' + id;
    let s = A.cache.get(key);
    if (s) return s;
    const name = A.iconKey(id), im = name ? AS()[name] : null;
    if (!im) { s = { c: G.canvas(4, 4), w: 4, h: 4, ax: 2, ay: 2 }; A.cache.set(key, s); return s; }
    const w = 22, h = 22 * im.height / im.width;
    s = { c: im, w, h, ax: w / 2, ay: h / 2 };
    A.cache.set(key, s);
    return s;
  };
})();