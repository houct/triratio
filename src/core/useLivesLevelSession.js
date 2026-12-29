import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from './AudioEngine.js';
import { GameModeContext } from './GameContext.js';

// 供本輪回顧參考。只在狀態改變時計時，不進入存檔或原有的效率加分。
export function usePracticeTime(gameState, paused) {
  const { settingsOpen } = React.useContext(GameModeContext);
  const accumulated = useRef(0);
  const [seconds, setSeconds] = useState(0);
  const active = gameState === 'playing' && !paused && !settingsOpen;
  React.useLayoutEffect(() => {
    if (gameState === 'playing') accumulated.current = 0;
    if (gameState === 'ended') setSeconds(Math.round(accumulated.current / 100) / 10);
  }, [gameState]);
  React.useLayoutEffect(() => {
    if (!active) return;
    let since = null;
    const stop = () => {
      if (since !== null) accumulated.current += performance.now() - since;
      since = null;
    };
    const sync = () => {
      if (document.hidden) stop();
      else if (since === null) since = performance.now();
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      stop();
    };
  }, [active]);
  return seconds;
}

const useLivesLevelSession = ({
  starThresholds = [4, 8, 12],
  maxLives = 4,
  maxBonusLives = 2,
  healTarget = 4,
  unitLabel = '題',
  currentStars = 0,
  onUpdateStars
}) => {
  const { isRelaxMode, debugPhase } = React.useContext(GameModeContext);
  const maxTotalLives = maxLives + maxBonusLives;
  const [gameState, setGameState] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [lives, setLives] = useState(maxLives);
  const [healStreak, setHealStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  // 學習回饋獨立計數，避免把同一道題的多次嘗試當成多題。
  const [correctedCount, setCorrectedCount] = useState(0);
  const retryRef = useRef(false);
  const markRetry = useCallback(() => { retryRef.current = true; }, []);
  const [wrongCount, setWrongCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const startTimeRef = useRef(Date.now());
  const endTimerRef = useRef(null);
  const questionMissedRef = useRef(false);

  useEffect(() => () => { if (endTimerRef.current) clearTimeout(endTimerRef.current); }, []);

  const earnedStars = useMemo(() => {
    if (progress >= starThresholds[2]) return 3;
    if (progress >= starThresholds[1]) return 2;
    if (progress >= starThresholds[0]) return 1;
    return 0;
  }, [progress, starThresholds]);

  const baseScore = starThresholds[2] > 0
    ? Math.round((progress / starThresholds[2]) * 900)
    : progress * 100;
  const lifeBonus = (!isRelaxMode && earnedStars >= 1) ? lives * 100 : 0;
  const accuracyBonus = !isRelaxMode
    ? (earnedStars >= 3
        ? Math.max(0, 300 - wrongCount * 60)
        : earnedStars === 2
        ? Math.max(0, 150 - wrongCount * 30)
        : 0)
    : 0;
  const speedBonus = (!isRelaxMode && earnedStars >= 3 && progress > 0)
    ? (() => {
        const avgSec = elapsedSec / progress;
        const targetSec = unitLabel === '波' ? 20 : 8;
        const slope = unitLabel === '波' ? 20 : 50;
        return Math.min(300, Math.max(0, Math.round((targetSec - avgSec) * slope)));
      })()
    : 0;
  const finalScore = baseScore + lifeBonus + accuracyBonus + speedBonus;

  useEffect(() => {
    if (gameState === 'ended' && earnedStars > 0 && onUpdateStars) {
      onUpdateStars(earnedStars, finalScore);
    }
  }, [gameState, earnedStars, finalScore]);

  const finishNow = useCallback(() => {
    const sec = Math.max(0.1, +((Date.now() - startTimeRef.current) / 1000).toFixed(1));
    setElapsedSec(sec);
    setGameState('ended');
  }, []);

  const startSession = useCallback(() => {
    if (endTimerRef.current) clearTimeout(endTimerRef.current);
    const initProg = debugPhase === 2 ? starThresholds[1] : debugPhase === 1 ? starThresholds[0] : 0;
    setProgress(initProg);
    setLives(maxLives);
    setHealStreak(0);
    setCorrectCount(0);
    setCorrectedCount(0);
    retryRef.current = false;
    setWrongCount(0);
    setElapsedSec(0);
    startTimeRef.current = Date.now();
    questionMissedRef.current = false;
    setGameState('playing');
    return initProg;
  }, [maxLives, debugPhase, starThresholds]);

  const recordCorrect = useCallback(({ wasMissed = false, delayEndMs = 460 } = {}) => {
    // 第 05 關同時有多張卡片，錯題歸屬由關卡傳入的 wasMissed 決定。
    if (wasMissed || retryRef.current) setCorrectedCount(n => n + 1);
    retryRef.current = false;
    questionMissedRef.current = false;
    const nextProg = progress + 1;
    setProgress(nextProg);
    setCorrectCount(c => c + 1);
    let didHeal = false;
    if (!wasMissed && !isRelaxMode) {
      const nextHeal = healStreak + 1;
      if (nextHeal >= healTarget) {
        if (lives < maxTotalLives) {
          didHeal = true;
          setLives(l => Math.min(maxTotalLives, l + 1));
          audio.sfxHealLife();
        } else {
          audio.sfxHealCharge(healTarget - 1);
        }
        setHealStreak(0);
      } else {
        if (lives < maxTotalLives) audio.sfxHealCharge(nextHeal - 1);
        setHealStreak(nextHeal);
      }
    }
    if (nextProg >= starThresholds[2]) {
      if (didHeal) {
        setTimeout(() => audio.sfxBonus(), 220);
      } else {
        audio.sfxBonus();
      }
      if (delayEndMs !== null && delayEndMs !== undefined) {
        const finalDelay = didHeal ? Math.max(delayEndMs, 900) : delayEndMs;
        endTimerRef.current = setTimeout(finishNow, finalDelay);
      }
      return { completed: true, nextProgress: nextProg };
    }
    return { completed: false, nextProgress: nextProg };
  }, [progress, healStreak, healTarget, lives, maxTotalLives, isRelaxMode, starThresholds, finishNow]);

  const recordWrong = useCallback(({ delayEndMs = 450, capPerQuestion = true } = {}) => {
    if (capPerQuestion && questionMissedRef.current) {
      return { gameOver: false, nextLives: lives, capped: true };
    }
    if (capPerQuestion) retryRef.current = true;
    questionMissedRef.current = true;
    setWrongCount(w => w + 1);
    setHealStreak(0);
    if (isRelaxMode) return { gameOver: false, nextLives: maxLives };
    const nextLives = Math.max(0, lives - 1);
    setLives(nextLives);
    if (nextLives <= 0) {
      audio.sfxLoseLife();
      setTimeout(() => audio.sfxTimeUp(), 260);
      endTimerRef.current = setTimeout(finishNow, delayEndMs);
      return { gameOver: true, nextLives: 0 };
    }
    audio.sfxLoseLife();
    return { gameOver: false, nextLives };
  }, [isRelaxMode, lives, maxLives, finishNow]);

  return {
    gameState, setGameState, progress, lives, maxLives, healStreak, healTarget,
    correctCount, correctedCount, markRetry, wrongCount, elapsedSec, earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  };
};

export { useLivesLevelSession };
