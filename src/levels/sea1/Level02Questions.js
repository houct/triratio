import { ratioDefMap } from '../../data/ratios.js';
import { centerTriangleBoundingBox, computeOutwardMidPt } from '../../utils/geometry.js';

// ==================== 第 2 關隨機題目生成器：逆向破譯（畢氏整數對＋角度位置＋旋轉） ====================
const generateLevel2Question = (phase, prevKey = '', usedKeys = null) => {
  const triplePool = phase === 0 ? [
    { adj: 4, opp: 3, hyp: 5 }, { adj: 3, opp: 4, hyp: 5 },
    { adj: 12, opp: 5, hyp: 13 }, { adj: 5, opp: 12, hyp: 13 }
  ] : phase === 1 ? [
    { adj: 4, opp: 3, hyp: 5 }, { adj: 3, opp: 4, hyp: 5 },
    { adj: 12, opp: 5, hyp: 13 }, { adj: 5, opp: 12, hyp: 13 },
    { adj: 15, opp: 8, hyp: 17 }, { adj: 8, opp: 15, hyp: 17 }
  ] : [
    { adj: 4, opp: 3, hyp: 5 }, { adj: 3, opp: 4, hyp: 5 },
    { adj: 12, opp: 5, hyp: 13 }, { adj: 5, opp: 12, hyp: 13 },
    { adj: 15, opp: 8, hyp: 17 }, { adj: 8, opp: 15, hyp: 17 },
    { adj: 24, opp: 7, hyp: 25 }, { adj: 7, opp: 24, hyp: 25 }
  ];
  const funcs = ['sin', 'cos', 'tan'];
  // 開場三題依已抽的函數去重，其後仍以完整題目防重。
  const remaining = phase === 0 && usedKeys
    ? funcs.filter(fn => !Array.from(usedKeys).some(key => key.endsWith('_' + fn)))
    : funcs;
  const funcPool = remaining.length ? remaining : funcs;

  let triple, targetIsP1, targetFunc, questionKey;
  for (let attempt = 0; attempt < 24; attempt++) {
    triple = triplePool[Math.floor(Math.random() * triplePool.length)];
    targetIsP1 = phase === 0 ? true : Math.random() > 0.5;
    targetFunc = funcPool[Math.floor(Math.random() * funcPool.length)];
    questionKey = `${triple.adj}_${triple.opp}_${triple.hyp}_${targetIsP1}_${targetFunc}`;
    const notUsed = !usedKeys || !usedKeys.has(questionKey);
    if (questionKey !== prevKey && (notUsed || attempt >= 16)) break;
  }

  const flip = Math.random() > 0.5 ? 1 : -1;
  const rotDeg = phase === 2 ? Math.floor(Math.random() * 360) : 0;
  const rotRad = (rotDeg * Math.PI) / 180;
  const scale = 360 / triple.hyp;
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

  const edgeHyp = { id: 'hyp', labelCn: '斜邊', p1: targetPt, p2: otherPt, numVal: triple.hyp };
  const edgeOpp = { id: 'opp', labelCn: '對邊', p1: otherPt, p2: rightPt, numVal: targetIsP1 ? triple.opp : triple.adj };
  const edgeAdj = { id: 'adj', labelCn: '鄰邊', p1: targetPt, p2: rightPt, numVal: targetIsP1 ? triple.adj : triple.opp };
  const sides = [edgeHyp, edgeOpp, edgeAdj];

  const edgesWithStyles = sides.map((side) => ({
    ...side,
    displayText: String(side.numVal),
    midPt: computeOutwardMidPt(side.p1, side.p2, centroid, 24)
  }));

  const def = ratioDefMap[targetFunc];
  const numEdge = edgesWithStyles.find(e => e.id === def.num);
  const denEdge = edgesWithStyles.find(e => e.id === def.den);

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

  const angleName = phase === 0 ? 'θ' : ['θ', 'α', 'β'][Math.floor(Math.random() * 3)];
  const showArc = true;
  const labels = [{ text: angleName, x: bisect.x, y: bisect.y + 6, color: '#b45309', isAngle: true }];

  return {
    questionKey,
    pts: { P1: wP1, P2: wP2, P3: wP3 },
    rightAngleSquare, arcPath, showArc, labels,
    edges: edgesWithStyles,
    targetFunc,
    angleName,
    numText: numEdge.displayText,
    denText: denEdge.displayText,
    numEdgeId: numEdge.id,
    denEdgeId: denEdge.id,
    conceptTip: `${numEdge.displayText}(${numEdge.labelCn}) ÷ ${denEdge.displayText}(${denEdge.labelCn}) ＝ ${targetFunc} ${angleName}`
  };
};

export { generateLevel2Question };
