import { centerTriangleBoundingBox, computeOutwardMidPt } from '../../utils/geometry.js';
import { shuffle } from '../../utils/shuffle.js';

// ==================== 第 4 關隨機題目生成器：黃金神殿（三段式密碼輪） ====================
const SPECIAL_RATIO_MAP = {
  sin_30: '1/2', sin_45: '√2/2', sin_60: '√3/2',
  cos_30: '√3/2', cos_45: '√2/2', cos_60: '1/2',
  tan_30: '√3/3', tan_45: '1', tan_60: '√3'
};
const LV4_FUNCS = ['sin', 'cos', 'tan'];
const LV4_DEGS = [30, 45, 60];
export const level4Thresholds = [3, 6, 9];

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
  // 角度字樣沿角平分線內移，30° 的夾角較窄，需要多留空間。
  const dx = uT_Right.x + uT_Other.x, dy = uT_Right.y + uT_Other.y;
  const offset = (deg === 30 ? 124 : 95) / Math.hypot(dx, dy);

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
    midPt: computeOutwardMidPt(e.p1, e.p2, centroid, 36)
  }));

  return {
    pts: { P1: wP1, P2: wP2, P3: wP3 },
    rightAngleSquare,
    arcPath,
    degLabel: { text: `${deg}°`, x: wP1.x + dx * offset, y: wP1.y + dy * offset + 1 },
    edges
  };
};

const pick = items => items[Math.floor(Math.random() * items.length)];
const pairs = LV4_FUNCS.flatMap(func => LV4_DEGS.map(deg => ({
  func, deg, value: SPECIAL_RATIO_MAP[`${func}_${deg}`]
})));

function fitsLock(q, func, deg) {
  return (!q.lockedFunc || q.lockedFunc === func) && (!q.lockedDeg || q.lockedDeg === deg);
}

function makeQuestion(step, lockedVal, { lockedFunc = null, lockedDeg = null, followUp = null } = {}) {
  const phase = Math.floor(step / 3);
  const lock = { lockedFunc, lockedDeg };
  // 直接排除所有正解，再抽起始位置。雙解題也不會一開始就對齊。
  const start = pick(pairs.filter(p => p.value !== lockedVal && fitsLock(lock, p.func, p.deg)));
  return {
    step, phase, lockedVal, lockedFunc, lockedDeg, followUp,
    lockType: lockedFunc ? 'func' : lockedDeg ? 'deg' : 'none',
    initFunc: start.func, initDeg: start.deg,
    flip: phase === 0 ? 1 : pick([1, -1])
  };
}

function complementaryQuestion(q, func, deg) {
  const otherFunc = func === 'sin' ? 'cos' : 'sin';
  // 兩個 45° 共用同一角度，只能固定函數。第 6 題優先固定角度。
  const lockFunction = deg === 45 || (q.followUp !== 5 && Math.random() < 0.5);
  const lock = lockFunction ? { lockedFunc: otherFunc } : { lockedDeg: 90 - deg };
  return makeQuestion(q.followUp, q.lockedVal, lock);
}

export function createLevel4Round(startStep = 0) {
  const [a, b, c] = shuffle(['1/2', '√2/2', '√3/2']);
  // 索引由 0 起算。第 2、3、5 題開鎖後才決定第 6、7、8 題。
  const deck = [
    makeQuestion(0, '1', { lockedFunc: 'tan' }),
    makeQuestion(1, a, { followUp: 5 }),
    makeQuestion(2, b, { followUp: 6 }),
    makeQuestion(3, '√3', { lockedDeg: 60 }),
    makeQuestion(4, c, { followUp: 7 }),
    null, null, null,
    makeQuestion(8, '√3/3')
  ];

  function unlock(step, func, deg) {
    const q = deck[step];
    if (!q || !fitsLock(q, func, deg) || SPECIAL_RATIO_MAP[`${func}_${deg}`] !== q.lockedVal) return false;
    if (q.followUp !== null) {
      deck[q.followUp] = complementaryQuestion(q, func, deg);
    }
    return true;
  }

  // 開發模式可直接從第 4 或 7 題進入，只補齊已略過的自由題。
  for (let step = 0; step < startStep; step++) {
    const q = deck[step];
    if (q.followUp === null) continue;
    const answer = pick(pairs.filter(p => p.value === q.lockedVal));
    unlock(step, answer.func, answer.deg);
  }
  return { deck, unlock };
}

export { LV4_DEGS, LV4_FUNCS, SPECIAL_RATIO_MAP, buildGoldTriangleData };
