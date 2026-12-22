const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../dist/vendor/three.module.min.js');
const {standingY}=require('../dist/lab-walk.js');
const {buildExterior,exteriorLayout,courtyardWindow:pane}=require('../dist/exterior.js');

const {lightingMode,buildSunlight,projectSun,setDaylightFill}=require('../dist/daylight.js');
const {bench}=require('../dist/lab-walk.js');

function withSky(fn){
  // The sky texture is the only part of the exterior that needs a canvas.
  const ctx={createLinearGradient:()=>({addColorStop(){}}),fillRect(){}};
  global.document={createElement:()=>({getContext:()=>ctx})};
  try{fn(buildExterior());}finally{delete global.document;}
}

test('lit facades and trees clear the sill from standing Room poses and a step forward',()=>withSky(outside=>{
  outside.updateMatrixWorld();
  const [blocks,trees]=outside.children.filter(mesh=>mesh.isInstancedMesh);
  const matrix=new T.Matrix4(),point=new T.Vector3();
  const facade=exteriorLayout().masses;
  for(const eye of [
    new T.Vector3(.79,standingY,3.91),    // wide Room
    new T.Vector3(.88,standingY,4.43),    // portrait Room
    new T.Vector3(.71,standingY,3.45)
  ]){
    // The right pane is the one still in frame in portrait orientation.
    function throughPane(mesh,i){
      mesh.getMatrixAt(i,matrix);
      point.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
      if(point.z>=pane.z)return false;
      point.lerpVectors(eye,point,(pane.z-eye.z)/(point.z-eye.z));
      return point.x>pane.x+.06&&point.x<pane.x+pane.width/2-.06&&
        point.y>pane.bottom+.06&&point.y<pane.top-.06;
    }
    let lights=0,litArea=0,leaves=0;
    for(let i=0;i<blocks.count;i++){
      const p=facade[i];
      if(p.kind==='campus glazing'&&p.w>.8&&p.c==='#e5bea1'&&throughPane(blocks,i)){
        const scale=(eye.z-pane.z)/(eye.z-p.z);
        lights++;litArea+=p.w*p.h*scale*scale;
      }
    }
    for(let i=0;i<trees.count;i++)if(throughPane(trees,i))leaves++;
    assert.ok(lights>=2&&litArea>.047,`Only ${lights} lit windows (${litArea}) clear the frame at z=${eye.z}`);
    assert.ok(leaves>=2,`Only ${leaves} tree crowns clear the frame at z=${eye.z}`);
  }
}));

test('saved lighting modes and a missing or invalid preference',()=>{
  for(const name of ['dusk','original','daylight'])assert.equal(lightingMode(name),name);
  for(const bad of [null,undefined,'','day','Dusk'])assert.equal(lightingMode(bad),'original');
});

test('day uses brighter colours on the same courtyard and restores the exact evening sky and colours',()=>withSky(outside=>{
  const sky=outside.getObjectByName('Continuous campus sky');
  const nightSky=sky.material.map;
  const spills=outside.getObjectByName('Courtyard path light spill');
  assert.ok(spills.visible);
  const meshes=outside.children.filter(mesh=>mesh.isInstancedMesh&&mesh.instanceColor),night=meshes.map(m=>m.instanceColor.array.slice());
  const positions=meshes.map(m=>m.instanceMatrix.array.slice());
  const total=a=>a.reduce((sum,c)=>sum+c,0);
  let daySky;
  for(let pass=0;pass<3;pass++){
    outside.setDaylight(true);
    assert.ok(!spills.visible);
    daySky??=sky.material.map;
    assert.notEqual(daySky,nightSky);
    assert.equal(sky.material.map,daySky);
    meshes.forEach((m,i)=>{
      assert.equal(m,outside.getObjectByName(m.name));
      assert.deepEqual(m.instanceMatrix.array,positions[i]);
      assert.ok(total(m.instanceColor.array)>total(night[i]));
    });
    outside.setDaylight(false);
    assert.ok(spills.visible);
    assert.equal(sky.material.map,nightSky);
    meshes.forEach((m,i)=>assert.deepEqual(m.instanceColor.array,night[i]));
  }
}));

test('light projects from the two panes, follows the worktop cutout and never intercepts picks',()=>{
  const mesh=buildSunlight(),mat=mesh.material;
  assert.ok(mat.transparent&&mat.depthTest&&!mat.depthWrite);
  assert.ok(!mesh.castShadow&&!mesh.isLight);
  const ray=new T.Raycaster(new T.Vector3(pane.x+.5,2.6,3),new T.Vector3(0,0,-1));
  assert.deepEqual(ray.intersectObject(mesh),[]);
  const {position:p,weight:w,aperture:a}=mesh.geometry.attributes;
  const close=(v,n)=>assert.ok(Math.abs(v-n)<1e-5,v+' differs from '+n);
  let air=0,desk=0;
  for(let i=0;i<p.count;i+=4){
    if(w.getX(i)===1){
      desk++;
      const rear=p.getZ(i+2);
      close(p.getZ(i),bench.front);
      close(rear,p.getX(i+1)>bench.cutX+.001?bench.cutZ:bench.back);
      assert.ok(p.getX(i)>=-bench.right-.001&&p.getX(i+1)<=bench.right+.001);
    }else if(w.getX(i)>0){
      air++;
      assert.ok(p.getZ(i)>pane.z&&p.getY(i)>=1.058);
      close(a.getX(i),-pane.width/2);
      close(a.getX(i+1),pane.width/2);
      close(a.getY(i+2),pane.top);
      const mid=projectSun((p.getX(i)+p.getX(i+1))/2,p.getY(i+2),p.getZ(i));
      close(mid[0],0); // the central mullion
      close(mid[1],pane.top);
    }
  }
  assert.ok(air>1);
  assert.equal(desk,2);
});

test('Daylight reaches the rear aisle while preserving the bench and both evening presets',()=>{
  const windowLight=new T.PointLight(),rear=new T.PointLight();
  windowLight.position.set(-2.63,2.98,-1.7);
  // Three's punctual-light attenuation, before material response.
  function strength(light,x,y,z){
    const d=light.position.distanceTo(new T.Vector3(x,y,z));
    return light.intensity*Math.max(1-(d/light.distance)**4,0)**2/d**light.decay;
  }
  const oldWindow=new T.PointLight(0xffedd1,26,8,2);
  oldWindow.position.copy(windowLight.position);
  const mixer=[-.77,1.06,.31],aisle=[-.48,0,5.65],cabinet=[.4,.65,7.2];
  for(let i=0;i<2;i++){
    setDaylightFill(windowLight,rear,false);
    assert.deepEqual(rear.position.toArray(),[.62,2.91,6.90]);
    assert.deepEqual([rear.color.getHex(),rear.intensity,rear.distance],[0xffdbbc,10,5.6]);
    assert.deepEqual([windowLight.color.getHex(),windowLight.intensity,windowLight.distance],[0xbaacdf,11,8]);
    const previous=strength(rear,...cabinet);
    setDaylightFill(windowLight,rear,true);
    assert.ok(!windowLight.castShadow&&!rear.castShadow);
    assert.ok(rear.position.z-rear.distance>bench.front);
    assert.ok(Math.abs(strength(windowLight,...mixer)/strength(oldWindow,...mixer)-1)<.015);
    assert.ok(strength(windowLight,...aisle)>strength(oldWindow,...aisle));
    assert.ok(strength(rear,...cabinet)>previous);
    assert.ok(strength(rear,...aisle)>strength(rear,...cabinet));
    assert.equal(strength(rear,4.8,0,7),0);
  }
});

test('Dusk dims only the outdoor sky, courtyard lighting and facades, and restores other presets',()=>withSky(outside=>{
  const sky=outside.getObjectByName('Continuous campus sky');
  const ground=outside.getObjectByName('Continuous campus grade');
  const spill=outside.getObjectByName('Courtyard path light spill');
  const buildings=outside.getObjectByName('Campus paths, street lamps, and grounded facades');
  const shader={vertexShader:'#include <common>\n#include <begin_vertex>',
    fragmentShader:'#include <common>\n#include <color_fragment>',uniforms:{}};
  buildings.material.onBeforeCompile(shader);
  const originalColors=buildings.instanceColor.array.slice(),originalSky=sky.material.map;
  outside.setLighting('daylight');
  const dayColors=buildings.instanceColor.array.slice(),daySky=sky.material.map;
  outside.setLighting('dusk');
  assert.equal(sky.material.map,originalSky);
  assert.ok(sky.material.color.r<.6&&sky.material.color.b>.6);
  assert.equal(ground.material.uniforms.exteriorGain.value,.73);
  assert.equal(shader.uniforms.exteriorGain.value,1);
  assert.equal(shader.uniforms.campusDay.value,0);
  assert.equal(spill.material.uniforms.exteriorGain.value,1);
  assert.equal(spill.visible,true);
  assert.deepEqual(buildings.instanceColor.array,originalColors);
  assert.match(shader.fragmentShader,/diffuseColor\.rgb\*=1\.0-exteriorGain\*duskReduction/);
  outside.setLighting('original');
  assert.equal(sky.material.color.r,1);
  assert.equal(ground.material.uniforms.exteriorGain.value,1);
  assert.equal(shader.uniforms.exteriorGain.value,0);
  assert.equal(spill.material.uniforms.exteriorGain.value,0);
  assert.deepEqual(buildings.instanceColor.array,originalColors);
  outside.setLighting('daylight');
  assert.equal(sky.material.map,daySky);
  assert.equal(sky.material.color.r,1);
  assert.equal(shader.uniforms.campusDay.value,1);
  assert.match(shader.fragmentShader,/campusDay>.5/);
  assert.match(shader.fragmentShader,/roof\+\.36\*apron/);
  assert.equal(spill.visible,false);
  assert.deepEqual(buildings.instanceColor.array,dayColors);
}));

test('Campus art keeps the same geometry and restores its canopy through all lighting transitions',()=>withSky(outside=>{
  const sky=outside.getObjectByName('Continuous campus sky');
  const trees=outside.getObjectByName('Courtyard branches and feather palms');
  const blocks=outside.getObjectByName('Campus paths, street lamps, and grounded facades');
  const before=blocks.instanceMatrix.array.slice(),original=sky.material.map;
  const shader={vertexShader:'',fragmentShader:'',uniforms:{}};
  outside.getObjectByName('Instanced courtyard canopies').material.onBeforeCompile(shader);
  for(const mode of ['dusk','original','daylight','dusk','dusk','daylight','original']){
    outside.setLighting(mode);
    const dusk=mode==='dusk',day=mode==='daylight';
    assert.equal(sky.material.map===original,!day);
    assert.equal(sky.material.color.r,dusk?.57:1);
    assert.equal(trees.material.color.r,day?2.4:dusk?.8:1);
    assert.equal(shader.uniforms.exteriorGain.value,dusk?1:0);
    assert.deepEqual(blocks.instanceMatrix.array,before);
  }
  outside.setLighting('dusk');
  outside.setDaylight(false);
  assert.equal(trees.material.color.r,1);
  assert.equal(sky.material.color.r,1);
}));

test('Night is opt-in beside the existing presets and saved selections round-trip',()=>{
  const html=require('node:fs').readFileSync('dist/index.html','utf8');
  const controls=html.match(/<fieldset id="lab-lighting"[^>]*>([\s\S]*?)<\/fieldset>/)[1];
  const inputs=[...controls.matchAll(/<input type="radio" name="lighting" value="([^"]+)"([^>]*)>/g)];
  const options=inputs.map(m=>m[1]);
  assert.deepEqual(options,['original','dusk','daylight','night']);
  assert.deepEqual(options.map(lightingMode),options);
  assert.deepEqual(inputs.filter(m=>m[2].includes('checked')).map(m=>m[1]),['original']);
  assert.equal(lightingMode('Night'),'original');
});

test('Night reuses campus geometry and light pools with cooler terrain and a cached sky',()=>withSky(outside=>{
  const sky=outside.getObjectByName('Continuous campus sky');
  const terrain=outside.getObjectByName('Continuous campus grade').material.uniforms;
  const trees=outside.getObjectByName('Courtyard branches and feather palms');
  const spills=outside.getObjectByName('Courtyard path light spill');
  const parts=outside.children.slice();
  const batches=outside.children.filter(m=>m.isInstancedMesh&&m.instanceColor);
  const versions=batches.map(m=>[m.instanceMatrix.version,m.instanceColor.version]);
  const shaders=batches.map(m=>{
    const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <color_fragment>'};
    m.material.onBeforeCompile(shader);
    return shader;
  });
  outside.setLighting('dusk');
  const sunset=sky.material.map,duskGain=terrain.exteriorGain.value,duskTree=trees.material.color.r;
  outside.setLighting('night');
  const night=sky.material.map;
  assert.notEqual(night,sunset);
  assert.ok(night.image.width<=sunset.image.width);
  assert.ok(terrain.exteriorGain.value>0&&terrain.exteriorGain.value<duskGain);
  assert.ok(terrain.stone.value.b>terrain.stone.value.r);
  assert.ok(trees.material.color.r<duskTree&&trees.material.color.b>trees.material.color.r);
  assert.ok(spills.visible && shaders.length===2);
  for(const s of shaders){
    assert.equal(s.uniforms.campusDay.value,0);
    assert.equal(s.uniforms.campusNight.value,1);
  }
  outside.setLighting('original');outside.setLighting('night');
  assert.equal(sky.material.map,night);
  assert.equal(outside.children.length,parts.length);
  assert.ok(parts.every((m,i)=>m===outside.children[i]&&!m.isLight));
  assert.deepEqual(batches.map(m=>[m.instanceMatrix.version,m.instanceColor.version]),versions);
}));

test('returning from Night restores each existing campus preset exactly',()=>withSky(outside=>{
  const sky=outside.getObjectByName('Continuous campus sky');
  const ground=outside.getObjectByName('Continuous campus grade').material.uniforms;
  const trees=outside.getObjectByName('Courtyard branches and feather palms');
  const spills=outside.getObjectByName('Courtyard path light spill');
  const batches=outside.children.filter(m=>m.isInstancedMesh&&m.instanceColor);
  const shader={vertexShader:'',fragmentShader:'',uniforms:{}};
  batches[0].material.onBeforeCompile(shader);
  function capture(){
    return {
      sky:sky.material.map.uuid, tint:sky.material.color.toArray(),trees:trees.material.color.toArray(),
      ground:[ground.stone,ground.green,ground.haze].map(c=>c.value.toArray()),
      gain:ground.exteriorGain.value,spills:spills.visible,
      shader:Object.values(shader.uniforms).map(u=>u.value),
      colors:batches.map(m=>m.instanceColor.array.slice())
    };
  }
  const before={};
  for(const name of ['original','daylight','dusk']){
    outside.setLighting(name);before[name]=capture();
  }
  for(const name of ['dusk','daylight','original','dusk']){
    outside.setLighting('night');outside.setLighting(name);
    assert.deepEqual(capture(),before[name]);
  }
}));

const triangles=mesh=>(mesh.geometry.index??mesh.geometry.attributes.position).count*(mesh.count??1)/3;
const totalTriangles=root=>root.children.reduce((sum,m)=>sum+triangles(m),0);

test('Low replaces the heavy exterior batches, retaining every trunk, paving strip, entry and lit opening',()=>withSky(campus=>{
  const {masses}=exteriorLayout(),high=campus.children.slice();
  const [ground,buildings,canopies,grove,spill,sky]=high;
  const before=totalTriangles(campus);
  campus.setHigh(false);
  const [sameGround,shells,panes,crowns,branches,sameSpill,sameSky]=campus.children;
  for(const m of [buildings,canopies,grove])assert.equal(m.parent,null);
  assert.equal(ground,sameGround);assert.equal(sky,sameSky);assert.equal(spill,sameSpill);
  assert(totalTriangles(campus)<before*.30);
  assert(triangles(branches)<triangles(grove)*.25);
  assert(triangles(crowns)<triangles(canopies)*.25);
  assert.deepEqual(crowns.instanceMatrix.array,canopies.instanceMatrix.array);
  assert.equal(panes.count,masses.filter(p=>p.kind==='campus glazing').length);
  assert.equal(triangles(panes),panes.count*2);
  const keys=new Set(),matrix=new T.Matrix4();
  for(let i=0;i<shells.count;i++){
    shells.getMatrixAt(i,matrix);keys.add(matrix.toArray().join(','));
  }
  let j=0;
  masses.forEach(({kind,x,y,z,w,h,d},i)=>{
    if(kind==='campus glazing'){
      panes.getMatrixAt(j++,matrix);
      const position=new T.Vector3().setFromMatrixPosition(matrix);
      assert(position.distanceTo(new T.Vector3(x,y,z))<.00001);
      const size=new T.Vector3().setFromMatrixScale(matrix);
      assert(Math.abs(size.x-Math.max(w,d))<1e-5&&Math.abs(size.y-h)<1e-5);
      assert.equal(Math.abs(matrix.elements[2])>.1,d>w);
    }
    if(['tree trunk','paving','campus hall','gallery canopy','entry recess','entry light','entry canopy','entry mullion','lamps','roof coping'].includes(kind)){
      buildings.getMatrixAt(i,matrix);assert(keys.has(matrix.toArray().join(',')),kind);
    }
  });
  for(const mesh of [shells,panes,crowns,branches]){
    assert(!mesh.userData.part&&!mesh.castShadow);
    const hits=[];mesh.raycast(null,hits);assert.deepEqual(hits,[]);
    assert(Object.values(mesh.geometry.attributes).every(a=>a.array.every(Number.isFinite)));
  }
  const low=campus.children.slice();
  for(let i=0;i<3;i++){
    campus.setHigh(true);campus.setHigh(true);
    assert.deepEqual(campus.children.map(m=>m.uuid),high.map(m=>m.uuid));
    assert.equal(totalTriangles(campus),before);
    campus.setHigh(false);
    assert.deepEqual(campus.children.map(m=>m.uuid),low.map(m=>m.uuid));
  }
}));

test('a saved Low start and live switches match each other for all four lighting choices',()=>withSky(high=>{
  const low=buildExterior(false);
  const profile=c=>c.children.map(m=>[m.name,m.visible,m.material.color?.toArray(),
    m.instanceColor?.array.slice(),triangles(m)]);
  for(const mode of ['daylight','night','original','dusk','daylight']){
    high.setLighting(mode);low.setLighting(mode);
    const before=profile(high);
    high.setHigh(false);assert.deepEqual(profile(high),profile(low));
    low.setHigh(true);assert.deepEqual(profile(low),before);
    high.setHigh(true);assert.deepEqual(profile(high),before);
    low.setHigh(false);
  }
  const panes=low.getObjectByName('Campus window planes');
  const colors=new Set();
  for(const mode of ['daylight','night','original','dusk']){
    low.setLighting(mode);
    colors.add(panes.instanceColor.array.join(','));
  }
  assert.equal(colors.size,4);
}));
