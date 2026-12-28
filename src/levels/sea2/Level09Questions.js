import { shuffle, shuffleInPlace } from '../../utils/shuffle.js';

// ==================== 第 9 關隨機題目生成器：坐標網格建築師 ====================
const generateLevel9Question = (phase, bagState = null, allowAxisPoint = false) => {
  // P1 最後一題有機會出現軸上點（不涉及象限角角度，純從 (x, y, r) 定義感受 0 與 ±1）
  if (allowAxisPoint && Math.random() < 0.65) {
    const axisPool = [
      { xVal: 3, yVal: 0, rVal: '3', rNum: 3, r2: 9, funcs: ['sin', 'cos', 'tan'] },
      { xVal: -4, yVal: 0, rVal: '4', rNum: 4, r2: 16, funcs: ['sin', 'cos', 'tan'] },
      { xVal: 0, yVal: 3, rVal: '3', rNum: 3, r2: 9, funcs: ['sin', 'cos'] },
      { xVal: 0, yVal: -4, rVal: '4', rNum: 4, r2: 16, funcs: ['sin', 'cos'] }
    ];
    const ap = axisPool[Math.floor(Math.random() * axisPool.length)];
    const targetFunc = ap.funcs[Math.floor(Math.random() * ap.funcs.length)];
    const correctNumeratorKey = targetFunc === 'cos' ? 'x' : 'y';
    const correctDenominatorKey = targetFunc === 'tan' ? 'x' : 'r';
    const k = Math.max(Math.abs(ap.xVal), Math.abs(ap.yVal));
    const rOptions = [{ label: ap.rVal, isCorrect: true }];
    const used = new Set([ap.rVal]);
    for (const d of ['0', String(ap.r2), `√${k}`, String(k + 1), String(k * 2)]) {
      if (rOptions.length >= 4) break;
      if (!used.has(d)) { used.add(d); rOptions.push({ label: d, isCorrect: false }); }
    }
    shuffleInPlace(rOptions);
    const coordTipMap = {
      sin: '廣義角定義：sin(θ) = y / r（縱坐標 ÷ 動徑長）',
      cos: '廣義角定義：cos(θ) = x / r（橫坐標 ÷ 動徑長）',
      tan: '廣義角定義：tan(θ) = y / x（縱坐標 ÷ 橫坐標）'
    };
    const axisFuncs = ap.funcs.length <= 2
      ? [...ap.funcs]
      : (() => {
          const other = ap.funcs.filter(f => f !== targetFunc);
          const second = other[Math.floor(Math.random() * other.length)];
          return ['sin', 'cos', 'tan'].filter(f => f === targetFunc || f === second);
        })();
    const targetSpecs = axisFuncs.map(f => ({
      func: f,
      numKey: f === 'cos' ? 'x' : 'y',
      denKey: f === 'tan' ? 'x' : 'r',
      tip: coordTipMap[f]
    }));
    return {
      phase, quad: 0, isAxis: true,
      xVal: ap.xVal, yVal: ap.yVal, rVal: ap.rVal, rNum: ap.rNum, r2: ap.r2,
      key: `axis,${ap.xVal},${ap.yVal},${axisFuncs.join('_')},${Date.now()}`,
      targetFunc: targetSpecs[0].func,
      correctNumeratorKey: targetSpecs[0].numKey,
      correctDenominatorKey: targetSpecs[0].denKey,
      targetSpecs,
      rOptions,
      conceptTip: targetSpecs[0].tip
    };
  }

  // 涵蓋 45° 對稱與經典小根式（配合 -4..4 52px 動態縮放保持寬敞）
  const triples = [
    { x: 1, y: 2, r2: 5, rLabel: '√5', rNum: Math.sqrt(5), group: '1-2' },
    { x: 2, y: 1, r2: 5, rLabel: '√5', rNum: Math.sqrt(5), group: '1-2' },
    { x: 1, y: 3, r2: 10, rLabel: '√10', rNum: Math.sqrt(10), group: '1-3' },
    { x: 3, y: 1, r2: 10, rLabel: '√10', rNum: Math.sqrt(10), group: '1-3' },
    { x: 2, y: 2, r2: 8, rLabel: '2√2', rNum: Math.SQRT2 * 2, group: '2-2' },
    { x: 3, y: 3, r2: 18, rLabel: '3√2', rNum: Math.SQRT2 * 3, group: '3-3' },
    { x: 3, y: 4, r2: 25, rLabel: '5', rNum: 5, group: '3-4' },
    { x: 4, y: 3, r2: 25, rLabel: '5', rNum: 5, group: '3-4' },
    { x: 2, y: 3, r2: 13, rLabel: '√13', rNum: Math.sqrt(13), group: '2-3' },
    { x: 3, y: 2, r2: 13, rLabel: '√13', rNum: Math.sqrt(13), group: '2-3' },
    { x: 2, y: 5, r2: 29, rLabel: '√29', rNum: Math.sqrt(29), group: '2-5' },
    { x: 5, y: 2, r2: 29, rLabel: '√29', rNum: Math.sqrt(29), group: '2-5' },
    { x: 3, y: 5, r2: 34, rLabel: '√34', rNum: Math.sqrt(34), group: '3-5' },
    { x: 5, y: 3, r2: 34, rLabel: '√34', rNum: Math.sqrt(34), group: '3-5' },
    { x: 4, y: 5, r2: 41, rLabel: '√41', rNum: Math.sqrt(41), group: '4-5' },
    { x: 5, y: 4, r2: 41, rLabel: '√41', rNum: Math.sqrt(41), group: '4-5' }
  ];
  const groups = ['1-2', '1-3', '2-2', '3-3', '3-4', '2-3', '2-5', '3-5', '4-5'];
  const funcList = ['sin', 'cos', 'tan'];

  let chosenGroup;
  if (bagState) {
    if (!bagState.groupBag || bagState.groupBag.length === 0) {
      bagState.groupBag = shuffle(groups);
      if (bagState.lastGroup && bagState.groupBag[0] === bagState.lastGroup && bagState.groupBag.length > 1) {
        const swapIdx = 1 + Math.floor(Math.random() * (bagState.groupBag.length - 1));
        [bagState.groupBag[0], bagState.groupBag[swapIdx]] = [bagState.groupBag[swapIdx], bagState.groupBag[0]];
      }
    }
    chosenGroup = bagState.groupBag.shift();
    bagState.lastGroup = chosenGroup;
  } else {
    chosenGroup = groups[Math.floor(Math.random() * groups.length)];
  }

  const groupCandidates = triples.filter(t => t.group === chosenGroup);
  const base = groupCandidates[Math.floor(Math.random() * groupCandidates.length)];

  let targetFunc;
  if (bagState) {
    if (!bagState.funcBag || bagState.funcBag.length === 0) {
      bagState.funcBag = shuffle(funcList);
      if (bagState.lastFunc && bagState.funcBag[0] === bagState.lastFunc && bagState.funcBag.length > 1) {
        const swapIdx = 1 + Math.floor(Math.random() * (bagState.funcBag.length - 1));
        [bagState.funcBag[0], bagState.funcBag[swapIdx]] = [bagState.funcBag[swapIdx], bagState.funcBag[0]];
      }
    }
    targetFunc = bagState.funcBag.shift();
    bagState.lastFunc = targetFunc;
  } else {
    targetFunc = funcList[Math.floor(Math.random() * funcList.length)];
  }

  let q;
  if (bagState) {
    if (phase === 0) {
      if (!bagState.p0QuadBag || bagState.p0QuadBag.length === 0) {
        bagState.p0QuadBag = shuffleInPlace([1, 2]);
      }
      q = bagState.p0QuadBag.shift();
    } else {
      if (!bagState.quadBag || bagState.quadBag.length === 0) {
        bagState.quadBag = shuffleInPlace([1, 2, 3, 4]);
        if (bagState.lastQuad && bagState.quadBag[0] === bagState.lastQuad && bagState.quadBag.length > 1) {
          const swapIdx = 1 + Math.floor(Math.random() * (bagState.quadBag.length - 1));
          [bagState.quadBag[0], bagState.quadBag[swapIdx]] = [bagState.quadBag[swapIdx], bagState.quadBag[0]];
        }
      }
      q = bagState.quadBag.shift();
    }
    bagState.lastQuad = q;
  } else {
    q = phase === 0 ? (Math.random() > 0.5 ? 1 : 2) : (Math.floor(Math.random() * 4) + 1);
  }

  const signX = (q === 2 || q === 3) ? -1 : 1;
  const signY = (q === 3 || q === 4) ? -1 : 1;
  const xVal = base.x * signX;
  const yVal = base.y * signY;
  const key = `${xVal},${yVal},${targetFunc},${Date.now()}`;

  const rLabel = base.rLabel;
  const rNum = base.rNum;
  const r2 = base.r2;

  let correctNumeratorKey = 'y', correctDenominatorKey = 'r';
  if (targetFunc === 'sin') { correctNumeratorKey = 'y'; correctDenominatorKey = 'r'; }
  else if (targetFunc === 'cos') { correctNumeratorKey = 'x'; correctDenominatorKey = 'r'; }
  else { correctNumeratorKey = 'y'; correctDenominatorKey = 'x'; }

  // Phase 1/2 針對性迷思誘答（3-4-5 陷阱、45° 誤認、加減號記反、忘記開根號、直接相加）
  const ax = Math.abs(xVal), ay = Math.abs(yVal);
  const diff2 = Math.abs(ax * ax - ay * ay);
  const diffSqrtInt = Math.round(Math.sqrt(diff2));
  const diffLabel = diff2 === 0 ? '√2' : (diffSqrtInt * diffSqrtInt === diff2 ? String(diffSqrtInt) : `√${diff2}`);
  const targetedDistractors = [];
  if ((ax === 3 && ay === 5) || (ax === 5 && ay === 3)) targetedDistractors.push('4');
  if ((ax === 4 && ay === 5) || (ax === 5 && ay === 4)) targetedDistractors.push('3');
  if (ax === ay) targetedDistractors.push(String(ax), String(r2), String(ax + ay), '√2');
  else {
    const sumSqrtInt = Math.round(Math.sqrt(ax + ay));
    targetedDistractors.push(diffLabel, String(r2), String(ax + ay));
    if (sumSqrtInt * sumSqrtInt !== ax + ay) targetedDistractors.push(`√${ax + ay}`);
  }
  const fallbackPool = ['5', '√5', '√10', '√13', '2√2', '3√2', '√29', '√34', '√41', '7', '13', '25'];

  const rOptions = [{ label: rLabel, isCorrect: true }];
  const usedLabels = new Set([rLabel]);
  for (const lbl of [...targetedDistractors, ...fallbackPool]) {
    if (rOptions.length >= 4) break;
    if (!usedLabels.has(lbl)) {
      usedLabels.add(lbl);
      rOptions.push({ label: lbl, isCorrect: false });
    }
  }
  shuffleInPlace(rOptions);

  const coordTipMap = {
    sin: '廣義角定義：sin(θ) = y / r（縱坐標 ÷ 動徑長）',
    cos: '廣義角定義：cos(θ) = x / r（橫坐標 ÷ 動徑長）',
    tan: '廣義角定義：tan(θ) = y / x（縱坐標 ÷ 橫坐標）'
  };
  const otherFuncs = ['sin', 'cos', 'tan'].filter(f => f !== targetFunc);
  const secondFunc = otherFuncs[Math.floor(Math.random() * otherFuncs.length)];
  const chosenTwo = ['sin', 'cos', 'tan'].filter(f => f === targetFunc || f === secondFunc);
  const targetSpecs = chosenTwo.map(f => ({
    func: f,
    numKey: f === 'cos' ? 'x' : 'y',
    denKey: f === 'tan' ? 'x' : 'r',
    tip: coordTipMap[f]
  }));

  return {
    phase, quad: q, xVal, yVal, rVal: rLabel, rNum, r2, key,
    targetFunc: targetSpecs[0].func,
    correctNumeratorKey: targetSpecs[0].numKey,
    correctDenominatorKey: targetSpecs[0].denKey,
    targetSpecs,
    rOptions,
    conceptTip: targetSpecs[0].tip
  };
};

export { generateLevel9Question };
