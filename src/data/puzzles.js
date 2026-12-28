// 6 片失落星盤拼圖（每 3 關皆拿 ≥ 1★ 解鎖一片，6 片拼滿 360° 雲端聖堡底柱星盤並開啟聖域之橋）
const PUZZLE_PIECES_META = [
  {
    id: 1,
    levels: [1, 2, 3],
    originNodeId: 3,
    sea: 1,
    name: '石碑殘片',
    era: 'I · 比例之基',
    colorHex: 0x34d399,
    emissiveHex: 0x059669,
    accentCls: 'text-emerald-200',
    ruleVia: 'via-emerald-300/90',
    line1: '遠古工匠在石碑上刻下第一道斜坡的比值。',
    line2: '不必量盡高塔，只要看懂直角的三條邊。'
  },
  {
    id: 2,
    levels: [4, 5, 6],
    originNodeId: 6,
    sea: 1,
    name: '日影銘片',
    era: 'II · 黃金基準',
    colorHex: 0xfcd34d,
    emissiveHex: 0xd97706,
    accentCls: 'text-amber-200',
    ruleVia: 'via-amber-300/90',
    line1: '當光束切過 30°、45° 與 60°，萬千比例便有了基準。',
    line2: '知其一而見其全，銳角神殿的基石就此歸位。'
  },
  {
    id: 3,
    levels: [7, 8, 9],
    originNodeId: 9,
    sea: 2,
    name: '星軌殘片',
    era: 'III · 周天旋轉',
    colorHex: 0x38bdf8,
    emissiveHex: 0x0284c7,
    accentCls: 'text-sky-200',
    ruleVia: 'via-sky-300/90',
    line1: '星辰從不為直角停下腳步——它繞著天穹旋轉不息。',
    line2: '跨出 90° 的邊界，世界在 360° 的坐標上展開。'
  },
  {
    id: 4,
    levels: [10, 11, 12],
    originNodeId: 12,
    sea: 2,
    name: '弓弦銘片',
    era: 'IV · 四象對稱',
    colorHex: 0x818cf8,
    emissiveHex: 0x4f46e5,
    accentCls: 'text-indigo-200',
    ruleVia: 'via-indigo-300/90',
    line1: '古印度人望著圓弧與半弦，稱它為拉開的「弓弦」。',
    line2: '四象限的明暗對稱，皆只是同一道銳角的倒影。'
  },
  {
    id: 5,
    levels: [13, 14, 15],
    originNodeId: 15,
    sea: 3,
    name: '極光殘片',
    era: 'V · 空間定位',
    colorHex: 0xc084fc,
    emissiveHex: 0x9333ea,
    accentCls: 'text-purple-200',
    ruleVia: 'via-purple-300/90',
    line1: '一組半徑與方向角，就能在茫茫星海鎖定孤星。',
    line2: '兩邊夾起一角，光線便為大地量出了面積。'
  },
  {
    id: 6,
    levels: [16, 17, 18],
    originNodeId: 18,
    sea: 3,
    name: '測海終片',
    era: 'VI · 大測歸一',
    colorHex: 0xfde047,
    emissiveHex: 0xeab308,
    accentCls: 'text-amber-200',
    ruleVia: 'via-amber-300/95',
    line1: '雙腳未曾踏上彼岸，外接圓與餘弦卻已量盡滄海。',
    line2: '六片星盤歸一——通往雲端聖堡的聖域之橋，甦醒了。'
  }
];

export { PUZZLE_PIECES_META };
