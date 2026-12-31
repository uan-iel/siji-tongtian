'use strict';
// ===== 四季同田 · 数据表（数值都在这里调） =====
G.PAL = {
  paper: '#F3EBDD', paper2: '#EAE0CD', ink: '#4A3B2E', ink2: '#6B5A4A',
  ochre: '#C9A66B', sage: '#9DB08A', teal: '#6E9C98', indigo: '#3F5D8C', rust: '#C8642F',
  terra: '#C0705A', cream: '#F6F0E2', honey: '#D9A75A', soil: '#8F6E50', soilWet: '#71553E',
  p1: '#D9783E', p2: '#5FA39C', gold: '#D9A441', red: '#B8503E'
};
G.SEASONS = ['春', '夏', '秋', '冬'];
G.SEASON_EN = ['spring', 'summer', 'autumn', 'winter'];
G.DAYS_PER_SEASON = 28;
G.SUN = [[6, 18.5], [5, 19.5], [6, 18], [7, 17]];
G.WEATHERS = {
  sunny: { name: '晴', icon: 'sun' }, cloudy: { name: '多云', icon: 'cloud' }, rain: { name: '雨', icon: 'rain' },
  storm: { name: '雷暴', icon: 'storm' }, fog: { name: '雾', icon: 'fog' }, snow: { name: '雪', icon: 'snow' }, windy: { name: '大风', icon: 'wind' }
};
G.WEATHER_P = [
  { sunny: 40, cloudy: 25, rain: 25, storm: 0, fog: 5, snow: 0, windy: 5 },
  { sunny: 45, cloudy: 15, rain: 15, storm: 15, fog: 0, snow: 0, windy: 10 },
  { sunny: 45, cloudy: 25, rain: 15, storm: 0, fog: 10, snow: 0, windy: 5 },
  { sunny: 30, cloudy: 25, rain: 5, storm: 0, fog: 10, snow: 25, windy: 5 }
];
// 年度气温曲线：日均气温（°C），d = 一年中的第几天（1..112）
G.climateMean = d => 13 + 12 * Math.sin(2 * Math.PI * (d - 14) / 112);

G.REALISM = {
  easy: { name: '轻松', dryDays: 99, warmth: false, saturation: false, frostWarn: true },
  standard: { name: '标准', dryDays: 3, warmth: true, saturation: true, frostWarn: false },
  hard: { name: '硬核', dryDays: 2, warmth: true, saturation: true, frostWarn: false }
};

// 作物：base 基础温度 / ref 适温 / tmax 高温胁迫 / days 适温下天数 / frost: none 不耐霜 light 耐轻霜(-4) hardy 耐霜
G.CROPS = {
  radish: { name: '小萝卜', base: 1, ref: 7, tmax: 24, days: 4, frost: 'light', fam: '十字花科', seasons: [0, 2], seed: 15, item: 'radish', yield: [1, 1], form: 'root', c: '#D9667A', leaf: '#8FAE74', bolt: true },
  spinach: { name: '菠菜', base: 0, ref: 8, tmax: 24, days: 6, frost: 'hardy', fam: '苋科', seasons: [0, 2, 3], seed: 15, item: 'spinach', yield: [1, 1], form: 'leafy', c: '#6F9A5E', leaf: '#6F9A5E' },
  carrot: { name: '胡萝卜', base: 3, ref: 12, tmax: 28, days: 7, frost: 'light', fam: '伞形科', seasons: [0, 2], seed: 20, item: 'carrot', yield: [1, 1], form: 'root', c: '#D97A3A', leaf: '#8FAE74', frostSweet: true },
  lettuce: { name: '生菜', base: 3, ref: 12, tmax: 26, days: 5, frost: 'light', fam: '菊科', seasons: [0, 2], seed: 20, item: 'lettuce', yield: [1, 1], form: 'leafy', c: '#A9C47E', leaf: '#A9C47E', bolt: true },
  potato: { name: '土豆', base: 5, ref: 15, tmax: 30, days: 9, frost: 'none', fam: '茄科', seasons: [0], seed: 35, item: 'potato', yield: [2, 4], form: 'bush', c: '#C9A66B', leaf: '#7FA06A' },
  strawberry: { name: '草莓', base: 5, ref: 15, tmax: 30, days: 8, frost: 'light', fam: '蔷薇科', seasons: [0], seed: 90, item: 'strawberry', yield: [1, 2], form: 'berry', c: '#C9474A', leaf: '#7FA06A', regrow: 4, pollinate: true },
  tomato: { name: '番茄', base: 10, ref: 22, tmax: 34, days: 10, frost: 'none', fam: '茄科', seasons: [1], seed: 45, item: 'tomato', yield: [2, 3], form: 'vine', c: '#C94A3A', leaf: '#6F9A5E', regrow: 3 },
  corn: { name: '玉米', base: 10, ref: 23, tmax: 36, days: 12, frost: 'none', fam: '禾本科', seasons: [1], seed: 50, item: 'corn', yield: [1, 2], form: 'tall', c: '#E2B84E', leaf: '#8FAE74', windPollinate: true },
  soybean: { name: '大豆', base: 10, ref: 21, tmax: 34, days: 8, frost: 'none', fam: '豆科', seasons: [1], seed: 25, item: 'soybean', yield: [2, 3], form: 'bush', c: '#B9C27A', leaf: '#8FAE74', fixN: true },
  pumpkin: { name: '南瓜', base: 10, ref: 22, tmax: 35, days: 13, frost: 'none', fam: '葫芦科', seasons: [1, 2], seed: 70, item: 'pumpkin', yield: [1, 1], form: 'gourd', c: '#D98A3A', leaf: '#7FA06A', pollinate: true },
  sunflower: { name: '向日葵', base: 8, ref: 20, tmax: 36, days: 9, frost: 'none', fam: '菊科', seasons: [1], seed: 30, item: 'sunflower', yield: [1, 1], form: 'flower', c: '#E8B640', leaf: '#7FA06A', attract: true },
  cabbage: { name: '白菜', base: 4, ref: 14, tmax: 26, days: 8, frost: 'light', fam: '十字花科', seasons: [2], seed: 30, item: 'cabbage', yield: [1, 1], form: 'head', c: '#C9D99A', leaf: '#A9C47E', frostSweet: true },
  wheat: { name: '冬小麦', base: 0, ref: 10, tmax: 30, days: 8, frost: 'hardy', fam: '禾本科', seasons: [2], seed: 15, item: 'wheat', yield: [2, 2], form: 'grain', c: '#D9B866', leaf: '#8FAE74', vern: 8 },
  garlic: { name: '大蒜', base: 0, ref: 10, tmax: 30, days: 7, frost: 'hardy', fam: '葱科', seasons: [2], seed: 25, item: 'garlic', yield: [1, 1], form: 'allium', c: '#EDE3CF', leaf: '#8FAE74', vern: 8 }
};
G.CROP_STAGE = [0, 0.12, 0.4, 0.75, 1];

// 果树
G.FRUIT_TREES = {
  apple: { name: '苹果树', fruit: 'apple', season: 2, grow: 28 },
  persimmon: { name: '柿子树', fruit: 'persimmon', season: 2, grow: 28 },
  peach: { name: '桃树', fruit: 'peach', season: 1, grow: 28 }
};

// 物品。cat: tool seed crop forage fish material place food animal artisan
G.ITEMS = {
  hoe: { name: '锄头', cat: 'tool', icon: 'hoe', desc: '开垦土地；锄回空地。' },
  can: { name: '水壶', cat: 'tool', icon: 'can', desc: '浇水。对着水面使用可以装满。' },
  axe: { name: '斧头', cat: 'tool', icon: 'axe', desc: '砍树、劈树桩。' },
  pick: { name: '镐', cat: 'tool', icon: 'pick', desc: '敲石头；收回摆放的物件；把耕地恢复成草地。' },
  scythe: { name: '镰刀', cat: 'tool', icon: 'scythe', desc: '割杂草、割干草、收割成熟作物。' },
  rod: { name: '鱼竿', cat: 'tool', icon: 'rod', desc: '按住蓄力，松开抛竿。' },

  wood: { name: '木材', cat: 'material', price: 2, icon: 'wood' },
  stone: { name: '石头', cat: 'material', price: 2, icon: 'stone' },
  fiber: { name: '纤维', cat: 'material', price: 1, icon: 'fiber' },
  hay: { name: '干草', cat: 'material', price: 10, icon: 'hay', desc: '鸡的冬季饲料。拿着它对鸡舍按互动键。' },
  compost: { name: '堆肥', cat: 'material', price: 10, icon: 'compost', desc: '对耕地使用，肥力 +20。' },
  bait: { name: '蚯蚓', cat: 'material', price: 3, icon: 'bait', desc: '带在身上时咬钩更快（自动消耗）。' },
  acorn: { name: '橡果', cat: 'place', price: 5, icon: 'acorn', place: 'sapling_oak', desc: '种在空地上，会长成橡树。' },
  pinecone: { name: '松果', cat: 'place', price: 5, icon: 'pinecone', place: 'sapling_pine', desc: '种在空地上，会长成松树。' },

  egg: { name: '鸡蛋', cat: 'animal', price: 50, icon: 'egg', energy: 20 },
  honey: { name: '蜂蜜', cat: 'animal', price: 120, icon: 'honey', energy: 30 },
  milk: { name: '牛奶', cat: 'animal', price: 150, icon: 'milk', energy: 40 },
  wool: { name: '羊毛', cat: 'animal', price: 180, icon: 'wool' },
  cheese: { name: '奶酪', cat: 'artisan', price: 380, icon: 'cheese', energy: 60 },
  cow: { name: '奶牛', cat: 'place', price: 0, icon: 'cow', desc: '对畜棚按互动键放进去。养大后每天产奶。' },
  sheep: { name: '绵羊', cat: 'place', price: 0, icon: 'sheep', desc: '对畜棚按互动键放进去。每 7 天长出一份羊毛。' },
  barn_bp: { name: '畜棚（蓝图）', cat: 'place', price: 0, icon: 'barn', place: 'barn', desc: '放下后是工地，按互动键敲打建造。两人一起敲快得多。' },
  jam: { name: '果酱', cat: 'artisan', price: 170, icon: 'jam', energy: 30 },
  pickle: { name: '腌菜', cat: 'artisan', price: 130, icon: 'pickle', energy: 25 },

  wildonion: { name: '野葱', cat: 'forage', price: 30, icon: 'wildonion', energy: 8 },
  dandelion: { name: '蒲公英', cat: 'forage', price: 25, icon: 'dandelion', energy: 6 },
  raspberry: { name: '树莓', cat: 'forage', price: 20, icon: 'raspberry', energy: 8, fruit: true },
  mushroom: { name: '蘑菇', cat: 'forage', price: 45, icon: 'mushroom', energy: 15 },
  chestnut: { name: '栗子', cat: 'forage', price: 40, icon: 'chestnut', energy: 12 },
  grape: { name: '野葡萄', cat: 'forage', price: 50, icon: 'grape', energy: 10, fruit: true },
  winterroot: { name: '冬笋', cat: 'forage', price: 60, icon: 'winterroot', energy: 12 },
  shell: { name: '贝壳', cat: 'forage', price: 20, icon: 'shell' },
  clam: { name: '蛤蜊', cat: 'forage', price: 50, icon: 'clam', energy: 12 },

  apple: { name: '苹果', cat: 'crop', price: 70, icon: 'apple', energy: 15, fruit: true },
  persimmon: { name: '柿子', cat: 'crop', price: 80, icon: 'persimmon', energy: 15, fruit: true },
  peach: { name: '桃子', cat: 'crop', price: 90, icon: 'peach', energy: 15, fruit: true },
  sap_apple: { name: '苹果树苗', cat: 'place', price: 60, icon: 'sapling', place: 'fruit_apple' },
  sap_persimmon: { name: '柿子树苗', cat: 'place', price: 60, icon: 'sapling', place: 'fruit_persimmon' },
  sap_peach: { name: '桃树苗', cat: 'place', price: 60, icon: 'sapling', place: 'fruit_peach' },

  grilled_fish: { name: '烤鱼', cat: 'food', price: 60, icon: 'grilled_fish', energy: 55 },
  salad: { name: '蔬菜沙拉', cat: 'food', price: 110, icon: 'salad', energy: 65 },
  tomato_soup: { name: '番茄浓汤', cat: 'food', price: 120, icon: 'tomato_soup', energy: 70 },
  corn_soup: { name: '玉米浓汤', cat: 'food', price: 170, icon: 'corn_soup', energy: 95 },
  baked_potato: { name: '奶酪焗土豆', cat: 'food', price: 230, icon: 'baked_potato', energy: 115 },
  fried_egg: { name: '煎蛋', cat: 'food', price: 70, icon: 'fried_egg', energy: 45 },
  omelet: { name: '蛋饼', cat: 'food', price: 190, icon: 'omelet', energy: 100 },
  fish_soup: { name: '鲜鱼汤', cat: 'food', price: 160, icon: 'fish_soup', energy: 90 },
  pancakes: { name: '蜂蜜松饼', cat: 'food', price: 260, icon: 'pancakes', energy: 125 },
  pumpkin_pie: { name: '南瓜派', cat: 'food', price: 320, icon: 'pumpkin_pie', energy: 145 },
  berry_shake: { name: '草莓奶昔', cat: 'food', price: 150, icon: 'berry_shake', energy: 70 },
  veggie_stew: { name: '田园炖菜', cat: 'food', price: 230, icon: 'veggie_stew', energy: 115 },
  hotpot: { name: '双人火锅', cat: 'food', price: 300, icon: 'hotpot', energy: 135, desc: '两人都在屋里时一起做，一人一份。' },
  roast_veg: { name: '烤蔬菜', cat: 'food', price: 50, icon: 'roast_veg', energy: 45 },
  stew: { name: '双人炖锅', cat: 'food', price: 120, icon: 'stew', energy: 90, desc: '两人在同一堆篝火边一起下锅才做得出来。' },
  trash: { name: '枯枝', cat: 'material', price: 0, icon: 'trash' },
  boot: { name: '旧靴子', cat: 'material', price: 1, icon: 'boot' },
  chick: { name: '小鸡', cat: 'place', price: 0, icon: 'chick', desc: '对鸡舍按互动键放进去。' },

  fence: { name: '栅栏', cat: 'place', price: 1, icon: 'fence', place: 'fence' },
  gate: { name: '栅栏门', cat: 'place', price: 2, icon: 'gate', place: 'gate' },
  woodpath: { name: '木板路', cat: 'place', price: 1, icon: 'woodpath', place: 'woodpath' },
  stonepath: { name: '石板路', cat: 'place', price: 1, icon: 'stonepath', place: 'stonepath' },
  bridge: { name: '小桥板', cat: 'place', price: 2, icon: 'bridge', place: 'bridge', desc: '铺在水面上，可以走过去。' },
  channel: { name: '水渠', cat: 'place', price: 1, icon: 'channel', place: 'channel', desc: '连着河、湖或水井时才有水；有水的渠每天早上浇湿两侧的耕地。' },
  chest: { name: '箱子', cat: 'place', price: 10, icon: 'chest', place: 'chest' },
  scarecrow: { name: '稻草人', cat: 'place', price: 10, icon: 'scarecrow', place: 'scarecrow', desc: '半径 6 格内乌鸦不敢落。放久了乌鸦会习惯，记得挪一挪。' },
  campfire: { name: '篝火', cat: 'place', price: 10, icon: 'campfire', place: 'campfire', desc: '取暖、烤东西。两人一起下锅做炖菜。' },
  lamp: { name: '路灯', cat: 'place', price: 10, icon: 'lamp', place: 'lamp', desc: '夜里照明。放在鸡舍旁，冬天鸡也能下蛋。' },
  beehive: { name: '蜂箱', cat: 'place', price: 20, icon: 'beehive', place: 'beehive', desc: '每 4 天产蜂蜜（冬季不产）；为附近作物授粉。' },
  jar: { name: '酱缸', cat: 'place', price: 20, icon: 'jar', place: 'jar', desc: '放入水果做果酱、蔬菜做腌菜（2 天）；倒进牛奶做奶酪（3 天）。' },
  coop_bp: { name: '鸡舍（蓝图）', cat: 'place', price: 0, icon: 'coop', place: 'coop', desc: '放下后是工地，按互动键敲打建造。两人一起敲快得多。' },
  well_bp: { name: '水井（蓝图）', cat: 'place', price: 0, icon: 'well', place: 'well', desc: '放下后是工地。建好后可以打水，也能给水渠供水。' }
};
// 作物产物与种子
for (const k in G.CROPS) {
  const c = G.CROPS[k];
  const sell = { radish: 35, spinach: 45, carrot: 60, lettuce: 45, potato: 50, strawberry: 80, tomato: 55, corn: 130, soybean: 40, pumpkin: 280, sunflower: 100, cabbage: 90, wheat: 45, garlic: 110 }[k];
  G.ITEMS[k] = G.ITEMS[k] || { name: c.name, cat: 'crop', price: sell, icon: 'crop_' + k, energy: Math.round(sell / 4) + 5, veg: true };
  G.ITEMS['seed_' + k] = { name: c.name + '种子', cat: 'seed', price: Math.round(c.seed / 2), buy: c.seed, icon: 'seed', crop: k, tint: c.c };
}
G.ITEMS.strawberry.fruit = true; G.ITEMS.strawberry.veg = false;

G.FISH = {
  crucian: { name: '鲫鱼', w: ['river', 'lake', 'pond'], s: [0, 1, 2, 3], h: [6, 19], diff: 2, size: [10, 25], price: 30, c: '#9C9A86' },
  carp: { name: '鲤鱼', w: ['river', 'lake'], s: [0, 1], h: [5, 10, 17, 21], diff: 5, size: [30, 70], price: 75, c: '#C9934E' },
  catfish: { name: '鲶鱼', w: ['river'], s: [1, 2], h: [19, 26], diff: 7, size: [40, 90], price: 110, c: '#6B6A5C', rain: true },
  mandarin: { name: '鳜鱼', w: ['river'], s: [1, 2], h: [16, 20], diff: 7, size: [25, 50], price: 130, c: '#A69254' },
  trout: { name: '虹鳟', w: ['stream'], s: [0, 2, 3], h: [6, 18], diff: 6, size: [25, 50], price: 100, c: '#B8857A', cold: 18 },
  grass: { name: '草鱼', w: ['lake'], s: [1, 2], h: [6, 19], diff: 4, size: [40, 90], price: 70, c: '#8A9A6E' },
  smelt: { name: '西太公鱼', w: ['ice'], s: [3], h: [7, 17], diff: 2, size: [8, 15], price: 45, c: '#C3CCC8' },
  loach: { name: '泥鳅', w: ['pond', 'river'], s: [0, 1, 2], h: [6, 26], diff: 3, size: [8, 18], price: 25, c: '#8A7A5C' },
  seabass: { name: '鲈鱼', w: ['sea'], s: [0, 1, 2, 3], h: [6, 20], diff: 6, size: [30, 70], price: 90, c: '#9AA3A0' },
  croaker: { name: '黄鱼', w: ['sea'], s: [0, 1], h: [6, 18], diff: 4, size: [20, 40], price: 80, c: '#D9B866' },
  hairtail: { name: '带鱼', w: ['sea'], s: [2, 3], h: [18, 26], diff: 8, size: [60, 120], price: 140, c: '#C8CFD1' },
  flounder: { name: '比目鱼', w: ['sea'], s: [0, 1, 2, 3], h: [6, 26], diff: 6, size: [25, 50], price: 95, c: '#A6957A' },
  legend: { name: '老青鲤', w: ['lake'], s: [2], h: [20, 26], diff: 8.6, size: [120, 160], price: 1500, c: '#5E8A86', legend: true, moon: true }
};
for (const k in G.FISH) G.ITEMS['fish_' + k] = { name: G.FISH[k].name, cat: 'fish', price: G.FISH[k].price, icon: 'fish', tint: G.FISH[k].c, energy: 20, fish: k };

// 配方：制作菜单
G.RECIPES = [
  { out: 'fence', n: 4, need: { wood: 2 } },
  { out: 'gate', n: 1, need: { wood: 4 } },
  { out: 'woodpath', n: 5, need: { wood: 2 } },
  { out: 'stonepath', n: 5, need: { stone: 2 } },
  { out: 'bridge', n: 1, need: { wood: 6 } },
  { out: 'channel', n: 4, need: { stone: 2 } },
  { out: 'chest', n: 1, need: { wood: 25 } },
  { out: 'scarecrow', n: 1, need: { wood: 6, fiber: 8 } },
  { out: 'campfire', n: 1, need: { wood: 8, stone: 6 } },
  { out: 'lamp', n: 1, need: { wood: 6, stone: 4 } },
  { out: 'compost', n: 2, need: { fiber: 8 } },
  { out: 'bait', n: 5, need: { fiber: 4 } },
  { out: 'jar', n: 1, need: { stone: 10, wood: 4 } },
  { out: 'beehive', n: 1, need: { wood: 20, fiber: 6 } },
  { out: 'well_bp', n: 1, need: { stone: 40, wood: 10 } },
  { out: 'coop_bp', n: 1, need: { wood: 60, stone: 30 } },
  { out: 'barn_bp', n: 1, need: { wood: 80, stone: 40 } }
];
// 选育种子的动态物品（每种作物一份）
for (const k in G.CROPS) G.ITEMS['vseed_' + k] = { name: '选育' + G.CROPS[k].name + '种子', cat: 'seed', price: 20, icon: 'seed', crop: k, bred: true, tint: G.CROPS[k].c };
G.TRAIT_NAME = { yield: '产量', speed: '生长', hardy: '耐霜' };

// 摆放物：w/h 占地，block 是否挡路，flat 是否贴地
G.PLACE = {
  fence: { w: 1, h: 1, block: true }, gate: { w: 1, h: 1, block: false },
  woodpath: { w: 1, h: 1, flat: true }, stonepath: { w: 1, h: 1, flat: true },
  bridge: { w: 1, h: 1, flat: true, water: true }, channel: { w: 1, h: 1, flat: true },
  chest: { w: 1, h: 1, block: true }, scarecrow: { w: 1, h: 1, block: true }, campfire: { w: 1, h: 1, block: true },
  lamp: { w: 1, h: 1, block: true }, beehive: { w: 1, h: 1, block: true }, jar: { w: 1, h: 1, block: true },
  sapling_oak: { w: 1, h: 1, block: false, tree: 'oak' }, sapling_pine: { w: 1, h: 1, block: false, tree: 'pine' },
  fruit_apple: { w: 1, h: 1, block: false, fruit: 'apple' }, fruit_persimmon: { w: 1, h: 1, block: false, fruit: 'persimmon' }, fruit_peach: { w: 1, h: 1, block: false, fruit: 'peach' },
  coop: { w: 4, h: 3, block: true, site: 40 }, well: { w: 2, h: 2, block: true, site: 24 }, barn: { w: 5, h: 4, block: true, site: 60 }
};

G.SHOP = {
  0: ['seed_radish', 'seed_spinach', 'seed_carrot', 'seed_lettuce', 'seed_potato', 'seed_strawberry'],
  1: ['seed_tomato', 'seed_corn', 'seed_soybean', 'seed_pumpkin', 'seed_sunflower'],
  2: ['seed_radish', 'seed_spinach', 'seed_carrot', 'seed_cabbage', 'seed_wheat', 'seed_garlic', 'seed_pumpkin'],
  3: ['seed_spinach'],
  all: ['hay', 'compost', 'bait', 'chick', 'cow', 'sheep', 'sap_apple', 'sap_persimmon', 'sap_peach']
};
G.SHOP_PRICE = { hay: 20, compost: 15, bait: 5, chick: 300, cow: 800, sheep: 600, sap_apple: 250, sap_persimmon: 250, sap_peach: 250 };

G.FORAGE = {
  0: { forest: ['wildonion', 'dandelion', 'mushroom'], grass: ['dandelion', 'wildonion'] },
  1: { forest: ['raspberry', 'mushroom'], grass: ['raspberry'] },
  2: { forest: ['mushroom', 'chestnut', 'grape'], grass: ['grape', 'chestnut'] },
  3: { forest: ['winterroot', 'pinecone'], grass: ['winterroot'] }
};

// 两人键位
G.KEYS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', use: 'KeyF', act: 'KeyG', prev: 'KeyQ', next: 'KeyE', menu: 'KeyR', throw: 'KeyC', undo: 'KeyX' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', run: 'ShiftRight', use: 'Period', act: 'Slash', prev: 'Semicolon', next: 'Quote', menu: 'Enter', throw: 'Comma', undo: 'Backspace' }
];
G.KEYNAME = { KeyW: 'W', KeyS: 'S', KeyA: 'A', KeyD: 'D', ShiftLeft: '左Shift', KeyF: 'F', KeyG: 'G', KeyQ: 'Q', KeyE: 'E', KeyR: 'R', KeyC: 'C', KeyX: 'X',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftRight: '右Shift', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", Enter: 'Enter', Comma: ',', Backspace: '退格' };

G.NPCS = {
  badger: { name: '獾婆婆', kind: 'badger', role: '杂货铺老板', fn: '开杂货铺：按互动键进店，买当季种子、干草、蚯蚓、小鸡和树苗。' },
  deer: { name: '鹿先生', kind: 'deer', role: '农技员', fn: '告诉你作物按什么规则生长：温度、霜冻、春化、授粉、连作。' },
  otter: { name: '水獭阿渡', kind: 'otter', role: '渔夫', fn: '告诉你今天这个季节、这个时段，河湖池塘里能钓到什么鱼。' },
  hedgehog: { name: '刺猬小米', kind: 'hedgehog', role: '公告员', fn: '告诉你今天的委托、明天的天气预报和潮汐。' }
};
// 节日（按季节第几天）
G.FESTIVALS = [
  { season: 0, dom: 13, name: '播种节', kind: 'plant', base: 150 },
  { season: 1, dom: 14, name: '萤火夜', kind: 'firefly', base: 120 },
  { season: 2, dom: 16, name: '丰收评比', kind: 'harvest', base: 100 },
  { season: 3, dom: 10, name: '冰钓祭', kind: 'icefish', base: 100 },
  { season: 3, dom: 28, name: '年灯', kind: 'lantern', base: 300 }
];
G.FEST = {}; for (const f of G.FESTIVALS) G.FEST[f.season * 28 + f.dom] = f;

// 工具升级（杂货铺里花钱升级，每人各自记录等级）
G.TOOL_UP = {
  axe: { name: '斧头', max: 3, costs: [300, 700, 1400], desc: lv => '砍树、挖树桩伤害 ' + (1 + lv) + '（原 1）' },
  pick: { name: '镐', max: 3, costs: [300, 700, 1400], desc: lv => '敲石头、敲大石头伤害 ' + (1 + lv) + '（原 1）' },
  can: { name: '水壶', max: 3, costs: [250, 600, 1200], desc: lv => '容量 ' + (40 + 20 * lv) + ' 格水（原 40）' },
  hoe: { name: '锄头', max: 3, costs: [250, 600, 1200], desc: lv => '开垦后的地肥力 +' + (5 * lv) },
  scythe: { name: '镰刀', max: 3, costs: [250, 600, 1200], desc: lv => '割草多得材料的概率 +' + (15 * lv) + '%' },
  rod: { name: '鱼竿', max: 3, costs: [350, 800, 1600], desc: lv => '钓鱼安全区更宽、收线更快（+' + (lv * 10) + '%）' }
};
G.TOOL_ORDER = ['axe', 'pick', 'can', 'hoe', 'scythe', 'rod'];

// 地图上的传送地点（点击后两人一起过去）
G.TELEPORTS = [
  { name: '小屋门口', tx: 106, ty: 68 },
  { name: '溪谷村·广场', tx: 34, ty: 86 },
  { name: '湖边', tx: 148, ty: 49 },
  { name: '湖心岛', tx: 156, ty: 35 },
  { name: '山地石场', tx: 24, ty: 18 },
  { name: '海滩', tx: 120, ty: 128 },
  { name: '东边树林', tx: 172, ty: 80 }
];

G.AGRO_TIPS = [
  '作物按气温长：日均气温高过它的基础温度才会长，冷天慢是正常的。',
  '种子说明里会写「按当前气候约几天成熟」，那是按往后每天的气温估的。',
  '夜里低于 0°C 会下霜，不耐霜的作物会冻伤枯死；冬小麦、大蒜、菠菜不怕霜。',
  '冬小麦和大蒜要经过一段低温（春化）才会抽穗、分瓣，秋播、来年开春收。',
  '玉米靠风授粉，至少 4 株挨着种才结得满。南瓜和草莓旁边有蜂箱或向日葵，品质更好。',
  '同一块地连续种同一科的作物会生病，长得差；换一科种就恢复。大豆收获后反而给地里补肥。',
  '胡萝卜和白菜经霜后会变甜，品质升一档。生菜太热会抽薹变苦。',
  '地太干（水分低于 20）会萎蔫，连着几天没水就枯死；下雨天会自动浇透。',
  '水渠连上河、湖或水井，每天早上会自动浇湿两侧的耕地。',
  '霜冻前一天夜里，看一眼明天的气温和今晚的天气，就能提前收了。'
];