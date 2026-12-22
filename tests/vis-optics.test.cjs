'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const V=require('../dist/vis-core.js');
const three=import('../dist/vendor/three.module.min.js');
const finish=import('../dist/reagent-finish.js');
const optics=import('../dist/bench-optics.js');
const rinse=import('../dist/cell-rinse.js');

test('stock packaging preserves the catalogue, sample IDs and phase of all transferable stock',async()=>{
  const {packaging}=await finish;
  const {catalog,ironTags}=await import('../dist/stock-catalog.js');
  const {bottles}=catalog();
  const identities=()=>bottles.map(({id,label,name,shelf,slot,liquid})=>[id,label,name,shelf?.code,slot,liquid]);
  const before=identities();
  for(const item of bottles){
    const result=packaging(item);
    if(G.liquids.includes(item.name)||item.liquid)assert.equal(result.fill,'liquid',item.name);
    if(ironTags[item.name]||item.name==='Curcumin')assert.equal(result.fill,'powder',item.name);
    if(item.bag)assert.equal(result,null);
  }
  assert.equal(packaging({name:'Sodium chloride'}).fill,'grain');
  assert.equal(packaging({name:'Unassigned'}).fill,null);
  assert.deepEqual(identities(),before);
});

test('upgraded stock retains the original pick surface, artwork and a reversible material swap',async()=>{
  const T=await three,{stockFinish}=await finish;
  const {dress}=stockFinish(),group=new T.Group();
  const body=new T.Mesh(new T.CylinderGeometry(.094,.094,.254,24)),cap=new T.Mesh(),label=new T.Mesh();
  group.add(body,cap,label);body.position.y=.127;
  const ray=new T.Raycaster(new T.Vector3(0,.233,.4),new T.Vector3(0,0,-1));
  group.updateMatrixWorld(true);
  const distances=()=>ray.intersectObject(body).map(h=>h.distance);
  const before=distances(),old=[body,cap,label].map(m=>[m.geometry,m.material,m.raycast]);
  assert.ok(before.length);
  for(const name of ['Ethanol 50% (v/v)','Curcumin','Water']){
    const undo=dress({name},body,cap,label,name==='Curcumin');
    assert.deepEqual(distances(),before);
    assert.equal(label.material,old[2][1]);
    const content=group.getObjectByName('Stock contents');
    assert.ok(content);assert.deepEqual(ray.intersectObject(content),[]);
    assert.notEqual(body.geometry,old[0][0]);
    undo();
    assert.equal(group.children.length,3);
    [body,cap,label].forEach((m,i)=>{
      assert.equal(m.geometry,old[i][0]);assert.equal(m.material,old[i][1]);assert.equal(m.raycast,old[i][2]);
    });
  }
  const held=body.raycast=()=>{};
  const undo=dress({name:'Water'},body,cap,label,false);
  assert.equal(body.raycast,held);undo();assert.equal(body.raycast,held);
});

test('teaching bottles retain cap clearance, original label and held raycast on tier changes',async()=>{
  const T=await three,{teachingStock}=await finish;
  const meshes=[new T.Mesh(),new T.Mesh(),new T.Mesh()];
  const geometries=meshes.map(m=>m.geometry),label=meshes[2].material;
  const held=meshes[1].raycast=()=>{};
  const update=teachingStock(...meshes,.1,.25);
  update(false);update(true);
  assert.equal(meshes[2].material,label);assert.equal(meshes[1].raycast,held);
  meshes[0].geometry.computeBoundingBox();
  assert.equal(meshes[0].geometry.boundingBox.max.y,.125);
  update(false);meshes.forEach((m,i)=>assert.equal(m.geometry,geometries[i]));
});

test('High meniscus raises only the edge and keeps the calibrated central height',async()=>{
  const {beakerFill}=await optics;
  const p=beakerFill(.12).attributes.position;
  let high=0;
  for(let i=0;i<p.count;i++){
    const r=Math.hypot(p.getX(i),p.getZ(i));
    if(p.getY(i)>.5001){assert.ok(r>.11);high++;}
    if(r<1e-5)assert.equal(Math.abs(p.getY(i)),.5);
  }
  assert.ok(high>0);
});

test('stationary beaker glint is lazy, non-pickable, lighting aware and detached in Low',async()=>{
  const T=await three,{benchOptics}=await optics;
  const group=new T.Group(),wall=new T.Mesh(),water=new T.Mesh(new T.CylinderGeometry(.14,.14,1));
  wall.material.name='Service vessel glass';
  const original=wall.material,shape=water.geometry,wet=water.material;
  group.add(wall,water);group.position.y=1.136;
  const beaker={group,water},v={slot:'table',point:{y:1.146}};
  let maps=0;
  const mode=benchOptics({tex(){maps++;return new T.Texture();}},{beaker},G.specs);
  mode.setHigh(false);assert.equal(maps,0);assert.equal(beaker.reflection,undefined);
  mode.setHigh(true);
  assert.ok(wall.material.forceSinglePass);assert.equal(wall.material.transmission,undefined);
  beaker.reflection(v,0,false);beaker.reflection(v,20,true);beaker.reflection({...v,slot:'hand'},20,false);
  assert.equal(maps,0);
  mode.lighting('daylight');beaker.reflection(v,20,false);
  const arc=group.getObjectByName('Bench caustic'),day=arc.material.opacity;
  assert.ok(arc.visible);assert.equal(maps,1);
  mode.lighting('night');assert.ok(day>arc.material.opacity);
  const ray=new T.Raycaster(new T.Vector3(0,3,0),new T.Vector3(0,-1,0));
  assert.deepEqual(ray.intersectObject(arc),[]);
  beaker.reflection(v,20,true);assert.equal(arc.visible,false);
  water.material.color.setHex(0x765321);mode.setHigh(false);
  assert.equal(beaker.reflection,null);assert.equal(arc.parent,null);
  assert.equal(wall.material,original);assert.equal(water.geometry,shape);
  assert.equal(water.material,wet);assert.equal(wet.color.getHex(),0x765321);
  mode.setHigh(true);beaker.reflection(v,20,false);mode.reset();
  assert.equal(arc.parent,null);assert.equal(maps,1);
});

function prepared(){
  const s=V.create();
  for(const id of 'paper pan jar pan pan cup solvent rod flask solvent flask pip solvent cell cell reader'.split(' ')){
    assert.equal(V.act(s,id,48),true);
  }
  assert.equal(s.phase,'rinse');
  const trial=structuredClone(s);assert.equal(V.act(trial,'cell'),true);
  return {s,trial};
}

test('Guided VIS playhead conserves blank and both trial aliquots without touching the draft',async()=>{
  const {rinseAt}=await rinse,{s,trial}=prepared(),saved=structuredClone(s);
  const frames=t=>rinseAt(t,s.cell,trial.rinses);
  let last=0;
  const seen=new Set();
  for(let i=0;i<=1000;i++){
    const a=frames(i/1000);
    assert.ok(Math.abs(a.cellVolume+a.tipVolume+a.waste-800-a.removed)<1e-8);
    assert.ok(a.cellVolume>=0&&a.tipVolume>=0&&a.waste>=last);
    if(a.tipVolume===200)seen.add(a.index);
    last=a.waste;
  }
  assert.deepEqual([...seen],[0,1]);assert.equal(last,1200);
  assert.equal(frames(.24).waste,800);assert.equal(frames(.62).waste,1000);
  assert.equal(frames(1).removed,400);
  assert.deepEqual(s,saved);
});

test('seeking, skipping or re-sampling a VIS rinse does not duplicate events or sample withdrawal',async()=>{
  const {rinseAt}=await rinse,{s,trial}=prepared(),before=structuredClone(trial);
  for(const t of [1,0,.55,.21,.95,.51,.9,1])rinseAt(t,s.cell,trial.rinses);
  assert.deepEqual(trial,before);assert.equal(s.glass.vessels.flask2.ml,100);
  assert.equal(trial.glass.vessels.flask2.ml,99.6);
  assert.equal(trial.events.length,s.events.length+1);
  assert.equal(trial.cell,null);assert.equal(trial.tool.volume,800);assert.ok(trial.blank);
  for(const id of ['flask','cell','cell','reader'])assert.equal(V.act(trial,id),true);
  assert.equal(trial.phase,'excite');assert.equal(trial.cell.volume,800);
  assert.equal(trial.glass.vessels.flask2.ml,98.8);
  assert.ok(V.spectrum(trial));
});

test('tilted cell corners stay bounded and conserve the visible cross-section during draining',async()=>{
  const {cellSection}=await rinse;
  for(const h of [0,.0003,.04275,.113,.171])for(const angle of [-1.55,-.41,0,.35,.76,1.55]){
    const {left,right,a,b}=cellSection(h,angle);
    assert.ok(left>=-.057001&&right<=.057001&&left<=right);
    assert.ok(Math.min(a,b)>=0&&Math.max(a,b)<=.226001);
    assert.ok(Math.abs((right-left)*(a+b)/2-.114*h)<1e-8);
    if(h>0&&angle)assert.equal(Math.sign(a-b),Math.sign(angle));
  }
});
