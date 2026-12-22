const test=require('node:test');
const assert=require('node:assert/strict');
const B=require('../dist/bench-core.js');
const R=require('../dist/run.js');
const K=require('../dist/kinetics.js');
const open=(mode='guided')=>R.start(mode,()=>0);
const wait=(s,t)=>B.change(s,'wait',null,t);
const take=s=>B.keys.forEach(k=>B.change(s,'sample',k));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);
test('playable slice starts with two matched preloaded mixtures',()=>{
  const s=open();assert.equal(s.clock,0);assert.equal(s.events.length,1);
  for(const k of B.keys){
    assert.equal(s.tubes[k].start,0);assert.equal(B.vol(s.tubes[k].base),1300);
    close(B.baseMM(s.tubes[k].base,'A'),.50/1.30);
    assert.equal(B.canSample(s,k),false);
  }
  close(B.baseMM(s.tubes.spike.base,'B')-B.baseMM(s.tubes.control.base,'B'),.60/1.30);
});
test('quenching both at a common age freezes the predicted read after waiting',()=>{
  const s=open();wait(s,100);take(s);B.change(s,'quenchBoth');wait(s,400);
  B.change(s,'read');const q=s.pairs[0];assert.equal(q.readClock,500);assert.equal(q.control.age,100);
  assert.equal(q.spike.age,100);assert.equal(q.valid,true);
  close(q.delta,K.expected(s.h,1)*(.60/1.30)/K.dose);
});
test('one late quench changes the read and stops it being a matched pair',()=>{
  const s=open('lab');wait(s,40);take(s);B.change(s,'quench','control');wait(s,40);B.change(s,'quench','spike');B.change(s,'read');
  const q=s.pairs[0];assert.equal(q.control.drawAge,q.spike.drawAge);assert.equal(q.control.age,40);assert.equal(q.spike.age,80);assert.equal(q.valid,false);
  assert.equal(B.canConclude(s),true);B.change(s,'submit',null,2);assert.equal(s.review,false);
  B.change(s,'review');assert.equal(s.review,true);
});
test('both live vials use the clock at read',()=>{
  const s=open();wait(s,40);take(s);wait(s,100);B.change(s,'read');
  const q=s.pairs[0];assert.equal(q.valid,true);assert.equal(q.control.age,140);assert.equal(q.spike.age,140);
});
test('interactive start is empty and cannot mix until both stocks are in both tubes',()=>{
  const s=R.create('lab',()=>0);
  assert.equal(s.mode,'lab');assert.equal(s.events.length,0);
  B.keys.forEach(k=>{assert.equal(B.vol(s.tubes[k].base),0);assert.equal(s.tubes[k].start,null);});
  assert.throws(()=>R.mix(s));assert.equal(s.prepDone,false);
  for(const [k,recipe] of Object.entries(R.recipes))for(const [reagent,volume] of Object.entries(recipe))B.change(s,'transfer',k,{reagent,volume});
  R.mix(s);assert.equal(s.prepDone,true);assert.deepEqual(B.comparePrep(s.tubes.control.base,s.tubes.spike.base),[]);
  assert.throws(()=>B.change(s,'transfer','control',{reagent:'A',volume:50}));
  wait(s,100);take(s);B.change(s,'quenchBoth');B.change(s,'read');
  assert.deepEqual(R.difference(s.pairs[0].spike,s.pairs[0].control),{c:s.pairs[0].delta,t:0});
  B.change(s,'next');assert.equal(s.round,2);assert.equal(s.pairs.length,1);assert.equal(B.vol(s.tubes.control.base),0);
});
test('notebook subtraction is directional and unmatched evidence is not counted',()=>{
  const s=open();wait(s,40);take(s);B.change(s,'quench','control');wait(s,100);B.change(s,'quench','spike');B.change(s,'read');
  const p=s.pairs[0];assert.equal(R.difference(p.spike,p.control).t,100);assert.equal(R.difference(p.control,p.spike).t,-100);
  assert.equal(B.infer(s.pairs).valid,0);
  R.conclude(s,2);assert.equal(s.judgment.answer,2);
});
test('pickup, dial, aspirate and dispense are distinct operations',()=>{
  const s=R.create('lab',()=>0),tip=R.pipette();
  assert.equal(R.aspirate(s,tip,'A'),false);
  R.pickUp(tip);R.dial(tip,50);assert.equal(tip.volume,300);
  assert.equal(R.aspirate(s,tip,'A'),true);
  assert.equal(B.vol(s.tubes.control.base),0);
  assert.equal(R.dial(tip,250),false);
  assert.equal(R.aspirate(s,tip,'B'),false);
  assert.throws(()=>R.setDown(tip));
  assert.deepEqual(R.dispense(s,tip,'control'),{reagent:'A',volume:300});
  assert.equal(s.tubes.control.base.A,300);assert.equal(s.tubes.spike.base.A,0);
  assert.equal(R.dispense(s,tip,'spike'),null);
  assert.equal(s.events.length,1);assert.equal(s.events[0].type,'transfer');
  R.setDown(tip);assert.equal(tip.held,false);
});
test('a rejected transfer does not add liquid or empty the pipette',()=>{
  const s=R.create('guided',()=>0),tip=R.pipette();
  R.pickUp(tip);R.dial(tip,250);R.dial(tip,250);R.dial(tip,250);
  assert.equal(tip.volume,800);
  R.aspirate(s,tip,'solvent');R.dispense(s,tip,'control');
  R.aspirate(s,tip,'A');assert.equal(R.dispense(s,tip,'control'),null);
  assert.equal(tip.load.reagent,'A');assert.equal(s.tubes.control.base.solvent,800);
  R.dispense(s,tip,'spike');assert.equal(s.tubes.spike.base.A,800);
});
test('an aliquot is timestamped at aspiration, stays live in the tip and must go into its own vial',()=>{
  const s=open('lab'),p=R.pipette();
  R.pickUp(p);wait(s,40);
  assert.equal(R.drawAliquot(s,p,'control'),false);R.dial(p,-250);
  assert.equal(R.drawAliquot(s,p,'control'),true);
  assert.equal(s.tubes.control.removed,50);assert.equal(s.tubes.control.sample,null);
  assert.equal(B.canQuench(s,'control'),false);
  assert.equal(R.depositAliquot(s,p,'spike'),null);
  wait(s,40);R.depositAliquot(s,p,'control');
  const v=B.timing(s.tubes.control,s.clock);
  assert.equal(v.drawAge,40);assert.equal(v.age,80);assert.equal(s.tubes.control.removed,50);
  R.drawAliquot(s,p,'spike');R.depositAliquot(s,p,'spike');B.change(s,'quenchBoth');
  wait(s,100);B.change(s,'read');
  assert.equal(s.pairs[0].valid,true);assert.equal(s.pairs[0].control.age,80);
  assert.equal(s.pairs[0].control.drawAge,40);assert.equal(s.pairs[0].spike.drawAge,80);
});
test('waste handles stock and sample without creating a reading or restoring tube volume',()=>{
  const p=R.pipette(),prep=R.create();
  R.pickUp(p);R.aspirate(prep,p,'A');R.discard(prep,p);
  assert.equal(prep.waste,250);assert.equal(prep.tubes.control.base.A,0);
  const s=open();R.dial(p,-250);wait(s,40);R.drawAliquot(s,p,'control');
  assert.equal(R.discard(s,p).volume,50);assert.equal(s.waste,50);assert.equal(p.load,null);
  assert.equal(s.tubes.control.removed,50);assert.equal(s.tubes.control.sample,null);
  assert.equal(s.events.at(-1).type,'discard');
  R.drawAliquot(s,p,'control');R.depositAliquot(s,p,'control');
  assert.equal(s.tubes.control.removed,100);assert.equal(s.pairs.length,0);
});
test('the visual timer interpolates without changing the simulation clock',()=>{
  const s=open();const before=s.clock;wait(s,400);
  assert.deepEqual([-1,0,.25,.5,.75,1,2].map(x=>R.frameTime(before,s.clock,x)),[0,0,63,200,338,400,400]);
  assert.equal(s.clock,400);
});
function examplePair(round,control,spike,sameAge=true){
  const c={base:{A:250,B:250,solvent:500},age:100,y:control};
  const b={base:{A:250,B:400,solvent:350},age:sameAge?100:140,y:spike};
  const reasons=B.compare(c,b);
  return {control:c,spike:b,round,delta:spike-control,valid:!reasons.length,reasons};
}
test('the notebook posterior exposes the same six-case update as inference',()=>{
  const pair=examplePair(1,.387,.368);
  const step=B.inferThrough([pair],0);
  assert.equal(step.rows.length,6);assert.equal(step.valid,1);assert.equal(step.usedBefore,0);
  assert.deepEqual(step.prior,[.5,.5]);
  const w=K.cases.map(h=>{
    const d=B.concentration(h,1,pair.spike.base)-B.concentration(h,1,pair.control.base);
    return Math.exp(-.5*((-.019-d)/(Math.sqrt(2)*.045))**2)/6;
  });
  const total=w.reduce((a,b)=>a+b,0);
  close(step.weightSum,total);
  close(step.posterior[0],w.slice(0,3).reduce((a,b)=>a+b,0)/total);
  close(step.posterior[0],B.infer([pair]).p);
  assert.ok(step.posterior[1]>.75,'small negative ΔC favors Model II in this scenario');
  step.rows.forEach((r,i)=>{close(r.delta,r.spike-r.control);close(r.weight,w[i]);close(r.posterior,r.weight/total);});
});
test('second evidence pair uses the previous posterior and invalid pairs do not change it',()=>{
  const a=examplePair(1,.387,.368),bad=examplePair(2,.15,.8,false),b=examplePair(3,.26,.45);
  const first=B.inferThrough([a,bad,b],0),skip=B.inferThrough([a,bad,b],1),last=B.inferThrough([a,bad,b],2);
  assert.deepEqual(skip.prior,skip.posterior);
  assert.deepEqual(first.posterior,skip.posterior);
  assert.equal(last.usedBefore,1);assert.equal(last.valid,2);
  assert.deepEqual(last.prior,first.posterior);
  last.rows.forEach((r,i)=>close(r.prior,first.rows[i].posterior));
  close(last.posterior[0],B.infer([a,b]).p);
  close(B.inferThrough([]).posterior[1],.5);
});
test('hypotheses are dated, locked at readout, and kept independently across rounds',()=>{
  const s=R.create('lab',()=>0);
  const first=R.saveForecast(s,{model:'I',age:100,delta:.1,why:'The early response should be stronger.'});
  assert.equal(first.beforeMix,true);assert.equal(first.clock,0);
  for(const [k,r] of Object.entries(R.recipes))for(const [reagent,volume] of Object.entries(r))B.change(s,'transfer',k,{reagent,volume});
  R.mix(s);wait(s,100);take(s);B.change(s,'read');
  const p=s.pairs[0],compare=R.compareForecast(p,first);
  assert.equal(compare.atPlannedAge,true);close(compare.error,p.delta-.1);
  assert.equal(R.saveForecast(s,{model:'II',age:100,delta:0}),null);
  B.change(s,'next');
  assert.equal(R.saveForecast(s,{model:'unsure',age:35,delta:0}),null);
  const second=R.saveForecast(s,{model:'II',age:400,delta:null});
  assert.equal(second.round,2);assert.equal(second.delta,null);assert.equal(s.forecasts[1],first);
});
test('prediction error is only reported for a valid pair measured at the planned effective age',()=>{
  const mismatched=examplePair(1,.387,.368,false);
  assert.deepEqual(R.compareForecast(mismatched,{age:100,delta:.015}),{matchedAge:false,atPlannedAge:false,error:null});
  const p=examplePair(1,.387,.368);
  assert.deepEqual(R.compareForecast(p,{age:80,delta:.015}),{matchedAge:true,atPlannedAge:false,error:null});
  assert.deepEqual(R.compareForecast(p,undefined),{matchedAge:true,atPlannedAge:null,error:null});
});

test('pipette dial keeps rapid taps local without disabling numeric editing',()=>{
  const read=name=>require('node:fs').readFileSync(require.resolve('../dist/'+name),'utf8');
  const css=read('lab.css');
  const dial=css.match(/\.pip-controls,\s*\.pip-controls button\s*\{([^}]+)\}/)[1];
  const field=css.match(/\.pip-controls input\s*\{([^}]+)\}/)[1];
  assert.match(dial,/touch-action:\s*manipulation/);
  assert.match(css,/\.pip-controls :is\(\[data-dial\],#dose-volume,#sample-volume\)\s*\{touch-action:\s*none\}/);
  for(const prefix of ['-webkit-','']){
    assert.match(dial,new RegExp('(?:^|[;\\s])'+prefix+'user-select:\\s*none'));
    assert.match(field,new RegExp('(?:^|[;\\s])'+prefix+'user-select:\\s*text'));
  }
  assert.match(dial,/-webkit-touch-callout:\s*none/);
  assert.match(field,/-webkit-touch-callout:\s*default/);
  const tip=R.pipette();
  R.pickUp(tip);
  for(let volume=300;volume<=750;volume+=50){R.dial(tip,50);assert.equal(tip.volume,volume);}
  R.dial(tip,-250);assert.equal(tip.volume,500);
});
