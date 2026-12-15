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
    [-.77,.87],[.55,1.12],[2.95,.6],[-3.7,-.65],[3.4,1.24],[.1,1.48],[0,-.92],[.88,-.74]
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

async function fixture(t,occupied){
  const {mountBench,homes:{timer:timerHome}}=await placement;
  const T=await import('../dist/vendor/three.module.min.js');
  const timer=new T.Group(),camera=new T.PerspectiveCamera(55,390/844,.07,75);
  const parts={timer},restore=new EventTarget(),scene=new T.Scene();
  scene.add(timer);
  for(const [key,p] of Object.entries((await placement).homes)){
    if(key==='timer')continue;
    const group=new T.Group();
    group.position.set(p.x,1.063,p.z);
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
  const state={reads:0,writes:0,taps:0,enabled:true,stored:null};
  const localStorage={getItem(){state.reads++;return state.stored;},
    setItem(k,v){state.stored=JSON.parse(v);state.writes++;},removeItem(){}};
  global.window=Object.assign(node(),{localStorage});
  global.document=node();
  t.after(()=>{delete global.document;delete global.window;});
  const ctl=mountBench({stage,parts,restore,camera,occupied,frames(){},renderer:{domElement:canvas,shadowMap:{}},
    reduced:{matches:true},canGrab:()=>state.enabled,pick:e=>e.empty?null:(e.part??'timer'),open:part=>{state.taps++;state.part=part;}});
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
  return {ctl,parts,restore,state,canvas,marker,station,hint,timer,send,pointer,at,landed,free,guided,camera};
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
