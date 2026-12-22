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
  // A paper transfer can open the sash, but cannot target a vessel
  // behind an unrelated object or lift glass via the slide gesture.
  state.vessels.cylinder.slot='pan';
  const sash=new T.Group();world.add(sash);
  const pane=wall.clone();pane.position.z=1.56;sash.add(pane);
  world.updateMatrixWorld(true);
  assert.equal(pick(e,state,sash),null);
  wall.visible=false;
  assert.equal(pick(e,state),null);
  assert.equal(pick(e,state,sash),'cylinder');
  state.vessels.cylinder.slot='cabinet';
  assert.equal(pick(e,state,sash),null);
});

test('live stirrer geometry receives long presses, cancels and releases back to a clear counter',async t=>{
  const T=await import('../dist/vendor/three.module.min.js');
  const {bindGlass,slideTarget,glassPicker}=await input;
  const {fitsGlass,homes}=await import('../dist/bench-placement.js');
  global.window=new EventTarget();global.document=new EventTarget();
  t.after(()=>{delete global.window;delete global.document;});
  for(const [width,height] of [[390,510],[390,844],[1376,700]]){
    const world=new T.Scene(),camera=new T.PerspectiveCamera(58,width/height,.01,40);
    camera.position.set(-1.37,1.805,3.87);camera.lookAt(-1.37,1.12,7.07);camera.updateMatrixWorld();
    const canvas=Object.assign(new EventTarget(),{
      getBoundingClientRect:()=>({left:0,top:0,width,height}),
      setPointerCapture(){},hasPointerCapture:()=>false
    });
    const box=(x,y,z,w,h,d)=>{
      const obj=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial());
      obj.position.set(x,y,z);world.add(obj);return obj;
    };
    box(-1.17,.97,7.455,1.65,.1,1.37);
    const p=new T.Vector3(-1.04,1.02,7.11),s=G.create(),v=s.vessels.beaker;
    G.move(s,'beaker','hand');G.place(s,'beaker',p);v.ml=26.55;
    const magnet={x:-1.54,z:7.09};
    const plate=box(magnet.x,1.08,magnet.z,.42,.12,.42);
    plate.userData.assembly='magnet';
    const body=box(0,.13,0,.26,.26,.26);
    const cup=new T.Group();cup.userData.vessel='beaker';cup.add(body);world.add(cup);
    const foot=slideTarget(camera,canvas,world,(_,q)=>fitsGlass(q,G.footprint('beaker'),{...homes,magnet}));
    const pick=glassPicker(camera,canvas,world,{beaker:{group:cup,height:.26}},G.specs);
    const touch=(type,time,point)=>{
      const q=point.clone().project(camera);
      const e=new Event(type);
      Object.defineProperty(e,'timeStamp',{value:time});
      canvas.dispatchEvent(Object.assign(e,{button:0,pointerId:8,pointerType:width===390?'touch':'mouse',
        clientX:(1+q.x)*width/2,clientY:(1-q.y)*height/2}));
    };
    let target,origin,begun=0,contacts=0,picks=0;
    bindGlass(canvas,{pair:G.pickupPair(),enabled:()=>true,canUse:()=>true,pick:e=>pick(e,s),
      select(){picks++;},immediate:()=>v.slot==='plate',look(){assert.fail('unexpected turn');},
      begin(id,e){begun++;origin=cup.position.clone().setY(1.02);foot.begin(origin,e);},
      move(id,e){target=foot.overPlate(id,e)?{slot:'plate'}:foot.at(id,origin,e,v.slot==='plate');},
      end(id,valid){if(valid&&G.slide(s,id,target))contacts++;}
    });
    const deck=new T.Vector3(magnet.x,1.14,magnet.z);
    function drag(from,to,cancel=false){
      cup.position.copy(from);world.updateMatrixWorld(true);
      touch('pointerdown',0,body.getWorldPosition(new T.Vector3()));
      touch('pointermove',390,to);
      touch(cancel?'pointercancel':'pointerup',520,to);
    }
    drag(p,deck,true);assert.equal(v.slot,'table');assert.equal(contacts,0);
    drag(p,deck);assert.equal(v.slot,'plate');
    drag(deck,p,true);assert.equal(v.slot,'plate');assert.equal(contacts,1);
    drag(deck,p);assert.equal(v.slot,'table');assert.equal(contacts,2);
    assert.ok(p.distanceTo(v.point)<1e-5);
    assert.equal(begun,4);assert.equal(picks,0);assert.equal(v.ml,26.55);
    const cover=box(-1.37,1.35,5.5,1.7,1,.05);
    world.updateMatrixWorld(true);
    drag(p,deck);assert.equal(begun,4);assert.equal(contacts,2);
    cover.visible=false;
    cup.position.copy(deck);v.slot='plate';world.updateMatrixWorld(true);
    for(const [type,time] of [['pointerdown',700],['pointerup',785]])
      touch(type,time,body.getWorldPosition(new T.Vector3()));
    assert.equal(picks,1);
  }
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

test('scoop loads on release and returns one pinch per intentional downward stroke',async t=>{
  const {bindScoop}=await input;
  global.window=new EventTarget();global.document=new EventTarget();
  t.after(()=>{delete global.window;delete global.document;});
  const surface=()=>Object.assign(new EventTarget(),{
    setPointerCapture(id){this.owner=id;},hasPointerCapture(id){return this.owner===id;},
    releasePointerCapture(){this.owner=null;}
  });
  const canvas=surface(),marker=surface(),loads=[],seen=[];
  const track=[];
  let active=true,dose=0,shakes=0;
  const inputScoop=bindScoop(canvas,marker,{
    enabled:()=>active,pick:e=>e.clientX===50,heldDose:()=>dose,shake:()=>{shakes++;dose=+(dose-.0001).toFixed(4);},stroke:y=>track.push(y),
    load:q=>loads.push(q),preview:q=>seen.push(q),measure:px=>G.scoopTicks(px,390)/10000
  });
  const send=(type,depth,id=1,el=canvas,x=50,y=75)=>el.dispatchEvent(Object.assign(new Event(type),{
    pointerType:el===canvas?'touch':'mouse',button:0,pointerId:id,clientX:x-depth,clientY:y
  }));
  send('pointerdown',0,1,canvas,99);assert.equal(inputScoop.active(),false);
  send('pointerdown',0);send('pointermove',30);
  assert.deepEqual(seen,[.0003]);assert.deepEqual(loads,[]);
  send('pointerdown',0,2,marker);send('pointerup',100,2,marker);
  send('pointermove',400,2);send('pointerup',400,2);
  assert.ok(inputScoop.active());assert.equal(seen.at(-1),.0003);
  send('pointermove',60);send('pointermove',61);
  assert.deepEqual(seen.slice(-2),[.0011,.0012]);
  send('pointermove',120);send('pointerup',114);send('lostpointercapture',114);
  assert.deepEqual(loads,[.0061]);assert.equal(seen.at(-1),null);
  send('pointerdown',0,3,marker);send('pointerup',7,3,marker);
  send('pointerdown',0);send('pointerup',240);
  send('pointerdown',0);send('pointerup',1);
  send('pointerdown',0);send('pointerup',-40);
  send('pointerdown',0);send('pointerup',1,1,canvas,50,120);
  assert.deepEqual(loads,[.0061,.0001,.015,undefined]);
  for(dose of [0,.0004]){
    const move=(type,d)=>send(type,dose?0:d,1,canvas,50,dose?75+d:75);
    for(const cancel of ['pointercancel','lostpointercapture','blur','Escape','mode','retract']){
      move('pointerdown',0);move('pointermove',dose?18:36);
      if(cancel==='blur')window.dispatchEvent(new Event('blur'));
      else if(cancel==='Escape')window.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
      else if(cancel==='mode')active=false;
      else if(cancel==='retract')move('pointerup',0);
      else move(cancel,36);
      move('pointerup',36);active=true;
      assert.equal(inputScoop.active(),false);assert.equal(seen.at(-1),null);
      assert.equal(loads.length,4);assert.equal(shakes,0);
    }
  }
  for(const [dx,dy] of [[0,0],[0,10],[35,28],[25,80],[0,-57]]){
    send('pointerdown',0);send('pointermove',dx,1,canvas,50,75+dy);
    if(dy<0||dx)send('pointermove',0,1,canvas,50,120);
    send('pointerup',dx,1,canvas,50,75+dy);
  }
  assert.equal(shakes,0);
  const move=y=>send('pointermove',0,1,canvas,50,75+y);
  send('pointerdown',0);
  send('pointermove',0,2,canvas,50,120);
  for(let i=1;i<=21;i++)move(i);
  assert.deepEqual(track.slice(-4),[18,19,20,21]);
  assert.equal(shakes,0);
  move(22);assert.equal(shakes,1);
  for(let i=23;i<=80;i++)move(i);
  assert.equal(shakes,1);
  move(65);move(75);assert.equal(shakes,1);
  move(0);move(24);assert.equal(shakes,2);
  send('lostpointercapture',0);send('pointerup',0);
  assert.equal(shakes,2);assert.equal(track.at(-1),null);
  send('pointerdown',0);move(30);move(0);move(30);move(0);move(30);
  send('pointerup',0);send('lostpointercapture',0);
  assert.equal(shakes,4);assert.equal(dose,0);assert.equal(loads.length,4);
});

test('hood | a held drag on the mortar follows its foot on the interior slab and keeps the leaves',async t=>{
  const T=await import('../dist/vendor/three.module.min.js');
  const {bindGlass,slideTarget,glassPicker}=await input;
  const {fitsGlass}=await import('../dist/bench-placement.js');
  const {hoodX:x,hoodZ:z,hoodCase:h}=require('../dist/room-layout.js');
  global.window=new EventTarget();global.document=new EventTarget();
  t.after(()=>{delete global.window;delete global.document;});
  for(const [width,height] of [[390,510],[390,844],[1376,700]]){
    const world=new T.Scene(),camera=new T.PerspectiveCamera(60,width/height,.01,40);
    const canvas=Object.assign(new EventTarget(),{
      getBoundingClientRect:()=>({left:0,top:0,width,height}),
      setPointerCapture(){},hasPointerCapture:()=>false
    });
    const y=1+h.deck;
    camera.position.set(x,1.805,-.87);camera.lookAt(x,y,z+.3);camera.updateMatrixWorld();
    const slab=new T.Mesh(new T.BoxGeometry(h.clear,.018,h.front-.025-h.back),new T.MeshBasicMaterial());
    slab.position.set(x,y-.009,z+(h.front-.025+h.back)/2);
    const mortar=new T.Group(),spec=G.specs.mortar;
    mortar.userData.vessel='mortar';
    mortar.position.set(x-.08,y,z+.34);
    const body=new T.Mesh(new T.CylinderGeometry(spec.r,.07,spec.height),new T.MeshBasicMaterial());
    body.position.y=spec.height/2;mortar.add(body);world.add(slab,mortar);world.updateMatrixWorld(true);
    const g=G.create(),v=g.vessels.mortar;
    G.move(g,'mortar','hand');G.place(g,'mortar',mortar.position);v.leaves=3;
    const picker=glassPicker(camera,canvas,world,{mortar:{group:mortar,height:spec.height}},G.specs);
    const foot=slideTarget(camera,canvas,world,(id,p)=>fitsGlass(p,G.footprint(id)));
    let target;
    bindGlass(canvas,{pair:G.pickupPair(),enabled:()=>true,canUse:()=>true,pick:e=>picker(e,g),
      select:()=>assert.fail('pickup'),look:()=>assert.fail('camera'),
      begin:(id,e)=>foot.begin(mortar.position,e),move:(id,e)=>target=foot.at(id,mortar.position,e),
      end:(id,commit)=>{if(commit)assert.ok(G.slide(g,id,target));}
    });
    const centre=body.getWorldPosition(new T.Vector3()).project(camera);
    for(const [type,timeStamp,dx] of [['pointerdown',0,0],['pointermove',390,25],['pointerup',480,46]]){
      const e=new Event(type);Object.defineProperty(e,'timeStamp',{value:timeStamp});
      canvas.dispatchEvent(Object.assign(e,{button:0,pointerId:3,pointerType:width===390?'touch':'mouse',
        clientX:(1+centre.x)*width/2+dx,clientY:(1-centre.y)*height/2}));
    }
    assert.ok(v.point.x>mortar.position.x+.03&&Math.abs(v.point.y-y)<1e-6);
    assert.equal(v.leaves,3);assert.equal(v.slot,'table');
  }
});
