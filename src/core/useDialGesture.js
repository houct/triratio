import { useRef, useState } from 'react';
import { usePointerGesture } from './usePointerGesture.js';

// 多圈廣義角保留累積量，羅盤每圈回到 0°。不把手指跨過 ±180° 當成反轉一整圈。
export function dialAngle(degrees, singleTurn) {
  const snapped = Math.round(degrees / 5) * 5;
  return singleTurn ? (snapped % 360 + 360) % 360 : snapped;
}

export function dialDelta(from, to) {
  const diff = to - from;
  return diff > 180 ? diff - 360 : diff < -180 ? diff + 360 : diff;
}

export function useDialGesture({ angle, setAngle, origin, singleTurn, onTick, onCommit }) {
  const begin = usePointerGesture();
  const [isDragging, setDragging] = useState(false);
  const didDragRef = useRef(false);

  function start(event) {
    const svg = event.currentTarget;
    const bearing = e => {
      const transform = svg.getScreenCTM();
      if (!transform) return null;
      const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(transform.inverse());
      return Math.atan2(origin.y - point.y, point.x - origin.x) * 180 / Math.PI;
    };
    let previous = bearing(event);
    if (previous == null) return;
    let exact = angle;
    let shown = angle;
    const { clientX, clientY } = event;

    function move(e) {
      if (!didDragRef.current && Math.hypot(e.clientX - clientX, e.clientY - clientY) < 4) return;
      const next = bearing(e);
      if (next == null) return;
      didDragRef.current = true;
      exact += dialDelta(previous, next);
      previous = next;
      const value = dialAngle(exact, singleTurn);
      if (value === shown) return;
      shown = value;
      onTick();
      setAngle(value);
    }
    if (begin(event, {
      move,
      commit(e) {
        move(e);
        setDragging(false);
        onCommit?.(shown);
      },
      cancel() {
        didDragRef.current = true;
        setAngle(angle);
        setDragging(false);
      }
    })) {
      didDragRef.current = false;
      setDragging(true);
    }
  }

  return { start, isDragging, didDragRef };
}
