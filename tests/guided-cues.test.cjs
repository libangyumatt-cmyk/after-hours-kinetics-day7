'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {next}=require('../dist/guided-cues.js');
const one=require('../dist/day-one.js'), core=require('../dist/bench-core.js'), run=require('../dist/run.js');
const planned=require('../dist/bench-design.js'), manual=require('../dist/bench-day-four.js'), branch=require('../dist/bench-branch.js');
const folio=require('../dist/desk-folio.js');

function twin(day,s,tool){
  const first=day===1, started=s.tubes.control.start!==null;
  return next({day,guided:true,tool,started,finished:s.judgment,read:s.read,
    canStart:!started&&!tool.load&&(first||core.canFinishPrep(s)),
    dosing:first&&one.dosing(s),doses:s.dayOne?.doses,doseVolume:one.doseVolume,
    receivers:tool.load?core.keys.filter(k=>core.canTransfer(s,k,tool.load.volume)).map(k=>'rack:'+k):[],
    draw:core.keys.filter(k=>(!first||one.readyToSample(s))&&core.canSample(s,k)),aliquot:core.aliquot,
    canWait:core.canWait(s),canRead:core.keys.every(k=>s.tubes[k].sample)});
}
for(const reagent of ['solvent','B'])test('Day 1 follows the live '+reagent+' choice and unordered matched sampling',()=>{
  const s=one.create('guided',()=>.3),tool=run.pipette();
  const cue=()=>twin(1,s,tool);
  assert.deepEqual(cue().parts,['rack:mix']);
  one.mix(s);assert.deepEqual(cue().parts,['timer']);
  one.advanceToDose(s);assert.deepEqual(cue().parts,['pipette']);
  run.pickUp(tool);assert.equal(cue().action,'dial');
  tool.volume=150;
  assert.deepEqual(cue().parts,['stock:solvent','stock:B']);
  one.aspirate(s,tool,'solvent');
  assert.deepEqual(cue().parts,['rack:control','rack:spike']);
  one.dose(s,tool,'control');
  assert.deepEqual(cue().parts,['stock:solvent','stock:B']);
  one.aspirate(s,tool,reagent);
  assert.deepEqual(cue().parts,['rack:spike']);
  one.dose(s,tool,'spike');assert.deepEqual(cue(),{action:'time',parts:['timer']});
  assert.equal(s.clock,500);
  core.change(s,'wait',null,reagent==='B'?400:40);
  assert.equal(cue().action,'dial');tool.volume=50;
  assert.deepEqual(cue().parts,['rack:control','rack:spike']);
  for(const k of ['spike','control']){
    run.drawAliquot(s,tool,k);assert.deepEqual(cue().parts,['vials:'+k]);
    run.depositAliquot(s,tool,k);
    assert.deepEqual(cue().parts,k==='spike'?['rack:control']:['probe']);
  }
  one.read(s);assert.deepEqual(cue(),{action:'calc',parts:['book']});
  one.conclude(s,2);assert.equal(cue(),null);
});
test('Day 1 B first has one legal tube and leaves only the solvent dose',()=>{
  const s=one.create(),tool={held:true,load:null,volume:150};
  one.mix(s);one.advanceToDose(s);one.aspirate(s,tool,'B');
  assert.deepEqual(twin(1,s,tool).parts,['rack:spike']);
  one.dose(s,tool,'spike');assert.deepEqual(twin(1,s,tool).parts,['stock:solvent']);
});
for(const day of [3,4,6])test('Day '+day+' uses the current lesson preparation, timer and actual sample',()=>{
  const model=day===3?planned(42):day===4?manual(42):branch(()=>.2);
  const tool=run.pipette(),cue=()=>next({day,guided:true,p:model.info(),tool});
  const expect=(...parts)=>assert.deepEqual(cue().parts,parts);
  const pour=(src,dst)=>{
    assert.ok(cue().parts.includes(src));
    assert.ok(model.transfer(src,tool).job);
    assert.ok(cue().parts.includes(dst));
    assert.ok(model.transfer(dst,tool).job);
  };
  if(day!==4){
    assert.equal(cue().action,'plan');
    for(const a of day===3?['dose-2','plus-0','plus-5','lock-plan']:['mode-pulse','age-2.8','channel-A','lock-plan'])model.act(a);
  }
  expect('pipette');run.pickUp(tool);assert.equal(cue().action,'dial');
  tool.volume=500;expect('stock:A','stock:solvent');
  if(day===6){
    model.transfer('stock:solvent',tool);expect('rack:control','rack:spike');
    model.transfer('rack:spike',tool);pour('stock:A','rack:spike');
  }
  pour('stock:A','rack:control');expect('stock:solvent');pour('stock:solvent','rack:control');
  expect('rack:mix');model.act('mix-tube');expect('timer');
  model.act('advance-clock',{targetAge:'5'});assert.equal(cue().action,'dial');
  tool.volume=model.info().volume;
  if(day===6)pour('stock:solvent','rack:control');
  pour('stock:B',day===6?'rack:spike':'rack:control');
  if(day===4){
    assert.deepEqual(cue(),{action:'choose',parts:['timer']});
    model.act('sample-reference');expect('timer'); // No reference before a first reading.
    model.act('advance-clock',{targetAge:'6.00'});model.act('sample-now');
  }else if(model.info().stage==='wait-sample'){
    expect('timer');model.act('advance-clock');
  }
  tool.volume=50;
  pour(model.info().reference?'stock:ref':'rack:control','vials:control');
  if(day===6)pour('rack:spike','vials:spike');
  expect('probe');model.act('read-vial');
  if(day===4){
    expect('timer','book');
    model.act('sample-reference');pour('stock:ref','vials:control');
    expect('probe');model.act('read-vial');expect('timer','book');
    for(const age of [7,7.5,8]){
      model.act('advance-clock',{targetAge:age});model.act('sample-now');
      pour('rack:control','vials:control');model.act('read-vial');
    }
    expect('book');
  }
  if(day===6)assert.deepEqual(cue(),{action:'results',parts:['book']});
  if(day===3){
    if(model.info().stage==='wait-sample'){expect('timer');model.act('advance-clock');}
    pour(model.info().reference?'stock:ref':'rack:control','vials:control');
    expect('probe');model.act('read-vial');assert.equal(cue().action,'results');
  }
});
test('Day 7 preparation respects current space, with no prescribed dose or sampling time',()=>{
  const s=run.create(),tool=run.pipette(),parts=()=>twin(7,s,tool).parts;
  assert.deepEqual(parts(),['pipette']);
  run.pickUp(tool);assert.deepEqual(parts(),['stock:A','stock:B','stock:solvent']);
  for(const k of core.keys)for(const reagent of ['A','B']){
    tool.volume=600;run.aspirate(s,tool,reagent);
    assert.deepEqual(parts(),k==='control'?['rack:control','rack:spike']:['rack:spike']);
    run.dispense(s,tool,k);
  }
  assert.deepEqual(parts(),['rack:mix']);run.mix(s);assert.deepEqual(parts(),['timer']);
  core.change(s,'wait',null,100);tool.volume=50;assert.deepEqual(parts(),['rack:control','rack:spike']);
});
test('Desk guidance is scoped to the current uncompleted leaf, never replay, Lab or extras',()=>{
  for(const day of [2,5]){
    const x={day,guided:true};assert.deepEqual(next(x),{action:'paper',parts:['desk']});
    const model=day===2?require('../dist/bench-prediction.js')():require('../dist/bench-sequence.js')(5,42);
    const pages=(day===2?folio.rate:folio.bayes)(model.desk(),{},model.choices);
    const pending=folio.stream(pages,new Set(),false).find(u=>!u.ready);
    assert.match(pending.html,day===2?/data-trace="rate-start"/:/data-desk="pull-0"/);
    for(const block of [{guided:false},{view:'calendar'},{replaying:true},{scan:{}},{finished:true},{free:true},{day:8},{day:9}])
      assert.equal(next({...x,...block}),null);
  }
});
