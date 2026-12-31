import React, { useEffect, useRef, useState } from 'react';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { StagePhaseStrip } from '../../components/Feedback.jsx';
import { GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { FracText, SqrtText } from '../../components/MathText.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { buildLevel6Deck, level6Thresholds, roleNames } from './Level06Questions.js';
import { Level6Triangle, Level6Pairs } from './Level06Board.jsx';

const phaseLabels = ['畢氏三元數', '根式邊長', '無圖推導'];
const parts = { num: '分子', den: '分母' };
const guideSteps = {
  place: {target:'lv6-tri', tap:true, desc:'分子已亮起。點選對應的邊放入分子，再點另一邊放入分母。'},
  missing: {target:'lv6-opts', desc:'依照畢氏算式，從下方選出第三邊的長度。'},
  fill: {target:'lv6-target-frac', desc:'依照亮起的分子、分母，點選圖中的邊長，完成兩個三角比。'},
  radical: {target:'lv6-opts', desc:'根號可以直接保留。選出第三邊後，照樣點選邊長填入兩個分數。'},
  pairs: {target:'lv6-pairs', desc:'在心中找出第三邊，再選出兩個三角比都正確的一張卡。'}
};
const manual = [guideSteps.place,guideSteps.missing,guideSteps.fill,guideSteps.pairs].map(({desc})=>({desc}));

function GivenRatio({ q, token, placed, onSelect }) {
  const given = q.given;
  return (
    <div data-coach="lv6-clue" className="lv6-clue flex items-center justify-center gap-3 text-white bg-gradient-to-r from-teal-700 to-emerald-800 font-black">
      <span className="rounded-lg bg-white/15 px-2 py-1 text-xs">已知 θ 為銳角</span>
      <span className="font-serif">{given.func} θ =</span>
      {q.phase === 2 ? (
        <span role="math" aria-label={given.val}>
          {/* 已提供完整分數，輔助工具不必再逐個朗讀分子、分母中的根式。 */}
          <span aria-hidden="true"><FracText value={given.val} /></span>
        </span>
      ) :
        <div className="lv6-tokens">
          {Object.keys(parts).map(part=>{
            const done = placed.includes(given[part+'Role']);
            return (
              <button key={part} type="button" disabled={done} aria-pressed={!done && token === part}
                aria-label={'已知'+parts[part]+' '+given[part]} onClick={()=>onSelect(part)}
                className="font-serif rounded-full">
                {given[part]}
              </button>
            );
          })}
        </div>}
    </div>
  );
}

function TargetSlots({ q, filled, slot, ready, onSelect }) {
  return (
    <div data-coach="lv6-target-frac" className="lv6-targets grid grid-cols-2 divide-x divide-teal-200 w-full">
      {q.targets.map((t,i)=>(
        <div key={t.func} className="flex justify-center items-center gap-2">
          <span className="font-serif">{t.func} θ =</span>
          <div className="lv6-tokens">
            {Object.keys(parts).map((part,k)=>{
              const idx = i*2+k;
              const done = filled.includes(idx);
              return (
                <button key={part} type="button" aria-label={t.func+' '+parts[part]+'槽'}
                  aria-pressed={ready && idx === slot} disabled={!ready || done}
                  data-filled={done} onClick={()=>onSelect(idx)} className="rounded-lg">
                  {done ? <SqrtText text={t[part]} className="font-serif" /> : parts[part]}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Derivation({ q, showResult }) {
  return (
    <span className="lv6-derivation">
      {roleNames[q.missing]} = <SqrtText text={'√('+q.expression+')'} />
      {showResult && <> = <SqrtText text={q.lengths[q.missing]} /></>}
    </span>
  );
}

export function Level06({ currentStars, hasSeenGuide = false, onMarkGuideSeen, onUpdateStars, onCompleteLevel, onBackToMap }) {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const maxLives = 3, healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, markRetry, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds:level6Thresholds, maxLives, healTarget, currentStars, onUpdateStars });
  const containerRef = useRef(null);
  const solvedAt = useRef(0);
  const [deck, setDeck] = useState([]);
  const [index, setIndex] = useState(0);
  const [token, setToken] = useState('num');
  const [placed, setPlaced] = useState([]);
  const [missingFilled, setMissingFilled] = useState(false);
  const [filled, setFilled] = useState([]);
  const [slot, setSlot] = useState(0);
  const [rejected, setRejected] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [solved, setSolved] = useState(false);
  const q = deck[index];
  const phase = q?.phase ?? 0;
  const step = solved ? 'done' : phase === 2 ? 'pairs' : placed.length < 2 ? 'place' : missingFilled ? 'fill' : 'missing';
  const guideKey = step === 'missing' && phase === 1 ? 'radical' : step;
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars, hasSeenGuide, onMarkGuideSeen, phase, activeStageKey:solved ? null : guideKey,
    enabled:gameState === 'playing' && !!q, finalStageKey:'pairs'
  });

  function loadQuestion(i) {
    setIndex(i);
    setToken('num');
    setPlaced([]);
    setMissingFilled(false);
    setFilled([]);
    setSlot(0);
    setRejected([]);
    setFeedback(null);
    setSolved(false);
    solvedAt.current = 0;
  }

  function startGame() {
    setDeck(buildLevel6Deck());
    loadQuestion(startSession());
    audio.init();
  }
  useEffect(()=>{ startGame(); }, []);

  const locked = !isRelaxMode && lives <= 0;
  function advance() {
    if (!solved || Date.now() - solvedAt.current < 260) return;
    if (index + 1 === deck.length) finishNow();
    else loadQuestion(index+1);
  }

  function complete() {
    if (solvedAt.current) return;
    solvedAt.current = Date.now();
    audio.sfxBonus();
    setSolved(true);
    setFeedback(null);
    recordCorrect({ delayEndMs:null });
  }

  function mistake(message, role = null, costHeart = true) {
    audio.sfxError();
    if (costHeart) recordWrong({ delayEndMs:650 });
    else markRetry();
    setFeedback({ message, role, id:Date.now() });
  }

  function chooseEdge(role) {
    if (locked) return;
    if (solved) return advance();
    if (step === 'missing') return;
    if (showGuide) dismissGuide();
    if (step === 'place') {
      const expected = q.given[token+'Role'];
      if (placed.includes(role)) return;
      if (role !== expected) {
        mistake(q.given.func+' θ 的'+parts[token]+'應放在'+roleNames[expected]+'，請再找一次。', role);
        return;
      }
      setPlaced([...placed,role]);
      setToken(token === 'num' ? 'den' : 'num');
    } else {
      const target = q.targets[Math.floor(slot/2)];
      const part = slot%2 ? 'den' : 'num';
      const expected = target[part+'Role'];
      if (role !== expected) {
        mistake(target.func+' θ 的'+parts[part]+'要選'+roleNames[expected]+'。', role);
        return;
      }
      const next = [...filled,slot];
      setFilled(next);
      if (next.length === 4) return complete();
      setSlot([0,1,2,3].find(i=>!next.includes(i)));
    }
    setFeedback(null);
    audio.sfxSelect();
  }

  function chooseOption(i) {
    if (solved || locked || rejected.includes(i)) return;
    if (showGuide) dismissGuide();
    const isPair = phase === 2;
    if (isPair && q.pairs[i].correct) return complete();
    if (!isPair && q.options[i] === q.lengths[q.missing]) {
      audio.sfxSelect();
      setMissingFilled(true);
      setFeedback(null);
      setRejected([]);
      return;
    }
    setRejected([...rejected,i]);
    const direction = isPair ? q.pairs[i].hint : q.missing === 'hyp'
      ? '兩股的平方相加，再開根號。' : '從斜邊平方減去已知股平方，再開根號。';
    let hint = direction;
    if (rejected.length > 0) {
      hint = !isPair && rejected.length === 1
        ? '根號裡算出 '+q.squares[q.missing]+'，再找平方等於它的長度。'
        : <Derivation q={q} showResult={rejected.length >= 2} />;
    }
    mistake(hint, null, isPair);
  }

  function prompt() {
    if (step === 'done') return (
      <button type="button" data-hint="success" onClick={advance} className="lv6-success">
        <span><span className="text-emerald-300">✓ </span><Derivation q={q} showResult /></span>
        <span>{index === 8 ? '輕點查看結算' : '輕點繼續'} ▸</span>
      </button>
    );
    if (step === 'missing') return (
      <div data-coach="lv6-opts" className="lv6-options">
        {q.options.map((val,i)=>(
          <button key={val} type="button" disabled={rejected.includes(i)} onClick={()=>chooseOption(i)}
            aria-label={'第三邊 '+val} className="rounded-xl font-serif font-black shadow-sm">
            <SqrtText text={val} />
          </button>
        ))}
      </div>
    );
    if (feedback) return <span key={feedback.id} role="status" data-hint="hint">{feedback.message}</span>;
    if (step === 'place') return '點選對應的邊，放入'+parts[token]+' '+q.given[token];
    if (step === 'fill') return '點選圖中的邊長，填入亮起的'+parts[slot%2 ? 'den' : 'num'];
    return '選出兩個三角比都正確的一組';
  }

  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col justify-between pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState === 'playing' && q && (
        <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden pb-0.5">
          <GameHUD progress={progress} starsThreshold={level6Thresholds} lives={lives} maxLives={maxLives}
            healStreak={healStreak} healTarget={healTarget} onManualEnd={finishNow} onOpenGuide={openGuide} />
          <div data-lesson="task" className="lv6-lesson flex-1 min-h-0 flex flex-col overflow-hidden bg-white">
            <StagePhaseStrip phase={phase} labels={phaseLabels.map(label=>'第 '+(index+1)+' / 9 題 ・ '+label)} />
            <GivenRatio q={q} placed={placed} token={token}
              onSelect={part=>{ setToken(part); setFeedback(null); audio.sfxClick(); }} />
            <div className="lv6-task bg-teal-50 border-b border-teal-200 text-teal-950 font-black">
              {phase === 2 ? (
                <div className="lv6-goal">
                  {q.targets.map(t=>(
                    <span key={t.func} className="inline-flex items-center gap-1 font-serif">
                      {t.func} θ = {solved ? <FracText value={t.val} /> : '？'}
                    </span>
                  ))}
                </div>
              ) : step === 'missing' ? (
                <div className="text-center">
                  <Derivation q={q} />
                  <div className="lv6-subtitle" role="status">
                    {feedback ? <span key={feedback.id} data-hint="hint">{feedback.message}</span> : '選出第三邊的長度'}
                  </div>
                </div>
              ) : <TargetSlots q={q} filled={filled} slot={slot} ready={step === 'fill'}
                  onSelect={i=>{ setSlot(i); setFeedback(null); audio.sfxClick(); }} />}
            </div>
            <div data-board="main" className="lv6-board relative flex-1 min-h-0" onClick={advance}>
              {phase === 2 ? <Level6Pairs q={q} rejected={rejected} solved={solved} onChoose={chooseOption} /> :
                <Level6Triangle q={q} placed={placed} step={step} wrong={feedback?.role} onEdge={chooseEdge} />}
            </div>
            <div className="lv6-footer bg-slate-900 text-slate-100 font-bold">{prompt()}</div>
          </div>
          <CoachOverlay containerRef={containerRef} active={guideMode === 'manual' || (showGuide && !solved)}
            mode={guideMode || 'spotlight'} steps={guideMode === 'manual' ? manual : [guideSteps[guideKey]]}
            onDismiss={dismissGuide} />
        </div>
      )}
      {gameState === 'ended' && (
        <LevelResultScreen score={finalScore} baseScore={baseScore} earnedStars={earnedStars}
          correctCount={correctCount} correctedCount={correctedCount} wrongCount={wrongCount}
          lives={lives} progress={progress} targetTotal={level6Thresholds[2]} elapsedSec={elapsedSec}
          lifeBonus={lifeBonus} accuracyBonus={accuracyBonus} speedBonus={speedBonus}
          accentClass="text-teal-600" onCompleteLevel={onCompleteLevel} onRestart={startGame} onBackToMap={onBackToMap} />
      )}
    </div>
  );
}
