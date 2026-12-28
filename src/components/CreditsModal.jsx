import React, { useLayoutEffect, useRef } from 'react';
import { audio } from '../core/AudioEngine.js';
import { APP_VERSION, THANKS_CENTER, DESIGN_TEAM } from '../core/config.js';

// ==================== 關於與致謝彈窗（標題頁、設定選單、通關證書皆可常駐查閱） ====================
const CreditsModal = ({ open, onClose }) => {
  const dialogRef = useRef(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => dialog.close?.();
  }, [open]);
  if (!open) return null;
  return (
    <dialog ref={dialogRef} aria-labelledby="credits-title" onCancel={onClose}
      className="credits-cover fixed inset-0 z-[75] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3.5 animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="credits-sheet relative w-full max-w-[412px] rounded-3xl overflow-y-auto bg-gradient-to-b from-[#111936] via-[#0b1228] to-[#060a18] border-2 border-amber-300/70 shadow-[0_24px_64px_rgba(0,0,0,0.85),0_0_32px_rgba(251,191,36,0.2)] text-amber-50 animate-jelly"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-400" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <div className="text-[10px] font-black tracking-[0.28em] text-amber-300/90 uppercase">
                CREDITS &amp; TRIBUTE
              </div>
              <h3 id="credits-title" className="font-serif text-lg font-black tracking-[0.14em] text-white mt-0.5">
                尋弦紀 · 關於與致謝
              </h3>
            </div>
            <button
              type="button"
              onClick={() => { audio.sfxClick(); onClose(); }}
              className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 text-amber-100 text-xs font-black flex items-center justify-center active:scale-90 transition-all cursor-pointer"
              aria-label="關閉關於與致謝"
            >
              ✕
            </button>
          </div>

          <div className="space-y-3 text-left">
            <div className="rounded-2xl bg-white/[0.04] border border-amber-300/20 px-3.5 py-2.5">
              <div className="text-[10px] font-black tracking-[0.18em] text-amber-300/90 uppercase">製作與教學設計</div>
              <div className="text-sm font-bold text-white mt-0.5">侯杰材 ／ 國立陽明交大附中</div>
              <div className="text-sm font-bold text-white mt-1">{DESIGN_TEAM}</div>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-amber-300/20 px-3.5 py-2.5">
              <div className="text-[10px] font-black tracking-[0.18em] text-sky-300/90 uppercase">數學史與靈感致敬</div>
              <div className="text-xs sm:text-[13px] font-bold text-slate-100 mt-0.5 leading-relaxed">
                喜帕恰斯、畢達哥拉斯、托勒密、阿耶波多、歐拉等跨時空探索者
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-amber-300/20 px-3.5 py-2.5">
              <div className="text-[10px] font-black tracking-[0.18em] text-purple-300/90 uppercase">幾何美學啟發</div>
              <div className="text-xs sm:text-[13px] font-bold text-slate-100 mt-0.5">
                紀念碑谷 ／ 薩爾達傳說
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-amber-300/20 px-3.5 py-2.5">
              <div className="text-[10px] font-black tracking-[0.18em] text-cyan-300/90 uppercase">製作工具</div>
              <div className="text-xs sm:text-[13px] font-bold text-slate-100 mt-0.5">
                VS Code ／ Antigravity ／ Gemini
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.04] border border-amber-300/20 px-3.5 py-2.5">
              <div className="text-[10px] font-black tracking-[0.18em] text-emerald-300/90 uppercase">特別感謝</div>
              <div className="text-xs sm:text-[13px] font-bold text-slate-100 mt-0.5">
                <div className="credits-team">{THANKS_CENTER}</div>
                <div className="mt-1">完成這趟幾何旅程的你</div>
              </div>
            </div>
          </div>

          {/* 結尾彩蛋引句 */}
          <div className="mt-4 pt-3.5 border-t border-amber-300/20 text-center">
            <div className="font-serif italic text-sm sm:text-[15px] font-bold text-amber-200 tracking-wide">
              &ldquo;Thanks for playing my game.&rdquo;
            </div>
            <div className="text-[10.5px] font-bold text-slate-300/80 mt-1 tracking-wider">
              ——《Ready Player One, 2018》James Halliday
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-bold tracking-wider text-slate-400">
              {APP_VERSION}
            </span>
            <button
              type="button"
              onClick={() => { audio.sfxClick(); onClose(); }}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 text-amber-950 font-black text-xs shadow-md active:scale-95 transition-all cursor-pointer"
            >
              關閉
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};

export { CreditsModal };
