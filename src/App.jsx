import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StarJourney, Glyph } from './components/StarJourney.jsx';
import { CreditsModal } from './components/CreditsModal.jsx';
import { FullscreenCornerButton, FullscreenToggleCard } from './components/Fullscreen.jsx';
import { DeferredModal, ModuleStatus } from './components/ModuleStatus.jsx';
import { audio } from './core/AudioEngine.js';
import { APP_VERSION, ENABLE_CREDITS } from './core/config.js';
import { GameModeContext } from './core/GameContext.js';
import { SAVE_SLOTS_KEY, createEmptyProgress, loadSaveStore, normalizeProgress } from './core/SaveManager.js';
import { LEVELS, LEVEL_STAR_REQUIREMENTS } from './data/levels.js';
import { PUZZLE_PIECES_META } from './data/puzzles.js';
import { createLoader, useModule } from './core/moduleLoader.js';
import { seas } from './levels/index.js';

const mapModule = createLoader(() => import('./map/ThreeDIslandMap.jsx').then(m => m.ThreeDIslandMap));
const acuteCodex = createLoader(() => import('./shrines/AcuteCodex.jsx').then(m => m.AcuteCodex));
const angleDial = createLoader(() => import('./shrines/AngleDial.jsx').then(m => m.AngleDial));
const triangleCodex = createLoader(() => import('./shrines/TriangleCodex.jsx').then(m => m.Shrine3TriangleCodexModal));
const certificate = createLoader(() => import('./components/SanctuaryCertificateModal.jsx').then(m => m.SanctuaryCertificateModal));

const App = () => {
  useEffect(() => {
    const frame = requestAnimationFrame(window.__dismissBootSplash);
    return () => cancelAnimationFrame(frame);
  }, []);

  const [saveStore, setSaveStore] = useState(() => loadSaveStore());
  const [saveFailed, setSaveFailed] = useState(false);
  const activeSlot = saveStore.activeSlot || 1;
  const userProgress = useMemo(
    () => saveStore.slots[activeSlot] || createEmptyProgress(),
    [saveStore, activeSlot]
  );

  const setUserProgress = useCallback((updater) => {
    setSaveStore(prev => {
      const slotId = prev.activeSlot || 1;
      const current = prev.slots[slotId] || normalizeProgress(null, `冒險者 ${slotId}`);
      const nextProg = typeof updater === 'function' ? updater(current) : updater;
      if (nextProg === current) return prev;
      return {
        ...prev,
        slots: {
          ...prev.slots,
          [slotId]: { ...nextProg, updatedAt: Date.now() }
        }
      };
    });
  }, []);

  const gameMode = userProgress.mode === 'free' ? 'free' : 'adventure';
  const adventureTotalStars = useMemo(() => Object.values(userProgress.stars || {}).reduce((acc, cur) => acc + (cur || 0), 0), [userProgress.stars]);
  const [showCreditsModal, setShowCreditsModal] = useState(false);
  const [statusSlot, setStatusSlot] = useState(1);
  const [lockedNotice, setLockedNotice] = useState(null);
  const [currentStage, setCurrentStage] = useState('title');
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [showWinModal, setShowWinModal] = useState(false);
  const [earnedStars, setEarnedStars] = useState(0);
  const [pendingCelebration, setPendingCelebration] = useState(null);
  const [pendingNextWalk, setPendingNextWalk] = useState(null);
  const [showUnifiedShrine, setShowUnifiedShrine] = useState(false);
  const [showAngleDialModal, setShowAngleDialModal] = useState(false);
  const [showTriangleShrine, setShowTriangleShrine] = useState(false);
  const [isPuzzleCinematicPlaying, setIsPuzzleCinematicPlaying] = useState(false);
  const [useSimpleMap, setUseSimpleMap] = useState(false);
  const handleWebGLUnavailable = useCallback(() => {
    setUseSimpleMap(true);
    setIsPuzzleCinematicPlaying(false);
    audio.setModalDucking(false);
  }, []);

  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const isDebugMode = useMemo(() => (
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('debug') === '1' || window.location.hash.includes('debug=1'))
  ), []);
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [debugPanelTab, setDebugPanelTab] = useState('general'); // 'general' | 'camera'
  const [showCamHud, setShowCamHud] = useState(false);
  const [camDebugInfo, setCamDebugInfo] = useState(null);
  const [camSnapshots, setCamSnapshots] = useState([]);
  const [camNoteInput, setCamNoteInput] = useState('');
  const [camCopyToast, setCamCopyToast] = useState('');
  const [debugShowLockedColors, setDebugShowLockedColors] = useState(false);
  const [debugPhase, setDebugPhase] = useState(null); // null (自動) | 0 | 1 | 2
  const [debugJumpSeq, setDebugJumpSeq] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(() => {
    let saved;
    try { saved = localStorage.getItem('trig_reduced_motion_v1'); } catch {}
    return saved == null ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : saved === '1';
  });
  const [audioPrefs, setAudioPrefs] = useState(() => audio.getPrefs());
  const anyAudioOn = (!audioPrefs.classroomMode && audioPrefs.bgmEnabled && audioPrefs.bgmVolume > 0)
    || (audioPrefs.sfxEnabled && audioPrefs.sfxVolume > 0);
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [editingSlotName, setEditingSlotName] = useState('');
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState(null);
  const [newCardModalSlot, setNewCardModalSlot] = useState(null);
  const [newCardName, setNewCardName] = useState('');
  const [storyWhisper, setStoryWhisper] = useState(null);
  const [curtainState, setCurtainState] = useState({
    phase: 'hidden', // 'hidden' | 'in' | 'out'
    mode: 'fade', // 'mist-in' | 'mist-out' | 'fade'
    icon: '',
    title: '',
    sub: '',
    durationMs: 780,
    holdMs: 0
  });

  const mapCtrlRef = useRef(null);
  const activeLevelObj = LEVELS.find(l => l.id === selectedLevel);
  const stageLoader = currentStage === 'map' ? mapModule
    : currentStage === 'playing' ? seas[activeLevelObj.sea] : null;
  const { value: screen, error: loadError } = useModule(stageLoader);
  const ThreeDIslandMap = currentStage === 'map' && screen;
  const mapReady = Boolean(ThreeDIslandMap);
  const ActiveLevel = currentStage === 'playing' && screen?.[selectedLevel];

  useEffect(() => {
    if (currentStage !== 'title' || navigator.connection?.saveData) return;
    const id = setTimeout(mapModule.preload, 850);
    return () => clearTimeout(id);
  }, [currentStage]);

  // 重播可從首頁或遊戲內直接進入。等地圖掛載後再執行，避免慢速網路下漏播。
  const pendingMapAction = useRef(null);
  const runOnMap = action => {
    if (mapReady) action();
    else {
      pendingMapAction.current = action;
      setCurrentStage('map');
    }
  };
  useEffect(() => {
    if (currentStage !== 'map') pendingMapAction.current = null;
    if (!mapReady || !pendingMapAction.current) return;
    const action = pendingMapAction.current;
    pendingMapAction.current = null;
    action();
  }, [currentStage, mapReady]);

  useEffect(() => {
    if (mapReady && userProgress.collectedPuzzles?.length >= 5 && !navigator.connection?.saveData) {
      certificate.preload();
    }
  }, [mapReady, userProgress.collectedPuzzles]);
  const mapViewSnapshotRef = useRef(null);
  const deleteTimerRef = useRef(null);
  const whisperTimerRef = useRef(null);
  const curtainTimerRef = useRef(null);

  const transitionToStage = useCallback((nextStage, beforeSwitch, opts = {}) => {
    if (nextStage === 'map') mapModule.preload();
    clearTimeout(curtainTimerRef.current);
    const mode = opts.mode || (opts.isMist ? 'mist-in' : 'fade');
    const inMs = reduceMotion ? 90 : opts.inMs || 180;
    const durationMs = reduceMotion ? 130 : opts.durationMs || 280;
    const holdMs = opts.holdMs || 0;
    const settleMs = mode === 'mist-in' ? 180 : 30;
    const startPhase = mode === 'fade' ? 'prep' : 'in';
    setCurtainState({
      phase: startPhase,
      mode,
      icon: opts.icon || '',
      title: opts.title || '',
      sub: opts.sub || '',
      inMs,
      durationMs,
      holdMs
    });
    const runSwitch = () => {
      curtainTimerRef.current = setTimeout(() => {
        if (beforeSwitch) beforeSwitch();
        setCurrentStage(nextStage);
        curtainTimerRef.current = setTimeout(() => {
          setCurtainState(prev => ({ ...prev, phase: 'out' }));
          curtainTimerRef.current = setTimeout(() => {
            setCurtainState(prev => ({ ...prev, phase: 'hidden' }));
          }, durationMs + 60);
        }, settleMs);
      }, inMs);
    };
    if (startPhase === 'prep') {
      curtainTimerRef.current = setTimeout(() => {
        setCurtainState(prev => ({ ...prev, phase: 'in' }));
        runSwitch();
      }, 20);
    } else {
      runSwitch();
    }
  }, [reduceMotion]);

  const returnToMapFromLevel = useCallback(() => {
    setShowWinModal(false);
    transitionToStage('map', null, { mode: 'fade', inMs: 160, durationMs: 260 });
  }, [transitionToStage]);

  const advanceToNextLevelFromWin = useCallback((fromId, toId) => {
    setShowWinModal(false);
    if (mapViewSnapshotRef.current) {
      mapViewSnapshotRef.current = { ...mapViewSnapshotRef.current, focusedNodeId: null };
    }
    setPendingNextWalk({ fromId, toId, id: Date.now() });
    transitionToStage('map', null, { mode: 'fade', inMs: 160, durationMs: 260 });
  }, [transitionToStage]);

  const triggerReturnToTitle = useCallback(() => {
    clearTimeout(curtainTimerRef.current);
    if (currentStage === 'map' && mapCtrlRef.current?.flyOutToClouds) {
      mapCtrlRef.current.flyOutToClouds();
    }
    setCurtainState({
      phase: 'prep',
      mode: 'mist-out',
      icon: '',
      title: '',
      sub: '',
      durationMs: 340
    });
    curtainTimerRef.current = setTimeout(() => {
      setCurtainState(prev => ({ ...prev, phase: 'in' }));
      curtainTimerRef.current = setTimeout(() => {
        mapViewSnapshotRef.current = null;
        setCurrentStage('title');
        setTimeout(() => {
          setCurtainState(prev => ({ ...prev, phase: 'out' }));
          curtainTimerRef.current = setTimeout(() => {
            setCurtainState(prev => ({ ...prev, phase: 'hidden' }));
          }, 380);
        }, 40);
      }, 720);
    }, 24);
  }, [currentStage]);

  const triggerStoryWhisper = useCallback((text, icon = '🕯️', targetNodeId = null, opts = {}) => {
    clearTimeout(whisperTimerRef.current);
    const id = Date.now();
    const title = opts.title || '';
    const holdMs = opts.holdMs || 2600;
    const fadeMs = opts.fadeMs || 1150;
    setStoryWhisper({ text, icon, title, targetNodeId, id, phase: 'enter', fadeMs });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setStoryWhisper(prev => prev?.id === id ? { ...prev, phase: 'in' } : prev);
      });
    });
    whisperTimerRef.current = setTimeout(() => {
      setStoryWhisper(prev => prev?.id === id ? { ...prev, phase: 'out' } : prev);
      whisperTimerRef.current = setTimeout(() => {
        setStoryWhisper(prev => prev?.id === id ? null : prev);
      }, fadeMs + 60);
    }, holdMs);
  }, []);

  const updateAudioPrefs = useCallback((patch) => {
    audio.init();
    audio.setAudioPrefs(patch);
    setAudioPrefs(audio.getPrefs());
  }, []);

  useEffect(() => {
    const unlockAudio = () => {
      audio.init();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    audio.setBgmScene(currentStage);
    if (currentStage === 'title') audio.setBgmSea(1);
    if (currentStage === 'playing' && selectedLevel) {
      const curLvl = LEVELS.find(l => l.id === selectedLevel);
      if (curLvl?.sea) audio.setBgmSea(curLvl.sea);
    }
    if (currentStage !== 'map') {
      setStoryWhisper(null);
    }
  }, [currentStage, selectedLevel]);

  useEffect(() => {
    if (!mapReady) return;
    const flags = userProgress.seenStoryFlags || {};
    if (gameMode === 'adventure' && (userProgress.stars?.[18] || 0) >= 1 && !flags.lv18Whisper) {
      mapCtrlRef.current?.focusCastleEpilogue?.();
      triggerStoryWhisper('燈塔照亮最後一片星海，雲端聖堡 Ω 仍在等待三枚完整星印的共鳴…', '✨', null, {
        title: 'EPILOGUE • 雲端聖堡 Ω',
        holdMs: 2800
      });
      setUserProgress(prev => ({
        ...prev,
        seenStoryFlags: { ...(prev.seenStoryFlags || {}), lv18Whisper: true }
      }));
    } else if (gameMode === 'adventure' && adventureTotalStars >= 20 && !flags.sea3) {
      mapCtrlRef.current?.playGateCinematic?.('gate_2');
      triggerStoryWhisper('幻夜微明——以邊與角丈量星海，雲端聖堡 Ω 已在眼前', '🔮', null, {
        title: 'CHAPTER III • 星門 II → III',
        holdMs: 2600
      });
      setUserProgress(prev => ({
        ...prev,
        seenStoryFlags: { ...(prev.seenStoryFlags || {}), sea3: true }
      }));
    } else if (gameMode === 'adventure' && adventureTotalStars >= 10 && !flags.sea2) {
      mapCtrlRef.current?.playGateCinematic?.('gate_1');
      triggerStoryWhisper('星門輕啟——離開靜止的直角花園，讓視線隨星辰旋轉', '💠', null, {
        title: 'CHAPTER II • 星門 I → II',
        holdMs: 2600
      });
      setUserProgress(prev => ({
        ...prev,
        seenStoryFlags: { ...(prev.seenStoryFlags || {}), sea2: true }
      }));
    } else if ((userProgress.stars?.[1] || 0) >= 1 && !flags.shrine1Hint) {
      triggerStoryWhisper('隨時可點擊地圖上的「銳角聖典」神殿，溫習幾何圖解秘笈', '🏛️', 'shrine_1', {
        title: 'SANCTUARY GUIDE • 銳角聖典',
        holdMs: 2600
      });
      setUserProgress(prev => ({
        ...prev,
        seenStoryFlags: { ...(prev.seenStoryFlags || {}), shrine1Hint: true }
      }));
    }
  }, [mapReady, gameMode, adventureTotalStars, userProgress.seenStoryFlags, userProgress.stars, setUserProgress, triggerStoryWhisper]);

  useEffect(() => {
    audio.setModalDucking(
      newCardModalSlot !== null || showSettingsModal || showUnifiedShrine || showAngleDialModal || showTriangleShrine || showStatusModal || showCreditsModal
    );
  }, [newCardModalSlot, showSettingsModal, showUnifiedShrine, showAngleDialModal, showTriangleShrine, showStatusModal, showCreditsModal]);

  // 檢查是否有待解鎖之失落星盤拼圖（僅闖關模式啟用，休閒模式關閉所有拼圖動畫與結局；且優先於 pendingNextWalk 播放！）
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const pendingPuzzlePiece = useMemo(() => {
    if (gameMode !== 'adventure') return null;
    const starsObj = userProgress.stars || {};
    const collected = Array.isArray(userProgress.collectedPuzzles) ? userProgress.collectedPuzzles : [];
    return PUZZLE_PIECES_META.find(
      p => !collected.includes(p.id) && p.levels.every(lv => (starsObj[lv] || 0) >= 1)
    ) || null;
  }, [gameMode, userProgress.stars, userProgress.collectedPuzzles]);

  // 完整排隊順序：① 3★ 灑花慶祝 → ② 優先播失落星盤電影過場（播完或略過立即存檔） → ③ 小人自動邁步走向下一關
  useEffect(() => {
    if (!mapReady || curtainState.phase !== 'hidden') return;
    if (isPuzzleCinematicPlaying || pendingCelebration || !pendingPuzzlePiece) return;
    const collected = Array.isArray(userProgress.collectedPuzzles) ? userProgress.collectedPuzzles : [];
    const nextPiece = pendingPuzzlePiece;
    const tid = setTimeout(() => {
      const options = {
        baseCollected: collected,
        onDone: () => {
          setUserProgress(prev => {
            const prevList = Array.isArray(prev.collectedPuzzles) ? prev.collectedPuzzles : [];
            const nextList = prevList.includes(nextPiece.id)
              ? prevList
              : [...prevList, nextPiece.id].sort((a, b) => a - b);
            const today = new Date().toISOString().slice(0, 10);
            return {
              ...prev,
              collectedPuzzles: nextList,
              completedDate: nextList.length >= 6 ? (prev.completedDate || today) : prev.completedDate
            };
          });
        },
        onOpenCertificate: () => {
          setShowCertificateModal(true);
        }
      };
      if (useSimpleMap) options.onDone();
      else mapCtrlRef.current?.playPuzzleCinematic?.(nextPiece.id, options);
    }, 420);
    return () => clearTimeout(tid);
  }, [mapReady, curtainState.phase, pendingPuzzlePiece, userProgress.collectedPuzzles, isPuzzleCinematicPlaying, pendingCelebration, useSimpleMap]);

  const enterLevelFromMap = useCallback((lvlId, restart = false) => {
    const level = LEVELS.find(item => item.id === lvlId);
    if (!level || level.isPlaceholder) return;
    seas[level.sea].preload();
    if (mapCtrlRef.current) {
      mapViewSnapshotRef.current = mapCtrlRef.current.getSnapshot();
    }
    audio.init();
    transitionToStage('playing', () => {
      setSelectedLevel(lvlId);
      if (restart) setDebugJumpSeq(seq => seq + 1);
    }, { mode: 'fade', inMs: 180, durationMs: 280 });
  }, [transitionToStage]);

  const freeTotalStars = useMemo(() => Object.values(userProgress.freeStars || {}).reduce((acc, cur) => acc + (cur || 0), 0), [userProgress.freeStars]);
  const totalStars = gameMode === 'adventure' ? adventureTotalStars : freeTotalStars;
  const playableLevels = useMemo(() => LEVELS.filter(l => !l.isPlaceholder), []);
  const totalPossibleStars = useMemo(() => playableLevels.length * 3, [playableLevels]);

  const getAdventureRank = (starsCount) => {
    if (starsCount >= 35) return { title: '聖域大宗師', icon: '👑' };
    if (starsCount >= 24) return { title: '星軌大魔導', icon: '🔮' };
    if (starsCount >= 15) return { title: '幾何領航員', icon: '⚔️' };
    if (starsCount >= 6) return { title: '聖殿守護者', icon: '🧭' };
    return { title: '聖域見習生', icon: '🌱' };
  };
  const currentRank = useMemo(() => getAdventureRank(adventureTotalStars), [adventureTotalStars]);

  const getLevelLockStatus = useCallback((levelId) => {
    const targetLvl = LEVELS.find(l => l.id === levelId);
    if (targetLvl?.isPlaceholder) return { unlocked: false, reason: '此試煉尚未開放，敬請期待' };
    if (gameMode === 'free' || levelId <= 1) return { unlocked: true, reason: '' };
    const reqStars = LEVEL_STAR_REQUIREMENTS[levelId] ?? 0;
    if (adventureTotalStars < reqStars) {
      return {
        unlocked: false,
        reason: `需 ${reqStars}⭐ 解鎖（尚差 ${reqStars - adventureTotalStars}⭐）`
      };
    }
    return { unlocked: true, reason: '' };
  }, [gameMode, adventureTotalStars]);

  useEffect(() => {
    if (saveStore.loadFailed) return;
    try {
      window.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(saveStore));
      setSaveFailed(false);
    } catch (e) {
      setSaveFailed(true);
    }
  }, [saveStore]);

  const handleSelectSlot = useCallback((slotId) => {
    audio.init();
    const slotData = saveStore.slots[slotId];
    if (!slotData) {
      audio.sfxClick();
      setConfirmDeleteSlot(null);
      setEditingSlotId(null);
      setNewCardName(`冒險者 ${slotId}`);
      setNewCardModalSlot(slotId);
      return;
    }
    audio.sfxBonus();
    setEditingSlotId(null);
    setConfirmDeleteSlot(null);

    const isFirstIntro = !(slotData.seenStoryFlags && slotData.seenStoryFlags.intro);
    const cardMode = slotData.mode === 'free' ? 'free' : 'adventure';
    const advStars = Object.values(slotData.stars || {}).reduce((a, b) => a + (b || 0), 0);
    const mistOpts = isFirstIntro
      ? {
          isMist: true,
          durationMs: 2500,
          holdMs: 900,
          icon: '🕯️',
          title: '序章 • 從 α 啟程',
          sub: '從微光之角 α 啟程，循比例之梯，仰望雲端聖堡 Ω…'
        }
      : cardMode === 'free'
      ? {
          isMist: true,
          durationMs: 1500,
          holdMs: 350,
          icon: '🌱',
          title: '休閒練習 • 全聖域開放',
          sub: slotData.name || `冒險者 ${slotId}`
        }
      : advStars >= 20
      ? {
          isMist: true,
          durationMs: 1500,
          holdMs: 350,
          icon: '👑',
          title: '第三聖域 • 幻夜尖塔',
          sub: slotData.name || `冒險者 ${slotId}`
        }
      : advStars >= 10
      ? {
          isMist: true,
          durationMs: 1500,
          holdMs: 350,
          icon: '💠',
          title: '第二聖域 • 星象迴廊',
          sub: slotData.name || `冒險者 ${slotId}`
        }
      : {
          isMist: true,
          durationMs: 1500,
          holdMs: 350,
          icon: '🏛️',
          title: '第一聖域 • 月光花園',
          sub: slotData.name || `冒險者 ${slotId}`
        };

    transitionToStage('map', () => {
      setSaveStore(prev => {
        const cur = prev.slots[slotId];
        return {
          ...prev,
          activeSlot: slotId,
          slots: cur && isFirstIntro
            ? {
                ...prev.slots,
                [slotId]: {
                  ...cur,
                  seenStoryFlags: { ...(cur.seenStoryFlags || {}), intro: true }
                }
              }
            : prev.slots
        };
      });
      mapViewSnapshotRef.current = null;
    }, mistOpts);
  }, [saveStore.slots, transitionToStage]);

  const handleCreateNewCard = useCallback((chosenMode) => {
    if (!newCardModalSlot) return;
    const slotId = newCardModalSlot;
    const finalName = newCardName.trim().slice(0, 12) || `冒險者 ${slotId}`;
    audio.init();
    audio.sfxBonus();
    setNewCardModalSlot(null);
    transitionToStage('map', () => {
      setSaveStore(prev => ({
        ...prev,
        activeSlot: slotId,
        slots: {
          ...prev.slots,
          [slotId]: {
            ...createEmptyProgress(),
            mode: chosenMode === 'free' ? 'free' : 'adventure',
            name: finalName,
            seenStoryFlags: { intro: true },
            updatedAt: Date.now()
          }
        }
      }));
      mapViewSnapshotRef.current = null;
    }, {
      isMist: true,
      durationMs: 2500,
      holdMs: 900,
      icon: '🕯️',
      sub: '星芒沉睡於黑夜，提燈旅人阿爾法踏上光之階梯…'
    });
  }, [newCardModalSlot, newCardName, transitionToStage]);

  const handleClearSlot = useCallback((slotId) => {
    if (confirmDeleteSlot !== slotId) {
      audio.sfxClick();
      setConfirmDeleteSlot(slotId);
      clearTimeout(deleteTimerRef.current);
      deleteTimerRef.current = setTimeout(() => setConfirmDeleteSlot(null), 3000);
      return;
    }
    clearTimeout(deleteTimerRef.current);
    audio.sfxError();
    setConfirmDeleteSlot(null);
    if (editingSlotId === slotId) setEditingSlotId(null);
    setSaveStore(prev => ({
      ...prev,
      slots: { ...prev.slots, [slotId]: null }
    }));
  }, [confirmDeleteSlot, editingSlotId]);

  const handleCommitRename = useCallback((slotId) => {
    const trimmed = editingSlotName.trim();
    if (trimmed) {
      audio.sfxSelect();
      setSaveStore(prev => {
        const cur = prev.slots[slotId];
        if (!cur) return prev;
        return {
          ...prev,
          slots: { ...prev.slots, [slotId]: { ...cur, name: trimmed.slice(0, 12) } }
        };
      });
    }
    setEditingSlotId(null);
  }, [editingSlotName]);

  const handleUpdateStars = (levelId, count, latestScore = 0) => {
    setUserProgress(prev => {
      const starsKey = gameMode === 'free' ? 'freeStars' : 'stars';
      const scoresKey = gameMode === 'free' ? 'freeHighScores' : 'highScores';
      const stars = prev[starsKey]?.[levelId] || 0;
      const score = prev[scoresKey]?.[levelId] || 0;
      if (count <= stars && latestScore <= score) return prev;
      return {
        ...prev,
        [starsKey]: { ...prev[starsKey], [levelId]: Math.max(stars, count) },
        [scoresKey]: { ...prev[scoresKey], [levelId]: Math.max(score, latestScore) }
      };
    });
  };

  const getNextLevelForResult = useCallback((justEarnedStars = 0) => {
    const nextLvl = LEVELS.find(l => l.id === selectedLevel + 1);
    if (!nextLvl || nextLvl.isPlaceholder) return null;
    if (gameMode === 'free') return nextLvl;
    const curStarsForLvl = userProgress.stars?.[selectedLevel] || 0;
    const projectedTotal = adventureTotalStars + Math.max(0, justEarnedStars - curStarsForLvl);
    const reqStars = LEVEL_STAR_REQUIREMENTS[nextLvl.id] ?? 0;
    return projectedTotal >= reqStars ? nextLvl : null;
  }, [selectedLevel, gameMode, userProgress.stars, adventureTotalStars]);

  const handleCompleteLevel = (count, finalScore = 0, goNext = false) => {
    handleUpdateStars(selectedLevel, count, finalScore);
    setEarnedStars(count);
    if (count === 3) {
      setPendingCelebration({ levelId: selectedLevel, id: Date.now() });
    }
    const nextLvl = goNext ? getNextLevelForResult(count) : null;
    if (nextLvl) {
      advanceToNextLevelFromWin(selectedLevel, nextLvl.id);
    } else {
      returnToMapFromLevel();
    }
  };

  useEffect(() => {
    if (!isDebugMode || currentStage !== 'map' || (!showCamHud && !(showDebugPanel && debugPanelTab === 'camera'))) {
      return;
    }
    const poll = () => {
      if (mapCtrlRef.current && typeof mapCtrlRef.current.getCameraDebugInfo === 'function') {
        setCamDebugInfo(mapCtrlRef.current.getCameraDebugInfo());
      }
    };
    poll();
    const tid = setInterval(poll, 120);
    return () => clearInterval(tid);
  }, [isDebugMode, currentStage, showCamHud, showDebugPanel, debugPanelTab]);

  const copyCamText = useCallback((text, label = '已複製！') => {
    const done = () => {
      setCamCopyToast(label);
      setTimeout(() => setCamCopyToast(prev => (prev === label ? '' : prev)), 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        document.body.removeChild(ta);
        done();
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(ta);
      done();
    }
  }, []);

  const recordCameraSnapshot = useCallback(() => {
    if (!mapCtrlRef.current || typeof mapCtrlRef.current.getCameraDebugInfo !== 'function') return;
    const info = mapCtrlRef.current.getCameraDebugInfo();
    const defaultLabel = `聖域${info.activeSea}${info.focusedNodeId ? ` • ${info.focusedNodeId}` : ''}`;
    const label = camNoteInput.trim() || defaultLabel;
    const snap = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      ...info
    };
    setCamSnapshots(prev => [snap, ...prev]);
    setCamNoteInput('');
  }, [camNoteInput]);

  const activeStarsMap = gameMode === 'adventure' ? userProgress.stars : userProgress.freeStars;
  const titleStarsBg = useMemo(() => (
    Array.from({ length: 24 }, (_, i) => ({
      id: i,
      left: `${(i * 41 + 9) % 94 + 3}%`,
      top: `${(i * 57 + 5) % 90 + 4}%`,
      size: i % 4 === 0 ? 3 : 2,
      delay: `${((i * 0.37) % 2.6).toFixed(2)}s`,
      dur: `${(2.0 + (i % 5) * 0.5).toFixed(2)}s`
    }))
  ), []);

  const hasSeenHudLifeGuide = Boolean(userProgress.seenGuides?.hudLife);
  const markHudLifeGuideSeen = useCallback(() => {
    setUserProgress(prev => ({
      ...prev,
      seenGuides: { ...(prev.seenGuides || {}), hudLife: true }
    }));
  }, []);

  const gameModeCtxVal = useMemo(() => ({
    isRelaxMode: gameMode === 'free',
    reduceMotion,
    debugPhase: isDebugMode ? debugPhase : null,
    hasSeenHudLifeGuide,
    markHudLifeGuideSeen,
    getNextLevelForResult
  }), [gameMode, reduceMotion, isDebugMode, debugPhase, hasSeenHudLifeGuide, markHudLifeGuideSeen, getNextLevelForResult]);

  return (
    <GameModeContext.Provider value={gameModeCtxVal}>
    <div data-motion={reduceMotion ? 'reduced' : 'full'} data-screen={currentStage} data-level={selectedLevel} data-sea={activeLevelObj?.sea} className={`w-full h-[100dvh] flex flex-col justify-between pt-safe overflow-hidden ${
      currentStage === 'map'
        ? 'max-w-none pb-0 px-0'
        : currentStage === 'title'
        ? 'max-w-none pb-0 sm:pb-safe px-0 sm:px-4'
        : 'mx-auto pb-safe px-0 sm:px-3'
    }`}>
      {(saveStore.loadFailed || saveFailed) && (
        <div role="alert" className="shrink-0 px-3 py-1 text-xs text-center font-bold bg-amber-100 text-amber-950">
          {saveStore.loadFailed ? '無法讀取日誌。原資料已保留，本次遊戲不會存檔。' : '無法儲存進度，請檢查瀏覽器儲存空間或權限。'}
        </div>
      )}
      {/* 頂部 Header（主畫面與電影拼圖過場時隱藏） */}
      {currentStage !== 'title' && !isPuzzleCinematicPlaying && (
      <header className={`w-full bg-white/95 backdrop-blur-md border-b-3 sm:border-3 border-indigo-950 rounded-none sm:rounded-2xl p-2 px-3 shadow-xl flex justify-between items-center z-40 shrink-0 gap-2 ${
        currentStage === 'map' ? 'sm:max-w-2xl sm:mx-auto sm:mt-2' : ''
      }`}>
        {currentStage === 'playing' ? (
          <>
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button onClick={() => { audio.sfxClick(); returnToMapFromLevel(); }} className="btn-3d-blue text-white px-2.5 py-1.5 rounded-xl font-black text-xs flex items-center gap-1 shadow shrink-0">
                <span>←</span><span>地圖</span>
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-black text-indigo-500 leading-none">
                  {selectedLevel === 19 ? '👑 FINAL BOSS' : `STAGE Lv.${selectedLevel}`}
                </div>
                <div className="text-sm sm:text-base font-black text-indigo-950 leading-tight whitespace-nowrap truncate">
                  {activeLevelObj?.title}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => { audio.sfxClick(); setStatusSlot(activeSlot); setShowStatusModal(true); }}
                className="flex items-center gap-1 bg-amber-100 border-2 border-amber-400 px-2.5 py-1 rounded-full shadow-sm active:scale-95 transition-transform"
              >
                <span className="text-xs">⭐</span>
                <span className="font-black text-amber-950 text-xs font-mono">{totalStars}/{totalPossibleStars}</span>
              </button>
              <button
                onClick={() => { audio.init(); audio.sfxClick(); setShowSettingsModal(true); }}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 flex items-center justify-center text-sm shadow-sm active:scale-95 transition-all"
                title="聲音與返回設定"
                aria-label="聲音與返回設定"
              >
                <Glyph name="settings" />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => {
                  audio.sfxClick();
                  triggerReturnToTitle();
                }}
                className="btn-3d-blue text-white px-2.5 py-1.5 rounded-xl font-black text-xs flex items-center gap-1 shadow shrink-0"
                title="返回主畫面 / 切換存檔"
                aria-label="返回主畫面"
              >
                <span>←</span><span>主頁</span>
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider truncate">
                  <span className="text-amber-700 truncate">{currentRank.icon} {userProgress.name || `S${activeSlot}`}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md border leading-none shrink-0 ${
                      gameMode === 'adventure'
                        ? 'bg-indigo-100 border-indigo-300 text-indigo-700'
                        : 'bg-emerald-100 border-emerald-300 text-emerald-700'
                    }`}
                  >
                    {gameMode === 'adventure' ? '📖 劇情' : '🌱 休閒'}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-black text-indigo-950 leading-tight truncate">
                  尋弦紀 • 三角比聖域
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => { audio.sfxClick(); setStatusSlot(activeSlot); setShowStatusModal(true); }}
                className="flex items-center gap-1 bg-gradient-to-r from-amber-400 to-yellow-500 border-2 border-amber-600 px-2.5 py-1 rounded-full shadow-md active:scale-95 transition-transform"
                title={`目前累積 ${totalStars} / ${totalPossibleStars} 星`}
              >
                <span className="text-xs">⭐</span>
                <span className="font-black text-amber-950 text-[11px] font-mono">{totalStars}/{totalPossibleStars}</span>
              </button>
              <button
                onClick={() => { audio.init(); audio.sfxClick(); setShowSettingsModal(true); }}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 flex items-center justify-center text-sm shadow-sm active:scale-95 transition-all relative"
                title="遊玩模式與聲音設定"
                aria-label="遊玩模式與聲音設定"
              >
                <span><Glyph name="settings" /></span>
                {!anyAudioOn && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border border-white" />
                )}
              </button>
            </div>
          </>
        )}
      </header>
      )}

      <main className={`w-full flex-1 min-h-0 flex flex-col overflow-hidden relative ${
        currentStage === 'playing'
          ? 'px-2.5 py-1.5'
          : currentStage === 'map'
          ? 'my-0 sm:mt-2'
          : 'my-0 sm:my-2'
      }`}>
        {lockedNotice && (
          <div className="absolute top-3 inset-x-3 sm:mx-auto sm:w-fit sm:max-w-[360px] z-50 bg-slate-950/95 text-amber-300 border-2 border-amber-400 px-3.5 py-2 rounded-2xl shadow-2xl text-xs font-black flex items-center justify-center text-center gap-1.5 leading-snug animate-jelly pointer-events-none">
            <span className="shrink-0">✦</span><span>{lockedNotice}</span>
          </div>
        )}
        {storyWhisper && currentStage === 'map' && (() => {
          const isEnter = storyWhisper.phase === 'enter';
          const isOut = storyWhisper.phase === 'out';
          const style = {
            transitionDuration: isOut ? `${storyWhisper.fadeMs || 1150}ms` : '680ms',
            filter: isEnter ? 'blur(6px)' : isOut ? 'blur(8px)' : 'blur(0px)',
            opacity: isEnter || isOut ? 0 : 1,
            transform: isEnter ? 'scale(0.98)' : isOut ? 'scale(1.04)' : 'scale(1)'
          };
          return (
            <div
              key={storyWhisper.id}
              style={style}
              className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center px-7 transition-all ease-out"
            >
              {/* 中央柔光暗角（無邊框，確保任何亮色 3D 聖域背景下文字依然澄澈） */}
              <div
                className="absolute inset-0"
                style={{
                  background: 'radial-gradient(ellipse 68% 36% at 50% 50%, rgba(2,6,23,0.62) 0%, rgba(2,6,23,0.22) 55%, rgba(2,6,23,0) 100%)'
                }}
              />
              <div className="relative z-10 flex flex-col items-center text-center max-w-xs sm:max-w-sm">
                {storyWhisper.title && (
                  <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.28em] text-amber-200/95 uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                    <span className="text-xs opacity-90">{storyWhisper.icon}</span>
                    <span>{storyWhisper.title}</span>
                  </div>
                )}
                <div className="w-36 h-[1px] my-2.5 bg-gradient-to-r from-transparent via-amber-300/80 to-transparent shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
                <div className="font-serif text-sm sm:text-base font-bold text-white leading-relaxed tracking-wider drop-shadow-[0_2px_14px_rgba(0,0,0,0.98)]">
                  {storyWhisper.text}
                </div>
              </div>
            </div>
          );
        })()}

        {currentStage === 'title' ? (
          <div className="night-sky flex-1 w-full rounded-none sm:rounded-3xl border-y-2 sm:border-4 border-indigo-950 bg-gradient-to-b from-slate-950 via-indigo-950 to-purple-950 relative overflow-hidden flex flex-col justify-between p-4 sm:p-5 shadow-2xl">
            {/* 夜空星塵與聖域光暈 */}
            {titleStarsBg.map(s => (
              <span
                key={s.id}
                style={{ left: s.left, top: s.top, width: `${s.size}px`, height: `${s.size}px`, '--tw-delay': s.delay, '--tw-dur': s.dur }}
                className="pointer-events-none absolute rounded-full bg-indigo-100/75 animate-twinkle"
              />
            ))}
            <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full bg-sky-400/20 blur-3xl" />
            <div className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 w-72 h-40 rounded-full bg-amber-400/10 blur-3xl" />

            {/* 右上角浮動簡約全螢幕、音量開關與細部設定鈕（不佔垂直版面空間） */}
            <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-20 flex items-center gap-1.5">
              <FullscreenCornerButton />
              <button
                onClick={() => {
                  if (audioPrefs.classroomMode) {
                    updateAudioPrefs({ sfxEnabled: !anyAudioOn, sfxVolume: audioPrefs.sfxVolume || 0.85 });
                  } else if (anyAudioOn) {
                    updateAudioPrefs({ bgmEnabled: false, sfxEnabled: false });
                  } else {
                    updateAudioPrefs({
                      bgmEnabled: true,
                      bgmVolume: audioPrefs.bgmVolume > 0 ? audioPrefs.bgmVolume : 0.7,
                      sfxEnabled: true,
                      sfxVolume: audioPrefs.sfxVolume > 0 ? audioPrefs.sfxVolume : 0.85
                    });
                    audio.init();
                    audio.sfxClick();
                  }
                }}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 text-xs flex items-center justify-center backdrop-blur-sm active:scale-90 transition-all"
                title="一鍵靜音 / 開啟聲音"
                aria-label="一鍵靜音或開啟聲音"
              >
                {anyAudioOn ? <Glyph name="sound" /> : <Glyph name="mute" />}
              </button>
              <button
                onClick={() => { audio.init(); audio.sfxClick(); setShowSettingsModal(true); }}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 text-xs flex items-center justify-center backdrop-blur-sm active:scale-90 transition-all"
                title="聲音細部設定"
                aria-label="聲音細部設定"
              >
                <Glyph name="settings" />
              </button>
            </div>

            <StarJourney pieces={userProgress.collectedPuzzles} />

            {/* 三份獨立冒險日誌槽位 */}
            <div className="journal-list relative z-10 w-full max-w-md mx-auto flex flex-col">
              {[1, 2, 3].map((slotId) => {
                const slotData = saveStore.slots[slotId];
                if (!slotData) {
                  return (
                    <button
                      key={slotId}
                      data-primary={slotId === activeSlot}
                      onClick={() => handleSelectSlot(slotId)}
                      className="w-full min-h-[88px] rounded-2xl border-2 border-dashed border-sky-300/35 bg-white/[0.06] hover:bg-white/[0.11] backdrop-blur-sm px-4 py-3.5 flex items-center justify-between transition-all active:scale-[0.98] group shadow-lg"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400/25 to-indigo-500/25 border-2 border-sky-300/45 flex items-center justify-center text-2xl text-sky-200 font-black group-hover:scale-105 transition-transform shadow-inner shrink-0">
                          <span>＋</span>
                          <span className="absolute -bottom-1 -right-1 text-[9px] font-mono font-black bg-slate-900 text-sky-300 border border-sky-400/50 px-1 rounded leading-tight">
                            0{slotId}
                          </span>
                        </div>
                        <div className="text-left">
                          <div className="text-base font-black text-white/90 leading-tight">空白冒險日誌</div>
                          <div className="text-[11px] font-bold text-sky-300/75 mt-1">選擇你的冒險模式</div>
                        </div>
                      </div>
                      <span className="px-3.5 py-2.5 btn-3d-blue text-white text-xs font-black tracking-wider rounded-xl shadow shrink-0">
                        啟程 ›
                      </span>
                    </button>
                  );
                }

                const cardMode = slotData.mode === 'free' ? 'free' : 'adventure';
                const slotStars = Object.values((cardMode === 'free' ? slotData.freeStars : slotData.stars) || {}).reduce((a, b) => a + (b || 0), 0);
                const slotRank = getAdventureRank(slotStars);
                const starPct = Math.min(100, Math.round((slotStars / Math.max(1, totalPossibleStars)) * 100));
                const isEditing = editingSlotId === slotId;
                const isConfirmDel = confirmDeleteSlot === slotId;
                const isFullStars = slotStars >= totalPossibleStars;

                return (
                  <div
                    key={slotId}
                    className={`w-full min-h-[88px] rounded-2xl border-2 py-3.5 px-4 flex items-center gap-3 shadow-xl transition-all backdrop-blur-sm ${
                      cardMode === 'free'
                        ? 'bg-gradient-to-r from-emerald-950/90 via-slate-900/95 to-teal-950/90 border-emerald-400/65'
                        : 'bg-gradient-to-r from-indigo-950/90 via-slate-900/95 to-indigo-900/90 border-amber-400/75'
                    } ${activeSlot === slotId ? 'ring-2 ring-white/25' : ''}`}
                  >
                    <div className={`relative w-12 h-12 rounded-2xl border-2 flex items-center justify-center text-2xl shadow-inner shrink-0 ${
                      cardMode === 'free'
                        ? 'bg-gradient-to-b from-emerald-300 to-teal-500 border-emerald-700'
                        : 'bg-gradient-to-b from-amber-300 to-amber-500 border-amber-700'
                    }`}>
                      <span>{slotRank.icon}</span>
                      <span className="absolute -bottom-1 -right-1 text-[9px] font-mono font-black bg-slate-950 text-white border border-white/30 px-1 rounded leading-tight shadow">
                        0{slotId}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            maxLength={12}
                            value={editingSlotName}
                            onChange={(e) => setEditingSlotName(e.target.value)}
                            onBlur={() => handleCommitRename(slotId)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCommitRename(slotId);
                              if (e.key === 'Escape') setEditingSlotId(null);
                            }}
                            className="w-full bg-slate-800 text-white text-sm font-black px-2 py-0.5 rounded-lg border border-amber-400 outline-none"
                          />
                        ) : (
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <button
                              onClick={() => {
                                audio.sfxClick();
                                setEditingSlotId(slotId);
                                setEditingSlotName(slotData.name || `冒險者 ${slotId}`);
                              }}
                              className="flex items-center gap-1.5 min-w-0 group text-left"
                              aria-label="修改名稱"
                            >
                              <span className="text-base font-black text-white truncate leading-tight">{slotData.name || `冒險者 ${slotId}`}</span>
                              <span className="text-[11px] opacity-55 group-hover:opacity-100 shrink-0">✏️</span>
                            </button>
                            {cardMode === 'adventure' && (
                              <span className="text-[10px] font-black text-amber-200 bg-amber-400/15 border border-amber-300/35 px-1.5 py-0.5 rounded-md leading-none shrink-0">
                                {slotRank.title}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 mt-2">
                        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md border leading-none shrink-0 ${
                          cardMode === 'free'
                            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                            : 'bg-indigo-500/25 border-amber-300/50 text-amber-200'
                        }`}>
                          {cardMode === 'free' ? '🌱 休閒' : '📖 劇情'}
                        </span>
                        <div className="flex-1 h-2 bg-slate-800/90 rounded-full overflow-hidden border border-white/10">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              cardMode === 'free'
                                ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                                : 'bg-gradient-to-r from-amber-400 to-yellow-300'
                            }`}
                            style={{ width: `${starPct}%` }}
                          />
                        </div>
                        <span className={`text-[11px] font-mono font-black shrink-0 ${isFullStars ? 'text-yellow-300 animate-pulse' : 'text-amber-200'}`}>
                          ⭐{slotStars}/{totalPossibleStars}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleClearSlot(slotId)}
                        className={`h-8 rounded-full border flex items-center justify-center text-[11px] font-black transition-all active:scale-90 ${
                          isConfirmDel
                            ? 'px-2.5 bg-rose-500/90 border-rose-300 text-white animate-pulse shadow-md'
                            : 'w-8 bg-white/10 hover:bg-rose-500/25 border-white/15 hover:border-rose-400/50 text-sky-200/75 hover:text-rose-200'
                        }`}
                        aria-label="重置冒險日誌"
                        title="重置冒險日誌"
                      >
                        {isConfirmDel ? '重置?' : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                            <path d="M3 6h18" />
                            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6M14 11v6" />
                          </svg>
                        )}
                      </button>
                      <button
                        onClick={() => handleSelectSlot(slotId)}
                        className={`h-10 px-3.5 font-black text-sm rounded-xl shadow-lg flex items-center justify-center active:scale-95 ${
                          cardMode === 'free' ? 'btn-3d-green text-white' : 'btn-3d-yellow text-amber-950'
                        }`}
                        aria-label={`進入冒險日誌 ${slotId}`}
                      >
                        ▶
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-1 pb-safe shrink-0 flex items-center justify-center gap-3 relative z-10">
              {ENABLE_CREDITS && (
                <button type="button" className="text-xs font-bold text-amber-200 px-2 py-2" onClick={() => { audio.sfxClick(); setShowCreditsModal(true); }}>
                  關於與致謝
                </button>
              )}
              <span className="text-[11px] font-mono font-bold tracking-wider text-white/55 select-none">
                {APP_VERSION}
              </span>
            </div>
          </div>
        ) : !screen ? (
          <ModuleStatus error={loadError} onClose={currentStage === 'map' ? triggerReturnToTitle : returnToMapFromLevel} />
        ) : currentStage === 'map' ? (
          <ThreeDIslandMap
            levels={LEVELS}
            gameMode={gameMode}
            userProgress={userProgress}
            adventureTotalStars={adventureTotalStars}
            getLevelLockStatus={getLevelLockStatus}
            initialViewSnapshot={mapViewSnapshotRef.current}
            mapCtrlRef={mapCtrlRef}
            useSimpleMap={useSimpleMap}
            onWebGLUnavailable={handleWebGLUnavailable}
            celebration={pendingCelebration}
            onCelebrationDone={() => setPendingCelebration(null)}
            pendingNextWalk={(isPuzzleCinematicPlaying || pendingCelebration || pendingPuzzlePiece) ? null : pendingNextWalk}
            onNextWalkDone={() => setPendingNextWalk(null)}
            debugShowLockedColors={isDebugMode && debugShowLockedColors}
            curtainPhase={curtainState.phase}
            onPuzzleCinematicChange={setIsPuzzleCinematicPlaying}
            onOpenCertificate={() => setShowCertificateModal(true)}
            onMarkStoryFlag={(flagKey) => setUserProgress(prev => ({
              ...prev,
              seenStoryFlags: { ...(prev.seenStoryFlags || {}), [flagKey]: true }
            }))}
            onStartLevel={(lvlId) => enterLevelFromMap(lvlId)}
            onOpenShrine1={() => setShowUnifiedShrine(true)}
            onOpenShrine2={() => setShowAngleDialModal(true)}
            onOpenShrine3={() => setShowTriangleShrine(true)}
            onOpenStatus={() => { setStatusSlot(activeSlot); setShowStatusModal(true); }}
            onLockedAttempt={(reason) => { setLockedNotice(reason); setTimeout(() => setLockedNotice(null), 1900); }}
          />
        ) : (
          <div key={`${selectedLevel}-${debugJumpSeq}`} className="w-full h-full flex-1 flex flex-col overflow-hidden">
            <ActiveLevel
              currentStars={activeStarsMap?.[selectedLevel] || 0}
              hasSeenGuide={Boolean(userProgress.seenGuides?.[selectedLevel])}
              onMarkGuideSeen={() => setUserProgress(prev => ({
                ...prev,
                seenGuides: { ...prev.seenGuides, [selectedLevel]: true }
              }))}
              onUpdateStars={(count, score) => handleUpdateStars(selectedLevel, count, score)}
              onCompleteLevel={handleCompleteLevel}
              onBackToMap={returnToMapFromLevel}
            />
          </div>
        )}
      </main>

      <DeferredModal loader={angleDial} open={showAngleDialModal} onClose={() => setShowAngleDialModal(false)} />

      {/* 榮譽榜單 Modal（支援三張記憶卡跨卡切換檢視各關星數與高分） */}
      {showStatusModal && (() => {
        const slotObj = saveStore.slots[statusSlot] || null;
        const slotMode = slotObj?.mode === 'free' ? 'free' : 'adventure';
        const displayStarsMap = slotObj ? ((slotMode === 'free' ? slotObj.freeStars : slotObj.stars) || {}) : {};
        const displayScoresMap = slotObj ? ((slotMode === 'free' ? slotObj.freeHighScores : slotObj.highScores) || {}) : {};
        const displayTotalStars = Object.values(displayStarsMap).reduce((a, b) => a + (b || 0), 0);
        const displayRank = getAdventureRank(displayTotalStars);
        return (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 animate-jelly">
            <div className="bg-white rounded-3xl border-4 border-amber-500 p-4 w-full max-w-sm shadow-2xl relative space-y-2.5 flex flex-col h-[645px] max-h-[88vh]">
              <div className="flex items-center justify-between border-b-2 border-slate-100 pb-2 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-2xl animate-bounce">🏆</span>
                  <div>
                    <h3 className="text-base font-black text-indigo-950 leading-none">聖域榮譽榜單</h3>
                    <span className="text-[10px] font-bold text-amber-600">三份冒險日誌各關星數與最高分</span>
                  </div>
                </div>
                <button onClick={() => { audio.sfxClick(); setShowStatusModal(false); }} className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 font-black text-sm flex items-center justify-center">✕</button>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-amber-100/70 p-1 rounded-2xl border border-amber-300 shrink-0">
                {[1, 2, 3].map((sid) => {
                  const sData = saveStore.slots[sid];
                  const isSel = statusSlot === sid;
                  const isFree = sData?.mode === 'free';
                  return (
                    <button
                      key={sid}
                      disabled={!sData}
                      onClick={() => { audio.sfxClick(); setStatusSlot(sid); }}
                      className={`py-1.5 px-1.5 rounded-xl font-black text-[11px] truncate transition-all ${
                        !sData
                          ? 'text-amber-900/35 cursor-not-allowed'
                          : isSel
                          ? (isFree ? 'bg-emerald-600 text-white shadow-md' : 'bg-indigo-600 text-white shadow-md')
                          : 'text-amber-950 hover:bg-amber-200/60'
                      }`}
                    >
                      {sData ? `${isFree ? '🌱' : '🗺️'} ${sData.name || `0${sid}`}` : `0${sid} 空槽`}
                    </button>
                  );
                })}
              </div>
              {slotObj ? (
                <>
                  <div className={`border-2 rounded-2xl p-3 flex items-center justify-between shrink-0 ${slotMode === 'free' ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                    <div>
                      <div className={`text-2xl font-black font-mono leading-none ${slotMode === 'free' ? 'text-emerald-600' : 'text-amber-600'}`}>{displayTotalStars} / {totalPossibleStars} ⭐</div>
                      <div className="text-[10px] font-bold text-slate-500 mt-1">{slotMode === 'free' ? '🌱 休閒模式' : '📖 劇情模式'}</div>
                    </div>
                    <span className={`text-white text-[11px] font-black px-2.5 py-1 rounded-xl ${slotMode === 'free' ? 'bg-emerald-600' : 'bg-amber-500'}`}>{displayRank.icon} {displayRank.title}</span>
                  </div>
                  <div className="flex-1 overflow-y-auto pr-1 space-y-2 no-scrollbar">
                    {playableLevels.map((lvl) => {
                      const stars = displayStarsMap[lvl.id] || 0;
                      const highScore = displayScoresMap[lvl.id] || 0;
                      return (
                        <div key={lvl.id} className="p-2.5 rounded-2xl border-2 bg-slate-50 border-slate-200 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="text-lg">{lvl.icon}</span>
                            <div>
                              <div className="text-xs font-black text-indigo-950">{lvl.id === 19 ? '👑 FINAL BOSS' : `Lv.${lvl.id}`} {lvl.title}</div>
                              <div className="text-[10px] text-slate-400 font-bold">{lvl.sea === 4 ? '👑 獨立魔王座' : `第${['','一','二','三'][lvl.sea]}聖域`} • {lvl.island}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-amber-500">{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</div>
                            <div className="text-[11px] font-mono font-black text-slate-700">{highScore > 0 ? `${highScore} 分` : '未挑戰'}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-400 gap-2">
                  <span className="text-4xl">💾</span>
                  <div className="text-sm font-black text-slate-500">尚未建立任何冒險日誌</div>
                  <div className="text-xs font-bold">請先於首頁選擇槽位建立角色！</div>
                </div>
              )}
              <button onClick={() => { audio.sfxClick(); setShowStatusModal(false); }} className="w-full py-2.5 btn-3d-yellow text-amber-950 font-black text-sm rounded-xl shadow shrink-0">關閉榜單</button>
            </div>
          </div>
        );
      })()}

      {/* 知識聖所 3：解三角形聖典 Modal（對應第三聖域 Lv.13～Lv.18 共 6 頁互動圖解） */}
      <DeferredModal loader={triangleCodex}
        open={showTriangleShrine}
        onClose={() => setShowTriangleShrine(false)}
      />

      <DeferredModal loader={acuteCodex} open={showUnifiedShrine} onClose={() => setShowUnifiedShrine(false)} />

      {/* 開新冒險日誌：模式選擇視窗（建立後不可更改） */}
      {newCardModalSlot !== null && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-jelly">
          <div className="bg-gradient-to-b from-slate-900 to-indigo-950 rounded-3xl border border-amber-300/60 max-h-[92dvh] overflow-y-auto p-4 w-full max-w-xs shadow-2xl space-y-3 text-white">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-black bg-sky-500/20 border border-sky-400/40 text-sky-200 px-2.5 py-0.5 rounded-full">
                LOG 0{newCardModalSlot}
              </span>
              <button
                onClick={() => { audio.sfxClick(); setNewCardModalSlot(null); }}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 font-black text-sm flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              maxLength={12}
              value={newCardName}
              onChange={(e) => setNewCardName(e.target.value)}
              placeholder={`冒險者 ${newCardModalSlot}`}
              className="w-full bg-slate-800/90 border-2 border-indigo-500/50 focus:border-amber-400 rounded-xl px-3 py-2 text-sm font-black text-white text-center outline-none"
            />

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={() => handleCreateNewCard('adventure')}
                className="py-4 px-2 btn-3d-blue text-white rounded-2xl shadow-xl flex flex-col items-center justify-center gap-1 active:scale-95"
              >
                <Glyph name="book" />
                <span className="text-sm font-black">劇情模式</span>
                <span className="text-[10px] font-bold text-sky-100/85">集星解鎖</span>
              </button>
              <button
                onClick={() => handleCreateNewCard('free')}
                className="py-4 px-2 btn-3d-green text-white rounded-2xl shadow-xl flex flex-col items-center justify-center gap-1 active:scale-95"
              >
                <Glyph name="compass" />
                <span className="text-sm font-black">休閒模式</span>
                <span className="text-[10px] font-bold text-emerald-100/85">自由練習 • 全開放</span>
              </button>
            </div>

            <div className="text-[10px] font-black text-amber-300/80 text-center">
              🔒 模式決定後即不可更改
            </div>
          </div>
        </div>
      )}

      {/* 系統設定 Modal（冒險日誌模式鎖定顯示 + 背景音樂 + 遊戲音效） */}
      {showSettingsModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 animate-jelly">
          <div className="preferences bg-white rounded-3xl border-2 border-indigo-200 p-4 w-full max-w-sm max-h-[88dvh] overflow-y-auto no-scrollbar shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b-2 border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl"><Glyph name="settings" /></span>
                <div>
                  <h3 className="text-base font-black text-indigo-950 leading-none">聲音與存檔</h3>
                  <span className="text-[10px] font-bold text-slate-500">
                    {userProgress.name || `LOG 0${activeSlot}`} • {gameMode === 'adventure' ? '📖 劇情 (🔒)' : '🌱 休閒 (🔒)'}
                  </span>
                </div>
              </div>
              <button onClick={() => { audio.sfxClick(); setShowSettingsModal(false); }} className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-black text-sm flex items-center justify-center">✕</button>
            </div>

            <label className="flex items-center justify-between rounded-2xl bg-teal-50 p-3 text-sm font-bold text-teal-950">
              <span>教室模式<small className="block text-xs font-medium mt-1">暫停配樂和環境音，降低答題音效音量</small></span>
              <input type="checkbox" aria-label="教室模式" className="h-5 w-5 accent-teal-700" checked={audioPrefs.classroomMode}
                onChange={e => updateAudioPrefs({ classroomMode: e.target.checked })} />
            </label>

            {/* 背景音樂控制 */}
            <fieldset disabled={audioPrefs.classroomMode} className="disabled:opacity-70 bg-sky-50/80 border-2 border-sky-200 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const nextEnabled = !audioPrefs.bgmEnabled;
                      const nextVol = nextEnabled && audioPrefs.bgmVolume === 0 ? 0.7 : audioPrefs.bgmVolume;
                      updateAudioPrefs({ bgmEnabled: nextEnabled, bgmVolume: nextVol });
                      audio.sfxClick();
                    }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-black border-b-2 transition-all active:scale-95 ${
                      audioPrefs.bgmEnabled && audioPrefs.bgmVolume > 0
                        ? 'bg-sky-500 border-sky-700 text-white shadow-sm'
                        : 'bg-slate-200 border-slate-300 text-slate-500'
                    }`}
                  >
                    {audioPrefs.classroomMode ? '音樂暫停' : audioPrefs.bgmEnabled && audioPrefs.bgmVolume > 0 ? '🎵 音樂：開' : '🔇 音樂：關'}
                  </button>
                </div>
                <span className="font-mono font-black text-xs text-sky-900 bg-white px-2 py-0.5 rounded-lg border border-sky-200">
                  {audioPrefs.bgmEnabled ? Math.round(audioPrefs.bgmVolume * 100) : 0}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={audioPrefs.bgmEnabled ? Math.round(audioPrefs.bgmVolume * 100) : 0}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) / 100;
                  updateAudioPrefs({ bgmEnabled: val > 0, bgmVolume: val });
                }}
                className="w-full h-2 bg-sky-200 rounded-lg appearance-none cursor-pointer accent-sky-600"
                aria-label="背景音樂音量"
              />
            </fieldset>

            {/* 遊戲音效控制 */}
            <div className="bg-amber-50/80 border-2 border-amber-200 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const nextEnabled = !audioPrefs.sfxEnabled;
                      const nextVol = nextEnabled && audioPrefs.sfxVolume === 0 ? 0.85 : audioPrefs.sfxVolume;
                      updateAudioPrefs({ sfxEnabled: nextEnabled, sfxVolume: nextVol });
                      if (nextEnabled) audio.sfxSelect();
                    }}
                    className={`px-2.5 py-1 rounded-xl text-xs font-black border-b-2 transition-all active:scale-95 ${
                      audioPrefs.sfxEnabled && audioPrefs.sfxVolume > 0
                        ? 'bg-amber-500 border-amber-700 text-amber-950 shadow-sm'
                        : 'bg-slate-200 border-slate-300 text-slate-500'
                    }`}
                  >
                    {audioPrefs.sfxEnabled && audioPrefs.sfxVolume > 0 ? '🔊 音效：開' : '🔇 音效：關'}
                  </button>
                </div>
                <span className="font-mono font-black text-xs text-amber-900 bg-white px-2 py-0.5 rounded-lg border border-amber-200">
                  {audioPrefs.sfxEnabled ? Math.round(audioPrefs.sfxVolume * 100) : 0}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={audioPrefs.sfxEnabled ? Math.round(audioPrefs.sfxVolume * 100) : 0}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) / 100;
                  updateAudioPrefs({ sfxEnabled: val > 0, sfxVolume: val });
                }}
                onPointerUp={() => audio.sfxClick()}
                className="w-full h-2 bg-amber-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
                aria-label="遊戲音效音量"
              />
            </div>

            <label className="flex items-center justify-between rounded-2xl bg-indigo-50 p-3 text-sm font-bold text-indigo-950">
              減少動態效果
              <input type="checkbox" className="h-5 w-5 accent-indigo-700" checked={reduceMotion} onChange={e => {
                setReduceMotion(e.target.checked);
                try { localStorage.setItem('trig_reduced_motion_v1', e.target.checked ? '1' : '0'); } catch {}
              }} />
            </label>
            <FullscreenToggleCard />

            {ENABLE_CREDITS && (
              <button
                type="button"
                onClick={() => { audio.sfxClick(); setShowCreditsModal(true); }}
                className="w-full py-2.5 px-3 rounded-2xl bg-indigo-50/85 hover:bg-indigo-100/80 border-2 border-indigo-200 text-indigo-900 font-black text-xs flex items-center justify-between transition-all active:scale-[0.98] cursor-pointer"
              >
                <span className="flex items-center gap-1.5"><span>✨</span><span>關於與致謝</span></span>
                <span className="text-[11px] text-indigo-400">ⓘ</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              {currentStage !== 'title' && (
                <button
                  onClick={() => {
                    audio.sfxClick();
                    setShowSettingsModal(false);
                    triggerReturnToTitle();
                  }}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 border-b-4 border-slate-300 text-slate-700 font-black text-sm rounded-xl active:translate-y-0.5 transition-all"
                >
                  🏠 切換存檔
                </button>
              )}
              <button onClick={() => { audio.sfxClick(); setShowSettingsModal(false); }} className="flex-1 py-2.5 btn-3d-blue text-white font-black text-sm rounded-xl shadow">確認</button>
            </div>
            <div className="text-center text-[10px] font-mono font-bold tracking-wider text-slate-400 select-none">
              {APP_VERSION}
            </div>
          </div>
        </div>
      )}

      {isDebugMode && showCamHud && currentStage === 'map' && (
        <div className="fixed top-14 left-3 z-[119] w-64 bg-slate-950/90 backdrop-blur-md text-white border border-cyan-400/70 rounded-xl p-2 shadow-2xl text-[10px] font-mono space-y-1">
          <div className="flex items-center justify-between border-b border-white/10 pb-1">
            <span className="font-sans font-black text-cyan-300">📷 3D 視角監測</span>
            <div className="flex items-center gap-1">
              {camCopyToast && <span className="font-sans text-emerald-300 font-bold">{camCopyToast}</span>}
              <button onClick={() => setShowCamHud(false)} className="text-slate-400 hover:text-white font-sans font-black px-1">✕</button>
            </div>
          </div>
          {camDebugInfo ? (
            <>
              <div className="text-slate-200">cam: ({camDebugInfo.camPos.x}, {camDebugInfo.camPos.y}, {camDebugInfo.camPos.z})</div>
              <div className="text-amber-200">tgt: ({camDebugInfo.targetPos.x}, {camDebugInfo.targetPos.y}, {camDebugInfo.targetPos.z})</div>
              <div className="text-cyan-200">
                dist: {camDebugInfo.distance} | polar: {camDebugInfo.polarDeg}° | azim: {camDebugInfo.azimuthDeg}°
              </div>
              <div className="text-slate-400">
                fov: {camDebugInfo.fov} | sea: {camDebugInfo.activeSea} | focus: {camDebugInfo.focusedNodeId ?? 'null'}
              </div>
            </>
          ) : (
            <div className="text-slate-400">讀取攝影機中...</div>
          )}
          <div className="flex items-center gap-1 pt-0.5 font-sans">
            <button
              onClick={recordCameraSnapshot}
              className="flex-1 py-1 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black"
            >
              📸 記錄 ({camSnapshots.length})
            </button>
            <button
              onClick={() => camDebugInfo && copyCamText(JSON.stringify(camDebugInfo, null, 2), '已複製')}
              className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/15 text-slate-100 font-black"
            >
              📋
            </button>
            <button
              onClick={() => { setDebugPanelTab('camera'); setShowDebugPanel(true); }}
              className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-white/15 text-amber-300 font-black"
            >
              清單
            </button>
          </div>
        </div>
      )}

      {isDebugMode && (
        <div className="fixed bottom-3 left-3 z-[120] flex flex-col items-start gap-2">
          {showDebugPanel && (
            <div className="w-80 max-h-[75dvh] overflow-y-auto bg-slate-950/95 backdrop-blur-md text-white border-2 border-amber-400/80 rounded-2xl p-3 shadow-2xl space-y-2.5 text-[11px] animate-jelly">
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <span className="font-black text-amber-300">🛠️ 開發者測試面板</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setDebugPanelTab('general')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black ${debugPanelTab === 'general' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                  >
                    一般
                  </button>
                  <button
                    onClick={() => setDebugPanelTab('camera')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black ${debugPanelTab === 'camera' ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                  >
                    📷 視角
                  </button>
                  <button onClick={() => setShowDebugPanel(false)} className="text-slate-400 hover:text-white font-black ml-1">✕</button>
                </div>
              </div>
              {debugPanelTab === 'camera' ? (
                <div className="space-y-2">
                  {currentStage !== 'map' ? (
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-white/10 text-slate-300 text-center">
                      請先進入「3D 聖域地圖」畫面即可即時監測與記錄視角參數。
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-cyan-300">即時攝影機參數</span>
                        <div className="flex items-center gap-1.5">
                          {camCopyToast && <span className="text-[10px] font-black text-emerald-300">{camCopyToast}</span>}
                          <button
                            onClick={() => setShowCamHud(v => !v)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${showCamHud ? 'bg-cyan-400 text-slate-950 border-cyan-200' : 'bg-slate-800 text-cyan-200 border-white/15 hover:bg-slate-700'}`}
                          >
                            {showCamHud ? '浮動條：開' : '浮動條：關'}
                          </button>
                        </div>
                      </div>
                      {camDebugInfo && (
                        <div className="p-2 rounded-xl bg-slate-900/90 border border-cyan-400/30 font-mono text-[10px] space-y-0.5">
                          <div>camPos: <span className="text-cyan-200">{`{ x: ${camDebugInfo.camPos.x}, y: ${camDebugInfo.camPos.y}, z: ${camDebugInfo.camPos.z} }`}</span></div>
                          <div>target: <span className="text-amber-200">{`{ x: ${camDebugInfo.targetPos.x}, y: ${camDebugInfo.targetPos.y}, z: ${camDebugInfo.targetPos.z} }`}</span></div>
                          <div className="flex justify-between text-slate-200">
                            <span>dist: <b className="text-emerald-300">{camDebugInfo.distance}</b></span>
                            <span>fov: <b>{camDebugInfo.fov}</b></span>
                            <span>sea: <b>{camDebugInfo.activeSea}</b></span>
                          </div>
                          <div className="text-slate-300">
                            polar: {camDebugInfo.polarDeg}° ({camDebugInfo.polarRad} rad)
                          </div>
                          <div className="text-slate-300">
                            azim: {camDebugInfo.azimuthDeg}° ({camDebugInfo.azimuthRad} rad)
                          </div>
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={camNoteInput}
                          onChange={(e) => setCamNoteInput(e.target.value)}
                          placeholder="備註標籤（可留空）"
                          className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-white text-[11px] placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                        />
                        <button
                          onClick={recordCameraSnapshot}
                          className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black shrink-0"
                        >
                          📸 記錄
                        </button>
                        <button
                          onClick={() => camDebugInfo && copyCamText(JSON.stringify(camDebugInfo, null, 2), '已複製目前')}
                          className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 font-black shrink-0"
                          title="複製目前參數 JSON"
                        >
                          📋
                        </button>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold">
                          <span>已記錄視角 ({camSnapshots.length})</span>
                          {camSnapshots.length > 0 && (
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => copyCamText(JSON.stringify(camSnapshots, null, 2), '已複製全部')}
                                className="text-cyan-300 hover:text-cyan-200 font-black"
                              >
                                📋 複製全部
                              </button>
                              <button
                                onClick={() => setCamSnapshots([])}
                                className="text-rose-400 hover:text-rose-300 font-black"
                              >
                                清空
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                          {camSnapshots.length === 0 ? (
                            <div className="text-center text-slate-500 py-2 bg-slate-900/50 rounded-lg border border-white/5">
                              拖曳縮放找到理想角度後，按「📸 記錄」
                            </div>
                          ) : camSnapshots.map((snap) => (
                            <div key={snap.id} className="p-1.5 rounded-lg bg-slate-900/80 border border-white/10 space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-black text-amber-200 truncate">{snap.label}</span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    onClick={() => mapCtrlRef.current && mapCtrlRef.current.applyCameraDebugView(snap)}
                                    className="px-1.5 py-0.5 rounded bg-emerald-600/80 hover:bg-emerald-500 text-[10px] font-black"
                                    title="套用此視角"
                                  >
                                    🎯 套用
                                  </button>
                                  <button
                                    onClick={() => copyCamText(JSON.stringify(snap, null, 2), '已複製單筆')}
                                    className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[10px] font-black"
                                    title="複製此筆 JSON"
                                  >
                                    📋
                                  </button>
                                  <button
                                    onClick={() => setCamSnapshots(prev => prev.filter(s => s.id !== snap.id))}
                                    className="px-1 text-slate-400 hover:text-rose-400 font-black"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                              <div className="font-mono text-[9px] text-slate-300 leading-tight">
                                cam({snap.camPos.x}, {snap.camPos.y}, {snap.camPos.z}) • tgt({snap.targetPos.x}, {snap.targetPos.y}, {snap.targetPos.z}) • d:{snap.distance} • {snap.polarDeg}°/{snap.azimuthDeg}°
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <>
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-slate-400">模式與引導旗標（當前存檔）</div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => setUserProgress(prev => ({ ...prev, mode: 'adventure' }))}
                    className={`py-1.5 px-2 rounded-lg font-black text-center border ${
                      gameMode === 'adventure'
                        ? 'bg-indigo-500 border-indigo-200 text-white ring-1 ring-white'
                        : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-300'
                    }`}
                  >
                    📖 劇情模式
                  </button>
                  <button
                    onClick={() => setUserProgress(prev => ({ ...prev, mode: 'free' }))}
                    className={`py-1.5 px-2 rounded-lg font-black text-center border ${
                      gameMode === 'free'
                        ? 'bg-emerald-500 border-emerald-200 text-slate-950 ring-1 ring-white'
                        : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-slate-300'
                    }`}
                  >
                    🌱 休閒模式
                  </button>
                </div>
                <button
                  onClick={() => {
                    setUserProgress(prev => ({ ...prev, seenStoryFlags: { intro: true }, seenGuides: {} }));
                  }}
                  className="w-full py-1.5 px-2 rounded-lg bg-sky-600/80 hover:bg-sky-500 font-black text-left"
                >
                  🔄 重置地圖與關卡引導旗標
                </button>
                <button
                  onClick={() => setDebugShowLockedColors(v => !v)}
                  className={`w-full py-1.5 px-2 rounded-lg font-black text-left border ${
                    debugShowLockedColors
                      ? 'bg-amber-400 border-amber-200 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-amber-200'
                  }`}
                >
                  {debugShowLockedColors ? '🎨 未解鎖建築原色：已開啟' : '🏰 顯示未解鎖建築原色：關'}
                </button>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-slate-400">快速設定星等（當前存檔）</div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => setUserProgress(prev => ({ ...prev, stars: {}, freeStars: {} }))}
                    className="py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 font-black"
                  >
                    0★ 全新
                  </button>
                  <button
                    onClick={() => setUserProgress(prev => ({ ...prev, stars: { 1: 3 }, freeStars: { 1: 3 } }))}
                    className="py-1 px-2 rounded-lg bg-emerald-700/80 hover:bg-emerald-600 font-black"
                  >
                    Lv.1 (3★)
                  </button>
                  <button
                    onClick={() => setUserProgress(prev => ({ ...prev, stars: { 1: 3, 2: 3, 3: 3, 4: 1 }, freeStars: { 1: 3, 2: 3, 3: 3, 4: 1 } }))}
                    className="py-1 px-2 rounded-lg bg-indigo-700/80 hover:bg-indigo-600 font-black"
                  >
                    10★ 二聖域
                  </button>
                  <button
                    onClick={() => setUserProgress(prev => ({ ...prev, stars: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 2 }, freeStars: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 2 } }))}
                    className="py-1 px-2 rounded-lg bg-purple-700/80 hover:bg-purple-600 font-black"
                  >
                    20★ 三聖域
                  </button>
                  <button
                    onClick={() => {
                      const allStars = {};
                      LEVELS.filter(l => !l.isPlaceholder).forEach(l => { allStars[l.id] = 3; });
                      setUserProgress(prev => ({ ...prev, stars: allStars, freeStars: allStars }));
                    }}
                    className="col-span-2 py-1 px-2 rounded-lg bg-amber-600/85 hover:bg-amber-500 text-slate-950 font-black"
                  >
                    ⭐ 全關 3★ 解鎖（全部可玩關卡）
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-slate-400">輕劇本一鍵預覽</div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => {
                      setShowDebugPanel(false);
                      transitionToStage('map', () => {}, {
                        isMist: true,
                        durationMs: 2500,
                        holdMs: 900,
                        icon: '🕯️',
                        title: '序章 • 從 α 啟程',
                        sub: '從微光之角 α 啟程，循比例之梯，仰望雲端聖堡 Ω…'
                      });
                    }}
                    className="py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 font-black text-amber-200"
                  >
                    🕯️ 序章過場
                  </button>
                  <button
                    onClick={() => {
                      setShowDebugPanel(false);
                      mapCtrlRef.current?.playGateCinematic?.('gate_1');
                      triggerStoryWhisper('星門輕啟——離開靜止的直角花園，讓視線隨星辰旋轉', '💠', null, {
                        title: 'CHAPTER II • 星門 I → II',
                        holdMs: 2600
                      });
                    }}
                    className="py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 font-black text-sky-200"
                  >
                    💠 星門 I→II
                  </button>
                  <button
                    onClick={() => {
                      setShowDebugPanel(false);
                      mapCtrlRef.current?.playGateCinematic?.('gate_2');
                      triggerStoryWhisper('幻夜微明——以邊與角丈量星海，雲端聖堡 Ω 已在眼前', '🔮', null, {
                        title: 'CHAPTER III • 星門 II → III',
                        holdMs: 2600
                      });
                    }}
                    className="py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 font-black text-purple-200"
                  >
                    🔮 星門 II→III
                  </button>
                  <button
                    onClick={() => {
                      setShowDebugPanel(false);
                      mapCtrlRef.current?.focusCastleEpilogue?.();
                      triggerStoryWhisper('燈塔照亮最後一片星海，雲端聖堡 Ω 仍在等待三枚完整星印的共鳴…', '✨', null, {
                        title: 'EPILOGUE • 雲端聖堡 Ω',
                        holdMs: 2800
                      });
                    }}
                    className="py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 font-black text-emerald-200"
                  >
                    ✨ Lv.18 懸念
                  </button>
                </div>
              </div>
              <div className="space-y-1.5 border-t border-white/10 pt-2">
                <div className="flex items-center justify-between text-[10px] font-bold text-amber-300">
                  <span>🎬 失落星盤與電影過場測試</span>
                  <span className="font-mono text-amber-200">{(userProgress.collectedPuzzles || []).length}/6</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {PUZZLE_PIECES_META.map((pm) => (
                    <button
                      key={pm.id}
                      onClick={() => {
                        audio.init();
                        audio.sfxClick();
                        setShowDebugPanel(false);
                        setShowSettingsModal(false);
                        const runPlay = () => {
                          const cur = Array.isArray(userProgress.collectedPuzzles) ? userProgress.collectedPuzzles : [];
                          const previewBase = pm.id === 6 ? [1, 2, 3, 4, 5] : cur.filter(x => x !== pm.id);
                          mapCtrlRef.current?.playPuzzleCinematic?.(pm.id, {
                            baseCollected: previewBase,
                            forceBridge: pm.id === 6,
                            onOpenCertificate: pm.id === 6 ? () => setShowCertificateModal(true) : null
                          });
                        };
                        runOnMap(runPlay);
                      }}
                      className={`py-1 px-1.5 rounded-lg border font-black text-[10px] transition-colors ${
                        pm.id === 6
                          ? 'bg-amber-500/85 hover:bg-amber-400 border-amber-200 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-amber-100'
                      }`}
                    >
                      {pm.id === 6 ? '🌉 #6+大結局' : `🎬 #${pm.id} ${pm.name.slice(0, 2)}`}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    onClick={() => {
                      audio.init();
                      audio.sfxClick();
                      setShowDebugPanel(false);
                      setShowSettingsModal(false);
                      const runFinale = () => {
                        mapCtrlRef.current?.playFinaleFireworks?.({
                          onOpenCertificate: () => setShowCertificateModal(true)
                        });
                      };
                      runOnMap(runFinale);
                    }}
                    className="py-1.5 px-2 rounded-lg bg-gradient-to-r from-amber-500/90 to-rose-500/85 hover:brightness-110 border border-amber-200/70 font-black text-[10px] text-white"
                  >
                    🎆 測試跨橋煙火結局
                  </button>
                  <button
                    onClick={() => {
                      audio.init();
                      audio.sfxClick();
                      setShowDebugPanel(false);
                      setShowSettingsModal(false);
                      setShowCertificateModal(true);
                    }}
                    className="py-1.5 px-2 rounded-lg bg-indigo-600/85 hover:bg-indigo-500 border border-indigo-300/60 font-black text-[10px] text-white"
                  >
                    📜 預覽通關證書
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => {
                      audio.sfxClick();
                      setUserProgress(prev => ({ ...prev, collectedPuzzles: [] }));
                    }}
                    className="py-1 px-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/10 font-black text-[10px] text-slate-300"
                  >
                    0/6 空盤
                  </button>
                  <button
                    onClick={() => {
                      audio.sfxClick();
                      setUserProgress(prev => ({ ...prev, collectedPuzzles: [1, 2, 3, 4, 5] }));
                    }}
                    className="py-1 px-1.5 rounded-lg bg-indigo-800/80 hover:bg-indigo-700 border border-indigo-400/30 font-black text-[10px] text-indigo-100"
                  >
                    5/6 差一片
                  </button>
                  <button
                    onClick={() => {
                      audio.sfxClick();
                      setUserProgress(prev => ({ ...prev, collectedPuzzles: [1, 2, 3, 4, 5, 6] }));
                    }}
                    className="py-1 px-1.5 rounded-lg bg-emerald-700/85 hover:bg-emerald-600 border border-emerald-300/40 font-black text-[10px] text-white"
                  >
                    6/6 全亮+橋
                  </button>
                </div>
                <button
                  onClick={() => {
                    audio.sfxClick();
                    setShowDebugPanel(false);
                    setShowSettingsModal(false);
                    runOnMap(() => mapCtrlRef.current?.focusCastleDisk?.());
                  }}
                  className="w-full py-1 px-2 rounded-lg bg-amber-900/60 hover:bg-amber-800/75 border border-amber-400/35 font-black text-[10px] text-amber-100 text-left"
                >
                  🔭 特寫雲端聖堡底柱（檢視 6 瓣星盤）
                </button>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-slate-400">測試階段（Phase 覆寫）</div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { label: '自動', val: null },
                    { label: 'P0', val: 0 },
                    { label: 'P1', val: 1 },
                    { label: 'P2', val: 2 }
                  ].map(opt => (
                    <button
                      key={String(opt.val)}
                      onClick={() => {
                        setDebugPhase(opt.val);
                        if (selectedLevel) {
                          setShowDebugPanel(false);
                          setDebugJumpSeq(s => s + 1);
                        }
                      }}
                      className={`py-1 rounded-lg font-black text-[11px] transition-all ${
                        debugPhase === opt.val
                          ? 'bg-cyan-400 text-slate-950 ring-2 ring-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-bold text-slate-400">快捷跳轉（模擬首次 0★ 進關）</div>
                <div className="grid grid-cols-4 gap-1">
                  {LEVELS.filter(l => !l.isPlaceholder).map(lv => (
                    <button
                      key={lv.id}
                      onClick={() => {
                        setShowDebugPanel(false);
                        setUserProgress(prev => {
                          const nextGuides = { ...(prev.seenGuides || {}) };
                          delete nextGuides[lv.id];
                          const nextStars = { ...(prev.stars || {}) };
                          delete nextStars[lv.id];
                          const nextFreeStars = { ...(prev.freeStars || {}) };
                          delete nextFreeStars[lv.id];
                          return { ...prev, seenGuides: nextGuides, stars: nextStars, freeStars: nextFreeStars };
                        });
                        enterLevelFromMap(lv.id, true);
                      }}
                      title={`${lv.title}（重置為首次 0★ 進關）`}
                      className="py-1 rounded-lg bg-amber-500/85 hover:bg-amber-400 text-slate-950 font-black"
                    >
                      Lv.{lv.id}
                    </button>
                  ))}
                </div>
              </div>
                </>
              )}
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowDebugPanel(s => !s)}
              className="px-2.5 py-1.5 rounded-full bg-slate-900/90 hover:bg-slate-800 text-amber-300 border border-amber-400/70 text-[11px] font-black shadow-lg"
            >
              🛠️ Debug
            </button>
            {currentStage === 'map' && (
              <button
                onClick={() => setShowCamHud(v => !v)}
                className={`px-2.5 py-1.5 rounded-full border text-[11px] font-black shadow-lg ${
                  showCamHud
                    ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                    : 'bg-slate-900/90 hover:bg-slate-800 text-cyan-300 border-cyan-400/70'
                }`}
              >
                📷 視角
              </button>
            )}
          </div>
        </div>
      )}

      {/* 主畫面 ↔ 地圖 景深對焦切換（聖域由模糊漸清、故事文字由清晰轉模糊消失）/ 關卡輕轉場 */}
      {curtainState.phase !== 'hidden' && (() => {
        const { phase, mode, inMs, durationMs, holdMs } = curtainState;
        const isOut = phase === 'out';
        const isPrep = phase === 'prep';
        const isMistIn = mode === 'mist-in';
        const isMistOut = mode === 'mist-out';

        const bgDurStyle = isMistOut
          ? { transitionDuration: isOut ? '320ms' : '600ms' }
          : isMistIn
          ? { transitionDuration: isOut ? '900ms' : '160ms' }
          : { transitionDuration: isOut ? `${durationMs}ms` : `${inMs || 180}ms` };

        const textFadeMs = Math.max(450, durationMs - (holdMs || 0));
        const textStyle = {
          transitionDuration: isOut ? `${textFadeMs}ms` : '200ms',
          transitionDelay: isOut && holdMs ? `${holdMs}ms` : '0ms',
          filter: isOut ? 'blur(8px)' : 'blur(0px)',
          opacity: isOut ? 0 : 1,
          transform: isOut ? 'scale(1.04)' : 'scale(1)'
        };

        const bgOpacityClass = isPrep || isOut ? 'opacity-0' : 'opacity-100';

        return (
          <div
            className={`fixed inset-0 z-[100] overflow-hidden flex items-center justify-center ${
              isOut ? 'pointer-events-none' : 'pointer-events-auto'
            }`}
          >
            {/* 底層極簡夜空帷幕（mist-in 柔和淡出，透出由模糊漸清晰的 3D 聖域） */}
            <div
              style={bgDurStyle}
              className={`absolute inset-0 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-950 transition-opacity ease-out ${bgOpacityClass}`}
            />

            {/* 進地圖時的故事字幕（清晰停留後，隨轉場由清晰轉模糊淡出） */}
            {!isMistOut && (curtainState.title || curtainState.sub) && (
              <div
                style={textStyle}
                className="relative z-10 flex flex-col items-center text-center px-6 max-w-xs transition-all ease-out"
              >
                {curtainState.title && (
                  <>
                    <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.28em] text-amber-200/95 uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                      <span className="text-xs opacity-90">{curtainState.icon}</span>
                      <span>{curtainState.title}</span>
                    </div>
                    <div className="w-36 h-[1px] my-2.5 bg-gradient-to-r from-transparent via-amber-300/80 to-transparent shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
                  </>
                )}
                {curtainState.sub && (
                  <div className="font-serif text-sm sm:text-base font-bold text-white leading-relaxed tracking-wider drop-shadow-[0_2px_14px_rgba(0,0,0,0.98)]">
                    {curtainState.sub}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      <DeferredModal loader={certificate}
        open={showCertificateModal}
        playerName={userProgress.name || '星域旅人'}
        rank={currentRank}
        totalStars={totalStars}
        maxStars={totalPossibleStars}
        gameMode={gameMode}
        completedDate={userProgress.completedDate || ''}
        onReplayFinale={useSimpleMap ? null : () => {
          const trigger = () => {
            mapCtrlRef.current?.playFinaleFireworks?.({
              onOpenCertificate: () => setShowCertificateModal(true)
            });
          };
          runOnMap(trigger);
        }}
        onCredits={ENABLE_CREDITS ? () => setShowCreditsModal(true) : undefined}
        onClose={() => setShowCertificateModal(false)}
      />

      {ENABLE_CREDITS && (
        <CreditsModal
          open={showCreditsModal}
          onClose={() => setShowCreditsModal(false)}
        />
      )}

    </div>
    </GameModeContext.Provider>
  );
};

export { App };
