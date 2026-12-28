import React, { useEffect, useRef, useState } from 'react';
import { audio } from '../core/AudioEngine.js';

// ==================== 第 4 關組件：黃金神殿（3D 立體滾輪＋聖印開鎖機關） ====================
const TempleDrumWheel = ({ label, options, value, formatOption = (v) => String(v), bannedVal = null, locked = false, disabled = false, solvedGlow = false, onStep }) => {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [lockedBump, setLockedBump] = useState(false);
  const dragStartYRef = useRef(null);
  const draggedRef = useRef(false);
  const dragId = useRef(null);
  const bumpTimerRef = useRef(null);
  const lastWheelAtRef = useRef(0);
  useEffect(() => () => clearTimeout(bumpTimerRef.current), []);
  const idx = options.indexOf(value);
  const prevOpt = options[(idx - 1 + options.length) % options.length];
  const nextOpt = options[(idx + 1) % options.length];

  const triggerLockedFeedback = () => {
    if (!locked) return;
    audio.sfxClick();
    clearTimeout(bumpTimerRef.current);
    setLockedBump(true);
    bumpTimerRef.current = setTimeout(() => setLockedBump(false), 240);
  };

  const handlePointerDown = (e) => {
    if (locked) {
      triggerLockedFeedback();
      return;
    }
    if (disabled || !e.isPrimary || e.button !== 0 || dragId.current !== null) return;
    dragId.current = e.pointerId;
    dragStartYRef.current = e.clientY;
    draggedRef.current = false;
    setIsDragging(true);
    // 在按鈕上起手仍讓按鈕收到 click，移動超過門檻後才視為轉動。
    try { (e.target.closest('button') || e.currentTarget).setPointerCapture(e.pointerId); } catch {}
  };

  const handlePointerMove = (e) => {
    if (disabled || e.pointerId !== dragId.current || dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    if (Math.abs(dy) >= 4) draggedRef.current = true;
    const steps = Math.trunc(dy / 18);
    if (steps) {
      onStep(-steps % options.length);
      dragStartYRef.current += steps * 18;
    }
    setDragOffset((dy - steps * 18) * 0.75);
  };

  const handlePointerUp = (e) => {
    if (e.pointerId !== dragId.current) return;
    if (e.type === 'pointerup') handlePointerMove(e);
    dragId.current = null;
    dragStartYRef.current = null;
    setIsDragging(false);
    setDragOffset(0);
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
  };

  const handleWheel = (e) => {
    if (locked) {
      triggerLockedFeedback();
      return;
    }
    if (disabled) return;
    e.preventDefault();
    const now = Date.now();
    if (now - lastWheelAtRef.current < 80) return;
    lastWheelAtRef.current = now;
    onStep(e.deltaY > 0 ? 1 : -1);
  };

  const renderSlotText = (opt, role) => {
    const isBanned = bannedVal === opt;
    const tiltStyle =
      role === 'prev'
        ? { transform: 'perspective(160px) rotateX(48deg) scaleY(0.82)' }
        : role === 'next'
        ? { transform: 'perspective(160px) rotateX(-48deg) scaleY(0.82)' }
        : { transform: 'perspective(160px) rotateX(0deg) scaleY(1)' };
    return (
      <span
        style={tiltStyle}
        className={`inline-flex items-center justify-center font-serif font-black tracking-wide transition-transform duration-100 ${
          role === 'curr'
            ? `text-xl drop-shadow-[0_1px_0_rgba(255,255,255,0.65)] ${isBanned ? 'text-rose-700 line-through decoration-2' : 'text-amber-950'}`
            : `text-base ${isBanned ? 'text-rose-600/55 line-through' : 'text-amber-950/55'}`
        }`}
      >
        {formatOption(opt)}
        {role === 'curr' && isBanned && <span className="ml-0.5 text-xs no-underline">🚫</span>}
      </span>
    );
  };

  return (
    <div data-drum=""
      className={`relative h-[108px] rounded-[16px] overflow-hidden flex flex-col select-none touch-none transition-all duration-300 ${
        solvedGlow
          ? 'border border-emerald-300 ring-2 ring-emerald-400/70 shadow-[0_0_16px_rgba(52,211,153,0.55)]'
          : locked
          ? 'border border-amber-700/90 shadow-[0_7px_14px_rgba(69,26,3,0.42),inset_0_1px_0_rgba(254,243,199,0.45)]'
          : 'border border-amber-300/90 shadow-[0_8px_16px_rgba(120,53,15,0.45),inset_0_1px_0_rgba(255,255,255,0.7)]'
      } ${lockedBump ? 'animate-shake' : ''}`}
      style={{
        background: locked
          ? 'linear-gradient(180deg, #451a03 0%, #7c3a0b 14%, #b4691e 30%, #e5c373 46%, #d9ae54 58%, #9a5212 80%, #3b1502 100%)'
          : 'linear-gradient(180deg, #451a03 0%, #92400e 12%, #d97706 24%, #fef3c7 38%, #fffbeb 46%, #fde68a 56%, #d97706 76%, #78350f 90%, #290f02 100%)'
      }}
    >
      {/* 擬真金屬圓柱滾筒區（無矩形銘牌外框，直接突出於軸心） */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        onWheel={handleWheel}
        className={`relative flex-1 shadow-[inset_0_14px_18px_rgba(0,0,0,0.62),inset_0_-14px_18px_rgba(0,0,0,0.62)] overflow-hidden touch-none ${
          locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {locked ? (
          <div className="relative z-10 h-full flex flex-col items-center justify-between py-2.5 px-2 pointer-events-none">
            {/* 固定式黃銅銘牌環：上下雙鉚釘＋細雕環線＋內凹鐫刻字樣 */}
            <div className="w-full flex items-center justify-between px-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-950/75 shadow-[0_1px_0_rgba(254,243,199,0.55)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-950/75 shadow-[0_1px_0_rgba(254,243,199,0.55)]" />
            </div>
            <div className="w-full py-1 border-y border-amber-950/40 bg-amber-950/10 flex items-center justify-center shadow-[inset_0_1px_2px_rgba(69,26,3,0.35),0_1px_0_rgba(254,243,199,0.45)]">
              <span
                className="font-serif font-black text-xl text-amber-950 tracking-wide"
                style={{ textShadow: '0 1px 0 rgba(254,243,199,0.72), 0 -1px 1px rgba(69,26,3,0.42)' }}
              >
                {formatOption(value)}
              </span>
            </div>
            <div className="w-full flex items-center justify-between px-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-950/75 shadow-[0_1px_0_rgba(254,243,199,0.55)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-950/75 shadow-[0_1px_0_rgba(254,243,199,0.55)]" />
            </div>
          </div>
        ) : (
          <>
            {/* 左右立體金屬軸環＋滾花齒紋（Knurling） */}
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-2.5 z-20 border-r border-amber-950/40"
              style={{ backgroundImage: 'repeating-linear-gradient(to bottom, rgba(69,26,3,0.7) 0px, rgba(69,26,3,0.7) 2px, rgba(254,243,199,0.6) 2px, rgba(254,243,199,0.6) 4px, transparent 4px, transparent 6px)' }}
            />
            <div
              className="pointer-events-none absolute inset-y-0 right-0 w-2.5 z-20 border-l border-amber-950/40"
              style={{ backgroundImage: 'repeating-linear-gradient(to bottom, rgba(69,26,3,0.7) 0px, rgba(69,26,3,0.7) 2px, rgba(254,243,199,0.6) 2px, rgba(254,243,199,0.6) 4px, transparent 4px, transparent 6px)' }}
            />

            {/* 隨手指滑動的滾筒本體（含金屬刻槽線） */}
            <div
              style={{ transform: `translateY(${dragOffset}px)` }}
              className={`relative z-10 h-full flex flex-col items-center justify-between px-3 ${isDragging ? '' : 'transition-transform duration-150 ease-out'}`}
            >
              <button
                type="button"
                onClick={e => { if ((!draggedRef.current || e.detail === 0) && !disabled) onStep(-1); }}
                className="w-full h-[34px] flex items-center justify-center cursor-pointer"
                aria-label={`上一個${label}`}
              >
                {renderSlotText(prevOpt, 'prev')}
              </button>

              <div className="w-full h-[1.5px] bg-gradient-to-r from-transparent via-amber-950/50 to-transparent shadow-[0_1px_0_rgba(255,255,255,0.6)]" />

              <div className="w-full h-[36px] flex items-center justify-center pointer-events-none">
                {renderSlotText(value, 'curr')}
              </div>

              <div className="w-full h-[1.5px] bg-gradient-to-r from-transparent via-amber-950/50 to-transparent shadow-[0_1px_0_rgba(255,255,255,0.6)]" />

              <button
                type="button"
                onClick={e => { if ((!draggedRef.current || e.detail === 0) && !disabled) onStep(1); }}
                className="w-full h-[34px] flex items-center justify-center cursor-pointer"
                aria-label={`下一個${label}`}
              >
                {renderSlotText(nextOpt, 'next')}
              </button>
            </div>

            {/* 中央金框觀景線 */}
            <div className="pointer-events-none absolute inset-x-2.5 top-1/2 -translate-y-1/2 h-[38px] rounded-md border-y-2 border-amber-800/75 bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_2px_5px_rgba(69,26,3,0.3)] z-10" />
          </>
        )}

        {/* 圓柱上下弧面深槽陰影 */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-black/60 to-transparent z-20" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/60 to-transparent z-20" />
      </div>
    </div>
  );
};

export { TempleDrumWheel };
