import { AngleSteps } from '../../components/AngleSteps.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { shuffle } from '../../utils/shuffle.js';

// ==================== 第 7 關組件：廣義角舵手（旋鈕定向 × 象限航行融合版） ====================
const LV7_QUAD_BTNS = [
  { key: '2', label: '第 II 象限', sub: '↖ 90°~180°' },
  { key: '1', label: '第 I 象限', sub: '↗ 0°~90°' },
  { key: '3', label: '第 III 象限', sub: '↙ 180°~270°' },
  { key: '4', label: '第 IV 象限', sub: '↘ 270°~360°' }
];

const getLv7AngleMeta = (deg) => {
  const std = ((deg % 360) + 360) % 360;
  if (std === 0) return { ans: 'axis', std, label: '正向 x 軸（象限角）' };
  if (std === 90) return { ans: 'axis', std, label: '正向 y 軸（象限角）' };
  if (std === 180) return { ans: 'axis', std, label: '負向 x 軸（象限角）' };
  if (std === 270) return { ans: 'axis', std, label: '負向 y 軸（象限角）' };
  if (std < 90) return { ans: '1', std, label: '第 I 象限' };
  if (std < 180) return { ans: '2', std, label: '第 II 象限' };
  if (std < 270) return { ans: '3', std, label: '第 III 象限' };
  return { ans: '4', std, label: '第 IV 象限' };
};

const Level07 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [3, 6, 9];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [stage, setStage] = useState('rotate'); // P0: 'rotate' -> 'quadrant'; P1/P2: 'quadrant' -> 'rotate'
  const [chosenQuadrant, setChosenQuadrant] = useState(null);
  const [currentAngle, setCurrentAngle] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [wrongBtnKey, setWrongBtnKey] = useState(null);
  const [isLockedSuccess, setIsLockedSuccess] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const [sweepSeq, setSweepSeq] = useState(0);
  const [hoveredAxis, setHoveredAxis] = useState(false);

  const qPhase = question ? question.phase : 0;
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey: question ? `p${qPhase === 0 ? 0 : 1}_${stage}` : null,
    phase: qPhase,
    enabled: gameState === 'playing',
    finalStageKey: 'p1_rotate'
  });

  const containerRef = useRef(null);
  const dialSvgRef = useRef(null);
  const lastTickAngleRef = useRef(0);
  const lastAtanRef = useRef(0);
  const exactAngleRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isLockedRef = useRef(false);
  const angleBagsRef = useRef({ 0: [], 1: [], 2: [] });
  const lastAngleRef = useRef(null);
  const questionMissedRef = useRef(false);

  const width = 540, height = 540, origin = { x: 270, y: 270 }, R = 186, KNOB_R = 212;

  useEffect(() => {
    if (stage !== 'quadrant' || isLockedSuccess) setHoveredAxis(false);
  }, [stage, isLockedSuccess, progress]);

  useEffect(() => {
    if (gameState !== 'playing' || stage !== 'quadrant' || chosenQuadrant || isLockedSuccess) return;
    if (showGuide) {
      const guideTimer = setTimeout(() => {
        setSweepSeq(s => s + 1);
      }, 450);
      return () => clearTimeout(guideTimer);
    }
    setSweepSeq(0);
    const timer = setInterval(() => {
      setSweepSeq(s => s + 1);
    }, 5000);
    return () => clearInterval(timer);
  }, [gameState, stage, chosenQuadrant, isLockedSuccess, showGuide, progress]);

  const lv7CoachSteps = useMemo(() => {
    if (qPhase === 0) {
      if (stage === 'rotate') {
        return [
          {
            target: 'lv7-dial',
            minW: 84,
            minH: 84,
            shape: 'circle',
            arcPivot: 'lv7-canvas',
            arcDeg: -100,
            desc: '拖曳藍色旋鈕，或用 ±5° 微調。逆時針為正，順時針為負。'
          },
          {
            target: 'lv7-lock-btn',
            shape: 'pill',
            pad: 6,
            tap: true,
            desc: '角度對準後點擊「鎖定終邊驗證」，接著再點選終邊所在的象限或坐標軸！'
          }
        ];
      }
      return [
        {
          target: 'lv7-canvas',
          shape: 'rect',
          pad: 4,
          tap: false,
          placement: 'bottom',
          desc: '點擊畫板的「第 I～IV 象限」；若終邊落在坐標軸上（如 90°、180°），請點「坐標大十字／中央圓心（軸上）」。'
        }
      ];
    }
    if (stage === 'quadrant') {
      return [
        {
          target: 'lv7-canvas',
          shape: 'rect',
          pad: 4,
          tap: false,
          placement: 'bottom',
          desc: '進階題會先隱藏終邊！請先點擊「第 I～IV 象限」或「大十字／圓心（軸上）」預判終邊位置（不立即扣心）。'
        }
      ];
    }
    return [
      {
        target: 'lv7-dial',
        minW: 84,
        minH: 84,
        shape: 'circle',
        arcPivot: 'lv7-canvas',
        arcDeg: 95,
        desc: '預判區已亮起！依目標角轉動外環旋鈕（多圈角可連續繞圈）來驗證終邊位置。'
      },
      {
        target: 'lv7-lock-btn',
        shape: 'pill',
        pad: 6,
        tap: true,
        desc: '點擊「鎖定終邊驗證」，一次核對預判區域與終邊角度！'
      }
    ];
  }, [qPhase, stage]);

  useEffect(() => { isDraggingRef.current = isDragging; }, [isDragging]);
  useEffect(() => {
    const preventTouchScroll = (e) => { if (isDraggingRef.current) e.preventDefault(); };
    document.addEventListener('touchmove', preventTouchScroll, { passive: false });
    return () => document.removeEventListener('touchmove', preventTouchScroll);
  }, []);

  const generateNextTarget = (curProg) => {
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    const pools = {
      0: [30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, -30, -45, -60, -90, -120, -135, -150],
      1: [-30, -45, -60, -120, -135, -150, -210, -240, -300, -315, 90, 180, 270, -90, -180],
      2: [390, 405, 420, 495, 510, 600, 675, 750, -390, -405, -420, -495, -510, 450, 540, -450, -270, 720]
    };
    if (!angleBagsRef.current[phase] || angleBagsRef.current[phase].length === 0) {
      const fresh = shuffle(pools[phase]);
      if (fresh.length > 1 && fresh[0] === lastAngleRef.current) {
        [fresh[0], fresh[fresh.length - 1]] = [fresh[fresh.length - 1], fresh[0]];
      }
      angleBagsRef.current[phase] = fresh;
    }
    const deg = angleBagsRef.current[phase].shift();
    lastAngleRef.current = deg;
    const meta = getLv7AngleMeta(deg);
    questionMissedRef.current = false;
    setQuestion({ deg, phase, ...meta });
    setStage(phase === 0 ? 'rotate' : 'quadrant');
    setChosenQuadrant(null);
    setCurrentAngle(0);
    setWrongBtnKey(null);
    setConceptTip(null);
    exactAngleRef.current = 0;
    lastTickAngleRef.current = 0;
  };

  const startGame = () => {
    angleBagsRef.current = { 0: [], 1: [], 2: [] };
    lastAngleRef.current = null;
    questionMissedRef.current = false;
    setFeedbackAnim('');
    setChosenQuadrant(null);
    setWrongBtnKey(null);
    setConceptTip(null);
    setIsLockedSuccess(false);
    isLockedRef.current = false;
    const initProg = startSession();
    generateNextTarget(initProg);
    audio.init();
  };

  useEffect(() => {
    startGame();
  }, []);

  const finishQuestion = () => {
    if (isLockedRef.current) return;
    isLockedRef.current = true;
    if (showGuide) dismissGuide();
    setIsLockedSuccess(true);
    audio.sfxBonus();
    setConceptTip(null);
    setFeedbackAnim('animate-correct');
    const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: 850 });
    setTimeout(() => {
      setIsLockedSuccess(false);
      setFeedbackAnim('');
      if (!completed) {
        generateNextTarget(nextProgress);
        isLockedRef.current = false;
      }
    }, 850);
  };

  const handlePointerDown = (e) => {
    if (isLockedRef.current || stage !== 'rotate' || !dialSvgRef.current || (!isRelaxMode && lives <= 0)) return;
    setIsDragging(true);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    const ctm = dialSvgRef.current.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const svgX = inv.a * e.clientX + inv.c * e.clientY + inv.e;
    const svgY = inv.b * e.clientX + inv.d * e.clientY + inv.f;
    lastAtanRef.current = Math.atan2(origin.y - svgY, svgX - origin.x) * (180 / Math.PI);
    exactAngleRef.current = currentAngle;
  };

  const handlePointerMove = (e) => {
    if (!isDragging || isLockedRef.current || stage !== 'rotate' || !dialSvgRef.current) return;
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
    // 純 5° 細膩刻度
    const snapped = Math.round(exactAngleRef.current / 5) * 5;
    if (snapped !== lastTickAngleRef.current) {
      audio.sfxTick();
      lastTickAngleRef.current = snapped;
      setConceptTip(null);
    }
    setCurrentAngle(snapped);
  };

  const handlePointerUp = (e) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (e?.currentTarget?.hasPointerCapture?.(e.pointerId)) {
      try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (_) {}
    }
  };

  const stepAngle = delta => {
    if (isLockedRef.current || isDragging || stage !== 'rotate' || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    audio.sfxTick();
    setConceptTip(null);
    // 廣義角保留負號與圈數。
    setCurrentAngle(currentAngle + delta);
  };

  const handleLockAngle = () => {
    if (isLockedRef.current || !question || stage !== 'rotate' || (!isRelaxMode && lives <= 0)) return;
    if (question.phase === 0) {
      if (currentAngle === question.deg) {
        if (showGuide) dismissGuide();
        setConceptTip(null);
        audio.sfxMatch();
        setStage('quadrant');
        setFeedbackAnim('animate-correct');
        setTimeout(() => setFeedbackAnim(''), 260);
      } else {
        audio.sfxError();
        questionMissedRef.current = true;
        const { gameOver } = recordWrong({ delayEndMs: 480 });
        const sameRay = (((currentAngle - question.deg) % 360) + 360) % 360 === 0;
        const oppSign = (currentAngle > 0 && question.deg < 0) || (currentAngle < 0 && question.deg > 0);
        const tipMsg = oppSign
          ? (question.deg < 0 ? '負角要順時針旋轉！' : '正角要逆時針旋轉！')
          : sameRay
          ? `終邊相同，但圈數還差 ${Math.abs(question.deg - currentAngle) / 360} 圈（目標 ${question.deg}°）`
          : `目前停在 ${currentAngle}°，目標為 ${question.deg}°`;
        setConceptTip({ text: tipMsg, id: Date.now() });
        setFeedbackAnim('animate-shake');
        if (!gameOver) {
          setTimeout(() => setFeedbackAnim(''), 360);
        }
      }
      return;
    }

    // Phase 1 & 2：於鎖定終邊時同時驗證「角度」與「先前預判亮起的象限/軸上」
    const angleOk = currentAngle === question.deg;
    const quadOk = chosenQuadrant === question.ans;
    if (angleOk && quadOk) {
      finishQuestion();
    } else {
      audio.sfxError();
      questionMissedRef.current = true;
      const { gameOver } = recordWrong({ delayEndMs: 480 });
      let tipMsg = '';
      if (!angleOk) {
        const sameRay = (((currentAngle - question.deg) % 360) + 360) % 360 === 0;
        const oppSign = (currentAngle > 0 && question.deg < 0) || (currentAngle < 0 && question.deg > 0);
        tipMsg = oppSign
          ? (question.deg < 0 ? '負角要順時針旋轉！' : '正角要逆時針旋轉！')
          : sameRay
          ? `終邊相同，但圈數還差 ${Math.abs(question.deg - currentAngle) / 360} 圈（目標 ${question.deg}°）`
          : `目前停在 ${currentAngle}°，目標為 ${question.deg}°`;
      } else {
        tipMsg = question.ans === 'axis'
          ? `終邊已在 ${question.deg}°，但預判錯囉！此角落在${question.label}，請重選後再鎖定！`
          : `終邊已在 ${question.deg}°，但預判錯囉！實際落在${question.label}，請重選後再鎖定！`;
        if (!gameOver) {
          setStage('quadrant');
        }
      }
      setConceptTip({ text: tipMsg, id: Date.now() });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        setTimeout(() => setFeedbackAnim(''), 360);
      }
    }
  };

  const handleSelectQuadrant = (choiceKey) => {
    if (isLockedRef.current || !question || stage !== 'quadrant' || (!isRelaxMode && lives <= 0)) return;
    if (question.phase === 0) {
      if (choiceKey === question.ans) {
        setConceptTip(null);
        setWrongBtnKey(null);
        setChosenQuadrant(choiceKey);
        finishQuestion();
      } else {
        audio.sfxError();
        questionMissedRef.current = true;
        setWrongBtnKey(choiceKey);
        const { gameOver } = recordWrong({ delayEndMs: 480 });
        const tipMsg = `${question.deg}° 同界角為 ${question.std}°，落在${question.label}！`;
        setConceptTip({ text: tipMsg, id: Date.now() });
        setFeedbackAnim('animate-shake');
        if (!gameOver) {
          setTimeout(() => { setFeedbackAnim(''); setWrongBtnKey(null); }, 350);
        }
      }
    } else {
      // Phase 1 & 2：預判不直接扣心，先亮起該象限/軸線並解鎖旋鈕讓玩家轉過去驗證！
      if (showGuide) dismissGuide();
      audio.sfxSelect();
      setConceptTip(null);
      setWrongBtnKey(null);
      setChosenQuadrant(choiceKey);
      setStage('rotate');
    }
  };

  const rayAngles = Array.from({ length: 24 }, (_, i) => i * 15);
  const bezelTicks = Array.from({ length: 72 }, (_, i) => i * 5);
  const currentRad = (currentAngle * Math.PI) / 180;
  const ptTerminal = { x: origin.x + R * Math.cos(currentRad), y: origin.y - R * Math.sin(currentRad) };
  const ptKnob = { x: origin.x + KNOB_R * Math.cos(currentRad), y: origin.y - KNOB_R * Math.sin(currentRad) };
  const dialInteractive = stage === 'rotate' && !isLockedSuccess;
  const showTerminal = Boolean(question) && (qPhase === 0 || stage === 'rotate' || isLockedSuccess);

  const generateSpiral = () => {
    if (currentAngle === 0) return "";
    const points = [];
    const steps = Math.max(20, Math.floor(Math.abs(currentAngle) / 3));
    const baseR = 24, maxGrowth = 112;
    const totalRotations = Math.abs(currentAngle) / 360;
    const growthPerRotation = Math.min(15, maxGrowth / Math.max(1, totalRotations));
    for (let i = 0; i <= steps; i++) {
      const angleAtStep = (i / steps) * currentAngle;
      const radAtStep = (angleAtStep * Math.PI) / 180;
      const currentR = baseR + (Math.abs(angleAtStep) / 360) * growthPerRotation;
      points.push(`${origin.x + currentR * Math.cos(radAtStep)},${origin.y - currentR * Math.sin(radAtStep)}`);
    }
    return `M ${origin.x + baseR},${origin.y} L ${points.join(' ')}`;
  };

  const stepBadgeText = qPhase === 0
    ? (stage === 'rotate' ? '步驟 1/2：轉動終邊' : '步驟 2/2：選象限／軸上')
    : (stage === 'quadrant' ? '步驟 1/2：預判象限／軸上' : '步驟 2/2：轉旋鈕驗證');

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">

      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-3 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-sky-100 border-4 border-sky-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">🧭</div>
            <h2 className="text-2xl font-black text-indigo-950 tracking-wide">廣義角舵手：象限航行</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              先透過 <span className="text-sky-600 font-black">5° 磁吸旋鈕</span>轉動終邊並確認象限；進入高階後改為<span className="text-indigo-600 font-black">先盲判象限／軸上</span>，再轉盤精準定位！
            </p>
          </div>
          <CompactStarPills starsThreshold={starsThreshold} livesMode maxLives={maxLives} />
          <div className="w-full space-y-2">
            <button onClick={startGame} className="w-full py-4 btn-3d-blue text-white font-black text-lg rounded-2xl shadow-xl tracking-wider active:scale-95">{isRelaxMode ? '🌱 開始休閒練習！' : '🚀 開始試煉！'}</button>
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
            <StagePhaseStrip phase={qPhase} labels={['先轉 5° 旋鈕 • 再選象限／軸上', '先預判象限／軸上 • 再轉盤驗證', '多圈角度 • 先預判位置再驗證']} />
            <div data-coach="lv7-target" className="bg-gradient-to-r from-sky-600 to-indigo-700 py-2 px-3.5 flex justify-between items-center text-white border-b-2 border-indigo-800 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded-lg font-black">目標角</span>
                <span className="text-2xl sm:text-3xl font-mono font-black text-white tracking-wider drop-shadow">{question.deg}°</span>
              </div>
              <div className="flex items-center gap-2">
                {stage === 'rotate' ? (
                  <div className="text-right">
                    <span className="text-[10px] text-sky-200 block font-bold leading-none">{stepBadgeText}</span>
                    <span className={`text-xl font-mono font-black leading-none ${
                      currentAngle === question.deg ? 'text-amber-300' : 'text-white'
                    }`}>
                      {currentAngle}°
                    </span>
                  </div>
                ) : (
                  <span className="text-xs font-black bg-amber-400 text-amber-950 px-2.5 py-1 rounded-xl shadow-sm">
                    {stepBadgeText}
                  </span>
                )}
                <SuccessBadge show={isLockedSuccess} />
              </div>
            </div>

            {/* 座標與外環旋鈕畫板（五大區域無虛線設計） */}
            <div data-board="main"
              data-coach="lv7-canvas"
              className="relative w-full flex-1 min-h-0 bg-white flex items-center justify-center overflow-hidden"
            >
              <HintBanner tip={conceptTip} />
              <svg
                ref={dialSvgRef}
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="xMidYMid meet"
                className={`w-full h-full object-contain select-none ${dialInteractive ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                <defs>
                  <pattern id="gridLv7" width="100" height="100" patternUnits="userSpaceOnUse" x="270" y="270">
                    <rect width="100" height="100" fill="#ffffff" />
                    <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#e2e8f0" strokeWidth="2.5" />
                  </pattern>
                  <marker id="arrowHeadLv7" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b" />
                  </marker>
                  <linearGradient id="bezelMetalLv7" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#cbd5e1" />
                    <stop offset="50%" stopColor="#f8fafc" />
                    <stop offset="100%" stopColor="#94a3b8" />
                  </linearGradient>
                </defs>
                <rect width="100%" height="100%" fill="url(#gridLv7)" />

                {/* 第 5 區（底層）：統一「座標大十字 ＋ 中央圓」象限角點擊區（退入底層不遮擋座標軸／終邊／螺旋角，採群組透明度避免交點疊色＋React 狀態確保懸停 100% 亮起） */}
                {(stage === 'quadrant' || (isLockedSuccess && chosenQuadrant === 'axis')) && (() => {
                  const isLit = chosenQuadrant === 'axis';
                  const isPickable = stage === 'quadrant' && !isLockedSuccess;
                  const isSweeping = stage === 'quadrant' && !chosenQuadrant && !isLockedSuccess;
                  const isWrongFlash = wrongBtnKey === 'axis';
                  const isSuccessLit = isLockedSuccess && isLit;
                  const baseColor = isWrongFlash ? '#f43f5e' : isSuccessLit ? '#10b981' : '#38bdf8';
                  const baseOpacity = isWrongFlash ? 0.28 : isSuccessLit ? 0.34 : isLit ? 0.34 : (hoveredAxis && isPickable) ? 0.26 : 0.11;
                  return (
                    <g
                      key={`axis-sweep-${progress}-${stage}-${sweepSeq}`}
                      className={isPickable ? 'cursor-pointer' : 'pointer-events-none'}
                      onPointerEnter={isPickable ? () => setHoveredAxis(true) : undefined}
                      onPointerLeave={() => setHoveredAxis(false)}
                      onClick={isPickable ? (e) => { e.stopPropagation(); setHoveredAxis(false); handleSelectQuadrant('axis'); } : undefined}
                    >
                      {/* 統一群組透明度：大十字感應條 ＋ 中央圓完全無接縫、無邊線、不遮擋上層座標軸 */}
                      <g opacity={baseOpacity} style={{ transition: 'opacity 150ms ease' }}>
                        <rect x="24" y="256" width="492" height="28" rx="14" fill={baseColor} stroke="none" />
                        <rect x="256" y="24" width="28" height="492" rx="14" fill={baseColor} stroke="none" />
                        <circle cx="270" cy="270" r="46" fill={baseColor} stroke="none" />
                      </g>
                      {/* 輪動高亮層（0s 第 1 拍先高亮一圈） */}
                      {isSweeping && !isWrongFlash && (
                        <g style={{ animationDelay: '0s' }} className="animate-quad-sweep pointer-events-none">
                          <g opacity="0.42">
                            <rect x="24" y="256" width="492" height="28" rx="14" fill="#38bdf8" stroke="none" />
                            <rect x="256" y="24" width="28" height="492" rx="14" fill="#38bdf8" stroke="none" />
                            <circle cx="270" cy="270" r="46" fill="#38bdf8" stroke="none" />
                          </g>
                        </g>
                      )}
                      {/* 底層柔和浮水印字樣 */}
                      <text x="270" y="254" fill={isWrongFlash ? '#be123c' : isSuccessLit ? '#047857' : '#0369a1'} fontSize="13" fontWeight="900" textAnchor="middle" dominantBaseline="middle" opacity="0.72" className="pointer-events-none">軸上</text>
                      <text x="270" y="288" fill={isWrongFlash ? '#9f1239' : isSuccessLit ? '#059669' : '#0284c7'} fontSize="11" fontWeight="900" textAnchor="middle" dominantBaseline="middle" opacity="0.68" className="pointer-events-none">象限角</text>
                    </g>
                  );
                })()}

                {/* 第 1～4 區（底層）：大圓扇環無邊線象限（內半徑 66 留白圓心、外半徑 246 與第 5 區大十字齊平構成大圓） */}
                <g key={`sweep-${progress}-${stage}-${sweepSeq}`}>
                {[
                  { key: '1', sx: 1,  sy: -1, delay: '0.22s' },
                  { key: '2', sx: -1, sy: -1, delay: '0.40s' },
                  { key: '3', sx: -1, sy: 1,  delay: '0.58s' },
                  { key: '4', sx: 1,  sy: 1,  delay: '0.76s' }
                ].map(sec => {
                  const rIn = 66, rOut = 246, gap = 28;
                  const dxIn = Math.sqrt(rIn * rIn - gap * gap);
                  const dxOut = Math.sqrt(rOut * rOut - gap * gap);
                  const p1x = 270 + sec.sx * dxIn,  p1y = 270 + sec.sy * gap;
                  const p2x = 270 + sec.sx * dxOut, p2y = 270 + sec.sy * gap;
                  const p3x = 270 + sec.sx * gap,   p3y = 270 + sec.sy * dxOut;
                  const p4x = 270 + sec.sx * gap,   p4y = 270 + sec.sy * dxIn;
                  const outerSweep = (sec.sx * sec.sy > 0) ? 1 : 0;
                  const innerSweep = 1 - outerSweep;
                  const dPath = `M ${p1x} ${p1y} L ${p2x} ${p2y} A ${rOut} ${rOut} 0 0 ${outerSweep} ${p3x} ${p3y} L ${p4x} ${p4y} A ${rIn} ${rIn} 0 0 ${innerSweep} ${p1x} ${p1y} Z`;
                  const isLit = chosenQuadrant === sec.key;
                  const isSuccessLit = isLockedSuccess && isLit;
                  const isPickable = stage === 'quadrant' && !isLockedSuccess;
                  const isSweeping = stage === 'quadrant' && !chosenQuadrant && !isLockedSuccess;
                  const isWrongFlash = wrongBtnKey === sec.key;
                  return (
                    <g key={`sec-${sec.key}`}>
                      <path
                        d={dPath}
                        fill={
                          isWrongFlash ? 'rgba(244, 63, 94, 0.28)' :
                          isSuccessLit ? 'rgba(16, 185, 129, 0.34)' :
                          isLit ? 'rgba(56, 189, 248, 0.34)' :
                          stage === 'quadrant' && !isLockedSuccess ? 'rgba(56, 189, 248, 0.11)' :
                          'transparent'
                        }
                        stroke="none"
                        className={isPickable ? 'cursor-pointer hover:fill-sky-400/25 transition-colors' : 'pointer-events-none'}
                        onClick={isPickable ? () => handleSelectQuadrant(sec.key) : undefined}
                      />
                      {isSweeping && !isWrongFlash && (
                        <path
                          d={dPath}
                          fill="rgba(56, 189, 248, 0.42)"
                          stroke="none"
                          style={{ animationDelay: sec.delay }}
                          className="animate-quad-sweep pointer-events-none"
                        />
                      )}
                    </g>
                  );
                })}
                </g>

                {/* 外環金屬齒紋旋鈕軌道（r = 200~224，pointer-events-none 避免擋住大扇環外側點擊） */}
                <circle cx={270} cy={270} r={212} fill="none" stroke="url(#bezelMetalLv7)" strokeWidth="24" opacity={dialInteractive ? 0.92 : 0.35} className="pointer-events-none" />
                <circle cx={270} cy={270} r={224} fill="none" stroke="#64748b" strokeWidth="2" opacity="0.5" className="pointer-events-none" />
                <circle cx={270} cy={270} r={200} fill="none" stroke="#94a3b8" strokeWidth="2" opacity="0.6" className="pointer-events-none" />
                {bezelTicks.map(deg => {
                  const rRad = (deg * Math.PI) / 180;
                  const isMajor = deg % 15 === 0;
                  const rIn = isMajor ? 202 : 207;
                  const rOut = isMajor ? 222 : 217;
                  return (
                    <line
                      key={`bz-${deg}`}
                      x1={270 + rIn * Math.cos(rRad)} y1={270 - rIn * Math.sin(rRad)}
                      x2={270 + rOut * Math.cos(rRad)} y2={270 - rOut * Math.sin(rRad)}
                      stroke={deg % 90 === 0 ? '#1e293b' : isMajor ? '#475569' : '#94a3b8'}
                      strokeWidth={deg % 90 === 0 ? '3' : isMajor ? '1.8' : '1'}
                      opacity={dialInteractive ? 0.85 : 0.3}
                      className="pointer-events-none"
                    />
                  );
                })}

                {/* 固定座標軸與象限字樣（pointer-events-none 確保不攔截底層五大區懸停與點擊） */}
                <line x1={65} y1={270} x2={475} y2={270} stroke={isLockedSuccess && chosenQuadrant === 'axis' ? '#10b981' : chosenQuadrant === 'axis' ? '#0284c7' : '#64748b'} strokeWidth={chosenQuadrant === 'axis' ? '5' : '2.5'} className="pointer-events-none" />
                <line x1={270} y1={65} x2={270} y2={475} stroke={isLockedSuccess && chosenQuadrant === 'axis' ? '#10b981' : chosenQuadrant === 'axis' ? '#0284c7' : '#64748b'} strokeWidth={chosenQuadrant === 'axis' ? '5' : '2.5'} className="pointer-events-none" />
                <text x="462" y="256" fill={isLockedSuccess && chosenQuadrant === 'axis' ? '#059669' : chosenQuadrant === 'axis' ? '#0369a1' : '#475569'} fontSize="20" fontWeight="900" className="pointer-events-none">x</text>
                <text x="282" y="82" fill={isLockedSuccess && chosenQuadrant === 'axis' ? '#059669' : chosenQuadrant === 'axis' ? '#0369a1' : '#475569'} fontSize="20" fontWeight="900" className="pointer-events-none">y</text>
                <text x="359" y="181" fill={isLockedSuccess && chosenQuadrant === '1' ? '#047857' : chosenQuadrant === '1' || stage === 'quadrant' ? '#0369a1' : '#cbd5e1'} fontSize="44" fontWeight="900" textAnchor="middle" dominantBaseline="middle" opacity={chosenQuadrant === '1' ? 0.98 : stage === 'quadrant' ? 0.85 : 0.75} className="pointer-events-none">I</text>
                <text x="181" y="181" fill={isLockedSuccess && chosenQuadrant === '2' ? '#047857' : chosenQuadrant === '2' || stage === 'quadrant' ? '#0369a1' : '#cbd5e1'} fontSize="44" fontWeight="900" textAnchor="middle" dominantBaseline="middle" opacity={chosenQuadrant === '2' ? 0.98 : stage === 'quadrant' ? 0.85 : 0.75} className="pointer-events-none">II</text>
                <text x="181" y="359" fill={isLockedSuccess && chosenQuadrant === '3' ? '#047857' : chosenQuadrant === '3' || stage === 'quadrant' ? '#0369a1' : '#cbd5e1'} fontSize="44" fontWeight="900" textAnchor="middle" dominantBaseline="middle" opacity={chosenQuadrant === '3' ? 0.98 : stage === 'quadrant' ? 0.85 : 0.75} className="pointer-events-none">III</text>
                <text x="359" y="359" fill={isLockedSuccess && chosenQuadrant === '4' ? '#047857' : chosenQuadrant === '4' || stage === 'quadrant' ? '#0369a1' : '#cbd5e1'} fontSize="44" fontWeight="900" textAnchor="middle" dominantBaseline="middle" opacity={chosenQuadrant === '4' ? 0.98 : stage === 'quadrant' ? 0.85 : 0.75} className="pointer-events-none">IV</text>

                {/* 15° 放射刻度（固定不動） */}
                {rayAngles.map(deg => {
                  const rRad = (deg * Math.PI) / 180;
                  const isAxis = deg % 90 === 0;
                  const showLabel = qPhase === 0 ? (deg % 30 === 0) : qPhase === 1 ? isAxis : false;
                  const labelR = isAxis ? 244 : 242;
                  return (
                    <g key={deg} className="pointer-events-none">
                      <line
                        x1={270} y1={270}
                        x2={270 + R * Math.cos(rRad)} y2={270 - R * Math.sin(rRad)}
                        stroke="#94a3b8"
                        strokeWidth={isAxis ? 2.5 : 1.5}
                        strokeDasharray={isAxis ? "none" : "4 5"}
                        opacity="0.65"
                      />
                      {showLabel && (
                        <text
                          x={270 + labelR * Math.cos(rRad)}
                          y={270 - labelR * Math.sin(rRad)}
                          fill={isAxis ? '#0f172a' : '#475569'}
                          className="dial-degree font-mono pointer-events-none" fontSize={isAxis ? '22' : '21'}
                          fontWeight="900"
                          textAnchor="middle"
                          dominantBaseline="middle"
                        >
                          {deg}°
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* 紅色始邊 */}
                <g className="pointer-events-none">
                  <line x1={270} y1={270} x2={456} y2={270} stroke="#ef4444" strokeWidth="7" strokeLinecap="round" />
                  <rect x="394" y="280" width="48" height="22" fill="white" stroke="#ef4444" strokeWidth="1.5" rx="6" />
                  <text x="418" y="295" fill="#b91c1c" fontSize="17" fontWeight="900" textAnchor="middle">始邊</text>
                </g>

                {/* 終邊與螺旋角（Phase 1/2 預判階段隱藏） */}
                {showTerminal ? (
                  <g className="pointer-events-none">
                    <path d={generateSpiral()} fill="none" stroke={isLockedSuccess ? "#fbbf24" : "#f59e0b"} strokeWidth={isLockedSuccess ? "6" : "4.5"} strokeLinecap="round" strokeLinejoin="round" markerEnd="url(#arrowHeadLv7)" />
                    <line x1={270} y1={270} x2={ptTerminal.x} y2={ptTerminal.y} stroke={isLockedSuccess ? "#f59e0b" : "#2563eb"} strokeWidth={isLockedSuccess ? "10" : "7.5"} strokeLinecap="round" />
                    <circle cx={270} cy={270} r="6.5" fill="#1e293b" stroke="#ffffff" strokeWidth="2.5" />
                    <g transform={`translate(${270 + 122 * Math.cos(currentRad)}, ${270 - 122 * Math.sin(currentRad)})`} className="pointer-events-none">
                      <rect x="-24" y="-11" width="48" height="22" fill="white" stroke={isLockedSuccess ? "#d97706" : "#2563eb"} strokeWidth="1.8" rx="6" />
                      <text x="0" y="1" fill={isLockedSuccess ? "#b45309" : "#1d4ed8"} fontSize="14" fontWeight="900" textAnchor="middle" dominantBaseline="middle">終邊</text>
                    </g>
                    {/* 外環 3D 金屬旋鈕握把 */}
                    <g data-coach="lv7-dial" transform={`translate(${ptKnob.x}, ${ptKnob.y}) rotate(${-currentAngle})`}>
                      {(isDragging || isLockedSuccess) && (
                        <circle cx="0" cy="0" r={isLockedSuccess ? 42 : 36} fill={isLockedSuccess ? "#fde047" : "#60a5fa"} opacity="0.4" className="animate-pulse" />
                      )}
                      <circle cx="0" cy="0" r={isDragging ? 22 : 19} fill={isLockedSuccess ? "#f59e0b" : "#1d4ed8"} stroke="#ffffff" strokeWidth="3.5" className="drop-shadow-md" />
                      <line x1="-8" y1="-4" x2="8" y2="-4" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" />
                      <line x1="-8" y1="0" x2="8" y2="0" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="-8" y1="4" x2="8" y2="4" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" />
                    </g>
                  </g>
                ) : (
                  <g className="pointer-events-none">
                    <circle cx={270} cy={270} r="6.5" fill="#475569" stroke="#ffffff" strokeWidth="2" />
                  </g>
                )}

                {/* 全盤透明觸控層（僅在旋鈕解鎖時啟用） */}
                {dialInteractive && (
                  <circle cx={270} cy={270} r={height} fill="transparent" style={{ touchAction: 'none' }} />
                )}
              </svg>
            </div>

            {/* 底部固定操作區 */}
            <div className="bg-slate-50 border-t-2 border-slate-200 p-2 shrink-0">
              {stage === 'rotate' ? (
                <AngleSteps onStep={stepAngle} disabled={isDragging || isLockedSuccess}>
                <button
                  type="button"
                  data-coach="lv7-lock-btn"
                  onClick={handleLockAngle}
                  disabled={isLockedSuccess}
                  className={`w-full py-3.5 rounded-2xl font-black text-base tracking-wider shadow-md transition-all active:scale-95 flex items-center justify-center gap-2 ${
                    isLockedSuccess
                      ? 'bg-emerald-500 border-b-4 border-emerald-700 text-white'
                      : 'btn-3d-blue text-white'
                  }`}
                >
                  <span>{isLockedSuccess ? '✨ 終邊驗證通過！' : `鎖定終邊（${currentAngle}°）`}</span>
                </button>
                </AngleSteps>
              ) : (
                <div className="w-full py-3.5 px-3 rounded-2xl bg-sky-50 border border-sky-300 text-sky-900 font-black text-sm text-center flex items-center justify-center gap-1.5">
                  <span>👆</span>
                  <span>點擊畫板第 I～IV 象限，或「大十字／圓心」選象限角</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <CoachOverlay
        containerRef={containerRef}
        active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !isLockedSuccess)}
        mode={guideMode || 'spotlight'}
        steps={lv7CoachSteps}
        onDismiss={dismissGuide}
      />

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
          accentClass="text-sky-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level07 };
