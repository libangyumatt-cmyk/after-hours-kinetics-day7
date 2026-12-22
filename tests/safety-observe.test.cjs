const {test}=require('node:test'),assert=require('node:assert/strict');
const O=require('../dist/safety-observe');
const moment=(id,key)=>O.script(id).slice(0,key).reduce((a,b)=>a+b.seconds,0);
test('each observation has time to see routine actions before hazards',()=>{
  for(const id of [201,202,203,204,206,207,208,209]){
    assert.equal(O.cue(id,0).hazard,null);
    assert.equal(O.cue(id,999).t,O.length(id));
    assert.ok(O.length(id)>9);
    O.script(id).forEach((b,i)=>assert.equal(O.cue(id,moment(id,i)+b.seconds/2).index,i));
  }
});
test('full shift hides answers until review and includes new and existing hazards',()=>{
  const results=O.review(204,new Set([0,1]));
  assert.equal(results.filter(r=>r.hazard).length,8);
  assert.equal(results.filter(r=>r.result==='Spotted').length,1);
  assert.equal(results.filter(r=>r.result==='Not marked').length,7);
  assert.equal(results[0].title,'Routine action');
  assert.deepEqual(new Set(O.script(204).map(b=>b.station)),new Set([203,202,201,206,208,209,207,205]));
});
test('marking just after an unsafe action credits the moment without matching long after',()=>{
  const next=moment(202,4);
  assert.equal(O.mark(202,next+.3),3);
  assert.equal(O.mark(202,next+1.0),4);
  assert.equal(O.mark(201,1),0);
});
test('live robot travels around the bench and waits near each workstation independently of the camera',()=>{
  const run=O.live(204);
  for(let i=0;i<100;i++)run.tick(.1,[-5,6],false);
  assert.equal(run.snapshot().action,'log');
  assert.equal(run.snapshot().progress,0);
  let arrived=false;
  for(let i=0;i<400;i++){
    run.tick(.1,[-.84,1.89],false);
    const s=run.snapshot(),[x,z]=s.location;
    if(s.travel&&z<1.74&&z>-.69)assert.ok(x>3.98);
    if(s.station===202&&!s.travel){arrived=true;break;}
  }
  assert.ok(arrived);
  assert.deepEqual(run.snapshot().location,O.stations[202]);
  assert.ok(run.snapshot().capOpen);
  for(let i=0;i<60;i++)run.tick(.1,[-.84,1.89],false);
  assert.equal(run.snapshot().progress,0);
  assert.ok(!run.tag());
});
test('live markings deduplicate and distinguish an out-of-view issue in the debrief',()=>{
  const run=O.live(201);
  const sample=()=>run.snapshot().location;
  while(run.snapshot().action!=='book')run.tick(.1,sample(),true);
  run.tick(.1,sample(),true);
  assert.ok(run.tag());assert.ok(!run.tag());
  for(let i=0;i<200&&!run.snapshot().done;i++)run.tick(.1,sample(),false);
  assert.ok(run.snapshot().done);
  assert.deepEqual(run.findings().map(r=>r.result),['Marked','Out of view or not clearly observed']);
});
function finish(run){
  for(let i=0;i<500&&!run.snapshot().done;i++)run.tick(.14,run.snapshot().location,true);
  assert.ok(run.snapshot().done);
}
test('standalone UV check reveals only deposited tracer with lamp on',()=>{
  const run=O.live(201);
  assert.equal(run.toggleUV(),false);
  assert.equal(run.inspect('book'),null);
  finish(run);
  assert.deepEqual(run.snapshot().trace,['bench','book','door']);
  assert.equal(run.inspect('book'),null);
  assert.ok(run.toggleUV());
  assert.match(run.inspect('book'),/transferred/);
  assert.deepEqual(run.snapshot().checked,['book']);
  assert.equal(run.inspect('monitor'),null);
  run.toggleUV();
  assert.equal(run.inspect('door'),null);
});
test('standalone hood and unidentified sample each expose a persistent distinct consequence',()=>{
  const hood=O.live(202),sample=O.live(203),shift=O.live(204);
  assert.equal(hood.inspect('monitor'),null);
  finish(hood);finish(sample);finish(shift);
  assert.ok(hood.snapshot().alarm);
  assert.match(hood.inspect('bench'),/escaped/);
  assert.ok(sample.snapshot().incident);
  assert.match(sample.inspect('spill'),/fictional/);
  assert.ok(!shift.snapshot().incident);
  assert.equal(shift.inspect('spill'),null);
  assert.ok(!O.live(203).snapshot().incident);
});
test('cracked vessel leaks before lamp inspection and resets on a new run',()=>{
  const run=O.live(206);
  assert.equal(run.inspect('crack'),null);
  assert.equal(run.snapshot().leak,0);
  finish(run);
  assert.ok(run.snapshot().leak>.9);
  assert.ok(!run.snapshot().light);
  assert.match(run.inspect('crack'),/hairline crack/);
  assert.ok(run.snapshot().light);
  assert.deepEqual(run.snapshot().checked,['crack']);
  assert.ok(!O.live(206).snapshot().light);
});
test('exit route permits moving only the verified empty prop after checking the scene',()=>{
  const run=O.live(207);
  assert.equal(run.clearRoute(),false);
  finish(run);
  assert.equal(run.snapshot().crate,1);
  assert.equal(run.clearRoute(),false);
  assert.match(run.inspect('crate'),/crosses/);
  assert.equal(run.snapshot().routeCheck,1);
  assert.equal(run.clearRoute(),true);
  assert.equal(run.snapshot().routeCheck,2);
  assert.equal(run.clearRoute(),false);
  assert.ok(!O.live(207).snapshot().crate);
});
test('calendar fits all ten nonoverlapping Safety entries and preserves the final challenge',()=>{
  const calendar=require('../dist/calendar-ink');
  const cells=calendar.layout(2);
  assert.deepEqual(cells.map(c=>c.id),[201,202,203,206,207,208,209,210,211,204]);
  assert.ok(cells.every((c,i)=>cells.slice(0,i).every(d=>c.x>=d.x+d.w||c.y>=d.y+d.h)));
  assert.ok(cells.at(-1).y+cells.at(-1).h<745);
  const run=O.live(204);finish(run);
  assert.ok(run.snapshot().leak>.9);
  assert.equal(run.snapshot().crate,1);
  assert.equal(run.inspect('crate'),null);
});
test('heater off still returns a hot scan, distinct from the cold reference',()=>{
  const run=O.live(208);
  assert.equal(run.inspect('heater'),null);
  finish(run);
  assert.ok(run.snapshot().powerOff);
  assert.match(run.inspect('heater'),/still hot/);
  assert.match(run.inspect('tile'),/cool/);
  assert.deepEqual(run.snapshot().checked,['heater','tile']);
});
test('waste stays capped and no route is corrected before reading its label',()=>{
  const run=O.live(209);
  finish(run);
  assert.ok(run.snapshot().wasteAtWrong);
  assert.match(run.inspect('receiver'),/Read the sample/);
  assert.equal(run.snapshot().wasteSorted,false);
  assert.match(run.inspect('sample'),/STREAM B/);
  assert.match(run.inspect('receiver'),/still capped/);
  assert.ok(run.snapshot().wasteSorted);
  assert.equal(O.live(209).snapshot().wasteSorted,false);
});
test('PPE drill repeats the same splash with fresh marks only after the bare run',()=>{
  const run=O.live(210);assert.ok(!run.repeatProtected());
  assert.equal(run.snapshot().ppeProtected,false);
  assert.equal(run.snapshot().ppeImpact,false);
  finish(run);
  assert.equal(run.snapshot().ppeImpact,true);
  assert.deepEqual(run.findings(),[]);
  assert.ok(run.repeatProtected());
  assert.equal(run.snapshot().ppeProtected,true);
  assert.equal(run.snapshot().ppeImpact,false);
  finish(run);
  assert.equal(run.snapshot().ppeImpact,true);
  assert.match(run.findings()[0].why,/7 of the 8/);
  assert.ok(!run.repeatProtected());
  assert.equal(O.live(201).snapshot().ppeProtected,false);
});
test('emergency fixtures practice independently and release flow on repeat activation',()=>{
  const s=O.live(211);
  assert.equal(s.fixture('eyewash'),null);
  finish(s);
  assert.equal(s.fixture('unknown'),null);
  assert.match(s.fixture('eyewash'),/eye exposure/);
  assert.equal(s.snapshot().rinse,'eyewash');
  assert.deepEqual(s.findings(),[]);
  assert.match(s.fixture('shower'),/body exposure/);
  assert.equal(s.snapshot().rinse,'shower');
  assert.equal(s.findings().length,1);
  s.fixture('shower');
  assert.equal(s.snapshot().rinse,null);
  assert.deepEqual(s.snapshot().checked,['eyewash','shower']);
  assert.equal(O.live(204).fixture('shower'),null);
});
