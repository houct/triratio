import React from 'react';
import { angleLabel, explainMiss, turnLabel } from './Level08Questions.js';

export const waveTitles = [
  '正角與整圈', '非特殊角', '負角轉正角', '坐標軸上的同界角', '正向多圈角', '負向多圈角'
];

const cues = [
  '找出與基準角相差整圈的 3 顆星。',
  '加減 360°，看看哪些星的終邊重合。',
  '先加 360°，找出最小正同界角。',
  '辨認正、負半軸，留意終邊的方向。',
  '先減去兩圈。同一象限也可能不同界。',
  '先加上兩圈，再找出終邊重合的星。'
];

// 將三段差值放在畫板外，讓連線時的星點位置和觸控範圍保持固定。
export function LinkSummary({ number, base, angles }) {
  return (
    <div className="lv8-summary" aria-live="polite">
      {!angles.length ? <span className="text-sky-100">{cues[number-1]}</span> :
        [0,1,2].map(i => {
          const angle = angles[i];
          return angle === undefined ? <span key={i} aria-hidden="true" className="lv8-slot">✧</span> :
            <span key={i} className="lv8-hit" data-linked-angle={angle}>
              <b>{angle}°</b>
              <span>{turnLabel(angle-base)}</span>
              <small>{angleLabel(angle)}</small>
            </span>;
        })}
    </div>
  );
}

function Ray({ angle, wrong }) {
  const rad = angle * Math.PI / 180;
  const x = 90 + 69 * Math.cos(rad);
  const y = 90 - 69 * Math.sin(rad);
  const color = wrong ? '#fda4af' : '#fcd34d';
  return (
    <g>
      <line x1="90" y1="90" x2={x} y2={y} stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={wrong ? '6 5' : undefined} />
      <circle cx={x} cy={y} r="4.5" fill={color} />
    </g>
  );
}

// 兩條終邊有時只差 10°，把角度移到分色圖例以免文字重疊。
export function MissDiagram({ base, angle, onDismiss }) {
  return (
    <button type="button" className="lv8-miss absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm"
      // 觸控放開時瀏覽器可能把合成的 click 送到新浮層。只接受新的按下或鍵盤啟動。
      onPointerDown={e => { if (e.isPrimary && e.button === 0) onDismiss(); }}
      onClick={e => { if (e.detail === 0) onDismiss(); }}>
      <span className="lv8-compare bg-slate-950 border-2 border-rose-400/80 rounded-3xl shadow-2xl animate-jelly">
        <svg viewBox="0 0 180 180" aria-hidden="true">
          <circle cx="90" cy="90" r="69" fill="#162145" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="3 4" />
          <path d="M7 90 H168 l-5 -4 m5 4 l-5 4 M90 173 V12 l-4 5 m4 -5 l4 5" stroke="#94a3b8" strokeWidth="1.5" fill="none" />
          <g fill="#cbd5e1" fontSize="12"><text x="168" y="81">x</text><text x="100" y="14">y</text></g>
          <Ray angle={base} />
          <Ray angle={angle} wrong />
          <circle cx="90" cy="90" r="3" fill="white" />
        </svg>
        <span className="flex flex-col items-center gap-2 font-bold text-xs text-slate-100">
          <strong className="text-rose-300 text-base">終邊沒有重合</strong>
          <span className="flex gap-3 font-black">
            <span className="text-amber-300">━ 基準 {base}°</span>
            <span className="text-rose-300">┄ 所選 {angle}°</span>
          </span>
          <span className="text-amber-100 leading-relaxed">{explainMiss(base,angle)}</span>
          <span>相差 {Math.abs(base-angle)}°，不是 360° 的整數倍。</span>
          <span className="rounded-full px-4 py-1 text-emerald-200 bg-emerald-400/15">輕點繼續連線 ▸</span>
        </span>
      </span>
    </button>
  );
}
