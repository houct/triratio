import React from 'react';
import { RadicalSign } from './RadicalSign.jsx';

// ==================== 課本標準帶頂線根式渲染元件 ====================
const RadicalBox = ({ children }) => (
  <span className="math-root" role="math" data-squared={children.includes('²') || undefined}
    aria-label={children.length > 1 && /[+−-]/.test(children) ? '√(' + children + ')' : '√' + children}>
    <RadicalSign />
    <span>{children}</span>
  </span>
);

const SqrtText = ({ text, className = '' }) => {
  const str = String(text ?? '');
  if (!str.includes('√')) {
    return className ? <span className={className}>{str}</span> : <>{str}</>;
  }
  const parts = [];
  // 將緊鄰根號前的正負號與係數（如 -2√3、+3√2）綁定在同一不換行群組，避免窄按鈕或標題列把係數與根號拆成兩行；數字根式不吞掉後方單位字母（如 m）
  const regex = /([+−-]?\d*)√(?:\(([^)]+)\)|(\d+|[a-zA-Zθ]+))/g;
  let lastIndex = 0;
  let match;
  let keyIdx = 0;
  while ((match = regex.exec(str)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<React.Fragment key={`t-${keyIdx++}`}>{str.slice(lastIndex, match.index)}</React.Fragment>);
    }
    const coeff = match[1].replace('-', '−');
    const radicand = match[2] !== undefined ? match[2] : match[3];
    parts.push(
      <span key={`r-${keyIdx++}`} className="inline-block whitespace-nowrap shrink-0">
        {coeff}
        <RadicalBox>{radicand}</RadicalBox>
      </span>
    );
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < str.length) {
    parts.push(<React.Fragment key={`t-${keyIdx++}`}>{str.slice(lastIndex)}</React.Fragment>);
  }
  if (str.length > 10) {
    return <span className={`inline leading-snug ${className}`}>{parts}</span>;
  }
  return <span className={`inline-block whitespace-nowrap ${className}`}>{parts}</span>;
};

// ==================== 共用定義鏈格式化（不有理化、自動約分與移負號、過渡步驟清晰顯示） ====================
const formatRatioChain = (funcName, defStr, rawNum, rawDen) => {
  const parseTerm = (v) => {
    const s = String(v ?? '').trim();
    const neg = s.startsWith('-');
    const body = neg ? s.slice(1) : s;
    const m = body.match(/^(\d*)(√.+)?$/);
    if (!m) return { neg, coeff: 1, rad: body, raw: s };
    const rad = m[2] || '';
    const coeff = m[1] ? Number(m[1]) : (rad ? 1 : 0);
    return { neg, coeff, rad, raw: s };
  };
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const n = parseTerm(rawNum);
  const d = parseTerm(rawDen);

  let simplified;
  if (n.coeff === 0) {
    simplified = '0';
  } else {
    const resNeg = n.neg !== d.neg;
    const g = gcd(n.coeff, d.coeff || 1);
    const nc = n.coeff / g;
    const dc = (d.coeff || 1) / g;
    let nRad = n.rad;
    let dRad = d.rad;
    if (nRad && nRad === dRad) {
      nRad = '';
      dRad = '';
    }
    const nPart = nc === 1 && nRad ? nRad : `${nc}${nRad}`;
    const dPart = dc === 1 && dRad ? dRad : `${dc}${dRad}`;
    simplified = dPart === '1'
      ? `${resNeg ? '-' : ''}${nPart}`
      : `${resNeg ? '-' : ''}${nPart}/${dPart}`;
  }

  const rawNumDisp = (n.neg && d.neg) ? `(${n.raw})` : n.raw;
  const rawDenDisp = d.neg ? `(${d.raw})` : d.raw;
  const rawStr = `${rawNumDisp}/${rawDenDisp}`;

  return rawStr === simplified
    ? `${funcName} = ${defStr} = ${simplified}`
    : `${funcName} = ${defStr} = ${rawStr} = ${simplified}`;
};

// ==================== 共用直式分數渲染元件 ====================
const FractionStack = ({ numerator, denominator, className = '', barClass = 'bg-current' }) => (
  <span className={`math-fraction ${className}`}>
    <span>{numerator}</span>
    <span className={`w-full h-full rounded-full ${barClass}`} />
    <span>{denominator}</span>
  </span>
);

const FracText = ({ value, size = 'md', barClass = 'bg-current', className = '' }) => {
  const str = String(value ?? '');
  if (!str.includes('/')) {
    return (
      <span className={`inline-flex items-center justify-center font-serif ${className}`}>
        <SqrtText text={str} />
      </span>
    );
  }
  const isNeg = str.startsWith('-');
  const clean = isNeg ? str.slice(1) : str;
  const [num, den] = clean.split('/');
  const textCls =
    size === 'lg' ? 'text-lg leading-[1.1]' :
    size === 'sm' ? 'text-[11px] sm:text-xs leading-[1.05]' :
    'text-xs sm:text-sm leading-[1.05]';

  return (
    <span className={`inline-flex items-center justify-center gap-0.5 font-serif ${className}`}>
      {isNeg && <span className={size === 'lg' ? 'text-lg font-black' : 'text-xs font-black'}>−</span>}
      <FractionStack className={textCls} barClass={barClass}
        numerator={<SqrtText text={num} />} denominator={<SqrtText text={den} />} />
    </span>
  );
};

export { FractionStack, FracText, SqrtText, formatRatioChain };
