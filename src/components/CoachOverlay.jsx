import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SqrtText } from './MathText.jsx';

// ==================== 極簡手遊風：SVG 羽化多點聚光燈 + 蘋果觸控圓點 + 純文字步驟卡 ====================
const CoachOverlay = ({ containerRef, active, mode = 'spotlight', steps = [], onDismiss }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [ready, setReady] = useState(false);
  const [secondaryReady, setSecondaryReady] = useState(false);
  const [layout, setLayout] = useState(null);
  const card = useRef(null);
  const [cardHeight, setCardHeight] = useState(108);
  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const update = () => setCardHeight(el.offsetHeight);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ready, active, mode, stepIdx, Boolean(layout)]);

  useEffect(() => {
    if (!active) {
      setStepIdx(0);
      setReady(false);
      setSecondaryReady(false);
      setLayout(null);
      return;
    }
    if (mode === 'manual') {
      setReady(true);
      return;
    }
    // 等待外層 animate-jelly (0.4s) 結束後再量測顯示，避免一開始微移
    const t = setTimeout(() => setReady(true), 410);
    return () => clearTimeout(t);
  }, [active, mode]);

  useEffect(() => {
    if (!ready || mode === 'manual') {
      setSecondaryReady(false);
      return;
    }
    setSecondaryReady(false);
    const t = setTimeout(() => setSecondaryReady(true), 220);
    return () => clearTimeout(t);
  }, [ready, stepIdx, mode]);

  useEffect(() => {
    if (!active || !ready || mode === 'manual' || !containerRef?.current || steps.length === 0) return;
    const collectBoxes = (stepObj, root, rr) => {
      if (!stepObj) return [];
      const targetDefs = stepObj.targets || [stepObj];
      const out = [];
      for (const def of targetDefs) {
        const targetId = def.target || def.id;
        const targetEl = targetId ? root.querySelector(`[data-coach="${targetId}"]`) : null;
        if (!targetEl) continue;
        const tr = targetEl.getBoundingClientRect();
        if (tr.width === 0 && tr.height === 0) continue;
        const pad = def.pad ?? 6;
        const cx = tr.left - rr.left + tr.width * (def.anchorX ?? 0.5);
        const cy = tr.top - rr.top + tr.height * (def.anchorY ?? 0.5);

        let left, top, width, height;
        if (def.minW || def.minH) {
          width = Math.min(Math.max(def.minW ?? 0, tr.width + pad * 2), rr.width - 12);
          height = Math.min(Math.max(def.minH ?? 0, tr.height + pad * 2), rr.height - 12);
          left = Math.max(6, Math.min(rr.width - width - 6, cx - width / 2));
          top = Math.max(6, Math.min(rr.height - height - 6, cy - height / 2));
        } else {
          left = Math.max(4, tr.left - rr.left - pad);
          top = Math.max(4, tr.top - rr.top - pad);
          width = Math.min(rr.width - left - 4, tr.width + pad * 2);
          height = Math.min(rr.height - top - 4, tr.height + pad * 2);
        }
        out.push({ left, top, width, height, cx, cy, shape: def.shape || stepObj.shape || 'pill' });
      }
      return out;
    };

    const measure = () => {
      const root = containerRef.current;
      if (!root) return;
      const rr = root.getBoundingClientRect();
      if (rr.width === 0 || rr.height === 0) return;

      const curIdx = Math.min(stepIdx, steps.length - 1);
      const cur = steps[curIdx];
      const boxes = collectBoxes(cur, root, rr);
      let pivot = null;
      if (cur?.arcPivot) {
        const pvEl = root.querySelector(`[data-coach="${cur.arcPivot}"]`);
        if (pvEl) {
          const pr = pvEl.getBoundingClientRect();
          pivot = { cx: pr.left - rr.left + pr.width / 2, cy: pr.top - rr.top + pr.height / 2 };
        }
      }
      setLayout({ boxes, pivot, rootW: rr.width, rootH: rr.height });
    };

    const raf = requestAnimationFrame(measure);
    let orientTimer = null;
    const handleOrient = () => {
      clearTimeout(orientTimer);
      orientTimer = setTimeout(measure, 180);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', handleOrient);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(orientTimer);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', handleOrient);
    };
  }, [active, ready, mode, stepIdx, steps, containerRef]);

  if (!active || !ready || steps.length === 0) return null;

  // 遊戲中點擊「?」：純文字步驟卡（不聚光、不抓 DOM 元件、不漏答案）
  if (mode === 'manual') {
    return (
      <div
        onClick={onDismiss}
        className="pointer-events-auto absolute inset-0 z-40 overflow-hidden rounded-3xl bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="max-h-full overflow-y-auto overscroll-contain w-full max-w-[360px] bg-[#fffdf7]/95 backdrop-blur-md border-2 border-amber-400/90 rounded-3xl p-4 shadow-[0_18px_42px_rgba(15,23,42,0.55),0_0_22px_rgba(251,191,36,0.22)] flex flex-col gap-3 animate-fly-in"
        >
          <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-xs font-black flex items-center justify-center">?</span>
              <span className="text-sm font-black text-amber-950 tracking-wide">玩法與步驟說明</span>
            </div>
            <button
              onClick={onDismiss}
              className="w-6 h-6 rounded-full bg-amber-100/80 hover:bg-amber-200 text-amber-800 hover:text-amber-950 text-xs font-black flex items-center justify-center transition-colors"
              aria-label="關閉說明"
            >
              ✕
            </button>
          </div>
          <div className="flex flex-col gap-2.5">
            {steps.map((s, idx) => (
              <div key={idx} className="flex items-start gap-2.5 bg-amber-50/75 border border-amber-200/80 rounded-2xl px-3 py-2">
                <span className="w-5 h-5 rounded-full bg-amber-100 border border-amber-300/80 text-amber-800 text-[11px] font-mono font-black flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="text-[13px] font-bold text-slate-800 leading-snug"><SqrtText text={s.desc || s.text} /></span>
              </div>
            ))}
          </div>
          <button
            onClick={onDismiss}
            className="w-full py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 border border-amber-600/30 text-amber-950 font-black text-xs tracking-wide shadow-md active:scale-[0.98] transition-all"
          >
            我知道了，繼續挑戰 ✓
          </button>
        </div>
      </div>
    );
  }

  const curIdx = Math.min(stepIdx, steps.length - 1);
  const curStep = steps[curIdx];
  const isLast = curIdx === steps.length - 1;
  const boxes = layout?.boxes || [];
  const primary = boxes[0];
  const secondary = boxes[1];
  // 以實際卡片高度試排四個方向，選出最少遮住操作目標的位置。
  const rootW = layout?.rootW || 320;
  const rootH = layout?.rootH || 480;
  const width = Math.min(rootW - 16, rootW >= 740 ? 360 : 310);
  const height = Math.min(cardHeight, rootH - 16);
  const clamp = (v, max) => Math.max(8, Math.min(max-8,v));
  const center = (rootW-width)/2;
  let left = center;
  let top = (rootH-height)/2;
  let showCaret = false;
  let showBelow = false;
  if (primary) {
    const cx = clamp(primary.cx-width/2, rootW-width);
    const cy = clamp(primary.cy-height/2, rootH-height);
    const places = [
      [cx, primary.top+primary.height+12],
      [cx, primary.top-height-12],
      [primary.left+primary.width+12, cy],
      [primary.left-width-12, cy],
      [center, 8], [center, rootH-height-8]
    ];
    let best = Infinity;
    places.forEach(([x, y], i) => {
      const l = clamp(x,rootW-width);
      const t = clamp(y,rootH-height);
      let cost = Math.abs(x-l)+Math.abs(y-t);
      if ((i===4 && curStep.placement==='top') || (i===5 && curStep.placement==='bottom')) cost -= 100;
      for (const b of boxes) {
        const w = Math.max(0,Math.min(l+width,b.left+b.width)-Math.max(l,b.left));
        const h = Math.max(0,Math.min(t+height,b.top+b.height)-Math.max(t,b.top));
        cost += w*h;
      }
      if (cost >= best) return;
      best = cost;
      left = l;
      top = t;
      showCaret = i < 2 && Math.abs(y-t) < 1 && !curStep.drag;
      showBelow = i === 0;
    });
  }
  const caretX = primary ? Math.max(16,Math.min(width-28,primary.cx-left-6)) : 0;
  const bubbleStyle = { left, top, width };

  return (
    <div
      onClick={() => isLast ? (onDismiss && onDismiss(false)) : setStepIdx(i => i + 1)}
      className="pointer-events-auto cursor-pointer absolute inset-0 z-40 overflow-hidden rounded-3xl"
    >
      {/* SVG 羽化聚光燈遮罩（第 2 道追光從主聚光位置柔和滑向目標角） */}
      {layout && (
        <svg className="pointer-events-none absolute inset-0 w-full h-full" viewBox={`0 0 ${layout.rootW} ${layout.rootH}`} preserveAspectRatio="none">
          <defs>
            <filter id="coachFeather" x="-45%" y="-45%" width="190%" height="190%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
            <mask id="coachSpotlightMask">
              <rect x="0" y="0" width={layout.rootW} height={layout.rootH} fill="white" />
              {boxes.map((b, i) => {
                const useStart = i > 0 && !secondaryReady && primary;
                const drawBox = useStart
                  ? { left: primary.cx - 24, top: primary.cy - 24, width: 48, height: 48, shape: b.shape }
                  : b;
                const transStyle = {
                  transition: 'all 0.55s cubic-bezier(0.22, 1, 0.36, 1)'
                };
                return (drawBox.shape === 'circle' || drawBox.shape === 'ellipse') ? (
                  <ellipse
                    key={i}
                    cx={drawBox.left + drawBox.width / 2}
                    cy={drawBox.top + drawBox.height / 2}
                    rx={drawBox.shape === 'circle' ? Math.max(drawBox.width, drawBox.height) / 2 : drawBox.width / 2}
                    ry={drawBox.shape === 'circle' ? Math.max(drawBox.width, drawBox.height) / 2 : drawBox.height / 2}
                    fill="black"
                    filter="url(#coachFeather)"
                    style={transStyle}
                  />
                ) : (
                  <rect
                    key={i}
                    x={drawBox.left}
                    y={drawBox.top}
                    width={drawBox.width}
                    height={drawBox.height}
                    rx={drawBox.shape === 'pill' ? Math.min(drawBox.height / 2, 26) : 14}
                    fill="black"
                    filter="url(#coachFeather)"
                    style={transStyle}
                  />
                );
              })}
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width={layout.rootW}
            height={layout.rootH}
            fill="rgba(15, 23, 42, 0.72)"
            mask="url(#coachSpotlightMask)"
          />
          {curStep.drag && primary && secondary && secondaryReady && (
            <line
              x1={primary.cx}
              y1={primary.cy}
              x2={secondary.cx}
              y2={secondary.cy}
              stroke="rgba(253, 224, 71, 0.75)"
              strokeWidth="2.5"
              strokeDasharray="6 5"
              strokeLinecap="round"
            />
          )}
        </svg>
      )}

      {/* 蘋果風格觸控圓點（Touch Puck：聚光就位後再從起點啟動拖曳／圓弧拖曳／脈衝） */}
      {primary && curStep.tap !== false && (!curStep.drag || !secondary || secondaryReady) && (
        <div
          className="pointer-events-none absolute top-0 left-0 z-20 will-change-transform"
          style={{
            transform: `translate3d(${primary.cx}px, ${primary.cy}px, 0)`,
            transition: 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)'
          }}
        >
          {curStep.arcPivot && layout?.pivot ? (
            <div
              key={`arc-${curIdx}`}
              style={{
                transformOrigin: `${layout.pivot.cx - primary.cx}px ${layout.pivot.cy - primary.cy}px`,
                '--arc-deg': `${curStep.arcDeg ?? -42}deg`
              }}
              className="w-0 h-0 animate-coach-arc-rotate"
            >
              <div className="-translate-x-1/2 -translate-y-1/2 relative w-11 h-11 flex items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-white/25 border-2 border-white/90 backdrop-blur-[2px] shadow-[0_4px_16px_rgba(15,23,42,0.5)] flex items-center justify-center animate-coach-arc-press">
                  <div className="w-4 h-4 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]" />
                </div>
              </div>
            </div>
          ) : curStep.swipe === 'y' || curStep.swipe === 'x' ? (
            <div
              key={`swipe-${curStep.swipe}-${curIdx}`}
              className={`-translate-x-1/2 -translate-y-1/2 relative w-11 h-11 flex items-center justify-center ${curStep.swipe === 'y' ? 'animate-coach-swipe-y' : 'animate-coach-swipe-x'}`}
            >
              <div className="w-9 h-9 rounded-full bg-white/25 border-2 border-white/90 backdrop-blur-[2px] shadow-[0_4px_16px_rgba(15,23,42,0.5)] flex items-center justify-center">
                <div className="w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]" />
              </div>
            </div>
          ) : (
            <div
              key={`${curIdx}-${secondaryReady ? 1 : 0}`}
              style={curStep.drag && secondary ? { '--dx': `${secondary.cx - primary.cx}px`, '--dy': `${secondary.cy - primary.cy}px` } : undefined}
              className={`-translate-x-1/2 -translate-y-1/2 relative w-11 h-11 flex items-center justify-center ${curStep.drag && secondary ? 'animate-coach-drag' : ''}`}
            >
              {!(curStep.drag && secondary) && (
                <span className="absolute inset-0 rounded-full border-2 border-white/75 animate-ping opacity-75" />
              )}
              <div className={`w-10 h-10 rounded-full bg-white/25 border-2 border-white/90 backdrop-blur-[2px] shadow-[0_4px_16px_rgba(15,23,42,0.5)] flex items-center justify-center ${curStep.drag && secondary ? '' : 'animate-coach-tap'}`}>
                <div className="w-4 h-4 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.95)]" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 精煉極簡氣泡 */}
      {layout && (
        <div
          onClick={(e) => e.stopPropagation()}
          data-coach-card="" ref={card}
          className="pointer-events-auto cursor-default absolute z-10"
          style={bubbleStyle}
        >
          {showCaret && (
            <div
              className={`absolute z-10 w-3 h-3 rotate-45 bg-[#fffdf7] border-amber-400/90 ${
                showBelow ? '-top-[6px] border-l-2 border-t-2' : '-bottom-[6px] border-r-2 border-b-2'
              }`}
              style={{ left: `${caretX}px` }}
            />
          )}
          <div style={{maxHeight:rootH - 16}} className="overflow-y-auto overscroll-contain mx-auto bg-[#fffdf7]/95 backdrop-blur-md border-2 border-amber-400/90 rounded-2xl px-3.5 py-2 shadow-[0_14px_34px_rgba(15,23,42,0.55),0_0_18px_rgba(251,191,36,0.22)] flex flex-col gap-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-mono font-black text-amber-800 bg-amber-100 border border-amber-300/80 px-1.5 py-0.5 rounded-md shrink-0">
                {curIdx + 1}/{steps.length}
              </span>
              <span className="text-[13px] font-bold text-slate-800 leading-snug"><SqrtText text={curStep.desc || curStep.text} /></span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => onDismiss && onDismiss(true)}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 transition-colors"
              >
                跳過
              </button>
              <button
                onClick={() => isLast ? (onDismiss && onDismiss(false)) : setStepIdx(i => i + 1)}
                className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 border border-amber-600/30 text-amber-950 text-[11px] font-black shadow-sm active:scale-95 transition-all"
              >
                {isLast ? '開始 ✓' : '下一步 ▶'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export { CoachOverlay };
