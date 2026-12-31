export const level7Thresholds = [3, 6, 9];
export const axisLabels = { xp:'正 x 軸', yp:'正 y 軸', xn:'負 x 軸', yn:'負 y 軸' };
const axes = ['xp','yp','xn','yn'];
const quadrants = ['I','II','III','IV'];
const standard = deg => ((deg % 360) + 360) % 360;
const pick = items => items[Math.floor(Math.random() * items.length)];

export function angleMeta(deg, phase) {
  const std = standard(deg);
  const index = Math.floor(std / 90);
  const axis = std % 90 === 0;
  const ans = axis ? (phase === 0 ? 'axis' : axes[index]) : String(index+1);
  const label = axis ? axisLabels[axes[index]] : '第 ' + quadrants[index] + ' 象限';
  return {deg, phase, std, ans, label};
}

const special = [30,45,60,120,135,150,210,225,240,300,315,330];
const ordinary = [0,90,180,270].flatMap(start=>[5,20,25,40,50,65,70,85].map(d=>start+d));
const axisAngles = [90,180,270,360,-90,-180,-270,-360];

// 先排定終邊，再決定旋轉方向和整圈數。只有一組終邊會在三階段各出現一次。
export function buildLevel7Deck() {
  const used = new Set();
  const take = pool => {
    const angle = pick(pool.filter(d => !used.has(standard(d))));
    used.add(standard(angle));
    return angle;
  };
  const upper = take(special.filter(d=>d<180));
  const lower = take(special.filter(d=>d>180));
  const negative = take(lower < 270 ? [-30,-45,-60] : [-120,-135,-150]);
  const anchor = pick([upper,lower]);
  const near = anchor === lower ? anchor-360 : take(ordinary.filter(d=>d>180))-360;
  const far = anchor === upper ? anchor-360 : take(ordinary.filter(d=>d<180))-360;
  const axis = take(axisAngles);

  // 第 7、8 題一正一負。其一呼應前兩階段，另一題優先補齊未出現的象限。
  const quadrantsSeen = new Set([...used].filter(d=>d%90).map(d=>Math.floor(d/90)));
  const unseen = ordinary.filter(d=>!quadrantsSeen.has(Math.floor(d/90)));
  const other = take(unseen.length ? unseen : ordinary);
  const echoPositive = Math.random() < 0.5;
  const positiveTurn = 360 + (echoPositive ? anchor : other);
  const negativeTurn = (echoPositive ? other : anchor) - 720;

  // 第 9 題至少兩圈，包含正負整圈與跨過兩圈後的非軸上角。
  const sign = pick([1,-1]);
  const lastPool = pick([[0,90,180,270], special, ordinary]);
  const last = take(lastPool.map(d=>sign*(720+d)));
  const angles = [upper,lower,negative,near,far,axis,positiveTurn,negativeTurn,last];
  const echo = angles.filter(d=>standard(d) === anchor);
  return angles.map((deg,i)=>({
    ...angleMeta(deg,Math.floor(i/3)),
    number:i+1,
    echo:deg === echo[2] ? echo : null
  }));
}

export function angleFeedback(deg, current) {
  const delta = deg-current;
  if (!delta) return null;
  if (Math.abs(delta) === 5) {
    return { fine:true, text:'只差 5°，按「' + (delta > 0 ? '+5°' : '−5°') + '」微調，不扣心。' };
  }
  const opposite = current*deg < 0;
  if (opposite) return { text:deg < 0 ? '負角要順時針旋轉。' : '正角要逆時針旋轉。' };
  if (delta % 360 === 0) {
    return { text:'終邊相同，再' + (delta > 0 ? '逆時針' : '順時針') + '轉 ' + Math.abs(delta/360) + ' 圈。' };
  }
  return { text:`目前是 ${current}°，再${delta > 0 ? '逆時針' : '順時針'}轉 ${Math.abs(delta)}°。` };
}

export function angleBreakdown(deg) {
  const turns = Math.trunc(deg/360);
  const rest = Math.abs(deg%360);
  if (!turns) return deg < 0 ? deg+'° ＋ 360° = '+standard(deg)+'°' : deg+'°';
  if (!rest && Math.abs(turns) === 1) return deg+'°（'+(turns < 0 ? '順時針' : '逆時針')+'一圈）';
  const whole = Math.abs(turns) > 1 ? turns+' × 360°' : turns*360+'°';
  const tail = rest ? (deg < 0 ? ' − ' : ' ＋ ') + rest+'°' : '';
  return deg+'° = '+whole+tail;
}
