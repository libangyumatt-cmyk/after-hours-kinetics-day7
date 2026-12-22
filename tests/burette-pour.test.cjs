'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const F=require('../dist/free-bench.js');
const V=require('../dist/vis-bench.js');
const [pure,premix]=G.stocks;

test('one hold meters only its unsent portion, release preserves both volumes and the stopcock still works',()=>{
  const g=G.create(),b=g.burette,v=g.vessels.cylinder7;
  assert.ok(G.move(g,'cylinder7','hand'));
  G.receive(v,G.stockLiquid(premix,10000));
  assert.equal(G.charge(g,'cylinder8',3000),0);
  assert.equal(G.charge(g,pure,3000),0);
  assert.equal(G.charge(g,'cylinder7',-1),0);
  assert.equal(G.pour(g,'burette'),.05);
  let sent=0;
  for(const ms of [150,250,600,600,1100,1300,1300])sent+=G.charge(g,'cylinder7',ms,sent);
  assert.equal(sent,3000);
  assert.equal(G.volume(b),3050);
  assert.equal(G.volume(v),6950);
  assert.equal(G.alcohol(b.solution),1525);
  assert.ok(G.move(g,'cylinder7','pan'));
  assert.equal(G.charge(g,'cylinder7',2000,sent),0);
  assert.ok(G.move(g,'cylinder8','hand')&&G.move(g,'cylinder8','buret'));
  b.open=true;
  assert.equal(G.dispense(g,.5),1000);
  assert.ok(Math.abs(G.alcohol(g.vessels.cylinder8.solution)-500)<1e-8);
  assert.equal(G.drainBurette(g,()=>assert.fail('receiver is still attached')),0);
  assert.equal(G.volume(b),2050);
});

test('waste accepts only headroom, retains solute and ethanol totals, and never repeats an empty pour',()=>{
  const g=G.create(),f=F.create(),b=g.burette;
  const accept=(...args)=>F.addLiquid(f,...args);
  assert.equal(G.charge(g,pure,1100),1000);
  G.receive(b,{...G.stockLiquid(premix,3000),dissolved:.004});
  f.waste=F.capacity.waste-1000;
  b.fraction=.5;b.open=true;
  assert.equal(G.drainBurette(g,accept),1000);
  assert.equal(G.drainBurette(g,accept),0);
  assert.equal(f.waste,F.capacity.waste);
  assert.equal(b.open,false);assert.equal(b.fraction,0);
  assert.equal(G.volume(b),3000);
  assert.equal(G.alcohol(b.solution),1875);
  assert.equal(f.wasteSolute,.001);
  assert.equal(b.solution.dissolved,.003);
  assert.deepEqual(f.stocks,[250,750]);
  F.handoffWaste(f,'waste');
  assert.equal(G.drainBurette(g,accept),3000);
  assert.equal(G.drainBurette(g,accept),0);
  assert.equal(G.volume(b),0);
  assert.equal(b.solution,undefined);
  assert.deepEqual(f.stocks,[750,2250]);
});

test('old practical restores both independent 10 mL pieces without replacing the original glassware',()=>{
  const run=V.create();run.shared=true;run.glass.micro=false;
  G.move(run.glass,'cylinder','hand');
  G.receive(run.glass.vessels.cylinder,G.stockLiquid(pure,10020));
  delete run.glass.vessels.cylinder7;delete run.glass.vessels.cylinder8;
  const restored=V.restore(JSON.stringify(run)),g=restored.glass;
  assert.equal(G.held(g),'cylinder');
  assert.equal(g.vessels.cylinder.ml,10.02);
  assert.ok(G.move(g,'cylinder','pan'));
  for(const id of ['cylinder7','cylinder8']){
    assert.equal(G.specs[id].division,.2);
    assert.equal(g.vessels[id].slot,'cabinet');
    assert.ok(G.move(g,id,'hand'));
    assert.ok(G.place(g,id,{x:id==='cylinder7'?.4:.8,y:1.059,z:1}));
    assert.equal(G.stockPour(g,id==='cylinder7'?pure:premix,id,5000),10);
  }
  const again=V.restore(JSON.stringify(restored)).glass;
  assert.ok(G.move(again,'cylinder7','hand'));
  assert.equal(G.charge(again,'cylinder7',5000),10000);
  assert.equal(G.rinse(again),'cylinder7');
  assert.ok(G.finishRinse(again,'cylinder7'));
  assert.ok(G.move(again,'cylinder7','hand')&&G.move(again,'cylinder7','cabinet'));
  assert.equal(again.vessels.cylinder8.ml,10);
  assert.equal(G.alcohol(again.vessels.cylinder8.solution),5000);
});

test('a tab reload keeps an unassigned transfer together without creating an experiment or resuming flow',()=>{
  const s=V.create();s.shared=true;s.sandbox=F.create();s.glass.micro=false;
  assert.equal(V.transferSnapshot(s),null);
  G.move(s.glass,'cylinder8','hand');
  G.receive(s.glass.vessels.cylinder8,G.stockLiquid(premix,7300));
  G.charge(s.glass,'cylinder8',1200);
  s.glass.burette.open=true;
  s.sandbox.waste=1380;
  const r=V.restore(V.transferSnapshot(s));
  assert.equal(r.glass.burette.open,false);
  assert.equal(r.glass.burette.ml,2);
  assert.equal(r.glass.vessels.cylinder8.ml,5.3);
  assert.equal(r.sandbox.waste,1380);
  assert.equal(r.baseline,undefined);
  V.begin(s);
  assert.equal(V.transferSnapshot(s),null);
});
