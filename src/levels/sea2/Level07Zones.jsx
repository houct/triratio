import React from 'react';
import { axisLabels } from './Level07Questions.js';

const axes = [
  { key:'xp', dx:1, dy:0, sign:'+x' },
  { key:'yp', dx:0, dy:-1, sign:'+y' },
  { key:'xn', dx:-1, dy:0, sign:'−x' },
  { key:'yn', dx:0, dy:1, sign:'−y' }
];
const sectors = [
  { key:'1', x:1, y:-1, text:'I' },
  { key:'2', x:-1, y:-1, text:'II' },
  { key:'3', x:-1, y:1, text:'III' },
  { key:'4', x:1, y:1, text:'IV' }
];

// 與半軸感應帶使用同一個邊界，避免點擊兩個區域的空隙。
function sectorPath({x,y}, gap) {
  const inner = 66, outer = 246;
  const a = Math.sqrt(inner*inner-gap*gap), b = Math.sqrt(outer*outer-gap*gap);
  const sweep = x*y > 0 ? 1 : 0;
  return `M${x*a} ${y*gap} L${x*b} ${y*gap} A246 246 0 0 ${sweep} ${x*gap} ${y*b}
    L${x*gap} ${y*a} A66 66 0 0 ${1-sweep} ${x*a} ${y*gap} Z`;
}

export function Level7Zones({ split, picking, selected, wrong, solved, onSelect, sweep }) {
  const gap = split ? 39 : 26;
  function zone(key, label, shape, delay) {
    const active = selected === key;
    const color = wrong === key ? '#fb7185' : active && solved ? '#34d399' : '#38bdf8';
    const opacity = active || wrong === key ? 0.36 : picking ? 0.11 : 0;
    return (
      <g key={key} data-zone={key} role={picking ? 'button' : undefined}
        tabIndex={picking ? 0 : undefined} aria-label={picking ? label : undefined}
        className={picking ? 'lv7-zone cursor-pointer' : 'pointer-events-none'}
        onClick={picking ? ()=>onSelect(key) : undefined}
        onKeyDown={picking ? e=>{
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(key); }
        } : undefined}>
        <g fill={color} opacity={opacity}>{shape}</g>
        {picking && !selected && !wrong && (
          <g key={sweep} className="animate-quad-sweep pointer-events-none"
            style={{animationDelay:delay+'s'}} fill="#38bdf86b">{shape}</g>
        )}
      </g>
    );
  }
  return (
    <g transform="translate(270 270)">
      {sectors.map((s,i)=>zone(s.key,'第 '+s.text+' 象限',<path d={sectorPath(s,gap)} />,0.2+i*0.16))}
      {split ? axes.map(({key,dx,dy})=>zone(key,axisLabels[key],
        <rect x={dx*145-(dx ? 105 : gap)} y={dy*145-(dy ? 105 : gap)}
          width={dx ? 210 : gap*2} height={dy ? 210 : gap*2} rx="14" />,0))
        : zone('axis','軸上角',<>
          <rect x="-246" y={-gap} width="492" height={2*gap} rx="14" />
          <rect x={-gap} y="-246" width={2*gap} height="492" rx="14" />
          <circle r="55" />
        </>,0)}
    </g>
  );
}

export function Level7Labels({ split, picking, selected, solved }) {
  const ink = key => selected === key ? (solved ? '#047857' : '#075985') : picking ? '#0369a1' : '#cbd5e1';
  return (
    <g transform="translate(270 270)" textAnchor="middle" dominantBaseline="middle"
      fontWeight="900" className="pointer-events-none">
      {sectors.map(s=><text key={s.key} x={91*s.x} y={91*s.y} fill={ink(s.key)} fontSize="42">{s.text}</text>)}
      {split && picking && axes.map(({key,dx,dy,sign})=>(
        <g key={key} transform={`translate(${dx*139} ${dy*139})`}>
          <rect x="-34" y="-22" width="68" height="44" rx="17" fill="#f0f9ff" stroke="#38bdf8" strokeWidth="2" />
          <text y="2" fontSize="30" fill="#075985">{sign}</text>
        </g>
      ))}
      {!split && picking && <text y="-22" fontSize="20" className="dial-degree" fill="#075985">軸上</text>}
    </g>
  );
}
