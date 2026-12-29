import { usePointerGesture } from '../../core/usePointerGesture.js';
import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { FractionOrderButtons } from '../../components/FractionOrderButtons.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { SqrtText, formatRatioChain } from '../../components/MathText.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { generateLevel9Question } from './Level09Questions.js';

// ==================== 第 9 關組件：坐標網格建築師 ====================
const Level09 = ({ currentStars, onUpdateStars, onCompleteLevel, onBackToMap, hasSeenGuide = false, onMarkGuideSeen }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [2, 4, 6];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [pickOrder, setPickOrder] = useState('num');
  const [question, setQuestion] = useState(null);
  const [stage, setStage] = useState('drag'); // 'drag' | 'pickR' | 'ratio'
  const beginDrag = usePointerGesture();
  const [curP, setCurP] = useState({ x: 0, y: 0 });
  const [isDraggingP, setIsDraggingP] = useState(false);
  const [dragCoordChip, setDragCoordChip] = useState(null); // { clientX, clientY, overGrid }
  const [ratioSlots, setRatioSlots] = useState([
    { num: null, den: null, solved: false },
    { num: null, den: null, solved: false }
  ]);
  const [activeRatioSlot, setActiveRatioSlot] = useState({ idx: 0, part: 'num' });
  const [wrongRatioIdx, setWrongRatioIdx] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [floatingText, setFloatingText] = useState(null);
  const [isLockedSuccess, setIsLockedSuccess] = useState(false);
  const [wrongBtnKey, setWrongBtnKey] = useState(null);
  const [conceptTip, setConceptTip] = useState(null);

  // 分段接力實機引導（Just-in-Time：依序在 drag / ratio / pickR 首次出現時演示；P1/P2 自動定位期間暫緩）
  const isAutoLocating = Boolean(question && question.phase > 0 && stage === 'drag');
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey: question ? (isAutoLocating ? null : stage) : null,
    phase: question ? question.phase : 0,
    enabled: gameState === 'playing',
    finalStageKey: 'pickR'
  });

  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const rDropRef = useRef(null);
  const numSlotRef = useRef(null);
  const denSlotRef = useRef(null);
  const questionMissedRef = useRef(false);
  const justSolvedAtRef = useRef(0);
  const bagRef = useRef({ groupBag: [], funcBag: [], p0QuadBag: [], quadBag: [], lastGroup: null, lastFunc: null, lastQuad: null });
  const [rSnapFlash, setRSnapFlash] = useState(false);
  const confirmTimerRef = useRef(null);
  const pendingNextRef = useRef(null);
  const autoLocateRafRef = useRef(0);
  const autoLocateTimerRef = useRef(0);

  const clearAutoLocate = () => {
    if (autoLocateRafRef.current) {
      cancelAnimationFrame(autoLocateRafRef.current);
      autoLocateRafRef.current = 0;
    }
    if (autoLocateTimerRef.current) {
      clearTimeout(autoLocateTimerRef.current);
      autoLocateTimerRef.current = 0;
    }
  };

  const handleConfirmSkip = () => {
    if (!pendingNextRef.current) return;
    if (Date.now() - justSolvedAtRef.current < 260) return;
    clearTimeout(confirmTimerRef.current);
    const fn = pendingNextRef.current;
    pendingNextRef.current = null;
    audio.sfxClick();
    fn();
  };
  useEffect(() => () => {
    clearTimeout(confirmTimerRef.current);
    clearAutoLocate();
  }, []);

  // Phase 1 / Phase 2 開場自動定位：藍點 P 由原點平滑射出至目標 (x, y)，停穩後進入 pickR
  useEffect(() => {
    clearAutoLocate();
    if (gameState !== 'playing' || !question || question.phase === 0) return;
    let cancelled = false;
    const tx = question.xVal;
    const ty = question.yVal;
    const duration = 480;
    let startTs = 0;

    const step = (ts) => {
      if (cancelled) return;
      if (!startTs) startTs = ts;
      const t = Math.min(1, (ts - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setCurP({ x: tx * eased, y: ty * eased });
      if (t < 1) {
        autoLocateRafRef.current = requestAnimationFrame(step);
      } else {
        setCurP({ x: tx, y: ty });
        audio.sfxSelect();
        autoLocateTimerRef.current = setTimeout(() => {
          if (cancelled) return;
          setStage('pickR');
        }, 140);
      }
    };

    autoLocateTimerRef.current = setTimeout(() => {
      if (!cancelled) autoLocateRafRef.current = requestAnimationFrame(step);
    }, 110);

    return () => {
      cancelled = true;
      clearAutoLocate();
    };
  }, [gameState, question]);

  const triggerFloat = (text, color) => {
    const id = Date.now();
    setFloatingText({ text, color, id });
    setTimeout(() => setFloatingText(prev => prev?.id === id ? null : prev), 800);
  };

  const nextQuestion = (curProg) => {
    clearAutoLocate();
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    const isLastOfP1 = phase === 1 && curProg === starsThreshold[1] - 1;
    const nextQ = generateLevel9Question(phase, bagRef.current, isLastOfP1);
    questionMissedRef.current = false;
    setQuestion(nextQ);
    setStage('drag');
    setCurP({ x: 0, y: 0 });
    setIsDraggingP(false);
    setDragCoordChip(null);
    setRSnapFlash(false);
    setRatioSlots([
      { num: null, den: null, solved: false },
      { num: null, den: null, solved: false }
    ]);
    setActiveRatioSlot({ idx: 0, part: pickOrder === 'den' ? 'den' : 'num' });
    setWrongRatioIdx(null);
    setWrongBtnKey(null);
    setConceptTip(null);
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || isAutoLocating || isLockedSuccess));

  const startGame = (order = pickOrder) => {
    setPickOrder(order);
    questionMissedRef.current = false;
    bagRef.current = { groupBag: [], funcBag: [], p0QuadBag: [], quadBag: [], lastGroup: null, lastFunc: null, lastQuad: null };
    setFeedbackAnim('');
    setRatioSlots([
      { num: null, den: null, solved: false },
      { num: null, den: null, solved: false }
    ]);
    setActiveRatioSlot({ idx: 0, part: order === 'den' ? 'den' : 'num' });
    setWrongRatioIdx(null);
    setIsLockedSuccess(false); setWrongBtnKey(null); setConceptTip(null);
    setDragCoordChip(null);
    setRSnapFlash(false);
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => { startGame('num'); }, []);

  const triggerQuestionSuccess = () => {
    if (showGuide) dismissGuide(false);
    justSolvedAtRef.current = Date.now();
    audio.sfxBonus();
    setIsLockedSuccess(true);
    setFeedbackAnim('animate-correct');
    const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: null });
    const summaryPairs = (question?.targetSpecs || [])
      .map(sp => formatRatioChain(
        sp.func,
        `${sp.numKey}/${sp.denKey}`,
        getDisplayVal(sp.numKey),
        getDisplayVal(sp.denKey)
      ))
      .join('｜');
    setConceptTip({
      tone: 'success',
      canSkip: true,
      skipLabel: completed ? '輕點查看結算 ▸' : '輕點繼續 ▸',
      node: summaryPairs ? <span>
            {progress === 1 && <span className="block">沿 y 軸鏡射，x 變號，y、r 和 sin θ 不變。</span>}
            <SqrtText text={summaryPairs} className="font-serif font-black" />
          </span> : undefined,
      text: summaryPairs ? undefined : (completed ? '全關挑戰完成！' : '定義正確！'),
      id: Date.now()
    });
    pendingNextRef.current = () => {
      pendingNextRef.current = null;
      setIsLockedSuccess(false);
      setFeedbackAnim('');
      if (completed) {
        finishNow();
      } else {
        nextQuestion(nextProgress);
      }
    };
  };

  const applyQuestionPenalty = (delayEndMs = 480) => {
    if (questionMissedRef.current) return false;
    questionMissedRef.current = true;
    return recordWrong({ delayEndMs }).gameOver;
  };

  const handlePickR = (opt) => {
    if (gameState !== 'playing' || !question || stage !== 'pickR' || isLockedSuccess || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide(false);
    if (opt.isCorrect) {
      audio.sfxSelect();
      setConceptTip(null);
      setWrongBtnKey(null);
      setRSnapFlash(true);
      setTimeout(() => setRSnapFlash(false), 480);
      setStage('ratio');
    } else {
      audio.sfxError();
      const gameOver = applyQuestionPenalty(450);
      setWrongBtnKey(opt.label);
      setConceptTip({
        text: `動徑恆正：r = √(x² + y²) = √(${question.xVal * question.xVal} + ${question.yVal * question.yVal})`,
        id: Date.now()
      });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        setTimeout(() => { setFeedbackAnim(''); setWrongBtnKey(null); }, 380);
      }
    }
  };

  const findNextRatioSlot = (slotsArr, order = pickOrder) => {
    const parts = order === 'den' ? ['den', 'num'] : ['num', 'den'];
    for (let idx = 0; idx < slotsArr.length; idx++) {
      if (slotsArr[idx].solved) continue;
      for (const part of parts) {
        if (!slotsArr[idx][part]) return { idx, part };
      }
    }
    return null;
  };

  const evaluateRatioPair = (idx, numKey, denKey, draftSlots) => {
    const spec = question.targetSpecs?.[idx];
    if (!spec) return;
    if (numKey === spec.numKey && denKey === spec.denKey) {
      const solvedSlots = draftSlots.map((s, i) => i === idx ? { num: numKey, den: denKey, solved: true } : s);
      setRatioSlots(solvedSlots);
      setWrongRatioIdx(null);
      setConceptTip(null);
      if (solvedSlots.every(s => s.solved)) {
        triggerQuestionSuccess('定義正確!');
      } else {
        audio.sfxBonus();
        const nxt = findNextRatioSlot(solvedSlots);
        if (nxt) setActiveRatioSlot(nxt);
      }
    } else {
      audio.sfxError();
      const gameOver = applyQuestionPenalty(480);
      setWrongBtnKey(denKey);
      setWrongRatioIdx(idx);
      setConceptTip({ text: spec.tip, id: Date.now() });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        setTimeout(() => {
          setFeedbackAnim('');
          setWrongBtnKey(null);
          setWrongRatioIdx(null);
          setRatioSlots(prev => prev.map((s, i) => i === idx ? { num: null, den: null, solved: false } : s));
          setActiveRatioSlot({ idx, part: pickOrder === 'den' ? 'den' : 'num' });
        }, 400);
      }
    }
  };

  const handleInputKey = (key) => {
    if (gameState !== 'playing' || !question || stage !== 'ratio' || isLockedSuccess || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide(false);
    const curTarget = (!ratioSlots[activeRatioSlot.idx]?.solved && !ratioSlots[activeRatioSlot.idx]?.[activeRatioSlot.part])
      ? activeRatioSlot
      : findNextRatioSlot(ratioSlots);
    if (!curTarget) return;
    const { idx, part } = curTarget;
    const otherPart = part === 'num' ? 'den' : 'num';
    const curPair = ratioSlots[idx];
    if (curPair[otherPart] === key) {
      audio.sfxClick();
      setRatioSlots(prev => prev.map((s, i) => i === idx ? { ...s, [otherPart]: null } : s));
      setActiveRatioSlot({ idx, part: otherPart });
      return;
    }
    const nextPair = { ...curPair, [part]: key };
    const draftSlots = ratioSlots.map((s, i) => i === idx ? nextPair : s);
    setRatioSlots(draftSlots);
    if (nextPair.num && nextPair.den) {
      evaluateRatioPair(idx, nextPair.num, nextPair.den, draftSlots);
    } else {
      audio.sfxSelect();
      setActiveRatioSlot({ idx, part: otherPart });
    }
  };

  const maxCoord = question ? Math.max(Math.abs(question.xVal), Math.abs(question.yVal)) : 4;
  const gridRange = maxCoord <= 3 ? 4 : 5;
  const GRID_STEP = maxCoord <= 3 ? 52 : 42;
  const GRID_ORIGIN = 270;
  const gridExtent = gridRange * GRID_STEP;
  const gridTicks = Array.from({ length: gridRange * 2 + 1 }, (_, idx) => idx - gridRange);
  const toSvgPt = (gx, gy) => ({ x: GRID_ORIGIN + gx * GRID_STEP, y: GRID_ORIGIN - gy * GRID_STEP });

  const getGridFromPointer = (clientX, clientY, requireInside = false) => {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    if (requireInside && (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom)) {
      return null;
    }
    const size = Math.min(rect.width, rect.height);
    const left = rect.left + (rect.width - size) / 2;
    const top = rect.top + (rect.height - size) / 2;
    const vx = ((clientX - left) / size) * 540;
    const vy = ((clientY - top) / size) * 540;
    const gx = Math.max(-gridRange, Math.min(gridRange, Math.round((vx - GRID_ORIGIN) / GRID_STEP)));
    const gy = Math.max(-gridRange, Math.min(gridRange, Math.round((GRID_ORIGIN - vy) / GRID_STEP)));
    return { x: gx, y: gy };
  };

  const commitGridP = (pt) => {
    if (!question || !pt) return;
    if (pt.x === question.xVal && pt.y === question.yVal) {
      if (showGuide) dismissGuide(false);
      audio.sfxSelect();
      setConceptTip(null);
      setStage(question.phase >= 1 ? 'pickR' : 'ratio');
    } else if (pt.x !== 0 || pt.y !== 0) {
      if (question.phase >= 1) {
        audio.sfxError();
        const gameOver = applyQuestionPenalty(420);
        setFeedbackAnim('animate-shake');
        if (!gameOver) setTimeout(() => setFeedbackAnim(''), 340);
      }
      setConceptTip({
        text: `目標在 (${question.xVal}, ${question.yVal})，目前停在 (${pt.x}, ${pt.y})`,
        id: Date.now()
      });
    }
  };

  // 手指決定落點，僅把讀數移至指尖上方。點選、拖點與拖膠囊共用同一座標系。
  const startGridDrag = (e, chip) => {
    if (isLockedSuccess) { handleConfirmSkip(); return; }
    if (gameState !== 'playing' || !question || stage !== 'drag' || isAutoLocating || (!isRelaxMode && lives <= 0)) return;
    const finish = () => { setDragCoordChip(null); setIsDraggingP(false); };
    const preview = ev => {
      const pt = getGridFromPointer(ev.clientX, ev.clientY, true);
      if (pt) setCurP(pt);
      if (chip || ev.pointerType === 'touch') {
        setDragCoordChip({
          clientX: Math.max(54, Math.min(window.innerWidth - 54, ev.clientX)),
          clientY: Math.max(24, ev.clientY - (ev.pointerType === 'touch' ? 54 : 28)),
          overGrid: !!pt, point: pt
        });
      }
    };
    if (!beginDrag(e, {
      move: preview,
      cancel: () => { finish(); setCurP(curP); },
      commit: ev => {
        finish();
        const pt = getGridFromPointer(ev.clientX, ev.clientY, true);
        setCurP(pt || curP);
        if (pt) commitGridP(pt);
      }
    })) return;
    if (showGuide) dismissGuide(false);
    setIsDraggingP(!chip);
    preview(e);
  };

  // 第 2 步（ratio）：純點擊圖上 x / y / r 標籤填入分子／分母框
  const handleTagClick = (e, key) => {
    if (gameState !== 'playing' || !question || stage !== 'ratio' || isLockedSuccess || (!isRelaxMode && lives <= 0)) return;
    e.stopPropagation();
    audio.init();
    handleInputKey(key);
  };

  const getDisplayVal = (key) => !question ? '' : key === 'x' ? question.xVal : key === 'y' ? question.yVal : question.rVal;

  const pLocked = stage !== 'drag';
  const activeCoord = stage === 'drag' ? curP : { x: question?.xVal ?? 0, y: question?.yVal ?? 0 };
  const hasVector = activeCoord.x !== 0 || activeCoord.y !== 0;
  const svgP = toSvgPt(activeCoord.x, activeCoord.y);
  const svgFootX = { x: svgP.x, y: GRID_ORIGIN };
  const svgFootY = { x: GRID_ORIGIN, y: svgP.y };
  const curR2 = activeCoord.x * activeCoord.x + activeCoord.y * activeCoord.y;
  const curRInt = Math.round(Math.sqrt(curR2));
  const curRLabel = stage === 'pickR' ? '?' : (pLocked && question?.rVal ? question.rVal : (curRInt * curRInt === curR2 ? String(curRInt) : `√${curR2}`));
  let thetaRad = hasVector ? Math.atan2(activeCoord.y, activeCoord.x) : 0;
  if (thetaRad < 0 && hasVector) thetaRad += Math.PI * 2;
  const isPosXAxis = hasVector && activeCoord.x > 0 && activeCoord.y === 0;
  const rPxLen = Math.hypot(svgP.x - GRID_ORIGIN, svgP.y - GRID_ORIGIN);
  const arcR = Math.min(34, Math.max(18, rPxLen * 0.26));
  const arcEnd = { x: GRID_ORIGIN + arcR * Math.cos(thetaRad), y: GRID_ORIGIN - arcR * Math.sin(thetaRad) };
  const largeArc = thetaRad > Math.PI ? 1 : 0;
  const angleArcPath = (hasVector && !isPosXAxis) ? `M ${GRID_ORIGIN + arcR} ${GRID_ORIGIN} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEnd.x} ${arcEnd.y}` : '';
  const angleSectorPath = (hasVector && !isPosXAxis) ? `M ${GRID_ORIGIN} ${GRID_ORIGIN} L ${GRID_ORIGIN + arcR} ${GRID_ORIGIN} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEnd.x} ${arcEnd.y} Z` : '';
  const thetaLabelPt = hasVector ? (
    isPosXAxis
      ? { x: GRID_ORIGIN + arcR + 8, y: GRID_ORIGIN - 14 }
      : { x: GRID_ORIGIN + (arcR + 14) * Math.cos(thetaRad / 2), y: GRID_ORIGIN - (arcR + 14) * Math.sin(thetaRad / 2) }
  ) : null;
  const isPureSym = Boolean(question && question.phase === 2 && !isLockedSuccess);
  const isSuccessKey = (k) => Boolean(isLockedSuccess && question && (question.targetSpecs || []).some(sp => sp.numKey === k || sp.denKey === k));
  const getSimplifiedForSpec = (spec) => {
    if (!question || !spec) return null;
    const { xVal, yVal, rVal } = question;
    const num = spec.numKey === 'x' ? xVal : yVal;
    if (spec.denKey === 'r') {
      if (num === 0) return '0';
      if (question.isAxis) return num > 0 ? '1' : '-1';
      if (Math.abs(xVal) === Math.abs(yVal) && rVal.includes('√2')) {
        return num < 0 ? '-√2/2' : '√2/2';
      }
      return `${num}/${rVal}`;
    }
    if (yVal === 0) return '0';
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
    const ay = Math.abs(yVal), ax = Math.abs(xVal);
    const g = gcd(ay, ax);
    const neg = (yVal * xVal) < 0;
    const sn = ay / g, sd = ax / g;
    return sd === 1 ? `${neg ? '-' : ''}${sn}` : `${neg ? '-' : ''}${sn}/${sd}`;
  };
  const targetSvgP = question ? toSvgPt(question.xVal, question.yVal) : null;
  const showTargetRing = stage === 'drag' && question && question.phase === 0 && progress === 0;
  // P(x, y) 膠囊永遠朝遠離原點的外側偏移並夾在畫板邊界內
  const pTagOffsetX = activeCoord.x >= 0 ? 52 : -52;
  const pTagOffsetY = activeCoord.y >= 0 ? -32 : 32;
  const pTagX = Math.max(54, Math.min(486, svgP.x + pTagOffsetX));
  const pTagY = Math.max(26, Math.min(514, svgP.y + pTagOffsetY));

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">

      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-2.5 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-cyan-100 border-4 border-cyan-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">🎯</div>
            <h2 className="text-2xl font-black text-indigo-950 tracking-wide">坐標網格建築師</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              在坐標網格上拖曳藍點 <span className="text-cyan-600 font-black">P(x, y)</span> 建構直角三角形，推導動徑 <span className="text-amber-600 font-black">r</span> 與廣義角三角比！
            </p>
            <div className="text-xs font-black text-cyan-700 bg-cyan-50 border border-cyan-200 rounded-full px-3 py-1 inline-block">x · y · r</div>
          </div>
          <CompactStarPills starsThreshold={starsThreshold} livesMode maxLives={maxLives} />
          <div className="w-full space-y-2">
            <FractionOrderButtons onStartWithOrder={startGame} />
            <button onClick={onBackToMap} className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600">返回聖域地圖</button>
          </div>
        </div>
      )}

      {gameState === 'playing' && question && (
        <div className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
          <GameHUD
            progress={progress}
            starsThreshold={starsThreshold}
            lives={lives}
            maxLives={maxLives}
            healStreak={healStreak}
            healTarget={healTarget}
            onManualEnd={finishNow}
            onOpenGuide={openGuide}
          />

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-indigo-950 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${isLockedSuccess ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={progress >= starsThreshold[1] ? 2 : progress >= starsThreshold[0] ? 1 : 0} labels={['拖點建構 P(x,y) → 填比值', '自動定位 P(x,y) → 填動徑 r → 比值', '自動定位＋純符號 x/y/r → 定義盲測']} />
            <div data-coach="lv10-prompt" className="bg-gradient-to-r from-cyan-600 to-indigo-700 min-h-[50px] py-1.5 px-3 flex justify-between items-center gap-2 text-white border-b-2 border-indigo-900 shrink-0">
              <div className="flex-1 flex items-center gap-2 min-w-0">
                {stage === 'drag' && (
                  isAutoLocating ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-black bg-cyan-300/20 border border-cyan-200/50 text-cyan-100 px-2.5 py-0.5 rounded-xl whitespace-nowrap">✨ 自動定位</span>
                      <span className="bg-slate-900/90 border-2 border-cyan-300 px-3 py-0.5 rounded-xl font-mono font-black text-sm text-cyan-200 shadow-sm">
                        P({question.xVal}, {question.yVal})
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-black">拖曳坐標</span>
                      <button
                        type="button"
                        data-coach="lv10-coord-chip"
                        onPointerDown={e => startGridDrag(e, true)}
                        className={`bg-slate-900/90 border-2 border-cyan-300 px-2.5 py-0.5 rounded-xl font-mono font-black text-sm text-cyan-200 shadow-[0_3px_10px_rgba(34,211,238,0.35)] cursor-grab active:cursor-grabbing active:scale-95 touch-none select-none transition-transform ${dragCoordChip ? 'opacity-45 scale-95' : 'hover:scale-105'}`}
                      >
                        ({question.xVal}, {question.yVal})
                      </button>
                      <span className="text-xs font-bold text-cyan-100/90">進網格</span>
                    </div>
                  )
                )}
                {stage === 'pickR' && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-black">已知 P({question.xVal}, {question.yVal})，點選下方</span>
                    <span className="bg-amber-400 text-amber-950 px-2 py-0.5 rounded-lg font-mono font-black text-xs sm:text-sm">r = ?</span>
                  </div>
                )}
                {stage === 'ratio' && (
                  <div className="text-xs sm:text-sm font-black text-cyan-50 truncate">
                    {isLockedSuccess
                      ? `P(${question.xVal}, ${question.yVal}), r=${question.rVal} — 雙比值定義完成！`
                      : `點選 x、y、r 填入兩組比值`}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-black bg-white/20 px-2 py-0.5 rounded-lg border border-white/35 whitespace-nowrap">
                  {question.quad === 0 ? '坐標軸上' : `第 ${['I', 'II', 'III', 'IV'][question.quad - 1]} 象限`}
                </span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <SuccessBadge show={isLockedSuccess} />
                </span>
              </div>
            </div>

            {/* 繪圖區頂部：滿寬大字體雙比值公式填空列（grid-cols-2 固定寬度零位移＋每組獨立打勾 ✓） */}
            <div data-coach="lv10-ratio-box" className="bg-cyan-50/90 border-b border-cyan-200/90 px-2 py-2 shrink-0 grid grid-cols-2 divide-x divide-cyan-200 items-center">
              {(question.targetSpecs || []).map((spec, idx) => {
                const pair = ratioSlots[idx] || { num: null, den: null, solved: false };
                const isWrong = wrongRatioIdx === idx;
                return (
                  <div key={spec.func} className={`flex items-center justify-center gap-1.5 font-serif font-black text-sm sm:text-base transition-opacity ${stage === 'ratio' || pair.solved ? 'opacity-100' : 'opacity-60'}`}>
                    <span className={pair.solved ? 'text-emerald-700' : 'text-indigo-950'}>{spec.func} θ =</span>
                    <div className="inline-flex flex-col items-center leading-none">
                      {['num', 'den'].map((part, pIdx) => {
                        const kVal = pair[part];
                        const isFocused = stage === 'ratio' && !pair.solved && !isLockedSuccess && activeRatioSlot.idx === idx && activeRatioSlot.part === part && !kVal;
                        return (
                          <React.Fragment key={part}>
                            {pIdx === 1 && <div className={`w-[66px] h-[2px] my-1 transition-colors ${pair.solved ? 'bg-emerald-500' : 'bg-slate-500'}`} />}
                            <button
                              type="button"
                              onClick={() => {
                                if (stage !== 'ratio' || pair.solved || isLockedSuccess) return;
                                audio.sfxClick();
                                if (kVal) {
                                  setRatioSlots(prev => prev.map((s, i) => i === idx ? { ...s, [part]: null } : s));
                                }
                                setActiveRatioSlot({ idx, part });
                              }}
                              className={`w-[66px] h-[26px] px-1 rounded-lg border-2 font-black inline-flex items-center justify-center text-xs whitespace-nowrap transition-colors ${
                                pair.solved
                                  ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                                  : isWrong
                                  ? 'border-rose-500 bg-rose-100 text-rose-800 animate-shake'
                                  : kVal
                                  ? 'border-cyan-500 bg-cyan-100 text-cyan-900'
                                  : isFocused
                                  ? 'border-amber-400 bg-amber-100 text-amber-900 font-sans animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                                  : 'border-dashed border-slate-300 bg-white text-slate-400 font-sans'
                              }`}
                            >
                              {kVal ? (isPureSym ? kVal : <SqrtText text={`${kVal}(${getDisplayVal(kVal)})`} />) : (part === 'num' ? '分子' : '分母')}
                            </button>
                          </React.Fragment>
                        );
                      })}
                    </div>
                    <span className="w-5 h-5 inline-flex items-center justify-center shrink-0">
                      {pair.solved && (
                        <span className="w-5 h-5 rounded-full bg-emerald-500 text-white text-[11px] font-sans font-black inline-flex items-center justify-center shadow-sm animate-jelly">✓</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            <div data-board="main" onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-white flex items-center justify-center overflow-hidden">
              <HintBanner tip={conceptTip} />
              <svg
                ref={svgRef}
                data-coach="lv10-tri"
                viewBox="0 0 540 540"
                preserveAspectRatio="xMidYMid meet"
                onPointerDown={e => startGridDrag(e, false)}
                className={`w-full h-full object-contain select-none touch-none ${stage === 'drag' && !isAutoLocating ? 'cursor-crosshair' : ''}`}
              >
                {/* 動態縮放整數格線 */}
                {gridTicks.map(i => (
                  <React.Fragment key={i}>
                    <line x1={GRID_ORIGIN + i * GRID_STEP} y1={GRID_ORIGIN - gridExtent} x2={GRID_ORIGIN + i * GRID_STEP} y2={GRID_ORIGIN + gridExtent} stroke={i === 0 ? '#64748b' : '#e2e8f0'} strokeWidth={i === 0 ? '2.5' : '1.2'} />
                    <line x1={GRID_ORIGIN - gridExtent} y1={GRID_ORIGIN - i * GRID_STEP} x2={GRID_ORIGIN + gridExtent} y2={GRID_ORIGIN - i * GRID_STEP} stroke={i === 0 ? '#64748b' : '#e2e8f0'} strokeWidth={i === 0 ? '2.5' : '1.2'} />
                    {i !== 0 && (
                      <>
                        <text x={GRID_ORIGIN + i * GRID_STEP} y={GRID_ORIGIN + 19} fill={(isDraggingP || dragCoordChip?.overGrid) && curP.x === i ? '#0284c7' : '#64748b'} fontSize={(isDraggingP || dragCoordChip?.overGrid) && curP.x === i ? '23' : '20'} fontWeight="bold" textAnchor="middle">{i}</text>
                        <text x={GRID_ORIGIN - 14} y={GRID_ORIGIN - i * GRID_STEP + 5} fill={(isDraggingP || dragCoordChip?.overGrid) && curP.y === i ? '#0284c7' : '#64748b'} fontSize={(isDraggingP || dragCoordChip?.overGrid) && curP.y === i ? '23' : '20'} fontWeight="bold" textAnchor="end">{i}</text>
                      </>
                    )}
                  </React.Fragment>
                ))}
                <text x={GRID_ORIGIN + gridExtent + 14} y={GRID_ORIGIN + 5} fill="#64748b" fontSize="20" fontWeight="bold">x</text>
                <text x={GRID_ORIGIN + 6} y={GRID_ORIGIN - gridExtent - 12} fill="#64748b" fontSize="20" fontWeight="bold">y</text>

                {/* 拖曳對位十字準線（手機觸控防指腹遮擋輔助） */}
                {(isDraggingP || dragCoordChip?.overGrid) && stage === 'drag' && (
                  <g className="pointer-events-none">
                    <line x1={svgP.x} y1={GRID_ORIGIN - gridExtent} x2={svgP.x} y2={GRID_ORIGIN + gridExtent} stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />
                    <line x1={GRID_ORIGIN - gridExtent} y1={svgP.y} x2={GRID_ORIGIN + gridExtent} y2={svgP.y} stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="4 4" opacity="0.7" />
                  </g>
                )}

                {/* Phase 0 目標瞄準圈（Phase 1/2 隱藏） */}
                {showTargetRing && targetSvgP && (
                  <g data-coach="lv10-target-dot" className="pointer-events-none">
                    <circle cx={targetSvgP.x} cy={targetSvgP.y} r="22" fill="rgba(16, 185, 129, 0.14)" stroke="#10b981" strokeWidth="2.5" strokeDasharray="5 4" />
                    <circle cx={targetSvgP.x} cy={targetSvgP.y} r="6" fill="#10b981" opacity="0.7" />
                  </g>
                )}

                {hasVector && !pLocked && (
                  <g pointerEvents="none">
                    <path d={`M ${GRID_ORIGIN} ${svgP.y} H ${svgP.x} V ${GRID_ORIGIN}`} fill="none" stroke="#4386ab" strokeWidth="2.2" strokeDasharray="4 6" />
                    <circle cx={svgP.x} cy={GRID_ORIGIN} r="4" fill="#1f75a5"/>
                    <circle cx={GRID_ORIGIN} cy={svgP.y} r="4" fill="#a15c13"/>
                  </g>
                )}
                {/* 始邊 (正向 x 軸) */}
                <line x1={GRID_ORIGIN} y1={GRID_ORIGIN} x2={GRID_ORIGIN + gridExtent} y2={GRID_ORIGIN} stroke="#ef4444" strokeWidth="5" strokeLinecap="round" opacity="0.55" />

                {/* 拖曳階段僅顯示細導引線，避免突然長出全部標籤；鎖定後才柔和生長出直角三角形 */}
                {hasVector && !pLocked && (
                  <line x1={GRID_ORIGIN} y1={GRID_ORIGIN} x2={svgP.x} y2={svgP.y} stroke="#38bdf8" strokeWidth="3" strokeDasharray="6 5" strokeLinecap="round" opacity="0.85" />
                )}

                {hasVector && pLocked && (
                  <g key={question.key}>
                    <g className="animate-lv10-fade" style={{ animationDelay: '100ms' }}>
                      <line x1={svgP.x} y1={svgP.y} x2={svgFootX.x} y2={svgFootX.y} stroke={isSuccessKey('y') ? '#10b981' : '#94a3b8'} strokeWidth={isSuccessKey('y') ? '4.5' : '2.5'} strokeDasharray={isSuccessKey('y') ? undefined : '5 5'} />
                      <line x1={GRID_ORIGIN} y1={GRID_ORIGIN} x2={svgFootX.x} y2={GRID_ORIGIN} stroke={isSuccessKey('x') ? '#10b981' : 'transparent'} strokeWidth={isSuccessKey('x') ? '4.5' : '0'} strokeLinecap="round" />
                      <line x1={svgP.x} y1={svgP.y} x2={svgFootY.x} y2={svgFootY.y} stroke="#94a3b8" strokeWidth="2.5" strokeDasharray="5 5" opacity={isLockedSuccess ? '0.35' : '1'} />
                      <path d={angleSectorPath} fill="rgba(251, 191, 36, 0.16)" stroke="none" />
                      <path d={angleArcPath} fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
                      {thetaLabelPt && (
                        <text x={thetaLabelPt.x} y={thetaLabelPt.y} fill="#b45309" fontSize="16" fontWeight="900" fontFamily="serif" fontStyle="italic" textAnchor="middle" dominantBaseline="middle">θ</text>
                      )}
                    </g>

                    <line
                      x1={GRID_ORIGIN} y1={GRID_ORIGIN} x2={svgP.x} y2={svgP.y}
                      stroke={isSuccessKey('r') ? '#10b981' : '#f59e0b'} strokeWidth={isSuccessKey('r') ? '8.5' : '7.5'} strokeLinecap="round"
                      className={`animate-lv10-ray ${stage === 'ratio' ? 'cursor-grab active:cursor-grabbing' : ''}`}
                      onClick={(e) => handleTagClick(e, 'r')}
                    />

                    {/* r 標籤（pickR 階段變身為虛線吸附定點；ratio 階段可點擊填入） */}
                    <g
                      ref={rDropRef}
                      data-coach="lv10-r-drop"
                      transform={`translate(${(GRID_ORIGIN + svgP.x) / 2}, ${(GRID_ORIGIN + svgP.y) / 2})`}
                      className={`animate-lv10-fade ${stage === 'ratio' ? 'cursor-pointer' : ''} ${rSnapFlash ? 'animate-pulse' : ''}`}
                      style={{ animationDelay: '160ms' }}
                      onClick={(e) => handleTagClick(e, 'r')}
                    >
                      <rect x="-39" y="-27" width="78" height="54" fill="transparent" />
                      <rect
                        x={isPureSym ? '-22' : '-40'} y="-16" width={isPureSym ? '44' : '80'} height="32" rx="11"
                        fill={stage === 'pickR' ? '#fffbeb' : (isSuccessKey('r') || rSnapFlash ? '#10b981' : 'white')}
                        stroke={stage === 'pickR' ? '#f59e0b' : (isSuccessKey('r') || rSnapFlash ? '#059669' : '#f59e0b')}
                        strokeWidth={stage === 'pickR' ? '3' : (isSuccessKey('r') || rSnapFlash ? '3.5' : '2.5')}
                        strokeDasharray={stage === 'pickR' ? '5 3' : undefined}
                      />
                      {isPureSym && stage !== 'pickR' ? (
                        <text x="0" y="1" fill={isSuccessKey('r') ? '#ffffff' : '#b45309'} fontSize="20" fontWeight="900" fontFamily="serif" fontStyle="italic" textAnchor="middle" dominantBaseline="middle">r</text>
                      ) : stage !== 'pickR' && curRLabel.includes('√') ? (() => {
                        const sqrtIdx = curRLabel.indexOf('√');
                        const coef = curRLabel.slice(0, sqrtIdx);
                        const rad = curRLabel.slice(sqrtIdx + 1);
                        const fg = isSuccessKey('r') || rSnapFlash ? '#ffffff' : '#b45309';
                        const prefixX = coef ? -22 : -19;
                        const tickOffset = coef ? -4 : -5;
                        const radX = rad.length > 1 ? tickOffset + 22.5 : tickOffset + 17.5;
                        const lineEnd = rad.length > 1 ? tickOffset + 35 : tickOffset + 24;
                        return (
                          <g>
                            <text x={prefixX} y="1" fill={fg} fontSize="16.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle">r={coef}</text>
                            <path d={`M ${tickOffset} 1.5 L ${tickOffset + 2.4} 0 L ${tickOffset + 5} 7.5 L ${tickOffset + 9.6} -7.5 L ${lineEnd} -7.5`} fill="none" stroke={fg} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            <text x={radX} y="2" fill={fg} fontSize="16" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{rad}</text>
                          </g>
                        );
                      })() : (
                        <text x="0" y="1" fill={isSuccessKey('r') || rSnapFlash ? '#ffffff' : '#b45309'} fontSize="17.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle">
                          {stage === 'pickR' ? 'r = ?' : `r=${curRLabel}`}
                        </text>
                      )}
                    </g>

                    {/* x 標籤（外推 ±27 避開 X 軸刻度） */}
                    <g
                      data-coach="lv10-demo-tag"
                      transform={`translate(${svgFootX.x}, ${GRID_ORIGIN + (activeCoord.y >= 0 ? 27 : -27)})`}
                      className={`animate-lv10-fade ${stage === 'ratio' ? 'cursor-pointer' : ''}`}
                      style={{ animationDelay: '200ms' }}
                      onClick={(e) => handleTagClick(e, 'x')}
                    >
                      <rect x="-39" y="-27" width="78" height="54" fill="transparent" />
                      <rect x={isPureSym ? '-22' : '-36'} y="-16" width={isPureSym ? '44' : '72'} height="32" fill={isSuccessKey('x') ? '#10b981' : 'white'} stroke={isSuccessKey('x') ? '#059669' : '#2563eb'} strokeWidth={isSuccessKey('x') ? '3.5' : '2.5'} rx="10" />
                      <text x="0" y="1" fill={isSuccessKey('x') ? '#ffffff' : '#1d4ed8'} fontSize={isPureSym ? '20' : '17.5'} fontWeight="900" fontFamily={isPureSym ? 'serif' : undefined} fontStyle={isPureSym ? 'italic' : undefined} textAnchor="middle" dominantBaseline="middle">{isPureSym ? 'x' : `x=${activeCoord.x}`}</text>
                    </g>

                    {/* y 標籤（外推 ±46 避開 Y 軸刻度） */}
                    <g
                      transform={`translate(${GRID_ORIGIN + (activeCoord.x >= 0 ? -46 : 46)}, ${svgFootY.y})`}
                      className={`animate-lv10-fade ${stage === 'ratio' ? 'cursor-pointer' : ''}`}
                      style={{ animationDelay: '220ms' }}
                      onClick={(e) => handleTagClick(e, 'y')}
                    >
                      <rect x="-39" y="-27" width="78" height="54" fill="transparent" />
                      <rect x={isPureSym ? '-22' : '-36'} y="-16" width={isPureSym ? '44' : '72'} height="32" fill={isSuccessKey('y') ? '#10b981' : 'white'} stroke={isSuccessKey('y') ? '#059669' : '#ef4444'} strokeWidth={isSuccessKey('y') ? '3.5' : '2.5'} rx="10" />
                      <text x="0" y="1" fill={isSuccessKey('y') ? '#ffffff' : '#b91c1c'} fontSize={isPureSym ? '20' : '17.5'} fontWeight="900" fontFamily={isPureSym ? 'serif' : undefined} fontStyle={isPureSym ? 'italic' : undefined} textAnchor="middle" dominantBaseline="middle">{isPureSym ? 'y' : `y=${activeCoord.y}`}</text>
                    </g>
                  </g>
                )}

                {/* 藍點 P（外側避讓膠囊） */}
                <g transform={`translate(${svgP.x}, ${svgP.y})`}>
                  {stage === 'drag' && !isAutoLocating && !isDraggingP && !dragCoordChip && (
                    <circle cx="0" cy="0" r="22" fill="none" stroke="#38bdf8" strokeWidth="3" className="animate-ping" opacity="0.65" />
                  )}
                  <circle cx="0" cy="0" r="15" fill={isDraggingP || dragCoordChip?.overGrid ? '#0284c7' : '#3b82f6'} stroke="#ffffff" strokeWidth="3" />
                </g>
                <g transform={`translate(${pTagX}, ${pTagY})`} className="pointer-events-none">
                  <rect x="-46" y="-14" width="92" height="28" fill="#0f172a" rx="10" stroke="#38bdf8" strokeWidth="2" />
                  <text x="0" y="1" fill="#ffffff" fontSize="16" fontWeight="900" textAnchor="middle" dominantBaseline="middle">
                    P({isAutoLocating ? question.xVal : Math.round(activeCoord.x)}, {isAutoLocating ? question.yVal : Math.round(activeCoord.y)})
                  </text>
                </g>
              </svg>
            </div>

            {/* 統一貼底滿寬深色機台條（對齊 Lv.2/3/15~18，不遮圖且階段切換 0px 零位移） */}
            <div className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2 shrink-0">
              {stage === 'pickR' ? (
                <div data-coach="lv10-r-opts" className="h-[46px] grid grid-cols-4 gap-2">
                  {question.rOptions.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => { audio.init(); handlePickR(opt); }}
                      className={`h-full bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-mono font-black rounded-xl shadow active:scale-95 text-sm sm:text-base flex items-center justify-center select-none cursor-pointer transition-all hover:brightness-105 ${wrongBtnKey === opt.label ? 'btn-wrong-flash' : ''}`}
                    >
                      <span className="inline-flex items-center gap-0.5">r = <SqrtText text={opt.label} /></span>
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  onClick={isLockedSuccess ? handleConfirmSkip : undefined}
                  className={`h-[46px] flex items-center justify-center text-xs sm:text-sm font-bold transition-colors ${
                    isLockedSuccess ? 'text-emerald-300 cursor-pointer' : 'text-slate-300'
                  }`}
                >
                  {isLockedSuccess
                    ? '✓ 雙比值完成！輕點畫板繼續 ▸'
                    : stage === 'drag'
                    ? (isAutoLocating ? `✨ 正在定位點 P(${question.xVal}, ${question.yVal})…` : `👆 拖曳藍點至目標坐標 (${question.xVal}, ${question.yVal})`)
                    : '👆 點擊圖上 x、y、r 標籤，完成兩組三角比'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* P0 拖曳 P(x, y) 坐標點浮動膠囊 */}
      {typeof document !== 'undefined' && ReactDOM.createPortal(
        <>
          {dragCoordChip && question && (
            <div
              className="fixed z-[150] pointer-events-none -translate-x-1/2 -translate-y-1/2 px-3 py-1 rounded-xl bg-slate-900/95 border-2 border-cyan-300 text-cyan-200 font-mono font-black text-sm shadow-2xl"
              style={{ left: dragCoordChip.clientX, top: dragCoordChip.clientY }}
            >
              P({dragCoordChip.point?.x ?? question.xVal}, {dragCoordChip.point?.y ?? question.yVal})
            </div>
          )}
        </>,
        document.body
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={9} practiceSec={practiceSec}
          score={finalScore}
          baseScore={baseScore}
          earnedStars={earnedStars}
          correctCount={correctCount} correctedCount={correctedCount}
          wrongCount={wrongCount}
          lives={lives}
          progress={progress}
          targetTotal={starsThreshold[2]}
          elapsedSec={elapsedSec}
          lifeBonus={lifeBonus}
          accuracyBonus={accuracyBonus}
          speedBonus={speedBonus}
          accentClass="text-cyan-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={() => startGame(pickOrder)}
          onBackToMap={onBackToMap}
        />
      )}

      <CoachOverlay
        containerRef={containerRef}
        active={guideMode === 'manual' || (showGuide && gameState === 'playing')}
        mode={guideMode || 'spotlight'}
        onDismiss={dismissGuide}
        steps={guideMode === 'manual' ? (
          question?.phase === 0 ? [
            { text: '拖曳題目上的 (x, y) 坐標膠囊（或直接在網格上）至對應整數格點放開。' },
            { text: '依三角比定義（sin=y/r、cos=x/r、tan=y/x）依序點擊圖上的 x、y、r 標籤填入分子與分母格。' }
          ] : [
            { text: '第二、三階段藍點 P(x, y) 會自動射出定位至目標格點。' },
            { text: '依 r = √(x² + y²) 點選正確的 r 膠囊填入動徑 r = ?。' },
            { text: '依三角比定義（sin=y/r、cos=x/r、tan=y/x）依序點擊圖上的 x、y、r 標籤填入分子與分母格。' }
          ]
        ) : stage === 'pickR' ? [
          {
            targets: [
              { id: 'lv10-r-opts', shape: 'pill', pad: 8 },
              { id: 'lv10-r-drop', shape: 'pill', pad: 12 }
            ],
            target: 'lv10-r-opts',
            tap: false,
            text: '依 r = √(x² + y²) 請點選正確的 r 膠囊填入動徑 r = ?！',
            shape: 'pill',
            pad: 8
          }
        ] : stage === 'ratio' ? [
          {
            target: 'lv10-tri',
            text: '圖上已標出橫坐標 x、縱坐標 y 與動徑 r，先看清各自對應的數值與正負號！',
            shape: 'circle',
            pad: 8,
            tap: false,
            placement: 'bottom'
          },
          {
            targets: [
              { id: 'lv10-demo-tag', shape: 'pill', pad: 10 },
              { id: 'lv10-ratio-box', shape: 'pill', pad: 10 }
            ],
            target: 'lv10-demo-tag',
            tap: false,
            placement: 'bottom',
            text: '請依序點擊圖上的 x、y 或 r 標籤填入「分子 / 分母」框！',
            shape: 'pill',
            pad: 10
          }
        ] : [
          {
            targets: [
              { id: 'lv10-coord-chip', shape: 'pill', pad: 8 },
              showTargetRing
                ? { id: 'lv10-target-dot', shape: 'circle', pad: 12 }
                : { id: 'lv10-tri', shape: 'circle', pad: 6 }
            ],
            target: 'lv10-coord-chip',
            drag: true,
            text: showTargetRing
              ? '按住題目上的坐標膠囊，直接拖進網格目標點放開（也可直接在網格拖曳）！'
              : '按住題目上的坐標膠囊，拖到網格對應的 (x, y) 整數格點放開！',
            shape: 'pill',
            pad: 8
          }
        ]}
      />
    </div>
  );
};

export { Level09 };
