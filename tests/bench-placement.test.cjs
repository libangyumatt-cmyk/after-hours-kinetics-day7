const {test}=require('node:test');
const assert=require('node:assert/strict');
const placement=import('../dist/bench-placement.js');

test('timer footprint fits the original position and custom open space',async()=>{
  const {homes:{timer:timerHome},fits}=await placement;
  for(const p of [timerHome,{x:2.90,z:.6},{x:-.77,z:.87},{x:-.74,z:1.17},{x:.017,z:1.243},{x:2.35,z:1.25},{x:-.49,z:-.5}])
    assert.ok(fits('timer',p),JSON.stringify(p));
});
test('smaller timer frees bench space but protects the rotated base and display',async()=>{
  const {fits,fitsGlass,homes:{timer}}=await placement;
  assert.ok(fits('timer',{x:3.37,z:1.35}));
  assert.ok(!fits('timer',{x:3.39,z:1.35}));
  const clear=(x,z)=>fitsGlass({x:timer.x+x,y:1.059,z:timer.z+z},.08);
  assert.ok(clear(.44,0)&&clear(0,.34));
  assert.ok(!clear(.42,0)&&!clear(0,.32));
});
test('the whole padded timer must clear equipment, all edges and the hood cutout',async()=>{
  const {fits}=await placement;
  for(const [x,z] of [
    [-2.99,.88],[-2.37,0],[-2.06,-.59],[-1.36,.145],[-.77,.31],[.55,.63],[1.84,.22],
    [-.77,.85],[.55,1.12],[2.85,.6],[-3.7,-.65],[3.4,1.24],[.1,1.48],[0,-.92],[.88,-.74]
  ])assert.equal(fits('timer',{x,z}),false,JSON.stringify({x,z}));
  for(const p of [null,{},undefined,{x:'0',z:1.23},{x:0,z:Infinity},{x:NaN,z:0}])assert.equal(fits('timer',p),false);
});
test('missing, invalid, stale or inaccessible preferences use the original location',async()=>{
  const {homes:{timer:timerHome},readLayout}=await placement;
  const readTimerPosition=host=>readLayout(host).timer;
  for(const raw of [null,'bad','{"x":0}','{"x":0.55,"z":0.63}'])
    assert.deepEqual(readTimerPosition({localStorage:{getItem:()=>raw}}),timerHome);
  assert.deepEqual(readTimerPosition({get localStorage(){throw Error('blocked');}}),timerHome);
});

async function fixture(t,occupied,withStorage=false,locked,withStand=false,withVis=false,withUV=false,withRemote=false){
  const {mountBench,timerScale,homes:{timer:timerHome}}=await placement;
  const T=await import('../dist/vendor/three.module.min.js');
  const timer=new T.Group(),camera=new T.PerspectiveCamera(55,390/844,.07,75);
  const parts={timer},restore=new EventTarget(),scene=new T.Scene();
  scene.add(timer);
  for(const [key,p] of Object.entries((await placement).homes)){
    if(key==='timer')continue;
    const group=new T.Group();
    group.position.set(p.x,key==='magnet'?1.059:1.063,p.z);
    scene.add(group);parts[key]=group;
  }
  if(withUV){parts.uv=new T.Group();parts.uv.position.y=1.059;scene.add(parts.uv);}
  if(withVis){parts.vis=new T.Group();parts.vis.position.y=1.061;scene.add(parts.vis);}
  if(withStand){
    parts.burette=new T.Group();
    parts.burette.position.y=1.059;
    scene.add(parts.burette);
  }
  const baseY=1.071;
  timer.position.set(timerHome.x,baseY,timerHome.z);
  timer.scale.setScalar(timerScale);
  const face=new T.Group();face.castShadow=true;timer.add(face);
  camera.position.set(.88,1.805,4.43);camera.lookAt(.15,1.15,.21);camera.updateMatrixWorld();
  const node=()=>Object.assign(new EventTarget(),{
    setAttribute(){},removeAttribute(){},setPointerCapture(id){this.id=id;},
    hasPointerCapture(id){return this.id===id;},releasePointerCapture(){this.id=null;}
  });
  const canvas=node(),marker=node(),station=node(),hint={hidden:true};
  canvas.getBoundingClientRect=()=>({left:10,top:52,width:390,height:844});
  station.closest=()=>true;
  marker.dataset={part:'timer'};station.querySelector=()=>null;
  const stage={querySelectorAll:()=>[marker],classList:{add(){},remove(){}},querySelector:k=>k==='#station'?station:k==='#bench-placement'?hint:marker};
  const reduced={matches:true};
  const state={sounds:[],swings:[],reads:0,writes:0,taps:0,enabled:true,stored:null};
  const localStorage={getItem(){state.reads++;return state.stored;},
    setItem(k,v){state.stored=JSON.parse(v);state.writes++;},removeItem(){}};
  global.window=Object.assign(node(),{localStorage});
  global.document=node();
  t.after(()=>{delete global.document;delete global.window;});
  const storage=withStorage?{cases:new T.Group(),bar:{},message:{},cancel:node(),
    swing(slot,n){state.swings.push([slot,n]);},sound(id){state.sounds.push(id);},
    show(){},changed(){},look(){state.looked=true;}}:undefined;
  if(storage){
    const {deskX,caseZ}=require('../dist/room-layout.js');
    storage.cases.position.set(deskX,0,caseZ);storage.cases.rotation.y=Math.PI/2;
    parts.probe.scale.set(.85,.92,.69);
    if(withRemote){
      const cases=new T.Group();cases.position.set(13.84,-.015,.72);cases.rotation.y=-Math.PI/2;
      storage.remote={cases,pose(){return {cases,x:0,y:1.105,front:.213,width:.60,depth:.40,height:.365};},
        swing(slot,t){state.swings.push([slot,t]);},show(){}};
    }
  }
  const ctl=mountBench({stage,parts,restore,storage,camera,occupied,locked,frames(){},renderer:{domElement:canvas,shadowMap:{}},
    reduced,canGrab:()=>state.enabled,pick:e=>e.empty?null:(e.part??'timer'),open:part=>{state.taps++;state.part=part;}});
  const send=(el,type,props)=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props));
  // Use an off-centre grip above the projected foot throughout the gesture.
  function pointer(type,x=timerHome.x,z=timerHome.z,extra={},el=canvas){
    const p=new T.Vector3(x,1.059,z).project(camera);
    send(el,type,{pointerId:2,pointerType:'touch',isPrimary:false,button:0,
      clientX:10+(p.x+1)*195-15,clientY:52+(1-p.y)*422-28,...extra});
    ctl.update(0);
  }
  function at(x=timerHome.x,z=timerHome.z){
    assert.ok(Math.abs(timer.position.x-x)<1e-6&&Math.abs(timer.position.z-z)<1e-6,
      JSON.stringify({expected:[x,z],actual:timer.position.toArray()}));
  }
  const landed=()=>{assert.equal(timer.position.y,baseY);assert.ok(face.castShadow);assert.ok(!ctl.active()&&hint.hidden);};
  const free=Object.freeze({free:{},clock:125}),guided={selected:'timer'};
  return {ctl,reduced,parts,restore,state,canvas,marker,station,hint,timer,send,pointer,at,landed,free,guided,camera,storage};
}

test('a touch drag follows continuous off-centre coordinates, saving only on release',async t=>{
  const {ctl,state,pointer,at,landed,timer,free,camera}=await fixture(t);
  ctl.sync(free);
  pointer('pointerdown');
  pointer('pointermove',-.05,-.23);at();
  pointer('pointerup',-.05,-.23);assert.equal(state.taps,1);assert.equal(state.writes,0);
  pointer('pointerdown');
  for(const x of [.034,.087,.196,.247,.343]){
    pointer('pointermove',x,-.258);
    at(x,-.258);assert.ok(timer.position.y>1.071);assert.equal(state.writes,0);
  }
  pointer('pointermove',.45,-.25,{pointerId:1});at(.343,-.258);
  assert.equal(ctl.owns({pointerId:1}),false);
  assert.ok(ctl.owns({pointerId:2}));
  camera.position.x+=.04;camera.updateMatrixWorld();ctl.update(0);at(.383,-.258);
  pointer('pointerup',.395,-.258);at(.395,-.258);landed();
  assert.equal(state.writes,1);assert.equal(state.taps,1);
  pointer('pointerdown',.395,-.258);
  pointer('pointermove',.445,-.258);pointer('pointerup',.445,-.258);at(.445,-.258);
  assert.equal(state.writes,2);assert.equal(free.clock,125);
});

test('bad drops, Escape, cancellation and interruption return to the saved pose',async t=>{
  const {ctl,state,canvas,pointer,at,landed,free,send,hint}=await fixture(t);
  ctl.sync(free);
  pointer('pointerdown');pointer('pointerup',.24,-.3);
  for(const [x,z,extra] of [[.55,.63],[.87,-.75],[0,1.53],[0,1,{clientX:-2}]]){
    pointer('pointerdown',.24,-.3);pointer('pointermove',x,z,extra);
    assert.equal(hint.hidden,false);pointer('pointerup',x,z,extra);
    at(.24,-.3);landed();
  }
  for(const event of ['pointercancel','lostpointercapture','Escape','blur','overlay']){
    pointer('pointerdown',.24,-.3);pointer('pointermove',.45,-.35);at(.45,-.35);
    if(event==='Escape')send(window,'keydown',{key:'Escape'});
    else if(event==='blur')send(window,'blur');
    else if(event==='overlay'){state.enabled=false;ctl.sync(free);state.enabled=true;}
    else pointer(event);
    pointer('pointerup',.45,-.35);
    at(.24,-.3);landed();assert.equal(canvas.id,null);
  }
  assert.equal(state.writes,1);assert.equal(state.taps,0);
});

test('Guided, other surfaces and busy hands never start a drag; reset only clears placement',async t=>{
  const {ctl,state,pointer,at,station,send,free,guided,marker,landed}=await fixture(t);
  ctl.sync(guided);pointer('pointerdown');assert.equal(state.reads,0);assert.ok(!ctl.active());
  ctl.sync(free);state.enabled=false;pointer('pointerdown');assert.ok(!ctl.active());
  state.enabled=true;pointer('pointerdown',0,0,{empty:true});assert.ok(!ctl.active());
  pointer('pointerdown',-.06,-.23,{},marker);pointer('pointermove',.356,-.27,{},marker);
  pointer('pointerup',.356,-.27,{},marker);at(.356,-.27);
  assert.equal(send(marker,'click',{detail:1}),false);
  pointer('pointerdown',.356,-.27);pointer('pointermove',.49,-.27);
  ctl.sync(guided);at();landed();assert.equal(state.reads,2);
  ctl.sync(free);at(.356,-.27);
  send(station,'click');ctl.update(0);at();landed();assert.deepEqual(state.stored.timer,(await placement).homes.timer);
  send(marker,'keydown',{shiftKey:true,key:'ArrowRight'});ctl.update(0);at(-.02,-.23);
  send(window,'keyup',{key:'Shift'});ctl.update(0);at(-.02,-.23);landed();
});

test('all seven padded assemblies clear the fixed furniture and track moved neighbours',async()=>{
  const {homes,assembly,fits}=await placement;
  const positions={timer:[.29,-.4],stock:[-2.66,0],waste:[-3.26,1.15],pipette:[-1.32,-.55],rack:[-.75,1.12],vials:[.46,1.18],probe:[2.62,.78]};
  const layout={...homes};
  for(const [id,[x,z]] of Object.entries(positions)){
    assert.ok(fits(id,homes[id]),id);
    assert.ok(fits(id,{x,z},layout),id);
    layout[id]={x,z};
    for(const [a,p] of Object.entries(layout)){
      assert.equal(fits(id,p,layout),id===a,id+' over '+a);
    }
    for(const blocked of [{x:-2.06,z:-.59},{x:2,z:-.66},{x:3.67,z:1.52}])
      assert.equal(fits(id,blocked,layout),false,id);
  }
  assert.ok(fits('timer',homes.rack,layout));
  assert.ok(!fits('timer',homes.rack,homes));
  for(const name of ['rack:mix','rack:control','rack:spike','vials:control','vials:spike','stock:A','stock:solvent','pipette','waste','timer','probe'])
    assert.equal(assembly(name),name.split(':')[0]);
  for(const fixed of ['glass:tap','glass:pan','calendar','book','desk'])assert.equal(assembly(fixed),null);
});

test('legacy timer migrates once, valid swaps load together and corrupted entries recover safely',async()=>{
  const {homes,readLayout,fits}=await placement;
  const data=new Map([['after-hours.free.timer-position',JSON.stringify({x:.22,z:-.4})]]);
  const host={localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
  assert.deepEqual(readLayout(host).timer,{x:.22,z:-.4});
  assert.equal(data.size,1);assert.ok(!data.has('after-hours.free.timer-position'));
  const swap={...homes,timer:homes.vials,vials:homes.timer,stock:{x:-2.76,z:0},probe:{x:400,z:0},waste:homes.pipette};
  data.set([...data.keys()][0],JSON.stringify(swap));
  const saved=readLayout(host);
  for(const id of Object.keys(homes))assert.ok(fits(id,saved[id],saved),id);
  for(const id of ['timer','vials','stock'])assert.deepEqual(saved[id],swap[id]);
  assert.deepEqual(saved.waste,homes.waste);assert.deepEqual(saved.probe,homes.probe);
});

test('moved openings, pipette rest and both cables track the current group transforms',async()=>{
  const {anchor,connectReader}=await import('../dist/bench-anchors.js');
  const T=await import('../dist/vendor/three.module.min.js');
  const a=new T.Group(),b=new T.Group();
  const contact=anchor(a,.12,.44,.07);
  const cables=connectReader(a,b,new T.MeshBasicMaterial());
  const [power,signal]=cables.leads.children;
  for(const [x,y,z] of [[1.84,1.067,.22],[2.32,1.6,.56],[1.99,1.067,.25]]){
    a.position.set(x,y,z);a.rotation.y=-.058;b.position.set(-x,.8,z+.2);
    cables.update();
    assert.ok(contact().distanceTo(a.localToWorld(new T.Vector3(.12,.44,.07)))<1e-8);
    for(const [mesh,start,end] of [[power,anchor(a,.59,.213,-.49)(),new T.Vector3(3.14,1.06,-.34)],[signal,anchor(b,.32,.052,-.157)(),anchor(a,-.72,.158,-.22)()]]){
      const points=mesh.geometry.parameters.path.points;
      assert.ok(points[0].distanceTo(start)<1e-8);
      assert.ok(points.at(-1).distanceTo(end)<1e-8);
    }
    const geo=signal.geometry;cables.update();assert.equal(geo,signal.geometry);
  }
});

test('dragging a component moves its assembly; taps, Guided and restore keep independent state',async t=>{
  const {homes}=await placement;
  const {ctl,parts,restore,state,camera,pointer,send,free,guided}=await fixture(t);
  const cases=[
    ['timer',.212,-.409],['rack:spike',-.645,.934],['probe',1.951,.536],
    ['vials:control',.668,.986],['stock:B',-1.079,-.58],['pipette',-1.566,.124],['waste',-3.177,1.093]
  ];
  const check=expected=>{
    for(const [id,{x,z}] of Object.entries(expected)){
      const pos=parts[id].position;
      assert.ok(Math.hypot(pos.x-x,pos.z-z)<1e-6,id);
    }
  };
  ctl.sync(free);assert.ok(restore.hidden);
  for(const [part,x,z] of cases){
    const id=part.split(':')[0],p=homes[id];
    camera.position.set((p.x+x)/2,2.8,5);camera.lookAt((p.x+x)/2,1.06,p.z);camera.updateMatrixWorld();
    pointer('pointerdown',p.x,p.z,{part});
    pointer('pointermove',x,z);
    pointer('pointerup',x,z);
    assert.ok(!restore.hidden);check({[id]:{x,z}});
    pointer('pointerdown',x,z,{part});pointer('pointerup',x,z);
    assert.equal(state.part,part);
  }
  assert.equal(state.taps,7);assert.equal(state.writes,7);
  const saved=state.stored;
  ctl.sync(guided);check(homes);assert.ok(restore.hidden);
  ctl.sync(free);check(saved);
  send(restore,'click');check(homes);assert.ok(restore.hidden);
  assert.deepEqual(state.stored,homes);assert.equal(free.clock,125);
});

test('equipment drag and restore cannot cover an occupied glassware position',async t=>{
  const {homes}=await placement;
  const glass=[{x:.65,z:-.25,r:.16,height:.25}];
  const {ctl,free,restore,state,pointer,send,at}=await fixture(t,()=>glass);
  ctl.sync(free);
  pointer('pointerdown');pointer('pointerup',.45,-.25);
  at();assert.equal(state.writes,0);
  glass.length=0;
  pointer('pointerdown');pointer('pointerup',.45,-.25);
  at(.45,-.25);assert.equal(state.writes,1);
  glass.push({...homes.timer,x:-.33,r:.16,height:.25});
  window.setTimeout=()=>{};
  send(restore,'click',{});
  at(.45,-.25);assert.equal(state.writes,1);
  glass.length=0;
  send(restore,'click',{});
  at();assert.equal(state.writes,2);
});

function tap(f,part,id,extra={},el=f.canvas){
  const press={part,pointerId:id,...extra};
  f.pointer('pointerdown',0,0,press,el);
  f.pointer('pointerup',.003,.004,press,el);
  f.pointer('lostpointercapture',0,0,press,el);
}
test('all eight assemblies travel from bench to different bays and back without firing a single press',async t=>{
  const f=await fixture(t,undefined,true),{homes,readLayout,fitsGlass}=await placement;
  const {ctl,parts,state,storage}=f;
  const actions=['rack:mix','stock:A','pipette','waste','probe','timer','vials:control','magnet'];
  ctl.sync(f.free);
  const scales=Object.fromEntries(Object.entries(parts).map(([k,g])=>[k,g.scale.clone()]));
  for(const [index,part] of actions.entries()){
    const slot=[0,3,1,2,6,7,8,5][index];
    const id=part.split(':')[0];
    tap(f,part,10);tap(f,part,14);
    assert.equal(ctl.holding(),id);
    assert.ok(!ctl.available(part)&&!ctl.available('glass:pan')&&!ctl.ready(id));
    assert.equal(state.writes,index);
    ctl.place({point:{x:0,y:0,z:0},distance:1},{slot,distance:3});
    assert.equal(ctl.holding(),id,'occluded shelf');
    if(slot)ctl.place(null,{slot:0,distance:3});
    assert.equal(ctl.holding(),id,'occupied shelf');
    ctl.place(null,{slot,distance:4});
    assert.equal(ctl.inSlot(slot),id);
    assert.equal(ctl.holding(),undefined);
    assert.ok(parts[id].quaternion.angleTo(storage.cases.quaternion)<1e-6);
    const ratio=parts[id].scale.clone().divide(scales[id]);
    assert.ok(ratio.x>0&&ratio.x<1&&Math.abs(ratio.x-ratio.y)<1e-8&&Math.abs(ratio.z-ratio.x)<1e-8);
    const {bayCentre}=await import('../dist/aisle-furniture.js');
    const {x,y}=bayCentre(slot);
    const origin=storage.cases.worldToLocal(parts[id].position.clone());
    const [left,right,back,front,height]={
      rack:[-.38,.38,-.21,.30,.50],stock:[-.62,.78,-.34,.34,.54],
      pipette:[-.20,.2,-.165,.165,.78],waste:[-.28,.28,-.28,.28,.49],
      probe:[-.66,.67,-.39,.47,.58],timer:[-.42,.42,-.30,.30,.43].map(v=>v*scales.timer.x),vials:[-.38,.38,-.19,.26,.36],magnet:[-.23,.23,-.24,.24,.15]
    }[id];
    assert.ok(origin.x+left*ratio.x>x-.255&&origin.x+right*ratio.x<x+.255);
    assert.ok(origin.z+back*ratio.x>.076&&origin.z+front*ratio.x<.504);
    assert.ok(origin.y>=y-1e-8&&origin.y+height*ratio.x<y+.425);
    assert.ok(!ctl.available(part)&&ctl.available('glass:tap'));
    assert.deepEqual(readLayout({localStorage:{getItem:()=>JSON.stringify(state.stored)}})[id],{slot});
    assert.ok(fitsGlass({...homes[id],y:id==='magnet'?1.02:1.059},.08,state.stored));
  }
  assert.ok(storage.bar.hidden);
  ctl.sync(f.guided);
  for(const [id,p] of Object.entries(homes)){
    assert.ok(ctl.ready(id));assert.equal(parts[id].position.x,p.x);assert.ok(parts[id].scale.equals(scales[id]));
  }
  ctl.sync(f.free);
  for(const [index,part] of actions.entries()){
    const slot=[0,3,1,2,6,7,8,5][index];
    const id=part.split(':')[0];
    assert.equal(ctl.inSlot(slot),id);
    tap(f,id,55,{pointerType:index%2?'touch':'mouse'});
    assert.equal(ctl.holding(),id);
    const point={...homes[id],y:id==='magnet'?1.02:1.059};
    ctl.place({point,distance:7});assert.equal(ctl.holding(),id);
    ctl.place({point,distance:3});
    assert.ok(ctl.ready(id)&&ctl.available(part));
    assert.ok(parts[id].scale.equals(scales[id]));
    assert.equal(parts[id].position.x,point.x);
  }
  assert.deepEqual(state.stored,homes);
  assert.equal(state.taps,0);
});
test('mixed labels, margin presses, drag takeover, busy hands and interruption',async t=>{
  const f=await fixture(t,undefined,true),{ctl,pointer,send,state}=f;
  ctl.sync(f.free);
  state.enabled=false;tap(f,'timer',1);tap(f,'timer',2);assert.ok(!ctl.holding());
  state.enabled=true;
  tap(f,'timer',1,{},f.marker);tap(f,'timer',2);
  assert.equal(ctl.holding(),'timer');
  send(window,'keydown',{key:'Escape'});f.landed();
  tap(f,'timer',3);tap(f,'probe',4);assert.ok(!ctl.holding());
  pointer('pointerdown',0,0,{part:'probe'});pointer('pointercancel');
  tap(f,'probe',5);assert.ok(!ctl.holding());
  ctl.sync(f.guided);ctl.sync(f.free);
  const edge={part:'rack:control',margin:true};
  tap(f,edge,6);tap(f,'rack:mix',7);assert.equal(ctl.holding(),'rack');
  ctl.sync(f.guided);ctl.sync(f.free);
  assert.ok(!ctl.holding()&&ctl.ready('rack'));
  tap(f,'timer',8);
  pointer('pointerdown');pointer('pointermove',.3,-.25);pointer('pointerup',.3,-.25);
  f.at(.3,-.25);
  pointer('pointerdown',0,0,{part:edge});pointer('pointerup',.3,-.25);
  assert.ok(state.looked);
  tap(f,'timer',9);
  await new Promise(resolve=>setTimeout(resolve,425));
  assert.equal(state.taps,1);assert.equal(state.part,'timer');
});
test('invalid or repeated slot numbers never hide a second item, and the smaller reader frees real space',async()=>{
  const {homes,readLayout,fits,shelfFits}=await placement;
  const data={timer:{slot:0},probe:{slot:0},vials:{slot:9},stock:{slot:-1},rack:{slot:2.1},waste:{slot:'2'}};
  const layout=readLayout({localStorage:{getItem:()=>JSON.stringify(data)}});
  assert.deepEqual(layout,{...homes,timer:{slot:0}});
  assert.ok(shelfFits(8,layout)&&!shelfFits(0,layout));
  assert.ok(fits('timer',{x:2.95,z:.6}));
});
test('the west cabinet bay plane and cables follow real transforms',async()=>{
  const {bayCentre,shelfAt}=await import('../dist/aisle-furniture.js');
  const {connectReader}=await import('../dist/bench-anchors.js');
  const T=await import('../dist/vendor/three.module.min.js');
  const group=new T.Group();
  const {deskX,caseZ}=require('../dist/room-layout.js');
  group.rotation.y=Math.PI/2;group.position.set(deskX,0,caseZ);group.updateMatrixWorld();
  for(const slot of [0,1,2,3,5,6,7,8,'vis']){
    const {x,y}=bayCentre(slot);
    const origin=group.localToWorld(new T.Vector3(x,y+.35,4));
    assert.equal(shelfAt(new T.Ray(origin,new T.Vector3(-1,0,0)),group).slot,slot);
    assert.equal(shelfAt(new T.Ray(origin,new T.Vector3(1,0,0)),group),null);
  }
  assert.equal(shelfAt(new T.Ray(new T.Vector3(-3.52,2.2,4.62),new T.Vector3(0,0,1)),group),null);
  const a=new T.Group(),b=new T.Group(),c=connectReader(a,b,new T.MeshBasicMaterial());
  c.update(false,true);assert.ok(!c.leads.visible);
  c.update(true,false);assert.ok(c.leads.visible&&!c.leads.children[1].visible);
  b.position.x=2;c.update(true,true);
  assert.ok(c.leads.children[1].visible);
  assert.ok(Math.abs(c.leads.children[1].geometry.parameters.path.points[0].x-2.32)<1e-8);
});

test('all v94 slot combinations survive the smaller cupboards, including the previous middle slot',async()=>{
  const {readLayout,homes}=await placement;
  const read=data=>readLayout({localStorage:{getItem:()=>JSON.stringify(data)}});
  for(let bits=0;bits<512;bits++){
    const slots=Array.from({length:9},(_,i)=>i).filter(slot=>bits&(1<<slot));
    if(slots.length>7)continue;
    const data=Object.fromEntries(slots.map((slot,i)=>[Object.keys(homes)[i],{slot}]));
    const layout=read(data);
    const result=Object.keys(data).map(id=>layout[id].slot);
    assert.equal(new Set(result).size,slots.length);
    result.forEach((slot,i)=>{
      assert.ok(Number.isInteger(slot)&&slot>=0&&slot<9&&slot!==4);
      if(slots[i]!==4)assert.equal(slot,slots[i]);
    });
    assert.deepEqual(read(layout),layout);
  }
});
test('a shelf drag, interrupted touch and occupied hands cannot take or swap instruments',async t=>{
  const f=await fixture(t,undefined,true),{ctl,state,pointer}=f;
  ctl.sync(f.free);
  tap(f,'timer',1);tap(f,'timer',2);ctl.place(null,{slot:7,distance:4});
  pointer('pointerdown',0,0,{part:'timer'});
  pointer('pointermove',.50,-.3);
  pointer('pointerup',0,0);
  assert.ok(state.looked&&!ctl.holding());
  pointer('pointerdown',0,0,{part:'timer'});pointer('pointercancel');
  state.enabled=false;tap(f,'timer',4);assert.ok(!ctl.holding());
  state.enabled=true;
  tap(f,'probe',5);tap(f,'probe',6);tap(f,'timer',7);
  assert.equal(ctl.holding(),'probe');assert.equal(ctl.inSlot(7),'timer');
  f.send(window,'keydown',{key:'Escape'});
  tap(f,'timer',8);assert.equal(ctl.holding(),'timer');assert.equal(state.taps,0);
});

test('placement opens one hinged door, seats once and closes, then reverses on a single tap',async t=>{
  const f=await fixture(t,undefined,true),{ctl,parts,state,free,reduced}=f;
  reduced.matches=false;ctl.sync(free);
  tap(f,'probe',1);tap(f,'probe',2);
  assert.deepEqual(state.sounds,['kit-move']);
  ctl.place(null,{slot:5,distance:8});
  assert.equal(state.swings.length,0);assert.equal(state.writes,0);
  ctl.place(null,{slot:5,distance:4});
  const start=performance.now(),group=parts.probe;
  assert.equal(state.writes,1);assert.equal(ctl.inSlot(5),'probe');
  assert.ok(ctl.update(start+120));assert.ok(state.swings.at(-1)[1]>0&&state.swings.at(-1)[1]<1);
  ctl.update(start+410);assert.deepEqual(state.swings.at(-1),[5,1]);
  const before=group.position.clone(),size=group.scale.clone();
  ctl.update(start+600);assert.equal(state.sounds.length,1);
  ctl.update(start+665);assert.deepEqual(state.sounds,['kit-move','kit-shelf']);
  assert.ok(group.position.x<before.x-.95&&group.position.y<before.y);
  assert.ok(Math.abs(group.position.z-before.z)<1e-8);assert.ok(group.scale.equals(size));
  ctl.update(start+790);assert.ok(state.swings.at(-1)[1]<1);
  assert.equal(ctl.update(start+905),false);
  assert.deepEqual(state.swings.at(-1),[5,0]);assert.equal(state.writes,1);
  tap(f,'probe',3);
  assert.equal(ctl.holding(),'probe');
  const again=performance.now();
  ctl.update(again+140);assert.ok(state.swings.at(-1)[1]>.99);
  ctl.update(again+300);ctl.update(again+610);
  assert.deepEqual(state.swings.at(-1),[5,0]);
  assert.deepEqual(state.sounds,['kit-move','kit-shelf','kit-move']);
  assert.equal(state.writes,1);
  ctl.place({point:{x:1.84,y:1.059,z:.22},distance:4});
  assert.equal(state.writes,2);assert.ok(ctl.ready('probe'));
  assert.deepEqual(group.scale.toArray(),[.85,.92,.69]);
});
test('cabinet cancellation, stored occupancy, reduced motion and replay stay silent after settlement',async t=>{
  const f=await fixture(t,undefined,true),{ctl,state,free,reduced}=f;
  ctl.sync(free);tap(f,'timer',1);tap(f,'timer',2);ctl.place(null,{slot:0,distance:3});
  assert.deepEqual(state.sounds,['kit-move','kit-shelf']);assert.equal(state.swings.length,0);
  reduced.matches=false;tap(f,'rack',3);tap(f,'rack',4);
  ctl.place(null,{slot:0,distance:3});assert.equal(ctl.holding(),'rack');
  assert.equal(state.swings.length,0);assert.equal(state.sounds.length,3);
  ctl.place(null,{slot:1,distance:3});ctl.update(performance.now()+250);
  ctl.sync(f.guided);assert.deepEqual(state.swings.at(-1),[1,0]);
  ctl.sync(free);assert.equal(ctl.inSlot(1),'rack');
  ctl.update(performance.now()+5000);assert.equal(state.sounds.length,3);
  tap(f,'rack',5);ctl.update(performance.now()+45);ctl.cancel();
  assert.equal(ctl.holding(),'rack');assert.deepEqual(state.swings.at(-1),[1,0]);
  ctl.update(performance.now()+1000);assert.equal(state.sounds.length,3);
});
test('stirrer carries between surfaces, tracks bounds and rejects grabs under a loaded beaker',async t=>{
  let seated=true;
  const f=await fixture(t,undefined,true,id=>seated&&id==='magnet');
  const {ctl,state,free,parts,restore,send}=f;
  const {readLayout,homes,fitsGlass,fits}=await placement;
  const home={...homes.magnet,y:1.02},main={x:.36,y:1.059,z:1.33};
  ctl.sync(free);
  const twice=()=>{tap(f,'glass:plate',1);tap(f,'glass:plate',2);};
  twice();
  assert.equal(ctl.holding(),undefined);
  assert.deepEqual(state.sounds,[]);
  assert.equal(parts.magnet.position.y,1.02);
  assert.ok(!fitsGlass(home,.12));
  assert.ok(!fits('magnet',{x:-1.2,z:7.5}));
  assert.ok(!fits('magnet',{x:-1.24,z:7.05},homes,[{x:-1.12,z:7.05,r:.12}]));
  seated=false;twice();
  assert.equal(ctl.holding(),'magnet');
  ctl.place({point:main,distance:3});
  assert.equal(parts.magnet.position.y,1.059);
  assert.ok(ctl.fitsGlass(home,.12)&&!ctl.fitsGlass(main,.12));
  assert.deepEqual(readLayout({localStorage:{getItem:()=>JSON.stringify(state.stored)}}).magnet,{x:.36,z:1.33});
  seated=true;
  window.setTimeout=()=>{};
  send(restore,'click');
  assert.equal(restore.textContent,'Move the glassware first');
  assert.equal(parts.magnet.position.x,.36);
  seated=false;
  twice();
  ctl.place({point:home,distance:3});
  assert.equal(parts.magnet.position.y,1.02);
  assert.equal(parts.magnet.rotation.y,Math.PI);
  assert.deepEqual(state.sounds,['kit-move','kit-move','kit-move','kit-move']);
});
test('carry the timer to the drying top, front leaf, balance and west return, then back',async t=>{
  const occupied=[{x:-2.62,z:7.68,r:.11,height:.24}];
  const f=await fixture(t,()=>occupied,true),{ctl,state,free,guided,timer,at,landed}=f;
  const {homes,readLayout,fits,timerScale}=await placement;
  const carry=()=>{
    tap(f,'timer',1);tap(f,'timer',2);
    assert.equal(ctl.holding(),'timer');
  };
  const drop=(x,z,y=1.02,distance=2)=>ctl.place({point:{x,y,z},distance});
  ctl.sync(free);
  carry();
  for(const args of [[-2.62,7.68],[-4,7.75],[-1.1,7.7],[-1.73,7.03],[-4.5,6.3],
      [-5.65,6.3],[-5.4,5.88],[-3,8.13],[-3,6.95],[-2.8,7.1,1.059],[-2.8,7.1,1.02,6]]){
    drop(...args);assert.equal(ctl.holding(),'timer',JSON.stringify(args));
  }
  assert.equal(state.writes,0);
  for(const [x,z] of [[-2.81,7.33],[-4,7],[-1,7],[-5.41,6.24]]){
    drop(x,z);
    assert.ok(!ctl.holding());at(x,z);
    assert.equal(timer.rotation.y,x< -5?Math.PI/2:Math.PI);
    assert.ok(Math.abs(timer.position.y-1.032)<1e-6);
    assert.equal(timer.scale.x,timerScale);
    assert.ok(!ctl.fitsGlass({x,y:1.02,z},.08));
    assert.deepEqual(readLayout({localStorage:{getItem:()=>JSON.stringify(state.stored)}},true,true).timer,{x,z});
    assert.equal(free.clock,125);
    assert.ok(!fits('probe',{x,z})&&!fits('vials',{x,z}));
    ctl.sync(guided);at();landed();
    ctl.sync(free);at(x,z);
    if(x< -5){
      assert.ok(!ctl.fitsGlass({x:-5.41,y:1.02,z:6.58},.06));
      assert.ok(ctl.fitsGlass({x:-5.12,y:1.02,z:6.24},.06));
    }
    carry();
  }
  drop(homes.timer.x,homes.timer.z,1.059);
  assert.ok(!ctl.holding());at();landed();
  assert.equal(state.writes,5);
});
test('no sound while dragging or rolling back, one contact on an actual move',async t=>{
  const f=await fixture(t,undefined,true),{ctl,state,free,pointer}=f;
  ctl.sync(free);
  pointer('pointerdown');pointer('pointermove',.2,-.23);pointer('pointercancel');
  pointer('pointerdown');pointer('pointermove',10,9);pointer('pointerup',10,9);
  pointer('pointerdown');pointer('pointermove',.1,-.23);pointer('pointerup');
  assert.equal(state.sounds.length,0);
  pointer('pointerdown');pointer('pointermove',.12,-.24);pointer('pointermove',.24,-.24);
  assert.equal(state.sounds.length,0);pointer('pointerup',.24,-.24);
  ctl.update(10000);assert.deepEqual(state.sounds,['kit-move']);
});
test('cabinet leaves turn outwards on their outside stile, carrying frame, glass and handle',async()=>{
  const {buildAisleFurniture,shelfSlots,bayCentre}=await import('../dist/aisle-furniture.js');
  const T=await import('../dist/vendor/three.module.min.js');
  const node=()=>new T.Group();
  const mount=(x,y,z,parent)=>{const g=node();g.position.set(x,y,z);parent.add(g);return g;};
  const {doors,swing}=buildAisleFurniture({world:node(),std:()=>{},flat:()=>{},tex:()=>null,
    label:()=>node(),tube(){},ring(){},rod(){},plane:(w,h,m,...p)=>mount(...p),box:(w,h,d,m,...p)=>mount(...p)});
  for(const slot of shelfSlots){
    const {x}=bayCentre(slot),i=shelfSlots.indexOf(slot)%2,door=doors.children[i];
    const hinge=door.position.clone(),handle=door.children.at(-1);
    assert.ok(Math.abs(hinge.x-x-(i%2?1:-1)*.358)<1e-7);
    const plaque=door.getObjectByName('Equipment guide plaque');
    assert.equal(door.children.length-(plaque?1:0),6);
    assert.equal(!!plaque,i===1);
    swing(slot,1);door.updateMatrix();
    assert.equal(doors.children.filter(d=>d.rotation.y!==0).length,1);
    assert.ok(handle.position.clone().applyMatrix4(door.matrix).z>1);
    assert.ok(door.position.equals(hinge));
    swing(slot,0);assert.equal(Math.abs(door.rotation.y),0);
  }
});

test('ordinary Lab VIS has a dedicated shelf and a single collision-checked worktop position',async()=>{
  const {homes,assembly,readLayout,fits,fitsGlass}=await placement;
  const read=vis=>readLayout({localStorage:{getItem:()=>JSON.stringify({...homes,vis})}},true);
  assert.equal(assembly('vis'),'vis');
  assert.deepEqual(read(),{...homes,vis:{slot:'vis'}});
  for(const invalid of [homes.probe,{x:4,z:0},{slot:1}])assert.deepEqual(read(invalid).vis,{slot:'vis'});
  const p={x:3,z:.7},layout=read(p);
  assert.deepEqual(layout.vis,p);
  assert.ok(fits('timer',p,homes));
  assert.equal(fits('timer',p,layout),false);
  assert.equal(fitsGlass({...p,y:1.059},.11,layout),false);
  assert.equal(fits('vis',p,homes,[{...p,r:.14}]),false);
});

test('VIS attaches to the live Lab bench, including moves during practice',async t=>{
  const {ctl,state,pointer,at,free,guided,restore}=await fixture(t);
  ctl.sync(free);
  pointer('pointerdown');pointer('pointermove',.27,-.24);pointer('pointerup',.27,-.24);
  at(.27,-.24);
  const practical={},session={...free,practical};
  ctl.sync(session);at(.27,-.24);assert.equal(restore.hidden,false);
  assert.ok(Math.abs(practical.layout.timer.x-.27)<1e-6);
  pointer('pointerdown',.27,-.24);pointer('pointermove',.43,-.24);pointer('pointerup',.43,-.24);
  at(.43,-.24);
  assert.equal(state.writes,2);
  assert.ok(Math.abs(practical.layout.timer.x-.43)<1e-6);
  ctl.sync(free);at(.43,-.24);
  ctl.sync({...session,practical:{}});at(.43,-.24);
  ctl.sync(guided);at();
  ctl.sync(free);at(.43,-.24);
  assert.equal(state.writes,2);
});

test('stand migration respects previous positions, preserves all storage bays with the shared VIS bench',async()=>{
  const {homes,readLayout,fits,assembly,fitsGlass}=await placement;
  const read=data=>readLayout({localStorage:{getItem:()=>JSON.stringify(data)}},true,true);
  const start=read({}),p=start.burette;
  assert.deepEqual(p,{x:2.94,z:1.12});
  assert.equal(assembly('glass:burette'),'burette');
  assert.equal(assembly('glass:valve'),null);
  assert.equal(assembly('glass:buret'),null);
  const old={...homes,timer:{slot:0},vis:p};
  const layout=read(old);
  assert.deepEqual(layout.vis,p);
  assert.deepEqual(layout.timer,{slot:0});
  assert.notDeepEqual(layout.burette,p);
  assert.ok(fits('burette',layout.burette,layout));
  for(const bad of [{slot:0},{slot:4},homes.probe,{x:20,z:0},{x:2.9,z:-.35},p]){
    assert.deepEqual(read({...old,burette:bad}),layout);
  }
  const changed=read({...old,burette:{x:-.82,z:7.1}});
  assert.deepEqual(changed.burette,{x:-.82,z:7.1});
  assert.ok(!fitsGlass({...changed.burette,y:1.02},.09,changed));
  assert.deepEqual(read(changed),changed);
});

test('burette movement pauses delivery, rejects occupied positions, and never fires the valve',async t=>{
  const f=await fixture(t,()=>[{x:-.72,z:1.22,r:.15,height:.38}],true,undefined,true);
  const {ctl,parts,free,pointer,state,camera}=f;
  camera.lookAt(2.65,1.5,1);camera.updateMatrixWorld();
  ctl.sync(free);
  const part='glass:burette';
  const drag=(to,finish='pointerup')=>{
    pointer('pointerdown',2.94,1.12,{part});
    pointer('pointermove',...to,{part});
    assert.ok(!ctl.settled('burette'));
    pointer(finish,...to,{part});
    assert.ok(ctl.settled('burette'));
  };
  drag([2.53,1.09],'pointercancel');
  drag([1.84,.22]);
  assert.equal(state.writes,0);
  drag([2.53,1.09]);
  assert.equal(state.writes,1);
  assert.ok(Math.abs(state.stored.burette.x-2.53)<1e-6);
  assert.equal(state.taps,0);
  const saved=state.stored.burette;
  ctl.sync({...free,practical:{}});
  assert.ok(ctl.installed('burette'));
  ctl.sync(free);
  assert.deepEqual(parts.burette.position.toArray(),[saved.x,1.059,saved.z]);
  tap(f,part,13);tap(f,part,17);
  assert.equal(ctl.holding(),'burette');
  assert.ok(!ctl.settled('burette'));
  ctl.place(null,{slot:1,distance:7});
  ctl.place({point:{x:-.72,y:1.059,z:1.22},distance:4});
  assert.equal(ctl.holding(),'burette');
  ctl.place({point:{x:-.82,y:1.02,z:7.1},distance:4});
  assert.ok(!ctl.holding()&&ctl.settled('burette'));
  assert.deepEqual(parts.burette.position.toArray(),[-.82,1.02,7.1]);
  assert.equal(parts.burette.rotation.y,Math.PI);
  assert.equal(state.taps,0);
  assert.deepEqual(state.stored.burette,{x:-.82,z:7.1});
});

test('compact foot clears nearby glass but keeps every receiver inside its padded footprint',async()=>{
  const {fitsGlass,readLayout}=await placement;
  const {standWidth:w,standDepth:d}=await import('../dist/burette.js');
  const G=require('../dist/glassware.js');
  assert.ok(w<.56&&d<.50);
  for(const id of Object.keys(G.specs)){
    assert.ok(G.footprint(id)<=Math.min(w/2,d/2));
  }
  const layout=readLayout({},true,true);
  const {x,z}=layout.burette;
  const spot={x:x+w/2+.1+.018,z,y:1.059};
  assert.ok(fitsGlass(spot,.1,layout));
  assert.ok(!fitsGlass({...spot,x:spot.x-.025},.1,layout));
});

test('stow a charged burette only without a receiver, close it once and retain the charge on retrieval',async t=>{
  const G=require('../dist/glassware.js'),s=G.create(),b=s.burette;
  const {readLayout,shelfFits}=await placement;
  const f=await fixture(t,undefined,true,undefined,true);
  const {ctl,storage,parts,state,free,reduced}=f;
  storage.stowBurette=()=>G.stowBurette(s);
  ctl.sync(free);
  const shelf={slot:7,distance:3},table={point:{x:2.94,z:1.12,y:1.059},distance:4};
  tap(f,'timer',1);tap(f,'timer',2);ctl.place(null,{slot:0,distance:3});
  assert.equal(G.stockPour(s,G.stocks[1],'burette',4500),35);
  assert.ok(G.move(s,'beaker','hand')&&G.move(s,'beaker','buret'));
  b.open=true;
  tap(f,'glass:burette',3);tap(f,'glass:burette',4);
  ctl.place(null,shelf);
  assert.match(storage.message.textContent,/receiver/);
  assert.ok(b.open&&ctl.holding()==='burette');
  assert.equal(G.at(s,'buret'),'beaker');
  ctl.place(table);
  assert.ok(G.move(s,'beaker','hand')&&G.move(s,'beaker','cabinet'));
  reduced.matches=false;
  tap(f,'glass:burette',5);tap(f,'glass:burette',6);
  ctl.place(null,{slot:0,distance:3});
  assert.ok(b.open&&ctl.holding()==='burette');
  const writes=state.writes;state.sounds.length=0;
  ctl.place(null,shelf);
  assert.ok(!b.open);
  assert.equal(G.volume(b),35000);
  const start=performance.now();
  ctl.update(start+400);assert.deepEqual(state.swings.at(-1),[7,1]);
  ctl.update(start+930);assert.deepEqual(state.swings.at(-1),[7,0]);
  assert.deepEqual(state.sounds,['kit-shelf']);
  assert.equal(state.writes,writes+1);
  assert.equal(ctl.inSlot(7),'burette');
  assert.ok(parts.burette.scale.y<.24);
  for(const part of ['glass:burette','glass:valve','glass:buret'])assert.ok(!ctl.available(part));
  const stored=readLayout({localStorage:{getItem:()=>JSON.stringify(state.stored)}},true,true);
  assert.deepEqual(stored.burette,{slot:7});
  assert.ok(ctl.moved('burette'));
  assert.ok(!shelfFits(7,stored,'probe'));
  assert.ok(!('burette' in readLayout({localStorage:{getItem:()=>JSON.stringify(stored)}},true)));
  ctl.sync(f.guided);ctl.sync(free);
  assert.equal(ctl.inSlot(7),'burette');
  tap(f,'burette',7);ctl.update(performance.now()+610);
  assert.equal(ctl.holding(),'burette');
  assert.deepEqual(state.sounds,['kit-shelf','kit-move']);
  ctl.place(table);
  assert.ok(ctl.settled('burette')&&!ctl.inSlot(7));
  assert.deepEqual(parts.burette.scale.toArray(),[1,1,1]);
  assert.ok(G.move(s,'beaker','hand')&&G.move(s,'beaker','buret'));
  assert.equal(G.dispense(s,1000),0);
  b.open=true;assert.equal(G.dispense(s,1.25),2500);
  assert.equal(G.volume(b),32500);
  assert.equal(G.strength(s.vessels.beaker.solution),'50% v/v ethanol');
});


test('the centre shelf opens both leaves for the VIS and the old racks cannot receive hits',async t=>{
  const {shelfAt,buildAisleFurniture,bayCentre}=require('../dist/aisle-furniture.js');
  const T=require('../dist/vendor/three.module.min.js'),V=(...p)=>new T.Vector3(...p),node=()=>new T.Group();
  const {cases,doors,swing}=buildAisleFurniture({world:node(),std:()=>{},flat:()=>{},tex:()=>null,
    label:node,tube(){},ring(){},rod(){},plane:node,box:node});
  cases.updateMatrixWorld();
  const f=await fixture(t,undefined,true,undefined,false,true),{ctl,parts,state,free,reduced}=f;
  reduced.matches=false;ctl.sync(free);
  const vis=parts.vis,seat=vis.position.clone(),eye=V(-3.98,1.805,2.47);
  assert.equal(ctl.inSlot('vis'),'vis');
  const ray=new T.Ray(eye).lookAt(seat.clone().add(V(0,.13,0)));
  assert.equal(shelfAt(ray,cases)?.slot,'vis');
  assert.equal(shelfAt(new T.Ray(V(-5.4,1.8,6.5),V(0,0,1)),cases),null);
  assert.equal(shelfAt(new T.Ray(V(.25,1.8,1),V(0,0,-1)),cases),null);
  swing('vis',1);
  assert.ok(doors.children.every(d=>Math.abs(d.rotation.y)>1.5));
  swing('vis',0);
  assert.equal(bayCentre('vis').y,1.222);
  tap(f,'vis',1);ctl.update(performance.now()+620);assert.equal(ctl.holding(),'vis');
  ctl.place({point:{x:3,y:1.059,z:.7},distance:3});
  assert.ok(ctl.ready('vis'));assert.equal(vis.scale.x,1);
  assert.deepEqual(state.stored.vis,{x:3,z:.7});
  tap(f,'vis',2);tap(f,'vis',3);
  ctl.place(null,{slot:1,distance:2});assert.equal(ctl.holding(),'vis');
  ctl.place(null,{slot:'vis',distance:2});ctl.update(performance.now()+950);
  assert.ok(seat.distanceTo(vis.position)<1e-7);
  assert.deepEqual(state.stored.vis,{slot:'vis'});
  assert.ok(state.swings.some(([slot])=>slot==='vis'));
});

test('both pipette hit targets travel and stow as one stand',async t=>{
  const f=await fixture(t,undefined,true),{homes}=await placement;
  const {ctl}=f;ctl.sync(f.free);
  tap(f,'pipette:2',1,{pointerType:'touch'});tap(f,'pipette:2',2,{pointerType:'touch'});
  assert.equal(ctl.holding(),'pipette');
  ctl.place(null,{slot:3,distance:2});
  assert.equal(ctl.inSlot(3),'pipette');
  assert.ok(!ctl.available('pipette')&&!ctl.available('pipette:2'));
  tap(f,'pipette',3);
  ctl.place({point:{...homes.pipette,y:1.059},distance:3});
  assert.ok(ctl.ready('pipette')&&ctl.available('pipette:2'));
});

test('UV migration preserves existing items, shelf occupancy and both worktop orientations',async()=>{
  const {uvHome,assembly,fits,fitsGlass,readLayout}=await placement;
  const read=(data,glass=[])=>readLayout({localStorage:{getItem:()=>JSON.stringify(data)}},true,true,glass);
  const normal=read({});
  assert.deepEqual(normal.uv,uvHome);
  assert.equal(assembly('glass:uv'),'uv');
  assert.ok(!fitsGlass({...uvHome,y:1.059},.11,normal));
  assert.ok(fitsGlass({x:uvHome.x+.43,y:1.059,z:uvHome.z},.07,normal));
  const oldStand={x:.68,z:-.89};
  assert.deepEqual(read({uv:oldStand}).uv,oldStand);
  const glass=[{...uvHome,r:.11}];
  const legacy=read({timer:{slot:6},burette:{slot:2}},glass);
  assert.notDeepEqual(legacy.uv,uvHome);
  assert.ok(fits('uv',legacy.uv,legacy,glass));
  assert.deepEqual(read(legacy,glass),legacy);
  for(const slot of [6,2,'vis']){
    const updated=read({...legacy,uv:{slot}},glass);
    assert.deepEqual(updated,legacy);
  }
  for(const uv of [{slot:7},{x:-2.9,z:7.05},{x:-5.43,z:6.23}]){
    const moved={...legacy,uv};
    assert.deepEqual(read(moved),moved);
  }
});

test('UV wand replaces saved stand power, pairs by instrument and keeps one location through storage and Guided',async t=>{
  const f=await fixture(t,undefined,true,undefined,true,true,true);
  const {ctl,state,parts,free,guided}=f,practical={glass:{uv:1}};
  const view={...free,practical};
  ctl.sync(view);
  const part='glass:uv';
  tap(f,part,4);tap(f,part,9);
  assert.equal(ctl.holding(),'uv');
  assert.equal(practical.glass.uv,undefined);
  assert.equal(ctl.available(part),false);
  ctl.place(null,{slot:'vis',distance:2});
  assert.equal(ctl.holding(),'uv');
  ctl.place(null,{slot:6,distance:2});
  assert.equal(ctl.inSlot(6),'uv');
  assert.deepEqual(state.stored.uv,{slot:6});
  assert.ok(parts.uv.scale.x>0&&parts.uv.scale.x<1);
  ctl.sync(guided);ctl.sync(view);
  tap(f,'uv',11);
  assert.equal(ctl.holding(),'uv');
  assert.equal(ctl.inSlot(6),undefined);
  const place=(x,z)=>ctl.place({distance:2,point:{x,y:1.02,z}});
  place(-1.735,7.025);
  assert.equal(ctl.holding(),'uv');
  place(-2.9,7.05);
  assert.equal(ctl.holding(),undefined);
  assert.equal(parts.uv.position.y,1.02);
  assert.equal(parts.uv.scale.x,1);
  assert.equal(parts.uv.rotation.y,Math.PI);
  assert.deepEqual(practical.layout.uv,{x:-2.9,z:7.05});
  assert.equal(state.taps,0);
  tap(f,part,17);
  await new Promise(resolve=>setTimeout(resolve,410));
  assert.equal(state.taps,0);
  assert.equal(ctl.holding(),'uv');
});

test('dragging the UV wand clears legacy power, rejects blocked drops and cancels without operating the switch',async t=>{
  const f=await fixture(t,()=>[{x:-1.54,z:1.29,r:.13,height:.42}],true,undefined,false,false,true);
  const {ctl,free,pointer,state}=f,practical={glass:{uv:2}};
  ctl.sync({...free,practical});
  const part='glass:uv';
  function drag(x,z,end='pointerup'){
    const p=practical.layout.uv;
    pointer('pointerdown',p.x,p.z,{part});
    pointer('pointermove',x,z,{part});
    pointer(end,x,z,{part});
  }
  drag(-1.54,1.29);
  drag(.55,1.25,'pointercancel');
  assert.equal(state.writes,0);
  drag(.55,1.25);
  assert.equal(state.writes,1);
  assert.ok(Math.abs(state.stored.uv.z-1.25)<1e-6);
  assert.equal(practical.glass.uv,undefined);
  assert.equal(state.taps,0);
});

test('hood | raised parking strip and sash tracks bound the working face, independent of the island',async()=>{
  const {worktopAt,fitsGlass,fits,homes,readLayout}=await placement;
  const G=require('../dist/glassware.js');
  const {hoodX:x,hoodZ:z,hoodCase:h}=require('../dist/room-layout.js');
  const spot=(dx,dz)=>({x:x+dx,y:1+h.deck,z:z+dz});
  const bench=spot(0,.29);
  const top=worktopAt(bench);
  assert.ok(top&&top.area[1]-top.area[0]>=2&&top.area[3]-top.area[2]>.77);
  let last=-Infinity;
  const g=G.create();
  for(const [id] of G.Ch.pieces){
    const s=G.specs[id],r=G.footprint(id);
    assert.ok(s.x-r>last&&s.x+r<h.clear/2&&s.z-r>h.back&&s.z+r<h.rail,id);
    last=s.x+r;
    assert.ok(!worktopAt({...spot(s.x,s.z),y:s.y}));
    const p=spot(s.x,.33);
    assert.ok(fitsGlass(p,r)&&G.clearSpot(g,id,p),id);
    assert.ok(G.move(g,id,'hand')&&G.place(g,id,p));
    assert.equal(worktopAt(g.vessels[id].point),top);
  }
  assert.equal(G.onTable(g).length,7);
  for(const p of [spot(-1.05,.32),spot(1.05,.32),spot(0,.70),spot(0,0),spot(0,-.27),spot(0,-.59),spot(0,.87)])
    assert.equal(fitsGlass(p,.1),false,JSON.stringify(p));
  assert.equal(worktopAt({...bench,y:1.059}),undefined);
  for(const id of ['timer','magnet','vis','uv','waste']){
    assert.ok(fits(id,bench),id);
    assert.ok(!fits(id,bench,homes,G.onTable(g)),id);
    const saved={...homes,[id]:{x:bench.x,z:bench.z}};
    const restored=readLayout({localStorage:{getItem:()=>JSON.stringify(saved)}},true);
    assert.deepEqual(restored[id],saved[id]);
    assert.ok(!fitsGlass(bench,.08,restored));
  }
  for(const id of ['probe','burette','rack','pipette'])assert.ok(!fits(id,bench),id);
});

test('instrument-room bays carry, save, and return the same bench objects, including the VIS',async t=>{
  const f=await fixture(t,undefined,true,undefined,true,true,true,true);
  const {ctl,parts,storage,state,camera}=f,{readLayout,homes}=await placement;
  const slot='instrument:6';
  ctl.sync(f.free);
  tap(f,'timer',10);tap(f,'timer',11);
  assert.equal(ctl.holding(),'timer');
  f.reduced.matches=false;
  camera.position.set(12,1.805,1.3);camera.lookAt(13.84,1.13,.72);camera.updateMatrixWorld();
  ctl.place(null,{slot,distance:1.9});
  assert.equal(ctl.inSlot(slot),'timer');
  ctl.update(performance.now()+430);
  assert.ok(state.swings.some(([id,u])=>id===slot&&u>.5));
  ctl.update(performance.now()+1000);
  assert.deepEqual(state.swings.at(-1),[slot,0]);
  assert.ok(parts.timer.quaternion.angleTo(storage.remote.cases.quaternion)<1e-6);
  assert.ok(parts.timer.position.x>13.6&&parts.timer.position.x<14.09);
  f.reduced.matches=true;
  tap(f,'vis',12);
  assert.equal(ctl.holding(),'vis');
  ctl.place(null,{slot,distance:1.9});assert.equal(ctl.holding(),'vis');
  assert.equal(storage.message.textContent,'Shelf occupied');
  const other='instrument:4';
  ctl.place(null,{slot:other,distance:1.9});assert.equal(ctl.inSlot(other),'vis');
  const saved=readLayout({localStorage:{getItem:()=>JSON.stringify(state.stored)}},true,true,[]);
  assert.deepEqual(saved.timer,{slot});assert.deepEqual(saved.vis,{slot:other});
  ctl.sync(f.guided);ctl.sync(f.free);assert.equal(ctl.inSlot(other),'vis');
  tap(f,'timer',13);
  assert.equal(ctl.holding(),'timer');
  ctl.place({point:{...homes.timer,y:1.059},distance:2});
  assert.equal(ctl.ready('timer'),true);
  assert.deepEqual(state.stored.timer,homes.timer);
  assert.equal(ctl.inSlot(slot),undefined);
  assert.equal(ctl.inSlot(other),'vis');
});
