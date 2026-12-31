import { checkProgress } from './progress.mjs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { checkAudio } from './audio.mjs';
import { matchRelation } from './relations.mjs';
import { solve6, value6 } from './level06.mjs';
import { region7 } from './level07.mjs';
import { playLevel8 } from './level08.mjs';
import { playLevel9 } from './level09.mjs';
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
      assert.doesNotMatch(await page.locator('#root').textContent(), /√/, '有未排版的根號 Lv.'+level+' P'+phase);
    }
    console.log('Lv.1–18 P' + phase + ' 通過');
  }
  await page.close();
}

// 從畫面上的線段比例和題目數字求解，驗證實際圖形、選項及計分能一起走完九題。
async function checkUnknownSides(page) {
  const board = page.locator('[data-board="main"]');
  const heading = page.locator('[data-lesson] > div').first();
  const choices = page.locator('[data-coach="lv3-btn"] button');
  for (let n = 1; n <= 9; n++) {
    if (n === 4) await page.setViewportSize({width:320,height:568});
    if (n === 6) await page.setViewportSize({width:1024,height:768});
    if (n === 7) await page.setViewportSize({width:568,height:320});
    if (n === 9) await page.setViewportSize({width:768,height:1024});
    await board.locator('line.unknown-edge').waitFor({state:'attached'});
    const title = await heading.innerText();
    const condition = await page.locator('[data-side-condition]').allTextContents();
    if (n <= 7) assert.equal(condition.length,0);
    else assert.match(condition[0],n === 8 ? /−/ : /\+/);
    const answer = await board.evaluate((el,clue) => {
      const target = el.querySelector('line.unknown-edge').getTotalLength();
      const other = el.querySelector('line[stroke="#1e3a8a"]');
      const length = other.getTotalLength();
      const given = clue ? Number(clue.split('＝')[1]) : Number(other.parentElement.querySelector('text').textContent);
      const reference = !clue ? length : clue.includes('−') ? Math.abs(target-length) : target+length;
      return String(Math.round(given * target / reference));
    },condition[0]);
    assert.equal(await choices.count(),4);
    await choices.filter({hasText:new RegExp('^'+answer+'$')}).tap();
    const feedback = page.locator('[data-hint="success"]');
    await feedback.waitFor();
    await page.getByLabel('已獲 ' + Math.floor(n / 3) + ' 顆星').waitFor();
    assert.equal(await heading.innerText(),title,'第 '+n+' 題提前切換標題');
    await page.waitForTimeout(300); // 答對後 260 ms 內忽略連點。
    const tip = await feedback.boundingBox();
    const clue = await page.locator('[data-coach="lv3-clue"]').boundingBox();
    const button = await choices.first().boundingBox();
    assert.ok(tip.y >= clue.y + clue.height && tip.y + tip.height <= button.y,
      '第 '+n+' 題的解題提示與線索或選項重疊');
    await board.tap();
    await feedback.waitFor({state:'detached'});
  }
  await page.getByLabel('本次作答紀錄').getByText('本次完成 9 題').waitFor();
  await page.setViewportSize({width:568,height:320});
  console.log('第 03 關九題觸控、兩邊和差、星等門檻與結算通過');
}

// 從可操作的滾輪和聖印讀題，兩個版本分別選不同分支，追蹤每次實際開鎖的組合。
async function checkTempleWheels(page) {
  const board = page.locator('[data-board="main"]');
  const wheels = page.locator('[data-drum]');
  const seal = page.locator('[data-coach="lv4-unlock"]');
  const heading = page.locator('[data-lesson] > div').first();
  const feedback = page.locator('[data-hint="success"]');
  const values = { '1/2':0.5, '√2/2':Math.SQRT1_2, '√3/2':Math.sqrt(3)/2, '√3/3':1/Math.sqrt(3), '1':1, '√3':Math.sqrt(3) };
  const answers = [];
  const free = [2,3,5];
  for (let n=1; n<=9; n++) {
    if (n===1) await page.setViewportSize({width:320,height:568});
    if (n===4) await page.setViewportSize({width:768,height:1024});
    if (n===6) await page.setViewportSize({width:568,height:320});
    if (n===9) await page.setViewportSize({width:1024,height:768});
    const title = await heading.innerText();
    assert.ok(title.startsWith(['邊長實景','輪廓心算','盲鎖熟記'][Math.floor((n-1)/3)]));
    assert.equal(await board.locator('[data-coach="lv4-tri"]').count(), n<=6 ? 1 : 0);
    assert.equal(await board.locator('circle').count(), n<=3 ? 3 : 0);
    const value = (await seal.getAttribute('aria-label')).split('目標值 ')[1];
    const movable = await wheels.evaluateAll(els=>els.map(el=>!!el.querySelector('button')));
    const initial = await page.locator('[data-coach="lv4-eq"] > div > span').first().innerText();
    const [,f,d] = initial.match(/^(sin|cos|tan)\((\d+)°\)$/);
    const options = ['sin','cos','tan'].flatMap(func=>[30,45,60].map(deg=>[func,deg]))
      .filter(([func,deg])=>(movable[0] || f===func) && (movable[1] || +d===deg)
        && Math.abs(Math[func](deg*Math.PI/180)-values[value])<1e-8);
    assert.equal(options.length,free.includes(n) ? 2 : 1);
    if (free.includes(n) || n===9) assert.deepEqual(movable,[true,true]);
    const [func,deg] = options[free.includes(n) ? (free.indexOf(n)+Number(web))%2 : 0];
    if (n>=6 && n<=8) {
      const [previous,angle] = answers[free[n-6]-1];
      assert.equal(func,previous==='sin'?'cos':'sin');
      assert.equal(deg,90-angle);
    }
    answers.push([func,deg]);
    for (const [i,from,to] of [[0,f,func],[1,d+'°',deg+'°']]) {
      if (from!==to) await wheels.nth(i).locator('button').filter({hasText:to}).tap();
    }
    await seal.tap();
    await feedback.waitFor();
    await page.getByLabel('已獲 '+Math.floor(n/3)+' 顆星').waitFor();
    assert.equal(await heading.innerText(),title);
    assert.equal(await board.locator('circle').count(),3);
    await page.waitForTimeout(330);
    const tip = await feedback.boundingBox();
    const diagram = await board.locator(':scope > svg').boundingBox();
    assert.ok(diagram.y+diagram.height<=tip.y+1,'第 '+n+' 題回饋遮擋圖形');
    await board.tap();
    await feedback.waitFor({state:'detached'});
  }
  assert.equal(new Set(answers.map(String)).size,9);
  await page.getByLabel('本次作答紀錄').getByText('首次答對 9 題').waitFor();
  await page.setViewportSize({width:568,height:320});
  console.log('第 04 關九組特殊角、雙解選擇、三次跨階段互補、圖形、星等與結算通過');
}

async function checkRelations(page) {
  const board = page.locator('[data-board="main"]');
  const left = board.locator('[data-coach="lv5-left"] button');
  const right = board.locator('[data-coach="lv5-right"] button');
  const heading = page.locator('[data-lesson] > div').first();
  const panel = page.locator('.lv5-panel');
  const hint = panel.getByRole('status');
  const resize = async (width, height) => {
    await page.setViewportSize({width, height});
    // HUD 的愛心圖示也會隨橫直向切換大小，待版面穩定後再量測。
    await page.locator('[data-coach="hud-stars"]').evaluate(async hud => {
      const animations = hud.getAnimations({subtree:true}).filter(a=>a.effect.getTiming().iterations !== Infinity);
      await Promise.allSettled(animations.map(a=>a.finished));
    });
  };
  const fit = async () => {
    const overflow = await page.locator('[data-board] .overflow-y-auto, [data-board] button, .matched-equation, .lv5-panel, .lv5-preview, .lv5-expression, .lv5-chain')
      .evaluateAll(items => items.filter(e=>e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1).map(e=>e.innerText));
    assert.deepEqual(overflow, [], '卡片或提示溢出 ' + JSON.stringify(page.viewportSize()) + ' ' + overflow);
  };
  for (let phase = 0; phase < 3; phase++) {
    await left.first().waitFor();
    const title = await heading.innerText();
    assert.equal(await left.count(), 3);
    assert.equal(await right.count(), 6);
    if (phase === 1) await resize(768,1024);
    if (phase === 2) await resize(320,568);
    await fit();
    for (let i = 0; i < 3; i++) {
      const expression = await left.first().getAttribute('aria-label');
      const labels = await right.evaluateAll(cards=>cards.map(c=>c.getAttribute('aria-label')));
      const answer = matchRelation(expression, labels);
      const option = label => right.nth(labels.indexOf(label));
      if (phase === 2 && i === 0) {
        const [wrong1, wrong2] = labels.filter(label=>label !== answer);
        const lives = page.locator('[aria-label^="剩餘愛心"]');
        const count = () => lives.evaluate(el=>Number(el.ariaLabel.split(' ').pop()));
        const before = await count();
        await left.first().tap();
        await option(wrong1).tap();
        await hint.waitFor();
        await page.waitForTimeout(650);
        const guide = page.getByText('知道了 ✓',{exact:true});
        if (await guide.isVisible()) await guide.tap();
        assert.equal(await count(), before-1);
        assert.equal(await hint.locator('.lv5-chain').count(), 0);
        assert.ok((await hint.innerText()).length > 5);
        await option(wrong1).tap();
        assert.ok(await left.first().isDisabled());
        await option(wrong1).tap();
        await left.first().tap();
        assert.ok(await option(wrong1).isDisabled());
        await option(wrong2).tap();
        const chain = hint.locator('.lv5-chain');
        await chain.waitFor();
        assert.ok((await chain.getAttribute('aria-label')).endsWith(' = ' + answer));
        await page.waitForTimeout(450);
        assert.equal(await count(), before-1);
        await fit();
        const rect = await hint.boundingBox();
        assert.ok(rect.y+rect.height <= (await board.boundingBox()).y);
        await resize(568,320);
        await fit();
      }
      const correct = option(answer);
      if (i === 1) { await correct.tap(); await left.first().tap(); }
      else { await left.first().tap(); await correct.tap(); }
      await board.locator('.matched-equation').nth(i).waitFor();
      await fit();
      assert.equal(await heading.innerText(), title);
      if (i === 2) {
        await page.getByLabel('已獲 '+(phase+1)+' 顆星').waitFor();
        assert.ok((await panel.innerText()).includes(answer), '換波前保留完整等式');
      }
    }
  }
  const results = page.getByLabel('本次作答紀錄');
  await results.getByText('首次答對 8 題').waitFor();
  await results.getByText('訂正完成 1 題').waitFor();
  console.log('第 05 關九題雙向配對、分層提示、錯配鎖定、愛心、排版與結算通過');
}

async function checkLevel6(page) {
  const board = page.locator('.lv6-board');
  const clue = page.locator('[data-coach="lv6-clue"]');
  const options = page.locator('.lv6-options button');
  const cards = page.locator('.lv6-pairs button');
  const heading = page.locator('[data-lesson] > div').first();
  const coach = page.locator('[data-coach-card]');
  const edge = role => board.getByRole('button',{name:new RegExp('^'+({opp:'對邊',adj:'鄰邊',hyp:'斜邊'})[role])});
  const closeGuide = async () => {
    await coach.getByText('跳過',{exact:true}).tap();
    await coach.waitFor({state:'hidden'});
  };
  const sizes = [[390,844],[320,568],[768,1024],[320,568],[568,320],[1024,768],[320,568],[568,320],[390,844]];
  const fit = async () => {
    const overflow = await page.locator('.lv6-lesson,.lv6-board,.lv6-task,.lv6-lesson button,.lv6-pairs,.lv6-options,.lv6-pair-row')
      .evaluateAll(nodes=>nodes.filter(e=>(!e.matches('.lv6-edge') && (e.scrollHeight>e.clientHeight+2 || e.scrollWidth>e.clientWidth+2)) ||
        e.getBoundingClientRect().bottom>innerHeight+1).map(e=>e.className+' '+e.innerText));
    assert.deepEqual(overflow,[],'第 06 關內容超出畫面 '+JSON.stringify(page.viewportSize())+' '+overflow);
  };
  for (let n=1;n<=9;n++) {
    const [width,height] = sizes[n-1];
    await page.setViewportSize({width,height});
    await page.waitForTimeout(360);
    if (n===7) await closeGuide();
    const title = await heading.innerText();
    assert.ok(title.includes('第 '+n+' / 9 題'));
    const func = (await clue.innerText()).match(/sin|cos|tan/)[0];
    const ratio = n<=6 ? (await clue.locator('button').allTextContents()).join('/') :
      await clue.getByRole('math').getAttribute('aria-label');
    const [x,y='1'] = ratio.split('/');
    const {a,b,z,targets,answers} = solve6(func,x,y);
    await fit();
    if (n<=6) {
      assert.equal(await board.locator('.lv6-edge').count(),3);
      assert.equal(await options.count(),0);
      if (n===2) {
        await clue.locator('button').last().tap();
        await edge(b).tap();
        await edge(a).tap();
      } else {
        await edge(a).tap();
        await edge(b).tap();
      }
      await options.first().waitFor();
      if (n===4) await closeGuide();
      const labels = await options.evaluateAll(nodes=>nodes.map(e=>e.ariaLabel.split(' ')[1]));
      assert.equal(labels.length,5);
      const correct = labels.findIndex(v=>Math.abs(value6(v)-z)<1e-8);
      assert.notEqual(correct,-1);
      if (n===4) {
        await options.nth((correct+1)%5).tap();
        assert.ok(await options.nth((correct+1)%5).isDisabled());
        await page.locator('.lv6-task [data-hint]').waitFor();
        await page.getByLabel('剩餘愛心 4').waitFor();
      }
      await fit();
      await options.nth(correct).tap();
      const slots = page.locator('.lv6-targets button');
      assert.equal(await slots.count(),4);
      for (const f of targets) {
        for (const role of {sin:['opp','hyp'],cos:['adj','hyp'],tan:['opp','adj']}[f]) await edge(role).tap();
      }
      assert.equal(await page.locator('.lv6-targets button[data-filled="true"]').count(),4);
    } else {
      assert.equal(await board.locator('.lv6-figure,polygon,line').count(),0);
      const pairs = await cards.evaluateAll(nodes=>nodes.map(e=>e.ariaLabel.split('，').map(t=>t.split(' = ')[1])));
      assert.equal(pairs.length,4);
      const correct = pairs.findIndex(p=>p.every((v,i)=>Math.abs(value6(v)-answers[i])<1e-8));
      assert.notEqual(correct,-1);
      if (n===7) {
        const lives = page.locator('[aria-label^="剩餘愛心"]');
        const previous = Number((await lives.getAttribute('aria-label')).split(' ').pop());
        for (let offset=1;offset<=2;offset++) {
          const wrong = cards.nth((correct+offset)%4);
          await wrong.tap();
          assert.ok(await wrong.isDisabled());
          await page.locator('.lv6-footer [data-hint="hint"]').waitFor();
          await page.waitForTimeout(620);
          const guide = page.getByText('知道了 ✓',{exact:true});
          if (await guide.isVisible()) await guide.tap();
          await page.getByLabel('剩餘愛心 '+(previous-1)).waitFor();
          await fit();
        }
      }
      await cards.nth(correct).tap();
    }
    const done = page.locator('.lv6-success');
    await done.waitFor();
    await page.getByLabel('已獲 '+Math.floor(n/3)+' 顆星').waitFor();
    assert.equal(await heading.innerText(),title);
    await page.waitForTimeout(300);
    await fit();
    await done.tap();
    await done.waitFor({state:'detached'});
  }
  const results = page.getByLabel('本次作答紀錄');
  await results.getByText('首次答對 7 題').waitFor();
  await results.getByText('訂正完成 2 題').waitFor();
  await page.setViewportSize({width:568,height:320});
  console.log('第 06 關九題觸控、自行標邊、根式第三邊、無圖雙比值、誘答鎖定及結算通過');
}

async function checkLevel7(page) {
  const board = page.locator('[data-coach=lv7-canvas]');
  const result = page.locator('.lv7-result');
  const lock = page.locator('[data-coach=lv7-lock-btn]');
  const hint = page.locator('.lv7-note [data-hint]');
  const lives = () => page.locator('[aria-label^="剩餘愛心"]').evaluate(el=>Number(el.ariaLabel.split(' ').pop()));
  const zone = key => board.locator('[data-zone="'+key+'"]');
  const step = delta => page.getByLabel((delta>0?'增加 ':'減少 ')+Math.abs(delta)+' 度',{exact:true}).tap();
  const sizes = [[390,844],[320,568],[768,1024],[568,320],[390,844],[320,568],[568,320],[320,568],[1024,768]];
  const log = [];
  let echoes = 0;
  const fit = async () => {
    const overflow = await page.locator('.lv7-lesson,.lv7-controls,.lv7-result,[data-angle-steps],[data-angle-steps] button,[data-coach=lv7-target]')
      .evaluateAll(nodes=>nodes.filter(e=>e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1 ||
        e.getBoundingClientRect().bottom>innerHeight+1).map(e=>e.innerText));
    assert.deepEqual(overflow,[],JSON.stringify(page.viewportSize())+' '+overflow);
  };
  async function rotate(deg) {
    const box = await board.locator('svg').boundingBox();
    const radius = Math.min(box.width,box.height)*212/540;
    const move = angle => page.mouse.move(box.x+box.width/2+radius*Math.cos(angle*Math.PI/180),
      box.y+box.height/2-radius*Math.sin(angle*Math.PI/180));
    await move(0);
    await page.mouse.down();
    const steps = Math.ceil(Math.abs(deg)/80);
    for (let i=1; i<=steps; i++) await move(deg*i/steps);
    await page.mouse.up();
  }
  async function checkError(previous, cost) {
    await hint.waitFor();
    if (cost) {
      await page.waitForTimeout(640);
      const guide = page.getByText('知道了 ✓',{exact:true});
      if (await guide.isVisible()) await guide.tap();
    }
    assert.equal(await lives(), previous-cost);
    await fit();
  }
  for (let n=1;n<=9;n++) {
    const [width,height] = sizes[n-1];
    await page.setViewportSize({width,height});
    if (n===4 || n===7) await page.locator('[data-coach-card]').getByText('跳過',{exact:true}).tap();
    await page.waitForTimeout(380);
    const target = parseInt(await page.locator('[data-lv7-angle]').textContent(),10);
    log.push(target);
    const key = region7(target);
    const wrongAxis = n===6;
    await fit();
    if (n>3) {
      assert.equal(await board.getByRole('button').count(),8);
      assert.equal(await board.locator('[data-coach=lv7-dial]').count(),0);
      await zone(wrongAxis ? {xp:'xn',xn:'xp',yp:'yn',yn:'yp'}[key] : key).tap();
    }
    const turns = Math.trunc(target/360);
    const fine = n===1 || n===4 || n===8;
    const residual = n>6 ? target%360 : target;
    await rotate(residual - (fine ? 5 : 0));
    if (n===7) {
      const prev = await lives();
      await lock.tap();
      await checkError(prev,1);
      assert.match(await hint.innerText(),/圈/);
    }
    if (n>6) {
      for (let i=0;i<Math.abs(turns);i++) await step(Math.sign(turns)*360);
    }
    if (fine) {
      const prev = await lives();
      await lock.tap();
      await checkError(prev,0);
      assert.match(await hint.innerText(),/微調/);
      await step(5);
    }
    await fit();
    assert.ok((await lock.innerText()).includes(target+'°'),'未轉到 '+target+'°，實際 '+await lock.innerText());
    const before = await lives();
    await lock.tap();
    if (n<=3) {
      assert.equal(await board.getByRole('button').count(),5);
      await zone(key).tap();
    } else if (wrongAxis) {
      await checkError(before,1);
      await zone(key).tap();
      await lock.tap();
    }
    await result.waitFor();
    await page.getByLabel('已獲 '+Math.floor(n/3)+' 顆星').waitFor();
    await page.waitForTimeout(n===9 ? 950 : 350);
    await fit();
    if (await result.locator('[data-echo]').count()) {
      const shared = log.filter(d=>(d-target)%360===0);
      assert.equal(shared.length,3);
      assert.deepEqual(await board.locator('[data-echo-path]').evaluateAll(paths=>paths.map(e=>Number(e.dataset.echoPath))), shared);
      assert.deepEqual((await result.locator('[data-echo]').innerText()).match(/-?\d+°/g),shared.map(d=>d+'°'));
      echoes++;
    }
    if (n%2) await result.tap();
    else await board.tap();
    await result.waitFor({state:'detached'});
  }
  assert.equal(echoes,1);
  const results = page.getByLabel('本次作答紀錄');
  await results.getByText('首次答對 7 題').waitFor();
  await results.getByText('訂正完成 2 題').waitFor();
  await page.setViewportSize({width:568,height:320});
  console.log('第 07 關九題旋轉、五區轉八區、半軸重選、微調免扣心、整圈、同界角及定格結算通過');
}

async function checkTouchAndCredits() {
  const page = await openGame({ debug:true, touch:true });
  await page.setViewportSize({ width:320, height:568 });
  await page.getByText('關於與致謝', {exact:true}).click();
  const dialog = page.getByRole('dialog');
  const row = name => dialog.getByText(name, {exact:true}).locator('..');
  await row('製作與教學設計').getByText('國教署 高中數學學科中心 工具素養研推團隊', {exact:true}).waitFor();
  await row('製作工具').getByText('VS Code ／ Antigravity ／ Gemini ／ Codex', {exact:true}).waitFor();
  assert.equal(await row('特別感謝').textContent(),'特別感謝完成這趟幾何旅程的你');
  assert.ok(await dialog.locator('.credits-sheet').evaluate(el=>el.scrollWidth<=el.clientWidth));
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
  await play(3);
  await checkUnknownSides(page);
  await play(4);
  await checkTempleWheels(page);
  await play(5);
  await checkRelations(page);
  await play(6);
  await checkLevel6(page);
  await play(7);
  await page.getByLabel('增加 5 度').tap();
  await page.locator('[data-coach="lv7-lock-btn"]').filter({hasText:'（5°）'}).waitFor();
  await page.getByLabel('減少 5 度').tap();
  await page.locator('[data-coach="lv7-lock-btn"]').filter({hasText:'（0°）'}).waitFor();
  await checkLevel7(page);
  await play(8);
  await playLevel8(page);
  await play(9);
  await playLevel9(page);
  const center = selector => page.locator(selector).evaluate(el => {
    const r=el.getBoundingClientRect();
    return [r.x+r.width/2,r.y+r.height/2];
  });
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
  for (const [name, title, tabs] of [
    ['銳角聖典', '銳角三角比聖典', [3,4,6]],
    ['廣義角聖典', '廣義角三角比聖典', [4,5]],
    ['解三角形聖典', '解三角形聖典', [2,3,5]]
  ]) {
    await list.getByRole('button', { name }).click();
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    for (const tab of tabs) {
      await page.getByRole('button', { name: new RegExp('^'+tab+'\\.') }).click();
      if (name==='解三角形聖典' && tab===2) await page.getByText('r = 2', {exact:true}).click();
      if (name==='解三角形聖典' && tab===5) await page.getByText('C = 60°', {exact:true}).click();
      const roots = page.locator('.math-root');
      assert.ok(await roots.count(), name+' 分頁 '+tab+' 缺少根式');
      assert.doesNotMatch(await page.locator('#root').textContent(), /√/, name+' 分頁 '+tab+' 有未排版的根號');
      const labels = page.locator('svg g[role="math"][aria-label*="√"]');
      if (name==='銳角聖典' && tab===4) assert.equal(await labels.count(),2);
      if (tab===5) assert.equal(await labels.count(),1);
      if (name==='解三角形聖典' && tab===2) {
        assert.equal(await roots.first().evaluate(el=>el.parentElement.textContent),'3','√3 前不應有多餘的 1');
      }
    }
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
    await credits.getByText('國教署 高中數學學科中心 工具素養研推團隊', { exact: true }).waitFor({timeout:32000});
    await credits.getByText('製作與教學設計', { exact: true }).waitFor();
    await page.mouse.click(200, 250);
    await credits.getByText('特別感謝', { exact: true }).waitFor({timeout:32000});
    assert.ok((await credits.innerText()).includes('完成這趟幾何旅程的你'));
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
