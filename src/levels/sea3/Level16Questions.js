import { fromSines } from '../../utils/lessonGeometry.js';

// ==================== 第 16 關組件：正弦定理公式填空（a/sinA = b/sinB = 2R｜對邊對角對位 × 零紙筆心算） ====================
const LV16_SINE_P0 = [
  {
    id: 'sf0_1', mode: 'ratio',
    givenNum: '6', givenDen: '30°', givenEdgeIdx: 2, givenAngV: 0,
    // edges: 0=AB(對C), 1=AC(對B), 2=BC(對A)
    edges: [
      { idx: 2, label: '6', ok: false, isGiven: true },
      { idx: 1, label: 'x', ok: true }
    ],
    angles: [
      { v: 0, deg: '30°', ok: false, isGiven: true },
      { v: 1, deg: '45°', ok: true },
      { v: 2, deg: '105°', ok: false }
    ],
    hintAngle: '105° 的對邊是底邊，不是 x 喔！請找 x 正對面的 45°！',
    formula: 'x 的對角是 45° ⇒ 6 / sin 30° = x / sin 45°'
  },
  {
    id: 'sf0_2', mode: 'ratio',
    givenNum: '8', givenDen: '60°', givenEdgeIdx: 1, givenAngV: 1,
    edges: [
      { idx: 1, label: '8', ok: false, isGiven: true },
      { idx: 0, label: 'x', ok: true }
    ],
    angles: [
      { v: 1, deg: '60°', ok: false, isGiven: true },
      { v: 2, deg: '70°', ok: true },
      { v: 0, deg: '50°', ok: false }
    ],
    hintAngle: '50° 的對邊在右側，不是底邊 x！請點 x 正對面的頂角 70°！',
    formula: '底邊 x 的對角是頂角 70° ⇒ 8 / sin 60° = x / sin 70°'
  },
  {
    id: 'sf0_3', mode: 'ratio',
    givenNum: '10', givenDen: '120°', givenEdgeIdx: 2, givenAngV: 0,
    edges: [
      { idx: 2, label: '10', ok: false, isGiven: true },
      { idx: 1, label: 'x', ok: true }
    ],
    angles: [
      { v: 0, deg: '120°', ok: false, isGiven: true },
      { v: 1, deg: '30°', ok: true },
      { v: 2, deg: '30°(頂)', ok: false }
    ],
    hintAngle: '頂角的對邊是底邊，不是左側的 x！請點 x 正對面的右角 30°！',
    formula: 'x 的對角是右角 30° ⇒ 10 / sin 120° = x / sin 30°'
  }
].map(fromSines);
const LV16_SINE_P1 = [
  {
    id: 'sf1_1', mode: '2R',
    edges: [
      { idx: 2, label: '8', ok: true },
      { idx: 0, label: '9', ok: false }
    ],
    angles: [
      { v: 0, deg: '45°', ok: true }
    ],
    hintEdge: '底邊 9 沒有給出對角（頂角）喔！請選與 45° 互相正對的邊 8！',
    formula: '邊 8 與 45° 互為對邊對角 ⇒ 8 / sin 45° = 2R'
  },
  {
    id: 'sf1_2', mode: '2R',
    edges: [
      { idx: 1, label: '6√3', ok: true },
      { idx: 2, label: 'b', ok: false }
    ],
    angles: [
      { v: 1, deg: '60°', ok: true },
      { v: 2, deg: '70°', ok: false }
    ],
    hintEdge: '邊 b 沒有給出它的對角！請選與 60° 正對的邊 6√3！',
    hintAngle: '70° 正對的是底邊（未知），請選與 6√3 正對的 60°！',
    formula: '邊 6√3 與 60° 互為對邊對角 ⇒ 6√3 / sin 60° = 2R'
  },
  {
    id: 'sf1_3', mode: '2R',
    edges: [
      { idx: 0, label: '10', ok: true },
      { idx: 1, label: 'b', ok: false }
    ],
    angles: [
      { v: 2, deg: '50°', ok: true },
      { v: 0, deg: '65°', ok: false }
    ],
    hintEdge: 'b 的對角（右角）未知喔！請選有對角 50° 的底邊 10！',
    hintAngle: '65° 正對的是右側未知邊，請選底邊 10 的對角 50°！',
    formula: '底邊 10 與頂角 50° 互為對邊對角 ⇒ 10 / sin 50° = 2R'
  }
].map(fromSines);
const LV16_SINE_P2 = [
  {
    id: 'sf2_1', mode: '2R',
    edges: [
      { idx: 2, label: '6', ok: true },
      { idx: 0, label: '7', ok: false }
    ],
    angles: [
      { v: 0, deg: '30°', ok: true }
    ],
    askLabel: 'R',
    ans: '6',
    opts: ['3', '6', '12', '6√2'],
    hintEdge: '底邊 7 沒有對角，請選與 30° 正對的邊 6！',
    formula: '6 / sin 30° = 12 = 2R ⇒ 外接圓半徑 R = 6'
  },
  {
    id: 'sf2_2', mode: '2R',
    edges: [
      { idx: 1, label: '4√2', ok: true },
      { idx: 0, label: '5', ok: false }
    ],
    angles: [
      { v: 1, deg: '45°', ok: true }
    ],
    askLabel: 'R',
    ans: '4',
    opts: ['4', '4√2', '8', '2√2'],
    hintEdge: '底邊 5 沒有給頂角，請選與 45° 正對的邊 4√2！',
    formula: '4√2 / sin 45° = 8 = 2R ⇒ 外接圓半徑 R = 4'
  },
  {
    id: 'sf2_3', mode: 'ratio',
    givenNum: '4', givenDen: '30°', givenEdgeIdx: 2, givenAngV: 0,
    edges: [
      { idx: 2, label: '4', ok: false, isGiven: true },
      { idx: 1, label: 'x', ok: true }
    ],
    angles: [
      { v: 0, deg: '30°', ok: false, isGiven: true },
      { v: 1, deg: '45°', ok: true }
    ],
    askLabel: 'x',
    ans: '4√2',
    opts: ['2√2', '4√2', '4√3', '8'],
    formula: '4 / sin 30° = 8 ⇒ x = 8 × sin 45° = 4√2'
  },
  {
    id: 'sf2_4', mode: 'ratio',
    givenNum: '6', givenDen: '30°', givenEdgeIdx: 2, givenAngV: 0,
    edges: [
      { idx: 2, label: '6', ok: false, isGiven: true },
      { idx: 1, label: 'x', ok: true }
    ],
    angles: [
      { v: 0, deg: '30°', ok: false, isGiven: true },
      { v: 1, deg: '60°', ok: true }
    ],
    askLabel: 'x',
    ans: '6√3',
    opts: ['3√3', '6√2', '6√3', '12'],
    formula: '6 / sin 30° = 12 ⇒ x = 12 × sin 60° = 6√3'
  },
  // 新形態 A：鈍角正弦定理（120° / 150°）
  {
    id: 'sf2_5', mode: '2R', variant: 'obtuse',
    edges: [
      { idx: 2, label: '6√3', ok: true },
      { idx: 0, label: '7', ok: false }
    ],
    angles: [
      { v: 0, deg: '120°', ok: true }
    ],
    askLabel: 'R',
    ans: '6',
    opts: ['3', '6', '12', '6√3'],
    hintEdge: '底邊 7 沒有給對角，請選與鈍角 120° 正對的邊 6√3！',
    formula: 'sin 120° = sin 60° = √3/2 ⇒ 6√3 / (√3/2) = 12 = 2R ⇒ R = 6'
  },
  {
    id: 'sf2_6', mode: 'ratio', variant: 'obtuse',
    givenNum: '6√3', givenDen: '120°', givenEdgeIdx: 2, givenAngV: 0,
    edges: [
      { idx: 2, label: '6√3', ok: false, isGiven: true },
      { idx: 0, label: 'x', ok: true }
    ],
    angles: [
      { v: 0, deg: '120°', ok: false, isGiven: true },
      { v: 2, deg: '45°', ok: true }
    ],
    askLabel: 'x',
    ans: '6√2',
    opts: ['3√2', '6√2', '6√3', '12'],
    formula: 'sin 120° = √3/2 ⇒ 6√3 / (√3/2) = 12 ⇒ x = 12 × sin 45° = 6√2'
  },
  // 新形態 B：已知外接圓半徑 R 反求對邊弦長 x（x = 2R · sin A）
  {
    id: 'sf2_7', mode: '2R', variant: 'knownR', knownR: 6,
    edges: [
      { idx: 1, label: 'x', ok: true },
      { idx: 0, label: '9', ok: false }
    ],
    angles: [
      { v: 1, deg: '60°', ok: true }
    ],
    askLabel: 'x',
    ans: '6√3',
    opts: ['3√3', '6', '6√3', '12'],
    hintEdge: '已知 R = 6，底邊 9 沒有給頂角，請選與 60° 正對的未知弦 x！',
    formula: 'x / sin 60° = 2R = 12 ⇒ x = 12 × (√3/2) = 6√3'
  },
  {
    id: 'sf2_8', mode: '2R', variant: 'knownR', knownR: 5,
    edges: [
      { idx: 2, label: 'x', ok: true },
      { idx: 0, label: '3', ok: false }
    ],
    angles: [
      { v: 0, deg: '150°', ok: true }
    ],
    askLabel: 'x',
    ans: '5',
    opts: ['5', '5√2', '5√3', '10'],
    hintEdge: '已知 R = 5，請選與鈍角 150° 正對的未知弦 x！',
    formula: 'x / sin 150° = 2R = 10 ⇒ x = 10 × ½ = 5'
  }
].map(fromSines);

// P0 物理探索：沿外接圓拖曳頂點 A，親眼見證「同弧圓周角不變」並拉出過圓心直徑 2R（Thales 直角定理導出 a/sinA = 2R）
const LV16_SINE_P0_EXPLORE = [
  {
    id: 'se0_1',
    kind: 'explore_2r',
    angA: 30,
    aLabel: '6',
    twoRLabel: '12',
    initTheta: 95,
    formula: '圓周角 A = 30° 恆不變！拉成直徑 2R 時成直角三角形 ⇒ sin 30° = 6 / 2R ⇒ 6 / sin 30° = 2R！'
  },
  {
    id: 'se0_2',
    kind: 'explore_2r',
    angA: 45,
    aLabel: '6√2',
    twoRLabel: '12',
    initTheta: 90,
    formula: '無論 A 移到圓周哪裡，∠A 永遠是 45°！過圓心成直徑 2R 時 ⇒ 6√2 / sin 45° = 2R！'
  }
];

export { LV16_SINE_P0, LV16_SINE_P0_EXPLORE, LV16_SINE_P1, LV16_SINE_P2 };
