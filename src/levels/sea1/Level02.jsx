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
import { generateLevel2Question } from './Level02Questions.js';

// ==================== 第 2 關組件：比值之密碼（餘命進度制） ====================
const Level02 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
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
  const [solvedFunc, setSolvedFunc] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [wrongBtnKey, setWrongBtnKey] = useState(null);
  const [wrongHintActive, setWrongHintActive] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const funcSlotRef = useRef(null);
  const prevKeyRef = useRef('');
  const usedKeysRef = useRef(new Set());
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
    const q = generateLevel2Question(phase, prevKeyRef.current, usedKeysRef.current);
    prevKeyRef.current = q.questionKey;
    usedKeysRef.current.add(q.questionKey);
    questionMissedRef.current = false;
    setQuestion(q);
    setSolvedFunc(null);
    setWrongBtnKey(null);
    setWrongHintActive(false);
    setConceptTip(null);
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || solvedFunc));

  const startGame = () => {
    clearTimeout(confirmTimerRef.current);
    pendingNextRef.current = null;
    prevKeyRef.current = '';
    usedKeysRef.current = new Set();
    questionMissedRef.current = false;
    setFeedbackAnim('');
    setSolvedFunc(null);
    setWrongBtnKey(null); setWrongHintActive(false); setConceptTip(null);
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => {
    startGame();
  }, []);

  const lv2CoachSteps = useMemo(() => ([
    {
      tap: false,
      desc: '比對題目中的比值線索與三角形各邊長',
      targets: [
        { target: 'lv2-clue', anchorX: 0.5, anchorY: 0.5, pad: 8, shape: 'ellipse' },
        { target: 'lv2-tri', anchorX: 0.5, anchorY: 0.5, pad: 38, minW: 240, minH: 210, shape: 'ellipse' }
      ]
    },
    {
      target: 'lv2-btn',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 8,
      shape: 'rect',
      tap: false,
      desc: '依分子與分母對應邊的關係，點選 sin、cos 或 tan 填入！'
    }
  ]), []);

  const handleSelectFunc = (funcId) => {
    if (gameState !== 'playing' || !question || solvedFunc || wrongBtnKey || (!isRelaxMode && lives <= 0)) return;
    if (funcId === question.targetFunc) {
      audio.sfxMatch();
      if (showGuide) dismissGuide();
      setSolvedFunc(funcId);
      setWrongHintActive(false);
      setConceptTip(null);
      setFeedbackAnim('animate-correct');
      const confirmDur = 900;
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
      audio.sfxError();
      questionMissedRef.current = true;
      const { gameOver } = recordWrong({ delayEndMs: 460 });
      setWrongBtnKey(funcId);
      setWrongHintActive(true);
      setConceptTip({ text: question.conceptTip, id: Date.now() });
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
            <div className="w-20 h-20 mx-auto rounded-3xl bg-teal-100 border-4 border-teal-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">🧩</div>
            <h2 className="text-2xl font-black text-indigo-950 tracking-wide">比值之密碼</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              觀察神殿給出的比值密碼，從容破譯它是 <span className="text-blue-600 font-black">sin</span>、<span className="text-emerald-600 font-black">cos</span> 還是 <span className="text-purple-600 font-black">tan</span>！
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

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-indigo-950 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${solvedFunc ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={progress >= starsThreshold[1] ? 2 : progress >= starsThreshold[0] ? 1 : 0} labels={['基礎畢氏對 • 固定底角逆推', '進階畢氏對 • 頂角底角切換', '全角度旋轉 • 自由逆向破譯']} />
            <div data-coach="lv2-clue" className="bg-slate-800 py-2 px-3 flex items-center justify-center gap-2.5 text-white border-b-2 border-slate-700 shrink-0">
              <div className="flex items-center gap-1.5 font-serif font-black text-lg">
                <span
                  ref={funcSlotRef}
                  className={`min-w-[60px] h-[30px] px-2.5 rounded-full border-2 inline-flex items-center justify-center transition-all ${
                    solvedFunc
                      ? 'bg-emerald-500 border-emerald-300 text-white shadow-sm'
                      : 'border-amber-300 bg-amber-400/30 text-amber-100 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.6)]'
                  }`}
                >
                  {solvedFunc || <span className="text-xs font-sans font-black text-amber-100/85">三角比</span>}
                </span>
                <span className="text-xl text-amber-200">{question.angleName}</span>
              </div>
              <span className="text-lg font-serif font-black text-slate-300">=</span>
              <div className="flex flex-col items-center">
                <div className="min-w-[64px] px-2.5 h-6 rounded-lg bg-emerald-500/20 border border-emerald-400/60 flex items-center justify-center font-serif font-black text-sm text-emerald-200">
                  {question.numText}
                </div>
                <div className="w-16 h-0.5 bg-slate-400 my-1"></div>
                <div className="min-w-[64px] px-2.5 h-6 rounded-lg bg-cyan-500/20 border border-cyan-400/60 flex items-center justify-center font-serif font-black text-sm text-cyan-200">
                  {question.denText}
                </div>
              </div>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <SuccessBadge show={Boolean(solvedFunc)} />
              </span>
            </div>

            <div data-board="main" onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-white flex items-center justify-center overflow-hidden">
              <HintBanner tip={conceptTip} />
              <svg viewBox="0 0 500 500" className="w-full h-full object-contain drop-shadow-md">
                <TriangleBlueprintBg id="triGridLv2" />
                <polygon data-coach="lv2-tri" points={`${question.pts.P1.x},${question.pts.P1.y} ${question.pts.P2.x},${question.pts.P2.y} ${question.pts.P3.x},${question.pts.P3.y}`} fill="#f0fdfa" stroke="none" />
                <polygon points={question.rightAngleSquare} fill="#f1f5f9" stroke="#94a3b8" strokeWidth="2.5" />
                {question.showArc && (
                  <g data-coach="lv1-angle">
                    <TriangleAngleArc d={question.arcPath} />
                  </g>
                )}
                {question.edges.map((edge, idx) => {
                  const isNum = (solvedFunc || wrongHintActive) && edge.id === question.numEdgeId;
                  const isDen = (solvedFunc || wrongHintActive) && edge.id === question.denEdgeId;
                  const showRole = Boolean(solvedFunc) && (isNum || isDen);
                  const roleMap = { hyp: '斜邊', opp: '對邊', adj: '鄰邊' };
                  const strokeColor = isNum ? '#10b981' : isDen ? '#06b6d4' : '#334155';
                  const pillY = Math.min(474, edge.midPt.y + 30);
                  return (
                    <g key={idx} data-role-edge={isNum ? "numerator" : isDen ? "denominator" : undefined}>
                      {(isNum || isDen) && (
                        <line x1={edge.p1.x} y1={edge.p1.y} x2={edge.p2.x} y2={edge.p2.y} stroke={isNum ? '#6ee7b7' : '#67e8f9'} strokeWidth="24" strokeLinecap="round" opacity="0.85" />
                      )}
                      <line x1={edge.p1.x} y1={edge.p1.y} x2={edge.p2.x} y2={edge.p2.y} stroke={strokeColor} strokeWidth={isNum || isDen ? '14' : '11'} strokeLinecap="round" />
                      <circle cx={edge.midPt.x} cy={edge.midPt.y} r="21" fill="#ffffff" stroke={strokeColor} strokeWidth="3" />
                      <text x={edge.midPt.x} y={edge.midPt.y + 1} fill={strokeColor} fontSize="20" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif pointer-events-none">{edge.displayText}</text>
                      {showRole && (
                        <g transform={`translate(${edge.midPt.x}, ${pillY})`} className="pointer-events-none">
                          <rect x="-26" y="-11" width="52" height="22" rx="11" fill={isNum ? '#059669' : '#0891b2'} stroke="#ffffff" strokeWidth="2" />
                          <text x="0" y="1" fill="#ffffff" fontSize="12" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{roleMap[edge.id]}</text>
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

            <div data-coach="lv2-btn" className="bg-slate-900 border-t-2 border-slate-800 p-2 grid grid-cols-3 gap-2 shrink-0">
              {['sin', 'cos', 'tan'].map((fnId) => (
                <button
                  key={fnId}
                  type="button"
                  onClick={() => { audio.init(); handleSelectFunc(fnId); }}
                  className={`py-3 bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-serif font-black text-xl rounded-xl shadow active:scale-95 transition-all flex items-center justify-center select-none cursor-pointer hover:brightness-105 ${solvedFunc === fnId ? 'ring-4 ring-emerald-300' : ''} ${wrongBtnKey === fnId ? 'btn-wrong-flash' : ''}`}
                >
                  {fnId}
                </button>
              ))}
            </div>
          </div>
          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !solvedFunc)}
        mode={guideMode || 'spotlight'}
            steps={lv2CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={2} practiceSec={practiceSec}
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
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level02 };
