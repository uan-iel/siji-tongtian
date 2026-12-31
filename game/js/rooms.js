'use strict';
// ===== 四季同田 · 小屋室内（可走动的房间） =====
// 房间坐标 0..1000（对应室内原画的比例位置）
G.Rooms = {
  // 走不进去的区域（家具）：[x0, y0, x1, y1]
  blocks: [
    [40, 470, 340, 790],    // 床
    [40, 690, 170, 840],    // 床头柜
    [345, 500, 500, 650],   // 书架前的小桌
    [385, 600, 620, 790],   // 圆桌
    [310, 680, 415, 830],   // 左边凳子
    [595, 670, 695, 800],   // 右边凳子
    [590, 460, 815, 670],   // 灶台
    [830, 760, 940, 880]    // 扫帚和篮子
  ],
  // 可交互点
  spots: [
    { k: 'bed', x: 250, y: 790, r: 125, label: '睡觉', act: 'sleep' },
    { k: 'stove', x: 700, y: 690, r: 125, label: '做饭', act: 'cook' },
    { k: 'table', x: 500, y: 800, r: 100, label: '选育留种', act: 'breed' },
    { k: 'shelf', x: 390, y: 610, r: 120, label: '图鉴册', act: 'book' },
    { k: 'door', x: 845, y: 745, r: 135, label: '出门', act: 'exit' }
  ],
  START: [790, 845],
  canWalk(x, y) {
    const R = 26;
    if (x < 70 + R || x > 940 - R || y < 560 || y > 950 - R) return false;
    for (const [a, b, c, d] of this.blocks) if (x > a - R && x < c + R && y > b - R * 0.7 && y < d + R * 0.55) return false;
    return true;
  },
  nearest(p) {
    let best = null, bd = 1e9;
    for (const s of this.spots) { const d = Math.hypot(p.ix - s.x, p.iy - s.y); if (d <= s.r && d < bd) { bd = d; best = s; } }
    return best;
  }
};