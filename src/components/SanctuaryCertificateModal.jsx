import React, { useState } from 'react';
import { audio } from '../core/AudioEngine.js';

// ==================== 專屬燙金榮譽通關證書（含純前端 Canvas 高解析 PNG 下載與滿貫印章） ====================
const SanctuaryCertificateModal = ({
  open,
  playerName = '星域旅人',
  rank = { icon: '👑', title: '聖域大宗師' },
  totalStars = 0,
  maxStars = 54,
  gameMode = 'adventure',
  completedDate = '',
  onReplayFinale,
  onCredits,
  onClose
}) => {
  const [downloading, setDownloading] = useState(false);
  if (!open) return null;

  const isPerfect = totalStars >= maxStars;
  const dateStr = completedDate || new Date().toISOString().slice(0, 10);

  const handleDownloadPng = () => {
    setDownloading(true);
    audio.sfxClick();
    try {
      const W = 1200, H = 840;
      const cvs = document.createElement('canvas');
      cvs.width = W; cvs.height = H;
      const ctx = cvs.getContext('2d');

      // 深空午夜星海漸層背景
      const bg = ctx.createRadialGradient(W / 2, H * 0.36, 40, W / 2, H / 2, W * 0.72);
      bg.addColorStop(0, '#172554');
      bg.addColorStop(0.52, '#0f172a');
      bg.addColorStop(1, '#040712');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 繁星點綴
      for (let i = 0; i < 90; i++) {
        const sx = ((i * 197 + 53) % (W - 80)) + 40;
        const sy = ((i * 131 + 29) % (H - 80)) + 40;
        const sr = (i % 5 === 0) ? 2.1 : 1.1;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(253,224,71,0.55)' : 'rgba(226,232,240,0.45)';
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }

      // 雙層燙金證書外框
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 5;
      ctx.strokeRect(34, 34, W - 68, H - 68);
      ctx.strokeStyle = 'rgba(253,224,71,0.48)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(48, 48, W - 96, H - 96);

      // 頂部 6 色滿格六角星盤徽章
      const cx = W / 2, cy = 148, r = 56;
      const colors = ['#34d399', '#fcd34d', '#38bdf8', '#818cf8', '#c084fc', '#fde047'];
      for (let i = 0; i < 6; i++) {
        const a1 = -Math.PI / 2 + i * (Math.PI / 3);
        const a2 = a1 + Math.PI / 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
        ctx.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
        ctx.closePath();
        ctx.fillStyle = colors[i];
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#fffbeb'; ctx.fill();

      // 標題與英文副標
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fcd34d';
      ctx.font = 'bold 18px "Segoe UI", sans-serif';
      ctx.fillText('SANCTUARY OF TRIGONOMETRY  ·  MASTER CERTIFICATE', W / 2, 244);

      ctx.fillStyle = '#fffdf5';
      ctx.font = 'bold 46px "Noto Serif TC", Georgia, serif';
      ctx.fillText('《尋弦紀・三角比聖域》榮譽通關證書', W / 2, 304);

      // 金色分隔線
      const lg = ctx.createLinearGradient(280, 0, W - 280, 0);
      lg.addColorStop(0, 'rgba(253,224,71,0)');
      lg.addColorStop(0.5, 'rgba(253,224,71,0.95)');
      lg.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(280, 328, W - 560, 2);

      // 授予冒險者姓名
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 22px "Noto Sans TC", sans-serif';
      ctx.fillText('茲 證 明 冒 險 者', W / 2, 384);

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 54px "Noto Serif TC", Georgia, serif';
      ctx.fillText(playerName, W / 2, 456);

      // 詩意銘文
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '500 23px "Noto Serif TC", Georgia, serif';
      ctx.fillText('自微光之角 α 啟程，歷經銳角比例、周天旋轉與星海丈量，', W / 2, 524);
      ctx.fillText('集齊六片失落星盤，喚醒聖域之橋，抵達雲端聖堡 Ω，特頒此證。', W / 2, 562);

      // 三欄成就數據框
      const cards = [

        { label: '榮譽段位', val: `${rank.icon} ${rank.title}` },
        { label: gameMode === 'free' ? '休閒星數' : '冒險星數', val: `${totalStars} / ${maxStars} ★` },
        { label: '失落星盤', val: '6 / 6 圓滿' }
      ];
      cards.forEach((c, idx) => {
        const bx = 175 + idx * 295;
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.strokeStyle = 'rgba(253,224,71,0.35)';
        ctx.lineWidth = 1.5;
        ctx.fillRect(bx, 610, 260, 96);
        ctx.strokeRect(bx, 610, 260, 96);
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
        ctx.fillText(c.label, bx + 130, 642);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 28px "Noto Sans TC", sans-serif';
        ctx.fillText(c.val, bx + 130, 684);
      });

      // 滿星大滿貫燙金圓印章
      if (isPerfect) {
        ctx.save();
        ctx.translate(W - 150, 440);
        ctx.rotate(-0.18);
        ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(253,224,71,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 17px "Noto Sans TC", sans-serif';
        ctx.fillText('★ 全滿貫 ★', 0, -6);
        ctx.font = 'bold 20px "Noto Serif TC", serif';
        ctx.fillText('54★ 圓滿', 0, 22);
        ctx.restore();
      }

      // 底部頒發日期與落款
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 18px monospace';
      ctx.fillText(`ISSUED ON ${dateStr}   ·   雲端聖堡 Ω 見證`, W / 2, 766);

      const link = document.createElement('a');
      link.download = `尋弦紀・三角比聖域_通關證書_${playerName}.png`;
      link.href = cvs.toDataURL('image/png');
      link.click();
      audio.sfxBonus();
    } catch (err) {}
    setTimeout(() => setDownloading(false), 350);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[440px] rounded-3xl bg-gradient-to-b from-[#131e3d] via-[#0c1428] to-[#060a16] border-2 border-amber-400/75 shadow-[0_0_50px_rgba(251,191,36,0.28)] p-4 sm:p-5 text-center max-h-full overflow-y-auto overscroll-contain"
      >
        {/* 內層細金框 */}
        <div className="pointer-events-none absolute inset-2.5 rounded-2xl border border-amber-300/30" />

        {/* 滿星大滿貫印章 */}
        {isPerfect && (
          <div className="pointer-events-none absolute top-11 right-4 rotate-[-14deg] w-16 h-16 rounded-full border-2 border-amber-300 bg-amber-500/15 flex flex-col items-center justify-center shadow-[0_0_16px_rgba(251,191,36,0.4)]">
            <span className="text-[9px] font-black text-amber-200 tracking-wider">★ 全滿貫 ★</span>
            <span className="text-[11px] font-serif font-black text-amber-100">{maxStars}★ 圓滿</span>
          </div>
        )}

        {/* 頂部 6 色滿格星盤 SVG 徽章 */}
        <div className="relative flex justify-center mt-1 mb-2">
          <svg viewBox="-64 -64 128 128" className="w-16 h-16 drop-shadow-[0_0_16px_rgba(253,224,71,0.55)]">
            {['#34d399', '#fcd34d', '#38bdf8', '#818cf8', '#c084fc', '#fde047'].map((col, i) => {
              const a1 = -Math.PI / 2 + i * (Math.PI / 3);
              const a2 = a1 + Math.PI / 3;
              const r = 46;
              return (
                <polygon
                  key={i}
                  points={`0,0 ${(Math.cos(a1) * r).toFixed(1)},${(Math.sin(a1) * r).toFixed(1)} ${(Math.cos(a2) * r).toFixed(1)},${(Math.sin(a2) * r).toFixed(1)}`}
                  fill={col} stroke="#0f172a" strokeWidth="2.5"
                />
              );
            })}
            <circle r="54" fill="none" stroke="#fde047" strokeWidth="2" strokeDasharray="5 3" />
            <circle r="10" fill="#fffbeb" stroke="#f59e0b" strokeWidth="2" />
          </svg>
        </div>

        <div className="relative">
          <div className="text-[9.5px] font-bold tracking-[0.26em] text-amber-300/90 uppercase">
            SANCTUARY OF TRIGONOMETRY · MASTER CERTIFICATE
          </div>
          <h2 className="font-serif text-lg sm:text-xl font-black text-[#fffdf5] tracking-wider mt-0.5">
            <span className="block text-sm tracking-wide">《尋弦紀・三角比聖域》</span>榮譽通關證書
          </h2>

          <div className="my-2.5 flex items-center justify-center w-44 mx-auto">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-amber-300/80 to-amber-100" />
            <span className="mx-2 w-1.5 h-1.5 rotate-45 bg-amber-200" />
            <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-amber-300/80 to-amber-100" />
          </div>

          <div className="text-[11px] font-bold text-slate-300 tracking-widest">茲證明冒險者</div>
          <div className="font-serif text-2xl sm:text-3xl font-black text-amber-300 tracking-wide my-1 drop-shadow-[0_2px_10px_rgba(251,191,36,0.35)]">
            {playerName}
          </div>
          <p className="font-serif text-xs text-slate-200/90 leading-relaxed max-w-[330px] mx-auto mt-1">
            自微光之角 α 啟程，歷經銳角比例、周天旋轉與星海丈量，集齊六片失落星盤抵達雲端聖堡 Ω，特頒此證。
          </p>

          {/* 三欄成就數據 */}
          <div className="grid grid-cols-3 gap-2 mt-3.5">
            <div className="rounded-xl bg-white/5 border border-amber-300/25 py-2 px-1">
              <div className="text-[9.5px] font-bold text-slate-400">榮譽段位</div>
              <div className="text-xs font-black text-amber-200 mt-0.5 truncate">{rank.icon} {rank.title}</div>
            </div>
            <div className="rounded-xl bg-white/5 border border-amber-300/25 py-2 px-1">
              <div className="text-[9.5px] font-bold text-slate-400">{gameMode === 'free' ? '休閒星數' : '冒險星數'}</div>
              <div className="text-xs font-mono font-black text-amber-200 mt-0.5">{totalStars} / {maxStars} ★</div>
            </div>
            <div className="rounded-xl bg-white/5 border border-amber-300/25 py-2 px-1">
              <div className="text-[9.5px] font-bold text-slate-400">失落星盤</div>
              <div className="text-xs font-mono font-black text-emerald-300 mt-0.5">6 / 6 圓滿</div>
            </div>
          </div>

          <div className="text-[10px] font-mono text-slate-400 mt-2.5 tracking-wider">
            ISSUED ON {dateStr} · 雲端聖堡 Ω 見證
          </div>

          {/* 底部操作按鈕 */}
          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPng}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-amber-950 font-black text-sm shadow-[0_0_18px_rgba(251,191,36,0.45)] hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>💾</span>
              <span>{downloading ? '正在產生高解析證書…' : '下載證書圖片（PNG）'}</span>
            </button>
            {onCredits && (
              <button type="button" className="py-2 rounded-xl text-amber-100 text-xs font-bold bg-amber-200/10" onClick={() => { audio.sfxClick(); onCredits(); }}>
                關於與致謝
              </button>
            )}
            <div className={onReplayFinale ? 'grid grid-cols-2 gap-2' : 'grid'}>
              {onReplayFinale && (
                <button
                  type="button"
                  onClick={() => { audio.sfxClick(); onClose(); onReplayFinale(); }}
                  className="py-2 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-300/35 text-indigo-100 font-black text-xs active:scale-95 transition-all cursor-pointer"
                >
                  🎆 重溫煙火結局
                </button>
              )}
              <button
                type="button"
                onClick={() => { audio.sfxClick(); onClose(); }}
                className="py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-100 font-black text-xs active:scale-95 transition-all cursor-pointer"
              >
                返回聖域地圖
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export { SanctuaryCertificateModal };
