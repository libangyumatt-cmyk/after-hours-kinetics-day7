const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../dist/vendor/three.module.min.js');
const {catalog,inventory,axis,walkAisle,approach,pitch,rowX,reachable,gapHalf,rackWidth,rackDepth,start,previewX,arrivalX,enteringDoor,viewOf,shelfPitch,shelfFov,waypoints,bottleRadius}=require('../dist/stock-catalog.js');
const {buildStore,sampleHatch,eastWall}=require('../dist/stock-shelves.js');

test('the starter catalog has two banks of sixteen distinct shelf addresses and a reversible one-hand checkout',()=>{
  const c=catalog(),s=inventory(c);
  assert.equal(c.shelves.length,32);
  assert.equal(c.bottles.length,82);
  assert.equal(new Set(c.shelves.map(f=>f.code)).size,32);
  const [a]=c.find('GLUcOSE'),[b]=c.find('niAcIn');
  assert.equal(a.shelf.code,'05L');
  assert.equal(b.shelf.code,'08RB');
  assert.equal(c.find('03r').length,5);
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
  assert.equal(c.sections,79);
  assert.equal(c.count,2);assert.equal(c.end,catalog().end);
  for(const shelf of c.shelves){
    assert.ok(c.select(shelf.section));
    assert.equal(c.at(shelf.bay,shelf.side,shelf.tier,shelf.bank),shelf);
    assert.equal(shelf.x,rowX(shelf.bay));assert.ok([0,1].includes(shelf.bay));
    shelf.items.forEach((v,i)=>assert.equal(v.shelf.items[i],v));
  }
  assert.ok(!c.select(-1)&&!c.select(79));assert.equal(c.section,78);
  assert.equal(c.find('').length,5);
  const item=c.find('Item 9999')[0];
  assert.equal(item.shelf.section,78);
  assert.ok(c.select(0));assert.equal(c.find('Item 9999')[0],item);
  c.setRows(4);
  assert.ok(c.select(item.shelf.section));
  assert.equal(c.at(item.shelf.bay,item.shelf.side,item.shelf.tier,item.shelf.bank),item.shelf);
});

function storeScene(c,s,withWall=false){
  const world=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.07,75);
  // Use the actual meshes and scene graph, with a text-only stand-in for Canvas.
  const obj=(geometry,mat,x,y,z,g)=>{
    const m=new T.Mesh(geometry,mat);m.position.set(x,y,z);g.add(m);return m;
  };
  const surface={fillRect(){},fillText(){},createLinearGradient:()=>({addColorStop(){}})},metal=new T.MeshBasicMaterial();
  const h={world,put:obj,label(){},tex:(width,height)=>new T.Texture({width,height,getContext:()=>surface}),
    box:(w,h,d,...args)=>obj(new T.BoxGeometry(w,h,d),...args),
    plane:(w,h,...args)=>obj(new T.PlaneGeometry(w,h),...args),
    std:()=>metal,flat:(color,opts)=>new T.MeshBasicMaterial({color,...opts}),steel:metal,silver:metal,darkSteel:metal};
  const infill=withWall?eastWall(h,metal,metal):new T.Group();
  const room=buildStore(h,c,s,infill);
  return {room,world,camera,infill,h};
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
    room.space.scene.traverseVisible(o=>{if(o.isInstancedMesh)names.push(o.parent.position.x);});
    assert.deepEqual(names,[rowX(0),rowX(1)]);
    assert.ok(room.surfaces.every(o=>Object.values(o.userData).some(Boolean)));
    const mounted=room.surfaces.map(o=>o.userData.item).filter(Boolean);
    assert.equal(mounted.length,c.bottles.slice(section*128,section*128+128).length);
    assert.ok(mounted.every(item=>item.shelf.section===section));
  };
  const last=c.bottles.at(-1);
  draw(last.shelf.section);assert.ok(s.take(last));
  for(const section of [0,30,60,1,last.shelf.section])draw(section);
  const slot=room.surfaces.find(o=>o.userData.item===last);
  assert.ok(slot);
  const bodies=()=>slot.parent.children.filter(g=>g.isGroup&&g.visible).length;
  assert.equal(bodies(),2);
  assert.ok(s.putBack(last));draw(last.shelf.section);assert.equal(bodies(),3);
  room.draw(false,false,0,null,camera);assert.ok(infill.visible&&!room.facade.visible);
  room.space.scene.traverseVisible(o=>assert.ok(!o.isInstancedMesh));
});

test('entry joins the east aisle before the aperture and internal walking respects both shelf fronts',()=>{
  const c=catalog();
  for(const origin of [{x:.79,z:3.91},{x:-4.206,z:1},{x:-4.1,z:-.5},{x:4,z:1.24},{x:2.95,z:-1.05},{x:-5.23,z:5.97},{x:-1,z:-1.6},{x:4.25,z:3}]){
    const path=approach(origin);
    assert.deepEqual(path.slice(-2),[[previewX,axis],[arrivalX,axis]]);
    let {x,z}=origin;
    for(const [tx,tz] of path){
      for(let i=0;i<=60;i++){
        const px=x+(tx-x)*i/60,pz=z+(tz-z)*i/60;
        assert.ok(px>=-4.357||pz<=-1.08||pz>=-.04,'desk stool');
        assert.ok(px<=1.62||pz>=-1.05,'hood');
        assert.ok(px>=-4.21||pz<=1.43||pz>=3.51,'open case');
        assert.ok(px>=-4.58||pz<=3.28||pz>=5.96,'glassware cabinet');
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
  for(const [name,code] of [['Water','01L'],['Acetic acid','01R'],['Sodium hydroxide','02RB'],['Catalase','03L'],['Curcumin','03R']])
    assert.equal(c.find(name)[0].shelf.code,code);
  room.draw(true,true,1,null,camera);
  room.space.scene.updateMatrixWorld();
  const bodies=[];
  room.space.scene.traverseVisible(o=>{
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
  assert.equal(bodies.length,8);
  assert.equal(c.sections,1);
  assert.deepEqual([...new Set(c.shelves.map(s=>s.x))],[rowX(0),rowX(1)]);
  assert.equal(room.surfaces.filter(o=>o.userData.item).length,79);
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

for(const rows of [2,4,8])test(`all 79 bottles and shelf labels clear the joystick and neighbours with ${rows} row(s) per side`,()=>{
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
        room.space.scene.updateMatrixWorld();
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
      walk(0,-side,9);assert.ok(Math.abs(p.z-axis)<.25);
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
    room.space.scene.updateMatrixWorld();
    const back=room.space.scene.getObjectByName('Sliding cabinet back');
    const rail=room.space.scene.getObjectByName('Cabinet runners');
    const hinge=room.doors[0];
    const pull=back.children.find(o=>o.position.z===.104);
    const point=o=>o.getWorldPosition(new T.Vector3());
    const bays=[];room.space.scene.traverseVisible(o=>{if(o.isInstancedMesh)bays.push(o);});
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

test('switching among two, four and eight pairs preserves all 79 addresses and checked-out bottles',()=>{
  const c=catalog(),s=inventory(c),{room,camera,world}=storeScene(c,s);
  const initial=c.shelves.flatMap(shelf=>shelf.items.map(item=>[item,shelf,shelf.code]));
  const [hand]=c.find('Niacin'),[tray]=c.find('Agar'),[bench]=c.find('Water');
  assert.ok(s.take(bench)&&s.place({x:.042,y:1.059,z:.187},0));
  assert.ok(s.take(tray)&&s.exchange()&&s.take(hand));
  room.placeModels();
  const draw=()=>{
    room.draw(true,true,1,null,camera);
    room.space.scene.updateMatrixWorld();
    const pairs=[];
    room.space.scene.traverseVisible(o=>{if(o.isInstancedMesh)pairs.push(o.parent.position.x);});
    assert.deepEqual(pairs,Array.from({length:c.count},(_,i)=>c.layout.rowX(i)));
    assert.equal(room.surfaces.length,c.count===8?112:159+4*c.count);
    assert.equal(s.hand,hand);assert.equal(s.tray,tray);
    assert.equal(room.staged.children[0].userData.reagent,bench);
    const mounted=room.surfaces.map(o=>o.userData.item).filter(Boolean);
    assert.deepEqual(new Set(mounted),new Set(c.find('').flatMap(f=>f.items)));
    assert.equal(mounted.length,79);
    for(const f of c.find('')){
      assert.equal(c.at(f.bay,f.side,f.tier,f.bank),f);
      assert.equal(f.x,c.layout.rowX(f.bay));
      const hit=room.surfaces.find(o=>o.userData.item===f.items[0]);
      const bodies=hit.parent.children.filter(o=>o.isGroup&&o.visible);
      assert.equal(bodies.length,f.items.filter(s.present).length);
    }
    return mounted;
  };
  assert.equal(draw().length,79);
  for(let i=0;i<3;i++){
    assert.ok(c.setRows(4));assert.equal(c.sections,1);
    assert.equal(draw().length,79);
    assert.equal(c.find('niacin')[0],hand);
    assert.equal(hand.shelf.bay,3);
    assert.ok(c.setRows(8));assert.equal(c.sections,1);
    assert.ok(Math.abs(c.end-22.53)<1e-8);
    assert.equal(draw().length,79);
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
    assert.ok(c.at(item.shelf.bay,item.shelf.side,item.shelf.tier,item.shelf.bank).items.includes(item));
  }
});

test('eight-row cabinet uses the original dimensions, unlined 2×2 shelves and travelling back',()=>{
  const c=catalog(),{room,world,camera}=storeScene(c,inventory(c));
  const oldEnd=c.end;
  c.setRows(8);
  const pose=p=>{
    room.draw(true,true,p,null,camera);
    const hinge=room.doors[0];
    return {x:room.space.scene.getObjectByName('Sliding cabinet back').position.x,angle:hinge.rotation.y};
  };
  const first=pose(.26),mid=pose(.8),last=pose(1);
  room.space.scene.updateMatrixWorld();
  const {layout}=c;
  assert.equal(layout.rackWidth,1.01);assert.equal(layout.pitch,1.88);
  assert.equal(shelfPitch(2,layout),-.031);assert.equal(shelfPitch(.46,layout),-.031);
  assert.equal(shelfFov(2,layout),57);
  assert.equal(c.shelves.length,32);assert.equal(c.sections,1);
  for(const shelf of c.shelves){
    const i=Math.floor(shelf.index%16/2);
    assert.ok(Math.abs(shelf.x-(8.43+1.88*i))<1e-6);
    assert.ok(Math.abs(shelf.z-axis-shelf.side*(1.15+1.01*shelf.bank))<1e-8);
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

test('four transverse pairs each present two banks with free positions, with no hidden pages',()=>{
  const c=catalog(),{room,world,camera}=storeScene(c,inventory(c));
  const shortEnd=c.end;
  c.setRows(4);
  room.draw(true,true,1,null,camera);
  room.space.scene.updateMatrixWorld();
  assert.equal(c.sections,1);
  assert.equal(c.find('Water')[0].shelf.bay,0);
  assert.equal(c.find('Ascorbic acid')[0].shelf.bay,3);
  const seen=new Set();
  for(let i=0;i<4;i++)for(const side of [-1,1]){
    assert.equal(c.at(i,side,2),undefined);
    for(const tier of [0,1])for(const bank of [0,1]){
      const shelf=c.at(i,side,tier,bank);
      assert.ok(shelf.items.length>=2&&shelf.items.length<4);
      const points=shelf.items.map(item=>{
        seen.add(item);
        const hit=room.surfaces.find(o=>o.userData.item===item);
        assert.ok(hit.getWorldDirection(new T.Vector3()).x<-.999);
        return hit.getWorldPosition(new T.Vector3());
      });
      assert.ok(points.every(p=>Math.abs(p.x-(8.78+i*2.48-.018))<1e-6));
      assert.ok(points.every(p=>(p.z-axis)*side>gapHalf));
      assert.ok(points[1].z-points[0].z>.35);
      assert.ok(points.every(p=>Math.abs(p.y-(tier?1.405:1.915))<1e-6));
    }
  }
  assert.equal(seen.size,79);
  const midEnd=c.end;
  assert.equal(room.space.scene.getObjectByName('Sliding cabinet back').position.x,midEnd);
  c.setRows(8);
  assert.ok(shortEnd<midEnd&&midEnd<c.end);
});

test('Recreate staging round-trips independently of ordinary tray and worktops across all layouts',()=>{
  const B=require('../dist/vis-bench.js');
  const {fitsGlass}=require('../dist/bench-placement.js');
  const c=catalog(),s=inventory(c),[water,ethanol]=c.bottles,[powder]=c.find('Curcumin');
  const main={x:.097,y:1.059,z:1.23},rear={x:-1.05,y:1.02,z:7.21};
  assert.ok(s.take(water)&&s.exchange()&&s.take(ethanol)&&s.place(main,.38));
  const ordinary=s.snapshot(),run=B.create();
  s.restore(run.reagents,fitsGlass); // Also covers existing v133 files.
  assert.ok(c.bottles.every(s.present));
  assert.ok(s.take(water)&&s.place(rear,.72)&&s.take(powder)&&s.exchange());
  assert.ok(s.take(ethanol));
  run.reagents=s.snapshot();
  const saved=B.restore(JSON.stringify(run));
  assert.equal(saved.blank,false);
  assert.equal(saved.transfer,run.transfer);
  for(const n of [4,8,2]){
    c.setRows(n);
    s.restore(ordinary);
    assert.equal(s.tray,water);
    assert.equal(s.occupied()[0].item,ethanol);
    assert.ok(s.clear(rear,bottleRadius)&&!s.clear(main,bottleRadius));
    s.restore(saved.reagents,fitsGlass);
    assert.equal(s.tray,powder);
    assert.equal(s.hand,null);
    assert.ok(s.present(ethanol)&&!s.present(water)&&!s.present(powder));
    assert.ok(s.clear(main,bottleRadius)&&!s.clear(rear,bottleRadius));
    assert.deepEqual(s.snapshot(),run.reagents);
    assert.ok(s.lift(water)&&s.putBack(water)&&s.exchange()&&s.putBack(powder));
    assert.ok(c.bottles.every(s.present));
  }
});

test('invalid, occupied and repeated saved locations leave only one model of each bottle',()=>{
  const {fitsGlass,homes}=require('../dist/bench-placement.js');
  const c=catalog(),s=inventory(c),[a,b,d,e,f]=c.bottles;
  const p={x:.097,y:1.059,z:1.23,angle:.2},q={x:-1.05,y:1.02,z:7.21,angle:1};
  s.restore({tray:a.name,table:[null,{...p,name:'unknown'},{...p,name:a.name},
    {...p,name:b.name},{...q,name:b.name},{...p,name:d.name},
    {...p,...homes.timer,name:e.name},{...q,name:f.name,angle:null}]},fitsGlass);
  assert.equal(s.tray,a);
  assert.deepEqual(s.occupied().map(o=>o.item.name),[b.name]);
  assert.ok([d,e,f].every(s.present));
  assert.equal(s.hand,null);
});

test('two banks per side preserve identities and spare real, unpickable pads at every depth',()=>{
  const c=catalog(),s=inventory(c),{room,camera}=storeScene(c,s);
  const names=require('../dist/stock-catalog.js').starter.flatMap(group=>group.slice(1));
  assert.deepEqual(c.bottles.map(b=>b.name),names.concat('Ethanol 50% (v/v)','Fe standard','Fe unknown',
    'Malonic acid','Sulfamic acid','Sodium iodate','Manganese sulfate','Hydrogen peroxide 3%',
    'White vinegar','Iodine tincture 2%','Laundry detergent','Starch solution','n-Heptane','Erioglaucine','TLC eluent','Anhydrous magnesium sulfate','Chlorophyll a 6 ppm','Spinach'));
  for(const rows of [2,4,8]){
    c.setRows(rows);room.draw(true,true,1,null,camera);
    const modules=new Map();
    for(const f of c.shelves){
      const key=[f.bay,f.side,f.bank].join('/');
      modules.set(key,(modules.get(key)||0)+f.items.length);
      assert.ok(f.items.length>0&&f.items.length<4);
      const [x,z]=viewOf(f);
      assert.ok(Math.abs(z-axis)<c.layout.wallHalf-.21);
      let pos={x,z:axis,yaw:0};
      for(let i=0;i<24;i++)pos={...pos,...walkAisle(pos,[0,f.side],.1,c.layout)};
      assert.ok(Math.abs(pos.z-axis)>Math.abs(z-axis));
    }
    assert.equal(modules.size,4*rows);
    assert.equal(c.sections,1);
    const picked=room.surfaces.filter(t=>t.userData.item);
    assert.equal(picked.length,79);
    assert.equal(new Set(picked.map(t=>t.userData.item)).size,79);
    assert.equal(c.shelves.length*4-picked.length,49);
    assert.ok(room.surfaces.every(t=>['item','label','shelf','exit'].some(k=>t.userData[k])));
  }
});

test('the Iron Salt pickup uses the existing unknown, never a stockroom bottle or a duplicate',()=>{
  const c=catalog(),s=inventory(c,()=>({ironRun:{}})),{room,camera,world}=storeScene(c,s);
  const [sample]=c.samples;
  assert.equal(c.stockCount,79);
  assert.equal(c.samples.length,3);
  assert.equal(sample,c.bottles[66]);
  assert.equal(sample.label,'Iron Salt · Sample 01');
  assert.equal(c.bottles[65].label,'Ammonium ferrioxalate trihydrate');
  const [hit]=room.pickups;
  const visible=()=>{
    room.draw(true,false,0,null,camera);world.updateMatrixWorld();
    return hit.parent.children.filter(o=>o.isGroup&&o.visible).length;
  };
  assert.equal(visible(),1);
  const p=hit.getWorldPosition(new T.Vector3());
  const ray=new T.Raycaster(new T.Vector3(3,p.y,p.z),new T.Vector3(1,0,0));
  assert.equal(ray.intersectObjects([room.front,room.tray,...room.pickups])[0].object.userData.sample,sample);
  assert.ok(s.take(sample));assert.equal(visible(),0);
  assert.ok(!s.take(sample)&&!s.putBack(c.bottles[65]));
  assert.ok(s.putBack(sample));
  const old={tray:'Fe standard',table:[{name:'Fe unknown',x:1,y:1.02,z:7,angle:.4}]};
  s.restore(old);
  for(const rows of [2,4,8]){
    c.setRows(rows);
    assert.equal(c.find('ferrioxalate')[0],c.bottles[65]);
    assert.equal(c.find('ferrioxalate')[0].shelf.code,'04L');
    assert.deepEqual(c.find('unknown'),[]);
    assert.deepEqual(c.find('Sample 01'),[]);
    room.draw(true,true,1,null,camera);
    assert.ok(!room.surfaces.some(o=>o.userData.item===sample||o.userData.label===sample));
    assert.equal(visible(),0);assert.ok(!s.take(sample));
    assert.deepEqual(s.snapshot(),old);
  }
  assert.ok(s.lift(sample)&&s.putBack(sample));assert.equal(visible(),1);
  s.restore({tray:'Fe unknown',table:old.table});
  assert.equal(s.tray,sample);assert.equal(s.occupied().length,0);assert.equal(visible(),0);
  assert.ok(s.exchange()&&s.putBack(sample));assert.equal(visible(),1);
  room.draw(false,false,0,null,camera);assert.equal(room.facade.visible,false);
});

test('the paired prep handoffs share upper clear glazing, not trays or targets',()=>{
  const c=catalog(),s=inventory(c),{room,world,camera,infill}=storeScene(c,s,true);
  const {lo,divider,hi,z,wasteZ,width,sill,head}=sampleHatch;
  assert.ok(lo<wasteZ&&wasteZ<divider&&divider<z&&z<hi&&hi<axis-.7);
  assert.ok(Math.abs(hi-lo-width)<1e-10&&width>1.8);
  const sample=room.pickup.getObjectByName('Sample-side clear glazing');
  const waste=room.facade.getObjectByName('Waste-side clear glazing');
  room.draw(true,false,0,null,camera);
  world.updateMatrixWorld(true);
  for(const panel of [sample,waste]){
    const bounds=new T.Box3().setFromObject(panel);
    assert.ok(bounds.min.y>sill+.30&&bounds.max.y<head+1e-7);
    assert.ok(panel.material.transparent&&panel.material.opacity>=.12&&panel.material.opacity<=.20);
  }
  const sampleBox=new T.Box3().setFromObject(sample),wasteBox=new T.Box3().setFromObject(waste);
  assert.ok(wasteBox.max.z<divider&&divider<sampleBox.min.z);
  const origin=room.pickup.getWorldPosition(new T.Vector3());
  assert.ok(Math.abs(origin.z-z)<1e-8);
  assert.ok(!infill.userData.hatchPanel.visible&&!infill.userData.wasteHatchPanel.visible);
  // Scene excludes the movable infill tree from its opaque-wall merge.
  // The covers must not be root-level siblings of that excluded tree.
  for(const cover of [infill.userData.hatchPanel,infill.userData.wasteHatchPanel]){
    assert.equal(cover.parent,infill);
    assert.ok(cover.children.length>0);
  }
  const unobstructed=z=>{
    const ray=new T.Raycaster(new T.Vector3(4.23,1.83,z),new T.Vector3(1,0,0),.05,1.2);
    return ray.intersectObject(world,true).filter(hit=>{
      if(hit.object.material.opacity<.30)return false; // the transparent pane is expected
      for(let p=hit.object;p;p=p.parent)if(!p.visible)return false;
      return true;
    }).length===0;
  };
  assert.ok(unobstructed(-.82),'clear sightline into Prep through waste half');
  assert.ok(unobstructed(-.21),'clear sightline into Prep through sample half');
  assert.ok(!unobstructed(-1.63),'the wall beside the opening remains solid');

  room.showPickup(true);room.draw(false,false,0,null,camera);
  assert.equal(room.pickup.parent,world);
  assert.ok(!infill.userData.hatchPanel.visible&&infill.userData.wasteHatchPanel.visible);
  assert.equal(waste.parent.visible,false);
  room.showPickup(false);room.draw(false,false,0,null,camera);
  assert.ok(infill.userData.hatchPanel.visible&&infill.userData.wasteHatchPanel.visible);
});

test('Sample Pickup dispatches only for the open method and collects on filing, not on readings',()=>{
  const lab={},c=catalog(),[sample]=c.samples;
  let practice=false,now=0;
  const s=inventory(c,()=>lab,()=>practice),{world,camera,room}=storeScene(c,s);
  const draw=(ms=0,reduced=false)=>{
    now+=ms;
    const moving=room.draw(true,false,0,null,camera,now,reduced);
    world.updateMatrixWorld();
    return moving;
  };
  const frames=n=>{for(let i=0;i<n;i++)draw(100);};
  assert.ok(sampleHatch.z<axis-.7); // Left of the doors, facing the east wall.
  camera.position.set(2.8,1.4,sampleHatch.z);
  camera.lookAt(0,1.4,sampleHatch.z);camera.updateMatrixWorld();
  assert.equal(draw(),false);
  for(const state of [{clockRun:{}},{ironRun:{}},{}]){
    delete lab.clockRun;delete lab.ironRun;
    Object.assign(lab,state);practice=!!lab.clockRun;
    assert.equal(draw(100),false);assert.equal(room.pickups.length,0);assert.ok(!s.take(sample));
  }
  lab.ironRun={};practice=true;
  assert.equal(draw(30),false); // the camera still faces away
  const bay=room.pickups[0].parent,model=bay.children.find(o=>o.isGroup);
  const tag=bay.children.find(o=>o.geometry?.type==='PlaneGeometry'&&o.position.y===1);
  assert.equal(model.visible,false);
  camera.lookAt(4.94,1.22,sampleHatch.z);camera.updateMatrixWorld();
  assert.equal(draw(),true);
  frames(5);
  assert.ok(model.visible&&model.position.z<.139&&tag.visible);
  frames(6);
  assert.equal(draw(),false);assert.ok(Math.abs(model.position.z-.139)<1e-6);
  lab.result={pass:true};draw(100);
  assert.ok(model.visible&&tag.visible);assert.equal(room.pickups.length,1);
  practice=false;
  assert.equal(draw(100),false);assert.ok(!tag.visible&&!model.visible);
  assert.ok(!s.take(sample));assert.equal(room.pickups.length,0);
  practice=true;
  assert.equal(draw(100),false);assert.ok(model.visible);
  assert.ok(s.take(sample));draw(60);assert.equal(model.visible,false);
  // Returning the bottle and filing the run may happen in the same frame.
  assert.ok(s.putBack(sample));delete lab.ironRun;
  assert.ok(draw(60));assert.equal(room.pickups.length,0);assert.ok(!s.take(sample));
  frames(4);assert.ok(model.visible&&model.position.z<.139);
  frames(7);
  assert.equal(draw(),false);assert.ok(!model.visible&&!tag.visible);
  lab.ironRun={};
  assert.equal(draw(0,true),false);assert.ok(tag.visible&&model.visible);
  delete lab.ironRun;
  assert.equal(draw(0,true),false);assert.ok(!tag.visible&&!model.visible);
});

test('Switching methods and restoring hand, tray and worktop never confiscates or clones a sample',()=>{
  const lab={ironRun:{}},c=catalog(),[sample]=c.samples,s=inventory(c,()=>lab);
  assert.ok(s.take(sample));
  lab.pausedMethod={ironRun:lab.ironRun};delete lab.ironRun;
  lab.clockRun={};
  assert.equal(s.dispatch(sample),'paused');
  s.restore(s.snapshot());
  assert.equal(s.hand,sample);assert.ok(!s.present(sample));
  assert.ok(s.exchange());s.restore(s.snapshot());
  assert.equal(s.tray,sample);assert.ok(!s.take(sample));
  assert.ok(s.exchange());assert.ok(s.place({x:1,y:1.02,z:7},.4));
  const saved=s.snapshot();
  s.restore({...saved,sampleHand:sample.name});
  assert.equal(s.hand,null);assert.equal(s.occupied()[0].item,sample);
  delete lab.pausedMethod;
  assert.ok(s.lift(sample)&&s.putBack(sample));
  assert.ok(!s.take(sample));
  delete lab.clockRun;lab.ironRun={};
  assert.ok(s.take(sample));assert.ok(!s.take(sample));
});

test('Spinach has a unique home, live supply and persistent placement independent of the standard',()=>{
  const lab={glass:{spinachLeft:6}},c=catalog(),bag=c.samples.find(x=>x.bag),s=inventory(c,()=>lab);
  assert.equal(bag.name,'Spinach');assert.ok(!s.take(bag));
  lab.chlRun={};assert.ok(s.take(bag));
  lab.glass.spinachLeft=4.5;assert.equal(s.leaves,4.5);
  assert.ok(s.place({x:0,y:1,z:1},.1));
  s.restore(s.snapshot());assert.ok(!s.take(bag));assert.equal(s.occupied()[0].item,bag);
  assert.ok(s.lift(bag));s.restore(s.snapshot());assert.equal(s.hand,bag);
  assert.ok(s.putBack(bag));assert.ok(s.take(bag));assert.equal(s.leaves,4.5);
  assert.ok(s.putBack(bag));assert.ok(s.take(c.samples[1]));assert.notEqual(s.hand,bag);
});

test('staged stock holds track a real foot, reject tunnelling and cancel without a second checkout',t=>{
  const G=require('../dist/glassware.js');
  const {bindStockDrag}=require('../dist/stockroom.js');
  const {firstContact,fitsGlass}=require('../dist/bench-placement.js');
  const {hoodX,hoodZ,hoodCase}=require('../dist/room-layout.js');
  global.window=new EventTarget();global.document=new EventTarget();
  t.after(()=>{delete global.window;delete global.document;});
  for(const [width,height,name] of [[1340,628,'Ethanol'],[390,510,'Curcumin'],[390,844,'Spinach'],[390,510,'Fe unknown']]){
    const run={glass:{spinachLeft:4.5},chlRun:{},ironRun:{}};
    const c=catalog(),stock=inventory(c,()=>run),item=c.bottles.find(b=>b.name===name);
    const {room,world,camera}=storeScene(c,stock);
    const x=hoodX,y=1+hoodCase.deck,z=hoodZ+.34;
    const at=offset=>new T.Vector3(x+offset,y,z);
    const slab=new T.Mesh(new T.BoxGeometry(hoodCase.clear,.018,1.2),new T.MeshBasicMaterial());
    slab.position.set(x,y-.009,hoodZ+.14);world.add(slab);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    camera.position.set(x,1.805,z+1.48);camera.lookAt(x,y,z);camera.updateMatrixWorld();
    const neighbour=c.bottles.find(b=>b.name==='Water');
    assert.ok(stock.take(item)&&stock.place(at(-.19),.14));
    assert.ok(stock.take(neighbour)&&stock.place(at(.19),0));
    room.placeModels();world.updateMatrixWorld(true);
    const model=room.staged.children[0];
    const canvas=Object.assign(new EventTarget(),{
      getBoundingClientRect:()=>({left:0,top:0,width,height}),
      setPointerCapture(){},hasPointerCapture:()=>false
    });
    const screen=v=>{
      const pt=v.clone().project(camera);
      return {clientX:(1+pt.x)*width/2,clientY:(1-pt.y)*height/2};
    };
    const ray=new T.Raycaster();
    let changes=0,looks=0,enabled=true,valid;
    const drag=bindStockDrag({canvas,camera,world,stock,room,pair:G.pickupPair(),
      clearTable:(p,r)=>fitsGlass(p,r),ready:()=>enabled,enabled:()=>enabled,
      pick:e=>{
        ray.setFromCamera(new T.Vector2(2*e.clientX/width-1,1-2*e.clientY/height),camera);
        return firstContact(ray,world)?.reagent;
      },look:()=>looks++,preview:(active,ok)=>valid=active&&ok,changed:()=>changes++
    });
    const send=(type,timeStamp,offset,pointerId=1)=>{
      world.updateMatrixWorld(true);
      const e=new Event(type);
      Object.defineProperty(e,'timeStamp',{value:timeStamp});
      canvas.dispatchEvent(Object.assign(e,screen(at(offset).setY(y+.115)),{
        button:0,pointerId,pointerType:width===390?'touch':'mouse'
      }));
    };
    const before=stock.snapshot();
    send('pointerdown',0,-.19);send('pointermove',50,-.27);send('pointerup',110,-.27);
    assert.ok(looks>0);assert.equal(changes,0);
    send('pointerdown',200,-.19);send('pointermove',600,-.29);
    assert.ok(valid&&model.position.x<x-.24&&model.position.y>y,name);
    assert.deepEqual(stock.snapshot(),before);
    send('pointercancel',620,-.29);assert.equal(changes,0);
    assert.ok(model.position.distanceTo(at(-.19))<1e-6);
    send('pointerdown',800,-.19);send('pointermove',1200,.46);
    assert.equal(valid,false);send('pointerup',1220,.46);
    assert.deepEqual(stock.snapshot(),before);
    for(const abort of ['escape','disabled','lostpointercapture']){
      send('pointerdown',1300,-.19);send('pointermove',1700,-.27);
      if(abort==='escape')window.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
      if(abort==='lostpointercapture')send('lostpointercapture',1710,-.27);
      enabled=abort!=='disabled';
      send('pointerup',1720,-.27);
      enabled=true;
      assert.ok(!drag.active()&&model.position.distanceTo(at(-.19))<1e-6);
      assert.deepEqual(stock.snapshot(),before);
      assert.equal(changes,0);
    }
    send('pointerdown',1800,-.19);send('pointermove',2200,-.27);
    send('pointermove',2220,-.34);send('pointerup',2250,-.34);
    assert.equal(changes,1);assert.equal(stock.hand,null);
    assert.equal(model.userData.reagent,item);assert.equal(model.position.y,y);
    const p=stock.position(item);
    assert.ok(p.x<x-.29);assert.equal(p.angle,.14);
    assert.deepEqual(stock.snapshot().table[1],before.table[1]);
    const copy=inventory(c,()=>run);
    copy.restore(stock.snapshot(),(q,r)=>fitsGlass(q,r));
    assert.deepEqual(copy.snapshot(),stock.snapshot());assert.equal(copy.leaves,4.5);
    const dx=p.x-x;
    for(const pointerId of [2,3]){
      send('pointerdown',2100+pointerId*160,dx,pointerId);
      send('pointerup',2170+pointerId*160,dx,pointerId);
      send('lostpointercapture',2171+pointerId*160,dx,pointerId);
      if(pointerId===2)assert.equal(stock.hand,null);
    }
    assert.equal(stock.hand,item);assert.equal(changes,2);assert.ok(!drag.active());
    assert.equal(stock.occupied().length,1);assert.ok(stock.putBack(item));
    assert.ok(stock.present(item)&&!stock.present(neighbour));
  }
});

test('Lab Mode can walk from Room 03 to the Reagent portal with the teaching-wing hallway enabled',()=>{
  const {stepToEmergencyHall,eastStop,standingY}=require('../dist/lab-walk.js');
  const e={x:1,z:0},n={x:0,z:-1};
  for(const doorOpen of [false,true]){
    let eye={x:.79,z:3.0,y:standingY};
    for(let i=0;i<60;i++)eye=stepToEmergencyHall(eye,e,[1,0],.04,doorOpen);
    assert.equal(eye.x,eastStop);
    for(let i=0;i<50&&eye.z>axis+.08;i++)eye=stepToEmergencyHall(eye,n,[1,0],.04,doorOpen);
    assert.ok(Math.abs(eye.z-axis)<.15,'the hallway solver must not clamp the reagent approach to the near side of the island');
    assert.equal(enteringDoor(eye,n,[1,0]),false,'walking along the wall should not enter');
    eye=stepToEmergencyHall(eye,e,[1,0],.06,doorOpen);
    assert.ok(enteringDoor(eye,e,[1,0]),'pushing into the cabinet must start the portal transition');
    assert.ok(!enteringDoor({...eye,z:4.30},e,[1,0]),'the auto door to the teaching wing is still a different route');
  }
});

test('Lab, aperture and inventory are distinct passes without a shared room depth or lighting rig',()=>{
  const c=catalog(),s=inventory(c),{room,camera,world}=storeScene(c,s,true);
  const coat=new T.Group(),light=new T.PointLight(),fog=new T.Fog(0xff0000,2,10);
  coat.name='Room 03 entry coat alcove';coat.position.set(6.18,0,2.54);
  world.add(coat,light);world.fog=fog;
  const vault=room.space.scene;
  const calls=[];
  const renderer={autoClear:true,shadowMap:{needsUpdate:true},
    clearDepth(){calls.push('fresh depth');},
    render(scene,lens){
      assert.equal(lens,camera);
      if(scene===vault)assert.equal(this.shadowMap.needsUpdate,false);
      calls.push([scene===world?'lab':'stock',this.autoClear]);
    }};
  function frame(x,phase){
    calls.length=0;camera.position.set(x,1.805,axis);
    // A partial view of the jamb on the way in, then of the shutters on return.
    camera.lookAt(x<4.766?x+1:x-1,1.805,axis+.6);
    room.draw(true,!!phase,phase,null,camera);
    room.space.render(renderer,camera);
    assert.equal(renderer.autoClear,true);assert.equal(renderer.shadowMap.needsUpdate,true);
    assert.equal(world.fog,fog);assert.notEqual(vault.fog,fog);
    assert.ok(coat.visible);assert.equal(coat.parent,world);
    assert.equal(vault.getObjectByName(coat.name),undefined);
    assert.equal(world.getObjectByName('Sliding cabinet back'),undefined);
    return calls;
  }
  assert.deepEqual(frame(previewX,0),[['lab',true]]);
  for(const layout of [2,4,8]){
    c.setRows(layout);
    assert.deepEqual(frame(previewX,.62),[['lab',true],'fresh depth',['stock',false]]);
    assert.equal(vault.background,null);
    assert.deepEqual(frame(arrivalX,1),[['stock',true]]);
    assert.ok(vault.background.isColor);
    assert.equal(vault.getObjectByName('Sliding cabinet back').position.x,c.end);
    assert.deepEqual(frame(c.end-.44,1),[['stock',true]]);
    for(const hit of room.surfaces){
      assert.ok(vault.getObjectById(hit.id));
      assert.equal(world.getObjectById(hit.id),undefined);
    }
    assert.deepEqual(frame(4.98,1),[['lab',true],'fresh depth',['stock',false]]);
    assert.deepEqual(frame(4.4,0),[['lab',true]]);
    assert.equal(vault.getObjectByName('Sliding cabinet back'),undefined);
    assert.equal(room.surfaces.length,0);
    assert.ok(room.doors.every(leaf=>leaf.parent===room.facade));
  }
});

test('reagent aperture protects the lab wall and leaves the complete walking lane clear',()=>{
  const data=catalog(),{room,camera}=storeScene(data,inventory(data));
  camera.position.set(previewX,1.805,axis);
  room.draw(true,true,.85,null,camera);
  const root=room.space.scene;
  root.updateMatrixWorld();
  const mask=root.getObjectByName('Reagent opening · depth border');
  assert.equal(mask.material.colorWrite,false);assert.equal(mask.material.depthWrite,true);
  const hit=(z,y)=>{
    const ray=new T.Raycaster(new T.Vector3(previewX,y,axis+z),new T.Vector3(1,0,0));
    const list=[];T.Mesh.prototype.raycast.call(mask,ray,list);
    assert.equal(ray.intersectObject(mask).length,0);
    return list.length>0;
  };
  for(const z of [-.44,0,.44])for(const y of [.17,1.805,2.3])assert.equal(hit(z,y),false);
  assert.ok(hit(-.75,1.805)&&hit(1.4,1.805)&&hit(0,2.52)&&hit(0,-.2));
});

test('the inside return shutters move only behind the viewer and retrace when backing out',()=>{
  const c=catalog(),{room,camera}=storeScene(c,inventory(c));
  function position(x){
    camera.position.set(x,1.805,axis);
    room.draw(true,true,1,null,camera);
    const leaves=room.space.scene.children.filter(o=>o.name==='Return shutter');
    assert.equal(leaves.length,2);
    for(const leaf of leaves)if(leaf.visible)assert.ok(leaf.position.x+.1<x);
    return leaves.map(leaf=>[leaf.visible,leaf.position.z]);
  }
  const outside=position(4.48),opening=position(5.02),inside=position(arrivalX);
  assert.ok(!outside[0][0]&&opening[0][0]&&inside[0][0]);
  assert.ok(opening[0][1]<inside[0][1]);
  assert.deepEqual(position(5.02),opening);assert.deepEqual(position(4.48),outside);
});

test('one carried stock model follows the active scene on entry and return, leaving the staged sample outside',()=>{
  const c=catalog(),s=inventory(c),{room,camera,world}=storeScene(c,s,true);
  const [a,b]=c.bottles;
  assert.ok(s.take(a)&&s.place({x:.42,y:1.06,z:.78},0)&&s.take(b));
  room.placeModels();
  const point=new T.Vector3(4.13,1.805,axis);camera.position.copy(point);
  room.draw(true,false,0,null,camera);
  const original=new Set(world.children);
  for(let cycle=0;cycle<3;cycle++){
    camera.position.set(arrivalX,1.805,axis);room.draw(true,true,1,null,camera);
    const absent=[...original].filter(o=>o.parent!==world);
    assert.equal(absent.length,1);
    const [hand]=absent;
    assert.equal(hand.parent,room.space.scene);assert.equal(hand.visible,true);
    assert.equal(room.staged.parent,world);assert.equal(room.staged.children[0].userData.reagent,a);
    assert.equal(s.hand,b);
    camera.position.copy(point);room.draw(true,false,0,null,camera);
    assert.equal(hand.parent,world);assert.equal(s.hand,b);
    assert.equal(world.children.length,original.size);
  }
  assert.ok(s.putBack(b));assert.equal(s.present(b),true);assert.equal(s.present(a),false);
});

test('inventory lighting is local, and a failed doorway draw leaves lab clearing and shadows intact',()=>{
  const c=catalog(),{room,camera,world}=storeScene(c,inventory(c));
  const key=new T.DirectionalLight(0x556677,2);world.add(key);
  const {scene,render,lighting}=room.space,lamp=scene.children.find(m=>m.isHemisphereLight);
  const levels=new Set();
  for(const mode of ['original','daylight','night','dusk']){
    lighting(mode);levels.add(lamp.intensity);
    assert.equal(key.intensity,2);assert.equal(key.color.getHex(),0x556677);
    assert.ok(!scene.children.some(o=>o.isLight&&o.castShadow));
  }
  assert.equal(levels.size,4);
  camera.position.set(4.21,1.805,axis);camera.lookAt(5.21,1.805,axis+.9);
  room.draw(true,true,.8,null,camera);
  const renderer={autoClear:true,shadowMap:{needsUpdate:true},clearDepth(){},render(s){if(s===scene)throw Error('interrupted');}};
  assert.throws(()=>render(renderer,camera),/interrupted/);
  assert.equal(renderer.autoClear,true);assert.equal(renderer.shadowMap.needsUpdate,true);
});

test('open outside: cull both occluded directions without switching the player or losing a held bottle',()=>{
  const c=catalog(),s=inventory(c),{room,camera,world}=storeScene(c,s,true);
  const vault=room.space.scene;
  const calls=[];
  const renderer={autoClear:true,shadowMap:{needsUpdate:true},clearDepth(){calls.push('depth');},
    render(scene){calls.push(scene===world?'lab':'stock');}};
  assert.ok(s.take(c.bottles[0]));
  const pose=(x,dir)=>{
    camera.position.set(x,1.805,axis);
    camera.lookAt(x+dir,1.805,axis);
    room.draw(true,false,1,null,camera);
    calls.length=0;room.space.render(renderer,camera);
    return calls;
  };
  const before=world.children.length;
  assert.deepEqual(pose(4.21,-1),['lab']);
  assert.equal(world.children.length,before);
  const hand=world.children.find(o=>o.visible&&o.isGroup&&o.scale.x<.5);
  assert.ok(hand);
  assert.deepEqual(pose(4.21,1),['stock']);
  assert.equal(hand.parent,vault);
  assert.deepEqual(pose(2,1),['lab','depth','stock']);
  assert.deepEqual(pose(4.21,-1),['lab']);
  assert.equal(hand.parent,world);
  assert.equal(s.hand,c.bottles[0]);
  assert.equal(camera.position.x,4.21);
  assert.equal(room.space.enclosed(camera),false);
  assert.equal(vault.getObjectByName('Sliding cabinet back').position.x,c.end);
});

test('a partial opening crops only the stock pass and restores scissor, shadow and clearing on failure',()=>{
  const c=catalog(),{room,camera,world}=storeScene(c,inventory(c));
  camera.position.set(1,1.805,axis);camera.lookAt(5,1.805,axis);
  room.draw(true,false,1,null,camera);
  const area=new T.Vector4(1,2,400,240),before=area.clone();
  let clip=false,depth=0;
  const renderer={autoClear:true,shadowMap:{needsUpdate:true},
    getSize:v=>v.set(800,600),getScissor:v=>v.copy(area),getScissorTest:()=>clip,
    setScissorTest:on=>clip=on,setScissor:(...args)=>args.length===1?area.copy(args[0]):area.set(...args),
    clearDepth(){assert.ok(clip);depth++;},
    render(scene){
      if(scene===world){assert.ok(!clip);return;}
      assert.ok(clip&&area.z>0&&area.z<800&&!this.autoClear);
      throw Error('stop at shelf');
    }};
  assert.throws(()=>room.space.render(renderer,camera),/stop at shelf/);
  assert.equal(depth,1);assert.equal(clip,false);assert.deepEqual(area,before);
  assert.ok(renderer.autoClear&&renderer.shadowMap.needsUpdate);
});

test('stock geometry is built in stages and restores exact close detail and hit proxies across both tiers',()=>{
  const c=catalog(),s=inventory(c),{room,camera}=storeScene(c,s);
  camera.position.set(4,1.805,axis);camera.lookAt(8,1.805,axis);
  room.draw(true,false,.12,null,camera);
  assert.equal(room.surfaces.filter(o=>o.userData.item).length,0);
  room.draw(true,false,1,null,camera);
  const hit=room.surfaces.find(o=>o.userData.item===c.bottles[0]);
  const bottle=hit.parent.children.find(o=>o.isGroup&&o.visible);
  const body=bottle.children[0],paper=bottle.children[2],near=rowX(0)-1.97;
  function draw(x){
    camera.position.x=x;room.draw(true,x>5,1,null,camera);
    assert.equal(hit,room.surfaces.find(o=>o.userData.item===c.bottles[0]));
    return body.geometry;
  }
  const label=paper.material,low=draw(near);
  for(const tier of [true,false,true,false]){
    draw(4);room.setHigh(tier);
    const small=draw(4),full=draw(near);
    assert.ok(small.index.count<full.index.count);
    assert.equal(paper.material,label);
    if(!tier)assert.equal(full,low);
    assert.equal(draw(4),small);assert.equal(draw(near),full);
  }
});

test('Reagents only opens the cabinet, the walking stick owns entry and the reverse step hands back the same pose',t=>{
  const {mountStockroom}=require('../dist/stockroom.js');
  const {eastStop,standingY}=require('../dist/lab-walk.js');
  const c=catalog(),{camera,h}=storeScene(c,inventory(c));
  h.world=new T.Scene();h.V=(...args)=>new T.Vector3(...args);
  const elements=new Map();
  function by(id){
    if(!elements.has(id)){
      const attrs=new Set();
      elements.set(id,Object.assign(new EventTarget(),{style:{},elements:[],setAttribute(){},
        clientWidth:364,clientHeight:510,focus(){},contains:()=>false,hasAttribute:key=>attrs.has(key),
        toggleAttribute:(key,on)=>on?attrs.add(key):attrs.delete(key)}));
    }
    return elements.get(id);
  }
  const stash={window:global.window,document:global.document,Glassware:global.Glassware};
  t.after(()=>{for(const [k,v] of Object.entries(stash))if(v===undefined)delete global[k];else global[k]=v;});
  global.window=Object.assign(new EventTarget(),{afterHours:{equipmentChanged(){}}});
  global.document=Object.assign(new EventTarget(),{getElementById:by});
  global.Glassware=require('../dist/glassware.js');
  let resumed;
  const store=mountStockroom(h,new T.Group(),{
    camera,canvas:by('canvas'),viewport:by('viewport'),frames(){},stop(){assert.fail('auto travel');},
    reduced:{matches:true},ready:()=>true,firstContact:()=>null,pair:Glassware.pickupPair(),
    resume:(position,yaw,pitch)=>{resumed={position,yaw,pitch};}
  });
  camera.aspect=364/510;camera.updateProjectionMatrix();
  camera.position.set(eastStop,standingY,axis-.29);camera.lookAt(6,standingY,axis-.29);
  camera.updateMatrixWorld();
  const origin=camera.clone(),door=by('reagent-door'),tools=by('aisle-tools');
  const frame=()=>store.frame(performance.now(),true);
  frame();assert.ok(!door.hasAttribute('data-away'));
  for(let i=0;i<3;i++){
    door.onclick();
    assert.equal(frame(),camera);assert.equal(store.inside(),false);
    assert.deepEqual(camera.position,origin.position);assert.ok(camera.quaternion.equals(origin.quaternion));
    assert.equal(door.textContent,i===1?'Reagents':'Close');
    assert.ok(tools.hidden);
  }
  camera.lookAt(1,standingY,axis-.29);camera.updateMatrixWorld();
  assert.equal(frame(),camera);assert.ok(door.hasAttribute('data-away'));
  camera.copy(origin);
  const gaze=camera.getWorldDirection(new T.Vector3());
  store.cross(camera.position,gaze,[0,1]);assert.equal(store.inside(),false);
  store.cross(camera.position,gaze,[1,0]);assert.equal(store.inside(),true);
  assert.ok(tools.hidden);
  store.walk([1,0],.1);frame();assert.ok(tools.hidden);
  store.walk([1,0],.1);frame();assert.ok(!tools.hidden);
  store.walk([1,0],.1);store.walk([1,0],.1);frame();assert.ok(store.privateFrame());
  for(let i=0;i<6&&store.inside();i++)store.walk([-1,0],.1);
  assert.equal(frame(),camera);assert.equal(store.inside(),false);
  assert.ok(resumed.position.distanceTo(origin.position)<1e-8&&Math.abs(resumed.yaw)<1e-8);
  assert.ok(tools.hidden);
});

test('the near plane cannot erase the opening a millimetre before or after the sill',()=>{
  const c=catalog(),{camera,world,room}=storeScene(c,inventory(c));
  const passes=[],renderer={autoClear:true,shadowMap:{needsUpdate:false},clearDepth(){},
    render:s=>passes.push(s===world?'lab':'stock')};
  camera.near=.012;
  for(const aspect of [.7,2.31])for(const sign of [-1,1]){
    camera.aspect=aspect;camera.updateProjectionMatrix();
    camera.position.set(4.766+sign*.001,1.805,axis);
    camera.lookAt(4.766-sign,1.805,axis);
    room.draw(true,true,1,null,camera);
    passes.length=0;room.space.render(renderer,camera);
    assert.deepEqual(passes,['lab','stock']);
  }
});
