const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../dist/vendor/three.module.min.js');
const {emergencyFixtures,nearEmergencyFixture,mountSafetyHall}=require('../dist/safety-hall.js');

const v=(x,y,z)=>new T.Vector3(x,y,z);
function room(){
  const world=new T.Group();
  function mesh(geometry,material,x,y,z,parent=world){
    const m=new T.Mesh(geometry,material);
    m.position.set(x,y,z);parent.add(m);return m;
  }
  const flat=(color,opts)=>new T.MeshBasicMaterial({color,...opts});
  const std=(color,metalness=0,roughness=.7)=>new T.MeshStandardMaterial({color,metalness,roughness});
  return {world,V:v,flat,std,tex:()=>new T.Texture(),
    box:(w,h,d,m,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p),
    tube:(r,h,m,x,y,z,p,_shadow,seg,r2=r)=>mesh(new T.CylinderGeometry(r,r2,h,seg),m,x,y,z,p),
    ring:(r,w,m,x,y,z,p)=>mesh(new T.TorusGeometry(r,w),m,x,y,z,p),
    label:(w,h,a,b,color,paper,x,y,z,p)=>mesh(new T.PlaneGeometry(w,h),flat(0xffffff),x,y,z,p),
    rod:(a,b,r,m,p)=>{
      const x=v(...a),y=v(...b),delta=y.clone().sub(x);
      const meshObject=mesh(new T.CylinderGeometry(r,r,delta.length()),m,...x.lerp(y,.5),p);
      meshObject.quaternion.setFromUnitVectors(v(0,1,0),delta.normalize());
      return meshObject;
    }};
}
test('both emergency stations are behind the benches and reachable without crossing the east door',()=>{
  for(const key of ['eyewash','shower']){
    const {x,z}=emergencyFixtures[key];
    assert.ok(x>2&&x<4.6&&z>7.3&&z<8.15);
    assert.ok(nearEmergencyFixture(x,6.35,key));
    assert.ok(!nearEmergencyFixture(5.2,6.35,key));
    assert.ok(!nearEmergencyFixture(x,4.3,key));
  }
});

test('the indoor paddle and pull handle pick correctly in free mode and practice mode',()=>{
  const h=room(),station=mountSafetyHall(h),camera=new T.PerspectiveCamera();
  const checks=[
    ['eyewash',v(4.36,1.10,7.73)],
    ['shower',v(2.34,1.91,7.92)]
  ];
  camera.position.set(3.45,1.805,6.19);
  const aimed=target=>new T.Raycaster(camera.position,target.clone().sub(camera.position).normalize());
  station.frame(false,false,null,0,false);h.world.updateMatrixWorld(true);
  assert.equal(station.pick(aimed(checks[0][1]),camera),null);
  station.frame(true,false,null,17,false);h.world.updateMatrixWorld(true);
  for(const [key,target] of checks){
    assert.equal(station.pick(aimed(target),camera),key);
    assert.ok(station.toggleFree(key));
    assert.ok(station.frame(true,false,null,34,false));
    assert.ok(station.toggleFree(key));
    assert.ok(!station.frame(true,false,null,51,false));
  }
  assert.ok(station.frame(true,true,'shower',68,false));
  assert.ok(!station.frame(true,true,'shower',85,true)); // Reduced motion still shows the static stream.
  const g=h.world.getObjectByName('Room 03 indoor emergency station');
  assert.ok(g.visible);
  assert.ok(!station.frame(false,false,null,100,false));
  assert.ok(!g.visible);
});

test('Waste handoff lives at the preparation hatch, not in the shower, and is one-way from the lab side',t=>{
  const {wasteStation,prepWasteHatch,handoffFrame}=require('../dist/waste-station.js');
  const h=room(),jar=new T.Group(),stage={append(){},clientWidth:640,clientHeight:440};
  h.world.add(jar);
  const makeTexture=h.tex;
  h.tex=()=>Object.assign(makeTexture(),{image:{getContext:()=>({fillRect(){},fillText(){}})}});
  Object.assign(h,{plane:(w,d,m,x,y,z,g)=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d),m);mesh.position.set(x,y,z);g.add(mesh);return mesh;
  }});
  t.mock.method(performance,'now',()=>0);
  globalThis.document={createElement:()=>({setAttribute(){},style:{},hidden:true})};
  globalThis.LabSound={play(){}};
  t.after(()=>{delete globalThis.document;delete globalThis.LabSound;});
  const station=wasteStation(h,jar,stage),camera=new T.PerspectiveCamera(48,1.4,.07,40);
  camera.position.set(3.9,1.805,-1.03);
  camera.lookAt(station.contact());camera.updateMatrixWorld();
  assert.equal(station.update(0,camera,true,false,true,0,false,true),0);
  assert.ok(station.action.hidden);
  assert.equal(station.update(0,camera,true,true,true,0,false,true),0);
  assert.ok(!station.action.hidden);
  h.world.updateMatrixWorld(true);
  const at=station.contact();
  const ray=new T.Raycaster(camera.position,at.clone().sub(camera.position).normalize());
  const contact=ray.intersectObject(station.stand,true)[0];
  assert(contact,'actual badge can receive the held jar');
  assert.ok(station.hit(contact,camera.position));
  assert.ok(!station.hit(contact,v(5.25,1.805,-1)),'no duplicate action on preparation side');
  assert.ok(!station.hit({point:v(2.55,1.0,7.62),distance:1},camera.position),'never accepts a click at the shower');
  assert.ok(Math.abs(prepWasteHatch.z)<1.4);
  station.start(1700,false);
  assert.equal(station.update(600,camera,true,true,true,1700,false,false),1700);
  assert.ok(station.busy());
  assert.equal(station.update(1400,camera,true,true,true,1700,false,false),0);
  assert.ok(jar.children.some(g=>g.visible),'lid stays on through the handoff');
  assert.equal(station.update(1900,camera,true,true,true,1700,false,false),0);
  assert.ok(!station.busy()&&station.action.hidden,'empty jar does not trigger again');
  assert.equal(handoffFrame(1,1700).intoPrep,0);
  assert.equal(handoffFrame(.45,1700).intoPrep,1);
});

test('SAFE 09 connects both nozzle centers to the visor and runoff to the moving chest swatch',()=>{
  const {washOutlets}=require('../dist/safety-hall.js');
  const {patient,create}=require('../dist/beyond-model.js');
  const {exposure}=require('../dist/exposure-scene.js');
  const h=room(),root=new T.Group(),station=mountSafetyHall(h);
  const kit={...h,steel:h.std(0xc2c5c6)};
  const group=(name,x=0,y=0,z=0,parent=root)=>{
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
  };
  const r=create('exposure'),scene=exposure({...h,kit,group,root},patient);
  const get=n=>root.getObjectByName(n);
  const render=()=>{
    scene.update(r.s);root.updateMatrixWorld(true);
    station.frame(true,true,r.s.rinse,1000,false,r.s.arrived&&r.s.phase==='water');
    h.world.updateMatrixWorld(true);
  };
  const settle=()=>{for(let i=0;i<160;i++)r.tick(.05,{x:3.45,z:5.94},true);render();};
  render();
  assert.ok(!get('Chest • test swatch').visible);
  r.act('shower');render();
  assert.ok(!get('Shower • contact'));
  r.act('eyewash');render();assert.ok(!get('Eyewash • contact'));
  settle();
  const visor=get('R-03 • rinse visor');
  for(const [i,nozzle] of washOutlets.eyes.entries()){
    const path=get('Nozzle '+(i+1)).geometry.parameters.path;
    assert.ok(path.getPoint(0).distanceTo(nozzle)<.001);
    const target=visor.localToWorld(v(i?.062:-.062,.012,.193));
    assert.ok(path.getPoint(1).distanceTo(target)<.001);
    assert.ok(target.y>1.20&&target.y<1.34,'panel in the stream above the bowl');
    assert.ok(Math.abs(target.z-nozzle.z)<.15);
    const camera=v(3.46,1.805,5.95),aim=path.getPoint(.49);
    const cast=new T.Raycaster(camera,aim.clone().sub(camera).normalize());
    const solid=[];root.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)solid.push(o)});
    const hit=cast.intersectObjects(solid,false)[0];
    assert.ok(!hit||hit.distance>aim.distanceTo(camera),'jet visible past the shoulder');
  }
  r.act('next');render();assert.equal(get('Eyewash • contact').visible,false);
  r.act('shower');settle();
  const cloth=get('Chest • test swatch');
  assert.ok(cloth.visible&&get('Absorbed water').visible);
  assert.ok(!get('Demo only: lab coat').visible&&!get('Demo only: splash goggles').visible);
  for(let i=0;i<7;i++){
    const path=get('Fabric jet '+i).geometry.parameters.path;
    assert.ok(path.getPoint(0).distanceTo(washOutlets.shower)<.109);
    const hit=cloth.worldToLocal(path.getPoint(1));
    assert.ok(Math.abs(hit.x)<.175&&Math.abs(hit.y)<.174&&Math.abs(hit.z-.0125)<.0001);
  }
  r.act('finish');render();assert.ok(!get('Shower • contact').visible);
  assert.equal(station.frame(true,false,null,1200,false),false);
});
