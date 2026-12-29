import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { SqrtText } from '../../components/MathText.jsx';
import { TriangleAngleArc, TriangleBlueprintBg, TriangleJointDots } from '../../components/Triangle.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { generateLevel6TripleQuestion } from './Level06Questions.js';

const Level06 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [2, 4, 6];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, markRetry, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [placedTokens, setPlacedTokens] = useState({ num: false, den: false });
  const edgesReady = placedTokens.num && placedTokens.den;
  const isAutoFlying = Boolean(question && question.phase > 0 && !edgesReady);
  const [selectedTokenKey, setSelectedTokenKey] = useState('num');
  const [missingEdgeFilled, setMissingEdgeFilled] = useState(false);
  const [targetSlots, setTargetSlots] = useState([{ num: null, den: null }, { num: null, den: null }]);
  const [activeTargetSlot, setActiveTargetSlot] = useState({ idx: 0, part: 'num' });
  const [wrongSlotKey, setWrongSlotKey] = useState(null);
  const [solvedOpt, setSolvedOpt] = useState(null);
  const [wrongEdgeRole, setWrongEdgeRole] = useState(null);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const qPhase = question ? question.phase : 0;
  const needFillMissing = Boolean(question && edgesReady && qPhase > 0 && !missingEdgeFilled);
  const ratioReady = Boolean(question && edgesReady && (qPhase === 0 || missingEdgeFilled));
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey: question
      ? (isAutoFlying ? null : !edgesReady ? 'place' : needFillMissing ? (qPhase === 1 ? 'assign_p1' : 'assign_p2') : 'select')
      : null,
    phase: qPhase,
    enabled: gameState === 'playing',
    finalStageKey: 'assign_p2'
  });

  const containerRef = useRef(null);
  const cardBoxRef = useRef(null);
  const svgRef = useRef(null);
  const tokenRefs = useRef({ num: null, den: null });
  const autoFlyTimersRef = useRef([]);
  const assignEdgeRef = useRef(null);
  const targetNumRef = useRef(null);
  const targetDenRef = useRef(null);
  const dragStartRef = useRef(null);
  const prevKeyRef = useRef('');
  const bagRef = useRef({ p0FamBag: [], advFamBag: [], lastHyp: null, lastGivenFunc: null });
  const questionMissedRef = useRef(false);
  const confirmTimerRef = useRef(null);
  const pendingNextRef = useRef(null);
  const justSolvedAtRef = useRef(0);

  const clearAutoFlyTimers = () => {
    autoFlyTimersRef.current.forEach(id => clearTimeout(id));
    autoFlyTimersRef.current = [];
  };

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
    clearAutoFlyTimers();
  }, []);

  // Phase 1 / Phase 2 開場自動定位：頂部已知分數穩穩不動，三角形對應兩邊依序柔和亮起並原地彈入數字
  useEffect(() => {
    clearAutoFlyTimers();
    if (gameState !== 'playing' || !question || question.phase === 0) return;
    let cancelled = false;
    const t1 = setTimeout(() => {
      if (cancelled) return;
      audio.sfxSelect();
      setPlacedTokens(prev => ({ ...prev, num: true }));
    }, 180);
    const t2 = setTimeout(() => {
      if (cancelled) return;
      audio.sfxSelect();
      setPlacedTokens({ num: true, den: true });
      setActiveTargetSlot({ idx: 0, part: 'num' });
    }, 460);
    autoFlyTimersRef.current = [t1, t2];
    return () => {
      cancelled = true;
      clearAutoFlyTimers();
    };
  }, [gameState, question]);


  const nextQuestion = (curProg) => {
    clearAutoFlyTimers();
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    const q = generateLevel6TripleQuestion(phase, prevKeyRef.current, bagRef.current);
    prevKeyRef.current = q.key;
    questionMissedRef.current = false;
    setQuestion(q);
    setPlacedTokens({ num: false, den: false });
    setSelectedTokenKey(phase === 0 ? 'num' : null);
    setMissingEdgeFilled(false);
    setTargetSlots([{ num: null, den: null }, { num: null, den: null }]);
    setActiveTargetSlot({ idx: 0, part: 'num' });
    setWrongSlotKey(null);
    setSolvedOpt(null);
    setWrongEdgeRole(null);
    setConceptTip(null);
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || isAutoFlying || solvedOpt));

  const startGame = () => {
    clearTimeout(confirmTimerRef.current);
    pendingNextRef.current = null;
    prevKeyRef.current = '';
    bagRef.current = { p0FamBag: [], advFamBag: [], lastHyp: null, lastGivenFunc: null };
    questionMissedRef.current = false;
    setFeedbackAnim('');
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => {
    startGame();
  }, []);

  const lv6CoachSteps = useMemo(() => {
    if (guideMode === 'manual') {
      return [
        { desc: '第一階段先點選分子、分母圓幣，再點擊三角形對應邊放置；第二、三階段會自動標邊定位。' },
        { desc: '第二、三階段需先點選數字填入未知第三邊「?」。' },
        { desc: '三邊就緒後，直接點擊三角形上的邊長填入右上「求」的分子與分母！' }
      ];
    }
    if (!edgesReady) {
      return [
        {
          tap: true,
          desc: '分子已亮起！請直接點擊三角形對應邊放置！',
          targets: [
            { target: 'lv6-coin', anchorX: 0.5, anchorY: 0.5, pad: 10, shape: 'circle' },
            { target: 'lv6-tri', anchorX: 0.5, anchorY: 0.5, pad: 36, minW: 230, minH: 200, shape: 'ellipse' }
          ]
        }
      ];
    }
    if (needFillMissing && qPhase === 1) {
      return [
        {
          target: 'lv6-opts',
          anchorX: 0.5,
          anchorY: 0.5,
          pad: 8,
          shape: 'rect',
          tap: false,
          desc: '第二階段起需先求出第三邊！依畢氏算式心算後，請點選數字填入「?」邊。'
        }
      ];
    }
    if (needFillMissing && qPhase === 2) {
      return [
        {
          target: 'lv6-opts',
          anchorX: 0.5,
          anchorY: 0.5,
          pad: 8,
          shape: 'rect',
          tap: false,
          desc: '第三階段隱藏算式提示並翻轉圖形！請純心算第三邊並點選數字填入。'
        }
      ];
    }
    return [
      {
        target: 'lv6-target-frac',
        anchorX: 0.5,
        anchorY: 0.5,
        pad: 10,
        shape: 'rect',
        tap: false,
        placement: 'bottom',
        desc: '三邊已就緒！請直接點擊三角形上的邊長數字填入分子與分母槽。'
      }
    ];
  }, [edgesReady, needFillMissing, guideMode, qPhase]);

  const clientToSvgPt = (clientX, clientY) => {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const size = Math.min(rect.width, rect.height);
    const left = rect.left + (rect.width - size) / 2;
    const top = rect.top + (rect.height - size) / 2;
    return {
      x: ((clientX - left) / size) * 500,
      y: ((clientY - top) / size) * 500
    };
  };

  const findHoverRole = (svgPt) => {
    if (!svgPt || !question) return null;
    let bestRole = null;
    let bestDist = Infinity;
    for (const e of question.edges) {
      const d = Math.hypot(svgPt.x - e.pt.x, svgPt.y - e.pt.y);
      if (d <= 64 && d < bestDist) {
        bestRole = e.role;
        bestDist = d;
      }
    }
    return bestRole;
  };

  const attemptPlaceToken = (tokenKey, targetRole) => {
    if (!question || !tokenKey || !targetRole || (!isRelaxMode && lives <= 0)) return;
    const token = question.knownTokens.find(tk => tk.key === tokenKey);
    if (!token || placedTokens[tokenKey]) return;
    if (targetRole === token.targetRole) {
      audio.sfxSelect();
      if (showGuide) dismissGuide();
      const nextPlaced = { ...placedTokens, [tokenKey]: true };
      setPlacedTokens(nextPlaced);
      const nextAuto = !nextPlaced.num ? 'num' : !nextPlaced.den ? 'den' : null;
      setSelectedTokenKey(nextAuto);
      if (nextPlaced.num && nextPlaced.den) {
        setActiveTargetSlot({ idx: 0, part: 'num' });
      }
      setWrongEdgeRole(null);
      setConceptTip(null);
    } else {
      audio.sfxError();
      const alreadyMissed = questionMissedRef.current;
      questionMissedRef.current = true;
      const gameOver = alreadyMissed ? false : recordWrong({ delayEndMs: 480 }).gameOver;
      const roleNames = { opp: '對邊', adj: '鄰邊', hyp: '斜邊' };
      setWrongEdgeRole(targetRole);
      setConceptTip({
        text: `${question.givenFunc} θ 的${token.label}（${token.val}）應放在「${roleNames[token.targetRole]}」！`,
        id: Date.now()
      });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        setTimeout(() => { setFeedbackAnim(''); setWrongEdgeRole(null); }, 380);
      }
    }
  };

  const attemptFillMissingEdge = (val) => {
    if (gameState !== 'playing' || !question || !needFillMissing || solvedOpt || (!isRelaxMode && lives <= 0)) return;
    const missingEdge = question.edges.find(ed => ed.isMissing);
    if (!missingEdge) return;
    if (showGuide) dismissGuide();
    if (val === missingEdge.val) {
      audio.sfxBonus();
      setMissingEdgeFilled(true);
      setWrongEdgeRole(null);
      setConceptTip(null);
    } else {
      audio.sfxError();
      markRetry();
      setWrongEdgeRole(question.missingRole);
      setConceptTip({
        text: question.phase === 1
          ? `再看看畢氏提示 ${question.pythHint}，算算看未知邊是多少？`
          : '再確認直角三角形的畢氏定理關係（斜邊² = 對邊² + 鄰邊²）！',
        id: Date.now()
      });
      setFeedbackAnim('animate-shake');
      setTimeout(() => { setFeedbackAnim(''); setWrongEdgeRole(null); }, 380);
    }
  };

  const findFirstEmptySlot = (slotsArr) => {
    for (let idx = 0; idx < slotsArr.length; idx++) {
      if (slotsArr[idx].num === null) return { idx, part: 'num' };
      if (slotsArr[idx].den === null) return { idx, part: 'den' };
    }
    return null;
  };

  const attemptFillTargetSlot = (slotRef, val) => {
    if (gameState !== 'playing' || !question || !ratioReady || solvedOpt || (!isRelaxMode && lives <= 0)) return;
    const { idx, part } = slotRef;
    const spec = question.targetSpecs?.[idx];
    if (!spec || targetSlots[idx][part] !== null) return;
    const expected = part === 'num' ? spec.num : spec.den;
    if (val === expected) {
      if (showGuide) dismissGuide();
      const nextSlots = targetSlots.map((s, i) => i === idx ? { ...s, [part]: val } : s);
      setTargetSlots(nextSlots);
      setWrongSlotKey(null);
      setConceptTip(null);
      const nextEmpty = findFirstEmptySlot(nextSlots);
      if (!nextEmpty) {
        justSolvedAtRef.current = Date.now();
        audio.sfxBonus();
        setSolvedOpt(true);
        setFeedbackAnim('animate-correct');
        const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: null });
        setConceptTip({
          node: <SqrtText text={question.tip} className="font-serif font-black" />,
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
        audio.sfxSelect();
        setActiveTargetSlot(nextEmpty);
      }
    } else {
      audio.sfxError();
      const alreadyMissed = questionMissedRef.current;
      questionMissedRef.current = true;
      const gameOver = alreadyMissed ? false : recordWrong({ delayEndMs: 520 }).gameOver;
      const roleNames = { opp: '對邊', adj: '鄰邊', hyp: '斜邊' };
      const expectedRole = part === 'num' ? spec.numRole : spec.denRole;
      setWrongSlotKey(`${idx}-${part}`);
      setConceptTip({
        text: `${spec.func} θ 的${part === 'num' ? '分子' : '分母'}應為「${roleNames[expectedRole]}」，再確認三角形邊長！`,
        id: Date.now()
      });
      setFeedbackAnim('animate-shake');
      if (!gameOver) {
        setTimeout(() => { setFeedbackAnim(''); setWrongSlotKey(null); }, 380);
      }
    }
  };

  const handleEdgeTap = (role) => {
    if (!question) return;
    if (solvedOpt) {
      handleConfirmSkip();
      return;
    }
    if (!edgesReady) {
      if (selectedTokenKey) attemptPlaceToken(selectedTokenKey, role);
      return;
    }
    if (needFillMissing) {
      audio.sfxClick();
      setConceptTip({ text: '請先點選數字填入「?」未知邊！', id: Date.now() });
      return;
    }
    const edge = question.edges.find(ed => ed.role === role);
    if (!edge) return;
    const curSlot = targetSlots[activeTargetSlot.idx]?.[activeTargetSlot.part] === null
      ? activeTargetSlot
      : findFirstEmptySlot(targetSlots);
    if (curSlot) attemptFillTargetSlot(curSlot, edge.val);
  };

  const phase = question?.phase ?? 0;

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-teal-900 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-2.5 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-teal-100 border-4 border-teal-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">📐</div>
            <h2 className="text-2xl font-black text-teal-950 tracking-wide">知一求一聖殿</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              先點選已知的分子和分母，再點選三角形的對應邊，再用<span className="text-teal-600 font-black">畢氏三元數</span>求出另一個三角比！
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

          <div data-lesson="task" ref={cardBoxRef} className={`relative flex-1 min-h-0 bg-white rounded-3xl border-3 border-teal-950 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${solvedOpt ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={phase} labels={['標邊定位 • 顯示第三邊', '自動標邊 • 畢氏算式鷹架', '自動標邊 • 翻轉純心算']} />
            <div data-coach="lv6-clue" className="bg-gradient-to-r from-teal-700 to-emerald-800 min-h-[58px] py-1.5 px-3.5 flex items-center justify-between gap-2 text-white border-b-2 border-teal-950 shrink-0">
              <div className="flex-1 flex items-center justify-center gap-2.5 font-serif font-black text-base sm:text-lg">
                <span className="text-[11px] font-sans bg-white/20 px-2 py-0.5 rounded-lg">已知</span>
                <span>{question.givenFunc} θ =</span>
                <div className="inline-flex flex-col items-center leading-none">
                  {question.knownTokens.map((tk, tIdx) => {
                    const isPlaced = placedTokens[tk.key];
                    const isSel = selectedTokenKey === tk.key;
                    return (
                      <React.Fragment key={tk.key}>
                        {tIdx === 1 && <div className="w-10 h-0.5 bg-white/80 my-1" />}
                        {isPlaced || question.phase > 0 ? (
                          <span
                            ref={(el) => { tokenRefs.current[tk.key] = el; }}
                            className={`min-w-[38px] h-[26px] px-2 rounded-full text-sm font-black inline-flex items-center justify-center transition-colors ${
                              isPlaced
                                ? 'bg-emerald-400/25 border border-emerald-300/70 text-emerald-100'
                                : 'bg-amber-300/25 border border-amber-200/70 text-amber-100'
                            }`}
                          >
                            {tk.val}
                          </span>
                        ) : (
                          <button
                            ref={(el) => { tokenRefs.current[tk.key] = el; }}
                            type="button"
                            data-coach={(!placedTokens.num && tk.key === 'num') || (placedTokens.num && !placedTokens.den && tk.key === 'den') ? 'lv6-coin' : undefined}
                            onClick={() => {
                              if (gameState !== 'playing' || !question || placedTokens[tk.key] || solvedOpt || (!isRelaxMode && lives <= 0)) return;
                              audio.sfxClick();
                              setSelectedTokenKey(prev => prev === tk.key ? null : tk.key);
                            }}
                            className={`min-w-[42px] h-[28px] px-2.5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border-2 text-amber-950 text-base font-black shadow-md cursor-pointer inline-flex items-center justify-center transition-all ${
                              isSel ? 'border-amber-100 ring-2 ring-amber-200 animate-pulse shadow-[0_0_12px_rgba(251,191,36,0.8)]' : 'border-white/75 opacity-80 hover:opacity-100 hover:scale-105'
                            }`}
                          >
                            {tk.val}
                          </button>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <SuccessBadge show={Boolean(solvedOpt)} />
              </span>
            </div>

            {/* 繪圖區頂部：滿寬大字體「知一求二」雙比值直式分數填空列（grid-cols-2 零位移＋每組獨立打勾 ✓） */}
            <div data-coach="lv6-target-frac" className="bg-teal-50/90 border-b border-teal-200/90 px-2 py-2 shrink-0 grid grid-cols-2 divide-x divide-teal-200 items-center">
              {question.targetSpecs.map((spec, idx) => {
                const slotPair = targetSlots[idx] || { num: null, den: null };
                const isPairDone = slotPair.num !== null && slotPair.den !== null;
                return (
                  <div key={spec.func} className={`flex items-center justify-center gap-1.5 font-serif font-black text-base sm:text-lg transition-opacity ${ratioReady || isPairDone ? 'opacity-100' : 'opacity-65'}`}>
                    <span className={isPairDone ? 'text-emerald-700' : 'text-teal-900'}>{spec.func} θ =</span>
                    <div className="inline-flex flex-col items-center leading-none">
                      {['num', 'den'].map((part, pIdx) => {
                        const val = slotPair[part];
                        const isFilled = val !== null;
                        const isFocused = ratioReady && !solvedOpt && activeTargetSlot.idx === idx && activeTargetSlot.part === part && !isFilled;
                        const isWrong = wrongSlotKey === `${idx}-${part}`;
                        return (
                          <React.Fragment key={part}>
                            {pIdx === 1 && <div className={`w-12 h-[2px] my-1 transition-colors ${isPairDone ? 'bg-emerald-500' : 'bg-slate-500'}`} />}
                            <button
                              type="button"
                              onClick={() => {
                                if (!ratioReady || isFilled || solvedOpt) return;
                                audio.sfxClick();
                                setActiveTargetSlot({ idx, part });
                              }}
                              className={`w-[50px] h-[28px] px-1 rounded-lg border-2 font-black inline-flex items-center justify-center transition-colors ${
                                isFilled
                                  ? 'border-emerald-500 bg-emerald-100 text-emerald-900 text-base shadow-sm'
                                  : isWrong
                                  ? 'border-rose-500 bg-rose-100 text-rose-800 text-xs font-sans animate-shake'
                                  : isFocused
                                  ? 'border-amber-400 bg-amber-100 text-amber-900 text-xs font-sans animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                                  : 'border-dashed border-slate-300 bg-white text-slate-400 text-xs font-sans'
                              }`}
                              aria-label={`${spec.func} ${part === 'num' ? '分子槽' : '分母槽'}`}
                            >
                              {isFilled ? val : (part === 'num' ? '分子' : '分母')}
                            </button>
                          </React.Fragment>
                        );
                      })}
                    </div>
                    <span className="w-5 h-5 inline-flex items-center justify-center shrink-0">
                      {isPairDone && (
                        <span className="w-5 h-5 rounded-full bg-emerald-500 text-white text-[11px] font-sans font-black inline-flex items-center justify-center shadow-sm animate-jelly">✓</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            <div data-board="main" onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-white flex flex-col items-center justify-between overflow-hidden">
              <HintBanner tip={conceptTip} />
              {!edgesReady && phase === 0 && (
                <div className="pointer-events-none absolute top-2 inset-x-0 flex justify-center z-10">
                  <span className="text-[11px] font-black text-teal-800 bg-teal-50/95 border border-teal-200 px-3 py-0.5 rounded-full shadow-sm">
                    {selectedTokenKey ? `點擊三角形對應邊放入${selectedTokenKey === 'num' ? '分子' : '分母'}` : '先點選數字，再點三角形對應邊'}
                  </span>
                </div>
              )}
              <svg ref={svgRef} viewBox="0 0 500 500" className="w-full flex-1 min-h-0 object-contain drop-shadow-md select-none">
                <TriangleBlueprintBg id="triGridLv6" />
                <polygon data-coach="lv6-tri" points={`${question.pts.P1.x},${question.pts.P1.y} ${question.pts.P2.x},${question.pts.P2.y} ${question.pts.P3.x},${question.pts.P3.y}`} fill="#f0fdfa" stroke="none" />
                <polygon points={question.rightAngleSquare} fill="#f1f5f9" stroke="#94a3b8" strokeWidth="2.5" />
                <TriangleAngleArc d={question.arcPath} />

                {question.edges.map((e, i) => {
                  const matchingToken = question.knownTokens.find(tk => tk.targetRole === e.role);
                  const isPlaced = matchingToken ? placedTokens[matchingToken.key] : false;
                  const isWrongEdge = wrongEdgeRole === e.role;
                  const showSolvedMissing = e.isMissing && (Boolean(solvedOpt) || missingEdgeFilled || (edgesReady && phase === 0));
                  const strokeCol = isWrongEdge
                    ? '#ef4444'
                    : isPlaced || showSolvedMissing
                    ? '#059669'
                    : e.isMissing
                    ? '#e11d48'
                    : '#3b82f6';
                  return (
                    <g
                      key={i} data-placed={isPlaced || showSolvedMissing}
                      className={(!edgesReady && selectedTokenKey) || (ratioReady && !solvedOpt) ? 'cursor-pointer' : ''}
                      onClick={(ev) => { ev.stopPropagation(); handleEdgeTap(e.role); }}
                    >
                      <line x1={e.p1.x} y1={e.p1.y} x2={e.p2.x} y2={e.p2.y} stroke={strokeCol} strokeWidth="12" strokeLinecap="round" />
                      <line x1={e.p1.x} y1={e.p1.y} x2={e.p2.x} y2={e.p2.y} stroke="transparent" strokeWidth="44" strokeLinecap="round" />
                    </g>
                  );
                })}

                <TriangleJointDots pts={question.pts} />
                <text x={question.thetaPt.x} y={question.thetaPt.y} fill="#b45309" fontSize="26" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif drop-shadow pointer-events-none">θ</text>

                {question.edges.map((e, i) => {
                  const matchingToken = question.knownTokens.find(tk => tk.targetRole === e.role);
                  const isPlaced = matchingToken ? placedTokens[matchingToken.key] : false;
                  const isWrongEdge = wrongEdgeRole === e.role;
                  const showMissingVal = e.isMissing && (Boolean(solvedOpt) || missingEdgeFilled || (edgesReady && phase === 0));
                  const isMissingTarget = e.isMissing && needFillMissing;
                  const showPythHint = isMissingTarget && phase === 1;
                  const radicandText = showPythHint ? question.pythHint.replace(/^√\(/, '').replace(/\)$/, '').replace(/([+-])/g, ' $1 ') : '';
                  const hintHalfW = radicandText ? Math.max(58, Math.round(radicandText.length * 5.6 + 22)) : 58;
                  const hintX = Math.max(hintHalfW + 8, Math.min(500 - hintHalfW - 8, e.pt.x));
                  const hintY = Math.min(474, e.pt.y + 42);

                  let displayLabel = '';
                  if (isPlaced) displayLabel = String(e.val);
                  else if (showMissingVal) displayLabel = String(e.val);
                  else if (isMissingTarget) displayLabel = '?';

                  const fillCol = isWrongEdge
                    ? '#fef2f2'
                    : isMissingTarget
                    ? '#fef3c7'
                    : (isPlaced || showMissingVal)
                    ? '#ecfdf5'
                    : '#ffffff';
                  const strokeCol = isWrongEdge
                    ? '#ef4444'
                    : isMissingTarget
                    ? '#d97706'
                    : (isPlaced || showMissingVal)
                    ? '#059669'
                    : '#94a3b8';
                  const textCol = (isPlaced || showMissingVal) ? '#047857' : isMissingTarget ? '#b45309' : '#be123c';

                  return (
                    <g
                      key={i}
                      ref={isMissingTarget ? assignEdgeRef : undefined}
                      className={(!edgesReady && selectedTokenKey) || (ratioReady && !solvedOpt) ? 'cursor-pointer' : 'pointer-events-none'}
                      onClick={(ev) => { ev.stopPropagation(); handleEdgeTap(e.role); }}
                    >
                      <circle
                        cx={e.pt.x}
                        cy={e.pt.y}
                        r="23"
                        fill={fillCol}
                        stroke={strokeCol}
                        strokeWidth="3.5"
                        strokeDasharray={(isPlaced || showMissingVal) ? 'none' : '5 4'}
                        className={isMissingTarget ? 'animate-light-breath' : ''}
                      />
                      {displayLabel && (
                        <text x={e.pt.x} y={e.pt.y + 1} fill={textCol} fontSize="19" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif">
                          {displayLabel}
                        </text>
                      )}
                      {showPythHint && (
                        <g transform={`translate(${hintX}, ${hintY})`}>
                          <rect x={-hintHalfW} y="-16" width={hintHalfW * 2} height="32" rx="11" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2.2" />
                          <path
                            d={`M ${-hintHalfW + 10} 2 L ${-hintHalfW + 13} 0 L ${-hintHalfW + 16.5} 8 L ${-hintHalfW + 22} -10 L ${hintHalfW - 10} -10`}
                            fill="none"
                            stroke="#92400e"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <text x="11" y="2" fill="#92400e" fontSize="16" fontWeight="900" textAnchor="middle" dominantBaseline="middle" className="font-serif">
                            {radicandText}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* 統一貼底滿寬深色機台條（對齊 Lv.2/3/15~18，不遮圖且階段切換 0px 零位移） */}
            <div className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2 shrink-0">
              {needFillMissing ? (
                <div
                  data-coach="lv6-opts"
                  onClick={(e) => e.stopPropagation()}
                  className="h-[46px] flex items-center justify-center gap-1.5"
                >
                  {question.numOptions.map((numVal) => (
                    <button
                      key={numVal}
                      type="button"
                      onClick={() => { audio.init(); attemptFillMissingEdge(numVal); }}
                      className="flex-1 min-w-0 h-full rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-serif font-black text-base sm:text-lg shadow active:scale-95 select-none cursor-pointer flex items-center justify-center transition-transform hover:brightness-105"
                    >
                      {numVal}
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  onClick={solvedOpt ? handleConfirmSkip : undefined}
                  className={`h-[46px] flex items-center justify-center text-xs sm:text-sm font-bold transition-colors ${
                    solvedOpt ? 'text-emerald-300 cursor-pointer' : 'text-slate-300'
                  }`}
                >
                  {solvedOpt
                    ? '✓ 雙比值完成！輕點畫板繼續 ▸'
                    : !edgesReady
                    ? (question.phase > 0 ? '✨ 正在自動標示已知兩邊…' : '👆 先將已知數字放入三角形對應邊')
                    : '👆 點擊三角形邊長數字，填入兩組三角比'}
                </div>
              )}
            </div>
          </div>
          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !solvedOpt)}
            mode={guideMode || 'spotlight'}
            steps={lv6CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={6} practiceSec={practiceSec}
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
          accentClass="text-teal-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level06 };
