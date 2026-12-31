import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

// 獨立掛載真正的關卡狀態與結算元件。只有測試頁面有 controls，不在發行版開測試入口。
export async function checkProgress(browser) {
  const { outputFiles } = await build({
    stdin: {
      loader: 'jsx', resolveDir: process.cwd(), contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { flushSync } from 'react-dom';
        import { useLivesLevelSession } from './src/core/useLivesLevelSession.js';
        import { LevelResultScreen } from './src/components/LevelResultScreen.jsx';
        import { audio } from './src/core/AudioEngine.js';
        audio.sfxEnabled = false;
        function Probe() {
          const session = useLivesLevelSession({ starThresholds:[3,6,9], maxLives:3 });
          window.controls = (method,args) => flushSync(() => { session[method](args); });
          window.snapshot = [session.progress, session.lives, session.wrongCount, session.correctedCount, session.earnedStars];
          return <LevelResultScreen {...session} score={session.finalScore} maxLives={3} targetTotal={9} />;
        }
        createRoot(document.querySelector('main')).render(<Probe />);
      `
    }, bundle:true, write:false, minify:true
  });
  const page = await browser.newPage({viewport:{width:320,height:568}});
  try {
    await page.setContent('<main style="display:flex;height:100dvh"></main>');
    const html = await readFile('index.html','utf8');
    for (const [,content] of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      await page.addStyleTag({content});
    }
    await page.addScriptTag({content:outputFiles[0].text});
    const summary = page.getByLabel('本次作答紀錄');
    await summary.waitFor({timeout:4000});
    const controls = (method, args) => page.evaluate(([method,args]) => {
      window.controls(method,args);
      return window.snapshot;
    },[method,args]);
    const correct = (wasMissed=false) => controls('recordCorrect',{wasMissed,delayEndMs:null});
    const start = () => controls('startSession');
    await start();
    assert.match(await summary.innerText(),/尚未完成/);
    assert.match(await summary.innerText(),/9 題未完成/);
    await controls('finishNow');
    assert.match(await summary.innerText(),/本次完成 0 題/);
    assert.equal(await summary.getByRole('button').count(),0);
    assert.ok(parseFloat(await page.locator('.result-facts > div:last-child .font-mono').innerText()) > 0);
    await start();
    await controls('recordWrong');
    assert.deepEqual(await controls('recordWrong'),[0,2,1,0,0]);
    await correct(true);
    for(let i=0; i<8; i++) await correct();
    const text = await summary.innerText();
    assert.match(text,/本次完成 9 題/);
    assert.equal(await summary.getByRole('button').count(),0);
    assert.equal(await page.getByText(/PERFECT CLEAR|完美通關/).count(),0);
    assert.match(text,/首次答對率 89%/);
    assert.match(text,/首次答對 8 題/);
    assert.match(text,/訂正完成 1 題/);
    for (const [width,height] of [[320,568],[568,320],[768,1024]]) {
      await page.setViewportSize({width,height});
      assert.ok(await summary.evaluate(el => {
        const card = el.closest('.trial-result');
        return el.scrollWidth <= el.clientWidth && card.scrollWidth <= card.clientWidth
          && card.scrollHeight <= card.clientHeight && card.clientWidth <= innerWidth;
      }), '結算內容超出畫面 ' + width + '×' + height);
    }
    assert.deepEqual(await start(),[0,3,0,0,0]);
    // 第 05 關先錯甲卡，完成乙卡再訂正甲卡。
    await controls('recordWrong',{capPerQuestion:false});
    assert.deepEqual(await correct(),[1,2,1,0,0]);
    assert.deepEqual(await correct(true),[2,2,1,1,0]);
    // 不扣心的小步驟訂正，星等與既有計分依舊按完成量與錯題數。
    await controls('markRetry');
    assert.deepEqual(await correct(),[3,2,1,2,1]);
    assert.match(await summary.innerText(),/本次完成 3 題/);
    assert.match(await summary.innerText(),/6 題未完成/);
    console.log('結算完成量、未完成統計、耗時及作答紀錄通過');
    console.log('首次答對、同題重試、跨卡訂正、不扣心提示、星等與重玩歸零通過');
  } finally {
    await page.close();
  }
}
