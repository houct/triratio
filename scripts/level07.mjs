import assert from 'node:assert/strict';

export function region7(angle) {
  const normalized = angle - 360*Math.floor(angle/360);
  if (normalized % 90 === 0) return ['xp','yp','xn','yn'][normalized/90];
  return String(Math.ceil(normalized/90));
}

export function verifyLevel7({buildLevel7Deck, angleMeta, angleFeedback, angleBreakdown, level7Thresholds}) {
  assert.deepEqual(level7Thresholds,[3,6,9]);
  for (let deg=-1080;deg<=1080;deg+=5) {
    const region = region7(deg);
    for (let phase=0;phase<3;phase++) {
      assert.equal(angleMeta(deg,phase).ans,phase===0 && deg%90===0 ? 'axis' : region);
    }
    assert.equal(angleFeedback(deg,deg),null);
    for (const error of [-365,-360,-10,-5,5,10,360,365]) {
      assert.equal(!!angleFeedback(deg,deg+error).fine,Math.abs(error)===5);
    }
    assert.ok(angleBreakdown(deg).startsWith(deg+'°'));
  }
  const axes = [new Set(),new Set()];
  const echoes = new Set();
  for (let run=0;run<10000;run++) {
    const deck = buildLevel7Deck();
    const degrees = deck.map(q=>q.deg);
    assert.equal(deck.length,9);
    assert.equal(new Set(degrees).size,9);
    assert.ok(degrees.every(d=>Number.isInteger(d/5)));
    const [a,b,c,d,e,f,g,h,i] = degrees;
    assert.ok(0<a && a<180 && b>180 && b<360 && c<0 && c>-180);
    assert.ok(-180<d && d<0 && -360<e && e<-180);
    assert.ok(f!==0 && f%90===0 && Math.abs(f)<=360);
    assert.ok(g>360 && g<720 && h< -360 && h> -720 && Math.abs(i)>=720);
    assert.ok([2,3].includes(degrees.filter(x=>x%30 && x%45).length));
    const counts = new Map();
    for (const [idx,q] of deck.entries()) {
      assert.equal(q.number,idx+1);
      assert.equal(q.phase,Math.floor(idx/3));
      assert.equal(q.ans,region7(q.deg));
      assert.ok(q.std>=0 && q.std<360 && Number.isInteger((q.std-q.deg)/360));
      if (q.std%90===0) axes[q.phase-1].add(q.ans);
      counts.set(q.std,(counts.get(q.std)||0)+1);
    }
    assert.deepEqual([...counts.values()].sort(),[1,1,1,1,1,1,3]);
    for (const zone of ['1','2','3','4']) assert.ok(deck.some(q=>q.ans===zone));
    const shared = deck.filter(q=>counts.get(q.std)===3);
    assert.deepEqual(shared.map(q=>q.phase),[0,1,2]);
    assert.equal(deck.filter(q=>q.echo).length,1);
    assert.deepEqual(shared[2].echo, shared.map(q=>q.deg));
    echoes.add(shared[2].number);
  }
  assert.deepEqual(axes.map(set=>set.size),[4,4]);
  assert.deepEqual([...echoes].sort(),[7,8]);
  console.log('07 關 10,000 輪跨階段同界角、正負多圈、非特殊角、八區及 ±5° 微調判定通過');
}
