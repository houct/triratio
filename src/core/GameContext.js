import React from 'react';

// ==================== 全域遊戲模式 Context（劇情 vs 休閒） ====================
const GameModeContext = React.createContext({
  isRelaxMode: false,
  reduceMotion: false,
  settingsOpen: false,
  debugPhase: null,
  hasSeenHudLifeGuide: false,
  markHudLifeGuideSeen: () => {}
});

export { GameModeContext };
