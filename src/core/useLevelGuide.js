import { useCallback, useEffect, useRef, useState } from 'react';

// ==================== 關卡引導模式 Hook（0★ 進場必定觸發聚光引導；≥1★ 後不再自動彈出，? 開啟純文字步驟卡） ====================
const useLevelGuide = (currentStars, hasSeenGuide = false, onMarkGuideSeen = null) => {
  const [guideMode, setGuideMode] = useState(() => (currentStars === 0 ? 'spotlight' : null));
  const dismissGuide = useCallback(() => {
    setGuideMode(null);
    if (onMarkGuideSeen) onMarkGuideSeen();
  }, [onMarkGuideSeen]);
  const openGuide = useCallback(() => setGuideMode('manual'), []);
  return {
    showGuide: guideMode === 'spotlight',
    guideMode,
    openGuide,
    dismissGuide
  };
};

// ==================== 多步驟關卡共用：分段接力實機引導 Hook（依進關星數只教未通關之 Phase：phase >= initialStars） ====================
const useStagedLevelGuide = ({ currentStars, hasSeenGuide = false, onMarkGuideSeen = null, activeStageKey = null, phase = 0, enabled = true, finalStageKey = null }) => {
  const [guideMode, setGuideMode] = useState(null); // 'spotlight' | 'manual' | null
  const guidedStagesRef = useRef({});
  const skippedPhasesRef = useRef({});
  const initialStarsRef = useRef(currentStars || 0);

  // 「跳過」僅跳過同 Phase 的其他引導；「開始 ✓」僅關閉當下這一步氣泡
  const dismissGuide = useCallback((isSkip = false) => {
    setGuideMode(null);
    if (isSkip) {
      skippedPhasesRef.current[phase] = true;
    }
  }, [phase]);

  const openGuide = useCallback(() => setGuideMode('manual'), []);

  useEffect(() => {
    if (!enabled || !activeStageKey || phase < initialStarsRef.current || skippedPhasesRef.current[phase] || guideMode === 'manual') return;
    if (!guidedStagesRef.current[activeStageKey]) {
      guidedStagesRef.current[activeStageKey] = true;
      setGuideMode('spotlight');
      if (finalStageKey && activeStageKey === finalStageKey && onMarkGuideSeen) {
        onMarkGuideSeen();
      }
    }
  }, [enabled, activeStageKey, phase, guideMode, finalStageKey, onMarkGuideSeen]);

  return {
    showGuide: guideMode === 'spotlight',
    guideMode,
    openGuide,
    dismissGuide
  };
};

export { useLevelGuide, useStagedLevelGuide };
