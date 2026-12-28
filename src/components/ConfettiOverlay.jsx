import React, { useEffect, useRef } from 'react';

// ==================== 3D 微縮幾何聖域地圖引擎 ====================
// ==================== 2D 三星慶祝彩帶雨疊層 ====================
const ConfettiOverlay = () => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const parent = canvas.parentElement;
    const w = (canvas.width = parent?.clientWidth || 380);
    const h = (canvas.height = parent?.clientHeight || 640);
    const colors = ['#fde047', '#38bdf8', '#34d399', '#f472b6', '#fb923c', '#a78bfa'];
    const pieces = Array.from({ length: 72 }, () => ({
      x: Math.random() * w,
      y: -Math.random() * h * 0.45 - 10,
      vx: (Math.random() - 0.5) * 2.2,
      vy: 2.2 + Math.random() * 2.8,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.22,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    const start = performance.now();
    let rafId = null;
    const draw = (now) => {
      const elapsed = (now - start) / 1000;
      if (elapsed > 2.6) {
        ctx.clearRect(0, 0, w, h);
        return;
      }
      const alpha = elapsed > 1.9 ? Math.max(0, 1 - (elapsed - 1.9) / 0.7) : 1;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = alpha;
      pieces.forEach(p => {
        p.x += p.vx + Math.sin(elapsed * 4 + p.rot) * 0.5;
        p.y += p.vy;
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => { if (rafId) cancelAnimationFrame(rafId); };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-40" />;
};

export { ConfettiOverlay };
