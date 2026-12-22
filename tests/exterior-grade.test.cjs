const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');

test('campus shares one ground level; sky wraps the original lab, teaching windows and entry',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'afterhours-campus-'));
  try{
    fs.mkdirSync(path.join(tmp,'vendor'));
    fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"module"}');
    for(const f of ['exterior.js','vendor/three.module.min.js','vendor/three.core.min.js']){
      fs.copyFileSync(path.join(__dirname,'..','dist',f),path.join(tmp,f));
    }
    execFileSync(process.execPath,['--input-type=module','-e',`
      import assert from 'node:assert/strict';
      import * as T from './vendor/three.module.min.js';
      import {exteriorGrade,exteriorLayout,buildExterior} from './exterior.js';
      assert.ok(exteriorGrade<-4.215&&exteriorGrade>-4.26);
      const a=exteriorLayout();
      const halls=a.masses.filter(m=>m.kind==='campus hall');
      assert.ok(a.pools.length>=30&&a.pools.length<72,'one bounded warm-light spill batch');
      assert.ok(halls.some(h=>h.w>=18&&h.x<0&&h.z<-20),'campus has a deliberate long study gallery');
      for(const [index,m] of halls.entries())for(const n of halls.slice(index+1)){
        assert.ok(Math.abs(m.x-n.x)>=(m.w+n.w)/2||Math.abs(m.z-n.z)>=(m.d+n.d)/2,
          'individual campus buildings do not interpenetrate');
      }
      assert.equal(halls.length,20);
      assert.ok(halls.every(p=>p.w>=9&&p.h>=9&&p.d>=7));
      assert.ok(halls.filter(p=>p.z<0&&p.x<44).every(p=>p.z+p.d/2<=-18.8),'north facade is set back beyond courtyard');
      assert.ok(halls.filter(p=>p.z>36).every(p=>p.z-p.d/2>37),'southern buildings leave a deep garden');
      assert.ok(halls.filter(p=>p.x>47).every(p=>p.x-p.w/2>=45),'east skyline keeps distance from the lab wing');
      assert.ok(halls.filter(p=>p.z<-35).every(p=>p.h>=12),'higher second layer reads above the courtyard');
      assert.ok(a.masses.filter(m=>m.kind==='campus glazing').length>250);
      for(const p of a.masses.filter(m=>['campus hall','tree trunk'].includes(m.kind))){
        assert.ok(Math.abs((p.y-p.h/2)-exteriorGrade)<1e-8,'foundation and landscaping meet terrain');
      }
      assert.ok(!a.masses.some(p=>p.w>28&&p.d>17),'no floating block beneath the facades');
      assert.ok(a.canopy.length>150 && a.canopy.length<300 && a.masses.length<4400,'bounded mobile instance budget');
      const ctx={fillRect(){},createLinearGradient(){return{addColorStop(){}};}};
      globalThis.document={createElement(){return{getContext(){return ctx;}};}};
      const campus=buildExterior();
      campus.updateMatrixWorld(true);
      const sky=campus.getObjectByName('Continuous campus sky');
      const ground=campus.getObjectByName('Continuous campus grade');
      assert.ok(sky.renderOrder<ground.renderOrder);
      assert.equal(sky.material.depthTest,false);
      assert.equal(ground.position.y,exteriorGrade);
      const origins=[
        new T.Vector3(-2.27,1.81,-1.1), // Original lab
        new T.Vector3(19.7,1.81,4.6),   // East end of the teaching wing
        new T.Vector3(15.7,1.81,10.3),  // South computation window
        new T.Vector3(22.2,-2.395,4.5)  // Terrace
      ];
      for(const o of origins){
        for(let a=0;a<32;a++)for(const y of [-.29,0,.38]){
          const t=a*Math.PI/16;
          const d=new T.Vector3(Math.cos(t),y,Math.sin(t)).normalize();
          const hit=new T.Raycaster(o,d,.07,75).intersectObject(sky,false)[0];
          assert.ok(hit&&hit.distance<70,'sky covers playable vista in every direction');
        }
        const substrate=new T.Raycaster(o,new T.Vector3(.32,-1,.31).normalize(),.07,75)
          .intersectObject(ground,false)[0];
        assert.ok(substrate);
        assert.ok(Math.abs(substrate.point.y-exteriorGrade)<1e-7);
      }
      const night=sky.material.map;campus.setDaylight(true);
      assert.notEqual(sky.material.map,night);
      const noon=ground.material.uniforms.green.value.getHex();
      campus.setDaylight(false);
      assert.equal(sky.material.map,night);
      assert.notEqual(ground.material.uniforms.green.value.getHex(),noon);
    `],{cwd:tmp,stdio:['ignore','pipe','inherit']});
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
