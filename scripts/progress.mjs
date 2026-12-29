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
        import { useLivesLevelSession, usePracticeTime } from './src/core/useLivesLevelSession.js';
        import { reviewItems } from './src/data/review.js';
        import { LevelResultScreen } from './src/components/LevelResultScreen.jsx';
        import { audio } from './src/core/AudioEngine.js';
        audio.sfxEnabled = false;
        function Probe() {
          const session = useLivesLevelSession({ starThresholds:[3,6,9], maxLives:3 });
          const [level,setLevel] = React.useState(3);
          const [paused,pause] = React.useState(false);
          const practiceSec = usePracticeTime(session.gameState,paused);
          window.pause = value => flushSync(() => pause(value));
          window.setLevel = n => flushSync(() => setLevel(n));
          window.practiceSec = practiceSec;
          window.reviewItems = reviewItems;
          window.controls = (method,args) => flushSync(() => { session[method](args); });
          window.snapshot = [session.progress, session.lives, session.wrongCount, session.correctedCount, session.earnedStars];
          return <LevelResultScreen {...session} levelId={level} practiceSec={practiceSec} score={session.finalScore} maxLives={3} targetTotal={9} />;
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
    await page.evaluate(() => window.pause(true));
    await page.waitForTimeout(320);
    await page.evaluate(() => window.pause(false));
    await page.waitForTimeout(170);
    await controls('finishNow');
    assert.ok(await page.evaluate(() => window.practiceSec >= .1 && window.practiceSec + .2 <=
      parseFloat(document.querySelector('.result-facts > div:last-child .font-mono').innerText)));
    await start();
    await controls('recordWrong');
    assert.deepEqual(await controls('recordWrong'),[0,2,1,0,0]);
    await correct(true);
    for(let i=0; i<8; i++) await correct();
    const text = await summary.innerText();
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
    const before = await page.evaluate(() => window.snapshot);
    for (let n=1; n<=18; n++) {
      if (n === 1) await page.setViewportSize({width:320,height:568});
      if (n === 15) await page.setViewportSize({width:568,height:320});
      const [title,prompt,answers] = await page.evaluate(i => {
        window.setLevel(i);
        return window.reviewItems[i];
      },n);
      assert.equal(new Set(answers).size,3);
      await page.getByRole('button',{name:/換題練習/}).click();
      const review = page.getByRole('region',{name:'換題練習'});
      assert.ok((await review.innerText()).includes(title));
      assert.ok((await review.innerText()).includes(prompt));
      for (const index of [1,0]) {
        const text = answers[index].replaceAll('√','');
        const options = review.getByRole('button');
        const position = (await options.allTextContents()).indexOf(text);
        assert.ok(position>=0, '複習選項 ' + n);
        await options.nth(position).click();
        assert.match(await review.getByRole('status').innerText(),index ? /再試一次/ : /答對了/);
        assert.ok(await review.evaluate(el => el.scrollWidth <= el.clientWidth), '複習橫向溢出 Lv.' + n);
      }
      await review.getByRole('button',{name:'返回結算'}).click();
      assert.deepEqual(await page.evaluate(() => window.snapshot),before);
    }
    console.log('參考計時、未完成統計及 18 關換題練習與返回通過');
    console.log('首次答對、同題重試、跨卡訂正、不扣心提示、星等與重玩歸零通過');
  } finally {
    await page.close();
  }
}
