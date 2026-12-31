import React from 'react';
import { shuffle } from '../../utils/shuffle.js';
import { drawLevel5Advanced } from './Level05Advanced.js';

// 第 05 關：題卡、等式預覽、配對結果和解題提示共用數學排版。
const renderLv5CardLabel = (label, fracParts = null) => {
  if (fracParts) {
    return (
      <span className="lv5-fraction inline-flex flex-col text-center whitespace-nowrap leading-none">
        <span className="px-1 pb-0.5 border-b-2 border-current">{fracParts[0]}</span>
        <span className="px-1 pt-0.5">{fracParts[1]}</span>
      </span>
    );
  }
  // 運算符號可以換行，函數、角度及括號內的算式保持在一起。
  const parts = label.split(/ (?=[+·-] )(?![^()]*\))/);
  return (
    <span className="lv5-expression">
      {parts.map((part, i) => (
        <React.Fragment key={i}>{i > 0 && ' '}<span className="inline-block whitespace-nowrap">{part}</span></React.Fragment>
      ))}
    </span>
  );
};

// 右欄用餘角關係去重，例如 sin 15° 與 cos 75° 不能分別當作正解與誘答。
function answerIdentity(label) {
  const m = /^cos(²?) *([0-9]+)°$/.exec(label);
  return m ? 'sin' + m[1] + (90 - Number(m[2])) + '°' : label.replaceAll(' ', '');
}

export function renderLv5Solution(card) {
  if (!card.steps) return card.tip;
  return (
    <span className="lv5-chain font-serif" aria-label={card.tip}>
      {[card.frac || card.label, ...card.steps, card.right].map((term, i) => (
        <span key={i} className="inline-flex items-center gap-1">
          {i > 0 && '='}
          {Array.isArray(term) ? renderLv5CardLabel(null, term) : renderLv5CardLabel(term)}
        </span>
      ))}
    </span>
  );
}

const drawOriginalWave = (phase) => {
  const ref1 = [15, 20, 25, 34, 40, 50, 65, 72][Math.floor(Math.random() * 8)];
  const ref2 = [18, 22, 28, 35, 55, 62, 70, 75][Math.floor(Math.random() * 8)];
  const comp1 = 90 - ref1;
  const comp2 = 90 - ref2;

  const pools = {
    0: [
      { id: 'p0_comp_s', firstHint: '找出和題目角度相加為 90° 的角，再換成餘弦。', left: `sin ${ref1}°`, right: `cos ${comp1}°`, valKey: `cos_${comp1}`, traps: [{ valKey: `sin_${comp1}`, label: `sin ${comp1}°` }, { valKey: `cos_${ref1}`, label: `cos ${ref1}°` }], tip: `餘角互換：sin(${ref1}°) = cos(90° - ${ref1}°) = cos ${comp1}°` },
      { id: 'p0_comp_c', firstHint: '找出和題目角度相加為 90° 的角，再換成正弦。', left: `cos ${ref2}°`, right: `sin ${comp2}°`, valKey: `sin_${comp2}`, traps: [{ valKey: `cos_${comp2}`, label: `cos ${comp2}°` }, { valKey: `sin_${ref2}`, label: `sin ${ref2}°` }], tip: `餘角互換：cos(${ref2}°) = sin(90° - ${ref2}°) = sin ${comp2}°` },
      { id: 'p0_sq_num', firstHint: '檢查看看，兩項是否同角且都已平方？', left: `sin²${ref1}° + cos²${ref1}°`, right: '1', valKey: 'const_1_num', traps: [{ valKey: 'sin_plus_cos', label: 'sin θ + cos θ' }, { valKey: 'const_2', label: '2' }], tip: `平方關係：sin²${ref1}° + cos²${ref1}° = 1。兩項都要平方。` },
      { id: 'p0_sq_th', firstHint: '想一想，同角的正弦平方與餘弦平方之和是多少？', left: 'sin²θ + cos²θ', right: '1', valKey: 'const_1_th', traps: [{ valKey: 'sin_plus_cos', label: 'sin θ + cos θ' }, { valKey: 'const_0', label: '0' }], tip: '平方關係：sin²θ + cos²θ = 1。兩項都要平方。' },
      { id: 'p0_quo_num', firstHint: '同角的正弦除以餘弦，可以換成哪個三角比？', left: `sin ${ref2}° / cos ${ref2}°`, frac: [`sin ${ref2}°`, `cos ${ref2}°`], right: `tan ${ref2}°`, valKey: `tan_${ref2}`, traps: [{ valKey: `tan_${comp2}`, label: `tan ${comp2}°` }, { valKey: `sin_${ref2}`, label: `sin ${ref2}°` }], tip: `商數關係：sin ${ref2}° / cos ${ref2}° = tan ${ref2}°。分子、分母的斜邊可約去。` },
      { id: 'p0_quo_th', firstHint: '同角的正弦除以餘弦，可以換成哪個三角比？', left: 'sin θ / cos θ', frac: ['sin θ', 'cos θ'], right: 'tan θ', valKey: 'tan_th', traps: [{ valKey: 'sin_th', label: 'sin θ' }, { valKey: 'cos_th', label: 'cos θ' }], tip: '商數關係：tan θ = sin θ / cos θ（斜邊約分消去）' }
    ],
    1: [
      { id: 'p1_sq_c', firstHint: '把平方關係中的正弦平方移到等號另一邊。', left: '1 - sin²θ', right: 'cos²θ', valKey: 'cos2_th', traps: [{ valKey: 'cos_th', label: 'cos θ' }, { valKey: 'one_minus_sin', label: '1 - sin θ' }], tip: `平方關係：sin²θ + cos²θ = 1，所以 1 − sin²θ = cos²θ。` },
      { id: 'p1_sq_s', firstHint: '把平方關係中的餘弦平方移到等號另一邊。', left: `1 - cos²${ref1}°`, right: `sin²${ref1}°`, valKey: `sin2_${ref1}`, traps: [{ valKey: `sin_${ref1}`, label: `sin ${ref1}°` }, { valKey: `cos2_${ref1}`, label: `cos²${ref1}°` }], tip: `平方關係：sin²${ref1}° + cos²${ref1}° = 1，所以 1 − cos²${ref1}° = sin²${ref1}°。` },
      { id: 'p1_sq_comp', firstHint: '先用平方關係移項，再找餘角的等價式。', left: `1 - sin²${ref2}°`, right: `sin²${comp2}°`, valKey: `sin2_${comp2}`, traps: [{ valKey: `sin_${comp2}`, label: `sin ${comp2}°` }, { valKey: `cos_${ref2}`, label: `cos ${ref2}°` }], tip: `平方＋餘角：1 - sin²${ref2}° = cos²${ref2}° = sin²${comp2}°` },
      { id: 'p1_mul', firstHint: '把正切寫成正弦除以餘弦，再約分。', left: 'tan θ · cos θ', right: 'sin θ', valKey: 'sin_th', traps: [{ valKey: 'cos_th', label: 'cos θ' }, { valKey: 'tan2_th', label: 'tan²θ' }], tip: `商數關係：tan θ = sin θ / cos θ，兩邊乘 cos θ 得 tan θ · cos θ = sin θ。` },
      { id: 'p1_quo_sq', firstHint: '先看分子和分母的比，記得保留平方。', left: 'sin²θ / cos²θ', frac: ['sin²θ', 'cos²θ'], right: 'tan²θ', valKey: 'tan2_th', traps: [{ valKey: 'tan_th', label: 'tan θ' }, { valKey: 'const_1_q', label: '1' }], tip: `商數平方：sin²θ / cos²θ = (sin θ / cos θ)² = tan²θ。` },
      { id: 'p1_div', firstHint: '先把分母的正切寫成分數，再約分。', left: `sin ${ref1}° / tan ${ref1}°`, frac: [`sin ${ref1}°`, `tan ${ref1}°`], right: `cos ${ref1}°`, valKey: `cos_${ref1}`, traps: [{ valKey: `sin_${ref1}`, label: `sin ${ref1}°` }, { valKey: `tan_${ref1}`, label: `tan ${ref1}°` }], tip: `商數關係：tan ${ref1}° = sin ${ref1}° / cos ${ref1}°，所以 sin ${ref1}° / tan ${ref1}° = cos ${ref1}°。` },
      { id: 'p1_comp_sq1', firstHint: '兩角互餘，試著把第二項改成餘弦平方。', left: `sin²${ref1}° + sin²${comp1}°`, right: '1', valKey: 'const_1_a', traps: [{ valKey: 'const_2', label: '2' }, { valKey: 'const_0', label: '0' }], tip: `餘角＋平方：sin²${ref1}° + sin²${comp1}° = sin²${ref1}° + cos²${ref1}° = 1` },
      { id: 'p1_comp_sq2', firstHint: '兩角互餘，試著把第二項改成正弦平方。', left: `cos²${ref2}° + cos²${comp2}°`, right: '1', valKey: 'const_1_b', traps: [{ valKey: 'const_2', label: '2' }, { valKey: 'sin_plus_cos', label: 'sin θ + cos θ' }], tip: `餘角＋平方：cos²${ref2}° + cos²${comp2}° = cos²${ref2}° + sin²${ref2}° = 1` },
      { id: 'p1_sq_zero', firstHint: '先用平方關係化簡括號，再比較前後兩項。', left: '(1 - sin²θ) - cos²θ', right: '0', valKey: 'const_0_z', traps: [{ valKey: 'const_1_z', label: '1' }, { valKey: 'neg_1', label: '-1' }], tip: `先把 1 − sin²θ 換成 cos²θ，再減 cos²θ 得 0。` }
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
    1: [['p1_sq_c', 'p1_sq_s', 'p1_sq_zero'], ['p1_mul', 'p1_quo_sq', 'p1_div'], ['p1_sq_comp', 'p1_comp_sq1', 'p1_comp_sq2']]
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

  return { chosen, traps: chosenTraps };
};

const buildLv5RelationsWave = (phase) => {
  const { chosen, traps, angle } = phase === 2 ? drawLevel5Advanced() : drawOriginalWave(phase);
  const now = Date.now();
  const leftCards = shuffle(chosen).map((item, idx) => ({
    uid: `L5_${now}_${idx}`,
    id: item.id,
    valKey: item.valKey,
    label: item.left,
    frac: item.frac || null,
    firstHint: item.firstHint,
    steps: item.steps,
    right: item.right,
    tip: item.tip
  }));
  const rightCards = shuffle([
    ...chosen.map(item => ({ valKey: item.valKey, label: item.right, isDistractor: false })),
    ...traps
  ]).map((item, idx) => ({
    uid: `R5_${now}_${idx}`,
    valKey: item.valKey,
    label: item.label,
    isDistractor: item.isDistractor
  }));

  return { leftCards, rightCards, angle };
};

export { buildLv5RelationsWave, renderLv5CardLabel };
