import assert from 'node:assert/strict';

function value(label) {
  const match = /^(-?)(\d*)(?:√(\d+))?$/.exec(label);
  assert.ok(match && (match[2] || match[3]),label);
  return (match[1] ? -1 : 1)*Number(match[2] || 1)*Math.sqrt(Number(match[3] || 1));
}

export function verifyLevel9({ buildLevel9Deck, level9Thresholds }) {
  assert.deepEqual(level9Thresholds,[3,6,9]);
  const roots = new Set(), axes = new Set(), starts = new Set();
  const combos = Array.from({length:9},()=>new Set());
  for (let run=0;run<10000;run++) {
    const deck = buildLevel9Deck();
    assert.equal(deck.length,9);
    const [a,b,c,d,e,f] = deck;
    starts.add(a.xNum);
    assert.ok(a.xNum>0 && a.yNum>0 && a.rNum===5);
    assert.deepEqual([b.xNum,b.yNum,c.xNum,c.yNum],[-a.xNum,a.yNum,-a.xNum,-a.yNum]);
    assert.deepEqual([d.xNum,d.yNum],[a.yNum,-a.xNum]);
    assert.ok(e.rVal.includes('√'));
    assert.ok(!f.xNum || !f.yNum);
    axes.add([f.xVal,f.yVal].join());
    assert.equal(new Set(deck.map(q=>[q.xVal,q.yVal].join())).size,9);
    assert.equal(new Set(deck.slice(3).map(q=>q.quad)).size,5);
    for (const start of [0,3,6]) {
      assert.deepEqual(deck.slice(start,start+3).map(q=>q.spec.func).sort(),['cos','sin','tan']);
    }
    const final = deck.slice(6);
    assert.deepEqual(final.map(q=>q.rNum).sort(),[2,3,4]);
    assert.equal(new Set(final.map(q=>q.x2/q.y2)).size,3);
    for (const [i,q] of deck.entries()) {
      const {func,numKey,denKey} = q.spec;
      combos[i].add(func);
      assert.equal(q.number,i+1);
      assert.equal(q.phase,Math.floor(i/3));
      if (i>0) assert.notEqual(func,deck[i-1].spec.func);
      const x = value(q.xVal), y = value(q.yVal), r = value(q.rVal);
      const values = {x,y,r};
      assert.ok(Math.abs(x-q.xNum)<1e-10 && Math.abs(y-q.yNum)<1e-10);
      assert.ok(Math.abs(r-Math.hypot(x,y))<1e-10 && Math.abs(q.rNum-r)<1e-10);
      assert.ok(Math.abs(x*x-q.x2)<1e-10 && Math.abs(y*y-q.y2)<1e-10);
      assert.equal(q.quad, x*y===0 ? 0 : x>0 ? (y>0?1:4) : (y>0?2:3));
      assert.equal(numKey+denKey,{sin:'yr',cos:'xr',tan:'yx'}[func]);
      assert.notEqual(values[denKey],0);
      assert.ok(Math.abs(values[numKey]/values[denKey]-Math[func](Math.atan2(y,x)))<1e-10);
      if (i<6) assert.ok(Number.isInteger(x) && Number.isInteger(y));
      else {
        assert.ok(q.xVal.includes('√') || q.yVal.includes('√'));
        roots.add([q.xVal.replace('-',''),q.yVal.replace('-','')].join(','));
      }
      if (i<3) assert.equal(q.rOptions.length,0);
      else {
        const options = q.rOptions.map(value);
        assert.equal(options.length,4);
        assert.equal(new Set(options.map(v=>v.toFixed(8))).size,4);
        assert.ok(q.rOptions.includes(q.rVal));
        assert.equal(options.filter(v=>Math.abs(v-r)<1e-10).length,1);
      }
    }
  }
  assert.ok(combos.every(s=>s.size===3));
  assert.equal(starts.size,2);
  assert.equal(axes.size,4);
  assert.equal(roots.size,10);
  console.log('09 關 10,000 輪九題，逐階段三函數、鏡射、半軸、十組根式坐標、動徑及比值通過');
}

// 由畫面上已知的 P、函數和選項獨立作答，包含重試、分母先填與切換畫面方向。
export async function playLevel9(page, capture, relax = false) {
  const board = page.locator('.lv9-board');
  const heading = page.locator('.lv9-lesson > div').first();
  const position = page.locator('.lv9-point');
  const slot = page.locator('.lv9-slots');
  const tag = key=>board.locator('[data-lv9-tag='+key+']');
  const hint = page.locator('.lv9-note [data-hint]');
  const solved = page.locator('.lv9-solved');
  const lives = () => page.locator('[aria-label^="剩餘愛心"]').evaluate(el=>Number(el.ariaLabel.split(' ').pop()));
  const sizes = [[568,320],[320,568],[390,844],[768,1024],[844,390],[320,568],[568,320],[320,568],[1024,768]];
  const funcs = [];
  const fit = async()=>{
    const bad = await page.locator('.lv9-lesson,.lv9-prompt,.lv9-ratio,.lv9-solved,.lv9-footer,.lv9-slots button,.lv9-tag')
      .evaluateAll(els=>els.filter(el=>{
        const r=el.getBoundingClientRect();
        // 標籤的透明觸控區向外擴張 5px。實際文字須完整落在可見框內。
        if (el.hasAttribute('data-lv9-tag')) {
          const range=document.createRange();
          range.selectNodeContents(el);
          const text=range.getBoundingClientRect(),board=el.closest('[data-board]').getBoundingClientRect();
          return text.left<r.left || text.right>r.right || text.top<r.top || text.bottom>r.bottom ||
            r.left<board.left || r.right>board.right || r.top<board.top || r.bottom>board.bottom;
        }
        return el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1 ||
          r.left < -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1;
      }).map(el=>[el.className,el.scrollWidth,el.clientWidth,el.scrollHeight,el.clientHeight]));
    assert.deepEqual(bad,[],JSON.stringify(page.viewportSize())+' 坐標或算式超出畫面 '+JSON.stringify(bad));
  };
  for (let n=1;n<=9;n++) {
    const [width,height] = sizes[n-1];
    await page.setViewportSize({width,height});
    await heading.filter({hasText:'第 '+n+' / 9 題'}).waitFor();
    if (n===4 || n===7) await page.locator('[data-coach-card]').getByText('跳過',{exact:true}).tap();
    await page.waitForTimeout(390);
    const func = (await page.locator('[data-lv9-func]').innerText()).split(' ')[0];
    funcs.push(func);
    const coords = (await position.getAttribute('aria-label')) || await position.innerText();
    const [xl,yl] = coords.slice(2,-1).split(', ');
    const x = value(xl), y = value(yl), r = Math.hypot(x,y);
    if (n>=7) assert.ok(coords.includes('√') && Math.abs(Math.round(r)-r)<1e-9);
    const grid = await board.locator('svg[data-coach]').boundingBox();
    const step = 204 / Math.ceil(Math.max(Math.abs(x),Math.abs(y)));
    const px = 270+x*step, py = 270-y*step;
    if (n<=3) {
      const gx = grid.x+px/540*grid.width, gy = grid.y+py/540*grid.height;
      if (n===1) {
        const dot = page.locator('[data-coach=lv10-target-dot]');
        const b = await dot.boundingBox();
        await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
        await dot.waitFor({state:'detached'});
      } else if (n===2) {
        const chip = await position.boundingBox();
        await page.mouse.move(chip.x+chip.width/2,chip.y+chip.height/2);
        await page.mouse.down();
        await page.mouse.move(gx,gy,{steps:5});
        await page.mouse.up();
      } else {
        await page.touchscreen.tap(grid.x+grid.width/2+grid.width/10,grid.y+grid.height/2);
        await hint.waitFor();
        await page.touchscreen.tap(gx,gy);
      }
      if (!relax) assert.equal(await lives(),3);
    } else {
      const choices = page.locator('[data-coach=lv10-r-opts] button');
      await choices.first().waitFor();
      const opts = await choices.evaluateAll(nodes=>nodes.map(b=>b.ariaLabel.slice(4)));
      const correct = opts.findIndex(label=>Math.abs(value(label)-r)<1e-9);
      assert.equal(opts.length,4);
      assert.ok(correct>=0);
      await fit();
      await capture?.('options'+n);
      if (n===5 || n===8) {
        const previous = relax ? 0 : await lives();
        await choices.nth((correct+1)%4).tap();
        await hint.waitFor();
        await page.waitForTimeout(660);
        const guide = page.getByText('知道了 ✓',{exact:true});
        if (await guide.isVisible()) await guide.tap();
        if (!relax) assert.equal(await lives(),previous-1);
        assert.doesNotMatch(await hint.innerText(),/\d\.\d/);
        await capture?.('miss'+n);
      }
      await choices.nth(correct).tap();
    }
    await tag('x').waitFor();
    await slot.locator('[data-focus=true]').waitFor();
    const point = await board.locator('[data-lv9-point]').evaluate(el=>[el.cx.baseVal.value,el.cy.baseVal.value]);
    assert.ok(Math.hypot(point[0]-px,point[1]-py)<.001, 'P 點定位錯誤 '+coords);
    assert.equal(await tag('x').getAttribute('aria-label'),'x = '+xl);
    assert.equal(await tag('y').getAttribute('aria-label'),'y = '+yl);
    assert.ok(Math.abs(value((await tag('r').getAttribute('aria-label')).slice(4))-r)<1e-9);
    if (n===5 || n>=7) {
      const roots = board.locator('[data-lv9-tag] .math-root');
      assert.equal(await roots.count(),n===5 ? 1 : coords.match(/√/g).length);
      assert.ok(await roots.evaluateAll(nodes=>nodes.every(el=>{
        const bar=el.querySelector('svg').getBoundingClientRect();
        const label=el.closest('button').getBoundingClientRect();
        return bar.width>0 && bar.height>0 && bar.top>label.top && bar.bottom<label.bottom;
      })),'根號需完整顯示在標籤內 '+coords);
    }
    const overlap = await board.locator('[data-lv9-tag]').evaluateAll(nodes=>{
      const boxes = nodes.map(el=>el.getBoundingClientRect());
      return boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top));
    });
    assert.equal(overlap,false,'標籤重疊 '+coords);
    await fit();
    await capture?.('ready'+n);
    const [num,den] = {sin:'yr',cos:'xr',tan:'yx'}[func];
    if (n===8) {
      const previous = relax ? 0 : await lives();
      await tag(den).tap();
      await tag(num).tap();
      await hint.waitFor();
      await page.waitForTimeout(480);
      if (!relax) assert.equal(await lives(),previous,'同題不得重複扣心');
    }
    if (n===3) await slot.getByLabel('分母').tap();
    await tag(n===3 ? den : num).tap();
    await tag(n===3 ? num : den).tap();
    await solved.waitFor();
    assert.ok((await solved.getAttribute('aria-label')).startsWith(func+' θ = '+num+'/'+den+' = '));
    assert.ok((await heading.innerText()).includes('第 '+n+' / 9 題'));
    await page.getByLabel('已獲 '+Math.floor(n/3)+' 顆星').waitFor();
    await page.waitForTimeout(430);
    await fit();
    await capture?.('done'+n);
    if (n%2===0) await board.tap();
    else await page.locator('.lv9-next').tap();
  }
  for (const start of [0,3,6]) assert.deepEqual(funcs.slice(start,start+3).sort(),['cos','sin','tan']);
  const results = page.getByLabel('本次作答紀錄');
  await results.getByText('首次答對 7 題').waitFor();
  await results.getByText('訂正完成 2 題').waitFor();
  await page.setViewportSize({width:568,height:320});
  console.log('第 09 關九題拖點、單比值、根式坐標定位、答錯提示、星等與訂正結算通過');
}
