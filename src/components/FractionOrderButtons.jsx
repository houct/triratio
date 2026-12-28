import React from 'react';

const FractionOrderButtons = ({ onStartWithOrder }) => (
  <div className="w-full space-y-1.5">
    <div className="text-[11px] font-black text-slate-400 tracking-wider text-center">選擇順序直接開局</div>
    <div className="grid grid-cols-2 gap-2.5">
      <button
        onClick={() => onStartWithOrder('num')}
        className="py-3.5 px-3 btn-3d-blue text-white font-black rounded-2xl shadow-xl active:scale-95 flex flex-col items-center justify-center gap-2"
      >
        <div className="flex flex-col items-center">
          <div className="w-12 h-5 rounded-md bg-amber-300 border-2 border-white text-indigo-950 text-[10px] font-black flex items-center justify-center shadow-sm">① 分子</div>
          <div className="w-14 h-0.5 bg-white/80 my-1"></div>
          <div className="w-12 h-5 rounded-md border-2 border-dashed border-white/60 bg-white/10 text-white/80 text-[10px] font-bold flex items-center justify-center">② 分母</div>
        </div>
        <span className="text-sm tracking-wide">🚀 先選分子</span>
      </button>

      <button
        onClick={() => onStartWithOrder('den')}
        className="py-3.5 px-3 btn-3d-purple text-white font-black rounded-2xl shadow-xl active:scale-95 flex flex-col items-center justify-center gap-2"
      >
        <div className="flex flex-col items-center">
          <div className="w-12 h-5 rounded-md border-2 border-dashed border-white/60 bg-white/10 text-white/80 text-[10px] font-bold flex items-center justify-center">② 分子</div>
          <div className="w-14 h-0.5 bg-white/80 my-1"></div>
          <div className="w-12 h-5 rounded-md bg-amber-300 border-2 border-white text-indigo-950 text-[10px] font-black flex items-center justify-center shadow-sm">① 分母</div>
        </div>
        <span className="text-sm tracking-wide">🚀 先選分母</span>
      </button>
    </div>
  </div>
);

export { FractionOrderButtons };
