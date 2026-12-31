import React, { useState } from 'react';
import { FracText, SqrtText } from '../components/MathText.jsx';
import { SvgSqrtLabel } from '../components/SvgSqrtLabel.jsx';
import { audio } from '../core/AudioEngine.js';

const AcuteCodex = ({ open, onClose }) => {
  const [shrineTab, setShrineTab] = useState(1);
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 animate-jelly">
      <div className="bg-gradient-to-b from-[#f7edd6] via-[#f1e2c1] to-[#e7d2a4] rounded-3xl border-4 border-amber-800/80 p-4 w-full max-w-sm sm:max-w-md md:max-w-lg h-[660px] md:h-[720px] max-h-[92dvh] shadow-[inset_0_0_32px_rgba(120,53,15,0.18),0_24px_50px_rgba(15,23,42,0.55)] relative flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between border-b-2 border-amber-800/20 pb-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-2xl animate-bounce">📜</span>
            <div>
              <h3 className="text-base font-black text-emerald-950 leading-none">銳角三角比聖典</h3>
              <span className="text-xs font-bold text-emerald-700">第一聖域（Lv.1～Lv.6）圖解核心</span>
            </div>
          </div>
          <button onClick={() => { audio.sfxClick(); onClose(); }} className="w-7 h-7 rounded-full bg-amber-900/15 hover:bg-amber-900/25 text-amber-950 font-black text-sm flex items-center justify-center">✕</button>
        </div>

        <div className="grid grid-cols-3 gap-1 bg-amber-900/10 p-1 rounded-2xl border border-amber-800/25 shrink-0">
          {[
            { id: 1, label: '1.三邊' },
            { id: 2, label: '2.定義' },
            { id: 3, label: '3.畢氏' },
            { id: 4, label: '4.特殊角' },
            { id: 5, label: '5.三大關係' },
            { id: 6, label: '6.知一求二' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { audio.sfxClick(); setShrineTab(tab.id); }}
              className={`py-1.5 rounded-xl font-black text-xs transition-all ${shrineTab === tab.id ? 'bg-amber-700 text-amber-50 shadow-md' : 'text-amber-950 hover:bg-amber-900/10'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar py-2 text-[13px]">
          <div className="min-h-full flex flex-col justify-center">
          {shrineTab === 1 && (
            <div className="space-y-3">
              <div className="bg-slate-50 border-2 border-amber-200 rounded-2xl p-3 flex justify-center">
                <svg viewBox="0 0 280 165" className="w-full max-w-[280px] h-[168px]">
                  <polygon points="40,135 225,135 225,28" fill="#fffbeb" stroke="none" />
                  <polyline points="209,135 209,119 225,119" fill="none" stroke="#64748b" strokeWidth="2.5" />
                  <path d="M 40 135 L 74 135 A 34 34 0 0 0 70 118 Z" fill="rgba(245,158,11,0.22)" stroke="#f59e0b" strokeWidth="2" />
                  <line x1="40" y1="135" x2="225" y2="28" stroke="#2563eb" strokeWidth="6" strokeLinecap="round" />
                  <line x1="225" y1="135" x2="225" y2="28" stroke="#e11d48" strokeWidth="6" strokeLinecap="round" />
                  <line x1="40" y1="135" x2="225" y2="135" stroke="#059669" strokeWidth="6" strokeLinecap="round" />
                  <circle cx="40" cy="135" r="4.5" fill="#f59e0b" />
                  <circle cx="225" cy="135" r="4.5" fill="#475569" />
                  <circle cx="225" cy="28" r="4.5" fill="#475569" />
                  <text x="86" y="126" fill="#b45309" fontSize="16" fontWeight="900" className="font-serif">θ</text>
                  <text x="116" y="70" fill="#1d4ed8" fontSize="13" fontWeight="900" textAnchor="middle">斜邊</text>
                  <text x="252" y="85" fill="#be123c" fontSize="13" fontWeight="900" textAnchor="middle">對邊</text>
                  <text x="132" y="154" fill="#047857" fontSize="13" fontWeight="900" textAnchor="middle">鄰邊</text>
                </svg>
              </div>
              <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-2xl text-sm text-amber-950 font-bold space-y-2 leading-relaxed">
                <div>• <span className="text-blue-600 font-black">斜邊</span>：直角正對面，永遠最長且固定不變。</div>
                <div>• <span className="text-rose-600 font-black">對邊</span>：基準角 <span className="font-serif">θ</span> 目光正對面。</div>
                <div>• <span className="text-emerald-600 font-black">鄰邊</span>：貼著 <span className="font-serif">θ</span> 與直角的股（<span className="text-amber-700">若基準角換至頂角，對邊與鄰邊互換</span>）。</div>
              </div>
            </div>
          )}

          {shrineTab === 2 && (
            <div className="space-y-3">
              <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-3 flex items-center justify-around">
                <svg viewBox="0 0 180 120" className="w-[160px] h-[108px] shrink-0">
                  <polygon points="24,98 148,98 148,22" fill="#f0fdfa" stroke="none" />
                  <polyline points="135,98 135,85 148,85" fill="none" stroke="#94a3b8" strokeWidth="2" />
                  <path d="M 24 98 L 50 98 A 26 26 0 0 0 47 84 Z" fill="rgba(245,158,11,0.22)" stroke="#f59e0b" strokeWidth="1.8" />
                  <line x1="24" y1="98" x2="148" y2="22" stroke="#2563eb" strokeWidth="4.5" strokeLinecap="round" />
                  <line x1="148" y1="98" x2="148" y2="22" stroke="#e11d48" strokeWidth="4.5" strokeLinecap="round" />
                  <line x1="24" y1="98" x2="148" y2="98" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
                  <text x="58" y="91" fill="#b45309" fontSize="13" fontWeight="900" className="font-serif">θ</text>
                  <text x="78" y="50" fill="#1d4ed8" fontSize="11" fontWeight="900">斜</text>
                  <text x="158" y="64" fill="#be123c" fontSize="11" fontWeight="900">對</text>
                  <text x="86" y="113" fill="#047857" fontSize="11" fontWeight="900" textAnchor="middle">鄰</text>
                </svg>
                <div className="text-xs font-bold text-slate-600 space-y-1.5 pr-1">
                  <div className="text-indigo-950 font-black text-[13px]">兩邊比值即定義</div>
                  <div><span className="text-pink-600 font-black">sin</span>、<span className="text-teal-600 font-black">cos</span> 分母皆為<span className="text-blue-600 font-black">斜邊</span></div>
                  <div><span className="text-amber-600 font-black">tan</span> 則是兩股相除</div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-pink-50 border-2 border-pink-200 py-3.5 px-2 rounded-2xl flex flex-col items-center">
                  <div className="text-sm font-serif font-black text-pink-700 mb-1.5">sin θ =</div>
                  <FracText value="對邊/斜邊" size="md" className="text-pink-900 font-black" />
                </div>
                <div className="bg-teal-50 border-2 border-teal-200 py-3.5 px-2 rounded-2xl flex flex-col items-center">
                  <div className="text-sm font-serif font-black text-teal-700 mb-1.5">cos θ =</div>
                  <FracText value="鄰邊/斜邊" size="md" className="text-teal-900 font-black" />
                </div>
                <div className="bg-amber-50 border-2 border-amber-200 py-3.5 px-2 rounded-2xl flex flex-col items-center">
                  <div className="text-sm font-serif font-black text-amber-700 mb-1.5">tan θ =</div>
                  <FracText value="對邊/鄰邊" size="md" className="text-amber-900 font-black" />
                </div>
              </div>
            </div>
          )}

          {shrineTab === 3 && (
            <div className="space-y-3">
              <div className="bg-indigo-50 border-2 border-indigo-200 rounded-2xl p-3.5 flex items-center justify-around">
                <svg viewBox="0 0 130 95" className="w-[125px] h-[92px] shrink-0">
                  <polygon points="18,78 106,78 106,18" fill="#eef2ff" stroke="#4f46e5" strokeWidth="3.5" strokeLinejoin="round" />
                  <polyline points="95,78 95,67 106,67" fill="none" stroke="#6366f1" strokeWidth="2" />
                  <text x="56" y="42" fill="#312e81" fontSize="13" fontWeight="900" className="font-serif">c</text>
                  <text x="114" y="52" fill="#4338ca" fontSize="13" fontWeight="900" className="font-serif">a</text>
                  <text x="62" y="92" fill="#4338ca" fontSize="13" fontWeight="900" className="font-serif">b</text>
                </svg>
                <div className="space-y-1.5 text-center">
                  <div className="text-lg font-serif font-black text-indigo-700">a² + b² = c²</div>
                  <div className="text-xs font-bold text-indigo-950"><SqrtText text="求斜邊：c = √(a² + b²)" /></div>
                  <div className="text-xs font-bold text-indigo-950"><SqrtText text="求股長：a = √(c² − b²)" /></div>
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-2xl space-y-2">
                <div className="text-xs font-black text-slate-600 text-center">必背 4 組畢氏整數對（可同乘倍數）</div>
                <div className="grid grid-cols-2 gap-1.5 font-mono font-black text-sm text-center">
                  <div className="bg-white border border-indigo-200 text-indigo-700 py-1.5 rounded-xl">3 - 4 - 5</div>
                  <div className="bg-white border border-indigo-200 text-indigo-700 py-1.5 rounded-xl">5 - 12 - 13</div>
                  <div className="bg-white border border-indigo-200 text-indigo-700 py-1.5 rounded-xl">8 - 15 - 17</div>
                  <div className="bg-white border border-indigo-200 text-indigo-700 py-1.5 rounded-xl">7 - 24 - 25</div>
                </div>
              </div>
            </div>
          )}

          {shrineTab === 4 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-amber-50 border border-amber-200 rounded-2xl py-2.5 px-2 flex flex-col items-center">
                  <svg viewBox="0 0 120 90" className="w-[105px] h-[76px]">
                    <polygon points="22,74 96,74 96,14" fill="#fef3c7" stroke="#d97706" strokeWidth="3" strokeLinejoin="round" />
                    <polyline points="86,74 86,64 96,64" fill="none" stroke="#b45309" strokeWidth="1.8" />
                    <text x="41" y="69" fill="#92400e" fontSize="9" fontWeight="900">45°</text>
                    <text x="84" y="34" fill="#92400e" fontSize="9" fontWeight="900">45°</text>
                    <text x="59" y="86" fill="#b45309" fontSize="11" fontWeight="900" textAnchor="middle">1</text>
                    <text x="105" y="47" fill="#b45309" fontSize="11" fontWeight="900">1</text>
                    <SvgSqrtLabel x={43} y={36} fill="#b45309" stroke="none" fontSize={12} text="√2" />
                  </svg>
                  <div className="text-xs font-mono font-black text-amber-900"><SqrtText text="1 : 1 : √2" /></div>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-2xl py-2.5 px-2 flex flex-col items-center">
                  <svg viewBox="0 0 120 90" className="w-[105px] h-[76px]">
                    <polygon points="12,74 102,74 102,22" fill="#fef3c7" stroke="#d97706" strokeWidth="3" strokeLinejoin="round" />
                    <polyline points="92,74 92,64 102,64" fill="none" stroke="#b45309" strokeWidth="1.8" />
                    <text x="30" y="69" fill="#92400e" fontSize="9" fontWeight="900">30°</text>
                    <text x="89" y="40" fill="#92400e" fontSize="9" fontWeight="900">60°</text>
                    <SvgSqrtLabel x={57} y={88} fill="#b45309" stroke="none" fontSize={12} anchor="middle" text="√3" />
                    <text x="110" y="51" fill="#b45309" fontSize="11" fontWeight="900">1</text>
                    <text x="49" y="42" fill="#d97706" fontSize="11" fontWeight="900">2</text>
                  </svg>
                  <div className="text-xs font-mono font-black text-amber-900"><SqrtText text="1 : √3 : 2" /></div>
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2">
                <div className="grid grid-cols-4 text-center text-xs font-black text-slate-500 pb-1 border-b border-slate-200">
                  <div>θ</div><div>30°</div><div>45°</div><div>60°</div>
                </div>
                {[
                  { fn: 'sin', vals: ['1/2', '√2/2', '√3/2'], cls: 'text-pink-700' },
                  { fn: 'cos', vals: ['√3/2', '√2/2', '1/2'], cls: 'text-teal-700' },
                  { fn: 'tan', vals: ['√3/3', '1', '√3'], cls: 'text-amber-700' }
                ].map(row => (
                  <div key={row.fn} className="grid grid-cols-4 items-center text-center py-1.5 border-b last:border-b-0 border-slate-100">
                    <div className={`font-serif font-black text-sm ${row.cls}`}>{row.fn}</div>
                    {row.vals.map((v, i) => (
                      <div key={i} className="font-black text-slate-800"><FracText value={v} size="md" /></div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {shrineTab === 5 && (
            <div className="space-y-3">
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-sky-800">① 餘角關係</span>
                  <span className="text-[11px] font-bold text-sky-600">兩角和 90° 即互換</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-center font-serif font-black text-[13px] text-sky-950 bg-white/80 rounded-xl py-1.5 border border-sky-100">
                  <div>sin(90°−θ) = cos θ</div>
                  <div>cos(90°−θ) = sin θ</div>
                </div>
              </div>
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-800">② 平方關係</span>
                  <span className="text-[11px] font-bold text-indigo-600">由畢氏 a²+b²=c² 推得</span>
                </div>
                <div className="text-center font-serif font-black text-base text-indigo-950 bg-white/80 rounded-xl py-1 border border-indigo-100">
                  sin²θ + cos²θ = 1
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-center font-serif font-bold text-xs text-indigo-800">
                  <div>sin²θ = 1 − cos²θ</div>
                  <div>cos²θ = 1 − sin²θ</div>
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-800">③ 商數關係</span>
                  <span className="text-[11px] font-bold text-amber-700">移項：sin θ = tan θ cos θ</span>
                </div>
                <div className="flex items-center justify-center gap-1.5 font-serif font-black text-[13px] text-amber-950 bg-white/80 rounded-xl py-1 border border-amber-100">
                  <span>tan θ =</span>
                  <FracText value="sin θ/cos θ" size="md" />
                </div>
              </div>
            </div>
          )}

          {shrineTab === 6 && (
            <div className="space-y-3">
              <div className="bg-teal-50 border-2 border-teal-200 rounded-2xl p-3 flex items-center justify-around">
                <svg viewBox="0 0 150 105" className="w-[144px] h-[104px] shrink-0">
                  <polygon points="18,86 122,86 122,18" fill="#f0fdfa" stroke="none" />
                  <polyline points="110,86 110,74 122,74" fill="none" stroke="#94a3b8" strokeWidth="2" />
                  <path d="M 18 86 L 44 86 A 26 26 0 0 0 41 72 Z" fill="rgba(245,158,11,0.22)" stroke="#f59e0b" strokeWidth="1.8" />
                  <line x1="18" y1="86" x2="122" y2="18" stroke="#1d4ed8" strokeWidth="4.5" strokeLinecap="round" />
                  <line x1="122" y1="86" x2="122" y2="18" stroke="#1d4ed8" strokeWidth="4.5" strokeLinecap="round" />
                  <line x1="18" y1="86" x2="122" y2="86" stroke="#10b981" strokeWidth="5" strokeLinecap="round" />
                  <text x="50" y="79" fill="#b45309" fontSize="12" fontWeight="900" className="font-serif">θ</text>
                  <text x="64" y="44" fill="#1e3a8a" fontSize="13" fontWeight="900">5</text>
                  <text x="132" y="56" fill="#1e3a8a" fontSize="13" fontWeight="900">3</text>
                  <text x="70" y="101" fill="#047857" fontSize="13" fontWeight="900" textAnchor="middle">4</text>
                </svg>
                <div className="space-y-1.5 text-xs font-bold text-teal-950">
                  <div className="flex items-center gap-1 font-serif font-black text-[13px] text-teal-800">
                    <span>例：已知 sin θ =</span>
                    <FracText value="3/5" size="md" />
                  </div>
                  <div>① 定兩邊：對=3, 斜=5</div>
                  <div>② 畢氏求鄰：<span className="text-emerald-700 font-black"><SqrtText text="√(5²−3²) = 4" /></span></div>
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <div className="text-xs font-black text-slate-700 text-center">③ 直接從三角形讀出其他比值</div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-white border border-teal-200 rounded-xl py-1.5 flex items-center justify-center gap-1.5 font-serif font-black text-[15px] text-teal-900">
                    <span>cos θ =</span><FracText value="4/5" size="md" />
                  </div>
                  <div className="bg-white border border-teal-200 rounded-xl py-1.5 flex items-center justify-center gap-1.5 font-serif font-black text-[15px] text-teal-900">
                    <span>tan θ =</span><FracText value="3/4" size="md" />
                  </div>
                </div>
                <div className="text-xs font-bold text-slate-600 text-center">第三邊也可能是根式。例如兩股為 1、2，斜邊為 <SqrtText text="√5" />。</div>
              </div>
            </div>
          )}
          </div>
        </div>

        <button onClick={() => { audio.sfxClick(); onClose(); }} className="w-full py-2.5 btn-3d-yellow text-amber-950 font-black text-sm rounded-xl shadow shrink-0">領悟完畢，回聖域挑戰！</button>
      </div>
    </div>
  );
};

export { AcuteCodex };
