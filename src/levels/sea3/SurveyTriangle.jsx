import React from 'react';
import { SvgSqrtLabel } from '../../components/SvgSqrtLabel.jsx';

export function SurveyTriangle({question:q, solvedAns}) {
  const [a,b,c] = q.pts;
  const sine = q.law === 'sine';
  const gold = '#fde047', sky = '#7dd3fc', green = '#6ee7b7';
  const edge = ([x1,y1],[x2,y2],color) =>
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="4" />;
  const label = (x,y,value,color) =>
    <text x={x} y={y} fill={color} stroke="#0e1a33" strokeWidth="3" paintOrder="stroke"
      fontSize="15" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{value}</text>;
  const angle = ([x,y],start,value,color) => {
    const t1=Math.atan2(start[1]-y,start[0]-x), t2=t1+value*Math.PI/180;
    const point=t => [x+30*Math.cos(t),y+30*Math.sin(t)];
    const mid=(t1+t2)/2;
    const distance=value===30?68:50;
    return <>
      <path d={`M ${point(t1)} A 30 30 0 0 1 ${point(t2)}`} fill="none" stroke={color} strokeWidth="2.5" />
      {label(x+distance*Math.cos(mid),y+distance*Math.sin(mid),value+'°',color)}
    </>;
  };
  const bx=(b[0]+c[0])/2, by=(b[1]+c[1])/2;
  return <g data-survey={q.id}>
    {q.pts.map(([x,y],i) => (
      <g key={i} transform={`translate(${x},${y}) rotate(${i*55})`}>
        <path d="M -24,4 C -26,-10 -12,-20 4,-17 C 18,-15 26,-4 22,9 C 17,20 -16,20 -24,4 Z"
          transform="scale(1.22)" fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="3 4" opacity=".46" />
        <path d="M -24,4 C -26,-10 -12,-20 4,-17 C 18,-15 26,-4 22,9 C 17,20 -16,20 -24,4 Z"
          fill={i===2?'#78350f':'#065f46'} fillOpacity=".65" stroke={i===2?gold:green} strokeWidth="1.4" />
      </g>
    ))}
    <polygon points={q.pts.join(' ')} fill="rgba(56,189,248,0.11)" stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="5 4" />
    {edge(a,b,solvedAns && !sine ? green : gold)}
    {edge(b,c,sine ? (solvedAns ? green : sky) : '#2dd4bf')}
    {sine ? <>
      {angle(a,c,q.angA,sky)}
      {solvedAns
        ? <SvgSqrtLabel x={bx+45} y={by} anchor="middle" baseline="middle" fill={green} stroke="none" text={solvedAns+'m'} fontSize={15} />
        : label(bx+39,by,'BC = ?',sky)}
    </> : <>
      {edge(a,c,'#2dd4bf')}
      {label((a[0]+c[0])/2-31,by-9,q.pa+'m','#99f6e4')}
      {label(bx+31,by-9,q.pb+'m','#99f6e4')}
    </>}
    {angle(c,b,sine?q.angC:q.deg,gold)}
    {!sine && solvedAns
      ? <SvgSqrtLabel x={(a[0]+b[0])/2} y={a[1]+27} anchor="middle" baseline="middle"
          fill={green} stroke="#0e1a33" text={'BC = '+solvedAns+'m'} fontSize={15} />
      : label((a[0]+b[0])/2,a[1]+27,sine?q.ab+'m':'BC = ?',gold)}
    {q.pts.map(([x,y],i) => (
      <g key={i}>
        <circle cx={x} cy={y} r="11.5" fill={i===2?'#b45309':'#047857'} stroke="white" strokeWidth="2" />
        <text x={x} y={y+4.5} fill="white" fontSize="13" fontWeight="900" textAnchor="middle">{(sine?'ABC':'BCA')[i]}</text>
      </g>
    ))}
  </g>;
}
