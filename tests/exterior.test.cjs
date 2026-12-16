const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../dist/vendor/three.module.min.js');
const {standingY}=require('../dist/lab-walk.js');
const {buildExterior,courtyardWindow:pane}=require('../dist/exterior.js');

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
  const [blocks,trees]=outside.children;
  const matrix=new T.Matrix4(),point=new T.Vector3();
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
    let lights=0,leaves=0;
    for(let i=0;i<blocks.count;i++){
      if(blocks.instanceColor.getX(i)>.5&&throughPane(blocks,i)&&matrix.elements[0]>.15)lights++;
    }
    for(let i=0;i<trees.count;i++)if(throughPane(trees,i))leaves++;
    assert.ok(lights>=8,`Only ${lights} lit windows clear the frame at z=${eye.z}`);
    assert.ok(leaves>=2,`Only ${leaves} tree crowns clear the frame at z=${eye.z}`);
  }
}));

test('saved lighting modes and a missing or invalid preference',()=>{
  for(const name of ['dusk','original','daylight'])assert.equal(lightingMode(name),name);
  for(const bad of [null,undefined,'','day','Dusk'])assert.equal(lightingMode(bad),'original');
});

test('day uses brighter colours on the same courtyard and restores the exact evening sky and colours',()=>withSky(outside=>{
  const [blocks,trees,sky]=outside.children;
  const nightSky=sky.material.map;
  const meshes=[blocks,trees],night=meshes.map(m=>m.instanceColor.array.slice());
  const positions=meshes.map(m=>m.instanceMatrix.array.slice());
  const total=a=>a.reduce((sum,c)=>sum+c,0);
  let daySky;
  for(let pass=0;pass<3;pass++){
    outside.setDaylight(true);
    daySky??=sky.material.map;
    assert.notEqual(daySky,nightSky);
    assert.equal(sky.material.map,daySky);
    meshes.forEach((m,i)=>{
      assert.equal(m,outside.children[i]);
      assert.deepEqual(m.instanceMatrix.array,positions[i]);
      assert.ok(total(m.instanceColor.array)>total(night[i]));
    });
    outside.setDaylight(false);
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
