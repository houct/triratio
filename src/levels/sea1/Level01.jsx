import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { TriangleAngleArc, TriangleBlueprintBg, TriangleJointDots } from '../../components/Triangle.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { generateQuestion } from './Level01Questions.js';

// ==================== 第 1 關組件：直角三角神之眼（餘命進度制） ====================
const Level01 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [3, 6, 9];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [correctEdgeId, setCorrectEdgeId] = useState(null);
  const [wrongBtnKey, setWrongBtnKey] = useState(null);
  const [wrongHintType, setWrongHintType] = useState(null);
  const [wrongHintFading, setWrongHintFading] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const openingRef = useRef([]);
  const prevTypeRef = useRef('');
  const questionMissedRef = useRef(false);
  const confirmTimerRef = useRef(null);
  const wrongHintTimersRef = useRef([]);
  const pendingNextRef = useRef(null);
  const clearWrongHintTimers = () => {
    wrongHintTimersRef.current.forEach(t => clearTimeout(t));
    wrongHintTimersRef.current = [];
  };
  const justSolvedAtRef = useRef(0);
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
    clearWrongHintTimers();
  }, []);


  const nextQuestion = (curProg) => {
    clearWrongHintTimers();
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    const q = generateQuestion(phase, prevTypeRef.current, openingRef.current);
    prevTypeRef.current = q.targetType;
    questionMissedRef.current = false;
    setQuestion(q);
    setCorrectEdgeId(null);
    setWrongBtnKey(null);
    setWrongHintType(null);
    setWrongHintFading(false);
    setConceptTip(null);
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || correctEdgeId));

  const startGame = () => {
    clearTimeout(confirmTimerRef.current);
    clearWrongHintTimers();
    pendingNextRef.current = null;
    prevTypeRef.current = '';
    openingRef.current = [];
    questionMissedRef.current = false;
    setFeedbackAnim('');
    setCorrectEdgeId(null); setWrongBtnKey(null); setWrongHintType(null); setWrongHintFading(false); setConceptTip(null);
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => {
    startGame();
  }, []);

  const handleSelectColor = (colorId) => {
    if (gameState !== 'playing' || !question || correctEdgeId || (!isRelaxMode && lives <= 0)) return;
    if (colorId === question.correctEdgeColorId) {
      clearWrongHintTimers();
      audio.sfxMatch();
      if (showGuide) dismissGuide();
      setCorrectEdgeId(colorId);
      setWrongBtnKey(null);
      setWrongHintType(null);
      setWrongHintFading(false);
      setConceptTip(null);
      setFeedbackAnim('animate-correct');
      const confirmDur = 750;
      const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: confirmDur });
      if (!completed) {
        const advanceFn = () => {
          pendingNextRef.current = null;
          setFeedbackAnim('');
          nextQuestion(nextProgress);
        };
        pendingNextRef.current = advanceFn;
        confirmTimerRef.current = setTimeout(advanceFn, confirmDur);
      } else {
        setTimeout(() => setFeedbackAnim(''), confirmDur);
      }
    } else {
      clearWrongHintTimers();
      audio.sfxError();
      questionMissedRef.current = true;
      const { gameOver } = recordWrong({ delayEndMs: 520 });
      setWrongBtnKey(colorId);
      setWrongHintType(question.targetType);
      setWrongHintFading(false);
      setConceptTip({ text: question.conceptTip, id: Date.now() });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        wrongHintTimersRef.current = [
          setTimeout(() => { setFeedbackAnim(''); setWrongBtnKey(null); }, 450),
          setTimeout(() => setWrongHintFading(true), 1800),
          setTimeout(() => { setWrongHintType(null); setWrongHintFading(false); }, 2250)
        ];
      }
    }
  };

  const lv1CoachSteps = useMemo(() => ([
    {
      tap: false,
      desc: '看題目要求，並對照圖中的目標角',
      targets: [
        { target: 'lv1-prompt', anchorX: 0.5, anchorY: 0.5, pad: 8, shape: 'ellipse' },
        { target: question?.showArc ? 'lv1-angle' : 'lv1-vertex', anchorX: 0.5, anchorY: 0.5, minW: 76, minH: 76, shape: 'circle' }
      ]
    },
    {
      target: 'lv1-canvas-edge',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 36,
      minW: 220,
      minH: 190,
      shape: 'ellipse',
      tap: false,
      desc: '直接點擊三角形上對應的邊線作答！'
    },
    {
      target: 'hud-stars',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 6,
      shape: 'pill',
      tap: false,
      desc: '答對亮格，集滿三顆星即可通關'
    }
  ]), [question?.showArc]);

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">

      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-3 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-100 border-4 border-emerald-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">👁️</div>
            <h2 className="text-2xl font-black text-indigo-950 tracking-wide">三邊神之眼</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              觀察基準角，辨識並點選直角三角形的<span className="text-blue-600 font-black">斜邊</span>、<span className="text-red-600 font-black">對邊</span>或<span className="text-emerald-600 font-black">鄰邊</span>！
            </p>
          </div>
          <CompactStarPills starsThreshold={starsThreshold} livesMode maxLives={maxLives} />
          <div className="w-full space-y-2">
            <button onClick={startGame} className="w-full py-4 btn-3d-green text-white font-black text-lg rounded-2xl shadow-xl tracking-wider active:scale-95">{isRelaxMode ? '🌱 開始休閒練習！' : '🚀 開始試煉！'}</button>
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

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-indigo-950 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${correctEdgeId ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={progress >= starsThreshold[1] ? 2 : progress >= starsThreshold[0] ? 1 : 0} labels={['底角定位 • 辨識三邊', '雙角切換 • 對邊鄰邊互換', '全向旋轉 • 視覺脫離慣性']} />
            <div data-coach="lv1-prompt" className="bg-gradient-to-r from-emerald-500 to-green-600 py-2.5 px-3 flex items-center justify-center gap-2 text-white text-center shrink-0 border-b-2 border-emerald-700">
              <span className="text-base sm:text-lg font-black tracking-wide drop-shadow">{question.questionText}</span>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <SuccessBadge show={Boolean(correctEdgeId)} />
              </span>
            </div>

            <div data-board="main" onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-white flex items-center justify-center overflow-hidden">
              <HintBanner tip={conceptTip} />
              <svg viewBox="23 23 454 454" className="w-full h-full object-contain drop-shadow-md">
                <TriangleBlueprintBg id="triGridLv1" />
                <polygon data-coach="lv1-canvas-edge" points={`${question.pts.P1.x},${question.pts.P1.y} ${question.pts.P2.x},${question.pts.P2.y} ${question.pts.P3.x},${question.pts.P3.y}`} fill="#f0fdf4" stroke="none" />
                <polygon points={question.rightAngleSquare} fill={wrongHintType === 'hyp' ? '#fef3c7' : '#f1f5f9'} stroke={wrongHintType === 'hyp' ? '#f59e0b' : '#94a3b8'} strokeWidth={wrongHintType === 'hyp' ? '4' : '2.5'} />
                {question.showArc && (
                  <g data-coach="lv1-angle">
                    <TriangleAngleArc d={question.arcPath} />
                  </g>
                )}
                {(wrongHintType === 'opp' || wrongHintType === 'hyp' || wrongHintType === 'adj') && (() => {
                  const adjEdge = question.edges.find(e => e.id === 'adj');
                  const oppEdge = question.edges.find(e => e.id === 'opp');
                  const hypEdge = question.edges.find(e => e.id === 'hyp');
                  if (!adjEdge || !oppEdge || !hypEdge) return null;
                  const hintOpacity = wrongHintFading ? 0 : 0.9;
                  if (wrongHintType === 'opp' || wrongHintType === 'hyp') {
                    const fromPt = wrongHintType === 'opp' ? adjEdge.p1 : adjEdge.p2;
                    const toEdge = wrongHintType === 'opp' ? oppEdge : hypEdge;
                    const mx = (toEdge.p1.x + toEdge.p2.x) / 2;
                    const my = (toEdge.p1.y + toEdge.p2.y) / 2;
                    return (
                      <g className="pointer-events-none transition-opacity duration-500" opacity={hintOpacity}>
                        <defs>
                          <marker id="lv1Arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#f59e0b" />
                          </marker>
                        </defs>
                        <line x1={fromPt.x} y1={fromPt.y} x2={mx} y2={my} stroke="#f59e0b" strokeWidth="3.5" strokeDasharray="8 6" strokeLinecap="round" markerEnd="url(#lv1Arrow)">
                          <animate attributeName="stroke-dashoffset" from="28" to="0" dur="1.1s" repeatCount="indefinite" />
                        </line>
                      </g>
                    );
                  }
                  const p1 = adjEdge.p1;
                  const p2 = adjEdge.p2;
                  const other = oppEdge.p1;
                  const mx = (p1.x + p2.x) / 2;
                  const my = (p1.y + p2.y) / 2;
                  const dx = p2.x - p1.x;
                  const dy = p2.y - p1.y;
                  const len = Math.hypot(dx, dy) || 1;
                  let nx = -dy / len;
                  let ny = dx / len;
                  if (nx * (other.x - mx) + ny * (other.y - my) < 0) {
                    nx = -nx;
                    ny = -ny;
                  }
                  const cx = mx + nx * 32;
                  const cy = my + ny * 32;
                  return (
                    <g className="pointer-events-none transition-opacity duration-500" opacity={hintOpacity}>
                      <path d={`M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`} fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeDasharray="8 6" strokeLinecap="round">
                        <animate attributeName="stroke-dashoffset" from="28" to="0" dur="1.1s" repeatCount="indefinite" />
                      </path>
                      <circle cx={p1.x} cy={p1.y} r="6" fill="#f59e0b" />
                      <circle cx={p2.x} cy={p2.y} r="6" fill="#f59e0b" />
                    </g>
                  );
                })()}
                {question.edges.map((edge, idx) => {
                  const isHit = correctEdgeId === edge.colorId;
                  const isWrongEdge = wrongBtnKey === edge.colorId;
                  const midX = (edge.p1.x + edge.p2.x) / 2;
                  const midY = (edge.p1.y + edge.p2.y) / 2;
                  const edgeLabelMap = { hyp: '斜邊', opp: '對邊', adj: '鄰邊' };
                  return (
                    <g key={idx} className="cursor-pointer group" opacity={correctEdgeId && !isHit ? 0.28 : 1} onClick={(e) => { e.stopPropagation(); if (correctEdgeId) { handleConfirmSkip(); } else { handleSelectColor(edge.colorId); } }}>
                      {isHit && <line x1={edge.p1.x} y1={edge.p1.y} x2={edge.p2.x} y2={edge.p2.y} stroke="#34d399" strokeWidth="26" strokeLinecap="round" opacity="0.7" />}
                      {isWrongEdge && <line className="wrong-edge" x1={edge.p1.x} y1={edge.p1.y} x2={edge.p2.x} y2={edge.p2.y} stroke="#fca5a5" strokeWidth="24" strokeLinecap="round" opacity="0.85" />}
                      <line x1={edge.p1.x} y1={edge.p1.y} x2={edge.p2.x} y2={edge.p2.y} stroke={isWrongEdge ? '#dc2626' : edge.color.bg} strokeWidth="14" strokeLinecap="round" className="transition-opacity group-hover:opacity-80" />
                      <line x1={edge.p1.x} y1={edge.p1.y} x2={edge.p2.x} y2={edge.p2.y} stroke="transparent" strokeWidth="48" strokeLinecap="round" />
                      {isHit && (
                        <g transform={`translate(${midX}, ${midY})`} className="pointer-events-none">
                          <rect x="-32" y="-16" width="64" height="32" rx="12" fill="#065f46" stroke="#ffffff" strokeWidth="2.5" />
                          <text x="0" y="2" fill="#ffffff" fontSize="18" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{edgeLabelMap[edge.id]}</text>
                        </g>
                      )}
                    </g>
                  );
                })}
                <TriangleJointDots pts={question.pts} />
                {question.labels.map((lbl, idx) => (
                  <g key={idx} className="pointer-events-none">
                    {lbl.isTargetVertex && (
                      <circle data-coach="lv1-vertex" cx={lbl.x} cy={lbl.y - 2} r="20" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2.5" opacity="0.95" />
                    )}
                    <text x={lbl.x} y={lbl.y} fill={lbl.color} fontSize={lbl.isTargetVertex ? "32" : "30"} fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif drop-shadow">{lbl.text}</text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !correctEdgeId)}
        mode={guideMode || 'spotlight'}
            steps={lv1CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={1} practiceSec={practiceSec}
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
          accentClass="text-emerald-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level01 };
