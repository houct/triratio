import { shuffle } from '../../utils/shuffle.js';

// ==================== 第 13 關組件：幻夜拆彈專家（廣義角知一求一・三區解鎖 × 紅藍剪線） ====================
const LV13_QUAD_LAYOUT = [2, 1, 3, 4]; // 田字型嚴格對應直角坐標：左上 II、右上 I、左下 III、右下 IV
const LV13_QUAD_ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
const LV13_QUAD_SIGN_HINT = {
  1: '第 I 象限（x > 0, y > 0）',
  2: '第 II 象限（x < 0, y > 0）',
  3: '第 III 象限（x < 0, y < 0）',
  4: '第 IV 象限（x > 0, y < 0）'
};

const lv13SameSet = (arrA, arrB) => {
  if (!arrA || !arrB || arrA.length !== arrB.length) return false;
  const setB = new Set(arrB);
  return arrA.every(v => setB.has(v));
};

const lv13RatioStr = (num, den) => (String(den) === '1' ? String(num) : `${num}/${den}`);

const generateLevel13Question = (phase, bagState = null) => {
  // 每四題輪完四象限，避免由題庫習慣排除第一象限。
  const allQuads = [1, 2, 3, 4];
  const usedQuads = new Set(bagState?.usedQuads || []);
  let availQuads = allQuads.filter(q => !usedQuads.has(q));
  if (availQuads.length === 0) {
    availQuads = allQuads.filter(q => q !== bagState?.lastQuad);
    if (bagState) bagState.usedQuads = [];
  }
  const quad = availQuads[Math.floor(Math.random() * availQuads.length)];
  if (bagState) {
    bagState.lastQuad = quad;
    bagState.usedQuads = [...(bagState.usedQuads || []), quad];
  }

  // 三階段邊長池（家族防連題重複；P2 固定 1 題整數三元數 ＋ 1 題不有理化簡易根號）
  const intP0 = [
    { family: '345', a: '3', b: '4', c: '5' },
    { family: '345', a: '4', b: '3', c: '5' }
  ];
  const intP1 = [
    { family: '345', a: '3', b: '4', c: '5' },
    { family: '345', a: '4', b: '3', c: '5' },
    { family: '51213', a: '5', b: '12', c: '13' },
    { family: '51213', a: '12', b: '5', c: '13' }
  ];
  const intP2 = [
    { family: '51213', a: '5', b: '12', c: '13' },
    { family: '51213', a: '12', b: '5', c: '13' },
    { family: '81517', a: '8', b: '15', c: '17' },
    { family: '81517', a: '15', b: '8', c: '17' }
  ];
  const rootP2 = [
    { family: 'r5_tan', a: '1', b: '2', c: '√5', allowedGiven: ['tan'] },
    { family: 'r10_tan', a: '1', b: '3', c: '√10', allowedGiven: ['tan'] },
    { family: 'r5_3', a: '2', b: '√5', c: '3', allowedGiven: ['cos'] },
    { family: 'r5_3', a: '√5', b: '2', c: '3', allowedGiven: ['sin'] },
    { family: 'r7_4', a: '3', b: '√7', c: '4', allowedGiven: ['cos'] },
    { family: 'r7_4', a: '√7', b: '3', c: '4', allowedGiven: ['sin'] }
  ];

  let rawPool = phase === 0 ? intP0 : phase === 1 ? intP1 : intP2;
  if (phase === 2) {
    if (bagState && !Array.isArray(bagState.p2RootOrder)) {
      bagState.p2RootOrder = Math.random() < 0.5 ? [false, true] : [true, false];
      bagState.p2Idx = 0;
    }
    const wantRoot = bagState
      ? bagState.p2RootOrder[bagState.p2Idx % bagState.p2RootOrder.length]
      : Math.random() < 0.5;
    if (bagState) bagState.p2Idx = (bagState.p2Idx || 0) + 1;
    rawPool = wantRoot ? rootP2 : intP2;
  }

  let filteredPool = rawPool.filter(item => item.family !== bagState?.lastFamily);
  if (filteredPool.length === 0) filteredPool = rawPool;
  const t = filteredPool[Math.floor(Math.random() * filteredPool.length)];
  if (bagState) bagState.lastFamily = t.family;

  const sx = (quad === 1 || quad === 4) ? 1 : -1;
  const sy = (quad === 1 || quad === 2) ? 1 : -1;

  // 第 I、IV 象限給 cos > 0，配合上、下半圓判斷唯一交集。
  let givenPool = phase === 0
    ? (quad === 1 || quad === 4 ? ['cos'] : ['sin', 'cos'])
    : (t.allowedGiven || ['sin', 'cos', 'tan']);
  const givenFunc = givenPool[Math.floor(Math.random() * givenPool.length)];
  const targetCands = ['sin', 'cos', 'tan'].filter(f => f !== givenFunc);
  const targetFunc = targetCands[Math.floor(Math.random() * targetCands.length)];

  const getFuncMeta = (fn) => {
    if (fn === 'sin') return { absStr: lv13RatioStr(t.b, t.c), sign: sy };
    if (fn === 'cos') return { absStr: lv13RatioStr(t.a, t.c), sign: sx };
    return { absStr: lv13RatioStr(t.b, t.a), sign: sx * sy };
  };
  const givenMeta = getFuncMeta(givenFunc);
  const targetMeta = getFuncMeta(targetFunc);

  const givenValStr = `${givenMeta.sign < 0 ? '-' : ''}${givenMeta.absStr}`;
  const absTargetStr = targetMeta.absStr;
  const targetSign = targetMeta.sign;
  const signedAnsStr = `${targetSign < 0 ? '-' : ''}${absTargetStr}`;

  const getSignQuads = (fn, sign) => {
    if (fn === 'sin') return sign > 0 ? [1, 2] : [3, 4];
    if (fn === 'cos') return sign > 0 ? [1, 4] : [2, 3];
    return sign > 0 ? [1, 3] : [2, 4];
  };

  const cond1Quads = getSignQuads(givenFunc, givenMeta.sign);
  const cond1Label = `${givenFunc} θ ${givenMeta.sign > 0 ? '> 0' : '< 0'}`;

  const quadRoman = LV13_QUAD_ROMAN[quad];
  const intersectOk = (qArr) => {
    const inter = qArr.filter(q => cond1Quads.includes(q));
    return inter.length === 1 && inter[0] === quad;
  };

  // 三階段純真交集條件二：P0 半圓角度區間 → P1 單函數正負 → P2 雙函數乘積不等式
  const p0Cands = [
    { promptText: '0° < θ < 180°', label: '0° < θ < 180°', quads: [1, 2] },
    { promptText: '90° < θ < 270°', label: '90° < θ < 270°', quads: [2, 3] },
    { promptText: '180° < θ < 360°', label: '180° < θ < 360°', quads: [3, 4] }
  ];
  const p1Cands = [
    { promptText: 'sin θ > 0', label: 'sin θ > 0', quads: [1, 2] },
    { promptText: 'sin θ < 0', label: 'sin θ < 0', quads: [3, 4] },
    { promptText: 'cos θ > 0', label: 'cos θ > 0', quads: [1, 4] },
    { promptText: 'cos θ < 0', label: 'cos θ < 0', quads: [2, 3] },
    { promptText: 'tan θ > 0', label: 'tan θ > 0', quads: [1, 3] },
    { promptText: 'tan θ < 0', label: 'tan θ < 0', quads: [2, 4] }
  ];
  const p2Cands = [
    { promptText: 'sin θ · cos θ > 0', label: 'sinθ·cosθ > 0', quads: [1, 3] },
    { promptText: 'sin θ · cos θ < 0', label: 'sinθ·cosθ < 0', quads: [2, 4] },
    { promptText: 'sin θ · tan θ > 0', label: 'sinθ·tanθ > 0', quads: [1, 4] },
    { promptText: 'sin θ · tan θ < 0', label: 'sinθ·tanθ < 0', quads: [2, 3] },
    { promptText: 'cos θ · tan θ > 0', label: 'cosθ·tanθ > 0', quads: [1, 2] },
    { promptText: 'cos θ · tan θ < 0', label: 'cosθ·tanθ < 0', quads: [3, 4] }
  ];

  const stagePool = phase === 0 ? p0Cands : phase === 1 ? p1Cands : p2Cands;
  const validCond2 = stagePool.filter(c => !lv13SameSet(c.quads, cond1Quads) && intersectOk(c.quads));
  const fallbackCond2 = p1Cands.filter(c => !lv13SameSet(c.quads, cond1Quads) && intersectOk(c.quads));
  const finalPool = validCond2.length > 0 ? validCond2 : fallbackCond2;
  const cond2 = finalPool[Math.floor(Math.random() * finalPool.length)];

  // 第一區（絕對值）4 選項：必含正確值＋高品質干擾比值（支援簡易根號不有理化）
  const absCandPool = [
    absTargetStr,
    givenMeta.absStr,
    lv13RatioStr(t.a, t.c),
    lv13RatioStr(t.b, t.c),
    lv13RatioStr(t.b, t.a),
    lv13RatioStr(t.a, t.b),
    lv13RatioStr(t.c, t.a),
    lv13RatioStr(t.c, t.b)
  ];
  const absSet = new Set([absTargetStr]);
  for (const s of absCandPool) {
    if (absSet.size >= 4) break;
    absSet.add(s);
  }
  const absOptions = shuffle(absSet);

  // 開蓋紅藍雙線（隨機分配正負，避免背顏色）
  const redIsPos = Math.random() < 0.5;
  const wires = [
    {
      id: 'red',
      color: 'red',
      name: '紅線',
      sign: redIsPos ? 1 : -1,
      valStr: redIsPos ? absTargetStr : `-${absTargetStr}`
    },
    {
      id: 'blue',
      color: 'blue',
      name: '藍線',
      sign: redIsPos ? -1 : 1,
      valStr: redIsPos ? `-${absTargetStr}` : absTargetStr
    }
  ];

  const signWord = targetSign > 0 ? '正 (+)' : '負 (−)';
  const tip = `${LV13_QUAD_SIGN_HINT[quad]} 中 ${targetFunc} θ 為${signWord}，應剪 ${signedAnsStr}！`;

  return {
    key: `lv13_bomb_${quad}_${t.a}_${t.b}_${givenFunc}_${targetFunc}_${Date.now()}`,
    phase,
    quad,
    quadRoman,
    triple: t,
    givenFunc,
    givenValStr,
    targetFunc,
    absTargetStr,
    targetSign,
    signedAnsStr,
    absOptions,
    cond1Label,
    cond1Quads,
    cond2Prompt: cond2.promptText,
    cond2Label: cond2.label,
    cond2Quads: cond2.quads,
    wires,
    tip
  };
};

export { LV13_QUAD_LAYOUT, LV13_QUAD_ROMAN, LV13_QUAD_SIGN_HINT, generateLevel13Question, lv13SameSet };

export function reviewZone(q, magnitude, first, second) {
  if (magnitude !== q.absTargetStr) return '① 絕對值　先忽略正負號，用三邊比求 ' + q.targetFunc + ' 的大小。';
  if (!lv13SameSet(first, q.cond1Quads)) return '② 已知比值　找出符合 ' + q.cond1Label + ' 的兩個象限。';
  if (!lv13SameSet(second, q.cond2Quads)) {
    return '③ 附加條件　' + (q.phase === 2 ? '乘積為正時兩因子同號，為負時異號。' : '找出符合 ' + q.cond2Label + ' 的兩個象限。');
  }
  return '';
}

export function canUnlock(q, magnitude, first, second) {
  return magnitude === q.absTargetStr && lv13SameSet(first, q.cond1Quads) && lv13SameSet(second, q.cond2Quads);
}
