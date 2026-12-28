import React, { useEffect, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { SqrtText } from '../../components/MathText.jsx';
import { SvgSqrtLabel } from '../../components/SvgSqrtLabel.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { shuffle } from '../../utils/shuffle.js';
import { LV16_SINE_P0, LV16_SINE_P0_EXPLORE, LV16_SINE_P1, LV16_SINE_P2 } from './Level16Questions.js';

const Level16 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [2, 5, 9];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [thetaA, setThetaA] = useState(95); // P0 物理探索：頂點 A 在外接圓上的角度 (25°~155°, 5° 吸附)
  const [pickedEdge, setPickedEdge] = useState(null);
  const [pickedAngle, setPickedAngle] = useState(null);
  const [pickedAns, setPickedAns] = useState(null);
  const [isSolved, setIsSolved] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');

  const qPhase = question ? question.phase : 0;
  const isDragPhase = qPhase === 0 && question?.kind === 'explore_2r';
  const needCalc = qPhase === 2 && Boolean(pickedEdge) && Boolean(pickedAngle);
  const activeStageKey = !question || isSolved ? null : (isDragPhase ? 'p0_drag' : needCalc ? 'p2_calc' : `p${qPhase}_fill`);
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey,
    phase: qPhase,
    enabled: gameState === 'playing',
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

  // P0：2 題外接圓物理探索（30° → 45°）｜P1：3 題防干擾列式（比例與 2R 混出）｜P2：4 題列式＋心算（必含銳角、鈍角與已知 R 反求弦長）
  const buildDeck = () => {
    const p1RatioCnt = Math.random() < 0.5 ? 2 : 1;
    const p1List = shuffle([
      ...shuffle([...LV16_SINE_P0]).slice(0, p1RatioCnt).map(q => ({ ...q, phase: 1 })),
      ...shuffle([...LV16_SINE_P1]).slice(0, 3 - p1RatioCnt).map(q => ({ ...q, phase: 1 }))
    ]);
    const p2Classic = shuffle(LV16_SINE_P2.filter(q => !q.variant));
    const p2Obtuse = shuffle(LV16_SINE_P2.filter(q => q.variant === 'obtuse'));
    const p2KnownR = shuffle(LV16_SINE_P2.filter(q => q.variant === 'knownR'));
    const p2Picked = [p2Classic[0], p2Obtuse[0], p2KnownR[0]];
    const p2Rest = shuffle([...p2Classic.slice(1), ...p2Obtuse.slice(1), ...p2KnownR.slice(1)]);
    p2Picked.push(p2Rest[0]);
    const p2List = shuffle(p2Picked).map(q => ({ ...q, phase: 2, opts: shuffle([...q.opts]) }));
    return [
      ...LV16_SINE_P0_EXPLORE.map(q => ({ ...q, phase: 0 })),
      ...p1List,
      ...p2List
    ];
  };

  const nextQuestion = (curProg) => {
    const q = deckRef.current[Math.min(curProg, deckRef.current.length - 1)] || buildDeck()[0];
    questionMissedRef.current = false;
    setQuestion(q);
    setThetaA(q.initTheta ?? 95);
    setPickedEdge(null);
    setPickedAngle(null);
    setPickedAns(null);
    setIsSolved(false);
    setConceptTip(null);
    pendingNextRef.current = null;
  };

  const startGame = () => {
    deckRef.current = buildDeck();
    setFeedbackAnim('');
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => { startGame(); }, []);

  const finishSolved = (q) => {
    audio.sfxBonus();
    justSolvedAtRef.current = Date.now();
    setIsSolved(true);
    setFeedbackAnim('animate-correct');
    const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: null });
    setConceptTip({
      tone: 'success',
      canSkip: true,
      skipLabel: completed ? '輕點查看結算 ▸' : '輕點繼續 ▸',
      text: q.formula,
      id: Date.now()
    });
    pendingNextRef.current = () => {
      pendingNextRef.current = null;
      setFeedbackAnim('');
      if (completed) finishNow();
      else nextQuestion(nextProgress);
    };
  };

  const triggerMistake = (tipText) => {
    audio.sfxError();
    const alreadyMissed = questionMissedRef.current;
    questionMissedRef.current = true;
    const { gameOver } = alreadyMissed ? { gameOver: false } : recordWrong({ delayEndMs: 460 });
    setConceptTip({ text: tipText, id: Date.now() });
    setFeedbackAnim('animate-shake');
    if (!gameOver) setTimeout(() => setFeedbackAnim(''), 360);
  };

  // ===== P0 外接圓拖曳頂點 A（收窄方形 viewBox 放大 30% ＋ 依 angA 開放整條大優弧拖曳 ＋ getScreenCTM 精準換算） =====
  const P0_VW = 256, P0_VH = 236, P0_CX = 128, P0_CY = 108, P0_R = 92;
  const p0MinTheta = isDragPhase && question ? (-90 + question.angA + 15) : -45;
  const p0MaxTheta = isDragPhase && question ? (270 - question.angA - 15) : 225;

  const updateThetaFromClient = (clientX, clientY) => {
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
    // atan2 輸出 [-180, 180]；把下半圓左半部 (-180 ~ -90) 轉成 (180 ~ 270) 以連續對應大優弧 [-45..225]
    let deg = Math.atan2(P0_CY - sy, sx - P0_CX) * (180 / Math.PI);
    if (deg < -90) deg += 360;
    deg = Math.max(p0MinTheta, Math.min(p0MaxTheta, Math.round(deg / 5) * 5));
    setThetaA(prev => {
      if (prev !== deg) audio.sfxTick();
      return deg;
    });
  };

  const handleCirclePointerDown = (e) => {
    if (gameState !== 'playing' || !question || !isDragPhase || isSolved) return;
    e.preventDefault();
    e.stopPropagation();
    if (showGuide) dismissGuide();
    if (e.currentTarget.setPointerCapture) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    }
    updateThetaFromClient(e.clientX, e.clientY);
    const onMove = (ev) => {
      if (ev.cancelable) ev.preventDefault();
      updateThetaFromClient(ev.clientX, ev.clientY);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const isP0DiamRight = isDragPhase && question && thetaA === (90 - question.angA);
  const isP0DiamLeft = isDragPhase && question && thetaA === (90 + question.angA);
  const isP0DiameterHit = isP0DiamRight || isP0DiamLeft;

  const handleConfirmP0 = () => {
    if (gameState !== 'playing' || !question || !isDragPhase || isSolved || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (isP0DiameterHit) {
      finishSolved(question);
    } else {
      triggerMistake(`邊線還沒通過圓心 O 喔！把金球 A 往左或往右拖到橘色虛線處，讓其中一邊穿過圓心形成直徑 2R！`);
    }
  };

  // ===== P1/P2 解除邊角先後順序限制：先點對邊或先點對角皆可直接填入對應槽 =====
  const handleClickEdge = (edge) => {
    if (gameState !== 'playing' || !question || isDragPhase || isSolved || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (edge.isGiven) {
      audio.sfxClick();
      setConceptTip({ text: `${edge.label} 已經列在左側公式了，請點選另一組邊！`, id: Date.now() });
      return;
    }
    if (pickedEdge) {
      audio.sfxClick();
      setConceptTip({ text: '分子的邊已填好，請點選它正對面的「對角」喔！', id: Date.now() });
      return;
    }
    if (!edge.ok) {
      triggerMistake(question.hintEdge || '這條邊沒有對應的已知對角喔！請找有配對的那條邊！');
      return;
    }
    audio.sfxClick();
    setConceptTip(null);
    setPickedEdge(edge);
    if (qPhase === 1 && pickedAngle) finishSolved(question);
  };

  const handleClickAngle = (ang) => {
    if (gameState !== 'playing' || !question || isDragPhase || isSolved || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (ang.isGiven) {
      audio.sfxClick();
      setConceptTip({ text: `${ang.deg} 已經在左側公式裡囉，請找右側的對角！`, id: Date.now() });
      return;
    }
    if (pickedAngle) {
      audio.sfxClick();
      setConceptTip({ text: '分母的對角已填好，請點選它正對面的「對邊」喔！', id: Date.now() });
      return;
    }
    if (!ang.ok) {
      triggerMistake(question.hintAngle || `${ang.deg} 不是這組配對的對角喔！請找正對面的角度！`);
      return;
    }
    audio.sfxClick();
    setConceptTip(null);
    setPickedAngle(ang);
    if (qPhase === 1 && pickedEdge) finishSolved(question);
  };

  const handlePickCalcOpt = (opt) => {
    if (gameState !== 'playing' || !question || isSolved || !needCalc || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (opt === question.ans) {
      setPickedAns(opt);
      finishSolved(question);
    } else {
      triggerMistake(`小心別漏掉 2R 的 2 或特殊角 sin 值！提示：sin 30°=½、sin 45°=√2/2、sin 60°=√3/2`);
    }
  };

  const getEdgeCoords = (pts, idx) => {
    const pairs = [[0, 1], [0, 2], [1, 2]];
    const [i1, i2] = pairs[idx];
    const p1 = pts[i1], p2 = pts[i2];
    const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
    const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
    const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
    const dx = mx - cx, dy = my - cy;
    const len = Math.hypot(dx, dy) || 1;
    return { p1, p2, mx, my, lx: mx + (dx / len) * 21, ly: my + (dy / len) * 21 };
  };

  const getAngleCoords = (pts, vIdx) => {
    const v = pts[vIdx];
    const others = pts.filter((_, i) => i !== vIdx);
    const u1x = others[0][0] - v[0], u1y = others[0][1] - v[1];
    const u2x = others[1][0] - v[0], u2y = others[1][1] - v[1];
    const l1 = Math.hypot(u1x, u1y) || 1, l2 = Math.hypot(u2x, u2y) || 1;
    const dot = Math.max(-1, Math.min(1, (u1x * u2x + u1y * u2y) / (l1 * l2)));
    const angDeg = Math.acos(dot) * (180 / Math.PI);
    const bx = u1x / l1 + u2x / l2, by = u1y / l1 + u2y / l2;
    const bl = Math.hypot(bx, by) || 1;
    const rArc = angDeg < 40 ? 18 : angDeg < 75 ? 22 : 24;
    const labelDist = angDeg < 35 ? 46 : angDeg < 55 ? 39 : angDeg < 85 ? 33 : 28;
    const a1x = v[0] + (u1x / l1) * rArc, a1y = v[1] + (u1y / l1) * rArc;
    const a2x = v[0] + (u2x / l2) * rArc, a2y = v[1] + (u2y / l2) * rArc;
    const cross = (u1x / l1) * (u2y / l2) - (u1y / l1) * (u2x / l2);
    const sweep = cross > 0 ? 1 : 0;
    return {
      v,
      angDeg,
      arcPath: `M ${v[0]} ${v[1]} L ${a1x} ${a1y} A ${rArc} ${rArc} 0 0 ${sweep} ${a2x} ${a2y} Z`,
      lx: v[0] + (bx / bl) * labelDist,
      ly: v[1] + (by / bl) * labelDist
    };
  };

  // 解析幾何精確計算三角形外接圓（外心 O 與半徑 R），確保三頂點 100% 精準落在圓周上
  const computeCircumcircle = (pts) => {
    const [[ax, ay], [bx, by], [cx, cy]] = pts;
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
    if (Math.abs(d) < 1e-4) return { cx: 160, cy: 112, r: 80 };
    const a2 = ax * ax + ay * ay;
    const b2 = bx * bx + by * by;
    const c2 = cx * cx + cy * cy;
    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
    const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
    const r = Math.hypot(ax - ux, ay - uy);
    return { cx: ux, cy: uy, r };
  };

  const slotEdgeActive = !isDragPhase && !isSolved && !pickedEdge;
  const slotAngleActive = !isDragPhase && !isSolved && !pickedAngle;
  const slotAnsActive = !isDragPhase && !isSolved && needCalc && !pickedAns;

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'playing' && question && (
        <div onClick={handleConfirmSkip} className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
          <GameHUD
            progress={progress} starsThreshold={starsThreshold} lives={lives} maxLives={maxLives}
            healStreak={healStreak} healTarget={healTarget} onManualEnd={finishNow} onOpenGuide={openGuide}
          />

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-indigo-900 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${isSolved ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={qPhase} labels={['外接圓探索 • 拖曳頂點見證直徑 2R', '防干擾列式 • 不限順序配對對邊與對角', '列式＋心算 • 填完公式秒殺求值']} />

            {/* 置頂清爽指令列 */}
            <div className="bg-gradient-to-r from-sky-900 to-indigo-900 min-h-[44px] px-3 py-1.5 flex justify-between items-center text-white border-b-2 border-indigo-950 shrink-0">
              <div className="flex-1 text-center font-black text-xs sm:text-sm text-sky-50 leading-snug">
                {isDragPhase
                  ? `沿外接圓拖曳金球 A，讓一邊穿過圓心形成直徑 2R！`
                  : question.knownR
                  ? `已知外接圓半徑 R = ${question.knownR}！點選「未知弦 x」與「對角」填入 = 2R！`
                  : question.mode === '2R'
                  ? '不限順序！點選圖上「已知對邊」與「對角」填入 = 2R！'
                  : '不限順序！點選圖上互為正對的「對邊」與「對角」完成比例！'}
              </div>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <SuccessBadge show={isSolved} />
              </span>
            </div>

            {/* 繪圖區頂部：滿寬大字直式分數正弦定理公式區 */}
            <div data-coach="lv16-prompt" className="bg-sky-50/90 border-b border-sky-200/90 px-2.5 py-2 shrink-0 flex items-center justify-center">
              {isDragPhase ? (
                <div className="flex items-center justify-center gap-2 font-serif font-black text-sm sm:text-base text-sky-950">
                  <div className="inline-flex flex-col items-center leading-tight">
                    <span className="px-1.5 text-sky-800 font-mono"><SqrtText text={question.aLabel} /></span>
                    <span className="w-full h-[1.5px] bg-sky-700 my-0.5" />
                    <span className="px-1 text-emerald-700 font-mono text-xs sm:text-sm">sin {question.angA}°</span>
                  </div>
                  <span className="text-slate-400 text-lg">=</span>
                  <span className={`px-2.5 py-1 rounded-xl border-2 font-mono text-sm sm:text-base transition-all ${
                    isP0DiameterHit
                      ? 'bg-emerald-100 border-emerald-500 text-emerald-800 shadow-[0_0_12px_rgba(16,185,129,0.45)]'
                      : 'bg-amber-50 border-amber-300 text-amber-800'
                  }`}>
                    {isP0DiameterHit ? '2R ✓（直角導出！）' : '2R（拉成直徑看看）'}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 font-serif font-black text-sm sm:text-base text-slate-800">
                  {question.mode === 'ratio' && (
                    <>
                      <div className="inline-flex flex-col items-center leading-tight">
                        <span className="px-1.5 text-sky-800 font-mono text-sm">{question.givenNum}</span>
                        <span className="w-full h-[1.5px] bg-slate-500 my-0.5" />
                        <span className="px-1 text-sky-800 font-mono text-xs">sin {question.givenDen}</span>
                      </div>
                      <span className="text-slate-400 text-lg">=</span>
                    </>
                  )}

                  {/* 待填直式分數槽（邊／角不限先後順序） */}
                  <div className="inline-flex flex-col items-center leading-tight">
                    <span className={`min-w-[46px] h-[26px] px-1.5 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs sm:text-sm transition-all ${
                      pickedEdge
                        ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                        : slotEdgeActive
                        ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                        : 'border-dashed border-slate-300 bg-white text-slate-400'
                    }`}>
                      {pickedEdge ? <SqrtText text={pickedEdge.label} /> : '對邊'}
                    </span>
                    <span className="w-full h-[1.5px] bg-slate-500 my-1" />
                    <div className="inline-flex items-center gap-1">
                      <span className="text-slate-600 text-xs">sin</span>
                      <span className={`min-w-[44px] h-[26px] px-1.5 rounded-lg border-2 inline-flex items-center justify-center font-mono text-xs transition-all ${
                        pickedAngle
                          ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                          : slotAngleActive
                          ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                          : 'border-dashed border-slate-300 bg-white text-slate-400'
                      }`}>
                        {pickedAngle ? pickedAngle.deg : '對角'}
                      </span>
                    </div>
                  </div>

                  {question.mode === '2R' && (
                    <>
                      <span className="text-slate-400 text-lg">=</span>
                      <span className="text-amber-700 font-mono text-base sm:text-lg">
                        {question.knownR ? `2R=${question.knownR * 2}` : '2R'}
                      </span>
                    </>
                  )}

                  {qPhase === 2 && (
                    <>
                      <span className="text-slate-500 text-sm mx-0.5">⇒ {question.askLabel} =</span>
                      <span className={`min-w-[44px] h-[30px] px-1.5 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm transition-all ${
                        pickedAns
                          ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                          : slotAnsActive
                          ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                          : 'border-dashed border-slate-300 bg-white text-slate-400'
                      }`}>
                        {pickedAns ? <SqrtText text={pickedAns} /> : '?'}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* 純淨幾何畫板（P0 外接圓物理探索 ｜ P1/P2 對邊對角互動＋共振光橋） */}
            <div data-board="main" className="relative w-full flex-1 min-h-0 bg-gradient-to-b from-sky-50/40 to-white flex flex-col items-center justify-center overflow-hidden px-2 py-1">
              <HintBanner tip={conceptTip} />

              {isDragPhase ? (() => {
                const radB = ((270 - question.angA) * Math.PI) / 180;
                const radC = ((270 + question.angA) * Math.PI) / 180;
                const radA = (thetaA * Math.PI) / 180;
                const Bx = P0_CX + P0_R * Math.cos(radB), By = P0_CY - P0_R * Math.sin(radB);
                const Cx = P0_CX + P0_R * Math.cos(radC), Cy = P0_CY - P0_R * Math.sin(radC);
                const Ax = P0_CX + P0_R * Math.cos(radA), Ay = P0_CY - P0_R * Math.sin(radA);

                // 兩處對稱直徑目標點（BA 過圓心 或 CA 過圓心）
                const radT1 = ((90 - question.angA) * Math.PI) / 180;
                const radT2 = ((90 + question.angA) * Math.PI) / 180;
                const T1x = P0_CX + P0_R * Math.cos(radT1), T1y = P0_CY - P0_R * Math.sin(radT1);
                const T2x = P0_CX + P0_R * Math.cos(radT2), T2y = P0_CY - P0_R * Math.sin(radT2);

                // 頂點 A 的恆定圓周角弧線
                const acA = getAngleCoords([[Ax, Ay], [Bx, By], [Cx, Cy]], 0);

                // 若形成直徑，畫出 Thales 直角符號（在 C 或 B）
                const rightCorner = isP0DiamRight ? [Cx, Cy] : isP0DiamLeft ? [Bx, By] : null;
                const otherBase = isP0DiamRight ? [Bx, By] : [Cx, Cy];
                let rightSqPath = null;
                if (rightCorner) {
                  const u1x = Ax - rightCorner[0], u1y = Ay - rightCorner[1];
                  const l1 = Math.hypot(u1x, u1y) || 1;
                  const u2x = otherBase[0] - rightCorner[0], u2y = otherBase[1] - rightCorner[1];
                  const l2 = Math.hypot(u2x, u2y) || 1;
                  const sq = 11;
                  const r1 = [rightCorner[0] + (u1x / l1) * sq, rightCorner[1] + (u1y / l1) * sq];
                  const r2 = [r1[0] + (u2x / l2) * sq, r1[1] + (u2y / l2) * sq];
                  const r3 = [rightCorner[0] + (u2x / l2) * sq, rightCorner[1] + (u2y / l2) * sq];
                  rightSqPath = `M ${r1[0]} ${r1[1]} L ${r2[0]} ${r2[1]} L ${r3[0]} ${r3[1]}`;
                }

                // 計算 2R 標籤位置（改放直徑下半段：自圓心 O 往底端點 B/C 約 48%，並向外側法線偏 16px，徹底避開頂點 A 角度膠囊與圓心 O）
                let diam2RLbl = null;
                if (isP0DiameterHit) {
                  const dBase = isP0DiamRight ? [Bx, By] : [Cx, Cy];
                  const mx = P0_CX + (dBase[0] - P0_CX) * 0.48;
                  const my = P0_CY + (dBase[1] - P0_CY) * 0.48;
                  const dx = Ax - dBase[0], dy = Ay - dBase[1];
                  const dl = Math.hypot(dx, dy) || 1;
                  let nx = -dy / dl, ny = dx / dl;
                  const otherV = isP0DiamRight ? [Cx, Cy] : [Bx, By];
                  if ((otherV[0] - mx) * nx + (otherV[1] - my) * ny > 0) { nx = -nx; ny = -ny; }
                  diam2RLbl = { x: mx + nx * 16, y: my + ny * 16 };
                }

                return (
                  <svg
                    ref={svgRef}
                    data-coach="lv16-board"
                    viewBox={`0 0 ${P0_VW} ${P0_VH}`}
                    onPointerDown={handleCirclePointerDown}
                    style={{ touchAction: 'none' }}
                    className={`w-full h-full object-contain select-none touch-none ${isSolved ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
                  >
                    {/* Layer 1：外接圓與兩條直徑目標引導線 */}
                    <circle cx={P0_CX} cy={P0_CY} r={P0_R} className={isP0DiameterHit ? "reference-locked" : undefined} fill={isP0DiameterHit ? "#d4faed" : "rgba(56,189,248,0.06)"} stroke={isP0DiameterHit ? "#0d9b79" : "#38bdf8"} strokeWidth={isP0DiameterHit ? 3.5 : 2.2} strokeDasharray={isP0DiameterHit ? undefined : "5 4"} />
                    <line x1={Bx} y1={By} x2={T1x} y2={T1y} stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="4 4" opacity={isP0DiamRight ? 0.9 : 0.35} />
                    <line x1={Cx} y1={Cy} x2={T2x} y2={T2y} stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="4 4" opacity={isP0DiamLeft ? 0.9 : 0.35} />
                    <circle cx={T1x} cy={T1y} r="6" fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="2 2" opacity={isP0DiamRight ? 0 : 0.72} />
                    <circle cx={T2x} cy={T2y} r="6" fill="none" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="2 2" opacity={isP0DiamLeft ? 0 : 0.72} />

                    {/* Layer 2：三角形淡色填充 ＋ 恆定圓周角扇形 ＋ Thales 直角符號 */}
                    <polygon
                      points={`${Ax},${Ay} ${Bx},${By} ${Cx},${Cy}`}
                      fill={isP0DiameterHit ? 'rgba(16,185,129,0.20)' : 'rgba(56,189,248,0.11)'}
                      stroke="none"
                    />
                    <path d={acA.arcPath} fill="rgba(16,185,129,0.32)" stroke="#059669" strokeWidth="1.8" />
                    {rightSqPath && (
                      <path d={rightSqPath} fill="none" stroke="#059669" strokeWidth="2.6" strokeLinejoin="round" />
                    )}

                    {/* Layer 3：三角形邊線 ＋ 過圓心金色直徑 ＋ 圓心 O 與底邊端點 */}
                    <polygon
                      points={`${Ax},${Ay} ${Bx},${By} ${Cx},${Cy}`}
                      fill="none"
                      stroke="#334155" strokeWidth="2.6" strokeLinejoin="round"
                    />
                    {isP0DiamRight && (
                      <line x1={Bx} y1={By} x2={Ax} y2={Ay} stroke="#f59e0b" strokeWidth="4.6" strokeLinecap="round" />
                    )}
                    {isP0DiamLeft && (
                      <line x1={Cx} y1={Cy} x2={Ax} y2={Ay} stroke="#f59e0b" strokeWidth="4.6" strokeLinecap="round" />
                    )}
                    <line x1={Bx} y1={By} x2={Cx} y2={Cy} stroke="#0284c7" strokeWidth="4.4" strokeLinecap="round" />
                    <circle data-coach="lv16-p0-center" cx={P0_CX} cy={P0_CY} r="4.5" fill={isP0DiameterHit ? '#f59e0b' : '#0284c7'} stroke="#ffffff" strokeWidth="2" />
                    <text x={P0_CX + 10} y={P0_CY + 4} fill={isP0DiameterHit ? '#b45309' : '#0369a1'} fontSize="11" fontWeight="900" className="font-serif italic">O</text>
                    <circle cx={Bx} cy={By} r="4.5" fill="#ffffff" stroke="#0284c7" strokeWidth="2.2" />
                    <circle cx={Cx} cy={Cy} r="4.5" fill="#ffffff" stroke="#0284c7" strokeWidth="2.2" />

                    {/* Layer 4（最頂層）：2R 標籤、圓周角膠囊、底邊膠囊、可拖曳頂點 A 金球 */}
                    {diam2RLbl && (
                      <g className="pointer-events-none">
                        <rect x={diam2RLbl.x - 18} y={diam2RLbl.y - 10} width="36" height="20" rx="10" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.8" />
                        <text x={diam2RLbl.x} y={diam2RLbl.y + 1} fill="#b45309" fontSize="11" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">2R</text>
                      </g>
                    )}
                    <g className="pointer-events-none">
                      <rect x={acA.lx - 19} y={acA.ly - 10.5} width="38" height="21" rx="10.5" fill="#ecfdf5" stroke="#059669" strokeWidth="1.6" />
                      <text x={acA.lx} y={acA.ly + 1} fill="#047857" fontSize="11" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">
                        {question.angA}°
                      </text>
                    </g>
                    <g className="pointer-events-none">
                      <rect x={(Bx + Cx) / 2 - 28} y={By + 7} width="56" height="24" rx="12" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.8" />
                      <SvgSqrtLabel
                        x={(Bx + Cx) / 2} y={By + 19.5} anchor="middle" baseline="middle"
                        fill="#0369a1" stroke="none" text={`a=${question.aLabel}`} fontSize={12.5}
                      />
                    </g>
                    <g data-coach="lv16-p0-knob" className="pointer-events-none">
                      {!isSolved && (
                        <circle cx={Ax} cy={Ay} r="21" fill="rgba(245,158,11,0.18)" stroke="rgba(245,158,11,0.45)" strokeWidth="1.5" />
                      )}
                      <circle cx={Ax} cy={Ay} r="13.5" fill={isP0DiameterHit ? '#10b981' : '#f59e0b'} stroke="#ffffff" strokeWidth="2.8" className={isSolved ? '' : 'animate-pulse'} />
                      <text x={Ax} y={Ay + 1} fill="#ffffff" fontSize="12" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif italic">A</text>
                    </g>
                  </svg>
                );
              })() : (() => {
                // P1 / P2：真實精確外接圓 ＋ 動態貼合 viewBox ＋ 等比統一字體縮放 s = vbW / 260 ＋ 嚴格 4 層圖層
                const cc = question.mode === '2R' ? computeCircumcircle(question.pts) : null;
                const xs = question.pts.map(p => p[0]);
                const ys = question.pts.map(p => p[1]);
                if (cc) {
                  xs.push(cc.cx - cc.r, cc.cx + cc.r);
                  ys.push(cc.cy - cc.r, cc.cy + cc.r);
                }
                const pad = cc ? 24 : 34;
                const minX = Math.min(...xs) - pad;
                const maxX = Math.max(...xs) + pad;
                const minY = Math.min(...ys) - pad;
                const maxY = Math.max(...ys) + pad;
                const vbW = Math.max(180, maxX - minX);
                const vbH = Math.max(150, maxY - minY);
                const s = Math.max(0.85, Math.min(1.22, vbW / 260)); // 確保每題肉眼字體與膠囊大小一致

                const angleGeos = question.angles.map(ang => ({ ang, ac: getAngleCoords(question.pts, ang.v) }));
                const edgeGeos = question.edges.map(edge => ({ edge, ec: getEdgeCoords(question.pts, edge.idx) }));

                // 短邊兩端的角標往自己的頂點靠攏，讓標籤保有間距。
                angleGeos.forEach(({ ac }, i) => {
                  for (const { ac: other } of angleGeos.slice(0,i)) {
                    for (let step=0; step<12 && Math.abs(ac.lx-other.lx)<42*s && Math.abs(ac.ly-other.ly)<26*s; step++) {
                      for (const g of [ac,other]) {
                        g.lx += (g.v[0]-g.lx)*0.08;
                        g.ly += (g.v[1]-g.ly)*0.08;
                      }
                    }
                  }
                });

                // 2R 幾何邏輯：作答中半徑 R 避開所有邊長／角度標籤與頂點（最大化最小淨空距離）；答對後畫出完整 Thales 直角三角形與直徑 2R
                let radEnd = null, radLbl = null, thalesD1 = null, thalesD2 = null, thalesP2 = null, thalesRightSq = null, diamLbl = null;
                if (cc) {
                  const obstacles = [
                    ...edgeGeos.map(({ ec }) => ({ x: ec.lx, y: ec.ly, r: 30 * s })),
                    ...angleGeos.map(({ ac }) => ({ x: ac.lx, y: ac.ly, r: 24 * s })),
                    ...question.pts.map(p => ({ x: p[0], y: p[1], r: 16 * s }))
                  ];
                  let bestScore = -1e9;
                  let bestCand = null;
                  for (let k = 0; k < 36; k++) {
                    const cand = -Math.PI + (k * Math.PI) / 18;
                    const ex = cc.cx + cc.r * Math.cos(cand);
                    const ey = cc.cy + cc.r * Math.sin(cand);
                    const rNx = -Math.sin(cand), rNy = Math.cos(cand);
                    // 讓半徑端點本身也盡量遠離邊長標籤與頂點
                    const endClear = Math.min(...obstacles.map(ob => Math.hypot(ex - ob.x, ey - ob.y) - ob.r * 0.5));
                    for (const frac of [0.58, 0.72]) {
                      for (const side of [1, -1]) {
                        const lx = cc.cx + cc.r * frac * Math.cos(cand) + rNx * (11 * s) * side;
                        const ly = cc.cy + cc.r * frac * Math.sin(cand) + rNy * (11 * s) * side;
                        const lblClear = Math.min(...obstacles.map(ob => Math.hypot(lx - ob.x, ly - ob.y) - ob.r));
                        const score = lblClear * 2.2 + Math.min(endClear, 28 * s) * 0.5;
                        if (score > bestScore) {
                          bestScore = score;
                          bestCand = { end: [ex, ey], lbl: { x: lx, y: ly } };
                        }
                      }
                    }
                  }
                  if (bestCand) {
                    radEnd = bestCand.end;
                    radLbl = bestCand.lbl;
                  }

                  // 答對後：以正解對邊的一端點過圓心 O 畫出完整 Thales 直角三角形（呼應 P0 證明！）
                  const solvedEdge = pickedEdge || question.edges.find(e => e.ok);
                  if (solvedEdge) {
                    const sec = getEdgeCoords(question.pts, solvedEdge.idx);
                    thalesD1 = sec.p1;
                    thalesP2 = sec.p2;
                    thalesD2 = [2 * cc.cx - sec.p1[0], 2 * cc.cy - sec.p1[1]];
                    const dAng = Math.atan2(thalesD2[1] - cc.cy, thalesD2[0] - cc.cx);
                    const dNx = -Math.sin(dAng), dNy = Math.cos(dAng);
                    let bestDiamScore = -1e9;
                    for (const side of [1, -1]) {
                      const lx = cc.cx + cc.r * 0.66 * Math.cos(dAng) + dNx * (13 * s) * side;
                      const ly = cc.cy + cc.r * 0.66 * Math.sin(dAng) + dNy * (13 * s) * side;
                      const clear = Math.min(...obstacles.map(ob => Math.hypot(lx - ob.x, ly - ob.y) - ob.r));
                      if (clear > bestDiamScore) {
                        bestDiamScore = clear;
                        diamLbl = { x: lx, y: ly };
                      }
                    }
                    // 在 thalesP2 畫出 Thales 直角符號 ┐
                    const u1x = thalesD1[0] - thalesP2[0], u1y = thalesD1[1] - thalesP2[1];
                    const l1 = Math.hypot(u1x, u1y) || 1;
                    const u2x = thalesD2[0] - thalesP2[0], u2y = thalesD2[1] - thalesP2[1];
                    const l2 = Math.hypot(u2x, u2y) || 1;
                    const sq = 9.5 * s;
                    const q1 = [thalesP2[0] + (u1x / l1) * sq, thalesP2[1] + (u1y / l1) * sq];
                    const q2 = [q1[0] + (u2x / l2) * sq, q1[1] + (u2y / l2) * sq];
                    const q3 = [thalesP2[0] + (u2x / l2) * sq, thalesP2[1] + (u2y / l2) * sq];
                    thalesRightSq = `M ${q1[0]} ${q1[1]} L ${q2[0]} ${q2[1]} L ${q3[0]} ${q3[1]}`;
                  }
                }

                return (
                  <svg data-coach="lv16-board" viewBox={`${minX.toFixed(1)} ${minY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`} className="w-full h-full object-contain select-none">
                    {/* Layer 1（最底層）：真實精確外接圓 ＋ 圓心 O ＋ 半徑 R / 完整淡金虛線 Thales 直角三角形與直徑 2R */}
                    {cc && (
                      <g className="pointer-events-none">
                        <circle cx={cc.cx} cy={cc.cy} r={cc.r} fill="rgba(56,189,248,0.06)" stroke="#38bdf8" strokeWidth={1.9 * s} strokeDasharray="5 4" />
                        {isSolved && thalesD1 && thalesD2 && thalesP2 ? (
                          <>
                            <polygon
                              points={`${thalesD1[0]},${thalesD1[1]} ${thalesD2[0]},${thalesD2[1]} ${thalesP2[0]},${thalesP2[1]}`}
                              fill="rgba(251,191,36,0.09)" stroke="none"
                            />
                            <line x1={thalesD1[0]} y1={thalesD1[1]} x2={thalesD2[0]} y2={thalesD2[1]} stroke="#f59e0b" strokeWidth={2.5 * s} strokeDasharray="6 3" strokeLinecap="round" />
                            <line x1={thalesD2[0]} y1={thalesD2[1]} x2={thalesP2[0]} y2={thalesP2[1]} stroke="#d97706" strokeWidth={1.7 * s} strokeDasharray="4 3" strokeLinecap="round" opacity="0.82" />
                            {thalesRightSq && (
                              <path d={thalesRightSq} fill="none" stroke="#d97706" strokeWidth={2.0 * s} strokeLinejoin="round" />
                            )}
                            <circle cx={thalesD2[0]} cy={thalesD2[1]} r={3.6 * s} fill="#fef3c7" stroke="#d97706" strokeWidth={1.6 * s} />
                          </>
                        ) : (
                          <line x1={cc.cx} y1={cc.cy} x2={radEnd[0]} y2={radEnd[1]} stroke="#0284c7" strokeWidth={1.6 * s} strokeDasharray="3 3" />
                        )}
                        <circle cx={cc.cx} cy={cc.cy} r={3.2 * s} fill={isSolved ? '#f59e0b' : '#0284c7'} stroke="#ffffff" strokeWidth={1.2 * s} />
                      </g>
                    )}

                    {/* Layer 2：三角形淡色填色 ＋ 角度扇形 */}
                    <polygon
                      points={question.pts.map(p => p.join(',')).join(' ')}
                      fill={isSolved ? 'rgba(16,185,129,0.16)' : 'rgba(56,189,248,0.08)'}
                      stroke="none"
                    />
                    {angleGeos.map(({ ang, ac }) => {
                      const isHighlight = pickedAngle?.v === ang.v || (isSolved && ang.ok);
                      return (
                        <path
                          key={`sec-${ang.v}`}
                          d={ac.arcPath}
                          onClick={(e) => { e.stopPropagation(); handleClickAngle(ang); }}
                          className="cursor-pointer"
                          fill={ang.isGiven ? 'rgba(56,189,248,0.22)' : isHighlight ? 'rgba(16,185,129,0.34)' : 'rgba(251,191,36,0.24)'}
                          stroke={ang.isGiven ? '#0284c7' : isHighlight ? '#059669' : '#f59e0b'}
                          strokeWidth={1.6 * s}
                        />
                      );
                    })}

                    {/* Layer 3：三角形邊線 ＋ 高亮粗邊 ＋ 金色共振光橋 ＋ 三頂點白心收口 */}
                    <polygon
                      points={question.pts.map(p => p.join(',')).join(' ')}
                      fill="none"
                      stroke="#334155"
                      strokeWidth={2.6 * s}
                      strokeLinejoin="round"
                    />
                    {edgeGeos.map(({ edge, ec }) => {
                      const isHighlight = pickedEdge?.idx === edge.idx || (isSolved && edge.ok);
                      return (
                        <g key={`eline-${edge.idx}`} onClick={(e) => { e.stopPropagation(); handleClickEdge(edge); }} className="cursor-pointer">
                          {(isHighlight || edge.isGiven) && (
                            <line
                              x1={ec.p1[0]} y1={ec.p1[1]} x2={ec.p2[0]} y2={ec.p2[1]}
                              stroke={edge.isGiven ? '#0284c7' : '#059669'} strokeWidth={(isHighlight ? 4.6 : 3.6) * s} strokeLinecap="round"
                            />
                          )}
                          <line x1={ec.p1[0]} y1={ec.p1[1]} x2={ec.p2[0]} y2={ec.p2[1]} stroke="transparent" strokeWidth={18 * s} />
                        </g>
                      );
                    })}
                    {pickedEdge && pickedAngle && (() => {
                      const ec = getEdgeCoords(question.pts, pickedEdge.idx);
                      const vp = question.pts[pickedAngle.v];
                      return (
                        <g className="pointer-events-none">
                          <line x1={ec.mx} y1={ec.my} x2={vp[0]} y2={vp[1]} stroke="rgba(251,191,36,0.42)" strokeWidth={6 * s} strokeLinecap="round" />
                          <line x1={ec.mx} y1={ec.my} x2={vp[0]} y2={vp[1]} stroke="#10b981" strokeWidth={2.4 * s} strokeDasharray="5 4" strokeLinecap="round" />
                        </g>
                      );
                    })}
                    {question.pts.map((p, idx) => (
                      <circle key={`vdot-${idx}`} cx={p[0]} cy={p[1]} r={4 * s} fill="#ffffff" stroke="#1e293b" strokeWidth={2.2 * s} className="pointer-events-none" />
                    ))}

                    {/* Layer 4（最頂層）：外接圓 R/2R 標籤（置於外側月牙區）＋ 統一字號之角度膠囊與邊長膠囊 */}
                    {cc && (isSolved && diamLbl ? (
                      <g className="pointer-events-none">
                        <rect x={diamLbl.x - 16 * s} y={diamLbl.y - 9.5 * s} width={32 * s} height={19 * s} rx={9.5 * s} fill="#fef3c7" stroke="#f59e0b" strokeWidth={1.6 * s} />
                        <text x={diamLbl.x} y={diamLbl.y + 0.8 * s} fill="#b45309" fontSize={11 * s} fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">2R</text>
                      </g>
                    ) : radLbl ? (
                      question.knownR ? (
                        <g className="pointer-events-none">
                          <rect x={radLbl.x - 19 * s} y={radLbl.y - 9.5 * s} width={38 * s} height={19 * s} rx={9.5 * s} fill="#e0f2fe" stroke="#0284c7" strokeWidth={1.4 * s} />
                          <text x={radLbl.x} y={radLbl.y + 0.6 * s} fill="#0369a1" fontSize={10 * s} fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">R={question.knownR}</text>
                        </g>
                      ) : (
                        <text x={radLbl.x} y={radLbl.y} fill="#0369a1" fontSize={11 * s} fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif italic pointer-events-none">R</text>
                      )
                    ) : null)}
                    {angleGeos.map(({ ang, ac }) => {
                      const isHighlight = pickedAngle?.v === ang.v || (isSolved && ang.ok);
                      const aw = 38 * s, ah = 21 * s;
                      return (
                        <g
                          key={`apill-${ang.v}`}
                          transform={`translate(${ac.lx}, ${ac.ly})`}
                          onClick={(e) => { e.stopPropagation(); handleClickAngle(ang); }}
                          className="cursor-pointer"
                        >
                          <rect
                            x={-aw / 2} y={-ah / 2} width={aw} height={ah} rx={ah / 2}
                            fill={ang.isGiven ? '#e0f2fe' : isHighlight ? '#059669' : slotAngleActive ? '#fef3c7' : '#ffffff'}
                            stroke={ang.isGiven ? '#0284c7' : isHighlight ? '#047857' : slotAngleActive ? '#f59e0b' : '#cbd5e1'}
                            strokeWidth={(slotAngleActive && !ang.isGiven ? 2.2 : 1.7) * s}
                          />
                          <text
                            x="0" y={0.8 * s}
                            fill={ang.isGiven ? '#0369a1' : isHighlight ? '#ffffff' : '#92400e'}
                            fontSize={11 * s} fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono"
                          >
                            {ang.deg.replace('(頂)', '')}
                          </text>
                        </g>
                      );
                    })}
                    {edgeGeos.map(({ edge, ec }) => {
                      const isHighlight = pickedEdge?.idx === edge.idx || (isSolved && edge.ok);
                      const ew = (String(edge.label).length >= 3 ? 46 : 38) * s;
                      const eh = 24 * s;
                      return (
                        <g
                          key={`epill-${edge.idx}`}
                          transform={`translate(${ec.lx}, ${ec.ly})`}
                          onClick={(e) => { e.stopPropagation(); handleClickEdge(edge); }}
                          className="cursor-pointer"
                        >
                          <rect
                            x={-ew / 2} y={-eh / 2} width={ew} height={eh} rx={eh / 2}
                            fill={edge.isGiven ? '#e0f2fe' : isHighlight ? '#059669' : slotEdgeActive ? '#fffbeb' : '#ffffff'}
                            stroke={edge.isGiven ? '#0284c7' : isHighlight ? '#047857' : slotEdgeActive ? '#f59e0b' : '#64748b'}
                            strokeWidth={(slotEdgeActive && !edge.isGiven ? 2.2 : 1.8) * s}
                          />
                          <SvgSqrtLabel
                            x={0} y={0.5 * s} anchor="middle" baseline="middle"
                            fill={edge.isGiven ? '#0369a1' : isHighlight ? '#ffffff' : '#0f172a'}
                            stroke="none"
                            text={edge.label}
                            fontSize={12.5 * s}
                          />
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </div>

            {/* 底部互動列：P0 鎖定直徑驗證鈕 ｜ P2 填完公式後浮出心算列 */}
            {isDragPhase && (
              <div className="bg-slate-900 border-t-2 border-slate-800 px-3 py-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isSolved}
                  onClick={(e) => { e.stopPropagation(); handleConfirmP0(); }}
                  className={`w-full h-[46px] rounded-xl font-black text-sm tracking-wide flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                    isSolved
                      ? 'bg-emerald-500 text-white'
                      : isP0DiameterHit
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-400 border-b-[3px] border-emerald-700 text-emerald-950 shadow-lg'
                      : 'bg-gradient-to-r from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 hover:brightness-105'
                  }`}
                >
                  <span>{isP0DiameterHit ? '✨ 已形成直徑 2R！點此鎖定驗證' : '🔒 鎖定目前位置驗證'}</span>
                </button>
              </div>
            )}
            {qPhase === 1 && (
              <div className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2.5 shrink-0">
                <div className={`h-[46px] flex items-center justify-center text-xs sm:text-sm font-bold ${isSolved ? 'text-emerald-300' : 'text-slate-300'}`}>
                  {isSolved ? '✓ 正弦定理列式完成！輕點畫面繼續 ▸' : '👆 點選圖上互為正對的「對邊」與「對角」（順序不限）'}
                </div>
              </div>
            )}

            {qPhase === 2 && (
              <div data-coach="lv16-opts" className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2.5 shrink-0">
                {!needCalc ? (
                  <div className="h-[46px] flex items-center justify-center text-xs font-bold text-slate-400">
                    請點選圖上互為正對的「對邊」與「對角」完成公式（順序不限）
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {question.opts.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={isSolved}
                        onClick={(e) => { e.stopPropagation(); handlePickCalcOpt(opt); }}
                        className={`h-[46px] rounded-xl font-mono font-black text-base flex items-center justify-center transition-all active:scale-95 ${
                          pickedAns === opt
                            ? 'bg-emerald-400 border-b-[3px] border-emerald-700 text-emerald-950'
                            : 'bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 hover:brightness-105'
                        }`}
                      >
                        <SqrtText text={opt} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !isSolved)}
            mode={guideMode || 'spotlight'}
            onDismiss={dismissGuide}
            steps={guideMode === 'manual' ? [
              { desc: '第一階段：沿外接圓拖曳金球 A，親眼觀察同弧圓周角不變，並讓一邊穿過圓心形成直徑 2R！' },
              { desc: '第二、三階段：點選圖上互為正對的「對邊」與「對角」填入正弦定理公式（順序不限）！' },
              { desc: '第三階段填完公式後，利用特殊角 sin 值心算選出 R 或 x！' }
            ] : isDragPhase ? [
              {
                targets: [
                  { id: 'lv16-p0-knob', shape: 'circle', pad: 14 },
                  { id: 'lv16-board', shape: 'rect', pad: 6 }
                ],
                target: 'lv16-p0-knob',
                arcPivot: 'lv16-p0-center',
                arcDeg: -38,
                placement: 'bottom',
                desc: '按住金球 A 沿外接圓弧線左右拖曳，讓一邊穿過圓心 O 形成直徑 2R，再按「鎖定」！'
              }
            ] : needCalc ? [
              { target: 'lv16-opts', shape: 'pill', pad: 6, tap: false, placement: 'top', desc: '公式已列好！利用特殊角 sin 值心算選出答案！' }
            ] : [
              {
                targets: [
                  { id: 'lv16-board', shape: 'rect', pad: 6 },
                  { id: 'lv16-prompt', shape: 'rect', pad: 6 }
                ],
                tap: false,
                placement: 'bottom',
                desc: '點選（順序不限）圖上互為正對的「對邊」與「對角」，填入正弦定理分數槽！'
              }
            ]}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          score={finalScore} baseScore={baseScore} earnedStars={earnedStars}
          correctCount={correctCount} wrongCount={wrongCount} lives={lives}
          progress={progress} targetTotal={starsThreshold[2]} elapsedSec={elapsedSec}
          lifeBonus={lifeBonus} accuracyBonus={accuracyBonus} speedBonus={speedBonus}
          accentClass="text-sky-600" onCompleteLevel={onCompleteLevel} onRestart={startGame} onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level16 };
