import { ratioDefMap } from '../../data/ratios.js';
import { centerTriangleBoundingBox, computeOutwardMidPt } from '../../utils/geometry.js';
import { shuffle } from '../../utils/shuffle.js';

export const level3Thresholds = [3, 6, 9];
const names = { hyp: '斜邊', opp: '對邊', adj: '鄰邊' };
const funcs = ['sin', 'cos', 'tan'];
const pick = values => values[Math.floor(Math.random() * values.length)];
const families = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]];

// 前七題依序指定各組三元數可用的倍率。第 5、6 題各自抽題。
const scales = [
  [[1], [1]],
  [[2, 3], [2]],
  [[2, 3], [2]],
  [[1, 2, 3], [1, 2]],
  [[1, 2], [1]],
  [[2, 3], [1, 2]],
  [[1, 2, 3], [1, 2], [1, 2], [1, 2]]
];

// 和差只取三角比直接涉及的兩條邊。每列為分子、分母與可用倍率。
const differences = [
  [3, 4, [2, 3, 4]], [4, 5, [2, 3, 4]], [3, 5, [2, 3]],
  [12, 13, [2, 3]], [15, 17, [2]], [24, 25, [2]]
];
const sums = [
  [3, 4, [2, 3]], [3, 5, [2, 3]], [4, 5, [2, 3]],
  [5, 13, [2]], [12, 13, [2]], [8, 17, [2]]
];

function drawRatio(step, openingFunc) {
  if (step >= 7) {
    const [n, d, factors] = pick(step === 7 ? differences : sums);
    const [a, b, hyp] = families.find(t => t.includes(n) && t.includes(d));
    const targetFunc = d === hyp ? pick(['sin', 'cos']) : 'tan';
    const opp = targetFunc === 'cos' ? (n === a ? b : a) : n;
    return { targetFunc, k: pick(factors), baseMap: { opp, adj: opp === a ? b : a, hyp } };
  }
  const family = Math.floor(Math.random() * scales[step].length);
  const [a, b, hyp] = families[family];
  const [opp, adj] = shuffle([a, b]);
  return { targetFunc: openingFunc ?? pick(funcs), k: pick(scales[step][family]), baseMap: { opp, adj, hyp } };
}

function drawProblem(step, openingFunc) {
  const { targetFunc, k, baseMap } = drawRatio(step, openingFunc);
  const { num, den } = ratioDefMap[targetFunc];
  const third = Object.keys(names).find(id => id !== num && id !== den);
  const clueNum = baseMap[num], clueDen = baseMap[den];
  // 第 2 題正推、第 3 題反推，其餘直接比例題可雙向出題。
  let known = step === 1 ? den : step === 2 ? num : pick([num, den]);
  let target = known === den ? num : den;
  if (step === 4) target = third;
  if (step === 5) known = third;

  let condition = null;
  if (step >= 7) {
    known = null;
    const [left, op, right] = step === 7 ? [den, '−', num] : [num, '+', den];
    const parts = step === 7 ? clueDen - clueNum : clueNum + clueDen;
    condition = { left, op, right, value: parts * k };
  }
  const key = [targetFunc, clueNum, clueDen, k, known, target, condition?.op].join('_');
  return { step, key, targetFunc, baseMap, k, known, target, third, condition, clueNum, clueDen };
}

function explain({ step, targetFunc, baseMap, k, known, target, third, condition, clueNum, clueDen }) {
  const { num, den } = ratioDefMap[targetFunc];
  const result = `${names[target]} ${baseMap[target]} × ${k} ＝ ${baseMap[target] * k}`;
  if (condition) {
    const { left, op, right, value } = condition;
    const expression = `${baseMap[left]} ${op} ${baseMap[right]}`;
    return {
      conceptTip: `先算 ${expression}，再用 ${value} 除以結果找倍數。`,
      work: `${value} ÷ (${expression}) ＝ ${k}，${result}`
    };
  }
  const factor = `${baseMap[known] * k} ÷ ${baseMap[known]} ＝ ${k}`;
  if (step === 4 || step === 5) {
    const square = third === 'hyp' ? `${clueNum}²＋${clueDen}²` : `${clueDen}²−${clueNum}²`;
    return {
      conceptTip: `先用畢氏定理補出${names[third]}的比例，再看${names[known]}的倍數。`,
      work: k === 1 ? `${square}＝${baseMap[third]}²，${names[target]}為 ${baseMap[target]}。`
        : `${square}＝${baseMap[third]}²，${factor}，${result}`
    };
  }
  return {
    conceptTip: `${names[num]}與${names[den]}的比是 ${clueNum} 比 ${clueDen}，先看${names[known]}對應哪個數。`,
    work: k === 1 ? `${names[num]}與${names[den]}的比是 ${clueNum} 比 ${clueDen}，${names[target]}為 ${baseMap[target]}。`
      : `${factor}，${result}`
  };
}

function makeOptions({ target, known, baseMap, k, third, condition }) {
  const value = baseMap[target] * k;
  const other = Object.keys(baseMap).find(id => id !== target && id !== (known ?? third));
  // 另一邊的值、漏乘倍數、混淆兩邊的基本比，最後用附近的正整數補齊。
  const given = known ? baseMap[known] * k : condition.value;
  const options = new Set([value]);
  for (const n of [baseMap[other] * k, baseMap[target], baseMap[other], value + k, value - k, value + 1, value + 2, value + 3]) {
    if (n > 0 && n !== given) options.add(n);
    if (options.size === 4) break;
  }
  return shuffle([...options].map(String));
}

// 開場的三個函數各出一次。每回合重抽題目，訂正與閱讀回饋期間保留當前題圖。
export function buildLevel3Deck() {
  const opening = shuffle(funcs);
  const used = new Set();
  return Array.from({ length: level3Thresholds[2] }, (_, step) => {
    let problem = drawProblem(step, opening[step]);
    for (let retry = 0; used.has(problem.key) && retry < 10; retry++) {
      problem = drawProblem(step, opening[step]);
    }
    used.add(problem.key);
    return generateLevel3Question(problem);
  });
}

function generateLevel3Question(problem) {
  const { step, targetFunc, baseMap, k, known, target, condition, clueNum, clueDen } = problem;
  const targetIsP1 = Math.random() < .5;
  const flip = pick([1, -1]);
  const rotDeg = Math.floor(Math.random() * 360);
  const rotRad = rotDeg * Math.PI / 180;
  const scale = 355 / baseMap.hyp;
  const adjLen = (targetIsP1 ? baseMap.adj : baseMap.opp) * scale;
  const oppLen = (targetIsP1 ? baseMap.opp : baseMap.adj) * scale;

  const localPts = {
    P1: { x: 0, y: 0 },
    P2: { x: adjLen * flip, y: 0 },
    P3: { x: adjLen * flip, y: -oppLen }
  };
  const rotatePt = (pt) => ({
    x: pt.x * Math.cos(rotRad) - pt.y * Math.sin(rotRad),
    y: pt.x * Math.sin(rotRad) + pt.y * Math.cos(rotRad)
  });
  const { P1: wP1, P2: wP2, P3: wP3 } = centerTriangleBoundingBox(
    rotatePt(localPts.P1), rotatePt(localPts.P2), rotatePt(localPts.P3)
  );
  const centroid = {
    x: (wP1.x + wP2.x + wP3.x) / 3,
    y: (wP1.y + wP2.y + wP3.y) / 3
  };

  const targetPt = targetIsP1 ? wP1 : wP3;
  const otherPt = targetIsP1 ? wP3 : wP1;
  const rightPt = wP2;

  const def = ratioDefMap[targetFunc];
  const edges = [
    { id: 'hyp', p1: targetPt, p2: otherPt },
    { id: 'opp', p1: otherPt, p2: rightPt },
    { id: 'adj', p1: targetPt, p2: rightPt }
  ].map(edge => {
    const { id, p1, p2 } = edge;
    const related = condition && (id === def.num || id === def.den);
    const midPt = computeOutwardMidPt(p1, p2, centroid, 31);
    // 邊名放在圓標外側，隨邊的法線移動，文字仍保持水平。
    const pill = computeOutwardMidPt(p1, p2, centroid, 90);
    // 圓標靠近畫板邊界時，改在仍有空間的方向排邊名。
    const dx = pill.x - midPt.x, dy = pill.y - midPt.y;
    if (Math.abs(dx) < 55 && Math.abs(dy) < 41) {
      if (Math.abs(pill.x - 250) > Math.abs(pill.y - 250)) {
        pill.y = midPt.y + (dy < 0 ? -44 : 44);
      } else {
        pill.x = midPt.x + (dx < 0 ? -58 : 58);
      }
    }
    return {
      ...edge, midPt, pill, name: names[id], val: baseMap[id] * k,
      role: id === target ? 'target' : id === known ? 'known' : related ? 'related' : 'blank'
    };
  });

  const v21 = { x: wP1.x - wP2.x, y: wP1.y - wP2.y };
  const l21 = Math.hypot(v21.x, v21.y) || 1;
  const u21 = { x: v21.x / l21, y: v21.y / l21 };
  const v23 = { x: wP3.x - wP2.x, y: wP3.y - wP2.y };
  const l23 = Math.hypot(v23.x, v23.y) || 1;
  const u23 = { x: v23.x / l23, y: v23.y / l23 };

  const sqSize = 24;
  const pC1 = { x: wP2.x + u21.x * sqSize, y: wP2.y + u21.y * sqSize };
  const pC2 = { x: pC1.x + u23.x * sqSize, y: pC1.y + u23.y * sqSize };
  const pC3 = { x: wP2.x + u23.x * sqSize, y: wP2.y + u23.y * sqSize };
  const rightAngleSquare = `${wP2.x},${wP2.y} ${pC1.x},${pC1.y} ${pC2.x},${pC2.y} ${pC3.x},${pC3.y}`;

  const arcRad = Math.max(32, Math.min(52, Math.min(adjLen, oppLen) * 0.42));
  const vT_Other = { x: otherPt.x - targetPt.x, y: otherPt.y - targetPt.y };
  const lT_Other = Math.hypot(vT_Other.x, vT_Other.y) || 1;
  const uT_Other = { x: vT_Other.x / lT_Other, y: vT_Other.y / lT_Other };
  const vT_Right = { x: rightPt.x - targetPt.x, y: rightPt.y - targetPt.y };
  const lT_Right = Math.hypot(vT_Right.x, vT_Right.y) || 1;
  const uT_Right = { x: vT_Right.x / lT_Right, y: vT_Right.y / lT_Right };

  const arcP1 = { x: targetPt.x + uT_Right.x * arcRad, y: targetPt.y + uT_Right.y * arcRad };
  const arcP2 = { x: targetPt.x + uT_Other.x * arcRad, y: targetPt.y + uT_Other.y * arcRad };
  const cross = uT_Right.x * uT_Other.y - uT_Right.y * uT_Other.x;
  const sweep = cross > 0 ? 1 : 0;
  const arcPath = `M ${targetPt.x} ${targetPt.y} L ${arcP1.x} ${arcP1.y} A ${arcRad} ${arcRad} 0 0 ${sweep} ${arcP2.x} ${arcP2.y} Z`;
  // 狹長三角形將角名沿角平分線內移，避開兩條邊。
  const ux = uT_Right.x + uT_Other.x, uy = uT_Right.y + uT_Other.y;
  const sinHalf = Math.hypot(uT_Right.x - uT_Other.x, uT_Right.y - uT_Other.y) / 2;
  const distance = Math.max(arcRad + 22, 23 / sinHalf) / Math.hypot(ux, uy);
  const angleName = pick(['θ', 'α', 'β']);
  const angleLabel = { x: targetPt.x + ux * distance, y: targetPt.y + uy * distance };

  return {
    step, phase: Math.floor(step / 3),
    pts: { P1: wP1, P2: wP2, P3: wP3 },
    rightAngleSquare, arcPath, angleName, angleLabel, edges,
    targetFunc, clueNum, clueDen,
    condition: condition && `${names[condition.left]} ${condition.op} ${names[condition.right]} ＝ ${condition.value}`,
    correctSideVal: String(baseMap[target] * k),
    sideOptions: makeOptions(problem),
    ...explain(problem)
  };
}
