import React, { useEffect, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { FracText, SqrtText } from '../../components/MathText.jsx';
import { SvgSqrtLabel } from '../../components/SvgSqrtLabel.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { shuffle } from '../../utils/shuffle.js';
import { LV18_SURVEY_POOLS } from './Level18Questions.js';

function SurveyTriangle({question:q, solvedAns}) {
  const [a,b,c] = q.pts;
  const sine = q.law === 'sine';
  const gold = '#fde047', sky = '#7dd3fc', green = '#6ee7b7';
  const edge = ([x1,y1],[x2,y2],color) =>
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth="4" />;
  const label = (x,y,value,color) =>
    <text x={x} y={y} fill={color} stroke="#0e1a33" strokeWidth="3" paintOrder="stroke"
      fontSize="15" fontWeight="900" textAnchor="middle" dominantBaseline="middle">{value}</text>;
  const angle = ([x,y],start,value,color) => {
    const t1=Math.atan2(start[1]-y,start[0]-x), t2=t1+value*Math.PI/180;
    const point=t => [x+30*Math.cos(t),y+30*Math.sin(t)];
    const mid=(t1+t2)/2;
    const distance=value===30?68:50;
    return <>
      <path d={`M ${point(t1)} A 30 30 0 0 1 ${point(t2)}`} fill="none" stroke={color} strokeWidth="2.5" />
      {label(x+distance*Math.cos(mid),y+distance*Math.sin(mid),value+'°',color)}
    </>;
  };
  const bx=(b[0]+c[0])/2, by=(b[1]+c[1])/2;
  return <g data-survey={q.id}>
    {q.pts.map(([x,y],i) => (
      <g key={i} transform={`translate(${x},${y}) rotate(${i*55})`}>
        <path d="M -24,4 C -26,-10 -12,-20 4,-17 C 18,-15 26,-4 22,9 C 17,20 -16,20 -24,4 Z"
          transform="scale(1.22)" fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="3 4" opacity=".46" />
        <path d="M -24,4 C -26,-10 -12,-20 4,-17 C 18,-15 26,-4 22,9 C 17,20 -16,20 -24,4 Z"
          fill={i===2?'#78350f':'#065f46'} fillOpacity=".65" stroke={i===2?gold:green} strokeWidth="1.4" />
      </g>
    ))}
    <polygon points={q.pts.join(' ')} fill="rgba(56,189,248,0.11)" stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="5 4" />
    {edge(a,b,solvedAns && !sine ? green : gold)}
    {edge(b,c,sine ? (solvedAns ? green : sky) : '#2dd4bf')}
    {sine ? <>
      {angle(a,c,q.angA,sky)}
      {solvedAns
        ? <SvgSqrtLabel x={bx+45} y={by} anchor="middle" baseline="middle" fill={green} stroke="none" text={solvedAns+'m'} fontSize={15} />
        : label(bx+39,by,'BC = ?',sky)}
    </> : <>
      {edge(a,c,'#2dd4bf')}
      {label((a[0]+c[0])/2-31,by-9,q.pa+'m','#99f6e4')}
      {label(bx+31,by-9,q.pb+'m','#99f6e4')}
    </>}
    {angle(c,b,sine?q.angC:q.deg,gold)}
    {label((a[0]+b[0])/2,a[1]+27,sine?q.ab+'m':solvedAns?'AB = '+solvedAns+'m':'AB = ?',solvedAns&&!sine?green:gold)}
    {q.pts.map(([x,y],i) => (
      <g key={i}>
        <circle cx={x} cy={y} r="11.5" fill={i===2?'#b45309':'#047857'} stroke="white" strokeWidth="2" />
        <text x={x} y={y+4.5} fill="white" fontSize="13" fontWeight="900" textAnchor="middle">{(sine?'ABC':'ABP')[i]}</text>
      </g>
    ))}
  </g>;
}

const Level18 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [2, 4, 6];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  const [beamDep, setBeamDep] = useState(15); // P0 探照燈俯角 (15..75)
  const [jeepX, setJeepX] = useState(24); // P1 測繪車位置 (24 -> 201，精準 30° -> 60°)
  const [targetFound, setTargetFound] = useState(false); // P0/P1 定位鎖定；P2 選對定理
  const [p1Step, setP1Step] = useState(0); // P1 分段推導：0 未定位 | 1 問外角頂角 30° | 2 問等腰斜邊 | 3 問塔高 h
  const [wrongLaw, setWrongLaw] = useState(null);
  const [wrongSubOpt, setWrongSubOpt] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [solvedAns, setSolvedAns] = useState(null);
  const [wrongOpt, setWrongOpt] = useState(null);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');

  const qPhase = question ? question.phase : 0;
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey: question ? (targetFound ? 'calc' : (qPhase === 2 ? 'pick_law' : question.scene)) : null,
    phase: qPhase,
    enabled: gameState === 'playing',
    finalStageKey: 'calc'
  });

  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const bagRefs = useRef({ 0: [], 1: [], 2: [] });
  const isDraggingRef = useRef(false);
  const questionMissedRef = useRef(false);
  const pendingNextRef = useRef(null);
  const justSolvedAtRef = useRef(0);

  useEffect(() => { isDraggingRef.current = isDragging; }, [isDragging]);
  useEffect(() => {
    const preventTouchScroll = (e) => { if (isDraggingRef.current) e.preventDefault(); };
    document.addEventListener('touchmove', preventTouchScroll, { passive: false });
    return () => document.removeEventListener('touchmove', preventTouchScroll);
  }, []);

  const handleConfirmSkip = () => {
    if (!pendingNextRef.current) return;
    if (Date.now() - justSolvedAtRef.current < 260) return;
    const fn = pendingNextRef.current;
    pendingNextRef.current = null;
    audio.sfxClick();
    fn();
  };

  const nextQuestion = (curProg) => {
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    if (!bagRefs.current[phase] || bagRefs.current[phase].length === 0) {
      if (phase === 2) {
        // P2 固定保證 1 題正弦測距 ＋ 1 題餘弦測距（隨機順序）
        const sinePool = shuffle(LV18_SURVEY_POOLS[2].filter(q => q.law === 'sine'));
        const cosPool = shuffle(LV18_SURVEY_POOLS[2].filter(q => q.law === 'cos'));
        bagRefs.current[2] = shuffle([sinePool[0], cosPool[0]]);
      } else {
        bagRefs.current[phase] = shuffle([...LV18_SURVEY_POOLS[phase]]);
      }
    }
    const raw = bagRefs.current[phase].shift();
    questionMissedRef.current = false;
    setQuestion({
      ...raw,
      phase,
      shuffledOpts: shuffle([...raw.opts]),
      shuffledHypOpts: raw.hypOpts ? shuffle([...raw.hypOpts]) : []
    });
    setBeamDep(raw.targetDep === 30 ? 65 : 18);
    setJeepX(24);
    setTargetFound(false);
    setP1Step(0);
    setWrongLaw(null);
    setWrongSubOpt(null);
    setSolvedAns(null);
    setWrongOpt(null);
    setConceptTip(null);
    pendingNextRef.current = null;
  };

  const startGame = () => {
    bagRefs.current = { 0: [], 1: [], 2: [] };
    setFeedbackAnim('');
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => { startGame(); }, []);

  // P0 探照燈拖曳掃描海面（塔頂 (50, 38)，海面 y=186）
  const updateSearchlight = (clientX, clientY) => {
    if (!svgRef.current || !question || question.scene !== 'searchlight' || targetFound) return;
    const ctm = svgRef.current.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const sx = inv.a * clientX + inv.c * clientY + inv.e;
    const sy = inv.b * clientX + inv.d * clientY + inv.f;
    const dx = Math.max(8, sx - 50);
    const dy = Math.max(8, sy - 38);
    const rawDep = Math.round(Math.atan2(dy, dx) * (180 / Math.PI));
    const clamped = Math.max(15, Math.min(75, rawDep));
    setBeamDep(clamped);
    if (Math.abs(clamped - question.targetDep) <= 4) {
      setBeamDep(question.targetDep);
      setTargetFound(true);
      setIsDragging(false);
      audio.sfxBonus();
      setConceptTip(null);
    }
  };

  // P1 測繪車前進拖曳（x: 24 -> 201，塔頂 (290, 32)，精準 30° -> 60°）
  const updateJeep = (clientX, clientY) => {
    if (!svgRef.current || !question || question.scene !== 'jeep' || targetFound) return;
    const ctm = svgRef.current.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const sx = inv.a * clientX + inv.c * clientY + inv.e;
    const clamped = Math.max(24, Math.min(201, Math.round(sx)));
    setJeepX(clamped);
    if (clamped >= 193) {
      setJeepX(201);
      setTargetFound(true);
      setP1Step(1);
      setIsDragging(false);
      audio.sfxBonus();
      setConceptTip(null);
    }
  };

  // P1 分段推導處理（Step 1 問外角頂角 30° → Step 2 問等腰斜邊，答錯溫和提示不扣心）
  const handleP1SubPick = (val) => {
    if (gameState !== 'playing' || !question || question.scene !== 'jeep' || solvedAns) return;
    if (showGuide) dismissGuide(false);
    audio.init();
    if (p1Step === 1) {
      if (val === '30°') {
        audio.sfxBonus();
        setP1Step(2);
        setWrongSubOpt(null);
        setConceptTip(null);
      } else {
        audio.sfxError();
        setWrongSubOpt(val);
        setConceptTip({ text: '外角定理：60° = 30° + 頂角 ⇒ 頂角 = 60° − 30° = 30°！', id: Date.now() });
        setFeedbackAnim('animate-shake');
        setTimeout(() => { setFeedbackAnim(''); setWrongSubOpt(null); }, 360);
      }
    } else if (p1Step === 2) {
      if (val === String(question.walkDist)) {
        audio.sfxBonus();
        setP1Step(3);
        setWrongSubOpt(null);
        setConceptTip(null);
      } else {
        audio.sfxError();
        setWrongSubOpt(val);
        setConceptTip({ text: `外側三角形兩底角皆為 30°（等腰），故內側斜邊 ＝ 前進距離 ${question.walkDist}m！`, id: Date.now() });
        setFeedbackAnim('animate-shake');
        setTimeout(() => { setFeedbackAnim(''); setWrongSubOpt(null); }, 360);
      }
    }
  };

  // P2 Step 1：3 秒選定理（正弦 vs 餘弦，答錯溫和提示不扣心）
  const handlePickLaw = (pickedLaw) => {
    if (gameState !== 'playing' || !question || qPhase !== 2 || targetFound || solvedAns) return;
    if (showGuide) dismissGuide(false);
    audio.init();
    if (pickedLaw === question.law) {
      audio.sfxBonus();
      setTargetFound(true);
      setWrongLaw(null);
      setConceptTip(null);
    } else {
      audio.sfxError();
      setWrongLaw(pickedLaw);
      setConceptTip({
        text: question.law === 'sine'
          ? '這題已知「一組對邊與對角（AB 與 ∠C）」，適合用「正弦定理」喔！'
          : '這題已知「兩鄰邊與一夾角（PA、PB 與 ∠P）」，適合用「餘弦定理」喔！',
        id: Date.now()
      });
      setFeedbackAnim('animate-shake');
      setTimeout(() => { setFeedbackAnim(''); setWrongLaw(null); }, 380);
    }
  };

  const handleScenePointerDown = (e) => {
    if (solvedAns) { handleConfirmSkip(); return; }
    if (!question || targetFound || qPhase === 2 || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide(false);
    e.preventDefault();
    audio.init();
    setIsDragging(true);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
    if (question.scene === 'searchlight') updateSearchlight(e.clientX, e.clientY);
    else if (question.scene === 'jeep') updateJeep(e.clientX, e.clientY);
  };

  const handleScenePointerMove = (e) => {
    if (!isDragging || targetFound || !question) return;
    if (question.scene === 'searchlight') updateSearchlight(e.clientX, e.clientY);
    else if (question.scene === 'jeep') updateJeep(e.clientX, e.clientY);
  };

  const handleScenePointerUp = (e) => {
    if (!isDragging) return;
    setIsDragging(false);
    try { e?.currentTarget?.releasePointerCapture?.(e.pointerId); } catch (_) {}
  };

  const handleSubmitAns = (val) => {
    if (gameState !== 'playing' || !targetFound || !question || solvedAns || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide(false);
    if (val === question.ans) {
      audio.sfxBonus();
      justSolvedAtRef.current = Date.now();
      setSolvedAns(val);
      setFeedbackAnim('animate-correct');
      const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: null });
      setConceptTip({
        tone: 'success',
        canSkip: true,
        skipLabel: completed ? '輕點查看結算 ▸' : '輕點繼續 ▸',
        node: <SqrtText text={question.formula} className="font-serif font-black" />,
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
      const alreadyMissed = questionMissedRef.current;
      questionMissedRef.current = true;
      const { gameOver } = alreadyMissed ? { gameOver: false } : recordWrong({ delayEndMs: 460 });
      setWrongOpt(val);
      setConceptTip({
        text: question.scene === 'jeep'
          ? `外側 30°-30° 等腰 ⇒ 內側斜邊 = ${question.walkDist}m，塔高 h = ${question.walkDist} · sin 60°！`
          : question.scene === 'sea_sine'
          ? `正弦定理：BC / sin ${question.angA}° = ${question.ab} / sin ${question.angC}°`
          : question.scene === 'sea_cos'
          ? `餘弦定理：AB² = ${question.pa}² + ${question.pb}² − 2·${question.pa}·${question.pb}·cos ${question.deg}°`
          : `俯角 ${question.targetDep}° ＝ 小船仰角 ${question.targetDep}°，由直角三角形對邊 ${question.towerH}m 求鄰邊水平距離 d！`,
        id: Date.now()
      });
      setFeedbackAnim('animate-shake');
      if (!gameOver) setTimeout(() => { setFeedbackAnim(''); setWrongOpt(null); }, 360);
    }
  };

  // 計算探照燈光束精準射線端點（塔頂 (50, 38)，海面 y=186；淺角度未達海面前直達右邊界 x=340，絕不折彎光束導致與俯角扇形錯位）
  const beamRad = (beamDep * Math.PI) / 180;
  const rawBeamHitX = 50 + (186 - 38) / Math.tan(beamRad);
  const beamEndX = rawBeamHitX <= 340 ? rawBeamHitX : 340;
  const beamEndY = rawBeamHitX <= 340 ? 186 : 38 + (340 - 50) * Math.tan(beamRad);
  const coneSpreadX = rawBeamHitX <= 340 ? 22 : 0;
  const coneSpreadY = rawBeamHitX <= 340 ? 0 : 18;
  // 計算測繪車當前仰角（塔頂 (290, 32), 地面 y=186，x=24 時精準 30°，x=201 時精準 60°）
  const jeepElevDeg = Math.round(Math.atan2(186 - 32, Math.max(10, 290 - jeepX)) * (180 / Math.PI));

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'playing' && question && (
        <div onClick={handleConfirmSkip} className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
          <GameHUD
            progress={progress} starsThreshold={starsThreshold} lives={lives} maxLives={maxLives}
            healStreak={healStreak} healTarget={healTarget} onManualEnd={finishNow} onOpenGuide={openGuide}
          />

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-cyan-900 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${solvedAns ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={qPhase} labels={['暗夜燈塔探照燈 • 掃描海面鎖定俯角', '巡航測繪車 • 頂角 → 等腰斜邊 → 塔高', '暗夜海圖群島 • 選定理並隔海測距']} />

            {/* 置頂清爽指令列（對齊 Lv.6/9/10/15~17 規格） */}
            <div data-coach="lv18-prompt" className="bg-gradient-to-r from-slate-900 via-cyan-950 to-indigo-950 min-h-[46px] px-3 py-1.5 flex justify-between items-center gap-2 text-white border-b-2 border-cyan-500/60 shrink-0">
              <div className="flex-1 text-center font-black text-xs sm:text-sm text-cyan-50 leading-snug">
                {!targetFound && question.scene === 'searchlight'
                  ? `燈塔高 ${question.towerH}m • 拖曳探照燈光束照亮海面小船！`
                  : !targetFound && question.scene === 'jeep'
                  ? `拖曳測繪車向右前進 ${question.walkDist}m，直到仰角升至 60°！`
                  : !targetFound && qPhase === 2
                  ? '觀察群島已知條件：該啟動「正弦定理」還是「餘弦定理」？'
                  : question.scene === 'searchlight'
                  ? `已鎖定小船！求小船離燈塔底的水平距離 d`
                  : question.scene === 'jeep'
                  ? (p1Step === 1
                      ? '步驟 ①：依外角定理（60° = 30° + 頂角），選出外側三角形頂角！'
                      : p1Step === 2
                      ? `步驟 ②：外側 30° = 30°（等腰），內側斜邊長等於多少？`
                      : `步驟 ③：已知斜邊 ${question.walkDist}m 與仰角 60°，求出高塔高度 h！`)
                  : question.scene === 'sea_sine'
                  ? `已啟動正弦定理！依算式求出島距 BC`
                  : `已啟動餘弦定理！依算式求出兩島距 AB`}
              </div>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <SuccessBadge show={Boolean(solvedAns)} />
              </span>
            </div>

            {/* 繪圖區頂部：滿寬課本式引導算式＋所求目標列 */}
            <div className="bg-cyan-50/95 border-b border-cyan-200/90 px-2.5 py-2 shrink-0 flex items-center justify-center flex-wrap gap-x-2 gap-y-1 font-serif font-black text-sm sm:text-base text-slate-800">
              {question.scene === 'searchlight' && (
                <>
                  {targetFound ? (
                    <span className="inline-flex items-center gap-1.5 text-cyan-900">
                      <span className="font-mono text-xs sm:text-sm">tan {question.targetDep}° =</span>
                      <FracText value={`${question.towerH}/d`} size="sm" barClass="bg-cyan-800" />
                      <span className="text-slate-400">⇒</span>
                      <span className="font-mono">d =</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-sans font-bold text-cyan-800">
                      <span>塔高 {question.towerH}m •</span>
                      <span className="font-serif font-black text-sm sm:text-base text-slate-800">水平船距 d =</span>
                    </span>
                  )}
                  <span className={`min-w-[72px] h-[30px] px-2 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm sm:text-base transition-colors ${
                    solvedAns
                      ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                      : targetFound
                      ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                      : 'border-dashed border-slate-300 bg-white text-slate-400 font-sans text-xs'
                  }`}>
                    {solvedAns ? <><SqrtText text={solvedAns} /><span className="text-xs ml-0.5">m</span></> : targetFound ? '? m' : '先掃描'}
                  </span>
                </>
              )}
              {question.scene === 'jeep' && (
                <>
                  {!targetFound ? (
                    <span className="text-xs sm:text-sm font-sans font-bold text-cyan-800 whitespace-nowrap">前進 {question.walkDist}m • 塔高 h =</span>
                  ) : p1Step === 1 ? (
                    <span className="text-xs sm:text-sm font-sans font-bold text-amber-900 whitespace-nowrap">60° = 30° + 頂角 ⇒ 頂角 =</span>
                  ) : p1Step === 2 ? (
                    <span className="text-xs sm:text-sm font-sans font-bold text-amber-900 whitespace-nowrap">30° = 30°（等腰）⇒ 斜邊 =</span>
                  ) : (
                    <span className="text-sm sm:text-base font-mono font-black text-cyan-900 whitespace-nowrap">h = {question.walkDist} × sin 60° =</span>
                  )}
                  <span className={`min-w-[70px] h-[30px] px-2 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm sm:text-base transition-colors ${
                    solvedAns
                      ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                      : targetFound
                      ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                      : 'border-dashed border-slate-300 bg-white text-slate-400 font-sans text-xs'
                  }`}>
                    {solvedAns
                      ? <><SqrtText text={solvedAns} /><span className="text-xs ml-0.5">m</span></>
                      : !targetFound
                      ? '先定位'
                      : p1Step === 1
                      ? '?°'
                      : '? m'}
                  </span>
                </>
              )}
              {qPhase === 2 && (
                question.scene === 'sea_sine' ? (
                  <div className="flex items-center justify-center flex-wrap gap-x-2 gap-y-1">
                    {targetFound && (
                      <div className="inline-flex items-center gap-1.5 text-indigo-900 bg-indigo-50/90 border border-indigo-200 px-2.5 py-0.5 rounded-xl">
                        <FracText value={`BC/sin ${question.angA}°`} size="sm" barClass="bg-indigo-700" />
                        <span className="text-slate-400">=</span>
                        <FracText value={`${question.ab}/sin ${question.angC}°`} size="sm" barClass="bg-indigo-700" />
                      </div>
                    )}
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span>{targetFound ? '⇒ BC =' : '求島距 BC ='}</span>
                      <span className={`min-w-[72px] h-[30px] px-2 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm sm:text-base transition-colors ${
                        solvedAns
                          ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                          : targetFound
                          ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                          : 'border-dashed border-slate-300 bg-white text-slate-400 font-sans text-xs'
                      }`}>
                        {solvedAns ? <><SqrtText text={solvedAns} /><span className="text-xs ml-0.5">m</span></> : targetFound ? '? m' : '先選定理'}
                      </span>
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 w-full">
                    {targetFound && (
                      <div className="text-xs sm:text-sm font-mono font-black text-indigo-900 bg-indigo-50/90 border border-indigo-200 px-2.5 py-0.5 rounded-lg whitespace-nowrap">
                        {question.eqHint}
                      </div>
                    )}
                    <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span>{targetFound ? '⇒ AB =' : '求兩島距 AB ='}</span>
                      <span className={`min-w-[72px] h-[30px] px-2 rounded-xl border-2 inline-flex items-center justify-center font-mono text-sm sm:text-base transition-colors ${
                        solvedAns
                          ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                          : targetFound
                          ? 'border-amber-400 bg-amber-100 text-amber-900 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.55)]'
                          : 'border-dashed border-slate-300 bg-white text-slate-400 font-sans text-xs'
                      }`}>
                        {solvedAns ? <><SqrtText text={solvedAns} /><span className="text-xs ml-0.5">m</span></> : targetFound ? '? m' : '先選定理'}
                      </span>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* 暗夜實景互動畫板（解除 max-w-[440px] 限制＋緊湊 viewBox 放大三角形） */}
            <div data-board="main" className="relative w-full flex-1 min-h-0 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 flex items-center justify-center overflow-hidden px-1 py-0.5">
              <HintBanner tip={conceptTip} />

              {question.scene === 'searchlight' && (
                <svg
                  ref={svgRef}
                  data-coach="lv18-scene"
                  viewBox="0 0 340 226"
                  onPointerDown={handleScenePointerDown}
                  onPointerMove={handleScenePointerMove}
                  onPointerUp={handleScenePointerUp}
                  onPointerCancel={handleScenePointerUp}
                  className={`w-full h-full object-contain select-none touch-none ${!targetFound ? 'cursor-crosshair' : 'cursor-pointer'}`}
                >
                  {/* 夜空星點與深藍海面 */}
                  {[[105,16],[172,14],[244,24],[308,16],[220,40],[316,50]].map(([sx,sy],i) => (
                    <circle key={i} cx={sx} cy={sy} r="1.4" fill="#e0f2fe" opacity="0.65" />
                  ))}
                  <rect x="0" y="186" width="340" height="40" fill="#0c4a6e" opacity="0.72" />
                  <line x1="0" y1="186" x2="340" y2="186" stroke="#38bdf8" strokeWidth="1.6" opacity="0.65" />

                  <g pointerEvents="none">
                    {Array.from({length:20},(_,i)=><path key={i} className="wave-glint"
                      d={`M${(i*73)%315} ${192+i*13%32}h${8+i%4*4}`}
                      stroke="#91e6f8" strokeWidth="1.2" opacity=".32" style={{animationDelay: -i*.47+'s'}} />)}
                    <path d="M43 188h14l9 37H31Z" fill="#fbd778" opacity=".14"/>
                    <circle cx="50" cy="38" r="22" fill="#fff6ac" opacity=".09" />
                  </g>
                  {/* 燈塔剪影（鎖定後淡化退居背景，突顯中央幾何直角三角形） */}
                  <polygon
                    points="36,186 43,46 57,46 64,186"
                    fill="#334155" stroke="#64748b" strokeWidth="1.4"
                    opacity={targetFound ? 0.32 : 0.85}
                  />
                  <path d="M36 29L50 18 64 29ZM37 49H63M47 76H53M46 101H53" stroke="#94c6e7" fill="#53689a" strokeWidth="2" opacity={targetFound ? .38:1} />
                  <rect x="41" y="29" width="18" height="16" rx="3" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.8" />
                  <text x="22" y="118" fill="#7dd3fc" fontSize="13.5" fontWeight="900" textAnchor="middle" className="font-mono">{question.towerH}m</text>

                  {/* 水平視線虛線（明確定義俯角基準） */}
                  <line x1="50" y1="38" x2="328" y2="38" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="5 4" opacity="0.7" />

                  {/* 探照燈寬幅金色光錐（與俯角扇形嚴格共線） */}
                  <polygon
                    points={targetFound
                      ? `50,38 ${Math.max(62, question.boatX - 22)},186 ${Math.min(340, question.boatX + 22)},186`
                      : `50,38 ${(beamEndX - coneSpreadX).toFixed(1)},${(beamEndY - coneSpreadY).toFixed(1)} ${(beamEndX + coneSpreadX).toFixed(1)},${(beamEndY + coneSpreadY).toFixed(1)}`}
                    fill={targetFound ? 'rgba(52,211,153,0.18)' : 'rgba(253,224,71,0.22)'}
                  />

                  {/* 鎖定瞬間顯影：完整放大版幾何直角三角形 */}
                  {targetFound && (
                    <g>
                      <polygon points={`50,38 50,186 ${question.boatX},186`} fill="rgba(56,189,248,0.13)" />
                      <line x1="50" y1="38" x2="50" y2="186" stroke="#38bdf8" strokeWidth="3.4" strokeLinecap="round" />
                      <polyline points="50,173 63,173 63,186" fill="none" stroke="#38bdf8" strokeWidth="2.4" />
                      <line x1="52" y1="186" x2={question.boatX - 2} y2="186" stroke="#34d399" strokeWidth="3.8" />
                      <polygon points="50,186 59,182 59,190" fill="#34d399" />
                      <polygon points={`${question.boatX},186 ${question.boatX - 9},182 ${question.boatX - 9},190`} fill="#34d399" />
                      {(() => {
                        const rA = 38;
                        const rad = (question.targetDep * Math.PI) / 180;
                        const ax = question.boatX - rA * Math.cos(rad);
                        const ay = 186 - rA * Math.sin(rad);
                        return (
                          <>
                            <path
                              d={`M ${question.boatX} 186 L ${question.boatX - rA} 186 A ${rA} ${rA} 0 0 1 ${ax.toFixed(1)} ${ay.toFixed(1)} Z`}
                              fill="rgba(52,211,153,0.34)" stroke="#34d399" strokeWidth="1.8"
                            />
                            <text
                              x={question.boatX - 58}
                              y={question.targetDep === 60 ? 171 : 175}
                              fill="#6ee7b7" fontSize="12" fontWeight="900" textAnchor="middle" className="font-mono"
                            >
                              仰角 {question.targetDep}°
                            </text>
                          </>
                        );
                      })()}
                      <g transform={`translate(${(50 + question.boatX) / 2}, 208)`}>
                        <rect x="-46" y="-11" width="92" height="22" rx="8" fill="#064e3b" stroke="#34d399" strokeWidth="1.6" />
                        {solvedAns ? (
                          <SvgSqrtLabel x={0} y={0.5} anchor="middle" baseline="middle" fill="#a7f3d0" stroke="none" text={`d = ${solvedAns} m`} fontSize={12.5} />
                        ) : (
                          <text x="0" y="4" fill="#a7f3d0" fontSize="12.5" fontWeight="900" textAnchor="middle" className="font-mono">
                            水平距 d = ?
                          </text>
                        )}
                      </g>
                    </g>
                  )}

                  {/* 探照燈斜邊光束主線 */}
                  <line x1="50" y1="38" x2={targetFound ? question.boatX : beamEndX} y2={targetFound ? 186 : beamEndY} stroke={targetFound ? '#34d399' : '#fde047'} strokeWidth="2.8" strokeDasharray={targetFound ? undefined : '6 3'} />

                  {/* 俯角扇形 */}
                  <path
                    d={`M 50 38 L 98 38 A 48 48 0 0 1 ${(50 + 48 * Math.cos(beamDep * Math.PI / 180)).toFixed(1)} ${(38 + 48 * Math.sin(beamDep * Math.PI / 180)).toFixed(1)} Z`}
                    fill={targetFound ? 'rgba(52,211,153,0.36)' : 'rgba(251,191,36,0.34)'}
                    stroke={targetFound ? '#34d399' : '#fbbf24'}
                    strokeWidth="1.8"
                  />
                  <text x={beamDep >= 52 ? 124 : 118} y={beamDep >= 52 ? 55 : 58} fill={targetFound ? '#6ee7b7' : '#fde047'} fontSize="14" fontWeight="900" className="font-mono">
                    俯角 {beamDep}°
                  </text>

                  {/* 黑暗中隱藏的小船 */}
                  <g transform={`translate(${question.boatX}, 186)`}>
                    <g className={targetFound ? "" : "boat-bob"}>
                    {!targetFound && (
                      <circle r="16" fill="none" stroke="#38bdf8" strokeWidth="1.6" className="animate-ping" opacity="0.45" />
                    )}
                    <polygon
                      points="-14,0 14,0 9,7 -9,7"
                      fill={targetFound ? '#fbbf24' : '#1e293b'}
                      stroke={targetFound ? '#ffffff' : '#38bdf8'}
                      strokeWidth="1.8"
                    />
                    <polygon points="-2,0 -2,-15 10,-4" fill={targetFound ? '#fef3c7' : '#334155'} opacity={targetFound ? 1 : 0.45} />
                    <circle cx="0" cy="0" r="3" fill={targetFound ? '#34d399' : '#38bdf8'} />
                    </g>
                  </g>
                </svg>
              )}

              {question.scene === 'jeep' && (
                <svg
                  ref={svgRef}
                  data-coach="lv18-scene"
                  viewBox="0 0 340 226"
                  onPointerDown={handleScenePointerDown}
                  onPointerMove={handleScenePointerMove}
                  onPointerUp={handleScenePointerUp}
                  onPointerCancel={handleScenePointerUp}
                  className={`w-full h-full object-contain select-none touch-none ${!targetFound ? 'cursor-ew-resize' : 'cursor-pointer'}`}
                >
                  <rect x="0" y="186" width="340" height="40" fill="#1e293b" />
                  <line x1="8" y1="186" x2="332" y2="186" stroke="#64748b" strokeWidth="2.5" />

                  {/* 放大版高塔 (290, 32) -> (290, 186) 與直角符號 ∟ */}
                  <line x1="290" y1="32" x2="290" y2="186" stroke={solvedAns ? '#34d399' : '#38bdf8'} strokeWidth="5.2" strokeLinecap="round" />
                  <polyline points="277,186 277,173 290,173" fill="none" stroke="#38bdf8" strokeWidth="2.2" />
                  <circle cx="290" cy="32" r="5" fill="#fde047" />
                  {solvedAns ? (
                    <SvgSqrtLabel x={315} y={110} anchor="middle" baseline="middle" fill="#6ee7b7" stroke="none" text={`${solvedAns}m`} fontSize={14} />
                  ) : (
                    <text x="316" y="114" fill="#7dd3fc" fontSize="14.5" fontWeight="900" textAnchor="middle" className="font-mono">
                      h = ?
                    </text>
                  )}

                  {/* 起點精準 30°（x=24）淡虛線與 60° 定位點（x=201） */}
                  <line x1="24" y1="186" x2="290" y2="32" stroke="#94a3b8" strokeWidth="1.8" strokeDasharray="5 4" />
                  <circle cx="24" cy="186" r="4" fill="#94a3b8" />
                  <text x="54" y="177" fill="#cbd5e1" fontSize="13" fontWeight="900" className="font-mono">30°</text>
                  <circle cx="201" cy="186" r="8" fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="3 2" opacity={targetFound ? 0 : 0.85} />

                  {/* 定位後分步顯影：Step 1 頂角 ?° → Step 2 頂角 30°＋斜邊 ?m → Step 3 等長雙撇＋斜邊數值 */}
                  {targetFound && (
                    <g>
                      <polygon points="24,186 201,186 290,32" fill="rgba(251,191,36,0.16)" />
                      <line x1="24" y1="186" x2="201" y2="186" stroke="#fbbf24" strokeWidth="4.2" />
                      <text x="112" y="210" fill="#fde047" fontSize="13.5" fontWeight="900" textAnchor="middle" className="font-mono">前進 {question.walkDist}m</text>

                      {/* 頂角標籤（Step 1 亮 ?° 呼吸；Step 2+ 顯示 30°） */}
                      <g transform="translate(248, 66)">
                        {p1Step === 1 && (
                          <rect x="-20" y="-11" width="40" height="22" rx="8" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2" className="animate-pulse" />
                        )}
                        <text x="0" y="4" fill={p1Step === 1 ? '#b45309' : '#fde047'} fontSize="12.5" fontWeight="900" textAnchor="middle" className="font-mono">
                          {p1Step === 1 ? '?°' : '30°'}
                        </text>
                      </g>

                      {/* Step 2 亮內側斜邊 ?m；Step 3 亮等長雙撇＋數值 */}
                      {p1Step >= 2 && (
                        <g transform="translate(218, 108)">
                          {p1Step === 2 && (
                            <rect x="-26" y="-11" width="52" height="22" rx="8" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2" className="animate-pulse" />
                          )}
                          <text x="0" y="4" fill={p1Step === 2 ? '#b45309' : '#fde047'} fontSize="13.5" fontWeight="900" textAnchor="middle" className="font-mono">
                            {p1Step === 2 ? '斜邊=?' : `${question.walkDist}m`}
                          </text>
                        </g>
                      )}
                      {p1Step >= 3 && (
                        <>
                          {/* 底部前進段等長雙撇 */}
                          <line x1="109" y1="181" x2="109" y2="191" stroke="#fef08a" strokeWidth="2.2" />
                          <line x1="115" y1="181" x2="115" y2="191" stroke="#fef08a" strokeWidth="2.2" />
                          {/* 內側斜邊等長雙撇 */}
                          <line x1="241" y1="104" x2="251" y2="109" stroke="#fef08a" strokeWidth="2.2" />
                          <line x1="238" y1="110" x2="248" y2="115" stroke="#fef08a" strokeWidth="2.2" />
                        </>
                      )}
                    </g>
                  )}

                  {/* 測繪車雷射光束 */}
                  <line x1={jeepX} y1="186" x2="290" y2="32" stroke={targetFound ? '#34d399' : '#fbbf24'} strokeWidth="3.4" />
                  <text x={jeepX + 22} y="170" fill={targetFound ? '#6ee7b7' : '#fde047'} fontSize="13.5" fontWeight="900" className="font-mono">
                    {targetFound ? '60°' : `${jeepElevDeg}°`}
                  </text>

                  {/* 可拖曳發光小測繪車 */}
                  <g transform={`translate(${jeepX}, 178)`}>
                    {!targetFound && !isDragging && (
                      <circle r="18" fill="none" stroke="#fbbf24" strokeWidth="2" className="animate-ping" opacity="0.55" />
                    )}
                    <rect data-coach="lv18-jeep" x="-15" y="-8" width="30" height="14" rx="4" fill={targetFound ? '#10b981' : '#f59e0b'} stroke="#ffffff" strokeWidth="1.8" />
                    <circle cx="-8" cy="7" r="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
                    <circle cx="8" cy="7" r="4" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
                  </g>
                </svg>
              )}

              {(question.scene === 'sea_sine' || question.scene === 'sea_cos') && (
                <svg viewBox="0 0 340 226" className="w-full h-full object-contain select-none">
                  {/* 極淡航海經緯方格海圖背景 */}
                  {[35, 80, 125, 170, 215, 260, 305].map(gx => (
                    <line key={`gx-${gx}`} x1={gx} y1="8" x2={gx} y2="218" stroke="#38bdf8" strokeWidth="0.7" opacity="0.12" />
                  ))}
                  {[28, 72, 116, 160, 204].map(gy => (
                    <line key={`gy-${gy}`} x1="8" y1={gy} x2="332" y2={gy} stroke="#38bdf8" strokeWidth="0.7" opacity="0.12" />
                  ))}

                  <SurveyTriangle question={question} solvedAns={solvedAns} />
                </svg>
              )}
            </div>

            {/* 統一貼底滿寬固定高度深色機台條（P0 掃描 ↔ 4 選 1；P1 拖車 ↔ 頂角 ↔ 斜邊 ↔ 塔高；P2 選定理 ↔ 4 選 1，全程 0px 零跳動） */}
            <div className="bg-slate-900 border-t-2 border-slate-800 px-2.5 py-2.5 shrink-0">
              {!targetFound && qPhase < 2 ? (
                <div className="h-[46px] flex items-center justify-center text-xs sm:text-sm font-black text-amber-300 tracking-wide">
                  {question.scene === 'searchlight'
                    ? '🔦 在畫板上拖曳探照燈光束，照亮黑暗中的迷航小船！'
                    : '🚙 按住小測繪車向右拖曳前進，直到雷射仰角達到 60°！'}
                </div>
              ) : !targetFound && qPhase === 2 ? (
                <div data-coach="lv18-law-opts" className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handlePickLaw('sine')}
                    className={`h-[46px] rounded-xl bg-gradient-to-b from-sky-400 to-indigo-600 border-b-[3px] border-indigo-900 text-white font-black text-sm shadow flex flex-col items-center justify-center leading-tight active:scale-95 transition-all hover:brightness-110 ${wrongLaw === 'sine' ? 'btn-wrong-flash' : ''}`}
                  >
                    <span>⚡ 正弦定理</span>
                    <span className="text-[10px] font-bold text-sky-100">已知對邊與對角</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePickLaw('cos')}
                    className={`h-[46px] rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-black text-sm shadow flex flex-col items-center justify-center leading-tight active:scale-95 transition-all hover:brightness-105 ${wrongLaw === 'cos' ? 'btn-wrong-flash' : ''}`}
                  >
                    <span>📐 餘弦定理</span>
                    <span className="text-[10px] font-bold text-amber-900">已知兩鄰邊一夾角</span>
                  </button>
                </div>
              ) : question.scene === 'jeep' && p1Step === 1 ? (
                <div data-coach="lv18-opts" className="grid grid-cols-4 gap-2">
                  {['15°', '30°', '45°', '60°'].map((degOpt) => (
                    <button
                      key={degOpt}
                      type="button"
                      onClick={() => handleP1SubPick(degOpt)}
                      className={`h-[46px] rounded-xl font-mono font-black text-base sm:text-lg shadow flex items-center justify-center transition-all ${
                        wrongSubOpt === degOpt
                          ? 'bg-rose-500 border-b-[3px] border-rose-800 text-white btn-wrong-flash'
                          : 'bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 hover:brightness-105 active:scale-95'
                      }`}
                    >
                      {degOpt}
                    </button>
                  ))}
                </div>
              ) : question.scene === 'jeep' && p1Step === 2 ? (
                <div data-coach="lv18-opts" className="grid grid-cols-4 gap-2">
                  {question.shuffledHypOpts.map((hypOpt) => (
                    <button
                      key={hypOpt}
                      type="button"
                      onClick={() => handleP1SubPick(hypOpt)}
                      className={`h-[46px] rounded-xl font-serif font-black text-base sm:text-lg shadow flex items-center justify-center transition-all ${
                        wrongSubOpt === hypOpt
                          ? 'bg-rose-500 border-b-[3px] border-rose-800 text-white btn-wrong-flash'
                          : 'bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 hover:brightness-105 active:scale-95'
                      }`}
                    >
                      <SqrtText text={hypOpt} />
                    </button>
                  ))}
                </div>
              ) : (
                <div data-coach="lv18-opts" className="grid grid-cols-4 gap-2">
                  {question.shuffledOpts.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(solvedAns)}
                      onClick={() => handleSubmitAns(opt)}
                      className={`h-[46px] rounded-xl font-serif font-black text-base sm:text-lg shadow flex items-center justify-center transition-all ${
                        solvedAns === opt ? 'bg-emerald-400 border-b-[3px] border-emerald-700 text-emerald-950 scale-105'
                          : wrongOpt === opt ? 'bg-rose-500 border-b-[3px] border-rose-800 text-white btn-wrong-flash'
                          : 'bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 hover:brightness-105 active:scale-95'
                      }`}
                    >
                      <SqrtText text={opt} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !solvedAns)}
            mode={guideMode || 'spotlight'}
            onDismiss={dismissGuide}
            steps={guideMode === 'manual' ? [
              { desc: 'P0 暗夜燈塔：拖曳金色探照燈照亮小船，依顯影的直角三角形與仰角算出水平船距 d！' },
              { desc: 'P1 巡航測繪車：拖曳測繪車向右前進至仰角 60°，利用 30°-30° 等腰三角形算出塔高 h！' },
              { desc: 'P2 海圖群島：先判斷用「正弦」或「餘弦」定理，再依展開的算式選出島距！' }
            ] : !targetFound ? [
              qPhase === 2 ? {
                target: 'lv18-law-opts',
                shape: 'pill',
                pad: 6,
                tap: false,
                placement: 'top',
                desc: '先看海圖已知條件，選擇要啟動「正弦定理」還是「餘弦定理」！（選錯不扣心）'
              } : question.scene === 'jeep' ? {
                targets: [
                  { id: 'lv18-jeep', shape: 'circle', pad: 16 },
                  { id: 'lv18-scene', shape: 'rect', pad: 6 }
                ],
                target: 'lv18-jeep',
                swipe: 'x',
                placement: 'top',
                desc: '按住金色小測繪車向右拖曳前進，直到仰角升至 60°！'
              } : {
                target: 'lv18-scene',
                shape: 'rect',
                pad: 6,
                swipe: 'y',
                placement: 'top',
                desc: '按住海面上下拖曳金色探照燈光束，照亮黑暗中的小船！'
              }
            ] : [
              { target: 'lv18-opts', shape: 'pill', pad: 6, tap: false, placement: 'top', desc: '參考算式提示，點選正確的測繪距離！' }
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
          accentClass="text-cyan-600" onCompleteLevel={onCompleteLevel} onRestart={startGame} onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level18 };
