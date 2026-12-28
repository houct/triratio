import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfettiOverlay } from '../components/ConfettiOverlay.jsx';
import { audio } from '../core/AudioEngine.js';
import { ENABLE_CREDITS, THANKS_CENTER, DESIGN_TEAM } from '../core/config.js';
import { HEX_NODES_3D } from '../data/mapLayout.js';
import { PUZZLE_PIECES_META } from '../data/puzzles.js';
import { seas } from '../levels/index.js';
import { mountMapScene, preloadFireworks } from './MapScene.js';

const finaleCredits = [
  { label: 'PRODUCTION & INSTRUCTIONAL DESIGN', main: '製作與教學設計', sub: '侯杰材 ／ 國立陽明交大附中', team: DESIGN_TEAM },
  { label: 'VISUAL & MUSICAL TRIBUTE', main: '視覺與音樂致敬', sub: '紀念碑谷 ／ 薩爾達傳說' },
  { label: 'SPECIAL THANKS', main: '特別感謝', sub: THANKS_CENTER },
  { label: 'SPECIAL THANKS', main: '特別感謝', sub: '完成這趟幾何旅程的你' },
  { label: '', main: '“Thanks for playing my game.”', sub: '—《Ready Player One, 2018》James Halliday', isQuote: true }
];

const ThreeDIslandMap = ({
  levels,
  gameMode,
  userProgress,
  adventureTotalStars,
  getLevelLockStatus,
  initialViewSnapshot,
  mapCtrlRef,
  useSimpleMap,
  onWebGLUnavailable,
  celebration = null,
  onCelebrationDone = null,
  pendingNextWalk = null,
  onNextWalkDone = null,
  debugShowLockedColors = false,
  curtainPhase = 'hidden',
  onMarkStoryFlag = null,
  onPuzzleCinematicChange = null,
  onOpenCertificate = null,
  onStartLevel,
  onOpenShrine1,
  onOpenShrine2,
  onOpenShrine3,
  onOpenStatus,
  onLockedAttempt
}) => {
  const mountRef = useRef(null);
  const sceneCtrlRef = useRef(null);
  const guidePinRef = useRef(null);
  const shrinePinRef = useRef(null);
  const shrine2PinRef = useRef(null);
  const pendingWalkRef = useRef(pendingNextWalk);
  pendingWalkRef.current = pendingNextWalk;
  const [mapGuideReady, setMapGuideReady] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [chapterCaption, setChapterCaption] = useState(null);
  const [puzzleCutsceneUI, setPuzzleCutsceneUI] = useState(null);
  const [diskInspectMode, setDiskInspectMode] = useState(false);
  const [inspectedPieceId, setInspectedPieceId] = useState(null);
  const diskInspectRef = useRef(false);
  diskInspectRef.current = diskInspectMode;
  const inspectedPieceRef = useRef(null);
  inspectedPieceRef.current = inspectedPieceId;
  const chapterTimerRef = useRef(null);
  const [focusedNodeId, setFocusedNodeId] = useState(
    initialViewSnapshot?.focusedNodeId ?? initialViewSnapshot?.shipNodeId ?? null
  );
  const focusedNodeIdRef = useRef(focusedNodeId);
  focusedNodeIdRef.current = focusedNodeId;
  const [activeSea, setActiveSea] = useState(initialViewSnapshot?.activeSea ?? 'all');
  const activeSeaRef = useRef(activeSea);
  activeSeaRef.current = activeSea;

  const initialProgressLevelId = useMemo(() => {
    if (gameMode === 'free') return 1;
    const nextUnfinished = levels.find(
      l => !l.isPlaceholder && getLevelLockStatus(l.id).unlocked && ((userProgress.stars?.[l.id] || 0) < 1)
    );
    if (nextUnfinished) return nextUnfinished.id;
    const unlockedPlayable = levels.filter(l => !l.isPlaceholder && getLevelLockStatus(l.id).unlocked);
    return unlockedPlayable.length > 0 ? unlockedPlayable[unlockedPlayable.length - 1].id : 1;
  }, [levels, gameMode, userProgress.stars, getLevelLockStatus]);

  const restoredMainLevelId =
    typeof initialViewSnapshot?.lastMainLevelId === 'number'
      ? initialViewSnapshot.lastMainLevelId
      : typeof initialViewSnapshot?.shipNodeId === 'number'
      ? initialViewSnapshot.shipNodeId
      : initialProgressLevelId;

  const [lastMainLevelId, setLastMainLevelId] = useState(restoredMainLevelId);
  const lastMainLevelRef = useRef(restoredMainLevelId);
  lastMainLevelRef.current = lastMainLevelId;

  // 煙火結局沉浸留白期：片尾電影感金色致謝浮字輪播（受 ENABLE_CREDITS 控制）
  const [finaleCreditIdx, setFinaleCreditIdx] = useState(0);
  useEffect(() => {
    if (!ENABLE_CREDITS || !puzzleCutsceneUI || !puzzleCutsceneUI.isFinaleInteractive) {
      setFinaleCreditIdx(0);
      return;
    }
    let idx = 0;
    let timerId = null;
    const scheduleNext = () => {
      timerId = setTimeout(() => {
        idx = (idx + 1) % finaleCredits.length;
        setFinaleCreditIdx(idx);
        scheduleNext();
      }, finaleCredits[idx].isQuote || finaleCredits[idx].team ? 6200 : 3800);
    };
    scheduleNext();
    return () => { if (timerId) clearTimeout(timerId); };
  }, [Boolean(puzzleCutsceneUI && puzzleCutsceneUI.isFinaleInteractive)]);

  const currentTargetNodeId = focusedNodeId || lastMainLevelId;
  const shipDockedNodeId = typeof focusedNodeId === 'number' ? focusedNodeId : lastMainLevelId;

  const callbacksRef = useRef({
    currentTargetNodeId,
    getLevelLockStatus,
    onLockedAttempt,
    onStartLevel,
    onOpenShrine1,
    onOpenShrine2,
    onOpenShrine3,
    gameMode,
    adventureTotalStars,
    userProgress,
    onMarkStoryFlag,
    onOpenCertificate,
    onPuzzleCinematicChange,
    debugShowLockedColors
  });
  callbacksRef.current = {
    currentTargetNodeId,
    getLevelLockStatus,
    onLockedAttempt,
    onStartLevel,
    onOpenShrine1,
    onOpenShrine2,
    onOpenShrine3,
    gameMode,
    adventureTotalStars,
    userProgress,
    onMarkStoryFlag,
    onOpenCertificate,
    onPuzzleCinematicChange,
    debugShowLockedColors
  };

  useEffect(() => mountMapScene({
    mountRef,
    onWebGLUnavailable,
    focusedNodeIdRef,
    setFocusedNodeId,
    callbacksRef,
    pendingWalkRef,
    initialViewSnapshot,
    lastMainLevelRef,
    setLastMainLevelId,
    setActiveSea,
    sceneCtrlRef,
    diskInspectRef,
    setInspectedPieceId,
    setChapterCaption,
    setDiskInspectMode,
    setPuzzleCutsceneUI,
    activeSeaRef,
    mapCtrlRef,
    inspectedPieceRef,
    guidePinRef,
    shrinePinRef,
    shrine2PinRef,
    chapterTimerRef
  }), [useSimpleMap, onWebGLUnavailable]);


  useEffect(() => {
    if (!celebration) return;
    setShowConfetti(true);
    if (sceneCtrlRef.current && sceneCtrlRef.current.triggerCelebration) {
      sceneCtrlRef.current.triggerCelebration(celebration.levelId);
    }
    const timer = setTimeout(() => {
      setShowConfetti(false);
      if (onCelebrationDone) onCelebrationDone();
    }, 2650);
    return () => clearTimeout(timer);
  }, [celebration]);

  useEffect(() => {
    if (!pendingNextWalk || curtainPhase !== 'hidden') return;
    const tid = setTimeout(() => {
      if (sceneCtrlRef.current && sceneCtrlRef.current.walkAndOpenNode) {
        sceneCtrlRef.current.walkAndOpenNode(pendingNextWalk.fromId, pendingNextWalk.toId);
      }
      if (onNextWalkDone) onNextWalkDone();
    }, 220);
    return () => clearTimeout(tid);
  }, [pendingNextWalk, curtainPhase]);

  const SEA_CHAPTER_CAPTIONS = {
    1: {
      eyebrow: 'SANCTUARY I · 第一聖域',
      title: '月光花園',
      line: '光落在直角之上，影便有了比例。',
      eyebrowCls: 'text-emerald-200/95',
      ruleVia: 'via-emerald-300/90',
      gemCls: 'bg-emerald-200 shadow-[0_0_10px_rgba(110,231,183,0.95)]'
    },
    2: {
      eyebrow: 'SANCTUARY II · 第二聖域',
      title: '星象迴廊',
      line: '掙脫直角的樊籠，讓射線隨星辰旋轉不息。',
      eyebrowCls: 'text-sky-200/95',
      ruleVia: 'via-sky-300/90',
      gemCls: 'bg-sky-200 shadow-[0_0_10px_rgba(125,211,252,0.95)]'
    },
    3: {
      eyebrow: 'SANCTUARY III · 第三聖域',
      title: '幻夜秘境',
      line: '不必親抵彼岸，以邊與角便能量盡滄海。',
      eyebrowCls: 'text-purple-200/95',
      ruleVia: 'via-purple-300/90',
      gemCls: 'bg-purple-200 shadow-[0_0_10px_rgba(216,180,254,0.95)]'
    },
    4: {
      eyebrow: 'APEX SANCTUM · 聖域之巔',
      title: '雲端聖堡',
      line: '萬角歸一之境——靜候三枚星印共鳴覺醒。',
      eyebrowCls: 'text-amber-200/95',
      ruleVia: 'via-amber-300/95',
      gemCls: 'bg-amber-200 shadow-[0_0_12px_rgba(253,224,71,0.98)]'
    }
  };

  const handleFocusSea = (seaId) => {
    if (sceneCtrlRef.current) sceneCtrlRef.current.focusSea(seaId);
    const cap = SEA_CHAPTER_CAPTIONS[seaId];
    if (cap) {
      audio.sfxChapterChime(seaId);
      setChapterCaption({ ...cap, key: Date.now() });
      if (chapterTimerRef.current) clearTimeout(chapterTimerRef.current);
      chapterTimerRef.current = setTimeout(() => setChapterCaption(null), 2850);
    } else {
      audio.sfxClick();
      setChapterCaption(null);
    }
  };

  const handleLocateHero = () => {
    audio.sfxClick();
    if (sceneCtrlRef.current?.focusHero) sceneCtrlRef.current.focusHero();
  };

  const isShrineFocused = typeof focusedNodeId === 'string' && focusedNodeId.startsWith('shrine_');
  const focusedShrineObj = isShrineFocused ? HEX_NODES_3D.find(n => n.id === focusedNodeId) : null;
  const focusedLevelObj = !isShrineFocused && focusedNodeId ? levels.find(l => l.id === focusedNodeId) : null;
  const isPlaceholderFocused = Boolean(focusedLevelObj?.isPlaceholder);
  const focusedLockStatus = focusedLevelObj ? getLevelLockStatus(focusedLevelObj.id) : { unlocked: true, reason: '' };
  const focusedStars = focusedLevelObj
    ? (gameMode === 'adventure'
        ? (userProgress.stars[focusedLevelObj.id] || 0)
        : ((userProgress.freeStars && userProgress.freeStars[focusedLevelObj.id]) || 0))
    : 0;
  const focusedHighScore = focusedLevelObj
    ? (gameMode === 'adventure'
        ? ((userProgress.highScores && userProgress.highScores[focusedLevelObj.id]) || 0)
        : ((userProgress.freeHighScores && userProgress.freeHighScores[focusedLevelObj.id]) || 0))
    : 0;

  const handleEnterFocusedShrine = () => {
    if (!focusedShrineObj) return;
    audio.sfxSelect();
    if (focusedShrineObj.id === 'shrine_1') onOpenShrine1();
    else if (focusedShrineObj.id === 'shrine_2') onOpenShrine2();
    else if (focusedShrineObj.id === 'shrine_3') onOpenShrine3 && onOpenShrine3();
  };

  const handleReturnToMainline = () => {
    audio.sfxClick();
    const targetMain = lastMainLevelRef.current || initialProgressLevelId;
    if (sceneCtrlRef.current) sceneCtrlRef.current.selectNode(targetMain);
  };

  const quickTargetLevelObj = useMemo(() => {
    const candidateId = typeof shipDockedNodeId === 'number' ? shipDockedNodeId : lastMainLevelId;
    const candidateLvl = levels.find(l => l.id === candidateId);
    if (candidateLvl && !candidateLvl.isPlaceholder && getLevelLockStatus(candidateLvl.id).unlocked) {
      return candidateLvl;
    }
    return levels.find(l => l.id === initialProgressLevelId) || levels[0];
  }, [levels, shipDockedNodeId, lastMainLevelId, initialProgressLevelId, getLevelLockStatus]);

  const targetSea = focusedLevelObj?.sea ?? (seas[activeSea] ? activeSea : quickTargetLevelObj?.sea);
  useEffect(() => {
    if (!navigator.connection?.saveData) seas[targetSea]?.preload();
  }, [targetSea]);
  useEffect(() => {
    if (!useSimpleMap && userProgress.collectedPuzzles?.length >= 5 && !navigator.connection?.saveData) {
      preloadFireworks();
    }
  }, [useSimpleMap, userProgress.collectedPuzzles]);

  const getDrawerTheme = (sea) => {
    if (sea === 4) {
      return {
        isThrone: true,
        shell: 'bg-gradient-to-b from-amber-100 via-[#fef7e0] to-amber-200/90 border-t-2 sm:border-2 border-amber-500 ring-2 ring-amber-400/50 shadow-[0_-12px_36px_rgba(15,23,42,0.45)]',
        topBar: 'from-amber-400 via-yellow-300 to-amber-500',
        headerWrap: 'bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950/95 px-3.5 pt-2.5 pb-2.5 border-b-2 border-amber-400/60 text-white',
        titleText: 'text-amber-100',
        subText: 'text-amber-200/85',
        badge: 'bg-amber-400 text-amber-950 border-amber-200 shadow-sm',
        badgeLabel: '👑 聖域王座',
        statBox: 'bg-amber-200/60 border-amber-400/70',
        subBtn: 'bg-amber-50 hover:bg-amber-100 border-amber-500/70 text-amber-950 shadow-sm',
        ctaBtn: 'bg-gradient-to-b from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 border-b-4 border-rose-900 ring-1 ring-amber-300/70 text-white',
        closeBtn: 'bg-white/15 hover:bg-white/25 text-amber-100',
        dragHandle: 'bg-amber-300/50',
        watermark: '👑'
      };
    }
    if (sea === 3) {
      return {
        isThrone: false,
        shell: 'bg-gradient-to-b from-[#f0e8fc] via-[#fff7fa] to-[#d8c9ea] border-t-2 sm:border-2 border-purple-500/80 shadow-[0_-12px_36px_rgba(15,23,42,0.38)]',
        topBar: 'from-[#795396] via-[#e4a7b1] to-[#503884]',
        headerWrap: 'px-3.5 pt-2.5 pb-0',
        titleText: 'text-slate-900',
        subText: 'text-purple-900/75',
        badge: 'bg-purple-600 text-white border-purple-700/30 shadow-sm',
        badgeLabel: '🔮 第三聖域',
        statBox: 'bg-purple-200/65 border-purple-300',
        subBtn: 'bg-purple-50 hover:bg-purple-100 border-purple-400/80 text-purple-900 shadow-sm',
        ctaBtn: 'btn-3d-yellow text-amber-950',
        closeBtn: 'bg-purple-200/80 hover:bg-purple-300 text-purple-900',
        dragHandle: 'bg-purple-300',
        watermark: '🔮'
      };
    }
    if (sea === 2) {
      return {
        isThrone: false,
        shell: 'bg-gradient-to-b from-[#e1efff] via-[#f7f9ff] to-[#bcd7ed] border-t-2 sm:border-2 border-sky-500/80 shadow-[0_-12px_36px_rgba(15,23,42,0.38)]',
        topBar: 'from-[#3658a4] via-[#82c6ed] to-[#295b96]',
        headerWrap: 'px-3.5 pt-2.5 pb-0',
        titleText: 'text-slate-900',
        subText: 'text-sky-900/75',
        badge: 'bg-sky-600 text-white border-sky-700/30 shadow-sm',
        badgeLabel: '💠 第二聖域',
        statBox: 'bg-sky-200/65 border-sky-300',
        subBtn: 'bg-sky-50 hover:bg-sky-100 border-sky-400/80 text-sky-900 shadow-sm',
        ctaBtn: 'btn-3d-yellow text-amber-950',
        closeBtn: 'bg-sky-200/80 hover:bg-sky-300 text-sky-900',
        dragHandle: 'bg-sky-300',
        watermark: '💠'
      };
    }
    return {
      isThrone: false,
      shell: 'bg-gradient-to-b from-[#e5f5eb] via-[#f5f8ed] to-[#bbded6] border-t-2 sm:border-2 border-emerald-500/80 shadow-[0_-12px_36px_rgba(15,23,42,0.38)]',
      topBar: 'from-[#186560] via-[#77d4bd] to-[#155561]',
      headerWrap: 'px-3.5 pt-2.5 pb-0',
      titleText: 'text-slate-900',
      subText: 'text-emerald-950/75',
      badge: 'bg-emerald-600 text-white border-emerald-700/30 shadow-sm',
      badgeLabel: '🏛️ 第一聖域',
      statBox: 'bg-emerald-200/65 border-emerald-300',
      subBtn: 'bg-emerald-50 hover:bg-emerald-100 border-emerald-400/80 text-emerald-900 shadow-sm',
      ctaBtn: 'btn-3d-yellow text-amber-950',
      closeBtn: 'bg-emerald-200/80 hover:bg-emerald-300 text-emerald-900',
      dragHandle: 'bg-emerald-300',
      watermark: '🏛️'
    };
  };

  const getShrineTheme = (sea) => {
    if (sea === 3) {
      return {
        spine: 'border-l-4 border-l-purple-500',
        pill: 'bg-purple-100 text-purple-900 border-purple-300',
        infoBar: 'bg-purple-100/80 border-purple-300/80 text-purple-900',
        infoText: '✦ 秘境聖所 • 探索進階幾何奧秘',
        ctaBtn: 'bg-gradient-to-b from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 border-b-4 border-indigo-800 text-white',
        watermark: '🔮'
      };
    }
    if (sea === 2) {
      return {
        spine: 'border-l-4 border-l-sky-500',
        pill: 'bg-sky-100 text-sky-900 border-sky-300',
        infoBar: 'bg-sky-100/80 border-sky-300/80 text-sky-900',
        infoText: '✦ 互動實驗台 • 自由撥動終邊觀察',
        ctaBtn: 'bg-gradient-to-b from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 border-b-4 border-blue-800 text-white',
        watermark: '🧭'
      };
    }
    return {
      spine: 'border-l-4 border-l-emerald-500',
      pill: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      infoBar: 'bg-emerald-100/80 border-emerald-300/80 text-emerald-900',
      infoText: '✦ 典籍寶庫 • 自由查閱不扣愛心',
      ctaBtn: 'bg-gradient-to-b from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 border-b-4 border-teal-800 text-white',
      watermark: '📜'
    };
  };

  const activeDrawerSea = focusedShrineObj ? focusedShrineObj.sea : focusedLevelObj ? focusedLevelObj.sea : 1;
  const drawerTheme = getDrawerTheme(activeDrawerSea);
  const shrineTheme = getShrineTheme(focusedShrineObj ? focusedShrineObj.sea : 1);

  const lv1Stars = gameMode === 'adventure' ? (userProgress.stars?.[1] || 0) : (userProgress.freeStars?.[1] || 0);
  const mapGuidePending = !userProgress.seenStoryFlags?.mapGuide && lv1Stars === 0;

  useEffect(() => {
    if (!mapGuidePending || curtainPhase !== 'hidden') {
      setMapGuideReady(false);
      return;
    }
    const t = setTimeout(() => setMapGuideReady(true), 300);
    return () => clearTimeout(t);
  }, [mapGuidePending, curtainPhase]);

  const showMapPinGuide = mapGuidePending && mapGuideReady && !focusedLevelObj && !focusedShrineObj;
  const showDrawerStartGuide = mapGuidePending && mapGuideReady && focusedLevelObj?.id === 1;
  const showShrine1Guide = lv1Stars >= 1 && !userProgress.seenStoryFlags?.shrine1Guide && curtainPhase === 'hidden' && !focusedLevelObj && !focusedShrineObj;
  const sea2Unlocked = getLevelLockStatus ? getLevelLockStatus(7).unlocked : false;
  const showShrine2Guide = sea2Unlocked && activeSea === 2 && !userProgress.seenStoryFlags?.shrine2Guide && curtainPhase === 'hidden' && !focusedLevelObj && !focusedShrineObj;

  const dismissMapGuide = useCallback(() => {
    if (onMarkStoryFlag) onMarkStoryFlag('mapGuide');
  }, [onMarkStoryFlag]);

  const dismissShrine1Guide = useCallback(() => {
    if (onMarkStoryFlag) onMarkStoryFlag('shrine1Guide');
  }, [onMarkStoryFlag]);

  const dismissShrine2Guide = useCallback(() => {
    if (onMarkStoryFlag) onMarkStoryFlag('shrine2Guide');
  }, [onMarkStoryFlag]);

  useEffect(() => {
    if (activeSea === 1 || activeSea === 2 || activeSea === 3) {
      audio.setBgmSea(activeSea);
    }
  }, [activeSea]);

  useEffect(() => {
    if (focusedShrineObj?.id === 'shrine_1' && !userProgress.seenStoryFlags?.shrine1Guide) {
      dismissShrine1Guide();
    }
    if (focusedShrineObj?.id === 'shrine_2' && !userProgress.seenStoryFlags?.shrine2Guide) {
      dismissShrine2Guide();
    }
  }, [focusedShrineObj, userProgress.seenStoryFlags, dismissShrine1Guide, dismissShrine2Guide]);

  if (useSimpleMap) {
    const stars = gameMode === 'adventure' ? userProgress.stars : userProgress.freeStars;
    const openShrines = [onOpenShrine1, onOpenShrine2, onOpenShrine3];
    return (
      <section aria-label="關卡清單" className="flex-1 min-h-0 w-full max-w-2xl mx-auto overflow-y-auto bg-slate-950 text-white px-4 pb-safe">
        <p className="py-4 text-sm text-sky-100">目前無法顯示 3D 地圖，可從清單選關。重新載入可重試 3D 模式。</p>
        {gameMode === 'adventure' && userProgress.collectedPuzzles?.length >= 6 && (
          <button className="w-full py-3 rounded-xl btn-3d-yellow text-amber-950 font-bold" onClick={onOpenCertificate}>查看通關證書</button>
        )}
        {HEX_NODES_3D.filter(node => node.kind === 'shrine').map(shrine => (
          <section key={shrine.id} className="mb-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-amber-200">{shrine.seaLabel}</h2>
              <button className="p-2 rounded-xl bg-indigo-800 text-sm" onClick={openShrines[shrine.sea - 1]}>{shrine.title}</button>
            </div>
            {levels.filter(level => level.sea === shrine.sea).map(level => {
              const { unlocked, reason } = getLevelLockStatus(level.id);
              return (
                <button key={level.id} disabled={!unlocked} onClick={() => onStartLevel(level.id)}
                  className="w-full mb-1 p-3 flex flex-wrap items-center justify-between gap-1 rounded-xl text-sm bg-slate-800 disabled:opacity-60 active:bg-indigo-700">
                  <span>Lv.{level.id} {level.title}</span>
                  <span className="text-xs text-amber-200">{unlocked ? (stars?.[level.id] || 0) + ' ★' : reason}</span>
                </button>
              );
            })}
          </section>
        ))}
      </section>
    );
  }

  return (
    <div className="flex-1 w-full rounded-none border-t-2 sm:border-t-0 border-indigo-950 overflow-hidden relative z-10 shadow-2xl">
      <div ref={mountRef} data-sky={activeSea} className="sky-vault w-full h-full relative" style={{ touchAction: 'none' }} />
      {showConfetti && <ConfettiOverlay />}

      {showMapPinGuide && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          <div
            ref={guidePinRef}
            className="absolute top-0 left-0 will-change-transform transition-opacity duration-300"
            style={{ opacity: 0 }}
          >
            {/* 氣泡在手指下方，食指指尖精準壓在 Lv.1 銘牌 01 正下方 */}
            <div className="relative">
              <div className="pointer-events-auto absolute -translate-x-1/2" style={{ left: "var(--guide-x,0px)", top: "var(--guide-y,34px)" }}>
                <div className="bg-slate-900/90 backdrop-blur-md text-white border border-amber-400/80 rounded-full px-3 py-1 shadow-xl flex items-center gap-2 whitespace-nowrap animate-jelly">
                  <span className="text-[11px] font-black text-amber-100">
                    {gameMode === 'free' ? '點擊 Lv.1 或任一台柱開始練習' : '點擊 Lv.1 台柱，開始第一場試煉'}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); dismissMapGuide(); }}
                    className="w-6 h-6 rounded-full bg-white/15 hover:bg-rose-500/60 text-[11px] font-black text-slate-200 flex items-center justify-center"
                    aria-label="關閉引導"
                  >
                    ✕
                  </button>
                </div>
              </div>
              <div className="-translate-x-[16px] -translate-y-[8px] relative flex items-center justify-center">
                <span className="absolute -top-1 left-[9px] w-7 h-7 rounded-full border-2 border-amber-400 animate-ping opacity-80" />
                <svg viewBox="0 0 48 56" className="w-10 h-11 drop-shadow-[0_4px_8px_rgba(15,23,42,0.55)] animate-coach-tap">
                  <path
                    d="M15 24V8.5C15 6 17 4 19.5 4C22 4 24 6 24 8.5V21.5C24.8 20.6 26.2 20 27.6 20C29.8 20 31.6 21.4 32.1 23.3C33 22.6 34.2 22.2 35.4 22.2C38.1 22.2 40.2 24.3 40.2 27V36.2C40.2 44.3 33.8 50.5 25.5 50.5H22.2C16.2 50.5 12 46.5 9.8 40.5L6.5 31.8C5.6 29.4 6.8 26.7 9.2 25.8C11.4 25 13.8 25.9 14.9 28L15 24Z"
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                  />
                  <circle cx="19.5" cy="9" r="2.2" fill="#fbbf24" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}

      {showShrine1Guide && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          <div
            ref={shrinePinRef}
            className="absolute top-0 left-0 will-change-transform transition-opacity duration-300"
            style={{ opacity: 0 }}
          >
            <div className="-translate-x-1/2 -translate-y-full pb-2 flex flex-col items-center">
              <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md text-white border border-sky-400/80 rounded-full px-2.5 py-1 shadow-xl flex items-center gap-1.5 whitespace-nowrap animate-jelly">
                <button
                  onClick={() => {
                    dismissShrine1Guide();
                    if (sceneCtrlRef.current) sceneCtrlRef.current.selectNode('shrine_1');
                  }}
                  className="text-[11px] font-black text-sky-100 hover:text-amber-200 flex items-center gap-1"
                >
                  <span>🏛️</span><span>點此開啟銳角聖典</span>
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); dismissShrine1Guide(); }}
                  className="w-4 h-4 rounded-full bg-white/15 hover:bg-rose-500/60 text-[9px] font-black text-slate-200 flex items-center justify-center"
                  aria-label="關閉聖典提示"
                >
                  ✕
                </button>
              </div>
              <span className="w-2 h-2 rotate-45 bg-slate-900 border-r border-b border-sky-400/80 -mt-1" />
            </div>
          </div>
        </div>
      )}

      {showShrine2Guide && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          <div
            ref={shrine2PinRef}
            className="absolute top-0 left-0 will-change-transform transition-opacity duration-300"
            style={{ opacity: 0 }}
          >
            <div className="-translate-x-1/2 -translate-y-full pb-2 flex flex-col items-center">
              <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md text-white border border-sky-400/80 rounded-full px-2.5 py-1 shadow-xl flex items-center gap-1.5 whitespace-nowrap animate-jelly">
                <button
                  onClick={() => {
                    dismissShrine2Guide();
                    if (sceneCtrlRef.current) sceneCtrlRef.current.selectNode('shrine_2');
                  }}
                  className="text-[11px] font-black text-sky-100 hover:text-amber-200 flex items-center gap-1"
                >
                  <span>🧭</span><span>點此開啟廣義角聖典</span>
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); dismissShrine2Guide(); }}
                  className="w-4 h-4 rounded-full bg-white/15 hover:bg-rose-500/60 text-[9px] font-black text-slate-200 flex items-center justify-center"
                  aria-label="關閉廣義角提示"
                >
                  ✕
                </button>
              </div>
              <span className="w-2 h-2 rotate-45 bg-slate-900 border-r border-b border-sky-400/80 -mt-1" />
            </div>
          </div>
        </div>
      )}
      {chapterCaption && !focusedLevelObj && !focusedShrineObj && (
        <div
          key={chapterCaption.key}
          className="pointer-events-none select-none absolute top-0 inset-x-0 z-20 flex justify-center pt-2 pb-5 bg-gradient-to-b from-slate-950/40 via-slate-950/15 to-transparent animate-zelda-banner"
        >
          <div className="flex flex-col items-center text-center px-5 max-w-[340px]">
            <div
              className="font-serif font-black text-[17px] sm:text-[19px] leading-tight text-[#fffdf5] pl-[0.24em] animate-zelda-title"
              style={{ textShadow: '0 1px 10px rgba(2,6,23,0.92), 0 0 18px rgba(251,191,36,0.22)' }}
            >
              {chapterCaption.title}
            </div>
            <div className="my-1 flex items-center justify-center w-36 sm:w-44 animate-zelda-rule">
              <div className={`h-[1px] flex-1 bg-gradient-to-r from-transparent ${chapterCaption.ruleVia} to-amber-100/85`} />
              <span className={`mx-1.5 w-1.5 h-1.5 rotate-45 rounded-[1px] shrink-0 ${chapterCaption.gemCls}`} />
              <div className={`h-[1px] flex-1 bg-gradient-to-l from-transparent ${chapterCaption.ruleVia} to-amber-100/85`} />
            </div>
            <div
              className="text-[11px] font-medium tracking-[0.06em] text-amber-50/90 leading-snug"
              style={{ textShadow: '0 1px 8px rgba(2,6,23,0.95)' }}
            >
              {chapterCaption.line}
            </div>
          </div>
        </div>
      )}

      {/* 電影寬銀幕拼圖過場覆蓋層（pointer-events-auto 徹底封鎖過場誤觸；煙火留白期點夜空可自由放煙火） */}
      {puzzleCutsceneUI && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            if (puzzleCutsceneUI.isFinaleInteractive) {
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
              const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
              sceneCtrlRef.current?.launchInteractiveFirework?.(nx, ny);
            }
          }}
          className={`pointer-events-auto select-none absolute inset-0 z-40 flex flex-col justify-between overflow-hidden ${puzzleCutsceneUI.isFinaleInteractive ? 'cursor-crosshair' : ''}`}
        >
          {/* 上黑邊 */}
          <div className="w-full h-[8%] min-h-[44px] bg-gradient-to-b from-black/95 via-black/85 to-black/0 flex items-center justify-center px-4">
            {puzzleCutsceneUI.countText && (
              <div className="text-[11px] font-bold tracking-[0.26em] text-amber-200/90 animate-fade-in">
                {puzzleCutsceneUI.countText}
              </div>
            )}
          </div>

          {/* 煙火結局留白期：夜空上方極簡電影感片尾致謝浮字（不阻擋點夜空放煙火與聖堡視野） */}
          {ENABLE_CREDITS && puzzleCutsceneUI.isFinaleInteractive && (() => {
            const cur = finaleCredits[finaleCreditIdx];
            return (
              <div data-finale-credits="" className="pointer-events-none flex-1 flex flex-col items-center justify-start pt-3 sm:pt-5 px-5 text-center">
                <div
                  key={`finale-credit-${finaleCreditIdx}`}
                  className="max-w-[360px] animate-fade-in"
                  style={{ textShadow: '0 2px 14px rgba(2,6,23,0.95), 0 0 24px rgba(2,6,23,0.85)' }}
                >
                  {cur.label && (
                    <div className="text-[9.5px] font-bold tracking-[0.3em] text-amber-200/80 uppercase mb-1">
                      {cur.label}
                    </div>
                  )}
                  <div className={`font-serif font-bold tracking-[0.12em] text-amber-50/95 ${cur.isQuote ? 'italic text-sm sm:text-base text-amber-200' : 'text-sm sm:text-[15px]'}`}>
                    {cur.main}
                  </div>
                  {cur.sub && (
                    <div className="text-[11px] sm:text-xs font-bold tracking-[0.12em] text-amber-100/80 mt-1">
                      {cur.sub}
                      {cur.team && <div className="mt-1">{cur.team}</div>}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 下黑邊＋電影微劇情字幕（終章煙火留白期附「領取聖域通關證書」發光鈕） */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full min-h-[124px] sm:min-h-[136px] bg-gradient-to-t from-black/95 via-black/82 to-black/0 pt-6 pb-4 pb-safe px-5 flex flex-col items-center justify-end text-center relative"
          >
            <div key={`pc-sub-${puzzleCutsceneUI.stage}-${puzzleCutsceneUI.pieceId}`} className="max-w-[350px] flex flex-col items-center animate-fade-in">
              <div className={`text-[10px] font-bold tracking-[0.26em] uppercase ${puzzleCutsceneUI.accentCls}`}>
                {puzzleCutsceneUI.era} · {puzzleCutsceneUI.name}
              </div>
              <div className="my-1.5 flex items-center justify-center w-36">
                <div className={`h-[1px] flex-1 bg-gradient-to-r from-transparent ${puzzleCutsceneUI.ruleVia} to-amber-100/80`} />
                <span className="mx-1.5 w-1.5 h-1.5 rotate-45 bg-amber-200 shadow-[0_0_8px_rgba(253,224,71,0.9)]" />
                <div className={`h-[1px] flex-1 bg-gradient-to-l from-transparent ${puzzleCutsceneUI.ruleVia} to-amber-100/80`} />
              </div>
              <div
                className="font-serif text-[13px] sm:text-[14px] font-bold tracking-[0.06em] text-[#fffdf5] leading-relaxed"
                style={{ textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}
              >
                {puzzleCutsceneUI.text}
              </div>
              {puzzleCutsceneUI.isFinaleInteractive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audio.sfxBonus();
                    sceneCtrlRef.current?.skipPuzzleCinematic?.(true);
                  }}
                  className="mt-3 px-5 py-2 rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-amber-950 font-black text-xs sm:text-sm tracking-wider shadow-[0_0_24px_rgba(251,191,36,0.7)] border border-amber-100 hover:brightness-105 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <span>📜</span>
                  <span>領取聖域通關證書</span>
                </button>
              )}
            </div>
            {!puzzleCutsceneUI.isFinaleInteractive && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); audio.sfxClick(); sceneCtrlRef.current?.skipPuzzleCinematic?.(false); }}
                className="pointer-events-auto absolute bottom-2.5 right-3 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold tracking-wider text-slate-200/80 hover:text-white active:scale-95 transition-all cursor-pointer"
              >
                略過 ▶▶
              </button>
            )}
          </div>
        </div>
      )}

      {/* 星盤特寫鑑賞模式 UI（無框深空漸層字幕風，與薩爾達地名及電影過場統一美學） */}
      {diskInspectMode && !puzzleCutsceneUI && (() => {
        const collected = Array.isArray(userProgress.collectedPuzzles) ? userProgress.collectedPuzzles : [];
        const pickedMeta = inspectedPieceId ? PUZZLE_PIECES_META.find(p => p.id === inspectedPieceId) : null;
        const isPickedUnlocked = pickedMeta ? collected.includes(pickedMeta.id) : false;
        return (
          <div className="pointer-events-none select-none absolute inset-0 z-30 flex flex-col justify-between overflow-hidden">
            {/* 上方星盤返回與進度浮標 */}
            <div className="flex items-center justify-between gap-2 px-3 pt-3 bg-gradient-to-b from-slate-950/55 via-slate-950/20 to-transparent pb-4">
              <button
                onClick={() => { audio.sfxClick(); sceneCtrlRef.current?.exitDiskInspect?.(); }}
                className="pointer-events-auto px-3 py-1.5 rounded-full bg-slate-950/65 hover:bg-slate-900/85 backdrop-blur-md border border-amber-300/30 text-amber-100 text-xs font-black flex items-center gap-1 shadow-lg active:scale-95 transition-all"
              >
                <span>←</span><span>返回地圖</span>
              </button>
              <div className="px-3 py-1.5 rounded-full bg-slate-950/60 backdrop-blur-md border border-amber-300/25 text-amber-200/95 text-[11px] font-black tracking-[0.22em] shadow-lg">
                ❖ 失落星盤 · {collected.length} / 6
              </div>
            </div>

            {/* 下方無框深空漸層字幕區（不擋上方 3D 星盤） */}
            <div className="w-full bg-gradient-to-t from-slate-950/92 via-slate-950/72 to-transparent pt-10 pb-5 pb-safe px-5 flex flex-col items-center text-center">
              {!pickedMeta ? (
                <div className="animate-fade-in space-y-1.5 flex flex-col items-center">
                  <div className="text-[10.5px] font-bold tracking-[0.24em] text-amber-200/85 uppercase">
                    STAR DISK CODEX
                  </div>
                  <div
                    className="font-serif text-sm font-bold tracking-[0.1em] text-[#fffdf5]/95"
                    style={{ textShadow: '0 2px 10px rgba(2,6,23,0.95)' }}
                  >
                    點擊星盤上的任一拼圖塊，重溫尋弦紀事
                  </div>
                  {collected.length >= 6 && (
                    <div className="pt-2 flex items-center justify-center gap-2.5 pointer-events-auto">
                      <button
                        type="button"
                        onClick={() => {
                          audio.sfxBonus();
                          if (onOpenCertificate) onOpenCertificate();
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-300 to-yellow-400 text-amber-950 text-xs font-black tracking-wide shadow-[0_0_16px_rgba(251,191,36,0.5)] active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <span>📜</span><span>查看通關證書</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          audio.sfxClick();
                          setDiskInspectMode(false);
                          setInspectedPieceId(null);
                          sceneCtrlRef.current?.playFinaleFireworks?.({
                            onOpenCertificate: () => { if (onOpenCertificate) onOpenCertificate(); }
                          });
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-indigo-500/35 hover:bg-indigo-500/50 border border-indigo-300/50 text-indigo-100 text-xs font-black tracking-wide backdrop-blur-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <span>🎆</span><span>重溫結局煙火</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : isPickedUnlocked ? (
                <div key={`inspect-${pickedMeta.id}`} className="w-full max-w-[356px] flex flex-col items-center animate-fade-in">
                  <div className="flex items-center justify-center gap-2 flex-wrap">
                    <span className={`text-[10.5px] font-bold tracking-[0.24em] uppercase ${pickedMeta.accentCls}`}>
                      {pickedMeta.era}
                    </span>
                    <span className="text-amber-300/50">·</span>
                    <span className="font-serif text-base font-black tracking-[0.14em] text-[#fffdf5]">
                      {pickedMeta.name}
                    </span>
                    <span className="text-[10px] font-mono font-bold tracking-wider text-amber-200/75 px-1.5 py-0.5 rounded bg-white/5 border border-white/10">
                      Lv.{pickedMeta.levels[0]}–{pickedMeta.levels[2]}
                    </span>
                  </div>

                  <div className="my-2 flex items-center justify-center w-44">
                    <div className={`h-[1px] flex-1 bg-gradient-to-r from-transparent ${pickedMeta.ruleVia} to-amber-100/80`} />
                    <span className="mx-2 w-1.5 h-1.5 rotate-45 bg-amber-200 shadow-[0_0_8px_rgba(253,224,71,0.9)]" />
                    <div className={`h-[1px] flex-1 bg-gradient-to-l from-transparent ${pickedMeta.ruleVia} to-amber-100/80`} />
                  </div>

                  <div
                    className="font-serif text-[13.5px] sm:text-sm font-bold tracking-[0.07em] text-[#fffdf5]/95 leading-relaxed space-y-1"
                    style={{ textShadow: '0 2px 12px rgba(2,6,23,0.98)' }}
                  >
                    <div>{pickedMeta.line1}</div>
                    <div>{pickedMeta.line2}</div>
                  </div>

                  <div className="mt-3 flex items-center justify-center gap-3 pointer-events-auto">
                    <button
                      onClick={() => {
                        audio.sfxClick();
                        setDiskInspectMode(false);
                        setInspectedPieceId(null);
                        sceneCtrlRef.current?.playPuzzleCinematic?.(pickedMeta.id, {
                          baseCollected: collected,
                          forceBridge: pickedMeta.id === 6,
                          onDone: () => {
                            setTimeout(() => sceneCtrlRef.current?.focusCastleDisk?.(), 180);
                          }
                        });
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/45 text-amber-100 text-[11px] font-black tracking-[0.14em] backdrop-blur-sm active:scale-95 transition-all flex items-center gap-1.5"
                    >
                      <span>▶</span><span>重播過場</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div key={`inspect-locked-${pickedMeta.id}`} className="w-full max-w-[340px] flex flex-col items-center animate-fade-in">
                  <div className="text-[10.5px] font-bold tracking-[0.22em] text-slate-300/85 uppercase">
                    {pickedMeta.era} · {pickedMeta.name}（尚未覺醒）
                  </div>
                  <div className="my-2 flex items-center justify-center w-36">
                    <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-slate-400/50 to-slate-300/60" />
                    <span className="mx-2 w-1.5 h-1.5 rotate-45 bg-slate-400/70" />
                    <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-slate-400/50 to-slate-300/60" />
                  </div>
                  <div
                    className="font-serif text-[13px] font-bold tracking-[0.06em] text-slate-200/90 leading-relaxed"
                    style={{ textShadow: '0 2px 10px rgba(2,6,23,0.95)' }}
                  >
                    於 <span className="text-amber-200 font-mono">{pickedMeta.levels.map(lv => `Lv.${lv}`).join(' · ')}</span> 皆獲得至少 1★，即可喚醒此片星盤殘片。
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {puzzleCutsceneUI || diskInspectMode ? null : !focusedLevelObj && !focusedShrineObj && focusedNodeId !== 19 ? (
        <div className="absolute bottom-2 pb-safe left-2.5 right-2.5 z-20 flex justify-center pointer-events-none">
          <div className="flex items-center gap-2 w-full max-w-[404px] pointer-events-auto">
            {/* 左側鏡頭工具膠囊（放大好按 44×40px：回主角 α │ 全覽 🗺️） */}
            <div className="flex items-center shrink-0 bg-slate-950/75 backdrop-blur-md p-1 rounded-full border border-amber-300/30 shadow-[0_10px_28px_rgba(2,6,23,0.65),inset_0_1px_0_rgba(255,255,255,0.14)]">
              <button
                onClick={handleLocateHero}
                title="將鏡頭移回主角阿爾法（α）所在位置"
                className="w-11 h-10 rounded-full text-lg font-serif font-bold text-amber-100 hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center"
              >
                α
              </button>
              <span className="w-[1px] h-5 bg-white/15 shrink-0" />
              <button
                onClick={() => handleFocusSea('all')}
                title="從高空俯瞰整座幾何聖域階梯"
                className={`w-11 h-10 rounded-full text-base transition-all active:scale-95 flex items-center justify-center ${
                  activeSea === 'all' && !focusedNodeId
                    ? 'bg-gradient-to-b from-indigo-400 via-indigo-500 to-indigo-700 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_0_10px_rgba(99,102,241,0.65)]'
                    : 'text-indigo-100/90 hover:bg-white/10'
                }`}
              >
                🗺️
              </button>
            </div>

            {/* 右側聖域切換膠囊（單層去套娃：未選中透明無框＋寶石菱形，僅選中亮滑塊） */}
            <div className="grid grid-cols-4 gap-0.5 flex-1 min-w-0 bg-slate-950/75 backdrop-blur-md p-1 rounded-full border border-amber-300/30 shadow-[0_10px_28px_rgba(2,6,23,0.65),inset_0_1px_0_rgba(255,255,255,0.14)]">
              <button
                onClick={() => handleFocusSea(1)}
                className={`h-10 px-1 rounded-full text-xs font-black transition-all flex items-center justify-center gap-1 active:scale-95 whitespace-nowrap ${
                  activeSea === 1
                    ? 'bg-gradient-to-b from-[#247d78] via-[#136963] to-[#104b54] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_0_12px_rgba(16,185,129,0.6)]'
                    : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className={`w-1.5 h-1.5 rotate-45 rounded-[1.5px] shrink-0 ${activeSea === 1 ? 'bg-white shadow-[0_0_5px_#ffffff]' : 'bg-gradient-to-br from-emerald-300 to-teal-500 shadow-[0_0_5px_rgba(52,211,153,0.8)]'}`} />
                <span>第一</span>
              </button>
              <button
                onClick={() => handleFocusSea(2)}
                className={`h-10 px-1 rounded-full text-xs font-black transition-all flex items-center justify-center gap-1 active:scale-95 whitespace-nowrap ${
                  activeSea === 2
                    ? 'bg-gradient-to-b from-[#356fa9] via-[#2a5593] to-[#22396d] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_0_12px_rgba(56,189,248,0.6)]'
                    : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className={`w-1.5 h-1.5 rotate-45 rounded-[1.5px] shrink-0 ${activeSea === 2 ? 'bg-white shadow-[0_0_5px_#ffffff]' : 'bg-gradient-to-br from-sky-300 to-blue-500 shadow-[0_0_5px_rgba(56,189,248,0.8)]'}`} />
                <span>第二</span>
              </button>
              <button
                onClick={() => handleFocusSea(3)}
                className={`h-10 px-1 rounded-full text-xs font-black transition-all flex items-center justify-center gap-1 active:scale-95 whitespace-nowrap ${
                  activeSea === 3
                    ? 'bg-gradient-to-b from-[#895eaa] via-[#674786] to-[#44366f] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_0_12px_rgba(168,85,247,0.6)]'
                    : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className={`w-1.5 h-1.5 rotate-45 rounded-[1.5px] shrink-0 ${activeSea === 3 ? 'bg-white shadow-[0_0_5px_#ffffff]' : 'bg-gradient-to-br from-purple-300 to-fuchsia-500 shadow-[0_0_5px_rgba(192,132,252,0.8)]'}`} />
                <span>第三</span>
              </button>
              <button
                onClick={() => handleFocusSea(4)}
                title="飛往雲端欣賞聖域城堡奇觀"
                className={`h-10 px-1 rounded-full text-xs font-black transition-all flex items-center justify-center gap-1 active:scale-95 whitespace-nowrap ${
                  activeSea === 4
                    ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-yellow-700 text-amber-950 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_0_12px_rgba(251,191,36,0.65)]'
                    : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className={`w-1.5 h-1.5 rotate-45 rounded-[1.5px] shrink-0 ${activeSea === 4 ? 'bg-amber-950' : 'bg-gradient-to-br from-amber-200 to-amber-500 shadow-[0_0_5px_rgba(251,191,36,0.85)]'}`} />
                <span className="text-base font-serif font-bold leading-none">Ω</span>
              </button>
            </div>
          </div>
        </div>
      ) : focusedNodeId === 19 ? (
        <div className="absolute bottom-0 pb-safe inset-x-0 sm:bottom-3 sm:mx-auto sm:w-[min(92%,480px)] z-30 rounded-t-3xl sm:rounded-2xl overflow-hidden animate-jelly text-amber-50 bg-gradient-to-b from-[#172040] via-[#0f172e] to-[#080d1d] border-t-2 sm:border-2 border-amber-400/75 shadow-[0_-12px_36px_rgba(15,23,42,0.75)]">
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400" />
          <div className="relative p-3.5">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl border-2 border-amber-300/70 bg-amber-400/15 shadow-sm shrink-0">
                  🏰
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black tracking-[0.2em] text-amber-300 uppercase">
                    Ω · SANCTUARY CITADEL
                  </div>
                  <div className="text-sm font-black text-white mt-0.5 truncate">雲端聖堡 Ω</div>
                  <div className="text-[11px] font-bold text-amber-200/80 truncate">
                    六片失落星盤歸一 · 聖域之橋已永恆開啟
                  </div>
                </div>
              </div>
              <button
                onClick={() => { audio.sfxClick(); setFocusedNodeId(null); }}
                className="w-8 h-8 rounded-full font-black text-xs flex items-center justify-center shrink-0 active:scale-90 transition-colors bg-white/10 hover:bg-white/20 text-amber-100 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  audio.sfxBonus();
                  setFocusedNodeId(null);
                  sceneCtrlRef.current?.playFinaleFireworks?.({
                    onOpenCertificate: () => { if (onOpenCertificate) onOpenCertificate(); }
                  });
                }}
                className="py-2.5 px-1.5 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 border-b-[3px] border-amber-700 text-amber-950 font-black text-xs flex flex-col items-center justify-center gap-0.5 shadow-lg active:scale-95 transition-all cursor-pointer"
              >
                <span className="text-base leading-none">🎆</span>
                <span>煙火結局</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audio.sfxClick();
                  setFocusedNodeId(null);
                  if (onOpenCertificate) onOpenCertificate();
                }}
                className="py-2.5 px-1.5 rounded-xl bg-indigo-500/35 hover:bg-indigo-500/50 border border-indigo-300/50 text-indigo-50 font-black text-xs flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="text-base leading-none">📜</span>
                <span>通關證書</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audio.sfxClick();
                  setFocusedNodeId(null);
                  sceneCtrlRef.current?.focusCastleDisk?.();
                }}
                className="py-2.5 px-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-amber-300/35 text-amber-100 font-black text-xs flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all cursor-pointer"
              >
                <span className="text-base leading-none">❖</span>
                <span>鑑賞星盤</span>
              </button>
            </div>
          </div>
        </div>
      ) : focusedShrineObj ? (
        <div className={`absolute bottom-0 pb-safe inset-x-0 sm:bottom-3 sm:mx-auto sm:w-[min(92%,480px)] z-30 rounded-t-3xl sm:rounded-2xl overflow-hidden animate-jelly text-amber-950 bg-gradient-to-b from-[#f6ebd2] via-[#efe0bc] to-[#e4ce9c] border-t-2 sm:border-2 border-amber-800/75 shadow-[inset_0_0_28px_rgba(120,53,15,0.2),0_-12px_36px_rgba(15,23,42,0.45)] ${shrineTheme.spine}`}>
          <div className="h-2 w-full bg-gradient-to-r from-amber-900 via-amber-700 to-amber-900" />
          <div className="relative p-3.5 overflow-hidden">
            <div className="pointer-events-none select-none absolute -right-1 top-1 text-6xl opacity-10">{shrineTheme.watermark}</div>
            <div className="w-10 h-1 bg-amber-800/35 rounded-full mx-auto mb-2 sm:hidden"></div>
            <div className="relative flex items-start justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  style={{ borderColor: focusedShrineObj.badgeColor }}
                  className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl border-2 shadow-sm bg-[#fbf5e6] text-amber-950 shrink-0"
                >
                  {focusedShrineObj.actionIcon}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-black border border-amber-800/40 bg-amber-900/15 text-amber-950 px-1.5 py-0.5 rounded-md">
                      📜 {drawerTheme.badgeLabel.replace(/^[^\s]+\s*/, '')} • 知識聖所
                    </span>
                  </div>
                  <div className="text-sm font-black text-amber-950 mt-0.5 truncate">{focusedShrineObj.title}</div>
                  <div className="text-[11px] font-bold text-amber-900/80 truncate">{focusedShrineObj.subtitle}</div>
                </div>
              </div>
              <button
                onClick={() => {
                  audio.sfxClick();
                  setFocusedNodeId(null);
                  const mainNode = HEX_NODES_3D.find(n => n.id === lastMainLevelRef.current);
                  if (mainNode) setActiveSea(mainNode.sea);
                }}
                className="w-8 h-8 rounded-full font-black text-xs flex items-center justify-center shrink-0 active:scale-90 transition-colors bg-amber-900/15 hover:bg-amber-900/25 text-amber-950"
              >
                ✕
              </button>
            </div>

            <div className="relative flex items-center gap-2">
              <button
                onClick={handleReturnToMainline}
                className="px-3.5 py-3 rounded-xl font-black text-xs border border-amber-800/45 bg-[#fbf3df] hover:bg-[#f7ebd0] text-amber-950 shadow-sm transition-all shrink-0 flex items-center gap-1 active:scale-95"
              >
                <span>🧭</span><span>返回主線 ({lastMainLevelId === 19 ? 'FINAL BOSS' : `Lv.${lastMainLevelId}`})</span>
              </button>
              <button
                onClick={handleEnterFocusedShrine}
                className={`flex-1 py-3 font-black text-sm rounded-xl shadow-lg tracking-wide flex items-center justify-center gap-1.5 truncate px-2 transition-all active:translate-y-0.5 ${shrineTheme.ctaBtn}`}
              >
                <span>{focusedShrineObj.actionIcon}</span>
                <span className="truncate">{focusedShrineObj.actionLabel}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className={`absolute bottom-0 pb-safe inset-x-0 sm:bottom-3 sm:mx-auto sm:w-[min(92%,480px)] z-30 rounded-t-3xl sm:rounded-2xl overflow-visible animate-jelly text-slate-800 ${drawerTheme.shell}`}>
          <div className={`h-2 w-full rounded-t-3xl sm:rounded-t-2xl bg-gradient-to-r ${drawerTheme.topBar}`} />
          <div className={`relative overflow-hidden ${drawerTheme.headerWrap}`}>
            <div className="pointer-events-none select-none absolute -right-1 top-1 text-6xl opacity-10">{drawerTheme.watermark}</div>
            <div className={`w-10 h-1 rounded-full mx-auto mb-2 sm:hidden ${drawerTheme.dragHandle}`}></div>
            <div className="relative flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-2xl border-2 shadow-md shrink-0 ${focusedLevelObj.borderColor} bg-gradient-to-b ${focusedLevelObj.color}`}>
                  {focusedLevelObj.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md border leading-none ${drawerTheme.badge}`}>{drawerTheme.badgeLabel}</span>
                    <span className={`text-sm font-black truncate ${drawerTheme.titleText}`}>{focusedLevelObj.id === 19 ? 'FINAL BOSS' : `Lv.${focusedLevelObj.id}`} {focusedLevelObj.title}</span>
                  </div>
                  <div className={`text-[11px] font-bold mt-0.5 truncate ${drawerTheme.subText}`}>{focusedLevelObj.island} • {focusedLevelObj.subtitle}</div>
                </div>
              </div>
              <button
                onClick={() => {
                  audio.sfxClick();
                  setFocusedNodeId(null);
                  const mainNode = HEX_NODES_3D.find(n => n.id === lastMainLevelRef.current);
                  if (mainNode) setActiveSea(mainNode.sea);
                }}
                className={`w-8 h-8 rounded-full font-black text-xs flex items-center justify-center shrink-0 active:scale-90 transition-colors ${drawerTheme.closeBtn}`}
              >
                ✕
              </button>
            </div>
          </div>

          <div className="relative px-3.5 pt-2.5 pb-3.5">

            <div className={`flex items-center justify-between rounded-xl px-3 py-1.5 mb-2.5 text-xs font-bold border ${drawerTheme.statBox}`}>
              {isPlaceholderFocused ? (
                <div className="text-[11px] font-black text-slate-600 w-full text-center">🚧 預留台座 • 新試煉設計中</div>
              ) : (
                <>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-600 text-[11px]">星等紀錄：</span>
                    <span className={focusedStars >= 1 ? 'text-amber-500 drop-shadow-[0_1px_2px_rgba(245,158,11,0.45)]' : 'text-slate-300'}>★</span>
                    <span className={focusedStars >= 2 ? 'text-amber-500 drop-shadow-[0_1px_2px_rgba(245,158,11,0.45)]' : 'text-slate-300'}>★</span>
                    <span className={focusedStars >= 3 ? 'text-amber-500 drop-shadow-[0_1px_2px_rgba(245,158,11,0.45)]' : 'text-slate-300'}>★</span>
                  </div>
                  <div className="font-mono text-amber-700 font-black text-[11px]">最高分：{focusedHighScore > 0 ? `${focusedHighScore} 分` : '尚無紀錄'}</div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={focusedLevelObj.id <= 1}
                onClick={() => sceneCtrlRef.current && sceneCtrlRef.current.selectNode(focusedLevelObj.id - 1)}
                className={`px-3 py-3 rounded-xl font-black text-xs border transition-all shrink-0 ${
                  focusedLevelObj.id <= 1
                    ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                    : `${drawerTheme.subBtn} active:scale-95`
                }`}
                title="上一關"
              >
                ◀ 上一關
              </button>

              {isPlaceholderFocused ? (
                <div className="flex-1 py-3 bg-slate-100 text-slate-500 font-black text-[11px] rounded-xl text-center border border-slate-200 truncate px-2">
                  🚧 預留台座
                </div>
              ) : focusedLockStatus.unlocked ? (
                <button
                  onClick={() => {
                    if (showDrawerStartGuide) dismissMapGuide();
                    onStartLevel(focusedLevelObj.id);
                  }}
                  className={`relative flex-1 py-3 rounded-xl font-black text-sm tracking-wide shadow-md transition-all active:translate-y-0.5 flex items-center justify-center gap-1.5 ${drawerTheme.ctaBtn}`}
                >
                  {showDrawerStartGuide && (
                    <div className="pointer-events-none absolute bottom-full mb-[128px] left-1/2 -translate-x-1/2 z-40 flex flex-col items-center">
                      <div className="pointer-events-auto bg-slate-950/95 backdrop-blur-md text-white border border-amber-400/90 rounded-full px-3 py-1.5 shadow-xl flex items-center gap-1.5 whitespace-nowrap animate-jelly">
                        <span className="text-[11px] font-black text-amber-100">點擊「進入挑戰」，開始第 1 關！</span>
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => { e.stopPropagation(); dismissMapGuide(); }}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); dismissMapGuide(); } }}
                          className="w-4 h-4 rounded-full bg-white/15 hover:bg-rose-500/60 text-[9px] font-black text-slate-200 flex items-center justify-center cursor-pointer"
                          aria-label="關閉引導"
                        >
                          ✕
                        </span>
                      </div>
                      <div className="w-2.5 h-2.5 -mt-1.5 rotate-45 bg-slate-950/95 border-r border-b border-amber-400/90" />
                    </div>
                  )}
                  {focusedLevelObj.isBoss ? (
                    <span>👑</span>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 shrink-0">
                      <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
                    </svg>
                  )}
                  <span>進入挑戰</span>
                  {focusedLevelObj.isBoss ? (
                    <span>👑</span>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 shrink-0">
                      <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
                    </svg>
                  )}
                  {showDrawerStartGuide && (
                    <span className="pointer-events-none absolute -bottom-3 right-3 flex items-center justify-center">
                      <span className="absolute -top-1 left-[5px] w-6 h-6 rounded-full border-2 border-amber-400 animate-ping opacity-80" />
                      <svg viewBox="0 0 48 56" className="w-8 h-9 drop-shadow-[0_3px_6px_rgba(15,23,42,0.5)] animate-coach-tap">
                        <path
                          d="M15 24V8.5C15 6 17 4 19.5 4C22 4 24 6 24 8.5V21.5C24.8 20.6 26.2 20 27.6 20C29.8 20 31.6 21.4 32.1 23.3C33 22.6 34.2 22.2 35.4 22.2C38.1 22.2 40.2 24.3 40.2 27V36.2C40.2 44.3 33.8 50.5 25.5 50.5H22.2C16.2 50.5 12 46.5 9.8 40.5L6.5 31.8C5.6 29.4 6.8 26.7 9.2 25.8C11.4 25 13.8 25.9 14.9 28L15 24Z"
                          fill="#ffffff"
                          stroke="#0f172a"
                          strokeWidth="2.8"
                          strokeLinejoin="round"
                        />
                        <circle cx="19.5" cy="9" r="2.2" fill="#fbbf24" />
                      </svg>
                    </span>
                  )}
                </button>
              ) : (
                <div className="flex-1 py-3 bg-slate-100 text-amber-800 font-black text-[11px] rounded-xl text-center border border-amber-300/80 truncate px-2">
                  ✦ {focusedLockStatus.reason}
                </div>
              )}

              <button
                disabled={focusedLevelObj.id >= levels.length}
                onClick={() => sceneCtrlRef.current && sceneCtrlRef.current.selectNode(focusedLevelObj.id + 1)}
                className={`px-3 py-3 rounded-xl font-black text-xs border transition-all shrink-0 ${
                  focusedLevelObj.id >= levels.length
                    ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                    : `${drawerTheme.subBtn} active:scale-95`
                }`}
                title="下一關"
              >
                下一關 ▶
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { ThreeDIslandMap };
