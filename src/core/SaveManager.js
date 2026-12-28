import { PUZZLE_PIECES_META } from '../data/puzzles.js';

// ==================== 頂層手遊外殼 (SPA 主容器) ====================
const SAVE_SLOTS_KEY = 'trig_save_slots_v1';

const createEmptyProgress = () => {
  const zeros = {};
  for (let i = 1; i <= 19; i++) zeros[i] = 0;
  return {
    unlockedLevels: [1],
    stars: { ...zeros },
    highScores: { ...zeros },
    freeStars: { ...zeros },
    freeHighScores: { ...zeros },
    seenGuides: {}
  };
};

const normalizeProgress = (raw, fallbackName = '冒險者 1') => {
  const base = createEmptyProgress();
  if (!raw || typeof raw !== 'object') {
    return { ...base, mode: 'adventure', name: fallbackName, updatedAt: Date.now() };
  }
  const mode = raw.mode === 'free' ? 'free' : 'adventure';
  return {
    ...base,
    ...raw,
    mode,
    name: (typeof raw.name === 'string' && raw.name.trim()) ? raw.name.trim() : fallbackName,
    updatedAt: raw.updatedAt || Date.now(),
    stars: { ...base.stars, ...(raw.stars || {}) },
    highScores: { ...base.highScores, ...(raw.highScores || {}) },
    freeStars: { ...base.freeStars, ...(raw.freeStars || {}) },
    freeHighScores: { ...base.freeHighScores, ...(raw.freeHighScores || {}) },
    collectedPuzzles: Array.isArray(raw.collectedPuzzles)
      ? PUZZLE_PIECES_META.filter(piece => raw.collectedPuzzles.includes(piece.id)).map(piece => piece.id)
      : [],
    seenGuides: { ...(raw.seenGuides || {}) }
  };
};

const loadSaveStore = () => {
  const emptyStore = { activeSlot: 1, slots: { 1: null, 2: null, 3: null } };
  try {
    const rawSlots = window.localStorage.getItem(SAVE_SLOTS_KEY);
    if (rawSlots !== null) {
      const parsed = JSON.parse(rawSlots);
      if (!parsed?.slots || typeof parsed.slots !== 'object') throw Error('日誌格式錯誤');
      return {
        activeSlot: [1, 2, 3].includes(parsed?.activeSlot) ? parsed.activeSlot : 1,
        slots: {
          1: parsed?.slots?.[1] ? normalizeProgress(parsed.slots[1], '冒險者 1') : null,
          2: parsed?.slots?.[2] ? normalizeProgress(parsed.slots[2], '冒險者 2') : null,
          3: parsed?.slots?.[3] ? normalizeProgress(parsed.slots[3], '冒險者 3') : null
        }
      };
    }
    const legacy = window.localStorage.getItem('trig_grandline_v1') || window.localStorage.getItem('trig_adventure_v8');
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy);
      return {
        activeSlot: 1,
        slots: { 1: normalizeProgress(parsedLegacy, '冒險者 1'), 2: null, 3: null }
      };
    }
  } catch (e) {
    // 無法讀取的日誌保留原樣，避免開啟遊戲時被空白進度覆蓋。
    return { ...emptyStore, loadFailed: true };
  }
  return emptyStore;
};

export { SAVE_SLOTS_KEY, createEmptyProgress, loadSaveStore, normalizeProgress };
