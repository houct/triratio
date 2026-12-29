import { useGeometryDrag } from '../../core/usePointerGesture.js';
import React, { useEffect, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { FracText, SqrtText } from '../../components/MathText.jsx';
import { SvgSqrtLabel } from '../../components/SvgSqrtLabel.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { shuffle } from '../../utils/shuffle.js';
import { cosineTask, LV17_COS_P0_EXPLORE, LV17_COS_P1_COS, LV17_COS_P1_SIDE, LV17_COS_P2 } from './Level17Questions.js';

const Level17 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [2, 5, 9];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [armDeg, setArmDeg] = useState(45); // P0 物理張合夾角（30°~150°, 15° 吸附）
  // side 模式槽位：{ a: {id, label} | null, b: {id, label} | null, third: {id, label} (夾角) | null }
  // cos  模式槽位：{ a: {id, label} | null, b: {id, label} | null, third: {id, label} (對邊) | null }
  const [slots, setSlots] = useState({ a: null, b: null, third: null });
  const [formulaDone, setFormulaDone] = useState(false);
  const [solvedAns, setSolvedAns] = useState(null);
  const [wrongId, setWrongId] = useState(null);
  const [wrongOpt, setWrongOpt] = useState(null);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');

  const qPhase = question ? question.phase : 0;
  const isDragPhase = qPhase === 0 && Boolean(question?.kind);
  const activeStageKey = !question || solvedAns ? null : (isDragPhase ? 'p0_drag' : (qPhase === 2 && formulaDone) ? 'p2_calc' : `p${qPhase}_fill`);
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey,
    phase: qPhase,
    enabled: gameState === 'playing' && !solvedAns,
    finalStageKey: 'p2_calc'
  });

  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const deckRef = useRef([]);
  const questionMissedRef = useRef(false);
  const pendingNextRef = useRef(null);
  const justSolvedAtRef = useRef(0);

  const handleConfirmSkip = () => {
    if (!pendingNextRef.current) return;
    if (Date.now() - justSolvedAtRef.current < 260) return;
    const fn = pendingNextRef.current;
    pendingNextRef.current = null;
    audio.sfxClick();
    fn();
  };

  // P0：2 題物理探索（90° 畢氏退化 → 120° 鈍角變長）｜P1：3 題防干擾求邊與反求 cos θ｜P2：4 題列式＋心算（2 題求邊長 x ＋ 2 題反求 cos θ）
  const buildDeck = () => {
    const p1SideCnt = Math.random() < 0.5 ? 2 : 1;
    const p1List = shuffle([
      ...shuffle([...LV17_COS_P1_SIDE]).slice(0, p1SideCnt).map(q => ({ ...q, phase: 1 })),
      ...shuffle([...LV17_COS_P1_COS]).slice(0, 3 - p1SideCnt).map((q, i) => ({ ...q, phase: 1, identify: i === 0 }))
    ]);
    const p2Side = shuffle(LV17_COS_P2.filter(q => q.mode === 'side')).slice(0, 2);
    const p2Cos = [
      shuffle(LV17_COS_P2.filter(q => q.mode === 'cos' && !q.transfer))[0],
      { ...shuffle(LV17_COS_P2.filter(q => q.transfer))[0], identify: true }
    ];
    const p2List = shuffle([...p2Side, ...p2Cos]).map(q => ({ ...q, phase: 2, shuffledOpts: shuffle([...q.opts]) }));
    return [
      ...LV17_COS_P0_EXPLORE.map(q => ({ ...q, phase: 0 })),
      ...p1List,
      ...p2List
    ];
  };

  const nextQuestion = (curProg) => {
    const q = deckRef.current[Math.min(curProg, deckRef.current.length - 1)] || buildDeck()[0];
    questionMissedRef.current = false;
    setQuestion(q);
    setArmDeg(q.initDeg ?? 45);
    setSlots({ a: null, b: null, third: null });
    setFormulaDone(false);
    setSolvedAns(null);
    setWrongId(null);
    setWrongOpt(null);
    setConceptTip(null);
    pendingNextRef.current = null;
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || solvedAns));

  const startGame = () => {
    deckRef.current = buildDeck();
    setFeedbackAnim('');
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => { startGame(); }, []);

  const triggerSuccess = (ansLabel) => {
    audio.sfxBonus();
    justSolvedAtRef.current = Date.now();
    setSolvedAns(ansLabel);
    setFeedbackAnim('animate-correct');
    const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: null });
    setConceptTip({
      tone: 'success',
      canSkip: true,
      skipLabel: completed ? '輕點查看結算 ▸' : '輕點繼續 ▸',
      text: question.formula,
      id: Date.now()
    });
    pendingNextRef.current = () => {
      pendingNextRef.current = null;
      setFeedbackAnim('');
      if (completed) finishNow();
      else nextQuestion(nextProgress);
    };
  };

  const triggerWrong = (errText, badItemId = null, badOptVal = null) => {
    audio.sfxError();
    const alreadyMissed = questionMissedRef.current;
    questionMissedRef.current = true;
    const { gameOver } = alreadyMissed ? { gameOver: false } : recordWrong({ delayEndMs: 460 });
    if (badItemId) setWrongId(badItemId);
    if (badOptVal) setWrongOpt(badOptVal);
    setConceptTip({ text: errText, id: Date.now() });
    setFeedbackAnim('animate-shake');
    if (!gameOver) {
      setTimeout(() => {
        setFeedbackAnim('');
        setWrongId(null);
        setWrongOpt(null);
      }, 380);
    }
  };

  // ===== P0 物理張合夾角拖曳處理（放大版幾何 ＋ getScreenCTM 精準座標換算 ＋ 全畫板點拖防手機捲動） =====
  const P0_VW = 310, P0_VH = 206, P0_OX = 128, P0_OY = 170, P0_BASE = 144, P0_ARM = 108;
  const updateCosArmFromClient = (clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return;
    let sx, sy;
    const ctm = svg.getScreenCTM ? svg.getScreenCTM() : null;
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());
      sx = svgPt.x;
      sy = svgPt.y;
    } else {
      const rect = svg.getBoundingClientRect();
      const scale = Math.min(rect.width / P0_VW, rect.height / P0_VH);
      const offX = (rect.width - P0_VW * scale) / 2;
      const offY = (rect.height - P0_VH * scale) / 2;
      sx = (clientX - rect.left - offX) / scale;
      sy = (clientY - rect.top - offY) / scale;
    }
    const dx = sx - P0_OX;
    const dy = P0_OY - sy;
    let deg = Math.atan2(Math.max(8, dy), dx) * (180 / Math.PI);
    deg = Math.max(30, Math.min(150, Math.round(deg / 15) * 15));
    setArmDeg(prev => {
      if (prev !== deg) audio.sfxTick();
      return deg;
    });
  };

  const drag = useGeometryDrag();
  const handleCosArmPointerDown = (e) => {
    if (gameState !== 'playing' || !question || !isDragPhase || solvedAns) return;
    if (drag.start(e, updateCosArmFromClient, () => setArmDeg(armDeg)) && showGuide) dismissGuide();
  };

  const handleConfirmP0 = () => {
    if (drag.active.current) return;
    if (gameState !== 'playing' || !question || !isDragPhase || solvedAns || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (armDeg === question.targetDeg) {
      triggerSuccess(`${armDeg}°`);
    } else if (question.kind === 'pythagoras') {
      triggerWrong(`目前 ${armDeg}° 的修正項還沒歸零喔！試試把夾角轉直成 90°（cos 90° = 0）！`);
    } else {
      triggerWrong(`目標是鈍角 120°（cos 120° = −½），往左拉開到 120° 看看對邊如何突破 5！`);
    }
  };

  // 一般題自由點選，辨識題由玩家決定減號後的對邊。
  const checkFormulaComplete = (nextSlots) => {
    if (nextSlots.a && nextSlots.b && nextSlots.third) {
      setFormulaDone(true);
      if (!question.needCalc) {
        triggerSuccess('公式完成');
      }
    }
  };

  const handlePickEdge = (edge) => {
    if (gameState !== 'playing' || !question || isDragPhase || formulaDone || solvedAns || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (question.identify) {
      if (edge.role !== 'opp') {
        triggerWrong('這條邊與 θ 相接。找出沒有碰到 θ 頂點的那一邊。', edge.id);
        return;
      }
      const [a, b] = question.edges.filter(e => e.role === 'adj');
      const next = { a, b, third: edge };
      setSlots(next);
      setConceptTip(null);
      checkFormulaComplete(next);
      return;
    }
    if (edge.role === 'unknown') {
      triggerWrong('x 是我們要求解的未知邊（已經在等號左邊囉），請點選「已知的兩鄰邊」或「夾角」！', edge.id);
      return;
    }
    if ((slots.a && slots.a.id === edge.id) || (slots.b && slots.b.id === edge.id) || (slots.third && slots.third.id === edge.id)) return;

    if (question.mode === 'side') {
      if (edge.role === 'adj') {
        const targetKey = !slots.a ? 'a' : !slots.b ? 'b' : null;
        if (!targetKey) {
          audio.sfxClick();
          setConceptTip({ text: '兩條鄰邊已填好，請改點圖中的「夾角」填入 cos( )！', id: Date.now() });
          return;
        }
        audio.sfxTick();
        const nextSlots = { ...slots, [targetKey]: { id: edge.id, label: edge.label } };
        setSlots(nextSlots);
        setConceptTip(null);
        checkFormulaComplete(nextSlots);
      }
    } else {
      // mode === 'cos'：不限順序！鄰邊自動填前兩格並同步分母，對邊自動填減號後
      if (edge.role === 'adj') {
        const targetKey = !slots.a ? 'a' : !slots.b ? 'b' : null;
        if (!targetKey) {
          audio.sfxClick();
          setConceptTip({ text: '兩條鄰邊已填好，請點選「角 θ 的對邊」放入減號後面！', id: Date.now() });
          return;
        }
        audio.sfxTick();
        const nextSlots = { ...slots, [targetKey]: { id: edge.id, label: edge.label } };
        setSlots(nextSlots);
        setConceptTip(null);
        checkFormulaComplete(nextSlots);
      } else if (edge.role === 'opp') {
        if (slots.third) return;
        audio.sfxTick();
        const nextSlots = { ...slots, third: { id: edge.id, label: edge.label } };
        setSlots(nextSlots);
        setConceptTip(null);
        checkFormulaComplete(nextSlots);
      }
    }
  };

  const handlePickAngle = (ang) => {
    if (gameState !== 'playing' || !question || isDragPhase || formulaDone || solvedAns || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (question.mode === 'cos') {
      triggerWrong(question.identify ? '請找出不經過 θ 頂點的那條邊。' : 'θ 已經在公式左邊 cos θ 了！請點選三角形的「三條邊」填入右邊分數！', ang.id);
      return;
    }
    if (slots.third) return;
    if (ang.role === 'inc') {
      audio.sfxTick();
      const nextSlots = { ...slots, third: { id: ang.id, label: ang.label } };
      setSlots(nextSlots);
      setConceptTip(null);
      checkFormulaComplete(nextSlots);
    } else {
      triggerWrong(`${ang.label} 不是兩鄰邊的夾角（也不是 x 的對角），請選「正對未知邊 x 的夾角」！`, ang.id);
    }
  };

  const handlePickCalcOpt = (opt) => {
    if (gameState !== 'playing' || !question || !formulaDone || solvedAns || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (opt === question.ans) {
      triggerSuccess(opt);
    } else {
      triggerWrong(
        isSideMode
          ? `代入 ${question.cosHint} 再心算一次 x²，最後記得開根號求 x 喔！`
          : `再算一次分子（${question.cosHint}）除以分母 2ab 約分看看喔！`,
        null,
        opt
      );
    }
  };

  const slotBoxClass = (filled) => {
    if (filled) return 'border-emerald-500 bg-emerald-100 text-emerald-900';
    return 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_8px_rgba(251,191,36,0.5)]';
  };

  const task = cosineTask(question?.mode, question?.identify);
  const isSideMode = !question || question.mode === 'side';
  const usedEdgeIds = new Set([slots.a?.id, slots.b?.id, question?.mode === 'cos' ? slots.third?.id : null].filter(Boolean));
  const usedAngId = question?.mode === 'side' ? slots.third?.id : null;

  // P0 即時幾何與餘弦修正項數據
  const p0Rad = (armDeg * Math.PI) / 180;
  const p0Ax = P0_OX + P0_ARM * Math.cos(p0Rad);
  const p0Ay = P0_OY - P0_ARM * Math.sin(p0Rad);
  const p0Bx = P0_OX + P0_BASE, p0By = P0_OY;
  const p0CosVal = Math.cos(p0Rad);
  const p0CorrTerm = isDragPhase && question ? (-2 * question.a * question.b * p0CosVal) : 0;
  const p0C2 = isDragPhase && question ? (question.a * question.a + question.b * question.b + p0CorrTerm) : 25;
  const p0C = Math.sqrt(Math.max(0.01, p0C2));

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'playing' && question && (
        <div onClick={handleConfirmSkip} className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
          <GameHUD
            progress={progress} starsThreshold={starsThreshold} lives={lives} maxLives={maxLives}
            healStreak={healStreak} healTarget={healTarget} onManualEnd={finishNow} onOpenGuide={openGuide}
          />

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-amber-900 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${solvedAns ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={qPhase} labels={['物理探索 • 張合夾角看畢氏與餘弦修正項', '防干擾列式 • ' + task.goal, '公式代入與心算 • ' + task.goal]} />

            {/* 置頂清爽指令列（比照 Lv.15 / Lv.16 統一高易讀版面） */}
            <div className="bg-gradient-to-r from-amber-800 to-orange-900 min-h-[44px] px-3 py-1.5 flex justify-between items-center text-white border-b-2 border-amber-950 shrink-0">
              <div className="flex-1 text-center font-black text-xs sm:text-sm text-amber-50 leading-snug">
                {isDragPhase
                  ? (question.kind === 'pythagoras'
                      ? '拖曳光臂張合夾角，找出讓修正項歸零（退化為畢氏定理）的角度！'
                      : '拉開夾角至 120°（鈍角），觀察 cos 120° = −½ 如何讓對邊突破 5！')
                  : !formulaDone
                  ? task.setup
                  : (question.needCalc && !solvedAns
                      ? (isSideMode ? `公式完成！搭配 ${question.cosHint} 心算選出 x` : '公式完成！心算分子除以分母選出 cos θ')
                      : '餘弦定理公式代入完成！')}
              </div>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <SuccessBadge show={Boolean(solvedAns)} />
              </span>
            </div>

            {/* 繪圖區頂部：滿寬大字餘弦定理公式區 */}
            <div data-coach="lv17-formula" className="bg-amber-50/90 border-b border-amber-200/90 px-2.5 py-2 shrink-0 flex items-center justify-center">
              {isDragPhase ? (
                <div className="flex flex-col items-center gap-0.5">
                  <div className="flex items-center justify-center flex-wrap gap-1 font-serif font-black text-sm sm:text-base text-amber-950 leading-none">
                    <span className="text-amber-700 italic">c²</span>
                    <span>= {question.a}² + {question.b}²</span>
                    <span key={armDeg} className={`live-number w-[96px] py-0.5 rounded-lg font-mono tabular-nums text-center text-xs sm:text-sm border inline-block ${
                      armDeg === 90
                        ? 'bg-emerald-100 border-emerald-500 text-emerald-800'
                        : armDeg > 90
                        ? 'bg-rose-100 border-rose-400 text-rose-800'
                        : 'bg-sky-100 border-sky-400 text-sky-800'
                    }`}>
                      {armDeg === 90 ? '− 0（畢氏！）' : p0CorrTerm > 0 ? `+ ${Math.abs(p0CorrTerm).toFixed(1)}` : `− ${Math.abs(p0CorrTerm).toFixed(1)}`}
                    </span>
                    <span className="w-[74px] text-amber-800 font-mono tabular-nums text-left text-xs sm:text-sm inline-block">⇒ c ≈ {Math.abs(p0C - Math.round(p0C)) < 0.02 ? Math.round(p0C) : p0C.toFixed(1)}</span>
                  </div>
                </div>
              ) : isSideMode ? (
                <div className="flex items-center justify-center flex-wrap gap-1 font-serif font-black text-sm sm:text-base text-slate-800 leading-none">
                  <span className="text-amber-700 italic">x²</span>
                  <span>=</span>
                  <span className={`min-w-[28px] h-[28px] px-1.5 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs sm:text-sm ${slotBoxClass(slots.a)}`}>
                    {slots.a ? slots.a.label : '鄰'}
                  </span>
                  <sup className="-ml-0.5 text-[11px]">2</sup>
                  <span>+</span>
                  <span className={`min-w-[28px] h-[28px] px-1.5 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs sm:text-sm ${slotBoxClass(slots.b)}`}>
                    {slots.b ? slots.b.label : '鄰'}
                  </span>
                  <sup className="-ml-0.5 text-[11px]">2</sup>
                  <span>− 2·</span>
                  <span className={`min-w-[22px] h-[24px] px-1 rounded-md border inline-flex items-center justify-center font-mono text-xs ${slots.a ? 'border-emerald-400 bg-emerald-100 text-emerald-900' : 'border-slate-300 bg-white text-slate-400'}`}>
                    {slots.a ? slots.a.label : '鄰'}
                  </span>
                  <span>·</span>
                  <span className={`min-w-[22px] h-[24px] px-1 rounded-md border inline-flex items-center justify-center font-mono text-xs ${slots.b ? 'border-emerald-400 bg-emerald-100 text-emerald-900' : 'border-slate-300 bg-white text-slate-400'}`}>
                    {slots.b ? slots.b.label : '鄰'}
                  </span>
                  <span>·cos(</span>
                  <span className={`min-w-[40px] h-[28px] px-1.5 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs sm:text-sm ${slotBoxClass(slots.third)}`}>
                    {slots.third ? slots.third.label : '夾角'}
                  </span>
                  <span>)</span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 font-serif font-black text-sm sm:text-base text-slate-800 leading-none">
                  <span className="text-amber-800 whitespace-nowrap">cos θ =</span>
                  <div className="inline-flex flex-col items-center">
                    <div className="flex items-center gap-0.5 pb-1">
                      <span className={`min-w-[28px] h-[25px] px-1.5 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs ${slotBoxClass(slots.a)}`}>
                        {slots.a ? slots.a.label : '鄰'}
                      </span>
                      <sup className="text-[10px]">2</sup>
                      <span className="mx-0.5">+</span>
                      <span className={`min-w-[28px] h-[25px] px-1.5 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs ${slotBoxClass(slots.b)}`}>
                        {slots.b ? slots.b.label : '鄰'}
                      </span>
                      <sup className="text-[10px]">2</sup>
                      <span className="mx-0.5 text-rose-600">−</span>
                      <span className={`min-w-[34px] h-[25px] px-1.5 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs ${slotBoxClass(slots.third)}`}>
                        {slots.third ? slots.third.label : '對邊'}
                      </span>
                      <sup className="text-[10px]">2</sup>
                    </div>
                    <div className="w-full h-[2px] bg-slate-600 rounded-full" />
                    <div className="flex items-center gap-0.5 pt-1 text-xs">
                      <span>2 ·</span>
                      <span className={`min-w-[22px] h-[22px] px-1 rounded-md border inline-flex items-center justify-center font-mono ${slots.a ? 'border-emerald-400 bg-emerald-100 text-emerald-900' : 'border-slate-300 bg-white text-slate-400'}`}>
                        {slots.a ? slots.a.label : '鄰'}
                      </span>
                      <span>·</span>
                      <span className={`min-w-[22px] h-[22px] px-1 rounded-md border inline-flex items-center justify-center font-mono ${slots.b ? 'border-emerald-400 bg-emerald-100 text-emerald-900' : 'border-slate-300 bg-white text-slate-400'}`}>
                        {slots.b ? slots.b.label : '鄰'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 乾淨明亮幾何三角形互動畫板（P0 物理張合光臂 ｜ P1/P2 不限順序點選代入） */}
            <div data-board="main" data-coach="lv17-board" className="relative w-full flex-1 min-h-0 bg-gradient-to-b from-amber-50/40 via-white to-slate-50/70 flex items-center justify-center overflow-hidden px-2 py-1">
              <HintBanner tip={conceptTip} />
              {isDragPhase ? (
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${P0_VW} ${P0_VH}`}
                  onPointerDown={handleCosArmPointerDown}
                  style={{ touchAction: 'none' }}
                  className={`w-full h-full object-contain select-none touch-none ${solvedAns ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
                >
                  {/* Layer 1：半圓量角雷達弧 ＋ 90° 畢氏基準參考虛線 */}
                  <path
                    d={`M ${P0_OX + P0_ARM} ${P0_OY} A ${P0_ARM} ${P0_ARM} 0 0 0 ${P0_OX - P0_ARM} ${P0_OY}`}
                    fill="none" stroke="#cbd5e1" strokeWidth="1.4" strokeDasharray="4 4"
                  />
                  <line x1={P0_OX} y1={P0_OY} x2={P0_OX} y2={P0_OY - P0_ARM} stroke="#10b981" strokeWidth="1.3" strokeDasharray="4 4" opacity={armDeg === 90 ? 0.9 : 0.38} />
                  <line x1={P0_OX} y1={P0_OY - P0_ARM} x2={p0Bx} y2={p0By} stroke="#10b981" strokeWidth="1.2" strokeDasharray="4 4" opacity={armDeg === 90 ? 0 : 0.3} />

                  {/* Layer 2：三角形淡色填充 ＋ 夾角扇形／直角符號 */}
                  <polygon
                    points={`${P0_OX},${P0_OY} ${p0Bx},${p0By} ${p0Ax},${p0Ay}`}
                    fill={armDeg === 90 ? 'rgba(16,185,129,0.20)' : armDeg > 90 ? 'rgba(244,63,94,0.14)' : 'rgba(56,189,248,0.14)'}
                    stroke="none"
                  />
                  {armDeg === 90 ? (
                    <path d={`M ${P0_OX + 17} ${P0_OY} L ${P0_OX + 17} ${P0_OY - 17} L ${P0_OX} ${P0_OY - 17}`} fill="none" stroke="#059669" strokeWidth="2.5" />
                  ) : (
                    <path
                      d={`M ${P0_OX} ${P0_OY} L ${P0_OX + 30} ${P0_OY} A 30 30 0 0 0 ${P0_OX + 30 * Math.cos(p0Rad)} ${P0_OY - 30 * Math.sin(p0Rad)} Z`}
                      fill={armDeg > 90 ? 'rgba(244,63,94,0.24)' : 'rgba(56,189,248,0.24)'}
                      stroke={armDeg > 90 ? '#e11d48' : '#0284c7'}
                      strokeWidth="1.8"
                    />
                  )}

                  {/* Layer 3：三條邊線 ＋ 頂點圓點 */}
                  <line x1={P0_OX} y1={P0_OY} x2={p0Bx} y2={p0By} stroke="#1e293b" strokeWidth="4.2" strokeLinecap="round" />
                  <line x1={P0_OX} y1={P0_OY} x2={p0Ax} y2={p0Ay} stroke="#d97706" strokeWidth="4.2" strokeLinecap="round" />
                  <line
                    x1={p0Ax} y1={p0Ay} x2={p0Bx} y2={p0By}
                    stroke={armDeg === 90 ? '#059669' : armDeg > 90 ? '#e11d48' : '#0284c7'}
                    strokeWidth="4.4" strokeLinecap="round"
                  />
                  <circle data-coach="lv17-p0-pivot" cx={P0_OX} cy={P0_OY} r="5" fill="#0f172a" stroke="#ffffff" strokeWidth="2" />
                  <circle cx={p0Bx} cy={p0By} r="4.5" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />

                  {/* Layer 4（最頂層）：角度文字、底邊標籤、沿向外法線推出的對邊 c 標籤、金球拉柄 */}
                  <text
                    x={P0_OX + 46 * Math.cos(p0Rad / 2)}
                    y={P0_OY - 46 * Math.sin(p0Rad / 2) + 4}
                    fill={armDeg === 90 ? '#047857' : armDeg > 90 ? '#be123c' : '#0369a1'}
                    fontSize="12.5" fontWeight="900" textAnchor="middle" className="font-mono"
                  >
                    {armDeg}°
                  </text>
                  <rect x={(P0_OX + p0Bx) / 2 - 16} y={P0_OY + 8} width="32" height="21" rx="10.5" fill="#ffffff" stroke="#475569" strokeWidth="1.8" />
                  <text x={(P0_OX + p0Bx) / 2} y={P0_OY + 19.5} fill="#0f172a" fontSize="12.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">{question.a}</text>

                  {(() => {
                    // 對邊 c 標籤沿對邊 AB 的向外法線推出 20px，任何角度都零交疊
                    const mx = (p0Ax + p0Bx) / 2;
                    const my = (p0Ay + p0By) / 2;
                    const dx = p0Bx - p0Ax, dy = p0By - p0Ay;
                    const dl = Math.hypot(dx, dy) || 1;
                    let nx = -dy / dl, ny = dx / dl;
                    const triCx = (P0_OX + p0Bx + p0Ax) / 3;
                    const triCy = (P0_OY + p0By + p0Ay) / 3;
                    if ((mx - triCx) * nx + (my - triCy) * ny < 0) { nx = -nx; ny = -ny; }
                    const lx = Math.max(34, Math.min(P0_VW - 34, mx + nx * 21));
                    const ly = Math.max(16, Math.min(P0_VH - 16, my + ny * 21));
                    return (
                      <g className="pointer-events-none">
                        <rect
                          x={lx - 28} y={ly - 11} width="56" height="22" rx="11"
                          fill={armDeg === 90 ? '#ecfdf5' : armDeg > 90 ? '#fff1f2' : '#f0f9ff'}
                          stroke={armDeg === 90 ? '#059669' : armDeg > 90 ? '#e11d48' : '#0284c7'}
                          strokeWidth="1.8"
                        />
                        <text
                          x={lx} y={ly + 1}
                          fill={armDeg === 90 ? '#047857' : armDeg > 90 ? '#be123c' : '#0369a1'}
                          fontSize="11.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono"
                        >
                          c={Math.abs(p0C - Math.round(p0C)) < 0.02 ? Math.round(p0C) : p0C.toFixed(1)}
                        </text>
                      </g>
                    );
                  })()}

                  {/* 旋轉光臂邊長 b 膠囊（沿向外法線推出至三角形外側，與對邊 c、夾角零交疊） */}
                  {(() => {
                    const t = 0.54;
                    const mx = P0_OX + (p0Ax - P0_OX) * t;
                    const my = P0_OY + (p0Ay - P0_OY) * t;
                    const bx = Math.max(24, Math.min(P0_VW - 24, mx - Math.sin(p0Rad) * 20));
                    const by = Math.max(16, Math.min(P0_OY - 16, my - Math.cos(p0Rad) * 20));
                    return (
                      <g className="pointer-events-none">
                        <rect x={bx - 16} y={by - 10.5} width="32" height="21" rx="10.5" fill="#ffffff" stroke="#d97706" strokeWidth="1.8" />
                        <text x={bx} y={by + 1} fill="#92400e" fontSize="12.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">
                          {question.b}
                        </text>
                      </g>
                    );
                  })()}

                  {/* 純操作金色握把 */}
                  <g className="pointer-events-none">
                    {!solvedAns && (
                      <circle cx={p0Ax} cy={p0Ay} r="20" fill="rgba(245,158,11,0.18)" stroke="rgba(245,158,11,0.45)" strokeWidth="1.5" />
                    )}
                    <circle data-coach="lv17-p0-knob" cx={p0Ax} cy={p0Ay} r="12.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="2.6" className={solvedAns ? '' : 'animate-pulse'} />
                    <circle cx={p0Ax} cy={p0Ay} r="3.8" fill="#ffffff" />
                  </g>
                </svg>
              ) : (() => {
                const [p0, p1, p2] = question.pts;
                const cx = (p0[0] + p1[0] + p2[0]) / 3;
                const cy = (p0[1] + p1[1] + p2[1]) / 3;
                const edgeCoords = {
                  e01: [p0, p1],
                  e12: [p1, p2],
                  e20: [p2, p0]
                };
                const vertMap = {
                  v0: { v: p0, u1: p1, u2: p2 },
                  v1: { v: p1, u1: p0, u2: p2 },
                  v2: { v: p2, u1: p0, u2: p1 }
                };

                const getEdgeMidOut = (A, B, dist = 21) => {
                  const mx = (A[0] + B[0]) / 2;
                  const my = (A[1] + B[1]) / 2;
                  const dx = B[0] - A[0], dy = B[1] - A[1];
                  let nx = -dy, ny = dx;
                  const len = Math.hypot(nx, ny) || 1;
                  nx /= len; ny /= len;
                  if ((mx - cx) * nx + (my - cy) * ny < 0) { nx = -nx; ny = -ny; }
                  return { x: mx + nx * dist, y: my + ny * dist };
                };

                const getAngleArc = (v, u1, u2) => {
                  const a1 = Math.atan2(u1[1] - v[1], u1[0] - v[0]);
                  const a2 = Math.atan2(u2[1] - v[1], u2[0] - v[0]);
                  let diff = a2 - a1;
                  while (diff > Math.PI) diff -= 2 * Math.PI;
                  while (diff < -Math.PI) diff += 2 * Math.PI;
                  const angDeg = Math.abs(diff) * (180 / Math.PI);
                  const r = angDeg < 40 ? 18 : angDeg < 75 ? 22 : 25;
                  const labelDist = angDeg < 35 ? 45 : angDeg < 55 ? 38 : angDeg < 85 ? 32 : 28;
                  const sweep = diff >= 0 ? 1 : 0;
                  const sx = v[0] + r * Math.cos(a1), sy = v[1] + r * Math.sin(a1);
                  const ex = v[0] + r * Math.cos(a2), ey = v[1] + r * Math.sin(a2);
                  const midA = a1 + diff / 2;
                  const lx = v[0] + labelDist * Math.cos(midA);
                  const ly = v[1] + labelDist * Math.sin(midA);
                  return {
                    sectorPath: `M ${v[0]} ${v[1]} L ${sx} ${sy} A ${r} ${r} 0 0 ${sweep} ${ex} ${ey} Z`,
                    arcPath: `M ${sx} ${sy} A ${r} ${r} 0 0 ${sweep} ${ex} ${ey}`,
                    lx, ly
                  };
                };

                // 動態貼合 viewBox ＋ 等比統一字體縮放 s = vbW / 260（確保每題肉眼字體大小與 Lv.16 一致）
                const pad = 34;
                const minX = Math.min(p0[0], p1[0], p2[0]) - pad;
                const maxX = Math.max(p0[0], p1[0], p2[0]) + pad;
                const minY = Math.min(p0[1], p1[1], p2[1]) - pad;
                const maxY = Math.max(p0[1], p1[1], p2[1]) + pad;
                const vbW = Math.max(180, maxX - minX);
                const vbH = Math.max(150, maxY - minY);
                const s = Math.max(0.85, Math.min(1.22, vbW / 260));

                const angleItems = question.angles.map(ang => {
                  const { v, u1, u2 } = vertMap[ang.id];
                  return { ang, geo: getAngleArc(v, u1, u2) };
                });
                const edgeItems = question.edges.map(edge => {
                  const [A, B] = edgeCoords[edge.id];
                  return { edge, A, B, pos: getEdgeMidOut(A, B, 21) };
                });

                return (
                  <svg viewBox={`${minX.toFixed(1)} ${minY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`} className="w-full h-full object-contain select-none">
                    {/* Layer 1：三角形淡色填充 ＋ 角度扇形與弧線 */}
                    <polygon
                      points={`${p0[0]},${p0[1]} ${p1[0]},${p1[1]} ${p2[0]},${p2[1]}`}
                      fill="rgba(251, 191, 36, 0.10)"
                      stroke="none"
                    />
                    {angleItems.map(({ ang, geo }) => {
                      const isPicked = usedAngId === ang.id;
                      const isWrong = wrongId === ang.id;
                      const isTargetTheta = ang.role === 'target';
                      const fillSector = isWrong ? 'rgba(244,63,94,0.32)'
                        : isPicked ? 'rgba(16,185,129,0.28)'
                        : isTargetTheta ? 'rgba(139,92,246,0.24)'
                        : 'rgba(245,158,11,0.24)';
                      const strokeArc = isWrong ? '#e11d48'
                        : isPicked ? '#059669'
                        : isTargetTheta ? '#7c3aed'
                        : '#d97706';
                      return (
                        <g
                          key={`asec-${ang.id}`}
                          onClick={(e) => { e.stopPropagation(); handlePickAngle(ang); }}
                          className={formulaDone || solvedAns ? 'cursor-default' : 'cursor-pointer'}
                        >
                          <path d={geo.sectorPath} fill={fillSector} />
                          <path d={geo.arcPath} fill="none" stroke={strokeArc} strokeWidth="2.2" strokeLinecap="round" />
                        </g>
                      );
                    })}

                    {/* Layer 2：三條邊線 ＋ 三頂點白心圓點 */}
                    {edgeItems.map(({ edge, A, B }) => {
                      const isUnknown = edge.role === 'unknown';
                      const isPicked = usedEdgeIds.has(edge.id);
                      const isWrong = wrongId === edge.id;
                      const isOppPicked = question.mode === 'cos' && slots.third?.id === edge.id;
                      const lineStroke = isWrong ? '#e11d48'
                        : isOppPicked ? '#e11d48'
                        : isPicked ? '#10b981'
                        : isUnknown ? '#d97706'
                        : '#334155';
                      return (
                        <g
                          key={`eline-${edge.id}`}
                          onClick={(e) => { e.stopPropagation(); handlePickEdge(edge); }}
                          className={formulaDone || solvedAns ? 'cursor-default' : 'cursor-pointer'}
                        >
                          <line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke="transparent" strokeWidth="18" />
                          <line
                            x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]}
                            stroke={lineStroke}
                            strokeWidth={isPicked || isUnknown ? '4.4' : '3.4'}
                            strokeDasharray={isUnknown ? '7 5' : undefined}
                            strokeLinecap="round"
                          />
                        </g>
                      );
                    })}
                    {question.pts.map((p, idx) => (
                      <circle key={`vdot-${idx}`} cx={p[0]} cy={p[1]} r="4.2" fill="#ffffff" stroke="#1e293b" strokeWidth="2.3" className="pointer-events-none" />
                    ))}

                    {/* Layer 3（最頂層）：所有角度膠囊與邊長膠囊（絕不被邊線壓到，且答案根號帶標準頂線） */}
                    {angleItems.map(({ ang, geo }) => {
                      const isPicked = usedAngId === ang.id;
                      const isWrong = wrongId === ang.id;
                      const isTargetTheta = ang.role === 'target';
                      const strokeArc = isWrong ? '#e11d48'
                        : isPicked ? '#059669'
                        : isTargetTheta ? '#7c3aed'
                        : '#d97706';
                      const pillBg = isWrong ? '#f43f5e'
                        : isPicked ? '#10b981'
                        : isTargetTheta ? '#7c3aed'
                        : (isSideMode && !slots.third && !formulaDone ? '#fef3c7' : '#ffffff');
                      const pillText = (isWrong || isPicked || isTargetTheta) ? '#ffffff' : '#92400e';
                      const aw = 38 * s, ah = 21 * s;
                      return (
                        <g
                          key={`apill-${ang.id}`}
                          onClick={(e) => { e.stopPropagation(); handlePickAngle(ang); }}
                          className={formulaDone || solvedAns ? 'cursor-default' : 'cursor-pointer'}
                        >
                          <rect
                            x={geo.lx - aw / 2} y={geo.ly - ah / 2} width={aw} height={ah} rx={ah / 2}
                            fill={pillBg} stroke={strokeArc} strokeWidth={1.8 * s}
                          />
                          <text
                            x={geo.lx} y={geo.ly + 0.8 * s}
                            fill={pillText} fontSize={(isTargetTheta ? 13 : 11) * s} fontWeight="900"
                            textAnchor="middle" dominantBaseline="middle"
                            fontFamily={isTargetTheta ? 'serif' : 'monospace'}
                            fontStyle={isTargetTheta ? 'italic' : 'normal'}
                          >
                            {ang.label}
                          </text>
                        </g>
                      );
                    })}
                    {edgeItems.map(({ edge, pos }) => {
                      const isUnknown = edge.role === 'unknown';
                      const isPicked = usedEdgeIds.has(edge.id);
                      const isWrong = wrongId === edge.id;
                      const isOppPicked = question.mode === 'cos' && slots.third?.id === edge.id;
                      const pillBg = isWrong ? '#f43f5e'
                        : isOppPicked ? '#f43f5e'
                        : isPicked ? '#10b981'
                        : isUnknown ? '#fef3c7'
                        : '#ffffff';
                      const pillStroke = isWrong ? '#be123c'
                        : isOppPicked ? '#be123c'
                        : isPicked ? '#047857'
                        : isUnknown ? '#d97706'
                        : '#475569';
                      const pillText = (isWrong || isPicked || isOppPicked) ? '#ffffff' : (isUnknown ? '#b45309' : '#0f172a');
                      const shownLabel = isUnknown && solvedAns && question.needCalc ? solvedAns : edge.label;
                      const ew = (String(shownLabel).length >= 3 ? 46 : 38) * s;
                      const eh = 24 * s;
                      return (
                        <g
                          key={`epill-${edge.id}`}
                          onClick={(e) => { e.stopPropagation(); handlePickEdge(edge); }}
                          className={formulaDone || solvedAns ? 'cursor-default' : 'cursor-pointer'}
                        >
                          <rect
                            x={pos.x - ew / 2} y={pos.y - eh / 2} width={ew} height={eh} rx={eh / 2}
                            fill={pillBg} stroke={pillStroke} strokeWidth={2 * s}
                          />
                          {String(shownLabel).includes('√') ? (
                            <SvgSqrtLabel
                              x={pos.x} y={pos.y + 0.5 * s} anchor="middle" baseline="middle"
                              fill={pillText} stroke="none" text={shownLabel} fontSize={12.5 * s}
                            />
                          ) : (
                            <text
                              x={pos.x} y={pos.y + 0.8 * s}
                              fill={pillText} fontSize={(isUnknown && !solvedAns ? 14 : 12.5) * s} fontWeight="900"
                              textAnchor="middle" dominantBaseline="middle"
                              fontFamily={isUnknown && !solvedAns ? 'serif' : 'monospace'}
                              fontStyle={isUnknown && !solvedAns ? 'italic' : 'normal'}
                            >
                              {shownLabel}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </div>

            {/* 底部互動區：P0 鎖定夾角鈕 ｜ P1 提示條 ｜ P2 4 選 1 心算膠囊 */}
            {isDragPhase ? (
              <div className="bg-slate-900 border-t-2 border-slate-800 px-3 py-2.5 shrink-0">
                <button
                  type="button"
                  disabled={Boolean(solvedAns)}
                  onClick={(e) => { e.stopPropagation(); handleConfirmP0(); }}
                  className={`w-full h-[46px] rounded-xl font-black text-sm tracking-wide flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                    solvedAns
                      ? 'bg-emerald-500 text-white'
                      : armDeg === question.targetDeg
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-400 border-b-[3px] border-emerald-700 text-emerald-950 shadow-lg'
                      : 'bg-gradient-to-r from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 hover:brightness-105'
                  }`}
                >
                  <span>{armDeg === question.targetDeg ? `✨ 鎖定 ${armDeg}° 驗證！` : `🔒 鎖定目前夾角（${armDeg}°）`}</span>
                </button>
              </div>
            ) : question.needCalc ? (
              <div className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2 shrink-0">
                {!formulaDone ? (
                  <div className="h-[66px] rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-slate-300">
                    <span>{question.identify ? task.setup : isSideMode ? '👆 點選圖中的「兩條鄰邊」與「夾角」（順序不限）完成餘弦公式' : '👆 點選圖中的「兩鄰邊」與「θ 的對邊（放減號後）」完成餘弦公式'}</span>
                  </div>
                ) : (
                  <div data-coach="lv17-opts" className="h-[66px] flex flex-col justify-between">
                    <div className="flex items-center justify-between px-1 text-[11px] font-bold text-amber-200 leading-none">
                      <span>{isSideMode ? '選出邊長 x = ?' : '選出 cos θ = ?'}</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 font-mono">{question.cosHint}</span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {question.shuffledOpts.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(solvedAns)}
                          onClick={(e) => { e.stopPropagation(); handlePickCalcOpt(opt); }}
                          className={`h-[42px] rounded-xl font-serif font-black text-base shadow flex items-center justify-center transition-all ${
                            solvedAns === opt
                              ? 'bg-emerald-400 border-b-[3px] border-emerald-700 text-emerald-950 scale-105'
                              : wrongOpt === opt
                              ? 'bg-rose-500 border-b-[3px] border-rose-800 text-white btn-wrong-flash'
                              : 'bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 hover:brightness-105 active:scale-95'
                          }`}
                        >
                          {String(opt).includes('/') ? <FracText value={opt} size="sm" /> : <SqrtText text={opt} />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-900 border-t-2 border-slate-800 px-3 py-2.5 shrink-0">
                <div className={`h-[46px] flex items-center justify-center gap-2 text-xs sm:text-sm font-bold ${solvedAns ? 'text-emerald-300' : 'text-slate-300'}`}>
                  {solvedAns ? (
                    <span>✓ 公式填入完全正確！輕點畫面繼續下一題</span>
                  ) : isSideMode ? (
                    <span>👆 點擊圖中的「兩條鄰邊」與「夾角」填入公式（順序不限・免計算）</span>
                  ) : (
                    <span>👆 {task.setup}</span>
                  )}
                </div>
              </div>
            )}
          </div>

          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !solvedAns)}
            mode={guideMode || 'spotlight'}
            onDismiss={dismissGuide}
            steps={guideMode === 'manual' ? [
              { desc: '第一階段：拖曳光臂張合夾角，觀察 90° 時修正項歸零成畢氏定理、120° 鈍角時負負得正變長！' },
              { desc: '求邊時找兩鄰邊和夾角。反求餘弦時，留意題目是否只要求點選 θ 的對邊。' },
              { desc: '第三階段填完公式後，依題目心算邊長 x 或 cos θ。' }
            ] : isDragPhase ? [
              {
                targets: [
                  { id: 'lv17-p0-knob', shape: 'circle', pad: 14 },
                  { id: 'lv17-board', shape: 'rect', pad: 6 }
                ],
                target: 'lv17-p0-knob',
                arcPivot: 'lv17-p0-pivot',
                arcDeg: -40,
                placement: 'bottom',
                desc: '按住金色圓球沿圓弧拖曳張合夾角，觀察修正項與對邊 c 的變化，調好後按「鎖定」！'
              }
            ] : (qPhase === 2 && formulaDone) ? [
              { target: 'lv17-opts', shape: 'pill', pad: 6, tap: false, placement: 'top', desc: task.finish }
            ] : [
              {
                targets: [
                  { id: 'lv17-board', shape: 'rect', pad: 6 },
                  { id: 'lv17-formula', shape: 'rect', pad: 6 }
                ],
                tap: false,
                placement: 'bottom',
                desc: task.setup
              }
            ]}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={17} practiceSec={practiceSec}
          score={finalScore} baseScore={baseScore} earnedStars={earnedStars}
          correctCount={correctCount} correctedCount={correctedCount} wrongCount={wrongCount} lives={lives}
          progress={progress} targetTotal={starsThreshold[2]} elapsedSec={elapsedSec}
          lifeBonus={lifeBonus} accuracyBonus={accuracyBonus} speedBonus={speedBonus}
          accentClass="text-amber-600" onCompleteLevel={onCompleteLevel} onRestart={startGame} onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level17 };
