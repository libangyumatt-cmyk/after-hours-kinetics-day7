const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {execFileSync}=require('node:child_process');

test('east switchback geometry has two 13-riser flights, a navigable U-turn and clear doorways',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'afterhours-east-stair-'));
  try{
    fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
    fs.mkdirSync(path.join(tmp,'vendor'));
    for(const f of ['east-stair.js','vendor/three.module.min.js','vendor/three.core.min.js','vendor/geometry-utils.js']){
      fs.copyFileSync(path.join(__dirname,'..','dist',f),path.join(tmp,f));
    }
    execFileSync(process.execPath,['--input-type=module','-e',`
      import assert from 'node:assert/strict';
      import * as T from './vendor/three.module.min.js';
      import {mountEastStair} from './east-stair.js';
      const world=new T.Group();
      const V=(x,y,z)=>new T.Vector3(x,y,z);
      const std=(color,metalness=0,roughness=.7)=>new T.MeshStandardMaterial({color,metalness,roughness});
      const flat=(color,opts={})=>new T.MeshBasicMaterial({color,...opts});
      function put(geo,mat,x,y,z,p) {
        const m=new T.Mesh(geo,mat);m.position.set(x,y,z);p.add(m);return m;
      }
      const box=(w,h,d,m,x,y,z,p)=>put(new T.BoxGeometry(w,h,d),m,x,y,z,p);
      const label=(w,h,title,sub,ink,paper,x,y,z,p)=>put(new T.PlaneGeometry(w,h),flat(0xffffff),x,y,z,p);
      const rod=(x,y,r,m,p)=>{
        const a=V(...x),b=V(...y),axis=b.clone().sub(a);
        const step=put(new T.CylinderGeometry(r,r,axis.length(),12),m,...a.lerp(b,.5).toArray(),p);
        step.quaternion.setFromUnitVectors(V(0,1,0),axis.normalize());return step;
      };
      const f2=-.015,f1=-4.215,mid=(f1+f2)/2;
      const stair=mountEastStair({box,label,rod,std,flat},world,{floorY:f2,lowerY:f1});
      world.updateMatrixWorld(true);
      const ray=(x,y,z,dx,dy,dz,range)=>new T.Raycaster(V(x,y,z),V(dx,dy,dz).normalize(),0,range)
        .intersectObject(stair,true);
      function surface(x,z,expected){
        const hit=ray(x,expected+.26,z,0,-1,0,.55)[0];
        assert.ok(hit);
        assert.ok(Math.abs(hit.point.y-expected)<.0001,[x,z,hit.point.y,expected].join(','));
      }
      for(const [x,z0,z1,y0,y1] of [[17.8,2.42,-2.04,f2,mid],[19.26,-2.04,2.42,mid,f1]]){
        for(let i=0;i<13;i++){
          const expected=y0+(y1-y0)*(i+1)/13;
          surface(x,z0+(z1-z0)*(i+.5)/13,expected);
        }
      }
      for(const x of [17.29,18.55,19.80])
        surface(x,-3.07,mid);
      assert.equal(ray(17.28,mid+1.4,-2.77,1,0,0,2.47).length,0,'no divider across the U-turn');
      assert.equal(ray(17.8,f2+1.82,3.20,0,0,-1,1.16).length,0,'upper doorway clear');
      assert.equal(ray(19.24,f1+1.82,3.20,0,0,-1,1.16).length,0,'ground doorway clear');
      assert.ok(ray(17.8,f2+1.82,-2.8,0,0,-1,1.1).length,'shaft closed beyond the landing');
      let meshes=0;stair.traverse(m=>{if(m.isMesh)meshes++;});
      assert.ok(meshes<30,'static finishes batched');
    `],{cwd:tmp,stdio:['ignore','pipe','inherit']});
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
