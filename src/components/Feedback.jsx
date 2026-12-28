import React from 'react';
import { SqrtText } from './MathText.jsx';

// ==================== 共用 SVG 圖示元件 ====================
const StarBadge = ({ filled, className = "w-6 h-6" }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={filled ? "#fbbf24" : "#334155"} stroke={filled ? "#b45309" : "#1e293b"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`${className} transition-all duration-300 ${filled ? 'drop-shadow-[0_0_8px_rgba(251,191,36,0.9)] scale-110' : 'opacity-40'}`}>
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
  </svg>
);

// ==================== 即時教學糾錯與答對印證提示浮層（不推擠畫布高度） ====================
const HintBanner = ({ tip }) => {
  if (!tip) return null;
  const isSuccess = tip.tone === 'success';
  return (
    <div
      key={tip.id}
      role="status" data-hint={isSuccess ? "success" : "hint"}
      className={`absolute bottom-2 left-2 right-2 z-20 backdrop-blur-sm border-2 rounded-xl px-3 py-1.5 text-xs font-black flex items-center justify-between gap-2 shadow-md animate-jelly pointer-events-none ${
        isSuccess
          ? 'bg-emerald-50/95 border-emerald-400 text-emerald-950'
          : 'bg-amber-50/95 border-amber-400 text-amber-950'
      }`}
    >
      <div className="flex items-start gap-1.5 min-w-0">
        <span className="shrink-0 mt-[1px]">{isSuccess ? '✓' : '💡'}</span>
        <span className="leading-snug break-words">{tip.node || <SqrtText text={tip.text} />}</span>
      </div>
      {isSuccess && tip.canSkip && (
        <span className="text-[10px] font-bold text-emerald-700/80 shrink-0 whitespace-nowrap self-center">{tip.skipLabel || '輕點繼續 ▸'}</span>
      )}
    </div>
  );
};

// ==================== 統一 24px 頂部階段說明細條（呼應 HUD 綠/藍/金三階段） ====================
const StagePhaseStrip = ({ phase = 0, labels = [] }) => {
  const safePhase = Math.min(Math.max(0, phase), Math.max(0, labels.length - 1));
  const dotCls = safePhase === 0 ? 'bg-emerald-400' : safePhase === 1 ? 'bg-sky-400' : 'bg-amber-400';
  return (
    <div className="bg-slate-900/90 border-b border-white/10 h-6 px-3.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-200 shrink-0">
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotCls}`} />
      <span className="truncate">{labels[safePhase] || ''}</span>
    </div>
  );
};

// ==================== 答對完成 ✓ 徽章 & 共用挑戰結算統計卡 ====================
const SuccessBadge = ({ show }) => {
  if (!show) return null;
  return (
    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-400 text-emerald-950 font-black text-sm shadow-md border-2 border-white animate-jelly shrink-0">
      ✓
    </span>
  );
};

export { HintBanner, StagePhaseStrip, StarBadge, SuccessBadge };
