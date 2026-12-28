import React, { useEffect, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { FracText, SqrtText } from '../../components/MathText.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { shuffle } from '../../utils/shuffle.js';
import { LV15_AREA_P0_MAX, LV15_AREA_P0_SUPP, LV15_AREA_P1, LV15_AREA_P2_ACUTE, LV15_AREA_P2_OBTUSE } from './Level15Questions.js';

const Level15 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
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
  const [armDeg, setArmDeg] = useState(30); // P0 物理旋轉光臂角度 (15°~165°，15°吸附)
  const [pickedEdges, setPickedEdges] = useState([]); // [edgeObj, edgeObj]
  const [pickedAngle, setPickedAngle] = useState(null);
  const [pickedAns, setPickedAns] = useState(null);
  const [isSolved, setIsSolved] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');

  const qPhase = question ? question.phase : 0;
  const isDragPhase = qPhase === 0;
  const needCalc = qPhase === 2 && pickedEdges.length === 2 && Boolean(pickedAngle);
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
  const formulaBarRef = useRef(null);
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

  const buildDeck = () => {
    const p0Max = { ...shuffle([...LV15_AREA_P0_MAX])[0], phase: 0 };
    const p0Supp = { ...shuffle([...LV15_AREA_P0_SUPP])[0], phase: 0 };
    const p1 = shuffle([...LV15_AREA_P1]).slice(0, 3).map(q => ({ ...q, phase: 1 }));
    const p2List = shuffle([
      ...shuffle([...LV15_AREA_P2_ACUTE]).slice(0, 2).map(q => ({ ...q, phase: 2 })),
      ...shuffle([...LV15_AREA_P2_OBTUSE]).slice(0, 2).map(q => ({ ...q, phase: 2 }))
    ]).map(q => ({ ...q, opts: shuffle([...q.opts]) }));
    return [p0Max, p0Supp, ...p1, ...p2List];
  };

  const nextQuestion = (curProg) => {
    const q = deckRef.current[Math.min(curProg, deckRef.current.length - 1)] || buildDeck()[0];
    questionMissedRef.current = false;
    setQuestion(q);
    setArmDeg(q.initDeg ?? 30);
    setPickedEdges([]);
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

  // ===== P0 物理旋轉光臂拖曳處理（放大版幾何座標，15° 吸附，範圍 15°~165°；使用 getScreenCTM 精準換算並支援整張畫板拖曳防手機捲動） =====
  const P0_OX = 148, P0_OY = 182, P0_BASE = 140, P0_ARM = question?.a ? P0_BASE * question.b / question.a : 94;
  const updateArmFromClient = (clientX, clientY) => {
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
      const scale = Math.min(rect.width / 320, rect.height / 218);
      const offX = (rect.width - 320 * scale) / 2;
      const offY = (rect.height - 218 * scale) / 2;
      sx = (clientX - rect.left - offX) / scale;
      sy = (clientY - rect.top - offY) / scale;
    }
    const dx = sx - P0_OX;
    const dy = P0_OY - sy;
    let deg = Math.atan2(Math.max(8, dy), dx) * (180 / Math.PI);
    deg = Math.max(15, Math.min(165, Math.round(deg / 15) * 15));
    setArmDeg(prev => {
      if (prev !== deg) audio.sfxTick();
      return deg;
    });
  };

  const handleArmPointerDown = (e) => {
    if (gameState !== 'playing' || !question || !isDragPhase || isSolved) return;
    e.preventDefault();
    e.stopPropagation();
    if (showGuide) dismissGuide();
    if (e.currentTarget.setPointerCapture) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    }
    updateArmFromClient(e.clientX, e.clientY);
    const onMove = (ev) => {
      if (ev.cancelable) ev.preventDefault();
      updateArmFromClient(ev.clientX, ev.clientY);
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

  const handleConfirmP0 = () => {
    if (gameState !== 'playing' || !question || !isDragPhase || isSolved || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (armDeg === question.targetDeg) {
      finishSolved(question);
    } else if (question.kind === 'drag_max') {
      triggerMistake(`目前夾角 ${armDeg}° 的高 h 還不是最高喔！試試把光臂轉直成 90° 看看！`);
    } else {
      if (armDeg === question.refDeg) {
        triggerMistake(`${armDeg}° 跟原本的參考三角形形狀相同喔！請把光臂往左轉成鈍角補角！`);
      } else {
        triggerMistake(`目前高 h 還沒對齊金色等高線喔！找找看與 ${question.refDeg}° 等高的鈍角（180° − ${question.refDeg}°）！`);
      }
    }
  };

  // ===== P1/P2 不限邊角先後順序點選 ＋ 拖曳雙軌 =====
  const tryPickEdge = (edge) => {
    if (gameState !== 'playing' || !question || isSolved || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (pickedEdges.some(e => e.idx === edge.idx)) return;
    if (pickedEdges.length >= 2) {
      audio.sfxClick();
      setConceptTip({ text: '兩條夾邊已填好，請點選「夾角」喔！', id: Date.now() });
      return;
    }
    if (!edge.ok) {
      triggerMistake(question.hintEdge || '這條邊不是夾角旁的鄰邊喔！請找夾住角度的兩條邊！');
      return;
    }
    audio.sfxClick();
    setConceptTip(null);
    const nextEdges = [...pickedEdges, edge];
    setPickedEdges(nextEdges);
    if (qPhase === 1 && nextEdges.length === 2 && pickedAngle) {
      finishSolved(question);
    }
  };

  const tryPickAngle = (ang) => {
    if (gameState !== 'playing' || !question || isSolved || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (pickedAngle) return;
    if (!ang.ok) {
      triggerMistake(question.hintAngle || `${ang.deg} 不是這兩條邊所夾的角喔！`);
      return;
    }
    audio.sfxClick();
    setConceptTip(null);
    setPickedAngle(ang);
    if (qPhase === 1 && pickedEdges.length === 2) {
      finishSolved(question);
    }
  };

  const handleBoardItemClick = (e, itemType, itemObj) => {
    if (gameState !== 'playing' || !question || isSolved || (!isRelaxMode && lives <= 0)) return;
    if (itemType === 'edge' && pickedEdges.some(ed => ed.idx === itemObj.idx)) return;
    if (itemType === 'angle' && pickedAngle?.v === itemObj.v) return;
    e.stopPropagation();
    if (showGuide) dismissGuide();
    if (itemType === 'edge') tryPickEdge(itemObj);
    else tryPickAngle(itemObj);
  };

  const handlePickCalcOpt = (opt) => {
    if (gameState !== 'playing' || !question || isSolved || !needCalc || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (opt === question.ans) {
      setPickedAns(opt);
      finishSolved(question);
    } else {
      triggerMistake(`再約分看看！提示：sin 30°=sin 150°=½、sin 45°=sin 135°=√2/2、sin 60°=sin 120°=√3/2`);
    }
  };

  // 輔助：計算三角形邊中點、角標籤與答對時的「垂線高 h = b·sin C」幾何座標
  const getEdgeCoords = (pts, idx) => {
    const pairs = [[0, 1], [0, 2], [1, 2]];
    const [i1, i2] = pairs[idx];
    const p1 = pts[i1], p2 = pts[i2];
    const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
    const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
    const mx = (p1[0] + p2[0]) / 2;
    const my = (p1[1] + p2[1]) / 2;
    const dx = mx - cx, dy = my - cy;
    const len = Math.hypot(dx, dy) || 1;
    return { p1, p2, lx: mx + (dx / len) * 20, ly: my + (dy / len) * 20 };
  };

  const getAngleCoords = (pts, vIdx) => {
    const v = pts[vIdx];
    const others = pts.filter((_, i) => i !== vIdx);
    const u1x = others[0][0] - v[0], u1y = others[0][1] - v[1];
    const u2x = others[1][0] - v[0], u2y = others[1][1] - v[1];
    const l1 = Math.hypot(u1x, u1y) || 1, l2 = Math.hypot(u2x, u2y) || 1;
    const dot = Math.max(-1, Math.min(1, (u1x * u2x + u1y * u2y) / (l1 * l2)));
    const angDeg = Math.acos(dot) * (180 / Math.PI);
    const bx = u1x / l1 + u2x / l2;
    const by = u1y / l1 + u2y / l2;
    const bl = Math.hypot(bx, by) || 1;
    const rArc = angDeg < 35 ? 24 : 28;
    const labelDist = angDeg < 32 ? 56 : angDeg < 48 ? 48 : 40;
    const a1x = v[0] + (u1x / l1) * rArc, a1y = v[1] + (u1y / l1) * rArc;
    const a2x = v[0] + (u2x / l2) * rArc, a2y = v[1] + (u2y / l2) * rArc;
    const cross = (u1x / l1) * (u2y / l2) - (u1y / l1) * (u2x / l2);
    const sweep = cross > 0 ? 1 : 0;
    return {
      arcPath: `M ${v[0]} ${v[1]} L ${a1x} ${a1y} A ${rArc} ${rArc} 0 0 ${sweep} ${a2x} ${a2y} Z`,
      lx: v[0] + (bx / bl) * labelDist,
      ly: v[1] + (by / bl) * labelDist
    };
  };

  const computeAltitudeGeo = (pts, angVIdx) => {
    const C = pts[angVIdx];
    const others = [0, 1, 2].filter(i => i !== angVIdx).map(i => pts[i]);
    // 優先選較接近水平的鄰邊作為底邊 C-B，從另一頂點 A 往 C-B 落垂線
    const slope0 = Math.abs(others[0][1] - C[1]);
    const slope1 = Math.abs(others[1][1] - C[1]);
    const B = slope0 <= slope1 ? others[0] : others[1];
    const A = slope0 <= slope1 ? others[1] : others[0];
    const vx = B[0] - C[0], vy = B[1] - C[1];
    const len2 = vx * vx + vy * vy || 1;
    const t = ((A[0] - C[0]) * vx + (A[1] - C[1]) * vy) / len2;
    const H = [C[0] + t * vx, C[1] + t * vy];
    const isExt = t < 0 || t > 1;
    const extFrom = t < 0 ? C : B;
    // 直角符號兩條單位向量（沿 H→C 或 H→B 與 H→A）
    const ux = (C[0] - H[0]) === 0 && (C[1] - H[1]) === 0 ? vx : (C[0] - H[0]);
    const uy = (C[0] - H[0]) === 0 && (C[1] - H[1]) === 0 ? vy : (C[1] - H[1]);
    const ul = Math.hypot(ux, uy) || 1;
    const ax = A[0] - H[0], ay = A[1] - H[1];
    const al = Math.hypot(ax, ay) || 1;
    const sq = 8;
    const r1 = [H[0] + (ux / ul) * sq, H[1] + (uy / ul) * sq];
    const r2 = [r1[0] + (ax / al) * sq, r1[1] + (ay / al) * sq];
    const r3 = [H[0] + (ax / al) * sq, H[1] + (ay / al) * sq];
    return { A, H, isExt, extFrom, rightPath: `M ${r1[0]} ${r1[1]} L ${r2[0]} ${r2[1]} L ${r3[0]} ${r3[1]}`, mx: (A[0] + H[0]) / 2, my: (A[1] + H[1]) / 2 };
  };

  const slotEdge1Active = !isDragPhase && !isSolved && pickedEdges.length === 0;
  const slotEdge2Active = !isDragPhase && !isSolved && pickedEdges.length === 1;
  const slotAngleActive = !isDragPhase && !isSolved && !pickedAngle;
  const slotAnsActive = !isDragPhase && !isSolved && needCalc && !pickedAns;

  // P0 即時幾何數據
  const p0Rad = (armDeg * Math.PI) / 180;
  const p0Ax = P0_OX + P0_ARM * Math.cos(p0Rad);
  const p0Ay = P0_OY - P0_ARM * Math.sin(p0Rad);
  const p0AreaVal = question && isDragPhase ? (0.5 * question.a * question.b * Math.sin(p0Rad)) : 0;
  const p0HVal = question && isDragPhase ? (question.b * Math.sin(p0Rad)) : 0;

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'playing' && question && (
        <div onClick={handleConfirmSkip} className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
          <GameHUD
            progress={progress} starsThreshold={starsThreshold} lives={lives} maxLives={maxLives}
            healStreak={healStreak} healTarget={healTarget} onManualEnd={finishNow} onOpenGuide={openGuide}
          />

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-emerald-900 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${isSolved ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip
              phase={qPhase}
              labels={['物理探索 • 轉動夾角看高 h 與面積伸縮', '防干擾列式 • 不限順序抓出「兩邊一夾角」', '銳鈍角實戰 • 列式並心算秒殺面積']}
            />

            {/* 置頂清爽題目指令列（移除擁擠公式，只留清晰目標） */}
            <div className="bg-gradient-to-r from-emerald-900 to-teal-900 min-h-[48px] px-3 py-1.5 flex justify-between items-center text-white border-b-2 border-emerald-950 shrink-0">
              <div className="flex-1 text-center font-black text-xs sm:text-sm text-emerald-50 leading-snug">
                {isDragPhase
                  ? (question.kind === 'drag_max'
                      ? '拖曳光臂，調出「面積最大」的夾角！'
                      : `拖曳光臂，調出與 ${question.refDeg}°「形狀不同但面積相等」的角！`)
                  : qPhase === 1
                  ? '點選圖上的「兩邊一夾角」，完成面積公式！'
                  : '先點選圖上「兩邊一夾角」完成列式，再心算選出面積！'}
              </div>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <SuccessBadge show={isSolved} />
              </span>
            </div>

            {/* 繪圖區頂部：滿寬大字體公式填空區 */}
            <div
              ref={formulaBarRef}
              data-coach="lv15-prompt"
              className="bg-emerald-50/90 border-b border-emerald-200/90 px-2.5 py-2 shrink-0 flex items-center justify-center transition-all"
            >
              {isDragPhase ? (
                <div className="flex items-center justify-center flex-wrap gap-1.5 font-serif font-black text-base sm:text-lg text-emerald-950">
                  <span className="text-emerald-700">Δ =</span>
                  <FracText value="1/2" size="sm" />
                  <span>× {question.a} × {question.b} × sin</span>
                  <span className="w-[54px] py-0.5 rounded-lg bg-amber-100 border border-amber-400 text-amber-900 font-mono tabular-nums text-center inline-block">{armDeg}°</span>
                  <span key={armDeg} className="live-number w-[68px] text-emerald-700 font-mono tabular-nums text-left inline-block">≈ {p0AreaVal.toFixed(1)}</span>
                </div>
              ) : (
                <div className="flex items-center justify-center flex-wrap gap-1.5 font-serif font-black text-base sm:text-lg text-slate-800">
                  <span className="text-emerald-700">Δ =</span>
                  <FracText value="1/2" size="sm" />
                  <span className="text-slate-400">×</span>
                  <span className={`min-w-[38px] h-[34px] px-2 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm sm:text-base transition-all ${
                    pickedEdges[0]
                      ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                      : slotEdge1Active
                      ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                      : 'border-dashed border-slate-300 bg-white text-slate-400'
                  }`}>
                    {pickedEdges[0] ? pickedEdges[0].label : '邊'}
                  </span>
                  <span className="text-slate-400">×</span>
                  <span className={`min-w-[38px] h-[34px] px-2 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm sm:text-base transition-all ${
                    pickedEdges[1]
                      ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                      : slotEdge2Active
                      ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                      : 'border-dashed border-slate-300 bg-white text-slate-400'
                  }`}>
                    {pickedEdges[1] ? pickedEdges[1].label : '邊'}
                  </span>
                  <span className="text-slate-500">× sin</span>
                  <span className={`min-w-[50px] h-[34px] px-2 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm sm:text-base transition-all ${
                    pickedAngle
                      ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                      : slotAngleActive
                      ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                      : 'border-dashed border-slate-300 bg-white text-slate-400'
                  }`}>
                    {pickedAngle ? pickedAngle.deg : '夾角'}
                  </span>
                  {qPhase === 2 && (
                    <>
                      <span className="text-slate-400">=</span>
                      <span className={`min-w-[46px] h-[34px] px-2 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm sm:text-base transition-all ${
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

            {/* 中央幾何畫板：放大版三角形＋零交疊標籤＋答對隱藏干擾項與最高圖層極簡 h 垂線 */}
            <div data-board="main" className="relative w-full flex-1 min-h-0 bg-gradient-to-b from-white to-emerald-50/35 flex flex-col items-center justify-center overflow-hidden px-1.5 py-1">
              <HintBanner tip={conceptTip} />

              {isDragPhase ? (
                <svg
                  ref={svgRef}
                  data-coach="lv15-board"
                  viewBox="0 0 320 218"
                  onPointerDown={handleArmPointerDown}
                  style={{ touchAction: 'none' }}
                  className={`w-full h-full object-contain select-none touch-none ${isSolved ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}`}
                >
                  {/* 15° 半圓量角雷達虛線弧 */}
                  <path
                    d={`M ${P0_OX + P0_ARM} ${P0_OY} A ${P0_ARM} ${P0_ARM} 0 0 0 ${P0_OX - P0_ARM} ${P0_OY}`}
                    fill="none" stroke="#cbd5e1" strokeWidth="1.4" strokeDasharray="4 4"
                  />
                  {/* 底邊向左延長線（鈍角時高 h 落於延長線上） */}
                  <line
                    x1={22} y1={P0_OY} x2={P0_OX} y2={P0_OY}
                    stroke={armDeg > 90 ? '#94a3b8' : '#e2e8f0'}
                    strokeWidth={armDeg > 90 ? '2' : '1.2'}
                    strokeDasharray="5 4"
                  />

                  {/* 第 2 題（補角同面積）：淡影參考三角形與金色等高水平虛線 */}
                  {question.kind === 'drag_supp' && (() => {
                    const rRad = (question.refDeg * Math.PI) / 180;
                    const rx = P0_OX + P0_ARM * Math.cos(rRad);
                    const ry = P0_OY - P0_ARM * Math.sin(rRad);
                    return (
                      <g className="pointer-events-none">
                        <polygon
                          points={`${P0_OX},${P0_OY} ${P0_OX + P0_BASE},${P0_OY} ${rx},${ry}`}
                          fill="rgba(251,191,36,0.12)" stroke="#f59e0b" strokeWidth="1.6" strokeDasharray="4 3"
                        />
                        <line x1="20" y1={ry} x2="300" y2={ry} stroke="#f59e0b" strokeWidth="1.6" strokeDasharray="6 4" />
                        <text x="24" y={ry - 6} fill="#b45309" fontSize="11.5" fontWeight="900">目標等高線 h</text>
                        <text x={rx + 6} y={ry - 6} fill="#b45309" fontSize="11.5" fontWeight="900" className="font-mono">{question.refDeg}°</text>
                      </g>
                    );
                  })()}

                  {/* Layer 2：即時翡翠面積填色 ＋ 夾角扇形（位於三角形邊線下方） */}
                  <polygon
                    points={`${P0_OX},${P0_OY} ${P0_OX + P0_BASE},${P0_OY} ${p0Ax},${p0Ay}`}
                    fill={isSolved ? 'rgba(16,185,129,0.34)' : `rgba(16,185,129,${(0.10 + 0.20 * Math.sin(p0Rad)).toFixed(2)})`}
                    stroke="none"
                  />
                  <path
                    d={`M ${P0_OX} ${P0_OY} L ${P0_OX + 28} ${P0_OY} A 28 28 0 0 0 ${P0_OX + 28 * Math.cos(p0Rad)} ${P0_OY - 28 * Math.sin(p0Rad)} Z`}
                    fill="rgba(16,185,129,0.28)" stroke="#059669" strokeWidth="1.8"
                  />

                  {/* Layer 3：三角形邊線 ＋ 固定底邊 a ＋ 可旋轉翡翠光臂 b ＋ 頂點收口 */}
                  <polygon
                    points={`${P0_OX},${P0_OY} ${P0_OX + P0_BASE},${P0_OY} ${p0Ax},${p0Ay}`}
                    fill="none"
                    stroke="#0f766e" strokeWidth="2.4" strokeLinejoin="round"
                  />
                  <line x1={P0_OX} y1={P0_OY} x2={P0_OX + P0_BASE} y2={P0_OY} stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
                  <line x1={P0_OX} y1={P0_OY} x2={p0Ax} y2={p0Ay} stroke="#059669" strokeWidth="4.2" strokeLinecap="round" />
                  <circle data-coach="lv15-p0-pivot" cx={P0_OX} cy={P0_OY} r="5" fill="#0f172a" stroke="#ffffff" strokeWidth="2" />
                  <circle cx={P0_OX + P0_BASE} cy={P0_OY} r="4.5" fill="#ffffff" stroke="#1e293b" strokeWidth="2" />

                  {/* Layer 4（最頂層）：夾角度數、底邊 a 膠囊、即時垂線高 h、邊長 b 膠囊與金色握把 */}
                  <text
                    x={P0_OX + 44 * Math.cos(p0Rad / 2)}
                    y={P0_OY - 44 * Math.sin(p0Rad / 2) + 4}
                    fill="#065f46" fontSize="12" fontWeight="900" textAnchor="middle" className="font-mono pointer-events-none"
                  >
                    {armDeg}°
                  </text>
                  <rect x={P0_OX + P0_BASE / 2 - 17} y={P0_OY + 7} width="34" height="21" rx="10.5" fill="#ffffff" stroke="#475569" strokeWidth="1.8" />
                  <text x={P0_OX + P0_BASE / 2} y={P0_OY + 18.5} fill="#0f172a" fontSize="12.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">
                    {question.a}
                  </text>

                  {/* 即時垂線高 h（側移至垂線旁空位，絕不壓在 90° 光臂上） */}
                  <g className="pointer-events-none">
                    <line x1={p0Ax} y1={p0Ay} x2={p0Ax} y2={P0_OY} stroke="#f59e0b" strokeWidth="2.4" strokeDasharray="5 3" />
                    <path
                      d={`M ${p0Ax + (armDeg > 90 ? 8 : -8)} ${P0_OY} L ${p0Ax + (armDeg > 90 ? 8 : -8)} ${P0_OY - 8} L ${p0Ax} ${P0_OY - 8}`}
                      fill="none" stroke="#d97706" strokeWidth="1.8"
                    />
                    {(() => {
                      const sideX = Math.max(32, Math.min(288, armDeg >= 90 ? p0Ax - 34 : p0Ax + 34));
                      const midY = (p0Ay + P0_OY) / 2;
                      return (
                        <>
                          <rect x={sideX - 26} y={midY - 9.5} width="52" height="19" rx="9.5" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1.4" />
                          <text x={sideX} y={midY + 1} fill="#b45309" fontSize="11.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">
                            h≈{p0HVal.toFixed(1)}
                          </text>
                        </>
                      );
                    })()}
                  </g>

                  {/* 可拖曳金色握把（純操作拉柄，邊長 b 改標於光臂中點外側膠囊） */}
                  {(() => {
                    const t = 0.56;
                    const mx = P0_OX + (p0Ax - P0_OX) * t;
                    const my = P0_OY + (p0Ay - P0_OY) * t;
                    // 銳角時向左上（三角形外側）、直角與鈍角時向右上（避開左側高線 h 與底部延長線）
                    const nx = armDeg >= 90 ? Math.sin(p0Rad) : -Math.sin(p0Rad);
                    const ny = armDeg >= 90 ? Math.cos(p0Rad) : -Math.cos(p0Rad);
                    const bx = Math.max(24, Math.min(296, mx + nx * 20));
                    const by = Math.max(16, Math.min(P0_OY - 16, my + ny * 20));
                    return (
                      <g className="pointer-events-none">
                        <rect x={bx - 16} y={by - 10.5} width="32" height="21" rx="10.5" fill="#ffffff" stroke="#059669" strokeWidth="1.8" />
                        <text x={bx} y={by + 1} fill="#065f46" fontSize="12.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">
                          {question.b}
                        </text>
                      </g>
                    );
                  })()}
                  <g className="pointer-events-none">
                    {!isSolved && (
                      <circle cx={p0Ax} cy={p0Ay} r="20" fill="rgba(245,158,11,0.18)" stroke="rgba(245,158,11,0.45)" strokeWidth="1.5" />
                    )}
                    <circle data-coach="lv15-p0-knob" cx={p0Ax} cy={p0Ay} r="12.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="2.6" className={isSolved ? '' : 'animate-pulse'} />
                    <circle cx={p0Ax} cy={p0Ay} r="3.8" fill="#ffffff" />
                  </g>
                </svg>
              ) : (
                <svg data-coach="lv15-board" viewBox="0 0 320 218" className="w-full h-full object-contain select-none">
                  {/* Layer 1：三角形純填色（不含邊框） */}
                  <polygon
                    points={question.pts.map(p => p.join(',')).join(' ')}
                    fill={isSolved ? 'rgba(16,185,129,0.26)' : 'rgba(16,185,129,0.08)'}
                    stroke="none"
                    className="transition-all duration-300"
                  />

                  {/* Layer 2：角度扇形（位於三角形邊線下方，絕不壓蓋邊框） */}
                  {question.angles.map((ang) => {
                    if (isSolved && !ang.ok) return null;
                    const ac = getAngleCoords(question.pts, ang.v);
                    const isPicked = pickedAngle?.v === ang.v;
                    const isHighlight = isPicked || (isSolved && ang.ok);
                    return (
                      <path
                        key={`ang-sec-${ang.v}`}
                        d={ac.arcPath}
                        onClick={(e) => handleBoardItemClick(e, 'angle', ang)}
                        className={isSolved || isPicked ? 'cursor-default' : 'cursor-pointer'}
                        fill={isHighlight ? 'rgba(16,185,129,0.34)' : 'rgba(251,191,36,0.22)'}
                        stroke={isHighlight ? '#059669' : '#f59e0b'}
                        strokeWidth={isHighlight ? '2.2' : '1.6'}
                      />
                    );
                  })}

                  {/* Layer 3：三角形邊線 ＋ 已選高亮粗邊 ＋ 透明粗觸控區 ＋ 頂點收口 */}
                  <polygon
                    points={question.pts.map(p => p.join(',')).join(' ')}
                    fill="none"
                    stroke="#334155"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  {question.edges.map((edge) => {
                    if (isSolved && !edge.ok) return null;
                    const ec = getEdgeCoords(question.pts, edge.idx);
                    const isPicked = pickedEdges.some(e => e.idx === edge.idx);
                    const isHighlight = isPicked || (isSolved && edge.ok);
                    return (
                      <g
                        key={`edge-line-${edge.idx}`}
                        onClick={(e) => handleBoardItemClick(e, 'edge', edge)}
                        className={isSolved || isPicked ? 'cursor-default' : 'cursor-pointer'}
                      >
                        {isHighlight && (
                          <line
                            x1={ec.p1[0]} y1={ec.p1[1]} x2={ec.p2[0]} y2={ec.p2[1]}
                            stroke="#059669" strokeWidth="5.2" strokeLinecap="round"
                          />
                        )}
                        <line
                          x1={ec.p1[0]} y1={ec.p1[1]} x2={ec.p2[0]} y2={ec.p2[1]}
                          stroke="transparent" strokeWidth="18"
                        />
                      </g>
                    );
                  })}
                  {question.pts.map((pt, idx) => (
                    <circle key={`vdot-${idx}`} cx={pt[0]} cy={pt[1]} r="3.4" fill="#ffffff" stroke="#334155" strokeWidth="1.8" className="pointer-events-none" />
                  ))}

                  {/* Layer 4（最頂層）：角度膠囊 ＋ 邊長膠囊（答對自動隱藏干擾項） */}
                  {question.angles.map((ang) => {
                    if (isSolved && !ang.ok) return null;
                    const ac = getAngleCoords(question.pts, ang.v);
                    const isPicked = pickedAngle?.v === ang.v;
                    const isHighlight = isPicked || (isSolved && ang.ok);
                    return (
                      <g
                        key={`ang-pill-${ang.v}`}
                        transform={`translate(${ac.lx}, ${ac.ly})`}
                        onClick={(e) => handleBoardItemClick(e, 'angle', ang)}
                        className={isSolved || isPicked ? 'cursor-default' : 'cursor-pointer'}
                      >
                        <rect
                          x="-19" y="-10" width="38" height="20" rx="10"
                          fill={isHighlight ? '#059669' : slotAngleActive ? '#fef3c7' : '#ffffff'}
                          stroke={isHighlight ? '#047857' : slotAngleActive ? '#f59e0b' : '#cbd5e1'}
                          strokeWidth={slotAngleActive ? '2.2' : '1.6'}
                        />
                        <text
                          x="0" y="0.5"
                          fill={isHighlight ? '#ffffff' : '#92400e'}
                          fontSize="11.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono"
                        >
                          {ang.deg}
                        </text>
                      </g>
                    );
                  })}

                  {question.edges.map((edge) => {
                    if (isSolved && !edge.ok) return null;
                    const ec = getEdgeCoords(question.pts, edge.idx);
                    const isPicked = pickedEdges.some(e => e.idx === edge.idx);
                    const isHighlight = isPicked || (isSolved && edge.ok);
                    const wantEdge = slotEdge1Active || slotEdge2Active;
                    return (
                      <g
                        key={`edge-pill-${edge.idx}`}
                        transform={`translate(${ec.lx}, ${ec.ly})`}
                        onClick={(e) => handleBoardItemClick(e, 'edge', edge)}
                        className={isSolved || isPicked ? 'cursor-default' : 'cursor-pointer'}
                      >
                        <rect
                          x="-18" y="-12" width="36" height="24" rx="12"
                          fill={isHighlight ? '#059669' : wantEdge ? '#fffbeb' : '#ffffff'}
                          stroke={isHighlight ? '#047857' : wantEdge ? '#f59e0b' : '#64748b'}
                          strokeWidth={wantEdge ? '2.2' : '1.8'}
                        />
                        <text
                          x="0" y="1"
                          fill={isHighlight ? '#ffffff' : '#0f172a'}
                          fontSize="13.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono"
                        >
                          {edge.label}
                        </text>
                      </g>
                    );
                  })}

                  {/* 最高圖層（最後渲染）：答對印證垂線高 ＋ 極簡精巧圓標 h（零交疊錯雜） */}
                  {isSolved && (() => {
                    const okAng = question.angles.find(a => a.ok);
                    if (!okAng) return null;
                    const alt = computeAltitudeGeo(question.pts, okAng.v);
                    const hLabelX = Math.max(18, Math.min(302, alt.mx + (alt.isExt ? -16 : 16)));
                    return (
                      <g className="pointer-events-none">
                        {alt.isExt && (
                          <line x1={alt.extFrom[0]} y1={alt.extFrom[1]} x2={alt.H[0]} y2={alt.H[1]} stroke="#94a3b8" strokeWidth="1.8" strokeDasharray="4 4" />
                        )}
                        <line x1={alt.A[0]} y1={alt.A[1]} x2={alt.H[0]} y2={alt.H[1]} stroke="#f59e0b" strokeWidth="2.6" strokeDasharray="5 3" />
                        <path d={alt.rightPath} fill="none" stroke="#d97706" strokeWidth="1.8" />
                        <circle cx={hLabelX} cy={alt.my} r="10" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1.6" />
                        <text x={hLabelX} y={alt.my + 1} fill="#b45309" fontSize="12" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif italic">
                          h
                        </text>
                      </g>
                    );
                  })()}
                </svg>
              )}
            </div>

            {/* 底部互動列：P0 鎖定夾角按鈕；P2 填完公式後浮出深色琥珀金 4 選 1 心算列 */}
            {isDragPhase && (
              <div className="bg-slate-900 border-t-2 border-slate-800 px-3 py-2.5 shrink-0">
                <button
                  type="button"
                  disabled={isSolved}
                  onClick={(e) => { e.stopPropagation(); handleConfirmP0(); }}
                  className={`w-full h-[46px] rounded-xl font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                    isSolved
                      ? 'bg-emerald-400 border-b-[3px] border-emerald-700 text-emerald-950'
                      : 'bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 hover:brightness-105'
                  }`}
                >
                  <span>{isSolved ? '✅ 夾角鎖定成功！輕點畫面繼續' : `🔒 鎖定夾角 ${armDeg}°`}</span>
                </button>
              </div>
            )}

            {qPhase === 1 && (
              <div className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2.5 shrink-0">
                <div className={`h-[46px] flex items-center justify-center text-xs sm:text-sm font-bold ${isSolved ? 'text-emerald-300' : 'text-slate-300'}`}>
                  {isSolved ? '✓ 公式填入完成！輕點畫面繼續 ▸' : '👆 點選圖上「兩條夾邊與夾角」完成面積公式（順序不限）'}
                </div>
              </div>
            )}

            {qPhase === 2 && (
              <div data-coach="lv15-opts" className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2.5 shrink-0">
                {!needCalc ? (
                  <div className="h-[46px] flex items-center justify-center text-xs font-bold text-slate-400">
                    請點選圖上「兩條夾邊與夾角」完成公式（順序不限）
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
              { desc: '第一階段：拖曳圖上的金色圓球旋轉光臂，觀察垂線高 h 與面積如何隨夾角變化，再按「鎖定」！' },
              { desc: '第二、三階段：點選（或拖曳）圖上「夾住角度的兩條邊」與「夾角」填入頂部面積公式 Δ = ½·a·b·sin C（順序不限）！' },
              { desc: '第三階段填完公式後，從底部心算選出最終面積！' }
            ] : isDragPhase ? [
              {
                targets: [
                  { id: 'lv15-p0-knob', shape: 'circle', pad: 14 },
                  { id: 'lv15-board', shape: 'rect', pad: 6 }
                ],
                target: 'lv15-p0-knob',
                arcPivot: 'lv15-p0-pivot',
                arcDeg: -45,
                placement: 'bottom',
                desc: '按住金色圓球沿圓弧拖曳旋轉光臂，即時觀察高 h 與面積變化，調好後按按鈕鎖定！'
              }
            ] : needCalc ? [
              { target: 'lv15-opts', shape: 'pill', pad: 6, tap: false, placement: 'top', desc: '公式已列好！心算約分後，點選正確的面積答案！' }
            ] : [
              {
                targets: [
                  { id: 'lv15-board', shape: 'rect', pad: 6 },
                  { id: 'lv15-prompt', shape: 'rect', pad: 6 }
                ],
                tap: false,
                placement: 'bottom',
                desc: '小心干擾邊角！點選（順序不限）圖上「夾住角度的兩條邊」與「夾角」填入公式！'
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
          accentClass="text-emerald-600" onCompleteLevel={onCompleteLevel} onRestart={startGame} onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level15 };
