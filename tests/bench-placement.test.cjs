const {test}=require('node:test');
const assert=require('node:assert/strict');
const placement=import('../dist/bench-placement.js');

test('timer footprint fits the original position and custom open space',async()=>{
  const {homes:{timer:timerHome},fits}=await placement;
  for(const p of [timerHome,{x:-.74,z:1.17},{x:.017,z:1.243},{x:2.35,z:1.25},{x:-.49,z:-.5}])
    assert.ok(fits('timer',p),JSON.stringify(p));
});
test('the whole padded timer must clear equipment, all edges and the hood cutout',async()=>{
  const {fits}=await placement;
  for(const [x,z] of [
    [-2.99,.88],[-2.37,0],[-2.06,-.59],[-1.36,.145],[-.77,.31],[.55,.63],[1.84,.22],
    [-.77,.87],[.55,1.12],[2.90,.6],[-3.7,-.65],[3.4,1.24],[.1,1.48],[0,-.92],[.88,-.74]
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

async function fixture(t,occupied,withStorage=false,locked){
  const {mountBench,homes:{timer:timerHome}}=await placement;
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
  const baseY=1.071;
  timer.position.set(timerHome.x,baseY,timerHome.z);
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
    storage.cases.position.set(-4.956,0,4.62);storage.cases.rotation.y=Math.PI/2;
    parts.probe.scale.set(.85,.92,.69);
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
    assert.equal(parts[id].rotation.y,Math.PI/2);
    const ratio=parts[id].scale.clone().divide(scales[id]);
    assert.ok(ratio.x>0&&ratio.x<1&&Math.abs(ratio.x-ratio.y)<1e-8&&Math.abs(ratio.z-ratio.x)<1e-8);
    const {bayCentre}=await import('../dist/aisle-furniture.js');
    const {x,y}=bayCentre(slot);
    const origin=storage.cases.worldToLocal(parts[id].position.clone());
    const [left,right,back,front,height]={
      rack:[-.38,.38,-.21,.30,.50],stock:[-.62,.78,-.34,.34,.54],
      pipette:[-.20,.2,-.165,.165,.78],waste:[-.28,.28,-.28,.28,.49],
      probe:[-.66,.67,-.39,.47,.58],timer:[-.42,.42,-.30,.30,.43],vials:[-.38,.38,-.19,.26,.36],magnet:[-.23,.23,-.24,.24,.15]
    }[id];
    assert.ok(origin.x+left*ratio.x>x-.255&&origin.x+right*ratio.x<x+.255);
    assert.ok(origin.z+back*ratio.x>.076&&origin.z+front*ratio.x<.504);
    assert.ok(origin.y>=y&&origin.y+height*ratio.x<y+.425);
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
test('the west wall bay plane and cables follow real transforms',async()=>{
  const {bayCentre,shelfAt}=await import('../dist/aisle-furniture.js');
  const {connectReader}=await import('../dist/bench-anchors.js');
  const T=await import('../dist/vendor/three.module.min.js');
  const group=new T.Group();
  group.rotation.y=Math.PI/2;group.position.set(-4.956,0,4.62);group.updateMatrixWorld();
  for(const slot of [0,1,2,3,5,6,7,8]){
    const {x,y}=bayCentre(slot);
    const origin=group.localToWorld(new T.Vector3(x,y+.35,4));
    assert.equal(shelfAt(new T.Ray(origin,new T.Vector3(-1,0,0)),group).slot,slot);
    assert.equal(shelfAt(new T.Ray(origin,new T.Vector3(1,0,0)),group),null);
  }
  assert.equal(shelfAt(new T.Ray(new T.Vector3(0,2.2,4.62),new T.Vector3(-1,0,0)),group),null);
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
  assert.equal(group.position.z,before.z);assert.ok(group.scale.equals(size));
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
    label(){},tube(){},ring(){},rod(){},plane:(w,h,m,...p)=>mount(...p),box:(w,h,d,m,...p)=>mount(...p)});
  for(const slot of shelfSlots){
    const {x}=bayCentre(slot),i=shelfSlots.indexOf(slot)%4,door=doors.children[i];
    const hinge=door.position.clone(),handle=door.children.at(-1);
    assert.ok(Math.abs(hinge.x-x-(i%2?1:-1)*.298)<1e-7);
    assert.equal(door.children.length,6);
    swing(slot,1);door.updateMatrix();
    assert.equal(doors.children.filter(d=>d.rotation.y!==0).length,1);
    assert.ok(handle.position.clone().applyMatrix4(door.matrix).z>1);
    assert.ok(door.position.equals(hinge));
    swing(slot,0);assert.equal(Math.abs(door.rotation.y),0);
  }
});
