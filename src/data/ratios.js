// 同一個比值在直角三角形與坐標平面的分子、分母角色。
export const ratioDefMap = {
  sin: { num: 'opp', den: 'hyp' },
  cos: { num: 'adj', den: 'hyp' },
  tan: { num: 'opp', den: 'adj' }
};

export function triangleRatio(func, sides) {
  const { num: numRole, den: denRole } = ratioDefMap[func];
  const num = sides[numRole];
  const den = sides[denRole];
  return { func, numRole, denRole, num, den, val: num + '/' + den };
}

const axes = { opp: 'y', adj: 'x', hyp: 'r' };
const names = { x: '橫坐標', y: '縱坐標', r: '動徑長' };

export function coordinateRatio(func) {
  const { num, den } = ratioDefMap[func];
  const numKey = axes[num];
  const denKey = axes[den];
  const tip = '廣義角定義：' + func + '(θ) = ' + numKey + ' / ' + denKey
    + '（' + names[numKey] + ' ÷ ' + names[denKey] + '）';
  return { func, numKey, denKey, tip };
}
