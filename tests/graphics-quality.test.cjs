'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const graphics=import('../dist/graphics-quality.js');
const three=import('../dist/vendor/three.module.min.js');

test('High keeps existing adaptive limits and Low caps both portrait and desktop resolution',async()=>{
  const {qualityMode,pixelRatio}=await graphics;
  for(const bad of ['night','medium','',null,undefined])assert.equal(qualityMode(bad),'high');
  assert.equal(qualityMode('low'),'low');
  for(const portrait of [false,true]){
    assert.equal(pixelRatio('high',3,portrait,false),portrait?1.16:1.25);
    assert.equal(pixelRatio('high',3,portrait,true),.87);
    assert.equal(pixelRatio('low',2,portrait,false),portrait?.70:.68);
    assert.equal(pixelRatio('low',.6,portrait,true),.6);
  }
});

test('one selector updates the lazy and allocated shadow target without touching lighting',async()=>{
  const {qualityKey,configureGraphics}=await graphics;
  const data=new Map([['after-hours-lab-lighting','night'],[qualityKey,'low']]);
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
  globalThis.window={devicePixelRatio:2};
  for(const coarse of [false,true]){
    globalThis.matchMedia=()=>({matches:coarse});
    const elements=['low','high'].map(value=>({value}));
    let change,resize=0,detail;
    const field={elements,disabled:true,addEventListener(type,fn){
      assert.equal(type,'change');assert.equal(change,undefined);change=fn;
    }};
    const renderer={shadowMap:{needsUpdate:false}},shadow={mapSize:{set(x,y){this.size=[x,y];}}};
    const ratio=configureGraphics(field,{setHigh:on=>detail=on},renderer,shadow,()=>resize++);
    const small=coarse?384:768,large=coarse?1024:1536;
    assert.deepEqual(shadow.mapSize.size,[small,small]);
    assert(elements[0].checked&&!elements[1].checked&&!field.disabled&&!detail);
    shadow.map={setSize(x,y){this.size=[x,y];}};
    for(const i of [1,0]){
      renderer.shadowMap.needsUpdate=false;
      change({target:elements[i]});change({target:elements[i]});
      assert(renderer.shadowMap.needsUpdate);
      const w=i?large:small;
      assert.deepEqual(shadow.map.size,[w,w]);assert.deepEqual(shadow.mapSize.size,[w,w]);
      assert.equal(detail,!!i);assert(elements[i].checked&&!elements[1-i].checked);
      assert.equal(ratio(false,false),i?1.25:.68);
      assert.equal(data.get(qualityKey),elements[i].value);
      assert.equal(data.get('after-hours-lab-lighting'),'night');
    }
    assert.equal(resize,2);
  }
  delete globalThis.localStorage;
  let change;
  const field={elements:[{value:'high'}],addEventListener(_,fn){change=fn;}};
  const ratio=configureGraphics(field,{setHigh(){}},{shadowMap:{}},{mapSize:{set(){}}},()=>{});
  assert(field.elements[0].checked);
  change({target:{value:'low'}});assert.equal(ratio(true,false),.7);
  delete globalThis.window;delete globalThis.matchMedia;
});

test('both housing tiers keep dimensions, anchors and controls, with cached non-pickable trim',async()=>{
  const T=await three,{instrumentHousings}=await import('../dist/instrument-housings.js');
  const hardware=instrumentHousings();
  const parent=new T.Group(),button=new T.Mesh(),body=hardware.bevel(new T.Mesh(new T.BoxGeometry(.72,.31,.43)),.031);
  const dial=hardware.grip(new T.Mesh(new T.CylinderGeometry(.03,.03,.027,16)),28);
  parent.position.set(3,1,4);parent.add(body,dial);dial.add(button);
  button.position.set(0,.014,.014);
  const groups=['timer','probe','magnet','stand','pipette','pipette'].map(name=>{
    const group=new T.Group();hardware.trim(group,name);return group;
  });
  const state=()=>[body,dial].map(m=>{
    m.geometry.computeBoundingBox();return [m.geometry.boundingBox.min,m.geometry.boundingBox.max];
  });
  const dimensions=state(),plain=[body.geometry,dial.geometry],where=button.getWorldPosition(new T.Vector3());
  hardware.setHigh(false);assert(groups.every(g=>!g.children.length));
  hardware.setHigh(true);
  const detailed=[body.geometry,dial.geometry];
  for(let pass=0;pass<3;pass++)for(const high of [false,true]){
    hardware.setHigh(high);
    const expected=high?detailed:plain;
    assert.equal(body.geometry,expected[0]);assert.equal(dial.geometry,expected[1]);
    assert.notEqual(detailed[0],plain[0]);assert.notEqual(detailed[1],plain[1]);
    assert.deepEqual(state(),dimensions);
    assert(button.getWorldPosition(new T.Vector3()).equals(where)&&button.visible);
    for(const g of groups){
      assert.equal(g.children.length,1);
      const trim=g.children[0],hits=[];
      assert.equal(trim.visible,high);trim.raycast(null,hits);assert.deepEqual(hits,[]);
      assert(!trim.castShadow&&trim.geometry.attributes.color.count>0);
    }
  }
});

test('residue follows a radial floor gradient and wet, powder and dry states stay distinct',async()=>{
  const T=await three,{showResidue}=await import('../dist/glass-residue.js');
  globalThis.Glassware=require('../dist/glassware.js');
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const piece={group:new T.Group(),water:new T.Mesh()},spec=Glassware.specs.beaker;
  const show=(ml,grams,residue=10)=>showResidue(piece,spec,{residue},ml,grams,0);
  show(0,0);
  const film=piece.film,uv=film.geometry.attributes.uv;
  for(let i=0;i<12;i++)assert(Math.abs(uv.getY(i)-.2*i/12)<1e-5);
  assert.equal(film.material.opacity,.94);
  show(0,1);assert.equal(film.material.opacity,.49);
  show(1,0);assert.equal(film.material.opacity,.13);assert.equal(piece.water.renderOrder,2);
  show(0,0,null);assert(!film.visible);assert.equal(piece.water.renderOrder,0);
  assert.equal(piece.group.children.length,1);
  delete globalThis.Glassware;delete globalThis.document;
});
