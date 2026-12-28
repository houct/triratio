// 頂點 A、B、C 對應邊長 a=BC、b=AC、c=AB。保留底邊水平，只做等比例縮放。
const rad = Math.PI / 180;
const number = label => {
  const [base, root] = label.split('√');
  return root ? Number(base || 1) * Math.sqrt(Number(root)) : Number(base);
};

function layout([a,b,c], centerX = 160, centerY = 109, maxWidth = 228, maxHeight = 138) {
  if (!(a + b > c && b + c > a && c + a > b)) throw Error('三邊無法形成三角形');
  const x = (b*b + c*c - a*a) / (2*c);
  const y = Math.sqrt(b*b - x*x);
  const left = Math.min(0, x), right = Math.max(c, x);
  const scale = Math.min(maxWidth / (right-left), maxHeight / y);
  const ox = centerX - (left + right) * scale / 2;
  const oy = centerY + y * scale / 2;
  return [[ox, oy], [ox + c*scale, oy], [ox + x*scale, oy - y*scale]];
}

// 海圖保留水平基線 AB，島、弧線、標籤與作答回饋共用同一組點。
export function surveyTriangle(q) {
  if (q.law === 'sine') {
    const angles = [q.angA, 180-q.angA-q.angC, q.angC];
    return { ...q, pts: layout(angles.map(a => Math.sin(a*rad)), 170,110,234,146) };
  }
  const ab = Math.sqrt(q.pa**2 + q.pb**2 - 2*q.pa*q.pb*Math.cos(q.deg*rad));
  return { ...q, pts:layout([q.pb,q.pa,ab],170,110,234,146) };
}

// 面積與餘弦定理題共用。已知夾角時，只取它兩側的邊。
export function fromSides(item) {
  const sides = Array(3);
  for (const e of item.edges) {
    const opposite = e.id ? { e01:2, e12:0, e20:1 }[e.id] : 2 - e.idx;
    sides[opposite] = number(e.label);
  }
  const inc = item.angles.find(a => a.ok || a.role === 'inc');
  if (inc) {
    const k = inc.v ?? Number(inc.id[1]);
    const a = sides[(k+1)%3], b = sides[(k+2)%3];
    sides[k] = Math.sqrt(a*a + b*b - 2*a*b*Math.cos(parseFloat(inc.deg ?? inc.label)*rad));
  }
  return { ...item, pts:layout(sides) };
}

export function fromSines(item) {
  const angles = Array(3).fill(null);
  for (const ang of item.angles) angles[ang.v] = parseFloat(ang.deg);
  // 只有一個已知角時，利用另一條已知弦求出對應的小圓周角。
  if (item.angles.length === 1) {
    const main = item.edges.find(e => e.ok);
    const extra = item.edges.find(e => !e.ok);
    const diameter = item.knownR ? 2*item.knownR : number(main.label) / Math.sin(angles[2-main.idx]*rad);
    angles[2-extra.idx] = Math.asin(number(extra.label)/diameter) / rad;
  }
  const missing = angles.indexOf(null);
  if (missing >= 0) angles[missing] = 180 - angles.reduce((sum,x) => sum + (x ?? 0), 0);
  if (!angles.every(a => a > 0) || Math.abs(angles[0]+angles[1]+angles[2]-180) > 1e-6) {
    throw Error('內角不成立 ' + item.id);
  }
  return { ...item, pts:layout(angles.map(a => Math.sin(a*rad))) };
}
