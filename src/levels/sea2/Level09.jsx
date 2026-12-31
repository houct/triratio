import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { usePointerGesture } from '../../core/usePointerGesture.js';
import { CoachOverlay } from '../../components/CoachOverlay.jsx';
import { StagePhaseStrip, SuccessBadge } from '../../components/Feedback.jsx';
import { GameHUD } from '../../components/GameHUD.jsx';
import { LevelResultScreen } from '../../components/LevelResultScreen.jsx';
import { FracText, SqrtText, formatRatioChain } from '../../components/MathText.jsx';
import { audio } from '../../core/AudioEngine.js';
import { GameModeContext } from '../../core/GameContext.js';
import { useStagedLevelGuide } from '../../core/useLevelGuide.js';
import { useLivesLevelSession } from '../../core/useLivesLevelSession.js';
import { buildLevel9Deck, level9Thresholds as starsThreshold } from './Level09Questions.js';
import { CoordinateValue, gridPoint, Level9Board } from './Level09Board.jsx';

const phaseNames = ['整數坐標與鏡射','由坐標求動徑','根式坐標與整數動徑'];
const partName = {num:'分子',den:'分母'};
const steps = ['num','den'];

function SolvedRatio({ q }) {
  const { func, numKey, denKey } = q.spec;
  const chain = formatRatioChain(func+' θ',numKey+'/'+denKey,q[numKey+'Val'],q[denKey+'Val']);
  return <div className="lv9-solved font-serif font-black" role="status" aria-label={chain}>
    {chain.split(' = ').map((value,i)=><React.Fragment key={i}>
      {i>0 && <span>=</span>}
      <FracText value={value} size="lg" />
    </React.Fragment>)}
  </div>;
}

function Level09({ currentStars, onUpdateStars, onCompleteLevel, onBackToMap, hasSeenGuide = false, onMarkGuideSeen }) {
  const { isRelaxMode } = React.useContext(GameModeContext);
  const maxLives = 3, healTarget = 3;
  const {
    gameState, progress, lives, healStreak, correctCount, correctedCount, wrongCount, elapsedSec,
    earnedStars, baseScore, lifeBonus, accuracyBonus, speedBonus, finalScore,
    startSession, recordCorrect, recordWrong, finishNow
  } = useLivesLevelSession({ starThresholds: starsThreshold, maxLives, healTarget, currentStars, onUpdateStars });

  const deckRef = useRef([]);
  const [question, setQuestion] = useState(null);
  const [stage, setStage] = useState('drag');
  const [curP, setCurP] = useState({x:0,y:0});
  const [dragCoordChip, setDragCoordChip] = useState(null);
  const [slots,setSlots] = useState({});
  const [active,setActive] = useState('num');
  const [tip,setTip] = useState('');
  const [wrong,setWrong] = useState(null);
  const [done,setDone] = useState(false);
  const beginDrag = usePointerGesture();
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const missedRef = useRef(false);
  const pendingRef = useRef(null);
  const wrongTimer = useRef(null);
  const isAutoLocating = question?.phase>0 && stage==='drag';
  const showTargetRing = question?.number===1 && stage==='drag';
  const { showGuide, guideMode, openGuide, dismissGuide } = useStagedLevelGuide({
    currentStars, hasSeenGuide, onMarkGuideSeen,
    activeStageKey: question?.phase===0 ? stage : stage==='pickR' ? 'pickR'+question.phase : null,
    phase: question?.phase ?? 0,
    enabled: gameState==='playing' && !done,
    finalStageKey:'pickR2'
  });

  function nextQuestion(index) {
    clearTimeout(wrongTimer.current);
    pendingRef.current = null;
    missedRef.current = false;
    setQuestion(deckRef.current[index]);
    setCurP({x:0,y:0});
    setDragCoordChip(null);
    setStage('drag');
    setSlots({});
    setActive('num');
    setWrong(null);
    setTip('');
    setDone(false);
  }

  function startGame() {
    deckRef.current = buildLevel9Deck();
    nextQuestion(startSession());
    audio.init();
  }

  useEffect(()=>{
    startGame();
    return ()=>clearTimeout(wrongTimer.current);
  },[]);

  // 後六題沿動徑自動定位。根式坐標不吸附到整數格點。
  useEffect(()=>{
    if (gameState!=='playing' || !isAutoLocating) return;
    let start, frame, timer;
    const step = ts => {
      start ??= ts;
      const t = Math.min(1,(ts-start)/480);
      const eased = 1-(1-t)**3;
      setCurP({x:question.xNum*eased, y:question.yNum*eased});
      if (t<1) frame = requestAnimationFrame(step);
      else {
        audio.sfxSelect();
        timer = setTimeout(()=>setStage('pickR'),140);
      }
    };
    frame = requestAnimationFrame(step);
    return ()=>{cancelAnimationFrame(frame); clearTimeout(timer);};
  },[question,gameState,isAutoLocating]);

  function handleContinue() {
    const pending = pendingRef.current;
    if (!pending || Date.now()-pending.at<260) return;
    pendingRef.current = null;
    audio.sfxClick();
    if (pending.completed) finishNow();
    else nextQuestion(pending.nextProgress);
  }

  function miss(key, explanation) {
    audio.sfxError();
    missedRef.current = true;
    setWrong(key);
    setTip(explanation);
    recordWrong({delayEndMs:480});
    clearTimeout(wrongTimer.current);
    wrongTimer.current = setTimeout(()=>{
      setWrong(null);
      if (key==='ratio') { setSlots({}); setActive('num'); }
    },380);
  }

  const canAnswer = !done && !wrong && !pendingRef.current && (isRelaxMode || lives>0);
  function pickRadius(value) {
    if (!canAnswer || stage!=='pickR') return;
    if (showGuide) dismissGuide(false);
    if (value!==question.rVal) {
      miss(value,'r = √('+question.x2+' + '+question.y2+')');
      return;
    }
    audio.sfxSelect();
    setTip('');
    setStage('ratio');
  }

  function selectTag(key) {
    if (!canAnswer || stage!=='ratio') return;
    if (showGuide) dismissGuide(false);
    const other = active==='num' ? 'den' : 'num';
    setTip('');
    if (slots[other]===key) {
      setSlots({});
      setActive(other);
      audio.sfxClick();
      return;
    }
    const next = {...slots,[active]:key};
    setSlots(next);
    if (!next[other]) {
      audio.sfxSelect();
      setActive(other);
      return;
    }
    const {numKey,denKey,func} = question.spec;
    if (next.num!==numKey || next.den!==denKey) {
      miss('ratio',func+' θ = '+numKey+' / '+denKey);
      return;
    }
    audio.sfxBonus();
    setDone(true);
    const result = recordCorrect({wasMissed:missedRef.current,delayEndMs:null});
    pendingRef.current = {...result,at:Date.now()};
  }

  function startGridDrag(event) {
    if (!canAnswer || stage!=='drag' || isAutoLocating) return;
    const read = e=>gridPoint(svgRef.current,question,e);
    const preview = e=>{
      const pt = read(e);
      if (pt) setCurP(pt);
      setDragCoordChip({
        clientX:Math.max(54,Math.min(window.innerWidth-54,e.clientX)),
        clientY:Math.max(24,e.clientY-(e.pointerType==='touch'?54:28)), point:pt
      });
    };
    if (!beginDrag(event,{
      move:preview,
      cancel:()=>{setDragCoordChip(null);setCurP(curP);},
      commit:e=>{
        setDragCoordChip(null);
        const pt = read(e);
        setCurP(pt || curP);
        if (!pt) return;
        if (pt.x===question.xNum && pt.y===question.yNum) {
          audio.sfxSelect();
          setTip('');
          setStage('ratio');
        } else setTip('目前在 ('+pt.x+', '+pt.y+')');
      }
    })) return;
    if (showGuide) dismissGuide(false);
    preview(event);
  }

  const values = question && 'P('+question.xVal+', '+question.yVal+')';
  const mirror = question?.number===2 ? '對 y 軸鏡射，x 變號' : question?.number===3 ? '對 x 軸鏡射，y 變號' : '';
  return (
    <div ref={containerRef} className="w-full h-full flex-1 flex flex-col pt-0.5 pb-1 relative animate-jelly min-h-0">
      {gameState==='playing' && question && (
        <div className={'flex-1 min-h-0 flex flex-col gap-2 overflow-hidden pb-0.5 '+(wrong?'animate-shake':done?'animate-correct':'')}>
          <GameHUD progress={progress} starsThreshold={starsThreshold} lives={lives} maxLives={maxLives}
            healStreak={healStreak} healTarget={healTarget} onManualEnd={finishNow} onOpenGuide={openGuide} />
          <div data-lesson="task" className={'lv9-lesson flex-1 min-h-0 bg-white rounded-3xl border-3 border-indigo-950 shadow-xl flex flex-col overflow-hidden '+(done?'ring-4 ring-emerald-400/75':'')}>
            <StagePhaseStrip phase={question.phase} labels={phaseNames.map(name=>'第 '+question.number+' / 9 題 ・ '+name)} />
            <div data-coach="lv10-prompt" className="lv9-prompt bg-gradient-to-r from-cyan-600 to-indigo-700 text-white font-bold">
              {stage==='drag' && !isAutoLocating ? <>
                <span>拖曳坐標</span>
                <button type="button" data-coach="lv10-coord-chip" onPointerDown={startGridDrag}
                  className="lv9-point touch-none cursor-grab select-none border-cyan-300">{values}</button>
              </> : <>
                <span className="lv9-point" aria-label={values}><SqrtText text={values} /></span>
                <span className="text-amber-200" data-lv9-radius=""><SqrtText text={'r = '+(stage==='ratio'?question.rVal:'?')} /></span>
              </>}
              <span className="lv9-quad">{question.quad ? '第 '+['I','II','III','IV'][question.quad-1]+' 象限' : '坐標軸上'}</span>
              <SuccessBadge show={done} />
            </div>
            <div data-coach="lv10-ratio-box" className="lv9-ratio bg-cyan-50 border-b border-cyan-200">
              {done ? <SolvedRatio q={question} /> : <>
                <span data-lv9-func="" className="font-serif font-black text-indigo-950">{question.spec.func} θ =</span>
                <div className="lv9-slots font-bold">
                  {steps.map(part=>{
                    const key = slots[part];
                    return <button key={part} type="button" disabled={stage!=='ratio' || !!wrong}
                      data-focus={stage==='ratio' && !wrong && active===part} aria-label={partName[part]}
                      className={wrong==='ratio'?'bg-red-100 border-red-500':'bg-white border-slate-300'}
                      onClick={()=>{setSlots({...slots,[part]:null});setActive(part);audio.sfxClick();}}>
                      {key ? <CoordinateValue symbol={key} value={question[key+'Val']} /> : partName[part]}
                    </button>;
                  })}
                </div>
                <div className="lv9-note" role="status">
                  {tip ? <span data-hint="hint" className="text-rose-700">
                    {stage==='pickR' ? '動徑恆正' : stage==='ratio' ? '再看一次定義' : '再試一次'}<br/>
                    <SqrtText text={tip} />
                  </span> : stage==='ratio' ? <>點選圖上標籤<br/>填入{partName[active]}</> :
                    stage==='pickR' ? <>選出動徑<br/><SqrtText text="r = √(x² + y²)" /></> : isAutoLocating ? '自動定位中' : '將 P 移到格點'}
                </div>
              </>}
            </div>
            <Level9Board q={question} stage={stage} current={curP} svgRef={svgRef} dragging={!!dragCoordChip?.point}
              onDrag={startGridDrag} onSelect={selectTag} done={done} selected={slots.num || slots.den} onContinue={handleContinue} />
            <div className="lv9-footer bg-slate-900 text-slate-100 font-bold">
              {stage==='pickR' ? <div data-coach="lv10-r-opts" className="grid grid-cols-4 gap-2 w-full">
                {question.rOptions.map(label=><button key={label} type="button" aria-label={'r = '+label}
                  onClick={()=>pickRadius(label)} disabled={!!wrong}
                  className={'font-black rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-4 border-amber-700 text-amber-950 active:scale-95 '+(wrong===label?'btn-wrong-flash':'')}>
                  <SqrtText text={label} />
                </button>)}
              </div> : done ?
                <button type="button" className="lv9-next" onClick={handleContinue}>
                  <span className="text-emerald-300">✓ {mirror || '定義正確'}</span>
                  <span>{question.number===9?'輕點查看結算':'輕點繼續'} ▸</span>
                </button> :
                <span>{stage==='ratio' ? '點選圖上的 x、y、r，組成三角比' :
                  isAutoLocating ? '觀察 P 點的位置' : mirror || '拖曳藍點或直接點選目標格點'}</span>}
            </div>
          </div>
        </div>
      )}

      {/* P0 拖曳 P(x, y) 坐標點浮動膠囊 */}
      {typeof document !== 'undefined' && ReactDOM.createPortal(
        <>
          {dragCoordChip && question && (
            <div
              className="fixed z-[150] pointer-events-none -translate-x-1/2 -translate-y-1/2 px-3 py-1 rounded-xl bg-slate-900/95 border-2 border-cyan-300 text-cyan-200 font-mono font-black text-sm shadow-2xl"
              style={{ left: dragCoordChip.clientX, top: dragCoordChip.clientY }}
            >
              P({dragCoordChip.point?.x ?? question.xVal}, {dragCoordChip.point?.y ?? question.yVal})
            </div>
          )}
        </>,
        document.body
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
          elapsedSec={elapsedSec}
          lifeBonus={lifeBonus}
          accuracyBonus={accuracyBonus}
          speedBonus={speedBonus}
          accentClass="text-cyan-600"
          onCompleteLevel={onCompleteLevel}
          onRestart={startGame}
          onBackToMap={onBackToMap}
        />
      )}

      <CoachOverlay
        containerRef={containerRef}
        active={guideMode === 'manual' || (showGuide && gameState === 'playing')}
        mode={guideMode || 'spotlight'}
        onDismiss={dismissGuide}
        steps={guideMode === 'manual' ? (
          question?.phase === 0 ? [
            { text: '拖曳題目上的 (x, y) 坐標膠囊（或直接在網格上）至對應整數格點放開。' },
            { text: '依三角比定義（sin=y/r、cos=x/r、tan=y/x）依序點擊圖上的 x、y、r 標籤填入分子與分母格。' }
          ] : [
            { text: '第二、三階段會自動定位 P 點，根式坐標可以落在格線之間。' },
            { text: '依 r = √(x² + y²) 點選正確的 r 膠囊填入動徑 r = ?。' },
            { text: '依三角比定義（sin=y/r、cos=x/r、tan=y/x）依序點擊圖上的 x、y、r 標籤填入分子與分母格。' }
          ]
        ) : stage === 'pickR' ? [
          {
            targets: [
              { id: 'lv10-r-opts', shape: 'pill', pad: 8 },
              { id: 'lv10-r-drop', shape: 'pill', pad: 12 }
            ],
            target: 'lv10-r-opts',
            tap: false,
            text: question.phase===2 ? '根式坐標也一樣，先將 x、y 分別平方，再相加開根號。' : '依 r = √(x² + y²) 選出動徑長。',
            shape: 'pill',
            pad: 8
          }
        ] : stage === 'ratio' ? [
          {
            target: 'lv10-tri',
            text: '圖上已標出橫坐標 x、縱坐標 y 與動徑 r，先看清各自對應的數值與正負號！',
            shape: 'circle',
            pad: 8,
            tap: false,
            placement: 'bottom'
          },
          {
            targets: [
              { id: 'lv10-demo-tag', shape: 'pill', pad: 10 },
              { id: 'lv10-ratio-box', shape: 'pill', pad: 10 }
            ],
            target: 'lv10-demo-tag',
            tap: false,
            placement: 'bottom',
            text: '請依序點擊圖上的 x、y 或 r 標籤填入「分子 / 分母」框！',
            shape: 'pill',
            pad: 10
          }
        ] : [
          {
            targets: [
              { id: 'lv10-coord-chip', shape: 'pill', pad: 8 },
              showTargetRing
                ? { id: 'lv10-target-dot', shape: 'circle', pad: 12 }
                : { id: 'lv10-tri', shape: 'circle', pad: 6 }
            ],
            target: 'lv10-coord-chip',
            drag: true,
            text: showTargetRing
              ? '按住題目上的坐標膠囊，直接拖進網格目標點放開（也可直接在網格拖曳）！'
              : '按住題目上的坐標膠囊，拖到網格對應的 (x, y) 整數格點放開！',
            shape: 'pill',
            pad: 8
          }
        ]}
      />
    </div>
  );
};

export { Level09 };
