import assert from 'node:assert/strict';

// 第 05 關的驗算只讀畫面上的算式，不讀模板、配對鍵或提示。
function value(text, theta) {
  if (Array.isArray(text)) return value(text[0], theta) / value(text[1], theta);
  if (/^-?\d+$/.test(text)) return Number(text);
  const trig = /^(sin|cos|tan)(²?) *(θ|\d+°)$/.exec(text);
  if (trig) {
    const angle = trig[3] === 'θ' ? theta : parseInt(trig[3], 10);
    return Math[trig[1]](angle * Math.PI / 180) ** (trig[2] ? 2 : 1);
  }
  for (const ops of ['+-', '·/']) {
    let depth = 0;
    for (let i = text.length - 1; i >= 0; i--) {
      const op = text[i];
      if (op === ')') depth++;
      if (op === '(') depth--;
      if (depth === 0 && ops.includes(op)) {
        const a = value(text.slice(0, i).trim(), theta);
        const b = value(text.slice(i+1).trim(), theta);
        return op === '+' ? a + b : op === '-' ? a - b : op === '·' ? a * b : a / b;
      }
    }
  }
  assert.ok(text.startsWith('(') && text.endsWith(')'), '無法驗算 ' + text);
  return value(text.slice(1, -1), theta);
}

export function matchRelation(expression, labels) {
  const matches = labels.filter(label => [27.1, 53.2].every(theta =>
    Math.abs(value(expression, theta) - value(label, theta)) < 1e-8));
  assert.equal(matches.length, 1, expression + ' 配對到 ' + matches);
  return matches[0];
}
