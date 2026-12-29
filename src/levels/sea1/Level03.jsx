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
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { createSidePair, generateLevel3Question } from './Level03Questions.js';

// ==================== 第 3 關組件：未知邊獵人（比例狙擊｜餘命進度制） ====================
const Level03 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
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
  const [solvedVal, setSolvedVal] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [wrongBtnKey, setWrongBtnKey] = useState(null);
  const [wrongHintActive, setWrongHintActive] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const unknownCircleRef = useRef(null);
  const sidePairRef = useRef(null);
  const prevKeyRef = useRef('');
  const questionMissedRef = useRef(false);
  const confirmTimerRef = useRef(null);
  const pendingNextRef = useRef(null);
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
  useEffect(() => () => clearTimeout(confirmTimerRef.current), []);


  const nextQuestion = (curProg) => {
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    const q = generateLevel3Question(phase, prevKeyRef.current, curProg, sidePairRef.current);
    prevKeyRef.current = q.questionKey;
    questionMissedRef.current = false;
    setQuestion(q);
    setSolvedVal(null);
    setWrongBtnKey(null);
    setWrongHintActive(false);
    setConceptTip(null);
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || solvedVal));

  const startGame = () => {
    clearTimeout(confirmTimerRef.current);
    pendingNextRef.current = null;
    prevKeyRef.current = '';
    sidePairRef.current = createSidePair();
    questionMissedRef.current = false;
    setFeedbackAnim('');
    setSolvedVal(null);
    setWrongBtnKey(null); setWrongHintActive(false); setConceptTip(null);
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
      desc: '依題目中的三角比與已知邊，推算紅色 ? 邊長',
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
  ]), []);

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
        node: progress === 5 ? <span>{question.work}，所以{question.targetName}為 {opt}。</span> : (
          <span className="inline-flex items-center gap-1.5 font-serif font-black">
            <span>{question.targetFunc}({question.angleName}) =</span>
            <FracText value={`${question.clueNum}/${question.clueDen}`} size="sm" barClass="bg-emerald-900" />
            <span>➔ ? = {opt}</span>
          </span>
        ),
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
              結合圖上的已知邊長與三角比線索，從容推算並選出紅色 <span className="text-rose-600 font-black">?</span> 未知邊長！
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
            <StagePhaseStrip phase={progress >= starsThreshold[1] ? 2 : progress >= starsThreshold[0] ? 1 : 0} labels={['3-4-5 比例狙擊 • 固定底角', '多組畢氏對 • 雙角比例切換', progress === 5 ? '同圖換邊 • 用畢氏定理補第三邊' : '全向旋轉 • 綜合未知邊狙擊']} />
            <div data-coach="lv3-clue" className="bg-gradient-to-r from-indigo-600 to-blue-700 py-2 px-3.5 flex items-center justify-between gap-2 text-white border-b-2 border-indigo-800 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black bg-white/15 px-2 py-0.5 rounded-lg">線索</span>
                <span className="inline-flex items-center gap-1.5 text-lg sm:text-xl font-serif font-black tracking-wide">
                  <span>{question.targetFunc}({question.angleName}) =</span>
                  <FracText value={`${question.clueNum}/${question.clueDen}`} size="sm" />
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-black text-amber-200 tracking-wide">求 ? 邊</span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <SuccessBadge show={Boolean(solvedVal)} />
                </span>
              </div>
            </div>

            <div data-board="main" onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-white flex items-center justify-center overflow-hidden">
              <HintBanner tip={conceptTip} />
              <svg viewBox="0 0 500 500" className="w-full h-full object-contain drop-shadow-md">
                <TriangleBlueprintBg id="triGridLv3" />
                <polygon points={`${question.pts.P1.x},${question.pts.P1.y} ${question.pts.P2.x},${question.pts.P2.y} ${question.pts.P3.x},${question.pts.P3.y}`} fill="#f8fafc" stroke="none" />
                <polygon points={question.rightAngleSquare} fill="#f1f5f9" stroke="#94a3b8" strokeWidth="2.5" />
                <TriangleAngleArc d={question.arcPath} />

                {question.edges.map((edge, idx) => {
                  const isTarget = edge.role === 'target';
                  const isKnown = edge.role === 'known';
                  const strokeCol = isTarget
                    ? (solvedVal ? '#10b981' : '#e11d48')
                    : isKnown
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
                        strokeWidth={isTarget ? (solvedVal ? '14' : '12') : isKnown ? '12' : '10'}
                        strokeLinecap="round"
                        strokeDasharray={isTarget && !solvedVal ? '9 7' : 'none'}
                      />
                      {(isTarget || isKnown) && (() => {
                        const isTargetActive = isTarget && !solvedVal;
                        const cFill = isTargetActive ? '#fef3c7' : circleFill;
                        const cStroke = isTargetActive ? '#d97706' : strokeCol;
                        const cText = isTargetActive ? '#b45309' : textCol;
                        return (
                        <g
                          ref={isTarget ? unknownCircleRef : undefined}
                          data-coach={isTarget ? 'lv3-unknown' : undefined}
                          className={isTargetActive ? 'animate-light-breath' : ''}
                        >
                          <circle
                            cx={edge.midPt.x}
                            cy={edge.midPt.y}
                            r="23"
                            fill={cFill}
                            stroke={cStroke}
                            strokeWidth="3.5"
                            strokeDasharray={isTargetActive ? '5 4' : 'none'}
                          />
                          <text x={edge.midPt.x} y={edge.midPt.y + 1} fill={cText} fontSize="21" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif pointer-events-none">
                            {isTarget ? (solvedVal || '?') : edge.val}
                          </text>
                          {(solvedVal || wrongHintActive) && (() => {
                            const roleMap = { hyp: '斜邊', opp: '對邊', adj: '鄰邊' };
                            const pillY = Math.min(474, edge.midPt.y + 32);
                            return (
                              <g transform={`translate(${edge.midPt.x}, ${pillY})`} className="pointer-events-none">
                                <rect x="-26" y="-11" width="52" height="22" rx="11" fill={isTarget ? (solvedVal ? '#059669' : '#e11d48') : '#1e3a8a'} stroke="#ffffff" strokeWidth="2" />
                                <text x="0" y="1" fill="#ffffff" fontSize="12" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{roleMap[edge.id]}</text>
                              </g>
                            );
                          })()}
                        </g>
                        );
                      })()}
                    </g>
                  );
                })}

                {question.labels.map((lbl, idx) => (
                  <text key={idx} x={lbl.x} y={lbl.y} fill={lbl.color} fontSize="30" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif drop-shadow pointer-events-none">
                    {lbl.text}
                  </text>
                ))}
              </svg>
            </div>

            <div data-coach="lv3-btn" className="bg-slate-900 border-t-2 border-slate-800 p-2 h-[74px] shrink-0">
              <div className="h-full grid grid-cols-4 gap-2">
                {question.sideOptions.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => { audio.init(); handleSelectOption(opt); }}
                    className={`h-full bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-black text-xl rounded-xl shadow active:scale-95 transition-all flex items-center justify-center font-serif tracking-wider select-none cursor-pointer hover:brightness-105 ${solvedVal === opt ? 'ring-4 ring-emerald-300' : ''} ${wrongBtnKey === opt ? 'btn-wrong-flash' : ''}`}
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
          levelId={3} practiceSec={practiceSec}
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
