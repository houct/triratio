import React from 'react';
import { shuffle } from '../../utils/shuffle.js';

// ==================== 第 5 關組件：三大關係試煉（雙欄等式速配｜直式化＋反例提示） ====================
const renderLv5CardLabel = (label, fracParts = null) => {
  if (fracParts) {
    return (
      <span className="inline-flex flex-col items-center leading-none">
        <span className="px-1.5 pb-0.5 border-b-2 border-current">{fracParts[0]}</span>
        <span className="px-1.5 pt-0.5">{fracParts[1]}</span>
      </span>
    );
  }
  return <span>{label}</span>;
};

// 右欄用餘角關係去重，例如 sin 15° 與 cos 75° 不能分別當作正解與誘答。
function answerIdentity(label) {
  const m = /^cos(²?) *([0-9]+)°$/.exec(label);
  return m ? 'sin' + m[1] + (90 - Number(m[2])) + '°' : label.replaceAll(' ', '');
}

const buildLv5RelationsWave = (phase) => {
  const ref1 = [15, 20, 25, 34, 40, 50, 65, 72][Math.floor(Math.random() * 8)];
  const ref2 = [18, 22, 28, 35, 55, 62, 70, 75][Math.floor(Math.random() * 8)];
  const comp1 = 90 - ref1;
  const comp2 = 90 - ref2;

  const pools = {
    0: [
      { id: 'p0_comp_s', left: `sin ${ref1}°`, right: `cos ${comp1}°`, valKey: `cos_${comp1}`, traps: [{ valKey: `sin_${comp1}`, label: `sin ${comp1}°` }, { valKey: `cos_${ref1}`, label: `cos ${ref1}°` }], tip: `餘角互換：sin(${ref1}°) = cos(90° - ${ref1}°) = cos ${comp1}°` },
      { id: 'p0_comp_c', left: `cos ${ref2}°`, right: `sin ${comp2}°`, valKey: `sin_${comp2}`, traps: [{ valKey: `cos_${comp2}`, label: `cos ${comp2}°` }, { valKey: `sin_${ref2}`, label: `sin ${ref2}°` }], tip: `餘角互換：cos(${ref2}°) = sin(90° - ${ref2}°) = sin ${comp2}°` },
      { id: 'p0_sq_num', left: `sin²${ref1}° + cos²${ref1}°`, right: '1', valKey: 'const_1_num', traps: [{ valKey: 'sin_plus_cos', label: 'sin θ + cos θ' }, { valKey: 'const_2', label: '2' }], tip: `平方關係：sin²${ref1}° + cos²${ref1}° = 1。兩項都要平方。` },
      { id: 'p0_sq_th', left: 'sin²θ + cos²θ', right: '1', valKey: 'const_1_th', traps: [{ valKey: 'sin_plus_cos', label: 'sin θ + cos θ' }, { valKey: 'const_0', label: '0' }], tip: '平方關係：sin²θ + cos²θ = 1（例如 sin θ = 3/5、cos θ = 4/5 時，兩者相加為 7/5 ≠ 1）' },
      { id: 'p0_quo_num', left: `sin ${ref2}° / cos ${ref2}°`, frac: [`sin ${ref2}°`, `cos ${ref2}°`], right: `tan ${ref2}°`, valKey: `tan_${ref2}`, traps: [{ valKey: `tan_${comp2}`, label: `tan ${comp2}°` }, { valKey: `sin_${ref2}`, label: `sin ${ref2}°` }], tip: `商數關係：sin ${ref2}° / cos ${ref2}° = tan ${ref2}°。分子、分母的斜邊可約去。` },
      { id: 'p0_quo_th', left: 'sin θ / cos θ', frac: ['sin θ', 'cos θ'], right: 'tan θ', valKey: 'tan_th', traps: [{ valKey: 'sin_th', label: 'sin θ' }, { valKey: 'cos_th', label: 'cos θ' }], tip: '商數關係：tan θ = sin θ / cos θ（斜邊約分消去）' }
    ],
    1: [
      { id: 'p1_sq_c', left: '1 - sin²θ', right: 'cos²θ', valKey: 'cos2_th', traps: [{ valKey: 'cos_th', label: 'cos θ' }, { valKey: 'one_minus_sin', label: '1 - sin θ' }], tip: `平方關係：sin²θ + cos²θ = 1，所以 1 − sin²θ = cos²θ。` },
      { id: 'p1_sq_s', left: `1 - cos²${ref1}°`, right: `sin²${ref1}°`, valKey: `sin2_${ref1}`, traps: [{ valKey: `sin_${ref1}`, label: `sin ${ref1}°` }, { valKey: `cos2_${ref1}`, label: `cos²${ref1}°` }], tip: `平方關係：sin²${ref1}° + cos²${ref1}° = 1，所以 1 − cos²${ref1}° = sin²${ref1}°。` },
      { id: 'p1_sq_comp', left: `1 - sin²${ref2}°`, right: `sin²${comp2}°`, valKey: `sin2_${comp2}`, traps: [{ valKey: `sin_${comp2}`, label: `sin ${comp2}°` }, { valKey: `cos_${ref2}`, label: `cos ${ref2}°` }], tip: `平方＋餘角：1 - sin²${ref2}° = cos²${ref2}° = sin²${comp2}°` },
      { id: 'p1_mul', left: 'tan θ · cos θ', right: 'sin θ', valKey: 'sin_th', traps: [{ valKey: 'cos_th', label: 'cos θ' }, { valKey: 'tan2_th', label: 'tan²θ' }], tip: `商數關係：tan θ = sin θ / cos θ，兩邊乘 cos θ 得 tan θ · cos θ = sin θ。` },
      { id: 'p1_quo_sq', left: 'sin²θ / cos²θ', frac: ['sin²θ', 'cos²θ'], right: 'tan²θ', valKey: 'tan2_th', traps: [{ valKey: 'tan_th', label: 'tan θ' }, { valKey: 'const_1_q', label: '1' }], tip: `商數平方：(sin θ / cos θ)² = tan²θ。` },
      { id: 'p1_div', left: `sin ${ref1}° / tan ${ref1}°`, frac: [`sin ${ref1}°`, `tan ${ref1}°`], right: `cos ${ref1}°`, valKey: `cos_${ref1}`, traps: [{ valKey: `sin_${ref1}`, label: `sin ${ref1}°` }, { valKey: `tan_${ref1}`, label: `tan ${ref1}°` }], tip: `商數關係：tan ${ref1}° = sin ${ref1}° / cos ${ref1}°，所以 sin ${ref1}° / tan ${ref1}° = cos ${ref1}°。` },
      { id: 'p1_comp_sq1', left: `sin²${ref1}° + sin²${comp1}°`, right: '1', valKey: 'const_1_a', traps: [{ valKey: 'const_2', label: '2' }, { valKey: 'const_0', label: '0' }], tip: `餘角＋平方：sin ${comp1}° = cos ${ref1}°，故平方和 = 1` },
      { id: 'p1_comp_sq2', left: `cos²${ref2}° + cos²${comp2}°`, right: '1', valKey: 'const_1_b', traps: [{ valKey: 'const_2', label: '2' }, { valKey: 'sin_plus_cos', label: 'sin θ + cos θ' }], tip: `餘角＋平方：cos ${comp2}° = sin ${ref2}°，故平方和 = 1` },
      { id: 'p1_sq_zero', left: '(1 - sin²θ) - cos²θ', right: '0', valKey: 'const_0_z', traps: [{ valKey: 'const_1_z', label: '1' }, { valKey: 'neg_1', label: '-1' }], tip: `先把 1 − sin²θ 換成 cos²θ，再減 cos²θ 得 0。` }
    ],
    2: [
      { id: 'p2_exp', left: '(sin θ + cos θ)² - 2sin θ cos θ', right: '1', valKey: 'const_1_a', traps: [{ valKey: 'const_0', label: '0' }, { valKey: 'two_sc', label: '2sin θ cos θ' }], tip: `展開平方後，中間的 2sin θ cos θ 抵消，剩下 sin²θ + cos²θ = 1。` },
      { id: 'p2_comp_tan1', left: `sin ${ref1}° / sin ${comp1}°`, frac: [`sin ${ref1}°`, `sin ${comp1}°`], right: `tan ${ref1}°`, valKey: `tan_${ref1}`, traps: [{ valKey: `tan_${comp1}`, label: `tan ${comp1}°` }, { valKey: `cos_${ref1}`, label: `cos ${ref1}°` }], tip: `餘角＋商數：分母 sin ${comp1}° = cos ${ref1}°，比值即 tan ${ref1}°` },
      { id: 'p2_comp_tan2', left: `cos ${ref2}° / cos ${comp2}°`, frac: [`cos ${ref2}°`, `cos ${comp2}°`], right: `tan ${comp2}°`, valKey: `tan_${comp2}`, traps: [{ valKey: `tan_${ref2}`, label: `tan ${ref2}°` }, { valKey: `sin_${comp2}`, label: `sin ${comp2}°` }], tip: `餘角＋商數：分子 cos ${ref2}° = sin ${comp2}°，比值即 tan ${comp2}°` },
      { id: 'p2_red_s', left: '(1 - cos²θ) / sin θ', frac: ['1 - cos²θ', 'sin θ'], right: 'sin θ', valKey: 'sin_th', traps: [{ valKey: 'sin2_th', label: 'sin²θ' }, { valKey: 'cos_th', label: 'cos θ' }], tip: '分子 1 - cos²θ = sin²θ，約分後得 sin θ' },
      { id: 'p2_red_c', left: '(1 - sin²θ) / cos θ', frac: ['1 - sin²θ', 'cos θ'], right: 'cos θ', valKey: 'cos_th', traps: [{ valKey: 'cos2_th', label: 'cos²θ' }, { valKey: 'sin_th', label: 'sin θ' }], tip: '分子 1 - sin²θ = cos²θ，約分後得 cos θ' },
      { id: 'p2_sq_diff', left: 'cos²θ - (1 - sin²θ)', right: '0', valKey: 'const_0', traps: [{ valKey: 'const_1', label: '1' }, { valKey: 'neg_1', label: '-1' }], tip: `先把 1 − sin²θ 換成 cos²θ，兩項相減得 0。` },
      { id: 'p2_tan_sq', left: 'tan²θ · cos²θ', right: 'sin²θ', valKey: 'sin2_th', traps: [{ valKey: 'cos2_th', label: 'cos²θ' }, { valKey: 'sin_th', label: 'sin θ' }], tip: `將 tan θ · cos θ = sin θ 兩邊平方，得到 tan²θ · cos²θ = sin²θ。` },
      { id: 'p2_sq_sub', left: '(sin θ - cos θ)² + 2sin θ cos θ', right: '1', valKey: 'const_1_b', traps: [{ valKey: 'const_0', label: '0' }, { valKey: 'neg_1', label: '-1' }], tip: '展開為 sin²θ - 2sinθcosθ + cos²θ + 2sinθcosθ = 1' },
      { id: 'p2_comp_mul', left: `sin ${ref1}° · tan ${comp1}°`, right: `cos ${ref1}°`, valKey: `cos_${ref1}`, traps: [{ valKey: `sin_${ref1}`, label: `sin ${ref1}°` }, { valKey: `tan_${ref1}`, label: `tan ${ref1}°` }], tip: `餘角＋商數：tan ${comp1}° = sin ${comp1}°/cos ${comp1}° = cos ${ref1}°/sin ${ref1}°，約去 sin ${ref1}° 得 cos ${ref1}°` },
      { id: 'p2_sq_sum2', left: '(sin θ + cos θ)² + (sin θ - cos θ)²', right: '2', valKey: 'const_2', traps: [{ valKey: 'const_1_s2', label: '1' }, { valKey: 'const_4', label: '4' }], tip: `展開相加，交叉項抵消，得到 2(sin²θ + cos²θ) = 2。` }
    ]
  };

  const distractorPool = [
    { valKey: 'const_0', label: '0' },
    { valKey: 'const_2', label: '2' },
    { valKey: 'tan2_th', label: 'tan²θ' },
    { valKey: 'sin_plus_cos', label: 'sin θ + cos θ' },
    { valKey: 'neg_1', label: '-1' },
    { valKey: `sin_${ref1}`, label: `sin ${ref1}°` },
    { valKey: `cos_${ref2}`, label: `cos ${ref2}°` }
  ];

  const pool = pools[phase] || pools[0];
  const byId = Object.fromEntries(pool.map(p => [p.id, p]));
  const extraDistractors = 3;
  const used = new Set();
  const phaseGroups = {
    0: [['p0_comp_s', 'p0_comp_c'], ['p0_sq_num', 'p0_sq_th'], ['p0_quo_num', 'p0_quo_th']],
    1: [['p1_sq_c', 'p1_sq_s', 'p1_sq_zero'], ['p1_mul', 'p1_quo_sq', 'p1_div'], ['p1_sq_comp', 'p1_comp_sq1', 'p1_comp_sq2']],
    2: [['p2_exp', 'p2_sq_sub', 'p2_sq_sum2'], ['p2_comp_tan1', 'p2_comp_tan2', 'p2_comp_mul'], ['p2_red_s', 'p2_red_c', 'p2_sq_diff', 'p2_tan_sq']]
  };
  // 各類型各取一張。若前一組用了相同答案，改選本組其他題型。
  const chosen = phaseGroups[phase].map(group => {
    const item = shuffle(group).map(id => byId[id]).find(q => !used.has(answerIdentity(q.right)));
    used.add(answerIdentity(item.right));
    return item;
  });

  const traps = shuffle(chosen.flatMap(item => item.traps));
  const chosenTraps = [];
  for (const { label, valKey } of [...traps, ...shuffle(distractorPool)]) {
    const identity = answerIdentity(label);
    if (used.has(identity)) continue;
    used.add(identity);
    chosenTraps.push({ valKey, label, isDistractor: true });
    if (chosenTraps.length === extraDistractors) break;
  }

  const now = Date.now();
  const leftCards = shuffle(chosen).map((item, idx) => ({
    uid: `L5_${now}_${idx}`,
    id: item.id,
    valKey: item.valKey,
    label: item.left,
    frac: item.frac || null,
    firstHint: item.id === 'p2_comp_tan1' ? `先換寫分母。sin ${comp1}° = cos ${ref1}°，再看分子與分母的比。`
      : item.id === 'p2_comp_tan2' ? `先換寫分子。cos ${ref2}° = sin ${comp2}°，再用商數關係。`
      : item.id === 'p2_comp_mul' ? `先把 sin ${ref1}° 換成 cos ${comp1}°，再把 tan 寫成分數。`
      : null,
    tip: item.tip
  }));
  const rightCards = shuffle([
    ...chosen.map(item => ({ valKey: item.valKey, label: item.right, isDistractor: false })),
    ...chosenTraps
  ]).map((item, idx) => ({
    uid: `R5_${now}_${idx}`,
    valKey: item.valKey,
    label: item.label,
    isDistractor: item.isDistractor
  }));

  return { leftCards, rightCards };
};

export { buildLv5RelationsWave, renderLv5CardLabel };
