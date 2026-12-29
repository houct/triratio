import { shuffle } from '../../utils/shuffle.js';

// ==================== 第 8 關組件：同界角星爆（Target Pop） ====================
const isCoterminalAngle = (a, b) => (((a - b) % 360) + 360) % 360 === 0;

const generateCoterminalWave = (phase, prevBase = null, bagRef = null) => {
  const basePools = {
    0: [20, 30, 40, 45, 50, 60, 75, 110, 120, 135, 150],
    1: [-120, -45, -60, -150, -30, -135, 210, 225, 240, 300, 315],
    2: [410, -300, 495, -225, 390, -315, 420, -240, 510, -405]
  };
  const pool = basePools[phase] || basePools[0];
  let baseAngle;
  if (bagRef) {
    if (!bagRef[phase] || bagRef[phase].length === 0) {
      if (phase === 1) {
        const negative = shuffle(pool.filter(a => a < 0));
        const positive = shuffle(pool.filter(a => a > 0));
        bagRef[phase] = [...shuffle([negative.pop(), positive.pop()]), ...shuffle([...negative, ...positive])];
      } else {
        bagRef[phase] = shuffle(pool);
      }
      if (bagRef[phase].length > 1 && bagRef[phase][0] === prevBase) {
        bagRef[phase].push(bagRef[phase].shift());
      }
    }
    baseAngle = bagRef[phase].shift();
  } else {
    baseAngle = pool[Math.floor(Math.random() * pool.length)];
    while (baseAngle === prevBase && pool.length > 1) {
      baseAngle = pool[Math.floor(Math.random() * pool.length)];
    }
  }

  const principal = ((baseAngle % 360) + 360) % 360;
  let correctAngles;
  if (phase === 0) {
    correctAngles = [360, -360, 720].map(d => baseAngle + d);
  } else if (phase === 1) {
    if (baseAngle < 0) {
      const extras = shuffle([-360, 720, -720]).slice(0, 2).map(d => baseAngle + d);
      correctAngles = [principal, ...extras];
    } else {
      correctAngles = shuffle([360, -360, 720, -720]).slice(0, 3).map(d => baseAngle + d);
    }
  } else {
    const candidates = [principal, principal - 360, principal + 360, principal + 720, principal - 720]
      .filter(a => a !== baseAngle);
    const rest = shuffle(candidates.filter(a => a !== principal)).slice(0, principal !== baseAngle ? 2 : 3);
    correctAngles = principal !== baseAngle ? [principal, ...rest] : rest;
  }

  const usedSet = new Set([baseAngle, ...correctAngles]);
  const trapCandidates = [
    -baseAngle,
    180 - baseAngle,
    baseAngle + 180,
    baseAngle - 180,
    -principal,
    180 - principal,
    baseAngle < 0 ? baseAngle - 120 : -baseAngle - 180,
    360 - baseAngle,
    baseAngle + 90,
    baseAngle - 90,
    -baseAngle + 360,
    -baseAngle - 360
  ];

  const trapAngles = [];
  for (const cand of trapCandidates) {
    if (trapAngles.length >= 3) break;
    if (!usedSet.has(cand) && !isCoterminalAngle(cand, baseAngle)) {
      usedSet.add(cand);
      trapAngles.push(cand);
    }
  }
  while (trapAngles.length < 3) {
    const fallback = baseAngle + (trapAngles.length + 1) * 70;
    if (!usedSet.has(fallback) && !isCoterminalAngle(fallback, baseAngle)) {
      usedSet.add(fallback);
      trapAngles.push(fallback);
    }
  }

  const templates = [
    // W 型（仙后座）
    [{ x: 16, y: 44 }, { x: 32, y: 74 }, { x: 50, y: 44 }, { x: 68, y: 74 }, { x: 84, y: 38 }, { x: 50, y: 18 }],
    // 勺子（北斗型）
    [{ x: 16, y: 26 }, { x: 42, y: 22 }, { x: 44, y: 52 }, { x: 18, y: 58 }, { x: 66, y: 42 }, { x: 84, y: 72 }],
    // 十字（天鵝座型）
    [{ x: 50, y: 18 }, { x: 50, y: 48 }, { x: 50, y: 78 }, { x: 18, y: 44 }, { x: 82, y: 44 }, { x: 76, y: 76 }],
    // 環狀（皇冠型）
    [{ x: 50, y: 18 }, { x: 82, y: 34 }, { x: 78, y: 68 }, { x: 50, y: 78 }, { x: 22, y: 68 }, { x: 18, y: 34 }],
    // 斜向流星帶
    [{ x: 16, y: 72 }, { x: 36, y: 52 }, { x: 58, y: 32 }, { x: 82, y: 20 }, { x: 44, y: 78 }, { x: 78, y: 60 }],
    // 鑽石雙翼型
    [{ x: 50, y: 18 }, { x: 22, y: 38 }, { x: 78, y: 38 }, { x: 34, y: 70 }, { x: 66, y: 70 }, { x: 50, y: 46 }]
  ];
  const chosenTpl = templates[Math.floor(Math.random() * templates.length)];
  const flipX = Math.random() > 0.5;
  const flipY = Math.random() > 0.5;
  const slots = shuffle(chosenTpl.map(pt => ({
    x: flipX ? 100 - pt.x : pt.x,
    y: flipY ? 96 - pt.y : pt.y
  })));
  const items = shuffle([
    ...correctAngles.map(ang => ({ angle: ang, isCorrect: true })),
    ...trapAngles.map(ang => ({ angle: ang, isCorrect: false }))
  ]).map((item, idx) => ({
    uid: `B_${Date.now()}_${idx}_${Math.random()}`,
    angle: item.angle,
    isCorrect: item.isCorrect,
    x: Math.max(15, Math.min(85, slots[idx].x + (Math.random() - 0.5) * 4)),
    y: Math.max(18, Math.min(78, slots[idx].y + (Math.random() - 0.5) * 4)),
    swayPhase: Math.random() * Math.PI * 2,
    status: 'active'
  }));

  return { baseAngle, phase, bubbles: items };
};

// 星點與觸控共用同一組座標。空間不足才改用兩排或三排，依原圖的相對位置排序。
function fitStars(stars, width, height) {
  let size = Math.min(width, height) >= 440 ? 88 : width >= 350 ? 74 : 68;
  stars.forEach(({x, y}, i) => {
    const edge = Math.min(Math.min(x,100-x)*width, Math.min(y,100-y)*height) / 100;
    size = Math.min(size, (edge - 12) * 2 / 1.1);
    for (let j = 0; j < i; j++) {
      const dist = Math.hypot((x-stars[j].x)*width/100, (y-stars[j].y)*height/100);
      size = Math.min(size, (dist - 6) / 1.1);
    }
  });
  if (size >= 50 || !stars.length) return { points:stars, size:Math.floor(size) };
  const cols = width > height ? 3 : 2;
  const rows = Math.ceil(stars.length / cols);
  const sorted = [...stars].sort((a,b) => a.y-b.y);
  const points = [];
  for (let row=0; row<rows; row++) {
    sorted.slice(row*cols,(row+1)*cols).sort((a,b) => a.x-b.x).forEach((b,col) => {
      points.push({ ...b, x:(col+.5)*100/cols, y:(row+.5)*100/rows });
    });
  }
  size = Math.min(68, (width/cols-8)/1.1, (height/rows-24)/1.1);
  return { points, size:Math.max(42, Math.floor(size)) };
}

export { generateCoterminalWave, fitStars };
