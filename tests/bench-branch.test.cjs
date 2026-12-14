'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const create = require('../dist/bench-branch.js');
const model = require('../dist/terminal/branch-core.js');
const review = require('../dist/book-review.js');
const replay = require('../dist/bench-replay.js');
const course = require('../dist/course-core.js');

const tool=()=>({held:true,volume:50,load:null});
const move=(r,p,k,job)=>assert.equal(r.transfer(k,p).job,job);
function choose(r,setup,time,channel){
  for(const a of ['mode-'+setup,'age-'+time,'channel-'+channel,'lock-plan'])r.act(a);
}
function fill(r,p,key){
  p.volume=50;
  move(r,p,'rack:'+key,'aspirateSample');
  move(r,p,'vials:'+key,'depositSample');
}
function prepare(r,p,...keys){
  p.volume=500;
  for(const key of keys)for(const reagent of ['A','solvent']){
    move(r,p,'stock:'+reagent,'aspirate');
    move(r,p,'rack:'+key,'transfer');
  }
}
function dose(r,p,key,reagent){
  p.volume=300;
  move(r,p,'stock:'+reagent,'aspirate');
  move(r,p,'rack:'+key,'transfer');
}

test('a matched test requires equal-volume additions at t = 2 and two matched vials before reading',()=>{
  const run=create(()=>0.2), p=tool();
  choose(run,'pulse',2.8,'A');
  assert.equal(run.display().age,0,'choosing a plan does not pre-advance the timer');
  assert.deepEqual(run.display().volumes,{control:0,spike:0});
  run.act('mode-observe');run.act('channel-C');
  assert.match(run.planPage(),/\[A\]/);
  assert.equal(run.act('mix-tube'),'');
  assert.equal(run.act('advance-clock'),'');
  prepare(run,p,'control');
  assert.deepEqual(run.display().volumes,{control:1000,spike:0});
  assert.equal(run.act('mix-tube'),'','both tubes must be prepared');
  prepare(run,p,'spike');
  assert.equal(run.info().stage,'mix');
  assert.deepEqual(run.display().volumes,{control:1000,spike:1000});
  run.act('mix-tube');
  assert.notEqual(run.transfer('stock:B',p).job,'aspirate');
  run.act('advance-clock');
  assert.equal(run.display().age,2);
  assert.equal(run.act('advance-clock'),'');
  assert.equal(run.transfer('stock:B',p).job,undefined,'Control receives solvent, not B');
  dose(run,p,'control','solvent');
  dose(run,p,'spike','B');
  assert.deepEqual(run.display().volumes,{control:1300,spike:1300});
  run.act('advance-clock');
  assert.equal(run.display().age,4.8);
  assert.equal(run.act('read-vial'),'');
  p.volume=50;move(run,p,'rack:control','aspirateSample');
  assert.equal(run.transfer('vials:spike',p).job,undefined,'no swapping the matched vials');
  move(run,p,'vials:control','depositSample');
  assert.equal(run.ready(),false);
  assert.equal(run.act('read-vial'),'');
  fill(run,p,'spike');
  assert.equal(run.display().age,4.8);
  assert.deepEqual(run.display().volumes,{control:1250,spike:1250});
  assert.deepEqual(run.display().vials,{control:true,spike:true});
  run.act('read-vial');
  assert.equal(run.ready(),true);
  assert.match(run.summary('Insufficient evidence').join(' '),/Serial posterior: 50.0%/);
  const [figure]=review.clean(run.figures());
  assert.deepEqual(figure.series[0],figure.series[1]);
  assert.equal(figure.observed[0][0],2.8);
  assert.match(run.resultsPage(),/After the paired read.*50.0%.*B\+ − Control/);
  assert.equal(run.act('read-vial'),'');
  const records=course.load(JSON.stringify(course.record({},6,run.summary(2),new Date(0),[figure])));
  assert.match(create().resultsPage(records[6].review[0]),/Last completed run.*Control.*B\+.*Δ\[A\]/);
});

test('one untreated tube does not require or register a B addition',()=>{
  const run=create(()=>0.2), p=tool();
  choose(run,'observe',2.8,'C');
  assert.equal(run.info().stage,'plan','invalid time must not lock');
  run.act('age-1.5');run.act('lock-plan');
  prepare(run,p,'control');
  run.act('mix-tube');
  assert.equal(run.info().nextAge,1.5);
  run.act('advance-clock');fill(run,p,'control');run.act('read-vial');
  assert.equal(run.ready(),true);
  assert.equal(run.display().volumes.spike,0);
  const [figure]=run.figures();
  assert.equal(figure.title,'Untreated C');
  assert.equal(figure.observed.length,1);
  assert.notDeepEqual(figure.series[0],figure.series[1]);
  assert.match(run.resultsPage(),/After the untreated reading/);
});

test('preparation accepts either order but rejects the wrong reagent, volume, or a duplicate transfer',()=>{
  const run=create(()=>0.2), p=tool();
  choose(run,'pulse',.2,'B');
  assert.match(run.planPage(),/500 μL of A stock.*500 μL of solvent/);
  assert.equal(run.transfer('stock:A',p).job,undefined);
  p.volume=500;
  assert.equal(run.transfer('stock:B',p).job,undefined);
  move(run,p,'stock:solvent','aspirate');
  move(run,p,'rack:spike','transfer');
  move(run,p,'stock:solvent','aspirate');
  assert.equal(run.transfer('rack:spike',p).job,undefined);
  assert.equal(p.load.reagent,'solvent','wrong destination leaves the tip loaded');
  assert.deepEqual(run.display().volumes,{control:0,spike:500});
  move(run,p,'rack:control','transfer');
  assert.equal(run.transfer('stock:solvent',p).job,undefined,'no tube still needs solvent');
  for(const k of ['spike','control']){
    move(run,p,'stock:A','aspirate');
    move(run,p,'rack:'+k,'transfer');
  }
  assert.equal(run.info().stage,'mix');
  assert.equal(run.display().age,0);
});

test('Day 6 replay uses the physical equipment and never chooses the experimental condition',()=>{
  const run=create(()=>0.2),p=tool();p.held=false;
  assert.match(replay.next(6,4,{tool:p,p:run.info()}).message,/notebook/);
  choose(run,'pulse',.8,'C');
  const reached=()=>replay.reached(6,{p:run.info()});
  assert.deepEqual(reached(),[false,false,false,false,false]);
  p.held=true;p.volume=500;move(run,p,'stock:solvent','aspirate');
  for(let target=0;target<5;target++){
    for(let i=0;i<40&&!reached()[target];i++){
      const cmd=replay.next(6,target,{tool:p,p:run.info()});
      assert.ok(!cmd.message,cmd.message);
      const [a,b]=cmd.args;
      if(cmd.type==='act')run.act(b);
      else if(cmd.type==='volume')p.volume=a;
      else if(a==='pipette')p.held=true;
      else assert.ok(run.transfer(a,p).job);
    }
    assert.deepEqual(reached(),Array.from({length:5},(_,i)=>i<=target));
    if(target===0){
      assert.equal(run.info().stage,'mix');
      assert.deepEqual(run.display().volumes,{control:1000,spike:1000});
      assert.equal(run.display().age,0);
    }
  }
  assert.equal(run.display().age,2.8);
  const y=run.figures()[0].observed[0][1], expected=model.infer({mode:'pulse',time:.8,species:'C'},y).prob;
  assert.ok(run.summary(2)[2].includes((Math.round(expected*1000)/10).toFixed(1)+'%'));
});
