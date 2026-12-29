import React from 'react';

// ===== 載具 1：精修迷你星際飛船 SVG 模型 =====
const Lv14MiniStarship = ({ accent = '#38bdf8', thrusterOn = false, scale = 1.18 }) => (
  <g transform={`scale(${scale})`}>
    {thrusterOn && (
      <g>
        <polygon points="-4.6,10 0,25 4.6,10" fill="#fbbf24" opacity="0.92" />
        <polygon points="-2.5,10 0,19 2.5,10" fill="#fef08a" opacity="0.95" />
        <polygon points="-1.2,10 0,14 1.2,10" fill="#ffffff" />
      </g>
    )}
    {/* 後掠雙主翼 ＋ 導流切面 */}
    <polygon points="0,-6 -12,8.5 -5.5,10.5 0,5.5" fill="#0e7490" stroke="#bae6fd" strokeWidth="0.9" strokeLinejoin="round" />
    <polygon points="0,-6 12,8.5 5.5,10.5 0,5.5" fill="#0e7490" stroke="#bae6fd" strokeWidth="0.9" strokeLinejoin="round" />
    <polygon points="-2,-1 -8.5,7 -4.5,7.8 -1.5,3.5" fill="#38bdf8" opacity="0.55" />
    <polygon points="2,-1 8.5,7 4.5,7.8 1.5,3.5" fill="#38bdf8" opacity="0.55" />
    {/* 翼尖紅綠導航燈 */}
    <circle cx="-10.5" cy="8" r="1.4" fill="#fb7185" />
    <circle cx="10.5" cy="8" r="1.4" fill="#34d399" />
    {/* 流線裝甲機身 */}
    <polygon points="0,-14 5,6.5 3,10.5 -3,10.5 -5,6.5" fill="#f0f9ff" stroke={accent} strokeWidth="1.2" strokeLinejoin="round" />
    <polygon points="0,-14 2.2,6 0,9 -2.2,6" fill="#bae6fd" opacity="0.65" />
    {/* 高光玻璃座艙罩 */}
    <ellipse cx="0" cy="-2.8" rx="2.2" ry="4.4" fill="#0369a1" stroke="#7dd3fc" strokeWidth="0.85" />
    <ellipse cx="-0.7" cy="-4.6" rx="0.7" ry="1.6" fill="#ffffff" opacity="0.85" />
    {/* 雙噴射尾管 */}
    <rect x="-3.6" y="9.5" width="2.5" height="2.2" rx="0.6" fill="#334155" stroke="#94a3b8" strokeWidth="0.4" />
    <rect x="1.1" y="9.5" width="2.5" height="2.2" rx="0.6" fill="#334155" stroke="#94a3b8" strokeWidth="0.4" />
  </g>
);

// ===== 載具 2：精巧微型四軸無人機（去大圓環防干擾坐標點，正中央白芯亮金圓點對齊幾何坐標，起飛才轉槳） =====
const Lv14MiniQuadDrone = ({ status = 'flying', spinning = false, scale = 0.78 }) => {
  const bodyFill = status === 'missed' ? '#f43f5e' : status === 'docked' ? '#10b981' : '#f59e0b';
  const rotorStroke = status === 'missed' ? '#fda4af' : status === 'docked' ? '#6ee7b7' : '#fde68a';
  const rotors = [[-8.2, -8.2], [8.2, -8.2], [-8.2, 8.2], [8.2, 8.2]];
  return (
    <g transform={`scale(${scale})`}>
      {/* 俐落細長碳纖 X 型機臂 */}
      <line x1="-8.2" y1="-8.2" x2="8.2" y2="8.2" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="8.2" y1="-8.2" x2="-8.2" y2="8.2" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="-8.2" y1="-8.2" x2="8.2" y2="8.2" stroke="#94a3b8" strokeWidth="0.9" strokeLinecap="round" />
      <line x1="8.2" y1="-8.2" x2="-8.2" y2="8.2" stroke="#94a3b8" strokeWidth="0.9" strokeLinecap="round" />
      {/* 四角輕盈雙葉旋翼（待命靜止，起飛飛行中才啟動原生 SVG 高速旋轉） */}
      {rotors.map(([rx, ry], idx) => (
        <g key={idx} transform={`translate(${rx}, ${ry})`}>
          <g>
            {spinning && (
              <animateTransform
                attributeName="transform"
                type="rotate"
                from={idx % 2 === 0 ? '0 0 0' : '360 0 0'}
                to={idx % 2 === 0 ? '360 0 0' : '0 0 0'}
                dur={idx % 2 === 0 ? '0.2s' : '0.23s'}
                repeatCount="indefinite"
              />
            )}
            <line x1="-4.5" y1="0" x2="4.5" y2="0" stroke={rotorStroke} strokeWidth="1.6" strokeLinecap="round" opacity={spinning ? 0.92 : 0.55} />
            <line x1="0" y1="-4.5" x2="0" y2="4.5" stroke="#ffffff" strokeWidth="1.15" strokeLinecap="round" opacity={spinning ? 0.62 : 0.32} />
          </g>
          <circle r="1.4" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.6" />
        </g>
      ))}
      {/* 精巧菱形核心裝甲 */}
      <polygon points="0,-6.5 6.5,0 0,6.5 -6.5,0" fill="#1e293b" stroke={bodyFill} strokeWidth="1.4" strokeLinejoin="round" />
      {/* 正中央高對比坐標中心鎖定點 */}
      <circle cx="0" cy="0" r="2.8" fill={bodyFill} />
      <circle cx="0" cy="0" r="1.35" fill="#ffffff" />
    </g>
  );
};

// ===== 載具 3：帝國主力戰艦（直轉極入侵反派，尖銳箭矢艦體、階梯艦橋、翼砲台與三推進噴嘴） =====
const Lv14EnemyBattleship = ({ headingDeg = 0, thrusting = false, destroyed = false, stealth = false }) => (
  <g
    transform={`rotate(${90 - headingDeg})`}
    opacity={destroyed ? 0.22 : stealth ? 0.08 : 1}
    style={{ transition: 'opacity 420ms ease' }}
  >
    {/* 入侵迫近時的紅紫推進尾焰 */}
    {thrusting && (
      <g>
        <polygon points="-5.5,14 -3.5,24 -1.5,14" fill="#f43f5e" opacity="0.9" />
        <polygon points="-2,14.5 0,28 2,14.5" fill="#fb7185" opacity="0.95" />
        <polygon points="1.5,14 3.5,24 5.5,14" fill="#f43f5e" opacity="0.9" />
        <polygon points="-1,14.5 0,21 1,14.5" fill="#fff1f2" />
      </g>
    )}
    {/* 外層重裝甲三角箭矢主艦體 */}
    <polygon points="0,-19 13.5,10 8.5,14 -8.5,14 -13.5,10" fill="#3b0764" stroke="#f43f5e" strokeWidth="1.3" strokeLinejoin="round" />
    {/* 兩側副翼重裝甲切面 */}
    <polygon points="0,-16 10.5,8.5 5.5,11 0,5" fill="#581c87" opacity="0.88" />
    <polygon points="0,-16 -10.5,8.5 -5.5,11 0,5" fill="#581c87" opacity="0.88" />
    {/* 兩側重型翼砲台 */}
    <rect x="-11.5" y="1" width="3.2" height="7" rx="0.8" fill="#1e1b4b" stroke="#c084fc" strokeWidth="0.8" />
    <rect x="8.3" y="1" width="3.2" height="7" rx="0.8" fill="#1e1b4b" stroke="#c084fc" strokeWidth="0.8" />
    {/* 中央艦脊與階梯狀指揮艦橋 */}
    <polygon points="0,-17 3.8,9 -3.8,9" fill="#881337" stroke="#fda4af" strokeWidth="0.9" />
    <rect x="-4.2" y="2.5" width="8.4" height="4.2" rx="1" fill="#1e293b" stroke="#fb7185" strokeWidth="0.9" />
    {/* 艦首紅光主砲核心槽 */}
    <line x1="0" y1="-15" x2="0" y2="-4" stroke="#fb7185" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="0" cy="-6" r="2.2" fill="#fda4af" />
    {/* 尾部三具推進噴嘴 */}
    <rect x="-6" y="13.2" width="3" height="2" rx="0.5" fill="#1e293b" stroke="#f43f5e" strokeWidth="0.5" />
    <rect x="-1.5" y="13.5" width="3" height="2.2" rx="0.5" fill="#1e293b" stroke="#fb7185" strokeWidth="0.6" />
    <rect x="3" y="13.2" width="3" height="2" rx="0.5" fill="#1e293b" stroke="#f43f5e" strokeWidth="0.5" />
  </g>
);

// ===== 原點重裝軌道離子主砲（八角裝甲底座＋雙平行電磁導軌＋中央蓄能電漿槽） =====
const Lv14PolarTurret = ({ deg = 0, charging = false, firing = false }) => (
  <g>
    {/* 固定八角重裝甲底座與四腳固定支架 */}
    <circle r="11.5" fill="none" stroke="rgba(56,189,248,0.35)" strokeWidth="1" strokeDasharray="2 3" />
    {[-45, 45, 135, 225].map(a => (
      <rect key={a} x="-1.6" y="-12.5" width="3.2" height="5" rx="0.8" fill="#334155" stroke="#64748b" strokeWidth="0.6" transform={`rotate(${a})`} />
    ))}
    <polygon points="-5,-9 5,-9 9,-5 9,5 5,9 -5,9 -9,5 -9,-5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.3" />

    {/* 旋轉電磁軌道砲塔本體 */}
    <g transform={`rotate(${90 - deg})`}>
      {/* 兩側裝甲護盾翼 */}
      <polygon points="-7.5,-3 -4.5,-7 -4.5,6.5 -7.5,4.5" fill="#1e293b" stroke="#64748b" strokeWidth="0.8" />
      <polygon points="7.5,-3 4.5,-7 4.5,6.5 7.5,4.5" fill="#1e293b" stroke="#64748b" strokeWidth="0.8" />
      {/* 雙平行金屬電磁導軌 */}
      <rect x="-4.5" y="-17.5" width="2.8" height="15" rx="0.8" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
      <rect x="1.7" y="-17.5" width="2.8" height="15" rx="0.8" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
      {/* 中央蓄能電漿導軌槽 */}
      <rect
        x="-1.2" y="-16" width="2.4" height="13" rx="0.8"
        fill={firing ? '#fef08a' : charging ? '#fbbf24' : '#38bdf8'}
        opacity={firing || charging ? 1 : 0.72}
      />
      {/* 開火砲口十字能量閃光 */}
      {firing && (
        <g transform="translate(0, -18.5)">
          <circle r="5.5" fill="#fbbf24" opacity="0.85" />
          <circle r="2.8" fill="#ffffff" />
          <line x1="-9" y1="0" x2="9" y2="0" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="0" y1="-9" x2="0" y2="5" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {/* 砲塔旋轉核心艙 */}
      <circle r="5.4" fill="#1e293b" stroke="#7dd3fc" strokeWidth="1.3" />
      <circle r="2.4" fill={charging || firing ? '#fbbf24' : '#0ea5e9'} />
    </g>
  </g>
);

export { Lv14MiniStarship, Lv14MiniQuadDrone, Lv14EnemyBattleship, Lv14PolarTurret };
