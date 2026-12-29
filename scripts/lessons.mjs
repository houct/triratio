import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function bank(path) {
  const { outputFiles } = await build({ entryPoints: ['src/levels/' + path], bundle: true, format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

const { buildLv5RelationsWave } = await bank('sea1/Level05Questions.jsx');
const { assignmentFor, generateLevel10Question } = await bank('sea2/Level10Questions.js');
const { cosineTask, LV17_COS_P2, LV17_COS_P1_SIDE, LV17_COS_P1_COS } = await bank('sea3/Level17Questions.js');

const { generateQuestion: first } = await bank('sea1/Level01Questions.js');
const { createSidePair } = await bank('sea1/Level03Questions.js');
const { generateLevel2Question: second } = await bank('sea1/Level02Questions.js');
const { generateLevel3Question: third } = await bank('sea1/Level03Questions.js');
const { generateLevel6TripleQuestion: sixth } = await bank('sea1/Level06Questions.js');
const { generateCoterminalWave: eighth } = await bank('sea2/Level08Questions.js');
const { generateLevel9Question: ninth } = await bank('sea2/Level09Questions.js');
const { buildLevel12Deck } = await bank('sea2/Level12Questions.js');
const { buildFullRunQueue } = await bank('sea2/Level11Questions.js');
const { drawSurvey } = await bank('sea3/Level18Questions.js');
const { generateLevel13Question, canUnlock, reviewZone } = await bank('sea3/Level13Questions.js');
const { generateLevel14Question, lv14ParseVal, judgeDrone, judgePolarAim } = await bank('sea3/Level14Questions.js');

const rad = d => d * Math.PI / 180;
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, a + ' ≠ ' + b);
const sides = { sin:['opp','hyp'], cos:['adj','hyp'], tan:['opp','adj'] };
function checkCoords(q) {
  const x = q.xNum ?? q.xVal;
  const y = q.yNum ?? q.yVal;
  const angle = Math.atan2(y, x);
  near(Math.hypot(x, y), q.rNum);
  for (const { func, numKey, denKey, tip } of q.targetSpecs) {
    const vars = { x, y, r:q.rNum };
    assert.notEqual(vars[denKey], 0);
    near(vars[numKey] / vars[denKey], Math[func](angle));
    assert.ok(tip.includes(numKey + ' / ' + denKey));
  }
}

// 獨立把右欄的固定角化為數值，檢查餘角、等值誘答與字面不同的重複答案。
function optionValue(label) {
  const m = /^(sin|cos|tan)(²?) *(\d+)°$/.exec(label);
  if (!m) return label;
  return (Math[m[1]](rad(+m[3])) ** (m[2] ? 2 : 1)).toFixed(10);
}

// 從左卡印出的角度獨立計算，不以配對用的 valKey 推回答案。
const angleCases = new Set();
function verifyAngleCard(card, options) {
  const [x,y] = Array.from(card.label.matchAll(/(\d+)°/g), m => rad(+m[1]));
  const { sin, cos, tan } = Math;
  const expected = {
    p0_comp_s: sin(x), p0_comp_c: cos(x),
    p0_sq_num: sin(x)**2 + cos(y)**2, p0_quo_num: sin(x)/cos(y),
    p1_sq_s: 1-cos(x)**2, p1_sq_comp: 1-sin(x)**2, p1_div: sin(x)/tan(y),
    p1_comp_sq1: sin(x)**2 + sin(y)**2, p1_comp_sq2: cos(x)**2 + cos(y)**2,
    p2_comp_tan1: sin(x)/sin(y), p2_comp_tan2: cos(x)/cos(y), p2_comp_mul: sin(x)*tan(y)
  }[card.id];
  const matches = options.filter(opt => Math.abs(Number(optionValue(opt.label)) - expected) < 1e-8);
  assert.equal(matches.length, 1, card.label);
  assert.equal(matches[0].valKey, card.valKey, card.label);
  angleCases.add(card.id + ':' + x);
}

function checkOtherLevels(phase,n) {
  const a = second(phase);
  assert.deepEqual([a.numEdgeId, a.denEdgeId], sides[a.targetFunc]);
  const b = third(phase);
  const val = role => b.edges.find(e => e.id === role).val;
  const [num, den] = sides[b.targetFunc];
  near(val(num) / val(den), b.clueNum / b.clueDen);
  assert.equal(b.sideOptions.filter(v => v === b.correctSideVal).length, 1);
  const c = sixth(phase);
  const edge = role => c.edges.find(e => e.role === role).val;
  near(Math.hypot(edge('adj'),edge('opp')),edge('hyp'));
  assert.ok(c.numOptions.includes(edge(c.missingRole)));
  assert.deepEqual(c.knownTokens.map(t => t.targetRole), sides[c.givenFunc]);
  for (const spec of c.targetSpecs) {
    assert.deepEqual([spec.numRole, spec.denRole], sides[spec.func]);
    near(spec.num / spec.den, edge(spec.numRole) / edge(spec.denRole));
  }
  const d = eighth(phase);
  for (const star of d.bubbles) assert.equal(star.isCorrect, (star.angle - d.baseAngle) % 360 === 0);
  const e = ninth(phase, null, n % 2 === 0);
  checkCoords(e);
  assert.equal(e.rOptions.filter(o => o.label === e.rVal).length, 1);
  const g = generateLevel13Question(phase);
  assert.deepEqual(g.cond1Quads.filter(q => g.cond2Quads.includes(q)), [g.quad]);
  assert.equal(g.targetSign, Math.sign(Math[g.targetFunc](rad(g.quad * 90 - 45))));
  assert.ok(canUnlock(g,g.absTargetStr,[...g.cond1Quads].reverse(),g.cond2Quads));
  assert.ok(!canUnlock(g,g.absTargetStr,[],g.cond2Quads));
  assert.match(reviewZone(g, null, [], []), /^①/);
  assert.match(reviewZone(g, g.absTargetStr, [], []), /^②/);
  assert.match(reviewZone(g, g.absTargetStr, g.cond1Quads, []), /^③/);
  assert.equal(reviewZone(g,g.absTargetStr,g.cond1Quads,g.cond2Quads),'');
  const h = generateLevel14Question(2 * phase + n % 2);
  assert.equal(judgeDrone(h,h.xStr,h.yStr).reason, null);
  assert.ok(judgeDrone(h,'0','0').reason);
  assert.equal(judgePolarAim(h,h.deg+360,h.r).reason, null);
  assert.ok(judgePolarAim(h,h.deg,h.r+1).reason);
  assert.ok(judgePolarAim(h,h.deg+15,h.r).reason);
  near(lv14ParseVal(h.xStr), h.r * Math.cos(rad(h.deg)));
  near(lv14ParseVal(h.yStr), h.r * Math.sin(rad(h.deg)));
}

// 固定評析時使用的亂數，避免因遊戲動畫使用亂數而改變抽題結果。
let seed = 1229;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
const savedRandom = Math.random;
Math.random = random;
const seen = new Set();
try {
  for (let run = 0; run < 500; run++) {
    const opening = [], used = new Set(), pair = createSidePair();
    const one = [], two = [], three = [], six = [], eight = [], fourteen = [];
    const b6 = {}, b8 = {}, b14 = {};
    for (let i = 0; i < 9; i++) {
      const phase = Math.floor(i / 3);
      one.push(first(phase,one.at(-1),opening).targetType);
      const q = second(phase,two.at(-1)?.questionKey,used);
      two.push(q);
      used.add(q.questionKey);
      three.push(third(i < 2 ? 0 : i < 5 ? 1 : 2,three.at(-1)?.questionKey,i,pair));
      if (i >= 6) continue;
      const p = Math.floor(i/2);
      six.push(sixth(p,six.at(-1)?.key,b6));
      eight.push(eighth(p,eight.at(-1)?.baseAngle,b8));
      const h = generateLevel14Question(i,b14);
      fourteen.push(h);
      if (h.mode === 'polar2rect') {
        for (const v of [h.xStr,h.yStr]) assert.ok(h.wheelPool.includes(v.replace('-','')),h.key);
      }
    }
    assert.equal(new Set(one.slice(0,3)).size,3);
    assert.equal(new Set(two.slice(0,3).map(q=>q.targetFunc)).size,3);
    assert.deepEqual(three[4].pts,three[5].pts);
    assert.deepEqual(three.slice(4,7).map(q=>q.bridge),[false,true,false]);
    near(Math.hypot(+three[4].correctSideVal,+three[5].correctSideVal),5*pair.k);
    assert.equal(six.filter(q=>q.givenFunc==='tan').length,1);
    assert.ok(eight[2].baseAngle * eight[3].baseAngle < 0);
    assert.equal(fourteen[0].deg,fourteen[1].deg);
    assert.equal(fourteen[0].r * 2,fourteen[1].r);
    assert.equal(fourteen[4].deg % 90,0);
    assert.equal(new Set(fourteen.map(q=>[q.r,q.deg].join())).size,6);
  }
  console.log('01、02、03、06、08、14 關各 500 輪必要題型與配對檢查通過');
  for (const phase of [0, 1, 2]) {
    for (let n = 0; n < 1000; n++) {
      const { leftCards, rightCards } = buildLv5RelationsWave(phase);
      assert.equal(new Set(rightCards.map(c => optionValue(c.label))).size, 6);
      assert.equal(leftCards.length, 3);
      assert.equal(rightCards.length, 6);
      for (const card of leftCards) {
        seen.add(card.id);
        const answer = rightCards.filter(c => c.valKey === card.valKey);
        assert.equal(answer.length, 1, card.id);
        assert.ok(!answer[0].isDistractor);
        if (card.label.includes('°')) {
          verifyAngleCard(card, rightCards);
          assert.doesNotMatch(card.tip, /3-4-5|3\/5|4\/5|9\/25|3\/4/);
          assert.ok(card.tip.includes(card.label.match(/\d+°/)[0]), card.id);
        }
      }
    }
  }
  assert.equal(seen.size, 25);
  assert.equal(angleCases.size, 96);
  const given = new Set();
  for (const phase of [0, 1, 2]) {
    for (let n = 0; n < 300; n++) {
      checkOtherLevels(phase,n);
      const q = generateLevel10Question(phase);
      checkCoords(q);
      const { initial, missing, guide } = assignmentFor(q);
      const k = q.preGivenKey;
      given.add(k);
      assert.equal(initial[k], q[k + 'Str']);
      assert.deepEqual(missing, ['x', 'y', 'r'].filter(slot => slot !== k));
      assert.ok(guide.includes(k + ' = ' + initial[k]) && guide.includes(missing.join('、')));
      assert.ok(Math.abs(Math.hypot(q.xNum, q.yNum) - q.rNum) < 1e-8);
    }
  }
  assert.equal(given.size, 3);
  for (let i = 0; i < 100; i++) {
    const b9 = {}, b13 = {};
    const p = ninth(0,b9), mirror = ninth(0,b9);
    assert.equal(p.xVal,-mirror.xVal);
    assert.equal(p.yVal,mirror.yVal);
    const quadrants = [0,0,1,1].map(phase=>generateLevel13Question(phase,b13).quad);
    assert.equal(new Set(quadrants).size,4);
    const queue = buildFullRunQueue();
    assert.deepEqual(queue.map(q => q.phase), [0,0,0,1,1,1,2,2,2]);
    for (const q of queue.slice(3,6)) assert.equal(q.def, {sin:'y/r',cos:'x/r',tan:'y/x'}[q.fn]);
    for (const q of queue.slice(6)) assert.deepEqual(q.cond1.quads.filter(k => q.cond2.quads.includes(k)), [q.ans]);
    const bags = {};
    const trucks = [drawSurvey(1,bags), drawSurvey(1,bags)];
    assert.equal(trucks[0].ans, trucks[0].walkDist / 2 + '√3');
    assert.equal(trucks[1].ans, String(trucks[1].walkDist / 2));
    for (const q of trucks) {
      assert.ok(q.shuffledHypOpts.includes(String(q.walkDist)));
      assert.equal(q.shuffledOpts.filter(o => o === q.ans).length, 1);
    }
    const maps = [drawSurvey(2,bags), drawSurvey(2,bags)];
    assert.deepEqual(maps.map(q => q.law).sort(), ['cos','sine']);
    for (const q of [...maps,drawSurvey(0,bags),drawSurvey(1,bags)])
      assert.equal(q.shuffledOpts.filter(a => a === q.ans).length, 1);
  }
  for (let n = 0; n < 100; n++) for (const q of buildLevel12Deck()) {
    if (q.func === 'tan' && q.isNeg) {
      assert.equal(q.quad,3);
      assert.equal(q.std,180 + q.refDeg);
      assert.ok(q.formulaText.includes(q.std + '°'));
    }
    near(Math[q.func](rad(q.deg)), (q.ansSign === '+' ? 1 : -1) * Math[q.func](rad(q.refDeg)));
  }
} finally {
  Math.random = savedRandom;
}

for (const q of [...LV17_COS_P1_SIDE, ...LV17_COS_P1_COS, ...LV17_COS_P2]) {
  const copy = cosineTask(q.mode);
  assert.match(copy.goal, q.mode === 'side' ? /邊長 x/ : /cos θ/);
  assert.match(copy.finish, q.mode === 'side' ? /開根號/ : /除以分母/);
  assert.match(copy.setup, q.mode === 'side' ? /夾角/ : /對邊/);
}
console.log('11 關 100 組題序、18 關 100 組抽題、13/14 關判定通過');
console.log('05 關 3,000 波及 96 種角度組合、10 關 900 題、17 關全部列式與心算引導、02/03/06/08/09/12/13/14 關各 900 題或波通過');
