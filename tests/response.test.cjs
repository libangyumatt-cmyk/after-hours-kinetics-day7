'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,lessons,progress,signalActive,signalLevel,saved,key,chapterKey}=require('../dist/beyond-model.js');

function settle(run){
  for(let i=0;i<20;i++)run.tick(.12);
}

function sweep(run){
  const {s,act,aim}=run;
  assert.equal(s.phase,'pin');act('spray');settle(run);assert.equal(s.count,0);
  act('pin');act('spray');assert.ok(!s.spraying);
  aim(-.32,s.band);act('spray');aim(.32,s.band);
  assert.ok(!s.spraying);assert.equal(s.phase,'resolved');
  act('advance');
}

test('the unlit board requires an aimed sweep and only its own record unlocks skipping',()=>{
  const run=create('response'),{s,act,aim}=run;
  assert.ok(s.practice&&!s.practiced);assert.equal(s.round,-1);
  for(const step of ['skip','advance','water','preview','spray'])act(step);
  assert.equal(s.phase,'pin');assert.equal(s.count,0);
  act('pin');assert.equal(s.phase,'aim');
  aim(-.32,.18);act('spray');aim(.32,.18);
  assert.ok(s.spraying);settle(run);assert.equal(s.count,0);
  act('release');aim(0,s.band);assert.equal(s.count,0);
  act('spray');const partial=s.count;assert.ok(partial>0&&partial<7);
  settle(run);assert.equal(s.count,partial);
  act('release');aim(-.32,s.band);assert.equal(s.count,partial);
  act('spray');aim(.32,s.band);
  assert.ok(s.practiced);assert.equal(s.phase,'resolved');assert.equal(s.log.length,0);
  act('advance');assert.equal(s.phase,'inspectPlate');assert.equal(s.round,0);
  const next=create('response',true);next.act('skip');
  assert.equal(next.s.round,0);assert.equal(next.s.phase,'inspectPlate');
});

test('lifting and re-placing the steering finger does not paint the gap',()=>{
  const {act,aim,s}=create('response');
  act('pin');aim(-.30,s.band);act('spray');
  const left=s.count;aim(.30,s.band,false);
  assert.ok(s.spraying&&s.count>left&&!s.covered[3]);
  assert.equal(s.phase,'aim');aim(-.30,s.band);
  assert.equal(s.phase,'resolved');
});

test('coverage is independent of frame rate, stays on release, and cannot be replayed by waiting',()=>{
  for(const steps of [1,4,40]){
    const run=create('response',true),{s,act,aim}=run;
    act('skip');act('water');act('pin');aim(-.35,.18);act('spray');
    aim(.35,.18);assert.equal(s.count,0);act('release');aim(-.33,s.band);
    act('spray');for(let i=1;i<=steps;i++){aim(-.33+.33*i/steps,s.band);run.tick(.01)}
    const part=s.count;assert.ok(part>=4&&part<7);
    act('release');aim(.34,s.band);settle(run);assert.equal(s.count,part);
    act('spray');aim(0,s.band);assert.equal(s.phase,'resolved');
    assert.equal(s.log.length,1);assert.ok(!s.spraying);
  }
});

test('Fire Response records are independent of older SAFE and building entries',()=>{
  const older=lessons.filter(([id])=>id!=='response').map(([id])=>id);
  for(const slot of [key,chapterKey]){
    const read=entries=>saved({getItem:name=>{assert.equal(name,slot);return JSON.stringify(entries)}},slot);
    const old=read(older);
    assert.deepEqual([...old],older);
    assert.ok(!progress('response',true,old,old).complete);
    const done=read([...older,'response']);
    assert.ok(progress('response',false,done,done).complete);
    for(const id of older)assert.ok(done.has(id));
  }
});

test('inclusive ratings, no discharge on mismatches and mandatory withdrawal at the end',()=>{
  const options={A:['water','powder'],B:['co2','powder'],C:['co2','powder']};
  for(const a of options.A)for(const b of options.B)for(const c of options.C){
    const run=create('response'),{s,act,aim}=run,epoch=s.epoch;
    sweep(run);
    for(const [round,name] of [a,b,c].entries()){
      const type='ABC'[round];
      assert.equal(s.display.type,type);
      act('preview');act('advance');
      assert.equal(s.phase,'inspectPlate');
      for(const key of ['water','co2','powder']){
        act(key);
        if(options[type].includes(key)){
          assert.equal(s.phase,'pin');act('change');
        }else{
          assert.match(s.message,/No release/);
          act('pin');act('spray');aim(.3,s.band);settle(run);act('advance');
          assert.ok(!s.spraying&&!s.count);
        }
        assert.equal(s.phase,'inspectPlate');assert.equal(s.log.length,round);
      }
      act(name);assert.equal(s.selected.key,name);
      sweep(run);assert.equal(s.epoch,epoch);assert.equal(s.round,round+1);
      assert.ok(!s.spraying&&!s.selected&&!s.count);
    }
    assert.equal(s.phase,'withdraw');assert.equal(s.display.type,null);
    for(const action of ['water','co2','powder','preview','pin','spray','skip','advance','finish']){
      act(action);aim(.1,.1);settle(run);
      assert.ok(!s.review&&!s.selected&&!s.spraying);
      assert.equal(s.phase,'withdraw');
    }
    act('evacuate');assert.ok(s.review&&!s.retired);
    assert.match(s.review,/trained, authorized/);
    assert.match(s.review,/clear escape route/);
    assert.ok(!s.log.some(([,text])=>text.includes('score')));
    act('evacuate');assert.equal(s.log.length,4);
  }
});

test('exiting during training, selection, pin, active spraying or resolution does not award completion',()=>{
  for(const phase of ['practice','inspectPlate','pin','aim','resolved']){
    const run=create('response',true),{s,act,aim}=run;
    if(phase!=='practice'){
      act('skip');if(phase!=='inspectPlate')act('water');
      if(phase==='aim'||phase==='resolved'){
        act('pin');aim(-.32,s.band);act('spray');
        if(phase==='resolved')aim(.32,s.band);
      }
      assert.equal(s.phase,phase);
    }
    assert.equal(signalActive(s),false);assert.equal(signalLevel(s,{}),0);
    assert.equal(run.permits({}),false);
    act('evacuate');assert.ok(s.retired&&s.review);
    assert.equal(s.selected,null);assert.ok(!s.spraying);
    settle(run);assert.equal(s.phase,'review');
    const fresh=create('response').s;
    assert.ok(fresh.practice&&!fresh.spraying&&!fresh.review&&!fresh.retired&&!fresh.count);
  }
});
