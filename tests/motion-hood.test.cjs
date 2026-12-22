'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const tools=import('../dist/tool-motion.js');
const water=import('../dist/liquid-motion.js');
const hood=import('../dist/hood-fittings.js');
const three=import('../dist/vendor/three.module.min.js');

test('a dose leaves the scoop before reaching paper, total stays constant across skipped frames',async()=>{
  const {powderFlight}=await tools;
  let prev=0;
  for(const t of [0,.21,.32,.46,.71,.9,1,1.42]){
    const {sent,landed,airborne}=powderFlight(t,.2,.8);
    assert.ok(landed>=prev&&sent>=landed&&sent<=1);
    assert.ok(Math.abs(1-sent+airborne+landed-1)<1e-9);
    if(t===.32)assert.ok(sent>0&&landed===0);
    prev=landed;
  }
  assert.equal(prev,1);
});

test('detached High crystal batch replays the same positions and amount on return',async()=>{
  const {shower}=await tools,T=await three;
  const {mesh,show}=shower(new T.Group(),0xffffff);
  const draw=t=>show(t,new T.Vector3(0,1,0),new T.Vector3(),.02,.002);
  draw(.5);
  const n=mesh.count,first=mesh.instanceMatrix.array.slice(0,n*16);
  for(let i=0;i<n;i++)assert.ok(first[i*16+13]>0&&first[i*16+13]<1);
  mesh.removeFromParent();assert.equal(mesh.parent,null);
  draw(.5);assert.ok(mesh.parent);assert.equal(mesh.count,n);assert.ok(n>0);
  assert.deepEqual(mesh.instanceMatrix.array.slice(0,n*16),first);
  draw(1);
  assert.equal(mesh.visible,false);
});

test('tare and weight on the LCD follow actual contact, including lift-off',async()=>{
  const read=(await tools).panReadout();
  const yes=()=>true,no=()=>false;
  assert.equal(read('paper',.4,0,no),0);
  assert.equal(read('paper',.4,0,yes),.4);
  assert.equal(read('paper',0,.4,yes),0);
  assert.equal(read('paper',.005,.4,yes),.005);
  assert.ok(Math.abs(read(null,-.4,.4,yes)-.005)<1e-8);
  assert.equal(read(null,-.4,.4,no),-.4);
});

test('revisiting visual frames cannot repeat a tared transfer or change unit precision',async()=>{
  const {powderFlight,panReadout}=await tools;
  const g=G.create(),display=panReadout(),dose=.0023;
  g.vessels.beaker.slot='plate';
  for(const key of ['pad','pan'])assert.ok(G.balance(g,key));
  G.tare(g);
  for(const key of ['stand','salt','pan'])assert.ok(G.balance(g,key,false,dose));
  const saved=JSON.stringify(g);
  for(const t of [0,.54,.3,.54,1,1]){
    const flight=powderFlight(t,.32,.72);
    const net=display('paper',G.reading(g)-dose*(1-flight.landed),g.offset,()=>true);
    if(t===1)assert.equal(G.displayMass(net,'mg'),'2.3 mg');
    if(t<.32)assert.equal(net,0);
  }
  assert.equal(JSON.stringify(g),saved);
  for(const key of ['stand','pan'])assert.ok(G.balance(g,key));
  assert.equal(G.tipPaper(g,'beaker'),dose);
  assert.equal(G.tipPaper(g,'beaker'),0);
  assert.equal(g.vessels.beaker.solid,dose);
});

test('contact sounds fire once and retire when re-gripped, repositioned, reset or changing bench',async()=>{
  const heard=[],cue=(await tools).contactCues(x=>heard.push(x));
  const g=G.create(),cup=g.vessels.beaker;
  cup.slot='table';cup.point={x:1,z:2};
  cue.arm(g,'beaker');cue.update(g,()=>false);assert.deepEqual(heard,[]);
  const land=()=>cue.update(g,()=>true);
  land();land();
  cue.arm(g,'beaker');cup.point={x:3,z:2};land();
  cue.arm(g,'beaker');cup.slot='hand';land();
  cup.slot='table';cue.arm(g,'beaker');cue.clear();land();
  cue.arm(g,'paper');cue.update(G.create(),()=>true);land();
  cue.arm(g,'paper');land();land();
  assert.deepEqual(heard,['glass-rest','paper-rest']);
});

test('pipette pressure releases and the drop reaches the cup after leaving the tip',async()=>{
  const {pipetteStroke}=await tools;
  for(const draw of [true,false]){
    const start=pipetteStroke(0,draw),end=pipetteStroke(1,draw);
    assert.equal(start.stroke,0);
    assert.equal(end.stroke,1);assert.equal(end.received,1);assert.equal(end.press,0);
    assert.ok(pipetteStroke(draw?.46:.6,draw).press>.9);
  }
  const drop=pipetteStroke(.557,false);
  assert.ok(drop.stroke>drop.received&&drop.fall>0&&drop.fall<1);
});

test('free surface oscillates, damps and resets on camera jumps or time gaps',async()=>{
  const wave=(await water).sway();
  const tick=(x,t,reset)=>wave({x,z:-x},t,reset);
  assert.equal(tick(0,0).active,false);
  const result=Array.from({length:140},(_,i)=>tick(.04,(i+1)*16));
  assert.ok(result[0].sx>0&&result[0].sz<0);
  assert.ok(result.some(s=>s.sx<0));
  assert.equal(result.at(-1).active,false);
  assert.equal(tick(2,2256).active,false);
  tick(2.02,2272);
  assert.equal(tick(2.03,2288,true).active,false);
  assert.equal(tick(2.06,3200).active,false);
});

test('High liquid surfaces stay bounded and level in a tilted or inverted vessel without changing its charge',async()=>{
  const {freeSurface,spillAngle}=await water,T=await three;
  const g=G.create();g.vessels.beaker.ml=125;
  const original=JSON.stringify(g),group=new T.Group();
  const sides=28;
  const {mesh,show}=freeSurface(new T.MeshBasicMaterial(),G);
  const geo=mesh.geometry,p=geo.attributes.position;
  for(const s of [G.specs.beaker,G.specs.cylinder,G.specs.flask,G.specs.iron50]){
    assert.ok(spillAngle(s,s.capacity*.1,G)>spillAngle(s,s.capacity*.9,G));
    for(const f of [.01,.5,.96])for(const a of [-1.73,-.45,0,.45,1.55,2.2,Math.PI]){
      group.rotation.z=a;show(group,s,s.capacity*f);
      assert.ok(geo.drawRange.count>0&&geo.drawRange.count<=geo.index.count);
      const n=geo.drawRange.count/(6*(sides+1))+1,heights=[];
      for(let row=0;row<n;row++){
        const j=row*(sides+3);
        assert.ok(Number.isFinite(p.getY(j))&&p.getY(j)>=0&&p.getY(j)<=s.height+1e-6);
        if(Math.abs(p.getZ(j)-p.getZ(j+sides))>.0001){
          heights.push(p.getX(j)*Math.sin(a)+p.getY(j)*Math.cos(a));
        }
      }
      if(a===1.55)assert.ok(heights.length>=2);
      if(heights.length)assert.ok(Math.max(...heights)-Math.min(...heights)<1e-5);
    }
  }
  show(group,G.specs.beaker,0);
  assert.equal(mesh.visible,false);
  assert.equal(JSON.stringify(g),original);
});

test('sash follows its projected rail, clamps at both stops and recovers persisted values',async()=>{
  const {readFittings,travelAt}=await hood;
  const line={a:{x:10,y:300,depth:1},b:{x:10,y:0,depth:2}};
  assert.equal(travelAt(line,10,320),0);
  assert.equal(travelAt(line,10,-30),1);
  assert.ok(Math.abs(travelAt(line,75,100)-.5)<1e-7);
  assert.deepEqual(readFittings('{'),{opening:1,lit:true});
  assert.deepEqual(readFittings('{"opening":0.41,"lit":false}'),{opening:.41,lit:false});
  assert.deepEqual(readFittings('{"opening":-1}'),{opening:0,lit:true});
});
