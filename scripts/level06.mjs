import assert from 'node:assert/strict';

const roles = {sin:['opp','hyp'], cos:['adj','hyp'], tan:['opp','adj']};
const funcs = Object.keys(roles);
const approx = (x,y) => Math.abs(x-y) < 1e-9;
const key = x => x.toFixed(9);
export function value6(text) {
  const [a,b='1'] = text.split('/');
  const number = x => {
    assert.match(x,/^√?[1-9]\d*$/);
    return x.startsWith('√') ? Math.sqrt(Number(x.slice(1))) : Number(x);
  };
  return number(a) / number(b);
}

// 由給定比值反推兩條邊，以幾何長度驗算第三邊、三角比及選項。
export function solve6(func, numerator, denominator) {
  const [a,b] = roles[func];
  const c = ['opp','adj','hyp'].find(k=>k!==a && k!==b);
  const x = value6(numerator), y = value6(denominator);
  const z = Math.sqrt(c==='hyp' ? x*x+y*y : y*y-x*x);
  const sides = { [a]:x, [b]:y, [c]:z };
  const targets = funcs.filter(f=>f!==func);
  const answers = targets.map(f=>sides[roles[f][0]] / sides[roles[f][1]]);
  return { a,b,c,z,sides,targets,answers };
}

export function verifyLevel6(buildDeck, thresholds, count=10000) {
  assert.deepEqual(thresholds,[3,6,9]);
  const coverage = Array.from({length:9},()=>new Set());
  const positions = Array.from({length:9},()=>new Set());
  for (let round=0; round<count; round++) {
    const deck = buildDeck();
    assert.equal(deck.length,9);
    const families = new Set(), values = new Set();
    for (const offset of [0,3,6]) {
      assert.deepEqual(deck.slice(offset,offset+3).map(q=>q.given.func).sort(), ['cos','sin','tan']);
      assert.equal(deck[offset+2].given.func,'tan');
    }
    for (const [i,q] of deck.entries()) {
      assert.equal(q.phase,Math.floor(i/3));
      const { given, lengths, missing, targets } = q;
      const expected = solve6(given.func,given.num,given.den);
      const { sides, z, answers } = expected;
      assert.deepEqual([given.numRole,given.denRole,missing],[expected.a,expected.b,expected.c]);
      assert.ok(approx(value6(given.val),value6(given.num)/value6(given.den)));
      assert.deepEqual(targets.map(t=>t.func),expected.targets);
      targets.forEach((t,j)=>{
        assert.ok(approx(value6(t.val),answers[j]));
        assert.deepEqual([t.numRole,t.denRole],roles[t.func]);
      });
      for (const role in sides) assert.ok(approx(value6(lengths[role]),sides[role]));
      const shape = [sides.opp/sides.hyp,sides.adj/sides.hyp].sort().map(key).join();
      families.add(shape);
      values.add(key(value6(given.val)));
      coverage[i].add(given.func+' '+given.val);
      const integers = i<3 || i===6;
      assert.equal(Object.values(lengths).every(t=>!t.includes('√')),integers);
      assert.equal(given.val.includes('√'),i===8);
      assert.equal(lengths[missing].includes('√'),!integers && i!==8);
      if (i<6) {
        assert.ok([0,90,270].includes(q.rotation));
        assert.equal(q.options.length,5);
        assert.equal(new Set(q.options.map(v=>key(value6(v)))).size,5);
        assert.equal(q.options.filter(v=>approx(value6(v),z)).length,1);
        assert.ok(q.options.includes(lengths[missing]));
        assert.ok(!q.options.includes(given.num) && !q.options.includes(given.den));
        positions[i].add(q.options.indexOf(lengths[missing]));
      } else {
        assert.equal(q.pairs.length,4);
        const pairs = q.pairs.map(p=>p.values.map(value6));
        assert.equal(new Set(pairs.map(p=>p.map(key).join())).size,4);
        const correct = pairs.map(p=>p.every((v,j)=>approx(v,answers[j])));
        assert.deepEqual(correct,q.pairs.map(p=>p.correct));
        assert.equal(correct.filter(Boolean).length,1);
        positions[i].add(correct.indexOf(true));
        for (const j of [0,1]) {
          assert.equal(pairs.filter(pair=>approx(pair[j],answers[j])).length,2);
          assert.ok(pairs.every(pair=>pair[j]>0 && (targets[j].func==='tan' || pair[j]<1)));
        }
        assert.ok(q.pairs.every(p=>p.correct || p.hint.length>0));
      }
    }
    assert.equal(families.size,9,'同一輪出現相似或交換兩股的三角形');
    assert.equal(values.size,9,'同一輪出現相同已知比值');
    assert.notEqual(deck[4].rotation,deck[5].rotation);
  }
  assert.deepEqual(coverage.map(s=>s.size),[4,12,6,8,8,8,12,8,8]);
  assert.deepEqual(positions.map(s=>s.size),[5,5,5,5,5,5,4,4,4]);
  console.log('06 關 '+count+' 輪，九題三邊比例及已知比值均不重複，標邊、根式、雙比值與誘答唯一性通過');
}
