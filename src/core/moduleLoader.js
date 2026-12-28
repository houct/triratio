import { useEffect, useState } from 'react';

// 預載和點擊共用一份請求。預載失敗不干擾目前畫面，開啟時再試。
export function createLoader(importModule) {
  let pending;
  let value;
  function load() {
    if (!pending) {
      pending = importModule().then(result => {
        value = result;
        return result;
      }).catch(error => {
        pending = null;
        throw error;
      });
    }
    return pending;
  }
  return {
    get value() { return value; },
    load,
    preload() { load().catch(() => {}); }
  };
}

// 只更新仍在等待同一份模組的畫面，避免慢速下載蓋掉後來選擇的關卡。
export function useModule(loader) {
  const [result, setResult] = useState(null);
  const value = loader?.value;
  useEffect(() => {
    if (!loader || value) return;
    let active = true;
    loader.load().then(
      () => { if (active) setResult({ loader }); },
      error => { if (active) setResult({ loader, error }); }
    );
    return () => { active = false; };
  }, [loader, value]);
  return { value, error: !value && result?.loader === loader ? result?.error : null };
}
