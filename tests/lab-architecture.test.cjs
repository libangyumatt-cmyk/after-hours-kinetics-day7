const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../dist/vendor/three.module.min.js');
const {mountLabArchitecture}=require('../dist/lab-architecture.js');
const {courtyardWindow}=require('../dist/exterior.js');
const {hoodCase,extension}=require('../dist/room-layout.js');

test('architectural rafts and hood trim stay decorative throughout the three presets',()=>{
  const world=new T.Scene(),hood=new T.Group();world.add(hood);
  function mesh(shape,mat,x,y,z,g){
    const m=new T.Mesh(shape,mat);m.position.set(x,y,z);g.add(m);return m;
  }
  const box=(w,h,d,m,x,y,z,g)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,g);
  const plane=(w,h,m,x,y,z,g)=>mesh(new T.PlaneGeometry(w,h),m,x,y,z,g);
  const std=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const flat=(color,opts)=>new T.MeshBasicMaterial({color,...opts});
  const {root,service,setMood}=mountLabArchitecture({world,box,plane,std,flat,tex:()=>new T.Texture()},
    {window:courtyardWindow,hood,hoodCase,extension});
  world.updateMatrixWorld(true);
  const rafts=root.getObjectByName('Room 03 suspended acoustic lights');
  assert.ok(rafts.children.length>=5&&rafts.children.length<15);
  const bounds=new T.Box3().setFromObject(rafts);
  assert.ok(bounds.min.y>4.3&&bounds.max.y<=4.64,'lights clear every walk and eye-level pose');
  for(const g of [root,service]){
    g.traverse(o=>{
      if(o.isMesh){
        const hits=[];
        o.raycast(new T.Raycaster(),hits);
        assert.deepEqual(hits,[],'decorative surfaces cannot steal a science interaction');
      }
      if(o.isLight)assert.ok(!o.castShadow,'the pass adds no shadow map');
    });
  }
  const fill=root.getObjectByName('Soft architectural fill below acoustic raft');
  const fixture=service.getObjectByName('Recessed hood light');
  const positions=rafts.children.map(m=>m.position.toArray());
  setMood('daylight');assert.equal(fill.intensity,0);assert.ok(fixture.intensity);
  setMood('dusk');assert.ok(fill.intensity>8);
  assert.deepEqual(rafts.children.map(m=>m.position.toArray()),positions);
});
