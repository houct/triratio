import { AngleSteps } from '../../components/AngleSteps.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { FractionOrderButtons } from '../../components/FractionOrderButtons.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { SqrtText, formatRatioChain } from '../../components/MathText.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { generateLevel10Question } from './Level10Questions.js';

// ==================== 第 10 關組件：星象羅盤師（Lv.7 轉角 ＋ Lv.10 貼邊填定義） ====================
const LV11_NUM_CAPSULES = ['-√3', '-1', '0', '1', '√3', '√2', '2'];

const Level10 = ({ currentStars, onUpdateStars, onCompleteLevel, onBackToMap, hasSeenGuide = false, onMarkGuideSeen }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [2, 4, 6];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [pickOrder, setPickOrder] = useState('num');
  const [question, setQuestion] = useState(null);
  const [stage, setStage] = useState('rotate'); // 'rotate' | 'assign' | 'define'
  const [currentAngle, setCurrentAngle] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Step 2 (assign): 點選膠囊填入 x, y, r（支援預設 x→y→r 自動推進＋自行點框切換）
  const [assignedVals, setAssignedVals] = useState({ x: null, y: null, r: null });
  const [activeAssignSlot, setActiveAssignSlot] = useState('x');
  const [wrongSlotKey, setWrongSlotKey] = useState(null);

  // Step 3 (define): 點擊圖上 x, y, r 填入兩組分子／分母框
  const [ratioSlots, setRatioSlots] = useState([
    { num: null, den: null, solved: false },
    { num: null, den: null, solved: false }
  ]);
  const [activeRatioSlot, setActiveRatioSlot] = useState({ idx: 0, part: 'num' });
  const [wrongRatioIdx, setWrongRatioIdx] = useState(null);

  const [isLockedSuccess, setIsLockedSuccess] = useState(false);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [conceptTip, setConceptTip] = useState(null);
  const isAutoRotating = Boolean(question && question.phase > 0 && stage === 'rotate');
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey: question ? (isAutoRotating ? null : stage) : null,
    phase: question ? question.phase : 0,
    enabled: gameState === 'playing',
    finalStageKey: 'define'
  });

  const containerRef = useRef(null);
  const dialSvgRef = useRef(null);
  const assignXRef = useRef(null);
  const assignYRef = useRef(null);
  const assignRRef = useRef(null);
  const numSlotRef = useRef(null);
  const denSlotRef = useRef(null);
  const lastTickAngleRef = useRef(0);
  const lastAtanRef = useRef(0);
  const exactAngleRef = useRef(0);
  const isDraggingRef = useRef(false);
  const didDragRef = useRef(false);
  const dragStartPtRef = useRef(null);
  const justSolvedAtRef = useRef(0);
  const bagRef = useRef({ specialBag: [], funcBag: [], lastAngle: undefined, p1AxisDone: false });
  const pendingNextRef = useRef(null);
  const preferredAssignOrderRef = useRef(['x', 'y', 'r']);
  const currentAssignOrderRef = useRef([]);
  const autoRotateRafRef = useRef(0);
  const autoRotateTimerRef = useRef(0);

  const clearAutoRotate = () => {
    if (autoRotateRafRef.current) {
      cancelAnimationFrame(autoRotateRafRef.current);
      autoRotateRafRef.current = 0;
    }
    if (autoRotateTimerRef.current) {
      clearTimeout(autoRotateTimerRef.current);
      autoRotateTimerRef.current = 0;
    }
  };

  const handleConfirmSkip = () => {
    if (!pendingNextRef.current) return;
    if (Date.now() - justSolvedAtRef.current < 260) return;
    const fn = pendingNextRef.current;
    pendingNextRef.current = null;
    audio.sfxClick();
    fn();
  };

  const width = 540, height = 540, origin = { x: 270, y: 270 }, R = 190;

  useEffect(() => { isDraggingRef.current = isDragging; }, [isDragging]);
  useEffect(() => {
    const preventTouchScroll = (e) => { if (isDraggingRef.current) e.preventDefault(); };
    document.addEventListener('touchmove', preventTouchScroll, { passive: false });
    return () => {
      document.removeEventListener('touchmove', preventTouchScroll);
      clearAutoRotate();
    };
  }, []);

  // Phase 1 / Phase 2 開場自動旋轉終邊定位（停穩後直接進入 assign，且 r 已自動帶入）
  useEffect(() => {
    clearAutoRotate();
    if (gameState !== 'playing' || !question || question.phase === 0) return;
    let cancelled = false;
    const target = question.targetAngle;

    if (target === 0) {
      setCurrentAngle(0);
      autoRotateTimerRef.current = setTimeout(() => {
        if (cancelled) return;
        audio.sfxBonus();
        setStage('assign');
      }, 560);
      return () => {
        cancelled = true;
        clearAutoRotate();
      };
    }

    const duration = Math.max(620, Math.min(1050, Math.round((target / 360) * 850 + 400)));
    let startTs = 0;
    let lastStep30 = 0;

    const step = (ts) => {
      if (cancelled) return;
      if (!startTs) startTs = ts;
      const t = Math.min(1, (ts - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const cur = target * eased;
      const rounded = Math.round(cur);
      setCurrentAngle(rounded);
      const step30 = Math.floor(cur / 30);
      if (step30 > lastStep30) {
        lastStep30 = step30;
        audio.sfxTick();
      }
      if (t < 1) {
        autoRotateRafRef.current = requestAnimationFrame(step);
      } else {
        setCurrentAngle(target);
        exactAngleRef.current = target;
        lastTickAngleRef.current = target;
        autoRotateTimerRef.current = setTimeout(() => {
          if (cancelled) return;
          audio.sfxBonus();
          setStage('assign');
        }, 260);
      }
    };

    autoRotateTimerRef.current = setTimeout(() => {
      if (!cancelled) autoRotateRafRef.current = requestAnimationFrame(step);
    }, 160);

    return () => {
      cancelled = true;
      clearAutoRotate();
    };
  }, [gameState, question]);

  const nextQuestion = (curProg) => {
    clearAutoRotate();
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    const q = generateLevel10Question(phase, bagRef.current);
    setQuestion(q);
    setStage('rotate');
    setCurrentAngle(0);
    exactAngleRef.current = 0;
    lastTickAngleRef.current = 0;
    const preKey = q.preGivenKey || 'r';
    const preVal = preKey === 'x' ? q.xStr : preKey === 'y' ? q.yStr : q.rStr;
    const initialAssigned = { x: null, y: null, r: null, [preKey]: preVal };
    setAssignedVals(initialAssigned);
    currentAssignOrderRef.current = [];
    const firstEmpty = preferredAssignOrderRef.current.find(k => !initialAssigned[k]) || 'x';
    setActiveAssignSlot(firstEmpty);
    setWrongSlotKey(null);
    setRatioSlots([
      { num: null, den: null, solved: false },
      { num: null, den: null, solved: false }
    ]);
    setActiveRatioSlot({ idx: 0, part: pickOrder === 'den' ? 'den' : 'num' });
    setWrongRatioIdx(null);
    setIsLockedSuccess(false);
    pendingNextRef.current = null;
    setConceptTip(null);
  };

  const startGame = (order = pickOrder) => {
    setPickOrder(order);
    bagRef.current = { usedAngles: [], p0Quads: [], p1Quads: [], p1GivenBag: [], p2Axes: [], p2GivenModes: [], funcBag: [], lastAngle: undefined, lastP2Func: null };
    setFeedbackAnim('');
    setRatioSlots([
      { num: null, den: null, solved: false },
      { num: null, den: null, solved: false }
    ]);
    setActiveRatioSlot({ idx: 0, part: order === 'den' ? 'den' : 'num' });
    setWrongRatioIdx(null);
    setConceptTip(null);
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => { startGame('num'); }, []);

  const applyPenalty = (delayEndMs = 480) => recordWrong({ delayEndMs }).gameOver;

  // ==================== Step 1: 5° 拖曳終邊（轉到目標角自動鎖定） ====================
  const handleDialPointerDown = (e) => {
    if (isLockedSuccess) {
      handleConfirmSkip();
      return;
    }
    if (gameState !== 'playing' || stage !== 'rotate' || isAutoRotating || !dialSvgRef.current || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide(false);
    setIsDragging(true);
    didDragRef.current = false;
    dragStartPtRef.current = { x: e.clientX, y: e.clientY };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    const ctm = dialSvgRef.current.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const svgX = inv.a * e.clientX + inv.c * e.clientY + inv.e;
    const svgY = inv.b * e.clientX + inv.d * e.clientY + inv.f;
    lastAtanRef.current = Math.atan2(origin.y - svgY, svgX - origin.x) * (180 / Math.PI);
    exactAngleRef.current = currentAngle;
  };

  const handleDialPointerMove = (e) => {
    if (!isDragging || stage !== 'rotate' || !dialSvgRef.current) return;
    if (dragStartPtRef.current && Math.hypot(e.clientX - dragStartPtRef.current.x, e.clientY - dragStartPtRef.current.y) >= 6) {
      didDragRef.current = true;
    }
    const ctm = dialSvgRef.current.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const svgX = inv.a * e.clientX + inv.c * e.clientY + inv.e;
    const svgY = inv.b * e.clientX + inv.d * e.clientY + inv.f;
    const currentAtan = Math.atan2(origin.y - svgY, svgX - origin.x) * (180 / Math.PI);
    let diff = currentAtan - lastAtanRef.current;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    exactAngleRef.current += diff;
    lastAtanRef.current = currentAtan;
    const clamped = Math.max(-15, Math.min(360, exactAngleRef.current));
    const snapped = ((Math.round(clamped / 5) * 5) % 360 + 360) % 360;
    if (snapped !== lastTickAngleRef.current) {
      audio.sfxTick();
      lastTickAngleRef.current = snapped;
    }
    setCurrentAngle(snapped);
  };

  const handleDialPointerUp = (e) => {
    if (!isDragging) return;
    setIsDragging(false);
    try { e?.currentTarget?.releasePointerCapture?.(e.pointerId); } catch (_) {}
    const clamped = Math.max(-15, Math.min(360, exactAngleRef.current));
    const finalAngle = didDragRef.current ? ((Math.round(clamped / 5) * 5) % 360 + 360) % 360 : currentAngle;
    if (e.type !== 'pointercancel') checkAngle(finalAngle);
  };

  const stepAngle = delta => {
    if (isLockedSuccess || isDragging || stage !== 'rotate' || isAutoRotating || (!isRelaxMode && lives <= 0)) return;
    const angle = (currentAngle + delta + 360) % 360;
    setCurrentAngle(angle);
    audio.sfxTick();
    checkAngle(angle);
  };

  const checkAngle = angle => {
    if (stage === 'rotate' && question && angle === question.targetAngle) {
      if (showGuide) dismissGuide(false);
      audio.sfxBonus();
      setConceptTip(null);
      setFeedbackAnim('animate-correct');
      setStage('assign');
      setTimeout(() => setFeedbackAnim(''), 280);
    }
  };

  const handleDialClick = () => {
    if (isLockedSuccess) {
      handleConfirmSkip();
      return;
    }
    if (gameState !== 'playing' || stage !== 'rotate' || isAutoRotating || !question || didDragRef.current || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide(false);
    if (currentAngle === question.targetAngle) {
      checkAngle(currentAngle);
    } else {
      audio.sfxClick();
      setConceptTip({
        text: `請按住終邊旋轉至 ${question.targetAngle}°（${question.locationLabel}）！`,
        id: Date.now()
      });
    }
  };

  // ==================== Step 2: 7 膠囊個別對應 x, y, r ====================
  const getExpectedSlotVal = (slot) => !question ? '' : slot === 'x' ? question.xStr : slot === 'y' ? question.yStr : question.rStr;

  const attemptAssignSlot = (slot, val) => {
    if (gameState !== 'playing' || stage !== 'assign' || !question || assignedVals[slot] || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide(false);
    if (val === getExpectedSlotVal(slot)) {
      audio.sfxSelect();
      setConceptTip(null);
      setWrongSlotKey(null);
      if (!currentAssignOrderRef.current.includes(slot)) {
        currentAssignOrderRef.current.push(slot);
      }
      const nextAssigned = { ...assignedVals, [slot]: val };
      setAssignedVals(nextAssigned);
      if (nextAssigned.x && nextAssigned.y && nextAssigned.r) {
        if (question.phase === 0 && currentAssignOrderRef.current.length === 3) {
          preferredAssignOrderRef.current = [...currentAssignOrderRef.current];
        }
        audio.sfxBonus();
        setStage('define');
      } else {
        const nextEmpty = preferredAssignOrderRef.current.find(k => !nextAssigned[k]);
        if (nextEmpty) setActiveAssignSlot(nextEmpty);
      }
    } else {
      audio.sfxError();
      setWrongSlotKey(slot);
      setConceptTip({ text: question.assignTip, id: Date.now() });
      setFeedbackAnim('animate-shake');
      setTimeout(() => { setFeedbackAnim(''); setWrongSlotKey(null); }, 360);
    }
  };

  const findAssignSlot = (clientX, clientY) => {
    const hit = (el, slot) => {
      if (!el || assignedVals[slot]) return Infinity;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const d = Math.hypot(clientX - cx, clientY - cy);
      return d <= 56 ? d : Infinity;
    };
    const cands = [
      { slot: 'x', d: hit(assignXRef.current, 'x') },
      { slot: 'y', d: hit(assignYRef.current, 'y') },
      { slot: 'r', d: hit(assignRRef.current, 'r') }
    ].sort((a, b) => a.d - b.d);
    return cands[0].d < Infinity ? cands[0].slot : null;
  };

  const handleAssignChipClick = (val) => {
    if (gameState !== 'playing' || stage !== 'assign' || !question || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide(false);
    audio.init();
    if (activeAssignSlot && !assignedVals[activeAssignSlot]) {
      attemptAssignSlot(activeAssignSlot, val);
    }
  };

  // ==================== Step 3: 圖上點擊 x, y, r 填定義 ====================
  const triggerSuccess = () => {
    if (showGuide) dismissGuide(false);
    justSolvedAtRef.current = Date.now();
    audio.sfxBonus();
    setIsLockedSuccess(true);
    setFeedbackAnim('animate-correct');
    const { completed, nextProgress } = recordCorrect({ wasMissed: false, delayEndMs: null });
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
      node: summaryPairs ? <SqrtText text={summaryPairs} className="font-serif font-black" /> : undefined,
      text: summaryPairs ? undefined : (completed ? '全關挑戰完成！' : '定義正確！'),
      id: Date.now()
    });
    pendingNextRef.current = () => {
      pendingNextRef.current = null;
      setIsLockedSuccess(false);
      setFeedbackAnim('');
      if (completed) finishNow();
      else nextQuestion(nextProgress);
    };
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
        triggerSuccess();
      } else {
        audio.sfxBonus();
        const nxt = findNextRatioSlot(solvedSlots);
        if (nxt) setActiveRatioSlot(nxt);
      }
    } else {
      audio.sfxError();
      const gameOver = applyPenalty(480);
      setWrongRatioIdx(idx);
      setConceptTip({ text: spec.tip, id: Date.now() });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        setTimeout(() => {
          setFeedbackAnim('');
          setWrongRatioIdx(null);
          setRatioSlots(prev => prev.map((s, i) => i === idx ? { num: null, den: null, solved: false } : s));
          setActiveRatioSlot({ idx, part: pickOrder === 'den' ? 'den' : 'num' });
        }, 400);
      }
    }
  };

  const handleInputKey = (key) => {
    if (gameState !== 'playing' || stage !== 'define' || !question || isLockedSuccess || (!isRelaxMode && lives <= 0)) return;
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

  const handleTagPointerDown = (e, key) => {
    if (stage === 'assign') {
      if (showGuide) dismissGuide(false);
      if (!assignedVals[key]) {
        e.stopPropagation();
        audio.sfxClick();
        setActiveAssignSlot(key);
      }
      return;
    }
    if (gameState !== 'playing' || stage !== 'define' || !question || isLockedSuccess || (!isRelaxMode && lives <= 0)) return;
    e.stopPropagation();
    audio.init();
    handleInputKey(key);
  };

  const getDisplayVal = (key) => !question ? '' : key === 'x' ? question.xStr : key === 'y' ? question.yStr : question.rStr;
  const isSuccessKey = (k) => Boolean(isLockedSuccess && question && (question.targetSpecs || []).some(sp => sp.numKey === k || sp.denKey === k));
  const rayAngles = Array.from({ length: 24 }, (_, i) => i * 15);
  const currentRad = (currentAngle * Math.PI) / 180;
  const ptTerminal = { x: origin.x + R * Math.cos(currentRad), y: origin.y - R * Math.sin(currentRad) };

  const renderSvgValLabel = (prefix, rawVal, fgColor) => {
    const val = String(rawVal);
    if (!val.includes('√')) {
      return (
        <text x="0" y="1" fill={fgColor} fontSize="18.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle">
          {prefix}{val}
        </text>
      );
    }
    const idx = val.indexOf('√');
    const before = val.slice(0, idx);
    const rad = val.slice(idx + 1);
    const fullPrefix = `${prefix}${before}`;
    const prefixX = fullPrefix.length >= 3 ? -20 : -16;
    const tickX = fullPrefix.length >= 3 ? 0 : -1;
    return (
      <g>
        <text x={prefixX} y="1" fill={fgColor} fontSize="17.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{fullPrefix}</text>
        <path d={`M ${tickX} 1.5 L ${tickX + 2.4} 0 L ${tickX + 5} 7.5 L ${tickX + 9.8} -8 L ${tickX + 24} -8`} fill="none" stroke={fgColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <text x={tickX + 17} y="2" fill={fgColor} fontSize="17.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{rad}</text>
      </g>
    );
  };

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">

      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-2.5 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-violet-100 border-4 border-violet-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">🔭</div>
            <h2 className="text-2xl font-black text-indigo-950 tracking-wide">星象羅盤師</h2>
            <div className="text-xs font-black text-violet-700 bg-violet-50 border border-violet-200 rounded-full px-3 py-1 inline-block">① 轉終邊 ➔ ② 填 x·y·r ➔ ③ 求比值</div>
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
            <StagePhaseStrip phase={progress >= starsThreshold[1] ? 2 : progress >= starsThreshold[0] ? 1 : 0} labels={['特殊角正推 • 轉終邊 → 預給 r 填 x, y → 雙比值', '特殊角反推 • 自動轉角 → 預給 x/y 推 r → 雙比值', '純象限角壓軸 • 自動轉角 → 填坐標與動徑 → 雙比值']} />
            <div data-coach="lv11-target" className="bg-gradient-to-r from-violet-600 to-indigo-700 min-h-[50px] py-1.5 px-3 flex justify-between items-center gap-2 text-white border-b-2 border-indigo-950 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base sm:text-lg font-serif font-black shrink-0">θ = {question.targetAngle}°</span>
                <span className="text-xs font-bold text-violet-100/90 truncate">
                  {stage === 'rotate'
                    ? (isAutoRotating ? '✨ 自動定位終邊…' : '拖曳終邊至目標角度')
                    : stage === 'assign'
                    ? `點選數字填入 ${['x', 'y', 'r'].filter(k => k !== (question.preGivenKey || 'r')).join(', ')}`
                    : isLockedSuccess
                    ? '雙比值定義完成！'
                    : '點擊圖上 x, y, r 填入兩組比值！'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {stage === 'rotate' && (
                  <span className="text-xs font-black bg-white/20 px-2 py-0.5 rounded-lg border border-white/40 whitespace-nowrap font-mono">
                    {currentAngle}°
                  </span>
                )}
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <SuccessBadge show={isLockedSuccess} />
                </span>
              </div>
            </div>

            {/* 繪圖區頂部：滿寬大字體雙比值公式填空列（grid-cols-2 固定寬度零位移＋每組獨立打勾 ✓） */}
            <div data-coach="lv11-ratio-box" className="bg-violet-50/90 border-b border-violet-200/90 px-2 py-2 shrink-0 grid grid-cols-2 divide-x divide-violet-200 items-center">
              {(question.targetSpecs || []).map((spec, idx) => {
                const pair = ratioSlots[idx] || { num: null, den: null, solved: false };
                const isWrong = wrongRatioIdx === idx;
                return (
                  <div key={spec.func} className={`flex items-center justify-center gap-1.5 font-serif font-black text-sm sm:text-base transition-opacity ${stage === 'define' || pair.solved ? 'opacity-100' : 'opacity-60'}`}>
                    <span className={pair.solved ? 'text-emerald-700' : 'text-indigo-950'}>{spec.func} {question.targetAngle}° =</span>
                    <div className="inline-flex flex-col items-center leading-none">
                      {['num', 'den'].map((part, pIdx) => {
                        const kVal = pair[part];
                        const isFocused = stage === 'define' && !pair.solved && !isLockedSuccess && activeRatioSlot.idx === idx && activeRatioSlot.part === part && !kVal;
                        return (
                          <React.Fragment key={part}>
                            {pIdx === 1 && <div className={`w-[66px] h-[2px] my-1 transition-colors ${pair.solved ? 'bg-emerald-500' : 'bg-slate-500'}`} />}
                            <button
                              type="button"
                              onClick={() => {
                                if (stage !== 'define' || pair.solved || isLockedSuccess) return;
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
                                  ? 'border-violet-500 bg-violet-100 text-violet-900'
                                  : isFocused
                                  ? 'border-amber-400 bg-amber-100 text-amber-900 font-sans animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                                  : 'border-dashed border-slate-300 bg-white text-slate-400 font-sans'
                              }`}
                            >
                              {kVal ? <SqrtText text={`${kVal}(${getDisplayVal(kVal)})`} /> : (part === 'num' ? '分子' : '分母')}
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
                ref={dialSvgRef}
                data-coach="lv11-board"
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="xMidYMid meet"
                className={`w-full h-full object-contain select-none ${stage === 'rotate' && !isAutoRotating ? 'cursor-grab active:cursor-grabbing touch-none' : ''}`}
                onPointerDown={handleDialPointerDown}
                onPointerMove={handleDialPointerMove}
                onPointerUp={handleDialPointerUp}
                onPointerCancel={handleDialPointerUp}
                onClick={handleDialClick}
              >
                <circle cx={origin.x} cy={origin.y} r={R} fill="none" stroke="#e2e8f0" strokeWidth="2" />
                <line x1={38} y1={270} x2={502} y2={270} stroke="#64748b" strokeWidth="2.2" />
                <line x1={270} y1={38} x2={270} y2={502} stroke="#64748b" strokeWidth="2.2" />

                {stage === 'rotate' && rayAngles.map(deg => {
                  const rRad = (deg * Math.PI) / 180;
                  const isAxis = deg % 90 === 0;
                  const isSpecial = (deg % 30 === 0 || deg % 45 === 0) && !isAxis;
                  return (
                    <line
                      key={deg}
                      x1={origin.x}
                      y1={origin.y}
                      x2={origin.x + R * Math.cos(rRad)}
                      y2={origin.y - R * Math.sin(rRad)}
                      stroke={isAxis ? '#94a3b8' : isSpecial ? '#cbd5e1' : '#e2e8f0'}
                      strokeWidth={isAxis ? 2.4 : isSpecial ? 1.8 : 1.3}
                      strokeDasharray={isAxis ? undefined : isSpecial ? '5 5' : '4 4'}
                      opacity={isAxis ? 0.85 : isSpecial ? 0.95 : 0.85}
                    />
                  );
                })}
                {stage === 'rotate' ? [
                  { deg: 0, x: 506, y: 270 },
                  { deg: 90, x: 270, y: 52 },
                  { deg: 180, x: 34, y: 270 },
                  { deg: 270, x: 270, y: 492 }
                ].map(ax => (
                  <text key={ax.deg} className="dial-degree" x={ax.x} y={ax.y} fill="#354664" fontSize="20" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{ax.deg}°</text>
                )) : (
                  <g className="pointer-events-none">
                    <text x="506" y="255" fill="#64748b" fontSize="20" fontWeight="bold" textAnchor="middle">x</text>
                    <text x="285" y="48" fill="#64748b" fontSize="20" fontWeight="bold">y</text>
                  </g>
                )}

                {stage === 'rotate' ? (
                  <g>
                    <line x1={origin.x} y1={origin.y} x2={origin.x + R} y2={origin.y} stroke="#ef4444" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
                    <g transform={`translate(${origin.x + 126}, ${origin.y + 24})`} className="pointer-events-none">
                      <rect x="-25" y="-14" width="50" height="28" rx="7" fill="#ffffff" stroke="#ef4444" strokeWidth="1.5" />
                      <text x="0" y="1" fill="#b91c1c" fontSize="17" fontWeight="900" textAnchor="middle" dominantBaseline="middle">始邊</text>
                    </g>
                    {currentAngle > 0 && (() => {
                      const arcR = 44;
                      const endX = origin.x + arcR * Math.cos(currentRad);
                      const endY = origin.y - arcR * Math.sin(currentRad);
                      const largeArc = currentAngle > 180 ? 1 : 0;
                      return (
                        <g className="pointer-events-none">
                          <path
                            d={`M ${origin.x} ${origin.y} L ${origin.x + arcR} ${origin.y} A ${arcR} ${arcR} 0 ${largeArc} 0 ${endX} ${endY} Z`}
                            fill="rgba(251, 191, 36, 0.14)"
                            stroke="none"
                          />
                          <path
                            d={`M ${origin.x + arcR} ${origin.y} A ${arcR} ${arcR} 0 ${largeArc} 0 ${endX} ${endY}`}
                            fill="none"
                            stroke="#f59e0b"
                            strokeWidth="4"
                            strokeLinecap="round"
                            opacity="0.85"
                          />
                        </g>
                      );
                    })()}
                    <line x1={origin.x} y1={origin.y} x2={ptTerminal.x} y2={ptTerminal.y} stroke="#3b82f6" strokeWidth="8" strokeLinecap="round" />
                    <g data-coach="lv11-dial" transform={`translate(${ptTerminal.x}, ${ptTerminal.y})`}>
                      <circle cx="0" cy="0" r={isDragging ? 22 : 18} fill="#2563eb" stroke="#ffffff" strokeWidth="4" />
                      <circle cx="0" cy="0" r="6" fill="#ffffff" />
                      <g transform={`translate(${Math.cos(currentRad) >= 0 ? 34 : -34}, ${Math.sin(currentRad) >= 0 ? -24 : 24})`} className="pointer-events-none">
                        <rect x="-25" y="-14" width="50" height="28" rx="8" fill="#ffffff" stroke="#3b82f6" strokeWidth="1.6" />
                        <text x="0" y="1" fill="#1d4ed8" fontSize="17" fontWeight="900" textAnchor="middle" dominantBaseline="middle">終邊</text>
                      </g>
                    </g>
                  </g>
                ) : (
                  <g key={question.targetAngle + '_' + question.targetFunc}>
                    {question.principal > 0 && (() => {
                      const arcR = 38;
                      const endRad = (question.principal * Math.PI) / 180;
                      const endX = origin.x + arcR * Math.cos(endRad);
                      const endY = origin.y - arcR * Math.sin(endRad);
                      const largeArc = question.principal > 180 ? 1 : 0;
                      const midRad = ((question.principal / 2) * Math.PI) / 180;
                      const lblX = origin.x + (arcR + 20) * Math.cos(midRad);
                      const lblY = origin.y - (arcR + 20) * Math.sin(midRad);
                      return (
                        <g className="pointer-events-none">
                          <path
                            d={`M ${origin.x} ${origin.y} L ${origin.x + arcR} ${origin.y} A ${arcR} ${arcR} 0 ${largeArc} 0 ${endX} ${endY} Z`}
                            fill="rgba(251, 191, 36, 0.16)"
                            stroke="none"
                          />
                          <path
                            d={`M ${origin.x + arcR} ${origin.y} A ${arcR} ${arcR} 0 ${largeArc} 0 ${endX} ${endY}`}
                            fill="none"
                            stroke="#f59e0b"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                          />
                          <text x={lblX} y={lblY} fill="#b45309" fontSize="17" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{question.targetAngle}°</text>
                        </g>
                      );
                    })()}
                    {!question.isAxis && (
                      <g className="animate-lv10-fade">
                        <line x1={question.ptP.x} y1={question.ptP.y} x2={question.ptFootX.x} y2={question.ptFootX.y} stroke={isSuccessKey('y') ? '#10b981' : '#94a3b8'} strokeWidth={isSuccessKey('y') ? '4.5' : '2.5'} strokeDasharray={isSuccessKey('y') ? undefined : '5 5'} />
                        <line x1={question.ptP.x} y1={question.ptP.y} x2={question.ptFootY.x} y2={question.ptFootY.y} stroke="#94a3b8" strokeWidth="2.5" strokeDasharray="5 5" />
                        <line x1={origin.x} y1={origin.y} x2={question.ptFootX.x} y2={origin.y} stroke={isSuccessKey('x') ? '#10b981' : '#2563eb'} strokeWidth={isSuccessKey('x') ? '4.5' : '3'} opacity={isSuccessKey('x') ? '1' : '0.45'} />
                        <polyline points={question.rightAngleSquareX} fill="none" stroke="#94a3b8" strokeWidth="2" />
                      </g>
                    )}

                    <line
                      x1={origin.x} y1={origin.y} x2={question.ptP.x} y2={question.ptP.y}
                      stroke={isSuccessKey('r') ? '#10b981' : '#f59e0b'} strokeWidth={isSuccessKey('r') ? '8.5' : '7.5'} strokeLinecap="round"
                      className={`animate-lv10-ray ${stage === 'define' ? 'cursor-pointer' : ''}`}
                      onPointerDown={(e) => handleTagPointerDown(e, 'r')}
                    />

                    {(() => {
                      const rVal = stage === 'assign' ? assignedVals.r : question.rStr;
                      const isActive = stage === 'assign' && !rVal && activeAssignSlot === 'r';
                      const isWrong = wrongSlotKey === 'r';
                      const fg = isSuccessKey('r') ? '#ffffff' : '#b45309';
                      return (
                        <g
                          ref={assignRRef}
                          data-coach={stage === 'assign' ? 'lv11-assign-r' : undefined}
                          transform={`translate(${(origin.x + question.ptP.x) / 2}, ${(origin.y + question.ptP.y) / 2})`}
                          className="animate-lv10-fade cursor-pointer"
                          onPointerDown={(e) => handleTagPointerDown(e, 'r')}
                        >
                          <rect x="-50" y="-24" width="100" height="48" fill="transparent" />
                          <rect
                            x="-42" y="-18" width="84" height="36" rx="11"
                            fill={isSuccessKey('r') ? '#10b981' : isWrong ? '#fee2e2' : isActive ? '#fde68a' : 'white'}
                            stroke={isSuccessKey('r') ? '#059669' : isWrong ? '#ef4444' : isActive ? '#d97706' : '#f59e0b'}
                            strokeWidth={isSuccessKey('r') || isActive ? '3.2' : '2.5'}
                            strokeDasharray={stage === 'assign' && !rVal ? '5 3' : undefined}
                            className={isActive ? 'animate-light-breath' : ''}
                          />
                          {rVal ? renderSvgValLabel('r=', rVal, fg) : (
                            <text x="0" y="1" fill="#b45309" fontSize="18.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle">r = ?</text>
                          )}
                        </g>
                      );
                    })()}

                    {(() => {
                      const xVal = stage === 'assign' ? assignedVals.x : question.xStr;
                      const isActive = stage === 'assign' && !xVal && activeAssignSlot === 'x';
                      const isWrong = wrongSlotKey === 'x';
                      const fg = isSuccessKey('x') ? '#ffffff' : '#1d4ed8';
                      const xPos = question.xNum === 0 ? origin.x + 50 : question.ptFootX.x;
                      const yPos = origin.y + (question.yNum >= 0 ? 28 : -28);
                      return (
                        <g
                          ref={assignXRef}
                          data-coach={stage === 'assign' ? 'lv11-assign-x' : 'lv11-demo-tag'}
                          transform={`translate(${xPos}, ${yPos})`}
                          className="animate-lv10-fade cursor-pointer"
                          onPointerDown={(e) => handleTagPointerDown(e, 'x')}
                        >
                          <rect x="-50" y="-24" width="100" height="48" fill="transparent" />
                          <rect
                            x="-42" y="-18" width="84" height="36" rx="11"
                            fill={isSuccessKey('x') ? '#10b981' : isWrong ? '#fee2e2' : isActive ? '#fde68a' : 'white'}
                            stroke={isSuccessKey('x') ? '#059669' : isWrong ? '#ef4444' : isActive ? '#d97706' : '#2563eb'}
                            strokeWidth={isSuccessKey('x') || isActive ? '3.2' : '2.5'}
                            strokeDasharray={stage === 'assign' && !xVal ? '5 3' : undefined}
                            className={isActive ? 'animate-light-breath' : ''}
                          />
                          {xVal ? renderSvgValLabel('x=', xVal, fg) : (
                            <text x="0" y="1" fill="#1d4ed8" fontSize="18.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle">x = ?</text>
                          )}
                        </g>
                      );
                    })()}

                    {(() => {
                      const yVal = stage === 'assign' ? assignedVals.y : question.yStr;
                      const isActive = stage === 'assign' && !yVal && activeAssignSlot === 'y';
                      const isWrong = wrongSlotKey === 'y';
                      const fg = isSuccessKey('y') ? '#ffffff' : '#b91c1c';
                      const xPos = origin.x + (question.xNum >= 0 ? -50 : 50);
                      const yPos = question.yNum === 0 ? origin.y - 36 : question.ptFootY.y;
                      return (
                        <g
                          ref={assignYRef}
                          data-coach={stage === 'assign' ? 'lv11-assign-y' : undefined}
                          transform={`translate(${xPos}, ${yPos})`}
                          className={`animate-lv10-fade ${stage === 'define' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                          onPointerDown={(e) => handleTagPointerDown(e, 'y')}
                        >
                          <rect x="-50" y="-24" width="100" height="48" fill="transparent" />
                          <rect
                            x="-42" y="-18" width="84" height="36" rx="11"
                            fill={isSuccessKey('y') ? '#10b981' : isWrong ? '#fee2e2' : isActive ? '#fde68a' : 'white'}
                            stroke={isSuccessKey('y') ? '#059669' : isWrong ? '#ef4444' : isActive ? '#d97706' : '#ef4444'}
                            strokeWidth={isSuccessKey('y') || isActive ? '3.2' : '2.5'}
                            strokeDasharray={stage === 'assign' && !yVal ? '5 3' : undefined}
                            className={isActive ? 'animate-light-breath' : ''}
                          />
                          {yVal ? renderSvgValLabel('y=', yVal, fg) : (
                            <text x="0" y="1" fill="#b91c1c" fontSize="18.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle">y = ?</text>
                          )}
                        </g>
                      );
                    })()}

                    <circle cx={question.ptP.x} cy={question.ptP.y} r="12" fill="#2563eb" stroke="#ffffff" strokeWidth="3" />
                  </g>
                )}
              </svg>
            </div>

            {/* 統一貼底滿寬深色機台條（對齊 Lv.2/3/15~18，不遮圖且階段切換 0px 零位移） */}
            <div className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2 shrink-0">
              {stage === 'assign' ? (
                <div
                  data-coach="lv11-num-pool"
                  onClick={(e) => e.stopPropagation()}
                  className="h-[46px] flex items-center justify-center gap-1.5"
                >
                  {LV11_NUM_CAPSULES.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleAssignChipClick(val)}
                      className="flex-1 min-w-0 h-full rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-serif font-black text-sm sm:text-base shadow active:scale-95 select-none cursor-pointer flex items-center justify-center transition-transform hover:brightness-105"
                    >
                      <SqrtText text={val} />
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
                    : stage === 'rotate'
                    ? (isAutoRotating ? `✨ 正在旋轉終邊至 ${question.targetAngle}°…` :
                      <AngleSteps onStep={stepAngle} disabled={isDragging}>
                        <span className="text-center">轉至 {question.targetAngle}° · 目前 {currentAngle}°</span>
                      </AngleSteps>)
                    : '👆 點擊圖上 x、y、r 標籤，完成兩組三角比'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          score={finalScore}
          baseScore={baseScore}
          earnedStars={earnedStars}
          correctCount={correctCount}
          wrongCount={wrongCount}
          lives={lives}
          progress={progress}
          targetTotal={starsThreshold[2]}
          elapsedSec={elapsedSec}
          lifeBonus={lifeBonus}
          accuracyBonus={accuracyBonus}
          speedBonus={speedBonus}
          accentClass="text-violet-600"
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
            { text: '拖曳終邊或用 ±5° 微調，對準目標角即自動鎖定。' },
            { text: '依幾何圖形與位置，點選數字膠囊，依序填入 x、y、r。' },
            { text: '將圖上的 x、y、r 標籤拖進（或點擊填入）分子與分母格求比值。' }
          ] : [
            { text: '第二、三階段終邊會自動旋轉定位，並已帶入動徑 r。' },
            { text: '從 5 顆數字膠囊點選填入 x、y（軸上點留意 0 與 ±1）。' },
            { text: '依序點擊圖上的 x、y、r 標籤填入分子與分母格求比值。' }
          ]
        ) : stage === 'assign' ? [
          {
            targets: question?.phase > 0 ? [
              { id: 'lv11-num-pool', shape: 'pill', pad: 8 },
              { id: 'lv11-assign-x', shape: 'pill', pad: 10 },
              { id: 'lv11-assign-y', shape: 'pill', pad: 10 }
            ] : [
              { id: 'lv11-num-pool', shape: 'pill', pad: 8 },
              { id: 'lv11-assign-x', shape: 'pill', pad: 10 },
              { id: 'lv11-assign-y', shape: 'pill', pad: 10 },
              { id: 'lv11-assign-r', shape: 'pill', pad: 10 }
            ],
            target: 'lv11-num-pool',
            tap: false,
            drag: false,
            placement: 'top',
            text: question?.phase > 0
              ? '動徑 r 已自動帶入！點擊下方數值直接填入呼吸框，或按住拖進 x、y 任一格！'
              : '點擊下方數值直接填入呼吸框，或按住拖進 x、y、r 任一格（點圖上框可切換順序）！',
            shape: 'pill',
            pad: 8
          }
        ] : stage === 'define' ? [
          {
            targets: [
              { id: 'lv11-demo-tag', shape: 'pill', pad: 10 },
              { id: 'lv11-ratio-box', shape: 'pill', pad: 10 }
            ],
            target: 'lv11-demo-tag',
            tap: false,
            placement: 'bottom',
            text: '請依序點擊圖上的 x、y 或 r 標籤填入「分子 / 分母」框！',
            shape: 'pill',
            pad: 10
          }
        ] : [
          {
            targets: [
              { id: 'lv11-dial', shape: 'circle', pad: 16 }
            ],
            target: 'lv11-dial',
            arcPivot: 'lv11-board',
            arcDeg: -42,
            placement: 'bottom',
            text: '拖曳終邊或用 ±5° 微調，對準目標角即自動進入下一步。',
            shape: 'circle',
            pad: 16
          }
        ]}
      />
    </div>
  );
};

export { Level10 };
