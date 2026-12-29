import React, { useEffect, useState } from 'react';
import { audio } from '../core/AudioEngine.js';
import { GameModeContext } from '../core/GameContext.js';
import { StarBadge } from './Feedback.jsx';
import { LessonReview } from './LessonReview.jsx';

const ResultStarsShowcase = ({ earnedStars = 0, perfect = true }) => {
  const [litCount, setLitCount] = useState(0);
  useEffect(() => {
    setLitCount(0);
    if (earnedStars <= 0) return;
    const timers = [];
    for (let i = 1; i <= earnedStars; i++) {
      timers.push(setTimeout(() => {
        setLitCount(i);
        if (i === earnedStars) audio.sfxBonus();
        else audio.sfxSelect();
      }, 180 + (i - 1) * 240));
    }
    return () => timers.forEach(clearTimeout);
  }, [earnedStars]);

  const slots = [
    { idx: 1, sizeCls: 'w-11 h-11', posCls: '-rotate-6 translate-y-1' },
    { idx: 2, sizeCls: 'w-14 h-14', posCls: '-translate-y-1.5' },
    { idx: 3, sizeCls: 'w-11 h-11', posCls: 'rotate-6 translate-y-1' }
  ];

  return (
    <div className={`result-stars relative overflow-hidden flex flex-col items-center justify-center rounded-2xl py-2.5 px-4 mb-3 border ${
      earnedStars >= 3
        ? 'bg-gradient-to-b from-amber-50 via-yellow-50/70 to-white border-amber-300/80 shadow-inner'
        : earnedStars >= 1
        ? 'bg-gradient-to-b from-amber-50/70 to-white border-amber-200/70'
        : 'bg-slate-50/70 border-slate-200'
    }`}>
      {earnedStars >= 1 && (
        <div className={`text-[10px] font-black tracking-widest uppercase px-3 py-0.5 rounded-full mb-2 border shadow-sm ${
          earnedStars >= 3
            ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-amber-950 border-amber-500'
            : 'bg-amber-100 text-amber-800 border-amber-300'
        }`}>
          {earnedStars >= 3 ? (perfect ? '★ PERFECT CLEAR! ★' : '★ THREE STARS! ★') : 'STAGE CLEAR!'}
        </div>
      )}
      <div className="flex items-end justify-center gap-3 py-1">
        {slots.map(({ idx, sizeCls, posCls }) => {
          const isFilled = earnedStars >= idx;
          const isLit = litCount >= idx;
          return (
            <div key={idx} className={`relative flex items-center justify-center ${posCls}`}>
              {isFilled && isLit && (
                <span className="pointer-events-none absolute left-1/2 top-1/2 w-10 h-10 rounded-full border-2 border-amber-400 animate-star-ring" />
              )}
              <div className={isFilled ? (isLit ? 'animate-result-star drop-shadow-[0_4px_10px_rgba(245,158,11,0.5)]' : 'opacity-0 scale-50') : 'opacity-80'}>
                <StarBadge filled={isFilled && isLit} className={sizeCls} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const LevelResultScreen = ({
  levelId,
  practiceSec = 0,
  score,
  baseScore = 0,
  earnedStars = 0,
  maxCombo = 0,
  correctCount = 0,
  correctedCount = 0,
  wrongCount = 0,
  maxTime = 60,
  isDojo = false,
  accentClass = 'text-indigo-600',
  lives,
  maxLives = 3,
  progress,
  targetTotal,
  unitLabel = '題',
  elapsedSec = 0,
  lifeBonus = 0,
  accuracyBonus = 0,
  speedBonus = 0,
  onCompleteLevel,
  onRestart,
  onBackToMap
}) => {
  const { isRelaxMode, getNextLevelForResult } = React.useContext(GameModeContext);
  const [reviewOpen, setReviewOpen] = useState(false);
  const relaxActive = isRelaxMode && !isDojo;
  const isLivesMode = lives !== undefined;
  const bonusScore = isLivesMode ? (lifeBonus + speedBonus) : Math.max(0, score - baseScore);
  const firstTry = correctCount - correctedCount;
  const totalAttempts = correctCount + wrongCount;
  const accuracy = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0;
  const avgSec = correctCount > 0 ? (maxTime / correctCount).toFixed(1) : '--';
  const nextLevelObj = !isDojo && earnedStars >= 1 && getNextLevelForResult ? getNextLevelForResult(earnedStars) : null;

  const renderActionButtons = () => (
    <div className="result-actions w-full space-y-2 mt-auto pt-2">
      {!isDojo && earnedStars >= 1 ? (
        nextLevelObj ? (
          <>
            <button
              onClick={() => onCompleteLevel(earnedStars, score, true)}
              className="w-full py-3.5 btn-3d-yellow text-amber-950 font-black text-base rounded-2xl shadow-xl"
            >
              ▶ 下一關：Lv.{nextLevelObj.id} {nextLevelObj.title}
            </button>
            <button
              onClick={() => onCompleteLevel(earnedStars, score, false)}
              className="w-full py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              🗺️ 返回聖域地圖
            </button>
          </>
        ) : (
          <button
            onClick={() => onCompleteLevel(earnedStars, score, false)}
            className="w-full py-3.5 btn-3d-yellow text-amber-950 font-black text-base rounded-2xl shadow-xl"
          >
            🏆 結算並返回地圖
          </button>
        )
      ) : (
        <>
          <button onClick={onRestart} className="w-full py-3.5 btn-3d-green text-white font-black text-base rounded-2xl shadow-xl">🔄 再挑戰一次！</button>
          <button onClick={onBackToMap} className="w-full py-2 text-xs font-bold text-slate-500 bg-slate-100 rounded-xl">返回聖域地圖</button>
        </>
      )}
    </div>
  );

  if (isLivesMode) {
    const review = reviewOpen && (
      <LessonReview levelId={levelId} practiceSec={Math.min(practiceSec, elapsedSec)}
        elapsedSec={elapsedSec} onClose={() => setReviewOpen(false)} />
    );
    const perfect = correctedCount === 0 && wrongCount === 0;
    const outOfLives = !relaxActive && lives <= 0;
    return (
      <>
      {review}
      <div style={reviewOpen ? { display: 'none' } : undefined} className="trial-result flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-4 shadow-2xl flex flex-col justify-between items-center text-center animate-jelly overflow-y-auto no-scrollbar">
        <div className="w-full">
          <div className={`text-xs font-black uppercase tracking-widest mb-1 ${outOfLives ? 'text-rose-600' : accentClass}`}>
            {relaxActive
              ? (earnedStars >= 3 ? '★ 達成三星畢業！' : '🌱 休閒練習結束')
              : outOfLives
              ? (earnedStars >= 1 ? '💔 餘命耗盡（保留星等）' : '💔 餘命耗盡，再接再厲')
              : earnedStars < 3 ? '本輪練習結束'
              : perfect ? '👑 達成三星完美通關！' : '👑 三星通關，完成全部訂正！'}
          </div>
          <h3 className="text-2xl font-black text-indigo-950 mb-2">{relaxActive ? '休閒練習結算' : '試煉結算'}</h3>

          <ResultStarsShowcase earnedStars={earnedStars} perfect={perfect} />

          <div className="result-score bg-slate-100 rounded-2xl p-3 border-2 border-slate-200 w-full mb-2.5">
            <div className="text-[11px] text-slate-500 font-bold">榮譽榜總分（星等依完成進度計算）</div>
            <div className="text-4xl font-black font-mono text-indigo-950 leading-tight">{score}</div>
            <div className="flex items-center justify-center gap-1.5 mt-1.5 flex-wrap">
              <span className="text-[10px] font-black bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded-lg font-mono">
                完成 {baseScore}
              </span>
              {lifeBonus > 0 && (
                <span className="text-[10px] font-black bg-rose-100 border border-rose-300 text-rose-800 px-2 py-0.5 rounded-lg font-mono">
                  ❤️ 餘命 +{lifeBonus}
                </span>
              )}
              {accuracyBonus > 0 && (
                <span className="text-[10px] font-black bg-emerald-100 border border-emerald-300 text-emerald-800 px-2 py-0.5 rounded-lg font-mono">
                  🎯 精準 +{accuracyBonus}
                </span>
              )}
              {speedBonus > 0 && (
                <span className="text-[10px] font-black bg-amber-100 border border-amber-300 text-amber-800 px-2 py-0.5 rounded-lg font-mono">
                  ⚡ 效率 +{speedBonus}
                </span>
              )}
            </div>
          </div>

        </div>
        <div className="flex flex-col w-full flex-1">
          <div className="result-facts grid grid-cols-3 gap-2 w-full text-left mb-3">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 text-center">
              <div className="text-[10px] font-black text-emerald-700">完成進度</div>
              <div className="text-sm font-black font-mono text-emerald-950 mt-0.5">{progress}/{targetTotal}{unitLabel}</div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-center">
              <div className="text-[10px] font-black text-rose-700">剩餘愛心</div>
              <div className="text-sm font-black font-mono text-rose-950 mt-0.5">
                {relaxActive
                  ? '∞ 無限'
                  : lives > maxLives
                  ? `❤️ ×${maxLives} + 💛 ×${lives - maxLives}`
                  : `❤️ ×${lives}`}
              </div>
            </div>
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-2.5 text-center">
              <div className="text-[10px] font-black text-sky-700">本次耗時</div>
              <div className="text-sm font-black font-mono text-sky-950 mt-0.5">{elapsedSec.toFixed(1)}s</div>
            </div>
          </div>
          <section aria-label="本次作答紀錄" className="w-full mb-1.5 rounded-xl bg-slate-50 px-2.5 py-2 border border-slate-200">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
              {levelId ? (
                <button type="button" className="relative text-indigo-800 font-black after:absolute after:-inset-y-3 after:inset-x-0"
                  onClick={() => setReviewOpen(true)}>換題練習 ▸</button>
              ) : <span>本次完成 {correctCount} {unitLabel}</span>}
              <span>{correctCount ? '首次答對率 ' + Math.round(firstTry / correctCount * 100) + '%' : '尚未完成'}</span>
            </div>
            <div className="flex h-1.5 my-1.5 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
              <div className="bg-emerald-500" style={{width: (100 * firstTry / (correctCount || 1)) + '%'}} />
              <div className="bg-amber-400" style={{width: (100 * correctedCount / (correctCount || 1)) + '%'}} />
            </div>
            <div className="flex justify-between gap-1 text-xs font-bold">
              <span className="text-emerald-800">首次答對 {firstTry} {unitLabel}</span>
              <span className="text-amber-800">訂正完成 {correctedCount} {unitLabel}</span>
            </div>
            {progress < targetTotal && <p className="text-[11px] text-slate-600 mt-1">尚有 {targetTotal - progress} {unitLabel}未完成，未列入首次答對率。</p>}
          </section>
          {renderActionButtons()}
        </div>
      </div>
      </>
    );
  }

  return (
    <div className="flex-1 my-3 bg-white/95 rounded-3xl border-4 border-indigo-950 p-4 shadow-2xl flex flex-col justify-between items-center text-center animate-jelly overflow-y-auto no-scrollbar">
      <div className="w-full">
        <div className={`text-xs font-black uppercase tracking-widest mb-1 ${accentClass}`}>
          {relaxActive ? (earnedStars >= 3 ? '★ 達成三星畢業！' : '🌱 休閒練習結束') : 'TIME UP! 時間到'}
        </div>
        <h3 className="text-2xl font-black text-indigo-950 mb-2">{isDojo ? '修行結算' : relaxActive ? '休閒練習結算' : '挑戰結算'}</h3>

        {!isDojo && <ResultStarsShowcase earnedStars={earnedStars} />}

        <div className="bg-slate-100 rounded-2xl p-3 border-2 border-slate-200 w-full mb-2.5">
          <div className="text-[11px] text-slate-500 font-bold">最終總分</div>
          <div className="text-4xl font-black font-mono text-indigo-950 leading-tight">{score}</div>
          <div className="flex items-center justify-center gap-2 mt-1.5 flex-wrap">
            <span className="text-[10px] font-black bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded-lg font-mono">
              基礎 {baseScore}
            </span>
            {bonusScore > 0 && (
              <span className="text-[10px] font-black bg-amber-100 border border-amber-300 text-amber-800 px-2 py-0.5 rounded-lg font-mono">
                🔥 連擊/獎勵 +{bonusScore}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 w-full text-left mb-3">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
            <div className="text-[10px] font-black text-emerald-700">答對 / 答錯</div>
            <div className="text-sm font-black font-mono text-emerald-950 mt-0.5">{correctCount} 對 / {wrongCount} 錯</div>
          </div>
          <div className="bg-sky-50 border border-sky-200 rounded-xl p-2.5">
            <div className="text-[10px] font-black text-sky-700">正確率</div>
            <div className="text-sm font-black font-mono text-sky-950 mt-0.5">{accuracy}%</div>
          </div>
          {!relaxActive && (
            <>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                <div className="text-[10px] font-black text-amber-700">最高連擊</div>
                <div className="text-sm font-black font-mono text-amber-950 mt-0.5">{maxCombo} COMBO</div>
              </div>
              <div className="bg-purple-50 border border-purple-200 rounded-xl p-2.5">
                <div className="text-[10px] font-black text-purple-700">平均速度</div>
                <div className="text-sm font-black font-mono text-purple-950 mt-0.5">{avgSec} 秒/題</div>
              </div>
            </>
          )}
        </div>
      </div>

      {renderActionButtons()}
    </div>
  );
};

export { LevelResultScreen };
