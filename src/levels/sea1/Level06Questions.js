import { formatRatioChain } from '../../components/MathText.jsx';
import { centerTriangleBoundingBox, computeOutwardMidPt } from '../../utils/geometry.js';
import { shuffle } from '../../utils/shuffle.js';

const generateLevel6TripleQuestion = (phase, prevKey = '', bagState = null) => {
  const triplePool = phase === 0 ? [
    { opp: 3, adj: 4, hyp: 5 },
    { opp: 4, adj: 3, hyp: 5 },
    { opp: 5, adj: 12, hyp: 13 },
    { opp: 12, adj: 5, hyp: 13 }
  ] : [
    { opp: 3, adj: 4, hyp: 5 },
    { opp: 4, adj: 3, hyp: 5 },
    { opp: 5, adj: 12, hyp: 13 },
    { opp: 12, adj: 5, hyp: 13 },
    { opp: 8, adj: 15, hyp: 17 },
    { opp: 15, adj: 8, hyp: 17 },
    { opp: 7, adj: 24, hyp: 25 },
    { opp: 24, adj: 7, hyp: 25 }
  ];
  const funcs = phase <= 1 ? ['sin', 'cos'] : ['sin', 'cos', 'tan'];

  // 依斜邊家族（5 / 13 / 17 / 25）洗牌袋不放回抽樣，徹底避免連兩題同一組三邊比
  const familyHyps = phase === 0 ? [5, 13] : [5, 13, 17, 25];
  let chosenHyp;
  if (bagState) {
    const bagKey = phase === 0 ? 'p0FamBag' : 'advFamBag';
    if (!bagState[bagKey] || bagState[bagKey].length === 0) {
      bagState[bagKey] = shuffle([...familyHyps]);
      if (bagState.lastHyp && bagState[bagKey][0] === bagState.lastHyp && bagState[bagKey].length > 1) {
        const swapIdx = 1 + Math.floor(Math.random() * (bagState[bagKey].length - 1));
        [bagState[bagKey][0], bagState[bagKey][swapIdx]] = [bagState[bagKey][swapIdx], bagState[bagKey][0]];
      }
    }
    chosenHyp = bagState[bagKey].shift();
    bagState.lastHyp = chosenHyp;
  } else {
    chosenHyp = familyHyps[Math.floor(Math.random() * familyHyps.length)];
  }

  const famTriples = triplePool.filter(item => item.hyp === chosenHyp);
  const t = famTriples[Math.floor(Math.random() * famTriples.length)];

  // 已知函數同樣避免連續兩題重複
  const availFuncs = bagState?.lastGivenFunc
    ? funcs.filter(f => f !== bagState.lastGivenFunc)
    : funcs;
  const funcPool = availFuncs.length > 0 ? availFuncs : funcs;
  const givenFunc = funcPool[Math.floor(Math.random() * funcPool.length)];
  if (bagState) bagState.lastGivenFunc = givenFunc;

  const rem = ['sin', 'cos', 'tan'].filter(f => f !== givenFunc);
  const targetFunc = rem[0];
  const key = `${t.opp}_${t.adj}_${t.hyp}_${givenFunc}`;

  const ratioStr = (f) =>
    f === 'sin' ? `${t.opp}/${t.hyp}` :
    f === 'cos' ? `${t.adj}/${t.hyp}` :
    `${t.opp}/${t.adj}`;

  const givenVal = ratioStr(givenFunc);
  const targetSpecs = ['sin', 'cos', 'tan']
    .filter(f => f !== givenFunc)
    .map((f) => {
      const val = ratioStr(f);
      const [num, den] = val.split('/').map(Number);
      return {
        func: f,
        val,
        num,
        den,
        numRole: f === 'sin' ? 'opp' : f === 'cos' ? 'adj' : 'opp',
        denRole: f === 'sin' ? 'hyp' : f === 'cos' ? 'hyp' : 'adj'
      };
    });
  const ansVal = targetSpecs[0].val;
  const [ansNum, ansDen] = [targetSpecs[0].num, targetSpecs[0].den];

  const scale = 370 / t.hyp;
  const w = t.adj * scale;
  const h = t.opp * scale;
  const flip = phase < 2 ? 1 : (Math.random() > 0.5 ? 1 : -1);
  const { P1, P2, P3 } = centerTriangleBoundingBox(
    { x: 0, y: 0 },
    { x: w * flip, y: 0 },
    { x: w * flip, y: -h }
  );
  const centroid = { x: (P1.x + P2.x + P3.x) / 3, y: (P1.y + P2.y + P3.y) / 3 };
  const missingRole = givenFunc === 'sin' ? 'adj' : givenFunc === 'cos' ? 'opp' : 'hyp';

  const knownTokens = givenFunc === 'sin'
    ? [
        { key: 'num', val: t.opp, targetRole: 'opp', label: '分子' },
        { key: 'den', val: t.hyp, targetRole: 'hyp', label: '分母' }
      ]
    : givenFunc === 'cos'
    ? [
        { key: 'num', val: t.adj, targetRole: 'adj', label: '分子' },
        { key: 'den', val: t.hyp, targetRole: 'hyp', label: '分母' }
      ]
    : [
        { key: 'num', val: t.opp, targetRole: 'opp', label: '分子' },
        { key: 'den', val: t.adj, targetRole: 'adj', label: '分母' }
      ];

  const pythHint = missingRole === 'hyp'
    ? `√(${t.opp}²+${t.adj}²)`
    : missingRole === 'opp'
    ? `√(${t.hyp}²-${t.adj}²)`
    : `√(${t.hyp}²-${t.opp}²)`;

  const v21 = { x: P1.x - P2.x, y: P1.y - P2.y };
  const l21 = Math.hypot(v21.x, v21.y) || 1;
  const u21 = { x: v21.x / l21, y: v21.y / l21 };
  const v23 = { x: P3.x - P2.x, y: P3.y - P2.y };
  const l23 = Math.hypot(v23.x, v23.y) || 1;
  const u23 = { x: v23.x / l23, y: v23.y / l23 };
  const sqSize = 22;
  const pC1 = { x: P2.x + u21.x * sqSize, y: P2.y + u21.y * sqSize };
  const pC2 = { x: pC1.x + u23.x * sqSize, y: pC1.y + u23.y * sqSize };
  const pC3 = { x: P2.x + u23.x * sqSize, y: P2.y + u23.y * sqSize };
  const rightAngleSquare = `${P2.x},${P2.y} ${pC1.x},${pC1.y} ${pC2.x},${pC2.y} ${pC3.x},${pC3.y}`;

  const arcRad = Math.max(32, Math.min(50, Math.min(w, h) * 0.42));
  const v13 = { x: P3.x - P1.x, y: P3.y - P1.y };
  const l13 = Math.hypot(v13.x, v13.y) || 1;
  const u13 = { x: v13.x / l13, y: v13.y / l13 };
  const v12 = { x: P2.x - P1.x, y: P2.y - P1.y };
  const l12 = Math.hypot(v12.x, v12.y) || 1;
  const u12 = { x: v12.x / l12, y: v12.y / l12 };
  const arcP1 = { x: P1.x + u12.x * arcRad, y: P1.y + u12.y * arcRad };
  const arcP2 = { x: P1.x + u13.x * arcRad, y: P1.y + u13.y * arcRad };
  const cross = u12.x * u13.y - u12.y * u13.x;
  const sweep = cross > 0 ? 1 : 0;
  const arcPath = `M ${P1.x} ${P1.y} L ${arcP1.x} ${arcP1.y} A ${arcRad} ${arcRad} 0 0 ${sweep} ${arcP2.x} ${arcP2.y} Z`;
  const bis = { x: u12.x + u13.x, y: u12.y + u13.y };
  const bisLen = Math.hypot(bis.x, bis.y) || 1;
  const thetaPt = { x: P1.x + (bis.x / bisLen) * (arcRad + 22), y: P1.y + (bis.y / bisLen) * (arcRad + 22) };

  const edges = [
    { role: 'hyp', p1: P1, p2: P3, val: t.hyp, pt: computeOutwardMidPt(P1, P3, centroid, 24) },
    { role: 'opp', p1: P2, p2: P3, val: t.opp, pt: computeOutwardMidPt(P2, P3, centroid, 24) },
    { role: 'adj', p1: P1, p2: P2, val: t.adj, pt: computeOutwardMidPt(P1, P2, centroid, 24) }
  ].map(e => ({ ...e, isMissing: e.role === missingRole }));

  const missingEdgeVal = t[missingRole];
  const baseNums = new Set([t.opp, t.adj, t.hyp]);
  const extraCandidates = shuffle([
    missingEdgeVal - 1,
    missingEdgeVal + 1,
    missingEdgeVal - 2,
    missingEdgeVal + 2,
    t.hyp - 1,
    t.opp + t.adj
  ].filter(n => n > 0 && !baseNums.has(n)));
  extraCandidates.slice(0, 2).forEach(n => baseNums.add(n));
  const numOptions = Array.from(baseNums).sort((a, b) => a - b);

  const roleZh = { opp: '對', adj: '鄰', hyp: '斜' };
  const tip = targetSpecs
    .map(sp => formatRatioChain(sp.func, `${roleZh[sp.numRole]}/${roleZh[sp.denRole]}`, sp.num, sp.den))
    .join('｜');
  return { key, phase, givenFunc, givenVal, targetFunc, targetSpecs, ansVal, ansNum, ansDen, numOptions, pts: { P1, P2, P3 }, rightAngleSquare, arcPath, thetaPt, edges, knownTokens, missingRole, pythHint, flip, tip };
};

export { generateLevel6TripleQuestion };
