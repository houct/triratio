import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { verifyLevel6 } from './level06.mjs';
import { verifyLevel7 } from './level07.mjs';
import { verifyLevel8 } from './level08.mjs';
import { verifyLevel9 } from './level09.mjs';
import { matchRelation } from './relations.mjs';

async function bank(path) {
  const { outputFiles } = await build({ entryPoints: ['src/levels/' + path], bundle: true, format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}

const { level5Angles, level5Combinations } = await bank('sea1/Level05Advanced.js');
const { buildLv5RelationsWave } = await bank('sea1/Level05Questions.jsx');
const { assignmentFor, generateLevel10Question } = await bank('sea2/Level10Questions.js');
const { cosineTask, LV17_COS_P2, LV17_COS_P1_SIDE, LV17_COS_P1_COS } = await bank('sea3/Level17Questions.js');

const { generateQuestion: first } = await bank('sea1/Level01Questions.js');
const { generateLevel2Question: second } = await bank('sea1/Level02Questions.js');
const { buildLevel3Deck, level3Thresholds } = await bank('sea1/Level03Questions.js');
const { createLevel4Round, level4Thresholds, buildGoldTriangleData } = await bank('sea1/Level04Questions.js');
const { buildLevel6Deck, level6Thresholds } = await bank('sea1/Level06Questions.js');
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

const angleCases = new Set();
function verifyAdvanced(angle, cards, labels, group) {
  const expected = ['sin ', 'cos ', 'tan ', 'sin²', 'cos²', 'tan²'].map(f => f + angle + '°');
  assert.deepEqual([...labels].sort(), expected.sort());
  assert.deepEqual(cards.map(c => c.id[3]).sort(), ['A', 'B', group]);
  assert.equal(new Set(cards.map(c => c.right)).size, 3);
  assert.ok([1,2].includes(cards.filter(c => c.right.includes('²')).length));
  for (const card of cards) {
    assert.match(card.id, /^p2_[ABCD][1-4]$/);
    const printed = card.left ?? card.label;
    const angles = new Set(Array.from(printed.matchAll(/(\d+)°/g), m => +m[1]));
    assert.deepEqual(angles, new Set(card.id[3] === 'C' ? [angle] : [angle, 90-angle]));
    assert.doesNotMatch(printed, /θ|\)²/);
    assert.ok(card.firstHint && card.steps.length);
    for (const term of [printed, card.frac || printed, ...card.steps]) {
      assert.equal(matchRelation(term, labels), card.right);
    }
  }
}

function verifyAdvancedPool() {
  const variants = new Set();
  assert.deepEqual([...level5Angles].sort((a,b)=>a-b), [15,18,20,22,25,28,34,35,40,50,55,56,62,65,68,70,72,75]);
  for (const angle of level5Angles) {
    for (const group of ['C','D']) {
      const { combinations, answers } = level5Combinations(angle, group);
      assert.equal(new Set(answers.map(optionValue)).size, 6);
      assert.equal(combinations.length, 36);
      assert.equal(new Set(combinations.map(cs=>cs.map(c=>c.id).join())).size, 36);
      for (const cards of combinations) {
        verifyAdvanced(angle, cards, answers, group);
        for (const c of cards) variants.add(c.id + ':' + angle);
      }
    }
  }
  assert.equal(variants.size, 288);
}

// 第 03 關由畫面給出的邊長、比值、和差獨立推導正解，同時檢查各題的倍率與條件。
const rotations = Array.from({length:9}, () => new Set());
const relations = [new Set(), new Set()];
const multipliers = [
  [[1],[1]], [[2,3],[2]], [[2,3],[2]], [[1,2,3],[1,2]], [[1,2],[1]],
  [[2,3],[1,2]], [[1,2,3],[1,2],[1,2],[1,2]]
];
function verifySideDeck(questions) {
  assert.deepEqual(level3Thresholds,[3,6,9]);
  assert.equal(questions.length,9);
  assert.deepEqual(questions.slice(0,3).map(q=>q.targetFunc).sort(),['cos','sin','tan']);
  const labels = {hyp:'斜邊', adj:'鄰邊', opp:'對邊'};
  for (const [i,q] of questions.entries()) {
    assert.equal(q.step,i);
    assert.equal(q.phase,Math.floor(i/3));
    const { P1, P2 } = q.pts;
    rotations[i].add(Math.floor((Math.atan2(P2.y-P1.y,P2.x-P1.x)+Math.PI)*2/Math.PI) % 4);
    const [num,den] = sides[q.targetFunc];
    const known = q.edges.find(e=>e.role==='known');
    const target = q.edges.find(e=>e.role==='target');
    const other = Object.keys(labels).find(id=>id!==num && id!==den);
    const base = {[num]:q.clueNum,[den]:q.clueDen};
    base[other] = Math.sqrt(q.clueDen**2 + (q.targetFunc==='tan'?1:-1)*q.clueNum**2);
    const family = [5,13,17,25].indexOf(base.hyp);
    assert.ok(family>=0 && Number.isInteger(base[other]));
    let k;
    if (i < 7) {
      assert.equal(q.condition,null);
      assert.equal(known.id===other,i===5);
      assert.equal(target.id===other,i===4);
      if(i===1) assert.equal(known.id,den);
      if(i===2) assert.equal(known.id,num);
      k = known.val / base[known.id];
      assert.ok(multipliers[i][family]?.includes(k), '第 '+(i+1)+' 題倍率');
    } else {
      assert.equal(known,undefined);
      const related = q.edges.find(e=>e.role==='related');
      assert.deepEqual([related.id,target.id].sort(),[num,den].sort());
      const difference = i===7;
      const value = Number(q.condition.split('＝')[1]);
      assert.equal(q.condition,difference ? labels[den]+' − '+labels[num]+' ＝ '+value : labels[num]+' + '+labels[den]+' ＝ '+value);
      k = value / (difference ? base[den]-base[num] : base[den]+base[num]);
      relations[i-7].add(base[num]+'/'+base[den]+'×'+k);
    }
    assert.equal(q.correctSideVal,String(k * base[target.id]));
    assert.equal(q.sideOptions.length,4);
    assert.equal(new Set(q.sideOptions).size,4);
    assert.ok(q.sideOptions.every(s=>Number.isInteger(+s) && +s>0));
    assert.ok(q.sideOptions.includes(q.correctSideVal));
    for (const e of q.edges) {
      assert.equal(e.val,base[e.id]*k);
      near(Math.hypot(e.p1.x-e.p2.x,e.p1.y-e.p2.y),355*base[e.id]/base.hyp);
      // 點到矩形最近距離須大於圓標半徑（含外框），避免旋轉後邊名蓋住數值。
      const dx = Math.max(0,Math.abs(e.pill.x-e.midPt.x)-26);
      const dy = Math.max(0,Math.abs(e.pill.y-e.midPt.y)-12);
      assert.ok(Math.hypot(dx,dy)>=25);
      assert.ok(e.pill.x>=26 && e.pill.x<=474 && e.pill.y>=12 && e.pill.y<=488);
    }
  }
}

function checkSpecialAngles() {
  assert.deepEqual(level4Thresholds,[3,6,9]);
  const values = {'1/2':0.5,'√2/2':Math.SQRT1_2,'√3/2':Math.sqrt(3)/2,'√3/3':1/Math.sqrt(3),'1':1,'√3':Math.sqrt(3)};
  const pairs = ['sin','cos','tan'].flatMap(f=>[30,45,60].map(d=>[f,d]));
  const free = [1,2,4];
  const paths = new Set();
  // 三題各可選 sin 或 cos，逐一走過八種分支，獨立用角度驗算滾輪可達的解。
  for (let mask=0; mask<8; mask++) for (let repeat=0; repeat<100; repeat++) {
    const {deck,unlock} = createLevel4Round();
    assert.equal(deck.length,9);
    assert.deepEqual(deck.slice(5,8),[null,null,null]);
    const chosen = [];
    const order = free.map(i=>deck[i].lockedVal);
    assert.deepEqual(new Set(order),new Set(['1/2','√2/2','√3/2']));
    paths.add([mask,...order].join());
    for (let i=0; i<9; i++) {
      const q = deck[i];
      assert.equal(q.step,i);
      assert.equal(q.phase,Math.floor(i/3));
      assert.ok(q.flip===1 || (i>=3 && q.flip===-1));
      const fits = ([f,d]) => (!q.lockedFunc || f===q.lockedFunc) && (!q.lockedDeg || d===q.lockedDeg);
      assert.ok(fits([q.initFunc,q.initDeg]));
      assert.ok(Math.abs(Math[q.initFunc](rad(q.initDeg))-values[q.lockedVal])>1e-8);
      assert.equal(unlock(i,q.initFunc,q.initDeg),false);
      const options = pairs.filter(fits).filter(([f,d])=>Math.abs(Math[f](rad(d))-values[q.lockedVal])<1e-8);
      const branch = free.indexOf(i);
      assert.equal(options.length,branch<0 ? 1 : 2);
      if (branch>=0) {
        assert.equal(q.lockType,'none');
        assert.equal(deck[5+branch],null,'答錯不可建立互補題');
      } else if (i>=5 && i<=7) {
        const src = free[i-5];
        const [f,d] = chosen[src];
        assert.equal(q.lockedVal,deck[src].lockedVal);
        assert.equal(unlock(i,f,d),false,'互補題不可用前一次解答開鎖');
        assert.deepEqual(options[0],[f==='sin'?'cos':'sin',90-d]);
        if (d===45) assert.equal(q.lockType,'func');
        else assert.ok(['func','deg'].includes(q.lockType));
      } else {
        const [deg,lock] = {0:[45,'func'],3:[60,'deg'],8:[30,'none']}[i];
        assert.equal(q.lockType,lock);
        assert.deepEqual(options[0],['tan',deg]);
      }
      const answer = options[branch<0 ? 0 : (mask>>branch)&1];
      assert.ok(unlock(i,...answer));
      chosen.push(answer);
    }
    assert.deepEqual(new Set(chosen.map(String)),new Set(pairs.map(String)));
  }
  assert.equal(paths.size,48);
  for (const start of [3,6]) {
    const {deck,unlock} = createLevel4Round(start);
    for (let i=start; i<9; i++) assert.ok(pairs.some(([f,d])=>unlock(i,f,d)));
  }
  for (const [f,d] of pairs) for (const flip of [1,-1]) {
    const {edges} = buildGoldTriangleData(d,f,flip);
    const length = role => {
      const {p1,p2} = edges.find(e=>e.role===role);
      return Math.hypot(p1.x-p2.x,p1.y-p2.y);
    };
    near(length('num')/length('den'),Math[f](rad(d)));
    for (const {midPt:{x,y}} of edges) assert.ok(x-27>=16 && x+27<=484 && y-27>=52 && y+27<=488);
  }
  console.log('04 關 800 輪、6 種目標順序 × 8 種選解路徑、九組三角比、錯答與互補鎖定通過');
}

function checkOtherLevels(phase,n) {
  const a = second(phase);
  assert.deepEqual([a.numEdgeId, a.denEdgeId], sides[a.targetFunc]);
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
    const opening = [], used = new Set();
    const one = [], two = [], fourteen = [];
    const b14 = {};
    for (let i = 0; i < 9; i++) {
      const phase = Math.floor(i / 3);
      one.push(first(phase,one.at(-1),opening).targetType);
      const q = second(phase,two.at(-1)?.questionKey,used);
      two.push(q);
      used.add(q.questionKey);
      if (i >= 6) continue;
      const h = generateLevel14Question(i,b14);
      fourteen.push(h);
      if (h.mode === 'polar2rect') {
        for (const v of [h.xStr,h.yStr]) assert.ok(h.wheelPool.includes(v.replace('-','')),h.key);
      }
    }
    assert.equal(new Set(one.slice(0,3)).size,3);
    assert.equal(new Set(two.slice(0,3).map(q=>q.targetFunc)).size,3);
    verifySideDeck(buildLevel3Deck());
    assert.equal(fourteen[0].deg,fourteen[1].deg);
    assert.equal(fourteen[0].r * 2,fourteen[1].r);
    assert.equal(fourteen[4].deg % 90,0);
    assert.equal(new Set(fourteen.map(q=>[q.r,q.deg].join())).size,6);
  }
  assert.ok(rotations.every(quadrants=>quadrants.size===4));
  assert.deepEqual(relations[0],new Set(['3/4×2','3/4×3','3/4×4','4/5×2','4/5×3','4/5×4',
    '3/5×2','3/5×3','12/13×2','12/13×3','15/17×2','24/25×2']));
  assert.deepEqual(relations[1],new Set(['3/4×2','3/4×3','3/5×2','3/5×3','4/5×2','4/5×3',
    '5/13×2','12/13×2','8/17×2']));
  console.log('03 關 500 輪共 4,500 題的三階段、方向、倍率、獨立求邊與兩邊和差通過');
  console.log('01、02、14 關各 500 輪必要題型與配對檢查通過');
  verifyLevel6(buildLevel6Deck,level6Thresholds);
  verifyLevel7(await bank('sea2/Level07Questions.js'));
  verifyLevel8(await bank('sea2/Level08Questions.js'));
  verifyLevel9(await bank('sea2/Level09Questions.js'));
  verifyAdvancedPool();
  let countC = 0;
  for (const phase of [0, 1, 2]) {
    for (let n = 0; n < 1000; n++) {
      const { leftCards, rightCards, angle } = buildLv5RelationsWave(phase);
      const labels = rightCards.map(c=>c.label);
      if (phase === 2) {
        const group = leftCards.some(c=>c.id.startsWith('p2_C')) ? 'C' : 'D';
        if (group === 'C') countC++;
        assert.ok(level5Angles.includes(angle));
        verifyAdvanced(angle, leftCards, labels, group);
      }
      assert.equal(new Set(rightCards.map(c => optionValue(c.label))).size, 6);
      assert.equal(leftCards.length, 3);
      assert.equal(rightCards.length, 6);
      for (const card of leftCards) {
        seen.add(card.id);
        const answer = rightCards.filter(c => c.valKey === card.valKey);
        assert.equal(answer.length, 1, card.id);
        assert.ok(!answer[0].isDistractor);
        assert.ok(card.firstHint && card.tip && card.firstHint !== card.tip);
        assert.equal(matchRelation(card.frac || card.label, labels), answer[0].label);
        assert.equal(card.right, answer[0].label);
        if (card.label.includes('°')) {
          if (phase < 2) angleCases.add(card.id + ':' + card.label.match(/\d+°/)[0]);
          assert.doesNotMatch(card.tip, /3-4-5|3\/5|4\/5|9\/25|3\/4/);
          assert.ok(card.tip.includes(card.label.match(/\d+°/)[0]), card.id);
        }
      }
    }
  }
  assert.equal(seen.size, 31);
  assert.equal(angleCases.size, 72);
  assert.ok(countC >= 430 && countC <= 570, 'C 組抽出 ' + countC + ' 波');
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
    const b13 = {};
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
  checkSpecialAngles();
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
console.log('05 關 3,000 波、前兩階段 72 種角度題及第三階段 288 種變化、1,296 組合法配對、10 關 900 題、17 關全部列式與心算引導、02/12/13/14 關各 900 題或波通過');
