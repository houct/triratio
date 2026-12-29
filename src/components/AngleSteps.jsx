import React from 'react';

export function AngleSteps({ onStep, disabled, children, turns = false }) {
  const stepButton = delta => (
    <button type="button" aria-label={`${delta > 0 ? '增加' : '減少'} ${Math.abs(delta)} 度`}
      onClick={e => { e.stopPropagation(); onStep(delta); }}
      className="rounded-xl bg-slate-800 text-sky-100 border border-sky-400/60 font-bold active:bg-sky-700 disabled:opacity-50"
      disabled={disabled}>{delta > 0 ? '+' : '−'}{Math.abs(delta) === 360 ? '1圈' : '5°'}</button>
  );
  return <div data-angle-steps={turns ? 'turns' : ''}>
    {turns && stepButton(-360)}{stepButton(-5)}{children}{stepButton(5)}{turns && stepButton(360)}
  </div>;
}
