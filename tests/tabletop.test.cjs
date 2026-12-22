const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const placement=import('../dist/bench-placement.js');
const point=(x,z,y=1.059)=>({x,y,z});

test('all cabinet vessels retain identity, water and the exact chosen position between pickups',()=>{
  for(const id of Object.keys(G.specs)){
    const s=G.create(),v=s.vessels[id],first=point(-.7316,1.1761),second=point(.04568,1.20103);
    assert.ok(!G.place(s,id,first));
    assert.ok(G.move(s,id,'hand')&&G.move(s,id,'sink'));
    s.running=true;G.advance(s,1);
    assert.ok(G.move(s,id,'hand'));
    assert.ok(!G.place(s,id,point(Infinity,0)));
    assert.ok(G.place(s,id,first));
    G.advance(s,1);
    assert.equal(G.held(s),null);
    assert.equal(G.reading(s),0);
    assert.deepEqual(v,{slot:'table',point:first,ml:Math.min(18,G.specs[id].capacity)});
    assert.ok(G.move(s,id,'hand'));
    assert.equal(v.point,undefined);
    assert.ok(G.place(s,id,second));
    assert.equal(s.vessels[id],v);
    assert.deepEqual(v.point,second);
    assert.equal(G.onTable(s).length,1);
  }
});

test('overlap leaves the source in hand and a table receiver fills only to its capacity',()=>{
  const s=G.create(),p=point(.35,1.27);
  G.move(s,'cylinder','hand');
  G.place(s,'cylinder',p);
  G.move(s,'flask','hand');
  s.vessels.flask.ml=80;
  assert.ok(!G.place(s,'flask',point(.61,1.27))); // includes the cylinder foot
  assert.equal(G.held(s),'flask');
  assert.equal(G.pour(s,'cylinder'),50);
  assert.equal(s.vessels.flask.ml,30);
  assert.deepEqual(s.vessels.cylinder,{slot:'table',point:p,ml:50});
  assert.ok(G.place(s,'flask',point(-.65,1.31)));
  assert.ok(G.move(s,'cylinder','hand'));
  assert.equal(G.pour(s,'flask'),50);
  assert.ok(G.move(s,'cylinder','cabinet'));
  assert.equal(s.vessels.flask.ml,80);
});
test('worktop pads clear edges, cutout, fixtures, paper, sink and live Lab layout',async()=>{
  const {fitsGlass,fits,homes}=await placement;
  const r=G.footprint('beaker'),p=point(-.74,1.17);
  for(const pos of [p,point(.10,1.21),point(-2.14,.78),point(-5.35,-2.13,.978),point(-2.65,7.58,1.02),point(1.73,7.49,1.021)])
    assert.ok(fitsGlass(pos,r),JSON.stringify(pos));
  assert.ok(fitsGlass(point(-1.05,7.34,1.02),G.footprint('cylinder6')));
  for(const pos of [point(.10,1.51),point(1.11,-.6),point(2,-.65),point(-3.66,-.41),
    point(.1,1.21,.1),point(-2,-.69),point(-5.35,-.51,.978),point(4.5,-2.234,.978),point(-4.55,3,.978),point(-4.25,7.55,1.02),
    point(.90,7.62,1.021),point(1.67,7.88,1.021),point(-1.15,7.75,1.02),
    ...Object.values(homes).map(({x,z})=>point(x,z))])assert.ok(!fitsGlass(pos,r),JSON.stringify(pos));
  assert.ok(!fitsGlass(p,r,{...homes,timer:p}));
  assert.ok(fitsGlass({...homes.timer,y:1.059},r,{...homes,timer:p}));
  assert.ok(!fits('timer',p,homes,[{...p,r}]));
  assert.ok(fits('timer',p,homes,[{...point(1.3,1.2),r}]));
});
for(const pointerType of ['touch','mouse'])test(pointerType+' pickup requires two close, uninterrupted taps on the same piece',()=>{
  const pair=G.pickupPair();
  const tap=(timeStamp,id='flask',clientX=140)=>pair.tap(id,{clientX,clientY:120,timeStamp,pointerType});
  assert.ok(!tap(0)); // single
  assert.ok(!tap(600)); // too slow
  assert.ok(!tap(710,'beaker'));
  assert.ok(!tap(820));
  assert.ok(tap(1000,'flask',144));
  assert.ok(!tap(1150));
  assert.ok(!tap(1250,'flask',176)); // too far
  pair.cancel(); // drag, cancel, keyboard movement, mode or overlay change
  assert.ok(!tap(1340,'flask',176));
  assert.ok(tap(1500,'flask',175));
});

test('first visible contact respects occlusion and ignores hidden meshes and action boxes',async()=>{
  const {firstContact,fitsGlass,clearLeads}=await placement;
  const T=await import('../dist/vendor/three.module.min.js');
  const scene=new T.Scene(),ray=new T.Raycaster(new T.Vector3(.15,2,1.2),new T.Vector3(0,-1,0));
  function add(y,parent=scene){
    const mesh=new T.Mesh(new T.BoxGeometry(.4,.1,.4),new T.MeshBasicMaterial());
    mesh.position.set(.15,y,1.2);parent.add(mesh);
    return mesh;
  }
  const slab=add(1.009);
  slab.material=Array.from({length:6},()=>new T.MeshBasicMaterial());
  add(1.8).material.visible=false;
  const glass=new T.Group();glass.userData.vessel='beaker';scene.add(glass);
  add(1.32,glass);
  const obstacle=add(1.6);
  scene.updateMatrixWorld();
  let hit=firstContact(ray,scene);
  assert.equal(hit.id,undefined);
  assert.ok(!fitsGlass(hit.point,.16));
  obstacle.visible=false;
  assert.equal(firstContact(ray,scene).id,'beaker');
  glass.visible=false;
  hit=firstContact(ray,scene);
  assert.ok(fitsGlass(hit.point,.16));
  assert.equal(hit.point.x,.15);
  assert.equal(hit.point.z,1.2);
  const cable=new T.BufferGeometry().setFromPoints([new T.Vector3(.21,1.08,1.23)]);
  assert.ok(!clearLeads(hit.point,.16,{children:[{geometry:cable}]}));
});

test('front leaf on the weighing bench holds every vessel, with edge, rod and neighbour clearance',async()=>{
  const {fitsGlass}=await placement;
  const p={x:-.76,y:1.02,z:7.035};
  for(const id of Object.keys(G.specs)){
    assert.ok(fitsGlass(p,G.footprint(id)),id);
    assert.ok(!fitsGlass({...p,z:6.815},G.footprint(id)));
    assert.ok(!fitsGlass({...p,x:-1.914,z:7.86},G.footprint(id)));
  }
  const s=G.create();G.move(s,'beaker','hand');G.place(s,'beaker',p);
  assert.ok(!G.clearSpot(s,'flask',{...p,x:-.92}));
  assert.ok(G.clearSpot(s,'flask',{...p,x:-1.25}));
});

test('a saved desk moves exactly once without disturbing a sample, cleanup or adjacent stocks',()=>{
  const {moveDeskItems}=require('../dist/room-layout.js'),B=require('../dist/vis-bench.js');
  const s=B.create(),g=s.glass,v=g.vessels.flask;
  assert.ok(G.move(g,'flask','hand')&&G.place(g,'flask',point(4.5,-2.234,.978000001)));
  v.ml=22;
  s.reagents={table:[{...point(1.50,-2.234,.97799999),name:'Water',angle:0},point(.3,1)]};
  B.begin(s);
  moveDeskItems(s);
  assert.deepEqual(B.observe(s),[]);
  assert.equal(v.ml,22);
  assert.ok(Math.abs(v.point.x+5.35)<1e-7&&Math.abs(v.point.z+2.13)<1e-7);
  assert.ok(Math.abs(s.reagents.table[0].z-.87)<1e-7);
  assert.equal(s.reagents.table[0].angle,Math.PI/2);
  const {fitsGlass}=require('../dist/bench-placement.js');
  assert.ok(fitsGlass(v.point,.1)&&fitsGlass(s.reagents.table[0],.10));
  const wide={glass:{vessels:{flask:{slot:'table',point:point(-6.65,-1.26,.978)}}}};
  moveDeskItems(wide);
  assert.ok(Math.abs(wide.glass.vessels.flask.point.x-v.point.x)<1e-8);
  assert.ok(Math.abs(wide.glass.vessels.flask.point.z-v.point.z)<1e-8);
  const old={glass:{vessels:{flask:{slot:'table',point:point(-4.55,3,.978000001)}}}};
  moveDeskItems(old);
  assert.ok(Math.abs(old.glass.vessels.flask.point.z-v.point.z)<1e-8);
  assert.ok(Math.abs(old.glass.vessels.flask.point.x-v.point.x)<1e-8);
  assert.deepEqual(s.reagents.table[1],point(.3,1));
  const snapshot=JSON.stringify(s);
  moveDeskItems(s);
  assert.equal(JSON.stringify(s),snapshot);
});

test('drying targets face the aisle and accept hits at the actual vial seats only',()=>{
  const T=require('../dist/vendor/three.module.min.js');
  const {createDryingStation}=require('../dist/drying-station.js');
  const Fe=require('../dist/iron-lab.js'),values=[];
  const V=(...p)=>new T.Vector3(...p),noop=()=>({});
  const station=createDryingStation({world:new T.Group(),V,box:noop,plane:noop,ring:noop,tube:noop,flat:noop,
    tex:()=>({image:{getContext:()=>({fillRect(){},fillText(text){values.push(text);}})}})},Fe);
  const glass=G.create(),vial=glass.vessels.dryVial;
  vial.slot='oven';vial.drySeconds=0;
  station.draw(glass);
  assert.ok(values.includes('0:00')&&values.includes('Drying'));
  vial.drySeconds=7.5;
  station.draw(glass);
  assert.ok(values.includes('30:00'));
  vial.drySeconds=15;
  station.draw(glass);
  assert.ok(values.includes('60:00')&&values.includes('Dry'));
  vial.slot='cooler';
  station.draw(glass);
  assert.ok(values.includes('Cooling'));
  const jar=station.seat('cooler'),camera=new T.PerspectiveCamera(60,1,.01,40);
  function view(z,target){
    camera.position.set(jar.x,1.82,z);
    camera.lookAt(target);camera.updateMatrixWorld();
    return station.focused(camera);
  }
  for(const aspect of [390/510,390/810,1170/655]){
    camera.aspect=aspect;camera.updateProjectionMatrix();
    assert.equal(view(4.9,jar),false,'far even if centred');
    assert.equal(view(6.55,jar),true,'near and facing the jar');
    assert.equal(view(6.55,V(jar.x,1.6,2)),false,'looking away');
    assert.equal(view(6.55,V(jar.x+1.8,jar.y,jar.z)),false,'off to the side');
    assert.equal(view(6.55,jar),true,'returning to the same sample');
  }
  assert.equal(vial.slot,'cooler');
  vial.coolSeconds=5;
  station.draw(glass);
  assert.ok(values.includes('Cooled'));
  assert.ok(values.includes('5:00'));
  station.draw(G.create());
  for(const id of ['oven','cooler']){
    const seat=station.seat(id);
    assert.ok(seat.z>7.23&&seat.z<8.14&&seat.y>1.02&&seat.y+.16<1.9);
    const ray=new T.Ray(V(seat.x,1.805,5.5),V());
    ray.lookAt(seat);
    assert.equal(station.target(ray),id);
    assert.equal(station.target(ray,{distance:.8}),null);
    assert.equal(station.target(new T.Ray(V(1.16,1.51,0),V(0,0,-1))),null);
    station.draw(null);
    assert.equal(station.target(ray),null);
    station.draw(G.create());
  }
  assert.ok(station.seat('oven').x<station.seat('cooler').x);
});

test('drying leaf and west return form a continuous surface with a clear inside corner',async()=>{
  const {worktopAt,fitsGlass,fits,homes,readLayout}=await placement;
  const p=(x,z)=>point(x,z,1.02);
  const leaf=p(-4.26,6.99),arm=p(-5.39,6.16);
  const top=worktopAt(leaf);
  assert.ok(top);
  for(const q of [arm,p(-5.045,7.02),p(-3,7.23),p(-.84,7.01)]){
    assert.equal(worktopAt(q),top);
    assert.ok(fitsGlass(q,.11));
  }
  for(const id of Object.keys(G.specs)){
    const r=G.footprint(id);
    assert.ok(fitsGlass(leaf,r)&&fitsGlass(arm,r),id);
  }
  assert.equal(worktopAt(p(-4.5,6.2)),undefined);
  assert.ok(!fitsGlass(p(-1.995,7.03),.11)); // adjacent bench stirrer
  assert.ok(fitsGlass(p(-1.995,7.03),.11,{...homes,magnet:{slot:0}}));
  for(const q of [p(-4.28,7.62),p(-3.69,7.62),p(-5.1,6.81),p(-5.4,5.66),
      p(-5.73,6.45),p(-4,6.82),p(-2.7,8.23),p(-.76,8.25)])
    assert.ok(!fitsGlass(q,.13),JSON.stringify(q));
  const s=G.create();
  G.move(s,'beaker','hand');s.vessels.beaker.ml=27;
  assert.ok(G.place(s,'beaker',leaf));
  assert.ok(G.move(s,'beaker','hand')&&G.place(s,'beaker',arm));
  assert.equal(s.vessels.beaker.ml,27);
  assert.ok(!G.clearSpot(s,'flask',arm));
  const magnet={x:-5.41,z:6.22};
  assert.ok(fits('magnet',magnet,homes));
  assert.ok(!fits('magnet',magnet,homes,[{...arm,r:.13}]));
  assert.ok(!fits('magnet',{x:-5.09,z:6.83},homes));
  assert.ok(!fits('burette',{x:-4,z:7.74},homes));
  assert.deepEqual(readLayout({localStorage:{getItem:()=>JSON.stringify({...homes,magnet})}}).magnet,magnet);
});
