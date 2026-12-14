'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const D4=require('../dist/bench-day-four.js');
const Course=require('../dist/course-core.js');
const Seq=require('../dist/terminal/sequence-core.js');
const makeTool=(volume=200)=>({held:true,load:null,volume});
function prepare(bench,tool){
  tool.volume=500;
  for(const part of ['stock:A','stock:solvent']){
    assert.equal(bench.transfer(part,tool).job,'aspirate');
    assert.equal(bench.transfer('rack:control',tool).job,'transfer');
  }
  bench.act('mix-tube');
  tool.volume=200;
}
function dose(bench,tool){
  prepare(bench,tool);bench.act('advance-clock',{targetAge:'5.00'});
  assert.equal(bench.display().age,5);
  assert.equal(bench.transfer('stock:B',tool).job,'aspirate');
  assert.equal(bench.transfer('rack:control',tool).job,'transfer');
  assert.equal(bench.display().volume,1200);
}
test('Day 4 cannot bypass the actual timed pipette dose or measure an empty vial',()=>{
  const bench=D4(42), tool=makeTool();
  assert.equal(bench.transfer('stock:B',tool).job,undefined);
  bench.act('dose');assert.equal(bench.info().dosed,false);
  prepare(bench,tool);bench.act('advance-clock',{targetAge:'5.00'});
  tool.volume=250;assert.equal(bench.transfer('stock:B',tool).job,undefined);assert.equal(tool.load,null);
  tool.volume=200;bench.transfer('stock:B',tool);
  assert.equal(bench.transfer('vials:control',tool).job,undefined);
  assert.equal(bench.transfer('rack:control',tool).job,'transfer');
  bench.act('advance-clock',{targetAge:'6.00'});bench.act('sample-now');bench.act('read-vial');assert.equal(bench.ready(),false);
  assert.equal(bench.transfer('vials:control',tool).job,undefined);
  tool.volume=50;
  assert.equal(bench.transfer('rack:control',tool).job,'aspirateSample');
  assert.equal(bench.transfer('vials:control',tool).job,'depositSample');
  assert.equal(bench.info().inVial,true);assert.equal(bench.ready(),false);
  bench.act('read-vial');
  assert.equal(bench.info().inVial,false);assert.equal(bench.ready(),true);
  assert.equal(bench.display().readings.length,1);
});
test('Day 4 references are transferred from the reference bottle with no clock or reaction-volume change',()=>{
  const bench=D4(43),tool=makeTool();
  dose(bench,tool);
  tool.volume=50;bench.act('advance-clock',{targetAge:'6.00'});bench.act('sample-now');bench.transfer('rack:control',tool);bench.transfer('vials:control',tool);bench.act('read-vial');
  assert.equal(bench.display().age,6);
  assert.equal(bench.display().volume,1150);
  bench.act('sample-reference');
  assert.equal(bench.transfer('rack:control',tool).job,undefined);
  assert.equal(bench.transfer('stock:ref',tool).job,'aspirate');
  bench.transfer('vials:control',tool);bench.act('read-vial');
  assert.equal(bench.display().age,6);assert.equal(bench.display().volume,1150);
  assert.equal(bench.display().readings[0][0],'REFERENCE');
  assert.equal(bench.figures().length,2);
  assert.match(bench.summary('Insufficient evidence').join(' '),/3 of 6 points used/);
});
test('Day 4 records separate readings and the posterior produced by that row, including references',()=>{
  const seed=64, bench=D4(seed), tool=makeTool();
  dose(bench,tool);
  tool.volume=50;
  bench.act('advance-clock',{targetAge:'6.37'});
  for(const [action,source] of [['sample-now','rack:control'],['sample-now','rack:control'],['sample-reference','stock:ref']]){
    bench.act(action);
    bench.transfer(source,tool);bench.transfer('vials:control',tool);bench.act('read-vial');
  }
  const trial=Seq.manualTrial(seed), rows=bench.measurements(), obs=[6.37,6.37,null].map((t,i)=>trial.read(t,i));
  assert.deepEqual(rows.map(row=>row.age),[6.37,6.37,null]);
  for(const [i,row] of rows.entries()){
    assert.equal(row.value,obs[i].y);
    assert.equal(row.pI,Seq.posterior(obs.slice(0,i+1)).pI);
  }
  assert.ok(!bench.panel('book').includes('A at t = 6'));
  const records=Course.record({},4,bench.summary('Insufficient evidence'),new Date(),bench.figures(),rows);
  assert.deepEqual(Course.load(JSON.stringify(records))[4].measurements,rows);
  assert.deepEqual(D4(seed).measurements(),[]);
  assert.equal(Course.record({},5,[],new Date(),[],rows)[5].measurements,undefined);
});

test('new Day 4 starts empty and cannot mix or advance before both preparation transfers',()=>{
  const bench=D4(44),tool=makeTool(250);
  assert.equal(bench.display().volume,0);
  assert.equal(bench.panel('rack').includes('Start A tube'),false);
  bench.act('mix-tube');bench.act('advance-clock',{targetAge:'5.00'});
  assert.equal(bench.display().age,0);
  assert.equal(bench.info().started,false);
  assert.equal(bench.transfer('stock:A',tool).job,undefined);
  tool.volume=500;
  assert.equal(bench.transfer('stock:A',tool).job,'aspirate');
  assert.equal(bench.display().volume,0);
  assert.equal(bench.transfer('rack:control',tool).job,'transfer');
  assert.equal(bench.display().volume,500);
  assert.equal(bench.transfer('stock:A',tool).job,undefined);
  bench.act('mix-tube');
  assert.equal(bench.info().started,false);
  assert.equal(bench.transfer('stock:solvent',tool).job,'aspirate');
  assert.equal(bench.transfer('rack:control',tool).job,'transfer');
  assert.equal(bench.display().volume,1000);
  assert.match(bench.act('mix-tube'),/Initial \[A\] = 1\.000/);
  assert.equal(bench.info().started,true);
  assert.equal(bench.display().age,0);
  assert.equal(D4(44).display().volume,0);
});

test('manual timing cannot skip dosing, rewind, or exceed the final time',()=>{
  const bench=D4(45),tool=makeTool();
  prepare(bench,tool);
  assert.match(bench.act('advance-clock',{targetAge:'5.25'}),/Stop at 5.00/);
  assert.equal(bench.display().age,0);
  bench.act('advance-clock',{targetAge:'2.37'});
  assert.equal(bench.display().age,2.37);
  assert.match(bench.act('advance-clock',{targetAge:'2.36'}),/later than/);
  bench.act('advance-clock',{targetAge:'5.00'});
  assert.match(bench.act('advance-clock',{targetAge:'5.25'}),/Pipette the B dose/);
  bench.transfer('stock:B',tool);bench.transfer('rack:control',tool);
  assert.match(bench.act('advance-clock',{targetAge:'14.01'}),/14.00/);
  assert.match(bench.act('advance-clock',{targetAge:'8.333'}),/two decimal places/);
  bench.act('advance-clock',{targetAge:'8.13'});bench.act('sample-now');
  assert.notEqual(bench.info().selected,null);
  bench.act('advance-clock',{targetAge:'9.00'});assert.equal(bench.display().age,8.13);
  tool.volume=50;bench.transfer('rack:control',tool);bench.transfer('vials:control',tool);bench.act('read-vial');
  assert.equal(bench.measurements()[0].age,8.13);
  assert.match(bench.summary('Insufficient evidence').join(' '),/2 of 6 points used/);
});
