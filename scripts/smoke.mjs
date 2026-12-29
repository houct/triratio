import { checkProgress } from './progress.mjs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { checkAudio } from './audio.mjs';
import { webFiles } from './preview.mjs';

const web = process.argv.includes('--web');
// 直接提供本機建置檔，避免本機網路代理額外注入的腳本干擾外部請求檢查。
const base = 'http://localhost/triratio/';
const lookup = web ? await webFiles('/triratio/') : null;
const url = web ? base + 'index.html' : pathToFileURL('dist/standalone/index.html').href;
if (!web) {
  assert.ok((await readFile('index.html')).equals(await readFile('dist/standalone/index.html')), '兩份單檔版須完全相同');
}
console.log(web ? '網頁版' : '單檔版');
const errors = [];
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  headless: true,
  args: ['--enable-unsafe-swiftshader']
});

async function openGame({ touch = false, debug = false, noWebGL = false, requests = [], mapDelay = 0, fail = '', saveData = false, deviceScaleFactor = 1 } = {}) {
  // 每次建立獨立的瀏覽器環境，避免除錯跳關重設玩家的日誌。
  const page = await browser.newPage({ deviceScaleFactor, hasTouch: touch, isMobile: touch, viewport: { width: 390, height: 844 } });
  if (!web) {
    await page.context().setOffline(true);
    page.on('request', request => {
      if (!request.url().startsWith('data:') && request.url().split('?')[0] !== url) {
        errors.push(Error('單檔版要求外部資源 ' + request.url()));
      }
    });
  }
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error));
  page.on('console', msg => {
    if (msg.type() !== 'error') return;
    if (noWebGL && msg.text().startsWith('THREE.WebGLRenderer:')) return;
    if (fail && msg.text().includes('503') && msg.location().url.includes('/' + fail + '-')) return;
    errors.push(Error(msg.text()));
  });
  await page.route(/^https?:/, async route => {
    if (web && route.request().url().startsWith(base)) {
      const file = new URL(route.request().url()).pathname;
      const name = file.split('/').at(-1).split('-')[0];
      requests.push(name);
      if (name === fail) return route.fulfill({ status: 503, contentType: 'text/javascript', body: '' });
      if (name === 'map' && mapDelay) await new Promise(resolve => setTimeout(resolve, mapDelay));
      if (page.isClosed()) return;
      return route.fulfill(await lookup(file));
    }
    if (!web || !route.request().url().startsWith('https://fonts.googleapis.com/css2?')) errors.push(Error(route.request().url()));
    return route.fulfill({ contentType: 'text/css', body: '' });
  });
  if (saveData) await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  if (noWebGL) {
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.includes('webgl') ? null : getContext.call(this, type, ...args);
      };
    });
  }
  if (web && touch) await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(url + (debug ? '?debug=1' : ''));
  if (fail === 'game') return page;
  await page.getByText('空白冒險日誌').first().waitFor();
  await page.locator('#boot-splash:not(.boot-hide)').waitFor({ state: 'detached' });
  assert.equal(await page.locator('#root').evaluate(el => getComputedStyle(el).display), 'flex');
  return page;
}

async function checkLevel(page, level, phase) {
  await page.getByText('STAGE Lv.' + level, { exact: true }).waitFor();
  const hud = page.locator('[data-coach="hud-stars"]');
  await hud.getByLabel('已獲 ' + phase + ' 顆星').waitFor();
  const rect = await hud.boundingBox();
  assert.ok(rect.width > 250 && rect.y >= 0 && rect.y < 200, 'Lv.' + level + ' 的進度列位置異常');
}

async function checkAllLevels() {
  const page = await openGame({ debug: true });
  // 跳關按鈕位於引導遮罩下方，直接觸發按鈕，讓測試不依賴引導動畫時間。
  const openDebug = () => page.getByText('🛠️ Debug').dispatchEvent('click');
  for (const phase of [0, 1, 2]) {
    if (phase) {
      await openDebug();
      await page.getByText('P' + phase, { exact: true }).dispatchEvent('click');
    }
    for (let level = 1; level <= 18; level++) {
      await openDebug();
      await page.getByRole('button', { name: 'Lv.' + level, exact: true }).dispatchEvent('click');
      await checkLevel(page, level, phase);
    }
    console.log('Lv.1–18 P' + phase + ' 通過');
  }
  await page.close();
}

async function checkTouchAndCredits() {
  const page = await openGame({ debug:true, touch:true });
  await page.setViewportSize({ width:320, height:568 });
  await page.getByText('關於與致謝', {exact:true}).click();
  const dialog = page.getByRole('dialog');
  const row = name => dialog.getByText(name, {exact:true}).locator('..');
  assert.ok((await row('製作與教學設計').innerText()).includes('數學工具素養研推團隊'));
  assert.ok((await row('特別感謝').innerText()).includes('國教署 高中數學學科中心'));
  assert.equal(await dialog.getByText('測試協作', {exact:true}).count(),0);
  await page.setViewportSize({width:568,height:320});
  await dialog.getByText('關閉', {exact:true}).tap();
  await dialog.waitFor({state:'hidden'});
  const debug = () => page.getByText('🛠️ Debug').dispatchEvent('click');
  async function play(level,phase=0) {
    await debug();
    await page.getByRole('button',{ name:'Lv.' + level, exact:true }).dispatchEvent('click');
    await checkLevel(page,level,phase);
    const card = page.locator('[data-coach-card]');
    await card.waitFor();
    await card.getByText('跳過',{exact:true}).tap();
    await card.waitFor({state:'detached'});
  }
  await play(7);
  await page.getByLabel('增加 5 度').tap();
  await page.locator('[data-coach="lv7-lock-btn"]').filter({hasText:'（5°）'}).waitFor();
  await page.getByLabel('減少 5 度').tap();
  await page.locator('[data-coach="lv7-lock-btn"]').filter({hasText:'（0°）'}).waitFor();
  await play(8);
  const stars = page.locator('[data-star]');
  await stars.first().waitFor();
  assert.ok(await stars.evaluateAll(items => {
    const boxes = items.map(el => el.getBoundingClientRect());
    return boxes.length===6 && boxes.every((r,i) => r.width>=42 && boxes.slice(0,i).every(s =>
      Math.hypot(r.left-s.left,r.top-s.top) >= r.width));
  }), '第 8 關星點間距');
  await play(9);
  const center = selector => page.locator(selector).evaluate(el => {
    const r=el.getBoundingClientRect();
    return [r.x+r.width/2,r.y+r.height/2];
  });
  const target = '[data-coach="lv10-target-dot"]';
  await page.touchscreen.tap(...await center(target));
  await page.locator(target).waitFor({state:'detached'});
  await page.getByLabel('剩餘愛心 3').waitFor();
  await play(11);
  const card = '[data-coach="lv11-card"]';
  const [x,y] = await center(card);
  const text = await page.locator(card).innerText();
  const client = await page.context().newCDPSession(page);
  const send = (type,touchPoints) => client.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',[{x,y,id:1}]);
  await send('touchMove',[{x:x-60,y:y-60,id:1}]);
  await send('touchCancel',[]);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.locator(card).innerText(),text);
  await page.getByLabel('剩餘愛心 3').waitFor();
  // 取消拖曳要恢復角度，且下一次操作仍能生效。
  await page.setViewportSize({width:390,height:844});
  const touchMove = (type,x,y) => send(type,[{x,y,id:1}]);
  const frame = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  for (const level of [7,10,15,16,17]) {
    await play(level);
    const knob = '[data-coach="' + (level === 7 ? 'lv7-dial' : level === 10 ? 'lv11-dial' : 'lv'+level+'-p0-knob') + '"]';
    await page.locator(knob).waitFor();
    await frame();
    const [sx,sy] = await center(knob);
    const [cx,cy] = await center('[data-board="main"] svg[viewBox]:first-of-type');
    const drag = async end => {
      await touchMove('touchStart',sx,sy);
      await touchMove('touchMove',cx-55,cy-85);
      await frame();
      const [tx,ty] = await center(knob);
      await send(end,[]);
      await frame();
      assert.ok(Math.hypot(tx-sx,ty-sy)>3, '第 '+level+' 關按住移動');
    };
    await drag('touchCancel');
    const [ux,uy] = await center(knob);
    assert.ok(Math.hypot(ux-sx,uy-sy)<2, '第 '+level+' 關取消恢復角度');
    await page.getByLabel('剩餘愛心 3').waitFor();
    if (level === 7 || level === 10) {
      await page.getByLabel('增加 5 度').tap();
      await frame();
      const [ax,ay] = await center(knob);
      assert.ok(Math.hypot(ax-ux,ay-uy)>2, '第 ' + level + ' 關微調 ' + [ux,uy,ax,ay].join(',') + ' ' + (await page.locator('body').innerText()).slice(-240));
    } else await drag('touchEnd');
  }
  // 由畫面任務獨立換算，實際操作十字鍵與數值輪，等待動畫完成。
  await page.setViewportSize({width:390,height:844});
  await play(14);
  const prompt = page.locator('[data-coach="lv14-prompt"]');
  const [,radius,degree] = (await prompt.innerText()).match(/\[(\d+),\s*(\d+)°\]/);
  const rad = +degree * Math.PI / 180;
  const controls = page.locator('[data-coach="lv14-controls"]');
  await page.setViewportSize({width:320,height:568});
  await frame();
  assert.ok(await controls.locator('[data-value-drum] > button').evaluateAll(items =>
    items.length===4 && items.every(el => el.getBoundingClientRect().height>=30)), '第 14 關微調鍵高度');
  await page.setViewportSize({width:390,height:844});
  await frame();
  const wheels = controls.getByTitle('上下拖曳、滾輪或點擊快選');
  for (const [i,v] of [radius * Math.cos(rad),radius * Math.sin(rad)].entries()) {
    const mag = ['1','√2','√3','2','2√3'].find(m => {
      const [a,b] = m.split('√');
      return Math.abs(Number(a||1)*Math.sqrt(Number(b||1)) - Math.abs(v)) < 1e-6;
    });
    assert.ok(mag, '直角坐標可輸入');
    await page.getByLabel((i ? 'Y' : 'X') + (v<0 ? ' 負方向' : ' 正方向')).tap();
    await wheels.nth(i).tap();
    await controls.getByLabel('設定距離 ' + mag, {exact:true}).tap();
  }
  await controls.getByText('起飛',{exact:true}).tap();
  await controls.getByText('已對接',{exact:true}).waitFor({timeout:web?2500:12000});
  await page.getByLabel('剩餘愛心 3').waitFor();
  await debug();
  await page.getByText('P2',{exact:true}).dispatchEvent('click');
  await play(13,2);
  await page.setViewportSize({width:320,height:568});
  await page.waitForFunction(() => {
    const socket=document.querySelector('[data-socket]');
    const keys=document.querySelectorAll('[data-keyboard] button');
    return socket && socket.clientHeight >= socket.scrollHeight && keys.length===12 && [...keys].every(key => {
      const r=key.getBoundingClientRect();
      return r.width>0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth;
    });
  });
  await page.close();
  console.log('小螢幕觸控、取消拖曳、微調、星點、對接、鍵盤與致謝通過');
}

async function checkWideLayout() {
  const page = await openGame({ debug: true });
  await page.setViewportSize({ width: 844, height: 390 });
  for (let level = 1; level <= 18; level++) {
    await page.getByText('🛠️ Debug').dispatchEvent('click');
    await page.getByRole('button', { name: 'Lv.' + level, exact: true }).dispatchEvent('click');
    await checkLevel(page, level, 0);
    const board = page.locator('[data-board="main"]');
    await board.waitFor();
    // 等待外層進場縮放結束再量測，不受當下幀率影響。
    await board.evaluate(async element => {
      const animations = [];
      for (let el = element; el; el = el.parentElement) {
        animations.push(...el.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity));
      }
      await Promise.allSettled(animations.map(a => a.finished));
    });
    const rect = await board.boundingBox();
    assert.ok(rect.width >= 290 && rect.height >= 170 && rect.y + rect.height <= 391, '橫向畫板 Lv.' + level + JSON.stringify(rect));
    if (level === 5 || level === 13) {
      await page.setViewportSize({ width: 568, height: 320 });
      const keys = board.locator(level === 5 ? 'button' : '[data-keyboard] button');
      await page.waitForFunction(n => {
        const buttons = document.querySelectorAll('[data-board] button');
        return buttons.length === n && [...buttons].every(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 80 && r.bottom <= innerHeight;
        });
      }, level === 5 ? 9 : 13); // 第 13 關另有閘門上的「檢查一區」。
      assert.equal(await keys.count(), level === 5 ? 9 : 12);
      if (level === 13) {
        await board.getByRole('button', { name: '檢查一區' }).click();
        await board.getByRole('status').filter({hasText:'先忽略正負號'}).waitFor();
        await page.getByLabel('剩餘愛心 3').waitFor();
      }
      await page.setViewportSize({ width: 844, height: 390 });
    }
    if ([10,14,18].includes(level)) {
      const surface = await board.locator('svg[viewBox]:not([viewBox="0 0 24 24"])').first().boundingBox();
      assert.ok(surface?.height >= 155, '橫向 SVG 被壓縮 Lv.' + level);
    }
  }
  await page.close();
  console.log('18 關橫向畫板與操作空間通過');
}

async function checkMap() {
  const requests = [];
  const page = await openGame({ requests });
  assert.ok(!requests.some(name => name.startsWith('sea')));
  const mute = page.getByLabel('一鍵靜音或開啟聲音');
  await mute.click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.trig_audio_prefs_v1).bgmEnabled), false);
  await mute.click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.trig_audio_prefs_v1).bgmEnabled), true);
  await page.getByText('空白冒險日誌').first().click();
  await page.getByText('休閒模式', { exact: true }).click();
  const canvas = page.locator('main canvas');
  await canvas.waitFor();
  const pin = page.getByLabel('關閉引導').first();
  await pin.waitFor();
  if (web) {
    assert.equal(requests.filter(name => name === 'sea1').length, 1);
    assert.ok(!requests.some(name => ['sea2', 'sea3', 'acute', 'angle', 'triangle', 'fireworks', 'certificate'].includes(name)));
  }
  await page.waitForFunction(() => document.querySelector('[aria-label="關閉引導"]')?.closest('.will-change-transform')?.style.opacity === '1');
  const target = await pin.evaluate(el => {
    const { x, y } = el.closest('.will-change-transform').getBoundingClientRect();
    return { x, y };
  });
  await page.mouse.click(target.x, target.y);
  await page.getByText('進入挑戰', { exact: true }).click();
  await checkLevel(page, 1, 0);
  await canvas.waitFor({ state: 'detached' });
  await page.getByText('跳過', { exact: true }).click();
  // 依圖上的題目選邊，確認點選後有答對回饋。
  const prompt = await page.locator('[data-coach="lv1-prompt"]').innerText();
  const edges = page.locator('g.cursor-pointer line[stroke="transparent"]');
  const names = ['斜邊', '對邊', '鄰邊'];
  const index = names.findIndex(name => prompt.includes(name));
  assert.ok(index >= 0);
  // 水平或垂直的 SVG 線段外框高度或寬度為 0，直接點線段中點。
  const midpoint = await edges.nth(index).evaluate(line => {
    const rect = line.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });
  await page.mouse.click(midpoint.x, midpoint.y);
  await page.locator('g.cursor-pointer text').filter({ hasText: names[index] }).waitFor();
  await page.getByText('地圖', { exact: true }).click();
  await canvas.waitFor();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForFunction(() => document.querySelector('main canvas')?.width === 1024);
  if (web) {
    assert.equal(requests.filter(name => name === 'sea1').length, 1);
    // 返回地圖時保留原本點選的關卡面板。關閉面板才會顯示聖域切換鈕。
    await page.locator('main').getByRole('button', { name: '✕', exact: true }).click();
    await Promise.all([
      page.waitForRequest(/\/sea2-.*\.js$/),
      page.getByText('第二', { exact: true }).click()
    ]);
    assert.ok(!requests.includes('sea3'));
    console.log('分區預載與重複請求檢查通過');
  }
  await canvas.evaluate(el => {
    const gl = el.getContext('webgl2') || el.getContext('webgl');
    gl.getExtension('WEBGL_lose_context').loseContext();
  });
  await page.getByLabel('關卡清單').waitFor();
  assert.equal(await page.getByRole('button', { name: /^Lv\./, disabled: false }).count(), 18);
  await page.reload();
  await page.getByLabel('進入冒險日誌 1').waitFor();
  await page.close();
  console.log('3D 地圖點選、返回、旋轉、WebGL 中斷與日誌重載通過');
}

async function checkSimpleMap() {
  const page = await openGame({ noWebGL: true });
  await page.getByText('空白冒險日誌').first().click();
  await page.getByText('劇情模式', { exact: true }).click();
  const list = page.getByLabel('關卡清單');
  await list.waitFor();
  assert.equal(await list.getByRole('button', { name: /^Lv\./, disabled: true }).count(), 17);
  for (const [name, title] of [['銳角聖典', '銳角三角比聖典'], ['廣義角聖典', '廣義角三角比聖典'], ['解三角形聖典', '解三角形聖典']]) {
    await list.getByRole('button', { name }).click();
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    await page.getByRole('button', { name: '✕', exact: true }).click();
  }
  await list.getByRole('button', { name: /^Lv\.1 / }).click();
  await checkLevel(page, 1, 0);
  await page.close();
  console.log('無 WebGL 的劇情模式選關、鎖定條件與三座聖典通過');
}

async function checkPreferences() {
  const page = await openGame({ saveData: true, deviceScaleFactor: 3 });
  const previous = { bgmEnabled: true, bgmVolume: 0.35, sfxEnabled: false, sfxVolume: 0.65 };
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(prefs => {
    localStorage.setItem('trig_audio_prefs_v1', JSON.stringify(prefs));
    localStorage.setItem('trig_reduced_motion_v1', '1');
  }, previous);
  await page.reload();
  const open = page.getByLabel('聲音細部設定');
  const classroom = page.getByLabel('教室模式', { exact: true });
  await open.click();
  assert.equal(await page.getByLabel('減少動態效果').count(), 0);
  await page.locator('[data-motion="full"]').waitFor();
  assert.ok(!await classroom.isChecked());
  await classroom.check();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('[data-motion="reduced"]').waitFor();
  await page.evaluate(() => localStorage.setItem('trig_reduced_motion_v1', '0'));
  await page.reload();
  await open.click();
  await page.locator('[data-motion="reduced"]').waitFor();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('[data-motion="full"]').waitFor();
  assert.ok(await classroom.isChecked());
  assert.ok(await page.getByLabel('背景音樂音量').isDisabled());
  await classroom.uncheck();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.trig_audio_prefs_v1)), { ...previous, classroomMode: false });
  await page.locator('.preferences').getByRole('button', { name: '確認', exact: true }).click();
  await page.getByText('空白冒險日誌').first().click();
  await page.getByText('休閒模式', { exact: true }).click();
  const canvas = page.locator('main canvas');
  await canvas.waitFor();
  const ratio = await canvas.evaluate(el => el.width / el.clientWidth);
  assert.ok(ratio <= 1.25 && ratio >= 0.99, '省流量模式繪圖倍率 ' + ratio);
  await page.close();
  console.log('舊聲音偏好、教室模式、系統動態偏好切換及高像素密度省流量模式通過');
}

async function checkSaves() {
  const page = await openGame({ mapDelay: web ? 2800 : 0 });
  await page.evaluate(() => {
    localStorage.removeItem('trig_save_slots_v1');
    localStorage.setItem('trig_grandline_v1', JSON.stringify({
      name: '測試旅人', stars: { 1: 1, 2: 1, 3: 1 }, highScores: { 1: 500 },
      seenStoryFlags: { intro: true, shrine1Hint: true }
    }));
  });
  await page.reload();
  await page.getByLabel('進入冒險日誌 1').click();
  await page.getByRole('button', { name: /略過/ }).click();
  await page.waitForFunction(() => JSON.parse(localStorage.trig_save_slots_v1).slots[1].collectedPuzzles.includes(1));
  const slot = await page.evaluate(() => JSON.parse(localStorage.trig_save_slots_v1).slots[1]);
  assert.equal(slot.highScores[1], 500);
  assert.equal(slot.name, '測試旅人');
  assert.deepEqual(slot.collectedPuzzles, [1]);

  await page.evaluate(() => localStorage.setItem('trig_save_slots_v1', '{invalid'));
  await page.reload();
  await page.getByRole('alert').waitFor();
  assert.equal(await page.evaluate(() => localStorage.trig_save_slots_v1), '{invalid');
  await page.close();
  console.log('舊日誌轉入、拼圖演出及存檔、損壞資料保護通過');
}

async function checkFinale(full = false) {
  const page = await openGame({ debug: true, mapDelay: web ? 1400 : 0 });
  await page.getByText('🛠️ Debug').dispatchEvent('click');
  await page.getByRole('button', { name: /測試跨橋煙火結局/ }).dispatchEvent('click');
  if (full) {
    const claim = page.getByRole('button', { name: /領取聖域通關證書/ });
    await claim.waitFor({ timeout: 150000 });
    const credits = page.locator('[data-finale-credits]');
    await credits.getByText('數學工具素養研推團隊', { exact: true }).waitFor({timeout:32000});
    await page.mouse.click(200, 250);
    await credits.getByText('國教署 高中數學學科中心', { exact: true }).waitFor({timeout:32000});
    await claim.click();
  } else {
    await page.getByRole('button', { name: /略過/ }).click();
  }
  const download = page.getByText('下載證書圖片（PNG）', { exact: true });
  await download.waitFor();
  await page.getByText('關於與致謝', {exact:true}).last().click();
  await page.getByRole('dialog').getByLabel('關閉關於與致謝').click();
  await download.waitFor();
  if (full) {
    const [png] = await Promise.all([page.waitForEvent('download'), download.click()]);
    assert.ok(png.suggestedFilename().includes('尋弦紀・三角比聖域'));
    assert.equal(await png.failure(), null);
  }
  await page.close();
  console.log(full ? '完整煙火結局、點擊夜空、領取證書通過' : '從首頁載入結局、略過及顯示證書通過');
}

async function checkFailedDownload() {
  const boot = await openGame({ fail: 'game' });
  await boot.getByText('遊戲載入失敗，請檢查網路後重試。').waitFor();
  await boot.getByRole('button', { name: '重新載入' }).waitFor();
  await boot.close();
  const requests = [];
  const page = await openGame({ noWebGL: true, fail: 'sea1', saveData: true, requests });
  await page.getByText('空白冒險日誌').first().click();
  await page.getByText('休閒模式', { exact: true }).click();
  const list = page.getByLabel('關卡清單');
  await list.waitFor();
  assert.ok(!requests.some(name => name.startsWith('sea')));
  await list.getByRole('button', { name: /^Lv\.1 / }).click();
  await page.getByRole('alert').filter({ hasText: '載入失敗' }).waitFor();
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await list.waitFor();
  await list.getByRole('button', { name: /^Lv\.7 / }).click();
  await checkLevel(page, 7, 0);
  await page.close();
  console.log('節省流量、下載失敗返回及其他聖域進關通過');
}

try {
  if (process.argv.includes('--progress')) {
    await checkProgress(browser);
  } else if (process.argv.includes('--touch')) {
    await checkTouchAndCredits();
  } else if (process.argv.includes('--layout')) {
    await checkWideLayout();
  } else if (process.argv.includes('--finale')) {
    await checkFinale(true);
  } else {
    if (web) await checkAudio(browser);
    else await checkProgress(browser);
    await checkMap();
    await checkSimpleMap();
    await checkPreferences();
    await checkSaves();
    await checkFinale();
    if (web) await checkFailedDownload();
    await checkTouchAndCredits();
    await checkAllLevels();
    if (!web) await checkWideLayout();
  }
} finally {
  await browser.close();
  if (errors.length) throw new AggregateError(errors, '瀏覽器錯誤');
}
console.log('所有測試通過');
