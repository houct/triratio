import React, { useMemo } from 'react';
import { FracText, SqrtText } from '../../components/MathText.jsx';
import { TriangleAngleArc, TriangleJointDots } from '../../components/Triangle.jsx';
import { centerTriangleBoundingBox, computeOutwardMidPt } from '../../utils/geometry.js';
import { roleNames } from './Level06Questions.js';

// 依實際邊長作圖，對整個圖形做正交變換，數字與 θ 則保持正向。
function triangle({ squares, rotation, mirror }) {
  const scale = 330 / Math.sqrt(squares.hyp);
  const w = Math.sqrt(squares.adj) * scale;
  const h = Math.sqrt(squares.opp) * scale;
  const point = (x,y) => {
    if (mirror) x = -x;
    if (rotation === 90) return { x:-y, y:x };
    if (rotation === 270) return { x:y, y:-x };
    return {x,y};
  };
  const pts = centerTriangleBoundingBox(point(0,0), point(w,0), point(w,-h));
  const {P1,P2,P3} = pts;
  const center = {x:(P1.x+P2.x+P3.x)/3, y:(P1.y+P2.y+P3.y)/3};
  const edge = (role, a, b) => {
    const mid = computeOutwardMidPt(a,b,center,44);
    return {role, a, b, x:Math.max(58,Math.min(442,mid.x)), y:Math.max(58,Math.min(442,mid.y))};
  };
  const edges = [edge('hyp',P1,P3),edge('opp',P2,P3),edge('adj',P1,P2)];
  const format = p => p.x + ',' + p.y;
  const at = (x,y) => {
    const v = point(x,y);
    return {x:P1.x+v.x, y:P1.y+v.y};
  };
  const corner = [at(w-24,0),at(w-24,-24),at(w,-24)].map(format).join(' ');
  const angle = Math.atan2(h,w);
  const radius = Math.min(58,Math.min(w,h)*0.43);
  const polar = (r,angle) => at(r*Math.cos(angle),-r*Math.sin(angle));
  const arc = `M${format(P1)} L${format(at(radius,0))} A${radius} ${radius} 0 0 ${mirror ? 1 : 0} ${format(polar(radius,angle))} Z`;
  const theta = polar(Math.max(radius+26,22/Math.sin(angle/2)), angle/2);
  return { pts, edges, corner, arc, theta, vertices:[P1,P2,P3].map(format).join(' ') };
}

export function Level6Triangle({ q, placed, step, wrong, onEdge }) {
  const { pts, edges, corner, arc, theta, vertices } = useMemo(()=>triangle(q), [q]);
  const visible = role => role === q.missing ? step === 'fill' || step === 'done' : placed.includes(role);
  return (
    <div className="lv6-figure" data-coach="lv6-tri">
      <svg viewBox="0 0 500 500" className="w-full h-full select-none">
        <polygon points={vertices} fill="#e2faf3" />
        <polyline points={corner} fill="none" stroke="#64748b" strokeWidth="4" />
        <TriangleAngleArc d={arc} />
        {edges.map(({role,a,b})=>(
          <g key={role} data-placed={visible(role)} onClick={e=>{ e.stopPropagation(); onEdge(role); }}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth="11" strokeLinecap="round"
              stroke={wrong === role ? '#ef4444' : visible(role) ? '#059669' : step === 'missing' ? '#d97706' : '#3b82f6'} />
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth="44" stroke="transparent" className="cursor-pointer" />
          </g>
        ))}
        <TriangleJointDots pts={pts} />
        <text x={theta.x} y={theta.y} fontSize="30" textAnchor="middle" dominantBaseline="middle"
          className="font-serif font-black pointer-events-none" fill="#a16207">θ</text>
      </svg>
      {edges.map(({role,x,y})=>{
        const val = visible(role) ? q.lengths[role] : '?';
        const color = wrong === role ? 'bg-rose-100 text-rose-800 border-rose-500'
          : visible(role) ? 'bg-emerald-50 text-emerald-800 border-emerald-600'
          : step === 'missing' ? 'bg-amber-100 text-amber-900 border-amber-500'
          : 'bg-white text-sky-700 border-sky-400 border-dashed';
        return (
          <button key={role} type="button" className={'lv6-edge font-serif font-black border-2 shadow-sm '+color}
            style={{left:x/5+'%', top:y/5+'%'}} aria-label={roleNames[role]+' '+val}
            onClick={e=>{ e.stopPropagation(); onEdge(role); }}>
            <SqrtText text={val} />
          </button>
        );
      })}
    </div>
  );
}

export function Level6Pairs({ q, rejected, solved, onChoose }) {
  return (
    <div data-coach="lv6-pairs" className="lv6-pairs">
      {q.pairs.map((option,i)=>{
        const wrong = rejected.includes(i);
        const correct = solved && option.correct;
        const color = correct ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
          : wrong ? 'border-rose-200 bg-rose-50 text-rose-800 opacity-65'
          : solved ? 'border-slate-200 bg-white text-slate-400'
          : 'bg-gradient-to-b from-white to-teal-50 border-teal-200 border-b-teal-500 text-teal-950 active:scale-95';
        const label = q.targets.map((t,k)=>t.func+' θ = '+option.values[k]).join('，');
        return (
          <button type="button" key={i} aria-label={label} disabled={wrong || solved}
            onClick={e=>{ e.stopPropagation(); onChoose(i); }}
            className={'relative flex flex-col justify-center items-center border-2 border-b-4 rounded-2xl font-serif font-black shadow-sm '+color}>
            <span className="lv6-letter font-sans">{correct ? '✓' : wrong ? '✕' : 'ABCD'[i]}</span>
            {q.targets.map((t,k)=>(
              <span key={t.func} className="lv6-pair-row">
                <span>{t.func} θ =</span><FracText value={option.values[k]} />
              </span>
            ))}
          </button>
        );
      })}
    </div>
  );
}
