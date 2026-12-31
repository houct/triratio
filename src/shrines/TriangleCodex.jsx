import React, { useState } from 'react';
import { FracText, SqrtText } from '../components/MathText.jsx';
import { SvgSqrtLabel } from '../components/SvgSqrtLabel.jsx';
import { audio } from '../core/AudioEngine.js';

// ==================== 知識聖所 3：解三角形聖典 Modal（對應第三聖域 Lv.13～Lv.18 共 6 頁互動圖解） ====================
const Shrine3TriangleCodexModal = ({ open, onClose }) => {
  const [tab, setTab] = useState(1);
  // Tab 1：知一求一象限切換（1~4）
  const [qQuad, setQQuad] = useState(3);
  // Tab 2：極坐標半徑與角度
  const [polarR, setPolarR] = useState(4);
  const [polarDeg, setPolarDeg] = useState(120);
  // Tab 3：面積公式夾角
  const [areaDeg, setAreaDeg] = useState(60);
  // Tab 4：正弦定理高亮組（'a' | 'b' | 'c'）
  const [sinePair, setSinePair] = useState('a');
  // Tab 5：餘弦定理夾角（60 | 90 | 120）
  const [cosDeg, setCosDeg] = useState(90);

  if (!open) return null;

  // Tab 1 象限資料（以 3-4-5 參考三角形示範）
  const QUAD_INFO = {
    1: { roman: 'I', label: '第一象限', astc: 'All（全正）', sx: 1, sy: 1, sin: '3/5', cos: '4/5', tan: '3/4', hint: 'x > 0, y > 0 → sin, cos, tan 全為正' },
    2: { roman: 'II', label: '第二象限', astc: 'Sin（正）', sx: -1, sy: 1, sin: '3/5', cos: '-4/5', tan: '-3/4', hint: 'x < 0, y > 0 → 只有 sin 為正' },
    3: { roman: 'III', label: '第三象限', astc: 'Tan（正）', sx: -1, sy: -1, sin: '-3/5', cos: '-4/5', tan: '3/4', hint: 'x < 0, y < 0 → 只有 tan 為正' },
    4: { roman: 'IV', label: '第四象限', astc: 'Cos（正）', sx: 1, sy: -1, sin: '-3/5', cos: '4/5', tan: '-3/4', hint: 'x > 0, y < 0 → 只有 cos 為正' }
  };
  const curQ = QUAD_INFO[qQuad];

  // Tab 2 極坐標精確換算（r ∈ {2, 4, 6}, θ 為 30° 倍數）
  const formatPolarCoord = (r, deg, axis) => {
    const d = ((deg % 360) + 360) % 360;
    const half = r / 2;
    const longLeg = half === 1 ? '√3' : half + '√3';
    const tableCos = {
      0: `${r}`, 30: longLeg, 60: `${half}`, 90: '0',
      120: `-${half}`, 150: '-' + longLeg, 180: `-${r}`, 210: '-' + longLeg,
      240: `-${half}`, 270: '0', 300: `${half}`, 330: longLeg
    };
    const tableSin = {
      0: '0', 30: `${half}`, 60: longLeg, 90: `${r}`,
      120: longLeg, 150: `${half}`, 180: '0', 210: `-${half}`,
      240: '-' + longLeg, 270: `-${r}`, 300: '-' + longLeg, 330: `-${half}`
    };
    return axis === 'x' ? tableCos[d] : tableSin[d];
  };
  const polarRad = (polarDeg * Math.PI) / 180;
  const polarRPx = polarR * 10; // r=2→20, 4→40, 6→60
  const polarPx = 140 + polarRPx * Math.cos(polarRad);
  const polarPy = 84 - polarRPx * Math.sin(polarRad);

  // Tab 3 面積公式即時數值（a=6, b=4）
  const areaRad = (areaDeg * Math.PI) / 180;
  const areaAx = 110 + 80 * Math.cos(areaRad);
  const areaAy = 128 - 80 * Math.sin(areaRad);
  const areaExactMap = {
    30: { sinStr: '1/2', areaStr: '6' },
    45: { sinStr: '√2/2', areaStr: '6√2' },
    60: { sinStr: '√3/2', areaStr: '6√3' },
    90: { sinStr: '1', areaStr: '12（最大！）' },
    120: { sinStr: '√3/2', areaStr: '6√3' },
    135: { sinStr: '√2/2', areaStr: '6√2' },
    150: { sinStr: '1/2', areaStr: '6' }
  };
  const areaExact = areaExactMap[areaDeg];
  const areaApproxVal = (12 * Math.sin(areaRad)).toFixed(1);

  // Tab 4 正弦定理精確外接圓頂點（圓心 O=(140,84), R=62）
  const cO = { x: 140, y: 84, R: 62 };
  const ptOnCircle = (deg) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cO.x + cO.R * Math.cos(rad), y: cO.y - cO.R * Math.sin(rad) };
  };
  const sA = ptOnCircle(96);
  const sB = ptOnCircle(214);
  const sC = ptOnCircle(-24);
  const sBopp = ptOnCircle(34); // 與 B 成直徑 2R 的對蹠點

  // Tab 5 餘弦定理即時數值（a=3, b=4）
  const cosRad = (cosDeg * Math.PI) / 180;
  const cosBx = 106 + 78 * Math.cos(cosRad);
  const cosBy = 122 - 78 * Math.sin(cosRad);
  const COS_CASE = {
    60: {
      tag: '銳角（60°）',
      cosVal: '1/2',
      corrTerm: '- 12',
      cSq: 13,
      cText: '√13',
      note: 'cos 60° > 0 → 減去修正項，對邊比斜邊 5 更短！'
    },
    90: {
      tag: '直角（90°）',
      cosVal: '0',
      corrTerm: '- 0',
      cSq: 25,
      cText: '5',
      note: 'cos 90° = 0 → 修正項消失，退化回畢氏定理 c² = a² + b²！'
    },
    120: {
      tag: '鈍角（120°）',
      cosVal: '-1/2',
      corrTerm: '+ 12',
      cSq: 37,
      cText: '√37',
      note: 'cos 120° < 0 → 負負得正變成加項，對邊比斜邊 5 更長！'
    }
  }[cosDeg];

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 animate-jelly">
      <div className="bg-gradient-to-b from-[#f7edd6] via-[#f1e2c1] to-[#e7d2a4] rounded-3xl border-4 border-purple-900/75 p-4 w-full max-w-sm sm:max-w-md md:max-w-lg h-[660px] md:h-[720px] max-h-[92dvh] shadow-[inset_0_0_32px_rgba(88,28,135,0.16),0_24px_50px_rgba(15,23,42,0.55)] relative flex flex-col justify-between gap-2">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-purple-900/20 pb-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-2xl animate-bounce">🔮</span>
            <div>
              <h3 className="text-base font-black text-purple-950 leading-none">解三角形聖典</h3>
              <span className="text-xs font-bold text-purple-800">第三聖域（Lv.13～Lv.18）圖解核心</span>
            </div>
          </div>
          <button
            onClick={() => { audio.sfxClick(); onClose(); }}
            className="w-7 h-7 rounded-full bg-purple-900/15 hover:bg-purple-900/25 text-purple-950 font-black text-sm flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        {/* 3x2 Tab 列 */}
        <div className="grid grid-cols-3 gap-1 bg-purple-900/10 p-1 rounded-2xl border border-purple-800/25 shrink-0">
          {[
            { id: 1, label: '1.知一求一' },
            { id: 2, label: '2.極坐標' },
            { id: 3, label: '3.面積公式' },
            { id: 4, label: '4.正弦定理' },
            { id: 5, label: '5.餘弦定理' },
            { id: 6, label: '6.測量選法' }
          ].map(t => (
            <button
              key={t.id}
              onClick={() => { audio.sfxClick(); setTab(t.id); }}
              className={`py-1.5 rounded-xl font-black text-xs transition-all ${
                tab === t.id
                  ? 'bg-purple-700 text-purple-50 shadow-md'
                  : 'text-purple-950 hover:bg-purple-900/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 中央捲動內容區 */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar py-1.5 text-[13.5px]">
          <div className="min-h-full flex flex-col justify-center">

            {/* ==================== 分頁 1：知一求一（Lv.13） ==================== */}
            {tab === 1 && (
              <div className="space-y-2.5">
                <div className="bg-slate-50 border-2 border-purple-200 rounded-2xl p-2 flex flex-col items-center">
                  <div className="text-xs font-black text-purple-800 mb-1">點選任一象限，觀察 ASTC 與 3-4-5 參考三角形正負號</div>
                  <svg viewBox="0 0 280 164" className="w-full max-w-[280px] h-[160px]">
                    {/* 四象限可點擊區塊 */}
                    {[
                      { q: 1, x: 140, y: 6, w: 132, h: 78, lx: 224, ly: 26, tag: 'I · All (+)' },
                      { q: 2, x: 8, y: 6, w: 132, h: 78, lx: 56, ly: 26, tag: 'II · sin (+)' },
                      { q: 3, x: 8, y: 84, w: 132, h: 74, lx: 56, ly: 146, tag: 'III · tan (+)' },
                      { q: 4, x: 140, y: 84, w: 132, h: 74, lx: 224, ly: 146, tag: 'IV · cos (+)' }
                    ].map(item => (
                      <g
                        key={item.q}
                        onClick={() => { audio.sfxClick(); setQQuad(item.q); }}
                        className="cursor-pointer"
                      >
                        <rect
                          x={item.x} y={item.y} width={item.w} height={item.h} rx="8"
                          fill={qQuad === item.q ? '#f3e8ff' : '#f8fafc'}
                          stroke={qQuad === item.q ? '#9333ea' : '#e2e8f0'}
                          strokeWidth={qQuad === item.q ? 2 : 1}
                        />
                        <text
                          x={item.lx} y={item.ly} textAnchor="middle"
                          fontSize="12" fontWeight="900"
                          fill={qQuad === item.q ? '#7e22ce' : '#64748b'}
                        >
                          {item.tag}
                        </text>
                      </g>
                    ))}
                    {/* 座標軸 */}
                    <line x1="8" y1="84" x2="272" y2="84" stroke="#334155" strokeWidth="1.6" />
                    <line x1="140" y1="6" x2="140" y2="158" stroke="#334155" strokeWidth="1.6" />
                    <text x="266" y="79" fontSize="11.5" fontWeight="900" fill="#475569">x</text>
                    <text x="145" y="16" fontSize="11.5" fontWeight="900" fill="#475569">y</text>

                    {/* 3-4-5 參考直角三角形 */}
                    {(() => {
                      const px = 140 + curQ.sx * 64;
                      const py = 84 - curQ.sy * 48;
                      return (
                        <g>
                          <polygon
                            points={`140,84 ${px},84 ${px},${py}`}
                            fill="rgba(147, 51, 234, 0.16)"
                            stroke="#7e22ce"
                            strokeWidth="2.4"
                            strokeLinejoin="round"
                          />
                          {/* 垂足直角符號 */}
                          <rect
                            x={curQ.sx > 0 ? px - 8 : px}
                            y={curQ.sy > 0 ? 76 : 84}
                            width="8" height="8" fill="none" stroke="#7e22ce" strokeWidth="1.5"
                          />
                          {/* 頂點 */}
                          <circle cx={px} cy={py} r="4" fill="#9333ea" />
                          {/* 三邊標註 */}
                          <text
                            x={140 + curQ.sx * 32}
                            y={curQ.sy > 0 ? 99 : 77}
                            textAnchor="middle" fontSize="12.5" fontWeight="900" fill="#0369a1"
                          >
                            {curQ.sx > 0 ? '+4' : '-4'}
                          </text>
                          <text
                            x={px + curQ.sx * 16}
                            y={84 - curQ.sy * 22}
                            textAnchor="middle" fontSize="12.5" fontWeight="900" fill="#dc2626"
                          >
                            {curQ.sy > 0 ? '+3' : '-3'}
                          </text>
                          <text
                            x={140 + curQ.sx * 24}
                            y={84 - curQ.sy * 31}
                            textAnchor="middle" fontSize="12" fontWeight="900" fill="#6b21a8"
                          >
                            r=5
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                </div>

                {/* 三角比數值即時卡 */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { name: 'sin θ', val: curQ.sin },
                    { name: 'cos θ', val: curQ.cos },
                    { name: 'tan θ', val: curQ.tan }
                  ].map(item => {
                    const isNeg = item.val.startsWith('-');
                    return (
                      <div
                        key={item.name}
                        className={`rounded-xl border-2 p-2 text-center ${
                          isNeg ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        }`}
                      >
                        <div className="text-xs font-black opacity-85">{item.name}</div>
                        <div className="font-black text-base mt-0.5 flex justify-center">
                          <FracText value={item.val} size="md" />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="bg-amber-50/90 border border-amber-300 rounded-xl p-3 text-amber-950 space-y-1">
                  <div className="font-black text-[13px] text-purple-900">📌 {curQ.label}：{curQ.hint}</div>
                  <div className="text-[13px] font-bold leading-relaxed">
                    解題兩步驟：① 先不管正負，用畢氏定理算出三邊絕對值；② 用題目兩個條件的<span className="text-purple-800 font-black">象限交集</span>定正負！
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 分頁 2：極坐標（Lv.14） ==================== */}
            {tab === 2 && (
              <div className="space-y-2.5">
                <div className="bg-slate-50 border-2 border-purple-200 rounded-2xl p-2 flex flex-col items-center">
                  <svg viewBox="0 0 280 166" className="w-full max-w-[280px] h-[160px]">
                    {/* 同心圓 r=2,4,6 */}
                    {[20, 40, 60].map((rad, i) => (
                      <g key={rad}>
                        <circle cx="140" cy="84" r={rad} fill="none" stroke={polarR === (i + 1) * 2 ? '#a855f7' : '#cbd5e1'} strokeWidth={polarR === (i + 1) * 2 ? 1.8 : 1} strokeDasharray={polarR === (i + 1) * 2 ? 'none' : '3,3'} />
                        <text x={140 + rad + 3} y="96" fontSize="11" fontWeight="800" fill="#64748b">{(i + 1) * 2}</text>
                      </g>
                    ))}
                    {/* 座標軸 */}
                    <line x1="20" y1="84" x2="260" y2="84" stroke="#64748b" strokeWidth="1.2" />
                    <line x1="140" y1="10" x2="140" y2="158" stroke="#64748b" strokeWidth="1.2" />
                    <text x="252" y="79" fontSize="11.5" fontWeight="900" fill="#475569">0°</text>
                    <text x="146" y="18" fontSize="11.5" fontWeight="900" fill="#475569">90°</text>
                    <text x="12" y="79" fontSize="11.5" fontWeight="900" fill="#475569">180°</text>
                    <text x="146" y="158" fontSize="11.5" fontWeight="900" fill="#475569">270°</text>

                    {/* 角度弧線 */}
                    {polarDeg > 0 && (() => {
                      const arcR = 14;
                      const ax = 140 + arcR * Math.cos(polarRad);
                      const ay = 84 - arcR * Math.sin(polarRad);
                      const largeArc = polarDeg > 180 ? 1 : 0;
                      return (
                        <path
                          d={`M ${140 + arcR} 84 A ${arcR} ${arcR} 0 ${largeArc} 0 ${ax.toFixed(1)} ${ay.toFixed(1)}`}
                          fill="none" stroke="#f59e0b" strokeWidth="2.2"
                        />
                      );
                    })()}

                    {/* x, y 投影 */}
                    <line x1="140" y1="84" x2={polarPx} y2="84" stroke="#0284c7" strokeWidth="2.5" />
                    <line x1={polarPx} y1="84" x2={polarPx} y2={polarPy} stroke="#e11d48" strokeWidth="2" strokeDasharray="3,2" />
                    {/* 極徑向量 */}
                    <line x1="140" y1="84" x2={polarPx} y2={polarPy} stroke="#7e22ce" strokeWidth="2.8" />
                    <circle cx="140" cy="84" r="3" fill="#334155" />
                    <circle cx={polarPx} cy={polarPy} r="5" fill="#9333ea" stroke="#fff" strokeWidth="1.5" />
                  </svg>

                  {/* 控制列：半徑按鈕 + 角度滑桿 */}
                  <div className="w-full px-1 pt-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-slate-700">半徑 r：</span>
                      <div className="flex gap-1.5">
                        {[2, 4, 6].map(rVal => (
                          <button
                            key={rVal}
                            onClick={() => { audio.sfxClick(); setPolarR(rVal); }}
                            className={`px-3 py-0.5 rounded-lg text-xs font-black border transition-all ${
                              polarR === rVal
                                ? 'bg-purple-700 text-white border-purple-700'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-purple-50'
                            }`}
                          >
                            r = {rVal}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-700 shrink-0">角 θ = {polarDeg}°</span>
                      <input
                        type="range" min="0" max="330" step="30"
                        value={polarDeg}
                        onChange={(e) => setPolarDeg(Number(e.target.value))}
                        className="flex-1 accent-purple-700 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* 換算公式與即時結果 */}
                <div className="bg-white/85 border-2 border-purple-200 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[13px] font-black">
                    <span className="text-purple-900">極坐標 <span className="font-serif">[r, θ]</span></span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-purple-100 text-purple-900 font-serif text-base">[{polarR}, {polarDeg}°]</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <div className="bg-sky-50 border border-sky-200 rounded-lg p-2 text-center">
                      <div className="text-xs font-black text-sky-700">x = r · cos θ</div>
                      <div className="text-base font-black text-sky-900 font-serif mt-0.5 inline-flex items-center justify-center">
                        <SqrtText text={formatPolarCoord(polarR, polarDeg, 'x')} />
                      </div>
                    </div>
                    <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 text-center">
                      <div className="text-xs font-black text-rose-700">y = r · sin θ</div>
                      <div className="text-base font-black text-rose-900 font-serif mt-0.5 inline-flex items-center justify-center">
                        <SqrtText text={formatPolarCoord(polarR, polarDeg, 'y')} />
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-slate-700 flex items-center justify-center flex-wrap gap-1 pt-0.5">
                    <span>反向換算：r =</span>
                    <SqrtText text="√(x² + y²)" />
                    <span>，先看象限定 θ 範圍！</span>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 分頁 3：面積公式（Lv.15） ==================== */}
            {tab === 3 && (
              <div className="space-y-2.5">
                <div className="bg-slate-50 border-2 border-emerald-200 rounded-2xl p-2 flex flex-col items-center">
                  <svg viewBox="0 0 280 156" className="w-full max-w-[280px] h-[152px]">
                    {/* 鈍角底邊延長線 */}
                    {areaDeg > 90 && (
                      <line x1={areaAx} y1="128" x2="110" y2="128" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="4,3" />
                    )}
                    {/* 面積填色 */}
                    <polygon
                      points={`110,128 230,128 ${areaAx.toFixed(1)},${areaAy.toFixed(1)}`}
                      fill="rgba(16, 185, 129, 0.22)"
                      stroke="#059669"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />
                    {/* 夾角弧線 */}
                    {areaDeg === 90 ? (
                      <rect x="110" y="116" width="12" height="12" fill="none" stroke="#f59e0b" strokeWidth="2" />
                    ) : (
                      <path
                        d={`M 134 128 A 24 24 0 0 0 ${(110 + 24 * Math.cos(areaRad)).toFixed(1)} ${(128 - 24 * Math.sin(areaRad)).toFixed(1)}`}
                        fill="rgba(245, 158, 11, 0.2)" stroke="#d97706" strokeWidth="2"
                      />
                    )}
                    {/* 垂線高 h = b·sin C */}
                    <line x1={areaAx} y1={areaAy} x2={areaAx} y2="128" stroke="#e11d48" strokeWidth="2" strokeDasharray="4,3" />
                    <rect
                      x={areaDeg > 90 ? areaAx : areaAx - 8} y="120" width="8" height="8"
                      fill="none" stroke="#e11d48" strokeWidth="1.4"
                    />
                    {/* 標籤 */}
                    <text x="184" y="146" textAnchor="middle" fontSize="12" fontWeight="900" fill="#065f46">a = 6（底）</text>
                    <text
                      x={(110 + areaAx) / 2 + (areaDeg >= 90 ? -18 : -16)}
                      y={(128 + areaAy) / 2 - 4}
                      textAnchor="middle" fontSize="12" fontWeight="900" fill="#0369a1"
                    >
                      b = 4
                    </text>
                    <text
                      x={areaAx + (areaDeg > 90 ? -10 : 12)}
                      y={(areaAy + 128) / 2 + 4}
                      textAnchor={areaDeg > 90 ? 'end' : 'start'}
                      fontSize="11.5" fontWeight="900" fill="#be123c"
                    >
                      h = b·sin C
                    </text>
                    <text x="108" y="146" textAnchor="middle" fontSize="12" fontWeight="900" fill="#b45309">C={areaDeg}°</text>
                    {areaDeg === 90 && (
                      <g>
                        <rect x="160" y="14" width="102" height="24" rx="12" fill="#059669" />
                        <text x="211" y="30" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#fff">★ 面積最大！</text>
                      </g>
                    )}
                  </svg>

                  <div className="w-full px-1 flex items-center gap-2">
                    <span className="text-xs font-black text-emerald-900 shrink-0">夾角 C：{areaDeg}°</span>
                    <input
                      type="range" min="30" max="150" step="15"
                      value={areaDeg}
                      onChange={(e) => setAreaDeg(Number(e.target.value))}
                      className="flex-1 accent-emerald-600 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="bg-white/90 border-2 border-emerald-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-center gap-1.5 text-base font-black text-emerald-950 font-serif">
                    <span>Δ =</span>
                    <FracText value="1/2" size="md" />
                    <span>a · b · sin C</span>
                  </div>
                  <div className="bg-emerald-50 rounded-lg p-2 text-center text-sm font-black text-emerald-900 flex items-center justify-center flex-wrap gap-1.5">
                    <span>=</span>
                    <FracText value="1/2" size="md" />
                    <span>× 6 × 4 ×</span>
                    {areaExact ? (
                      <>
                        <FracText value={areaExact.sinStr} size="md" />
                        <span>=</span>
                        <span className="text-emerald-700 text-base inline-flex items-center"><SqrtText text={areaExact.areaStr} /></span>
                      </>
                    ) : (
                      <span>sin {areaDeg}° ≈ <span className="text-emerald-700 text-base">{areaApproxVal}</span></span>
                    )}
                  </div>
                  <div className="text-[12.5px] font-bold text-amber-900 leading-relaxed">
                    💡 <b>C = 90°</b> 時高最長、面積最大；互補角（如 <b>60° 與 120°</b>）的 sin 值相同，面積完全一樣！
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 分頁 4：正弦定理（Lv.16） ==================== */}
            {tab === 4 && (
              <div className="space-y-2.5">
                <div className="bg-slate-50 border-2 border-indigo-200 rounded-2xl p-2 flex flex-col items-center">
                  <div className="flex gap-1.5 mb-1">
                    {[
                      { key: 'a', label: '對邊 a / 角 A', active: 'bg-sky-600 text-white border-sky-600' },
                      { key: 'b', label: '對邊 b / 角 B', active: 'bg-emerald-600 text-white border-emerald-600' },
                      { key: 'c', label: '對邊 c / 角 C', active: 'bg-purple-600 text-white border-purple-600' }
                    ].map(btn => (
                      <button
                        key={btn.key}
                        onClick={() => { audio.sfxClick(); setSinePair(btn.key); }}
                        className={`px-2 py-1 rounded-lg text-[11.5px] font-black border transition-all ${
                          sinePair === btn.key ? btn.active : 'bg-white text-slate-600 border-slate-300'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  <svg viewBox="0 0 280 166" className="w-full max-w-[280px] h-[156px]">
                    {/* 精確外接圓 */}
                    <circle cx={cO.x} cy={cO.y} r={cO.R} fill="rgba(254, 243, 199, 0.25)" stroke="#d97706" strokeWidth="1.8" strokeDasharray="4,3" />
                    {/* 外接圓直徑 2R（過圓心 O） */}
                    <line x1={sB.x} y1={sB.y} x2={sBopp.x} y2={sBopp.y} stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="3,3" />
                    <circle cx={cO.x} cy={cO.y} r="3" fill="#d97706" />
                    <text x={cO.x + 15} y={cO.y - 8} fontSize="11.5" fontWeight="900" fill="#b45309">2R</text>

                    {/* 三邊（依選中組高亮） */}
                    <line x1={sB.x} y1={sB.y} x2={sC.x} y2={sC.y} stroke={sinePair === 'a' ? '#0284c7' : '#94a3b8'} strokeWidth={sinePair === 'a' ? 3.5 : 1.8} />
                    <line x1={sA.x} y1={sA.y} x2={sC.x} y2={sC.y} stroke={sinePair === 'b' ? '#059669' : '#94a3b8'} strokeWidth={sinePair === 'b' ? 3.5 : 1.8} />
                    <line x1={sA.x} y1={sA.y} x2={sB.x} y2={sB.y} stroke={sinePair === 'c' ? '#9333ea' : '#94a3b8'} strokeWidth={sinePair === 'c' ? 3.5 : 1.8} />

                    {/* 頂點圓點（對角高亮） */}
                    <circle cx={sA.x} cy={sA.y} r={sinePair === 'a' ? 5.5 : 3.5} fill={sinePair === 'a' ? '#0284c7' : '#475569'} />
                    <circle cx={sB.x} cy={sB.y} r={sinePair === 'b' ? 5.5 : 3.5} fill={sinePair === 'b' ? '#059669' : '#475569'} />
                    <circle cx={sC.x} cy={sC.y} r={sinePair === 'c' ? 5.5 : 3.5} fill={sinePair === 'c' ? '#9333ea' : '#475569'} />

                    {/* 頂點與對邊文字 */}
                    <text x={sA.x} y={sA.y - 8} textAnchor="middle" fontSize="13" fontWeight="900" fill={sinePair === 'a' ? '#0284c7' : '#334155'}>A</text>
                    <text x={sB.x - 13} y={sB.y + 8} textAnchor="middle" fontSize="13" fontWeight="900" fill={sinePair === 'b' ? '#059669' : '#334155'}>B</text>
                    <text x={sC.x + 13} y={sC.y + 6} textAnchor="middle" fontSize="13" fontWeight="900" fill={sinePair === 'c' ? '#9333ea' : '#334155'}>C</text>

                    <text x={(sB.x + sC.x) / 2} y={(sB.y + sC.y) / 2 + 16} textAnchor="middle" fontSize="13" fontWeight="900" fill={sinePair === 'a' ? '#0284c7' : '#64748b'}>a</text>
                    <text x={(sA.x + sC.x) / 2 + 12} y={(sA.y + sC.y) / 2 - 2} textAnchor="middle" fontSize="13" fontWeight="900" fill={sinePair === 'b' ? '#059669' : '#64748b'}>b</text>
                    <text x={(sA.x + sB.x) / 2 - 13} y={(sA.y + sB.y) / 2 - 2} textAnchor="middle" fontSize="13" fontWeight="900" fill={sinePair === 'c' ? '#9333ea' : '#64748b'}>c</text>
                  </svg>
                </div>

                {/* 公式與推論 */}
                <div className="bg-white/90 border-2 border-indigo-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-center gap-2 font-black text-base">
                    <span className={`inline-block transition-transform ${sinePair === 'a' ? 'text-sky-600 scale-110' : 'text-slate-700'}`}>
                      <FracText value="a/sin A" size="md" />
                    </span>
                    <span>=</span>
                    <span className={`inline-block transition-transform ${sinePair === 'b' ? 'text-emerald-600 scale-110' : 'text-slate-700'}`}>
                      <FracText value="b/sin B" size="md" />
                    </span>
                    <span>=</span>
                    <span className={`inline-block transition-transform ${sinePair === 'c' ? 'text-purple-600 scale-110' : 'text-slate-700'}`}>
                      <FracText value="c/sin C" size="md" />
                    </span>
                    <span>=</span>
                    <span className="text-amber-700 font-serif text-lg">2R</span>
                  </div>
                  <div className="bg-indigo-50 rounded-lg p-2.5 text-[12.5px] font-bold text-indigo-950 space-y-1 leading-relaxed">
                    <div>✨ <b>邊長比 ＝ 正弦比</b>：<span className="font-serif">a : b : c = sin A : sin B : sin C</span></div>
                    <div>✨ 看到<b>一組對邊對角</b>或<b>外接圓半徑 R</b>，立刻用正弦！</div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 分頁 5：餘弦定理（Lv.17） ==================== */}
            {tab === 5 && (
              <div className="space-y-2">
                <div className="bg-slate-50 border-2 border-purple-200 rounded-2xl p-2 flex flex-col items-center">
                  <div className="flex gap-1.5 mb-1">
                    {[60, 90, 120].map(deg => (
                      <button
                        key={deg}
                        onClick={() => { audio.sfxClick(); setCosDeg(deg); }}
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-black border transition-all ${
                          cosDeg === deg
                            ? 'bg-purple-700 text-white border-purple-700'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        C = {deg}°{deg === 90 ? '（畢氏）' : ''}
                      </button>
                    ))}
                  </div>

                  <svg viewBox="0 0 280 144" className="w-full max-w-[280px] h-[134px]">
                    <polygon
                      points={`106,120 210,120 ${cosBx.toFixed(1)},${cosBy.toFixed(1)}`}
                      fill="rgba(168, 85, 247, 0.14)"
                      stroke="#7e22ce" strokeWidth="2.4" strokeLinejoin="round"
                    />
                    {/* 夾角標示 */}
                    {cosDeg === 90 ? (
                      <rect x="106" y="108" width="12" height="12" fill="none" stroke="#f59e0b" strokeWidth="2" />
                    ) : (
                      <path
                        d={`M 128 120 A 22 22 0 0 0 ${(106 + 22 * Math.cos(cosRad)).toFixed(1)} ${(120 - 22 * Math.sin(cosRad)).toFixed(1)}`}
                        fill="rgba(245, 158, 11, 0.22)" stroke="#d97706" strokeWidth="2"
                      />
                    )}
                    {/* 邊長標籤 */}
                    <text x="164" y="137" textAnchor="middle" fontSize="12" fontWeight="900" fill="#0369a1">b = 4</text>
                    <text
                      x={(106 + cosBx) / 2 - 23}
                      y={(120 + cosBy) / 2 + 2}
                      textAnchor="middle" fontSize="12" fontWeight="900" fill="#0369a1"
                    >
                      a = 3
                    </text>
                    <SvgSqrtLabel
                      x={(210 + cosBx) / 2 + 26}
                      y={(120 + cosBy) / 2 - 13}
                      anchor="middle" fontSize={12.5} fill="#be123c" stroke="none"
                      text={'c = ' + COS_CASE.cText}
                    />
                    <text x="102" y="137" textAnchor="middle" fontSize="12" fontWeight="900" fill="#b45309">C={cosDeg}°</text>
                  </svg>
                </div>

                {/* 兩大公式卡（上下獨立置中，避免橫排擠壓縮小） */}
                <div className="bg-white/90 border-2 border-purple-200 rounded-xl p-2.5 space-y-2">
                  <div className="text-center space-y-0.5">
                    <div className="text-xs font-black text-purple-800">① 已知兩邊一夾角（SAS）求對邊</div>
                    <div className="font-serif font-black text-base text-slate-900">c² = a² + b² − 2ab cos C</div>
                    <div className="text-[12.5px] font-black text-rose-700 flex items-center justify-center flex-wrap gap-1">
                      <span>c² = 3² + 4² {COS_CASE.corrTerm} = {COS_CASE.cSq} ⇒ c =</span>
                      <SqrtText text={COS_CASE.cText} />
                    </div>
                  </div>
                  <div className="border-t border-purple-100 pt-2 text-center space-y-1">
                    <div className="text-xs font-black text-slate-800">
                      ② 已知三邊（SSS）求角：<span className="text-rose-600">兩鄰邊平方和 − 對邊平方</span>
                    </div>
                    <div className="inline-flex items-center justify-center gap-1.5 bg-purple-50 border border-purple-200 rounded-xl px-3.5 py-1.5 font-black text-purple-950">
                      <span className="font-serif text-sm">cos C =</span>
                      <FracText value="a² + b² − c²/2ab" size="md" />
                    </div>
                  </div>
                  <div className="text-xs font-bold text-amber-900 bg-amber-50 rounded-lg px-2.5 py-1.5 leading-snug">
                    💡 {COS_CASE.note}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 分頁 6：測量選法（Lv.18） ==================== */}
            {tab === 6 && (
              <div className="space-y-2.5">
                <div className="bg-slate-50 border-2 border-purple-200 rounded-2xl p-2 flex flex-col items-center">
                  <div className="text-xs font-black text-purple-900 mb-0.5">仰角與俯角（兩水平線平行 → 內錯角相等）</div>
                  <svg viewBox="0 0 280 124" className="w-full max-w-[280px] h-[118px]">
                    {/* 地面與燈塔 */}
                    <line x1="16" y1="112" x2="264" y2="112" stroke="#94a3b8" strokeWidth="1.5" />
                    <rect x="220" y="30" width="16" height="82" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
                    <circle cx="228" cy="28" r="4" fill="#f59e0b" />
                    {/* 觀察者 */}
                    <circle cx="42" cy="96" r="4" fill="#0284c7" />
                    <line x1="42" y1="100" x2="42" y2="112" stroke="#0284c7" strokeWidth="2.5" />

                    {/* 兩條平行水平線 */}
                    <line x1="42" y1="96" x2="176" y2="96" stroke="#059669" strokeWidth="1.6" strokeDasharray="4,3" />
                    <line x1="94" y1="28" x2="228" y2="28" stroke="#9333ea" strokeWidth="1.6" strokeDasharray="4,3" />
                    {/* 視線 */}
                    <line x1="42" y1="96" x2="228" y2="28" stroke="#1e293b" strokeWidth="2.2" />

                    {/* 仰角弧（左下） */}
                    <path d="M 76 96 A 34 34 0 0 0 74 84" fill="none" stroke="#059669" strokeWidth="2.4" />
                    <text x="82" y="92" fontSize="12" fontWeight="900" fill="#047857">仰角 θ</text>

                    {/* 俯角弧（右上） */}
                    <path d="M 194 28 A 34 34 0 0 0 196 40" fill="none" stroke="#9333ea" strokeWidth="2.4" />
                    <text x="150" y="43" fontSize="12" fontWeight="900" fill="#7e22ce">俯角 θ</text>

                    <text x="144" y="110" fontSize="11" fontWeight="800" fill="#059669">水平視線（平行）</text>
                    <text x="114" y="20" fontSize="11" fontWeight="800" fill="#9333ea">水平視線（平行）</text>
                  </svg>
                </div>

                {/* 3 秒選法速查表 */}
                <div className="space-y-1.5">
                  <div className="text-[13px] font-black text-purple-950 px-1">🧭 解三角形 3 秒選法速查</div>
                  <div className="bg-sky-50 border border-sky-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
                    <div className="text-[12.5px] font-bold text-slate-800">已知「一組對邊對角」或「外接圓 R」</div>
                    <span className="shrink-0 px-2.5 py-0.5 rounded-lg bg-sky-600 text-white text-xs font-black">正弦定理</span>
                  </div>
                  <div className="bg-purple-50 border border-purple-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
                    <div className="text-[12.5px] font-bold text-slate-800">已知「SAS 兩邊一夾角」或「SSS 三邊」</div>
                    <span className="shrink-0 px-2 py-0.5 rounded-lg bg-purple-700 text-white text-[11px] font-black">餘弦定理</span>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2 flex items-center justify-between gap-2">
                    <div className="text-[11.5px] font-bold text-slate-800">已知「SAS 兩邊一夾角」求面積</div>
                    <span className="shrink-0 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-black">½ab sin C</span>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>

        {/* 底部關閉按鈕 */}
        <button
          onClick={() => { audio.sfxClick(); onClose(); }}
          className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-600 hover:to-indigo-600 text-white font-black text-sm shadow-lg active:scale-[0.98] transition-all shrink-0"
        >
          領悟完畢，回聖域挑戰！
        </button>
      </div>
    </div>
  );
};

export { Shrine3TriangleCodexModal };
