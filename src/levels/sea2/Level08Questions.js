import { shuffle } from '../../utils/shuffle.js';

export const level8Thresholds = [2, 4, 6];
const standard = a => ((a % 360) + 360) % 360;
const pick = pool => pool[Math.floor(Math.random() * pool.length)];
const quadrant = a => Math.floor(standard(a) / 90);
const special = [30, 45, 60, 120, 135, 150];
const ordinary = [20, 40, 50, 70, 75, 110, 130, 140, 160];
const axes = [90, 180, 270, 360, -90, -180, -270, -360];

// 先選六條不同的終邊。前兩波涵蓋上半圓，第三及第六波分別落在下半圓的兩個象限。
export function buildLevel8Deck() {
  const first = pick(special);
  const second = pick(ordinary.filter(a => quadrant(a) !== quadrant(first)));
  const third = -pick(special);
  const fourth = pick(axes);
  const fifth = 720 + pick([...special, ...ordinary].filter(a => a !== first && a !== second));
  const sixth = -720 - pick(ordinary.filter(a => quadrant(-a) !== quadrant(third)));
  return [first, second, third, fourth, fifth, sixth].map((baseAngle, i) => {
    const correct = answers(baseAngle, i);
    const traps = distractors(baseAngle, i, correct);
    return { number:i+1, phase:Math.floor(i/2), baseAngle, bubbles:placeStars(correct, traps) };
  });
}

function answers(base, i) {
  // 多圈題依序退一、二、三圈，跨過 0°，包含最小正同界角及最大負同界角。
  if (i >= 4) return [1, 2, 3].map(n => base - Math.sign(base) * n * 360);
  // 正 x 軸同時呈現 0°、360°、−360°，其中之一是基準角。
  if (Math.abs(base) === 360) return [0, -base, 2 * base];
  const extra = i === 3 ? -Math.sign(base) : pick([-1, 1]);
  return [base + 360, base - 360, base + extra * 720];
}

// 用相近的數值呈現另一條終邊，避免只看正負或位數就能排除干擾星。
function nearby(angle, direction) {
  return angle + standard(direction - angle + 180) - 180;
}

function distractors(base, i, correct) {
  if (i >= 4) {
    // 每個正解配一個同象限的近似值，三條干擾終邊不同，至少一條只差 10°。
    const offsets = [-30, -20, -15, -10, 10, 15, 20, 30].filter(d =>
      (base + d) % 90 !== 0 && quadrant(base + d) === quadrant(base));
    const close = pick(offsets.filter(d => Math.abs(d) === 10));
    const rest = shuffle(offsets.filter(d => d !== close));
    return shuffle(correct).map((angle, j) => angle + (j === 0 ? close : rest.pop()));
  }
  let directions;
  if (i === 3) {
    directions = [0, 90, 180, 270].filter(a => a !== standard(base));
  } else {
    // x 軸鏡射、y 軸鏡射、半圈。第二波換入一個同象限近似角。
    const mirror = i === 1 ? base + pick([-10, 10]) : 180 - base;
    directions = [-base, mirror, base + 180];
  }
  return shuffle(directions).map((a,j) => nearby(correct[j], a));
}

export function angleLabel(angle) {
  if (angle === 0) return '最小非負同界角';
  if (angle > 0 && angle <= 360) return '最小正同界角';
  if (angle < 0 && angle >= -360) return '最大負同界角';
  return '';
}

export function turnLabel(delta) {
  const n = Math.abs(delta) / 360;
  return (delta > 0 ? '+' : '−') + (n === 1 ? '' : n + '×') + '360°';
}

export function explainMiss(base, angle) {
  const diff = Math.abs(base - angle);
  const gap = Math.min(diff % 360, 360 - diff % 360);
  if (base % 90 === 0) {
    const axis = ['正 x 軸', '正 y 軸', '負 x 軸', '負 y 軸'];
    return axis[quadrant(base)] + '與' + axis[quadrant(angle)] +
      (gap === 180 ? '在同一直線上，方向相反。' : '互相垂直，終邊不同。');
  }
  if (gap === 180) return '多了半圈，兩條終邊的方向相反。';
  if (quadrant(base) === quadrant(angle)) {
    const turns = Math.round(diff / 360);
    return '同一象限，' + (turns ? '比 ' + turns + ' 圈' + (diff < turns*360 ? '少' : '多') : '終邊仍差') + ' ' + gap + '°。';
  }
  if (standard(base + angle) === 0) return '兩條終邊對稱於 x 軸，旋轉方向要看正負號。';
  return '兩條終邊對稱於 y 軸，正弦相同，方向不同。';
}

function placeStars(correctAngles, trapAngles) {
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
  return shuffle([
    ...correctAngles.map(ang => ({ angle: ang, isCorrect: true })),
    ...trapAngles.map(ang => ({ angle: ang, isCorrect: false }))
  ]).map((item, idx) => ({
    uid: `B_${Date.now()}_${idx}_${Math.random()}`,
    angle: item.angle,
    isCorrect: item.isCorrect,
    x: Math.max(15, Math.min(85, slots[idx].x + (Math.random() - 0.5) * 4)),
    y: Math.max(18, Math.min(78, slots[idx].y + (Math.random() - 0.5) * 4)),
    status: 'active'
  }));
}

// 星點與觸控共用同一組座標。空間不足才改用兩排或三排，依原圖的相對位置排序。
export function fitStars(stars, width, height) {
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
