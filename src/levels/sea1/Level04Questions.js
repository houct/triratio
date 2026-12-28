import { centerTriangleBoundingBox, computeOutwardMidPt } from '../../utils/geometry.js';

// ==================== 第 4 關隨機題目生成器：黃金神殿（三段式密碼輪） ====================
const SPECIAL_RATIO_MAP = {
  sin_30: '1/2', sin_45: '√2/2', sin_60: '√3/2',
  cos_30: '√3/2', cos_45: '√2/2', cos_60: '1/2',
  tan_30: '√3/3', tan_45: '1', tan_60: '√3'
};
const LV4_FUNCS = ['sin', 'cos', 'tan'];
const LV4_DEGS = [30, 45, 60];
const LV4_VALS = ['1/2', '√2/2', '√3/2', '√3/3', '1', '√3'];

const buildGoldTriangleData = (deg, func, flip = 1) => {
  const stdAdj = deg === 45 ? 1 : (deg === 30 ? Math.sqrt(3) : 1);
  const stdOpp = deg === 45 ? 1 : (deg === 30 ? 1 : Math.sqrt(3));
  const stdHyp = deg === 45 ? Math.SQRT2 : 2;
  const stdAdjText = deg === 45 ? '1' : (deg === 30 ? '√3' : '1');
  const stdOppText = deg === 45 ? '1' : (deg === 30 ? '1' : '√3');
  const stdHypText = deg === 45 ? '√2' : '2';

  const scale = 370 / stdHyp;
  const adjLen = stdAdj * scale;
  const oppLen = stdOpp * scale;
  const { P1: wP1, P2: wP2, P3: wP3 } = centerTriangleBoundingBox(
    { x: 0, y: 0 },
    { x: adjLen * flip, y: 0 },
    { x: adjLen * flip, y: -oppLen }
  );
  const centroid = {
    x: (wP1.x + wP2.x + wP3.x) / 3,
    y: (wP1.y + wP2.y + wP3.y) / 3
  };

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

  const arcRad = 52;
  const vT_Other = { x: wP3.x - wP1.x, y: wP3.y - wP1.y };
  const lT_Other = Math.hypot(vT_Other.x, vT_Other.y) || 1;
  const uT_Other = { x: vT_Other.x / lT_Other, y: vT_Other.y / lT_Other };
  const vT_Right = { x: wP2.x - wP1.x, y: wP2.y - wP1.y };
  const lT_Right = Math.hypot(vT_Right.x, vT_Right.y) || 1;
  const uT_Right = { x: vT_Right.x / lT_Right, y: vT_Right.y / lT_Right };

  const arcP1 = { x: wP1.x + uT_Right.x * arcRad, y: wP1.y + uT_Right.y * arcRad };
  const arcP2 = { x: wP1.x + uT_Other.x * arcRad, y: wP1.y + uT_Other.y * arcRad };
  const cross = uT_Right.x * uT_Other.y - uT_Right.y * uT_Other.x;
  const sweep = cross > 0 ? 1 : 0;
  const arcPath = `M ${wP1.x} ${wP1.y} L ${arcP1.x} ${arcP1.y} A ${arcRad} ${arcRad} 0 0 ${sweep} ${arcP2.x} ${arcP2.y} Z`;
  const bisect = {
    x: wP1.x + (uT_Right.x + uT_Other.x) * 0.5 * (arcRad + 26),
    y: wP1.y + (uT_Right.y + uT_Other.y) * 0.5 * (arcRad + 26)
  };

  const roleMap = {
    sin: { num: 'opp', den: 'hyp' },
    cos: { num: 'adj', den: 'hyp' },
    tan: { num: 'opp', den: 'adj' }
  }[func];

  const edges = [
    { id: 'hyp', p1: wP1, p2: wP3, text: stdHypText },
    { id: 'opp', p1: wP3, p2: wP2, text: stdOppText },
    { id: 'adj', p1: wP1, p2: wP2, text: stdAdjText }
  ].map(e => ({
    ...e,
    role: e.id === roleMap.num ? 'num' : e.id === roleMap.den ? 'den' : 'unused',
    midPt: computeOutwardMidPt(e.p1, e.p2, centroid, 24)
  }));

  return {
    pts: { P1: wP1, P2: wP2, P3: wP3 },
    rightAngleSquare,
    arcPath,
    degLabel: { text: `${deg}°`, x: bisect.x, y: bisect.y + 6 },
    edges
  };
};

const generateLevel4Question = (phase, forcedVal = null) => {
  const targetVal = forcedVal || LV4_VALS[Math.floor(Math.random() * LV4_VALS.length)];
  const validPairs = [];
  LV4_FUNCS.forEach(f => LV4_DEGS.forEach(d => {
    if (SPECIAL_RATIO_MAP[`${f}_${d}`] === targetVal) validPairs.push({ f, d });
  }));

  // 統一單鎖過關；對雙解數值隨機混入「指定函數(優先 cos)」或「指定角度」單輪鎖定
  let lockType = 'none';
  let lockedFunc = null;
  let lockedDeg = null;
  if (validPairs.length > 1) {
    const r = Math.random();
    if (r < 0.55) {
      lockType = 'func';
      const cosPair = validPairs.find(p => p.f === 'cos');
      const picked = (cosPair && Math.random() < 0.78) ? cosPair : validPairs[Math.floor(Math.random() * validPairs.length)];
      lockedFunc = picked.f;
    } else if (phase >= 1 && r < 0.78) {
      lockType = 'deg';
      const picked = validPairs[Math.floor(Math.random() * validPairs.length)];
      lockedDeg = picked.d;
    }
  }

  // 確保初始轉輪組合必為錯誤等式，且鎖定輪直接停在指定值
  let initFunc = lockedFunc || LV4_FUNCS[0];
  let initDeg = lockedDeg || LV4_DEGS[0];
  for (let guard = 0; guard < 24; guard++) {
    if (!lockedFunc) initFunc = LV4_FUNCS[Math.floor(Math.random() * LV4_FUNCS.length)];
    if (!lockedDeg) initDeg = LV4_DEGS[Math.floor(Math.random() * LV4_DEGS.length)];
    if (SPECIAL_RATIO_MAP[`${initFunc}_${initDeg}`] !== targetVal) break;
  }

  return {
    questionKey: `${targetVal}_${lockType}_${lockedFunc || lockedDeg || 'free'}`,
    phase,
    lockedVal: targetVal,
    lockType,
    lockedFunc,
    lockedDeg,
    initFunc,
    initDeg,
    flip: phase === 0 ? 1 : (Math.random() > 0.5 ? 1 : -1)
  };
};

export { LV4_DEGS, LV4_FUNCS, LV4_VALS, SPECIAL_RATIO_MAP, buildGoldTriangleData, generateLevel4Question };
