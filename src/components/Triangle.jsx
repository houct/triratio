import React from 'react';

// ==================== 共用第一聖域三角形視覺組件 ====================
const TriangleBlueprintBg = ({ id = 'triGrid' }) => (
  <g className="pointer-events-none">
    <defs>
      <pattern id={id} width="25" height="25" patternUnits="userSpaceOnUse">
        <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#cbd5e1" strokeWidth="1" opacity="0.32" />
      </pattern>
    </defs>
    <rect width="500" height="500" fill={`url(#${id})`} />
  </g>
);

const TriangleJointDots = ({ pts }) => (
  <g className="pointer-events-none">
    {[pts.P1, pts.P2, pts.P3].map((p, idx) => (
      <circle key={idx} cx={p.x} cy={p.y} r="5.5" fill="#ffffff" stroke="#334155" strokeWidth="2.5" />
    ))}
  </g>
);

const TriangleAngleArc = ({ d }) => (
  <path d={d} fill="#fef08a" fillOpacity="0.65" stroke="#f59e0b" strokeWidth="3.2" strokeLinejoin="round" />
);

export { TriangleAngleArc, TriangleBlueprintBg, TriangleJointDots };
