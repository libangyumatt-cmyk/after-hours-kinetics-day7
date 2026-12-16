const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const placement=import('../dist/bench-placement.js');
const point=(x,z,y=1.059)=>({x,y,z});

test('all 15 vessels retain identity, water and the exact chosen position between pickups',()=>{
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
    assert.deepEqual(v,{slot:'table',point:first,ml:18});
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
  for(const pos of [p,point(.10,1.21),point(-2.14,.78),point(-4.55,3,.978),point(1.73,7.49,1.021)])
    assert.ok(fitsGlass(pos,r),JSON.stringify(pos));
  assert.ok(fitsGlass(point(-1.05,7.34,1.02),G.footprint('cylinder6')));
  for(const pos of [point(.10,1.51),point(1.11,-.6),point(2,-.65),point(-3.66,-.41),
    point(.1,1.21,.1),point(-2,-.69),point(-4.5,4.6,.978),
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
