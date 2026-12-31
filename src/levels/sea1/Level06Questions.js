import { triangleRatio } from '../../data/ratios.js';
import { shuffle } from '../../utils/shuffle.js';

export const level6Thresholds = [3, 6, 9];
export const roleNames = { opp: '對邊', adj: '鄰邊', hyp: '斜邊' };
const functions = ['sin', 'cos', 'tan'];
const triples = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]];
// [已知股, 斜邊]、[兩股]。平方差或平方和都是無須化簡的非完全平方數。
const legPairs = [[1, 2], [2, 3], [3, 4], [2, 5]];
const hypPairs = [[1, 2], [1, 3], [2, 3], [1, 4]];
const coin = () => Math.random() < 0.5;
const shuffledFuncs = () => shuffle(['sin', 'cos']);
const root = square => Number.isInteger(Math.sqrt(square)) ? String(Math.sqrt(square)) : '√' + square;
const fraction = (num, den) => den === '1' ? num : num + '/' + den;

// 以三邊的平方記錄長度，避免根式經浮點運算後喪失精確值。
function integerSides([a, b, c]) {
  const [opp, adj] = coin() ? [a,b] : [b,a];
  return { opp: opp ** 2, adj: adj ** 2, hyp: c ** 2 };
}

function radicalLeg([leg, hyp], known) {
  const other = hyp ** 2 - leg ** 2;
  return known === 'sin'
    ? { opp: leg ** 2, adj: other, hyp: hyp ** 2 }
    : { opp: other, adj: leg ** 2, hyp: hyp ** 2 };
}

function radicalHyp(usedRatios) {
  // 兩股互換仍是同一組三邊。若 tan 會與其他題已知的分數相同，就改用倒數。
  const [a,b] = shuffle(hypPairs)[0];
  const reverse = usedRatios.some(([n,d]) => n*b === d*a) || coin();
  const [opp, adj] = reverse ? [b,a] : [a,b];
  return { opp: opp ** 2, adj: adj ** 2, hyp: a ** 2 + b ** 2 };
}

function edgeChoices(a, b, answer, add) {
  const used = new Set([String(a), String(b), answer]);
  // 先保留加減用反、直接相加減的誘答，再從相近的整數或根式補足。
  const opposite = add ? Math.abs(a*a - b*b) : a*a + b*b;
  const candidates = [String(add ? a+b : b-a)];
  if (answer.startsWith('√')) {
    const simpleRoots = [2,3,5,6,7,10,11,13,14,15,17,19,21,22,23];
    if (simpleRoots.includes(opposite) || Number.isInteger(Math.sqrt(opposite))) candidates.push(root(opposite));
    const radicand = Number(answer.slice(1));
    const near = simpleRoots.filter(n=>n!==radicand)
      .sort((x,y)=>Math.abs(x-radicand)-Math.abs(y-radicand)).slice(0,5);
    candidates.push(...shuffle(near).map(root));
  } else {
    candidates.push(...shuffle([-1,1,-2,2,-3,3,-4,4].map(n=>n+Number(answer)).filter(n=>n>0).map(String)));
  }
  const choices = [answer];
  for (const candidate of candidates) {
    if (used.has(candidate)) continue;
    used.add(candidate);
    choices.push(candidate);
    if (choices.length === 5) break;
  }
  return shuffle(choices);
}

// 四張卡是兩個比值各自「正確／常見誤解」的交叉組合，不能只看一欄作答。
function pairChoices(q) {
  const alternatives = q.targets.map(t => {
    const { numRole, denRole, func, num, den } = t;
    if (func === 'tan') return { value: fraction(den, num), hint: '正切要用對邊除以鄰邊，留意先後順序。' };
    if (q.given.func !== 'tan' && (!num.startsWith('√') || coin())) {
      return { value: fraction(String(Number(den) - Number(q.given.num)), den),
        hint: '求另一股要用平方差開根號，不能直接減邊長。' };
    }
    return { value: fraction(String(q.squares[numRole]), String(q.squares[denRole])),
      hint: func + ' θ 是邊長比，求出平方後還要開根號。' };
  });
  return shuffle([0,1,2,3].map(mask => {
    const values = q.targets.map((t,i) => mask & (1 << i) ? alternatives[i].value : t.val);
    const hint = mask === 3 ? '兩個比值都要檢查，先找出第三邊。'
      : mask ? alternatives[mask-1].hint : '';
    return { values, hint, correct: mask === 0 };
  }));
}

function question(phase, squares, func, rotation = 0, mirror = false) {
  const lengths = { opp:root(squares.opp), adj:root(squares.adj), hyp:root(squares.hyp) };
  const ratio = name => {
    const r = triangleRatio(name, lengths);
    return { ...r, val: fraction(r.num, r.den) };
  };
  const given = ratio(func);
  const targets = functions.filter(f=>f!==func).map(ratio);
  const missing = Object.keys(roleNames).find(r=>r!==given.numRole && r!==given.denRole);
  const add = missing === 'hyp';
  const squared = r => lengths[r].startsWith('√') ? squares[r] : lengths[r] + '²';
  const expression = add ? squared('opp') + ' + ' + squared('adj')
    : squared('hyp') + ' − ' + squared(given.numRole);
  const q = { phase, squares, lengths, given, targets, missing, expression, rotation, mirror };
  if (phase === 2) q.pairs = pairChoices(q);
  else q.options = edgeChoices(Number(given.num), Number(given.den), lengths[missing], add);
  return q;
}

export function buildLevel6Deck() {
  const [first, second, third, last] = [triples[0], ...shuffle(triples.slice(1))];
  const [a,b,c,d] = shuffle(legPairs);
  const [p1,p2] = shuffledFuncs();
  const [p4,p5] = shuffledFuncs();
  const [p7,p8] = shuffledFuncs();
  const [r5,r6] = shuffle([90,270]);
  return [
    question(0, integerSides(first), p1),
    question(0, integerSides(second), p2),
    question(0, integerSides(third), 'tan', 0, true),
    question(1, radicalLeg(a,p4), p4, 0, coin()),
    question(1, radicalLeg(b,p5), p5, r5),
    question(1, radicalHyp([a,b,c]), 'tan', r6, coin()),
    question(2, integerSides(last), p7),
    question(2, radicalLeg(c,p8), p8),
    question(2, radicalLeg(d,coin() ? 'sin' : 'cos'), 'tan')
  ];
}
