import { shuffle } from '../../utils/shuffle.js';

// ==================== 第 12 關組件：廣轉銳密碼輪（P0 sin → P1 cos → P2 tan，雙輪＋固定鐫刻環） ====================
const LV12_SIGNS = ['+', '−'];
const LV12_REFS = [20, 30, 40, 50, 60, 70];

const buildLevel12Deck = () => {
  // 每個 Phase 固定 3 題（2 題正角異象限：1 正值＋1 負值；1 題負角 1/4 圈 -20°~-70°），且同階段 3 題參考銳角互不重複
  const makeAngle = (quad, refDeg, isNeg) => {
    if (isNeg) return quad === 3 ? -180 + refDeg : -refDeg;
    return quad === 2 ? 180 - refDeg : quad === 3 ? 180 + refDeg : 360 - refDeg;
  };

  const usedRefsGlobal = [];
  const pick3Refs = () => {
    const freshFirst = shuffle(LV12_REFS.filter(r => !usedRefsGlobal.includes(r)));
    const rest = shuffle(LV12_REFS.filter(r => usedRefsGlobal.includes(r)));
    const chosen = [...freshFirst, ...rest].slice(0, 3);
    usedRefsGlobal.push(...chosen);
    return chosen;
  };

  const phaseSpecs = [
    // P0: sin（正角：第 II 象限正值 ＋ 第 III/IV 象限負值；負角：第 IV 象限 -θ）
    { phase: 0, func: 'sin', posQuad: 2, negQuads: [3, 4] },
    // P1: cos（正角：第 IV 象限正值 ＋ 第 II/III 象限負值；負角：第 IV 象限 -θ）
    { phase: 1, func: 'cos', posQuad: 4, negQuads: [2, 3] },
    // P2: tan（正角：第 III 象限正值 ＋ 第 II/IV 象限負值；負角：第 III 象限 −180° + θ）
    { phase: 2, func: 'tan', posQuad: 3, negQuads: [2, 4] }
  ];

  const deck = [];
  phaseSpecs.forEach(({ phase, func, posQuad, negQuads }) => {
    const [r1, r2, r3] = pick3Refs();
    const negQuad = negQuads[Math.floor(Math.random() * negQuads.length)];

    const rawItems = shuffle([
      { quad: posQuad, refDeg: r1, isNeg: false },
      { quad: negQuad, refDeg: r2, isNeg: false },
      { quad: phase === 2 ? 3 : 4, refDeg: r3, isNeg: true }
    ]);

    rawItems.forEach((item, idx) => {
      const deg = makeAngle(item.quad, item.refDeg, item.isNeg);
      const std = ((deg % 360) + 360) % 360;
      const quad = item.quad;
      const quadRoman = ['', 'I', 'II', 'III', 'IV'][quad];
      const refDeg = item.refDeg;
      const isPos = func === 'sin' ? (quad === 1 || quad === 2) : func === 'cos' ? (quad === 1 || quad === 4) : (quad === 1 || quad === 3);
      const ansSign = isPos ? '+' : '−';
      const otherRefs = LV12_REFS.filter(r => r !== refDeg);
      const initRef = otherRefs[Math.floor(Math.random() * otherRefs.length)];
      const initSign = LV12_SIGNS[Math.floor(Math.random() * LV12_SIGNS.length)];
      const axisAnchor = item.isNeg ? (quad === 3 ? '−180°' : '0°') : (quad === 2 || quad === 3 ? '180°' : '360°');
      const rhsSign = isPos ? '' : '−';
      const formulaText = item.isNeg && quad === 3
        ? `tan(${deg}°) = tan ${std}° = tan ${refDeg}°`
        : item.isNeg
        ? `${func}(−θ) = ${rhsSign}${func} θ`
        : quad === 2
        ? `${func}(180° − θ) = ${rhsSign}${func} θ`
        : quad === 3
        ? `${func}(180° + θ) = ${rhsSign}${func} θ`
        : `${func}(360° − θ) = ${rhsSign}${func} θ`;
      const signTip = `第 ${quadRoman} 象限：${formulaText}`;
      const refTip = `看與 ${axisAnchor} 的差距：${formulaText}`;

      deck.push({
        key: `lv12_${phase}_${idx}_${func}_${deg}_${Date.now()}`,
        phase,
        func,
        deg,
        isNeg: item.isNeg,
        std,
        quad,
        quadRoman,
        refDeg,
        ansSign,
        initSign,
        initRef,
        axisAnchor,
        formulaText,
        signTip,
        refTip
      });
    });
  });

  return deck;
};

export { LV12_REFS, LV12_SIGNS, buildLevel12Deck };
