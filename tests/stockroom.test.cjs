const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../dist/vendor/three.module.min.js');
const {catalog,inventory,axis,walkAisle,approach,pitch,rowX,reachable,gapHalf,rackWidth,rackDepth,start,previewX,arrivalX,enteringDoor,viewOf,shelfPitch,shelfFov,waypoints,bottleRadius}=require('../dist/stock-catalog.js');
const {buildStore}=require('../dist/stock-shelves.js');

test('the starter catalog has sixteen distinct shelf addresses and a reversible one-hand checkout',()=>{
  const c=catalog(),s=inventory(c);
  assert.equal(c.shelves.length,16);
  assert.equal(c.bottles.length,64);
  assert.equal(new Set(c.shelves.map(f=>f.code)).size,16);
  const [a]=c.find('GLUcOSE'),[b]=c.find('niAcIn');
  assert.equal(a.shelf.code,'05L');
  assert.equal(b.shelf.code,'08R');
  assert.equal(c.find('03r').length,4);
  assert.deepEqual(c.find('unlisted'),[]);
  assert.equal(s.exchange(),false);
  assert.equal(s.take({...a}),false);
  assert.ok(s.take(a));assert.ok(!s.present(a));
  assert.ok(!s.take(b));assert.ok(!s.putBack(b));
  assert.ok(s.exchange());assert.equal(s.tray,a);assert.ok(!s.take(a));
  assert.ok(s.take(b));assert.ok(!s.exchange());
  assert.equal(s.tray,a);assert.equal(s.hand,b);
  assert.ok(s.putBack(b));assert.ok(s.exchange());assert.ok(s.putBack(a));
  assert.ok(!s.putBack(a));assert.ok(c.bottles.every(s.present));
});

test('an uneven final row and 10,003 entries need no reserved empty bottle slots',()=>{
  const c=catalog([['A',...Array.from({length:10000},(_,i)=>'Item '+i)],['Other','Last','Last B','Last C']]);
  assert.equal(c.bottles.length,10003);assert.equal(c.shelves.length,2501);
  assert.equal(c.find('Last C')[0].shelf.items.length,3);
  assert.equal(c.sections,157);
  assert.equal(c.count,2);assert.equal(c.end,catalog().end);
  for(const shelf of c.shelves){
    assert.ok(c.select(shelf.section));
    assert.equal(c.at(shelf.bay,shelf.side,shelf.tier),shelf);
    assert.equal(shelf.x,rowX(shelf.bay));assert.ok([0,1].includes(shelf.bay));
    shelf.items.forEach((v,i)=>assert.equal(v.shelf.items[i],v));
  }
  assert.ok(!c.select(-1)&&!c.select(157));assert.equal(c.section,156);
  assert.equal(c.find('').length,5);
  const item=c.find('Item 9999')[0];
  assert.equal(item.shelf.section,156);
  assert.ok(c.select(0));assert.equal(c.find('Item 9999')[0],item);
  c.setRows(4);
  assert.ok(c.select(item.shelf.section));
  assert.equal(c.at(item.shelf.bay,item.shelf.side,item.shelf.tier),item.shelf);
});

function storeScene(c,s){
  const world=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.07,75);
  // Use the actual meshes and scene graph, with a text-only stand-in for Canvas.
  const obj=(geometry,mat,x,y,z,g)=>{
    const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);g.add(m);return m;
  };
  const surface={fillRect(){},fillText(){}},metal=new T.MeshBasicMaterial();
  const h={world,put:obj,tex:(width,height)=>new T.Texture({width,height,getContext:()=>surface}),
    box:(w,h,d,...args)=>obj(new T.BoxGeometry(w,h,d),...args),
    plane:(w,h,...args)=>obj(new T.PlaneGeometry(w,h),...args),
    std:()=>metal,flat:()=>metal,steel:metal,silver:metal,darkSteel:metal};
  const infill=new T.Group();
  const room=buildStore(h,c,s,infill);
  return {room,world,camera,infill};
}

test('the real Three.js shelf pool reuses slots across remote jumps and restores a missing bottle',()=>{
  const c=catalog([['Collection',...Array.from({length:9003},(_,i)=>'Bottle '+i)]]);
  const s=inventory(c),{room,world,camera,infill}=storeScene(c,s);
  const {firstContact}=require('../dist/bench-placement.js');
  const sample=c.bottles[0];
  s.take(sample);s.place({x:.31,y:1.059,z:.59},0);room.placeModels();
  room.draw(true,false,0,null,camera);
  world.updateMatrixWorld();
  const cast=new T.Raycaster(new T.Vector3(.31,1.21,1.3),new T.Vector3(0,0,-1));
  assert.equal(firstContact(cast,world)?.reagent,sample);
  s.lift(sample);s.putBack(sample);room.placeModels();
  assert.equal(firstContact(cast,world),null);
  const draw=section=>{
    assert.ok(c.select(section));
    room.draw(true,true,1,null,camera);
    const names=[];
    world.traverseVisible(o=>{if(o.isInstancedMesh)names.push(o.parent.position.x);});
    assert.deepEqual(names,[rowX(0),rowX(1)]);
    assert.equal(room.surfaces.length,133);
    const mounted=room.surfaces.map(o=>o.userData.item).filter(Boolean);
    assert.equal(mounted.length,c.bottles.slice(section*64,section*64+64).length);
    assert.ok(mounted.every(item=>item.shelf.section===section));
  };
  const last=c.bottles.at(-1);
  draw(last.shelf.section);assert.ok(s.take(last));
  for(const section of [0,30,109,1,last.shelf.section])draw(section);
  const slot=room.surfaces.find(o=>o.userData.item===last);
  assert.ok(slot);
  const bodies=()=>slot.parent.children.filter(g=>g.isGroup&&g.visible).length;
  assert.equal(bodies(),2);
  assert.ok(s.putBack(last));draw(last.shelf.section);assert.equal(bodies(),3);
  room.draw(false,false,0,null,camera);assert.ok(infill.visible&&!room.facade.visible);
  world.traverseVisible(o=>assert.ok(!o.isInstancedMesh));
});

test('entry joins the east aisle before the aperture and internal walking respects both shelf fronts',()=>{
  const c=catalog();
  for(const origin of [{x:.79,z:3.91},{x:-4.22,z:1},{x:-1,z:-1.6},{x:4.25,z:3}]){
    const path=approach(origin);
    assert.deepEqual(path.slice(-2),[[previewX,axis],[arrivalX,axis]]);
    let {x,z}=origin;
    for(const [tx,tz] of path){
      for(let i=0;i<=60;i++){
        const px=x+(tx-x)*i/60,pz=z+(tz-z)*i/60;
        assert.ok(!(Math.abs(px)<3.73&&pz<1.61&&pz>(px<1.2?-1.09:-.44)));
      }
      x=tx;z=tz;
    }
  }
  const {stepInLab,eastStop}=require('../dist/lab-walk.js');
  for(const yaw of [0,Math.PI]){
    const outward=yaw===0?[-1,0]:[1,0];
    const gaze={x:Math.cos(yaw),z:0};
    let pose={x:start+.45,z:axis+.52};
    for(let i=0;i<100&&!pose.outside;i++){
      pose=walkAisle({...pose,yaw},outward,.1,c.layout);
      assert.ok(pose.x>=eastStop&&pose.x<=c.end-.42&&Math.abs(pose.z-axis)<=.530001);
    }
    assert.ok(pose.outside&&pose.x===eastStop);
    assert.ok(!enteringDoor(pose,gaze,outward));
    assert.ok(stepInLab(pose,gaze,outward,.1).x<eastStop);
    const inward=[-outward[0],0];
    assert.ok(enteringDoor(pose,gaze,inward));
    assert.ok(!enteringDoor({...pose,z:axis+.75},gaze,inward));
    assert.ok(!enteringDoor(pose,gaze,[0,1]));
    assert.ok(!enteringDoor(pose,gaze,[inward[0]*.05,1])); // drift while passing the door
    assert.ok(!walkAisle({...pose,yaw},inward,.1,c.layout).outside);
  }
});

test('two physical pairs with four tiers each face the entrance across Z with a straight open centre',()=>{
  const c=catalog(),{room,world,camera}=storeScene(c,inventory(c));
  for(const [name,code] of [['Water','01L'],['Acetic acid','01R'],['Sodium hydroxide','02R'],['Catalase','03L'],['Curcumin','03R']])
    assert.equal(c.find(name)[0].shelf.code,code);
  room.draw(true,true,1,null,camera);
  world.updateMatrixWorld();
  const bodies=[];
  world.traverseVisible(o=>{
    if(!o.isInstancedMesh)return;
    const m=new T.Matrix4();
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
      const box=new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(m);
      assert.ok(box.max.z<axis-gapHalf+1e-5||box.min.z>axis+gapHalf-1e-5);
      const size=box.getSize(new T.Vector3());
      if(size.y>.35&&size.z>.9&&size.x>.3)bodies.push(box);
    }
  });
  assert.equal(bodies.length,4);
  assert.equal(c.sections,1);
  assert.deepEqual([...new Set(c.shelves.map(s=>s.x))],[rowX(0),rowX(1)]);
  assert.equal(room.surfaces.filter(o=>o.userData.item).length,64);
  for(const shelf of c.shelves){
    const box=bodies.find(b=>b.containsPoint(new T.Vector3(shelf.x,.36,shelf.z)));
    const size=box.getSize(new T.Vector3());
    assert.ok(Math.abs(size.z-rackWidth)<1e-5&&Math.abs(size.x-rackDepth)<1e-5);
    const [a,b]=shelf.items.map(item=>room.surfaces.find(s=>s.userData.item===item));
    const pa=a.getWorldPosition(new T.Vector3()),pb=b.getWorldPosition(new T.Vector3());
    assert.ok(Math.abs(pa.x-pb.x)<1e-5&&pb.z-pa.z>.35);
    assert.ok(a.getWorldDirection(new T.Vector3()).x<-.999);
    assert.equal(shelf.heading,0);
  }
});

for(const rows of [2,4,8])test(`all 64 bottles and shelf labels clear the joystick and neighbours with ${rows} row(s) per side`,()=>{
  const c=catalog(),{world,room,camera}=storeScene(c,inventory(c));
  c.setRows(rows);
  const ray=new T.Raycaster();
  for(const [width,height] of [[350,514],[390,844],[1230,508]]){
    camera.aspect=width/height;
    camera.fov=shelfFov(camera.aspect,c.layout);
    camera.updateProjectionMatrix();
    for(const shelf of c.shelves){
      if(c.section!==shelf.section||shelf.index===0){
        c.select(shelf.section);
        room.draw(true,true,1,null,camera);
        world.updateMatrixWorld();
      }
      const [x,z]=viewOf(shelf);
      camera.position.set(x,1.805,z);
      camera.rotation.set(shelfPitch(camera.aspect,c.layout),-Math.PI/2,0,'YXZ');
      camera.updateMatrixWorld();
      for(const item of shelf.items){
        const hit=room.surfaces.find(s=>s.userData.item===item);
        for(const [dy,front] of rows===8?[[0,0],[-.156,.221]]:[[0,0],[-.149,.211]]){
          const p=hit.getWorldPosition(new T.Vector3());
          p.y+=dy;p.x=shelf.x-front;p.project(camera);
          const px=(p.x+1)*width/2,py=(1-p.y)*height/2;
          assert.ok(px>10&&px<width-10&&py>60&&py<height-12,item.name);
          const radius=height===844?72:64;
          assert.ok(Math.hypot(px-(height===844?110:91),py-(height===844?731:424))>radius+8,item.name);
          ray.setFromCamera(p,camera);
          const picked=ray.intersectObjects(room.surfaces,false)[0];
          const info=picked?.object.userData;
          assert.equal((info.item||info.label)?.id,item.id,item.name);
        }
      }
    }
  }
});

for(const count of [2,4,8])test(`walk and collide with both sides of the ${count}-row cabinet`,()=>{
  const c=catalog(),{eastStop}=require('../dist/lab-walk.js');
  c.setRows(count);
  const {rowX}=c.layout;
  for(const side of [-1,0,1]){
    let p={x:eastStop,z:axis+side*.41};
    const walk=(f,s,n)=>{while(n--)p=walkAisle({...p,yaw:0},[f,s],.1,c.layout);};
    walk(1,0,110);assert.equal(p.x,c.end-.42);
    walk(-1,0,110);assert.ok(p.outside);
    if(!side)continue;
    for(let i=0;i<c.count;i++){
      p={x:viewOf(c.at(i,side,0))[0],z:axis};
      walk(0,side,9);assert.ok(Math.abs(p.z-axis)>1.1);
      walk(1,0,15);assert.ok(p.x<rowX(i)-rackDepth/2);
      walk(-1,0,15);
      assert.ok(p.x>(i?rowX(i-1)+rackDepth/2:start));
      walk(0,-side,count===8?8:9);assert.ok(Math.abs(p.z-axis)<.25);
      walk(1,0,Math.ceil((rowX(i)+.2-p.x)/.185));assert.ok(p.x>rowX(i));
    }
  }
});

for(const count of [2,4,8])test(`Find and exit follow the ${count}-row aisle without clipping`,()=>{
  const c=catalog();
  c.setRows(count);
  const {rowX,pitch}=c.layout;
  const views=c.shelves.map(s=>{
    const [x,z]=viewOf(s);
    assert.equal(z,s.z);
    assert.ok(x<s.x-.9&&x>s.x-pitch+.39);
    assert.ok(reachable({x,z},s,s));
    if(s.bay)assert.ok(!reachable({x:x-pitch,z},s,s));
    return [x,z];
  });
  for(const origin of [...views,[arrivalX,axis],[rowX(count-1),axis+.43]])
    for(const dest of [...views,[previewX,axis]]){
      let [x,z]=origin;
      const route=waypoints({x,z},dest);
      assert.deepEqual(route.at(-1),dest);
      for(const [px,pz] of route){
        for(let i=0;i<=60;i++){
          const sx=x+(px-x)*i/60,sz=z+(pz-z)*i/60;
          if(Math.abs(sz-axis)>.44)for(let j=0;j<c.count;j++)assert.ok(Math.abs(sx-rowX(j))>.389);
        }
        x=px;z=pz;
      }
    }
});

test('the front and hinges stay pinned as the same back travels and rails lengthen, then retract',()=>{
  const c=catalog(),{room,world,camera}=storeScene(c,inventory(c));
  camera.position.set(previewX,1.805,axis);
  const read=p=>{
    room.draw(true,true,p,null,camera);
    world.updateMatrixWorld();
    const back=world.getObjectByName('Sliding cabinet back');
    const rail=world.getObjectByName('Cabinet runners');
    const hinge=room.facade.children.find(o=>o.isGroup);
    const pull=back.children.find(o=>o.position.z===.104);
    const point=o=>o.getWorldPosition(new T.Vector3());
    const bays=[];world.traverseVisible(o=>{if(o.isInstancedMesh)bays.push(o);});
    return {back,rail,pull,x:point(back).x,length:rail.scale.x,width:rail.parent.scale.z,
      angle:hinge.rotation.y,pivot:point(hinge),front:point(room.front),count:bays.length};
  };
  const shallow=read(.26),mid=read(.79),full=read(1);
  for(const a of [mid,full]){
    assert.equal(a.back,shallow.back);
    assert.equal(a.pull,shallow.pull);
    assert.equal(a.rail,shallow.rail);
    assert.deepEqual(a.front,shallow.front);
    assert.deepEqual(a.pivot,shallow.pivot);
    assert.equal(a.angle,shallow.angle);
    assert.ok(Math.abs(a.length+start-a.x)<1e-6);
  }
  assert.equal(shallow.count,0);
  assert.ok(mid.count>0&&mid.count<full.count);
  assert.equal(full.count,2);
  assert.equal(shallow.x,start);assert.equal(full.x,c.end);
  assert.ok(mid.x>start+1&&mid.x<c.end-1);
  assert.ok(mid.width>shallow.width&&mid.width<=full.width);
  assert.equal(read(.26).x,shallow.x);
  assert.equal(read(0).angle,0);
});

test('multiple sealed bottles reserve real bench footprints and cannot be duplicated or swapped',()=>{
  const c=catalog(),s=inventory(c),[a,b]=c.bottles;
  const {fits,fitsGlass,homes}=require('../dist/bench-placement.js');
  const p={x:.097,y:1.059,z:1.23},q={x:-1.05,y:1.02,z:7.21};
  assert.ok(fitsGlass(p,bottleRadius)&&fitsGlass(q,bottleRadius));
  assert.ok(!fitsGlass({...homes.timer,y:1.059},bottleRadius));
  assert.ok(s.take(a)&&s.place(p,.345));
  assert.ok(!s.take(a)&&!s.present(a)&&!s.clear(p,.08));
  assert.ok(!fits('timer',p,homes,s.occupied()));
  assert.ok(s.take(b)&&!s.place({...p,x:p.x+.16},0)&&!s.lift(a));
  assert.equal(s.hand,b);
  assert.ok(s.place(q,.912));
  assert.equal(s.occupied().length,2);
  assert.equal(s.occupied()[0].x,p.x);
  assert.ok(s.lift(a)&&s.exchange()&&s.lift(b)&&s.putBack(b));
  assert.ok(s.present(b)&&!s.present(a)&&s.clear(p,.08));
  assert.ok(s.exchange()&&s.putBack(a)&&s.present(a));
});

test('switching among two, four and eight pairs preserves all 64 addresses and checked-out bottles',()=>{
  const c=catalog(),s=inventory(c),{room,camera,world}=storeScene(c,s);
  const initial=c.bottles.map(item=>[item,item.shelf,item.shelf.code]);
  const [hand]=c.find('Niacin'),[tray]=c.find('Agar'),[bench]=c.find('Water');
  assert.ok(s.take(bench)&&s.place({x:.042,y:1.059,z:.187},0));
  assert.ok(s.take(tray)&&s.exchange()&&s.take(hand));
  room.placeModels();
  const draw=()=>{
    room.draw(true,true,1,null,camera);
    world.updateMatrixWorld();
    const pairs=[];
    world.traverseVisible(o=>{if(o.isInstancedMesh)pairs.push(o.parent.position.x);});
    assert.deepEqual(pairs,Array.from({length:c.count},(_,i)=>c.layout.rowX(i)));
    assert.equal(room.surfaces.length,c.count===8?81:129+2*c.count);
    assert.equal(s.hand,hand);assert.equal(s.tray,tray);
    assert.equal(room.staged.children[0].userData.reagent,bench);
    const mounted=room.surfaces.map(o=>o.userData.item).filter(Boolean);
    assert.deepEqual(new Set(mounted),new Set(c.find('').flatMap(f=>f.items)));
    assert.equal(mounted.length,64);
    for(const f of c.find('')){
      assert.equal(c.at(f.bay,f.side,f.tier),f);
      assert.equal(f.x,c.layout.rowX(f.bay));
      const hit=room.surfaces.find(o=>o.userData.item===f.items[0]);
      const bodies=hit.parent.children.filter(o=>o.isGroup&&o.visible);
      assert.equal(bodies.length,f.items.filter(s.present).length);
    }
    return mounted;
  };
  assert.equal(draw().length,64);
  for(let i=0;i<3;i++){
    assert.ok(c.setRows(4));assert.equal(c.sections,1);
    assert.equal(draw().length,64);
    assert.equal(c.find('niacin')[0],hand);
    assert.equal(hand.shelf.bay,3);
    assert.ok(c.setRows(8));assert.equal(c.sections,1);
    assert.ok(Math.abs(c.end-22.53)<1e-8);
    assert.equal(draw().length,64);
    assert.equal(c.find('niacin')[0],hand);
    assert.equal(hand.shelf.bay,7);
    assert.equal(hand.shelf.side,1);
    assert.ok(!c.select(1)&&!c.setRows(1));
    assert.ok(!s.take(tray)&&!s.putBack(bench));
    assert.ok(c.setRows(2));assert.equal(c.sections,1);assert.equal(c.section,0);
    assert.ok(!c.select(1)&&!c.setRows(0)&&!c.setRows(3));
    draw();
    for(const [item,shelf,code] of initial){
      assert.equal(item.shelf,shelf);assert.equal(shelf.code,code);
    }
  }
  c.setRows(8);
  assert.ok(s.putBack(hand));assert.ok(s.exchange()&&s.putBack(tray));
  assert.ok(s.lift(bench)&&s.putBack(bench));
  assert.ok(c.bottles.every(s.present));
  for(const item of [hand,tray,bench]){
    c.select(item.shelf.section);
    assert.ok(c.at(item.shelf.bay,item.shelf.side,item.shelf.tier).items.includes(item));
  }
});

test('eight-row cabinet uses the original dimensions, unlined 2×2 shelves and travelling back',()=>{
  const c=catalog(),{room,world,camera}=storeScene(c,inventory(c));
  const oldEnd=c.end;
  c.setRows(8);
  const pose=p=>{
    room.draw(true,true,p,null,camera);
    const hinge=room.facade.children.find(o=>o.isGroup);
    return {x:world.getObjectByName('Sliding cabinet back').position.x,angle:hinge.rotation.y};
  };
  const first=pose(.26),mid=pose(.8),last=pose(1);
  world.updateMatrixWorld();
  const {layout}=c;
  assert.equal(layout.rackWidth,1.01);assert.equal(layout.pitch,1.88);
  assert.equal(shelfPitch(2,layout),-.031);assert.equal(shelfPitch(.46,layout),-.031);
  assert.equal(shelfFov(2,layout),57);
  assert.equal(c.shelves.length,16);assert.equal(c.sections,1);
  for(const shelf of c.shelves){
    const i=Math.floor(shelf.index/2);
    assert.ok(Math.abs(shelf.x-(8.43+1.88*i))<1e-6);
    assert.ok(Math.abs(shelf.z-axis-shelf.side*1.15)<1e-8);
    assert.deepEqual(viewOf(shelf),[shelf.x-1.38,shelf.z]);
    for(const item of shelf.items){
      const o=room.surfaces.find(o=>o.userData.item===item);
      const p=o.getWorldPosition(new T.Vector3());
      assert.ok(Math.abs(p.z-shelf.z-(item.slot%2 ? .231 : -.231))<1e-6);
      assert.ok(Math.abs(p.y-(item.slot<2?1.917:1.467))<1e-6);
      assert.ok(o.getWorldDirection(new T.Vector3()).x<-.999);
    }
  }
  assert.equal(first.x,start);assert.equal(first.angle,last.angle);
  assert.ok(first.x<mid.x&&mid.x<last.x&&last.x>oldEnd);
  assert.equal(last.x,c.end);
  assert.equal(pose(0).angle,0);
  let p={x:arrivalX,z:axis};
  for(let i=0;i<110;i++)p=walkAisle({...p,yaw:0},[1,0],.1,c.layout);
  assert.equal(p.x,c.end-.42);
  for(let i=0;i<110&&!p.outside;i++)p=walkAisle({...p,yaw:0},[-1,0],.1,c.layout);
  assert.ok(p.outside);
});

test('four transverse pairs each present two tiers of four, with no hidden pages',()=>{
  const c=catalog(),{room,world,camera}=storeScene(c,inventory(c));
  const shortEnd=c.end;
  c.setRows(4);
  room.draw(true,true,1,null,camera);
  world.updateMatrixWorld();
  assert.equal(c.sections,1);
  assert.equal(c.find('Water')[0].shelf.bay,0);
  assert.equal(c.find('Ascorbic acid')[0].shelf.bay,3);
  const seen=new Set();
  for(let i=0;i<4;i++)for(const side of [-1,1]){
    assert.equal(c.at(i,side,2),undefined);
    for(const tier of [0,1]){
      const shelf=c.at(i,side,tier);
      assert.equal(shelf.items.length,4);
      const points=shelf.items.map(item=>{
        seen.add(item);
        const hit=room.surfaces.find(o=>o.userData.item===item);
        assert.ok(hit.getWorldDirection(new T.Vector3()).x<-.999);
        return hit.getWorldPosition(new T.Vector3());
      });
      assert.ok(points.every(p=>Math.abs(p.x-(8.78+i*2.48-.018))<1e-6));
      assert.ok(points.every(p=>(p.z-axis)*side>gapHalf));
      assert.ok(points[3].z-points[0].z>1);
      assert.ok(points.every(p=>Math.abs(p.y-(tier?1.405:1.915))<1e-6));
    }
  }
  assert.equal(seen.size,64);
  const midEnd=c.end;
  assert.equal(world.getObjectByName('Sliding cabinet back').position.x,midEnd);
  c.setRows(8);
  assert.ok(shortEnd<midEnd&&midEnd<c.end);
});
