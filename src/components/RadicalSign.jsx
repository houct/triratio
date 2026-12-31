import React from 'react';

// 以 100 單位為 1em，只有頂線隨被開方數的寬度拉長。
export function radicalPath(width) {
  return `M0 52 L18 42 L35 82 L65 0 H${width} V7 H70 L39 100 H31 L13 52 L3 58 Z`;
}

// HTML 文字寬度由瀏覽器決定，頂線與根號鉤略微交疊以防縮放時斷開。
export function RadicalSign() {
  return (
    <svg width="100%" height="1em" fill="currentColor" overflow="hidden" aria-hidden="true">
      <svg width=".76em" height="100%" viewBox="0 0 76 100" preserveAspectRatio="none">
        <path d={radicalPath(76)} />
      </svg>
      <rect x=".71em" width="100%" height=".07em" />
    </svg>
  );
}
