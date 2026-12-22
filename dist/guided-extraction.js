import * as T from './vendor/three.module.min.js';
import {mortarContents} from './spinach.js?v=187';

const ease=T.MathUtils.smoothstep;
const pulse=(u,a,b,c,d)=>ease(u,a,b)-ease(u,c,d);
const pour=(u,a,b,c,d)=>({lift:pulse(u,a,b,c,d),flow:ease(u,b,c)});

export function bulbPose(q){
  return {
    pickup:ease(q,0,.13),dip:pulse(q,.13,.23,.42,.53),
    draw:ease(q,.23,.42),over:ease(q,.53,.68),lower:pulse(q,.68,.73,.88,.93),
    empty:ease(q,.73,.88),away:ease(q,.93,1)
  };
}

// One-piece translucent transfer pipet. Both scenes animate from the
// tip, which tracks the supernatant and clears the bed before crossing.
export function disposablePipet(parent){
  const pip=new T.Group();
  parent.add(pip);pip.name='transfer pipette';pip.visible=false;
  const shell=new T.MeshStandardMaterial({color:0xeeeafa,roughness:.41,transparent:true,opacity:.49,depthWrite:false});
  const body=[[0,.006],[.065,.012],[.09,.022],[.315,.022],[.335,.018],[.35,.018]];
  pip.add(new T.Mesh(new T.LatheGeometry(body.map(([y,r])=>new T.Vector2(r,y)),24),shell));
  const bulb=new T.Mesh(new T.SphereGeometry(.044,20,16),shell.clone());
  bulb.material.opacity=.76;bulb.position.y=.417;bulb.scale.y=1.71;pip.add(bulb);
  const tint=new T.MeshBasicMaterial({color:0x579337});
  const column=new T.Mesh(new T.CylinderGeometry(.019,.019,1,18),tint);
  const tip=new T.Mesh(new T.CylinderGeometry(.011,.005,.09,16),tint);
  column.name='pipette contents';tip.position.y=.045;pip.add(column,tip);
  function fill(a,q,color){
    if(color)tint.color.copy(color);
    bulb.scale.x=bulb.scale.z=1-.32*(a.dip*(1-a.draw)+a.empty*(1-a.away));
    column.visible=tip.visible=q>.001;
    column.scale.y=.22*q;column.position.y=.09+.11*q;
  }
  return {pip,fill};
}

// The clock, tools and liquids use the same normalized Guided motion.
// Evaluate from scratch so a cancelled action or a replay needs no undo.
const layerTime=u=>Math.min(.792,u*3250/2430)+Math.max(0,u-.792*2430/3250)*.208/(1-.792*2430/3250);
export function extractionFrame(phase,u,aqueous=.6){
  const f=phase==='filter'?u:1,s=phase==='settle'?u:phase==='layer'?1:0,l=phase==='layer'?layerTime(u):0;
  const slurry=pour(f,.02,.117,.211,.286),rinse=pour(f,.30,.38,.449,.517);
  const batch=.52*slurry.flow+.48*rinse.flow;
  const feed=pour(f,.625,.719,.836,.933),filtered=ease(f,.744,.955);
  const transfer=pour(s,.146,.254,.365,.456);
  const shake=Math.min(3,3*Math.max(0,(s-.46)/.33)),cycle=shake%1;
  const split=ease(s,.79,.957);
  // Keep the original valve choreography. Reserve the last four seconds
  // at normal speed for lifting clear supernatant and emptying the pipette.
  const q=Math.max(0,(l-.792)/.208),pipette=bulbPose(q);
  const drain=ease(l,.063,.221),collect=ease(l,.421,.557);
  const water=aqueous*(transfer.flow-drain),green=(1-aqueous)*(transfer.flow-collect);
  return {slurry,rinse,feed,transfer,pipette,
    wash:ease(f,.278,.313),swirl:pulse(f,.506,.55,.597,.639),cake:feed.flow,
    flask:batch-feed.flow,bowl:feed.flow-filtered,filtrate:filtered-transfer.flow,
    release:ease(s,.005,.044),head:ease(s,.045,.141),
    cap:ease(s,.385,.454)-ease(s,.788,.85),
    rock:pulse(cycle,0,.21,.46,.59)*Math.sin(cycle*3*Math.PI),
    vent:pulse(cycle,.57,.68,.82,.98),vents:Math.min(3,Math.floor(shake)),
    split,water,green,drain,collect,
    valve:pulse(l,.012,.059,.221,.26)+pulse(l,.392,.419,.557,.593),
    moveWater:ease(l,.263,.342),moveTube:ease(l,.31,.39),forward:ease(l,.593,.683),
    drying:ease(l,.68,.723),stir:pulse(l,.685,.71,.741,.757),
    tube:collect-pipette.draw,charge:pipette.draw-pipette.empty,final:pipette.empty};
}

// Revolved vessel profiles [height,radius]. Slice the liquid horizontally
// even when the donor tips. Each slice is a circular segment whose chord
// lies on the free surface. No scene-wide clipping planes or extra passes.
function liquidShape(profile,rows=40){
  const [bottom]=profile[0],[top,rim]=profile.at(-1),dy=(top-bottom)/rows;
  const levels=Array.from({length:rows+1},(_,i)=>{
    const y=i===rows?top:bottom+dy*i;
    const k=profile.findIndex(([h])=>h>=y);
    const [h,b]=profile[k],[l,a]=profile[Math.max(0,k-1)];
    return [y,k?a+(b-a)*(y-l)/(h-l):b];
  });
  const total=levels.reduce((v,[,r],i)=>v+(i&&i<rows?1:.5)*Math.PI*r*r,0);
  function ratio(angle,height){
    const sin=Math.sin(angle),cos=Math.cos(angle);
    let v=0;
    for(let i=0;i<=rows;i++){
      const [y,r]=levels[i],x=(y*cos-height)/(r*sin);
      const sector=x>=1?0:x<=-1?Math.PI:Math.acos(x)-x*Math.sqrt(1-x*x);
      v+=(i&&i<rows?1:.5)*sector*r*r;
    }
    return v/total;
  }
  const lip=a=>top*Math.cos(a)-rim*Math.sin(a);
  function angleFor(fill){
    let a=.001,b=2.36;
    for(let i=0;i<12;i++){
      const m=(a+b)*.5;
      if(ratio(m,lip(m))>fill)a=m;else b=m;
    }
    return (a+b)*.5;
  }
  function upright(fill){
    if(fill<=0)return bottom;
    let v=total*fill;
    for(let i=1;i<=rows;i++){
      const area=Math.PI*(levels[i-1][1]**2+levels[i][1]**2)*.5;
      if(v<=area)return levels[i-1][0]+dy*v/area;
      v-=area;
    }
    return top;
  }
  return {levels,lip,angleFor,ratio,upright,top,rim};
}

export function extractionBench(h,kit,root){
  const {put,box,tube,ring,rod,V,flat,std,silver,darkSteel,bone,lilac}=h;
  const {node,pane,rim}=kit;
  const stage=node(root);
  const green=0x579337,olive=0x577637,clear=0x99cddb;
  const aqueousTint=new T.Color(clear),extractTint=new T.Color(green);
  const porcelain=std(0xf3eadf,.05,.47),paper=flat(0xefe9d2);
  const glass=pane.clone();glass.opacity=.155;
  const wall=(parent,profile,material=glass)=>put(new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),36),material,0,0,0,parent,false);
  const position=(o,[x,y,z])=>{o.position.set(x,y,z);o.rotation.set(0,0,0);};
  const axis=V(0,1,0);
  function line(o,a,b,r){
    const delta=b.clone().sub(a),length=delta.length();
    o.visible=r>.0001&&length>.0001;
    if(!o.visible)return;
    o.position.copy(a).lerp(b,.5);o.scale.set(r,length,r);
    o.quaternion.setFromUnitVectors(axis,delta.normalize());
  }
  function stream(name,color){
    const jet=tube(1,1,flat(color),0,0,0,stage,false,12);
    jet.name=name;
    return (a,b,flow,r=.012)=>line(jet,a,b,r*Math.min(1,flow*16,(1-flow)*16));
  }
  // Reuse the same small mesh for the entire action, including tilted
  // planes and the two independently selectable phase volumes.
  function fill(parent,shape,color){
    const {levels,top,upright,lip,ratio}=shape;
    const sides=28,N=sides+1,count=levels.length;
    const data=new T.BufferAttribute(new Float32Array((count+2)*N*3),3),faces=[];
    for(let j=0;j<=count;j++)for(let i=0;i<N;i++){
      const a=j*N+i,b=j*N+(i+1)%N;
      faces.push(a,b,a+N,b,b+N,a+N);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',data);geo.setIndex(faces);
    const mat=std(color,.035,.29,{side:T.DoubleSide,emissive:0x0b1006});
    const o=put(geo,mat,0,0,0,parent,false);o.frustumCulled=false;
    let prior;
    function set(hi,lo=0,tilt=0,atLip=false){
      o.visible=hi-lo>.0001;
      if(!o.visible){prior=null;return;}
      const key=[hi,lo,tilt,atLip].join('/');
      if(key===prior)return;
      prior=key;
      const sin=Math.sin(tilt),cos=Math.cos(tilt);
      const base=upright(lo);
      let height=upright(hi);
      if(tilt>.002){
        height=lip(tilt);
        if(!atLip){
          let a=-top,b=height;
          for(let i=0;i<12;i++){
            const mid=(a+b)*.5;
            if(ratio(tilt,mid)>hi)b=mid;else a=mid;
          }
          height=(a+b)*.5;
        }
      }
      let n=0;
      for(let j=-1;j<=count;j++){
        let [y,r]=levels[Math.max(0,Math.min(j,count-1))];
        let half=Math.PI,Y=y;
        if(tilt>.002)half=Math.acos(T.MathUtils.clamp((y*cos-height)/(r*sin),-1,1));
        else{
          Y=T.MathUtils.clamp(y,base,height);
          if(Y!==y){
            const n=(Y-levels[0][0])/(top-levels[0][0])*(count-1);
            const i=Math.min(count-2,Math.floor(n));
            r=T.MathUtils.lerp(levels[i][1],levels[i+1][1],n-i);
          }
        }
        const R=.975*r;
        for(let i=0;i<N;i++){
          const theta=half*(2*i/sides-1);
          if(j<0||j===count)data.setXYZ(n++,R*(1+Math.cos(half))*.5,Y,0);
          else data.setXYZ(n++,R*Math.cos(theta),Y,R*Math.sin(theta));
        }
      }
      data.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
    }
    return {o,set};
  }
  function vessel(home,profile,color,capacity){
    const o=node(stage),shape=liquidShape(profile),fluid=fill(o,shape,color);
    wall(o,profile);
    const {top,rim:r}=shape;
    ring(r,.005,rim,0,top,0,o);ring(profile[0][1],.004,rim,0,profile[0][0],0,o);
    const mouth=()=>o.position.clone().add(V(0,top,0));
    function tip(m,dest,space=.088){
      const remaining=capacity*(1-m.flow);
      if(!m.lift)return mouth();
      // Raise, then begin rotating before crossing the far rim.
      // Reversing this path also clears it on the way back.
      const angle=ease(m.lift,.33,.97)*shape.angleFor(Math.max(.0001,remaining));
      const edge=V(r,top,0).applyAxisAngle(V(0,0,1),-angle);
      const landing=dest.clone().add(V(0,space,0));
      o.rotation.z=-angle;
      const t=m.lift;
      const y=T.MathUtils.lerp(o.position.y,landing.y-edge.y,ease(t,0,.36));
      o.position.lerp(landing.sub(edge),ease(t,.60,.97));
      o.position.y=y+.038*Math.sin(Math.PI*t);
      fluid.set(remaining,0,angle,t===1);
      return edge.add(o.position);
    }
    return {o,home,shape,fluid,mouth,tip,reset:()=>position(o,home)};
  }
  const flask=vessel([-.35,0,-.075],[[.012,.109],[.048,.109],[.21,.044],[.288,.044]],olive,.48);
  const filter=vessel([.003,0,-.075],[[.013,.141],[.121,.141],[.237,.051],[.295,.051]],green,.26);
  // Filter and its removable porcelain head. Pulp stays on the paper
  // when the side-arm flask is lifted to the open separatory funnel.
  const head=node(stage),cake=node(head);
  wall(head,[[0,.029],[.054,.029],[.099,.113],[.182,.113],[.182,.104],[.109,.104],[.109,.001]],porcelain);
  ring(.109,.006,bone,0,.182,0,head);
  tube(.054,.031,darkSteel,0,.034,0,head,false);
  tube(.104,.004,paper,0,.111,0,head,false);
  tube(.099,.012,flat(0x415a2d),0,.006,0,cake,false);
  for(let i=0;i<15;i++){
    const a=i*2.4,r=.08*Math.sqrt(i/15);
    box(.023,.007,.017,flat(i%2?0x61823b:0x49692c),r*Math.cos(a),.013,r*Math.sin(a),cake,false).rotation.y=a;
  }
  cake.position.y=.114;
  const slurry=tube(.099,1,flat(olive),0,0,0,head,false);
  const barb=node(filter.o,-.112,.211,-.111);
  rod([-.055,.186,-.055],barb.position.toArray(),.017,rim,filter.o).castShadow=false;
  tube(.02,.028,darkSteel,0,0,0,barb,false).rotation.z=.66;
  const funnel=node(stage),rack=node(stage,.401,0,-.075);
  box(.366,.025,.3,darkSteel,.035,.013,0,rack,false);
  rod([.196,.019,-.062],[.196,.705,-.062],.013,silver,rack);
  rod([.196,.54,-.062],[.132,.54,-.042],.014,darkSteel,rack);
  ring(.149,.009,darkSteel,0,.54,0,rack);
  const profile=[[.395,.022],[.524,.133],[.554,.141],[.602,.141],[.636,.127],[.684,.048],[.739,.048]];
  wall(funnel,profile);ring(.049,.006,rim,0,.739,0,funnel);
  tube(.014,.111,glass,0,.343,0,funnel,false);
  ring(.014,.003,rim,0,.288,0,funnel);
  const handle=node(funnel,0,.354,0);
  tube(.025,.062,silver,0,.354,0,funnel,false).rotation.x=Math.PI/2;
  box(.116,.023,.019,lilac,0,0,.041,handle,false);
  const cap=node(stage);
  tube(.04,.045,bone,0,0,0,cap,false);tube(.062,.018,lilac,0,.029,0,cap,false);
  const shape=liquidShape(profile),bottom=fill(funnel,shape,clear),top=fill(funnel,shape,green);
  const receiver=vessel([.401,.027,-.075],[[.008,.096],[.166,.096]],clear,.68);
  const first=vessel([.666,0,.116],[[.006,.058],[.233,.058]],green,.56);
  const second=vessel([.623,0,.293],[[.006,.058],[.233,.058]],green,.56);
  for(const v of [first,second,receiver]){
    for(let i=0;i<4;i++)box(.032,.003,.003,bone,-.02,.045+i*.035,v.shape.rim-.002,v.o,false);
  }
  const salt=tube(.054,.014,paper,0,.016,0,first.o,false);
  const stirrer=tube(.008,.32,rim,0,0,0,stage,false);
  const rodRest=V(.362,.011,.411);
  const mortar=node(stage,-.628,0,-.045);
  wall(mortar,[[.007,.001],[.007,.09],[.183,.143],[.183,.123],[.032,.072],[.032,.001]],porcelain);
  const leaves=mortarContents(h,mortar);
  const pestle=tube(.023,.255,bone,-.60,.025,.169,stage,false);
  pestle.rotation.z=1.45;pestle.rotation.x=.3;
  const rinse=tube(.104,1,flat(0x829b44),0,0,0,mortar,false);
  flask.o.name='mixing flask';filter.o.name='side arm';
  rack.name='ring stand';receiver.o.name='aqueous receiver';
  first.o.name='drying tube';second.o.name='extract tube';
  const slurryJet=stream('slurry',olive),feedJet=stream('filter feed',olive),vacuumJet=stream('filtrate',green);
  const inletJet=stream('funnel feed',green),waterJet=stream('water stream',clear);
  const extractJet=stream('organic stream',green),outJet=stream('pipette stream',green);
  const {pip,fill:chargePipet}=disposablePipet(stage);

  const point=(o,x,y,z=0)=>V(x,y,z).applyQuaternion(o.quaternion).add(o.position);
  // Only translate once the base is clear of the stand. Even the taller
  // tube fits beneath the outlet at this height (0.039 + 0.233 < 0.288).
  function exchange(o,to,t){
    const y=o.position.y;
    o.position.lerp(to,ease(t,.18,.82));
    o.position.y=T.MathUtils.lerp(y,.039,ease(t,0,.18))+(.001*Math.sin(t*Math.PI))
      +(to.y-.039)*ease(t,.82,1);
  }
  function draw(p,u,v,trial,display){
    stage.visible=true;
    const result=p==='layer'?v.separator:trial.separator;
    const fraction=result.ml?1-result.solution.heptane/(1000*result.ml):.6;
    const k=extractionFrame(p,u,fraction);
    const f=p==='filter'?u:1,s=p==='settle'?u:p==='filter'?0:1,l=p==='layer'?layerTime(u):0;
    for(const obj of [flask,filter,receiver,first,second])obj.reset();
    const pour=k.slurry.lift?k.slurry:k.rinse;
    const bowlLip=flask.mouth();
    const t=pour.lift;
    mortar.rotation.z=-1.87*ease(t,.42,1);
    const lip=V(.14,.183,0).applyQuaternion(mortar.quaternion);
    mortar.position.set(-.628,0,-.045);
    mortar.position.lerp(bowlLip.clone().add(V(0,.102,0)).sub(lip),ease(t,.66,1));
    mortar.position.y=(bowlLip.y+.102-lip.y)*ease(t,0,.4)+.048*Math.sin(t*Math.PI);
    leaves(3*(1-k.slurry.flow),1);
    rinse.visible=k.wash>k.rinse.flow;
    rinse.scale.y=.04*(k.wash-k.rinse.flow);rinse.position.y=.117+rinse.scale.y/2;
    const surface=(obj,n)=>obj.o.position.clone().add(V(0,obj.shape.upright(n),0));
    slurryJet(lip.add(mortar.position),surface(flask,.48*k.flask),pour.flow);
    // Swirl upright with the base clear of the bench, then pour through
    // the centre of the porcelain cup. Keep the hose with the bench.
    const swirl=k.swirl;
    flask.o.position.add(V(.048*Math.sin(f*135),.059,.039*Math.cos(f*135)).multiplyScalar(swirl));
    const mount=filter.mouth().add(V(0,-.027,0));
    head.position.copy(mount);
    // Lift the filter vertically out of the neck. Carry it behind
    // the mixing flask before lowering to a separate patch of bench.
    head.position.x-=.626*ease(k.head,.26,.77);
    head.position.z-=.299*ease(k.head,.15,.53);
    head.position.y+=.122*ease(k.head,0,.21)-.387*ease(k.head,.74,1);
    const throat=head.position.clone().add(V(0,.139,0));
    const pouring=flask.tip(k.feed,throat,.141);
    if(!k.feed.lift)flask.fluid.set(.48*k.flask);
    feedJet(pouring,throat,k.feed.flow);
    cake.visible=k.cake>0;cake.scale.setScalar(Math.sqrt(k.cake));
    slurry.visible=k.bowl>.0001;slurry.scale.y=.046*k.bowl;slurry.position.y=.127+.023*k.bowl;
    const origin=filter.o.position;
    vacuumJet(origin.clone().add(V(0,.271,0)),origin.clone().add(V(0,filter.shape.upright(.26*k.filtrate),0)),ease(f,.744,.955),.008);
    h.vacuum(true,barb,k.release,f>.68&&s<.005);
    // The ring and foot never follow the glass. Three gentle swirls
    // alternate with upright vents before the liquid resolves into layers.
    funnel.position.copy(rack.position);
    funnel.position.x+=.009*k.rock;
    funnel.rotation.z=.09*k.rock;
    funnel.position.x+=.54*Math.sin(funnel.rotation.z);
    const mouth=point(funnel,0,.739);
    const outlet=point(funnel,0,.288);
    const from=filter.tip(k.transfer,mouth,.089);
    if(!k.transfer.lift)filter.fluid.set(.26*k.filtrate);

    cap.position.set(.689,.024,-.239);
    cap.position.lerp(mouth,ease(k.cap,.41,.86));
    cap.position.y=.024+.827*ease(k.cap,0,.41)-.106*ease(k.cap,.86,1)+.055*k.vent;
    cap.rotation.z=funnel.rotation.z;
    const boundary=.68*k.water;
    const total=boundary+.68*k.green;
    // A single cloudy liquid until the settling interval. Reveal the
    // interface from the bottom without changing total visible volume.
    inletJet(from,point(funnel,0,shape.upright(total)),k.transfer.flow);
    bottom.set(boundary*k.split);
    top.set(total,boundary*k.split);
    bottom.o.material.color.setHex(olive).lerp(aqueousTint,k.split);
    top.o.material.color.setHex(olive).lerp(extractTint,k.split);
    handle.rotation.z=k.valve*Math.PI/2;
    // Drain the aqueous layer first. Close before moving either vessel;
    // the green phase follows into its own tube, never the water beaker.
    exchange(receiver.o,V(.014,0,.227),k.moveWater);
    exchange(first.o,rack.position.clone().add(V(0,.027,0)),k.moveTube);
    exchange(first.o,V(.333,0,.287),k.forward);
    receiver.fluid.set(.68*k.drain);
    first.fluid.set(.56*k.tube+.08*k.drying,.08*k.drying);
    second.fluid.set(.56*k.final);
    waterJet(outlet,surface(receiver,.68*k.drain),k.drain,.008);
    extractJet(outlet,surface(first,.56*k.collect),k.collect,.008);
    salt.visible=k.drying>0;salt.scale.setScalar(Math.sqrt(k.drying));
    const lift=pulse(l,.61,.684,.757,.797);
    stirrer.position.copy(rodRest).lerp(V(.333,.49,.287),lift);
    stirrer.position.addScaledVector(V(.022*Math.sin(l*172),-.29,.013*Math.cos(l*172)),k.stir);
    stirrer.rotation.z=(lift-1)*Math.PI/2-.1*k.stir;
    const a=k.pipette;
    pip.visible=a.pickup>0&&a.away<1;
    const base=first.o.position.clone().lerp(second.o.position,a.over);
    const meniscus=first.shape.upright(.56*k.tube+.08*k.drying);
    pip.position.copy(base);
    pip.position.x+=.58*(1-a.pickup+a.away);
    pip.position.y+=.32-(.32-Math.max(.028,meniscus-.012))*a.dip-.123*a.lower+.065*Math.sin(a.over*Math.PI);
    pip.position.z+=.23*(1-a.pickup+a.away);
    chargePipet(a,k.charge);
    outJet(pip.position,surface(second,.56*k.final),a.empty,.008);
    const caption=p==='filter'?
      f<.277?['Slurry','Into the flask']:f<.51?['Rinse','Combine']:f<.64?['Swirl','Mix the extract']:
      f<.95?['Vacuum','Collect filtrate']:['Filtered','Pulp retained']:
      p==='settle'?s===0?['Filtered','Pulp retained']:s<.146?['Release','Remove filter']:s<.457?['Transfer','Filtrate']:
      s<.79?[k.vent>.2?'Vent':'Swirl',Math.min(3,Math.floor(k.vents)+1)+' of 3']:s<.96?['Settle','Undisturbed']:['Two layers','Observe']:
      l===0?['Two layers','Select a layer']:l<.26?['Drain','Lower layer']:l<.39?['Valve shut','Change vessel']:
      l<.589?['Collect','Upper layer']:l<.792?['Dry','MgSO₄']:a.over<.5?['Bulb pipet','Supernatant']:a.away===0?['Dispense','Tube 2']:['Extract','Ready for TLC'];
    display(...caption);
    return {filter:head,funnel,lower:bottom.o,upper:top.o};
  }
  return {draw};
}
