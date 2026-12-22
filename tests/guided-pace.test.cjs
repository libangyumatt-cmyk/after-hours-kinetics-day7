const test=require('node:test'),assert=require('node:assert/strict');
const createPace=require('../dist/guided-pace.js');
const guide=require('../dist/pigment-guide.js');
function bench(saved){
  let now=0,id=0;
  const queue=new Map(),control={};
  const host={
    localStorage:{getItem(){return saved;},setItem(k,v){saved=v;}},
    performance:{now:()=>now},
    setTimeout(fn,ms){queue.set(++id,{fn,at:now+ms});return id;},
    clearTimeout(i){queue.delete(i);}
  };
  const pace=createPace(control,host);
  return {pace,control,host,queue,rate(n){control.value=String(n);control.onchange();},
    advance(ms){
      now+=ms;
      for(const [i,v] of queue)if(v.at<=now){queue.delete(i);v.fn();}
    }};
}
test('Guided speed persists independently, defaults safely and never blocks reduced motion',()=>{
  const b=bench('invalid');
  assert.equal(b.control.value,'1');b.rate(.75);
  assert.equal(createPace({},b.host).rate,.75/4);
  let calls=0;
  b.pace.play({start:0,duration:0},()=>calls++);
  assert.equal(b.queue.size,0);assert.equal(calls,1);
  Object.defineProperty(b.host,'localStorage',{get(){throw Error('offline');}});
  const ctl={},p=createPace(ctl,b.host);
  assert.equal(p.rate,.25);
  ctl.value='0.5';ctl.onchange();assert.equal(p.rate,.5/4);
});
test('An in-flight rate change keeps the displayed fraction and one completion, including stale callbacks and replay cancellation',()=>{
  const b=bench(),m={start:0,duration:1000};
  let calls=0;b.pace.play(m,()=>calls++);
  const stale=b.queue.get(1).fn;
  b.advance(250);b.rate(.5);
  assert.equal((250-m.start)/m.duration,.0625);
  b.advance(500);b.rate(2);assert.equal((750-m.start)/m.duration,.125);
  stale();assert.equal(calls,0);assert.equal(b.queue.size,1);
  b.advance(1749);assert.equal(calls,0);b.advance(1);assert.equal(calls,1);
  const replay={start:2750,duration:1000};
  b.pace.play(replay,()=>calls++);b.pace.cancel(replay);b.advance(5000);
  assert.equal(calls,1);
});
test('Slower pigment actions preserve actual serial readings, chemical times and front positions',()=>{
  const reference=guide.draft();let changed=guide.draft();
  const b=bench('.5');
  while(guide.step(reference)[1]!=='report'){
    const [,,,duration,id]=guide.step(reference);
    const trial=structuredClone(changed);
    assert.ok(guide.act(reference,id));assert.ok(guide.act(trial,id));
    b.pace.play({start:b.host.performance.now(),duration},()=>{changed=trial;});
    b.advance(duration*8-1);assert.equal(changed.events.length,reference.events.length-1);
    b.advance(1);assert.deepEqual(changed,reference);
  }
  assert.equal(changed.chlRun.plates[0].mark,5.5);
});

test('New Normal spends the old quarter-speed duration on each assisted dilution, 4× restores old timing',()=>{
  const b=bench('0.25');
  assert.equal(b.control.value,'1');
  let commits=0;
  const m={start:0,duration:1570};
  b.pace.play(m,()=>commits++);assert.equal(m.duration,6280);
  b.advance(6279);assert.equal(commits,0);b.advance(1);assert.equal(commits,1);
  b.rate(4);const fast={start:6280,duration:1570};
  b.pace.play(fast,()=>commits++);assert.equal(fast.duration,1570);
  b.advance(1570);assert.equal(commits,2);
});
