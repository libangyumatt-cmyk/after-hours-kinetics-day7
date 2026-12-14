'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const create = require('../dist/bench-design.js');
const Design = require('../dist/terminal/design-core.js');
const BenchReplay = require('../dist/bench-replay.js');
const prepTool = () => ({held:true, volume:50, load:null});
const pluck = (run,tool,part,job) => assert.equal(run.transfer(part,tool).job,job);
function prepare(run,tool) {
  const last=tool.volume;
  tool.volume=500;
  for (const r of run.info().prepMissing) {
    pluck(run,tool,'stock:'+r,'aspirate');
    pluck(run,tool,'rack:control','transfer');
  }
  tool.volume=last;
}
function acquire(run,tool,reference=false){
  if(run.info().stage==='wait-sample')run.act('advance-clock');
  tool.volume=50;
  pluck(run,tool,reference?'stock:ref':'rack:control',reference?'aspirate':'aspirateSample');
  pluck(run,tool,'vials:control','depositSample');
  assert.equal(run.info().inVial,true);
  return run.act('read-vial');
}

test('six-point plan locks in the notebook and physical transfers gate real probe readings', () => {
  const run = create(42),tool=prepTool();
  for (const action of ['dose-2','plus-0','plus-0','plus-5','plus-2','lock-plan','dose-0']) run.act(action);
  assert.match(run.planPage(),/Filed sampling plan.*6 \/ 6/);
  assert.deepEqual(run.figures(), []);
  assert.equal(run.ready(), false);
  assert.equal(run.act('advance-clock'),'');
  assert.equal(run.act('read-vial'),'');
  assert.equal(run.display().volume,0);
  assert.equal(run.act('mix-tube'),'');
  prepare(run,tool);
  run.act('mix-tube');
  assert.equal(run.display().volume,1000);
  assert.match(run.transfer('stock:B',tool).note,/not|no aliquot/i);
  run.act('advance-clock');
  assert.equal(run.display().age,5);
  assert.match(run.transfer('stock:B',tool).note,/360 μL/);
  assert.equal(run.act('advance-clock'),'');
  tool.volume=360;
  pluck(run,tool,'stock:B','aspirate');
  assert.equal(run.display().volume,1000);
  pluck(run,tool,'rack:control','transfer');
  assert.equal(run.display().volume,1360);
  const source = Design.produce(42,2,[2,0,0,0,0,1]);
  for (const o of source.data) {
    assert.equal(run.act('read-vial'),'');
    assert.ok(acquire(run,tool,o.t===null).includes(o.y.toFixed(3)));
  }
  assert.equal(run.display().age,5.5,'repeat and reference do not move the clock');
  assert.equal(run.display().volume,1260,'reference never removes anything from the reaction tube');
  assert.equal(run.ready(), true);
  const [figure] = run.figures();
  assert.deepEqual(figure.observed, source.data.slice(0,2).map(o => [o.t,o.y]));
  assert.ok(figure.note.includes(source.data[2].y.toFixed(3)));
  assert.ok(run.summary(2).join(' ').includes('6 of 6'));
  assert.equal(create(42).ready(), false);
});

test('a reference-only plan cannot lock; no-spike plan mixes and yields overlapping curves', () => {
  const run = create(42),tool=prepTool();
  for(const a of ['plus-5','lock-plan','mix-tube','minus-5'])run.act(a);
  assert.equal(run.info().stage,'plan');
  for(const a of ['plus-0','lock-plan'])run.act(a);
  prepare(run,tool);
  run.act('mix-tube');
  assert.equal(run.info().stage,'wait-sample','no B spike, so no intermediate timer stop');
  acquire(run,tool);
  assert.deepEqual(...run.figures()[0].series);
  assert.match(run.summary(0)[2], /50.0%.*Evidence is inconclusive/);
});

test('a vessel filled from the chosen source is required, and discarded aliquots cannot be read',()=>{
  const run=create(12),tool=prepTool();
  for(const a of ['plus-0','plus-5','lock-plan'])run.act(a);
  prepare(run,tool);run.act('mix-tube');run.act('advance-clock');
  assert.match(run.transfer('stock:ref',tool).note,/reaction tube/);
  assert.match(run.transfer('vials:control',tool).note,/Draw/);
  assert.equal(run.act('read-vial'),'');
  pluck(run,tool,'rack:control','aspirateSample');
  tool.load=null; // the common waste jar discards the loaded tip
  assert.equal(run.act('read-vial'),'');
  acquire(run,tool);
  assert.match(run.transfer('rack:control',tool).note,/A reference bottle/);
  acquire(run,tool,true);
  assert.equal(run.ready(),true);
});

test('the empty tube needs both stocks before mixing; preparation costs no sampling points',()=>{
  const run=create(12),tool=prepTool();
  for(const a of ['dose-2','plus-2','plus-2','plus-5','lock-plan'])run.act(a);
  assert.match(run.planPage(),/6 \/ 6.*Starting solution \(0 points\)/);
  assert.equal(run.info().stage,'prep');
  assert.equal(run.act('mix-tube'),'');
  assert.equal(run.act('advance-clock'),'');
  assert.equal(run.transfer('stock:A',tool).job,undefined);
  tool.volume=500;
  for (const stock of ['stock:ref','stock:B'])assert.equal(run.transfer(stock,tool).job,undefined);
  pluck(run,tool,'stock:solvent','aspirate');
  assert.equal(run.display().volume,0,'aspiration has not filled the tube');
  assert.equal(run.transfer('rack:spike',tool).job,undefined);
  pluck(run,tool,'rack:control','transfer');
  assert.equal(run.display().volume,500);
  assert.equal(run.act('mix-tube'),'');
  assert.equal(run.transfer('stock:solvent',tool).job,undefined);
  pluck(run,tool,'stock:A','aspirate');
  pluck(run,tool,'rack:control','transfer');
  assert.equal(run.display().volume,1000);
  assert.match(run.act('mix-tube'),/Initial \[A\] = 1.000/);
  assert.equal(run.display().age,0);
  assert.match(run.planPage(),/6 \/ 6/);
});

test('Day 3 replay runs the original mix, clock, transfers and scans without changing the plan',()=>{
  const run=create(12),tool=prepTool();
  for(const a of ['dose-3','plus-2','plus-2','lock-plan'])run.act(a);
  const reached=()=>BenchReplay.reached(3,{p:run.info()});
  assert.deepEqual(reached(),[false,false,false,false,false]);
  for (let target=0;target<5;target++) {
    for(let i=0;i<35&&!reached()[target];i++){
      const cmd=BenchReplay.next(3,target,{tool,p:run.info()});
      assert.ok(!cmd.message,cmd.message);
      const [a,b]=cmd.args;
      if(cmd.type==='act')run.act(b);
      else if(cmd.type==='volume')tool.volume=a;
      else assert.ok(run.transfer(a,tool).job);
    }
    assert.deepEqual(reached(),Array.from({length:5},(_,i)=>i<=target));
    if(target===0){
      assert.equal(run.info().stage,'mix');
      assert.equal(run.display().volume,1000);
      assert.equal(run.display().age,0);
    }
  }
  assert.equal(run.display().age,8);
  assert.match(run.summary(2)[1],/B \+0.50.*6 of 6/);
});

test('probe data appears on Results, not in Operations, and completed runs can be reviewed',()=>{
  const run=create(42),tool=prepTool();
  assert.match(run.resultsPage(),/No readings yet/);
  for(const action of ['plus-3','plus-5','lock-plan'])run.act(action);
  prepare(run,tool);run.act('mix-tube');
  const [sample,reference]=Design.produce(42,0,[0,0,0,1,0,1]).data;
  acquire(run,tool);
  assert.ok(!run.panel().includes(sample.y.toFixed(3)));
  assert.ok(!run.panel().includes('<table'));
  assert.match(run.resultsPage(),/Current run.*A at t = 10/);
  assert.ok(run.resultsPage().includes(sample.y.toFixed(3)));
  assert.doesNotMatch(run.resultsPage(),/A reference/);
  acquire(run,tool,true);
  assert.match(run.resultsPage(),/Known: 0\.400 a\.u\./);
  const saved=run.figures()[0], other=create(9);
  const archive=other.resultsPage(saved);
  assert.match(archive,/Last completed run/);
  assert.ok(archive.includes(sample.y.toFixed(3)));
  assert.ok(archive.includes(reference.y.toFixed(3)));
  for(const action of ['plus-0','lock-plan'])other.act(action);
  assert.match(other.resultsPage(saved),/No readings yet/);
});

test('each displayed posterior uses only the evidence acquired so far, including repeat and reference dependence',()=>{
  const run=create(42),tool=prepTool();
  const counts=[0,0,2,0,0,1];
  const {data}=Design.produce(42,2,counts);
  assert.match(run.resultsPage(),/Before the first reading.*50\.0%.*50\.0%/);
  for(const a of ['dose-2','plus-2','plus-2','plus-5','lock-plan'])run.act(a);
  prepare(run,tool);run.act('mix-tube');run.act('advance-clock');
  tool.volume=360;
  pluck(run,tool,'stock:B','aspirate');
  pluck(run,tool,'rack:control','transfer');
  for(let n=1;n<=data.length;n++){
    acquire(run,tool,data[n-1].t===null);
    const rows=run.measurements();
    assert.equal(rows.length,n);
    for(let i=0;i<n;i++){
      assert.equal(rows[i].pI,Design.infer(2,data.slice(0,i+1)).prob);
    }
    const tenths=Math.round(rows.at(-1).pI*1000);
    const html=run.resultsPage();
    assert.ok(html.includes((tenths/10).toFixed(1)+'%'));
    assert.ok(html.includes(((1000-tenths)/10).toFixed(1)+'%'));
    assert.match(html,new RegExp('After '+n+' reading'));
  }
  assert.notEqual(run.measurements()[1].pI,run.measurements()[2].pI,'the reference calibrates shared bias');
  const core=require('../dist/course-core');
  const records=core.record({},3,run.summary(2),new Date(0),run.figures(),run.measurements());
  const saved=core.load(JSON.stringify(records))[3];
  assert.deepEqual(saved.measurements,run.measurements());
  assert.deepEqual(saved.measurements.map(o=>o.age),[8,8,null]);
  assert.match(create(0).resultsPage(saved.review[0]),/Archived probabilities are approximate/);
  const archived=create(0).resultsPage(saved.review[0],saved.measurements);
  assert.match(archived,/Last completed run/);
  assert.doesNotMatch(archived,/approximate/);
  assert.deepEqual(archived.match(/<tbody>.*<\/tbody>/)?.[0],run.resultsPage().match(/<tbody>.*<\/tbody>/)?.[0]);
});
