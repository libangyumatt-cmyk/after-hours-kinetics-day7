const test=require('node:test');
const assert=require('node:assert/strict');

test('raised salt rig tracks the contact in screen pixels and keeps the bowl, grip and rain in reach',async()=>{
  const T=await import('../dist/vendor/three.module.min.js');
  const {scoopRig}=await import('../dist/scoop-rig.js');
  for(const [w,h] of [[350,510],[390,844],[320,720],[800,560],[1330,578]]){
    const camera=new T.PerspectiveCamera(w/h<.92?55:49,w/h,.07,75);
    camera.position.set(.2,1.82,1.7);camera.rotation.set(-.37,.85,0,'YXZ');
    camera.updateMatrixWorld();
    const canvas={clientWidth:w,clientHeight:h,getBoundingClientRect:()=>({left:0,top:0,width:w,height:h})};
    const [jar,powder,rain,scoop,dose,service]=Array.from({length:6},()=>new T.Group());
    service.rotation.y=Math.PI;service.add(jar,scoop);
    jar.add(powder,rain);scoop.add(dose);
    for(let i=0;i<10;i++)rain.add(new T.Group());
    const rig=scoopRig({jar,powder,rain,scoop,dose,scoopHome:new T.Vector3()},service,camera,canvas);
    const project=(part,x,y=0,z=0)=>{
      const p=part.localToWorld(new T.Vector3(x,y,z)).project(camera);
      assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1);
      return [(p.x+1)*w/2,(1-p.y)*h/2];
    };
    const draw=(dose,now=0,snap=true,preview=0)=>
      rig.draw({scoop:'hand',dose,drawn:dose},now,snap,preview,null,1,0,0,null);
    draw(0);
    const [cx,cy]=project(jar,0);
    assert.ok(cx/w>=.5&&cx/w<=(w/h<1?.60:.671));
    assert.ok(Math.abs(cy/h-.67)<.001);
    const [bx,by]=project(scoop,-.109);
    assert.ok(bx/w<(w/h<1?.73:.76)&&by/h<.68);
    for(const y of [-.015,.015])for(const z of [-.025,.025])project(scoop,.182,y,z);
    draw(0,0,true,2);
    project(scoop,-.109);
    assert.ok(jar.worldToLocal(scoop.localToWorld(new T.Vector3(-.109,0,0))).y<0);
    draw(1);
    const lip=jar.getWorldPosition(new T.Vector3()).applyMatrix4(camera.matrixWorldInverse);
    assert.ok(Math.abs(lip.z+.30)<1e-6);
    const px=jar.scale.x*h/(-2*lip.z*Math.tan(camera.fov*Math.PI/360));
    assert.ok(px>1.28*Math.min(w*.77,h*.92,520));
    const [x,y]=project(scoop,-.109);
    assert.ok(x/w<(w/h<1?.65:.722)&&y/h<.65);
    const [sx,sy]=project(scoop,.08);
    assert.ok(rig.pick({clientX:sx,clientY:sy+19,pointerType:'touch'},true));
    assert.ok(!rig.pick({clientX:0,clientY:0,pointerType:'touch'},true));
    for(const dy of [5,13,22]){
      rig.stroke(dy);draw(1);
      const [left,top]=project(scoop,-.109);
      assert.ok(Math.abs(left-x)<7&&Math.abs(top-y-dy)<4);
      assert.ok(!rain.visible&&powder.position.y<-.06);
    }
    rig.release();
    const now=performance.now();
    draw(.9,now+115,false);
    assert.ok(rain.visible);
    for(const grain of rain.children){
      const {x,y,z}=grain.position;
      assert.ok(grain.visible&&Math.hypot(x,z)<.1&&y<.13&&y>-.09);
    }
    rig.stroke(null);draw(.9,now+400,false);
    assert.ok(!rain.visible);
    assert.deepEqual(project(scoop,-.109),[x,y]);
    camera.position.z-=1;camera.rotation.x+=.3;camera.updateMatrixWorld();
    draw(.9,now+440,false);
    const [u,v]=project(scoop,-.109);
    assert.ok(Math.abs(u-x)+Math.abs(v-y)<1e-6);
  }
});
