import React from 'react';
import { SqrtText } from '../../components/MathText.jsx';

const origin = 270;
const extent = 204;
const rangeFor = q => Math.ceil(Math.max(Math.abs(q.xNum),Math.abs(q.yNum)));

// 只有第一階段允許手動定位。繪圖與指尖共用同一個正方形和格距。
export function gridPoint(svg, q, { clientX, clientY }) {
  const rect = svg?.getBoundingClientRect();
  if (!rect?.width || !rect.height || clientX<rect.left || clientX>rect.right ||
      clientY<rect.top || clientY>rect.bottom) return null;
  const limit = rangeFor(q);
  const snap = offset => Math.max(-limit,Math.min(limit,Math.round(offset*limit/extent)));
  return {
    x:snap(((clientX-rect.left)/rect.width-.5)*540),
    y:snap((.5-(clientY-rect.top)/rect.height)*540)
  };
}

function Grid({ limit, step, highlight, point }) {
  // 刻度一律置於投影線的另一側。軸上點略去被圓點蓋住的刻度。
  const right = point?.xNum<0;
  const above = point?.yNum<0;
  return <>
    {Array.from({length:limit*2+1},(_,idx)=>{
      const i = idx-limit;
      const x = origin+i*step, y = origin-i*step;
      return <g key={i}>
        <path d={`M${x} 66 V474 M66 ${y} H474`} fill="none" stroke={i?'#dce6ef':'#64748b'} strokeWidth={i?1.6:2.6} />
        {i!==0 && <g fontSize="20" fontWeight="bold">
          {!(point?.yNum===0 && point.xNum===i) &&
            <text x={x} y={above?258:297} fill={highlight?.x===i?'#0284c7':'#64748b'} textAnchor="middle">{i}</text>}
          {!(point?.xNum===0 && point.yNum===i) &&
            <text x={right?288:252} y={y+6} fill={highlight?.y===i?'#0284c7':'#64748b'} textAnchor={right?'start':'end'}>{i}</text>}
        </g>}
      </g>;
    })}
    <path d="M474 265 L484 270 L474 275 M265 66 L270 56 L275 66" fill="#64748b" />
    <g fontSize="23" fill="#475569" fontStyle="italic" fontWeight="bold">
      <text x="494" y="276">x</text><text x="278" y="47">y</text>
    </g>
    <path d="M270 270 H474" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" opacity=".55" />
  </>;
}

function Angle({ x, y }) {
  if (y===0 && x>0) return null;
  const angle = (Math.atan2(y,x)+2*Math.PI)%(2*Math.PI);
  const dx = 34*Math.cos(angle), dy = -34*Math.sin(angle);
  const labelRadius = angle>=Math.PI/2 ? 18 : 26;
  return <>
    <path d={`M270 270 h34 A34 34 0 ${angle>Math.PI?1:0} 0 ${270+dx} ${270+dy} Z`} fill="#fbbf2436" />
    <path d={`M304 270 A34 34 0 ${angle>Math.PI?1:0} 0 ${270+dx} ${270+dy}`} fill="none" stroke="#f59e0b" strokeWidth="3" />
    <text x={270+labelRadius*Math.cos(angle/2)} y={276-labelRadius*Math.sin(angle/2)}
      fontWeight="900" fontSize="20" textAnchor="middle" fill="#92400e" stroke="white" strokeWidth="3" paintOrder="stroke">θ</text>
  </>;
}

// x、y 標籤放在投影線外側。軸上點的動徑和坐標共線，將 r 移到另一側。
function tagPositions(dx,dy) {
  const sx = dx<0 ? -1 : 1, sy = dy<0 ? -1 : 1;
  const offset = d => Math.min(178,Math.max(100,Math.abs(d)));
  return {
    x:[sx*offset(dx),-sy*86],
    y:[-sx*122,sy*offset(dy)],
    r:[dx ? dx*.51 : 90,dy ? dy*.51 : 90]
  };
}

// 小圖板保留原點的角度標記與長負根式的空間，大圖板讓動徑標籤貼著射線。
function tagStyle(key, [tx,ty]) {
  const alongRay = d => `calc(50% ${d < 0 ? '-' : '+'} max(27px, ${Math.abs(d)/5.4}%))`;
  if (key==='r') return { left:alongRay(tx), top:alongRay(ty) };
  return { left:`clamp(39px, ${(270+tx)/5.4}%, 100% - 39px)`, top:(270+ty)/5.4+'%' };
}

export function CoordinateValue({ symbol, value }) {
  return <span className="font-serif whitespace-nowrap">
    <i>{symbol}</i> = <SqrtText text={value.replace('-', '−')} />
  </span>;
}

export function Level9Board({ q, stage, current, svgRef, dragging, onDrag, onSelect, done, selected, onContinue }) {
  const limit = rangeFor(q), step = extent/limit;
  const locked = stage!=='drag';
  const manual = !locked && q.phase===0;
  const x = locked ? q.xNum : current.x, y = locked ? q.yNum : current.y;
  const dx = x*step, dy = -y*step;
  const px = origin+dx, py = origin+dy;
  const tags = tagPositions(dx,dy);
  const correct = key => done && [q.spec.numKey,q.spec.denKey].includes(key);
  const target = manual && q.number===1;
  const previousX = origin+(q.number===2 ? -q.xNum : q.xNum)*step;
  const previousY = origin-(q.number===3 ? -q.yNum : q.yNum)*step;
  return (
    <div data-board="main" className="lv9-board relative w-full flex-1 min-h-0 overflow-hidden bg-white" onClick={onContinue}>
      <div className="lv9-grid">
        <svg ref={svgRef} data-coach="lv10-tri" viewBox="0 0 540 540"
          onPointerDown={manual ? onDrag : undefined}
          className={'w-full h-full touch-none select-none '+(manual?'cursor-crosshair':'')}>
          <Grid limit={limit} step={step} highlight={dragging ? current : null} point={locked ? q : null} />
          {manual && !target && <g opacity=".5">
            <line x1="270" y1="270" x2={previousX} y2={previousY} stroke="#64748b" strokeDasharray="6 5" strokeWidth="3" />
            <circle cx={previousX} cy={previousY} r="10" fill="#94a3b8" />
          </g>}
          {target && <g data-coach="lv10-target-dot" pointerEvents="none">
            <circle cx={previousX} cy={previousY} r="22" fill="#10b98125" stroke="#10b981" strokeWidth="3" strokeDasharray="5 4" />
            <circle cx={previousX} cy={previousY} r="6" fill="#10b981" />
          </g>}
          {dragging && <path d={`M66 ${py} H474 M${px} 66 V474`} stroke="#06b6d4" strokeDasharray="4 5" strokeWidth="2.5" />}
          {(x!==0 || y!==0) && <>
            {x!==0 && y!==0 && <g>
              <path d={`M270 270 H${px} V${py} Z`} fill="#0ea5e912" />
              <path d={`M270 ${py} H${px} V270`} stroke="#94a3b8" strokeWidth="2.5" strokeDasharray="5 5" fill="none" />
              {locked && <>
                <line x1="270" y1="270" x2={px} y2="270" stroke={correct('x')?'#10b981':'#2563eb'} strokeWidth="4" />
                <line x1={px} y1="270" x2={px} y2={py} stroke={correct('y')?'#10b981':'#ef4444'} strokeWidth="4" />
              </>}
            </g>}
            <line data-lv9-ray="" x1="270" y1="270" x2={px} y2={py}
              stroke={locked ? correct('r')?'#10b981':'#f59e0b' : '#38bdf8'}
              strokeWidth={locked?7:3} strokeLinecap="round" strokeDasharray={locked?undefined:'6 5'}
              className={locked?'animate-lv10-ray':''}
              onClick={stage==='ratio' && !done ? ()=>onSelect('r') : undefined} />
            {locked && <g pointerEvents="none"><Angle x={x} y={y} /></g>}
          </>}
          {manual && !dragging && <circle cx={px} cy={py} r="22" fill="none" stroke="#38bdf8" strokeWidth="3" className="animate-ping" />}
          <circle data-lv9-point="" cx={px} cy={py} r="14" fill="#2563eb" stroke="white" strokeWidth="3" />
          <text x={px+(dx<=0?-18:18)} y={py+(dy>0?26:-14)} textAnchor={dx<=0?'end':'start'} fill="#075985"
            fontSize="24" fontWeight="900" stroke="white" strokeWidth="4" paintOrder="stroke">P</text>
        </svg>
        {locked && ['x','y','r'].map(key=>{
          const val = key==='r' && stage==='pickR' ? '?' : q[key+'Val'];
          return <button type="button" key={key} data-lv9-tag={key}
            data-coach={key==='x'?'lv10-demo-tag':key==='r'?'lv10-r-drop':undefined}
            aria-label={key+' = '+val} disabled={stage!=='ratio' || done}
            data-active={correct(key) || (!done && selected===key)} data-unknown={val==='?'}
            className="lv9-tag font-serif font-black" style={tagStyle(key,tags[key])}
            onClick={e=>{e.stopPropagation();onSelect(key);}}>
            <CoordinateValue symbol={key} value={val} />
          </button>;
        })}
      </div>
    </div>
  );
}
