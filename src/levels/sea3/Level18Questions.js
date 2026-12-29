import { shuffle } from '../../utils/shuffle.js';
import { surveyTriangle } from '../../utils/lessonGeometry.js';

// ==================== 第 18 關組件：暗夜燈塔探照燈 ＋ 巡航測繪車 ＋ 海圖群島（三角測量實景互動） ====================
const LV18_SURVEY_POOLS = {
  0: [
    { id: 'm0_1', scene: 'searchlight', towerH: 40, targetDep: 30, boatX: 306, ans: '40√3', opts: ['40', '40√3', '20√3', '80'], formula: '俯角 30° = 仰角 30° ⇒ 水平距 d = 40 / tan 30° = 40√3 m' },
    { id: 'm0_2', scene: 'searchlight', towerH: 50, targetDep: 45, boatX: 198, ans: '50', opts: ['25', '50', '50√2', '50√3'], formula: '俯角 45° = 仰角 45°（等腰直角）⇒ 水平距 d = 50 m' },
    { id: 'm0_3', scene: 'searchlight', towerH: 60, targetDep: 60, boatX: 135, ans: '20√3', opts: ['30', '20√3', '60√3', '40√3'], formula: '俯角 60° = 仰角 60° ⇒ 水平距 d = 60 / tan 60° = 20√3 m' }
  ],
  1: [
    { id: 'm1_1', scene: 'jeep', walkDist: 100, hypOpts: ['50', '100', '50√3', '100√3'], ans: '50√3', opts: ['50', '50√3', '100√3', '50√2'], formula: '外側 30°-30° 等腰 ⇒ 斜邊 = 100m ⇒ 塔高 h = 100·sin 60° = 50√3 m' },
    { id: 'm1_2', scene: 'jeep', walkDist: 80, hypOpts: ['40', '80', '40√3', '80√3'], ans: '40√3', opts: ['40', '40√3', '80√3', '40√2'], formula: '外側 30°-30° 等腰 ⇒ 斜邊 = 80m ⇒ 塔高 h = 80·sin 60° = 40√3 m' },
    { id: 'm1_3', scene: 'jeep', walkDist: 60, hypOpts: ['30', '60', '30√3', '60√3'], ans: '30√3', opts: ['30', '30√3', '60√3', '30√2'], formula: '外側 30°-30° 等腰 ⇒ 斜邊 = 60m ⇒ 塔高 h = 60·sin 60° = 30√3 m' }
  ],
  2: [
    { id: 'm2_1', scene: 'sea_sine', law: 'sine', ab: '100', angA: 45, angC: 30, ans: '100√2', opts: ['50√2', '100', '100√2', '100√3'], eqHint: 'BC / sin 45° = 100 / sin 30°', formula: '正弦測距：BC / sin 45° = 100 / sin 30° ⇒ BC = 100√2 m' },
    { id: 'm2_2', scene: 'sea_sine', law: 'sine', ab: '60', angA: 60, angC: 30, ans: '60√3', opts: ['30√3', '60', '60√2', '60√3'], eqHint: 'BC / sin 60° = 60 / sin 30°', formula: '正弦測距：BC / sin 60° = 60 / sin 30° ⇒ BC = 60√3 m' },
    { id: 'm2_3', scene: 'sea_cos', law: 'cos', pa: 30, pb: 50, deg: 120, ans: '70', opts: ['60', '70', '80', '10√19'] },
    { id: 'm2_4', scene: 'sea_cos', law: 'cos', pa: 30, pb: 50, deg: 60, ans: '10√19', opts: ['60', '70', '40', '10√19'] },
    { id: 'm2_5', scene: 'sea_cos', law: 'cos', pa: 30, pb: 40, deg: 90, ans: '50', opts: ['50', '60', '70', '10√19'] }
  ].map(item => {
    if (item.law === 'sine') return surveyTriangle(item);
    const { pa, pb, deg, ans } = item;
    const eqHint = `BC² = ${pa}² + ${pb}² − 2·${pa}·${pb}·cos ${deg}°`;
    const square = Math.round(pa*pa + pb*pb - 2*pa*pb*Math.cos(deg*Math.PI/180));
    return surveyTriangle({ ...item, eqHint, formula: `BC² = ${square}，所以 BC = ${ans} m。` });
  })
};

export { LV18_SURVEY_POOLS };

export function surveyReason({ scene, horizontal }) {
  switch (scene) {
    case 'searchlight': return '已知塔高和俯角，用正切求水平距離。';
    case 'jeep': return horizontal ? '等腰三角形給出斜邊，水平距離是仰角的鄰邊。' : '先用等腰三角形求斜邊，再用正弦求塔高。';
    case 'sea_sine': return '已知對邊 AB 和對角 C，用正弦定理。';
    case 'sea_cos': return '已知 AB、AC 和夾角 A，用餘弦定理。';
  }
}

export function drawSurvey(phase, bags) {
  if (!bags[phase]?.length) {
    const pool = LV18_SURVEY_POOLS[phase];
    // 測距階段必須各出一道正弦與餘弦定理。
    bags[phase] = phase === 2
      ? shuffle(['sine', 'cos'].map(law => shuffle(pool.filter(q => q.law === law))[0]))
      : shuffle(pool);
  }
  let q = bags[phase].shift();
  // 巡航第二題保留等腰推理，改求停車點到塔底的水平距離。
  if (phase === 1 && bags[phase].length === 1) {
    const d = q.walkDist;
    q = { ...q, horizontal: true, ans: String(d/2), opts: q.hypOpts,
      formula: `車到塔底的距離 d = ${d} × cos 60° = ${d/2} m。` };
  }
  return { ...q, phase, shuffledOpts: shuffle(q.opts), shuffledHypOpts: shuffle(q.hypOpts ?? []) };
}
