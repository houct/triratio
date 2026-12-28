import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { audio } from '../core/AudioEngine.js';
import { GameModeContext } from '../core/GameContext.js';
import { StarBadge } from './Feedback.jsx';

// ==================== 共用遊戲頂部 HUD（支援新版餘命制與舊版計時制） ====================
const GameHUD = ({
  score, combo, timeLeft, maxTime, starsThreshold, isDojo = false, extraRight = null, timeStatusLabel = null, onManualEnd = null,
  lives, maxLives = 4, healStreak = 0, healTarget = 4, progress = 0, unitLabel = '題', onOpenGuide = null
}) => {
  const { isRelaxMode, hasSeenHudLifeGuide, markHudLifeGuideSeen } = React.useContext(GameModeContext);
  const relaxActive = isRelaxMode && !isDojo;
  const isLivesMode = lives !== undefined;
  const [scorePop, setScorePop] = useState(null);
  const [timePop, setTimePop] = useState(null);
  const [barFlash, setBarFlash] = useState(false);
  const [comboBurstId, setComboBurstId] = useState(0);
  const [lifeDeltaAnim, setLifeDeltaAnim] = useState(''); // 'lose' | 'heal' | ''
  const [showHudLifeTip, setShowHudLifeTip] = useState(false);
  const [hudLifeRect, setHudLifeRect] = useState(null);
  const lifeGroupRef = useRef(null);
  const prevScoreRef = useRef(score);
  const prevTimeRef = useRef(timeLeft);
  const prevComboRef = useRef(combo);
  const prevLivesRef = useRef(lives);

  useEffect(() => {
    if (!isLivesMode) return;
    if (prevLivesRef.current !== undefined && lives !== prevLivesRef.current) {
      const anim = lives < prevLivesRef.current ? 'lose' : 'heal';
      setLifeDeltaAnim(anim);
      const t = setTimeout(() => setLifeDeltaAnim(''), anim === 'heal' ? 750 : 450);
      let tipTimer = null;
      if (anim === 'lose' && !relaxActive && !hasSeenHudLifeGuide) {
        tipTimer = setTimeout(() => {
          setShowHudLifeTip(true);
          if (markHudLifeGuideSeen) markHudLifeGuideSeen();
        }, 460);
      }
      prevLivesRef.current = lives;
      return () => {
        clearTimeout(t);
        if (tipTimer) clearTimeout(tipTimer);
      };
    }
    prevLivesRef.current = lives;
  }, [lives, maxLives, isLivesMode, relaxActive, hasSeenHudLifeGuide, markHudLifeGuideSeen]);

  useEffect(() => {
    if (!showHudLifeTip) {
      setHudLifeRect(null);
      return;
    }
    const updateRect = () => {
      const el = lifeGroupRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      setHudLifeRect({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
        vw: window.innerWidth,
        vh: window.innerHeight
      });
    };
    const raf = requestAnimationFrame(updateRect);
    window.addEventListener('resize', updateRect);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updateRect);
    };
  }, [showHudLifeTip]);

  useEffect(() => {
    if (isLivesMode) return;
    const diff = score - prevScoreRef.current;
    if (diff > 0) {
      const id = Date.now() + Math.random();
      setScorePop({ diff, id });
      const timer = setTimeout(() => setScorePop(prev => prev?.id === id ? null : prev), 850);
      prevScoreRef.current = score;
      return () => clearTimeout(timer);
    }
    prevScoreRef.current = score;
  }, [score, isLivesMode]);

  useEffect(() => {
    if (isLivesMode) return;
    const drop = +(prevTimeRef.current - timeLeft).toFixed(2);
    if (drop >= 0.4) {
      const id = Date.now() + Math.random();
      setTimePop({ sec: drop, id });
      setBarFlash(true);
      const flashTimer = setTimeout(() => setBarFlash(false), 350);
      const timer = setTimeout(() => setTimePop(prev => prev?.id === id ? null : prev), 880);
      prevTimeRef.current = timeLeft;
      return () => { clearTimeout(flashTimer); clearTimeout(timer); };
    }
    prevTimeRef.current = timeLeft;
  }, [timeLeft, isLivesMode]);

  useEffect(() => {
    if (isLivesMode) return;
    if ((prevComboRef.current < 3 && combo >= 3) || (prevComboRef.current < 6 && combo >= 6)) {
      setComboBurstId(c => c + 1);
    }
    prevComboRef.current = combo;
  }, [combo, isLivesMode]);

  if (isLivesMode) {
    const s1 = starsThreshold ? starsThreshold[0] : 3;
    const s2 = starsThreshold ? starsThreshold[1] : 7;
    const s3 = starsThreshold ? starsThreshold[2] : 12;
    const curStarsCount = progress >= s3 ? 3 : progress >= s2 ? 2 : progress >= s1 ? 1 : 0;
    const maxBonusLives = 2;
    const maxTotalLives = maxLives + maxBonusLives;
    const bonusLives = Math.max(0, lives - maxLives);
    const missingBase = Math.max(0, maxLives - lives);
    const isChargingGold = lives >= maxLives;
    const isMaxCap = lives >= maxTotalLives;
    const justLostBonus = lifeDeltaAnim === 'lose' && lives >= maxLives;
    const segments = [
      { start: 0, end: s1, litCls: 'bg-emerald-500 border-emerald-600 shadow-[0_0_5px_rgba(16,185,129,0.5)]' },
      { start: s1, end: s2, litCls: 'bg-sky-500 border-sky-600 shadow-[0_0_5px_rgba(14,165,233,0.5)]' },
      { start: s2, end: s3, litCls: 'bg-amber-400 border-amber-500 shadow-[0_0_6px_rgba(251,191,36,0.65)]' }
    ];
    return (
      <div data-coach="hud-stars" className={`relative bg-white/95 backdrop-blur border-2 sm:border-3 rounded-2xl p-2 shadow-md shrink-0 flex flex-col gap-1.5 transition-colors ${
        lifeDeltaAnim === 'lose' ? 'border-rose-500 ring-2 ring-rose-300' :
        lifeDeltaAnim === 'heal' && lives > maxLives ? 'border-amber-400 ring-2 ring-amber-300' :
        lifeDeltaAnim === 'heal' ? 'border-rose-400 ring-2 ring-rose-200' :
        'border-indigo-950'
      }`}>
        <div className="flex justify-between items-center px-0.5 gap-2">
          <div className="flex items-center gap-1.5 shrink-0" aria-label={`已獲 ${curStarsCount} 顆星`}>
            {[1, 2, 3].map((starIdx) => {
              const earned = curStarsCount >= starIdx;
              return (
                <div key={starIdx} className={`transition-transform duration-300 ${earned ? 'scale-110 animate-jelly' : 'scale-95 opacity-60'}`}>
                  <StarBadge filled={earned} className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {extraRight}
            {relaxActive ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-1 rounded-lg text-[11px] font-black border-2 bg-emerald-50 border-emerald-300 text-emerald-800 leading-none">
                  🌱 休閒 ∞
                </span>
                {onManualEnd && (
                  <button
                    onClick={() => { audio.sfxClick(); onManualEnd(); }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-black border-2 bg-rose-500 hover:bg-rose-600 border-rose-700 text-white leading-none shadow-sm active:scale-95"
                  >
                    🏁 結束
                  </button>
                )}
              </div>
            ) : (
              <div ref={lifeGroupRef} className="flex items-center gap-2 shrink-0 relative">
                {/* 愛心列：所有增減統一由左端進出，原本 ❤️ ❤️ ❤️ 與右側集氣條／? 像素固定零位移 */}
                <div className={`flex items-center gap-1 ${lifeDeltaAnim === 'lose' ? 'animate-shake' : ''}`} aria-label={`剩餘愛心 ${lives}`}>
                  {justLostBonus && (
                    <div key="lost-bonus" className="relative flex items-center justify-center">
                      <span className="text-sm sm:text-base leading-none transition-all duration-300 scale-150 rotate-12 opacity-25 drop-shadow-[0_0_6px_rgba(245,158,11,0.9)]">💔</span>
                      <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[10px] font-black text-amber-600 bg-white/90 px-1 rounded shadow animate-float-up pointer-events-none whitespace-nowrap">-1</span>
                    </div>
                  )}
                  {Array.from({ length: bonusLives }).map((_, bIdx) => {
                    const justHealedGold = lifeDeltaAnim === 'heal' && lives > maxLives && bIdx === 0;
                    return (
                      <div key={`gold-${bIdx}`} className="relative flex items-center justify-center">
                        {justHealedGold && (
                          <span className="absolute -inset-1 rounded-full border-2 border-amber-400 animate-ping pointer-events-none" />
                        )}
                        <span className={`text-sm sm:text-base leading-none transition-all duration-300 ${
                          justHealedGold
                            ? 'scale-125 animate-bounce drop-shadow-[0_0_10px_rgba(245,158,11,0.95)]'
                            : 'scale-100 opacity-100 drop-shadow-[0_0_4px_rgba(251,191,36,0.55)]'
                        }`}>
                          💛
                        </span>
                        {justHealedGold && (
                          <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-black text-amber-700 bg-amber-50 border border-amber-300 px-1 rounded shadow animate-float-up pointer-events-none whitespace-nowrap">
                            +1 💛
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {Array.from({ length: maxLives }).map((_, idx) => {
                    const active = idx >= missingBase;
                    const justLost = lifeDeltaAnim === 'lose' && lives < maxLives && idx === missingBase - 1;
                    const justHealed = lifeDeltaAnim === 'heal' && lives <= maxLives && idx === missingBase;
                    return (
                      <div key={`base-${idx}`} className="relative flex items-center justify-center">
                        {justHealed && (
                          <span className="absolute -inset-1 rounded-full border-2 border-rose-400 animate-ping pointer-events-none" />
                        )}
                        <span className={`text-sm sm:text-base leading-none transition-all duration-300 ${
                          justLost
                            ? 'scale-150 rotate-12 opacity-20 drop-shadow-[0_0_6px_rgba(244,63,94,0.9)]'
                            : justHealed
                            ? 'scale-125 animate-bounce drop-shadow-[0_0_10px_rgba(244,63,94,0.95)]'
                            : active
                            ? 'scale-100 opacity-100'
                            : 'scale-90 opacity-25 grayscale'
                        }`}>
                          {justLost ? '💔' : active ? '❤️' : '🤍'}
                        </span>
                        {justLost && (
                          <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[10px] font-black text-rose-600 bg-white/90 px-1 rounded shadow animate-float-up pointer-events-none whitespace-nowrap">
                            -1
                          </span>
                        )}
                        {justHealed && (
                          <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-black text-rose-600 bg-rose-50 border border-rose-300 px-1 rounded shadow animate-float-up pointer-events-none whitespace-nowrap">
                            +1 ❤️
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {/* 集氣條固定於愛心右側（高對比配色：補紅心玫紅點、集金心琥珀金點、空點冷灰；集滿 750ms 全亮停頓） */}
                <div
                  className={`flex items-center gap-1 px-1.5 py-1 rounded-lg border transition-all duration-200 ${
                    lifeDeltaAnim === 'heal' && lives > maxLives
                      ? 'bg-amber-200 border-amber-500 scale-110 shadow-[0_0_12px_rgba(245,158,11,0.85)]'
                      : lifeDeltaAnim === 'heal'
                      ? 'bg-rose-200 border-rose-500 scale-110 shadow-[0_0_12px_rgba(244,63,94,0.8)]'
                      : isChargingGold
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-rose-50 border-rose-200'
                  }`}
                  title={
                    isMaxCap
                      ? '金心護盾已滿'
                      : isChargingGold
                      ? `再連對 ${Math.max(1, healTarget - healStreak)} 題獲得 1 顆 💛 金心`
                      : `再連對 ${Math.max(1, healTarget - healStreak)} 題回復 1 顆 ❤️ 愛心`
                  }
                >
                  {Array.from({ length: healTarget }).map((_, i) => {
                    const isHealBurst = lifeDeltaAnim === 'heal';
                    const burstGold = isHealBurst && lives > maxLives;
                    const lit = isMaxCap || isHealBurst || i < healStreak;
                    const isLatestCharge = !isMaxCap && !isHealBurst && healStreak > 0 && i === healStreak - 1;
                    return (
                      <span
                        key={i}
                        className={`w-2 h-2 rounded-full transition-all duration-200 ${
                          isHealBurst
                            ? (burstGold
                                ? 'bg-amber-500 scale-125 shadow-[0_0_8px_rgba(245,158,11,0.95)]'
                                : 'bg-rose-500 scale-125 shadow-[0_0_8px_rgba(244,63,94,0.95)]')
                            : isMaxCap
                            ? 'bg-amber-500 scale-105'
                            : isChargingGold
                            ? (isLatestCharge
                                ? 'bg-amber-500 scale-125 shadow-[0_0_6px_rgba(245,158,11,0.9)] animate-pulse'
                                : lit
                                ? 'bg-amber-500 scale-105'
                                : 'bg-slate-200 scale-90')
                            : (isLatestCharge
                                ? 'bg-rose-500 scale-125 shadow-[0_0_6px_rgba(244,63,94,0.9)] animate-pulse'
                                : lit
                                ? 'bg-rose-500 scale-105'
                                : 'bg-slate-200 scale-90')
                        }`}
                      />
                    );
                  })}
                </div>
                {showHudLifeTip && hudLifeRect && ReactDOM.createPortal(
                  <div
                    onClick={() => { audio.sfxClick(); setShowHudLifeTip(false); }}
                    className="fixed inset-0 z-[100] cursor-pointer"
                  >
                    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 ${hudLifeRect.vw} ${hudLifeRect.vh}`} preserveAspectRatio="none">
                      <defs>
                        <filter id="hudLifeFeather" x="-45%" y="-45%" width="190%" height="190%">
                          <feGaussianBlur stdDeviation="8" />
                        </filter>
                        <mask id="hudLifeSpotMask">
                          <rect x="0" y="0" width={hudLifeRect.vw} height={hudLifeRect.vh} fill="white" />
                          <rect
                            x={Math.max(4, hudLifeRect.left - 10)}
                            y={Math.max(4, hudLifeRect.top - 8)}
                            width={hudLifeRect.width + 20}
                            height={hudLifeRect.height + 16}
                            rx={(hudLifeRect.height + 16) / 2}
                            fill="black"
                            filter="url(#hudLifeFeather)"
                          />
                        </mask>
                      </defs>
                      <rect
                        x="0"
                        y="0"
                        width={hudLifeRect.vw}
                        height={hudLifeRect.vh}
                        fill="rgba(15, 23, 42, 0.72)"
                        mask="url(#hudLifeSpotMask)"
                      />
                    </svg>
                    <div
                      style={{
                        top: `${Math.min(hudLifeRect.vh - 96, hudLifeRect.bottom + 14)}px`,
                        right: `${Math.max(12, hudLifeRect.vw - hudLifeRect.right - 6)}px`
                      }}
                      className="fixed max-w-[270px] bg-[#fffdf7]/95 backdrop-blur-md border-2 border-amber-400/90 text-slate-800 rounded-2xl px-3.5 py-2.5 shadow-[0_14px_34px_rgba(15,23,42,0.55),0_0_18px_rgba(251,191,36,0.22)] animate-jelly"
                    >
                      <div className="absolute -top-[7px] right-8 w-3 h-3 rotate-45 bg-[#fffdf7] border-l-2 border-t-2 border-amber-400/90" />
                      <div className="flex items-center justify-between gap-2.5">
                        <span className="text-[12.5px] font-bold leading-snug text-slate-800">💔 答錯扣 1 心；右側連對集滿可補 ❤️，滿血再集滿多 💛 金心（上限 +2）</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); audio.sfxClick(); setShowHudLifeTip(false); }}
                          className="text-[11px] font-black text-amber-950 bg-amber-500 hover:bg-amber-400 border border-amber-600/30 shadow-sm px-2.5 py-1 rounded-lg shrink-0 active:scale-95 transition-all"
                        >
                          知道了 ✓
                        </button>
                      </div>
                    </div>
                  </div>,
                  document.body
                )}
              </div>
            )}
            {onOpenGuide && (
              <button
                onClick={() => { audio.sfxClick(); onOpenGuide(); }}
                className="w-6 h-6 rounded-full bg-slate-100 hover:bg-sky-100 border border-slate-300 text-slate-600 hover:text-sky-700 text-[11px] font-black flex items-center justify-center shrink-0 active:scale-90 transition-all"
                title="重看操作引導"
                aria-label="重看操作引導"
              >
                ?
              </button>
            )}
          </div>
        </div>

        {starsThreshold && (
          <div className="w-full flex items-center gap-2 px-0.5">
            {segments.map((seg, sIdx) => {
              const count = Math.max(1, seg.end - seg.start);
              return (
                <div key={sIdx} className="flex items-center gap-0.5 flex-1 min-w-0" style={{ flexGrow: count }}>
                  {Array.from({ length: count }).map((_, qIdx) => {
                    const stepNum = seg.start + qIdx + 1;
                    const lit = progress >= stepNum;
                    const isJustLit = progress === stepNum;
                    return (
                      <div
                        key={qIdx}
                        className={`h-2 flex-1 rounded-[3px] border transition-all duration-300 ${
                          lit ? seg.litCls : 'bg-slate-200/80 border-slate-300/80'
                        } ${isJustLit ? 'scale-y-125' : ''}`}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const mult = combo >= 6 ? 1.5 : combo >= 3 ? 1.2 : 1.0;
  const activePips = combo >= 6 ? 3 : combo >= 3 ? combo - 3 : combo;
  const stageBadge = combo >= 6
    ? 'bg-amber-400 border-amber-600 text-amber-950 animate-pulse'
    : combo >= 3
    ? 'bg-sky-500 border-sky-700 text-white'
    : 'bg-slate-100 border-slate-300 text-slate-600';
  const activePipClass = combo >= 6
    ? 'bg-amber-400 border-amber-600 shadow-[0_0_6px_rgba(251,191,36,0.9)] scale-110'
    : combo >= 3
    ? 'bg-amber-400 border-amber-600 scale-105'
    : 'bg-emerald-400 border-emerald-600 scale-105';
  return (
    <div className="bg-white/95 backdrop-blur border-2 sm:border-3 border-indigo-950 rounded-2xl p-2 shadow-md shrink-0 flex flex-col gap-1">
      <div className="flex justify-between items-center px-0.5 gap-2">
        <div className="flex items-end gap-1.5 shrink-0 relative">
          <div className="flex flex-col">
            <span className="text-[9px] font-black text-slate-400 uppercase leading-none">SCORE</span>
            <span className={`text-xl sm:text-2xl font-black font-mono leading-none mt-0.5 transition-all duration-150 ${scorePop ? 'text-emerald-600 scale-110 origin-left' : 'text-indigo-950 scale-100'}`}>{score}</span>
          </div>
          {scorePop && (
            <span
              key={scorePop.id}
              className="px-1.5 py-0.5 rounded-lg bg-emerald-500 text-white text-[11px] font-black font-mono shadow-sm leading-none mb-0.5 animate-float-up pointer-events-none"
            >
              +{scorePop.diff}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {extraRight}
          {relaxActive ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-2 py-1 rounded-lg text-[11px] font-black border-2 bg-emerald-50 border-emerald-300 text-emerald-800 leading-none">
                🌱 休閒 ∞
              </span>
              {onManualEnd && (
                <button
                  onClick={() => { audio.sfxClick(); onManualEnd(); }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-black border-2 bg-rose-500 hover:bg-rose-600 border-rose-700 text-white leading-none shadow-sm active:scale-95"
                >
                  🏁 結束
                </button>
              )}
            </div>
          ) : (
            <div key={comboBurstId} className={`flex items-center gap-2 shrink-0 ${comboBurstId > 0 ? 'animate-jelly' : ''}`}>
              <div className="flex items-center gap-2 px-0.5" aria-label={`連擊充能 ${combo}`}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`w-2.5 h-2.5 rotate-45 rounded-[2px] border transition-all duration-200 ${i < activePips ? activePipClass : 'bg-slate-200 border-slate-300'}`}
                  />
                ))}
              </div>
              <div className={`px-2 py-1 rounded-lg text-[11px] font-black border-2 leading-none transition-all ${stageBadge}`}>
                ⚡ x{mult}
              </div>
            </div>
          )}
        </div>
      </div>

      {!relaxActive && (
        <>
          <div className={`w-full bg-slate-200 rounded-full h-2 overflow-hidden border relative shadow-inner transition-colors ${barFlash ? 'border-red-500 ring-2 ring-red-400/50' : 'border-slate-300'}`}>
            <div
              className={`h-full rounded-full transition-all duration-100 ease-linear ${barFlash ? 'bg-red-500' : timeLeft < 10 ? 'bg-red-500 animate-pulse' : 'bg-sky-500'}`}
              style={{ width: `${Math.min(100, Math.max(0, (timeLeft / maxTime) * 100))}%` }}
            ></div>
          </div>
          <div className="flex justify-between items-center text-[9px] font-black text-slate-500 uppercase -mt-0.5 px-0.5 leading-none">
            <span className="flex items-center gap-1.5">
              <span>倒數 {Math.ceil(timeLeft)} 秒 {timeStatusLabel}</span>
              {timePop && (
                <span key={timePop.id} className="px-1.5 py-0.5 rounded-md bg-red-500 text-white text-[9px] font-mono font-black leading-none animate-time-penalty pointer-events-none">
                  -{timePop.sec}s
                </span>
              )}
            </span>
            <span>滿時 {maxTime} 秒</span>
          </div>
        </>
      )}

      {!isDojo && starsThreshold && (
        <div className="w-full relative h-2.5 bg-slate-200 rounded-full border border-slate-300 mt-0.5">
          <div
            className="absolute top-0 left-0 h-full bg-gradient-to-r from-amber-300 to-amber-500 rounded-full transition-all duration-300"
            style={{ width: `${Math.min(100, (score / starsThreshold[2]) * 100)}%` }}
          ></div>
          {[0, 1, 2].map((i) => {
            const perc = (starsThreshold[i] / starsThreshold[2]) * 100;
            return (
              <div key={i} className="absolute top-1/2 -translate-y-1/2 -ml-2" style={{ left: `${perc}%` }}>
                <StarBadge filled={score >= starsThreshold[i]} className="w-3.5 h-3.5" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ==================== 共用進關：精簡星等列 & 餘命制 Session Hook ====================
const CompactStarPills = ({ starsThreshold = [3, 7, 12], maxTime, livesMode = false, maxLives = 4, unitLabel = '題' }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  return (
  <div className="w-full space-y-1.5">
    <div className="text-[11px] font-black text-slate-400 tracking-wider text-center">
      {isRelaxMode ? '🌱 休閒達標' : livesMode ? `❤️ ×${maxLives} 餘命 • 無限時` : `⏱️ ${maxTime} 秒挑戰`}
    </div>
    <div className="grid grid-cols-3 gap-1.5">
      {[
        { stars: '⭐', color: 'text-emerald-600 bg-emerald-50 border-emerald-200', val: starsThreshold[0] },
        { stars: '⭐⭐', color: 'text-blue-600 bg-blue-50 border-blue-200', val: starsThreshold[1] },
        { stars: '⭐⭐⭐', color: 'text-purple-600 bg-purple-50 border-purple-200', val: starsThreshold[2] }
      ].map((item, idx) => (
        <div key={idx} className={`rounded-xl border px-2 py-2 flex flex-col items-center justify-center ${item.color}`}>
          <span className="text-[11px] leading-none">{item.stars}</span>
          <span className="font-mono font-black text-xs mt-1">{livesMode ? `${item.val} ${unitLabel}` : item.val}</span>
        </div>
      ))}
    </div>
  </div>
  );
};

export { CompactStarPills, GameHUD };
