import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { TempleDrumWheel } from '../../components/TempleDrumWheel.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { LV12_REFS, LV12_SIGNS, buildLevel12Deck } from './Level12Questions.js';

const Level12 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [3, 6, 9];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, unitLabel: '題', currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [selSign, setSelSign] = useState('+');
  const [selRef, setSelRef] = useState(30);
  const [isSolved, setIsSolved] = useState(false);
  const [wrongLock, setWrongLock] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');

  const qPhase = question ? question.phase : 0;
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const deckRef = useRef([]);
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
    const idx = Math.min(curProg, deckRef.current.length - 1);
    const q = deckRef.current[idx] || buildLevel12Deck()[0];
    stepMissedRef.current = false;
    setQuestion(q);
    setSelSign(q.initSign);
    setSelRef(q.initRef);
    setIsSolved(false);
    setWrongLock(false);
    setConceptTip(null);
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || isSolved));

  const startGame = () => {
    clearTimeout(confirmTimerRef.current);
    pendingNextRef.current = null;
    deckRef.current = buildLevel12Deck();
    stepMissedRef.current = false;
    setFeedbackAnim('');
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => { startGame(); }, []);

  const lv12CoachSteps = useMemo(() => ([
    {
      target: 'lv12-eq',
      pad: 6,
      shape: 'rect',
      tap: false,
      desc: '觀察單位圓終邊與坐標正負，將廣義角化為「± 三角比 銳角」'
    },
    {
      targets: [
        { id: 'lv12-ref-wheel', shape: 'rect', pad: 4 },
        { id: 'lv12-wheel', shape: 'rect', pad: 4 }
      ],
      target: 'lv12-ref-wheel',
      pad: 4,
      shape: 'rect',
      swipe: 'y',
      desc: '上下撥動「符號輪」與「銳角輪」（中間三角比為固定鐫刻環）'
    },
    {
      target: 'lv12-unlock',
      pad: 6,
      shape: 'pill',
      tap: true,
      desc: '對準後點擊右側黑曜石「開鎖」拔栓即可解鎖！'
    }
  ]), []);

  const stepWheel = (which, dir) => {
    if (isSolved || wrongLock || !question) return;
    audio.sfxTick();
    if (which === 'sign') {
      setSelSign(prev => LV12_SIGNS[(LV12_SIGNS.indexOf(prev) + dir + LV12_SIGNS.length) % LV12_SIGNS.length]);
    } else {
      setSelRef(prev => LV12_REFS[(LV12_REFS.indexOf(prev) + dir + LV12_REFS.length) % LV12_REFS.length]);
    }
  };

  const handleUnlock = () => {
    if (!question || isSolved || wrongLock || (!isRelaxMode && lives <= 0)) return;
    const okSign = selSign === question.ansSign;
    const okRef = selRef === question.refDeg;

    if (okSign && okRef) {
      audio.sfxBonus();
      if (showGuide) dismissGuide();
      setIsSolved(true);
      setFeedbackAnim('animate-correct');
      justSolvedAtRef.current = Date.now();
      const { completed, nextProgress } = recordCorrect({ wasMissed: stepMissedRef.current, delayEndMs: null });
      setConceptTip({
        tone: 'success',
        canSkip: true,
        skipLabel: completed ? '輕點查看結算 ▸' : '輕點繼續 ▸',
        text: `變換公式：${question.formulaText}`,
        id: Date.now()
      });
      pendingNextRef.current = () => {
        pendingNextRef.current = null;
        setFeedbackAnim('');
        if (completed) finishNow();
        else nextQuestion(nextProgress);
      };
    } else {
      audio.sfxError();
      stepMissedRef.current = true;
      const { gameOver } = recordWrong({ delayEndMs: 460 });
      const isYAxisMistake = !okRef && selRef === 90 - question.refDeg;
      const angleTip = isYAxisMistake
        ? '從 ' + question.axisAnchor + ' 量到終邊。' + question.formulaText
        : question.refTip;
      const tipText = !okSign
        ? (okRef ? '參考角正確，再看符號。' : '先判斷符號，再檢查參考角。') + question.signTip
        : '符號正確，再看參考角。' + angleTip;
      setConceptTip({ text: tipText, id: Date.now() });
      setWrongLock(true);
      setFeedbackAnim('animate-shake');
      setTimeout(() => {
        setFeedbackAnim('');
        if (!gameOver) setWrongLock(false);
      }, 420);
    }
  };

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-2.5 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-100 border-4 border-amber-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">🔑</div>
            <h2 className="text-2xl font-black text-indigo-950 tracking-wide">廣轉銳密碼輪</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              將廣義角化為 <span className="text-amber-600 font-black">± 銳角三角比</span>！依序闖過 <span className="text-rose-600 font-black">sin</span> → <span className="text-sky-600 font-black">cos</span> → <span className="text-indigo-600 font-black">tan</span> 三階段！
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
        <div onClick={handleConfirmSkip} className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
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
            <StagePhaseStrip phase={qPhase} labels={['sin 專練 • 看縱坐標 y 正負', 'cos 專練 • 看橫坐標 x 正負', 'tan 專練 • 看 x、y 同異號']} />

            {/* 黑曜石神殿銘文題目列（與 Lv.4 統一工藝質感） */}
            <div data-coach="lv12-eq" className="bg-gradient-to-r from-slate-950 via-stone-900 to-amber-950 h-[50px] px-3.5 flex items-center justify-center gap-2 text-amber-50 border-b-2 border-amber-500/70 shadow-inner shrink-0">
              <div className="flex items-center gap-2 font-serif font-black text-lg sm:text-xl">
                <span className={isSolved ? 'text-emerald-300' : 'text-amber-50 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]'}>
                  {question.func}({question.deg}°)
                </span>
                <span className={`font-sans text-base font-black ${isSolved ? 'text-emerald-300' : 'text-amber-400/90'}`}>
                  {isSolved ? '=' : '≟'}
                </span>
                <span className={`px-3 py-0.5 rounded-lg border-2 transition-all inline-flex items-center gap-1 ${
                  isSolved
                    ? 'bg-emerald-400/25 border-emerald-300 text-emerald-200 scale-105 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                    : 'bg-amber-400/15 border-amber-400/60 text-amber-100 shadow-[inset_0_1px_4px_rgba(0,0,0,0.35)]'
                }`}>
                  <span className={isSolved ? 'text-emerald-200' : selSign === '+' ? 'text-emerald-300' : 'text-rose-300'}>{selSign}</span>
                  <span>{question.func}</span>
                  <span className={isSolved ? 'text-emerald-200' : 'text-amber-200'}>{selRef}°</span>
                </span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <SuccessBadge show={isSolved} />
                </span>
              </div>
            </div>

            {/* 中央放大單位圓畫板（純粹定義派：P0 sin 雙線投影 y 軸、P1 cos 雙線投影 x 軸、P2 tan 目標雙垂足 x/y） */}
            <div data-board="main" onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-gradient-to-b from-amber-50/40 to-white flex items-center justify-center overflow-hidden px-1.5 py-0.5">
              <HintBanner tip={conceptTip} />
              {(() => {
                const cx = 158, cy = 129, r = 92;
                const stdRad = (question.std * Math.PI) / 180;
                const cosA = Math.cos(stdRad);
                const sinA = Math.sin(stdRad);
                const tx = cx + r * cosA;
                const ty = cy - r * sinA;
                const refRad = (selRef * Math.PI) / 180;
                const cosR = Math.cos(refRad);
                const sinR = Math.sin(refRad);
                const rx = cx + r * cosR;
                const ry = cy - r * sinR;

                // 參考角夾角扇形（介於目標終邊與最近水平 x 軸 0°/180° 之間，開鎖才亮數字）
                const wedgeR = 34;
                const axisDeg = (question.quad === 2 || question.quad === 3) ? 180 : 0;
                const axisRad = (axisDeg * Math.PI) / 180;
                const wx1 = cx + wedgeR * Math.cos(axisRad);
                const wy1 = cy - wedgeR * Math.sin(axisRad);
                const wx2 = cx + wedgeR * cosA;
                const wy2 = cy - wedgeR * sinA;
                const wedgeSweep = (question.quad === 1 || question.quad === 3) ? 0 : 1;
                const wedgePath = `M ${cx} ${cy} L ${wx1} ${wy1} A ${wedgeR} ${wedgeR} 0 0 ${wedgeSweep} ${wx2} ${wy2} Z`;

                // 正角逆時針 / 負角順時針掃角弧線（從 0° 掃向目標終邊）
                const sweepR = 22;
                const sweepEndX = cx + sweepR * cosA;
                const sweepEndY = cy - sweepR * sinA;
                const sweepLargeArc = Math.abs(question.deg) > 180 ? 1 : 0;
                const sweepDir = question.isNeg ? 1 : 0; // SVG y軸向下：順時針=1，逆時針=0
                const sweepArcPath = `M ${cx + sweepR} ${cy} A ${sweepR} ${sweepR} 0 ${sweepLargeArc} ${sweepDir} ${sweepEndX} ${sweepEndY}`;

                // 題目原角純字標籤座標（依左右象限自動切換 textAnchor 向外長出，徹底不遮終邊圓點）
                const degAnchor = cosA < -0.35 ? 'end' : cosA > 0.35 ? 'start' : 'middle';
                const degTagX = tx + cosA * 13 + (cosA < -0.35 ? -3 : cosA > 0.35 ? 3 : 0);
                const degTagY = Math.max(14, Math.min(244, ty - sinA * 16));

                // 第 I 象限鏡像銳角標籤（同樣向外偏移不遮端點）
                const refAnchor = cosR > 0.35 ? 'start' : 'middle';
                const refTagX = rx + cosR * 11 + (cosR > 0.35 ? 2 : 0);
                const refTagY = Math.max(14, ry - sinR * 14);

                // 開鎖後參考銳角數字位置
                const midWedgeDeg = question.quad === 1 ? question.refDeg / 2
                  : question.quad === 2 ? 180 - question.refDeg / 2
                  : question.quad === 3 ? 180 + question.refDeg / 2
                  : 360 - question.refDeg / 2;
                const midWedgeRad = (midWedgeDeg * Math.PI) / 180;
                const refLblX = cx + 48 * Math.cos(midWedgeRad);
                const refLblY = cy - 48 * Math.sin(midWedgeRad);

                const isSin = question.func === 'sin';
                const isCos = question.func === 'cos';
                const isTan = question.func === 'tan';

                // 垂足字樣位置（避開坐標軸與水平／鉛直虛線）
                const yFootLblX = cx + (tx >= cx ? -13 : 13);
                const yFootLblY = ty + (ty <= cy ? -10 : 12);
                const xFootLblX = tx + (tx >= cx ? 10 : -10);
                const xFootLblY = cy + (ty <= cy ? 14 : -12);

                return (
                  <svg viewBox="0 0 316 258" className="w-full h-full object-contain select-none">
                    <defs>
                      <marker id="lv12SweepArrowPos" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="#6366f1" />
                      </marker>
                      <marker id="lv12SweepArrowNeg" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="#f59e0b" />
                      </marker>
                    </defs>

                    {/* 單位圓與座標軸 */}
                    <circle cx={cx} cy={cy} r={r} fill="rgba(255,251,235,0.65)" stroke="#cbd5e1" strokeWidth="1.6" strokeDasharray="4 4" />
                    <line x1={cx} y1={18} x2={cx} y2={240} stroke={isSin ? '#64748b' : '#cbd5e1'} strokeWidth={isSin ? '2.2' : '1.6'} strokeLinecap="round" />
                    <line x1={44} y1={cy} x2={272} y2={cy} stroke={isSin ? '#94a3b8' : '#64748b'} strokeWidth={isCos ? '2.4' : '2'} strokeLinecap="round" />

                    {/* 水平基準軸標記（0° / 180°） */}
                    <text x="277" y={cy + 4} fill="#475569" fontSize="11.5" fontWeight="900" textAnchor="start" className="font-mono">0°</text>
                    <text x="39" y={cy + 4} fill="#475569" fontSize="11.5" fontWeight="900" textAnchor="end" className="font-mono">180°</text>

                    {/* 四象限淡字標示 */}
                    <text x={cx + 56} y={cy - 52} fill={isSolved && question.quad === 1 ? '#059669' : '#cbd5e1'} fontSize="15" fontWeight="900" textAnchor="middle">I</text>
                    <text x={cx - 56} y={cy - 52} fill={isSolved && question.quad === 2 ? '#059669' : '#cbd5e1'} fontSize="15" fontWeight="900" textAnchor="middle">II</text>
                    <text x={cx - 56} y={cy + 62} fill={isSolved && question.quad === 3 ? '#059669' : '#cbd5e1'} fontSize="15" fontWeight="900" textAnchor="middle">III</text>
                    <text x={cx + 56} y={cy + 62} fill={isSolved && question.quad === 4 ? '#059669' : '#cbd5e1'} fontSize="15" fontWeight="900" textAnchor="middle">IV</text>

                    {/* 第 I 象限銳角虛線終邊（sin 向 y 軸投影、cos 向 x 軸投影、tan 留純斜線） */}
                    <g className="transition-all duration-150">
                      {isSin && (
                        <>
                          <line x1={rx} y1={ry} x2={cx} y2={ry} stroke={isSolved ? '#10b981' : '#f59e0b'} strokeWidth="1.7" strokeDasharray="3.5 3" opacity="0.82" />
                          <circle cx={cx} cy={ry} r="3.4" fill={isSolved ? '#10b981' : '#f59e0b'} stroke="#ffffff" strokeWidth="1.2" />
                        </>
                      )}
                      {isCos && (
                        <>
                          <line x1={rx} y1={ry} x2={rx} y2={cy} stroke={isSolved ? '#10b981' : '#f59e0b'} strokeWidth="1.7" strokeDasharray="3.5 3" opacity="0.82" />
                          <circle cx={rx} cy={cy} r="3.4" fill={isSolved ? '#10b981' : '#f59e0b'} stroke="#ffffff" strokeWidth="1.2" />
                        </>
                      )}
                      <line x1={cx} y1={cy} x2={rx} y2={ry} stroke={isSolved ? '#10b981' : '#f59e0b'} strokeWidth="2.6" strokeDasharray="5 4" strokeLinecap="round" opacity={isSolved ? 0.95 : 0.85} />
                      <circle cx={rx} cy={ry} r="4" fill={isSolved ? '#10b981' : '#f59e0b'} opacity="0.9" />
                      <text
                        x={refTagX}
                        y={refTagY}
                        fill={isSolved ? '#047857' : '#b45309'}
                        stroke="#ffffff"
                        strokeWidth="3"
                        paintOrder="stroke"
                        fontSize="12"
                        fontWeight="900"
                        textAnchor={refAnchor}
                        dominantBaseline="middle"
                        className="font-mono"
                      >
                        {selRef}°
                      </text>
                    </g>

                    {/* 旋轉掃角方向弧線（正角逆時針淡靛／負角順時針暖金） */}
                    <path
                      d={sweepArcPath}
                      fill="none"
                      stroke={question.isNeg ? '#f59e0b' : '#6366f1'}
                      strokeWidth="2"
                      strokeLinecap="round"
                      opacity="0.72"
                      markerEnd={question.isNeg ? 'url(#lv12SweepArrowNeg)' : 'url(#lv12SweepArrowPos)'}
                    />

                    {/* 目標終邊 ＋ 參考角扇形 ＋ 純粹坐標垂足投影（無粗段、無直角符號） */}
                    <g>
                      <path
                        className={isSolved ? "reference-locked" : undefined} d={wedgePath}
                        fill={isSolved ? 'rgba(16, 185, 129, 0.28)' : 'rgba(245, 158, 11, 0.22)'}
                        stroke={isSolved ? '#10b981' : '#f59e0b'}
                        strokeWidth="1.3"
                      />

                      {/* P0 sin / P2 tan：目標點水平向 y 軸作虛線，垂足標點＋ y */}
                      {(isSin || isTan) && (
                        <g>
                          <line x1={tx} y1={ty} x2={cx} y2={ty} stroke={isSolved ? '#059669' : '#dc2626'} strokeWidth="1.8" strokeDasharray="3.5 3" strokeLinecap="round" opacity="0.88" />
                          <circle cx={cx} cy={ty} r="3.6" fill={isSolved ? '#059669' : '#dc2626'} stroke="#ffffff" strokeWidth="1.2" />
                          <text x={yFootLblX} y={yFootLblY} fill={isSolved ? '#047857' : '#b91c1c'} stroke="#ffffff" strokeWidth="3" paintOrder="stroke" fontSize="14" fontWeight="900" fontFamily="serif" fontStyle="italic" textAnchor="middle" dominantBaseline="middle">y</text>
                        </g>
                      )}

                      {/* P1 cos / P2 tan：目標點鉛直向 x 軸作虛線，垂足標點＋ x */}
                      {(isCos || isTan) && (
                        <g>
                          <line x1={tx} y1={ty} x2={tx} y2={cy} stroke={isSolved ? '#059669' : '#2563eb'} strokeWidth="1.8" strokeDasharray="3.5 3" strokeLinecap="round" opacity="0.88" />
                          <circle cx={tx} cy={cy} r="3.6" fill={isSolved ? '#059669' : '#2563eb'} stroke="#ffffff" strokeWidth="1.2" />
                          <text x={xFootLblX} y={xFootLblY} fill={isSolved ? '#047857' : '#1d4ed8'} stroke="#ffffff" strokeWidth="3" paintOrder="stroke" fontSize="14" fontWeight="900" fontFamily="serif" fontStyle="italic" textAnchor="middle" dominantBaseline="middle">x</text>
                        </g>
                      )}

                      {/* 目標終邊主線與端點 */}
                      <line x1={cx} y1={cy} x2={tx} y2={ty} stroke={isSolved ? '#059669' : '#312e81'} strokeWidth="4.2" strokeLinecap="round" />
                      <circle cx={tx} cy={ty} r="5.5" fill={isSolved ? '#10b981' : '#f59e0b'} stroke="#ffffff" strokeWidth="2" />

                      {/* 題目原角無框純字標籤（向外對齊徹底避讓終邊圓點） */}
                      <text
                        x={degTagX}
                        y={degTagY}
                        fill={isSolved ? '#047857' : '#312e81'}
                        stroke="#ffffff"
                        strokeWidth="3.5"
                        paintOrder="stroke"
                        fontSize="12.5"
                        fontWeight="900"
                        textAnchor={degAnchor}
                        dominantBaseline="middle"
                        className="font-mono"
                      >
                        {question.deg}°
                      </text>

                      {/* 開鎖瞬間才在扇形內亮出參考銳角數字 */}
                      {isSolved && (
                        <text x={refLblX} y={refLblY} fill="#047857" stroke="#ffffff" strokeWidth="2.5" paintOrder="stroke" fontSize="12.5" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-mono">
                          {question.refDeg}°
                        </text>
                      )}
                    </g>

                    {/* 原點 */}
                    <circle cx={cx} cy={cy} r="4" fill="#1e293b" stroke="#ffffff" strokeWidth="1.5" />
                  </svg>
                );
              })()}
            </div>

            {/* 懸空黃金密碼筒（符號輪 ＋ 固定黃銅鉚釘鐫刻三角比環 ＋ 銳角輪 ＋ 右端金雕拔栓） */}
            <div className="bg-gradient-to-b from-white to-amber-50/80 pt-1 pb-2.5 px-2 shrink-0 flex flex-col items-center">
              <div className="relative w-full max-w-[356px] flex items-center justify-center">
                {/* 貫穿金屬圓柱軸心 */}
                <div
                  className="pointer-events-none absolute inset-x-3 h-[74px] rounded-full border border-amber-900/60 shadow-[0_10px_18px_rgba(69,26,3,0.28),inset_0_1px_0_rgba(255,255,255,0.45)]"
                  style={{ background: 'linear-gradient(180deg, #78350f 0%, #b45309 22%, #fde68a 42%, #b45309 68%, #451a03 100%)' }}
                />

                {/* 左端圓弧銅蓋（帶上下鉚釘） */}
                <div
                  className="relative z-10 w-4 h-[78px] rounded-l-full border-y border-l border-amber-800/80 flex flex-col items-center justify-between py-3 shadow-[inset_2px_0_4px_rgba(255,255,255,0.4)] shrink-0"
                  style={{ background: 'linear-gradient(180deg, #78350f 0%, #d97706 32%, #fef3c7 46%, #b45309 72%, #451a03 100%)' }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-950/70 shadow-[0_1px_0_rgba(255,255,255,0.5)]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-950/70 shadow-[0_1px_0_rgba(255,255,255,0.5)]" />
                </div>

                {/* 中央三節密碼筒（符號輪 ＋ 固定鐫刻三角比環 ＋ 銳角輪） */}
                <div data-coach="lv12-wheel" className="relative z-20 flex-1 grid grid-cols-[0.82fr_0.96fr_1.06fr] gap-1 px-1 touch-none">
                  <TempleDrumWheel
                    label="符號"
                    options={LV12_SIGNS}
                    value={selSign}
                    solvedGlow={isSolved}
                    disabled={isSolved || wrongLock}
                    onStep={(dir) => stepWheel('sign', dir)}
                  />
                  <TempleDrumWheel
                    label="三角比"
                    options={[question.func]}
                    value={question.func}
                    locked={true}
                    solvedGlow={isSolved}
                    disabled={true}
                    onStep={() => {}}
                  />
                  <div data-coach="lv12-ref-wheel">
                    <TempleDrumWheel
                      label="銳角"
                      options={LV12_REFS}
                      value={selRef}
                      formatOption={(d) => `${d}°`}
                      solvedGlow={isSolved}
                      disabled={isSolved || wrongLock}
                      onStep={(dir) => stepWheel('ref', dir)}
                    />
                  </div>
                </div>

                {/* 右端金雕黑曜石拔栓（開鎖向右大幅彈開露出翡翠金內芯插銷） */}
                <div className="relative z-10 shrink-0 flex items-center">
                  <div
                    className={`pointer-events-none absolute -left-2 top-1/2 -translate-y-1/2 h-[30px] rounded-r-full border-y border-emerald-300/80 transition-all duration-300 ${
                      isSolved
                        ? 'w-7 opacity-100 bg-gradient-to-r from-amber-400 via-emerald-300 to-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.85)]'
                        : 'w-2 opacity-0'
                    }`}
                  />
                  <button
                    type="button"
                    data-coach="lv12-unlock"
                    onClick={handleUnlock}
                    disabled={isSolved || wrongLock}
                    className={`relative z-10 w-[72px] h-[82px] rounded-r-[24px] rounded-l-lg border-2 pl-2 pr-1.5 py-2 flex flex-col items-center justify-between transition-all duration-300 select-none cursor-pointer overflow-hidden ${
                      isSolved
                        ? 'translate-x-4 bg-gradient-to-b from-emerald-700 via-emerald-900 to-slate-950 border-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.8)]'
                        : wrongLock
                        ? 'bg-gradient-to-b from-rose-700 to-rose-950 border-rose-400 btn-wrong-flash'
                        : 'bg-gradient-to-b from-slate-700 via-slate-900 to-stone-950 border-amber-400 shadow-[0_6px_12px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(253,230,138,0.45)] hover:brightness-110 active:scale-[0.97]'
                    }`}
                  >
                    {/* 左緣亮金卡榫頸環 */}
                    <span className={`pointer-events-none absolute inset-y-1 left-0 w-1 rounded-r ${isSolved ? 'bg-emerald-300' : 'bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700'}`} />
                    {/* 中央精緻金雕古典鎖孔 SVG */}
                    <div className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all duration-300 ${
                      isSolved
                        ? 'bg-emerald-400/20 border-emerald-300/80 text-emerald-200 shadow-[0_0_12px_rgba(52,211,153,0.65)] scale-105'
                        : 'bg-amber-400/10 border-amber-400/50 text-amber-300 shadow-[inset_0_1px_4px_rgba(0,0,0,0.5)]'
                    }`}>
                      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        {isSolved ? (
                          <>
                            <path d="M7 11V7a5 5 0 0 1 9.33-2.5" />
                            <rect x="4" y="11" width="16" height="10" rx="2.5" />
                            <circle cx="12" cy="16" r="1.4" fill="currentColor" />
                          </>
                        ) : (
                          <>
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                            <rect x="4" y="11" width="16" height="10" rx="2.5" />
                            <circle cx="12" cy="15.5" r="1.5" fill="currentColor" />
                            <path d="M12 17v1.8" />
                          </>
                        )}
                      </svg>
                    </div>
                    <span className={`text-[10px] font-black tracking-widest ${isSolved ? 'text-emerald-200' : 'text-amber-300/95'}`}>
                      {isSolved ? '已解鎖' : '開鎖'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 懸空落地投影 */}
              <div className="w-[78%] max-w-[268px] h-2.5 rounded-full bg-amber-950/25 blur-sm mt-1.5 pointer-events-none" />
            </div>
          </div>

          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !isSolved)}
            mode={guideMode || 'spotlight'}
            steps={lv12CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={12} practiceSec={practiceSec}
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

export { Level12 };
