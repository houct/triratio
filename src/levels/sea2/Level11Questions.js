import { shuffle } from '../../utils/shuffle.js';
import { coordinateRatio } from '../../data/ratios.js';

// ==================== 第 11 關組件：正負傳送帶（分類滑卡） ====================
const LV11_QUAD_INFO = {
  '1': { key: '1', roman: 'I', label: '第 I 象限', coord: '(+, +)', xyText: 'x > 0, y > 0', xPos: true, yPos: true, arrow: '↗ 右上' },
  '2': { key: '2', roman: 'II', label: '第 II 象限', coord: '(−, +)', xyText: 'x < 0, y > 0', xPos: false, yPos: true, arrow: '↖ 左上' },
  '3': { key: '3', roman: 'III', label: '第 III 象限', coord: '(−, −)', xyText: 'x < 0, y < 0', xPos: false, yPos: false, arrow: '↙ 左下' },
  '4': { key: '4', roman: 'IV', label: '第 IV 象限', coord: '(+, −)', xyText: 'x > 0, y < 0', xPos: true, yPos: false, arrow: '↘ 右下' }
};

const LV11_DEF_SLOTS = [
  { key: 'y/r', fn: 'sin', label: 'y/r', arrow: '↖ 左上' },
  { key: 'x/r', fn: 'cos', label: 'x/r', arrow: '⬆ 正上' },
  { key: 'y/x', fn: 'tan', label: 'y/x', arrow: '↗ 右上' }
];

const LV11_QUAD_GRID = ['2', '1', '3', '4'];

// 第 11 關 P0 & P1 共用題庫：正一圈 (0°~360°) + 負半圈 (-180°~0°)，非軸角
const LV11_SIGN_POOL = [
  // 第 I 象限（低權重校準題，抽題時嚴格控管出現頻率）
  { id: 'q1_sin40', fn: 'sin', angle: 40, angleText: '40°', expr: 'sin 40°', quad: '1', def: 'y/r', ans: 'pos', isNegAngle: false },
  { id: 'q1_cos55', fn: 'cos', angle: 55, angleText: '55°', expr: 'cos 55°', quad: '1', def: 'x/r', ans: 'pos', isNegAngle: false },
  { id: 'q1_tan70', fn: 'tan', angle: 70, angleText: '70°', expr: 'tan 70°', quad: '1', def: 'y/x', ans: 'pos', isNegAngle: false },
  // 第 II 象限（正角）
  { id: 'q2_sin140', fn: 'sin', angle: 140, angleText: '140°', expr: 'sin 140°', quad: '2', def: 'y/r', ans: 'pos', isNegAngle: false },
  { id: 'q2_cos125', fn: 'cos', angle: 125, angleText: '125°', expr: 'cos 125°', quad: '2', def: 'x/r', ans: 'neg', isNegAngle: false },
  { id: 'q2_tan150', fn: 'tan', angle: 150, angleText: '150°', expr: 'tan 150°', quad: '2', def: 'y/x', ans: 'neg', isNegAngle: false },
  // 第 III 象限（正角 + 負半圈）
  { id: 'q3_sin220', fn: 'sin', angle: 220, angleText: '220°', expr: 'sin 220°', quad: '3', def: 'y/r', ans: 'neg', isNegAngle: false },
  { id: 'q3_cos210', fn: 'cos', angle: 210, angleText: '210°', expr: 'cos 210°', quad: '3', def: 'x/r', ans: 'neg', isNegAngle: false },
  { id: 'q3_tan235', fn: 'tan', angle: 235, angleText: '235°', expr: 'tan 235°', quad: '3', def: 'y/x', ans: 'pos', isNegAngle: false },
  { id: 'q3_sin_n120', fn: 'sin', angle: -120, angleText: '-120°', expr: 'sin(-120°)', quad: '3', def: 'y/r', ans: 'neg', isNegAngle: true },
  { id: 'q3_cos_n145', fn: 'cos', angle: -145, angleText: '-145°', expr: 'cos(-145°)', quad: '3', def: 'x/r', ans: 'neg', isNegAngle: true },
  { id: 'q3_tan_n135', fn: 'tan', angle: -135, angleText: '-135°', expr: 'tan(-135°)', quad: '3', def: 'y/x', ans: 'pos', isNegAngle: true },
  // 第 IV 象限（正角 + 負半圈）
  { id: 'q4_sin310', fn: 'sin', angle: 310, angleText: '310°', expr: 'sin 310°', quad: '4', def: 'y/r', ans: 'neg', isNegAngle: false },
  { id: 'q4_cos320', fn: 'cos', angle: 320, angleText: '320°', expr: 'cos 320°', quad: '4', def: 'x/r', ans: 'pos', isNegAngle: false },
  { id: 'q4_tan315', fn: 'tan', angle: 315, angleText: '315°', expr: 'tan 315°', quad: '4', def: 'y/x', ans: 'neg', isNegAngle: false },
  { id: 'q4_sin_n45', fn: 'sin', angle: -45, angleText: '-45°', expr: 'sin(-45°)', quad: '4', def: 'y/r', ans: 'neg', isNegAngle: true },
  { id: 'q4_cos_n40', fn: 'cos', angle: -40, angleText: '-40°', expr: 'cos(-40°)', quad: '4', def: 'x/r', ans: 'pos', isNegAngle: true },
  { id: 'q4_tan_n50', fn: 'tan', angle: -50, angleText: '-50°', expr: 'tan(-50°)', quad: '4', def: 'y/x', ans: 'neg', isNegAngle: true }
];

const LV11_P2_CONDS = {
  sin_pos: { text: 'sin θ > 0', short: 'sin > 0', quads: ['1', '2'], tag: 'y > 0', hint: 'sin θ = y/r > 0，看 y > 0 的上半平面（第 I、II 象限）' },
  sin_neg: { text: 'sin θ < 0', short: 'sin < 0', quads: ['3', '4'], tag: 'y < 0', hint: 'sin θ = y/r < 0，看 y < 0 的下半平面（第 III、IV 象限）' },
  cos_pos: { text: 'cos θ > 0', short: 'cos > 0', quads: ['1', '4'], tag: 'x > 0', hint: 'cos θ = x/r > 0，看 x > 0 的右半平面（第 I、IV 象限）' },
  cos_neg: { text: 'cos θ < 0', short: 'cos < 0', quads: ['2', '3'], tag: 'x < 0', hint: 'cos θ = x/r < 0，看 x < 0 的左半平面（第 II、III 象限）' },
  tan_pos: { text: 'tan θ > 0', short: 'tan > 0', quads: ['1', '3'], tag: 'x,y 同號', hint: 'tan θ = y/x > 0，x 與 y 同號（第 I、III 象限）' },
  tan_neg: { text: 'tan θ < 0', short: 'tan < 0', quads: ['2', '4'], tag: 'x,y 異號', hint: 'tan θ = y/x < 0，x 與 y 異號（第 II、IV 象限）' },
  sc_pos:  { text: 'sin θ · cos θ > 0', short: 'sin·cos > 0', quads: ['1', '3'], tag: '同號', hint: '乘積 > 0 代表 sin 與 cos 同號（x, y 同號），落在第 I、III 象限' },
  sc_neg:  { text: 'sin θ · cos θ < 0', short: 'sin·cos < 0', quads: ['2', '4'], tag: '異號', hint: '乘積 < 0 代表 sin 與 cos 異號（x, y 異號），落在第 II、IV 象限' },
  st_pos:  { text: 'sin θ · tan θ > 0', short: 'sin·tan > 0', quads: ['1', '4'], tag: '同號', hint: '乘積 > 0 代表 sin 與 tan 同號（等同 cos θ > 0），落在第 I、IV 象限' },
  st_neg:  { text: 'sin θ · tan θ < 0', short: 'sin·tan < 0', quads: ['2', '3'], tag: '異號', hint: '乘積 < 0 代表 sin 與 tan 異號（等同 cos θ < 0），落在第 II、III 象限' },
  ct_pos:  { text: 'cos θ · tan θ > 0', short: 'cos·tan > 0', quads: ['1', '2'], tag: '同號', hint: '乘積 > 0 代表 cos 與 tan 同號（化簡為 sin θ > 0），落在第 I、II 象限' },
  ct_neg:  { text: 'cos θ · tan θ < 0', short: 'cos·tan < 0', quads: ['3', '4'], tag: '異號', hint: '乘積 < 0 代表 cos 與 tan 異號（化簡為 sin θ < 0），落在第 III、IV 象限' }
};

const makeLv11P2Item = (id, tier, tierLabel, c1Key, c2Key, ans) => ({
  id,
  phase: 2,
  tier,
  tierLabel,
  cond1: LV11_P2_CONDS[c1Key],
  cond2: LV11_P2_CONDS[c2Key],
  ans
});

// P2 方案 1 漸進題庫：Tier 0 雙單項 → Tier 1 單項＋乘積 → Tier 2 雙乘積壓軸（主打 II/III/IV 象限）
const LV11_P2_SINGLE_POOL = [
  makeLv11P2Item('p2s_q2_sc', 0, '雙單項', 'sin_pos', 'cos_neg', '2'),
  makeLv11P2Item('p2s_q2_st', 0, '雙單項', 'sin_pos', 'tan_neg', '2'),
  makeLv11P2Item('p2s_q2_ct', 0, '雙單項', 'cos_neg', 'tan_neg', '2'),
  makeLv11P2Item('p2s_q3_sc', 0, '雙單項', 'sin_neg', 'cos_neg', '3'),
  makeLv11P2Item('p2s_q3_st', 0, '雙單項', 'sin_neg', 'tan_pos', '3'),
  makeLv11P2Item('p2s_q3_ct', 0, '雙單項', 'cos_neg', 'tan_pos', '3'),
  makeLv11P2Item('p2s_q4_cs', 0, '雙單項', 'cos_pos', 'sin_neg', '4'),
  makeLv11P2Item('p2s_q4_ct', 0, '雙單項', 'cos_pos', 'tan_neg', '4'),
  makeLv11P2Item('p2s_q4_st', 0, '雙單項', 'sin_neg', 'tan_neg', '4'),
  makeLv11P2Item('p2s_q1_ct', 0, '雙單項', 'cos_pos', 'tan_pos', '1')
];

const LV11_P2_MIXED_POOL = [
  makeLv11P2Item('p2m_q1_sc_c', 1, '單項×乘積', 'sc_pos', 'cos_pos', '1'),
  makeLv11P2Item('p2m_q2_sc_s', 1, '單項×乘積', 'sc_neg', 'sin_pos', '2'),
  makeLv11P2Item('p2m_q2_st_s', 1, '單項×乘積', 'st_neg', 'sin_pos', '2'),
  makeLv11P2Item('p2m_q2_sc_c', 1, '單項×乘積', 'sc_neg', 'cos_neg', '2'),
  makeLv11P2Item('p2m_q3_sc_s', 1, '單項×乘積', 'sc_pos', 'sin_neg', '3'),
  makeLv11P2Item('p2m_q3_st_t', 1, '單項×乘積', 'st_neg', 'tan_pos', '3'),
  makeLv11P2Item('p2m_q3_ct_c', 1, '單項×乘積', 'ct_neg', 'cos_neg', '3'),
  makeLv11P2Item('p2m_q4_sc_c', 1, '單項×乘積', 'sc_neg', 'cos_pos', '4'),
  makeLv11P2Item('p2m_q4_ct_c', 1, '單項×乘積', 'ct_neg', 'cos_pos', '4'),
  makeLv11P2Item('p2m_q4_st_t', 1, '單項×乘積', 'st_pos', 'tan_neg', '4')
];

const LV11_P2_DOUBLE_PROD_POOL = [
  makeLv11P2Item('p2d_q1_sc_ct', 2, '雙乘積壓軸', 'sc_pos', 'ct_pos', '1'),
  makeLv11P2Item('p2d_q2_sc_st', 2, '雙乘積壓軸', 'sc_neg', 'st_neg', '2'),
  makeLv11P2Item('p2d_q2_sc_ct', 2, '雙乘積壓軸', 'sc_neg', 'ct_pos', '2'),
  makeLv11P2Item('p2d_q2_st_ct', 2, '雙乘積壓軸', 'st_neg', 'ct_pos', '2'),
  makeLv11P2Item('p2d_q3_sc_st', 2, '雙乘積壓軸', 'sc_pos', 'st_neg', '3'),
  makeLv11P2Item('p2d_q3_sc_ct', 2, '雙乘積壓軸', 'sc_pos', 'ct_neg', '3'),
  makeLv11P2Item('p2d_q3_st_ct', 2, '雙乘積壓軸', 'st_neg', 'ct_neg', '3'),
  makeLv11P2Item('p2d_q4_sc_ct', 2, '雙乘積壓軸', 'sc_neg', 'ct_neg', '4'),
  makeLv11P2Item('p2d_q4_sc_st', 2, '雙乘積壓軸', 'sc_neg', 'st_pos', '4'),
  makeLv11P2Item('p2d_q4_st_ct', 2, '雙乘積壓軸', 'st_pos', 'ct_neg', '4')
];

const buildLv11AngleTip = (q) => {
  const qInfo = LV11_QUAD_INFO[q.quad];
  if (q.isNegAngle) {
    const cot = q.angle + 360;
    return `${q.angleText} 為順時針旋轉（同界 ${cot}°），落在${qInfo.label}！`;
  }
  const rangeMap = { '1': '0° 與 90°', '2': '90° 與 180°', '3': '180° 與 270°', '4': '270° 與 360°' };
  return `${q.angleText} 介於 ${rangeMap[q.quad]} 之間，落在${qInfo.label}！`;
};

const buildLv11SignTip = (q) => {
  const qInfo = LV11_QUAD_INFO[q.quad];
  const signWord = q.ans === 'pos' ? '正值 (> 0)' : '負值 (< 0)';
  if (q.fn === 'tan') {
    const same = qInfo.xPos === qInfo.yPos ? '同號相除為正' : '異號相除為負';
    return `${qInfo.label} ${qInfo.xyText}，tan θ = y/x ${same}，故為${signWord}`;
  }
  const axis = q.fn === 'sin' ? 'y' : 'x';
  return `${qInfo.label} ${qInfo.xyText}，r 恆正，代入 ${q.fn} θ = ${q.def}（看 ${axis}）得${signWord}`;
};

export { LV11_DEF_SLOTS, LV11_P2_CONDS, LV11_P2_DOUBLE_PROD_POOL, LV11_P2_MIXED_POOL, LV11_P2_SINGLE_POOL, LV11_QUAD_GRID, LV11_QUAD_INFO, LV11_SIGN_POOL, buildLv11AngleTip, buildLv11SignTip };

const buildSignPhase3 = (phase, usedIds, allowQ1) => {
  const fns = shuffle(['sin', 'cos', 'tan']);
  const pickOne = (fn, preferNeg, forbidQ1) => {
    let cands = LV11_SIGN_POOL.filter(it => it.fn === fn && !usedIds.has(it.id));
    if (forbidQ1) cands = cands.filter(it => it.quad !== '1');
    if (preferNeg === true) {
      const negs = cands.filter(it => it.isNegAngle);
      if (negs.length > 0) cands = negs;
    } else if (preferNeg === false) {
      const pos = cands.filter(it => !it.isNegAngle);
      if (pos.length > 0) cands = pos;
    }
    if (cands.length === 0) cands = LV11_SIGN_POOL.filter(it => it.fn === fn);
    return shuffle(cands)[0];
  };

  // 決定哪一題用負角（至少 1 題負角，至多 2 題負角），以及是否出現 1 題 Q1（約 25% 機率）
  const negIndex = Math.floor(Math.random() * 3);
  const includeQ1 = allowQ1 && Math.random() < 0.25;
  const q1Index = includeQ1 ? ((negIndex + 1 + Math.floor(Math.random() * 2)) % 3) : -1;

  const picked = [];
  const usedQuads = new Set();
  fns.forEach((fn, idx) => {
    let item;
    if (idx === q1Index) {
      const q1Cands = LV11_SIGN_POOL.filter(it => it.fn === fn && it.quad === '1' && !usedIds.has(it.id));
      item = q1Cands[0] || pickOne(fn, false, true);
    } else if (idx === negIndex) {
      const negCands = LV11_SIGN_POOL.filter(it => it.fn === fn && it.isNegAngle && !usedIds.has(it.id) && !usedQuads.has(it.quad));
      item = negCands.length > 0 ? shuffle(negCands)[0] : pickOne(fn, true, true);
    } else {
      const nonQ1 = LV11_SIGN_POOL.filter(it => it.fn === fn && it.quad !== '1' && !usedIds.has(it.id) && !usedQuads.has(it.quad));
      item = nonQ1.length > 0 ? shuffle(nonQ1)[0] : pickOne(fn, null, true);
    }
    usedIds.add(item.id);
    usedQuads.add(item.quad);
    picked.push({ phase, ...item });
  });
  return picked;
};

// P2 方案 1：第 1 題雙單項 → 第 2 題單項×乘積 → 第 3 題雙乘積壓軸，且三題象限不重複
const buildP2Phase3 = () => {
  const usedAns = new Set();
  const q1 = shuffle(LV11_P2_SINGLE_POOL)[0];
  usedAns.add(q1.ans);

  const t1Cands = LV11_P2_MIXED_POOL.filter(it => !usedAns.has(it.ans));
  const q2 = shuffle(t1Cands.length > 0 ? t1Cands : LV11_P2_MIXED_POOL)[0];
  usedAns.add(q2.ans);

  const t2Cands = LV11_P2_DOUBLE_PROD_POOL.filter(it => !usedAns.has(it.ans));
  const q3 = shuffle(t2Cands.length > 0 ? t2Cands : LV11_P2_DOUBLE_PROD_POOL)[0];

  return [q1, q2, q3];
};

// P1：單條件逆推 3 題（sin / cos / tan 各 1 題，保證正負皆出現；先選定義再選 2 象限）
const buildP1Phase3 = () => {
  const fns = shuffle(['sin', 'cos', 'tan']);
  const signs = shuffle(['pos', 'neg', Math.random() < 0.5 ? 'pos' : 'neg']);
  return fns.map((fn, idx) => {
    const { numKey, denKey } = coordinateRatio(fn);
    const key = `${fn}_${signs[idx]}`;
    return {
      id: `p1_${key}`,
      phase: 1,
      fn,
      def: numKey + '/' + denKey,
      cond: LV11_P2_CONDS[key]
    };
  });
};

export const buildFullRunQueue = () => {
  const usedIds = new Set();
  const p0 = buildSignPhase3(0, usedIds, true);
  const p1 = buildP1Phase3();
  const p2 = buildP2Phase3();
  return [...p0, ...p1, ...p2];
};
