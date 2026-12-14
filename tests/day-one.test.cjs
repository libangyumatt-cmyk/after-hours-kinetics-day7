const test=require('node:test');
const assert=require('node:assert/strict');
const day=require('../dist/day-one.js'),core=require('../dist/bench-core.js'),run=require('../dist/run.js');
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,`${x} vs ${y}`);
const start=(model=0)=>{
  const s=day.create('lab',()=>model?.75:.25), tool=run.pipette();run.pickUp(tool);
  day.mix(s);return {s,tool};
};
const wait=(s,v)=>{
  assert.equal(day.canWait(s,v),true);core.change(s,'wait',null,v);
};
function pulse(s,tool,withB){
  wait(s,400);wait(s,100);assert.equal(day.canWait(s,100),false);
  tool.volume=150;
  assert.equal(day.aspirate(s,tool,'solvent'),true);assert.ok(day.dose(s,tool,'control'));
  assert.equal(day.aspirate(s,tool,withB?'B':'solvent'),true);assert.ok(day.dose(s,tool,'spike'));
  assert.equal(day.dosed(s),true);
}
const sample=(s,tool,key)=>{
  tool.volume=50;assert.ok(run.drawAliquot(s,tool,key));assert.ok(run.depositAliquot(s,tool,key));
};
test('the same pre-dose curve and an equal treatment volume preserve the control in both models',()=>{
  for(const t of [0,10,160,499,500,890,2000]){
    near(day.expected(t,0,null),day.expected(t,1,null));
    near(day.expected(t,0,'solvent'),day.expected(t,1,'solvent'));
  }
  near(day.expected(500,0,'B'),day.expected(500,0,'solvent'));
  near(day.expected(1000,0,'B')-day.expected(1000,0,'solvent'),day.separation(1000,true));
  near(day.expected(1000,1,'B'),day.expected(1000,1,'solvent'));
});
test('the pre-dose notebook chart uses the actual A prediction up to the dose',()=>{
  near(day.baseline(0),1);
  const immediatelyBefore=day.baseline(day.pulse/100);
  assert.equal(immediatelyBefore.toFixed(3),'0.449');
  for(const model of [0,1]){
    near(immediatelyBefore,day.expected(day.pulse,model,null));
    assert.ok(day.expected(day.pulse,model,'solvent')<immediatelyBefore);
  }
});
test('dosing starts at five minutes, requires real transfers, and control cannot receive B stock',()=>{
  const {s,tool}=start();
  assert.equal(day.read(s),null);
  tool.volume=150;
  assert.equal(day.aspirate(s,tool,'B'),false);
  wait(s,400);assert.equal(day.canWait(s,400),false);wait(s,100);
  assert.equal(day.aspirate(s,tool,'A'),false);
  tool.volume=200;assert.equal(day.aspirate(s,tool,'B'),false);
  tool.volume=150;assert.equal(day.aspirate(s,tool,'B'),true);
  assert.equal(day.dose(s,tool,'control'),null);assert.equal(tool.load.reagent,'B');
  assert.ok(day.dose(s,tool,'spike'));assert.equal(day.canWait(s,100),false);
  assert.ok(day.aspirate(s,tool,'solvent'));assert.equal(day.dose(s,tool,'spike'),null);
  assert.ok(day.dose(s,tool,'control'));assert.equal(day.readyToSample(s),false);
  wait(s,100);assert.equal(day.readyToSample(s),true);
  core.keys.forEach(key=>assert.equal(core.vol(s.tubes[key].base),1150));
});
test('probe uses both physical aliquots; a late read can distinguish each hidden model',()=>{
  for(const model of [0,1]){
    const {s,tool}=start(model);pulse(s,tool,true);wait(s,400);wait(s,100);
    sample(s,tool,'control');assert.equal(day.read(s),null);
    sample(s,tool,'spike');core.change(s,'quenchBoth');wait(s,100);
    const pair=day.read(s);assert.equal(pair.control.age,1000);assert.equal(pair.spike.age,1000);
    near(pair.delta,model===0?day.separation(1000,true):0);
    assert.equal(day.read(s),null);
    assert.equal(day.conclude(s,model).support,model);assert.equal(day.conclude(s,model),null);
  }
});
test('solvent-only, near-immediate sampling and unequal effective ages are inconclusive',()=>{
  for(const situation of ['solvent','too early','mismatched']){
    const {s,tool}=start(0);pulse(s,tool,situation!=='solvent');wait(s,situation==='too early'?10:400);
    sample(s,tool,'control');
    if(situation==='mismatched'){core.change(s,'quench','control');wait(s,100);}
    sample(s,tool,'spike');
    const pair=day.read(s);
    assert.equal(pair.valid,situation!=='mismatched');
    assert.equal(day.evaluate(pair,situation!=='solvent').support,2);
  }
});
test('the timer can jump precisely to the dosing time, logs only elapsed time and cannot bypass dosing',()=>{
  const s=day.create('lab');
  assert.equal(day.advanceToDose(s),false);
  day.mix(s);wait(s,100);
  assert.ok(day.advanceToDose(s));
  assert.equal(s.clock,500);
  assert.deepEqual(s.events.at(-1),{type:'wait',clock:500,round:1,value:400});
  assert.equal(day.dosing(s),true);
  assert.equal(day.advanceToDose(s),false);
  assert.equal(day.canWait(s,100),false);
  assert.equal(day.read(s),null);
});
