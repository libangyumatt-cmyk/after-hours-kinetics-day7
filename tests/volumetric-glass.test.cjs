const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const {glassObserver,readingPose}=require('../dist/glass-reading.js');
const T=require('../dist/vendor/three.module.min.js');
const {pouringWater}=require('../dist/pouring-water.js');
const close=(a,b,delta=1e-8)=>assert.ok(Math.abs(a-b)<delta,a+' vs '+b);

test('all eight cylinders use the same physical and eye-level scale, beakers give estimates',()=>{
  const scales=Object.values(G.specs).filter(s=>s.division);
  assert.equal(scales.length,8);
  for(const spec of scales){
    const height=G.levelAt(spec,spec.nominal)-G.levelAt(spec,0);
    for(let i=0;i<=spec.nominal;i+=spec.division)
      close(G.levelAt(spec,i),.034+i*height/spec.nominal);
    const level=G.levelAt(spec,spec.division*8.2);
    close(readingPose(spec,level,390/844,'table').y,level);
  }
  assert.equal(G.volumeLabel(G.specs.beaker,16.245),'≈ 15 mL');
  assert.equal(G.volumeLabel(G.specs.cylinder,16.245),'≈ 16.2 mL');
});

test('integrated bulb profiles meet one line on a narrow neck and allow overfill',()=>{
  const flasks=Object.values(G.specs).filter(s=>s.profile);
  assert.deepEqual(flasks.map(s=>s.nominal).sort((a,b)=>a-b),[10,10,10,10,10,50,50,100,250,500]);
  for(const spec of flasks){
    assert.match(spec.name,/Volumetric flask/);
    const {nominal:n,capacity,mark,height:h}=spec;
    assert.ok(capacity>n*1.01&&mark<h&&G.radiusAt(spec,mark)<spec.r/4);
    assert.equal(G.levelAt(spec,n),mark);
    assert.ok(G.levelAt(spec,n-.001)<mark&&G.levelAt(spec,n+.001)>mark);
    assert.ok(G.levelAt(spec,capacity)<h);
    // Independently integrate the modeled interior by midpoint quadrature.
    const volume=y=>{
      const step=(y-.032)/2048;
      let sum=0;
      for(let i=0;i<2048;i++)sum+=G.radiusAt(spec,.032+(i+.5)*step)**2;
      return sum*step;
    };
    for(const ml of [.15*n,.5*n,.98*n,n,capacity]){
      close(volume(G.levelAt(spec,ml))/volume(mark),ml/n,.00001);
      close(readingPose(spec,G.levelAt(spec,ml),1,'sink').y,G.levelAt(spec,ml));
    }
  }
});

test('low shelf flasks clear the cabinet and each other, and invert independently after placement',()=>{
  const s=G.create(),ids=['iron50','unknown50','std1','std2','std3','std4','std5','dryVial'];
  for(const [i,id] of ids.entries()){
    const spec=G.specs[id];
    assert.ok(Math.abs(spec.x)+spec.r<.9&&spec.z+spec.r<.64&&spec.y+spec.height<.75);
    if(i)assert.ok(spec.x-G.specs[ids[i-1]].x>G.footprint(id)+G.footprint(ids[i-1]));
    assert.ok(G.move(s,id,'hand'));
    if(id==='dryVial'){
      assert.ok(G.move(s,id,'pan'));
      assert.equal(G.reading(s),8.4312);
      continue;
    }
    s.vessels[id].ml=spec.nominal;
    assert.ok(G.place(s,id,{x:-1.2+i*.28,y:1.02,z:.91}));
    assert.ok(G.move(s,id,'hand'));
    assert.ok(G.invert(s,id));
    assert.equal(s.vessels[id].ml,spec.nominal);
    assert.ok(G.place(s,id,{x:-1.2+i*.28,y:1.02,z:.91}));
  }
});

test('a measured solution reaches the mark by pipette, can pass it and conserves mass under inversion',()=>{
  const s=G.create(),f=s.vessels.flask2,op=(id,slot)=>assert.ok(G.move(s,id,slot));
  op('beaker','hand');op('beaker','pan');s.vessels.beaker.ml=18;s.vessels.beaker.solid=.8409;
  G.balance(s,'rod');assert.ok(G.stir(s,'beaker'));G.balance(s,'rod');
  op('flask2','hand');G.place(s,'flask2',{x:-1.2,y:1.02,z:7.04});
  op('beaker','hand');assert.equal(G.pour(s,'flask2'),18);op('beaker','cabinet');
  close(G.concentration(f),.8409/.018);
  op('cylinder3','hand');op('cylinder3','sink');s.running=true;
  G.advance(s,4.5);s.fineFlow=true;G.advance(s,2);s.running=false;
  op('cylinder3','hand');assert.ok(!s.fineFlow);
  assert.equal(G.pour(s,'flask2'),81.5);op('cylinder3','cabinet');
  assert.equal(f.ml,99.5);
  const add=volume=>G.transfer(s,'flask2',{held:true,load:{volume,source:'Water',amounts:[0,0,0]}});
  add(500);assert.equal(f.ml,100);close(G.concentration(f),8.409);
  assert.equal(G.volumeLabel(G.specs.flask2,f.ml),'At 100 mL mark');
  assert.ok(!G.invert(s,'flask2'));op('flask2','hand');assert.ok(G.invert(s,'flask2'));
  assert.ok(f.mixed);op('flask2','pan');add(1);
  assert.equal(f.ml,100.001);assert.ok(!f.mixed);close(G.concentration(f),840.9/100.001);
  assert.equal(G.volumeLabel(G.specs.flask2,f.ml),'Above 100 mL mark');
  op('flask2','hand');op('flask2','sink');s.running=true;G.advance(s,2);
  assert.equal(f.ml,G.specs.flask2.capacity);assert.equal(add(1),null);
  close(f.solution.dissolved,.8409);
  op('flask2','hand');assert.ok(G.invert(s,'flask2'));G.pour(s,'drain');
  assert.ok(!f.mixed&&!f.solution);op('flask2','cabinet');
});

test('stopper mixing dissolves only in liquid and cannot act from a shelf or through a narrow neck with a rod',()=>{
  const s=G.create(),v=s.vessels.flask;
  G.move(s,'flask','hand');v.solid=.71;
  assert.ok(!G.invert(s,'flask'));assert.equal(v.solid,.71);
  G.move(s,'flask','pan');v.ml=50;
  G.balance(s,'rod');assert.ok(!G.stir(s,'flask'));G.balance(s,'rod');
  G.move(s,'flask','hand');assert.ok(G.invert(s,'flask'));
  close(G.concentration(v),14.2);assert.ok(G.invert(s,'flask'));close(v.solution.dissolved,.71);
  const liquid=pouringWater(new T.MeshBasicMaterial(),G),group=new T.Group();
  for(const angle of [0,.56,Math.PI/2,Math.PI]){
    group.rotation.z=angle;liquid.show(group,G.specs.flask,v.ml);
    assert.ok(liquid.mesh.geometry.attributes.position.array.every(Number.isFinite));
  }
});

function rig(slot,spec,aspect,clear=()=>true){
  const camera=new T.PerspectiveCamera(55,aspect,.07,75);
  const home=new T.Vector3(.75,1.805,3.42);
  const room=new T.Group(),group=new T.Group();
  room.rotation.y=Math.PI;room.position.z=8.23;room.add(group);
  if(slot==='sink')group.position.set(-.9,.823,.537);
  else if(slot==='pan')group.position.set(1.15,1.266,.438);
  else if(slot==='hand'){group.position.set(-.75,1.525,4.35);group.scale.setScalar(.28);}
  else group.position.set(1.16,1.02,1.07);
  const piece={group,level:0};
  camera.position.copy(home);
  camera.lookAt(group.getWorldPosition(new T.Vector3()));
  const facing=camera.quaternion.clone(),observer=glassObserver(camera,clear);
  const actual=y=>group.localToWorld(new T.Vector3(0,y,0));
  function frame(on=true,reduced=false){
    observer.restore();
    camera.position.copy(home);camera.fov=55;camera.updateProjectionMatrix();
    return observer.apply(on?'glass':'',slot,piece,spec,16,reduced);
  }
  return {camera,home,facing,piece,frame,actual};
}

test('eye height follows the real meniscus of moved and held glass in desktop, portrait and Expand',()=>{
  for(const aspect of [1.64,365/509,390/844])for(const slot of ['table','sink','hand','pan']){
    for(const spec of Object.values(G.specs).filter(v=>v.division||v.profile)){
      const {camera,piece,frame,actual,home,facing}=rig(slot,spec,aspect);
      for(const ml of [0,.001,spec.nominal*.15,spec.nominal-.25,spec.nominal,spec.capacity]){
        piece.level=ml?G.levelAt(spec,ml):0;
        frame(true,true);
        const centre=actual(piece.level||spec.mark||spec.height*.53);
        close(camera.position.y,centre.y);
        close(camera.getWorldDirection(new T.Vector3()).y,0);
        centre.project(camera);
        close(centre.x,0);close(centre.y,0);
        if(spec.profile){
          const line=actual(spec.mark).project(camera);
          if(!ml||ml===spec.nominal)close(line.y,0);
          else assert.equal(Math.sign(line.y),Math.sign(spec.nominal-ml));
          assert.ok(Math.abs(line.y)<1);
        }else{
          const outward=new T.Vector3(0,0,1).transformDirection(piece.group.matrixWorld);
          close(outward.dot(camera.getWorldDirection(new T.Vector3())),-1);
        }
      }
      frame(false,true);
      close(camera.position.distanceTo(home),0);
      close(camera.quaternion.angleTo(facing),0,1e-7);
      close(camera.near,.07);
      close(camera.fov,55);
      close(piece.group.rotation.y,0);
    }
  }
});
test('crouching and standing clear the sink rim, cancel smoothly and regain the same view',()=>{
  const spec=G.specs.cylinder;
  const {camera,frame,actual,piece,home,facing}=rig('sink',spec,.72);
  const base=actual(0);
  piece.level=G.levelAt(spec,3.1);
  for(const on of [true,false]){
    let n=0;
    do{
      const before=camera.position.clone();
      const moving=frame(on);
      if(camera.position.y<1.04){
        assert.ok(Math.abs(camera.position.x-base.x)<.54);
        assert.ok(Math.abs(camera.position.z-base.z)<.34);
      }
      assert.ok(camera.position.distanceTo(before)<.31);
      if(!moving)break;
      assert.ok(++n<70);
    }while(true);
    assert.ok(n>16);
    close(camera.position.y,on?base.y+piece.level:home.y);
  }
  for(let i=0;i<9;i++)frame();
  for(let i=0;i<10;i++)frame(false);
  close(camera.position.distanceTo(home),0);
  close(camera.quaternion.angleTo(facing),0,1e-7);
});
test('side selection checks neighbouring equipment once and does not orbit with filling',()=>{
  let count=0;
  const spec=G.specs.cylinder3;
  const {camera,piece,frame}=rig('table',spec,1.45,()=>++count===3);
  frame(true,true);
  const start=camera.position.clone();
  piece.level=G.levelAt(spec,53);
  for(let i=0;i<75;i++)frame();
  assert.equal(count,3);
  close(camera.position.x,start.x);close(camera.position.z,start.z);
  assert.notEqual(start.y,camera.position.y);
});
