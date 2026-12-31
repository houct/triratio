import { coordinateRatio } from '../../data/ratios.js';
import { shuffle } from '../../utils/shuffle.js';

export const level9Thresholds = [3, 6, 9];
const pick = list => list[Math.floor(Math.random() * list.length)];
const integerLegs = [[1,2], [1,3], [2,2], [3,3], [2,3], [2,5], [3,5], [4,5]];
const axes = [[3,0], [-4,0], [0,3], [0,-4]];
const signs = [[1,1], [-1,1], [-1,-1], [1,-1]];

// 先洗牌再避開上一題的函數及 x=0 的 tan。有效排列始終至少有兩種。
function functionsAfter(last, vertical = false) {
  const names = ['sin','cos','tan'];
  const first = pick(names.filter(f => f !== last));
  const rest = shuffle(names.filter(f => f !== first));
  if (vertical && rest[1] === 'tan') rest.reverse();
  return [first, ...rest];
}

// 題庫以 x²、y² 生成。開根後的數值只供繪圖，提示和比值使用精確的根式。
function root(square) {
  if (!square) return '0';
  let k = Math.floor(Math.sqrt(square));
  while (square % (k*k)) k--;
  const rad = square / (k*k);
  return rad === 1 ? String(k) : (k === 1 ? '' : String(k)) + '√' + rad;
}

function radiusOptions(x2, y2, phase) {
  if (phase === 0) return [];
  const sum = x2+y2;
  const answer = root(sum);
  const diff = root(Math.abs(x2-y2));
  let distractors;
  if (phase === 2) {
    // 保留多個整數選項，另放入漏開根號或誤用平方差的答案。
    distractors = [...shuffle(['2','3','4','5'].filter(v=>v!==answer)).slice(0,2),
      ...shuffle([String(sum),diff]), '1'];
  } else if (!x2 || !y2) {
    distractors = ['0', String(sum), root(Math.sqrt(sum))];
  } else {
    const total = Math.sqrt(x2) + Math.sqrt(y2);
    distractors = [diff, String(sum), String(total), root(total)];
  }
  return shuffle([...new Set([answer, ...distractors])].slice(0,4));
}

function question(number, func, x2, y2, [sx,sy]) {
  const phase = Math.floor((number-1)/3);
  const quad = !x2 || !y2 ? 0 : signs.findIndex(([a,b]) => a===sx && b===sy) + 1;
  return {
    number, phase, quad, spec:coordinateRatio(func), x2, y2,
    xNum:sx*Math.sqrt(x2), yNum:sy*Math.sqrt(y2), rNum:Math.sqrt(x2+y2),
    xVal:(sx<0 ? '-' : '') + root(x2), yVal:(sy<0 ? '-' : '') + root(y2),
    rVal:root(x2+y2), rOptions:radiusOptions(x2,y2,phase)
  };
}

export function buildLevel9Deck() {
  const [a,b] = shuffle([3,4]);
  const first = functionsAfter();
  const deck = signs.slice(0,3).map((s,i) => question(i+1,first[i],a*a,b*b,s));

  // 第四題補齊第四象限，交換兩股。第五題選根式動徑，第六題辨識半軸。
  const [x,y] = pick(axes);
  const middle = functionsAfter(first[2],x===0);
  const [u,v] = shuffle(pick(integerLegs));
  const quadrants = shuffle(signs.slice(0,3));
  deck.push(
    question(4,middle[0],b*b,a*a,signs[3]),
    question(5,middle[1],u*u,v*v,quadrants[0]),
    question(6,middle[2],x*x,y*y,[Math.sign(x),Math.sign(y)])
  );

  // 根式坐標的十組有序大小。r=2、3、4 各一題，r=4 避開 r=2 的同比例放大。
  const small = pick([[1,3],[3,1],[2,2]]);
  const large = pick([[4,12],[12,4],[8,8]].filter(([x2]) => x2!==4*small[0]));
  const roots = shuffle([small, pick([[4,5],[5,4],[3,6],[6,3]]), large]);
  if (roots[0][0]+roots[0][1] === x*x+y*y) roots.push(roots.shift());
  const last = functionsAfter(middle[2]);
  const finalSigns = shuffle([quadrants[1],quadrants[2],pick([quadrants[0],signs[3]])]);
  roots.forEach(([x2,y2],i) => deck.push(question(i+7,last[i],x2,y2,finalSigns[i])));
  return deck;
}
