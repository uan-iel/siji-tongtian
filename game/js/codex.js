'use strict';
// ===== 四季同田 · 图鉴册：说明每样东西，探索到就点亮并奖励金币 =====
G.Codex = {
  CATS: ['新手指南', '作物', '鱼类', '采集', '自然', '动物', '建筑摆放', '工具', '料理产物', '村民', '地点', '天气四季'],
  REWARD: { '新手指南': 0, '作物': 30, '鱼类': 50, '采集': 20, '自然': 10, '动物': 60, '建筑摆放': 40, '工具': 10, '料理产物': 30, '村民': 40, '地点': 50, '天气四季': 15 },
  list: [], byId: {}, open: false, cat: 0, sel: 0, scroll: 0, queue: [], tickT: 0,
  add(cat, id, name, look, lines, hint, reward) {
    const e = Object.assign({ cat, id, name, lines, hint: hint || '继续探索就能点亮。', reward: reward === undefined ? this.REWARD[cat] : reward }, look);
    this.list.push(e); this.byId[id] = e; return e;
  },
  build() {
    if (this.list.length) return;
    const S = G.SEASONS, A = this;
    const recipe = out => { const r = G.RECIPES.find(x => x.out === out); return r ? '制作：' + Object.keys(r.need).map(k => G.ITEMS[k].name + '×' + r.need[k]).join(' + ') + (r.n > 1 ? '，一次得 ' + r.n + ' 个' : '') : ''; };
    // 新手指南（开局就点亮）
    const guide = [
      ['g_keys', '基础操作', 'o_house', ['P1 狐狸：WASD 走，F 用工具，G 互动，Q/E 换工具，R 背包，C 抛东西，X 撤回，1–9 选栏位。', 'P2 兔子：方向键走，. 用工具，/ 互动，; \' 换工具，Enter 背包，, 抛东西，退格撤回。', '鼠标移到工具栏格子上会提示怎么用，点一下就能换上。', '角色走到能动手的东西前，头顶会写该用什么工具、按什么键。', 'Esc 暂停 / 存档；Tab 或点右上角小地图看全图；B 打开图鉴册。']],
      ['g_day', '一天怎么过', 'i_seed', ['早上 6 点起床。种地、浇水、砍树、钓鱼、逛村子都会消耗体力，吃东西能恢复。', '要卖的东西放进小屋旁的出货箱，夜里结算成金币。', '两人都回小屋、走到床边躺下就过夜，同时自动存档。', '凌晨 2 点还在外面会累倒，第二天只有一半体力。']],
      ['g_farm', '种地', 'crop_radish_3', ['锄头开垦 → 种子种在开垦过的地上 → 水壶浇水（下雨天自动浇）→ 成熟后按互动键收获。', '作物按每天的气温生长：冷天慢，太热也会变慢；种子说明里会写「按当前气候约几天成熟」。', '霜冻会冻死不耐霜的作物；同一块地连种同一科的作物会长得差。']],
      ['g_coop', '两人合作', 'i_axe', ['大石头、大原木要两人轮流敲或锯才弄得动；鸡舍、畜棚等工地两人一起敲快得多。', '一人播种后 3 秒内另一人浇水，那株长得更快。', '东西可以抛给对方接住；两人在屋里或篝火旁一起做饭能做双人料理。', '合作攒「默契」，默契高了奔跑不累、传说鱼更常出现。']],
      ['g_undo', '撤回', 'i_hoe', ['开垦错、放错、收错都能撤回：P1 按 X，P2 按退格，每人各自能撤最近 40 步。', '撤回后东西和材料都会还回来。']],
      ['g_money', '赚钱与升级', 'i_honey', ['卖作物、鱼、蛋奶、加工品和料理都能赚钱；同一种东西当天卖越多越便宜。', '布告栏每天有 2–3 条委托，带齐东西交上去拿酬金。', '杂货铺最下面可以花钱升级工具：斧头、镐升级后砍树敲石快得多。', '图鉴册每点亮一条新条目也会奖励金币。']],
      ['g_animal', '畜牧', 'o_cow1', ['做鸡舍、畜棚的蓝图，两人一起敲好。杂货铺买小鸡、奶牛、绵羊放进去。', '晴天白天它们自己出去吃草；冬天、雨雪天要放干草。', '每天摸一摸（对着它们或对着建筑按互动键）心情会变好，心情越好产出品质越高。', '拿着鸡蛋对鸡舍按互动键能孵小鸡；畜棚里两头同种成年、心情好的牛羊会生宝宝。']],
      ['g_pet', '宠物', 'o_dog', ['小屋旁的小狗豆豆、小猫团子，对它们按互动键收养。宠物不跟着你，有自己的窝、食盆和作息。', '每天：喂饱、摸一摸（互动键）、扔玩具陪它玩（拿着玩具按使用键）。三件都做到心情就好。', '中午 12 点心情好会送礼物，心情差会跑出去生闷气，去哄它回来。看它的样子就知道心情：蹦跳冒音符是开心，趴着飘乌云是不高兴，守着食盆是饿了。']],
      ['g_house', '小屋', 'o_interior', ['进屋后可以在屋里走动：床边睡觉、灶台做饭、圆桌选育种子、书架看图鉴册、门边出门。', '一人进屋时画面左右分屏；两人都进屋就整屏显示房间。']]
    ];
    for (const [id, n, img, lines] of guide) this.add('新手指南', id, n, img.startsWith('crop') || img.startsWith('i_') || img.startsWith('o_') ? { img } : { img }, lines, '', 0);
    // 作物
    for (const k in G.CROPS) {
      const c = G.CROPS[k], it = G.ITEMS[k];
      const L = ['季节：' + c.seasons.map(s => S[s]).join('、') + '；种子 ' + c.seed + ' 金，作物售价 ' + (it.price || 0) + ' 金。',
        '生长温度：高于 ' + c.base + '°C 才会长，' + c.ref + '°C 左右最快，超过 ' + c.tmax + '°C 变慢；适温下约 ' + c.days + ' 天成熟。',
        '耐霜：' + { none: '不耐霜，夜里低于 0°C 会冻死', light: '耐轻霜（-4°C 以上没事）', hardy: '很耐寒' }[c.frost] + '；科属：' + c.fam + '。'];
      if (c.regrow) L.push('收获后会再结果，大约 ' + c.regrow + ' 天一茬。');
      if (c.vern) L.push('要先经历一段低温（春化）才会抽穗/分瓣：秋天种下，过冬后来年开春收。');
      if (c.windPollinate) L.push('靠风授粉：至少 4 株挨着种才结得满。');
      if (c.pollinate) L.push('旁边有蜂箱或向日葵，品质更好、还能多收一个。');
      if (c.fixN) L.push('豆科：收获后反而给地里补肥 +15。');
      if (c.frostSweet) L.push('经霜后变甜，品质升一档。');
      if (c.bolt) L.push('天太热会抽薹，口感变差，品质降低。');
      if (c.attract) L.push('开花能招来蜜蜂，帮附近的作物授粉。');
      this.add('作物', 'crop_' + k, c.name, { img: 'crop_' + k + '_3' }, L, '在杂货铺买' + c.seasons.map(s => S[s]).join('/') + '季的种子种下去。');
    }
    // 鱼
    const WN = { river: '河', lake: '湖', pond: '农场池塘', stream: '山溪', sea: '海', ice: '冰洞（冬天结冰的湖）' };
    const hh = h => h >= 24 ? '次日 ' + (h - 24) + ' 点' : h + ' 点';
    for (const k in G.FISH) {
      const f = G.FISH[k];
      const hrs = []; for (let j = 0; j < f.h.length; j += 2) hrs.push(hh(f.h[j]) + '–' + hh(f.h[j + 1]));
      const L = ['水域：' + f.w.map(x => WN[x]).join('、') + '；季节：' + f.s.map(s => S[s]).join('、') + '。', '出没时间：' + hrs.join('，') + '。', '体长 ' + f.size[0] + '–' + f.size[1] + 'cm，售价 ' + f.price + ' 金，难度 ' + f.diff + '/10。'];
      if (f.rain) L.push('雨天更活跃。');
      if (f.cold) L.push('怕热：水温高于 ' + f.cold + '°C 就躲进深处钓不到。');
      if (f.legend) L.push('传说鱼：只在秋季满月前后（13–15 日）夜里出现，要一人拉线、另一人到旁边按互动键抄网。');
      this.add('鱼类', 'fish_' + k, f.name, { item: 'fish_' + k }, L, '在' + f.w.map(x => WN[x]).join('/') + '钓鱼，' + f.s.map(s => S[s]).join('/') + '季' + hrs[0] + '。', f.legend ? 500 : undefined);
    }
    // 采集
    const where = { wildonion: '春季树林、草地', dandelion: '春季草地、树林', raspberry: '夏季灌木丛（对灌木按互动键摘）', mushroom: '春夏秋的树林，雨后更多', chestnut: '秋季树林、草地', grape: '秋季树林、草地', winterroot: '冬季树林、草地', shell: '海边沙滩', clam: '东边滩涂，退潮时才能挖' };
    for (const k in where) { const it = G.ITEMS[k]; this.add('采集', 'fo_' + k, it.name, { item: k }, ['在哪找：' + where[k] + '。', '售价 ' + it.price + ' 金' + (it.energy ? '，能吃，体力 +' + it.energy : '') + '。', '采集等级越高，越容易捡到银星品质。'], '去' + where[k] + '找找。'); }
    // 自然
    const nat = [
      ['n_oak', '橡树', 'o_oak', ['用斧头砍：大树 8 点血，倒下掉 8–11 木材并留下树桩，有时掉橡果。', '橡果种在空地上会慢慢长成新树。秋天叶子变黄红，冬天积雪。']],
      ['n_pine', '松树', 'o_pine', ['用斧头砍，和橡树一样出木材；有时掉松果，种下长成松树。', '常绿，冬天也是绿的，只是顶上盖雪。']],
      ['n_rock', '石头', 'o_rock', ['用镐敲 2 下，掉 2–4 块石头。石头用来做水渠、篝火、水井、鸡舍等。']],
      ['n_boulder', '大石头', 'o_boulder', ['太大了：两人轮流用镐敲（0.9 秒内各敲一次）才敲得动，一个人敲非常慢。', '敲碎后掉十几块石头。升级镐能敲得更快。']],
      ['n_log', '大原木', 'o_log', ['两人轮流用斧头锯才锯得开，掉 18 块木材。升级斧头会快很多。']],
      ['n_stump', '树桩', 'o_stump', ['砍倒大树后留下的。用斧头再砍几下挖掉，掉 3 块木材。']],
      ['n_weed', '杂草', 'o_weeds', ['用镰刀割：掉纤维，有时掉干草。农场里的杂草会慢慢向旁边蔓延。']],
      ['n_bush', '灌木', 'o_bush', ['夏天结树莓，对它按互动键摘；用斧头砍掉能得纤维。']]
    ];
    for (const [id, n, img, L] of nat) this.add('自然', id, n, { img }, L, '在农场或野外走走就能遇到。');
    // 动物
    const ani = [
      ['an_chicken', '鸡', 'o_chicken', ['住在鸡舍（最多 6 只）。杂货铺小鸡 300 金，或者拿着鸡蛋对鸡舍按互动键孵蛋，7 天出壳。', '晴天白天自己出去吃草；冬天、雨雪天要往鸡舍放干草（拿着干草按互动键）。', '养 5 天后每天约下 1 个蛋；冬天日照短下蛋少，鸡舍 4 格内放路灯可以补光。', '每天摸一摸心情变好：心情 ≥75 出银星蛋，≥90 且当天摸过出金星蛋。'], '做鸡舍蓝图，再去杂货铺买小鸡。'],
      ['an_cow', '奶牛', 'o_cow1', ['住在畜棚（最多 4 头）。杂货铺 800 金。', '吃草和喂干草同鸡。养 5 天后每天产 1 瓶牛奶，牛奶放进酱缸 3 天做成奶酪。', '每天摸一摸（对它或对畜棚按互动键）：心情 ≥75 出银星奶，≥90 且摸过出金星奶。', '两头成年、心情都 ≥70 的奶牛，会怀上小牛，10 天后出生，小牛养 5 天长大。'], '做畜棚蓝图，再去杂货铺买奶牛。'],
      ['an_sheep', '绵羊', 'o_sheep1', ['住在畜棚。杂货铺 600 金。', '吃饱的日子攒 7 天长 1 份羊毛（售价 180），对畜棚按互动键剪下。', '心情和品质规则同奶牛；两头成年、心情好的绵羊会生小羊。'], '做畜棚蓝图，再去杂货铺买绵羊。'],
      ['an_dog', '小狗', 'o_dog', ['开局在小屋旁，对它按互动键收养。它不跟着你跑，有自己的家：晚上和中午回宠物窝睡觉，早晚到食盆吃饭，平时在家附近溜达。', '每天要做三件事：喂饱（食盆加粮或直接喂）、摸一摸、扔玩具球陪它玩（小狗最爱球）。做到了心情就好。', '中午 12 点：心情好会叼来礼物、开心转圈；心情差会跑去别处生闷气，要去找它、摸摸或喂零食哄回来。', '心情好时会摇尾巴、蹦蹦跳跳、冒音符；不高兴时趴着发呆、头上飘小乌云；饿了会守着食盆。心情不错的小狗会把偷菜的乌鸦赶走。']],
      ['an_cat', '小猫', 'o_cat', ['开局在小屋旁，对它按互动键收养。和小狗一样有自己的作息：睡窝、吃食盆、在家附近散步。', '每天喂饱、摸一摸、扔毛线球陪它玩（小猫最爱毛线球）。', '中午心情好会叼来小鱼或贝壳当礼物；心情差会离家出走生闷气，要去哄回来。', '睡觉时缩成一团飘 zZ；被摸会扭来扭去冒爱心；收到零食会开心转圈。']],
      ['an_crow', '乌鸦', 'o_crow', ['作物长到一半后，早上 7 点可能飞来，10 点前没被赶走就会吃掉一株。', '人靠近或者狗过去就会飞走；稻草人 6 格内乌鸦不敢落（放久了效果会变差，记得挪一挪）。']]
    ];
    for (const [id, n, img, L, hint] of ani) this.add('动物', id, n, { img }, L, hint);
    const petc = [['b_petbed', 'petbed', ['宠物的家。晚上和中午宠物会回到窝里睡觉；没有窝的宠物睡在门口，每晚心情 -6。', '杂货铺「宠物用品」300 金。两只宠物可以挤一个窝。']], ['b_petbowl', 'petbowl', ['宠物早上 7–9 点、傍晚 17–19 点会自己来吃。食盆空了它们会守在旁边等。', '拿着宠物粮对食盆按互动键加粮，一包 = 3 顿。杂货铺 100 金。']], ['pt_food', 'pet_food', ['倒进食盆，或者拿着对宠物按互动键直接喂。一天没吃饱，宠物晚上心情 -16。', '杂货铺 15 金一包。']], ['pt_treat', 'pet_treat', ['拿着对宠物按互动键：心情 +25，开心地转圈。', '哄回离家出走的宠物最管用。杂货铺 30 金。']], ['pt_ball', 'pet_ball', ['拿着按使用键扔出去，宠物会追过去叼回来给你。每天陪玩一次心情大涨。', '小狗最爱球。不会用掉。杂货铺 80 金。']], ['pt_yarn', 'pet_yarn', ['拿着按使用键扔出去，宠物会扑过去叼回来。', '小猫最爱毛线球。不会用掉。杂货铺 80 金。']]];
    for (const [id, it, L] of petc) this.add('动物', id, G.ITEMS[it].name, { item: it }, L, '去杂货铺「宠物用品」看看。', 20);
    // 建筑与摆放
    const bld = [
      ['b_house', '小屋', 'o_house', ['你们的家。走到门前按互动键进屋。', '屋里：床边睡觉、灶台做饭、圆桌选育种子、书架看图鉴册。两人都躺下才会过夜并存档。']],
      ['b_shop', '杂货铺', 'o_shop', ['獾婆婆开的店，9:00–17:00 营业。卖当季种子、干草、蚯蚓、动物、树苗，还能花钱升级工具。']],
      ['b_board', '布告栏', 'o_board', ['在溪谷村广场。每天 2–3 条委托：收集、渔获、当季作物。带齐东西对它按互动键就能交，拿酬金。']],
      ['b_bin', '出货箱', 'o_bin', ['小屋旁边。拿着要卖的东西按互动键装箱，夜里结算成金币。同一种东西当天卖得越多越便宜，过几天恢复。']],
      ['b_coop', '鸡舍', 'o_coop', [recipe('coop_bp') + '。放下后是工地，两人一起敲快得多。', '养鸡、孵蛋。拿干草按互动键喂食，拿鸡蛋按互动键孵蛋，空手按互动键捡蛋或摸鸡。']],
      ['b_barn', '畜棚', 'o_barn', [recipe('barn_bp') + '。放下后是工地，工作量较大。', '养奶牛和绵羊（最多 4 头），收牛奶、剪羊毛、摸牛羊都在这里按互动键。']],
      ['b_well', '水井', 'o_well', [recipe('well_bp') + '。', '随时能给水壶打满水；水渠连到水井也会有水。']]
    ];
    for (const [id, n, img, L] of bld) this.add('建筑摆放', id, n, { img }, L, id === 'b_coop' || id === 'b_barn' || id === 'b_well' ? '在背包「制作」里做蓝图。' : '在农场和溪谷村附近找找。');
    const plc = { fence: '围出畜牧区或田地，挡住动物乱跑。', gate: '能走过去的栅栏。', woodpath: '铺在地上，走上去更快。', stonepath: '铺在地上，走上去更快。', bridge: '铺在水面上，就能走过河去，比如去湖心岛。', channel: '连着河、湖或水井时有水；有水的渠每天早上会把两侧的耕地浇湿。', chest: '放东西的箱子，按互动键打开，两人共用。', scarecrow: '半径 6 格内乌鸦不敢落；放久了乌鸦会习惯，要挪一挪。', campfire: '夜里取暖、照明；拿着鱼或蔬菜按互动键烤，两人一起下锅能做双人炖锅。', lamp: '夜里照明；放在鸡舍旁，冬天鸡也照样下蛋。', beehive: '每 4 天产一罐蜂蜜（冬天不产），还能给附近作物授粉。', jar: '放水果做果酱、蔬菜做腌菜（2 天）；倒进牛奶做奶酪（3 天）。成品比原料值钱得多。' };
    for (const k in plc) this.add('建筑摆放', 'b_' + k, G.ITEMS[k].name, { item: k }, [plc[k], recipe(k) + '。拿在手上按使用键摆放，用镐可以收回。'], '在背包「制作」里做一个出来。');
    for (const [k, n, f, se] of [['apple', '苹果树', 'fruit_apple', '秋'], ['persimmon', '柿子树', 'fruit_persimmon', '秋'], ['peach', '桃树', 'fruit_peach', '夏']]) this.add('建筑摆放', 'b_tree_' + k, n, { img: 'o_' + k }, ['杂货铺树苗 250 金，种在空地上，约 28 天长成大树。', '每年' + se + '天结果，对树按互动键摇下果子，一次 3 个。'], '去杂货铺买树苗种下。');
    // 工具
    for (const t of G.TOOL_ORDER) { const up = G.TOOL_UP[t]; this.add('工具', 'tool_' + t, G.ITEMS[t].name, { item: t }, [G.ITEMS[t].desc, '升级（杂货铺）：' + up.costs.join(' / ') + ' 金，共 3 级。', '满级效果：' + up.desc(3) + '。'], '拿着它用一次就会点亮。'); }
    // 料理与产物
    for (const r of G.Game.COOK) { const it = G.ITEMS[r.out]; this.add('料理产物', 'food_' + r.out, it.name, { item: r.out }, ['在小屋灶台做：' + r.need.map(q => q.label + '×' + q.n).join(' + ') + '。' + (r.both ? '（两人都在屋里才能做，一人一份）' : ''), '体力 +' + (it.energy || 0) + '，售价 ' + (it.price || 0) + ' 金。'], '集齐食材去小屋灶台做一份。'); }
    const prod = [
      ['egg', '鸡下的蛋。可以卖、做煎蛋蛋饼松饼，也可以放回鸡舍孵小鸡。', '养鸡就会有。'], ['milk', '奶牛产的奶。可以喝、做奶昔浓汤蛋饼，倒进酱缸 3 天做成奶酪。', '养奶牛就会有。'],
      ['wool', '绵羊的毛，攒 7 天长一份。目前用来卖钱（180 金）。', '养绵羊就会有。'], ['honey', '蜂箱每 4 天产一罐，冬天不产。可以卖、做蜂蜜松饼。', '做个蜂箱放在田边。'],
      ['cheese', '把牛奶倒进酱缸，3 天后取出。售价 380 金，还能做奶酪焗土豆。', '用酱缸发酵牛奶。'], ['jam', '水果放进酱缸 2 天做成，比水果值钱得多。', '用酱缸加工水果。'], ['pickle', '蔬菜放进酱缸 2 天做成。', '用酱缸加工蔬菜。']
    ];
    for (const [k, t, hint] of prod) { const it = G.ITEMS[k]; this.add('料理产物', 'food_' + k, it.name, { item: k }, [t, '售价 ' + it.price + ' 金' + (it.energy ? '，能吃，体力 +' + it.energy : '') + '。'], hint); }
    // 村民
    for (const k in G.NPCS) { const n = G.NPCS[k]; this.add('村民', 'npc_' + k, n.name, { img: 'o_' + k }, [n.role + '。', n.fn], '去溪谷村转转，白天能遇到。'); }
    // 地点
    const pd = ['你们的小屋和出货箱就在这里，农场在四周。', '溪谷村的中心，杂货铺、布告栏和村民的家都在附近，节日摊位也摆在这里。', '大湖边，能钓鲤鱼、草鱼；冬天湖面会结冰，可以凿洞冰钓。', '湖中间的小岛，有一棵老柿子树。秋天满月夜，传说鱼老青鲤在附近出没。', '西北的山地石场，石头多，山溪里能钓虹鳟。', '南边的海滩，能钓海鱼、捡贝壳；东边的滩涂退潮时能挖蛤蜊。', '东边的大片树林，树多，采集物也多。'];
    G.TELEPORTS.forEach((t, k) => this.add('地点', 'pl_' + k, t.name, { place: k }, [pd[k] || '', '去过之后，在大地图上点它就能两人一起传送过去。'], '走到那里看一看。'));
    this.add('地点', 'pl_room', '小屋里面', { img: 'o_interior' }, ['床：睡觉；灶台：做饭；圆桌：选育种子；书架：看图鉴册；门：出门。'], '进小屋看看。');
    // 天气四季
    const wx = { sunny: '晴天：地会被晒干，记得浇水；动物出去吃草。', cloudy: '多云：比晴天凉快一点，蒸发少。', rain: '下雨：自动浇透所有露天耕地；雨天鲶鱼更活跃，蘑菇更多；动物不出门要喂干草。', storm: '雷暴：雨大，偶尔会劈倒大树。', fog: '雾天：看不远，比较潮湿。', snow: '下雪：地面积雪，冬天动物要喂干草。', windy: '大风：抛竿会被吹偏，地干得更快。' };
    for (const k in wx) this.add('天气四季', 'wx_' + k, G.WEATHERS[k].name, { weather: k }, [wx[k], '每天早上看右上角的「明日预报」，大约 85% 准。'], '遇到这种天气就会点亮。');
    const sea = ['春：气温从 0°C 左右慢慢回暖，适合种萝卜、菠菜、胡萝卜、生菜、土豆、草莓。', '夏：最热，番茄、玉米、大豆、南瓜、向日葵的季节；太热的日子叶菜会抽薹。', '秋：凉下来，种白菜、冬小麦、大蒜；月底开始可能下霜。', '冬：常在 0°C 上下，大多数作物种不了；湖会结冰，鸡下蛋少，动物要喂干草。'];
    sea.forEach((t, k) => this.add('天气四季', 'season_' + k, S[k] + '季', { img: k === 3 ? 'o_snowoak' : k === 2 ? 'o_apple' : k === 1 ? 'o_plaintree' : 'o_oak', filter: k === 2 ? 'sepia(0.35) saturate(1.5) hue-rotate(-24deg)' : null }, [t, '每季 28 天，一年 112 天。'], '活到这个季节就会点亮。'));
    this.add('天气四季', 'wx_frost', '霜冻', { weather: 'snow' }, ['夜里气温低于 0°C 就会结霜，不耐霜的作物会冻死。', '胡萝卜、白菜经霜反而更甜。'], '遇到一个结霜的早晨。');
    this.add('天气四季', 'wx_ice', '湖面结冰', { weather: 'snow' }, ['连续几天严寒，湖和池塘会冻住，人可以走上去。', '用镐凿个洞，就能冰钓西太公鱼。'], '冬天连续严寒的时候。');
    this.add('天气四季', 'wx_moon', '满月', { img: 'i_fruit_persimmon' }, ['每季第 14 天前后是满月。秋天满月夜，湖心会出现传说鱼老青鲤。'], '在每季第 14 天前后。');
  },
  // 物品 → 图鉴条目
  itemEntry(id) {
    if (!id) return null;
    if (G.CROPS[id]) return 'crop_' + id;
    if (id.startsWith('seed_')) return 'crop_' + id.slice(5);
    if (id.startsWith('vseed_')) return 'crop_' + id.slice(6);
    if (id.startsWith('fish_')) return id;
    if (this.byId['fo_' + id]) return 'fo_' + id;
    if (this.byId['food_' + id]) return 'food_' + id;
    if (this.byId['b_' + id]) return 'b_' + id;
    const m = { pet_food: 'pt_food', pet_treat: 'pt_treat', pet_ball: 'pt_ball', pet_yarn: 'pt_yarn', chick: 'an_chicken', cow: 'an_cow', sheep: 'an_sheep', coop_bp: 'b_coop', barn_bp: 'b_barn', well_bp: 'b_well', acorn: 'n_oak', pinecone: 'n_pine', sap_apple: 'b_tree_apple', sap_persimmon: 'b_tree_persimmon', sap_peach: 'b_tree_peach', wood: 'n_oak', stone: 'n_rock', fiber: 'n_weed' };
    return m[id] || null;
  },
  ensure() {
    const S = G.S; if (!S) return;
    this.build();
    if (!S.codex) { S.codex = {}; S.codexSeen = {}; S.codexGold = 0; for (const p of S.players) for (const it of p.inv) if (it) { const e = this.itemEntry(it.id); if (e) S.codex[e] = S.day; } }
    S.codexSeen = S.codexSeen || {}; S.codexGold = S.codexGold || 0;
    for (const e of this.list) if (e.cat === '新手指南' && !S.codex[e.id]) S.codex[e.id] = S.day;
  },
  unlock(id, silent) {
    const S = G.S, e = this.byId[id];
    if (!S || !e || !S.codex || S.codex[id]) return;
    S.codex[id] = S.day;
    if (silent) return;
    S.money += e.reward; S.codexGold += e.reward;
    this.queue.push(e);
  },
  onItem(id) { const e = this.itemEntry(id); if (e) this.unlock(e); },
  count() { const S = G.S; let n = 0; for (const e of this.list) if (S.codex && S.codex[e.id]) n++; return n; },
  // 每半秒查一次身边有什么
  tick(dt) {
    const g = G.Game, S = g.S, W = g.W; if (!S || !S.codex) return;
    this.tickT -= dt;
    if (this.tickT <= 0) {
      this.tickT = 0.5;
      const objMap = o => {
        if (o.t === 'tree') return o.kind === 'fruit' ? 'b_tree_' + o.fruit : o.kind === 'pine' ? 'n_pine' : 'n_oak';
        if (o.t === 'rock') return 'n_rock'; if (o.t === 'boulder') return 'n_boulder'; if (o.t === 'log') return 'n_log'; if (o.t === 'stump') return 'n_stump'; if (o.t === 'weed') return 'n_weed'; if (o.t === 'bush') return 'n_bush';
        if (o.t === 'building') return o.kind === 'house' ? 'b_house' : o.kind === 'shop' ? 'b_shop' : null;
        if (o.t === 'board') return 'b_board'; if (o.t === 'bin') return 'b_bin';
        if (o.t === 'place') return 'b_' + o.kind;
        return null;
      };
      for (const p of S.players) {
        if (!p.active) continue;
        if (p.inHouse) { this.unlock('pl_room'); continue; }
        const px = Math.floor(p.x / 32), py = Math.floor(p.y / 32);
        for (let y = py - 4; y <= py + 4; y++) for (let x = px - 5; x <= px + 5; x++) { const o = G.World.objAt(W, x, y); if (o) { const id = objMap(o); if (id) this.unlock(id); } }
        for (const n of g.npcs) if (!n.hidden && G.dist(p.x, p.y, n.x, n.y) < 150) this.unlock('npc_' + n.key);
        for (const pet of S.pets) if (G.dist(p.x, p.y, pet.x, pet.y) < 150) this.unlock(pet.kind === 'dog' ? 'an_dog' : 'an_cat');
        for (const ch of g.chickens) if (G.dist(p.x, p.y, ch.x, ch.y) < 180) this.unlock('an_chicken');
        for (const a of (g.barnAnimals || [])) if (G.dist(p.x, p.y, a.x, a.y) < 200) this.unlock(a.data.kind === 'cow' ? 'an_cow' : 'an_sheep');
        for (const c of g.crows) if (G.dist(p.x, p.y, c.x, c.y) < 260) this.unlock('an_crow');
        G.TELEPORTS.forEach((t, k) => { if (G.dist(px, py, t.tx, t.ty) < 9) this.unlock('pl_' + k); });
      }
      this.unlock('wx_' + S.weather);
      this.unlock('season_' + G.Sim.season(S));
      if (S.tMin < 0) this.unlock('wx_frost');
      if (W.frozen) this.unlock('wx_ice');
      if (Math.abs(G.Sim.dom(S) - 14) <= 1) this.unlock('wx_moon');
    }
    if (this.queue.length) {
      const q = this.queue; this.queue = [];
      const gold = q.reduce((a, e) => a + e.reward, 0);
      const names = q.slice(0, 3).map(e => e.name).join('、') + (q.length > 3 ? ' 等 ' + q.length + ' 条' : '');
      g.toast(-1, '图鉴册点亮：' + names + (gold ? '，奖励 ' + gold + ' 金' : '') + '（按 B 查看）');
      G.Audio.sfx(gold ? 'coin' : 'tick');
    }
  },
  // ===== 图鉴册界面 =====
  entries() { return this.list.filter(e => e.cat === this.CATS[this.cat]); },
  openBook() { this.ensure(); this.open = true; G.Audio.sfx('menu'); },
  closeBook() { this.open = false; if (G.Render.cv) G.Render.cv.style.cursor = 'default'; },
  layout() {
    const R = G.Render, u = R.u, W = R.W, H = R.H;
    const x = W * 0.05, y = H * 0.06, w = W * 0.9, h = H * 0.88;
    const cx = x + 16 * u, cy = y + 56 * u, cw = 132 * u, rowH = Math.min(36 * u, (h - 76 * u) / this.CATS.length);
    const gx = cx + cw + 16 * u, gy = cy, gw = w * 0.52 - (gx - x), cell = 62 * u, gap = 8 * u;
    const cols = Math.max(1, Math.floor((gw + gap) / (cell + gap)));
    const rows = Math.max(1, Math.floor((h - 76 * u + gap) / (cell + gap)));
    return { x, y, w, h, cx, cy, cw, rowH, gx, gy, cell, gap, cols, rows, dx: x + w * 0.54, dw: w * 0.43 };
  },
  input() {
    const I = G.Input, L = this.layout();
    if (I.pressed.has('KeyB') || I.pressed.has('Escape') || I.hit(0, 'menu') || I.hit(1, 'menu')) { this.closeBook(); return; }
    let E = this.entries();
    const mv = (d) => { this.sel = G.clamp(this.sel + d, 0, E.length - 1); G.Audio.sfx('tick'); };
    for (const pid of [0, 1]) {
      if (I.hit(pid, 'prev')) { this.cat = (this.cat + this.CATS.length - 1) % this.CATS.length; this.sel = 0; this.scroll = 0; E = this.entries(); G.Audio.sfx('tick'); }
      if (I.hit(pid, 'next')) { this.cat = (this.cat + 1) % this.CATS.length; this.sel = 0; this.scroll = 0; E = this.entries(); G.Audio.sfx('tick'); }
      if (I.hit(pid, 'left')) mv(-1); if (I.hit(pid, 'right')) mv(1);
      if (I.hit(pid, 'up')) mv(-L.cols); if (I.hit(pid, 'down')) mv(L.cols);
    }
    const mx = I.mx, my = I.my;
    let hand = false;
    this.CATS.forEach((c, k) => { const ry = L.cy + k * L.rowH; if (mx >= L.cx && mx <= L.cx + L.cw && my >= ry && my <= ry + L.rowH - 3) { hand = true; if (I.clicked) { this.cat = k; this.sel = 0; this.scroll = 0; G.Audio.sfx('tick'); } } });
    E = this.entries();
    for (let k = this.scroll * L.cols; k < Math.min(E.length, (this.scroll + L.rows) * L.cols); k++) {
      const i = k - this.scroll * L.cols, ex = L.gx + (i % L.cols) * (L.cell + L.gap), ey = L.gy + Math.floor(i / L.cols) * (L.cell + L.gap);
      if (mx >= ex && mx <= ex + L.cell && my >= ey && my <= ey + L.cell) { hand = true; if (I.clicked) { this.sel = k; G.Audio.sfx('tick'); } }
    }
    if (I.clicked && (mx < L.x || mx > L.x + L.w || my < L.y || my > L.y + L.h)) this.closeBook();
    const r = Math.floor(this.sel / L.cols);
    if (r < this.scroll) this.scroll = r; if (r >= this.scroll + L.rows) this.scroll = r - L.rows + 1;
    if (G.Render.cv) G.Render.cv.style.cursor = hand ? 'pointer' : 'default';
    const e = E[this.sel]; if (e && G.S.codex[e.id]) G.S.codexSeen[e.id] = 1;
  },
  drawIcon(e, x, y, size, locked) {
    const ctx = G.Render.ctx;
    ctx.save();
    if (locked) ctx.filter = 'brightness(0) opacity(0.28)'; else if (e.filter) ctx.filter = e.filter;
    if (e.weather) { if (!locked) G.UI.weatherIcon(e.weather, x, y, size * 0.36); else { ctx.fillStyle = 'rgba(74,59,46,0.25)'; ctx.beginPath(); ctx.arc(x, y, size * 0.3, 0, 7); ctx.fill(); } ctx.restore(); return; }
    if (e.place !== undefined) { const im = G.Assets.imgs['o_board'] && G.World.minimapC; if (im && !locked) { const t = G.TELEPORTS[e.place], z = 22; ctx.imageSmoothingEnabled = false; const kk = im.k || 1; ctx.imageSmoothingEnabled = true; ctx.drawImage(im, (t.tx - z) * kk, (t.ty - z * 0.7) * kk, z * 2 * kk, z * 1.4 * kk, x - size / 2, y - size * 0.35, size, size * 0.7); ctx.imageSmoothingEnabled = true; ctx.strokeStyle = G.PAL.ink; ctx.lineWidth = 1; ctx.strokeRect(x - size / 2, y - size * 0.35, size, size * 0.7); } else { ctx.fillStyle = 'rgba(74,59,46,0.25)'; ctx.fillRect(x - size / 2, y - size * 0.35, size, size * 0.7); } ctx.restore(); return; }
    let img = null, w = 1, h = 1;
    if (e.item) { const s = G.Art.icon(e.item); img = s.c; w = s.w; h = s.h; }
    else if (e.img) { img = G.Assets.imgs[e.img]; if (img) { w = img.width; h = img.height; } }
    if (img) { const k = size / Math.max(w, h); ctx.drawImage(img, x - w * k / 2, y - h * k / 2, w * k, h * k); }
    ctx.restore();
  },
  draw() {
    const R = G.Render, ctx = R.ctx, u = R.u, W = R.W, H = R.H, S = G.S, UI = G.UI, L = this.layout();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(40,34,30,0.42)'; ctx.fillRect(0, 0, W, H);
    UI.panel(L.x, L.y, L.w, L.h, { lw: 2.2 });
    const n = this.count(), N = this.list.length;
    UI.text('图鉴册', L.x + 18 * u, L.y + 34 * u, 20, G.PAL.ink, 'left', true);
    UI.text('已点亮 ' + n + ' / ' + N + ' · 探索奖励累计 ' + (S.codexGold || 0) + ' 金', L.x + 100 * u, L.y + 33 * u, 13, G.PAL.ink2);
    UI.text('Q/E 或 ;/\' 换分类 · 方向键选 · 鼠标可点 · B / Esc 关闭', L.x + L.w - 18 * u, L.y + 33 * u, 12, G.PAL.ink2, 'right');
    // 分类
    this.CATS.forEach((c, k) => {
      const ry = L.cy + k * L.rowH, all = this.list.filter(e => e.cat === c), got = all.filter(e => S.codex[e.id]).length;
      const fresh = all.some(e => S.codex[e.id] && !S.codexSeen[e.id] && e.cat !== '新手指南');
      if (k === this.cat) { ctx.fillStyle = 'rgba(217,120,62,0.18)'; G.rr(ctx, L.cx, ry, L.cw, L.rowH - 3 * u, 6 * u); ctx.fill(); }
      UI.text(c, L.cx + 10 * u, ry + L.rowH * 0.62, 13, k === this.cat ? G.PAL.ink : G.PAL.ink2, 'left', k === this.cat);
      UI.text(got + '/' + all.length, L.cx + L.cw - 8 * u, ry + L.rowH * 0.62, 11, got === all.length ? '#4F7C78' : G.PAL.ink2, 'right');
      if (fresh) { ctx.fillStyle = G.PAL.rust; ctx.beginPath(); ctx.arc(L.cx + L.cw - 46 * u, ry + L.rowH * 0.42, 3.5 * u, 0, 7); ctx.fill(); }
    });
    // 格子
    const E = this.entries();
    for (let k = this.scroll * L.cols; k < Math.min(E.length, (this.scroll + L.rows) * L.cols); k++) {
      const e = E[k], i = k - this.scroll * L.cols, ex = L.gx + (i % L.cols) * (L.cell + L.gap), ey = L.gy + Math.floor(i / L.cols) * (L.cell + L.gap);
      const got = !!S.codex[e.id], on = k === this.sel;
      ctx.fillStyle = on ? '#FFF9EA' : got ? 'rgba(246,240,226,0.95)' : 'rgba(220,210,190,0.55)'; G.rr(ctx, ex, ey, L.cell, L.cell, 8 * u); ctx.fill();
      ctx.strokeStyle = on ? G.PAL.rust : 'rgba(74,59,46,0.35)'; ctx.lineWidth = (on ? 2.6 : 1) * u; G.rr(ctx, ex, ey, L.cell, L.cell, 8 * u); ctx.stroke();
      this.drawIcon(e, ex + L.cell / 2, ey + L.cell / 2 - 4 * u, L.cell * 0.66, !got);
      if (!got) UI.text('?', ex + L.cell / 2, ey + L.cell / 2 + 4 * u, 18, G.PAL.ink2, 'center', true);
      if (got && !S.codexSeen[e.id] && e.cat !== '新手指南') { ctx.fillStyle = G.PAL.rust; ctx.beginPath(); ctx.arc(ex + L.cell - 8 * u, ey + 8 * u, 4 * u, 0, 7); ctx.fill(); }
    }
    if (E.length > (this.scroll + L.rows) * L.cols) UI.text('↓ 还有更多', L.gx, L.y + L.h - 12 * u, 11, G.PAL.ink2);
    // 详情
    const e = E[this.sel];
    ctx.strokeStyle = 'rgba(74,59,46,0.25)'; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.moveTo(L.dx - 10 * u, L.cy); ctx.lineTo(L.dx - 10 * u, L.y + L.h - 18 * u); ctx.stroke();
    if (!e) return;
    const got = !!S.codex[e.id];
    this.drawIcon(e, L.dx + 48 * u, L.cy + 46 * u, 86 * u, !got);
    UI.text(got ? e.name : '？？？', L.dx + 104 * u, L.cy + 36 * u, 20, G.PAL.ink, 'left', true);
    UI.text(e.cat + (got ? (e.reward ? ' · 已领奖励 ' + e.reward + ' 金' : '') : (e.reward ? ' · 点亮奖励 ' + e.reward + ' 金' : '')), L.dx + 104 * u, L.cy + 60 * u, 12, got ? '#4F7C78' : G.PAL.rust);
    let ly = L.cy + 112 * u;
    if (!got) {
      UI.text('还没发现。', L.dx, ly, 14, G.PAL.ink2); ly += 26 * u;
      for (const l of UI.wrap('提示：' + e.hint, L.dw, 13)) { UI.text(l, L.dx, ly, 13, G.PAL.ink2); ly += 21 * u; }
      return;
    }
    for (const para of e.lines) { if (!para) continue; for (const l of UI.wrap(para, L.dw, 13)) { if (ly > L.y + L.h - 20 * u) break; UI.text(l, L.dx, ly, 13, G.PAL.ink); ly += 21 * u; } ly += 8 * u; }
  }
};
