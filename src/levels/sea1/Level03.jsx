import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { FracText } from '../../components/MathText.jsx';
import { TriangleAngleArc, TriangleBlueprintBg } from '../../components/Triangle.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { buildLevel3Deck, level3Thresholds as starsThreshold } from './Level03Questions.js';

const taskNames = [
  '辨認邊長', '等比例放大', '反推邊長',
  '直接求邊', '補求第三邊', '從第三邊反推',
  '旋轉比例', '兩邊差', '兩邊和'
];

const Level03 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [solvedVal, setSolvedVal] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [wrongBtnKey, setWrongBtnKey] = useState(null);
  const [wrongHintActive, setWrongHintActive] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const deck = useRef([]);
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

  const nextQuestion = (curProg) => {
    questionMissedRef.current = false;
    setQuestion(deck.current[curProg]);
    setSolvedVal(null);
    setWrongBtnKey(null);
    setWrongHintActive(false);
    setConceptTip(null);
  };

  const startGame = () => {
    pendingNextRef.current = null;
    deck.current = buildLevel3Deck();
    setFeedbackAnim('');
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => {
    startGame();
  }, []);

  const lv3CoachSteps = useMemo(() => ([
    {
      tap: false,
      desc: question?.condition
        ? '看清楚問號在哪一邊。用兩邊的和或差，算出三角形放大了幾倍。'
        : '先找標出的銳角，再用三角比和已知邊長，求紅色虛線的長度。',
      targets: [
        { target: 'lv3-clue', anchorX: 0.5, anchorY: 0.5, pad: 8, shape: 'ellipse' },
        { target: 'lv3-unknown', anchorX: 0.5, anchorY: 0.5, minW: 78, minH: 78, shape: 'circle' }
      ]
    },
    {
      target: 'lv3-btn',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 8,
      shape: 'rect',
      tap: false,
      desc: '點選下方的邊長數值，填入紅色「?」。'
    }
  ]), [question?.condition]);

  const handleSelectOption = (opt) => {
    if (gameState !== 'playing' || !question || solvedVal || wrongBtnKey || (!isRelaxMode && lives <= 0)) return;
    if (opt === question.correctSideVal) {
      justSolvedAtRef.current = Date.now();
      audio.sfxBonus();
      if (showGuide) dismissGuide();
      setSolvedVal(opt);
      setWrongHintActive(false);
      setFeedbackAnim('animate-correct');
      const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: null });
      setConceptTip({
        node: question.work.split('，').map((part, i, parts) => (
          <span key={i} className="inline-block">{part}{i < parts.length - 1 && '，'}</span>
        )),
        tone: 'success',
        canSkip: true,
        skipLabel: completed ? '輕點查看結算 ▸' : '輕點繼續 ▸',
        id: Date.now()
      });
      pendingNextRef.current = () => {
        pendingNextRef.current = null;
        setFeedbackAnim('');
        if (completed) {
          finishNow();
        } else {
          nextQuestion(nextProgress);
        }
      };
    } else {
      audio.sfxError();
      questionMissedRef.current = true;
      const { gameOver } = recordWrong({ delayEndMs: 480 });
      setWrongBtnKey(opt);
      setWrongHintActive(true);
      setConceptTip({ text: wrongHintActive ? question.work : question.conceptTip, id: Date.now() });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        setTimeout(() => { setFeedbackAnim(''); setWrongBtnKey(null); }, 350);
      }
    }
  };

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">

      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-2.5 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-indigo-100 border-4 border-indigo-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">🔍</div>
            <h2 className="text-2xl font-black text-indigo-950 tracking-wide">未知邊獵人</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              利用三角比和邊長線索，選出紅色 <span className="text-rose-600 font-black">?</span> 未知邊長！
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

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-indigo-950 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${solvedVal ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={question.phase} labels={['基礎比例', '未知邊探索', '比例解碼'].map(
              name => name + ' • ' + taskNames[question.step]
            )} />
            <div data-coach="lv3-clue" className="bg-gradient-to-r from-indigo-600 to-blue-700 py-2 px-3.5 text-white border-b-2 border-indigo-800 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black bg-white/15 px-2 py-0.5 rounded-lg">線索</span>
                  <span className="inline-flex items-center gap-1.5 text-lg sm:text-xl font-serif font-black tracking-wide">
                    <span>{question.targetFunc}({question.angleName}) =</span>
                    <FracText value={`${question.clueNum}/${question.clueDen}`} />
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm sm:text-base font-black text-amber-200 tracking-wide">求 ? 邊</span>
                  <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                    <SuccessBadge show={Boolean(solvedVal)} />
                  </span>
                </div>
              </div>
              {question.condition && (
                <div data-side-condition className="mt-1 rounded-lg bg-indigo-950/35 text-center font-bold text-amber-100 text-base tracking-wide">
                  {question.condition}
                </div>
              )}
            </div>

            <div data-board="main" onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-white flex items-center justify-center overflow-hidden">
              <svg viewBox="0 0 500 500" className="w-full h-full object-contain drop-shadow-md">
                <TriangleBlueprintBg id="triGridLv3" />
                <polygon points={`${question.pts.P1.x},${question.pts.P1.y} ${question.pts.P2.x},${question.pts.P2.y} ${question.pts.P3.x},${question.pts.P3.y}`} fill="#f8fafc" stroke="none" />
                <polygon points={question.rightAngleSquare} fill="#f1f5f9" stroke="#94a3b8" strokeWidth="2.5" />
                <TriangleAngleArc d={question.arcPath} />

                {question.edges.map((edge, idx) => {
                  const isTarget = edge.role === 'target';
                  const isGiven = edge.role === 'known';
                  const isRelated = edge.role === 'related';
                  const showValue = isTarget || isGiven || (isRelated && solvedVal);
                  const strokeCol = isTarget
                    ? (solvedVal ? '#10b981' : '#e11d48')
                    : isGiven || isRelated
                    ? '#1e3a8a'
                    : '#64748b';
                  const circleFill = isTarget ? (solvedVal ? '#ecfdf5' : '#fff1f2') : '#eff6ff';
                  const textCol = isTarget ? (solvedVal ? '#047857' : '#be123c') : '#1e3a8a';
                  return (
                    <g key={idx}>
                      <line
                        x1={edge.p1.x} y1={edge.p1.y} x2={edge.p2.x} y2={edge.p2.y}
                        className={isTarget && !solvedVal ? "unknown-edge" : undefined}
                        stroke={strokeCol}
                        strokeWidth={isTarget ? (solvedVal ? '14' : '12') : (isGiven || isRelated) ? '12' : '10'}
                        strokeLinecap="round"
                        strokeDasharray={isTarget && !solvedVal ? '9 7' : 'none'}
                      />
                      {showValue && (
                        <g data-coach={isTarget ? 'lv3-unknown' : undefined}
                          className={isTarget && !solvedVal ? 'animate-light-breath' : ''}>
                          <circle
                            cx={edge.midPt.x} cy={edge.midPt.y} r="23"
                            fill={isTarget && !solvedVal ? '#fef3c7' : circleFill}
                            stroke={isTarget && !solvedVal ? '#d97706' : strokeCol}
                            strokeWidth="3.5" strokeDasharray={isTarget && !solvedVal ? '5 4' : 'none'}
                          />
                          <text x={edge.midPt.x} y={edge.midPt.y + 1} fill={isTarget && !solvedVal ? '#b45309' : textCol}
                            fontSize="23" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif pointer-events-none">
                            {isTarget ? (solvedVal || '?') : edge.val}
                          </text>
                        </g>
                      )}
                      {edge.role !== 'blank' && (solvedVal || wrongHintActive) && (
                        <g transform={`translate(${edge.pill.x}, ${edge.pill.y})`} className="pointer-events-none">
                          <rect x="-26" y="-12" width="52" height="24" rx="12" fill={strokeCol} />
                          <text y="1" fill="#ffffff" fontSize="16" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{edge.name}</text>
                        </g>
                      )}
                    </g>
                  );
                })}

                <text x={question.angleLabel.x} y={question.angleLabel.y} fill="#92400e" fontSize="30" fontWeight="900"
                  textAnchor="middle" dominantBaseline="central" className="font-serif pointer-events-none">
                  {question.angleName}
                </text>
              </svg>
            </div>

            <div className="lv3-feedback" onClick={handleConfirmSkip}>
              <HintBanner tip={conceptTip} />
            </div>
            <div data-coach="lv3-btn" className="bg-slate-900 border-t-2 border-slate-800 p-2 h-[74px] shrink-0">
              <div className="h-full grid grid-cols-4 gap-2">
                {question.sideOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => { audio.init(); handleSelectOption(opt); }}
                    className={`h-full bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-black text-xl rounded-xl shadow active:scale-95 transition-transform flex items-center justify-center font-serif tracking-wider select-none cursor-pointer hover:brightness-105 ${solvedVal === opt ? 'ring-4 ring-emerald-300' : ''} ${wrongBtnKey === opt ? 'btn-wrong-flash' : ''}`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !solvedVal)}
            mode={guideMode || 'spotlight'}
            steps={lv3CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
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
          accentClass="text-indigo-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level03 };
