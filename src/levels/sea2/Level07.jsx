import { useDialGesture, dialAngle } from '../../core/useDialGesture.js';
import { AngleSteps } from '../../components/AngleSteps.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { angleBreakdown, angleFeedback, axisLabels, buildLevel7Deck, level7Thresholds } from './Level07Questions.js';
import { Level7Labels, Level7Zones } from './Level07Zones.jsx';

const echoColors = ['#047857','#4f46e5','#b45309'];

const Level07 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = level7Thresholds;
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [stage, setStage] = useState('rotate'); // P0: 'rotate' -> 'quadrant'; P1/P2: 'quadrant' -> 'rotate'
  const [chosenQuadrant, setChosenQuadrant] = useState(null);
  const [currentAngle, setCurrentAngle] = useState(0);
  const [wrongBtnKey, setWrongBtnKey] = useState(null);
  const [isLockedSuccess, setIsLockedSuccess] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const [sweepSeq, setSweepSeq] = useState(0);

  const qPhase = question ? question.phase : 0;
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey: question ? `p${qPhase}_${stage}` : null,
    phase: qPhase,
    enabled: gameState === 'playing',
    finalStageKey: 'p2_rotate'
  });

  const containerRef = useRef(null);
  const isLockedRef = useRef(false);
  const deckRef = useRef([]);
  const solvedAt = useRef(0);
  const questionMissedRef = useRef(false);

  const width = 540, height = 540, origin = { x: 270, y: 270 }, R = 186, KNOB_R = 212;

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
            desc: '角度對準後點擊「鎖定終邊」，接著再點選終邊所在的象限或坐標軸！'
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
          desc: '看終邊的位置，點選象限。落在坐標軸時可點十字或圓心。'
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
          desc: qPhase === 1 ? '先預判終邊位置。點選象限或 +x、−x、+y、−y 四條半軸之一，再旋轉驗證。' : '整圈不改變終邊。先扣除整圈，預判剩下的角落在哪個象限或半軸。'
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
        desc: qPhase === 2 ? '預判區已亮起。多圈角可用「＋1圈」或「−1圈」加減 360°，再旋轉剩餘角度。' : '預判區已亮起，請轉動外環，確認角度與預判是否吻合。'
      },
      {
        target: 'lv7-lock-btn',
        shape: 'pill',
        pad: 6,
        tap: true,
        desc: '點擊「鎖定終邊」，一次核對預判區域與終邊角度！'
      }
    ];
  }, [qPhase, stage]);



  const generateNextTarget = (index) => {
    const q = deckRef.current[index];
    questionMissedRef.current = false;
    isLockedRef.current = false;
    setIsLockedSuccess(false);
    setQuestion(q);
    setStage(q.phase === 0 ? 'rotate' : 'quadrant');
    setChosenQuadrant(null);
    setCurrentAngle(0);
    setWrongBtnKey(null);
    setConceptTip(null);
  };

  const startGame = () => {
    deckRef.current = buildLevel7Deck();
    generateNextTarget(startSession());
    audio.init();
  };

  useEffect(() => { startGame(); }, []);

  const finishQuestion = () => {
    if (isLockedRef.current) return;
    isLockedRef.current = true;
    solvedAt.current = Date.now();
    if (showGuide) dismissGuide();
    setWrongBtnKey(null);
    setIsLockedSuccess(true);
    setConceptTip(null);
    audio.sfxBonus();
    recordCorrect({ wasMissed:questionMissedRef.current, delayEndMs:null });
  };

  const advance = () => {
    if (!isLockedSuccess || Date.now()-solvedAt.current < 260) return;
    if (progress === starsThreshold[2]) finishNow();
    else generateNextTarget(progress);
  };

  const mistake = (text, zone = null) => {
    questionMissedRef.current = true;
    audio.sfxError();
    recordWrong({ delayEndMs:650 });
    setWrongBtnKey(zone);
    setConceptTip({text, id:Date.now()});
  };

  const { start: startDial, isDragging } = useDialGesture({
    angle: currentAngle, setAngle: setCurrentAngle, origin, singleTurn: false,
    onTick: () => { audio.sfxTick(); setConceptTip(null); }
  });

  const handlePointerDown = e => {
    if (isLockedRef.current || stage !== 'rotate' || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    startDial(e);
  };

  const stepAngle = delta => {
    if (isLockedRef.current || isDragging || stage !== 'rotate' || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    audio.sfxTick();
    setConceptTip(null);
    // 廣義角保留負號與圈數。
    setCurrentAngle(dialAngle(currentAngle + delta, false));
  };

  const handleLockAngle = () => {
    if (isDragging || isLockedRef.current || stage !== 'rotate' || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    const feedback = angleFeedback(question.deg,currentAngle);
    if (feedback) {
      // 只差一格時讓玩家自行微調，保留圈數、預判與連對紀錄。
      if (feedback.fine) {
        audio.sfxClick();
        setConceptTip({ ...feedback, id:Date.now() });
      } else {
        mistake(feedback.text);
      }
      return;
    }
    if (qPhase === 0) {
      audio.sfxMatch();
      setConceptTip(null);
      setStage('quadrant');
    } else if (chosenQuadrant === question.ans) {
      finishQuestion();
    } else {
      const hint = question.ans === 'axis' || axisLabels[question.ans]
        ? '這是軸上角，請再確認正負方向。'
        : '請用同界角 '+question.std+'° 再判斷象限。';
      mistake('角度正確。'+hint, chosenQuadrant);
      setChosenQuadrant(null);
      setStage('quadrant');
    }
  };

  const handleSelectQuadrant = key => {
    if (isLockedRef.current || stage !== 'quadrant' || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (qPhase === 0 && key !== question.ans) {
      mistake('沿著藍色終邊看位置，'+question.deg+'° 落在'+question.label+'。', key);
      return;
    }
    setChosenQuadrant(key);
    setConceptTip(null);
    setWrongBtnKey(null);
    if (qPhase === 0) finishQuestion();
    else {
      audio.sfxSelect();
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

  const echo = isLockedSuccess && question?.echo;
  const generateSpiral = (deg, baseR, growth) => {
    const steps = Math.max(20,Math.ceil(Math.abs(deg)/3));
    const points = [];
    for (let i=0; i<=steps; i++) {
      const rad = deg * Math.PI / 180 * i/steps;
      const radius = baseR + growth*i/steps;
      points.push(`${origin.x + radius*Math.cos(rad)},${origin.y - radius*Math.sin(rad)}`);
    }
    return 'M ' + points.join(' L ');
  };

  const picking = stage === 'quadrant' && !isLockedSuccess;
  const zoneState = { split:qPhase > 0, picking, selected:chosenQuadrant, solved:isLockedSuccess };
  const stepBadgeText = isLockedSuccess ? '驗證通過' : qPhase === 0
    ? (stage === 'rotate' ? '① 轉動終邊' : '② 判斷位置')
    : (stage === 'quadrant' ? '① 預判位置' : '② 旋轉驗證');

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
        <div className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${isLockedSuccess ? 'animate-correct' : ''}`}>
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

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-indigo-950 shadow-xl flex flex-col overflow-hidden lv7-lesson transition-shadow duration-150 ${isLockedSuccess ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={qPhase} labels={['正角與負角','象限與半軸','多圈角與同界角'].map(label=>'第 '+question.number+' / 9 題 ・ '+label)} />
            <div data-coach="lv7-target" className="bg-gradient-to-r from-sky-600 to-indigo-700 py-2 px-3.5 flex justify-between items-center text-white border-b-2 border-indigo-800 shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded-lg font-black">目標角</span>
                <span data-lv7-angle="" className="text-2xl sm:text-3xl font-mono font-black text-white tracking-wider drop-shadow">{question.deg}°</span>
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

            {/* 坐標與外環旋鈕畫板 */}
            <div data-board="main"
              data-coach="lv7-canvas" onClick={isLockedSuccess ? advance : undefined}
              className="relative w-full flex-1 min-h-0 bg-white flex items-center justify-center overflow-hidden"
            >
              <svg
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="xMidYMid meet"
                className={`w-full h-full object-contain select-none ${dialInteractive ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-default'}`}
                onPointerDown={handlePointerDown}
              >
                <defs>
                  <pattern id="gridLv7" width="100" height="100" patternUnits="userSpaceOnUse" x="270" y="270">
                    <rect width="100" height="100" fill="#ffffff" />
                    <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#e2e8f0" strokeWidth="2.5" />
                  </pattern>
                  <marker id="arrowHeadLv7" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b" />
                  </marker>
                  {echo && echoColors.map((color,i)=>(
                    <marker key={i} id={'echoArrow'+i} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="3.8" markerHeight="3.8" orient="auto">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
                    </marker>
                  ))}
                  <linearGradient id="bezelMetalLv7" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#cbd5e1" />
                    <stop offset="50%" stopColor="#f8fafc" />
                    <stop offset="100%" stopColor="#94a3b8" />
                  </linearGradient>
                </defs>
                <rect width="100%" height="100%" fill="url(#gridLv7)" />

                <Level7Zones {...zoneState} wrong={wrongBtnKey} onSelect={handleSelectQuadrant} sweep={sweepSeq} />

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

                <g fill="#475569" fontSize="20" fontWeight="900" className="pointer-events-none">
                  <text x="459" y="255">x</text>
                  <text x="282" y="83">y</text>
                </g>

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
                        stroke={isAxis ? '#475569' : '#94a3b8'}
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
                  {showTerminal && !echo && (
                    <g transform={`translate(365 ${Math.sin(currentRad)<0 ? 248 : 292})`}>
                      <rect x="-24" y="-11" width="48" height="22" fill="white" stroke="#ef4444" strokeWidth="1.5" rx="6" />
                      <text y="5" fill="#b91c1c" fontSize="16" fontWeight="900" textAnchor="middle">始邊</text>
                    </g>
                  )}
                </g>

                <Level7Labels {...zoneState} />

                {/* 終邊與螺旋角（Phase 1/2 預判階段隱藏） */}
                {showTerminal ? (
                  <g className="pointer-events-none">
                    <line x1={270} y1={270} x2={ptTerminal.x} y2={ptTerminal.y} stroke={isLockedSuccess ? "#f59e0b" : "#2563eb"} strokeWidth={isLockedSuccess ? "10" : "7.5"} strokeLinecap="round" />
                    {echo ? echo.map((deg,i)=>(
                      <path key={deg} data-echo-path={deg} pathLength="1" d={generateSpiral(deg,27+i*36,25)}
                        fill="none" stroke={echoColors[i]} strokeWidth="5" strokeLinecap="round"
                        markerEnd={`url(#echoArrow${i})`} style={{animationDelay:i*150+'ms'}} />
                    )) : currentAngle !== 0 && (
                      <path d={generateSpiral(currentAngle,32,Math.min(75,Math.abs(currentAngle)/12))}
                        fill="none" stroke="#f59e0b" strokeWidth="4.5" strokeLinecap="round" markerEnd="url(#arrowHeadLv7)" />
                    )}
                    <circle cx={270} cy={270} r="6.5" fill="#1e293b" stroke="#ffffff" strokeWidth="2.5" />
                    <g transform={`translate(${270 + 156 * Math.cos(currentRad)}, ${270 - 156 * Math.sin(currentRad)})`} className="pointer-events-none">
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

            <div className="lv7-controls bg-slate-50 border-t-2 border-slate-200 shrink-0">
              {isLockedSuccess ? (
                <button type="button" data-hint="success" onClick={advance}
                  className="lv7-result bg-emerald-50 border-2 border-emerald-400 rounded-xl text-emerald-950 font-bold">
                  <span className="font-serif font-black">{angleBreakdown(question.deg)}</span>
                  <span>{question.deg === question.std ? '' : question.std + '°・'}{question.label}</span>
                  {echo && <span data-echo="" className="text-sky-900">
                    同界角 {echo.map((d,i)=><span key={d} style={{color:echoColors[i]}}>{d}°</span>)}
                  </span>}
                  <span className="text-emerald-700 text-xs">{progress === 9 ? '輕點查看結算' : '輕點繼續'} ▸</span>
                </button>
              ) : (
                <>
                  <div className="lv7-note" role="status">
                    {conceptTip ? <span key={conceptTip.id} data-hint="hint"
                      className={conceptTip.fine ? 'text-sky-800' : 'text-amber-900'}>{conceptTip.text}</span>
                      : stage === 'quadrant' ? (qPhase ? '點選象限或帶正負號的半軸' : '點選終邊所在的象限或坐標軸')
                      : qPhase ? <span>預判　<strong>{axisLabels[chosenQuadrant] || '第 '+['','I','II','III','IV'][chosenQuadrant]+' 象限'}</strong></span>
                      : '逆時針為正，順時針為負'}
                  </div>
                  {stage === 'rotate' ? (
                    <AngleSteps turns={qPhase === 2} onStep={stepAngle} disabled={isDragging}>
                      <button type="button" data-coach="lv7-lock-btn" onClick={handleLockAngle} disabled={isDragging}
                        className="w-full rounded-xl font-black shadow-md active:scale-95 btn-3d-blue text-white">
                        {qPhase === 2 ? `鎖定 ${currentAngle}°` : `鎖定終邊（${currentAngle}°）`}
                      </button>
                    </AngleSteps>
                  ) : (
                    <div className="lv7-select bg-sky-50 border border-sky-300 text-sky-900 rounded-xl font-bold">
                      {qPhase ? '先預判，再旋轉驗證' : '角度已鎖定，請判斷終邊位置'}
                    </div>
                  )}
                </>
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
          correctCount={correctCount} correctedCount={correctedCount}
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
