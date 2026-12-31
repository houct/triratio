import assert from 'node:assert/strict';

const ray = a => a - 360 * Math.floor(a/360);
const sector = a => Math.floor(ray(a)/90);

export function verifyLevel8({ buildLevel8Deck, level8Thresholds, angleLabel, turnLabel, explainMiss }) {
  assert.deepEqual(level8Thresholds,[2,4,6]);
  assert.deepEqual([0, 360, -360, 90, -90, 450, -720].map(angleLabel),
    ['最小非負同界角','最小正同界角','最大負同界角','最小正同界角','最大負同界角','','']);
  assert.deepEqual([360, -360, 720, -1080].map(turnLabel),['+360°','−360°','+2×360°','−3×360°']);
  assert.match(explainMiss(30,210),/半圈/);
  assert.match(explainMiss(45,-45),/x 軸/);
  assert.match(explainMiss(-60,240),/y 軸/);
  assert.match(explainMiss(360,180),/正 x 軸.*負 x 軸.*相反/);
  assert.match(explainMiss(-270,360),/正 y 軸.*正 x 軸.*垂直/);
  assert.match(explainMiss(770,420),/同一象限.*1 圈少 10°/);
  assert.match(explainMiss(-790,-60),/同一象限.*2 圈多 10°/);

  const seen = Array.from({length:6},()=>new Set());
  for (let run=0;run<10000;run++) {
    const deck = buildLevel8Deck();
    const bases = deck.map(q=>q.baseAngle);
    assert.equal(deck.length,6);
    assert.equal(new Set(bases.map(ray)).size,6);
    assert.equal(new Set(bases.filter(a=>a%90).map(sector)).size,4);
    const [a,b,c,d,e,f] = bases;
    assert.ok(a>0 && a<180 && a%90 && (!(a%30) || !(a%45)));
    assert.ok(b>0 && b<180 && b%30 && b%45);
    assert.ok(c<0 && c>-180 && c%90);
    assert.ok(d && !(d%90) && Math.abs(d)<=360);
    assert.ok(e>720 && f< -720 && f%30 && f%45);
    for (const [i, {number, phase, baseAngle:base, bubbles}] of deck.entries()) {
      seen[i].add(base);
      assert.equal(number,i+1);
      assert.equal(phase,Math.floor(i/2));
      assert.equal(bubbles.length,6);
      assert.equal(new Set([base,...bubbles.map(b=>b.angle)]).size,7);
      const hits = [], misses = [];
      for (const star of bubbles) {
        assert.ok(Number.isInteger(star.angle/5));
        assert.equal(star.isCorrect,Number.isInteger((star.angle-base)/360));
        (star.isCorrect ? hits : misses).push(star.angle);
      }
      assert.equal(hits.length,3);
      assert.equal(new Set(misses.map(ray)).size,3);
      assert.ok(hits.every(h=>Math.abs(h-base)<=1080));
      if (base<0) assert.ok(hits.includes(ray(base)||360));
      if (i===3) {
        assert.ok(bubbles.every(s=>s.angle%90===0));
        if (ray(base)===0) assert.ok([0,360,-360].every(n=>[base,...hits].includes(n)));
      }
      if (i>=4) {
        assert.ok(bubbles.every(s=>s.angle%90!==0 && sector(s.angle)===sector(base)));
        assert.deepEqual(hits.map(h=>Math.abs(h-base)).sort((a,b)=>a-b),[360,720,1080]);
        const gaps = misses.map(m=>Math.min(...hits.map(h=>Math.abs(h-m))));
        assert.ok(gaps.includes(10) && gaps.every(g=>g>=10 && g<=30));
        for (const miss of misses) assert.match(explainMiss(base,miss),/同一象限/);
      }
    }
  }
  assert.deepEqual(seen.map(s=>s.size),[6,9,6,8,15,9]);
  console.log('08 關 10,000 輪共 60,000 波，六條終邊、四條半軸、同象限干擾、圈數及回饋通過');
}

// 只讀星點上的度數，以整圈差獨立求解。
export async function playLevel8(page, capture) {
  const sizes = [[390,844],[320,568],[768,1024],[568,320],[320,568],[1024,768]];
  const board = page.locator('[data-coach=lv8-board]');
  const summary = page.locator('.lv8-summary');
  const diagram = page.locator('.lv8-miss');
  const lives = () => page.locator('[aria-label^="剩餘愛心"]').evaluate(el=>Number(el.ariaLabel.split(' ').pop()));
  const seen = new Set();
  const fit = async () => {
    const overflow = await page.locator('[data-lesson], [data-coach=lv8-base], .lv8-summary, .lv8-hit, .lv8-compare')
      .evaluateAll(nodes=>nodes.filter(el=>el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1 ||
        el.getBoundingClientRect().bottom>innerHeight+1).map(el=>[el.className,el.scrollHeight,el.clientHeight]));
    assert.deepEqual(overflow,[],JSON.stringify(page.viewportSize())+' 星點回饋超出畫面');
  };
  for (let n=1;n<=6;n++) {
    const [width,height] = sizes[n-1];
    await page.setViewportSize({width,height});
    const heading = page.locator('[data-lesson] > div').first();
    await heading.filter({hasText:'第 '+n+' / 6 波'}).waitFor();
    await page.waitForTimeout(360);
    const base = parseInt(await page.locator('[data-lv8-base]').innerText(),10);
    seen.add(ray(base));
    const stars = await board.locator('[data-star=active]').evaluateAll(items=>items.map(el=>{
      const r = el.getBoundingClientRect();
      return { angle:parseInt(el.innerText,10), x:r.x+r.width/2, y:r.y+r.height/2, size:r.width };
    }));
    assert.equal(stars.length,6);
    assert.ok(stars.every((p,i)=>p.size>=42 && stars.slice(0,i).every(q=>Math.hypot(q.x-p.x,q.y-p.y)>=p.size-1)), '第 8 關星點間距');
    const correct = stars.filter(s=>(s.angle-base)%360===0);
    const wrong = stars.filter(s=>(s.angle-base)%360!==0);
    assert.equal(correct.length,3);
    if (n===4) assert.ok(stars.every(s=>s.angle%90===0));
    if (n>=5) assert.ok(stars.every(s=>sector(s.angle)===sector(base)));
    await fit();
    await capture?.('start'+n);
    const tap = p => page.touchscreen.tap(p.x,p.y);
    if (n===1) {
      await page.mouse.move(correct[0].x,correct[0].y);
      await page.mouse.down();
      for (const p of correct.slice(1)) await page.mouse.move(p.x,p.y);
      await page.mouse.up();
    } else {
      await tap(correct[0]);
      await summary.locator('[data-linked-angle]').first().waitFor();
      if (n===4 || n===5) {
        const before = await lives();
        for (const p of wrong.slice(0,n===4?2:1)) {
          await tap(p);
          await diagram.waitFor();
          await page.waitForTimeout(630);
          const help = page.getByText('知道了 ✓',{exact:true});
          if (await help.isVisible()) await help.tap();
          assert.match(await diagram.innerText(), n===4 ? /軸/ : /同一象限/);
          assert.equal(await lives(),before-1);
          await fit();
          await capture?.('wrong'+n);
          await diagram.tap();
          await diagram.waitFor({state:'detached'});
          assert.equal(await summary.locator('[data-linked-angle]').count(),1);
        }
      }
      await tap(correct[1]);
      await tap(correct[2]);
    }
    await board.locator('[data-star=linked]').nth(2).waitFor();
    await page.getByLabel('已獲 '+Math.floor(n/2)+' 顆星').waitFor();
    assert.ok((await heading.innerText()).includes('第 '+n+' / 6 波'));
    const linked = await summary.locator('[data-linked-angle]').evaluateAll(items=>items.map(el=>
      [Number(el.dataset.linkedAngle),el.querySelector('span').textContent,el.querySelector('small').textContent]));
    assert.deepEqual(linked,correct.map(({angle})=>{
      const turns = (angle-base)/360;
      return [angle,(turns>0?'+':'−')+(Math.abs(turns)===1?'':Math.abs(turns)+'×')+'360°',
        angle===0?'最小非負同界角': Math.abs(angle)>360?'': angle>0?'最小正同界角':'最大負同界角'];
    }));
    await page.waitForTimeout(370);
    await fit();
    await capture?.('done'+n);
    if (n<6 && n!==2) await board.tap();
  }
  assert.equal(seen.size,6);
  const results = page.getByLabel('本次作答紀錄');
  await results.getByText('首次答對 4 波').waitFor();
  await results.getByText('訂正完成 2 波').waitFor();
  await page.setViewportSize({width:568,height:320});
  console.log('第 08 關六波連線、軸上角、同象限回饋、每波扣心上限與訂正結算通過');
}
