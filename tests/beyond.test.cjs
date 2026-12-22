const test=require('node:test'),assert=require('node:assert/strict');
const {create,key,saved,lessons}=require('../dist/beyond-model.js');
const {stepBuilding}=require('../dist/building-layout.js');
const outside={x:22.04,y:-2.395,z:7.65};
function walk(run,p,dx,dz,steps){
  for(let i=0;i<steps;i++){
    const q=stepBuilding(p,{x:dx,z:dz},'forward',.05,{entryOpen:true,labDoorOpen:true,lift:null});
    if(run.permits(q))p=q;
    run.tick(.05,p,true);
  }
  return p;
}
function descend(run){
  let p={x:7.4,y:1.805,z:4.27};
  assert.ok(walk(run,p,0,1,48).z<5.85);
  assert.ok(walk(run,{...p,x:15.95},0,-1,48).z>2.41);
  run.act('report',outside);assert.equal(run.s.review,null);
  p=walk(run,p,1,0,101);p=walk(run,p,0,-1,68);
  assert.ok(run.s.landed);assert.ok(Math.abs(p.y+.295)<.01);
  p=walk(run,p,1,0,14);p=walk(run,p,0,1,70);
  assert.equal(run.s.phase,'lobby');
  p=walk(run,p,1,0,27);p=walk(run,p,0,1,32);
  assert.equal(run.s.phase,'outside');run.act('report',p);
  if(!run.s.final)assert.ok(run.s.review);
}
test('SAFE building records have an independent, failure-tolerant allowlist',()=>{
  assert.deepEqual([...saved({getItem:k=>{assert.equal(k,key);return '[211,"exit","unknown","exit"]'}})],['exit']);
  assert.equal(saved({getItem:()=>'{'}).size,0);assert.equal(saved(null).size,0);
  assert.throws(()=>create(201));assert.equal(lessons.length,new Set(lessons.map(l=>l[0])).size);
});
test('report the blockage in place, optional rehearsal, switchback and lobby before check-in',()=>{
  const run=create('exit');
  assert.equal(run.s.phase,'blocked');
  assert.ok(!run.permits({x:7.4,y:1.805,z:5.23}));
  run.act('practice');run.act('report',{...outside,y:1.805});assert.equal(run.s.phase,'practice');
  run.act('report',outside);assert.equal(run.s.phase,'blocked');
  const epoch=run.s.epoch;run.act('crate');assert.equal(run.s.phase,'alarm');assert.equal(run.s.epoch,epoch);
  descend(run);
  assert.equal(create('exit').s.landed,false);
});
const advance=(run,watch=true)=>{for(let i=0;i<90;i++)run.tick(.14,{x:15.26,y:1.805,z:4},watch)};
test('R-03 waits for the viewer, UV requires actual target and the control before comparison',()=>{
  const run=create('trace');
  advance(run,false);assert.equal(run.s.phase,'tray');
  advance(run);assert.equal(run.s.phase,'inspect');
  assert.equal(run.scan('tray'),false);assert.deepEqual(run.s.seen,[]);
  run.act('uv');assert.equal(run.scan('keys'),false);
  assert.equal(run.scan('tray'),true);assert.equal(run.scan('book'),true);
  assert.equal(run.s.phase,'escort');assert.ok(run.s.uv);
  for(let i=0;i<9;i++)run.tick(.13,{x:2.66,z:4.32},true);
  assert.equal(run.s.uv,false);
  const {pathAt}=require('../dist/beyond-model.js');
  for(let i=0;i<70;i++)run.tick(.12,{x:4.1,z:4.32,y:1.805},true,false);
  assert.ok(pathAt(run.s.distance)[0]<4.7,'wait at closed physical door');
  advance(run);assert.equal(run.s.epoch,1);
  assert.equal(run.s.phase,'pull');
  advance(run);assert.equal(run.s.phase,'pull');
  assert.equal(run.scan('pull'),false);run.act('uv');
  assert.equal(run.scan('keys'),false);assert.equal(run.scan('pull'),true);
  advance(run);assert.equal(run.s.phase,'desk');assert.ok(run.s.uv);
  assert.equal(run.scan('keys'),true);run.act('again');assert.equal(run.s.phase,'desk');
  assert.equal(run.scan('mouse'),false);run.act('again');run.act('allow');advance(run);assert.equal(run.s.phase,'missed');
  run.act('retry');run.act('stop');advance(run);run.act('uv');assert.equal(run.scan('pull'),false);
  advance(run);assert.equal(run.scan('keys'),false);
  assert.ok(run.s.review);assert.equal(run.s.uv,false);
  assert.deepEqual(create('trace').s.seen,[]);
});
test('splash activation uses two independent cases and cannot finish on the other fixture',()=>{
  const r=create('exposure');
  r.act('finish');r.act('shower');assert.equal(r.s.phase,'splash');
  r.act('eyewash');assert.equal(r.s.rinse,'eyewash');
  r.act('finish');assert.equal(r.s.review,null);
  const epoch=r.s.epoch;r.act('next');
  assert.ok(r.s.eye,'the case cannot end before water reaches the visor');
  advance(r);r.act('next');
  assert.equal(r.s.epoch,epoch);assert.equal(r.s.rinse,null);
  r.act('eyewash');assert.equal(r.s.phase,'splash');
  r.act('shower');assert.equal(r.s.phase,'water');r.act('finish');
  assert.equal(r.s.review,null);advance(r);r.act('finish');
  assert.ok(r.s.review);assert.equal(r.s.rinse,null);
});
test('pickup requires two visible IDs, a hold and preparation room verification',()=>{
  const r=create('handoff');
  r.act('slip');r.act('intercom');r.act('verify');assert.equal(r.s.hold,false);
  r.act('label');r.act('verify');assert.equal(r.s.phase,'pickup');
  r.act('intercom');assert.ok(r.s.hold);r.act('verify');assert.equal(r.s.phase,'verify');
  r.act('finish');assert.equal(r.s.review,null);advance(r);r.act('finish');
  assert.ok(r.s.review);assert.notEqual(r.s.packet,r.s.order);
});
function meters(r){
  const fault=r.s.first===r.s.fault?'a':'b';
  r.act('log');r.act(fault);assert.equal(r.s.phase,'equipment');
  r.act('tag');r.act(fault==='a'?'b':'a');assert.equal(r.s.phase,'equipment');
  r.act(fault);assert.equal(r.s.phase,'flagged');
  r.act('notify');assert.ok(r.s.reported);
}
test('regular bay and powered-off state cannot override the matching service ticket',()=>{
  const r=create('service');meters(r);assert.ok(r.s.review);
});
test('Last Shift preserves position at alarm, prioritizes egress and replays the actual first response',()=>{
  const logs=[];
  for(const delay of [false,true]){
    const r=create('last'),start=r.s.epoch;
    r.act('slip');assert.deepEqual(r.s.checks,[]);
    meters(r);assert.equal(r.s.phase,'pickup');
    r.act('label');r.act('slip');assert.equal(r.s.phase,'alarm');
    assert.equal(r.s.epoch,start);
    if(delay)r.act('intercom');
    r.tick(.1,{x:5.45,y:1.805,z:4.3},true);
    r.act('intercom');assert.equal(r.s.interrupted,delay);
    r.act('verify');assert.equal(r.s.phase,'alarm');
    descend(r);assert.ok(r.s.review);
    assert.match(r.s.log.at(-1)[1],/unresolved pickup/);
    logs.push(r.s.log.find(([k])=>k==='First response')[1]);
  }
  assert.notEqual(...logs);
});

test('merged chapters preserve either older badge without awarding the missing half',()=>{
  const {joins,progress}=require('../dist/beyond-model.js');
  assert.deepEqual(joins,{201:'trace',207:'exit',211:'exposure',204:'last'});
  for(const id of Object.values(joins)){
    const empty=new Set(),one=new Set([id]);
    const first=progress(id,true,empty,empty),second=progress(id,false,one,empty);
    assert.ok(first.partial&&second.partial);
    assert.notEqual(first.remaining,second.remaining);
    assert.ok(!first.complete&&!second.complete);
    assert.ok(progress(id,true,one,empty).complete);
    assert.ok(progress(id,false,empty,one).complete);
  }
  assert.ok(progress('service',false,new Set(['service']),new Set()).complete);
});
test('optional station practice awards neither case and never moves the learner',()=>{
  const r=create('exposure'),start=r.s.epoch;
  r.act('practice');r.act('shower');r.act('eyewash');
  assert.equal(r.s.phase,'locate');assert.equal(r.s.log.length,0);
  r.act('cases');assert.equal(r.s.rinse,null);
  r.act('eyewash');advance(r);r.act('next');r.act('shower');advance(r);r.act('finish');
  assert.ok(r.s.review);assert.equal(r.s.epoch,start);
});
test('final shift preserves a missed service check and permits evacuation without ticking a checklist',()=>{
  const r=create('last');
  r.tick(.03,{x:11.6,y:1.805,z:3.2},true);
  assert.equal(r.s.phase,'pickup');assert.ok(!r.s.reported);
  r.act('intercom');
  assert.ok(r.s.alarm);assert.match(r.s.log[0][1],/without checking/);
});

test('the escort clears the aisle before the player passes and allows backing out',()=>{
  const r=create('trace');advance(r);r.act('uv');r.scan('book');r.scan('tray');
  assert.equal(r.s.phase,'escort');
  assert.equal(r.permits({x:3.02,z:4.3},{x:2.75,z:4.3}),false);
  assert.equal(r.permits({x:2.75,z:4.3},{x:3.02,z:4.3}),true);
  for(let i=0;i<26;i++)r.tick(.12,{x:2.75,z:4.3},true);
  assert.equal(r.permits({x:3.02,z:4.3},{x:2.75,z:4.3}),true);
});

test('a partial equipment hold is visible in the final replay without locking the window',()=>{
  const r=create('last');
  r.act('tag');r.act('log');r.act('a');assert.equal(r.s.phase,'flagged');
  r.tick(.04,{x:11.61,y:1.805,z:2.85},true);
  assert.ok(r.s.deferred&&!r.s.reported);
  assert.match(r.s.log.at(-1)[1],/before notifying/);
  r.act('intercom');assert.ok(r.s.alarm);assert.equal(r.s.interrupted,false);
});

test('SAFE 09 moves on clear floor, holds its base to bow and changes cases without a cut',()=>{
  const {patient}=require('../dist/beyond-model.js');
  const {stepInLab}=require('../dist/lab-walk.js');
  const {emergencyFixtures}=require('../dist/safety-hall.js');
  const r=create('exposure'),epoch=r.s.epoch;
  let last=patient(r.s);
  function walkTo(device){
    r.act(device);
    assert.equal(r.s.rinse,device,'no delay before the valve opens');
    for(let i=0;i<175;i++){
      r.tick(1/30,{x:3.46,y:1.805,z:5.94},true);
      const p=patient(r.s),dx=p.x-last.x,dz=p.z-last.z;
      const length=Math.hypot(dx,dz);
      assert.ok(length<.105,'continuous travel');
      if(length){
        const clearance=Math.min(last.z-1.76,8.025-last.z);
        const speed=1.28+Math.min(clearance,1)*.96;
        const step=stepInLab(last,{x:dx,z:dz},'forward',length/speed);
        assert.ok(Math.hypot(step.x-p.x,step.z-p.z)<1e-6,'route obeys floor stops');
      }
      if(!r.s.arrived)assert.equal(r.s.contact,0);
      last=p;
    }
    advance(r);
    assert.ok(r.s.arrived&&r.s.contact>1.2);
    assert.equal(r.s.epoch,epoch);
  }
  walkTo('eyewash');
  assert.equal(last.bow,1);
  const atBasin=last;
  r.act('next');
  assert.equal(r.s.contact,0);assert.equal(r.s.rinse,null);
  assert.deepEqual([patient(r.s).x,patient(r.s).z],[atBasin.x,atBasin.z]);
  walkTo('shower');
  const {x,z}=emergencyFixtures.shower;
  assert.ok(Math.hypot(last.x-x,last.z-z)<1e-6);
  assert.equal(last.bow,0);
  r.act('finish');assert.ok(r.s.review);
});

test('late fixture practice uncouples the visor and resumes the eye case without a jump',()=>{
  const r=create('exposure');
  advance(r);assert.ok(r.s.arrived);
  r.act('practice');r.act('shower');
  r.tick(.10,{x:3.46,z:4},true);
  assert.ok(!r.s.arrived&&r.s.approach>4);
  advance(r);assert.equal(r.s.contact,0);
  r.act('cases');assert.equal(r.s.rinse,null);
  r.act('eyewash');advance(r);assert.ok(r.s.arrived&&r.s.contact>1.2);
});

test('SAFE 09 keeps both controls in reach on a long forward step and allows moving back',()=>{
  const {nearEmergencyFixture}=require('../dist/safety-hall.js'),r=create('exposure');
  const x=r.s.spawn[0];
  for(const z of [5.86,6.02,6.08]){
    assert.ok(!r.permits({x,z:z+.23},{x,z}));
    assert.ok(r.permits({x,z:z-.23},{x,z}));
    for(const key of ['eyewash','shower'])assert.ok(nearEmergencyFixture(x,z,key));
  }
});

test('room alarm builds in place with a slow continuous pulse or one still frame',()=>{
  const {alarmFrame}=require('../dist/alarm-effects.js');
  assert.equal(alarmFrame(0,false).spread,0);
  assert.ok(alarmFrame(1,false).spread<alarmFrame(3,false).spread);
  assert.ok(alarmFrame(1,false).spread<alarmFrame(3,false).spread);
  assert.equal(alarmFrame(5,false).spread,1);
  assert.equal(alarmFrame(2,false).t,2);
  assert.equal(alarmFrame(2,false).cueTime,2);
  const still=alarmFrame(0,true);
  assert.equal(still.spread,1);assert.deepEqual(still,alarmFrame(47,true));
  let prior=alarmFrame(0,false).light,lows=0;
  for(let i=1;i<=600;i++){
    const {light}=alarmFrame(i/60,false);
    assert.ok(light>=.55&&light<=1&&Math.abs(light-prior)<.01);
    if(prior>.65&&light<=.65)lows++;
    prior=light;
  }
  assert.equal(lows,4);
});
test('the alarm is local to active indoor egress, including the prompt-free last shift',()=>{
  const {signalLevel,signalActive}=require('../dist/beyond-model.js');
  const gate={x:7.4,y:1.805,z:3.64};
  for(const id of ['exit','last']){
    const run=create(id),s=run.s;
    assert.equal(signalLevel(s,gate),0);
    if(s.final){
      meters(run);run.act('label');run.act('slip');
      assert.equal(s.message,'');
    }else run.act('crate');
    assert.ok(signalActive(s));
    const far=signalLevel(s,{x:17.8,y:1,z:-1});
    assert.ok(far>0&&far<signalLevel(s,gate));
    for(let i=0;i<80;i++)run.tick(.1,gate,true);
    assert.ok(s.signalAge>7.9);
    assert.ok(signalLevel({...s,phase:'lobby'},gate)>0);
    assert.equal(signalLevel({...s,phase:'outside'},outside),0);
    descend(run);assert.equal(signalLevel(s,outside),0);
    assert.equal(signalLevel(create(id).s,gate),0);
  }
});

test('the same Room 03 set cues smoke before flame, with the gallery and stair clear',()=>{
  const T=require('../dist/vendor/three.module.min.js');
  const {labWarning,alarmFrame}=require('../dist/alarm-effects.js');
  const root=new T.Group(),gate=new T.Group();root.add(gate);
  function add(o,x,y,z,g=root){o.position.set(x,y,z);g.add(o);return o;}
  const kit={std:color=>new T.MeshStandardMaterial({color}),board:()=>{},flat:(color,opts)=>new T.MeshBasicMaterial({color,...opts}),
    tex:()=>new T.Texture(),group:()=>add(new T.Group(),0,0,0),
    plane:(w,h,m,...args)=>add(new T.Mesh(new T.PlaneGeometry(w,h),m),...args),
    box:(w,h,d,m,...args)=>add(new T.Mesh(new T.BoxGeometry(w,h,d),m),...args),
    kit:{tube:(r,h,m,x,y,z,g)=>add(new T.Mesh(new T.CylinderGeometry(r,r,h),m),x,y,z,g)}};
  const sign={material:kit.flat(0xffffff)},poles=kit.flat(0xffffff);
  const update=labWarning(kit,gate,sign,poles);
  assert.ok(!root.getObjectByName('West stair • flame relief'));
  const flame=root.getObjectByName('Room 03 • flame relief');
  const smoke=root.getObjectByName('Room 03 • smoke');
  const zone=flame.parent;
  update(false);assert.ok(!zone.visible);
  for(const t of [0,.5,1.25,3,4.8,30]){
    const f=alarmFrame(t,false);
    update(true,f,f);assert.equal(flame.material.uniforms.age.value,t);
    assert.equal(smoke.material.uniforms.age.value,t);
    assert.equal(flame.material.uniforms.cueTime.value,t);
    assert.equal(smoke.material.uniforms.cueTime.value,t);
  }
  const earliest=(o,attr)=>Math.min(...Array.from({length:o.geometry.attributes.cue.count},(_,i)=>o.geometry.attributes.cue[attr](i)));
  assert.equal(earliest(smoke,'getY'),0);
  assert.ok(earliest(flame,'getX')>1);
  assert.ok(earliest(flame,'getX')>alarmFrame(1,false).cueTime);
  const {position:pos,cue}=flame.geometry.attributes;
  let galleryFlames=0;
  for(let i=0;i<pos.count;i++){
    assert.ok(pos.getZ(i)>4.90&&pos.getZ(i)<6.98);
    assert.ok(pos.getX(i)>1.7&&pos.getX(i)<6.20);
    if(cue.getX(i)<1.8)assert.ok(pos.getX(i)<2.5&&pos.getZ(i)>6);
    if(pos.getX(i)>5.17){
      assert.ok(cue.getX(i)>4.55 && pos.getY(i)<.10 && pos.getZ(i)>=5.01);
      galleryFlames++;
    }
  }
  assert.ok(galleryFlames>0);
  const clouds=smoke.geometry.attributes;
  let outside=0;
  for(let i=0;i<clouds.position.count;i++){
    if(clouds.position.getX(i)<5)continue;
    assert.ok(clouds.position.getY(i)>2.30&&clouds.position.getX(i)<6);
    assert.ok(clouds.cue.getY(i)>2.2);
    outside++;
  }
  assert.ok(outside);
  root.traverse(o=>assert.ok(!o.isLight));
  update(false);assert.ok(!zone.visible);
});

test('both drills keep players clear of the display and open the eastbound path',()=>{
  const exit=create('exit'),last=create('last');
  const [x,y,z,dx]=exit.s.spawn;
  assert.ok(x>7.4&&z>3.88&&z<4.72&&dx===-1);
  exit.act('crate');
  assert.ok(!exit.permits({x:6.12,y,z}));
  assert.ok(walk(exit,{x,y,z},1,0,80).x>16);
  meters(last);last.act('label');last.act('slip');
  assert.ok(!last.permits({x:3.4,y,z:5.3}));
  assert.ok(last.permits({x:4.1,y,z:4.3}));
  assert.ok(last.permits({x:5.02,y,z:4.3}));
  last.tick(.1,{x:5.44,y,z:4.3},true);
  assert.ok(!last.permits({x:5.24,y,z:4.3}));
  assert.ok(last.permits({x:6.04,y,z:4.3}));
});
