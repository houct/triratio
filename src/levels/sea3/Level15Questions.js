import { fromSides } from '../../utils/lessonGeometry.js';

// ==================== 第 15 關組件：三角形面積公式填空（Δ = ½ab sin C｜圖形對位 × 零紙筆心算） ====================
// ==================== 第 15 關組件：面積公式殿堂（P0 物理旋轉探索高 h ＋ P1/P2 不限順序點／拖公式填空與銳鈍角心算） ====================
const LV15_AREA_P0_MAX = [
  { id: 'ap0_max1', kind: 'drag_max', a: 6, b: 4, initDeg: 30, targetDeg: 90, formula: '夾角 90° 時高 h = 4 達最大 ⇒ 最大面積 Δ = ½ × 6 × 4 × sin 90° = 12' },
  { id: 'ap0_max2', kind: 'drag_max', a: 8, b: 5, initDeg: 135, targetDeg: 90, formula: '夾角 90° 時高 h = 5 達最大 ⇒ 最大面積 Δ = ½ × 8 × 5 × sin 90° = 20' }
];
const LV15_AREA_P0_SUPP = [
  { id: 'ap0_sup1', kind: 'drag_supp', a: 6, b: 4, refDeg: 30, initDeg: 75, targetDeg: 150, formula: 'sin 150° = sin 30° = ½，兩三角形等底等高 ⇒ 面積完全相等（Δ = 6）！' },
  { id: 'ap0_sup2', kind: 'drag_supp', a: 6, b: 4, refDeg: 60, initDeg: 90, targetDeg: 120, formula: 'sin 120° = sin 60° = √3/2，兩三角形等底等高 ⇒ 面積完全相等（Δ = 6√3）！' },
  { id: 'ap0_sup3', kind: 'drag_supp', a: 8, b: 4, refDeg: 45, initDeg: 90, targetDeg: 135, formula: 'sin 135° = sin 45° = √2/2，兩三角形等底等高 ⇒ 面積完全相等（Δ = 8√2）！' }
];
const LV15_AREA_P1 = [
  {
    id: 'af1_compare120', identify: true,
    edges: [{ idx: 0, label: '7', ok: false }, { idx: 1, label: '3', ok: true }, { idx: 2, label: '5', ok: true }],
    angles: [{ v: 2, deg: '120°', ok: true }],
    hintEdge: '7 在 120° 的對面。從角的頂點，沿著兩條射線找夾邊。',
    formula: 'Δ = ½ × 3 × 5 × sin 120°。若把夾角換成 60°，高度不變，面積也相同。'
  },
  {
    id: 'af1_compare60', identify: true,
    edges: [{ idx: 0, label: '5', ok: true }, { idx: 1, label: '7', ok: false }, { idx: 2, label: '8', ok: true }],
    angles: [{ v: 1, deg: '60°', ok: true }],
    hintEdge: '找兩條在 60° 頂點相接的邊。7 在這個角的對面。',
    formula: '邊 5 與 8 夾住 60°，因此 Δ = ½ × 5 × 8 × sin 60°。'
  },
  {
    id: 'af1_1',
    edges: [
      { idx: 0, label: '9', ok: true },
      { idx: 1, label: '6', ok: true },
      { idx: 2, label: 'd', ok: false }
    ],
    angles: [
      { v: 0, deg: '60°', ok: true }
    ],
    hintEdge: 'd 在已知角的對面，請找與已知角相接的兩條邊。',
    formula: '夾住 60° 的兩邊為 6、9 ⇒ Δ = ½ × 6 × 9 × sin 60°'
  },
  {
    id: 'af1_2',
    edges: [
      { idx: 0, label: '10', ok: true },
      { idx: 2, label: '7', ok: true }
    ],
    angles: [
      { v: 1, deg: '50°', ok: true },
      { v: 0, deg: 'β', ok: false }
    ],
    hintAngle: 'β 沒有同時接觸兩條已知邊。請找它們相交的頂點。',
    formula: '10 與 7 的夾角是 50° ⇒ Δ = ½ × 10 × 7 × sin 50°'
  },
  {
    id: 'af1_3',
    edges: [
      { idx: 0, label: '6', ok: true },
      { idx: 1, label: '5', ok: true },
      { idx: 2, label: 'd', ok: false }
    ],
    angles: [
      { v: 0, deg: '120°', ok: true }
    ],
    hintEdge: 'd 在已知角的對面，請找與已知角相接的兩條邊。',
    formula: '夾住 120° 的兩邊為 5、6 ⇒ Δ = ½ × 5 × 6 × sin 120°'
  },
  {
    id: 'af1_4',
    edges: [
      { idx: 1, label: '8', ok: true },
      { idx: 2, label: '7', ok: true }
    ],
    angles: [
      { v: 2, deg: '75°', ok: true },
      { v: 1, deg: 'β', ok: false }
    ],
    hintAngle: 'β 沒有同時接觸兩條已知邊。請找它們相交的頂點。',
    formula: '8 與 7 的夾角在頂端 75° ⇒ Δ = ½ × 8 × 7 × sin 75°'
  },
  {
    id: 'af1_5',
    edges: [
      { idx: 0, label: '11', ok: true },
      { idx: 2, label: '6', ok: true }
    ],
    angles: [
      { v: 1, deg: '65°', ok: true },
      { v: 2, deg: 'β', ok: false }
    ],
    hintAngle: 'β 沒有同時接觸兩條已知邊。請找它們相交的頂點。',
    formula: '鎖定 11、6 與其夾角 65° ⇒ Δ = ½ × 11 × 6 × sin 65°'
  }
].map(fromSides);
// P2 固定抽 1 題銳角（30°/45°/60°）＋ 1 題鈍角補角（120°/135°/150°），呼應 P0 補角同面積直覺
const LV15_AREA_P2_ACUTE = [
  {
    id: 'af2_a1',
    edges: [
      { idx: 0, label: '6', ok: true },
      { idx: 1, label: '4', ok: true }
    ],
    angles: [
      { v: 0, deg: '30°', ok: true },
      { v: 1, deg: 'β', ok: false }
    ],
    ans: '6',
    opts: ['6', '12', '6√3', '24'],
    hintAngle: 'β 沒有同時接觸兩條已知邊。請找它們相交的頂點。',
    formula: 'Δ = ½ × 4 × 6 × sin 30° = 12 × ½ = 6'
  },
  {
    id: 'af2_a2',
    edges: [
      { idx: 0, label: '4', ok: true },
      { idx: 1, label: '4', ok: true },
      { idx: 2, label: 'd', ok: false }
    ],
    angles: [
      { v: 0, deg: '60°', ok: true }
    ],
    ans: '4√3',
    opts: ['4', '4√3', '8', '8√3'],
    hintEdge: 'd 在已知角的對面，請找與已知角相接的兩條邊。',
    formula: 'sin 60° = √3/2 ⇒ Δ = ½ × 4 × 4 × (√3/2) = 4√3'
  },
  {
    id: 'af2_a3',
    edges: [
      { idx: 0, label: '6', ok: true },
      { idx: 1, label: '4', ok: true }
    ],
    angles: [
      { v: 0, deg: '45°', ok: true },
      { v: 2, deg: 'β', ok: false }
    ],
    ans: '6√2',
    opts: ['6', '6√2', '12√2', '6√3'],
    hintAngle: 'β 沒有同時接觸兩條已知邊。請找它們相交的頂點。',
    formula: 'sin 45° = √2/2 ⇒ Δ = ½ × 6 × 4 × (√2/2) = 6√2'
  }
].map(fromSides);
const LV15_AREA_P2_OBTUSE = [
  {
    id: 'af2_o1',
    edges: [
      { idx: 0, label: '6', ok: true },
      { idx: 1, label: '4', ok: true },
      { idx: 2, label: 'd', ok: false }
    ],
    angles: [
      { v: 0, deg: '150°', ok: true }
    ],
    ans: '6',
    opts: ['3', '6', '6√3', '12'],
    hintEdge: 'd 在已知角的對面，請找與已知角相接的兩條邊。',
    formula: 'sin 150° = sin 30° = ½ ⇒ Δ = ½ × 6 × 4 × ½ = 6'
  },
  {
    id: 'af2_o2',
    edges: [
      { idx: 0, label: '8', ok: true },
      { idx: 1, label: '4', ok: true }
    ],
    angles: [
      { v: 0, deg: '120°', ok: true },
      { v: 1, deg: 'β', ok: false }
    ],
    ans: '8√3',
    opts: ['8', '8√3', '16', '16√3'],
    hintAngle: 'β 沒有同時接觸兩條已知邊。請找它們相交的頂點。',
    formula: 'sin 120° = sin 60° = √3/2 ⇒ Δ = ½ × 8 × 4 × (√3/2) = 8√3'
  },
  {
    id: 'af2_o3',
    edges: [
      { idx: 0, label: '6', ok: true },
      { idx: 1, label: '4', ok: true }
    ],
    angles: [
      { v: 0, deg: '135°', ok: true },
      { v: 1, deg: 'β', ok: false }
    ],
    ans: '6√2',
    opts: ['6', '6√2', '12', '6√3'],
    hintAngle: 'β 沒有同時接觸兩條已知邊。請找它們相交的頂點。',
    formula: 'sin 135° = sin 45° = √2/2 ⇒ Δ = ½ × 6 × 4 × (√2/2) = 6√2'
  }
].map(fromSides);

export { LV15_AREA_P0_MAX, LV15_AREA_P0_SUPP, LV15_AREA_P1, LV15_AREA_P2_ACUTE, LV15_AREA_P2_OBTUSE };
