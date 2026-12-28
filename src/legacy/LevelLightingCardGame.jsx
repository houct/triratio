import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CoachOverlay } from '../components/CoachOverlay.jsx';
import { HintBanner } from '../components/Feedback.jsx';
import { GameHUD } from '../components/GameHUD.jsx';
import { LevelResultScreen } from '../components/LevelResultScreen.jsx';
import { FracText } from '../components/MathText.jsx';
import { audio } from '../core/AudioEngine.js';
import { useLevelGuide } from '../core/useLevelGuide.js';
import { useLivesLevelSession } from '../core/useLivesLevelSession.js';
import { ANGLE_GROUPS, EVAL_MAP, OPPOSITE_VAL_MAP, TEXT_MAP } from '../data/trig.js';
import { shuffle } from '../utils/shuffle.js';

// ==================== 雙欄波次配對引擎 (Lv.18) ====================
const LevelLightingCardGame = ({ levelData, currentStars, onUpdateStars, onCompleteLevel, onBackToMap, hasSeenGuide = false, onMarkGuideSeen }) => {
  const levelConfig = levelData?.config || { quadrants: ['q1'], funcs: ['sin', 'cos', 'tan'] };
  const livesSession = useLivesLevelSession({
    starThresholds: [2, 4, 6],
    maxLives: 3,
    healTarget: 3,
    unitLabel: '波',
    currentStars,
    onUpdateStars
  });
  const gameState = livesSession.gameState;
  const [wrongCardUids, setWrongCardUids] = useState([]);
  const [conceptTip, setConceptTip] = useState(null);
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);

  // 波次與動態難度狀態（左欄 3→4→5 張、右欄永遠多 1 張干擾卡 4→5→6 張）
  const [waveNumber, setWaveNumber] = useState(1);
  const [pairCount, setPairCount] = useState(3);
  const [leftCards, setLeftCards] = useState([]);
  const [rightCards, setRightCards] = useState([]);
  const [matchedUids, setMatchedUids] = useState(new Set());
  const [animatingOut, setAnimatingOut] = useState([]);
  const [selLeft, setSelLeft] = useState(null);
  const [selRight, setSelRight] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const waveErrorsRef = useRef(0);
  const recentPairsRef = useRef([]);

  const formatQuestionLabel = (funcId, angleId) => {
    return `${TEXT_MAP['func'][funcId]} ${TEXT_MAP['angle_deg'][angleId]}`;
  };

  // 依波次漸進解鎖象限（第 1 波 I~II 象限、第 2 波 I~IV 象限、第 3 波起納入象限角）
  const getWaveQuadrants = useCallback((waveIdx) => {
    if (levelData && levelData.id >= 13 && levelData.id <= 18) {
      if (waveIdx === 1) return ['q1', 'q2'];
      if (waveIdx === 2) return ['q1', 'q2', 'q3', 'q4'];
      return ['q1', 'q2', 'q3', 'q4', 'axis'];
    }
    return levelConfig.quadrants || ['q1'];
  }, [levelData, levelConfig.quadrants]);

  const getWaveScopeLabel = (waveIdx) => {
    if (levelData && levelData.id >= 13 && levelData.id <= 18) {
      if (waveIdx === 1) return '第 I~II 象限特殊角配對';
      if (waveIdx === 2) return '第 I~IV 象限特殊角配對';
      return '全象限 × 軸上角綜合配對';
    }
    return '特殊角雙欄共鳴配對';
  };

  const spawnWave = useCallback((actualPairs, waveIdx) => {
    const quads = getWaveQuadrants(waveIdx);
    const funcs = levelConfig.funcs || ['sin', 'cos', 'tan'];
    const allPairs = [];
    funcs.forEach((funcId) => {
      quads.forEach((qKey) => {
        (ANGLE_GROUPS[qKey] || []).forEach((angleId) => {
          const valId = EVAL_MAP[funcId]?.[angleId];
          if (valId) {
            allPairs.push({ key: `${funcId}_${angleId}`, funcId, angleId, valId });
          }
        });
      });
    });

    const stageValSet = new Set(allPairs.map(p => p.valId));
    const recentSet = new Set(recentPairsRef.current);
    const chosen = [];
    const usedVals = new Set();
    const usedKeys = new Set();

    const primaryPool = shuffle(allPairs.filter(p => !recentSet.has(p.key)));
    for (const item of primaryPool) {
      if (chosen.length >= actualPairs) break;
      if (!usedVals.has(item.valId) && !usedKeys.has(item.key)) {
        usedVals.add(item.valId);
        usedKeys.add(item.key);
        chosen.push(item);
      }
    }

    if (chosen.length < actualPairs) {
      const fallbackPool = [
        ...shuffle(allPairs.filter(p => !recentSet.has(p.key))),
        ...shuffle(allPairs.filter(p => recentSet.has(p.key)))
      ];
      for (const item of fallbackPool) {
        if (chosen.length >= actualPairs) break;
        if (!usedVals.has(item.valId) && !usedKeys.has(item.key)) {
          usedVals.add(item.valId);
          usedKeys.add(item.key);
          chosen.push(item);
        }
      }
    }

    let distractorValId = null;
    for (const item of shuffle([...chosen])) {
      const oppVal = OPPOSITE_VAL_MAP[item.valId];
      if (oppVal && stageValSet.has(oppVal) && !usedVals.has(oppVal)) {
        distractorValId = oppVal;
        break;
      }
    }
    if (!distractorValId) {
      const unusedStageVals = shuffle(Array.from(stageValSet).filter(v => !usedVals.has(v)));
      if (unusedStageVals.length > 0) {
        distractorValId = unusedStageVals[0];
      } else {
        const fallbackGlobalVals = shuffle(Object.keys(TEXT_MAP['val']).filter(v => !usedVals.has(v)));
        distractorValId = fallbackGlobalVals[0] || '0';
      }
    }

    recentPairsRef.current = chosen.map(c => c.key);

    const now = Date.now();
    const lCards = shuffle(chosen).map((item, idx) => ({
      uid: `L_${waveIdx}_${now}_${idx}`,
      pairKey: item.key,
      funcId: item.funcId,
      angleId: item.angleId,
      valId: item.valId,
      label: formatQuestionLabel(item.funcId, item.angleId)
    }));

    const rightPool = [
      ...chosen.map(item => ({ pairKey: item.key, valId: item.valId, isDistractor: false })),
      { pairKey: 'distractor', valId: distractorValId, isDistractor: true }
    ];

    const rCards = shuffle(rightPool).map((item, idx) => ({
      uid: `R_${waveIdx}_${now}_${idx}`,
      pairKey: item.pairKey,
      valId: item.valId,
      isDistractor: item.isDistractor,
      label: TEXT_MAP['val'][item.valId]
    }));

    setPairCount(actualPairs);
    setLeftCards(lCards);
    setRightCards(rCards);
    setMatchedUids(new Set());
    setAnimatingOut([]);
    setSelLeft(null);
    setSelRight(null);
    setWrongCardUids([]);
    setConceptTip(null);
    setIsProcessing(false);
    waveErrorsRef.current = 0;
  }, [getWaveQuadrants, levelConfig.funcs, levelConfig.quadrants, levelData]);

  const startAdventureGame = () => {
    recentPairsRef.current = [];
    setWaveNumber(1);
    livesSession.startSession();
    spawnWave(3, 1);
  };

  useEffect(() => {
    startAdventureGame();
  }, []);

  const checkPairMatch = (lCard, rCard) => {
    setIsProcessing(true);
    if (lCard.valId === rCard.valId) {
      if (showGuide) dismissGuide();
      audio.sfxMatch();
      setConceptTip(null);

      const nextMatched = new Set(matchedUids);
      nextMatched.add(lCard.uid);
      nextMatched.add(rCard.uid);

      const solvedInWave = nextMatched.size / 2;
      const isWaveCleared = solvedInWave >= leftCards.length;
      setAnimatingOut([lCard.uid, rCard.uid]);

      if (isWaveCleared) {
        const hadErrors = waveErrorsRef.current > 0;
        audio.sfxBonus();
        const { completed, nextProgress } = livesSession.recordCorrect({ wasMissed: hadErrors, delayEndMs: 460 });
        const nextPairs = nextProgress >= 4 ? 5 : nextProgress >= 2 ? 4 : 3;
        setTimeout(() => {
          setMatchedUids(nextMatched);
          setAnimatingOut([]);
          setSelLeft(null);
          setSelRight(null);
          if (!completed) {
            const nextWave = waveNumber + 1;
            setWaveNumber(nextWave);
            setConceptTip({
              text: `${hadErrors ? '🛡️ 穩健清波' : '✨ 完美清波'} → 左 ${nextPairs} / 右 ${nextPairs + 1} 張`,
              id: Date.now()
            });
            spawnWave(nextPairs, nextWave);
          }
        }, 300);
      } else {
        setTimeout(() => {
          setMatchedUids(nextMatched);
          setAnimatingOut([]);
          setSelLeft(null);
          setSelRight(null);
          setIsProcessing(false);
        }, 260);
      }
    } else {
      audio.sfxError();
      waveErrorsRef.current += 1;
      setWrongCardUids([lCard.uid, rCard.uid]);
      const degNum = parseInt(lCard.angleId, 10);
      const quadHint = degNum === 0 || degNum === 90 || degNum === 180 || degNum === 270
        ? '象限角看單位圓端點 (x, y)'
        : degNum < 90 ? '第 I 象限全正'
        : degNum < 180 ? '第 II 象限僅 sin > 0'
        : degNum < 270 ? '第 III 象限僅 tan > 0'
        : '第 IV 象限僅 cos > 0';
      setConceptTip({
        text: `提示：${lCard.label} = ${TEXT_MAP.val[lCard.valId]}（${quadHint}）`,
        id: Date.now()
      });

      const { gameOver } = livesSession.recordWrong({ delayEndMs: 450 });
      if (!gameOver) {
        setTimeout(() => {
          setSelLeft(null);
          setSelRight(null);
          setWrongCardUids([]);
          setIsProcessing(false);
        }, 360);
      }
    }
  };

  const handleLeftClick = (card) => {
    if (isProcessing || matchedUids.has(card.uid)) return;
    audio.sfxClick();
    setSelLeft(prev => prev?.uid === card.uid ? null : card);
  };

  const handleRightClick = (card) => {
    if (isProcessing || matchedUids.has(card.uid)) return;
    audio.sfxClick();
    setSelRight(prev => prev?.uid === card.uid ? null : card);
  };

  useEffect(() => {
    if (selLeft && selRight && !isProcessing) {
      checkPairMatch(selLeft, selRight);
    }
  }, [selLeft, selRight]);

  const solvedInCurrentWave = matchedUids.size / 2;

  return (
    <div ref={containerRef} className="w-full h-full flex flex-col pt-0.5 pb-1 relative animate-jelly min-h-0">

      {gameState === 'playing' && (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5">
          <GameHUD livesMode progress={livesSession.progress} starThresholds={[2, 4, 6]} lives={livesSession.lives} maxLives={livesSession.maxLives} healStreak={livesSession.healStreak} healTarget={2} unitLabel="波" onManualEnd={livesSession.finishNow} onOpenGuide={openGuide} />

          <div className="flex-1 min-h-0 bg-white rounded-3xl border-3 border-indigo-950 shadow-xl flex flex-col overflow-hidden transition-all duration-150">
            <div className="bg-slate-800 h-[48px] px-3 flex justify-center items-center gap-2 text-base sm:text-xl font-serif text-white border-b-2 border-slate-700 shrink-0">
              <div className={`px-3 h-[32px] inline-flex items-center justify-center rounded-lg border-b-2 transition-colors shadow-sm font-black ${selLeft ? 'text-sky-300 border-sky-400 bg-slate-700' : 'text-slate-400 border-dashed border-slate-600 bg-slate-900/70 text-xs min-w-[48px]'}`}>
                {selLeft ? selLeft.label : '?'}
              </div>
              <span className="text-slate-400 font-black">=</span>
              <div className={`px-3 h-[32px] inline-flex items-center justify-center rounded-lg border-b-2 transition-colors shadow-sm font-black ${selRight ? 'text-amber-300 border-amber-400 bg-slate-700' : 'text-slate-400 border-dashed border-slate-600 bg-slate-900/70 text-xs min-w-[48px]'}`}>
                {selRight ? <FracText value={selRight.label} size="sm" /> : '?'}
              </div>
            </div>

            <div className="bg-slate-100 border-b border-slate-200 h-6 px-3 flex items-center justify-between text-[11px] font-black text-slate-600 shrink-0">
              <span>{getWaveScopeLabel(waveNumber)}（第 {waveNumber} 波・{solvedInCurrentWave}/{leftCards.length}）</span>
            </div>

            <div className="relative grid grid-cols-2 gap-2.5 flex-1 min-h-0 overflow-hidden p-2.5 bg-slate-50">
              <HintBanner tip={conceptTip} />

              {/* 左區：三角比題目卡（固定單張高度並垂直置中） */}
              <div data-coach="lv18-left" className="bg-white p-1.5 rounded-2xl border-2 border-indigo-100 shadow-inner flex flex-col overflow-hidden">
                <div className="text-[10px] font-black text-indigo-400 text-center uppercase tracking-wider pb-1 shrink-0">題目</div>
                <div className="flex flex-col justify-center gap-1.5 flex-1 min-h-0 overflow-y-auto no-scrollbar">
                  {leftCards.map((card, idx) => {
                    const isMatched = matchedUids.has(card.uid);
                    const isOut = animatingOut.includes(card.uid);
                    const isWrong = wrongCardUids.includes(card.uid);
                    const isSelected = selLeft?.uid === card.uid;
                    if (isMatched) {
                      return (
                        <div key={card.uid} className="h-[46px] sm:h-[52px] shrink-0 rounded-xl border-2 border-dashed border-slate-200 bg-slate-100/60 flex items-center justify-center text-slate-300 font-black text-xs select-none">
                          ✓ 已配對
                        </div>
                      );
                    }
                    return (
                      <button
                        key={card.uid}
                        onClick={() => handleLeftClick(card)}
                        style={{ animationDelay: isOut ? '0s' : `${idx * 0.04}s` }}
                        className={`h-[46px] sm:h-[52px] shrink-0 rounded-xl font-serif font-black text-base sm:text-xl flex items-center justify-center select-none transition-all ${
                          isOut ? 'animate-pop-out z-20' : 'animate-fly-in'
                        } ${
                          isSelected
                            ? 'bg-gradient-to-b from-sky-400 to-blue-600 border-2 border-blue-800 border-b-[3px] text-white translate-y-[2px] shadow-inner ring-2 ring-sky-300'
                            : 'bg-gradient-to-b from-sky-50 to-white border-2 border-sky-200 border-b-[5px] border-b-sky-300 text-indigo-950 shadow-sm hover:-translate-y-[1px]'
                        } ${isWrong ? 'btn-wrong-flash' : ''}`}
                      >
                        {card.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 右區：數值卡（比左欄多 1 張含相反數干擾項，固定單張高度） */}
              <div data-coach="lv18-right" className="bg-white p-1.5 rounded-2xl border-2 border-amber-100 shadow-inner flex flex-col overflow-hidden">
                <div className="text-[10px] font-black text-amber-500 text-center uppercase tracking-wider pb-1 shrink-0">對應數值</div>
                <div className="flex flex-col justify-center gap-1.5 flex-1 min-h-0 overflow-y-auto no-scrollbar">
                  {rightCards.map((card, idx) => {
                    const isMatched = matchedUids.has(card.uid);
                    const isOut = animatingOut.includes(card.uid);
                    const isWrong = wrongCardUids.includes(card.uid);
                    const isSelected = selRight?.uid === card.uid;
                    if (isMatched) {
                      return (
                        <div key={card.uid} className="h-[46px] sm:h-[52px] shrink-0 rounded-xl border-2 border-dashed border-slate-200 bg-slate-100/60 flex items-center justify-center text-slate-300 font-black text-xs select-none">
                          ✓ 已配對
                        </div>
                      );
                    }
                    return (
                      <button
                        key={card.uid}
                        onClick={() => handleRightClick(card)}
                        style={{ animationDelay: isOut ? '0s' : `${idx * 0.04}s` }}
                        className={`h-[46px] sm:h-[52px] shrink-0 rounded-xl font-serif font-black text-base sm:text-xl flex items-center justify-center select-none transition-all ${
                          isOut ? 'animate-pop-out z-20' : 'animate-fly-in'
                        } ${
                          isSelected
                            ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-amber-700 border-b-[3px] text-amber-950 translate-y-[2px] shadow-inner ring-2 ring-amber-300'
                            : 'bg-gradient-to-b from-amber-50 to-white border-2 border-amber-200 border-b-[5px] border-b-amber-300 text-amber-950 shadow-sm hover:-translate-y-[1px]'
                        } ${isWrong ? 'btn-wrong-flash' : ''}`}
                      >
                        <FracText value={card.label} size="md" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {gameState === 'ended' && (
        <LevelResultScreen
          livesMode
          score={livesSession.finalScore}
          baseScore={livesSession.baseScore}
          lifeBonus={livesSession.lifeBonus}
          accuracyBonus={livesSession.accuracyBonus}
          speedBonus={livesSession.speedBonus}
          earnedStars={livesSession.earnedStars}
          lives={livesSession.lives}
          maxLives={4}
          elapsedSec={livesSession.elapsedSec}
          correctCount={livesSession.correctCount}
          wrongCount={livesSession.wrongCount}
          starThresholds={[2, 4, 6]}
          unitLabel="波"
          accentClass="text-amber-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={startAdventureGame}
          onBackToMap={onBackToMap}
        />
      )}

      <CoachOverlay
        containerRef={containerRef}
        active={guideMode === 'manual' || (showGuide && gameState === 'playing')}
        mode={guideMode || 'spotlight'}
        onDismiss={dismissGuide}
        steps={[
          { target: 'lv18-left', text: '先點選左側一張三角比題目卡', shape: 'ellipse', pad: 6, tap: true },
          { target: 'lv18-right', text: '再點選右側對應的數值卡配對', shape: 'ellipse', pad: 6, tap: true }
        ]}
      />
    </div>
  );
};
