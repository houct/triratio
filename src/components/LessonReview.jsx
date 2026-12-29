import React, { useState } from 'react';
import { shuffle } from '../utils/shuffle.js';
import { reviewItems } from '../data/review.js';
import { SqrtText } from './MathText.jsx';

function CompareAngles() {
  return (
    <svg role="img" aria-label="同底的兩個三角形，另一夾邊等長，夾角分別是 120° 和 60°" viewBox="0 0 300 100" className="h-[clamp(64px,17dvh,135px)] mx-auto">
      <path d="M44 19H139 M44 19V84H82 M120 19V84" stroke="#64748b" strokeDasharray="3 3" fill="none" />
      <path d="M82 84L44.5 19.05L207 84Z" fill="#fbbf2422" stroke="#b45309" strokeWidth="2" />
      <path d="M82 84L119.5 19.05L207 84Z" fill="#38bdf822" stroke="#0369a1" strokeWidth="2" />
      <text x="27" y="14" fill="#92400e" fontWeight="bold" fontSize="13">120°</text>
      <text x="113" y="14" fill="#0369a1" fontWeight="bold" fontSize="13">60°</text>
    </svg>
  );
}

export function LessonReview({ levelId, practiceSec, elapsedSec, onClose }) {
  const [title, prompt, choices, explanation] = reviewItems[levelId];
  const [options] = useState(() => shuffle(choices));
  const [picked, setPicked] = useState(null);
  const correct = picked === choices[0];
  return (
    <section aria-label="換題練習" className="my-1 flex-1 overflow-y-auto rounded-3xl bg-white border-4 border-indigo-950 px-3 py-2 text-center text-indigo-950">
      <div className="review-content max-w-lg mx-auto flex flex-col min-h-full justify-center gap-2">
        <div className="text-xs font-bold text-indigo-700">第 {levelId} 關 · {title} · 不計分</div>
        <h3 className="text-base sm:text-lg leading-snug font-black">{prompt}</h3>
        {[15,17].includes(levelId) && <CompareAngles />}
        <div className="grid grid-cols-3 gap-1.5">
          {options.map(option => (
            <button type="button" key={option} disabled={correct} aria-pressed={picked === option}
              className={`rounded-xl px-1 min-h-[44px] text-sm font-bold border-b-4 ${picked !== option
                ? 'bg-sky-100 border-sky-300' : correct ? 'bg-emerald-200 border-emerald-500' : 'bg-amber-200 border-amber-500'}`}
              onClick={() => setPicked(option)}><SqrtText text={option} /></button>
          ))}
        </div>
        <p role="status" className="text-sm font-bold">{picked ? (correct ? '答對了！' : '再試一次。') + explanation : '選一個答案，看看理由。'}</p>
        <div className="review-time bg-slate-50 rounded-xl p-2 text-xs text-slate-700">
          <strong>本關作答約 {practiceSec.toFixed(1)} 秒 · 總耗時 {elapsedSec.toFixed(1)} 秒</strong>
          <p>作答估時扣除引導、背景與主要等待時間。效率加分沿用總耗時。</p>
        </div>
        <button type="button" className="btn-3d-blue text-white rounded-xl font-bold py-2" onClick={onClose}>返回結算</button>
      </div>
    </section>
  );
}
