const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const input=import('../dist/glass-gestures.js');

async function fixture(t){
  const {bindGlass}=await input;
  global.window=new EventTarget();
  global.document=new EventTarget();
  t.after(()=>{delete global.window;delete global.document;});
  const canvas=Object.assign(new EventTarget(),{
    setPointerCapture(id){this.owner=id;},hasPointerCapture(id){return id===this.owner;},
    releasePointerCapture(){this.owner=null;}
  });
  const offered=[],picked=[],drops=[],path=[],look=[];
  let enabled=true;
  const gestures=bindGlass(canvas,{
    pair:G.pickupPair(),enabled:()=>enabled,canUse:()=>enabled,
    pick:e=>e.clientX<100?'beaker':e.clientX<117?'flask':null,
    offer:id=>offered.push(id),select:id=>picked.push(id),begin:id=>path.push(id),move:(id,e)=>path.push(e.clientX),
    end:(id,commit)=>drops.push(!!commit),look:x=>look.push(x)
  });
  function send(type,id,time,x=90,pointerType='touch'){
    const e=new Event(type,{cancelable:true});
    Object.defineProperty(e,'timeStamp',{value:time});
    canvas.dispatchEvent(Object.assign(e,{button:0,pointerId:id,pointerType,clientX:x,clientY:65}));
  }
  function tap(id,time,x=90,drift=0,kind='touch'){
    send('pointerdown',id,time,x,kind);
    send('pointermove',id,time+40,x+drift,kind);
    send('pointerup',id,time+98,x+drift,kind);
    send('lostpointercapture',id,time+99,x+drift,kind);
  }
  return {gestures,tap,send,offered,picked,drops,path,look,disable(){enabled=false;gestures.cancel();}};
}
test('two touch IDs pair across normal capture cleanup and finger drift',async t=>{
  const {tap,picked,look}=await fixture(t);
  tap(41,100,84,11);
  assert.deepEqual(picked,[]);
  tap(93,660,90,-9);
  assert.deepEqual(picked,['beaker']);assert.deepEqual(look,[]);
});
test('adjacent vessels, differing input, long gaps and interrupted taps never pair',async t=>{
  const {tap,send,picked,disable}=await fixture(t);
  tap(2,0,96);tap(3,130,104);tap(4,304,97);
  tap(5,940,97);tap(1,1090,97,0,'mouse');
  send('pointerdown',1,1220,97,'mouse');send('pointercancel',1,1245,97,'mouse');
  tap(1,1400,97,0,'mouse');tap(6,1560,95,9);
  tap(7,1780,104);
  disable();tap(8,1900,104);
  assert.deepEqual(picked,[]);
});
test('hold slides continuously, unrelated pointer cannot end it and no tap leaks into pickup',async t=>{
  const {tap,send,picked,path,drops,look}=await fixture(t);
  tap(20,0);
  send('pointerdown',22,140);
  send('pointermove',22,501,96);
  send('pointermove',23,511,300);
  send('pointerup',23,514,300);
  send('pointermove',22,540,106);
  send('pointerup',22,557,118);
  tap(25,600);
  assert.deepEqual(path,['beaker',96,106,118]);assert.deepEqual(drops,[true]);
  assert.deepEqual(picked,[]);assert.deepEqual(look,[]);
});
test('early swipe looks, lost capture during hold, Escape and mode exit roll back',async t=>{
  const {send,look,drops,disable,picked}=await fixture(t);
  send('pointerdown',1,0);send('pointermove',1,40,108);send('pointerup',1,500,122);
  assert.deepEqual(look,[18,14]);
  for(const i of [1,2,3]){
    send('pointerdown',i,i*1000);send('pointermove',i,i*1000+400,108);
    if(i===1)send('lostpointercapture',i,1440);
    if(i===2)window.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
    if(i===3)disable();
    send('pointerup',i,i*1000+510,165);
  }
  assert.deepEqual(drops,[false,false,false]);assert.deepEqual(picked,[]);
});
test('off-grid slides keep the receiver and its water, clearing the former notebook footprint',async()=>{
  const {fitsGlass,fits}=await import('../dist/bench-placement.js');
  const s=G.create(),a=s.vessels.beaker,p={x:-2.09,y:1.059,z:.75};
  assert.ok(fitsGlass(p,G.footprint('beaker'))&&fits('timer',p));
  const {markers}=require('../dist/free-ui.js');
  assert.ok(!markers('room',{},{}).includes('book'));
  G.move(s,'beaker','hand');a.ml=9;G.place(s,'beaker',p);
  G.move(s,'cylinder','hand');G.place(s,'cylinder',{...p,x:-1.38});
  assert.ok(!G.slide(s,'beaker',{...p,x:-1.43}));assert.deepEqual(a.point,p);
  const q={...p,x:-1.86074,z:.91456};
  assert.ok(G.slide(s,'beaker',q));assert.equal(s.vessels.beaker,a);
  G.move(s,'cylinder','hand');s.vessels.cylinder.ml=50;
  assert.equal(G.pour(s,'beaker'),50);assert.deepEqual(a.point,q);
  G.move(s,'cylinder','cabinet');G.move(s,'beaker','hand');assert.equal(a.ml,59);
});
test('foot projection respects occlusion in scenes with sprites and ignores the moving glass',async()=>{
  const T=await import('../dist/vendor/three.module.min.js');
  const {slideTarget,glassPicker}=await input;
  const {fitsGlass}=await import('../dist/bench-placement.js');
  const world=new T.Scene(),camera=new T.PerspectiveCamera(55,390/844,.01,40);
  camera.position.set(-2.09,1.805,3.9);camera.lookAt(-2.09,1.059,.75);camera.updateMatrixWorld();
  const canvas={getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})};
  const slab=new T.Mesh(new T.BoxGeometry(7,.13,2.7),new T.MeshBasicMaterial());
  slab.position.set(0,.994,.26);world.add(slab,new T.Sprite());
  const cylinder=new T.Group();cylinder.userData.vessel='cylinder';
  const p=cylinder.position.set(-2.09,1.059,.75);
  const body=new T.Mesh(new T.CylinderGeometry(.045,.045,.30),new T.MeshBasicMaterial());
  body.position.y=.15;cylinder.add(body);world.add(cylinder);
  const wall=new T.Mesh(new T.BoxGeometry(1,1,.07),new T.MeshBasicMaterial());
  wall.position.set(-2.09,1.45,2);wall.visible=false;world.add(wall);
  world.updateMatrixWorld(true);
  const e={clientX:211,clientY:397,pointerType:'touch'},state={vessels:{cylinder:{slot:'table'}}};
  const pick=glassPicker(camera,canvas,world,{cylinder:{group:cylinder,height:.30}},G.specs);
  assert.equal(pick(e,state),'cylinder'); // outside the 11px silhouette
  const target=slideTarget(camera,canvas,world,(_,q)=>fitsGlass(q,.11));
  target.begin(p,e);
  const q=target.at('cylinder',p,{...e,clientX:240});
  assert.ok(q&&q.x>p.x&&Math.abs(q.z-p.z)<1e-5);
  assert.equal(target.at('cylinder',p,{...e,clientY:703}),null);
  wall.visible=true;
  assert.equal(pick(e,state),null);
  assert.equal(target.at('cylinder',p,e),null);
});

test('a stationary hold offers pickup without arming a second tap, and a drag never offers it',async t=>{
  const {tap,send,picked,offered}=await fixture(t);
  send('pointerdown',1,10);send('pointerup',1,650);
  assert.deepEqual(offered,['beaker']);
  tap(2,745);assert.deepEqual(picked,[]);
  send('pointerdown',3,940);send('pointermove',3,1350,112);send('pointerup',3,1400,119);
  assert.deepEqual(offered,['beaker','beaker']);
});
test('queued short pointerup still pairs if the hold timer fired during rendering',async t=>{
  const {tap,send,picked,drops}=await fixture(t);
  t.mock.timers.enable({apis:['setTimeout']});
  tap(41,10);
  send('pointerdown',93,200);
  t.mock.timers.tick(400);
  send('pointerup',93,301);
  send('lostpointercapture',93,302);
  assert.deepEqual(drops,[false]);
  assert.deepEqual(picked,['beaker']);
});

test('selected glass accepts a fresh double tap after a pause with no extra pickup',async t=>{
  const {tap,picked,offered}=await fixture(t);
  tap(1,0);assert.deepEqual(offered,['beaker']);
  tap(12,855);assert.deepEqual(picked,[]);
  tap(19,1055);assert.deepEqual(picked,['beaker']);
});
