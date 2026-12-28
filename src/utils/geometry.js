// ==================== 共用包圍盒視覺真置中工具 ====================
const centerTriangleBoundingBox = (p1, p2, p3, targetCenter = { x: 250, y: 250 }) => {
  const minX = Math.min(p1.x, p2.x, p3.x);
  const maxX = Math.max(p1.x, p2.x, p3.x);
  const minY = Math.min(p1.y, p2.y, p3.y);
  const maxY = Math.max(p1.y, p2.y, p3.y);
  const shiftX = targetCenter.x - (minX + maxX) / 2;
  const shiftY = targetCenter.y - (minY + maxY) / 2;
  return {
    P1: { x: p1.x + shiftX, y: p1.y + shiftY },
    P2: { x: p2.x + shiftX, y: p2.y + shiftY },
    P3: { x: p3.x + shiftX, y: p3.y + shiftY }
  };
};

// 計算邊長圓標向三角形外側法向量偏移後的座標（避免圓標壓在線段正中央）
const computeOutwardMidPt = (p1, p2, centroid, offset = 24) => {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  if ((mx - centroid.x) * nx + (my - centroid.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  return {
    x: Math.max(28, Math.min(472, mx + nx * offset)),
    y: Math.max(28, Math.min(472, my + ny * offset))
  };
};

export { centerTriangleBoundingBox, computeOutwardMidPt };
