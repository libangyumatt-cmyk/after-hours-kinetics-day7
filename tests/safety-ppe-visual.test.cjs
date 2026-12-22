const assert=require('node:assert/strict');
const {test}=require('node:test');

test('PPE only appears in the second comparison pass and catches exactly seven drops',async()=>{
  const T=await import('../dist/vendor/three.module.min.js');
  const {makeSafetyPartner}=await import('../dist/safety-partner.js');
  const V=(...xyz)=>new T.Vector3(...xyz),root=new T.Group();
  const std=color=>new T.MeshStandardMaterial({color});
  const add=(geo,m,x,y,z,parent)=>{const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj;};
  const actor=makeSafetyPartner({
    V,std,box:(w,h,d,m,x,y,z,parent)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,parent),
    tube:(r,h,m,x,y,z,parent)=>add(new T.CylinderGeometry(r,r,h),m,x,y,z,parent),
    ring:(r,d,m,x,y,z,parent)=>add(new T.TorusGeometry(r,d),m,x,y,z,parent)
  },root);
  const objects=name=>root.getObjectByName(name);
  const coat=objects('Demo only: lab coat'),goggles=objects('Demo only: splash goggles');
  const raw=['bare torso','bare face'].map(r=>objects('Demo deposits: '+r));
  const barriers=['coat','goggles'].map(r=>objects('Demo deposits: '+r));
  const uncovered=objects('Demo deposits: exposed base'),spray=objects('Demo only: inert spray');
  const frame=(extra)=>actor.frame({location:[-1.22,2.65],progress:.6,t:1,action:'splash',tracking:true,...extra},null,1);
  function assertVisible(groups){
    const view=V(-.54,1.805,4.22),visibleMeshes=[];
    root.updateMatrixWorld(true);
    root.traverseVisible(m=>{if(m.isMesh&&(!m.material.transparent||m.material.opacity>.55))visibleMeshes.push(m);});
    for(const group of groups)for(const drop of group.children.filter((_,i)=>i%3===0)){
      const d=drop.getWorldPosition(V(0,0,0)).sub(view).normalize();
      const hit=new T.Raycaster(view,d).intersectObjects(visibleMeshes,false)[0];
      assert.ok(group.children.includes(hit?.object),group.name+' must be visible from the initial view');
    }
  }
  for(const id of [201,202,203,204,206,207,208,209,211]){
    frame({id,ppeProtected:true,ppeImpact:true});
    assert.ok([coat,goggles,...raw,...barriers,uncovered,spray].every(o=>!o.visible));
  }
  frame({id:210,progress:.48});
  assert.ok(spray.visible);
  assert.equal(spray.children.length,8);
  assert.ok([coat,goggles,...raw,...barriers,uncovered].every(o=>!o.visible));
  frame({id:210,ppeImpact:true});
  assert.ok([...raw,uncovered].every(o=>o.visible));
  assert.ok([coat,goggles,...barriers,spray].every(o=>!o.visible));
  assert.equal([...raw,uncovered].reduce((n,g)=>n+g.children.length/3,0),8);
  assertVisible([...raw,uncovered]);
  frame({id:210,ppeProtected:true});
  assert.ok([coat,goggles].every(o=>o.visible));
  assert.ok([...raw,...barriers,uncovered].every(o=>!o.visible));
  frame({id:210,ppeProtected:true,ppeImpact:true,done:true});
  assert.ok([coat,goggles,...barriers,uncovered].every(o=>o.visible));
  assert.ok([...raw,spray].every(o=>!o.visible));
  assert.equal(barriers.reduce((n,g)=>n+g.children.length/3,0),7);
  assert.equal(uncovered.children.length/3,1);
  assertVisible([...barriers,uncovered]);
  actor.readyForNewRun();
  assert.ok([coat,goggles,...raw,...barriers,uncovered,spray].every(o=>!o.visible));
});
