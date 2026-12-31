import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { HintBanner, StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { CompactStarPills, GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { buildLv5RelationsWave, renderLv5CardLabel, renderLv5Solution } from './Level05Questions.jsx';

const Level05 = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) => {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const starsThreshold = [3, 6, 9];
  const maxLives = 3;
  const healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, unitLabel: '題', currentStars, onUpdateStars });

  const [{ phase, angle, leftCards, rightCards }, setWave] = useState({ phase: 0, leftCards: [], rightCards: [] });
  const [matchedUids, setMatchedUids] = useState(new Set());
  const [animatingOut, setAnimatingOut] = useState([]);
  const [selLeft, setSelLeft] = useState(null);
  const [selRight, setSelRight] = useState(null);
  const [justMatched, setJustMatched] = useState(false);
  const [wrongCardUids, setWrongCardUids] = useState([]);
  const [wrongPairs, setWrongPairs] = useState(() => new Set());
  const [isProcessing, setIsProcessing] = useState(false);
  const [conceptTip, setConceptTip] = useState(null);
  const [feedbackAnim, setFeedbackAnim] = useState('');
  const { showGuide, guideMode, openGuide, dismissGuide } = useLevelGuide(currentStars, hasSeenGuide, onMarkGuideSeen);

  const containerRef = useRef(null);
  const missedLeftUidsRef = useRef(new Set());
  const feedbackTimerRef = useRef(null);
  const waveClearTimerRef = useRef(null);
  const pendingWaveNextRef = useRef(null);
  const handleWaveSkip = () => {
    if (!pendingWaveNextRef.current) return;
    clearTimeout(waveClearTimerRef.current);
    const fn = pendingWaveNextRef.current;
    pendingWaveNextRef.current = null;
    audio.sfxClick();
    fn();
  };
  const cancelFeedback = () => {
    clearTimeout(feedbackTimerRef.current);
    clearTimeout(waveClearTimerRef.current);
    pendingWaveNextRef.current = null;
  };
  useEffect(() => cancelFeedback, []);

  const spawnNextWave = (curProg) => {
    const phase = curProg >= starsThreshold[1] ? 2 : curProg >= starsThreshold[0] ? 1 : 0;
    setWave({ phase, ...buildLv5RelationsWave(phase) });
    missedLeftUidsRef.current = new Set();
    setMatchedUids(new Set());
    setAnimatingOut([]);
    setSelLeft(null);
    setSelRight(null);
    setJustMatched(false);
    setWrongCardUids([]);
    setWrongPairs(new Set());
    setIsProcessing(false);
    setConceptTip(null);
  };

  const startGame = () => {
    cancelFeedback();
    setFeedbackAnim('');
    spawnNextWave(startSession());
    audio.init();
  };

  useEffect(() => {
    startGame();
  }, []);

  const lv5CoachSteps = useMemo(() => ([
    {
      target: 'lv5-left',
      pad: 4,
      shape: 'rect',
      tap: false,
      placement: 'bottom',
      desc: '先點選左欄任一張三角比關係式'
    },
    {
      target: 'lv5-right',
      pad: 4,
      shape: 'rect',
      tap: false,
      placement: 'bottom',
      desc: '再點選右欄對應的等價結果完成配對！'
    }
  ]), []);

  const checkPair = (lCard, rCard) => {
    if (!isRelaxMode && lives <= 0) return;
    setIsProcessing(true);
    if (lCard.valKey === rCard.valKey) {
      audio.sfxMatch();
      if (showGuide) dismissGuide();
      setConceptTip(null);
      const nextMatched = new Set(matchedUids);
      nextMatched.add(lCard.uid);
      nextMatched.add(rCard.uid);
      const isWaveDone = nextMatched.size / 2 >= leftCards.length;
      const cardWasMissed = missedLeftUidsRef.current.has(lCard.uid);
      setAnimatingOut([lCard.uid, rCard.uid]);
      setJustMatched(true);
      setFeedbackAnim('animate-correct');

      const holdDur = isWaveDone ? 360 : 420;
      feedbackTimerRef.current = setTimeout(() => {
        setFeedbackAnim('');
        setMatchedUids(nextMatched);
        setAnimatingOut([]);
        const clearPause = 900;
        const { completed, nextProgress } = recordCorrect({
          wasMissed: cardWasMissed,
          delayEndMs: isWaveDone ? clearPause : 520
        });
        if (isWaveDone && !completed) {
          audio.sfxBonus();
          const advanceFn = () => {
            pendingWaveNextRef.current = null;
            spawnNextWave(nextProgress);
          };
          pendingWaveNextRef.current = advanceFn;
          waveClearTimerRef.current = setTimeout(advanceFn, clearPause);
        } else if (!isWaveDone) {
          setSelLeft(null);
          setSelRight(null);
          setJustMatched(false);
          setIsProcessing(false);
        }
      }, holdDur);
    } else {
      audio.sfxError();
      const alreadyMissedCard = missedLeftUidsRef.current.has(lCard.uid);
      missedLeftUidsRef.current.add(lCard.uid);
      setWrongPairs(prev => {
        const next = new Set(prev);
        next.add(`${lCard.uid}|${rCard.uid}`);
        return next;
      });
      let gameOver = false;
      if (!alreadyMissedCard) {
        ({ gameOver } = recordWrong({ delayEndMs: 420, capPerQuestion: false }));
      }
      setWrongCardUids([lCard.uid, rCard.uid]);
      setConceptTip({
        uid: lCard.uid, id: Date.now(),
        node: alreadyMissedCard ? renderLv5Solution(lCard) : lCard.firstHint
      });
      setFeedbackAnim('animate-shake');
      feedbackTimerRef.current = setTimeout(() => {
        setFeedbackAnim('');
        setWrongCardUids([]);
        setSelLeft(null);
        setSelRight(null);
        if (!gameOver) setIsProcessing(false);
      }, 360);
    }
  };

  const handlePickLeft = (card) => {
    if (gameState !== 'playing' || isProcessing || matchedUids.has(card.uid)) return;
    if (selRight && wrongPairs.has(`${card.uid}|${selRight.uid}`)) return;
    if (selLeft?.uid === card.uid) { audio.sfxClick(); setSelLeft(null); return; }
    audio.sfxSelect();
    if (conceptTip && conceptTip.uid !== card.uid) setConceptTip(null);
    setSelLeft(card);
    if (selRight) checkPair(card, selRight);
  };

  const handlePickRight = (card) => {
    if (gameState !== 'playing' || isProcessing || matchedUids.has(card.uid)) return;
    if (selLeft && wrongPairs.has(`${selLeft.uid}|${card.uid}`)) return;
    if (selRight?.uid === card.uid) { audio.sfxClick(); setSelRight(null); return; }
    audio.sfxSelect();
    setSelRight(card);
    if (selLeft) checkPair(selLeft, card);
  };

  const phaseLabel = angle ? `${angle}° 與 ${90 - angle}° 互餘` : phase === 1 ? '移項變形' : '基本關係';

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'idle' && (
        <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-sky-900 p-5 shadow-2xl flex flex-col justify-between text-center items-center">
          <div className="w-full space-y-2.5 pt-2">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-sky-100 border-4 border-sky-500 flex items-center justify-center text-4xl shadow-inner animate-bounce">🌅</div>
            <h2 className="text-2xl font-black text-sky-950 tracking-wide">三大關係試煉</h2>
            <p className="text-xs text-slate-500 font-bold leading-relaxed max-w-xs mx-auto">
              共 3 波 9 題配對左右等價的銳角三角比關係式！涵蓋<span className="text-sky-600 font-black">餘角互換</span>、<span className="text-emerald-600 font-black">平方關係</span>與<span className="text-indigo-600 font-black">商數關係</span>！
            </p>
          </div>
          <CompactStarPills starsThreshold={starsThreshold} livesMode maxLives={maxLives} unitLabel="題" />
          <div className="w-full space-y-2">
            <button onClick={startGame} className="w-full py-4 btn-3d-blue text-white font-black text-lg rounded-2xl shadow-xl tracking-wider active:scale-95">{isRelaxMode ? '🌱 開始休閒練習！' : '🚀 開始試煉！'}</button>
            <button onClick={onBackToMap} className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600">返回聖域地圖</button>
          </div>
        </div>
      )}

      {gameState === 'playing' && (
        <div className={`flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden pb-0.5 ${feedbackAnim}`}>
          <GameHUD
            progress={progress}
            starsThreshold={starsThreshold}
            lives={lives}
            maxLives={maxLives}
            healStreak={healStreak}
            healTarget={healTarget}
            unitLabel="題"
            onManualEnd={() => { cancelFeedback(); finishNow(); }}
            onOpenGuide={openGuide}
          />

          <div data-lesson="task" className={`flex-1 min-h-0 bg-white rounded-3xl border-3 border-sky-950 shadow-xl flex flex-col overflow-hidden transition-shadow duration-150 ${justMatched ? 'ring-4 ring-emerald-400/75' : ''}`}>
            <StagePhaseStrip phase={phase} labels={['基本三大關係（餘角・平方・商數）', '等式移項與餘角平方變形', '三大關係綜合應用']} />
            <div className={`lv5-panel flex items-center justify-center shrink-0 border-b-2 transition-colors ${justMatched ? 'bg-emerald-700 border-emerald-900' : 'bg-slate-800 border-slate-700'}`}>
              {conceptTip ? <HintBanner tip={conceptTip} /> : (
                <div className="lv5-preview font-serif font-black text-center">
                  <span className={selLeft ? 'bg-slate-700 text-sky-300 border-sky-400' : 'border-dashed border-sky-600 text-sky-200'}>
                    {selLeft ? renderLv5CardLabel(selLeft.label, selLeft.frac) : '算式'}
                  </span>
                  <span className={justMatched ? 'text-emerald-100' : 'text-slate-300'}>=</span>
                  <span className={selRight ? 'bg-slate-700 text-amber-300 border-amber-400' : 'border-dashed border-amber-600 text-amber-200'}>
                    {selRight ? renderLv5CardLabel(selRight.label) : '等價結果'}
                  </span>
                  <SuccessBadge show={justMatched} />
                </div>
              )}
            </div>

            <div className="bg-slate-100 border-b border-slate-200 flex justify-between items-center py-1 px-3 shrink-0">
              <span className="text-[11px] font-black text-slate-600">第 <span className="text-sky-700">{phase + 1}/3</span> 波 • {phaseLabel}</span>
              <span className="text-[11px] font-mono font-black text-sky-700">{matchedUids.size / 2} / {leftCards.length}</span>
            </div>

            <div data-board="main" onClick={handleWaveSkip} className="relative grid grid-cols-2 gap-2.5 flex-1 min-h-0 overflow-hidden p-2.5 bg-slate-50">
              <div data-coach="lv5-left" className="bg-white p-1.5 rounded-2xl border-2 border-sky-100 shadow-inner flex flex-col overflow-hidden">
                <div className="text-[10px] font-black text-sky-500 text-center pb-1 shrink-0">算式</div>
                <div className="flex flex-col justify-center gap-1.5 flex-1 min-h-0 overflow-y-auto no-scrollbar">
                  {leftCards.map((card) => {
                    const isMatched = matchedUids.has(card.uid);
                    const isOut = animatingOut.includes(card.uid);
                    const isWrong = wrongCardUids.includes(card.uid);
                    const isSelected = selLeft?.uid === card.uid;
                    const isLockedWrong = Boolean(selRight && wrongPairs.has(`${card.uid}|${selRight.uid}`));
                    if (isMatched) {
                      return (
                        <div key={card.uid} className="matched-equation shrink-0 rounded-xl border-2 border-emerald-200 bg-emerald-50/80 flex flex-col items-center justify-center text-center text-emerald-800 font-serif font-black">
                          {renderLv5CardLabel(card.label, card.frac)}
                          <span className="text-emerald-700">= {card.right} ✓</span>
                        </div>
                      );
                    }
                    return (
                      <button
                        key={card.uid}
                        aria-label={card.label}
                        disabled={isLockedWrong}
                        onClick={() => handlePickLeft(card)}
                        className={`relative shrink-0 rounded-xl font-serif font-black transition-colors flex items-center justify-center text-center ${
                          isOut ? 'animate-pop-out' :
                          isLockedWrong ? 'bg-slate-100 border-2 border-dashed border-slate-300 text-slate-400 opacity-55 cursor-not-allowed' :
                          isSelected ? 'bg-gradient-to-b from-sky-400 to-sky-600 border-2 border-sky-800 text-white ring-2 ring-sky-300' :
                          conceptTip?.uid === card.uid ? 'bg-sky-50 border-2 border-sky-500 text-sky-950 border-dashed' :
                          'bg-gradient-to-b from-sky-50 to-white border-2 border-sky-200 border-b-[4px] border-b-sky-300 text-sky-950 shadow-sm'
                        } ${isWrong ? 'btn-wrong-flash' : ''}`}
                      >
                        {renderLv5CardLabel(card.label, card.frac)}
                        {isLockedWrong && (
                          <span className="absolute top-0 right-0.5 text-[10px] font-sans font-black text-rose-400">✕</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div data-coach="lv5-right" className="bg-white p-1.5 rounded-2xl border-2 border-amber-100 shadow-inner flex flex-col overflow-hidden">
                <div className="text-[10px] font-black text-amber-500 text-center pb-1 shrink-0">等價結果</div>
                <div className="flex flex-col justify-center gap-1.5 flex-1 min-h-0 overflow-y-auto no-scrollbar">
                  {rightCards.map(card => {
                    const isMatched = matchedUids.has(card.uid);
                    const isOut = animatingOut.includes(card.uid);
                    const isWrong = wrongCardUids.includes(card.uid);
                    const isSelected = selRight?.uid === card.uid;
                    const isLockedWrong = Boolean(selLeft && wrongPairs.has(`${selLeft.uid}|${card.uid}`));
                    if (isMatched) return <div key={card.uid} className="shrink-0 rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 flex items-center justify-center text-emerald-600 font-black text-xs">✓ 已配對</div>;
                    return (
                      <button
                        key={card.uid}
                        aria-label={card.label}
                        disabled={isLockedWrong}
                        onClick={() => handlePickRight(card)}
                        className={`relative shrink-0 rounded-xl font-serif font-black text-sm sm:text-base px-2 transition-colors flex items-center justify-center ${
                          isOut ? 'animate-pop-out' :
                          isLockedWrong ? 'bg-slate-100 border-2 border-dashed border-slate-300 text-slate-400 opacity-55 cursor-not-allowed' :
                          isSelected ? 'bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-amber-700 text-amber-950 ring-2 ring-amber-300' :
                          'bg-gradient-to-b from-amber-50 to-white border-2 border-amber-200 border-b-[4px] border-b-amber-300 text-amber-950 shadow-sm'
                        } ${isWrong ? 'btn-wrong-flash' : ''}`}
                      >
                        {renderLv5CardLabel(card.label)}
                        {isLockedWrong && (
                          <span className="absolute top-0 right-0.5 text-[10px] font-sans font-black text-rose-400">✕</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          <CoachOverlay
            containerRef={containerRef}
            active={guideMode === 'manual' || (gameState === 'playing' && showGuide)}
            mode={guideMode || 'spotlight'}
            steps={lv5CoachSteps}
            onDismiss={dismissGuide}
          />
        </div>
      )}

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
          unitLabel="題"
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

export { Level05 };
