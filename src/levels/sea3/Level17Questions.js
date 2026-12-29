export function cosineTask(mode, identify = false) {
  const side = mode === 'side';
  return {
    goal: side ? '求邊長 x' : '反求 cos θ',
    setup: identify ? '只點 θ 的對邊，兩條鄰邊會自動填入。' : side ? '點選兩條鄰邊和夾角，順序不限。' : '點選兩條鄰邊和 θ 的對邊，對邊放在減號後。',
    finish: side ? '代入夾角的餘弦值，算出 x² 再開根號求邊長 x。' : '用分子除以分母，注意正負號，選出 cos θ。'
  };
}

import { fromSides } from '../../utils/lessonGeometry.js';

// ==================== 第 17 關組件：餘弦定理公式填空（直覺幾何點選代入 ＋ P2 輕量心算） ====================
// 幾何結構：p0, p1, p2 三頂點；邊 id: 'e01'(p0-p1), 'e12'(p1-p2), 'e20'(p2-p0)；角 id: 'v0', 'v1', 'v2'
// 對邊對應：v0 ↔ e12, v1 ↔ e20, v2 ↔ e01


const LV17_COS_P1_SIDE = [
  {
    id: 'c1_s1', mode: 'side',
    edges: [
      { id: 'e01', label: '8', role: 'adj' },
      { id: 'e20', label: '5', role: 'adj' },
      { id: 'e12', label: 'x', role: 'unknown' }
    ],
    angles: [
      { id: 'v0', label: '120°', role: 'inc' },
      { id: 'v1', label: 'β', role: 'decoy' }
    ],
    formula: 'x² = 5² + 8² − 2·5·8·cos 120°（必須用 x 的對角 120°，不能誤選旁邊的 β！）'
  },
  {
    id: 'c1_s2', mode: 'side',
    edges: [
      { id: 'e01', label: 'x', role: 'unknown' },
      { id: 'e12', label: '6', role: 'adj' },
      { id: 'e20', label: '9', role: 'adj' }
    ],
    angles: [
      { id: 'v2', label: '60°', role: 'inc' },
      { id: 'v0', label: 'β', role: 'decoy' }
    ],
    formula: 'x² = 6² + 9² − 2·6·9·cos 60°（β 不是邊 6 與 9 的夾角，要選 x 的對角 60°！）'
  }
].map(fromSides);

const LV17_COS_P1_COS = [
  {
    id: 'c1_c1', mode: 'cos',
    edges: [
      { id: 'e01', label: '7', role: 'opp' },
      { id: 'e12', label: '5', role: 'adj' },
      { id: 'e20', label: '3', role: 'adj' }
    ],
    angles: [
      { id: 'v2', label: 'θ', role: 'target' }
    ],
    formula: 'cos θ = (3² + 5² − 7²) / (2·3·5)（減號後永遠放 θ 的對邊 7！）'
  },
  {
    id: 'c1_c3', mode: 'cos',
    edges: [{ id: 'e01', label: '3', role: 'adj' }, { id: 'e12', label: '4', role: 'adj' }, { id: 'e20', label: '5', role: 'opp' }],
    angles: [{ id: 'v1', label: 'θ', role: 'target' }],
    formula: 'cos θ = (3² + 4² − 5²) / (2·3·4)。減去的是 θ 正對的邊長平方。'
  },
  {
    id: 'c1_c2', mode: 'cos',
    edges: [
      { id: 'e01', label: '8', role: 'adj' },
      { id: 'e20', label: '5', role: 'adj' },
      { id: 'e12', label: '7', role: 'opp' }
    ],
    angles: [
      { id: 'v0', label: 'θ', role: 'target' }
    ],
    formula: 'cos θ = (5² + 8² − 7²) / (2·5·8)（夾住 θ 的 5、8 在前面與分母，對邊 7 在減號後！）'
  }
].map(fromSides);

const LV17_COS_P2 = [
  {
    id: 'c2_1', mode: 'side', needCalc: true,
    edges: [
      { id: 'e01', label: '3', role: 'adj' },
      { id: 'e20', label: '2', role: 'adj' },
      { id: 'e12', label: 'x', role: 'unknown' }
    ],
    angles: [
      { id: 'v0', label: '60°', role: 'inc' }
    ],
    cosHint: 'cos 60° = ½',
    ans: '√7',
    opts: ['√7', '√19', '√13', '5'],
    formula: 'x² = 2² + 3² − 2·2·3·(½) = 4 + 9 − 6 = 7 ⇒ x = √7！'
  },
  {
    id: 'c2_2', mode: 'side', needCalc: true,
    edges: [
      { id: 'e01', label: 'x', role: 'unknown' },
      { id: 'e12', label: '3', role: 'adj' },
      { id: 'e20', label: '5', role: 'adj' }
    ],
    angles: [
      { id: 'v2', label: '120°', role: 'inc' }
    ],
    cosHint: 'cos 120° = −½',
    ans: '7',
    opts: ['7', '√19', '8', '√34'],
    formula: 'x² = 3² + 5² − 2·3·5·(−½) = 9 + 25 + 15 = 49 ⇒ x = 7！'
  },
  {
    id: 'c2_3', mode: 'side', needCalc: true,
    edges: [
      { id: 'e01', label: '2', role: 'adj' },
      { id: 'e20', label: '1', role: 'adj' },
      { id: 'e12', label: 'x', role: 'unknown' }
    ],
    angles: [
      { id: 'v0', label: '60°', role: 'inc' }
    ],
    cosHint: 'cos 60° = ½',
    ans: '√3',
    opts: ['√3', '√7', '√5', '2'],
    formula: 'x² = 1² + 2² − 2·1·2·(½) = 1 + 4 − 2 = 3 ⇒ x = √3！'
  },
  {
    id: 'c2_4', mode: 'side', needCalc: true,
    edges: [
      { id: 'e01', label: '4', role: 'adj' },
      { id: 'e20', label: '3', role: 'adj' },
      { id: 'e12', label: 'x', role: 'unknown' }
    ],
    angles: [
      { id: 'v0', label: '90°', role: 'inc' }
    ],
    cosHint: 'cos 90° = 0',
    ans: '5',
    opts: ['5', '√7', '7', '√13'],
    formula: 'x² = 3² + 4² − 2·3·4·0 = 25 ⇒ x = 5（90° 時餘弦定理直接退化成畢氏定理！）'
  },
  // 新形態：SSS 給三邊反求 cos θ 心算（鈍角 −1/2 與銳角 +1/2）
  {
    id: 'c2_right', mode: 'cos', needCalc: true, transfer: true,
    edges: [{ id: 'e01', label: '3', role: 'adj' }, { id: 'e12', label: '4', role: 'adj' }, { id: 'e20', label: '5', role: 'opp' }],
    angles: [{ id: 'v1', label: 'θ', role: 'target' }],
    cosHint: '分子 = 3² + 4² − 5²',
    ans: '0', opts: ['0', '3/5', '4/5', '1/2'],
    formula: '3² + 4² = 5²，分子為 0。因此 cos θ = 0，θ 為直角。'
  },
  {
    id: 'c2_switch', mode: 'cos', needCalc: true, transfer: true,
    edges: [{ id: 'e01', label: '3', role: 'adj' }, { id: 'e12', label: '4', role: 'opp' }, { id: 'e20', label: '5', role: 'adj' }],
    angles: [{ id: 'v0', label: 'θ', role: 'target' }],
    cosHint: '分子 = 3² + 5² − 4²',
    ans: '3/5', opts: ['0', '3/5', '4/5', '-3/5'],
    formula: 'θ 正對邊 4，cos θ = (3² + 5² − 4²) / (2·3·5) = 3/5。'
  },
  {
    id: 'c2_5', mode: 'cos', needCalc: true,
    edges: [
      { id: 'e01', label: '7', role: 'opp' },
      { id: 'e12', label: '5', role: 'adj' },
      { id: 'e20', label: '3', role: 'adj' }
    ],
    angles: [
      { id: 'v2', label: 'θ', role: 'target' }
    ],
    cosHint: '分子 = 3² + 5² − 7²',
    ans: '-1/2',
    opts: ['-1/2', '1/2', '-1/3', '1/3'],
    formula: 'cos θ = (9 + 25 − 49) / (2·3·5) = −15 / 30 = −½（θ = 120° 鈍角！）'
  },
  {
    id: 'c2_6', mode: 'cos', needCalc: true,
    edges: [
      { id: 'e01', label: '8', role: 'adj' },
      { id: 'e20', label: '3', role: 'adj' },
      { id: 'e12', label: '7', role: 'opp' }
    ],
    angles: [
      { id: 'v0', label: 'θ', role: 'target' }
    ],
    cosHint: '分子 = 3² + 8² − 7²',
    ans: '1/2',
    opts: ['1/2', '-1/2', '1/4', '3/4'],
    formula: 'cos θ = (9 + 64 − 49) / (2·3·8) = 24 / 48 = ½（θ = 60° 銳角！）'
  }
].map(fromSides);

// P0 物理探索：拖曳光臂張合夾角 C（30°~150°, 15° 吸附），親眼看見「餘弦定理 ＝ 畢氏定理 ± 角度修正項」
const LV17_COS_P0_EXPLORE = [
  {
    id: 'ce0_1',
    kind: 'pythagoras',
    a: 4,
    b: 3,
    initDeg: 45,
    targetDeg: 90,
    formula: '當 C = 90° 時 cos 90° = 0，修正項 −2ab·cos C 歸零 ⇒ c² = 4² + 3² = 25（退化成畢氏定理 c = 5）！'
  },
  {
    id: 'ce0_2',
    kind: 'obtuse',
    a: 4,
    b: 3,
    initDeg: 60,
    targetDeg: 120,
    formula: '鈍角 cos 120° = −½ 負負得正！c² = 16 + 9 − 2·4·3·(−½) = 37 ⇒ c = √37 ≈ 6.1（比 5 更長）！'
  }
];

export { LV17_COS_P0_EXPLORE, LV17_COS_P1_COS, LV17_COS_P1_SIDE, LV17_COS_P2 };
