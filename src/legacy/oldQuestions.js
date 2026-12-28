// ==================== 第 14 關組件：鏡像對稱陣（幾何翻摺角度變換） ====================
const generateMirrorQuestion = (phase, bagState = null) => {
  const transforms = [
    { id: 'neg', expr: '−θ', quad: 4, sx: 1, sy: -1, axisDesc: '沿 X 軸翻摺（y 變負，x 不變）' },
    { id: '360m', expr: '360° − θ', quad: 4, sx: 1, sy: -1, axisDesc: '沿 X 軸翻摺（y 變負，x 不變）' },
    { id: '180m', expr: '180° − θ', quad: 2, sx: -1, sy: 1, axisDesc: '沿 Y 軸翻摺（x 變負，y 不變）' },
    { id: '180p', expr: '180° + θ', quad: 3, sx: -1, sy: -1, axisDesc: '沿原點中心對稱（x、y 皆變負）' }
  ];
  const allowedTransforms = phase === 0
    ? transforms.filter(t => t.id === 'neg' || t.id === '180m')
    : transforms;
  const allowedFuncs = phase === 0 ? ['sin', 'cos'] : ['sin', 'cos', 'tan'];

  const comboPool = [];
  for (const tr of allowedTransforms) {
    for (const fn of allowedFuncs) {
      comboPool.push({ tr, fn, key: `${fn}_${tr.id}` });
    }
  }
  const usedSet = new Set(bagState?.usedKeys || []);
  let cands = comboPool.filter(c => !usedSet.has(c.key) && c.tr.id !== bagState?.lastTrId);
  if (cands.length === 0) cands = comboPool.filter(c => !usedSet.has(c.key));
  if (cands.length === 0) cands = comboPool;
  const picked = cands[Math.floor(Math.random() * cands.length)];
  if (bagState) {
    bagState.lastTrId = picked.tr.id;
    bagState.usedKeys = [...(bagState.usedKeys || []), picked.key];
  }

  const { tr, fn } = picked;
  const signFactor = fn === 'sin' ? tr.sy : fn === 'cos' ? tr.sx : (tr.sx * tr.sy);
  const ans = signFactor > 0 ? `${fn} θ` : `−${fn} θ`;

  const otherFunc = fn === 'sin' ? 'cos' : fn === 'cos' ? 'sin' : 'sin';
  const options = [
    `−${fn} θ`,
    `${fn} θ`,
    `−${otherFunc} θ`,
    `${otherFunc} θ`
  ];

  const tip = `${fn}(${tr.expr})：${tr.axisDesc}，故 ${fn}(${tr.expr}) = ${ans}`;

  return {
    key: `${picked.key}_${Date.now()}`,
    phase,
    func: fn,
    expr: tr.expr,
    targetQuad: tr.quad,
    sx: tr.sx,
    sy: tr.sy,
    axisDesc: tr.axisDesc,
    ans,
    options,
    tip
  };
};

// ==================== 第 17 關組件：雙解星圖（由比值反求廣義角雙解） ====================
const generateLevel17Question = (phase, bagState = null) => {
  const pools = {
    0: [
      { func: 'sin', val: '1/2', angles: [30, 150], lineKind: 'h', lineVal: 0.5, levels: ['-√3/2', '-1/2', '0', '1/2', '√3/2'], opts: [30, 60, 120, 150, 210, 330] },
      { func: 'sin', val: '√2/2', angles: [45, 135], lineKind: 'h', lineVal: Math.SQRT1_2, levels: ['-√2/2', '0', '1/2', '√2/2', '1'], opts: [45, 60, 135, 225, 315] },
      { func: 'sin', val: '√3/2', angles: [60, 120], lineKind: 'h', lineVal: Math.sqrt(3) / 2, levels: ['-√3/2', '-1/2', '1/2', '√2/2', '√3/2'], opts: [30, 60, 120, 150, 240, 300] },
      { func: 'sin', val: '-1/2', angles: [210, 330], lineKind: 'h', lineVal: -0.5, levels: ['-1', '-√3/2', '-1/2', '0', '1/2'], opts: [150, 210, 240, 300, 330] }
    ],
    1: [
      { func: 'cos', val: '1/2', angles: [60, 300], lineKind: 'v', lineVal: 0.5, levels: ['-1/2', '0', '1/2', '√2/2', '√3/2'], opts: [30, 60, 120, 240, 300] },
      { func: 'cos', val: '-√2/2', angles: [135, 225], lineKind: 'v', lineVal: -Math.SQRT1_2, levels: ['-1', '-√2/2', '-1/2', '0', '√2/2'], opts: [45, 135, 225, 315] },
      { func: 'cos', val: '-√3/2', angles: [150, 210], lineKind: 'v', lineVal: -Math.sqrt(3) / 2, levels: ['-√3/2', '-1/2', '0', '1/2', '√3/2'], opts: [120, 150, 210, 240, 330] },
      { func: 'sin', val: '-1', angles: [270], lineKind: 'h', lineVal: -1, levels: ['-1', '-√2/2', '0', '√2/2', '1'], opts: [0, 90, 180, 270] },
      { func: 'cos', val: '1', angles: [0], lineKind: 'v', lineVal: 1, levels: ['-1', '0', '1/2', '√3/2', '1'], opts: [0, 90, 180, 270] }
    ],
    2: [
      { func: 'tan', val: '1', angles: [45, 225], lineKind: 's', lineVal: 1, levels: ['-√3', '-1', '0', '1', '√3'], opts: [45, 135, 225, 315] },
      { func: 'tan', val: '-1', angles: [135, 315], lineKind: 's', lineVal: -1, levels: ['-√3', '-1', '0', '1', '√3'], opts: [45, 135, 225, 315] },
      { func: 'tan', val: '√3', angles: [60, 240], lineKind: 's', lineVal: Math.sqrt(3), levels: ['-√3', '-1', '√3/3', '1', '√3'], opts: [30, 60, 120, 240, 300] },
      { func: 'tan', val: '-√3/3', angles: [150, 330], lineKind: 's', lineVal: -1 / Math.sqrt(3), levels: ['-√3', '-√3/3', '0', '√3/3', '√3'], opts: [120, 150, 210, 300, 330] }
    ]
  };
  const pool = pools[phase] || pools[0];
  const used = new Set(bagState?.usedKeys || []);
  let cands = pool.filter(p => !used.has(`${p.func}_${p.val}`));
  if (cands.length === 0) cands = pool;
  const picked = cands[Math.floor(Math.random() * cands.length)];
  if (bagState) bagState.usedKeys = [...(bagState.usedKeys || []), `${picked.func}_${picked.val}`];

  return {
    key: `lv17_${picked.func}_${picked.val}_${Date.now()}`,
    phase,
    ...picked,
    tip: `${picked.func} θ = ${picked.val} 對應 ${picked.angles.map(a => `${a}°`).join(' 與 ')}`
  };
};
