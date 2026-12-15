const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Vector3,Group}=require('../dist/vendor/three.module.min.js');
const {tubeSize,vialSize,mouth,fillHeight}=require('../dist/bench-vessels.js');
const {capacity}=require('../dist/free-bench.js');

test('rack and vial dimensions reflect the relative volume, with headroom at capacity',()=>{
  const volume=(r,s)=>Math.PI*(r*s.radial)**2*s.fill*s.vertical;
  const ratio=volume(.143,tubeSize)/volume(.09,vialSize);
  assert.ok(Math.abs(ratio-capacity.tube/capacity.vial)<.1);
  assert.ok(tubeSize.rim*tubeSize.vertical<.32);
  assert.ok(vialSize.rim*vialSize.vertical<.19);
  for(const [size,max] of [[tubeSize,capacity.tube],[vialSize,capacity.vial]]){
    assert.ok(fillHeight(max,max,size.fill)+.014<size.rim);
    assert.equal(fillHeight(max/2,max,size.fill),size.fill/2);
  }
  assert.equal(fillHeight(500000,capacity.waste,.305),.1525);
  assert.equal(fillHeight(2830,capacity.waste,.305)<.001,true);
});

test('both pipette and pour target the transformed rim, including mixer tilt',()=>{
  for(const size of [tubeSize,vialSize]){
    const pivot=new Group(),body=new Group();
    pivot.add(body);pivot.position.set(.2,1.3,.5);
    body.position.y=-.12;body.scale.set(size.radial,size.vertical,size.radial);
    const h=size.rim*size.vertical-.12;
    for(const theta of [0,.1,-.1]){
      pivot.rotation.z=theta;
      const point=mouth({size,body},new Vector3());
      assert.ok(point.distanceTo(new Vector3(.2-h*Math.sin(theta),1.3+h*Math.cos(theta),.5))<1e-10);
    }
  }
});

test('compact rack keeps both glass axes individually selectable from either side',()=>{
  const {Ray}=require('../dist/vendor/three.module.min.js');
  const {tubeX,nearestTube}=require('../dist/bench-vessels.js');
  const rack=new Group();
  rack.position.set(-.77,1.063,.31);
  assert.equal(tubeX.control,-tubeX.spike);
  assert.ok(tubeX.spike-tubeX.control>.28&&tubeX.spike-tubeX.control<.5);
  for(const [key,x] of Object.entries(tubeX)){
    for(const dx of [-2,0,2])for(const offset of [-.05,0,.05]){
      const eye=new Vector3(dx,2,3);
      const aim=rack.localToWorld(new Vector3(x+offset,.3,0));
      const ray=new Ray(eye,aim.sub(eye).normalize());
      assert.equal(nearestTube(ray,rack,new Vector3()),key);
    }
  }
});
