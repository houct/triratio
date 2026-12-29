import { useEffect, useRef } from 'react';

// 只讓開始操作的那根手指提交答案。中斷、轉向、離開及遺失捕捉一律取消。
export function usePointerGesture() {
  const current = useRef(null);
  useEffect(() => () => current.current?.dispose(), []);

  return (event, { move, commit, cancel }) => {
    if (event.isPrimary === false || current.current || event.button !== 0) return false;
    const { currentTarget: target, pointerId: id } = event;
    const onMove = e => { if (e.pointerId === id) move(e); };
    const onEnd = e => {
      if (e.pointerId !== id) return;
      dispose();
      if (e.type === 'pointerup') commit(e);
      else cancel();
    };
    const abort = () => { dispose(); cancel(); };
    function dispose() {
      current.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      window.removeEventListener('blur', abort);
      window.removeEventListener('orientationchange', abort);
      document.removeEventListener('visibilitychange', abort);
      target.removeEventListener('lostpointercapture', onEnd);
      if (target.hasPointerCapture?.(id)) target.releasePointerCapture(id);
    }
    current.current = { dispose };
    try { target.setPointerCapture(id); } catch { /* 仍可透過視窗接收事件 */ }
    target.addEventListener('lostpointercapture', onEnd);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    window.addEventListener('blur', abort);
    window.addEventListener('orientationchange', abort);
    document.addEventListener('visibilitychange', abort);
    return true;
  };
}

// 幾何探索只改變畫板位置。取消回復原角，鎖定鍵才送出答案。
export function useGeometryDrag() {
  const begin = usePointerGesture();
  const active = useRef(false);
  function start(event, update, restore) {
    const move = e => {
      if (e.cancelable) e.preventDefault();
      update(e.clientX, e.clientY);
    };
    if (!begin(event, {
      move,
      commit(e) { active.current = false; move(e); },
      cancel() { active.current = false; restore(); }
    })) return false;
    active.current = true;
    event.stopPropagation();
    move(event);
    return true;
  }
  return { start, active };
}
