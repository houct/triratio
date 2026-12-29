// ==================== 第 14 關組件：極坐標對接站（3:3 雙任務 × 科幻音效 × 側面滾輪＆油門推桿 × 三載具精工模型） ====================
const LV14_MAG_VALS = {
  '0': 0, '1': 1, '√2': Math.SQRT2, '√3': Math.sqrt(3),
  '2': 2, '2√2': 2 * Math.SQRT2, '2√3': 2 * Math.sqrt(3),
  '3': 3, '3√2': 3 * Math.SQRT2, '3√3': 3 * Math.sqrt(3),
  '4': 4, '4√2': 4 * Math.SQRT2,
  '6': 6, '6√2': 6 * Math.SQRT2
};
const LV14_WHEEL_POOLS = {
  2: ['0', '1', '√2', '√3', '2', '2√2', '2√3', '4'],
  4: ['0', '1', '√2', '√3', '2', '2√2', '2√3', '4'],
  6: ['0', '2', '2√3', '3', '3√2', '3√3', '4', '6']
};
const LV14_THROTTLE_STEPS = [1, 2, 3, 4, 5, 6, 8];
const LV14_SPECIAL_DEGS = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];

const lv14FormatSignedMag = (mag, sign) => {
  if (!mag || mag === '0') return '0';
  if (sign === -1) return `-${mag}`;
  if (sign === 1) return `+${mag}`;
  return mag;
};
const lv14ParseVal = (str) => {
  if (!str || str === '0') return 0;
  const neg = str.startsWith('-');
  const mag = neg ? str.slice(1) : str;
  const v = LV14_MAG_VALS[mag] ?? (parseFloat(mag) || 0);
  return neg ? -v : v;
};

// 3:3 完美均衡出題：P0(0,1 極轉直) → P1(2,3 直轉極要塞反擊) → P2(4 極轉直遠距/軸上角, 5 直轉極隱形要塞盲射)
const generateLevel14Question = (curProg, bagState = null) => {
  const quadSpecs = [
    { r: 4, deg: 30,  x: '2√3', y: '2',    q: 1 },
    { r: 4, deg: 60,  x: '2',   y: '2√3',  q: 1 },
    { r: 4, deg: 120, x: '-2',  y: '2√3',  q: 2 },
    { r: 4, deg: 150, x: '-2√3',y: '2',    q: 2 },
    { r: 4, deg: 210, x: '-2√3',y: '-2',   q: 3 },
    { r: 4, deg: 240, x: '-2',  y: '-2√3', q: 3 },
    { r: 4, deg: 300, x: '2',   y: '-2√3', q: 4 },
    { r: 4, deg: 330, x: '2√3', y: '-2',   q: 4 },
    { r: 2, deg: 45,  x: '√2',  y: '√2',   q: 1 },
    { r: 2, deg: 135, x: '-√2', y: '√2',   q: 2 },
    { r: 2, deg: 225, x: '-√2', y: '-√2',  q: 3 },
    { r: 2, deg: 315, x: '√2', y: '-√2',  q: 4 },
    { r: 4, deg: 45,  x: '2√2', y: '2√2', q: 1 },
    { r: 4, deg: 135, x: '-2√2', y: '2√2', q: 2 },
    { r: 4, deg: 225, x: '-2√2', y: '-2√2', q: 3 },
    { r: 4, deg: 315, x: '2√2', y: '-2√2', q: 4 },
    { r: 2, deg: 30,  x: '√3', y: '1', q: 1 },
    { r: 2, deg: 120, x: '-1', y: '√3', q: 2 },
    { r: 2, deg: 210, x: '-√3', y: '-1', q: 3 },
    { r: 2, deg: 300, x: '1', y: '-√3', q: 4 }
  ];
  const axisSpecs = [
    { r: 4, deg: 90,  x: '0',  y: '4',  q: 5 },
    { r: 4, deg: 180, x: '-4', y: '0',  q: 6 },
    { r: 4, deg: 270, x: '0',  y: '-4', q: 7 },
    { r: 6, deg: 180, x: '-6', y: '0',  q: 6 },
    { r: 6, deg: 90,  x: '0',  y: '6',  q: 5 }
  ];
  const r6Specs = [
    { r: 6, deg: 60,  x: '3',   y: '3√3',  q: 1 },
    { r: 6, deg: 120, x: '-3',  y: '3√3',  q: 2 },
    { r: 6, deg: 240, x: '-3',  y: '-3√3', q: 3 },
    { r: 6, deg: 300, x: '3',   y: '-3√3', q: 4 }
  ];

  const phase = curProg >= 4 ? 2 : curProg >= 2 ? 1 : 0;
  const mode = (curProg === 2 || curProg === 3 || curProg >= 5) ? 'rect2polar' : 'polar2rect';
  const stealth = curProg >= 5; // 第 6 題：終極光學迷彩隱形要塞盲射

  // 首兩題同一方向改半徑，第五題練坐標軸上的零分量。
  const pool = curProg === 0 ? quadSpecs.filter(s => s.r === 2)
    : curProg === 1 ? quadSpecs.filter(s => s.r === 4 && (bagState?.firstDeg == null || s.deg === bagState.firstDeg))
    : curProg === 4 ? axisSpecs
    : curProg === 5 ? [...quadSpecs.filter(s => s.r === 4), ...r6Specs]
    : [...quadSpecs, ...r6Specs];

  const used = new Set(bagState?.usedKeys || []);
  let cands = pool.filter(s => !used.has(`${s.r}_${s.deg}`) && s.q !== bagState?.lastQuad);
  if (cands.length === 0) cands = pool.filter(s => !used.has(`${s.r}_${s.deg}`));
  if (cands.length === 0) cands = pool;
  const picked = cands[Math.floor(Math.random() * cands.length)];
  if (bagState) {
    if (curProg === 0) bagState.firstDeg = picked.deg;
    bagState.lastQuad = picked.q;
    bagState.usedKeys = [...(bagState.usedKeys || []), `${picked.r}_${picked.deg}`];
  }

  const nx = lv14ParseVal(picked.x);
  const ny = lv14ParseVal(picked.y);

  return {
    key: `lv14_${curProg}_${picked.r}_${picked.deg}_${Date.now()}`,
    phase,
    stepIdx: curProg,
    mode,
    stealth,
    r: picked.r,
    deg: picked.deg,
    xStr: picked.x,
    yStr: picked.y,
    nx,
    ny,
    quad: picked.q,
    wheelPool: LV14_WHEEL_POOLS[picked.r] || LV14_WHEEL_POOLS[4],
    tip: mode === 'polar2rect'
      ? (curProg === 1 ? '同方向半徑加倍，兩坐標也加倍。' : '') + `x = ${picked.r}·cos ${picked.deg}° = ${picked.x}，y = ${picked.r}·sin ${picked.deg}° = ${picked.y}`
      : `(${picked.x}, ${picked.y}) 距原點 r = ${picked.r}，方向角 θ = ${picked.deg}° ⇒ [${picked.r}, ${picked.deg}°]`
  };
};

export { LV14_SPECIAL_DEGS, LV14_THROTTLE_STEPS, generateLevel14Question, lv14FormatSignedMag, lv14ParseVal };

// 保留原題的根號表示，另外計算動畫終點與錯因。
export function judgeDrone(q, xStr, yStr) {
  const tx = lv14ParseVal(xStr), ty = lv14ParseVal(yStr);
  let reason = null;
  if (xStr !== q.xStr || yStr !== q.yStr) {
    if (xStr === q.yStr && yStr === q.xStr) {
      reason = 'x 與 y 顛倒囉！水平是 r·cos θ、鉛直是 r·sin θ。';
    } else if (tx === q.nx && ty === -q.ny) {
      reason = 'y 的正負號相反了！用十字鍵切換上、下方向。';
    } else if (tx === -q.nx && ty === q.ny) {
      reason = 'x 的正負號相反了！用十字鍵切換左、右方向。';
    } else {
      reason = '無人機飛到 (' + xStr + ', ' + yStr + ')。用 r·cos θ 檢查 x，r·sin θ 檢查 y。';
    }
  }
  return { tx, ty, reason };
}

export function judgePolarAim(q, deg, r) {
  const okDeg = (deg - q.deg) % 360 === 0;
  const okR = r === q.r;
  const rad = deg * Math.PI / 180;
  let reason = null;
  if (okDeg && !okR) {
    reason = '方向正確，射程' + (r > q.r ? '太遠' : '不足') + '。用 r = √(x² + y²) 算距離。';
  } else if (okR && !okDeg) {
    reason = '射程正確，請依坐標正負判斷目標在第幾象限或哪一條軸上。';
  } else if (!okDeg) {
    reason = '先由 (x, y) 算距離 r，再依象限或坐標軸確認方向角 θ。';
  }
  return { tx: r * Math.cos(rad), ty: r * Math.sin(rad), reason };
}
