import React, { useEffect, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { SqrtText } from '../../components/MathText.jsx';
import { SvgSqrtLabel } from '../../components/SvgSqrtLabel.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession, usePracticeTime } from '../../core/useLivesLevelSession.js';
import { generateLevel14Question } from './Level14Questions.js';
import { Lv14MiniDrumWheel, Lv14SideThumbwheel, Lv14ThrottleLever } from './Level14Controls.jsx';
import { Lv14MiniStarship, Lv14MiniQuadDrone, Lv14EnemyBattleship, Lv14PolarTurret } from './Level14Vehicles.jsx';
import { lv14FormatLive, useFlightAnimations } from './useFlightAnimations.js';

// 依文字寬度將雷達讀數留在畫板內。
const lv14PlaceLabel = (sx, sy, text, dirX = 1, dirY = -1) => {
  const estW = Math.max(42, String(text || '').length * 7.2 + 10);
  const padL = 8, padR = 312, padT = 30, padB = 286;
  const gapX = 16;
  let anchor = dirX >= 0 ? 'start' : 'end';
  let lx = dirX >= 0 ? sx + gapX : sx - gapX;

  if (anchor === 'start' && lx + estW > padR) {
    anchor = 'end';
    lx = sx - gapX;
  } else if (anchor === 'end' && lx - estW < padL) {
    anchor = 'start';
    lx = sx + gapX;
  }
  if (anchor === 'start') lx = Math.max(padL, Math.min(padR - estW, lx));
  else lx = Math.max(padL + estW, Math.min(padR, lx));

  let ly = dirY >= 0 ? sy + 20 : sy - 15;
  if (ly < padT) ly = sy + 22;
  if (ly > padB) ly = sy - 16;
  ly = Math.max(padT, Math.min(padB, ly));
  return { x: lx, y: ly, anchor };
};

const Level14 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode, reduceMotion } = React.useContext(GameModeContext);
  const starsThreshold = [2, 4, 6];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const [question, setQuestion] = useState(null);
  // 極轉直：十字方向控制 (+1 / -1 / null) ＋ 雙數值轉輪索引
  const [xSign, setXSign] = useState(null);
  const [ySign, setYSign] = useState(null);
  const [xWheelIdx, setXWheelIdx] = useState(0);
  const [yWheelIdx, setYWheelIdx] = useState(0);

  // 飛船／主砲飛彈動畫狀態
  const [shipAnim, setShipAnim] = useState({ stage: 'idle', deg: 0, r: 0 });
  // 無人機折線動畫狀態
  const [droneAnim, setDroneAnim] = useState({ x: 0, y: 0, trail: [[0, 0]], label: '(0, 0)', active: false, done: false });
  // 直轉極：帝國主力戰艦畫面外入侵 ＋ 機場雷達式線性螢光掃描狀態
  const [enemyAnim, setEnemyAnim] = useState({
    stage: 'waiting', // 'waiting' | 'approaching' | 'scanX' | 'pauseScan' | 'scanY' | 'locked'
    x: 0, y: 0,
    scanX: 0, scanY: 0,
    pingX: false, pingY: false
  });
  // 敵方戰艦隱形控制（第 6 題掃描完啟動光學迷彩，開火時顯形）
  const [enemyCloaked, setEnemyCloaked] = useState(false);
  // 爆破／空爆視覺特效座標
  const [burstEffect, setBurstEffect] = useState(null); // { x, y, kind: 'hit' | 'miss' }
  // 總飛行狀態：'idle' | 'flying' | 'docked' | 'missed' | 'firingPolar'
  const [flightState, setFlightState] = useState('idle');

  // 直轉極：側面滾花旋鈕 θ ＋ 7 檔油門推桿 r
  const [aimDeg, setAimDeg] = useState(0);
  const [aimR, setAimR] = useState(4);

  const [solved, setSolved] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');

  const qPhase = question ? question.phase : 0;
  const isPolar2Rect = question?.mode === 'polar2rect';
  const isRect2Polar = question?.mode === 'rect2polar';
  const introDone = isPolar2Rect ? shipAnim.stage === 'parked' : enemyAnim.stage === 'locked';
  const lv14StageKey = !question
    ? null
    : qPhase === 0
    ? (introDone ? 'p0_ctrl' : 'p0_pre')
    : qPhase === 1
    ? (introDone ? 'p1_ctrl' : 'p1_pre')
    : 'p2_pre';

  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars,
    hasSeenGuide,
    onMarkGuideSeen,
    activeStageKey: lv14StageKey,
    phase: qPhase,
    enabled: gameState === 'playing' && !solved,
    finalStageKey: 'p2_pre'
  });

  const containerRef = useRef(null);
  const bagRef = useRef({ usedKeys: [], lastQuad: null });
  const questionMissedRef = useRef(false);
  const pendingNextRef = useRef(null);
  const justSolvedAtRef = useRef(0);
  const introPlayedKeyRef = useRef(null);
  const { clearAllAnims, addAnimTimer, runShipIntro, runEnemyScan, launchDrone, fire } =
    useFlightAnimations({ reduceMotion, setShipAnim, setDroneAnim, setEnemyAnim, setEnemyCloaked });

  // ===== 根治聚光後才啟動動畫：加 80ms 緩衝計時器，若 useStagedLevelGuide 下一幀切為 showGuide=true 立即取消 =====
  useEffect(() => {
    if (!question || gameState !== 'playing') return;
    if (showGuide) return;
    if (introPlayedKeyRef.current === question.key) return;
    const delayId = setTimeout(() => {
      if (introPlayedKeyRef.current === question.key) return;
      introPlayedKeyRef.current = question.key;
      if (question.mode === 'polar2rect') {
        runShipIntro(question);
      } else {
        runEnemyScan(question);
      }
    }, 80);
    return () => clearTimeout(delayId);
  }, [question?.key, showGuide, gameState]);

  const handleConfirmSkip = () => {
    if (!pendingNextRef.current) return;
    if (Date.now() - justSolvedAtRef.current < 260) return;
    const fn = pendingNextRef.current;
    pendingNextRef.current = null;
    audio.sfxClick();
    fn();
  };

  const nextQuestion = (curProg) => {
    clearAllAnims();
    const q = generateLevel14Question(curProg, bagRef.current);
    questionMissedRef.current = false;
    introPlayedKeyRef.current = null;
    setQuestion(q);
    setXSign(null);
    setYSign(null);
    setXWheelIdx(0);
    setYWheelIdx(0);
    setFlightState('idle');
    setShipAnim({ stage: 'idle', deg: 0, r: 0 });
    setDroneAnim({ x: 0, y: 0, trail: [[0, 0]], label: '(0, 0)', active: false, done: false });
    setEnemyAnim({ stage: 'waiting', x: 99, y: 99, scanX: 0, scanY: 0, pingX: false, pingY: false });
    setEnemyCloaked(false);
    setBurstEffect(null);
    setAimDeg(0);
    setAimR(4);
    setSolved(false);
    setConceptTip(null);
    setFeedbackAnim('');
    pendingNextRef.current = null;
  };

  const practiceSec = usePracticeTime(gameState, Boolean(guideMode || lives <= 0 || flightState !== 'idle' || solved));

  const startGame = () => {
    clearAllAnims();
    pendingNextRef.current = null;
    introPlayedKeyRef.current = null;
    bagRef.current = { usedKeys: [], lastQuad: null };
    questionMissedRef.current = false;
    const initProg = startSession();
    nextQuestion(initProg);
    audio.init();
  };

  useEffect(() => { startGame(); }, []);

  const triggerSuccess = (isWeaponHit = false) => {
    if (isWeaponHit) audio.sfxLaserHit();
    else audio.sfxDockSuccess();
    justSolvedAtRef.current = Date.now();
    setSolved(true);
    setEnemyCloaked(false);
    setFlightState('docked');
    setBurstEffect({ x: question.nx, y: question.ny, kind: 'hit' });
    setFeedbackAnim('animate-correct');
    const { completed, nextProgress } = recordCorrect({ wasMissed: questionMissedRef.current, delayEndMs: null });
    setConceptTip({
      tone: 'success',
      canSkip: true,
      skipLabel: completed ? '輕點查看結算 ▸' : '輕點繼續 ▸',
      text: `${isWeaponHit ? '精準攔截擊毀！' : '無人機對接成功！'}${question.tip}`,
      id: Date.now()
    });
    pendingNextRef.current = () => {
      pendingNextRef.current = null;
      setFeedbackAnim('');
      if (completed) finishNow();
      else nextQuestion(nextProgress);
    };
  };

  const triggerMiss = (errMsg, missX = 0, missY = 0) => {
    audio.sfxMissBoom();
    const alreadyMissed = questionMissedRef.current;
    questionMissedRef.current = true;
    const { gameOver } = alreadyMissed ? { gameOver: false } : recordWrong({ delayEndMs: 650 });
    setFlightState('missed');
    setBurstEffect({ x: missX, y: missY, kind: 'miss' });
    setFeedbackAnim('animate-shake');
    setConceptTip({ text: errMsg, id: Date.now() });
    if (!gameOver) {
      addAnimTimer(() => {
        setFeedbackAnim('');
        setFlightState('idle');
        setBurstEffect(null);
        if (question?.mode === 'polar2rect') {
          setDroneAnim({ x: 0, y: 0, trail: [[0, 0]], label: '(0, 0)', active: false, done: false });
        } else {
          setShipAnim({ stage: 'idle', deg: 0, r: 0 });
          if (question?.stealth) setEnemyCloaked(true);
        }
      }, 960);
    }
  };

  // 允許熟練玩家提早作答。進場動畫此時直接到終點，不能再覆蓋出擊狀態。
  function beginFlight(state) {
    clearAllAnims();
    introPlayedKeyRef.current = question.key;
    if (!introDone) {
      if (isPolar2Rect) setShipAnim({ stage: 'parked', deg: question.deg, r: question.r });
      else setEnemyAnim(prev => ({ ...prev, x: question.nx, y: question.ny, stage: 'locked', pingX: true, pingY: true }));
    }
    setFlightState(state);
    setBurstEffect(null);
    setConceptTip(null);
  }

  function finishFlight({ tx, ty, reason }) {
    if (reason) triggerMiss(reason, tx, ty);
    else triggerSuccess(isRect2Polar);
  }

  const curXMag = question ? question.wheelPool[xWheelIdx] : '0';
  const curYMag = question ? question.wheelPool[yWheelIdx] : '0';
  const composedX = curXMag === '0' ? '0' : (xSign === -1 ? `-${curXMag}` : xSign === 1 ? curXMag : null);
  const composedY = curYMag === '0' ? '0' : (ySign === -1 ? `-${curYMag}` : ySign === 1 ? curYMag : null);

  const handleLaunchDroneBtn = () => {
    if (gameState !== 'playing' || !question || !isPolar2Rect || solved || flightState !== 'idle' || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (composedX === null) {
      audio.sfxClick();
      setConceptTip({ text: '請先按左側十字鍵（◀ / ▶）決定 X 的正負方向！', id: Date.now() });
      return;
    }
    if (composedY === null) {
      audio.sfxClick();
      setConceptTip({ text: '請先按左側十字鍵（▲ / ▼）決定 Y 的正負方向！', id: Date.now() });
      return;
    }
    if (composedX === '0' && composedY === '0') {
      audio.sfxClick();
      setConceptTip({ text: '請撥動數值轉輪設定無人機移動距離！', id: Date.now() });
      return;
    }
    beginFlight('flying');
    launchDrone(question, composedX, composedY, finishFlight);
  };

  const handleFirePolarWeapon = () => {
    if (gameState !== 'playing' || !question || !isRect2Polar || solved || flightState !== 'idle' || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    beginFlight('firingPolar');
    fire(question, aimDeg, aimR, finishFlight);
  };

  // ===== 放大版動態視野（直轉極不隨 aimR 縮放以免洩漏目標半徑） =====
  const viewRange = !question
    ? 4.8
    : isPolar2Rect
    ? (question.r <= 2 ? 2.6 : question.r <= 4 ? 4.8 : 6.9)
    : (question.r <= 4 ? 5.2 : 7.4);
  const CX = 160, CY = 148;
  const UNIT = 126 / viewRange;
  const toSvg = (mx, my) => ({ sx: CX + mx * UNIT, sy: CY - my * UNIT });

  const visibleRings = viewRange <= 3 ? [1, 2] : viewRange <= 5.5 ? [2, 4] : [2, 4, 6];

  const activeDeg = shipAnim.deg;
  const activeR = shipAnim.r;
  const rad = (activeDeg * Math.PI) / 180;
  const shipX = activeR * Math.cos(rad);
  const shipY = activeR * Math.sin(rad);
  const shipSvg = toSvg(shipX, shipY);
  const targetSvg = question ? toSvg(question.nx, question.ny) : { sx: CX, sy: CY };
  const droneSvg = toSvg(droneAnim.x, droneAnim.y);
  const burstSvg = burstEffect ? toSvg(burstEffect.x, burstEffect.y) : null;

  // 即時飛船／飛彈極坐標標籤
  const shipLiveLabel = isPolar2Rect
    ? (shipAnim.stage === 'idle'
        ? ''
        : shipAnim.stage === 'parked'
        ? `[${question?.r}, ${question?.deg}°]`
        : `[${lv14FormatLive(shipAnim.r)}, ${Math.round(shipAnim.deg)}°]`)
    : (flightState === 'firingPolar' || flightState === 'docked' || flightState === 'missed'
        ? (shipAnim.stage === 'parked'
            ? `[${aimR}, ${aimDeg}°]`
            : `[${lv14FormatLive(shipAnim.r)}, ${Math.round(shipAnim.deg)}°]`)
        : '');

  // 動態角度扇形（極轉直隨飛船展開；直轉極僅於開火轉砲時展開，絕不提前洩漏方位）
  const showSector = isPolar2Rect
    ? (shipAnim.stage !== 'idle' && shipAnim.deg > 1)
    : (flightState !== 'idle' && shipAnim.deg > 1);
  const arcR = 32;
  const arcEnd = { x: CX + arcR * Math.cos(rad), y: CY - arcR * Math.sin(rad) };
  const largeArc = activeDeg > 180 ? 1 : 0;
  const sectorPath = showSector
    ? `M ${CX} ${CY} L ${CX + arcR} ${CY} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcEnd.x} ${arcEnd.y} Z`
    : '';

  const showPolarRings = isPolar2Rect || flightState === 'firingPolar' || flightState === 'docked' || flightState === 'missed' || solved;

  // 360° 安全框計算所有標籤位置
  const shipLbl = lv14PlaceLabel(shipSvg.sx, shipSvg.sy, shipLiveLabel, shipX >= -0.05 ? 1 : -1, shipY >= -0.05 ? -1 : 1);
  const droneLbl = lv14PlaceLabel(droneSvg.sx, droneSvg.sy, droneAnim.label, droneAnim.x >= -0.05 ? 1 : -1, droneAnim.y >= 0.05 ? 1 : -1);
  const enemyLabelText = question ? `(${question.xStr}, ${question.yStr})` : '';
  const enemyLbl = lv14PlaceLabel(targetSvg.sx, targetSvg.sy, enemyLabelText, (question?.nx ?? 1) >= -0.05 ? 1 : -1, (question?.ny ?? 1) >= -0.05 ? -1 : 1);

  return (
    <div ref={containerRef} className={`w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0 ${feedbackAnim}`}>
      {gameState === 'playing' && question && (
        <div onClick={handleConfirmSkip} className="flex-1 min-h-0 flex flex-col justify-between gap-1 overflow-hidden pb-0.5">
          <GameHUD
            progress={progress} starsThreshold={starsThreshold} lives={lives} maxLives={maxLives}
            healStreak={healStreak} healTarget={healTarget} unitLabel="次"
            onManualEnd={finishNow} onOpenGuide={openGuide}
          />

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-cyan-900 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${solved ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip
              phase={qPhase}
              labels={['極轉直補給 • 觀察飛船 [r,θ] 派無人機', '直轉極防衛 • 掃描要塞 (x,y) 主砲反擊', '全域實戰 • 軸上補給 × 隱形要塞盲射']}
            />

            {/* 置頂緊湊單行任務欄（純淨無膠囊：作答中僅顯示未知符號，驗證成功才亮出正解與打勾） */}
            <div data-coach="lv14-prompt" className={`h-[44px] px-3 flex justify-between items-center text-white border-b-2 shrink-0 gap-2 ${isRect2Polar ? 'bg-gradient-to-r from-rose-900 via-fuchsia-900 to-indigo-950 border-rose-950' : 'bg-gradient-to-r from-cyan-800 via-sky-800 to-indigo-900 border-cyan-950'}`}>
              <div className="flex items-center gap-1.5 font-serif font-black text-sm sm:text-base leading-none min-w-0">
                {isPolar2Rect ? (
                  <>
                    <span className="text-[10px] font-sans font-bold text-cyan-200/85 shrink-0">極坐標</span>
                    <span className="text-cyan-100 font-mono">[{question.r}, {question.deg}°]</span>
                    <span className="text-cyan-300">➔</span>
                    <span className="text-[10px] font-sans font-bold text-amber-200/90 shrink-0">直角坐標</span>
                    {solved ? (
                      <span className="text-emerald-200 font-mono inline-flex items-center gap-0.5">
                        (<SqrtText text={question.xStr} />, <SqrtText text={question.yStr} />)
                      </span>
                    ) : (
                      <span className="text-amber-200/95 font-serif italic tracking-wide">(x, y)</span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="text-[10px] font-sans font-bold text-rose-200/90 shrink-0">直角坐標</span>
                    <span className="text-rose-100 inline-flex items-center gap-0.5 font-mono">
                      (<SqrtText text={question.xStr} />, <SqrtText text={question.yStr} />)
                    </span>
                    <span className="text-rose-300">➔</span>
                    <span className="text-[10px] font-sans font-bold text-amber-200/90 shrink-0">極坐標</span>
                    {solved ? (
                      <span className="text-emerald-200 font-mono">[{question.r}, {question.deg}°]</span>
                    ) : (
                      <span className="text-amber-200/95 font-serif italic tracking-wide">[r, θ]</span>
                    )}
                  </>
                )}
              </div>
              <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                <SuccessBadge show={solved} />
              </span>
            </div>

            {/* 主畫板：放大版深空雙坐標雷達 */}
            <div data-board="main"
              data-coach="lv14-radar"
              className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden"
              style={{
                background: isRect2Polar
                  ? 'radial-gradient(circle at 50% 50%, #24102b 0%, #12091c 58%, #07040d 100%)'
                  : 'radial-gradient(circle at 50% 50%, #0d2b3e 0%, #071926 58%, #040d16 100%)'
              }}
            >
              <HintBanner tip={conceptTip} />

              {/* 左上角重播鈕 */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  audio.sfxClick();
                  if (isPolar2Rect) runShipIntro(question);
                  else runEnemyScan(question);
                }}
                className={`absolute top-1.5 left-2 z-10 px-2 py-0.5 rounded-md bg-slate-950/75 hover:bg-slate-900 border text-[10px] font-bold active:scale-95 transition-all cursor-pointer ${isRect2Polar ? 'border-rose-400/45 text-rose-200' : 'border-cyan-400/45 text-cyan-200'}`}
              >
                {isPolar2Rect ? '↺ 重播飛船' : '↺ 重播掃描'}
              </button>

              {/* 右上角動態階段狀態提示 */}
              {isPolar2Rect && shipAnim.stage !== 'parked' && shipAnim.stage !== 'idle' && (
                <div className="absolute top-1.5 right-2 z-10 px-2 py-0.5 rounded-md bg-cyan-950/85 border border-cyan-400/50 text-[10px] font-bold text-cyan-200 pointer-events-none">
                  {shipAnim.stage === 'turning' ? '① 原地轉向 θ…' : shipAnim.stage === 'pause' ? '方向鎖定！點火…' : '② 直線推進 r…'}
                </div>
              )}
              {isRect2Polar && enemyCloaked && !solved && (
                <div className="absolute top-1.5 right-2 z-10 px-2 py-0.5 rounded-md bg-fuchsia-950/85 border border-fuchsia-400/60 text-[10px] font-bold text-fuchsia-200 animate-pulse pointer-events-none">
                  👁️ 敵艦光學迷彩隱形中！
                </div>
              )}

              <svg viewBox="0 0 320 296" className="w-full h-full select-none touch-none">
                <defs>
                  {/* 軍機雷達式高速貫穿線性螢光掃描尾焰漸層（右掃 / 左掃 / 上掃 / 下掃） */}
                  <linearGradient id="lv14SweepRight" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="rgba(34,211,238,0)" />
                    <stop offset="100%" stopColor="rgba(34,211,238,0.38)" />
                  </linearGradient>
                  <linearGradient id="lv14SweepLeft" x1="100%" y1="0%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="rgba(34,211,238,0)" />
                    <stop offset="100%" stopColor="rgba(34,211,238,0.38)" />
                  </linearGradient>
                  <linearGradient id="lv14SweepUp" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="rgba(244,114,182,0)" />
                    <stop offset="100%" stopColor="rgba(244,114,182,0.38)" />
                  </linearGradient>
                  <linearGradient id="lv14SweepDown" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="rgba(244,114,182,0)" />
                    <stop offset="100%" stopColor="rgba(244,114,182,0.38)" />
                  </linearGradient>
                </defs>

                {showPolarRings && (
                  <g pointerEvents="none" aria-hidden="true">
                    <circle cx={CX} cy={CY} r="135" fill="none" stroke="#5889a8" strokeWidth="2" strokeDasharray="1 11" opacity=".46" />
                    <g transform={`translate(${CX} ${CY})`}>
                      <path className="radar-sweep" d="M0 0 L118 -65 A135 135 0 0 1 135 0Z" fill="#40e8eb" opacity=".05" />
                    </g>
                  </g>
                )}
                {/* 極坐標同心圓環（無 x 軸數字提示；直轉極於開火瞬間才浮現印證） */}
                {showPolarRings && visibleRings.map(rVal => {
                  const isTargetRing = rVal === question.r;
                  return (
                    <circle
                      key={`ring_${rVal}`}
                      cx={CX} cy={CY} r={rVal * UNIT}
                      fill="none"
                      stroke={isTargetRing ? 'rgba(56,189,248,0.45)' : 'rgba(56,189,248,0.18)'}
                      strokeWidth={isTargetRing ? '1.3' : '0.9'}
                      strokeDasharray="4 4"
                    />
                  );
                })}

                {/* 30° 間隔極淡放射線（僅極轉直顯示） */}
                {isPolar2Rect && [30, 60, 120, 150, 210, 240, 300, 330].map(d => {
                  const rr = (d * Math.PI) / 180;
                  return (
                    <line
                      key={`ray_${d}`}
                      x1={CX} y1={CY}
                      x2={CX + 132 * Math.cos(rr)} y2={CY - 132 * Math.sin(rr)}
                      stroke="rgba(56,189,248,0.11)" strokeWidth="0.85"
                    />
                  );
                })}

                {/* X / Y 主坐標軸 */}
                <line x1={CX - 142} y1={CY} x2={CX + 142} y2={CY} stroke="rgba(226,232,240,0.58)" strokeWidth="1.4" />
                <line x1={CX} y1={CY - 136} x2={CX} y2={CY + 136} stroke="rgba(226,232,240,0.58)" strokeWidth="1.4" />
                <text x={CX + 146} y={CY + 4} fill="#e2e8f0" fontSize="12" fontWeight="900" fontFamily="serif" fontStyle="italic">x</text>
                <text x={CX - 4} y={CY - 139} fill="#e2e8f0" fontSize="12" fontWeight="900" fontFamily="serif" fontStyle="italic">y</text>

                {/* 動態角度扇形標示 */}
                {sectorPath && (
                  <path
                    d={sectorPath}
                    fill={isRect2Polar ? 'rgba(251,191,36,0.22)' : 'rgba(34,211,238,0.22)'}
                    stroke={isRect2Polar ? '#fbbf24' : '#22d3ee'}
                    strokeWidth="1.4"
                  />
                )}

                {/* 答對印證時亮出翠綠直角投影線 */}
                {solved && (
                  <g opacity="0.72">
                    <line x1={targetSvg.sx} y1={targetSvg.sy} x2={targetSvg.sx} y2={CY} stroke="#34d399" strokeWidth="1.3" strokeDasharray="4 3" />
                    <line x1={targetSvg.sx} y1={targetSvg.sy} x2={CX} y2={targetSvg.sy} stroke="#34d399" strokeWidth="1.3" strokeDasharray="4 3" />
                  </g>
                )}

                {/* ===== 模式 1：極轉直（星際飛船停泊 ＋ 護環四軸無人機對接） ===== */}
                {isPolar2Rect && (
                  <g>
                    {/* 預備方向青色虛線航道 */}
                    {(shipAnim.stage === 'turning' || shipAnim.stage === 'pause') && (
                      <g opacity="0.8">
                        <line
                          x1={CX} y1={CY}
                          x2={CX + 132 * Math.cos(rad)} y2={CY - 132 * Math.sin(rad)}
                          stroke="#22d3ee" strokeWidth="1.6" strokeDasharray="6 4" strokeLinecap="round"
                        />
                        <circle cx={CX + 132 * Math.cos(rad)} cy={CY - 132 * Math.sin(rad)} r="3" fill="#67e8f9" />
                      </g>
                    )}
                    {shipAnim.r > 0.02 && (
                      <line x1={CX} y1={CY} x2={shipSvg.sx} y2={shipSvg.sy} stroke="#22d3ee" strokeWidth="2.4" strokeLinecap="round" opacity="0.82" />
                    )}
                    <g transform={`translate(${shipSvg.sx}, ${shipSvg.sy}) rotate(${90 - shipAnim.deg})`}>
                      <Lv14MiniStarship accent="#38bdf8" thrusterOn={shipAnim.stage === 'thrusting' || shipAnim.stage === 'pause'} />
                    </g>
                    {shipLiveLabel && (
                      <text
                        x={shipLbl.x} y={shipLbl.y} textAnchor={shipLbl.anchor}
                        fill="#a5f3fc" fontSize="11.5" fontWeight="900" className="font-mono"
                        style={{ paintOrder: 'stroke', stroke: '#04121e', strokeWidth: '3.5px', strokeLinejoin: 'round' }}
                      >
                        {shipLiveLabel}
                      </text>
                    )}

                    {/* 四軸無人機折線軌跡與機身（飛船進場期間隱藏，停穩後才於原點發射墊待命） */}
                    {droneAnim.trail.length >= 2 && (
                      <polyline
                        points={droneAnim.trail.map(([px, py]) => { const p = toSvg(px, py); return `${p.sx},${p.sy}`; }).join(' ')}
                        fill="none"
                        stroke={flightState === 'missed' ? '#fb7185' : flightState === 'docked' ? '#34d399' : '#fbbf24'}
                        strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"
                      />
                    )}
                    {(shipAnim.stage === 'parked' || flightState !== 'idle') && (
                      <g transform={`translate(${droneSvg.sx}, ${droneSvg.sy})`}>
                        <Lv14MiniQuadDrone
                          status={flightState === 'missed' ? 'missed' : flightState === 'docked' ? 'docked' : 'flying'}
                          spinning={flightState === 'flying'}
                        />
                      </g>
                    )}
                    {droneAnim.active && (
                      <SvgSqrtLabel
                        x={droneLbl.x} y={droneLbl.y} anchor={droneLbl.anchor}
                        fill={flightState === 'missed' ? '#fda4af' : flightState === 'docked' ? '#6ee7b7' : '#fde68a'}
                        stroke="#04121e"
                        text={droneAnim.label}
                        fontSize={11.5}
                      />
                    )}
                  </g>
                )}

                {/* ===== 模式 2：直轉極（帝國主力戰艦畫面外入侵 ＋ 軍機雷達高速貫穿掠過掃描 ＋ 重裝離子主砲） ===== */}
                {isRect2Polar && (() => {
                  const eSvg = toSvg(enemyAnim.x, enemyAnim.y);
                  const scanXSvg = CX + enemyAnim.scanX * UNIT;
                  const scanYSvg = CY - enemyAnim.scanY * UNIT;
                  const headingToOrigin = (question.deg + 180) % 360;
                  const sweepW = Math.min(48, Math.abs(scanXSvg - CX));
                  const sweepH = Math.min(48, Math.abs(scanYSvg - CY));
                  const isRight = enemyAnim.scanX >= 0;
                  const isUp = enemyAnim.scanY >= 0;
                  const showSweepX = enemyAnim.stage === 'scanX';
                  const showSweepY = enemyAnim.stage === 'scanY';
                  const showBattleship = enemyAnim.stage !== 'waiting';
                  return (
                    <g>
                      {/* 軍機雷達高速貫穿掃描 ①：垂直青色螢光光幕自 y 軸一路掠過戰艦掃出邊緣 */}
                      {showSweepX && (
                        <g>
                          <line x1={CX} y1={CY - 134} x2={CX} y2={CY + 134} stroke="#22d3ee" strokeWidth="2" opacity="0.65" />
                          {sweepW > 1 && (
                            <rect
                              x={isRight ? scanXSvg - sweepW : scanXSvg}
                              y={CY - 134}
                              width={sweepW}
                              height={268}
                              fill={isRight ? 'url(#lv14SweepRight)' : 'url(#lv14SweepLeft)'}
                            />
                          )}
                          <line x1={scanXSvg} y1={CY - 134} x2={scanXSvg} y2={CY + 134} stroke="#cffafe" strokeWidth="2.4" opacity="0.96" />
                        </g>
                      )}

                      {/* 掃描 ① 掠過戰艦瞬間：原地留存 y 軸測距尺與 x 讀數（直到掃描 ② 完成） */}
                      {enemyAnim.pingX && (enemyAnim.stage === 'scanX' || enemyAnim.stage === 'pauseScan' || enemyAnim.stage === 'scanY') && (
                        <g>
                          <line x1={CX} y1={targetSvg.sy} x2={targetSvg.sx} y2={targetSvg.sy} stroke="#67e8f9" strokeWidth="1.4" strokeDasharray="4 3" opacity="0.85" />
                          <SvgSqrtLabel
                            x={(CX + targetSvg.sx) / 2}
                            y={Math.max(28, targetSvg.sy - 8)}
                            anchor="middle"
                            fill="#a5f3fc"
                            stroke="#12091c"
                            text={`x = ${question.xStr}`}
                            fontSize={11}
                          />
                        </g>
                      )}

                      {/* 軍機雷達高速貫穿掃描 ②：水平洋紅螢光光幕自 x 軸一路掠過戰艦掃出上下邊緣 */}
                      {showSweepY && (
                        <g>
                          <line x1={CX - 140} y1={CY} x2={CX + 140} y2={CY} stroke="#f472b6" strokeWidth="2" opacity="0.65" />
                          {sweepH > 1 && (
                            <rect
                              x={CX - 138}
                              y={isUp ? scanYSvg : scanYSvg - sweepH}
                              width={276}
                              height={sweepH}
                              fill={isUp ? 'url(#lv14SweepUp)' : 'url(#lv14SweepDown)'}
                            />
                          )}
                          <line x1={CX - 138} y1={scanYSvg} x2={CX + 138} y2={scanYSvg} stroke="#fce7f3" strokeWidth="2.4" opacity="0.96" />
                        </g>
                      )}

                      {/* 掃描 ② 掠過戰艦瞬間：原地留存 x 軸測距尺與 y 讀數 */}
                      {enemyAnim.pingY && enemyAnim.stage === 'scanY' && (
                        <g>
                          <line x1={targetSvg.sx} y1={CY} x2={targetSvg.sx} y2={targetSvg.sy} stroke="#f472b6" strokeWidth="1.4" strokeDasharray="4 3" opacity="0.85" />
                          <SvgSqrtLabel
                            x={Math.max(36, Math.min(284, targetSvg.sx + (question.nx >= 0 ? 10 : -10)))}
                            y={(CY + targetSvg.sy) / 2 + 4}
                            anchor={question.nx >= 0 ? 'start' : 'end'}
                            fill="#fbcfe8"
                            stroke="#12091c"
                            text={`y = ${question.yStr}`}
                            fontSize={11}
                          />
                        </g>
                      )}

                      {/* 掠過回波 Blip 閃光環 */}
                      {((enemyAnim.pingX && enemyAnim.stage === 'scanX') || enemyAnim.stage === 'pauseScan' || (enemyAnim.pingY && enemyAnim.stage === 'scanY')) && (
                        <circle
                          cx={targetSvg.sx} cy={targetSvg.sy}
                          r={enemyAnim.pingY ? 20 : 18}
                          fill="none"
                          stroke={enemyAnim.pingY ? '#f472b6' : '#22d3ee'}
                          strokeWidth="1.8" strokeDasharray="4 3" opacity="0.85"
                        />
                      )}

                      {/* 帝國主力戰艦（畫面外迫近入侵 → 停駐目標點，艦首指向基地） */}
                      {showBattleship && (
                        <g transform={`translate(${eSvg.sx}, ${eSvg.sy})`}>
                          <Lv14EnemyBattleship
                            headingDeg={headingToOrigin}
                            thrusting={enemyAnim.stage === 'approaching'}
                            destroyed={solved}
                            stealth={enemyCloaked}
                          />
                        </g>
                      )}

                      {/* 掃描鎖定完成後顯示精確坐標（360° 安全框防出界） */}
                      {enemyAnim.stage === 'locked' && !enemyCloaked && (
                        <SvgSqrtLabel
                          x={enemyLbl.x} y={enemyLbl.y} anchor={enemyLbl.anchor}
                          fill="#fecdd3" stroke="#12091c"
                          text={enemyLabelText}
                          fontSize={11.5}
                        />
                      )}

                      {/* 開火轉砲預備方向虛線（開火前絕不顯示，杜絕瞄準作弊） */}
                      {(shipAnim.stage === 'turning' || shipAnim.stage === 'pause') && (
                        <g opacity="0.82">
                          <line
                            x1={CX} y1={CY}
                            x2={CX + 132 * Math.cos(rad)} y2={CY - 132 * Math.sin(rad)}
                            stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="6 4" strokeLinecap="round"
                          />
                          <circle cx={CX + 132 * Math.cos(rad)} cy={CY - 132 * Math.sin(rad)} r="3" fill="#fde68a" />
                        </g>
                      )}

                      {/* 高能離子攔截飛彈 */}
                      {shipAnim.r > 0.02 && (
                        <g>
                          <line
                            x1={CX} y1={CY} x2={shipSvg.sx} y2={shipSvg.sy}
                            stroke={flightState === 'missed' ? '#fb7185' : '#fbbf24'}
                            strokeWidth="3.2" strokeLinecap="round"
                          />
                          <g transform={`translate(${shipSvg.sx}, ${shipSvg.sy}) rotate(${90 - shipAnim.deg})`}>
                            <polygon points="0,-9.5 4.8,5.5 0,2 -4.8,5.5" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.2" />
                            {shipAnim.stage === 'thrusting' && (
                              <polygon points="-3.2,5.5 0,16 3.2,5.5" fill="#fb923c" opacity="0.9" />
                            )}
                          </g>
                        </g>
                      )}

                      {/* 開火途中即時極坐標標籤 */}
                      {shipLiveLabel && (
                        <text
                          x={shipLbl.x} y={shipLbl.y} textAnchor={shipLbl.anchor}
                          fill="#fde68a" fontSize="11.5" fontWeight="900" className="font-mono"
                          style={{ paintOrder: 'stroke', stroke: '#12091c', strokeWidth: '3.5px', strokeLinejoin: 'round' }}
                        >
                          {shipLiveLabel}
                        </text>
                      )}

                      {/* 原點重裝軌道離子主砲 */}
                      <g transform={`translate(${CX}, ${CY})`}>
                        <Lv14PolarTurret
                          deg={shipAnim.deg}
                          charging={shipAnim.stage === 'turning' || shipAnim.stage === 'pause'}
                          firing={shipAnim.stage === 'thrusting'}
                        />
                      </g>
                    </g>
                  );
                })()}

                {/* 克制區分成功特效：極轉直僅優雅翡翠對接環；直轉極為收斂衝擊細環＋小星芒 */}
                {burstSvg && (
                  <g transform={`translate(${burstSvg.sx}, ${burstSvg.sy})`}>
                    {burstEffect.kind === 'hit' ? (
                      isPolar2Rect ? (
                        <circle r="16" fill="none" stroke="#34d399" strokeWidth="2" opacity="0.9" />
                      ) : (
                        <g>
                          <circle r="16" fill="none" stroke="#34d399" strokeWidth="1.8" opacity="0.9" />
                          <circle r="23" fill="none" stroke="#fde047" strokeWidth="1.1" strokeDasharray="4 4" opacity="0.75" />
                          {[0, 60, 120, 180, 240, 300].map(a => {
                            const ar = (a * Math.PI) / 180;
                            return (
                              <line
                                key={a}
                                x1={Math.cos(ar) * 11} y1={Math.sin(ar) * 11}
                                x2={Math.cos(ar) * 19} y2={Math.sin(ar) * 19}
                                stroke="#fef08a" strokeWidth="1.3" strokeLinecap="round" opacity="0.88"
                              />
                            );
                          })}
                        </g>
                      )
                    ) : (
                      <g>
                        <circle r="13" fill="rgba(244,63,94,0.22)" stroke="#fb7185" strokeWidth="1.8" strokeDasharray="3 3" />
                        <line x1="-6" y1="-6" x2="6" y2="6" stroke="#fecdd3" strokeWidth="1.8" strokeLinecap="round" />
                        <line x1="6" y1="-6" x2="-6" y2="6" stroke="#fecdd3" strokeWidth="1.8" strokeLinecap="round" />
                      </g>
                    )}
                  </g>
                )}

                {/* 極轉直原點發射墊 */}
                {isPolar2Rect && <circle cx={CX} cy={CY} r="4" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.6" />}
              </svg>
            </div>

            {/* 底部擬真遙控面板（z-30 支援快選泡泡上浮） */}
            <div
              data-coach="lv14-controls"
              className="relative z-30 bg-gradient-to-b from-slate-900 to-slate-950 border-t-2 border-slate-700/80 px-2.5 py-2 shrink-0 select-none"
              onClick={(e) => e.stopPropagation()}
            >
              {isPolar2Rect ? (
                /* ===== 遙控器 A（極轉直）：🎮 純箭頭十字鍵 ＋ 8 格純淨帶正負號轉輪 ＋ 起飛大鈕 ===== */
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col items-center gap-0.5 shrink-0">
                    <span className="text-[9px] font-black text-slate-300 tracking-wider">十字方向</span>
                    <div data-direction-pad="" className="relative w-[86px] h-[84px] flex items-center justify-center">
                      <button
                        type="button" aria-label="Y 正方向"
                        disabled={solved || flightState !== 'idle'}
                        onClick={() => { if (showGuide) dismissGuide(); audio.sfxThrottleStep(6); setYSign(1); setConceptTip(null); }}
                        className={`absolute top-0 left-1/2 -translate-x-1/2 w-[28px] h-[30px] rounded-t-lg border-2 font-black text-xs flex items-center justify-center leading-none transition-all active:scale-95 cursor-pointer ${
                          curYMag !== '0' && ySign === 1
                            ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.85)] z-20'
                            : ySign === 1
                            ? 'bg-amber-500/45 border-amber-300/80 text-amber-100'
                            : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                        }`}
                      >▲</button>
                      <button
                        type="button" aria-label="Y 負方向"
                        disabled={solved || flightState !== 'idle'}
                        onClick={() => { if (showGuide) dismissGuide(); audio.sfxThrottleStep(3); setYSign(-1); setConceptTip(null); }}
                        className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-[28px] h-[30px] rounded-b-lg border-2 font-black text-xs flex items-center justify-center leading-none transition-all active:scale-95 cursor-pointer ${
                          curYMag !== '0' && ySign === -1
                            ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.85)] z-20'
                            : ySign === -1
                            ? 'bg-amber-500/45 border-amber-300/80 text-amber-100'
                            : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                        }`}
                      >▼</button>
                      <button
                        type="button" aria-label="X 負方向"
                        disabled={solved || flightState !== 'idle'}
                        onClick={() => { if (showGuide) dismissGuide(); audio.sfxThrottleStep(3); setXSign(-1); setConceptTip(null); }}
                        className={`absolute left-0 top-1/2 -translate-y-1/2 w-[30px] h-[28px] rounded-l-lg border-2 font-black text-xs flex items-center justify-center leading-none transition-all active:scale-95 cursor-pointer ${
                          curXMag !== '0' && xSign === -1
                            ? 'bg-cyan-400 border-cyan-200 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.85)] z-20'
                            : xSign === -1
                            ? 'bg-cyan-500/45 border-cyan-300/80 text-cyan-100'
                            : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                        }`}
                      >◀</button>
                      <button
                        type="button" aria-label="X 正方向"
                        disabled={solved || flightState !== 'idle'}
                        onClick={() => { if (showGuide) dismissGuide(); audio.sfxThrottleStep(6); setXSign(1); setConceptTip(null); }}
                        className={`absolute right-0 top-1/2 -translate-y-1/2 w-[30px] h-[28px] rounded-r-lg border-2 font-black text-xs flex items-center justify-center leading-none transition-all active:scale-95 cursor-pointer ${
                          curXMag !== '0' && xSign === 1
                            ? 'bg-cyan-400 border-cyan-200 text-slate-950 shadow-[0_0_10px_rgba(34,211,238,0.85)] z-20'
                            : xSign === 1
                            ? 'bg-cyan-500/45 border-cyan-300/80 text-cyan-100'
                            : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                        }`}
                      >▶</button>
                      <div className="w-[24px] h-[24px] rounded-full bg-slate-900 border border-slate-700 z-10 flex items-center justify-center pointer-events-none">
                        <span className={`w-2.5 h-2.5 rounded-full ${composedX !== null && composedY !== null && !(composedX === '0' && composedY === '0') ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]' : 'bg-slate-600'}`} />
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 flex items-center gap-1.5 min-w-0">
                    <Lv14MiniDrumWheel
                      label="x 水平"
                      items={question.wheelPool}
                      index={xWheelIdx}
                      sign={xSign}
                      onChange={(idx) => { if (showGuide) dismissGuide(); setXWheelIdx(idx); setConceptTip(null); }}
                      color="cyan"
                      disabled={solved || flightState !== 'idle'}
                    />
                    <Lv14MiniDrumWheel
                      label="y 鉛直"
                      items={question.wheelPool}
                      index={yWheelIdx}
                      sign={ySign}
                      onChange={(idx) => { if (showGuide) dismissGuide(); setYWheelIdx(idx); setConceptTip(null); }}
                      color="amber"
                      disabled={solved || flightState !== 'idle'}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={solved || flightState !== 'idle'}
                    onClick={handleLaunchDroneBtn}
                    className={`w-[74px] h-[94px] shrink-0 rounded-xl font-black text-sm flex flex-col items-center justify-center gap-1 px-1 shadow-lg transition-all active:scale-95 cursor-pointer ${
                      solved
                        ? 'bg-emerald-400 border-b-[4px] border-emerald-700 text-emerald-950'
                        : flightState !== 'idle'
                        ? 'bg-slate-700 border-b-[4px] border-slate-900 text-slate-300'
                        : 'bg-gradient-to-b from-amber-300 to-amber-500 border-b-[4px] border-amber-700 text-amber-950 hover:brightness-105 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                    }`}
                  >
                    <span className="text-2xl leading-none">{solved ? '✓' : '🚁'}</span>
                    <span className="text-xs font-black tracking-wide">{solved ? '已對接' : flightState !== 'idle' ? '飛行中' : '起飛'}</span>
                  </button>
                </div>
              ) : (
                /* ===== 遙控器 B（直轉極）：🛞 側面滾花拇指旋鈕 θ ＋ ⚡ 7 檔直立油門推桿 r ＋ 開火大鈕 ===== */
                <div className="flex items-stretch justify-between gap-2">
                  <Lv14SideThumbwheel
                    deg={aimDeg}
                    onChange={(d) => { if (showGuide) dismissGuide(); setAimDeg(d); setConceptTip(null); }}
                    disabled={solved || flightState !== 'idle'}
                  />
                  <Lv14ThrottleLever
                    rVal={aimR}
                    onChange={(r) => { if (showGuide) dismissGuide(); setAimR(r); setConceptTip(null); }}
                    disabled={solved || flightState !== 'idle'}
                  />
                  <button
                    type="button"
                    disabled={solved || flightState !== 'idle'}
                    onClick={handleFirePolarWeapon}
                    className={`w-[74px] shrink-0 rounded-xl font-black text-sm flex flex-col items-center justify-center gap-1 px-1 shadow-lg transition-all active:scale-95 cursor-pointer ${
                      solved
                        ? 'bg-emerald-400 border-b-[4px] border-emerald-700 text-emerald-950'
                        : flightState !== 'idle'
                        ? 'bg-slate-700 border-b-[4px] border-slate-900 text-slate-300'
                        : 'bg-gradient-to-b from-rose-400 via-orange-400 to-amber-500 border-b-[4px] border-rose-800 text-slate-950 hover:brightness-105 shadow-[0_0_14px_rgba(244,63,94,0.42)]'
                    }`}
                  >
                    <span className="text-2xl leading-none">{solved ? '✓' : '⚡'}</span>
                    <span className="text-xs font-black tracking-wide">{solved ? '已擊毀' : flightState !== 'idle' ? '攔截中' : '開火'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !solved)}
            mode={guideMode || 'spotlight'}
            onDismiss={dismissGuide}
            steps={guideMode === 'manual' ? [
              { desc: '極轉直補給：飛船先轉向 θ 再推進 r，用十字鍵決定正負並撥動轉輪（點中央可快選）派出無人機對接！' },
              { desc: '直轉極防衛：軍機雷達會掃出帝國戰艦 (x, y)，用側面滾花輪調 θ、拉油門推桿調 r，按下「開火」發射主砲攔截！' }
            ] : lv14StageKey === 'p0_pre' ? [
              { target: 'lv14-prompt', shape: 'pill', pad: 6, tap: false, desc: '星際飛船即將依極坐標 [r, θ] 進場：先原地轉向 θ，再直線推進距離 r！' }
            ] : lv14StageKey === 'p0_ctrl' ? [
              { target: 'lv14-controls', shape: 'pill', pad: 6, tap: false, desc: '飛船已停泊！先按十字鍵決定正負方向，再上下撥動轉輪（或點中央快選）設定數值，按「起飛」派無人機對接！' }
            ] : lv14StageKey === 'p1_pre' ? [
              { target: 'lv14-prompt', shape: 'pill', pad: 6, tap: false, desc: '帝國主力戰艦入侵！軍機雷達即將貫穿掃出它的直角坐標 (x, y)，請反推距離 r 與方向角 θ！' }
            ] : lv14StageKey === 'p1_ctrl' ? [
              { target: 'lv14-controls', shape: 'pill', pad: 6, tap: false, desc: '戰艦已鎖定！上下滑動側面滾花輪設定 θ（點角度屏可快選），推拉油門設定射程 r，按「開火」攔截！' }
            ] : [
              { target: 'lv14-prompt', shape: 'pill', pad: 6, tap: false, desc: '最終全域實戰！融合軸上補給與光學迷彩隱形戰艦盲射，展現雙坐標轉換實力！' }
            ]}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          levelId={14} practiceSec={practiceSec}
          score={finalScore} baseScore={baseScore} earnedStars={earnedStars}
          correctCount={correctCount} correctedCount={correctedCount} wrongCount={wrongCount} lives={lives}
          progress={progress} targetTotal={starsThreshold[2]} elapsedSec={elapsedSec}
          lifeBonus={lifeBonus} accuracyBonus={accuracyBonus} speedBonus={speedBonus}
          accentClass="text-cyan-600" onCompleteLevel={onCompleteLevel} onRestart={startGame} onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};

export { Level14 };
