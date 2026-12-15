const test=require('node:test');
const assert=require('node:assert/strict');
const replay=require('../dist/bench-replay');
const course=require('../dist/course-core');
const createFour=require('../dist/bench-day-four');
const run=require('../dist/run');

test('only the completed physical day unlocks, including legacy records',()=>{
  const records=course.load(JSON.stringify({4:{finished:'2023-02-01'},3:{finished:'invalid'},9:{finished:'2023-02-01'}}));
  const done=Object.keys(records).map(Number);
  for(let day=1;day<=9;day++)assert.equal(replay.eligible(day,done),day===4);
});

test('day four advances actual transfers and time, waits for a choice, then returns a live vial for manual reading',()=>{
  const lesson=createFour(18),tool=run.pipette();
  const history=course.record({},4,['Previous conclusion'],new Date(0),[],[{age:6,value:0.99,pI:0.5}]);
  const saved=JSON.stringify(history);
  function play(target){
    for(let i=0;i<30;i++){
      const cmd=replay.next(4,target,{p:lesson.info(),tool});
      if(cmd.message)return cmd.message;
      const [part,action,values]=cmd.args;
      if(cmd.type==='act')lesson.act(action,values);
      else if(cmd.type==='volume')tool.volume=part;
      else if(part==='pipette')run.pickUp(tool);
      else assert.ok(lesson.transfer(part,tool).job);
    }
    assert.fail('Replay did not stop');
  }
  assert.match(play(3),/Choose a sampling age/);
  assert.deepEqual(replay.reached(4,{p:lesson.info()}),[true,true,true,false]);
  assert.equal(lesson.display().age,5);
  assert.equal(lesson.display().volume,1200);
  lesson.act('advance-clock',{targetAge:'6.00'});lesson.act('sample-now');
  assert.match(play(3),/Checkpoint reached/);
  assert.equal(lesson.display().volume,1150);
  assert.equal(lesson.info().inVial,true);
  assert.deepEqual(lesson.measurements(),[]);
  lesson.act('read-vial');
  assert.equal(lesson.measurements()[0].age,6);
  assert.notEqual(lesson.measurements()[0].value,history[4].measurements[0].value);
  assert.equal(JSON.stringify(history),saved);
});

test('reselecting or leaving invalidates queued callbacks even after dispatch',()=>{
  let queued=[],count=0;
  const player=replay.player(fn=>queued.push(fn),()=>{});
  const tick=()=>{count++;return 1;};
  player.start(tick);player.start(tick);
  queued.shift()();assert.equal(count,2);
  player.cancel();queued.shift()();assert.equal(count,2);
});

test('locked plans and channel choices stay manual',()=>{
  assert.match(replay.next(3,1,{p:{locked:false}}).message,/lock/);
  assert.match(replay.next(6,1,{p:{locked:false}}).message,/channel/);
});

test('lesson checkpoints execute the existing instrument actions',()=>{
  const two=require('../dist/bench-prediction')();
  const five=require('../dist/bench-sequence')(5,42);
  for(const [day,lesson] of [[2,two],[5,five]]){
    const target=replay.labels[day].length-1;
    for(let i=0;i<12;i++){
      const data={p:lesson.replayState()};
      if(replay.reached(day,data)[target])break;
      const cmd=replay.next(day,target,data);
      assert.equal(cmd.type,'act',cmd.message);
      lesson.act(cmd.args[1],cmd.args[2]);
    }
    assert.ok(replay.reached(day,{p:lesson.replayState()})[target]);
  }
  assert.equal(two.ready(),true,'the worksheet has written both branch calculations');
  assert.equal(five.replayState().count,3);
});

test('day seven example and aliquots use the two real tubes and preserve the chosen clock',()=>{
  const core=require('../dist/bench-core'),s=run.create('lab'),tool=run.pipette();
  const state=()=>({tool,s,mixed:s.tubes.control.start!==null,recipes:run.recipes,canDraw:k=>core.canSample(s,k)});
  function play(target){
    for(let i=0;i<40;i++){
      const cmd=replay.next(7,target,state());
      if(cmd.message)return cmd.message;
      const [part]=cmd.args;
      if(cmd.type==='volume')tool.volume=part;
      else if(cmd.type==='operate'){run.mix(s);run.setDown(tool);}
      else if(part==='pipette')run.pickUp(tool);
      else{
        const [station,key]=part.split(':');
        if(station==='stock')assert.ok(run.aspirate(s,tool,key));
        else if(station==='vials')assert.ok(run.depositAliquot(s,tool,key));
        else if(s.prepDone)assert.ok(run.drawAliquot(s,tool,key));
        else assert.ok(run.dispense(s,tool,key));
      }
    }
    assert.fail('Replay did not stop');
  }
  assert.match(play(2),/sampling age/);
  for(const key of core.keys)assert.deepEqual(s.tubes[key].base,run.recipes[key]);
  core.change(s,'wait',null,100);
  assert.match(play(2),/Checkpoint reached/);
  for(const key of core.keys){
    assert.equal(s.tubes[key].sample.age,100);
    assert.equal(s.tubes[key].removed,50);
  }
  assert.equal(s.pairs.length,0);
  assert.match(replay.next(7,3,state()).message,/quench/);
});

test('replay supplies its own camera cuts for stock, rack and vial transfers',()=>{
  const tool=run.pipette(),p={prepMissing:['A']};
  const next=()=>replay.next(4,3,{tool,p});
  assert.deepEqual(next(),{type:'hit',args:['pipette'],view:'prep'});
  run.pickUp(tool);
  assert.equal(next().type,'volume');
  tool.volume=500;
  assert.deepEqual(next(),{type:'hit',args:['stock:A'],view:'prep'});
  tool.load={role:'prep',reagent:'A',volume:500};
  assert.deepEqual(next(),{type:'hit',args:['rack:control'],view:'rack'});
  Object.assign(p,{prepMissing:[],started:true,atDose:true,dosed:true,selected:{t:6}});
  tool.volume=50;tool.load=null;
  assert.deepEqual(next(),{type:'hit',args:['rack:control'],view:'rack'});
  tool.load={selection:p.selected};
  assert.deepEqual(next(),{type:'hit',args:['vials:control'],view:'vials'});
});
