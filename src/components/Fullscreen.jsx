import React, { useEffect, useRef, useState } from 'react';
import { audio } from '../core/AudioEngine.js';

const FullscreenToggleCard = () => {
  const [isFs, setIsFs] = useState(() => Boolean(document.fullscreenElement || document.webkitFullscreenElement));
  const isStandalone = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone);
  const supportsFs = typeof document !== 'undefined' && Boolean(document.documentElement?.requestFullscreen || document.documentElement?.webkitRequestFullscreen);

  useEffect(() => {
    const onFsChange = () => setIsFs(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const toggleFs = () => {
    audio.sfxClick();
    if (isFs) {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    } else {
      const el = document.documentElement;
      (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
    }
  };

  if (isStandalone) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-2.5 text-center text-[11px] font-black text-emerald-800">
        📱 已於獨立全螢幕視窗執行中
      </div>
    );
  }
  if (supportsFs) {
    return (
      <button
        onClick={toggleFs}
        className={`w-full py-2.5 rounded-2xl border-2 font-black text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
          isFs
            ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
            : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900'
        }`}
      >
        <span>{isFs ? '🗗 退出全螢幕' : '⛶ 切換全螢幕顯示'}</span>
      </button>
    );
  }
  return (
    <div className="bg-sky-50 border border-sky-200 rounded-2xl p-2.5 text-[11px] font-bold text-sky-900 leading-snug text-center">
      📱 iPhone 全螢幕：點 Safari 下方「分享 ⎙ → 加入主畫面」即可全螢幕遊玩
    </div>
  );
};

const FullscreenCornerButton = () => {
  const [isFs, setIsFs] = useState(() => Boolean(document.fullscreenElement || document.webkitFullscreenElement));
  const [showIosTip, setShowIosTip] = useState(false);
  const tipTimerRef = useRef(null);
  const isStandalone = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone);
  const supportsFs = typeof document !== 'undefined' && Boolean(document.documentElement?.requestFullscreen || document.documentElement?.webkitRequestFullscreen);

  useEffect(() => {
    const onFsChange = () => setIsFs(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      if (tipTimerRef.current) clearTimeout(tipTimerRef.current);
    };
  }, []);

  if (isStandalone) return null;

  const handleTap = () => {
    audio.init();
    audio.sfxClick();
    if (supportsFs) {
      if (isFs) {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      } else {
        const el = document.documentElement;
        (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
      }
    } else {
      setShowIosTip(true);
      if (tipTimerRef.current) clearTimeout(tipTimerRef.current);
      tipTimerRef.current = setTimeout(() => setShowIosTip(false), 3600);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={handleTap}
        className={`w-8 h-8 rounded-full border text-xs flex items-center justify-center backdrop-blur-sm active:scale-90 transition-all ${
          isFs
            ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
            : 'bg-white/10 hover:bg-white/20 border-white/15 text-sky-100'
        }`}
        title={isFs ? '退出全螢幕' : '切換全螢幕顯示'}
        aria-label={isFs ? '退出全螢幕' : '切換全螢幕顯示'}
      >
        {isFs ? '🗗' : '⛶'}
      </button>
      {showIosTip && (
        <div
          onClick={() => setShowIosTip(false)}
          className="absolute top-10 right-0 w-56 bg-[#fffdf7]/95 backdrop-blur-md border-2 border-amber-400/90 text-slate-800 rounded-2xl px-3 py-2 shadow-[0_14px_34px_rgba(15,23,42,0.55)] text-[11.5px] font-bold leading-snug text-left z-30 animate-fade-in cursor-pointer"
        >
          <div className="absolute -top-[6px] right-2.5 w-2.5 h-2.5 rotate-45 bg-[#fffdf7] border-l-2 border-t-2 border-amber-400/90" />
          📱 iPhone 請點 Safari 下方「<span className="text-amber-700 font-black">分享 ⎙ → 加入主畫面</span>」，即可全螢幕遊玩！
        </div>
      )}
    </div>
  );
};

export { FullscreenCornerButton, FullscreenToggleCard };
