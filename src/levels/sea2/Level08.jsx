import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { generateCoterminalWave, fitStars } from './Level08Questions.js';

const Level08 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [2, 4, 6];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, unitLabel: '波', currentStars, onUpdateStars });

  const [waveNum, setWaveNum] = useState(1);
  const [baseAngle, setBaseAngle] = useState(50);
  const [bubbles, setBubbles] = useState([]);
  const [waveCleared, setWaveCleared] = useState(false);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [conceptTip, setConceptTip] = useState(null);
  const [bursts, setBursts] = useState([]);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [wrongDiagram, setWrongDiagram] = useState(null);
  const [linkedUids, setLinkedUids] = useState([]);
  const [dragLinePt, setDragLinePt] = useState(null);
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const boardRef = useRef(null);
  const [boardSize, setBoardSize] = useState([360, 480]);
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => setBoardSize([board.clientWidth, board.clientHeight]);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    return () => observer.disconnect();
  }, [gameState]);
  const { points, size } = useMemo(() => fitStars(bubbles, ...boardSize), [bubbles, boardSize]);
  const baseBagRef = useRef({ 0: [], 1: [], 2: [] });
  const isLinkingRef = useRef(false);
  const showGuideRef = useRef(showGuide);
  useEffect(() => { showGuideRef.current = showGuide; }, [showGuide]);


  const starsBg = useMemo(() => (
    Array.from({ length: 22 }, (_, i) => ({
      id: i,
      left: `${(i * 37 + 11) % 94 + 3}%`,
      top: `${(i * 53 + 7) % 88 + 6}%`,
      size: i % 4 === 0 ? 3 : 2,
      delay: `${((i * 0.43) % 2.8).toFixed(2)}s`,
      dur: `${(2.2 + (i % 5) * 0.55).toFixed(2)}s`
    }))
  ), []);

  const bubblesRef = useRef([]);
  const baseAngleRef = useRef(null);
  const waveErrorsRef = useRef(0);
  const waveLockedRef = useRef(false);
  const progressRef = useRef(0);
  const recordWrongRef = useRef(recordWrong);
  const rafRef = useRef(null);
  const waveTimeoutRef = useRef(null);
  const pendingWaveNextRef = useRef(null);
  const handleWaveConfirmSkip = () => {
    if (!pendingWaveNextRef.current) return;
    clearTimeout(waveTimeoutRef.current);
    const fn = pendingWaveNextRef.current;
    pendingWaveNextRef.current = null;
    audio.sfxClick();
    fn();
  };

  useEffect(() => { progressRef.current = progress; }, [progress]);
  useEffect(() => { recordWrongRef.current = recordWrong; }, [recordWrong]);

  const spawnNextWave = useCallback((curProg) => {
    setWrongDiagram(null);
    setLinkedUids([]);
    setDragLinePt(null);
    isLinkingRef.current = false;
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    const w = generateCoterminalWave(phase, baseAngleRef.current, baseBagRef.current);
    baseAngleRef.current = w.baseAngle;
    waveErrorsRef.current = 0;
    waveLockedRef.current = false;
    setWaveCleared(false);
    setBaseAngle(w.baseAngle);
    bubblesRef.current = w.bubbles;
    setBubbles(w.bubbles);
  }, []);

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || waveCleared || wrongDiagram));

  const startGame = () => {
    clearTimeout(waveTimeoutRef.current);
    baseAngleRef.current = null;
    baseBagRef.current = { 0: [], 1: [], 2: [] };
    setWaveNum(1);
    setFeedbackAnim('');
    setConceptTip(null);
    setWrongDiagram(null);
    setBursts([]);
    setWrongFlash(false);
    const initProg = startSession();
    spawnNextWave(initProg);
    audio.init();
  };

  useEffect(() => {
    startGame();
  }, []);

  const lv8CoachSteps = useMemo(() => ([
    {
      target: 'lv8-base',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 6,
      shape: 'ellipse',
      tap: false,
      desc: '看基準角，找出相差 360° 整數倍的 3 顆同界星'
    },
    {
      target: 'lv8-board',
      pad: 4,
      shape: 'rect',
      tap: false,
      placement: 'bottom',
      desc: '在星空中滑動一筆連（或依序點擊）串起 3 顆同界角星！'
    }
  ]), []);

  useEffect(() => {
    return () => {
      clearTimeout(waveTimeoutRef.current);
    };
  }, []);

  const handleBubbleTap = (bubble) => {
    if (gameState !== 'playing' || waveLockedRef.current || bubble.status !== 'active' || (!isRelaxMode && lives <= 0)) return;
    if (bubble.isCorrect) {
      const nextBubbles = bubblesRef.current.map(b => b.uid === bubble.uid ? { ...b, status: 'linked' } : b);
      const remainingCorrect = nextBubbles.filter(b => b.isCorrect && b.status === 'active').length;
      const stepIdx = 2 - remainingCorrect;
      audio.sfxBubblePop(stepIdx);

      setLinkedUids(prev => prev.includes(bubble.uid) ? prev : [...prev, bubble.uid]);

      const burstId = `${bubble.uid}-${Date.now()}`;
      const bx = bubble.renderX ?? bubble.x;
      const by = bubble.y;
      setBursts(prev => [...prev, { id: burstId, x: bx, y: by, isWaveEnd: remainingCorrect === 0 }]);
      setTimeout(() => {
        setBursts(prev => prev.filter(item => item.id !== burstId));
      }, 500);

      setConceptTip(null);

      if (remainingCorrect === 0) {
        waveLockedRef.current = true;
        isLinkingRef.current = false;
        setDragLinePt(null);
        setWaveCleared(true);
        audio.sfxWaveClear();
        setFeedbackAnim('animate-correct');
        bubblesRef.current = nextBubbles.map(b => b.status === 'active' ? { ...b, status: 'fade' } : b);
        setBubbles(bubblesRef.current);
        const confirmDur = 1400;
        const { completed, nextProgress } = recordCorrect({ wasMissed: waveErrorsRef.current > 0, delayEndMs: confirmDur });
        setConceptTip(null);
        if (!completed) {
          const advanceWaveFn = () => {
            pendingWaveNextRef.current = null;
            setFeedbackAnim('');
            setWaveNum(w => w + 1);
            spawnNextWave(nextProgress);
          };
          pendingWaveNextRef.current = advanceWaveFn;
          waveTimeoutRef.current = setTimeout(advanceWaveFn, confirmDur);
        } else {
          setTimeout(() => setFeedbackAnim(''), confirmDur);
        }
      } else {
        bubblesRef.current = nextBubbles;
        setBubbles(nextBubbles);
      }
    } else {
      isLinkingRef.current = false;
      setDragLinePt(null);
      audio.sfxError();
      waveErrorsRef.current += 1;
      const { gameOver } = recordWrong({ delayEndMs: 450 });
      bubblesRef.current = bubblesRef.current.map(b => b.uid === bubble.uid ? { ...b, status: 'wrong' } : b);
      setBubbles(bubblesRef.current);
      setConceptTip(null);
      if (!gameOver) {
        setWrongDiagram({
          baseAngle,
          wrongAngle: bubble.angle,
          diff: Math.abs(bubble.angle - baseAngle)
        });
      }
      setFeedbackAnim('animate-shake');
      setWrongFlash(true);
      if (!gameOver) {
        setTimeout(() => {
          setFeedbackAnim('');
          setWrongFlash(false);
        }, 350);
      }
    }
  };

  const getBoardPct = (clientX, clientY) => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
      w: rect.width,
      h: rect.height
    };
  };

  const findHitStar = (pt, hitRadius = size/2 + 5) => {
    if (!pt) return null;
    let best = null;
    let bestDist = Infinity;
    for (const b of points) {
      if (bubblesRef.current.find(star => star.uid === b.uid)?.status !== 'active') continue;
      const bx = b.renderX ?? b.x;
      const by = b.y;
      const dx = ((pt.x - bx) / 100) * pt.w;
      const dy = ((pt.y - by) / 100) * pt.h;
      const dist = Math.hypot(dx, dy);
      if (dist <= hitRadius && dist < bestDist) {
        best = b;
        bestDist = dist;
      }
    }
    return best;
  };

  const handleBoardPointerDown = (e) => {
    if (e.isPrimary === false) return;
    if (wrongDiagram) {
      audio.sfxClick();
      setWrongDiagram(null);
      return;
    }
    if (waveCleared && pendingWaveNextRef.current) {
      handleWaveConfirmSkip();
      return;
    }
    if (gameState !== 'playing' || waveLockedRef.current || (!isRelaxMode && lives <= 0)) return;
    const pt = getBoardPct(e.clientX, e.clientY);
    const hit = findHitStar(pt);
    isLinkingRef.current = true;
    if (e.currentTarget.setPointerCapture) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    }
    if (hit) {
      handleBubbleTap(hit);
    }
    if (!waveLockedRef.current && isLinkingRef.current && pt) {
      setDragLinePt({ x: pt.x, y: pt.y });
    }
  };

  const handleBoardPointerMove = (e) => {
    if (e.isPrimary === false || !isLinkingRef.current || gameState !== 'playing' || waveLockedRef.current) return;
    const pt = getBoardPct(e.clientX, e.clientY);
    if (!pt) return;
    setDragLinePt({ x: pt.x, y: pt.y });
    // 滑動只判定星點內圈，避免碰到鄰近干擾星。
    const hit = findHitStar(pt, Math.min(30,size*.39));
    if (hit) {
      handleBubbleTap(hit);
    }
  };

  const handleBoardPointerUp = (e) => {
    if (e.isPrimary === false) return;
    isLinkingRef.current = false;
    setDragLinePt(null);
    if (e.currentTarget.releasePointerCapture) {
      try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (_) {}
    }
  };

  const poppedCorrectCount = bubbles.filter(b => b.isCorrect && b.status === 'linked').length;

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-2.5 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-fuchsia-100 border-4 border-fuchsia-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">✨</div>
            <h2 className="text-2xl font-black text-indigo-950 tracking-wide">同界角星座一筆連</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              在星空中滑動一筆連（或依序點擊），串起 3 顆與基準角<span className="text-fuchsia-600 font-black">同界（相差 360° 整數倍）</span>的星點，避開干擾星！
            </p>
          </div>
          <CompactStarPills starsThreshold={starsThreshold} livesMode maxLives={maxLives} unitLabel="波" />
          <div className="w-full space-y-2">
            <button onClick={startGame} className="w-full py-4 btn-3d-purple text-white font-black text-lg rounded-2xl shadow-xl tracking-wider active:scale-95">{isRelaxMode ? '🌱 開始休閒練習！' : '🚀 開始試煉！'}</button>
            <button onClick={onBackToMap} className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600">返回聖域地圖</button>
          </div>
        </div>
      )}

      {gameState === 'playing' && (
        <div className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
          <GameHUD
            progress={progress}
            starsThreshold={starsThreshold}
            lives={lives}
            maxLives={maxLives}
            healStreak={healStreak}
            healTarget={healTarget}
            unitLabel="波"
            onManualEnd={() => { clearTimeout(waveTimeoutRef.current); finishNow(); }}
            onOpenGuide={openGuide}
          />

          <div data-lesson="task" className={`flex-1 min-h-0 bg-gradient-to-b from-slate-950 via-indigo-950 to-purple-950 rounded-3xl border-3 border-indigo-950 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${wrongFlash ? 'ring-4 ring-red-500/75' : waveCleared ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={progress >= starsThreshold[1] ? 2 : progress >= starsThreshold[0] ? 1 : 0} labels={['正角基礎同界星', '負角與大角最小正同界', '多圈大角化簡連線']} />
            <div data-coach="lv8-base" className="bg-slate-900/90 py-2 px-3.5 flex justify-between items-center text-white border-b-2 border-indigo-800/80 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black text-fuchsia-300 bg-fuchsia-500/20 border border-fuchsia-400/40 px-2 py-0.5 rounded-lg">基準角</span>
                <span className="text-2xl font-mono font-black text-amber-300 drop-shadow">{baseAngle}°</span>
                <SuccessBadge show={waveCleared} />
              </div>
              <div className="flex items-center gap-1.5">
                {[0, 1, 2].map(i => (
                  <span
                    key={i}
                    className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-200 ${
                      i < poppedCorrectCount
                        ? 'bg-emerald-400 border-white scale-110 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                        : 'bg-slate-800 border-slate-500'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div data-board="main"
              ref={boardRef}
              data-coach="lv8-board"
              onPointerDown={handleBoardPointerDown}
              onPointerMove={handleBoardPointerMove}
              onPointerUp={handleBoardPointerUp}
              onPointerCancel={handleBoardPointerUp}
              className="relative w-full flex-1 min-h-0 overflow-hidden select-none touch-none"
            >
              {/* 動態星座一筆連光束軌跡 */}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 w-full h-full z-10">
                {linkedUids.length >= 2 && linkedUids.slice(1).map((uid, idx) => {
                  const prevNode = points.find(b => b.uid === linkedUids[idx]);
                  const curNode = points.find(b => b.uid === uid);
                  if (!prevNode || !curNode) return null;
                  return (
                    <line
                      className={waveCleared ? "complete-star" : "star-link"} key={`${prevNode.uid}-${curNode.uid}`}
                      x1={prevNode.x}
                      y1={prevNode.y}
                      x2={curNode.x}
                      y2={curNode.y}
                      stroke={waveCleared ? '#fde047' : '#34d399'}
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  );
                })}
                {linkedUids.length > 0 && dragLinePt && !waveCleared && (() => {
                  const lastNode = points.find(b => b.uid === linkedUids[linkedUids.length - 1]);
                  if (!lastNode) return null;
                  return (
                    <line
                      x1={lastNode.x}
                      y1={lastNode.y}
                      x2={dragLinePt.x}
                      y2={dragLinePt.y}
                      stroke="rgba(56,189,248,0.85)"
                      strokeWidth="1.2"
                      strokeDasharray="2.5 2"
                      strokeLinecap="round"
                    />
                  );
                })()}
              </svg>
              {/* 夜空星塵 */}
              {starsBg.map(s => (
                <span
                  key={s.id}
                  style={{ left: s.left, top: s.top, width: `${s.size}px`, height: `${s.size}px`, '--tw-delay': s.delay, '--tw-dur': s.dur }}
                  className="pointer-events-none absolute rounded-full bg-indigo-100/75 animate-twinkle"
                />
              ))}
              {/* 清波極光閃爍 */}
              {waveCleared && (
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-emerald-400/15 via-amber-300/10 to-transparent animate-pulse" />
              )}

              {/* 誤連陷阱星：大圖對照單位圓兩條終邊不重合 */}
              {wrongDiagram && (() => {
                const bRad = (wrongDiagram.baseAngle * Math.PI) / 180;
                const wRad = (wrongDiagram.wrongAngle * Math.PI) / 180;
                const bx = 90 + 50 * Math.cos(bRad);
                const by = 90 - 50 * Math.sin(bRad);
                const wx = 90 + 50 * Math.cos(wRad);
                const wy = 90 - 50 * Math.sin(wRad);
                const rawDiff = (((wrongDiagram.wrongAngle - wrongDiagram.baseAngle) % 360) + 360) % 360;
                const minSep = Math.min(rawDiff, 360 - rawDiff);
                const bLabelRad = minSep < 28 ? bRad - 0.22 : bRad;
                const wLabelRad = minSep < 28 ? wRad + 0.22 : wRad;
                const bLx = Math.max(28, Math.min(152, 90 + 68 * Math.cos(bLabelRad)));
                const bLy = Math.max(14, Math.min(166, 90 - 68 * Math.sin(bLabelRad)));
                const wLx = Math.max(28, Math.min(152, 90 + 68 * Math.cos(wLabelRad)));
                const wLy = Math.max(14, Math.min(166, 90 - 68 * Math.sin(wLabelRad)));
                return (
                  <div className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-sm">
                    <div className="bg-slate-950/95 border-2 border-red-400/85 rounded-3xl px-4 py-3.5 shadow-2xl flex flex-col items-center gap-2 animate-jelly w-full max-w-[340px] sm:max-w-[420px] text-center">
                      <div className="text-xs font-black text-red-300">終邊沒有重疊！</div>
                      <svg viewBox="0 0 180 180" className="w-[200px] h-[200px] sm:w-[268px] sm:h-[268px] shrink-0">
                        <line x1="16" y1="90" x2="164" y2="90" stroke="rgba(148,163,184,0.35)" strokeWidth="1.4" />
                        <line x1="90" y1="16" x2="90" y2="164" stroke="rgba(148,163,184,0.35)" strokeWidth="1.4" />
                        <circle cx="90" cy="90" r="50" fill="none" stroke="rgba(148,163,184,0.35)" strokeWidth="1.5" strokeDasharray="4 3" />
                        <line x1="90" y1="90" x2={bx} y2={by} stroke="#fde047" strokeWidth="4.5" strokeLinecap="round" />
                        <circle cx={bx} cy={by} r="5" fill="#fde047" />
                        <line x1="90" y1="90" x2={wx} y2={wy} stroke="#f87171" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="5 3" />
                        <circle cx={wx} cy={wy} r="5" fill="#f87171" />
                        <text x={bLx} y={bLy} fill="#fde047" stroke="#0f172a" strokeWidth="3.5" paintOrder="stroke" fontSize="13" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">{wrongDiagram.baseAngle}°</text>
                        <text x={wLx} y={wLy} fill="#fca5a5" stroke="#0f172a" strokeWidth="3.5" paintOrder="stroke" fontSize="13" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">{wrongDiagram.wrongAngle}°</text>
                      </svg>
                      <div className="text-xs font-bold text-slate-200 leading-snug">
                        {(wrongDiagram.baseAngle + wrongDiagram.wrongAngle - 180) % 360 === 0 && (
                          <div className="text-amber-200">正弦相同，終邊方向不同。</div>
                        )}
                        相差 <span className="text-red-300 font-mono font-black">{wrongDiagram.diff}°</span>，非 360° 整數倍
                      </div>
                      <div className="text-[11px] font-black text-emerald-300 bg-emerald-500/15 border border-emerald-400/40 rounded-full px-4 py-1 mt-0.5">
                        輕點畫面繼續連線 ▸
                      </div>
                    </div>
                  </div>
                );
              })()}

              <HintBanner tip={conceptTip} />

              {/* 點破星芒爆開與擴散光環 */}
              {bursts.map(burst => (
                <div key={burst.id} style={{ left: `${burst.x}%`, top: `${burst.y}%` }} className="pointer-events-none absolute z-20">
                  <span
                    className={`absolute w-16 h-16 rounded-full border-2 animate-star-ring ${
                      burst.isWaveEnd
                        ? 'border-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.85)]'
                        : 'border-emerald-300 shadow-[0_0_14px_rgba(110,231,183,0.8)]'
                    }`}
                  />
                  {[0, 60, 120, 180, 240, 300].map(deg => {
                    const rad = deg * Math.PI / 180;
                    const dist = burst.isWaveEnd ? 46 : 36;
                    return (
                      <span
                        key={deg}
                        style={{ '--tx': `${Math.cos(rad) * dist}px`, '--ty': `${Math.sin(rad) * dist}px` }}
                        className={`absolute w-2 h-2 rounded-full animate-star-spark ${
                          burst.isWaveEnd
                            ? 'bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.95)]'
                            : 'bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]'
                        }`}
                      />
                    );
                  })}
                </div>
              ))}

              {points.map((b) => {
                const isLinked = b.status === 'linked';
                const isWrong = b.status === 'wrong';
                const isFade = b.status === 'fade';
                return (
                  <div
                    key={b.uid}
                    data-star=""
                    style={{ left: `${b.x}%`, top: `${b.y}%`, width:size, height:size, fontSize:Math.max(11, Math.floor(size*.215)) }}
                    className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center font-mono font-black border-2 transition-[transform,opacity] duration-200 z-20 ${
                      isLinked
                        ? 'bg-gradient-to-br from-emerald-400 to-teal-500 border-amber-200 text-slate-950 scale-110 shadow-[0_0_22px_rgba(52,211,153,0.95)]'
                        : isWrong
                        ? 'bg-red-500 border-red-200 text-white scale-90 opacity-0 duration-300'
                        : isFade
                        ? 'bg-indigo-800/40 border-indigo-400/30 text-indigo-200/40 scale-75 opacity-0 duration-300'
                        : 'backdrop-blur-md bg-gradient-to-br from-indigo-400/55 via-purple-600/60 to-fuchsia-600/65 border-fuchsia-200/80 text-white shadow-[inset_0_2px_6px_rgba(255,255,255,0.5),0_0_18px_rgba(167,139,250,0.55)]'
                    }`}
                  >
                    {b.status === 'active' && (
                      <span className="absolute top-1.5 left-2.5 w-3.5 h-2 rounded-full bg-white/55 rotate-[-28deg] blur-[0.5px]" />
                    )}
                    <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]">{b.angle}°</span>
                    {isLinked && (() => {
                      const delta = b.angle - baseAngle;
                      const deltaStr = delta >= 0 ? `+${delta}°` : `${delta}°`;
                      const isMinPos = b.angle >= 0 && b.angle < 360;
                      const isMaxNeg = b.angle > -360 && b.angle < 0;
                      return (
                        <>
                          {(isMinPos || isMaxNeg) && (
                            <span className={`absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap border border-white text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full shadow-md ${
                              isMinPos ? 'bg-amber-300' : 'bg-sky-300'
                            }`}>
                              {isMinPos ? '最小正同界角' : '最大負同界角'}
                            </span>
                          )}
                          <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-emerald-300 border border-white text-slate-950 text-[10px] font-mono font-black px-2 py-0.5 rounded-full shadow-md">
                            {deltaStr}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          </div>
          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !waveCleared)}
        mode={guideMode || 'spotlight'}
            steps={lv8CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={8} practiceSec={practiceSec}
          score={finalScore}
          baseScore={baseScore}
          earnedStars={earnedStars}
          correctCount={correctCount} correctedCount={correctedCount}
          wrongCount={wrongCount}
          lives={lives}
          progress={progress}
          targetTotal={starsThreshold[2]}
          unitLabel="波"
          elapsedSec={elapsedSec}
          lifeBonus={lifeBonus}
          accuracyBonus={accuracyBonus}
          speedBonus={speedBonus}
          accentClass="text-fuchsia-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level08 };
