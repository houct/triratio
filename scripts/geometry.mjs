import assert from 'node:assert/strict';
import { build } from 'esbuild';

// 與畫圖程式分開驗算。涵蓋所有靜態題，不依賴抽題機率。
const near = (a,b,id) => assert.ok(Math.abs(a-b)<1e-5, id + ' ' + a + ' ≠ ' + b);
function value(text) {
  if (text.includes('/')) {
    const [n,d] = text.split('/');
    return Number(n)/Number(d);
  }
  const [n,r] = text.split('√');
  return r ? Number(n || 1) * Math.sqrt(Number(r)) : Number(text);
}

let tested = 0;
for (const level of [15,16,17]) {
  const file = 'src/levels/sea3/Level' + level + 'Questions.js';
  const result = await build({entryPoints:[file], bundle:true, format:'esm', write:false});
  const bank = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
  for (const q of Object.values(bank).flat().filter(q=>q.pts)) {
    const side = q.pts.map((p,i) => {
      const [a,b] = q.pts.filter((_,j)=>i!==j);
      return Math.hypot(a[0]-b[0],a[1]-b[1]);
    });
    const cosine = side.map((c,i)=>{
      const [a,b] = side.filter((_,j)=>j!==i);
      return (a*a+b*b-c*c)/(2*a*b);
    });
    const index = e => e.id ? 3 - Number(e.id[1]) - Number(e.id[2]) : 2-e.idx;
    const v = a => a.v ?? Number(a.id[1]);
    for (const a of q.angles) {
      const deg = parseFloat(a.deg ?? a.label);
      if (Number.isFinite(deg)) near(Math.acos(cosine[v(a)])*180/Math.PI,deg,q.id);
    }
    const lengths = q.edges.filter(e=>Number.isFinite(value(e.label)));
    const unit = side[index(lengths[0])] / value(lengths[0].label);
    for (const e of lengths) near(side[index(e)]/unit,value(e.label),q.id);
    const target = q.angles.find(a=>a.ok || a.role==='target' || a.role==='inc');
    if (level===15) for (const e of q.edges) assert.equal(e.ok,index(e)!==v(target),q.id);
    if (level===16) near(index(q.edges.find(e=>e.ok)),v(target),q.id);
    if (level===17) for (const e of q.edges) assert.equal(e.role==='adj',index(e)!==v(target),q.id);
    if (q.ans) {
      const [a,b,c] = side.map(s=>s/unit);
      const p = (a+b+c)/2;
      const area = Math.sqrt(p*(p-a)*(p-b)*(p-c));
      const radius = a*b*c/(4*area);
      if (q.knownR) near(q.knownR,radius,q.id);
      const expected = level===15 ? area : q.mode==='cos' ? cosine[v(target)] :
        q.askLabel==='R' ? radius : side[index(q.edges.find(e=>e.label==='x'))]/unit;
      near(expected,value(q.ans),q.id);
      assert.equal(q.opts.filter(x=>Math.abs(value(x)-expected)<1e-5).length,1,q.id);
    }
    tested++;
  }
}
assert.equal(tested,40);
console.log('40 道靜態題的邊角、標籤與心算選項驗證通過');

const survey = await build({ entryPoints:['src/levels/sea3/Level18Questions.js'], bundle:true, format:'esm', write:false });
const {LV18_SURVEY_POOLS} = await import('data:text/javascript;base64,'+Buffer.from(survey.outputFiles[0].contents).toString('base64'));
for (const q of LV18_SURVEY_POOLS[2]) {
  const [a,b,c]=q.pts;
  const dist=(p,r)=>Math.hypot(p[0]-r[0],p[1]-r[1]);
  const angle=(x,y,z)=>Math.acos((x*x+y*y-z*z)/(2*x*y))*180/Math.PI;
  const ab=dist(a,b), bc=dist(b,c), ca=dist(c,a);
  near(angle(bc,ca,ab),q.deg ?? q.angC,q.id);
  if (q.law==='sine') {
    near(angle(ab,ca,bc),q.angA,q.id);
    near(q.ab*bc/ab,value(q.ans),q.id);
  } else {
    near(q.pa*bc/ca,q.pb,q.id);
    near(q.pa*ab/ca,value(q.ans),q.id);
  }
}
assert.ok(new Set(LV18_SURVEY_POOLS[2].filter(q => q.law === 'cos').map(q => q.ans)).size >= 3);
console.log('5 道海圖測距的島位、角度與答案驗證通過');
