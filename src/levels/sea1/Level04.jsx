import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { FracText } from '../../components/MathText.jsx';
import { SvgSqrtLabel } from '../../components/SvgSqrtLabel.jsx';
import { TempleDrumWheel } from '../../components/TempleDrumWheel.jsx';
import { TriangleAngleArc, TriangleBlueprintBg } from '../../components/Triangle.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { shuffle } from '../../utils/shuffle.js';
import { LV4_DEGS, LV4_FUNCS, LV4_VALS, SPECIAL_RATIO_MAP, buildGoldTriangleData, generateLevel4Question } from './Level04Questions.js';

const Level04 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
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
  const [selFunc, setSelFunc] = useState('sin');
  const [selDeg, setSelDeg] = useState(30);
  const [solvedKeys, setSolvedKeys] = useState([]);
  const [isSolved, setIsSolved] = useState(false);
  const [wrongLock, setWrongLock] = useState(false);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [conceptTip, setConceptTip] = useState(null);
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const valBagRef = useRef([]);
  const lastValRef = useRef(null);
  const stepMissedRef = useRef(false);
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
    if (valBagRef.current.length === 0) {
      const fresh = shuffle([...LV4_VALS]);
      if (fresh.length > 1 && fresh[0] === lastValRef.current) {
        [fresh[0], fresh[fresh.length - 1]] = [fresh[fresh.length - 1], fresh[0]];
      }
      valBagRef.current = fresh;
    }
    const nextVal = valBagRef.current.shift();
    lastValRef.current = nextVal;
    const q = generateLevel4Question(phase, nextVal);
    stepMissedRef.current = false;
    setQuestion(q);
    setSelFunc(q.initFunc);
    setSelDeg(q.initDeg);
    setSolvedKeys([]);
    setIsSolved(false);
    setConceptTip(null);
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || isSolved));

  const startGame = () => {
    valBagRef.current = [];
    lastValRef.current = null;
    stepMissedRef.current = false;
    setFeedbackAnim('');
    setSolvedKeys([]); setIsSolved(false); setWrongLock(false); setConceptTip(null);
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => {
    startGame();
  }, []);

  const lv4CoachSteps = useMemo(() => ([
    {
      tap: false,
      desc: '看目標等式與特殊角三角形比例',
      targets: [
        { target: 'lv4-eq', anchorX: 0.5, anchorY: 0.5, pad: 6, shape: 'ellipse' },
        { target: 'lv4-tri', anchorX: 0.5, anchorY: 0.5, pad: 38, minW: 240, minH: 210, shape: 'ellipse' }
      ]
    },
    {
      target: 'lv4-wheel',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 4,
      shape: 'rect',
      swipe: 'y',
      desc: '上下撥動可轉動的滾輪（亦可點擊上下切換）'
    },
    {
      target: 'lv4-unlock',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 6,
      shape: 'pill',
      tap: true,
      desc: '調好後點擊右側聖印開鎖！'
    }
  ]), []);

  const stepWheel = (slot, dir) => {
    if (gameState !== 'playing' || !question || isSolved || wrongLock || (!isRelaxMode && lives <= 0)) return;
    if (slot === 'func' && question.lockType === 'func') return;
    if (slot === 'deg' && question.lockType === 'deg') return;
    audio.sfxClick();
    if (slot === 'func') {
      setSelFunc(prev => LV4_FUNCS[(LV4_FUNCS.indexOf(prev) + dir + LV4_FUNCS.length) % LV4_FUNCS.length]);
    } else {
      setSelDeg(prev => LV4_DEGS[(LV4_DEGS.indexOf(prev) + dir + LV4_DEGS.length) % LV4_DEGS.length]);
    }
  };

  const handleUnlock = () => {
    if (gameState !== 'playing' || !question || isSolved || wrongLock || (!isRelaxMode && lives <= 0)) return;
    const pairKey = `${selFunc}_${selDeg}`;
    const actualVal = SPECIAL_RATIO_MAP[pairKey];

    if (actualVal === question.lockedVal) {
      if (showGuide) dismissGuide();
      justSolvedAtRef.current = Date.now();
      const wasMissed = stepMissedRef.current;
      stepMissedRef.current = false;
      setSolvedKeys([pairKey]);
      audio.sfxBonus();
      setIsSolved(true);
      setFeedbackAnim('animate-correct');
      const { completed, nextProgress } = recordCorrect({ wasMissed, delayEndMs: null });
      setConceptTip({
        node: (
          <span className="inline-flex items-center gap-1.5 font-serif font-black">
            <span>{selFunc}({selDeg}°) =</span>
            {selFunc !== 'tan' && <span>{selFunc === 'sin' ? 'cos' : 'sin'}({90 - Number(selDeg)}°) =</span>}
            <FracText value={actualVal} size="sm" barClass="bg-emerald-900" />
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
      stepMissedRef.current = true;
      const { gameOver } = recordWrong({ delayEndMs: 520 });
      setWrongLock(true);
      const rawHintMap = { '√2/2': '1/√2', '√3/3': '1/√3' };
      const rawStr = rawHintMap[actualVal];
      setConceptTip({
        node: (
          <span className="inline-flex items-center gap-1.5 font-serif font-black flex-wrap justify-center">
            <span>{selFunc}({selDeg}°) ＝</span>
            {rawStr && (
              <>
                <FracText value={rawStr} size="sm" barClass="bg-amber-950" />
                <span>＝</span>
              </>
            )}
            <FracText value={actualVal} size="sm" barClass="bg-amber-950" />
            <span>，目標鎖印為</span>
            <FracText value={question.lockedVal} size="sm" barClass="bg-amber-950" />
          </span>
        ),
        id: Date.now()
      });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        setTimeout(() => { setFeedbackAnim(''); setWrongLock(false); }, 400);
      }
    }
  };

  const triData = useMemo(() => {
    if (!question) return null;
    return buildGoldTriangleData(selDeg, selFunc, question.flip);
  }, [selDeg, selFunc, question]);

  const phase = question?.phase ?? 0;
  const showDiagram = phase < 2 || isSolved;
  const showEdgeNumbers = phase === 0 || isSolved;
  const unlockedFunc = solvedKeys.length > 0 ? solvedKeys[0].split('_')[0] : null;

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">

      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-amber-900 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-2.5 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-100 border-4 border-amber-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">☀️</div>
            <h2 className="text-2xl font-black text-amber-950 tracking-wide">黃金神殿密碼輪</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              上下撥動左側兩組<span className="text-amber-600 font-black">石柱滾輪</span>對齊目標值，再按下右側<span className="text-slate-900 font-black">黑曜石聖印開鎖</span>！前段提供即時聯動三角投影，高分後進入盲鎖試煉！
            </p>
          </div>
          <CompactStarPills starsThreshold={starsThreshold} livesMode maxLives={maxLives} />
          <div className="w-full space-y-2">
            <button onClick={startGame} className="w-full py-4 btn-3d-yellow text-amber-950 font-black text-lg rounded-2xl shadow-xl tracking-wider active:scale-95">{isRelaxMode ? '🌱 開始休閒練習！' : '🔓 開始試煉！'}</button>
            <button onClick={onBackToMap} className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600">返回聖域地圖</button>
          </div>
        </div>
      )}

      {gameState === 'playing' && question && triData && (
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

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-amber-900 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${isSolved ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={progress >= starsThreshold[1] ? 2 : progress >= starsThreshold[0] ? 1 : 0} labels={['邊長實景 • 附比例數字', '輪廓心算 • 隱藏邊長數字', '盲鎖熟記 • 隱藏輔助三角形']} />
            <div data-coach="lv4-eq" className="bg-gradient-to-r from-slate-950 via-stone-900 to-amber-950 h-[50px] px-3.5 flex items-center justify-center gap-2 text-amber-50 border-b-2 border-amber-500/70 shadow-inner shrink-0">
              <div className="flex items-center gap-2 font-serif font-black text-lg sm:text-xl">
                <span className={isSolved ? 'text-emerald-300' : 'text-amber-50 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]'}>
                  {selFunc}({selDeg}°)
                </span>
                <span className={`font-sans text-base font-black ${isSolved ? 'text-emerald-300' : 'text-amber-400/90'}`}>
                  {isSolved ? '=' : '≟'}
                </span>
                <span className={`px-2.5 py-0.5 rounded-lg border-2 transition-all inline-flex items-center ${
                  isSolved
                    ? 'bg-emerald-400/25 border-emerald-300 text-emerald-200 scale-105 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                    : 'bg-amber-400/15 border-amber-400/60 text-amber-200 shadow-[inset_0_1px_4px_rgba(0,0,0,0.35)]'
                }`}>
                  <FracText value={question.lockedVal} size="sm" barClass={isSolved ? 'bg-emerald-200' : 'bg-amber-200'} />
                </span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <SuccessBadge show={isSolved} />
                </span>
              </div>
            </div>

            <div data-board="main" onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-gradient-to-b from-amber-50/40 to-white flex items-center justify-center overflow-hidden">
              <HintBanner tip={conceptTip} />
              {showDiagram ? (
                <svg viewBox="0 0 500 500" className="w-full h-full object-contain drop-shadow-md">
                    <TriangleBlueprintBg id="triGridLv4" />
                    <polygon data-coach="lv4-tri" points={`${triData.pts.P1.x},${triData.pts.P1.y} ${triData.pts.P2.x},${triData.pts.P2.y} ${triData.pts.P3.x},${triData.pts.P3.y}`} fill="#fffbeb" stroke="none" />
                    <polygon points={triData.rightAngleSquare} fill="#fef08a" stroke="#ca8a04" strokeWidth="2.5" />
                    <TriangleAngleArc d={triData.arcPath} />

                    {triData.edges.map((edge, idx) => {
                      const isNum = edge.role === 'num';
                      const isDen = edge.role === 'den';
                      const strokeCol = isNum ? '#10b981' : isDen ? '#0284c7' : '#94a3b8';
                      const circleFill = isNum ? '#ecfdf5' : isDen ? '#f0f9ff' : '#f8fafc';
                      const textCol = isNum ? '#047857' : isDen ? '#0369a1' : '#64748b';
                      return (
                        <g key={idx}>
                          <line
                            x1={edge.p1.x} y1={edge.p1.y} x2={edge.p2.x} y2={edge.p2.y}
                            stroke={strokeCol}
                            strokeWidth={isNum || isDen ? '12' : '8'}
                            strokeLinecap="round"
                          />
                          {showEdgeNumbers && (
                            <g>
                              <circle cx={edge.midPt.x} cy={edge.midPt.y} r="21" fill={circleFill} stroke={strokeCol} strokeWidth="3.5" />
                              <SvgSqrtLabel
                                x={edge.midPt.x} y={edge.midPt.y + 1} anchor="middle" baseline="middle"
                                fill={textCol} stroke="none" text={edge.text} fontSize={21}
                              />
                            </g>
                          )}
                        </g>
                      );
                    })}

                    <text x={triData.degLabel.x} y={triData.degLabel.y} fill="#b45309" fontSize="28" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif drop-shadow pointer-events-none">
                      {triData.degLabel.text}
                    </text>
                  </svg>
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-6 py-4 gap-2">
                  <div className="w-16 h-16 rounded-full bg-amber-100 border-4 border-amber-400 flex items-center justify-center text-3xl shadow-inner animate-pulse">☀️</div>
                  <div className="text-sm font-black text-amber-900">神殿盲鎖試煉</div>
                  <div className="text-xs font-bold text-slate-500">輔助投影已隱藏，請撥動滾輪並點擊右側聖印開鎖！</div>
                </div>
              )}
            </div>

            {/* 懸空黃金密碼筒（Cryptex 實體輪廓＋底部落地投影） */}
            <div className="bg-gradient-to-b from-white to-amber-50/80 pt-1.5 pb-3 px-3 shrink-0 flex flex-col items-center">
              <div className="relative w-full max-w-[332px] flex items-center justify-center">
                {/* 貫穿金屬圓柱軸心（位於滾筒後方，兩顆滾筒上下微凸出軸心） */}
                <div
                  className="pointer-events-none absolute inset-x-3 h-[74px] rounded-full border border-amber-900/60 shadow-[0_10px_18px_rgba(69,26,3,0.28),inset_0_1px_0_rgba(255,255,255,0.45)]"
                  style={{ background: 'linear-gradient(180deg, #78350f 0%, #b45309 22%, #fde68a 42%, #b45309 68%, #451a03 100%)' }}
                />

                {/* 左端圓弧銅蓋（帶上下鉚釘） */}
                <div
                  className="relative z-10 w-5 h-[78px] rounded-l-full border-y border-l border-amber-800/80 flex flex-col items-center justify-between py-3 shadow-[inset_2px_0_4px_rgba(255,255,255,0.4)] shrink-0"
                  style={{ background: 'linear-gradient(180deg, #78350f 0%, #d97706 32%, #fef3c7 46%, #b45309 72%, #451a03 100%)' }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-950/70 shadow-[0_1px_0_rgba(255,255,255,0.5)]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-950/70 shadow-[0_1px_0_rgba(255,255,255,0.5)]" />
                </div>

                {/* 中央雙滾筒（上下微凸出金屬軸心） */}
                <div data-coach="lv4-wheel" className="relative z-20 flex-1 grid grid-cols-2 gap-1.5 px-1 touch-none">
                  <TempleDrumWheel
                    label="函數"
                    options={LV4_FUNCS}
                    value={selFunc}
                    locked={question.lockType === 'func'}
                    solvedGlow={isSolved}
                    disabled={isSolved || wrongLock || question.lockType === 'func'}
                    onStep={(dir) => stepWheel('func', dir)}
                  />
                  <TempleDrumWheel
                    label="角度"
                    options={LV4_DEGS}
                    value={selDeg}
                    formatOption={(d) => `${d}°`}
                    locked={question.lockType === 'deg'}
                    solvedGlow={isSolved}
                    disabled={isSolved || wrongLock || question.lockType === 'deg'}
                    onStep={(dir) => stepWheel('deg', dir)}
                  />
                </div>

                {/* 右端可彈開黑曜石鎖栓（開鎖向右彈開並露出翡翠金內芯插銷） */}
                <div className="relative z-10 shrink-0 flex items-center">
                  {/* 隱藏於鎖縫內的發光機械內芯插銷 */}
                  <div
                    className={`pointer-events-none absolute -left-2 top-1/2 -translate-y-1/2 h-[30px] rounded-r-full border-y border-emerald-300/80 transition-all duration-300 ${
                      isSolved
                        ? 'w-7 opacity-100 bg-gradient-to-r from-amber-400 via-emerald-300 to-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.85)]'
                        : 'w-2 opacity-0'
                    }`}
                  />
                  <button
                    type="button"
                    data-coach="lv4-unlock"
                    onClick={handleUnlock}
                    disabled={isSolved || wrongLock}
                    className={`relative z-10 w-[86px] h-[82px] rounded-r-[24px] rounded-l-lg border-2 pl-2.5 pr-2 py-1.5 flex flex-col items-center justify-between transition-all duration-300 select-none cursor-pointer overflow-hidden ${
                      isSolved
                        ? 'translate-x-4 bg-gradient-to-b from-emerald-700 via-emerald-900 to-slate-950 border-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.8)]'
                        : wrongLock
                        ? 'bg-gradient-to-b from-rose-700 to-rose-950 border-rose-400 btn-wrong-flash'
                        : 'bg-gradient-to-b from-slate-700 via-slate-900 to-stone-950 border-amber-400 shadow-[0_6px_12px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(253,230,138,0.45)] hover:brightness-110 active:scale-[0.97]'
                    }`}
                  >
                    {/* 左緣亮金卡榫頸環 */}
                    <span className={`pointer-events-none absolute inset-y-1 left-0 w-1 rounded-r ${isSolved ? 'bg-emerald-300' : 'bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700'}`} />
                    <span className={`inline-flex items-center gap-1 text-[9.5px] font-black tracking-wider ${isSolved ? 'text-emerald-200' : 'text-amber-300/90'}`}>
                      <svg viewBox="0 0 16 16" className="w-3 h-3 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        {isSolved ? (
                          <path d="M5 7V5a3 3 0 0 1 5.6-1.5M4 7h8a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
                        ) : (
                          <path d="M5 7V5a3 3 0 0 1 6 0v2M4 7h8a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
                        )}
                      </svg>
                      <span>{isSolved ? '已解鎖' : '開鎖'}</span>
                    </span>
                    <div className={`font-serif font-black text-xl drop-shadow flex items-center justify-center ${isSolved ? 'text-emerald-200' : 'text-amber-200'}`}>
                      <FracText value={question.lockedVal} size="md" barClass={isSolved ? 'bg-emerald-200' : 'bg-amber-200'} />
                    </div>
                    <span className={`w-6 h-1 rounded-full ${isSolved ? 'bg-emerald-300/80' : 'bg-amber-400/60'}`} />
                  </button>
                </div>
              </div>

              {/* 懸空落地投影 */}
              <div className="w-[74%] max-w-[248px] h-3 rounded-full bg-amber-950/25 blur-sm mt-2 pointer-events-none" />
            </div>
          </div>
          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !isSolved)}
        mode={guideMode || 'spotlight'}
            steps={lv4CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={4} practiceSec={practiceSec}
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
          accentClass="text-amber-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level04 };
