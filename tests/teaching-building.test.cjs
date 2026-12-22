const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const loader=import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('dist/building-layout.js')).toString('base64'));
const near=(x,y,msg)=>assert.ok(Math.abs(x-y)<.075,msg??[x,y].join(' vs '));
function driver(B,start,options){
  let pos={...start};
  function straight(x,z){
    const dx=x-pos.x,dz=z-pos.z;
    if(Math.hypot(dx,dz)<.00001)return pos;
    pos=B.stepBuilding(pos,{x:dx,z:dz},'forward',Math.hypot(dx,dz)/2.06,options);return pos;
  }
  return {straight,get p(){return pos;}};
}
test('Room 03 corridor, both public rooms and return via the automatic doorway',async()=>{
  const B=await loader, b=B.building, y=b.floorY+b.eye;
  const d=driver(B,{x:5.32,z:4.30,y},{labDoorOpen:true});
  near(d.straight(9.92,4.30).x,9.92);
  near(d.straight(10.50,4.88).z,4.88);
  near(d.straight(10.50,7.58).z,7.58);
  near(d.straight(10.50,5.00).z,5);
  near(d.straight(15.30,5.00).x,15.30);
  near(d.straight(15.30,8.55).z,8.55);
  assert.ok(d.straight(15.30,10.3).z<9.4,'desktop blocks passage');
  d.straight(15.30,5);
  d.straight(5.48,4.30);
  near(d.straight(5.222,4.30).x,5.222);
  const n=driver(B,{x:5.37,z:5.14,y},{labDoorOpen:true});
  assert.ok(n.straight(4.91,5.14).x>=5.27,'solid wall remains not a portal');
});
test('wider staff spine gives room at the turn and keeps both doors accessible',async()=>{
  const B=await loader,b=B.building,s=B.serviceSpine,y=b.floorY+b.eye;
  assert.ok(s.rooms-s.north>1.68&&s.east-s.partition>1.24);
  const d=driver(B,{x:14.05,z:3.17,y},{});
  near(d.straight(14.05,-2.40).z,-2.40);
  near(d.straight(6.59,-2.40).x,6.59);
  near(d.straight(6.59,-1.43).z,-1.43);
  near(d.straight(6.59,.20).z,.20);
  near(d.straight(6.59,-2.30).z,-2.30);
  near(d.straight(10.92,-2.30).x,10.92);
  near(d.straight(10.92,.18).z,.18);
  near(d.straight(10.92,-2.30).z,-2.30);
  near(d.straight(14.70,-2.30).x,14.70);
  near(d.straight(14.70,3.17).z,3.17);
  const n=driver(B,{x:12.1,z:-2.21,y},{});
  assert.ok(n.straight(12.10,-3.22).z>s.north);
  assert.ok(n.straight(12.10,.12).z<s.rooms);
});
test('East stair turns 180° at one shared landing, with continuous motion and no direct shortcut',async()=>{
  const B=await loader, b=B.building, y=b.floorY+b.eye, low=b.lowerY+b.eye;
  const turn=b.eastStair.middleY+b.eye;
  const d=driver(B,{x:17.77,z:4.65,y},{});
  const half=d.straight(17.77,.22);
  assert.ok(half.y<y-.6&&half.y>turn+.65);
  assert.ok(d.straight(19.32,.22).x<18.45,'guardrail space between flights is never traversable');
  d.straight(17.77,.22);
  near(d.straight(17.77,-2.87).y,turn);
  near(d.straight(19.28,-2.87).x,19.28);
  near(d.p.y,turn);
  const other=d.straight(19.28,.28);
  assert.ok(other.y<turn-.65&&other.y>low+.60);
  near(d.straight(19.28,4.36).y,low);
  near(d.p.z,4.36);
  near(d.straight(19.28,-2.87).y,turn);
  near(d.straight(17.77,-2.87).x,17.77);
  near(d.straight(17.77,4.28).y,y);
  const wrong=driver(B,{x:19.28,z:3.05,y},{});
  assert.ok(wrong.straight(19.28,-2.69).z>2.43,'upper lobby cannot enter the lower flight through a wall');
});
test('the lift opens into the full teaching lobby and the ground waiting lounge has no hidden side wall',async()=>{
  const B=await loader, b=B.building, y=b.floorY+b.eye, low=b.lowerY+b.eye;
  const d=driver(B,{x:12.9,z:3.1,y},{});
  near(d.straight(16.60,3.10).x,16.60);
  near(d.straight(18.18,3.10).x,18.18);
  const e=driver(B,{x:13.33,z:3.03,y:low},{});
  near(e.straight(13.33,1.47).z,1.47);
});

test('West stair leads outside and players can walk around to the entrance',async()=>{
  const B=await loader, b=B.building, y=b.floorY+b.eye, low=b.lowerY+b.eye;
  const d=driver(B,{x:7.40,z:4.85,y},{entryOpen:true});
  near(d.straight(7.40,13.36).y,low);near(d.p.z,13.36);
  near(d.straight(21.45,13.36).x,21.45);
  near(d.straight(21.45,4.49).z,4.49);
  near(d.straight(18.85,4.49).x,18.85);
  const closed=driver(B,{x:21.04,z:4.49,y:low},{entryOpen:false});
  assert.ok(closed.straight(18.9,4.49).x>=20.46,'closed outer door blocks crossing');
});
test('Lift entrance is bidirectional, only when the correct landing doors are open',async()=>{
  const B=await loader, b=B.building, y=b.floorY+b.eye, low=b.lowerY+b.eye;
  const closed=driver(B,{x:15.95,z:2.84,y},{lift:{floor:1,door:1}});
  assert.ok(closed.straight(15.95,1.47).z>2.32);
  const match=driver(B,{x:15.95,z:3.97,y},{lift:{floor:2,door:1}});
  near(match.straight(15.95,1.42).z,1.42);
  assert.deepEqual(B.elevatorZone(match.p),{floor:2,inside:true});
  const bottom=driver(B,{x:15.95,z:1.42,y:low},{lift:{floor:1,door:1}});
  near(bottom.straight(15.95,3.97).z,3.97);
  assert.ok(!B.elevatorZone(bottom.p));
});
test('Both visible lift door leaves stay centered on their physical landings',()=>{
  const {execFileSync}=require('node:child_process');
  const tmp=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'afterhours-mesh-'));
  fs.writeFileSync(tmp+'/package.json','{"type":"module"}');
  const files=['building-layout.js','teaching-building.js','instrument-lockers.js','building-entry.js','exterior.js','east-stair.js','vendor/three.module.min.js','vendor/three.core.min.js','vendor/geometry-utils.js'];
  fs.mkdirSync(tmp+'/dist/vendor',{recursive:true});
  for(const f of files)fs.copyFileSync('dist/'+f,tmp+'/dist/'+f);
  try{execFileSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict';
    import * as T from './dist/vendor/three.module.min.js';
    import {building as b,serviceSpine as service} from './dist/building-layout.js';
    import {mountTeachingBuilding} from './dist/teaching-building.js';
    const world=new T.Scene();
    const mesh=(shape,m,x,y,z,g=world)=>{
      const v=new T.Mesh(shape,m);v.position.set(x,y,z);g.add(v);return v;
    };
    const std=(color,metalness=0,roughness=.7,opts={})=>new T.MeshStandardMaterial({color,metalness,roughness,...opts});
    const flat=(color,opts={})=>new T.MeshBasicMaterial({color,...opts});
    const box=(w,h,d,m,x,y,z,g)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,g);
    const plane=(w,h,m,x,y,z,g)=>mesh(new T.PlaneGeometry(w,h),m,x,y,z,g);
    const tex=()=>new T.Texture(), gray=std(0xbcbac2);
    const tube=(r,h,m,x,y,z,g)=>mesh(new T.CylinderGeometry(r,r,h),m,x,y,z,g);
    const rod=(a,c,r,m,g)=>tube(r,1,m,...a,g);
    const label=(w,h,title,sub,color,paper,x,y,z,g)=>plane(w,h,flat(0xffffff),x,y,z,g);
    const wing=mountTeachingBuilding({world,mesh,box,plane,tex,std,flat,label,tube,rod,bone:gray,steel:gray,silver:gray,black:gray,charcoal:gray,darkSteel:gray,lilac:gray});
    const widescreen=world.getObjectByName('Computation room shared display');
    assert.ok(widescreen&&widescreen.geometry.parameters.width>3.4);
    assert.ok(widescreen.geometry.parameters.height>1.4);
    assert.ok(widescreen.position.x>16&&widescreen.position.z>6.18&&widescreen.position.z<6.5);
    assert.ok(widescreen.position.x-widescreen.geometry.parameters.width/2>15.90,'does not overlap the doorway');
    const cabinets=world.getObjectByName('Instrument room wall cabinets');
    assert.equal(cabinets.children.length,3);
    const locks=wing.instrumentStorage;
    wing.frame(true,{x:12.3,y:1.805,z:.72},0,0,false);
    for(const [i,casework] of cabinets.children.entries()){
      const hinge=casework.getObjectByName('Instrument cabinet door');
      assert.equal(hinge.children.filter(m=>m.material.transparent).length,1);
      locks.swing('instrument:'+(i*4),1);
      assert.ok(hinge.rotation.y<-1.4);
      assert.ok(cabinets.children.filter(n=>n.getObjectByName('Instrument cabinet door').rotation.y!==0).length===1);
      locks.swing('instrument:'+(i*4),0);
    }
    world.updateMatrixWorld(true);
    const itemRay=new T.Raycaster(new T.Vector3(12.3,1.66,.72),new T.Vector3(1,0,0));
    const item=itemRay.intersectObject(cabinets,true).find(hit=>!hit.object.material.transparent);
    assert.ok(item&&item.point.x>service.partition-.16&&item.point.x<service.partition,'clear glass reveals the case instead of an opaque cabinet body');
    for(const [column,z] of [-.18,.72,1.62].entries()){
      for(const [row,y] of [.34,.77,1.21,1.71].entries()){
        const ray=new T.Ray(new T.Vector3(12.3,1.805,z),new T.Vector3(service.partition-.33-.352-12.3,y-1.805,0).normalize());
        assert.equal(locks.target(ray).slot,'instrument:'+(column*4+row));
      }
    }
    const corridor=new T.Ray(new T.Vector3(12.3,1.6,3.14),new T.Vector3(1,0,-.8).normalize());
    assert.equal(locks.target(corridor),null);
    assert.equal(locks.target(new T.Ray(new T.Vector3(14.3,1.66,.72),new T.Vector3(-1,0,0))),null);
    // The widened doorway has no left-side wall slicing through its opening.
    const side=new T.Raycaster(new T.Vector3(service.partition+.22,1.6,3),new T.Vector3(0,0,-1));
    assert.ok(side.intersectObjects(world.children,true).every(h=>h.distance>.72),
      'clear through the wider service opening');
    const poses=level=>{
      world.updateMatrixWorld(true);
      const g=world.getObjectByName('Lift landing '+level);
      assert(g,'missing visible landing');
      return g.children.map(leaf=>leaf.getWorldPosition(new T.Vector3()));
    };
    function verify(level,open){
      const [l,r]=poses(level), center=(l.x+r.x)/2;
      assert.ok(Math.abs(center-b.lift.cx)<1e-8,'door is in the lab rather than at its shaft');
      assert.ok(l.x>14&&r.x<18);
      assert.equal(l.z,b.lift.z1);assert.equal(r.z,b.lift.z1);
      assert.equal(l.y,level===1?b.lowerY:b.floorY);
      assert.equal(r.y,l.y);
      assert.ok(open?r.x-l.x>2.2:r.x-l.x<1.0);
    }
    verify(1,false);verify(2,false);
    const p={x:b.lift.cx,y:b.floorY+b.eye,z:2.67};
    assert(wing.act(2,p,100));
    for(let i=1;i<=12;i++)wing.frame(true,p,100+i*60,60,false);
    verify(1,false);verify(2,true);
    // Ride both ways. Verify the door interlock, the actual moving camera
    // height, and the landing leaves once the controller settles.
    const rider={...p,z:b.lift.cz};
    let now=1000;
    for(const floor of [1,2]){
      assert(wing.act(floor,rider,now));
      assert(!wing.act(3-floor,rider,now+15));
      const from=rider.y;
      for(let i=1;i<=60;i++){
        now+=60;
        const state=wing.frame(true,rider,now,60,false);
        if(state.rideY!==undefined)rider.y=state.rideY;
        if(i===24){
          assert(wing.status.moving&&wing.status.door===0);
          assert(Math.abs(rider.y-from)>.5&&Math.abs(rider.y-from)<3.7);
        }
      }
      assert.equal(wing.status.floor,floor);
      assert.equal(wing.status.door,1);
      assert(Math.abs(rider.y-(floor===1?b.lowerY:b.floorY)-b.eye)<.0001);
      verify(1,floor===1);verify(2,floor===2);
    }
    const atDoor={x:21.03,y:b.lowerY+b.eye,z:b.entryZ};
    function settle(p){for(let i=0;i<10;i++)wing.frame(true,p,now+=50,50,false);}
    settle({...atDoor,y:b.floorY+b.eye});assert(!wing.entryOpen());
    settle(atDoor);assert(wing.entryOpen());
    settle({...atDoor,x:19.02});assert(wing.entryOpen());
    settle({...atDoor,x:17.1});assert(!wing.entryOpen());
    settle({...atDoor,x:19.55});assert(wing.entryOpen());
  `],{cwd:tmp,stdio:['ignore','pipe','inherit']});}
  finally{fs.rmSync(tmp,{recursive:true,force:true});}
});

test('the coat panel is wall-mounted and does not narrow the central corridor',async()=>{
  const B=await loader,b=B.building,c=B.coatMount,y=b.floorY+b.eye;
  assert.ok(Math.abs(c.boardZ-c.depth/2-c.wallFace)<.004);
  assert.ok(Math.abs(c.railZ-(c.boardZ+c.depth/2))<.010);
  const d=driver(B,{x:5.44,z:3.23,y},{labDoorOpen:true});
  near(d.straight(8.40,3.23).x,8.40);
  const e=driver(B,{x:c.x,z:3.23,y},{});
  assert.ok(e.straight(c.x,2.61).z>=2.91,'coat padding is limited to the wall');
});

test('Ground lobby planters, relief and lift approach have separate clearances',async()=>{
  const B=await loader,b=B.building,y=b.lowerY+b.eye;
  for(const x of [10.11,12.23,16.10]){
    const p=driver(B,{x,y,z:8.4},{});
    assert.ok(p.straight(x,10.28).z<9.54);
  }
  const d=driver(B,{x:12,y,z:8.42},{});
  assert.ok(d.straight(7.6,8.42).x>=8.99);
  near(d.straight(18,8.42).x,18);
  near(d.straight(15.95,3.12).z,3.12);
  assert.deepEqual(B.elevatorZone(d.p),{floor:1,inside:false});
});
