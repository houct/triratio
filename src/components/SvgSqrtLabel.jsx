import React from 'react';

// 純原生 SVG 課本標準帶頂線根式標籤（支援描邊外框或膠囊內無描邊，避免 iOS Safari foreignObject 模糊偏移）
const SvgSqrtLabel = ({ x, y, anchor = 'start', fill = '#fecdd3', stroke = '#12091c', text = '', fontSize = 11.5, baseline = 'auto' }) => {
  const str = String(text ?? '');
  const hasStroke = stroke && stroke !== 'none';
  const txtStyle = hasStroke ? { paintOrder: 'stroke', stroke, strokeWidth: '3.5px', strokeLinejoin: 'round' } : undefined;
  const fw = hasStroke ? '900' : '800';
  const pathStrokeW = hasStroke ? 1.5 : Math.max(0.95, fontSize * 0.092);
  const baseY = baseline === 'middle' ? y + fontSize * 0.36 : y;
  if (!str.includes('√')) {
    return (
      <text
        x={x} y={baseline === 'middle' ? y : baseY} textAnchor={anchor}
        dominantBaseline={baseline === 'middle' ? 'middle' : undefined}
        fill={fill} fontSize={fontSize} fontWeight={fw} className="font-mono"
        style={txtStyle}
      >
        {str}
      </text>
    );
  }
  const measurePlain = (s) => {
    let w = 0;
    for (const ch of s) {
      if (ch === ' ') w += fontSize * 0.34;
      else if ('(),.'.includes(ch)) w += fontSize * 0.44;
      else if ('+-='.includes(ch)) w += fontSize * 0.62;
      else w += fontSize * 0.62;
    }
    return w;
  };
  const tokens = [];
  const regex = /√(\d+|[a-zA-Zθ]+)/g;
  let lastIdx = 0;
  let m;
  while ((m = regex.exec(str)) !== null) {
    if (m.index > lastIdx) {
      const t = str.slice(lastIdx, m.index);
      tokens.push({ kind: 'text', val: t, w: measurePlain(t) });
    }
    const rad = m[1];
    const hookW = fontSize * 0.72;
    const radW = measurePlain(rad) + fontSize * 0.16;
    tokens.push({ kind: 'sqrt', val: rad, hookW, radW, w: hookW + radW + 1 });
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < str.length) {
    const t = str.slice(lastIdx);
    tokens.push({ kind: 'text', val: t, w: measurePlain(t) });
  }
  const totalW = tokens.reduce((acc, tk) => acc + tk.w, 0);
  let curX = anchor === 'middle' ? x - totalW / 2 : anchor === 'end' ? x - totalW : x;
  const h = fontSize;
  return (
    <g>
      {tokens.map((tk, i) => {
        const x0 = curX;
        curX += tk.w;
        if (tk.kind === 'text') {
          return (
            <text
              key={i} x={x0} y={baseY} textAnchor="start"
              fill={fill} fontSize={fontSize} fontWeight={fw} className="font-mono"
              style={txtStyle}
            >
              {tk.val}
            </text>
          );
        }
        const d = `M ${(x0 + 0.5).toFixed(1)} ${(baseY - h * 0.34).toFixed(1)} L ${(x0 + tk.hookW * 0.30).toFixed(1)} ${(baseY - h * 0.44).toFixed(1)} L ${(x0 + tk.hookW * 0.56).toFixed(1)} ${(baseY + h * 0.04).toFixed(1)} L ${(x0 + tk.hookW * 0.96).toFixed(1)} ${(baseY - h * 0.88).toFixed(1)} L ${(x0 + tk.hookW + tk.radW).toFixed(1)} ${(baseY - h * 0.88).toFixed(1)}`;
        return (
          <g key={i}>
            {hasStroke && <path d={d} fill="none" stroke={stroke} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />}
            <path d={d} fill="none" stroke={fill} strokeWidth={pathStrokeW} strokeLinecap="round" strokeLinejoin="round" />
            <text
              x={x0 + tk.hookW + 0.8} y={baseY} textAnchor="start"
              fill={fill} fontSize={fontSize} fontWeight={fw} className="font-mono"
              style={txtStyle}
            >
              {tk.val}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export { SvgSqrtLabel };
