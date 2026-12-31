'use strict';
// ===== 四季同田 · 水彩素材加载（assets/ 目录，由 tools/ 下的切图脚本从水彩原画切出） =====
G.Assets = {
  imgs: {}, ready: false,
  LIST: (function () {
    const L = [], add = (k, p) => L.push([k, p]);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { add('fox_' + r + '_' + c, 'assets/chars/fox_' + r + '_' + c + '.png'); add('rab_' + r + '_' + c, 'assets/chars/rab_' + r + '_' + c + '.png'); }
    for (const k in G.CROPS) for (let s = 0; s < 4; s++) add('crop_' + k + '_' + s, 'assets/crops/' + k + '_' + s + '.png');
    for (const n of ['house', 'shop', 'coop', 'well', 'oak', 'pine', 'apple', 'peach', 'persimmon', 'rock', 'boulder', 'stump', 'log', 'bush', 'weeds', 'dog', 'cat', 'chicken', 'crow', 'badger', 'deer', 'hedgehog', 'otter', 'fish_legend', 'twig', 'boot', 'chick', 'sapling', 'board', 'bin', 'snowoak', 'snowpine', 'plaintree', 'reeds', 'lily', 'shorestones', 'watergrass', 'tuft', 'wildflowers', 'clover', 'fern', 'soil_tile', 'grass_tile', 'stall', 'barn', 'cow1', 'cow2', 'sheep1', 'sheep2', 'sleep_fox', 'sleep_rabbit']) add('o_' + n, 'assets/obj/' + n + '.png');
    for (const n of ['fence', 'gate', 'chest', 'scarecrow', 'campfire', 'lamp', 'beehive', 'jar', 'woodpath', 'stonepath', 'bridge', 'channel']) add('p_' + n, 'assets/place/' + n + '.png');
    for (const n of ['hoe', 'can', 'axe', 'pick', 'scythe', 'rod', 'wood', 'stone', 'fiber', 'hay', 'compost', 'bait', 'acorn', 'pinecone', 'egg', 'honey', 'jam', 'pickle', 'grilled_fish', 'roast_veg', 'stew', 'seed', 'crucian', 'carp', 'catfish', 'mandarin', 'trout', 'grass', 'smelt', 'loach', 'seabass', 'croaker', 'hairtail', 'flounder', 'wildonion', 'dandelion', 'raspberry', 'mushroom', 'chestnut', 'grape', 'winterroot', 'shell', 'clam', 'fruit_apple', 'fruit_persimmon', 'fruit_peach', 'milk', 'wool', 'cheese', 'cheesewheel', 'salad', 'tomato_soup', 'corn_soup', 'baked_potato', 'fried_egg', 'omelet', 'fish_soup', 'pancakes', 'pumpkin_pie', 'berry_shake', 'veggie_stew', 'hotpot']) add('i_' + n, 'assets/icons/' + n + '.png');
    add('o_interior', 'assets/obj/interior.jpg');
    return L;
  })(),
  load(cb) {
    let left = this.LIST.length, failed = [];
    if (!left) { this.ready = true; cb(0); return; }
    for (const [k, p] of this.LIST) {
      const im = new Image();
      im.onload = () => { this.imgs[k] = im; if (--left === 0) { this.ready = true; cb(failed.length); } };
      im.onerror = () => { failed.push(p); if (--left === 0) { this.ready = true; cb(failed.length); } };
      im.src = p;
    }
  }
};