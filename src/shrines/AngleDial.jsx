import React, { useEffect, useRef, useState } from 'react';
import { FracText, SqrtText } from '../components/MathText.jsx';
import { SvgSqrtLabel } from '../components/SvgSqrtLabel.jsx';
import { audio } from '../core/AudioEngine.js';

const AngleDial = ({ open, onClose }) => {
  const [dialModalTab, setDialModalTab] = useState(1);

  const [dialAngle, setDialAngle] = useState(60);
  const dialExactAngleRef = useRef(60);
  const dialLastAtanRef = useRef(0);
  const dialLastTickAngleRef = useRef(60);
  const [isDialDragging, setIsDialDragging] = useState(false);
  const isDialDraggingRef = useRef(false);

  useEffect(() => { isDialDraggingRef.current = isDialDragging; }, [isDialDragging]);
  useEffect(() => {
    const preventDialTouchScroll = (e) => { if (isDialDraggingRef.current) e.preventDefault(); };
    document.addEventListener('touchmove', preventDialTouchScroll, { passive: false });
    return () => document.removeEventListener('touchmove', preventDialTouchScroll);
  }, []);

  const handleDialPointerDown = (e) => {
    setIsDialDragging(true);
    e.target.setPointerCapture(e.pointerId);
    const ctm = e.currentTarget.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const svgX = inv.a * e.clientX + inv.c * e.clientY + inv.e;
    const svgY = inv.b * e.clientX + inv.d * e.clientY + inv.f;
    dialLastAtanRef.current = Math.atan2(270 - svgY, svgX - 270) * (180 / Math.PI);
    dialExactAngleRef.current = dialAngle;
  };
  const handleDialPointerMove = (e) => {
    if (!isDialDragging) return;
    const ctm = e.currentTarget.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const svgX = inv.a * e.clientX + inv.c * e.clientY + inv.e;
    const svgY = inv.b * e.clientX + inv.d * e.clientY + inv.f;
    const currentAtan = Math.atan2(270 - svgY, svgX - 270) * (180 / Math.PI);
    let diff = currentAtan - dialLastAtanRef.current;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    dialExactAngleRef.current += diff;
    dialLastAtanRef.current = currentAtan;
    const snapped = Math.round(dialExactAngleRef.current / 5) * 5;
    if (snapped !== dialLastTickAngleRef.current) { audio.sfxTick(); dialLastTickAngleRef.current = snapped; }
    setDialAngle(snapped);
  };
  const handleDialPointerUp = (e) => {
    setIsDialDragging(false);
    if (e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
  };

  if (!open) return null;
  let principal = ((dialAngle % 360) + 360) % 360;
  let quadrantText = principal === 0 ? "正向 X 軸" : principal < 90 ? "第 I 象限" : principal === 90 ? "正向 Y 軸" : principal < 180 ? "第 II 象限" : principal === 180 ? "負向 X 軸" : principal < 270 ? "第 III 象限" : principal === 270 ? "負向 Y 軸" : "第 IV 象限";
  const rad = (dialAngle * Math.PI) / 180;
  const ex = 270 + 200 * Math.cos(rad);
  const ey = 270 - 200 * Math.sin(rad);
  const cosVal = Math.cos(rad);
  const sinVal = Math.sin(rad);
  const tanVal = Math.tan(rad);
  const x5 = (5 * cosVal).toFixed(2);
  const y5 = (5 * sinVal).toFixed(2);
  const arcLimit = Math.max(-1080, Math.min(1080, dialAngle));
  const absArc = Math.abs(arcLimit);
  let spiralPath = '';
  let arrowPoints = '';
  if (absArc >= 2) {
    const steps = Math.max(2, Math.ceil(absArc / 6));
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const aDeg = (arcLimit * i) / steps;
      const aRad = (aDeg * Math.PI) / 180;
      const sr = 54 + 14 * (Math.abs(aDeg) / 360);
      const px = 270 + sr * Math.cos(aRad);
      const py = 270 - sr * Math.sin(aRad);
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    spiralPath = pts.join(' ');
    const tipRad = (arcLimit * Math.PI) / 180;
    const tipR = 54 + 14 * (absArc / 360);
    const tipX = 270 + tipR * Math.cos(tipRad);
    const tipY = 270 - tipR * Math.sin(tipRad);
    const tangAng = tipRad + (dialAngle >= 0 ? Math.PI / 2 : -Math.PI / 2);
    const tx = Math.cos(tangAng);
    const ty = -Math.sin(tangAng);
    const nx = Math.cos(tipRad);
    const ny = -Math.sin(tipRad);
    const p1 = `${(tipX + tx * 8).toFixed(1)},${(tipY + ty * 8).toFixed(1)}`;
    const p2 = `${(tipX - tx * 5 + nx * 6).toFixed(1)},${(tipY - ty * 5 + ny * 6).toFixed(1)}`;
    const p3 = `${(tipX - tx * 5 - nx * 6).toFixed(1)},${(tipY - ty * 5 - ny * 6).toFixed(1)}`;
    arrowPoints = `${p1} ${p2} ${p3}`;
  }
  const fullTurns = Math.floor(Math.abs(dialAngle) / 360);
  const remDeg = Math.abs(dialAngle) % 360;
  const turnDesc = dialAngle === 0
    ? '尚未旋轉'
    : `${dialAngle > 0 ? '逆時針' : '順時針'} ${fullTurns} 圈${remDeg > 0 ? ` ${dialAngle > 0 ? '+' : '−'} ${remDeg}°` : ''}`;
  const termLabelX = 270 + 136 * Math.cos(rad) + (-Math.sin(rad)) * 18;
  const termLabelY = 270 - 136 * Math.sin(rad) - Math.cos(rad) * 18;

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 animate-jelly">
      <div className="bg-gradient-to-b from-[#f7edd6] via-[#f1e2c1] to-[#e7d2a4] rounded-3xl border-4 border-amber-800/80 p-4 w-full max-w-sm sm:max-w-md md:max-w-lg h-[660px] md:h-[720px] max-h-[92dvh] shadow-[inset_0_0_32px_rgba(120,53,15,0.18),0_24px_50px_rgba(15,23,42,0.55)] relative flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between border-b-2 border-amber-800/20 pb-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-2xl animate-bounce">🧭</span>
            <div>
              <h3 className="text-base font-black text-amber-950 leading-none">廣義角三角比聖典</h3>
              <span className="text-xs font-bold text-sky-800">第二聖域（Lv.7～Lv.12）圖解核心</span>
            </div>
          </div>
          <button onClick={() => { audio.sfxClick(); onClose(); }} className="w-7 h-7 rounded-full bg-amber-900/15 hover:bg-amber-900/25 text-amber-950 font-black text-sm flex items-center justify-center">✕</button>
        </div>

        <div className="grid grid-cols-3 gap-1 bg-amber-900/10 p-1 rounded-2xl border border-amber-800/25 shrink-0">
          {[
            { id: 1, label: '1.有向角' },
            { id: 2, label: '2.同界角' },
            { id: 3, label: '3.象限判別' },
            { id: 4, label: '4.坐標定義' },
            { id: 5, label: '5.特殊角推導' },
            { id: 6, label: '6.正負/無意義' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { audio.sfxClick(); setDialModalTab(tab.id); }}
              className={`py-1.5 rounded-xl font-black text-xs transition-all ${dialModalTab === tab.id ? 'bg-sky-700 text-white shadow-md' : 'text-amber-950 hover:bg-amber-900/10'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar py-1 text-[13px]">
          <div className={(dialModalTab === 1 || dialModalTab === 4) ? 'h-full flex flex-col' : 'min-h-full flex flex-col justify-center'}>
            {(dialModalTab === 1 || dialModalTab === 4) && (
              <div className="flex-1 min-h-0 flex flex-col gap-2">
                {dialModalTab === 4 && (
                  <div className="grid grid-cols-3 gap-1.5 bg-sky-50 border border-sky-200 rounded-xl p-1.5 text-[13px] font-black shrink-0">
                    <div className="bg-white rounded-lg py-1.5 border border-sky-100 text-pink-600 flex items-center justify-center gap-1">
                      <span>sin θ =</span>
                      <FracText value="y/r" size="md" />
                    </div>
                    <div className="bg-white rounded-lg py-1.5 border border-sky-100 text-emerald-600 flex items-center justify-center gap-1">
                      <span>cos θ =</span>
                      <FracText value="x/r" size="md" />
                    </div>
                    <div className="bg-white rounded-lg py-1.5 border border-sky-100 text-amber-600 flex items-center justify-center gap-1">
                      <span>tan θ =</span>
                      <FracText value="y/x" size="md" />
                    </div>
                  </div>
                )}

                <div className="bg-slate-800 px-3.5 py-2 rounded-xl border border-slate-700 shadow-inner text-white min-h-[76px] flex flex-col justify-center shrink-0">
                  {dialModalTab === 1 ? (
                    <div className="flex justify-between items-center gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-300 font-bold">總旋轉有向角（逆時針＋ / 順時針－）</div>
                        <div className="flex items-baseline gap-2">
                          <span className={`text-2xl font-mono font-black leading-tight ${dialAngle >= 0 ? 'text-amber-400' : 'text-rose-400'}`}>{dialAngle}°</span>
                          <span className="text-xs font-bold text-slate-300 truncate">{turnDesc}</span>
                        </div>
                        <div className="text-xs text-slate-300 font-bold">最小正同界角 <span className="text-white font-mono">{principal || 360}°</span></div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[11px] text-slate-300 block font-bold mb-1">終邊所在位置</span>
                        <span className="text-[13px] font-black text-sky-950 bg-sky-300 px-2.5 py-1 rounded-xl shadow-sm inline-block">{quadrantText}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-center text-xs font-mono">
                        <span className="text-sky-300 font-bold">動徑 r = 5 <span className="font-sans text-[11px] text-slate-300"><SqrtText text="(r = √(x²+y²) &gt; 0)" /></span></span>
                        <span className="text-amber-300 font-black">P({x5}, {y5})</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[13px]">
                        <div className="bg-slate-700/80 py-1 rounded-lg border border-slate-600">
                          <span className="text-pink-300 font-bold">sin</span> = {sinVal.toFixed(2)}
                        </div>
                        <div className="bg-slate-700/80 py-1 rounded-lg border border-slate-600">
                          <span className="text-emerald-300 font-bold">cos</span> = {cosVal.toFixed(2)}
                        </div>
                        <div className="bg-slate-700/80 py-1 rounded-lg border border-slate-600">
                          <span className="text-amber-300 font-bold">tan</span> = {Math.abs(cosVal) < 1e-4 ? '無意義' : tanVal.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="relative w-full flex-1 min-h-[185px] bg-slate-50 rounded-2xl border-2 border-slate-200 overflow-hidden flex items-center justify-center">
                  <svg
                    viewBox="0 0 540 540"
                    className="w-full h-full object-contain cursor-grab active:cursor-grabbing select-none"
                    onPointerDown={handleDialPointerDown}
                    onPointerMove={handleDialPointerMove}
                    onPointerUp={handleDialPointerUp}
                    onPointerCancel={handleDialPointerUp}
                  >
                    <text x="415" y="125" textAnchor="middle" fill="#cbd5e1" fontSize="34" fontWeight="900">I</text>
                    <text x="125" y="125" textAnchor="middle" fill="#cbd5e1" fontSize="34" fontWeight="900">II</text>
                    <text x="125" y="425" textAnchor="middle" fill="#cbd5e1" fontSize="34" fontWeight="900">III</text>
                    <text x="415" y="425" textAnchor="middle" fill="#cbd5e1" fontSize="34" fontWeight="900">IV</text>
                    <line x1={30} y1={270} x2={510} y2={270} stroke="#94a3b8" strokeWidth="2.5" />
                    <line x1={270} y1={30} x2={270} y2={510} stroke="#94a3b8" strokeWidth="2.5" />
                    <text x="505" y="256" textAnchor="end" fill="#64748b" fontSize="16" fontWeight="800">x</text>
                    <text x="284" y="44" fill="#64748b" fontSize="16" fontWeight="800">y</text>
                    <circle cx={270} cy={270} r={200} fill="none" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="6 6" />
                    {spiralPath && (
                      <>
                        <path
                          d={spiralPath}
                          fill="none"
                          stroke={dialAngle >= 0 ? '#f59e0b' : '#f43f5e'}
                          strokeWidth="5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <polygon points={arrowPoints} fill={dialAngle >= 0 ? '#f59e0b' : '#f43f5e'} />
                      </>
                    )}
                    <line x1={270} y1={270} x2={485} y2={270} stroke="#ef4444" strokeWidth="7" strokeLinecap="round" />
                    <text x="435" y="294" textAnchor="middle" fill="#ef4444" fontSize="15" fontWeight="900">始邊</text>
                    {dialModalTab === 4 && (
                      <>
                        <line x1={ex} y1={ey} x2={ex} y2={270} stroke="#3b82f6" strokeWidth="4" strokeDasharray="6 5" />
                        <line x1={270} y1={270} x2={ex} y2={270} stroke="#10b981" strokeWidth="5.5" />
                        {Math.abs(ex - 270) > 25 && (
                          <text x={(270 + ex) / 2} y={ey < 270 ? 292 : 256} textAnchor="middle" fill="#059669" fontSize="18" fontWeight="900">x</text>
                        )}
                        {Math.abs(ey - 270) > 25 && (
                          <text x={ex >= 270 ? ex + 16 : ex - 16} y={(270 + ey) / 2 + 5} textAnchor="middle" fill="#2563eb" fontSize="18" fontWeight="900">y</text>
                        )}
                        <text x={(270 + ex) / 2 - 12} y={(270 + ey) / 2 - 10} textAnchor="middle" fill="#0284c7" fontSize="18" fontWeight="900">r</text>
                      </>
                    )}
                    <line x1={270} y1={270} x2={ex} y2={ey} stroke="#0284c7" strokeWidth="8" strokeLinecap="round" />
                    {dialModalTab === 1 && (
                      <text x={termLabelX} y={termLabelY} textAnchor="middle" dominantBaseline="middle" fill="#0369a1" fontSize="15" fontWeight="900">終邊</text>
                    )}
                    <circle cx={ex} cy={ey} r={18} fill="#0284c7" stroke="#ffffff" strokeWidth="4" />
                    <circle cx={270} cy={270} r={540} fill="transparent" style={{ touchAction: 'none' }} />
                  </svg>
                </div>

                {dialModalTab === 1 && (
                  <div className="bg-sky-50 border border-sky-200 rounded-xl px-3 py-2 text-[13px] text-sky-950 font-bold space-y-1 shrink-0">
                    <div>• 始邊固定於正向 x 軸，拖曳圓盤可觀察「<span className="text-sky-700 font-black">終邊</span>」旋轉位置。</div>
                    <div>• <span className="text-amber-600 font-black">逆時針為正角（＋）</span>、<span className="text-rose-600 font-black">順時針為負角（－）</span>，可繞行多圈。</div>
                  </div>
                )}
              </div>
            )}

            {dialModalTab === 2 && (
              <div className="space-y-3">
                <div className="bg-slate-50 border-2 border-sky-200 rounded-2xl p-3 flex justify-center">
                  <svg viewBox="0 0 280 165" className="w-full max-w-[280px] h-[165px]">
                    <line x1="25" y1="92" x2="255" y2="92" stroke="#94a3b8" strokeWidth="2" />
                    <line x1="140" y1="14" x2="140" y2="156" stroke="#94a3b8" strokeWidth="2" />
                    <circle cx="140" cy="92" r="58" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4 4" />
                    <path d="M 164 92 A 24 24 0 0 0 157 75" fill="none" stroke="#f59e0b" strokeWidth="3" />
                    <path d="M 176 92 A 36 36 0 1 1 165 67" fill="none" stroke="#f43f5e" strokeWidth="2.5" strokeDasharray="4 3" />
                    <line x1="140" y1="92" x2="198" y2="92" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
                    <line x1="140" y1="92" x2="181" y2="51" stroke="#0284c7" strokeWidth="4.5" strokeLinecap="round" />
                    <circle cx="181" cy="51" r="4.5" fill="#0284c7" />
                    <text x="214" y="45" fill="#0369a1" fontSize="12" fontWeight="900">終邊重合</text>
                    <text x="214" y="61" fill="#b45309" fontSize="11" fontWeight="800">45° / 405°</text>
                    <text x="214" y="76" fill="#e11d48" fontSize="11" fontWeight="800">-315°</text>
                  </svg>
                </div>
                <div className="bg-sky-50 border border-sky-200 p-3.5 rounded-2xl text-[13px] text-sky-950 font-bold space-y-2 leading-relaxed">
                  <div>• 終邊重合即為同界角：<span className="font-mono font-black text-indigo-700">θ₁ − θ₂ = 360°k（k ∈ ℤ）</span></div>
                  <div>• <span className="text-amber-700 font-black">最小正同界角</span>滿足 <span className="font-mono">0° &lt; α ≤ 360°</span>。正 x 軸上的最小正同界角是 360°，最小非負同界角是 0°。</div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center text-xs font-mono font-black">
                  <div className="bg-white border-2 border-rose-200 rounded-xl p-2.5 text-rose-700">
                    <div className="font-sans text-[11px] text-slate-500 mb-0.5">負角化簡（+360°k）</div>
                    −400° + 720° = <span className="text-sky-700">320°</span>
                  </div>
                  <div className="bg-white border-2 border-amber-200 rounded-xl p-2.5 text-amber-700">
                    <div className="font-sans text-[11px] text-slate-500 mb-0.5">大角化簡（−360°k）</div>
                    765° − 720° = <span className="text-sky-700">45°</span>
                  </div>
                </div>
              </div>
            )}

            {dialModalTab === 3 && (
              <div className="space-y-3">
                <div className="bg-slate-50 border-2 border-sky-200 rounded-2xl p-3 flex justify-center">
                  <svg viewBox="0 0 280 175" className="w-full max-w-[280px] h-[175px]">
                    <rect x="140" y="20" width="108" height="68" rx="8" fill="#ecfdf5" />
                    <rect x="32" y="20" width="108" height="68" rx="8" fill="#eff6ff" />
                    <rect x="32" y="88" width="108" height="68" rx="8" fill="#fefce8" />
                    <rect x="140" y="88" width="108" height="68" rx="8" fill="#fdf2f8" />
                    <line x1="25" y1="88" x2="255" y2="88" stroke="#475569" strokeWidth="2.5" />
                    <line x1="140" y1="14" x2="140" y2="162" stroke="#475569" strokeWidth="2.5" />
                    <text x="260" y="92" fill="#0f172a" fontSize="10" fontWeight="900">0°</text>
                    <text x="140" y="11" textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="900">90°</text>
                    <text x="20" y="92" textAnchor="end" fill="#0f172a" fontSize="10" fontWeight="900">180°</text>
                    <text x="140" y="172" textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="900">270°</text>
                    <text x="194" y="48" textAnchor="middle" fill="#047857" fontSize="13" fontWeight="900">第 I 象限</text>
                    <text x="194" y="66" textAnchor="middle" fill="#065f46" fontSize="11" fontWeight="800">0° &lt; α &lt; 90°</text>
                    <text x="86" y="48" textAnchor="middle" fill="#1d4ed8" fontSize="13" fontWeight="900">第 II 象限</text>
                    <text x="86" y="66" textAnchor="middle" fill="#1e40af" fontSize="11" fontWeight="800">90° &lt; α &lt; 180°</text>
                    <text x="86" y="116" textAnchor="middle" fill="#b45309" fontSize="13" fontWeight="900">第 III 象限</text>
                    <text x="86" y="134" textAnchor="middle" fill="#92400e" fontSize="11" fontWeight="800">180° &lt; α &lt; 270°</text>
                    <text x="194" y="116" textAnchor="middle" fill="#be185d" fontSize="13" fontWeight="900">第 IV 象限</text>
                    <text x="194" y="134" textAnchor="middle" fill="#9d174d" fontSize="11" fontWeight="800">270° &lt; α &lt; 360°</text>
                    <circle cx="140" cy="88" r="4" fill="#0f172a" />
                  </svg>
                </div>
                <div className="bg-sky-50 border border-sky-200 p-3.5 rounded-2xl text-[13px] text-sky-950 font-bold space-y-2 leading-relaxed">
                  <div>• 負角或大角先化簡為最小非負同界角（<span className="font-mono font-black text-sky-700">0° ≤ α &lt; 360°</span>），再依終邊位置判別。</div>
                  <div>• 終邊落在 <span className="font-mono font-black">0°、90°、180°、270°</span> 坐標軸上稱為「<span className="text-rose-600 font-black">象限角</span>」，<span className="text-rose-600 underline">不屬於任何象限</span>。</div>
                </div>
              </div>
            )}

            {dialModalTab === 5 && (
              <div className="space-y-2.5">
                <div className="bg-slate-50 border-2 border-sky-200 rounded-2xl p-2.5 space-y-2">
                  <div className="flex items-center justify-around gap-2">
                    <svg viewBox="0 0 175 115" className="w-[46%] max-w-[156px] h-[96px] shrink-0">
                      <line x1="15" y1="86" x2="160" y2="86" stroke="#94a3b8" strokeWidth="2" />
                      <line x1="125" y1="12" x2="125" y2="106" stroke="#94a3b8" strokeWidth="2" />
                      <polygon points="125,86 45,86 45,40" fill="#e0f2fe" />
                      <polyline points="55,86 55,76 45,76" fill="none" stroke="#64748b" strokeWidth="1.8" />
                      <line x1="125" y1="86" x2="45" y2="40" stroke="#0284c7" strokeWidth="4" strokeLinecap="round" />
                      <line x1="45" y1="86" x2="45" y2="40" stroke="#3b82f6" strokeWidth="3" strokeDasharray="4 3" />
                      <line x1="125" y1="86" x2="45" y2="86" stroke="#10b981" strokeWidth="4" strokeLinecap="round" />
                      <text x="100" y="79" fill="#b45309" fontSize="11" fontWeight="900">30°</text>
                      <text x="81" y="54" fill="#0284c7" fontSize="12" fontWeight="900">r=2</text>
                      <text x="16" y="66" fill="#2563eb" fontSize="12" fontWeight="900">y=1</text>
                      <SvgSqrtLabel x={85} y={105} fill="#047857" stroke="none" fontSize={13} anchor="middle" text="x = -√3" />
                    </svg>
                    <div className="text-xs font-bold text-slate-700 space-y-1.5">
                      <div className="font-black text-[13px] text-sky-900">例：150° 三角比</div>
                      <div>① 參考角為 <span className="text-amber-600 font-black">30°</span></div>
                      <div>② 第 II 象限<span className="block font-mono whitespace-nowrap mt-1">(<SqrtText text="-√3" />, 1, 2)</span></div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-xs font-black">
                    <div className="bg-white border border-sky-200 rounded-xl py-1 flex items-center justify-center gap-1 text-pink-700">
                      <span>sin=</span><FracText value="1/2" size="md" />
                    </div>
                    <div className="bg-white border border-sky-200 rounded-xl py-1 flex items-center justify-center gap-1 text-emerald-700">
                      <span>cos=</span><FracText value="-√3/2" size="md" />
                    </div>
                    <div className="bg-white border border-sky-200 rounded-xl py-1 flex items-center justify-center gap-1 text-amber-700">
                      <span>tan=</span><FracText value="-√3/3" size="md" />
                    </div>
                  </div>
                </div>
                <div className="bg-white border-2 border-slate-200 rounded-2xl p-2.5 space-y-1">
                  <div className="text-xs font-black text-slate-800 mb-1 flex justify-between">
                    <span>🎯 軸上象限角速查</span>
                    <span className="text-slate-500 font-mono">r = 1 單位圓</span>
                  </div>
                  {[
                    { deg: '0°', pt: '(1, 0)', s: '0', c: '1', t: '0' },
                    { deg: '90°', pt: '(0, 1)', s: '1', c: '0', t: '無意義' },
                    { deg: '180°', pt: '(-1, 0)', s: '0', c: '-1', t: '0' },
                    { deg: '270°', pt: '(0, -1)', s: '-1', c: '0', t: '無意義' }
                  ].map(row => (
                    <div key={row.deg} className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-mono">
                      <span className="font-black text-sky-700 w-9">{row.deg}</span>
                      <span className="text-slate-500 w-16">{row.pt}</span>
                      <span className="text-pink-600 font-bold">sin:{row.s}</span>
                      <span className="text-emerald-600 font-bold">cos:{row.c}</span>
                      <span className={`font-black ${row.t === '無意義' ? 'text-rose-500 font-sans text-[11px]' : 'text-amber-600'}`}>tan:{row.t}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {dialModalTab === 6 && (
              <div className="space-y-3">
                <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3">
                  <div className="text-[13px] font-black text-sky-900 mb-2 flex items-center justify-between">
                    <span>🧭 ASTC 四象限正負</span>
                    <span className="text-[11px] font-bold text-sky-700">因 r &gt; 0，正負看 (x, y)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white border border-sky-200 rounded-xl p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-indigo-900">第 II (-x, +y)</span>
                        <span className="w-5 h-5 rounded-full bg-pink-500 text-white font-black text-[11px] flex items-center justify-center">S</span>
                      </div>
                      <div className="text-pink-600 font-black">sin (+) ｜ 其餘 (−)</div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-emerald-900">第 I (+x, +y)</span>
                        <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-black text-[11px] flex items-center justify-center">A</span>
                      </div>
                      <div className="text-emerald-700 font-black">All 全正 (+)</div>
                    </div>
                    <div className="bg-white border border-sky-200 rounded-xl p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-indigo-900">第 III (-x, -y)</span>
                        <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-black text-[11px] flex items-center justify-center">T</span>
                      </div>
                      <div className="text-amber-600 font-black">tan (+) ｜ 其餘 (−)</div>
                    </div>
                    <div className="bg-white border border-sky-200 rounded-xl p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-indigo-900">第 IV (+x, -y)</span>
                        <span className="w-5 h-5 rounded-full bg-sky-600 text-white font-black text-[11px] flex items-center justify-center">C</span>
                      </div>
                      <div className="text-sky-700 font-black">cos (+) ｜ 其餘 (−)</div>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-slate-800 space-y-1">
                    <div className="font-black text-sky-800">x 軸（0°, 180°）</div>
                    <div>y = 0 ⇒ <span className="font-mono font-black">sin = 0, tan = 0</span></div>
                  </div>
                  <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 text-rose-950 space-y-1">
                    <div className="font-black text-rose-700">y 軸（90°, 270°）</div>
                    <div>x = 0 ⇒ <span className="font-mono font-black">cos = 0</span>、<span className="text-rose-600 font-black">tan 無意義</span></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <button onClick={() => { audio.sfxClick(); onClose(); }} className="w-full py-2.5 btn-3d-blue text-white font-black text-sm rounded-xl shadow shrink-0">領悟完畢，回聖域挑戰！</button>
      </div>
    </div>
  );
};

export { AngleDial };
