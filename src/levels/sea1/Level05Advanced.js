// 第 05 關第三波。共用一組餘角，所有結果都化為基準角的六種形式。
const acuteAngles = [15, 18, 20, 22, 25, 28, 34, 35, 40];
export const level5Angles = acuteAngles.flatMap(a => [a, 90 - a]);
const pick = items => items[Math.floor(Math.random() * items.length)];

// 字串代表單行算式，陣列代表直式分數的分子與分母。
const inline = term => Array.isArray(term)
  ? term.map(part => / [·+-] /.test(part) ? `(${part})` : part).join(' / ')
  : term;

function card(id, expression, right, firstHint, ...steps) {
  return {
    id: 'p2_' + id, valKey: right, right, firstHint,
    left: inline(expression), frac: Array.isArray(expression) ? expression : null,
    steps, tip: [expression, ...steps, right].map(inline).join(' = ')
  };
}

export function level5Combinations(angle, lastGroup) {
  const a = angle + '°', b = (90 - angle) + '°';
  const sin = 'sin ' + a, cos = 'cos ' + a, tan = 'tan ' + a;
  const sin2 = 'sin²' + a, cos2 = 'cos²' + a, tan2 = 'tan²' + a;
  const answers = [sin, cos, tan, sin2, cos2, tan2];
  const fromCos = `把 cos ${b} 換成 ${sin}，再用平方關係。`;
  const fromSin = `把 sin ${b} 換成 ${cos}，再用平方關係。`;
  const groups = {
    // 餘角與平方
    A: [
      card('A1', `1 - ${sin} · cos ${b}`, cos2, fromCos, `1 - ${sin2}`),
      card('A2', `1 - ${cos} · sin ${b}`, sin2, fromSin, `1 - ${cos2}`),
      card('A3', [`1 - ${cos2}`, `cos ${b}`], sin,
        '先把分子換成正弦平方，再把分母換成餘角的正弦。', [sin2, sin]),
      card('A4', [`1 - ${sin2}`, `sin ${b}`], cos,
        '先把分子換成餘弦平方，再把分母換成餘角的餘弦。', [cos2, cos])
    ],
    // 餘角與商數
    B: [
      card('B1', [sin, `sin ${b}`], tan, `分母 sin ${b} 等於 ${cos}，再看兩者的比。`, [sin, cos]),
      card('B2', [`cos²${b}`, cos2], tan2, '先將分子換成餘角的正弦平方，注意商也要平方。', [sin2, cos2]),
      card('B3', `${sin} · tan ${b}`, cos, `把 ${sin} 換成 cos ${b}，讓兩項角度相同。`,
        `cos ${b} · tan ${b}`, `sin ${b}`),
      card('B4', [cos, `tan ${b}`], sin, `把 ${cos} 換成 sin ${b}，再用商數關係。`,
        [`sin ${b}`, `tan ${b}`], `cos ${b}`)
    ],
    // 平方與商數
    C: [
      card('C1', `${tan2} · (1 - ${sin2})`, sin2,
        '先用平方關係改寫括號，再想正切乘餘弦的結果。', `${tan2} · ${cos2}`),
      card('C2', [`1 - ${cos2}`, tan2], cos2,
        '先把分子改為正弦平方，再把正切寫成分數。', [sin2, tan2]),
      card('C3', [`1 - ${cos2}`, cos2], tan2,
        '先用平方關係改寫分子，留意分母也有平方。', [sin2, cos2]),
      card('C4', [`1 - ${cos2}`, `${sin} · ${cos}`], tan,
        '先用平方關係改寫分子，再約去共同因數。', [sin2, `${sin} · ${cos}`], [sin, cos])
    ],
    // 餘角、平方與商數
    D: [
      card('D1', [`1 - ${cos2}`, `sin²${b}`], tan2,
        `用平方關係改寫分子，再把分母換成 ${a} 的餘弦平方。`, [sin2, cos2]),
      card('D2', `${tan2} · (1 - cos²${b})`, sin2,
        `先用平方關係化簡括號，再換成 ${a} 的三角比。`, `${tan2} · sin²${b}`, `${tan2} · ${cos2}`),
      card('D3', [`1 - sin²${b}`, tan2], cos2,
        `先用平方關係化簡分子，再換成 ${a} 的三角比。`, [`cos²${b}`, tan2], [sin2, tan2]),
      card('D4', [`1 - ${cos2}`, `${sin} · sin ${b}`], tan,
        `先把分母的 sin ${b} 換成 ${cos}，再找可約掉的因數。`, [sin2, `${sin} · ${cos}`], [sin, cos])
    ]
  };

  const combinations = [];
  for (const x of groups.A) for (const y of groups.B) for (const z of groups[lastGroup]) {
    const cards = [x, y, z];
    if (new Set(cards.map(c => c.right)).size !== 3) continue;
    const squared = cards.filter(c => c.right.includes('²')).length;
    if (squared === 1 || squared === 2) combinations.push(cards);
  }
  return { answers, combinations };
}

export function drawLevel5Advanced() {
  // 先決定 C 或 D，再挑本組的合法題組，避免重抽改變兩組機率。
  const lastGroup = Math.random() < 0.5 ? 'C' : 'D';
  const angle = pick(level5Angles);
  const { answers, combinations } = level5Combinations(angle, lastGroup);
  const chosen = pick(combinations);
  const traps = answers.filter(label => !chosen.some(q => q.right === label))
    .map(label => ({ label, valKey: label, isDistractor: true }));
  return { chosen, traps, angle };
}
