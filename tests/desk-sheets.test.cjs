const test=require('node:test');
const assert=require('node:assert/strict');
const desk=require('../dist/desk-sheets');
const Prediction=require('../dist/bench-prediction');
const Sequence=require('../dist/bench-sequence');
const Seq=require('../dist/terminal/sequence-core');

test('the sheet does both calculations from selected conditions without a numeric guess',()=>{
  const model=Prediction(), html=(writing)=>desk.rate(model.desk(),{},model.choices,true,writing);
  assert.match(html(),/Work out A and B/);
  assert.doesNotMatch(html(),/MODEL VALUES|type="number"/);
  model.act('work',{half:4,age:2});
  assert.match(html('rate'),/data-work="rate" data-writing/);
  assert.match(html(),/ln\(2\) ÷ 4/);
  assert.match(html(),/0\.707/);
  assert.match(html(),/0\.293/);
  assert.deepEqual(model.figures(),[]);
  model.act('work-routes');
  assert.match(html('routes'),/data-work="routes" data-writing/);
  assert.match(html(),/exp\(−0\.60 × 2\)/);
  assert.doesNotMatch(html(),/undefined/);
  assert.match(html(),/0\.524/);assert.match(html(),/0\.175/);
  assert.match(html(),/File in notebook/);
  assert.doesNotMatch(html(),/type="number"/);
  assert.deepEqual(model.figures()[0].observed,[]);
  assert.match(model.summary(model.choices[0])[0],/No instrument reading/);
  model.act('work',{half:1,age:0});
  assert.match(html(),/≈ <b>1\.000/);
  assert.match(html(),/≈ <b>0\.000/);
});
test('evidence slips use exact run values and one-step likelihoods match the joint posterior',()=>{
  const model=Sequence(5,422);model.act('dose');
  for(let i=0;i<3;i++){
    model.act('set-'+model.replayState().next);model.act('read');
    const data=model.desk().readings, audit=desk.audit(data,i);
    const weights=audit.rows.map(c=>c.prior*c.like), z=weights.reduce((a,b)=>a+b,0);
    audit.rows.forEach((r,j)=>assert.ok(Math.abs(r.posterior-weights[j]/z)<1e-12));
    assert.ok(Math.abs(audit.after-Seq.posterior(data).pI)<1e-12);
    const hidden=desk.posterior(model.desk(),{},model.choices,false,i,new Set());
    assert.match(hidden,/Work out the probability update/);
    assert.doesNotMatch(hidden,/One update · four candidates|type="number"/);
    const open=desk.posterior(model.desk(),{},model.choices,false,i,new Set([i]),'audit-'+i);
    assert.match(open,/One update · four candidates/);
    assert.match(open,/data-writing="true"/);
    assert.match(open,/Multiply and normalize/);
    assert.ok(open.includes((audit.after*100).toFixed(1)+'%'));
  }
  assert.equal(model.desk().readings[2].t,null);
});

test('short formulas still get a deliberate stroke and long ones take longer',()=>{
  const motion=require('../dist/ink-motion');
  assert.ok(motion.strokeTime(30)>=700);
  assert.ok(motion.strokeTime(200)>1800);
  assert.ok(motion.strokeTime(270)>motion.strokeTime(200));
});

test('physical paper requires a horizontal swipe, waits for unfinished ink and keeps exact formulas',()=>{
  const folio=require('../dist/desk-folio');
  const p=Prediction(), phases=()=>folio.rate(p.desk(),{},p.choices);
  assert.deepEqual([folio.directions(-60,4),folio.directions(90,5),folio.directions(6,90),folio.directions(15,0)],[-1,1,0,0]);
  assert.equal(folio.canTurn(phases()[0],0),false);
  p.act('work',{half:4,age:2});
  assert.equal(folio.canTurn(phases()[0],0),true);
  assert.equal(folio.canTurn(phases()[1],2),false);
  assert.equal(folio.canTurn(phases()[1],3),true);
  assert.match(folio.render(phases()[1],{shown:2}),/aria-label="Write B formed"/);
  assert.doesNotMatch(folio.render(phases()[1],{shown:2}),/Swipe along this line/);
  assert.match(folio.render(phases()[1],{shown:3}),/0\.707/);
  assert.equal(folio.bayes({readings:[]},{},[]).length,7);
});

test('sheet height, not a change of lesson step, decides where paper is split',()=>{
  const folio=require('../dist/desk-folio');
  const bench=Prediction(), ink=new Set(), flow=()=>folio.stream(folio.rate(bench.desk(),{},bench.choices),ink);
  assert.deepEqual(flow().map(x=>x.key),['setup-print']);
  assert.match(flow()[0].html,/First-order rate law/);
  assert.match(flow()[0].html,/data-trace="rate-start"/);
  assert.doesNotMatch(flow()[0].html,/Recalculate|Use these conditions/);
  bench.act('work',{half:4,age:2});
  assert.deepEqual(flow().map(x=>x.key),['setup-print','rate-line-0','rate-line-1','rate-line-2']);
  assert.doesNotMatch(flow()[0].html,/rate-start/);
  assert.equal(folio.fit([145,187,228,270],325),4);
  assert.equal(folio.fit([145,187,228,270],211),2);
  for(let i=0;i<3;i++)ink.add('rate-line-'+i);
  assert.equal(flow().at(-1).key,'branches-print');
  assert.match(folio.unitMarkup(flow()[2]),/0\.707/);
});

test('a partially written leaf slides aside without advancing and can be recovered',()=>{
  const {paperTurn,paperPose}=require('../dist/desk-folio');
  assert.equal(paperTurn(1,{parked:false,index:0,advance:false}),'park');
  assert.equal(paperTurn(-1,{parked:true,index:0,advance:false}),'retrieve');
  assert.equal(paperTurn(-1,{parked:false,index:0,advance:false}),null);
  assert.equal(paperTurn(1,{parked:false,index:1,advance:true}),'advance');
  assert.equal(paperTurn(-1,{parked:false,index:1,advance:false}),'previous');
  assert.deepEqual(paperPose(0,0),{x:0,y:0,tilt:0,light:0});
  const lifted=paperPose(-96,18);
  assert.ok(lifted.x<-86&&lifted.x>-96);
  assert.ok(lifted.y<0&&lifted.tilt<0&&lifted.light===1);
  assert.equal(paperPose(-800,0).x,-380);
});

test('the first Bayesian reading prints shared formulas separately from the worked values',()=>{
  const folio=require('../dist/desk-folio');
  const obs={t:6,y:.496};
  const pages=folio.bayes({readings:[obs,obs]}, {},[]);
  const first=pages.find(p=>p.key==='slip-0');
  const repeat=pages.find(p=>p.key==='slip-1');
  assert.match(first.content,/0\.496/);
  assert.match(first.content,/Bayesian update formulas/);
  assert.match(first.content,/predictive standard deviation/);
  assert.match(first.content,/all four candidates/);
  assert.match(first.content,/Worked example/);
  assert.match(first.lines[1][1],/0\.496/);
  assert.match(pages.find(p=>p.key==='update-0').content,/Add the two rate candidates/);
  assert.doesNotMatch(repeat.content,/Bayesian update formulas/);
});

test('the reading starts face down, then becomes a non-button ticket with the measured value',()=>{
  const folio=require('../dist/desk-folio');
  const closed=folio.bayes({readings:[]},{},[])[0];
  const open=folio.bayes({readings:[{t:6,y:.411}]},{},[])[0];
  assert.match(closed.content,/bayes-ticket-back/);
  assert.match(closed.content,/data-desk="pull-0"/);
  assert.doesNotMatch(closed.content,/class="folio-reading"/);
  assert.match(open.content,/bayes-ticket-open/);
  assert.match(open.content,/data-reading-ticket="0"/);
  assert.match(open.content,/0\.411/);
  assert.doesNotMatch(open.content,/data-desk="pull-0"/);
});
