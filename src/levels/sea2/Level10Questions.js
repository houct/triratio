import { coordinateRatio } from '../../data/ratios.js';
import { EVAL_MAP, TEXT_MAP } from '../../data/trig.js';
import { shuffle } from '../../utils/shuffle.js';

// ==================== 第 10 關隨機題目生成器：星象羅盤師（P0 特殊角給 r → P1 特殊角給 x/y 反推 r → P2 純象限角非零預給） ====================
const generateLevel10Question = (phase, bagState = null) => {
  const quadSpecialMap = {
    2: [120, 135, 150],
    3: [210, 225, 240],
    4: [300, 315, 330]
  };
  const xAxisAngles = [0, 180];
  const yAxisAngles = [90, 270];
  const funcList = ['sin', 'cos', 'tan'];

  const usedSet = new Set(bagState?.usedAngles || []);
  let targetAngle;
  let preGivenKey = 'r';
  if (phase === 0) {
    // P0：II/III/IV 異象限特殊角，固定預給 r
    const usedQuads = new Set(bagState?.p0Quads || []);
    let availQuads = [2, 3, 4].filter(q => !usedQuads.has(q));
    if (availQuads.length === 0) availQuads = [2, 3, 4];
    const pickedQuad = availQuads[Math.floor(Math.random() * availQuads.length)];
    const cands = quadSpecialMap[pickedQuad].filter(a => !usedSet.has(a));
    const pool = cands.length > 0 ? cands : quadSpecialMap[pickedQuad];
    targetAngle = pool[Math.floor(Math.random() * pool.length)];
    preGivenKey = 'r';
    if (bagState) bagState.p0Quads = [...(bagState.p0Quads || []), pickedQuad];
  } else if (phase === 1) {
    // P1：未出過之 II/III/IV 異象限特殊角，隨機預給 x 或 y 反推 r（兩題剛好各給 x、y 一次）
    const usedQuads = new Set(bagState?.p1Quads || []);
    let availQuads = [2, 3, 4].filter(q => !usedQuads.has(q));
    if (availQuads.length === 0) availQuads = [2, 3, 4];
    const pickedQuad = availQuads[Math.floor(Math.random() * availQuads.length)];
    const cands = quadSpecialMap[pickedQuad].filter(a => !usedSet.has(a));
    const pool = cands.length > 0 ? cands : quadSpecialMap[pickedQuad];
    targetAngle = pool[Math.floor(Math.random() * pool.length)];
    if (bagState) {
      bagState.p1Quads = [...(bagState.p1Quads || []), pickedQuad];
      if (!bagState.p1GivenBag || bagState.p1GivenBag.length === 0) {
        bagState.p1GivenBag = Math.random() < 0.5 ? ['x', 'y'] : ['y', 'x'];
      }
      preGivenKey = bagState.p1GivenBag.shift();
    } else {
      preGivenKey = Math.random() < 0.5 ? 'x' : 'y';
    }
  } else {
    // P2：純象限角壓軸（1 題 X 軸 + 1 題 Y 軸；1 題預給 r，1 題預給非零坐標，絕不預給 0）
    if (bagState && (!bagState.p2Axes || bagState.p2Axes.length === 0)) {
      bagState.p2Axes = Math.random() < 0.5 ? ['x', 'y'] : ['y', 'x'];
    }
    const axisType = bagState ? bagState.p2Axes.shift() : (Math.random() < 0.5 ? 'x' : 'y');
    const axisPool = axisType === 'x' ? xAxisAngles : yAxisAngles;
    const cands = axisPool.filter(a => !usedSet.has(a));
    const pool = cands.length > 0 ? cands : axisPool;
    targetAngle = pool[Math.floor(Math.random() * pool.length)];
    let mode = Math.random() < 0.5 ? 'r' : 'coord';
    if (bagState) {
      if (!bagState.p2GivenModes || bagState.p2GivenModes.length === 0) {
        bagState.p2GivenModes = Math.random() < 0.5 ? ['r', 'coord'] : ['coord', 'r'];
      }
      mode = bagState.p2GivenModes.shift();
    }
    preGivenKey = mode === 'r' ? 'r' : axisType;
  }
  if (bagState) {
    bagState.lastAngle = targetAngle;
    bagState.usedAngles = [...(bagState.usedAngles || []), targetAngle];
  }

  const principal = ((targetAngle % 360) + 360) % 360;
  const isAxis = principal % 90 === 0;
  const isTanUndefined = principal === 90 || principal === 270;
  const allowedFuncs = isTanUndefined ? ['sin', 'cos'] : funcList;
  let targetFunc;
  if (phase === 2) {
    const p2Funcs = allowedFuncs.filter(f => f !== bagState?.lastP2Func);
    const fPool = p2Funcs.length > 0 ? p2Funcs : allowedFuncs;
    targetFunc = fPool[Math.floor(Math.random() * fPool.length)];
    if (bagState) bagState.lastP2Func = targetFunc;
  } else if (bagState) {
    if (!bagState.funcBag || bagState.funcBag.length === 0) {
      bagState.funcBag = shuffle(funcList);
    }
    const idx = bagState.funcBag.findIndex(f => allowedFuncs.includes(f));
    targetFunc = idx >= 0 ? bagState.funcBag.splice(idx, 1)[0] : allowedFuncs[Math.floor(Math.random() * allowedFuncs.length)];
  } else {
    targetFunc = allowedFuncs[Math.floor(Math.random() * allowedFuncs.length)];
  }

  let xStr = '1', yStr = '0', rStr = '1', xNum = 1, yNum = 0, rNum = 1, locationLabel = '', refAngle = 0;
  if (principal === 0) { xStr = '1'; yStr = '0'; rStr = '1'; xNum = 1; yNum = 0; rNum = 1; locationLabel = '正向 X 軸'; }
  else if (principal === 90) { xStr = '0'; yStr = '1'; rStr = '1'; xNum = 0; yNum = 1; rNum = 1; locationLabel = '正向 Y 軸'; }
  else if (principal === 180) { xStr = '-1'; yStr = '0'; rStr = '1'; xNum = -1; yNum = 0; rNum = 1; locationLabel = '負向 X 軸'; }
  else if (principal === 270) { xStr = '0'; yStr = '-1'; rStr = '1'; xNum = 0; yNum = -1; rNum = 1; locationLabel = '負向 Y 軸'; }
  else {
    const rad = (principal * Math.PI) / 180;
    const cosPos = Math.cos(rad) > 0;
    const sinPos = Math.sin(rad) > 0;
    if (cosPos && sinPos) { locationLabel = '第 I 象限'; refAngle = principal; }
    else if (!cosPos && sinPos) { locationLabel = '第 II 象限'; refAngle = 180 - principal; }
    else if (!cosPos && !sinPos) { locationLabel = '第 III 象限'; refAngle = principal - 180; }
    else { locationLabel = '第 IV 象限'; refAngle = 360 - principal; }

    if (principal % 45 === 0) {
      rStr = '√2'; rNum = Math.SQRT2;
      xStr = cosPos ? '1' : '-1'; xNum = cosPos ? 1 : -1;
      yStr = sinPos ? '1' : '-1'; yNum = sinPos ? 1 : -1;
    } else if (principal % 60 === 0) {
      rStr = '2'; rNum = 2;
      xStr = cosPos ? '1' : '-1'; xNum = cosPos ? 1 : -1;
      yStr = sinPos ? '√3' : '-√3'; yNum = sinPos ? Math.sqrt(3) : -Math.sqrt(3);
    } else {
      rStr = '2'; rNum = 2;
      xStr = cosPos ? '√3' : '-√3'; xNum = cosPos ? Math.sqrt(3) : -Math.sqrt(3);
      yStr = sinPos ? '1' : '-1'; yNum = sinPos ? 1 : -1;
    }
  }

  const origin = { x: 270, y: 270 };
  const R = 190;
  const ptP = { x: origin.x + (xNum / rNum) * R, y: origin.y - (yNum / rNum) * R };
  const ptFootX = { x: ptP.x, y: origin.y };
  const ptFootY = { x: origin.x, y: ptP.y };
  const sqSize = 12;
  const dirX = xNum >= 0 ? -1 : 1;
  const dirY = yNum >= 0 ? -1 : 1;
  const rightAngleSquareX = `${ptFootX.x},${ptFootX.y} ${ptFootX.x + dirX * sqSize},${ptFootX.y} ${ptFootX.x + dirX * sqSize},${ptFootX.y + dirY * sqSize} ${ptFootX.x},${ptFootX.y + dirY * sqSize}`;

  const chosenTwo = allowedFuncs.length <= 2
    ? [...allowedFuncs]
    : (() => {
        const others = allowedFuncs.filter(f => f !== targetFunc);
        const second = others[Math.floor(Math.random() * others.length)];
        return ['sin', 'cos', 'tan'].filter(f => f === targetFunc || f === second);
      })();
  const targetSpecs = chosenTwo.map(f => ({
    ...coordinateRatio(f),
    exactValText: TEXT_MAP.val[EVAL_MAP[f][String(principal)]]
  }));
  const correctNumeratorKey = targetSpecs[0].numKey;
  const correctDenominatorKey = targetSpecs[0].denKey;
  const exactValText = targetSpecs[0].exactValText;

  const assignTip = isAxis
    ? `觀察 ${principal}° 落在哪條坐標軸正負向，單位圓軸上點座標為 0 或 ±1，動徑 r = 1`
    : `先確認該象限的 x、y 正負號，再依 ${refAngle}° 直角三角形邊長比填入對應數值`;

  return {
    phase, targetAngle, principal, isAxis, refAngle, targetFunc: targetSpecs[0].func, locationLabel, preGivenKey,
    xStr, yStr, rStr, xNum, yNum, rNum,
    ptP, ptFootX, ptFootY, rightAngleSquareX,
    correctNumeratorKey, correctDenominatorKey, exactValText, targetSpecs,
    assignTip,
    conceptTip: targetSpecs[0].tip
  };
};

// 讓已知量、操作說明和聚光目標來自同一題。軸上點的 0 也是已知數。
export function assignmentFor(q) {
  const given = q?.preGivenKey ?? 'r';
  const value = q?.[given + 'Str'];
  const missing = ['x', 'y', 'r'].filter(k => k !== given);
  const prompt = '點選數字填入 ' + missing.join('、');
  return {
    initial: { x: null, y: null, r: null, [given]: value },
    missing, prompt,
    guide: q ? '已知 ' + given + ' = ' + value + '。' + prompt + '。點空格可切換順序。' : ''
  };
}

export { generateLevel10Question };
