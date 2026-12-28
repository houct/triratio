import React from 'react';
import { useModule } from '../core/moduleLoader.js';

export function ModuleStatus({ error, onClose }) {
  return (
    <div className="flex-1 w-full flex flex-col items-center justify-center gap-4 bg-slate-950 text-white p-5 text-center">
      {error ? (
        <>
          <p role="alert" className="text-sm text-amber-100">載入失敗，請檢查網路後重新載入。</p>
          <button className="rounded-xl px-5 py-3 btn-3d-blue font-bold" onClick={() => window.location.reload()}>重新載入</button>
        </>
      ) : (
        <p role="status" className="animate-pulse text-amber-100">正在載入聖域…</p>
      )}
      <button className="rounded-xl px-4 py-2 text-sm bg-white/10" onClick={onClose}>返回</button>
    </div>
  );
}

export function DeferredModal({ loader, open, onClose, ...props }) {
  const { error } = useModule(open ? loader : null);
  const Modal = loader.value;
  // 開啟過的聖典保留頁籤與操作位置。
  if (Modal) return <Modal open={open} onClose={onClose} {...props} />;
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex">
      <ModuleStatus error={error} onClose={onClose} />
    </div>
  );
}
