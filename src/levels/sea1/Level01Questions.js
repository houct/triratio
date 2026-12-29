import { centerTriangleBoundingBox } from '../../utils/geometry.js';
import { shuffleInPlace } from '../../utils/shuffle.js';

// ==================== 第 1 關隨機三角形生成器 ====================
const generateQuestion = (phase, prevType = '', opening = null) => {
  const alphaDeg = Math.floor(Math.random() * 35) + 28;
  const alphaRad = (alphaDeg * Math.PI) / 180;
  const hyp = 365;
  const adjLen = hyp * Math.cos(alphaRad);
  const oppLen = hyp * Math.sin(alphaRad);
  const flip = Math.random() > 0.5 ? 1 : -1;
  const rotDeg = phase === 2 ? Math.floor(Math.random() * 360) : 0;
  const rotRad = (rotDeg * Math.PI) / 180;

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

  const targetIsP1 = phase === 0 ? true : Math.random() > 0.5;
  const targetPt = targetIsP1 ? wP1 : wP3;
  const otherPt = targetIsP1 ? wP3 : wP1;
  const rightPt = wP2;

  const sides = [
    { id: 'hyp', p1: targetPt, p2: otherPt },
    { id: 'opp', p1: otherPt, p2: rightPt },
    { id: 'adj', p1: targetPt, p2: rightPt }
  ];
  const colorPalettes = shuffleInPlace([
    { bg: '#3b82f6', border: '#1d4ed8', name: '藍邊', id: 'blue' },
    { bg: '#ef4444', border: '#b91c1c', name: '紅邊', id: 'red' },
    { bg: '#10b981', border: '#047857', name: '綠邊', id: 'green' }
  ]);

  const edgesWithStyles = sides.map((side, idx) => ({
    ...side, color: colorPalettes[idx], colorId: colorPalettes[idx].id
  }));

  const targetTypes = ['hyp', 'opp', 'adj'].filter(t => t !== prevType);
  if (phase === 0 && opening && !opening.length) opening.push(...shuffleInPlace(['hyp', 'opp', 'adj']));
  const targetType = phase === 0 && opening ? opening.pop() : targetTypes[Math.floor(Math.random() * targetTypes.length)];
  const targetNameMap = {
    hyp: { title: '斜邊 (Hypotenuse)', tip: '斜邊 = 直角(90°)正對面的最長邊' },
    opp: { title: '對邊 (Opposite)', tip: '對邊 = 目標銳角目光正對面的邊' },
    adj: { title: '鄰邊 (Adjacent)', tip: '鄰邊 = 貼著目標銳角且非斜邊的股' }
  };

  const v21 = { x: wP1.x - wP2.x, y: wP1.y - wP2.y };
  const l21 = Math.hypot(v21.x, v21.y);
  const u21 = { x: v21.x / l21, y: v21.y / l21 };
  const v23 = { x: wP3.x - wP2.x, y: wP3.y - wP2.y };
  const l23 = Math.hypot(v23.x, v23.y);
  const u23 = { x: v23.x / l23, y: v23.y / l23 };

  const sqSize = 26;
  const pC1 = { x: wP2.x + u21.x * sqSize, y: wP2.y + u21.y * sqSize };
  const pC2 = { x: pC1.x + u23.x * sqSize, y: pC1.y + u23.y * sqSize };
  const pC3 = { x: wP2.x + u23.x * sqSize, y: wP2.y + u23.y * sqSize };
  const rightAngleSquare = `${wP2.x},${wP2.y} ${pC1.x},${pC1.y} ${pC2.x},${pC2.y} ${pC3.x},${pC3.y}`;

  const arcRad = 58;
  const vT_Other = { x: otherPt.x - targetPt.x, y: otherPt.y - targetPt.y };
  const lT_Other = Math.hypot(vT_Other.x, vT_Other.y);
  const uT_Other = { x: vT_Other.x / lT_Other, y: vT_Other.y / lT_Other };
  const vT_Right = { x: rightPt.x - targetPt.x, y: rightPt.y - targetPt.y };
  const lT_Right = Math.hypot(vT_Right.x, vT_Right.y);
  const uT_Right = { x: vT_Right.x / lT_Right, y: vT_Right.y / lT_Right };

  const arcP1 = { x: targetPt.x + uT_Right.x * arcRad, y: targetPt.y + uT_Right.y * arcRad };
  const arcP2 = { x: targetPt.x + uT_Other.x * arcRad, y: targetPt.y + uT_Other.y * arcRad };
  const cross = uT_Right.x * uT_Other.y - uT_Right.y * uT_Other.x;
  const sweep = cross > 0 ? 1 : 0;
  const arcPath = `M ${targetPt.x} ${targetPt.y} L ${arcP1.x} ${arcP1.y} A ${arcRad} ${arcRad} 0 0 ${sweep} ${arcP2.x} ${arcP2.y} Z`;
  const bisect = {
    x: targetPt.x + (uT_Right.x + uT_Other.x) * 0.5 * (arcRad + 28),
    y: targetPt.y + (uT_Right.y + uT_Other.y) * 0.5 * (arcRad + 28)
  };

  let questionText = "";
  let labels = [];
  let showArc = false;
  const useGreek = phase === 0 ? true : phase === 1 ? false : (Math.random() < 0.3);

  if (useGreek) {
    showArc = true;
    const greek = ['θ', 'α', 'β'][Math.floor(Math.random() * 3)];
    labels.push({ text: greek, x: bisect.x, y: bisect.y + 6, color: '#b45309' });
    questionText = `目標角 ${greek} 的 ${targetNameMap[targetType].title}`;
  } else {
    const targetLetter = targetIsP1 ? 'A' : 'B';
    const offsetPt = (pt, u1, u2, dist) => {
      const out = { x: -(u1.x + u2.x), y: -(u1.y + u2.y) };
      const l = Math.hypot(out.x, out.y);
      if (l < 0.001) return { x: pt.x, y: pt.y - dist };
      return { x: pt.x + (out.x/l)*dist, y: pt.y + (out.y/l)*dist };
    };
    const outP1 = offsetPt(wP1, u21, {x: (wP3.x-wP1.x)/hyp, y:(wP3.y-wP1.y)/hyp}, 36);
    const outP3 = offsetPt(wP3, u23, {x: (wP1.x-wP3.x)/hyp, y:(wP1.y-wP3.y)/hyp}, 36);
    const outP2 = { x: wP2.x - (u21.x + u23.x)*28, y: wP2.y - (u21.y + u23.y)*28 };
    labels.push({ text: 'A', x: outP1.x, y: outP1.y + 8, color: '#1e293b' });
    labels.push({ text: 'B', x: outP3.x, y: outP3.y + 8, color: '#1e293b' });
    labels.push({ text: 'C', x: outP2.x, y: outP2.y + 8, color: '#1e293b' });
    questionText = `∠${targetLetter} 的 ${targetNameMap[targetType].title}`;
  }

  return {
    pts: { P1: wP1, P2: wP2, P3: wP3 },
    rightAngleSquare, arcPath, showArc, labels,
    edges: edgesWithStyles,
    targetType,
    questionText,
    correctEdgeColorId: edgesWithStyles.find(e => e.id === targetType).colorId,
    conceptTip: targetNameMap[targetType].tip
  };
};

export { generateQuestion };
