import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { CoachOverlay } from '../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../components/Feedback.jsx';
import { GameHUD } from '../components/GameHUD.jsx';
import { LevelResultScreen } from '../components/LevelResultScreen.jsx';
import { FracText, SqrtText } from '../components/MathText.jsx';
import { audio } from '../core/AudioEngine.js';
import { GameModeContext } from '../core/GameContext.js';
import { useLevelGuide } from '../core/useLevelGuide.js';
import { shuffle } from '../utils/shuffle.js';

// ==================== 第 19 關終章組件：聖域王座（三階雙速破盾魔王戰） ====================
const LV19_BOSS_POOLS = {
  0: [
    { id: 'b0_1', tag: '第一聖域 • 銳角知一求一', expr: '已知 sin θ = 3/5 (銳角)，cos θ + tan θ =', ans: '31/20', opts: ['7/5', '31/20', '29/20', '17/12'], tip: '3-4-5：cos θ = 4/5、tan θ = 3/4，相加得 16/20 + 15/20 = 31/20' },
    { id: 'b0_2', tag: '第一聖域 • 特殊角運算', expr: 'sin²30° + cos²30° + tan 45° =', ans: '2', opts: ['1', '3/2', '2', '√3'], tip: '平方關係 sin²30° + cos²30° = 1，加上 tan 45° = 1 得 2' },
    { id: 'b0_3', tag: '第一聖域 • 餘角與商數', expr: 'sin 40° / cos 50° + cos²25° + sin²25° =', ans: '2', opts: ['0', '1', '2', '3/2'], tip: 'cos 50° = sin 40° 故比值為 1，加上平方關係 1 得 2' },
    { id: 'b0_4', tag: '第一聖域 • 特殊角比值', expr: '2 sin 60° · cos 30° =', ans: '3/2', opts: ['1/2', '√3/2', '1', '3/2'], tip: '2 × (√3/2) × (√3/2) = 3/2' },
    { id: 'b0_5', tag: '第一聖域 • 畢氏三元數', expr: '已知 cos θ = 5/13 (銳角)，sin θ · tan θ =', ans: '144/65', opts: ['12/13', '60/169', '144/65', '12/5'], tip: '5-12-13：sin θ = 12/13、tan θ = 12/5，乘積為 144/65' }
  ],
  1: [
    { id: 'b1_1', tag: '第二聖域 • 廣義角化簡', expr: 'sin 390° + cos(−180°) =', ans: '-1/2', opts: ['-3/2', '-1/2', '1/2', '3/2'], tip: 'sin 390° = sin 30° = 1/2，cos(−180°) = −1，相加得 -1/2' },
    { id: 'b1_2', tag: '第二聖域 • (x, y, r) 定義', expr: '終邊過 P(−3, 4)，sin θ + cos θ =', ans: '1/5', opts: ['-7/5', '-1/5', '1/5', '7/5'], tip: 'r = 5，sin θ = 4/5、cos θ = -3/5，相加得 1/5' },
    { id: 'b1_3', tag: '第二聖域 • 象限與軸上角', expr: 'sin 270° − cos 0° + tan 180° =', ans: '-2', opts: ['-2', '-1', '0', '1'], tip: 'sin 270° = -1、cos 0° = 1、tan 180° = 0，故 -1 - 1 + 0 = -2' },
    { id: 'b1_4', tag: '第二聖域 • 廣義特殊角', expr: 'cos 120° + sin 210° =', ans: '-1', opts: ['-√3', '-1', '0', '1'], tip: 'cos 120° = -1/2、sin 210° = -1/2，相加得 -1' },
    { id: 'b1_5', tag: '第二聖域 • 同界角化簡', expr: 'tan(−45°) + cos 405° · √2 =', ans: '0', opts: ['-2', '-1', '0', '2'], tip: 'tan(−45°) = -1，cos 45° · √2 = (√2/2)·√2 = 1，相加得 0' }
  ],
  2: [
    { id: 'b2_1', tag: '第三聖域 • 條件反求角', expr: 'sin θ = 1/2 且 cos θ < 0 (0°≤θ<360°)，θ =', ans: '150°', opts: ['30°', '120°', '150°', '210°'], tip: 'sin θ = 1/2 得 30° 或 150°，因 cos θ < 0（第 II 象限），故 θ = 150°' },
    { id: 'b2_2', tag: '第三聖域 • 極坐標轉換', expr: '極坐標 [4, 120°] 的 x 坐標 =', ans: '-2', opts: ['-2√3', '-2', '2', '2√3'], tip: 'x = r cos θ = 4 · cos 120° = 4 · (−1/2) = -2' },
    { id: 'b2_3', tag: '第三聖域 • 鏡像對稱變換', expr: 'tan(180° − θ) + tan θ =', ans: '0', opts: ['-2 tan θ', '0', '1', '2 tan θ'], tip: '沿 Y 軸翻摺 tan(180° − θ) = −tan θ，相加為 0' },
    { id: 'b2_4', tag: '第三聖域 • 廣義角知一求一', expr: 'cos θ = −5/13 且 sin θ < 0，tan θ =', ans: '12/5', opts: ['-12/5', '-5/12', '5/12', '12/5'], tip: '第 III 象限 x = -5, y = -12，故 tan θ = (-12)/(-5) = 12/5' },
    { id: 'b2_5', tag: '第三聖域 • 雙解與象限篩選', expr: 'tan θ = −1 且 sin θ < 0 (0°≤θ<360°)，θ =', ans: '315°', opts: ['135°', '225°', '300°', '315°'], tip: 'tan θ = -1 得 135° 或 315°，因 sin θ < 0（第 IV 象限），故 θ = 315°' }
  ]
};

const Level19FinalBossMaster = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const CRIT_SECONDS = 15;
  const MAX_LIVES = 3;
  const HEAL_TARGET = 3;
  const [gameState, setGameState] = useState('playing');
  const [bossPhase, setBossPhase] = useState(0); // 0, 1, 2
  const [shieldHp, setShieldHp] = useState(4);
  const [totalDamage, setTotalDamage] = useState(0); // 0..12
  const [lives, setLives] = useState(MAX_LIVES);
  const [healStreak, setHealStreak] = useState(0);
  const [critCount, setCritCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [critTimeLeft, setCritTimeLeft] = useState(CRIT_SECONDS);
  const [question, setQuestion] = useState(null);
  const [solvedAns, setSolvedAns] = useState(null);
  const [wrongOpt, setWrongOpt] = useState(null);
  const [optDragState, setOptDragState] = useState(null);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);

  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const slotRef = useRef(null);
  const bagRefs = useRef({ 0: [], 1: [], 2: [] });
  const startTimeRef = useRef(Date.now());
  const questionMissedRef = useRef(false);
  const pendingNextRef = useRef(null);
  const justSolvedAtRef = useRef(0);

  const bossMeta = [
    { name: '第一聖域守護盾', icon: '🛡️', color: 'from-emerald-500 to-teal-700', border: 'border-emerald-400' },
    { name: '第二聖域星象盾', icon: '🔮', color: 'from-sky-500 to-indigo-700', border: 'border-sky-400' },
    { name: '聖域王座終極核心', icon: '👑', color: 'from-amber-500 via-rose-600 to-purple-800', border: 'border-amber-300' }
  ][bossPhase];

  const bossDefeated = totalDamage >= 12;
  const earnedStars = bossDefeated ? (critCount >= 5 ? 3 : critCount >= 3 ? 2 : 1) : 0;
  const baseScore = totalDamage * 100;
  const lifeBonus = (!isRelaxMode && earnedStars >= 1) ? lives * 100 : 0;
  const accuracyBonus = !isRelaxMode && earnedStars >= 2 ? Math.max(0, 300 - wrongCount * 60) : 0;
  const critBonus = !isRelaxMode && earnedStars >= 1 ? critCount * 60 : 0;
  const finalScore = baseScore + lifeBonus + accuracyBonus + critBonus;

  useEffect(() => {
    if (gameState === 'ended' && earnedStars > 0 && onUpdateStars) {
      onUpdateStars(earnedStars, finalScore);
    }
  }, [gameState, earnedStars, finalScore]);

  const pickNextQuestion = (phaseIdx) => {
    const pool = LV19_BOSS_POOLS[phaseIdx] || LV19_BOSS_POOLS[0];
    if (!bagRefs.current[phaseIdx] || bagRefs.current[phaseIdx].length === 0) {
      bagRefs.current[phaseIdx] = shuffle([...pool]);
    }
    const q = bagRefs.current[phaseIdx].shift();
    questionMissedRef.current = false;
    setQuestion(q);
    setSolvedAns(null);
    setWrongOpt(null);
    setOptDragState(null);
    setConceptTip(null);
    setCritTimeLeft(CRIT_SECONDS);
  };

  const startGame = () => {
    pendingNextRef.current = null;
    bagRefs.current = { 0: [], 1: [], 2: [] };
    startTimeRef.current = Date.now();
    setBossPhase(0);
    setShieldHp(4);
    setTotalDamage(0);
    setLives(MAX_LIVES);
    setHealStreak(0);
    setCritCount(0);
    setCorrectCount(0);
    setWrongCount(0);
    setFeedbackAnim('');
    setGameState('playing');
    pickNextQuestion(0);
    audio.init();
  };

  useEffect(() => { startGame(); }, []);

  useEffect(() => {
    if (gameState !== 'playing' || solvedAns || !question) return;
    const timer = setInterval(() => {
      setCritTimeLeft(t => (t <= 0.1 ? 0 : +(t - 0.1).toFixed(1)));
    }, 100);
    return () => clearInterval(timer);
  }, [gameState, solvedAns, question]);

  const finishNow = () => {
    setElapsedSec(Math.max(0.1, +((Date.now() - startTimeRef.current) / 1000).toFixed(1)));
    setGameState('ended');
  };

  const handleConfirmSkip = () => {
    if (!pendingNextRef.current) return;
    if (Date.now() - justSolvedAtRef.current < 260) return;
    const fn = pendingNextRef.current;
    pendingNextRef.current = null;
    audio.sfxClick();
    fn();
  };

  const lv19CoachSteps = useMemo(() => ([
    {
      target: 'lv19-boss-hud',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 6,
      shape: 'rect',
      tap: false,
      desc: '限時條內答對打出「⚡ 暴擊破盾 ×2」；超時不判敗也不扣心，仍可從容算出普通破盾！'
    },
    {
      target: 'lv19-opts',
      anchorX: 0.5,
      anchorY: 0.5,
      pad: 8,
      shape: 'rect',
      tap: false,
      desc: '點選下方琥珀金膠囊填入空格（亦支援拖曳）'
    }
  ]), []);

  const attemptAnswer = (opt) => {
    if (gameState !== 'playing' || !question || solvedAns || (!isRelaxMode && lives <= 0)) return;
    if (showGuide) dismissGuide();
    if (opt === question.ans) {
      justSolvedAtRef.current = Date.now();
      const isCrit = critTimeLeft > 0;
      const dmg = isCrit ? 2 : 1;
      const nextShield = Math.max(0, shieldHp - dmg);
      const nextTotal = Math.min(12, totalDamage + Math.min(shieldHp, dmg));
      const phaseCleared = nextShield <= 0;
      const nextPhase = phaseCleared ? bossPhase + 1 : bossPhase;
      const defeatedAll = nextPhase > 2;

      audio.sfxBonus();
      setSolvedAns(opt);
      setWrongOpt(null);
      setFeedbackAnim('animate-correct');
      setShieldHp(nextShield);
      setTotalDamage(nextTotal);
      setCorrectCount(c => c + 1);
      if (isCrit) setCritCount(c => c + 1);

      if (!questionMissedRef.current && !isRelaxMode) {
        const nextHeal = healStreak + 1;
        if (nextHeal >= HEAL_TARGET) {
          if (lives < MAX_LIVES) {
            setLives(l => Math.min(MAX_LIVES, l + 1));
            audio.sfxHealLife();
          }
          setHealStreak(0);
        } else {
          setHealStreak(nextHeal);
        }
      }

      setConceptTip({
        node: <SqrtText text={`${isCrit ? '⚡ 暴擊破盾 -2！' : '🛡️ 穩健破盾 -1！'}${question.tip}`} className="font-serif font-black" />,
        tone: 'success',
        canSkip: true,
        skipLabel: defeatedAll ? '王座已破！查看結算 ▸' : '輕點繼續 ▸',
        id: Date.now()
      });

      pendingNextRef.current = () => {
        pendingNextRef.current = null;
        setFeedbackAnim('');
        if (defeatedAll) {
          finishNow();
        } else {
          if (phaseCleared) {
            setBossPhase(nextPhase);
            setShieldHp(4);
          }
          pickNextQuestion(nextPhase);
        }
      };
    } else {
      audio.sfxError();
      setWrongOpt(opt);
      setHealStreak(0);
      const alreadyMissed = questionMissedRef.current;
      questionMissedRef.current = true;
      let gameOver = false;
      if (!alreadyMissed) {
        setWrongCount(w => w + 1);
        if (!isRelaxMode) {
          const nextLives = Math.max(0, lives - 1);
          setLives(nextLives);
          if (nextLives <= 0) {
            gameOver = true;
            audio.sfxLoseLife();
            setTimeout(() => finishNow(), 500);
          } else {
            audio.sfxLoseLife();
          }
        }
      }
      setConceptTip({ text: '再仔細檢核象限正負號與三角比關係！', id: Date.now() });
      setFeedbackAnim('animate-shake');
      if (!gameOver) setTimeout(() => { setFeedbackAnim(''); setWrongOpt(null); }, 360);
    }
  };

  const findSlotHit = (clientX, clientY) => {
    const el = slotRef.current;
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return clientX >= r.left - 22 && clientX <= r.right + 22 && clientY >= r.top - 18 && clientY <= r.bottom + 18;
  };

  const handleOptDown = (e, opt) => {
    if (gameState !== 'playing' || !question || solvedAns || (!isRelaxMode && lives <= 0)) return;
    e.preventDefault();
    audio.init();
    const touchOffsetY = e.pointerType === 'touch' ? 46 : 0;
    setOptDragState({
      opt,
      startX: e.clientX,
      startY: e.clientY,
      clientX: e.clientX,
      clientY: e.clientY,
      touchOffsetY,
      moved: false,
      overSlot: findSlotHit(e.clientX, e.clientY - touchOffsetY)
    });
  };

  useEffect(() => {
    if (!optDragState) return;
    const onMove = (e) => {
      const offsetY = e.pointerType === 'touch' ? 46 : optDragState.touchOffsetY || 0;
      const dist = Math.hypot(e.clientX - optDragState.startX, e.clientY - optDragState.startY);
      const moved = optDragState.moved || dist >= 8;
      setOptDragState(prev => prev ? {
        ...prev,
        clientX: e.clientX,
        clientY: e.clientY,
        touchOffsetY: offsetY,
        moved,
        overSlot: findSlotHit(e.clientX, e.clientY - offsetY)
      } : null);
    };
    const onUp = (e) => {
      const cur = optDragState;
      setOptDragState(null);
      if (!cur) return;
      if (!cur.moved) {
        attemptAnswer(cur.opt);
      } else {
        const offsetY = e.pointerType === 'touch' ? 46 : cur.touchOffsetY || 0;
        if (findSlotHit(e.clientX, e.clientY - offsetY)) {
          attemptAnswer(cur.opt);
        }
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [optDragState, question, solvedAns, lives, isRelaxMode]);

  const critPct = Math.max(0, Math.min(100, (critTimeLeft / CRIT_SECONDS) * 100));

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'playing' && question && (
        <div className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
          <GameHUD
            progress={totalDamage}
            starsThreshold={[4, 8, 12]}
            lives={lives}
            maxLives={MAX_LIVES}
            healStreak={healStreak}
            healTarget={HEAL_TARGET}
            unitLabel="盾"
            onManualEnd={finishNow}
            onOpenGuide={openGuide}
          />

          <div className={`relative flex-1 min-h-0 bg-white rounded-3xl border-3 border-amber-950 shadow-xl flex flex-col overflow-hidden transition-all duration-150 ${solvedAns ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={bossPhase} labels={['Boss 第一階 • 銳角與三大關係', 'Boss 第二階 • 廣義角與坐標定義', 'Boss 終極核心 • 反求角・極坐標・對稱']} />

            {/* Boss 護盾與暴擊充能條 */}
            <div data-coach="lv19-boss-hud" className={`bg-gradient-to-r ${bossMeta.color} p-3 text-white border-b-2 border-slate-900 shrink-0 space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-2xl leading-none">{bossMeta.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-black tracking-wide truncate">{bossMeta.name}</div>
                    <div className="text-[10px] font-bold text-white/80">階段 {bossPhase + 1} / 3 • 累計暴擊 {critCount} 次</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <span key={i} className={`w-5 h-3 rounded-sm border transition-all ${i < shieldHp ? 'bg-amber-300 border-white shadow-sm' : 'bg-slate-900/50 border-white/20'}`} />
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-black">
                  <span>{critTimeLeft > 0 ? `⚡ 暴擊充能（${critTimeLeft.toFixed(1)}s 內答對雙倍破盾）` : '🛡️ 穩健思考（超時不扣心，答對普通破盾）'}</span>
                  <span>{critTimeLeft > 0 ? '×2' : '×1'}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-950/50 overflow-hidden border border-white/20">
                  <div
                    className={`h-full transition-all duration-100 ${critTimeLeft > 0 ? 'bg-gradient-to-r from-yellow-300 to-amber-400' : 'bg-sky-400/60'}`}
                    style={{ width: `${critTimeLeft > 0 ? critPct : 100}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 中央魔王題目卡 */}
            <div onClick={handleConfirmSkip} className="relative w-full flex-1 min-h-0 bg-gradient-to-b from-slate-50 to-white flex flex-col items-center justify-center p-4 overflow-hidden text-center">
              <HintBanner tip={conceptTip} />
              <div className="text-[11px] font-black text-purple-700 bg-purple-100 border border-purple-200 px-3 py-0.5 rounded-full mb-3">
                {question.tag}
              </div>
              <div className="text-lg sm:text-xl font-serif font-black text-slate-900 leading-relaxed max-w-sm">
                <SqrtText text={question.expr} />
              </div>
              <div className="mt-4 flex items-center justify-center gap-2">
                <span
                  ref={slotRef}
                  className={`min-w-[84px] h-[38px] px-4 rounded-full border-2 font-serif font-black text-lg inline-flex items-center justify-center transition-all ${
                    solvedAns
                      ? 'bg-emerald-400 border-emerald-200 text-emerald-950 shadow-md'
                      : optDragState?.moved && optDragState?.overSlot
                      ? 'bg-amber-300/60 border-amber-500 text-amber-950 scale-110'
                      : 'border-amber-400 bg-amber-100/70 text-amber-800 animate-pulse shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                  }`}
                >
                  {solvedAns ? <FracText value={solvedAns} size="sm" barClass="bg-emerald-950" /> : <span className="text-xs font-sans font-black text-amber-700">填入答案</span>}
                </span>
                <span className="w-6 h-6 inline-flex items-center justify-center shrink-0">
                  <SuccessBadge show={Boolean(solvedAns)} />
                </span>
              </div>
            </div>

            {/* 底部統一深色底列＋琥珀金 3D 膠囊 */}
            <div data-coach="lv19-opts" className="bg-slate-900 border-t-2 border-slate-800 p-2 shrink-0">
              <div className="grid grid-cols-4 gap-2">
                {question.opts.map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onPointerDown={(e) => handleOptDown(e, opt)}
                    className={`py-3 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-serif font-black text-base shadow active:scale-95 touch-none select-none cursor-grab active:cursor-grabbing flex items-center justify-center transition-transform hover:brightness-105 ${wrongOpt === opt ? 'btn-wrong-flash' : ''} ${optDragState?.opt === opt && optDragState.moved ? 'opacity-45 scale-95' : ''}`}
                  >
                    <FracText value={opt} size="sm" barClass="bg-amber-950" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide && !solvedAns)}
            mode={guideMode || 'spotlight'}
            steps={lv19CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          score={finalScore}
          baseScore={baseScore}
          earnedStars={earnedStars}
          correctCount={correctCount}
          wrongCount={wrongCount}
          lives={lives}
          progress={totalDamage}
          targetTotal={12}
          unitLabel="破盾"
          elapsedSec={elapsedSec}
          lifeBonus={lifeBonus}
          accuracyBonus={accuracyBonus}
          speedBonus={critBonus}
          accentClass="text-amber-700"
          onCompleteLevel={onCompleteLevel}
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}

      {typeof document !== 'undefined' && ReactDOM.createPortal(
        <>
          {optDragState && optDragState.moved && (
            <div
              className={`fixed z-[150] pointer-events-none -translate-x-1/2 -translate-y-1/2 px-3.5 py-1.5 rounded-xl border-2 font-serif font-black text-base shadow-2xl ${
                optDragState.overSlot ? 'bg-emerald-400 border-emerald-200 text-emerald-950 scale-110' : 'bg-amber-400 border-white text-amber-950'
              }`}
              style={{ left: optDragState.clientX, top: optDragState.clientY - (optDragState.touchOffsetY || 0) }}
            >
              <FracText value={optDragState.opt} size="sm" barClass="bg-amber-950" />
            </div>
          )}
        </>,
        document.body
      )}
    </div>
  );
};
