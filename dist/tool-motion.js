import * as T from './vendor/three.module.min.js';

const {clamp,smoothstep}=T.MathUtils;

// Separate what has left the lip from what has reached the paper. The
// difference is in flight. These are fractions of a single validated dose.
export function powderFlight(t,start,end){
  const u=clamp((t-start)/(end-start),0,1);
  const sent=smoothstep(u,0,.7),landed=smoothstep(u,.30,1);
  return {u,sent,landed,airborne:sent-landed};
}

// A move is already committed by Glassware when the animation starts.
// Gate the LCD on physical contact without writing mass, tare or units.
export function panReadout(){
  let seated=null,gross=0;
  return (load,reading,offset,touches)=>{
    if(load&&touches(load)){
      seated=load;gross=reading+offset;
      return reading;
    }
    if(seated&&touches(seated))return gross-offset;
    seated=null;
    return load?0-offset:reading;
  };
}


// Interpolate the displayed charge, never the stored load. The leaving
// drop takes a short time to move from the tip into the receiver.
export function pipetteStroke(t,draw){
  const stroke=draw?smoothstep(t,.495,.635):smoothstep(t,.492,.586);
  const received=draw?stroke:smoothstep(t,.567,.674);
  const press=draw?smoothstep(t,.325,.456)*(1-stroke):stroke*(1-smoothstep(t,.67,.788));
  return {stroke,received,press,fall:clamp((t-.516)/.158,0,1)};
}

// Align the lower face of the paper/glass before playing a single cue.
// A new grip, a changed destination or a different bench cancels it.
export function contactCues(play){
  const pending=new Map();
  function arm(state,id){
    const target=state.vessels[id];
    pending.set(id,{state,slot:id==='paper'?state.paper:target?.slot,point:target?.point});
  }
  function update(state,touching){
    for(const [id,request] of pending){
      const vessel=state?.vessels[id],slot=id==='paper'?state?.paper:vessel?.slot;
      if(state!==request.state||slot!==request.slot||slot==='hand'||vessel?.point!==request.point){
        pending.delete(id);
      }else if(touching(id,slot)){
        pending.delete(id);
        play(id==='paper'?'paper-rest':'glass-rest');
      }
    }
  }
  return {arm,update,clear:()=>pending.clear()};
}

// Stateless particles are evaluated from the transfer progress, in local
// coordinates. Variable frame rates cannot emit more particles or add mass.
export function shower(parent,color,count=84){
  const geo=new T.IcosahedronGeometry(1,0);
  const grains=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.93}),count);
  const grain=new T.Object3D(),paint=new T.Color(color);
  grains.name='Crystal fall';grains.visible=false;grains.frustumCulled=false;
  grains.raycast=()=>{};parent.add(grains);
  for(let i=0;i<count;i++)grains.setColorAt(i,paint.clone().multiplyScalar(.73+(i*17%31)*.016));
  // Stratify by emission time, not a modular permutation. For example,
  // 59 and 118 have a common factor and used to give only two bursts.
  const seeds=Array.from({length:count},(_,i)=>{
    const p=(i+.5+.31*Math.sin(53.81*i))/count;
    const phase=.5-Math.sin(Math.asin(1-2*p)/3);
    const flight=.30+.022*Math.sin(i*3.16);
    return {at:phase*(1-flight),flight,arc:i*2.399963};
  });
  function show(t,from,to,spread=.021,size=.0031){
    if(!grains.parent)parent.add(grains);
    grains.visible=t>0&&t<1;
    if(!grains.visible)return;
    let n=0;
    for(let i=0;i<count;i++){
      const {at,flight,arc}=seeds[i],u=(t-at)/flight;
      if(u<0||u>1)continue;
      const width=(.16+.84*u)*spread*(.31+.66*(i*19%17)/16);
      grain.position.lerpVectors(from,to,u);
      grain.position.y=T.MathUtils.lerp(from.y,to.y,u*u);
      grain.position.x+=Math.sin(arc)*width;grain.position.z+=Math.cos(arc)*width;
      grain.rotation.set(arc+3*u,u*5,i%9);
      const r=size*(.57+.113*(i%7));
      grain.scale.set(r,.86*r,1.18*r);grain.updateMatrix();
      grains.setMatrixAt(n++,grain.matrix);
    }
    grains.count=n;grains.visible=n>0;grains.instanceMatrix.needsUpdate=true;
  }
  return {mesh:grains,show};
}
