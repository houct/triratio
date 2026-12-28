// ==================== 3D 懸空幾何階梯與光之橋配置（6 + 6 + 6 + 1 獨立魔王關，共 19 關） ====================
const SHRINE_CENTERS_3D = {
  1: { x: -10.2, y: 2.6, z: 14.8 },
  2: { x: 11.8,  y: 6.4, z: -2.6 },
  3: { x: -11.6, y: 10.6, z: -24.0 }
};

const SEA_CAMERA_CENTERS_3D = {
  1: { x: -0.4, y: 1.8, z: 15.6 },
  2: { x: 0.6,  y: 6.4, z: -3.8 },
  3: { x: 0.6,  y: 11.2, z: -25.2 },
  4: { x: 0.8,  y: 17.2, z: -41.5 }
};

const gardenJade = { baseColor: 0x186560, trimColor: 0xf4dead, color: 0x6bd5bc };

const HEX_NODES_3D = [
  // === 第一聖域｜月光阿爾法花園（正五邊形 sides: 5，Lv.1~6） ===
  {
    id: 'shrine_1', kind: 'shrine', title: '銳角聖典', seaLabel: '🏛️ 第一聖域：月光花園',
    subtitle: '三邊定義、比值公式與特殊角總覽',
    actionLabel: '翻閱銳角聖典', actionIcon: '📖',
    ...SHRINE_CENTERS_3D[1], pillarH: 5.0, radScale: 1.24, sides: 5, rot: Math.PI / 5,
    baseColor: 0xe2e8f0, trimColor: 0xd1fae5, color: 0x10b981, badgeColor: '#059669', sea: 1
  },
  { id: 1, kind: 'level', x: -6.8, y: 0.0, z: 21.6, pillarH: 2.6, radScale: 0.96, sides: 5, rot: Math.PI / 5, ...gardenJade, sea: 1 },
  { id: 2, kind: 'level', x: -3.8, y: 0.8, z: 19.0, pillarH: 4.1, radScale: 1.02, sides: 5, rot: Math.PI / 5, baseColor: 0x155561, trimColor: 0xf6e2ba, color: 0x75dabb, sea: 1 },
  { id: 3, kind: 'level', x: -0.8, y: 1.6, z: 16.4, pillarH: 2.9, radScale: 0.96, sides: 5, rot: Math.PI / 5, baseColor: 0x20665d, trimColor: 0xf5daa3, color: 0x4ac6a8, sea: 1 },
  { id: 4, kind: 'level', x: 2.2,  y: 2.4, z: 13.8, pillarH: 4.6, radScale: 1.08, sides: 5, rot: Math.PI / 5, ...gardenJade, sea: 1 },
  { id: 5, kind: 'level', x: 5.2,  y: 3.2, z: 11.2, pillarH: 3.2, radScale: 1.00, sides: 5, rot: Math.PI / 5, baseColor: 0x166367, trimColor: 0xf5dca4, color: 0x55cdb9, sea: 1 },
  { id: 6, kind: 'level', x: 8.2,  y: 4.0, z: 8.6,  pillarH: 4.3, radScale: 1.04, sides: 5, rot: Math.PI / 5, baseColor: 0x185247, trimColor: 0xf8d28b, color: 0x3ab89d, sea: 1 },

  // === 第二聖域｜星象天文迴廊（正六邊形 sides: 6，Lv.7~12） ===
  {
    id: 'shrine_2', kind: 'shrine', title: '廣義角聖典', seaLabel: '💠 第二聖域：星象迴廊',
    subtitle: '互動旋轉輪盤、坐標定義與 ASTC 總覽',
    actionLabel: '翻閱廣義角聖典', actionIcon: '🧭',
    ...SHRINE_CENTERS_3D[2], pillarH: 5.4, radScale: 1.26, sides: 6, rot: Math.PI / 6,
    baseColor: 0xe2e8f0, trimColor: 0xe0f2fe, color: 0x38bdf8, badgeColor: '#0284c7', sea: 2
  },
  { id: 7,  kind: 'level', x: -6.8, y: 4.8, z: 2.6,   pillarH: 3.1, radScale: 1.00, sides: 6, rot: Math.PI / 6, baseColor: 0x215781, trimColor: 0xcfeaff, color: 0x69cce9, sea: 2 },
  { id: 8,  kind: 'level', x: -3.8, y: 5.6, z: 0.0,   pillarH: 4.6, radScale: 1.08, sides: 6, rot: Math.PI / 6, baseColor: 0x21518c, trimColor: 0xd6e7fc, color: 0x77bdfa, sea: 2 },
  { id: 9,  kind: 'level', x: -0.8, y: 6.4, z: -2.6,  pillarH: 3.3, radScale: 1.02, sides: 6, rot: Math.PI / 6, baseColor: 0x2d5694, trimColor: 0xf6e5bc, color: 0x89bafa, sea: 2 },
  { id: 10, kind: 'level', x: 2.2,  y: 7.2, z: -5.2,  pillarH: 4.5, radScale: 1.04, sides: 6, rot: Math.PI / 6, baseColor: 0x29488a, trimColor: 0xd0e9ff, color: 0x73b1e4, sea: 2 },
  { id: 11, kind: 'level', x: 5.2,  y: 8.0, z: -7.8,  pillarH: 3.6, radScale: 1.02, sides: 6, rot: Math.PI / 6, baseColor: 0x394483, trimColor: 0xd5e2f9, color: 0x929de1, sea: 2 },
  { id: 12, kind: 'level', x: 8.2,  y: 8.8, z: -10.4, pillarH: 5.0, radScale: 1.10, sides: 6, rot: Math.PI / 6, baseColor: 0x313670, trimColor: 0xf8d597, color: 0x93b9ed, sea: 2 },

  // === 第三聖域｜幻夜與解三角形尖塔（正八邊形 sides: 8，Lv.13~18） ===
  {
    id: 'shrine_3', kind: 'shrine', title: '解三角形聖典', seaLabel: '🔮 第三聖域：幻夜秘境',
    subtitle: '知一求一、極坐標、面積、正餘弦與測量圖解',
    actionLabel: '翻閱聖典', actionIcon: '📖',
    ...SHRINE_CENTERS_3D[3], pillarH: 5.6, radScale: 1.28, sides: 8, rot: Math.PI / 8,
    baseColor: 0xe2e8f0, trimColor: 0xf3e8ff, color: 0xc084fc, badgeColor: '#9333ea', sea: 3
  },
  { id: 13, kind: 'level', x: -6.8, y: 9.6,  z: -18.6, pillarH: 3.3, radScale: 1.02, sides: 8, rot: Math.PI / 8, baseColor: 0x4d397e, trimColor: 0xf2c6ae, color: 0xb393ec, sea: 3 },
  { id: 14, kind: 'level', x: -3.8, y: 10.4, z: -21.2, pillarH: 4.5, radScale: 1.04, sides: 8, rot: Math.PI / 8, baseColor: 0x5b4087, trimColor: 0xf4cfbf, color: 0xc695e3, sea: 3 },
  { id: 15, kind: 'level', x: -0.8, y: 11.2, z: -23.8, pillarH: 3.5, radScale: 1.02, sides: 8, rot: Math.PI / 8, baseColor: 0x714785, trimColor: 0xf0c6a6, color: 0xd99fd6, sea: 3 },
  { id: 16, kind: 'level', x: 2.2,  y: 12.0, z: -26.4, pillarH: 4.7, radScale: 1.04, sides: 8, rot: Math.PI / 8, baseColor: 0x743b6e, trimColor: 0xffceb6, color: 0xe69bba, sea: 3 },
  { id: 17, kind: 'level', x: 5.2,  y: 12.8, z: -29.0, pillarH: 3.8, radScale: 1.04, sides: 8, rot: Math.PI / 8, baseColor: 0x583676, trimColor: 0xf0c3ad, color: 0xb78bd6, sea: 3 },
  { id: 18, kind: 'level', x: 8.2,  y: 13.6, z: -31.6, pillarH: 5.2, radScale: 1.12, sides: 8, rot: Math.PI / 8, baseColor: 0x453064, trimColor: 0xf9cf91, color: 0xb08fe9, sea: 3 },

  // === 雲端背景奇觀｜聖域城堡（保留宏偉風景與 Ω 銘牌，不作為考題關卡） ===
  { id: 19, kind: 'landmark', x: 0.8,  y: 17.6, z: -42.2, pillarH: 8.8, radScale: 2.02, sides: 10, rot: Math.PI / 10, baseColor: 0x674459, trimColor: 0xf8d58f, color: 0xc6a77f, sea: 4 }
];

const STAR_GATES_3D = [
  { id: 'gate_1', fromId: 6,  toId: 7,  reqStars: 10, label: '星門 I→II' },
  { id: 'gate_2', fromId: 12, toId: 13, reqStars: 20, label: '星門 II→III' }
];

export { HEX_NODES_3D, SEA_CAMERA_CENTERS_3D, STAR_GATES_3D };
