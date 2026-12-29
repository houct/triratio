import React, { useEffect, useRef, useState } from 'react';
import { SqrtText } from '../../components/MathText.jsx';
import { audio } from '../../core/AudioEngine.js';
import { LV14_SPECIAL_DEGS, LV14_THROTTLE_STEPS, lv14FormatSignedMag } from './Level14Questions.js';

// ===== 緊湊純淨 3D 數值轉輪（移除 ▲▼ 雜訊，純三排數字＋跟手拖曳＋80ms 滾輪節流＋點中央快選泡泡） =====
const Lv14MiniDrumWheel = ({ label, items, index, sign = null, onChange, color = 'cyan', disabled = false }) => {
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const dragRef = useRef({ active: false, startY: 0, moved: false });
  const lastWheelRef = useRef(0);
  const wrapBoxRef = useRef(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDocDown = (e) => {
      if (wrapBoxRef.current && !wrapBoxRef.current.contains(e.target)) setPickerOpen(false);
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, [pickerOpen]);

  useEffect(() => { if (disabled) setPickerOpen(false); }, [disabled]);

  const n = items.length;
  const wrap = (i) => ((i % n) + n) % n;
  const step = (delta) => {
    if (disabled) return;
    const next = wrap(index + delta);
    if (next !== index) {
      audio.sfxThrottleStep(next);
      onChange(next);
    }
  };

  const onPointerDown = (e) => {
    if (disabled || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { active: true, startY: e.clientY, moved: false };
    setIsDragging(true);
  };
  const onPointerMove = (e) => {
    if (!e.isPrimary) return;
    if (!dragRef.current.active || disabled) return;
    e.stopPropagation();
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dy) >= 5) dragRef.current.moved = true;
    const steps = Math.trunc(dy / 18);
    if (steps) {
      step(-steps);
      dragRef.current.startY += steps * 18;
    }
    setDragOffset((dy - steps * 18) * 0.7);
  };
  const onPointerUp = (e) => {
    if (!e.isPrimary) return;
    if (!dragRef.current.active) return;
    e.stopPropagation();
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    setIsDragging(false);
    setDragOffset(0);
    if (e.type === 'pointerup' && !wasMoved && !disabled) {
      audio.sfxClick();
      setPickerOpen(o => !o);
    }
  };

  const handleWheel = (e) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    const now = Date.now();
    if (now - lastWheelRef.current < 80) return;
    lastWheelRef.current = now;
    step(e.deltaY > 0 ? 1 : -1);
  };

  const isCyan = color === 'cyan';
  const prevVal = lv14FormatSignedMag(items[wrap(index - 1)], sign);
  const curVal = lv14FormatSignedMag(items[wrap(index)], sign);
  const nextVal = lv14FormatSignedMag(items[wrap(index + 1)], sign);

  return (
    <div ref={wrapBoxRef} className="relative flex flex-col items-center gap-0.5 flex-1 min-w-[68px]">
      <span className={`text-[9px] font-black tracking-wider ${isCyan ? 'text-cyan-300' : 'text-amber-300'}`}>
        {label}
      </span>

      {pickerOpen && !disabled && (
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute bottom-[88px] left-1/2 -translate-x-1/2 z-40 w-[208px] p-1.5 rounded-2xl bg-slate-900/95 border-2 ${isCyan ? 'border-cyan-400/85 shadow-[0_8px_24px_rgba(34,211,238,0.35)]' : 'border-amber-400/85 shadow-[0_8px_24px_rgba(251,191,36,0.35)]'} backdrop-blur-sm`}
        >
          <div className="grid grid-cols-4 gap-1">
            {items.map((mag, i) => {
              const formatted = lv14FormatSignedMag(mag, sign);
              const active = i === index;
              return (
                <button
                  key={mag}
                  aria-label={'設定距離 ' + mag}
                  type="button"
                  onClick={() => { audio.sfxThrottleStep(i); onChange(i); setPickerOpen(false); }}
                  className={`h-[32px] px-0.5 rounded-lg font-serif font-black text-[11.5px] whitespace-nowrap flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                    active
                      ? isCyan ? 'bg-cyan-400 text-slate-950 shadow' : 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <SqrtText text={formatted} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        onWheel={handleWheel}
        data-value-drum="" className={`relative w-full h-[84px] rounded-xl bg-gradient-to-b from-slate-950 via-slate-800 to-slate-950 border-2 ${isCyan ? 'border-cyan-500/50' : 'border-amber-500/50'} shadow-[inset_0_10px_14px_rgba(0,0,0,0.85),inset_0_-10px_14px_rgba(0,0,0,0.85)] flex flex-col items-center justify-between overflow-hidden select-none ${disabled ? 'opacity-50' : ''}`}
      >
        {/* 純淨上格（滑鼠 hover 亮底色，點一下 -1） */}
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => { e.stopPropagation(); setPickerOpen(false); step(-1); }}
          className="w-full h-[24px] flex items-center justify-center text-[10.5px] font-serif font-bold text-slate-400/80 hover:text-white hover:bg-white/10 active:bg-white/15 transition-colors cursor-pointer leading-none z-10"
          title="點擊向上微調"
        >
          <SqrtText text={prevVal} />
        </button>

        <div className="w-[82%] h-[1px] bg-gradient-to-r from-transparent via-slate-500/45 to-transparent pointer-events-none" />

        {/* 中央金屬高光選中窗（上下拖曳或點擊開快選） */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp} onLostPointerCapture={onPointerUp}
          style={{ transform: `translateY(${dragOffset}px)` }}
          className={`w-[92%] h-[32px] rounded-md border flex items-center justify-center font-serif font-black text-[13px] shadow-inner touch-none cursor-grab active:cursor-grabbing ${isDragging ? '' : 'transition-transform duration-150 ease-out'} ${
            isCyan
              ? 'bg-cyan-400/20 border-cyan-300/85 text-cyan-100 shadow-[0_0_8px_rgba(34,211,238,0.35)]'
              : 'bg-amber-400/20 border-amber-300/85 text-amber-100 shadow-[0_0_8px_rgba(251,191,36,0.35)]'
          }`}
          title="上下拖曳、滾輪或點擊快選"
        >
          <SqrtText text={curVal} />
        </div>

        <div className="w-[82%] h-[1px] bg-gradient-to-r from-transparent via-slate-500/45 to-transparent pointer-events-none" />

        {/* 純淨下格（滑鼠 hover 亮底色，點一下 +1） */}
        <button
          type="button"
          disabled={disabled}
          onClick={(e) => { e.stopPropagation(); setPickerOpen(false); step(1); }}
          className="w-full h-[24px] flex items-center justify-center text-[10.5px] font-serif font-bold text-slate-400/80 hover:text-white hover:bg-white/10 active:bg-white/15 transition-colors cursor-pointer leading-none z-10"
          title="點擊向下微調"
        >
          <SqrtText text={nextVal} />
        </button>
      </div>
    </div>
  );
};

// ===== 側面滾花拇指旋鈕（控制方向角 θ，上下滑動齒紋捲動＋LED 讀數屏點擊快選，零方位洩密） =====
const Lv14SideThumbwheel = ({ deg, onChange, disabled = false }) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const dragRef = useRef({ active: false, startY: 0 });
  const lastWheelRef = useRef(0);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDocDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setPickerOpen(false);
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, [pickerOpen]);

  useEffect(() => { if (disabled) setPickerOpen(false); }, [disabled]);

  const stepDeg = (delta) => {
    if (disabled) return;
    const next = (deg + delta + 360) % 360;
    audio.sfxThrottleStep(Math.floor(next / 30));
    onChange(next);
  };

  const onPointerDown = (e) => {
    if (disabled || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { active: true, startY: e.clientY };
  };
  const onPointerMove = (e) => {
    if (!e.isPrimary) return;
    if (!dragRef.current.active || disabled) return;
    e.stopPropagation();
    const dy = dragRef.current.startY - e.clientY; // 往上滑角度增加
    if (Math.abs(dy) >= 14) {
      const steps = Math.trunc(dy / 14);
      stepDeg(steps * 15);
      dragRef.current.startY -= steps * 14;
    }
  };
  const onPointerUp = (e) => {
    if (!e.isPrimary) return;
    if (!dragRef.current.active) return;
    e.stopPropagation();
    dragRef.current.active = false;
  };

  const onWheel = (e) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    const now = Date.now();
    if (now - lastWheelRef.current < 75) return;
    lastWheelRef.current = now;
    stepDeg(e.deltaY < 0 ? 15 : -15);
  };

  // 齒紋隨角度真實捲動
  const ribOffset = (deg / 15) * 7;

  return (
    <div ref={boxRef} className="relative flex-1 bg-slate-800/80 border border-slate-700/90 rounded-xl px-2 py-1.5 flex items-center justify-between gap-2 shadow-inner">
      {/* 點擊 LED 讀數屏彈出 16 特殊角快選泡泡 */}
      {pickerOpen && !disabled && (
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-[98px] left-0 z-40 w-[212px] p-1.5 rounded-2xl bg-slate-900/95 border-2 border-cyan-400/85 shadow-[0_10px_28px_rgba(34,211,238,0.38)] backdrop-blur-sm"
        >
          <div className="text-[9px] font-black text-cyan-300 text-center mb-1">快選方向角 θ</div>
          <div className="grid grid-cols-4 gap-1">
            {LV14_SPECIAL_DEGS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => { audio.sfxThrottleStep(Math.floor(d / 30)); onChange(d); setPickerOpen(false); }}
                className={`h-[26px] rounded-md font-mono font-black text-[11px] transition-all active:scale-95 cursor-pointer ${
                  deg === d
                    ? 'bg-cyan-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                }`}
              >
                {d}°
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 左側：LED 角度讀數屏（可點開快選） ＋ ±15° 微調 */}
      <div className="flex-1 flex flex-col justify-between gap-1.5 min-w-0">
        <button
          type="button"
          disabled={disabled}
          onClick={() => { audio.sfxClick(); setPickerOpen(o => !o); }}
          className="w-full rounded-lg bg-slate-950 border border-cyan-500/50 px-2 py-1 flex flex-col items-center justify-center shadow-inner hover:border-cyan-300 transition-colors cursor-pointer"
          title="點擊快選特殊角"
        >
          <span className="text-[8px] font-bold text-cyan-300/80 tracking-wider leading-none">方向角 θ ▾</span>
          <span className="font-mono font-black text-lg text-amber-300 leading-tight mt-0.5">{deg}°</span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => stepDeg(-15)}
            data-angle-shift="" className="flex-1 h-[24px] rounded-md bg-slate-900 border border-slate-700 text-cyan-200 font-mono font-black text-[11px] hover:bg-slate-700 active:scale-95 cursor-pointer"
          >
            −15°
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => stepDeg(15)}
            data-angle-shift="" className="flex-1 h-[24px] rounded-md bg-slate-900 border border-slate-700 text-cyan-200 font-mono font-black text-[11px] hover:bg-slate-700 active:scale-95 cursor-pointer"
          >
            +15°
          </button>
        </div>
      </div>

      {/* 右側：擬真側面滾花拇指旋鈕（上下滑動齒紋滾動） */}
      <div className="flex flex-col items-center gap-0.5 shrink-0">
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp} onLostPointerCapture={onPointerUp}
          onWheel={onWheel}
          className={`relative w-[34px] h-[80px] rounded-xl bg-slate-950 p-[3px] border-2 border-slate-600 shadow-[inset_0_3px_8px_rgba(0,0,0,0.9)] touch-none cursor-ns-resize ${disabled ? 'opacity-50' : ''}`}
          title="上下滑動或滾輪調整 θ"
        >
          <div
            className="w-full h-full rounded-lg border border-slate-500/70 shadow-[inset_0_12px_14px_rgba(0,0,0,0.75),inset_0_-12px_14px_rgba(0,0,0,0.75)]"
            style={{
              backgroundColor: '#334155',
              backgroundImage: 'repeating-linear-gradient(to bottom, rgba(248,250,252,0.42) 0px, rgba(248,250,252,0.42) 2px, rgba(15,23,42,0.85) 2px, rgba(15,23,42,0.85) 7px)',
              backgroundPositionY: `${ribOffset}px`
            }}
          />
          {/* 中央橘金刻度定位線 */}
          <div className="absolute left-0.5 right-0.5 top-1/2 -translate-y-1/2 h-[2px] bg-amber-400/90 shadow-[0_0_6px_rgba(251,191,36,0.9)] pointer-events-none" />
        </div>
      </div>
    </div>
  );
};

// ===== 7 檔直立發光油門加速推桿（r ∈ {1,2,3,4,5,6,8}，支援上下拖曳、滾輪與點擊快選） =====
const Lv14ThrottleLever = ({ rVal, onChange, disabled = false }) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const trackRef = useRef(null);
  const boxRef = useRef(null);
  const draggingRef = useRef(false);
  const lastWheelRef = useRef(0);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDocDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setPickerOpen(false);
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, [pickerOpen]);

  useEffect(() => { if (disabled) setPickerOpen(false); }, [disabled]);

  const idx = Math.max(0, LV14_THROTTLE_STEPS.indexOf(rVal));
  const n = LV14_THROTTLE_STEPS.length;

  const setByIdx = (nextIdx) => {
    const clamped = Math.max(0, Math.min(n - 1, nextIdx));
    const nextR = LV14_THROTTLE_STEPS[clamped];
    if (nextR !== rVal) {
      audio.sfxThrottleStep(clamped * 1.4);
      onChange(nextR);
    }
  };

  const updateFromClientY = (clientY) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const targetIdx = Math.round(ratio * (n - 1));
    setByIdx(targetIdx);
  };

  const onPointerDown = (e) => {
    if (disabled || !e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    draggingRef.current = true;
    updateFromClientY(e.clientY);
  };
  const onPointerMove = (e) => {
    if (!e.isPrimary) return;
    if (!draggingRef.current || disabled) return;
    e.stopPropagation();
    updateFromClientY(e.clientY);
  };
  const onPointerUp = (e) => {
    if (!e.isPrimary) return;
    if (!draggingRef.current) return;
    e.stopPropagation();
    draggingRef.current = false;
  };
  const onWheel = (e) => {
    if (disabled) return;
    e.preventDefault();
    e.stopPropagation();
    const now = Date.now();
    if (now - lastWheelRef.current < 80) return;
    lastWheelRef.current = now;
    setByIdx(idx + (e.deltaY < 0 ? 1 : -1));
  };

  const ratioPct = (idx / (n - 1)) * 100;
  const barColors = [
    'bg-emerald-400', 'bg-teal-400', 'bg-cyan-400', 'bg-sky-400',
    'bg-amber-400', 'bg-orange-400', 'bg-rose-500'
  ];

  return (
    <div ref={boxRef} className="relative w-[96px] shrink-0 bg-slate-800/80 border border-slate-700/90 rounded-xl px-2 py-1.5 flex items-center justify-between gap-1.5 shadow-inner">
      {pickerOpen && !disabled && (
        <div
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-[98px] left-1/2 -translate-x-1/2 z-40 w-[142px] p-1.5 rounded-2xl bg-slate-900/95 border-2 border-amber-400/85 shadow-[0_10px_28px_rgba(251,191,36,0.35)] backdrop-blur-sm"
        >
          <div className="text-[9px] font-black text-amber-300 text-center mb-1">快選射程 r</div>
          <div className="grid grid-cols-4 gap-1">
            {LV14_THROTTLE_STEPS.map((val, i) => (
              <button
                key={val}
                type="button"
                onClick={() => { audio.sfxThrottleStep(i * 1.4); onChange(val); setPickerOpen(false); }}
                className={`h-[26px] rounded-md font-mono font-black text-xs transition-all active:scale-95 cursor-pointer ${
                  rVal === val
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700'
                }`}
              >
                {val}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 左側：r 數位讀數 ＋ 7 格蓄力光條 */}
      <div className="flex flex-col items-center justify-between h-[80px] gap-1">
        <button
          type="button"
          disabled={disabled}
          onClick={() => { audio.sfxClick(); setPickerOpen(o => !o); }}
          className="w-[44px] py-0.5 rounded-md bg-slate-950 border border-amber-400/50 text-center hover:border-amber-300 cursor-pointer"
          title="點擊快選射程"
        >
          <div className="text-[7.5px] font-bold text-amber-300/85 leading-none">油門▾</div>
          <div className="font-mono font-black text-xs text-amber-200 leading-tight">r={rVal}</div>
        </button>
        <div className="w-[38px] flex-1 flex flex-col-reverse justify-between gap-[2px] py-0.5">
          {LV14_THROTTLE_STEPS.map((val, i) => (
            <div
              key={val}
              className={`w-full flex-1 rounded-[2px] transition-all ${
                i <= idx ? `${barColors[i]} shadow-[0_0_5px_rgba(251,191,36,0.55)]` : 'bg-slate-950 border border-slate-800'
              }`}
            />
          ))}
        </div>
      </div>

      {/* 右側：可上下推拉之節流閥實體推桿 */}
      <div
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp} onLostPointerCapture={onPointerUp}
        onWheel={onWheel}
        className={`relative w-[34px] h-[80px] rounded-xl bg-slate-950 border-2 border-slate-600 shadow-inner flex items-center justify-center touch-none cursor-ns-resize ${disabled ? 'opacity-50' : ''}`}
        title="上下推拉油門推桿調整射程 r"
      >
        {/* 中央凹槽軌道 */}
        <div className="w-[6px] h-[64px] rounded-full bg-slate-800 border border-slate-700 shadow-inner" />
        {/* 立體油門推桿把手 */}
        <div
          className="absolute left-[2px] right-[2px] h-[18px] rounded-md bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 border border-amber-100 shadow-[0_2px_8px_rgba(0,0,0,0.85)] flex items-center justify-center pointer-events-none transition-all duration-75"
          style={{ bottom: `calc(${ratioPct * 0.72}% + 3px)` }}
        >
          <div className="w-[16px] h-[2px] rounded-full bg-amber-950/70" />
        </div>
      </div>
    </div>
  );
};

export { Lv14MiniDrumWheel, Lv14SideThumbwheel, Lv14ThrottleLever };
