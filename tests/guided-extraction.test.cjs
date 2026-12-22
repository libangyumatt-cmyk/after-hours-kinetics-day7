const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../dist/vendor/three.module.min.js');
const {extractionFrame:frame,extractionBench}=require('../dist/guided-extraction.js');
const G=require('../dist/pigment-guide.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
const moving=t=>t>0&&t<1;

test('Part C | continuous extraction, three vents and liquid balance through every handoff',()=>{
  assert.deepEqual(frame('filter',1),frame('settle',0));
  assert.deepEqual(frame('settle',1),frame('layer',0));
  let open=false,vents=0;
  for(const p of ['filter','settle','layer'])for(let i=0;i<=1000;i++){
    const k=frame(p,i/1000);
    const amounts=[k.flask,k.bowl,k.filtrate,k.water,k.green,.6*k.drain,.4*k.tube,.4*k.charge,.4*k.final];
    assert.ok(amounts.every(v=>v>=0));
    near(amounts.reduce((a,b)=>a+b),k.slurry.flow*.52+k.rinse.flow*.48);
    if(k.transfer.lift){near(k.head,1);near(k.release,1);}
    if(moving(k.transfer.flow))near(k.cap,0);
    if(k.vent&&!open)vents++;
    open=!!k.vent;
    if(k.vent||k.rock){near(k.cap,1);near(k.split,0);near(k.transfer.flow,1);}
    if(moving(k.moveWater)||moving(k.moveTube)||moving(k.forward))near(k.valve,0);
    if(moving(k.drain)){near(k.moveWater,0);near(k.green,.4);}
    if(moving(k.collect)){near(k.moveTube,1);near(k.forward,0);near(k.drain,1);}
    if(moving(k.drain)||moving(k.collect)){near(k.split,1);near(k.valve,1);near(k.cap,0);}
    if(k.pipette.pickup){near(k.stir,0);near(k.drying,1);near(k.forward,1);}
  }
  assert.equal(vents,3);
  const end=frame('layer',1);
  near(end.valve,0);near(end.final,1);near(end.drain,1);
});

// Use the production geometry and transforms without a GPU or DOM.
function bench(){
  const root=new T.Group(),V=(...args)=>new T.Vector3(...args);
  function attach(o,x,y,z,g){g.add(o);o.position.set(x,y,z);return o;}
  const node=(g,x=0,y=0,z=0)=>attach(new T.Group(),x,y,z,g);
  const put=(geo,mat,x,y,z,g)=>attach(new T.Mesh(geo,mat),x,y,z,g);
  const flat=color=>new T.MeshBasicMaterial({color}),rim=flat(0xddddee);
  const {draw}=extractionBench({
    vacuum:()=>{},put,V,flat,std:flat,bone:rim,darkSteel:rim,silver:rim,lilac:rim,tex:()=>new T.Texture(),
    tube:(r,h,...rest)=>put(new T.CylinderGeometry(r,r,h),...rest),
    box:(w,h,d,...rest)=>put(new T.BoxGeometry(w,h,d),...rest),
    ring:(r,w,...rest)=>put(new T.TorusGeometry(r,w),...rest),
    rod:(a,b,r,m,g)=>put(new T.CylinderGeometry(r,r,1),m,0,0,0,g)
  },{node,rim,pane:rim},root);
  return {draw:(p,u,v,t)=>draw(p,u,v,t,()=>{}),get:n=>root.getObjectByName(n)};
}

test('Part C | the visible outlet serves the actual receiver, without moving the stand or leaking motion across replay',()=>{
  const {draw,get}=bench(),s=G.draft();
  while(G.step(s)[1]!=='filter')assert.ok(G.act(s,G.step(s)[4]));
  const count=get('ring stand').parent.children.length;
  for(const p of ['filter','settle','layer']){
    const snapshot=G.save(s),trial=G.restore(snapshot);
    assert.ok(G.act(trial,G.step(s)[4]));
    const v=s.glass.vessels,t=trial.glass.vessels;
    const show=u=>draw(p,u,v,t);
    const start=show(0);
    if(p==='layer'){
      assert.ok(start.upper.visible&&start.lower.visible);
      assert.ok(!G.act(s,'lower'));
      near(t.beaker2.ml,15);near(t.organic2.ml,10);near(t.organic1.ml,0);
    }
    if(p==='settle'){near(t.separator.ml,25);near(t.separator.vents,3);}
    if(p==='filter'){near(t.filter.ml,25);near(t.filter.cake,3);}
    const [source,edge,height]={
      filter:['mixing flask',.003-.115,.45],
      settle:['side arm',.401-.149,.739],
      layer:['drying tube',.623-.058,.233]
    }[p];
    const donor=get(source),wall=donor.children.find(o=>o.geometry?.type==='LatheGeometry');
    const point=V=>V.applyQuaternion(donor.quaternion).add(donor.position);
    for(let i=0;i<=200;i++){
      const state=show(i/200),stand=get('ring stand');
      assert.equal(stand.parent.children.length,count);
      if(p==='layer'){
        near(donor.rotation.z,0);near(get('extract tube').rotation.z,0);
        const k=frame(p,i/200),pip=get('transfer pipette');
        if(moving(k.pipette.draw)){
          near(pip.position.x,donor.position.x);near(pip.position.z,donor.position.z);
          assert.ok(pip.position.y>=donor.position.y+.027);
        }
        if(k.pipette.empty>.01&&k.pipette.empty<.99)assert.ok(get('pipette stream').visible);
        if(k.charge>.001)assert.ok(pip.visible&&get('pipette contents').visible);
      }
      if(donor.rotation.z){
        const vertices=wall.geometry.attributes.position;
        for(let n=0;n<vertices.count;n++){
          const {x,y}=point(new T.Vector3().fromBufferAttribute(vertices,n));
          assert.ok(x<edge||y>height,source+' crosses receiver rim at frame '+i);
        }
      }
      near(stand.position.y,0);near(stand.rotation.z,0);
      for(const [jet,to] of [['water stream','aqueous receiver'],['organic stream','drying tube'],['pipette stream','extract tube']]){
        const stream=get(jet),receiver=get(to);
        if(!stream.visible)continue;
        near(stream.position.x,receiver.position.x);near(stream.position.z,receiver.position.z);
        if(jet!=='pipette stream'){
          near(receiver.position.x,stand.position.x);near(receiver.position.z,stand.position.z);
          near(stream.position.y+stream.scale.y/2,.288);near(state.funnel.rotation.z,0);
        }
      }
    }
    show(.5);show(0);
    for(const jet of ['slurry','filter feed','filtrate','funnel feed','water stream','organic stream','pipette stream']){
      assert.equal(get(jet).visible,false,jet);
    }
    assert.equal(G.save(s),snapshot);
    assert.ok(G.act(s,G.step(s)[4]));assert.deepEqual(s,trial);
  }
});

test('The same hood hose joins a live side arm, follows relocated glass, then parks without a detached line',()=>{
  const {hoodBench,hoseReach,vacuumOutlet}=require('../dist/hood-vacuum.js');
  const V=(...a)=>new T.Vector3(...a),hood=new T.Group(),arm=new T.Group();
  hood.position.set(hoodBench.x,1,hoodBench.z-.32);
  const put=(geo,mat,x,y,z,g)=>{
    const m=new T.Mesh(geo,mat);g.add(m);m.position.set(x,y,z);return m;
  };
  const flat=color=>new T.MeshBasicMaterial({color});
  const outlet=vacuumOutlet({V,put,flat,std:flat,label:()=>{},
    box:(w,h,d,...args)=>put(new T.BoxGeometry(w,h,d),...args),
    tube:(r,h,...args)=>put(new T.CylinderGeometry(r,r,h),...args)
  },hood,()=>new T.Group());
  const plate=hood.children[0],hose=plate.children.find(m=>m.geometry?.type==='BufferGeometry');
  const end=()=>plate.localToWorld(hose.geometry.parameters.path.getPoint(1));
  outlet(true,null);
  const parked=end();
  for(const x of [2.32,3.15,3.95]){
    const point={...hoodBench,x};
    assert.ok(hoseReach({slot:'table',point}));
    assert.ok(!hoseReach({slot:'hand',point}));
    assert.ok(!hoseReach({slot:'table',point:{...point,z:0}}));
    arm.position.set(x-.147,hoodBench.y+.219,hoodBench.z-.064);
    outlet(true,arm);near(end().distanceTo(arm.position),0);
    const geo=hose.geometry;
    outlet(true,arm);assert.equal(hose.geometry,geo);
    for(const p of geo.parameters.path.getPoints(100))assert.ok(plate.localToWorld(p).y>hoodBench.y);
    outlet(true,arm,1);near(end().distanceTo(parked),0);
  }
  outlet(false);assert.equal(plate.visible,false);
});
