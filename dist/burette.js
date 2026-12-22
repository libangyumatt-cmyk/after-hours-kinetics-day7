import * as T from './vendor/three.module.min.js';

// Shared by the mesh, the receiving target and the padded bench footprint.
export const standWidth=.47,standDepth=.44;
export const leadClearance=Math.hypot(standWidth,standDepth)/2+.01;

// All contacts and the flowing column share this movable stand's transform.
export function mountBurette(h,hitbox,liquidSurface){
  const {world,V,box,tube,ring,plane,tex,label,flat,darkSteel,steel,silver,lilac}=h;
  const stand=new T.Group();
  stand.position.y=1.059;
  stand.userData.assembly='burette';
  stand.visible=false;
  world.add(stand);
  const glass=flat(0xe8e6fa,{transparent:true,opacity:.26,depthWrite:false});
  const clear=flat(0x9dcad4,{transparent:true,opacity:.80,depthWrite:false});
  const brass=flat(0xc6a276);
  const nozzle=.65, bottom=.84, span=.74, lip=bottom+span;
  box(standWidth,.047,standDepth,darkSteel,0,.024,0,stand,false);
  ring(.175,.005,lilac,0,.049,.01,stand);
  tube(.019,1.46,steel,-.201,.77,-.112,stand,false);
  for(const y of [.93,1.40]){
    box(.233,.036,.04,silver,-.095,y,-.112,stand,false);
    box(.038,.036,.073,steel,0,y,-.077,stand,false);
    // Open jaws grip the rear half, leaving the entire graduation face clear.
    const clamp=new T.Mesh(new T.TorusGeometry(.055,.007,9,24,Math.PI),darkSteel);
    clamp.rotation.x=-Math.PI/2;
    clamp.position.set(0,y,.01);stand.add(clamp);
  }
  tube(.049,span,glass,0,bottom+span/2,.01,stand,false);
  ring(.052,.007,silver,0,lip,.01,stand);
  const column=tube(.043,1,clear,0,0,.01,stand,false);
  const reading=new T.Group();
  reading.position.z=.01;stand.add(reading);
  const reader={group:reading,front:()=>stand.rotation.y,level:0,spec:{r:.052,height:lip}};
  // The lowest point of the concave liquid surface meets the printed line.
  // Keep the zero below the lip and the 50 mark above the lower fitting.
  const low=bottom+.024,high=lip-.024;
  let lastLevel;
  const scale=tex(248,4096,g=>{
    g.fillStyle='#282439';g.strokeStyle='#fcf9ef';g.lineWidth=6;
    g.font='bold 56px monospace';g.textBaseline='middle';
    for(let tick=0;tick<=250;tick++){
      const y=48+tick*16,major=tick%5===0,len=major?136:64;
      g.fillStyle='#fcf9ef';g.fillRect(2,y-4,len+4,8);
      g.fillStyle='#282439';g.fillRect(4,y-2,len,4);
      if(major){
        g.strokeText(tick/5,149,y);g.fillText(tick/5,149,y);
      }
    }
  });
  plane(.093,(high-low)*4096/4000,flat(0xffffff,{map:scale,transparent:true,depthWrite:false}),
    0,(high+low)/2,.051,reading).renderOrder=4;
  tube(.041,.08,glass,0,.80,.01,stand,false,16,.015);
  tube(.011,.125,silver,0,nozzle+.0625,.01,stand,false);
  tube(.045,.13,darkSteel,0,.756,.046,stand,false).rotation.x=Math.PI/2;
  const valve=box(.196,.043,.045,lilac,0,.756,.131,stand,false);
  tube(.019,.028,brass,0,.756,.165,stand,false).rotation.x=Math.PI/2;
  const flow=tube(.006,1,clear,0,0,.01,stand,false);
  flow.raycast=()=>{};
  label(.39,.046,'BURETTE','50 mL','#ece6ff','#353043',0,.024,standDepth/2+.002,stand);
  hitbox('glass:burette',.205,.755,.16,0,1.222,.01,stand);
  hitbox('glass:valve',.285,.162,.225,0,.748,.096,stand);
  hitbox('glass:buret',standWidth,.124,standDepth,0,.065,0,stand);
  stand.traverse(o=>{if(o.isMesh)o.userData.burette=true;});
  const stream=tube(.006,1,clear,0,0,0,world,false);
  stream.raycast=()=>{};stream.visible=false;
  let disposal=null;
  function discard(ul){
    disposal={start:performance.now(),ml:ul/1000};
  }
  // The normal hand transform is restored by placement before every frame.
  // Pivot the upper lip of the carried assembly over the real waste opening.
  function emptying(now,held,mouth){
    stream.visible=false;
    const elapsed=disposal?(now-disposal.start)/1050:1;
    if(!held||elapsed>=1){disposal=null;return 0;}
    const ease=T.MathUtils.smoothstep,t=Math.max(0,elapsed);
    const reach=ease(t,0,.31)*(1-ease(t,.71,1)),angle=ease(t,.10,.32)*(1-ease(t,.68,.90))*1.98;
    const turn=new T.Quaternion().setFromEuler(new T.Euler(0,0,angle));
    const size=.54;
    const pivot=V(-.05,lip,.01).multiplyScalar(size).applyQuaternion(turn);
    stand.position.lerp(mouth.clone().add(V(0,.18,0)).sub(pivot),reach);
    stand.scale.lerp(V(size,size,size),reach);stand.quaternion.slerp(turn,reach);
    stream.visible=t>.32&&t<.68;
    stream.position.copy(mouth);stream.position.y+=.09;stream.scale.y=.18;
    return disposal.ml*(1-ease(t,.32,.68));
  }
  function draw(s,pending,docked,atEye){
    stand.visible=!!s;
    if(!stand.visible)return false;
    const b=s.burette;
    valve.rotation.z=b.open?Math.PI/2:0;
    const ml=Math.max(0,b.ml-pending);
    reader.level=low+(high-low)*ml/50;
    column.visible=ml>0;
    if(column.visible){
      if(lastLevel!==reader.level){
        liquidSurface(column,reader.level,Number(atEye),reader.spec,bottom);
        lastLevel=reader.level;
      }
      column.userData.surface.value.z=Number(atEye);
      column.material.color.setHex(b.solution?.iron||b.solution?.unknownIron?0xa9c76f:b.solution?.curcumin?0xe9b133:0x9dcad4);
      flow.material.color.copy(column.material.color);
    }
    flow.visible=docked&&!pending&&Glassware.outlet(s)>0;
    if(flow.visible){
      const spec=Glassware.specs[Glassware.at(s,'buret')];
      const end=.047+spec.height-.015;
      flow.position.y=(nozzle+end)/2;flow.scale.y=nozzle-end;
    }
    return flow.visible;
  }
  return {stand,reader,draw,discard,emptying,busy:()=>!!disposal,base:(offset=0)=>stand.localToWorld(V(0,.048-offset,.01)),mouth:()=>stand.localToWorld(V(0,lip,.01))};
}
