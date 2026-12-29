import { ratioDefMap } from '../../data/ratios.js';
import { centerTriangleBoundingBox, computeOutwardMidPt } from '../../utils/geometry.js';
import { shuffle } from '../../utils/shuffle.js';

// ==================== 第 3 關隨機題目生成器：未知邊獵人（比例狙擊） ====================
export const createSidePair = () => ({
  func: Math.random() < .5 ? 'sin' : 'cos',
  k: Math.random() < .5 ? 2 : 3,
  flip: Math.random() < .5 ? 1 : -1
});

const generateLevel3Question = (phase, prevKey = '', step = -1, pair = null) => {
  const triplePool = phase === 0 ? [
    { adj: 4, opp: 3, hyp: 5 }, { adj: 3, opp: 4, hyp: 5 }
  ] : phase === 1 ? [
    { adj: 4, opp: 3, hyp: 5 }, { adj: 3, opp: 4, hyp: 5 },
    { adj: 12, opp: 5, hyp: 13 }, { adj: 5, opp: 12, hyp: 13 }
  ] : [
    { adj: 4, opp: 3, hyp: 5 }, { adj: 3, opp: 4, hyp: 5 },
    { adj: 12, opp: 5, hyp: 13 }, { adj: 5, opp: 12, hyp: 13 },
    { adj: 15, opp: 8, hyp: 17 }, { adj: 8, opp: 15, hyp: 17 },
    { adj: 24, opp: 7, hyp: 25 }, { adj: 7, opp: 24, hyp: 25 }
  ];
  const funcList = ['sin', 'cos', 'tan'];

  let triple, k, targetFunc, knownId, targetId, targetIsP1, questionKey;
  // 第 5、6 題共用一張底圖，先用比例求直角邊，再換到另一條邊。
  const paired = step === 4 || step === 5;
  if (paired) {
    triple = { adj: 4, opp: 3, hyp: 5 };
    k = pair?.k ?? 2;
    targetFunc = pair?.func ?? 'sin';
    targetIsP1 = true;
    knownId = 'hyp';
    const firstSide = ratioDefMap[targetFunc].num;
    targetId = step === 4 ? firstSide : firstSide === 'opp' ? 'adj' : 'opp';
    questionKey = 'pair_' + targetId;
  }
  for (let attempt = 0; !paired && attempt < 10; attempt++) {
    triple = triplePool[Math.floor(Math.random() * triplePool.length)];
    targetFunc = funcList[Math.floor(Math.random() * funcList.length)];
    const def = ratioDefMap[targetFunc];
    if (phase < 2 || step === 6) {
      const swap = Math.random() > 0.5;
      knownId = swap ? def.den : def.num;
      targetId = swap ? def.num : def.den;
    } else {
      const ids = shuffle(['hyp', 'opp', 'adj']);
      knownId = ids[0];
      targetId = ids[1];
    }
    const isBridge = knownId !== def.num && knownId !== def.den || (targetId !== def.num && targetId !== def.den);
    k = triple.hyp === 5
      ? (isBridge ? [1, 2][Math.floor(Math.random() * 2)] : [1, 2, 3][Math.floor(Math.random() * 3)])
      : triple.hyp === 13
      ? (isBridge ? 1 : [1, 2][Math.floor(Math.random() * 2)])
      : 1;
    targetIsP1 = phase === 0 ? true : Math.random() > 0.5;
    questionKey = `${triple.adj}_${triple.opp}_${triple.hyp}_${k}_${targetFunc}_${knownId}_${targetId}_${targetIsP1}`;
    if (questionKey !== prevKey) break;
  }

  const flip = paired ? (pair?.flip ?? 1) : Math.random() > 0.5 ? 1 : -1;
  const rotDeg = phase === 2 && !paired ? Math.floor(Math.random() * 360) : 0;
  const rotRad = (rotDeg * Math.PI) / 180;
  const scale = 355 / triple.hyp;
  const adjLen = triple.adj * scale;
  const oppLen = triple.opp * scale;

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

  const baseMap = {
    hyp: triple.hyp,
    opp: targetIsP1 ? triple.opp : triple.adj,
    adj: targetIsP1 ? triple.adj : triple.opp
  };
  const actualMap = {
    hyp: baseMap.hyp * k,
    opp: baseMap.opp * k,
    adj: baseMap.adj * k
  };

  const sides = [
    { id: 'hyp', p1: targetPt, p2: otherPt, val: actualMap.hyp, baseVal: baseMap.hyp },
    { id: 'opp', p1: otherPt, p2: rightPt, val: actualMap.opp, baseVal: baseMap.opp },
    { id: 'adj', p1: targetPt, p2: rightPt, val: actualMap.adj, baseVal: baseMap.adj }
  ];

  const edgesWithStyles = sides.map((s) => ({
    ...s,
    role: s.id === targetId ? 'target' : s.id === knownId ? 'known' : 'blank',
    midPt: computeOutwardMidPt(s.p1, s.p2, centroid, 24)
  }));

  const targetVal = actualMap[targetId];
  const knownVal = actualMap[knownId];
  const def = ratioDefMap[targetFunc];
  const clueNum = baseMap[def.num];
  const clueDen = baseMap[def.den];

  // 產生 4 選 1 高擬真誘答（同三角形他邊、未乘倍數 k 的原始邊、相近整數）
  const thirdId = ['hyp', 'opp', 'adj'].find(id => id !== targetId && id !== knownId);
  const optSet = new Set([targetVal]);
  [
    actualMap[thirdId],
    baseMap[targetId],
    baseMap[thirdId] * (k > 1 ? k : 2),
    targetVal + k,
    targetVal - k,
    targetVal + 2,
    targetVal - 2,
    targetVal + 1,
    targetVal - 1,
    targetVal + 4
  ].forEach((cand) => {
    if (optSet.size < 4 && cand > 0 && Number.isInteger(cand)) optSet.add(cand);
  });
  let pad = 1;
  while (optSet.size < 4) {
    if (targetVal + pad > 0) optSet.add(targetVal + pad);
    pad += 1;
  }
  const sideOptions = shuffle(Array.from(optSet).map(String));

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
  const bisect = {
    x: targetPt.x + (uT_Right.x + uT_Other.x) * 0.5 * (arcRad + 24),
    y: targetPt.y + (uT_Right.y + uT_Other.y) * 0.5 * (arcRad + 24)
  };

  const angleName = paired ? 'θ' : ['θ', 'α', 'β'][Math.floor(Math.random() * 3)];
  const labels = [{ text: angleName, x: bisect.x, y: bisect.y + 6, color: '#b45309', isAngle: true }];

  const names = { hyp: '斜邊', opp: '對邊', adj: '鄰邊' };
  const bridge = ![def.num, def.den].includes(targetId) || ![def.num, def.den].includes(knownId);
  const tipText = step === 5
    ? `${targetFunc} θ 對應${names[def.num]}和斜邊。先找${names[def.num]}，再用畢氏定理求${names[targetId]}。`
    : bridge ? `先由 ${clueNum}、${clueDen} 補齊三邊比，再用${names[knownId]} ${knownVal} 決定倍數。`
    : `${names[def.num]}與${names[def.den]}的比是 ${clueNum} 比 ${clueDen}，${names[knownId]}放大了 ${k} 倍。`;
  const work = step === 5 ? `${names[def.num]} ${actualMap[def.num]}，${names[targetId]}² = ${knownVal}² − ${actualMap[def.num]}² = ${targetVal**2}` :
    `對、鄰、斜依序為 ${baseMap.opp}、${baseMap.adj}、${baseMap.hyp}，比例倍數為 ${k}。`;

  return {
    questionKey,
    pts: { P1: wP1, P2: wP2, P3: wP3 },
    rightAngleSquare, arcPath, labels,
    edges: edgesWithStyles,
    targetFunc,
    angleName,
    clueNum,
    clueDen,
    correctSideVal: String(targetVal),
    sideOptions,
    bridge, work, targetName: names[targetId], conceptTip: tipText
  };
};

export { generateLevel3Question };
