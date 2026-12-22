const {test}=require('node:test');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');

test('reworked lobby preserves its portals, viewing glass and lower-floor light budget',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'afterhours-entry-art-'));
  try{
    fs.mkdirSync(path.join(tmp,'vendor'));
    fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
    for(const f of ['building-entry.js','exterior.js','architectural-light.js','vendor/geometry-utils.js','vendor/three.module.min.js','vendor/three.core.min.js']){
      fs.copyFileSync(path.join(__dirname,'..','dist',f),path.join(tmp,f));
    }
    execFileSync(process.execPath,['--input-type=module','-e',`
      import assert from 'node:assert/strict';
      import * as T from './vendor/three.module.min.js';
      import {campusTreePalette} from './exterior.js';
      import {glazing} from './architectural-light.js';
      import {mountBuildingEntry} from './building-entry.js';
      const world=new T.Scene(),V=(x,y,z)=>new T.Vector3(x,y,z);
      const std=(color,metalness=0,roughness=.7,opts={})=>new T.MeshStandardMaterial({color,metalness,roughness,...opts});
      const flat=(color,opts={})=>new T.MeshBasicMaterial({color,...opts});
      const put=(geo,mat,x,y,z,p)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);return m;};
      const box=(w,h,d,m,x,y,z,p)=>put(new T.BoxGeometry(w,h,d),m,x,y,z,p);
      const plane=(w,h,m,x,y,z,p)=>put(new T.PlaneGeometry(w,h),m,x,y,z,p);
      const tube=(r,h,m,x,y,z,p)=>put(new T.CylinderGeometry(r,r,h,14),m,x,y,z,p);
      const rod=(a,b,r,m,p)=>{
        const va=V(...a),vb=V(...b),v=vb.clone().sub(va);
        const item=tube(r,v.length(),m,...va.lerp(vb,.5).toArray(),p);
        item.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return item;
      };
      const tex=(w,h,paint)=>{
        const ctx=new Proxy({
          getImageData(){return {data:new Uint8ClampedArray(w*h*4)}},
          createRadialGradient(){return {addColorStop(){}}}
        },{get:(a,k)=>a[k]??(()=>{})});
        paint(ctx,w,h);
        return new T.Texture();
      };
      const label=(w,h,_t,_s,_c,_p,x,y,z,p)=>plane(w,h,flat(0xffffff),x,y,z,p);
      const entry=mountBuildingEntry({glazing,box,tube,plane,tex,label,std,flat,steel:std(0x9893a4),silver:std(0xb9bdcf),rod},world);
      world.updateMatrixWorld(true);
      let meshes=0,lights=0,foliage=0;
      entry.traverse(m=>{
        if(m.isLight)lights++;
        if(m.isMesh){meshes++;assert.ok(m.geometry.getAttribute('position').count>0);}
        if(m.isInstancedMesh)foliage+=m.count;
      });
      assert.equal(lights,3);
      assert.ok(foliage>=80);
      assert.ok(meshes<140,'batched architecture should fit mobile draw budget: '+meshes);
      function ray(x,y,z,dx,dz,r){
        return new T.Raycaster(V(x,y,z),V(dx,0,dz),0,r).intersectObject(entry,true);
      }
      for(const dy of [.16,1.04,1.82]){
        const y=-4.215+dy;
        assert.equal(ray(19.40,y,4.49,1,0,1.43).length,0,'east portal');
        assert.equal(ray(15.96,y,2.92,0,-1,.73).length,0,'lift portal');
        assert.equal(ray(19.29,y,2.92,0,-1,.73).length,0,'switchback ground portal');
        assert.equal(ray(7.38,y,10,0,1,1.66).length,0,'west void');
      }
      assert.equal(ray(12.44,-2.395,3,0,-1,1.55).length,0,'waiting room is openly accessible');
      const east=ray(19.88,-2.39,6.54,1,0,1.23);
      assert.ok(east.length&&east[0].object.material.transparent,'there is clear glazing in the adjacent bay');
      const crown=entry.getObjectByName('Entry plantings · campus foliage palette');
      const initial=crown.instanceColor.array.slice();
      const full=crown.geometry,poses=crown.instanceMatrix.array.slice();
      entry.setHigh(false);
      const low=crown.geometry;
      assert(low.attributes.position.count<full.attributes.position.count/3);
      assert.deepEqual(crown.instanceMatrix.array,poses);
      assert.deepEqual(crown.instanceColor.array,initial);
      const hits=[];crown.raycast(null,hits);assert.deepEqual(hits,[]);
      entry.setHigh(true);assert.equal(crown.geometry,full);
      entry.setHigh(false);assert.equal(crown.geometry,low);
      entry.setHigh(true);
      const light=entry.getObjectsByProperty('isPointLight',true)[0];
      const intensity=light.intensity, originalColor=light.color.clone();
      entry.setLighting('daylight');
      assert.equal(east[0].object.material.uniforms.entryClarity.value,1);
      assert.ok(east[0].object.material.fragmentShader.includes('opacity*=1.-.60*entryClarity'));
      assert.ok(light.intensity>intensity);
      assert.ok(light.color.r>light.color.g&&light.color.g>light.color.b);
      assert.notDeepEqual(crown.instanceColor.array,initial);
      assert.ok(campusTreePalette.daylight.every(hex=>typeof hex==='string'&&hex.length===7));
      assert.ok(campusTreePalette.daylight.map(hex=>new T.Color(hex)).every(c=>c.g>c.r&&c.g>c.b));
      const target=new T.Color(campusTreePalette.daylight[0]);
      assert.ok(Array.from({length:crown.count},(_,i)=>new T.Color().fromArray(crown.instanceColor.array,i*3)).some(c=>Math.abs(c.g-target.g)<1e-6&&Math.abs(c.r-target.r)<1e-6));
      entry.setLighting('dusk');
      assert.equal(east[0].object.material.uniforms.entryClarity.value,0);
      assert.equal(light.intensity,intensity);
      assert.ok(light.color.equals(originalColor));
      assert.deepEqual(crown.instanceColor.array,initial);
    `],{cwd:tmp,stdio:['ignore','pipe','inherit']});
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
