import React from 'react';
import { radicalPath } from './RadicalSign.jsx';

// 原生 SVG 以等寬字排版。保留坐標的空白與單位，頂線只覆蓋被開方數。
export function SvgSqrtLabel({ x, y, anchor = 'start', fill = '#fecdd3', stroke = '#12091c', text = '', fontSize = 11.5, baseline = 'auto' }) {
  const str = String(text ?? '');
  const outline = stroke && stroke !== 'none';
  const style = outline ? { paintOrder:'stroke', stroke, strokeWidth:3.5, strokeLinejoin:'round' } : undefined;
  const common = { fill, fontSize, fontWeight:outline ? 900 : 800, className:'font-mono', style };
  if (!str.includes('√')) {
    return <text {...common} x={x} y={y} textAnchor={anchor}
      dominantBaseline={baseline === 'middle' ? 'middle' : undefined}>{str}</text>;
  }

  // 每格約 0.6em。使用與 HTML 一致的 0.79em 左距和 0.1em 右距。
  const parts = str.replace(/-/g,'−').split(/√(\d+|[a-zA-Zθ]+)/);
  const pieces = [];
  let width = 0;
  parts.forEach((part,i) => {
    if (!part) return;
    const root = i % 2 === 1;
    const w = (.61 * part.length + (root ? .93 : 0)) * fontSize;
    pieces.push({ part, root, w, offset:width });
    width += w;
  });
  const left = anchor === 'middle' ? x-width/2 : anchor === 'end' ? x-width : x;
  const base = baseline === 'middle' ? y+fontSize*.36 : y;
  return <g role="math" aria-label={str} xmlSpace="preserve">
    {pieces.map(({part,root,w,offset},i) => (
      <g key={i} transform={`translate(${left + offset} ${base})`}>
        <text {...common} x={root ? fontSize*.83 : 0} y={0}>{part}</text>
        {root && <path transform={`translate(${.04*fontSize} ${-.9*fontSize}) scale(${fontSize/100})`}
          d={radicalPath(w*100/fontSize-4)} fill={fill}
          stroke={outline ? stroke : 'none'} strokeWidth={outline ? 180/fontSize : 0}
          strokeLinejoin="round" paintOrder="stroke" />}
      </g>
    ))}
  </g>;
}
