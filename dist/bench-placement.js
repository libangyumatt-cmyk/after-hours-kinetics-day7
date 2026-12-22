import {deskRect,dryingTop,dryer,hoodX,hoodZ,hoodCase} from './room-layout.js?v=189';
import * as T from './vendor/three.module.min.js';
import {standWidth,standDepth,leadClearance} from './burette.js?v=181';
import {bayCentre,shelfSlots} from './aisle-furniture.js?v=154';
import {isInstrumentSlot} from './instrument-lockers.js?v=1';
import {bench,bindContact} from './lab-walk.js?v=189';

// Bounds relative to each group's origin, including the rotated reader dial,
// the timer display and the stock tray's off-centre lip. Last entry is lift.
export const homes={
  timer:{x:-.06,z:-.23},rack:{x:-.77,z:.31},vials:{x:.55,z:.63},
  probe:{x:1.84,z:.22},stock:{x:-2.37,z:0},pipette:{x:-1.36,z:.145},waste:{x:-2.99,z:.88},
  magnet:{x:-1.735,z:7.025}
};
const halfWidth=standWidth/2+.016,halfDepth=standDepth/2+.019;
export const timerScale=.83;
export const uvHome={x:.66,z:1.31};
const shapes={
  uv:[-.28,.28,-.095,.095,.164],
  burette:[-halfWidth,halfWidth,-halfDepth,halfDepth,1.59],
  vis:[-.362,.362,-.302,.402,.38],
  timer:[-.42,.42,-.30,.30,.43].map(v=>v*timerScale),
  rack:[-.38,.38,-.21,.30,.50],
  vials:[-.38,.38,-.19,.26,.36],probe:[-.66,.67,-.39,.47,.58],
  stock:[-.62,.78,-.34,.34,.54],pipette:[-.20,.20,-.165,.165,.78],
  waste:[-.28,.28,-.28,.28,.49],magnet:[-.23,.23,-.24,.24,.15]
};
const fixed=[[-2.33,-1.79,-.86,-.34,.58]];
const ids=Object.keys(homes),surface=1.059;
const preference='after-hours.free.layout.v1',legacy='after-hours.free.timer-position';
export function assembly(part){
  if(part==='glass:uv')return 'uv';
  if(part==='glass:burette')return 'burette';
  if(part==='glass:plate')return 'magnet';
  const id=part?.split(':')[0];
  return Object.hasOwn(shapes,id)?id:null;
}
// At the rear the timer is square to the counter instead of angled.
// Allow a small clearance around the .74 base and the protruding LCD.
const timerHalfWidth=.39*timerScale,timerHalfDepth=.265*timerScale;
const onReturn=({x,z})=>x<elbowX&&z<frontZ;
function bounds(id,p){
  const {x,z}=p;
  if(id==='uv'&&topFor(id,p)===rear&&onReturn(p)){
    const [l,r,b,f,h]=shapes.uv;
    return [x+b,x+f,z+l,z+r,h];
  }
  if(id==='timer'&&topFor(id,p)===rear){
    const w=onReturn(p)?timerHalfDepth:timerHalfWidth;
    const d=onReturn(p)?timerHalfWidth:timerHalfDepth;
    return [x-w,x+w,z-d,z+d,shapes.timer[4]];
  }
  const [l,r,b,f,h]=shapes[id];
  return [x+l,x+r,z+b,z+f,h];
}
const epsilon=1e-8;
function gap([l,r,b,f],[left,right,back,front]){
  return Math.max(left-r,l-right,back-f,b-front);
}
// Only raycast on a glass gesture. Include the room and all movable models
// so that a nearer object masks a tabletop even when it has no hitbox.
export function firstContact(ray,world,ignore){
  for(const hit of ray.intersectObjects(world.children,true)){
    const obj=hit.object;
    if(!obj.isMesh)continue;
    const mat=Array.isArray(obj.material)?obj.material[hit.face.materialIndex]:obj.material;
    if(!mat?.visible||mat.opacity===0)continue;
    let node=obj,id,kit,reagent;
    while(node&&node.visible&&node!==ignore){
      if(node.userData.assembly)kit=node.userData.assembly;
      if(node.userData.vessel)id=node.userData.vessel;
      if(node.userData.reagent)reagent=node.userData.reagent;
      node=node.parent;
    }
    if(!node&&(!ignore||id!==ignore&&kit!==ignore))return {id,kit,reagent,point:hit.point,distance:hit.distance,...(obj.userData.burette?{burette:true}:{})};
  }
  return null;
}
// The leads are world-space tube geometry, rebuilt when either end moves.
export function clearLeads({x,y,z},r,leads){
  if(leads.visible===false||Math.abs(y-surface)>.00001)return true;
  for(const {geometry,visible} of leads.children){
    if(visible===false)continue;
    const p=geometry.getAttribute('position');
    for(let i=0;i<p.count;i++){
      if(Math.hypot(p.getX(i)-x,p.getZ(i)-z)<r)return false;
    }
  }
  return true;
}
// Only upper faces of the physical worktops are eligible. Coordinates are
// world space, including the reversed service counter and west writing desk.
// One connected counter, including the two flush leaves. Do not put a
// collision seam through the elbow or between the balance and drying bays.
const {wallX,wallZ,endZ,elbowX,frontZ,seamX}=dryingTop;
const cutout=[elbowX,-.345,endZ,frontZ];
const dryerBase=[dryer.x-dryer.width*dryer.scale/2,dryer.x+dryer.width*dryer.scale/2,
  dryer.z-dryer.depth*dryer.scale/2,dryer.z+dryer.depth*dryer.scale/2];
const tops=[
  {y:surface,area:[-bench.right,bench.right,bench.back,bench.front-.01],blocked:[[bench.cutX,bench.right,bench.back,bench.cutZ]]},
  {y:.978,area:deskRect([-2.004,2.004,.116,.766]),blocked:[
    [-1.04,.50,.116,.766], // clipboard, pen and paper stack
    [.51,.95,.116,.446] // tray
  ].map(deskRect)},
  {y:1.021,area:[1.50,1.95,7.16,8.015],blocked:[[1.56,1.78,7.75,7.98]]},
  {y:1.021,area:[-.15,.30,7.16,8.015],blocked:[[-.15,.30,7.33,8.015]]},
  {y:1.02,area:[wallX+.04,-.345,endZ,wallZ-.04],blocked:[
    cutout,dryerBase,[seamX,-.345,8.14,wallZ],
    [-1.997,-1.837,7.76,7.94], // upright stirring rod and socket
    [-1.51,-.79,7.45,8.07],[-1.84,-1.56,7.53,8],[-1.90,-1.50,7.40,7.55],
    [-.77,-.44,7.49,7.75],[-.76,-.46,7.82,8.12]
  ]}
];
// Cross-bench equipment keeps world X/Z. Derive its height and facing
// from the counter on placement, while dragging and after reload.
const rear=tops.at(-1);
// The raised parking rail and the sash tracks never accept a working load.
// Leave tall stands and wired assemblies on their existing worktops.
const hood={y:1+hoodCase.deck,area:[
  hoodX-hoodCase.clear/2,hoodX+hoodCase.clear/2,hoodZ+hoodCase.rail+.015,hoodZ+hoodCase.front-.042
],blocked:[]};
tops.push(hood);
const hoodTools=new Set(['timer','uv','magnet','waste','vis']);
function topFor(id,p){
  if(p?.z<bench.back&&hoodTools.has(id))return hood;
  return (id==='timer'||id==='uv'||id==='magnet'||id==='burette')&&p?.z>bench.front?rear:tops[0];
}
function clearOf({x,z,r},[l,right,b,f]){
  return Math.hypot(Math.max(l-x,0,x-right),Math.max(b-z,0,z-f))>=r;
}
export function worktopAt({x,y,z}){
  return tops.find(top=>{
    const [l,r,b,f]=top.area;
    if(top===rear&&(x>elbowX&&z<frontZ||x>seamX&&z>8.14))return false;
    return Math.abs(y-top.y)<.00001&&x>=l&&x<=r&&z>=b&&z<=f;
  });
}
export function fitsGlass(p,r,layout=homes){
  const top=worktopAt(p);
  if(!top||!Number.isFinite(r)||r<=0)return false;
  const [l,right,b,f]=top.area,disk={x:p.x,z:p.z,r};
  return p.x-r>=l&&p.x+r<=right&&p.z-r>=b&&p.z+r<=f&&
    top.blocked.every(box=>clearOf(disk,box))&&
    obstacles(null,layout).every(box=>clearOf(disk,box));
}
function obstacles(id,layout){
  return fixed.concat(Object.keys(layout).filter(key=>key!==id&&layout[key].slot===undefined).map(key=>bounds(key,layout[key])));
}
export function fits(id,p,layout=homes,glass=[]){
  if(!Object.hasOwn(shapes,id)||!Number.isFinite(p?.x)||!Number.isFinite(p.z))return false;
  const box=bounds(id,p),[l,r,b,f]=box;
  const top=topFor(id,p);
  if(top!==tops[0]){
    const [left,right,back,front]=top.area;
    if(l<left||r>right||b<back||f>front||top.blocked.some(other=>gap(box,other)<-epsilon))return false;
  }else if(l < -bench.right||r>bench.right||b<bench.back||f>bench.front||
    (r>bench.cutX&&b<bench.cutZ))return false;
  return glass.every(p=>clearOf(p,box))&&obstacles(id,layout).every(other=>gap(box,other)>=-epsilon);
}
// Extend the existing layout with a discriminated shelf location. An item
// in hand keeps its last committed origin for cancellation and reload.
export function shelfFits(slot,layout,except){
  const valid=shelfSlots.includes(slot)&&except!=='vis'||slot==='vis'&&except==='vis'||isInstrumentSlot(slot);
  return valid&&!Object.keys(layout).some(id=>id!==except&&layout[id]?.slot===slot);
}
function persist(host,layout){
  try{
    host.localStorage.setItem(preference,JSON.stringify(layout));
    host.localStorage.removeItem(legacy);
  }catch{/* Layout still works for this session when storage is blocked. */}
}
// VIS has its own central bay. Keep the eight general-purpose
// cupboard slots available and retain older layouts byte-for-byte on read.
const visHome={slot:'vis'},standHome={x:2.94,z:1.12};
// Resolve the wand last so changing its default position never
// displaces an old glass, bottle or device. Reuse the general cabinet bays.
function addUV(layout,saved,occupied){
  if(shelfFits(saved?.slot,layout))return {slot:saved.slot};
  const clear=p=>fits('uv',p,layout,occupied);
  if(clear(saved))return {x:saved.x,z:saved.z};
  if(clear(uvHome))return uvHome;
  for(const top of [tops[0],rear]){
    const [left,right,back,front]=top.area;
    for(let z=back+.17;z<front;z+=.08)for(let x=left+.17;x<right;x+=.08){
      if(clear({x,z}))return {x,z};
    }
  }
  const slot=shelfSlots.find(slot=>shelfFits(slot,layout));
  return slot===undefined?null:{slot};
}
export function readLayout(host,withVis=false,withStand=false,uvObstacles){
  let data;
  try{data=JSON.parse(host.localStorage.getItem(preference));}catch{}
  const layout=readDevices(host,withVis,data);
  if(withStand)addStand(layout,data?.burette);
  if(uvObstacles||data?.uv){
    const spot=addUV(layout,data?.uv,uvObstacles||[]);
    if(spot)layout.uv=spot;
  }
  return layout;
}
// Add the stand after validating existing equipment. In particular a pre-v138
// bench may already have the VIS or another device at the default site.
function addStand(layout,saved){
  if(shelfFits(saved?.slot,layout)){
    layout.burette={slot:saved.slot};
    return;
  }
  if(fits('burette',saved,layout)){
    layout.burette={x:saved.x,z:saved.z};
    return;
  }
  for(const z of [standHome.z,.34,-.01])for(const x of [standHome.x,3.29,2.42,1.81,1.2,.6,0,-.7,-1.4,-2.1,-2.93,-3.3]){
    if(fitsGlass({x,y:surface,z},leadClearance,layout)){
      layout.burette={x,z};
      return;
    }
  }
  // A heavily rearranged bench may have no free spot on the old search grid.
  for(let z=1.33;z>-.83;z-=.08)for(let x=3.42;x>-3.43;x-=.08){
    if(fits('burette',{x,z},layout)){
      layout.burette={x,z};
      return;
    }
  }
}
function readDevices(host,withVis,data){
  const result=withVis?{...homes,vis:visHome}:{...homes};
  try{
    if(!data){
      const p=JSON.parse(host.localStorage.getItem(legacy));
      if(fits('timer',p)){result.timer={x:p.x,z:p.z};persist(host,result);}
      return result;
    }
    for(const id of ids){
      const p=data[id];
      if(shelfFits(p?.slot,result))result[id]={slot:p.slot};
      else if(Number.isFinite(p?.x)&&Number.isFinite(p.z))result[id]={x:p.x,z:p.z};
    }
    // v94 had one more position. Allocate it only after reserving all
    // surviving slots. The original seven leave at least two holes.
    const centre=ids.find(id=>data[id]?.slot===4);
    if(centre)result[centre]={slot:[3,1,7,5,0,2,6,8].find(slot=>shelfFits(slot,result))};
    // Validate as a set so a pair of exchanged locations survives a reload.
    // Restoring one corrupt entry can displace another. Each pass permanently
    // restores at least one original slot or finishes.
    for(let again=true;again;){
      again=false;
      for(const id of ids)if(result[id].slot===undefined&&result[id]!==homes[id]&&!fits(id,result[id],result)){
        result[id]=homes[id];again=true;
      }
    }
    if(withVis&&isInstrumentSlot(data.vis?.slot)&&shelfFits(data.vis.slot,result,'vis'))result.vis={slot:data.vis.slot};
    else if(withVis&&fits('vis',data.vis,result))result.vis={x:data.vis.x,z:data.vis.z};
  }catch{/* Missing or corrupt preferences use the canonical bench. */}
  return result;
}

// Project the *foot* of the assembly, retaining the screen offset from the
// grabbed point. A ray through the face itself would land behind the timer.
export function projectedFoot(){
  const ray=new T.Raycaster(),ndc=new T.Vector2(),point=new T.Vector3();
  const plane=new T.Plane(new T.Vector3(0,1,0),-surface);
  return {
    offset(camera,rect,pos,e,y=surface){
      point.set(pos.x,y,pos.z).project(camera);
      return {
        dx:rect.left+(point.x+1)*rect.width/2-e.clientX,
        dy:rect.top+(1-point.y)*rect.height/2-e.clientY
      };
    },
    project(camera,rect,g,height=surface){
      const x=g.clientX-rect.left,y=g.clientY-rect.top;
      if(x<0||x>rect.width||y<0||y>rect.height)return null;
      ndc.set(2*(x+g.dx)/rect.width-1,1-2*(y+g.dy)/rect.height);
      ray.setFromCamera(ndc,camera);
      plane.constant=-height;
      return ray.ray.intersectPlane(plane,point);
    }
  };
}

export function mountBench({stage,parts,camera,frames,renderer,reduced,canGrab,pick,open,restore,storage,clearSite=()=>true,occupied=()=>[],locked=()=>false}){
  const canvas=renderer.domElement,station=stage.querySelector('#station'),hint=stage.querySelector('#bench-placement');
  const foot=projectedFoot(),items={},labels=[...stage.querySelectorAll('[data-part]')].filter(b=>assembly(b.dataset.part)&&!b.dataset.part.startsWith('probe:'));
  const outline=new T.LineLoop(new T.BufferGeometry().setFromPoints(
    [[0,0],[1,0],[1,1],[0,1]].map(([x,z])=>new T.Vector3(x,0,z))
  ),new T.LineBasicMaterial({transparent:true,opacity:.9,depthTest:false,depthWrite:false,toneMapped:false}));
  outline.renderOrder=10;outline.visible=false;
  parts.timer.parent.add(outline);
  for(const [id,group] of Object.entries(parts)){
    const casters=[];
    group.traverse(o=>{if(o.castShadow)casters.push(o);});
    items[id]={id,group,baseY:group.position.y,baseRotation:group.quaternion.clone(),scale:group.scale.clone(),casters};
  }
  let free=false,layout,grab=null,flight=null,skipClick=null;
  // The method records this same layout. Attaching or filing it never
  // replaces the player's bench with an older arrangement.
  let benchState;
  function remember(){
    if(benchState)benchState.layout=layout;
    persist(window,layout);
  }
  const defaults={...homes,...(parts.uv?{uv:uvHome}:{}),...(parts.vis?{vis:visHome}:{}),...(parts.burette?{burette:standHome}:{})};
  function load(host){
    const saved=benchState?.reagents?.table;
    const blocked=parts.uv?occupied().concat(Array.isArray(saved)?saved.map(p=>({...p,r:.11})):[]):undefined;
    return readLayout(host,!!parts.vis,!!parts.burette,blocked);
  }
  const names={uv:'UV wand',burette:'Burette',vis:'VIS 03',magnet:'Magnetic stirrer',timer:'Timer',pipette:'Pipette stand',stock:'Stock tray',vials:'Vial rack',waste:'Waste jar',rack:'Mixer',probe:'Probe'};
  let held=null,pending=null,passage=null;
  const sound=id=>storage?.sound?.(id);
  const stored=id=>free&&layout[id]?.slot!==undefined;
  const available=id=>!free||(!held&&!stored(id==='glass:valve'||id==='glass:buret'?'burette':assembly(id)));
  const ready=id=>!free||(!stored(id)&&held?.id!==id);
  const inSlot=slot=>Object.keys(defaults).find(id=>id!==held?.id&&layout[id]?.slot===slot);
  function showSlots(holding){
    storage.show(free,holding,inSlot);
    storage.remote?.show(free,holding,inSlot);
  }
  function refresh(){
    if(!storage)return;
    showSlots(passage?null:held);
    storage.bar.hidden=!held;
    if(held)storage.message.textContent=names[held.id];
    controls();frames();
  }
  function forget(){
    if(pending)clearTimeout(pending.timeout);
    pending=null;
  }
  function carry(item){
    if(!free||held||passage||!canGrab()||locked(item.id))return;
    forget();
    if(flight){land(flight.item);flight=null;}
    held=item;
    shadows(item,false);
    if(stored(item.id))crossDoor(item,true);
    else sound('kit-move');
    renderer.shadowMap.needsUpdate=true;
    refresh();storage.changed();
  }
  function release(destination){
    if(!held)return;
    finishPassage();
    const item=held,origin=layout[item.id];held=null;
    if(destination){
      layout[item.id]=destination;
      remember();
    }
    if(destination?.slot!==undefined)crossDoor(item,false);
    else{
      land(item);
      if(destination&&displaced(origin,destination))sound('kit-move');
    }
    if(!passage)renderer.shadowMap.needsUpdate=true;
    refresh();storage.changed();
  }
  function place(hit,bay){
    if(!held||!free||!canGrab())return;
    if(bay&&bay.distance<=5.8&&(!hit||hit.distance>=bay.distance-.01)){
      if(!isInstrumentSlot(bay.slot)&&(held.id==='vis')!==(bay.slot==='vis')){storage.message.textContent='VIS 03 · centre shelf';return;}
      if(!shelfFits(bay.slot,layout,held.id)){
        storage.message.textContent='Shelf occupied';
        return;
      }
      if(held.id==='burette'&&!storage.stowBurette()){
        storage.message.textContent='Remove the receiver before storage';
        return;
      }
      return release({slot:bay.slot});
    }
    if(hit&&hit.distance<=5.8&&worktopAt(hit.point)===topFor(held.id,hit.point)&&fits(held.id,hit.point,layout,occupied())&&clearSite(held.id,hit.point)){
      return release({x:hit.point.x,z:hit.point.z});
    }
    storage.message.textContent='No space here';
  }
  function tap(part,e){
    const item=items[assembly(part)];
    if(!storage)return open(part);
    if(!item||!free||held||!canGrab())return;
    if(stored(item.id)){carry(item);return;}
    const touch=e.pointerType==='touch',ms=touch?380:320;
    // The first tap must not open a station or take the pipette. Pair by
    // assembly (not pointer ID or child mesh) through normal capture loss.
    // A vial choice must precede even an immediate Scan. Only selection is
    // safe to perform on the first tap. Keep the rack's carry gesture intact.
    const selecting=item.id==='vials'&&storage.selectingVials?.();
    const other=pending;
    forget();
    if(other&&other.item===item&&(!selecting||other.part===part)&&e.timeStamp-other.at<=ms+140&&
       Math.hypot(e.clientX-other.x,e.clientY-other.y)<=(touch?40:24)){
      carry(item);return;
    }
    if(selecting)open(part);
    pending={item,part,x:e.clientX,y:e.clientY,at:e.timeStamp,timeout:setTimeout(()=>{
      pending=null;
      if(selecting)return;
      if(!free||held||!canGrab())return;
      if(item.id==='uv')carry(item);
      else if(!stored(item.id))open(part);
    },ms)};
  }
  function shadows(item,on){
    if(!item.casters.length||item.casters[0].castShadow===on)return;
    for(const part of item.casters)part.castShadow=on;
    renderer.shadowMap.needsUpdate=true;
  }
  function handPose(item){
    // The same model follows the camera. Limit its screen size on phones.
    const {group,scale,id}=item;
    const depth=.34,h=depth/camera.projectionMatrix.elements[5],w=h*camera.aspect;
    const [l,r,,,height]=shapes[id];
    const size=Math.min(.46*w/(r-l),.43*h/height,.14);
    group.scale.copy(scale).multiplyScalar(size);
    group.position.set(w*.46,-h*.64,-depth).applyMatrix4(camera.matrixWorld);
    if(id==='uv'){
      group.scale.setScalar(Math.min(.96*w,.84*h,.25));
      group.position.set(.52*w,-.64*h,-depth).applyMatrix4(camera.matrixWorld);
      group.quaternion.copy(camera.quaternion).multiply(wandAngle);
    }else group.quaternion.copy(camera.quaternion).multiply(handAngle);
  }
  // A placement is committed once, on acceptance. Only the render pose
  // travels. Closing a page or changing modes never replays the contact.
  function crossDoor(item,out){
    const slot=layout[item.id].slot;
    if(reduced.matches){
      if(out)handPose(item);else land(item);
      sound(out?'kit-move':'kit-shelf');
      return;
    }
    const {group}=item;
    // Capture the exact stored pose including any existing reader scaling.
    shelfPose(item,slot);
    const seat=group.position.clone(),size=group.scale.clone(),turn=group.quaternion.clone();
    // At close range align the load with the opening before the leaf swings.
    const outward=(isInstrumentSlot(slot)?storage.remote.pose(slot).cases:storage.cases).getWorldDirection(new T.Vector3());
    const depth=camera.position.clone().sub(seat).dot(outward);
    const low=1-T.MathUtils.smoothstep(depth,1.55,1.93);
    const reach=T.MathUtils.clamp(depth-.46,.35,1.04);
    passage={item,out,slot,seat,size,turn,outward,low,reach,start:performance.now(),contact:false};
    if(!out)handPose(item);
  }
  function finishPassage(){
    if(!passage)return;
    const {item,out,slot}=passage;
    passage=null;
    swing(slot,0);
    if(out)handPose(item);else land(item);
    showSlots(held);
    frames();
  }
  function advancePassage(now){
    const {item,out,slot,seat,size,turn,start,low,reach}=passage;
    const u=reduced.matches?1:T.MathUtils.clamp((now-start)/(out?580:880),0,1);
    const t=out?1-u:u,smooth=T.MathUtils.smoothstep;
    // Open outwards, align in front of the leaf, slide in straight and
    // settle the final few millimetres before the hinge eases shut.
    swing(slot,smooth(t,.08*low,.29)*(1-smooth(t,.76,1)));
    const {group}=item;
    handPose(item);
    const approach=smooth(t,.045,.46-.12*low),insert=smooth(t,.46+.06*low,.72);
    group.quaternion.slerp(turn,approach);
    // At arm's length keep the load smaller until it recedes into the
    // opening. The front of the case must stay clear of the near plane.
    group.scale.lerp(size,approach).multiplyScalar(1-.54*low*approach*(1-insert));
    group.position.lerp(seat,approach);
    const lift=.035*approach*(1-smooth(t,.67,.75));
    group.position.addScaledVector(passage.outward,approach*(1-insert)*reach);
    const duck=low*smooth(t,0,.11)*(1-smooth(t,.34,.52));
    group.position.y=T.MathUtils.lerp(group.position.y+lift,seat.y+.06,duck);
    if(!passage.contact&&u>=(out ? .29 : .75)){
      passage.contact=true;
      sound(out?'kit-move':'kit-shelf');
    }
    if(u===1)finishPassage();
    return !!passage;
  }
  function swing(slot,t){
    if(isInstrumentSlot(slot))storage.remote.swing(slot,t);
    else storage.swing(slot,t);
  }
  function shelfPose(item,slot){
    const {group}=item;
    const {cases,x,y,width,depth,height,front}=isInstrumentSlot(slot)?storage.remote.pose(slot):{
      ...bayCentre(slot),cases:storage.cases,width:.48,depth:slot==='vis'?.41:.36,height:.37,front:.474
    };
    const [l,r,b,f,h]=shapes[item.id];
    const size=Math.min(width/(r-l),depth/(f-b),height/h);
    group.scale.copy(item.scale).multiplyScalar(size);
    group.position.copy(cases.localToWorld(new T.Vector3(
      x-(l+r)*.5*size,y+(item.baseY-surface)*size,front-f*size)));
    cases.getWorldQuaternion(group.quaternion);
  }
  function faceAisle(item,p){
    item.group.rotation.y=(item.id==='timer'||item.id==='uv')&&onReturn(p)?Math.PI/2:Math.PI;
  }
  function land(item){
    const p=(free?layout:defaults)[item.id];
    if(!p)return;
    const {group}=item;
    if(p.slot!==undefined)shelfPose(item,p.slot);
    else{
      group.scale.copy(item.scale);
      group.quaternion.copy(item.baseRotation);
      const top=topFor(item.id,p);
      if(top===rear)faceAisle(item,p);
      group.position.set(p.x,item.baseY+(top.y-surface),p.z);
    }
    shadows(item,true);
  }
  function displaced(a,b){
    return a.slot!==undefined||b.slot!==undefined||Math.hypot(a.x-b.x,a.z-b.z)>.001;
  }
  function save(id,{x,z}){
    layout[id]={x,z};remember();
    controls();
  }
  function moved(id){
    if(id==='uv')return free&&(!layout.uv||displaced(uvHome,layout.uv));
    if(id==='burette')return free&&(!layout[id]||displaced(standHome,layout[id]));
    if(id==='vis')return free&&!stored(id);
    return free&&(layout[id].x!==homes[id].x||layout[id].z!==homes[id].z);
  }
  function controls(){
    restore.hidden=!free||!Object.keys(defaults).some(moved);
    const reset=station.querySelector('[data-timer="reset"]');
    if(reset&&free){
      reset.disabled=!fits('timer',homes.timer,layout,occupied());
      reset.title=reset.disabled?'Clear the original spot or restore the bench layout.':'';
    }
  }
  function clearance(item,x,z){
    const box=bounds(item.id,{x,z});
    let height=.075;
    if(topFor(item.id,{x,z})===rear)
      height=Math.max(height,.67*(1-T.MathUtils.smoothstep(gap(box,dryerBase),-.035,.035)));
    const glass=occupied().map(({x,z,r,height})=>[x-r,x+r,z-r,z+r,height+.05]);
    for(const other of obstacles(item.id,layout).concat(glass)){
      height=Math.max(height,other[4]*(1-T.MathUtils.smoothstep(gap(box,other),-.035,.035)));
    }
    return height;
  }
  function settle(item,contact=false){
    const from=item.group.position.clone(),position=layout[item.id];
    const base=item.baseY+(topFor(item.id,position).y-surface);
    const across=from.x!==position.x||from.z!==position.z;
    let peak=from.y;
    if(across){
      for(let i=0;i<=24;i++){
        const x=T.MathUtils.lerp(from.x,position.x,i/24),z=T.MathUtils.lerp(from.z,position.z,i/24);
        peak=Math.max(peak,base+clearance(item,x,z));
      }
    }
    flight={item,from,contact,base,start:performance.now(),across,peak,duration:across?370:140};
    shadows(item,false);frames();
  }
  function preview(){
    const {item}=grab,{id,group,baseY}=item;
    const top=topFor(id,layout[id]);
    const p=grab.keyboard?grab:foot.project(camera,canvas.getBoundingClientRect(),grab,top.y);
    grab.valid=!!p&&topFor(id,p)===top&&fits(id,p,layout,occupied())&&clearSite(id,p);
    if(p){
      // Limit only the off-table preview. Never commit a clamped position.
      const [left,right,back,front]=top.area;
      const x=T.MathUtils.clamp(p.x,left,right);
      const z=T.MathUtils.clamp(p.z,back,front);
      if(top===rear&&(id==='timer'||id==='uv'))faceAisle(item,{x,z});
      group.position.set(x,baseY+(top.y-surface)+clearance(item,x,z),z);
    }
    const [l,r,b,f]=bounds(id,group.position);
    outline.position.set(l,top.y+.005,b);outline.scale.set(r-l,1,f-b);
    outline.material.color.setHex(grab.valid?0xb9efdc:0xff977e);
    hint.hidden=grab.valid;
  }
  function lift(){
    grab.moved=true;
    if(flight){land(flight.item);flight=null;}
    stage.classList.add('placing-kit');
    hint.textContent='No space here';
    shadows(grab.item,false);
    outline.visible=true;
  }
  function begin(e){
    const label=e.currentTarget!==canvas?e.currentTarget:null;
    if(label)skipClick=null;
    if(grab||held||passage||!free||!canGrab())return false;
    const target=label?label.dataset.part:pick(e);
    const part=target?.part??target,item=items[assembly(part)];
    if(pending){
      if(item!==pending.item)forget();
      else clearTimeout(pending.timeout);
    }
    if(!item||locked(item.id))return false;
    const offset=foot.offset(camera,canvas.getBoundingClientRect(),item.group.position,e,topFor(item.id,layout[item.id]).y);
    grab={...offset,id:e.pointerId,label,item,part,lookOnly:target?.margin||stored(item.id),startX:e.clientX,startY:e.clientY,startTime:e.timeStamp};
  }
  function move(e){
    if(!grab.moved){
      const dx=e.clientX-grab.startX,dy=e.clientY-grab.startY;
      if(!grab.look&&Math.hypot(dx,dy)<=(storage&&e.pointerType==='touch'?10:6))return;
      forget();
      if(grab.lookOnly){
        grab.look=true;
        grab.startX=e.clientX;grab.startY=e.clientY;
        storage.look(dx,dy);
        return;
      }
      lift();
    }
    grab.clientX=e.clientX;grab.clientY=e.clientY;
    preview();frames();
  }
  function finish(e){
    if(e&&!grab.keyboard)move(e);
    const g=grab;
    grab=null;
    if(g.label&&(storage||g.moved||!e))skipClick=g.label;
    if(!e||g.look){forget();if(!g.moved)return;}
    if(!g.moved){
      if(e&&(!g.label||storage)){
        if(e.timeStamp-g.startTime>550){forget();if(stored(g.item.id))return;}
        tap(g.part,e);
      }
      return;
    }
    stage.classList.remove('placing-kit');
    hint.hidden=true;outline.visible=false;
    const changed=e&&g.valid&&free&&canGrab()&&!locked(g.item.id)&&displaced(layout[g.item.id],g.item.group.position);
    if(changed){
      save(g.item.id,g.item.group.position);
      if(g.item.id==='uv')storage?.changed();
    }
    settle(g.item,changed);
  }
  // Each grab has one owner. The camera and walk stick retain their own contacts.
  const cancelBody=bindContact(canvas,begin,move,finish);
  const cancelLabels=labels.map(label=>bindContact(label,begin,move,finish));
  function cancel(){
    finishPassage();
    if(flight)flight.contact=false;
    forget();
    if(grab?.keyboard)finish(null);
    cancelBody();for(const stop of cancelLabels)stop();
  }
  const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  for(const label of labels){
    label.addEventListener('click',e=>{
      if(skipClick===label&&e.detail){e.preventDefault();e.stopImmediatePropagation();}
      else if(label.dataset.part==='glass:uv'&&free){
        e.preventDefault();e.stopImmediatePropagation();carry(items.uv);
      }
      skipClick=null;
    },true);
    label.addEventListener('contextmenu',e=>{if(grab?.label===label)e.preventDefault();});
    label.addEventListener('keydown',e=>{
      const delta=step[e.key];
      if(locked(assembly(label.dataset.part)))return;
      if(storage&&free&&!grab&&!held&&canGrab()&&e.key==='Enter'&&e.shiftKey){
        e.preventDefault();carry(items[assembly(label.dataset.part)]);return;
      }
      if(!free||held||passage||!canGrab()||!delta||!e.shiftKey||grab&&!grab.keyboard)return;
      e.preventDefault();
      const item=items[assembly(label.dataset.part)];
      if(!grab){grab={keyboard:true,item,...layout[item.id]};lift();}
      grab.x+=delta[0]*.04;grab.z+=delta[1]*.04;
      preview();frames();
    });
    label.addEventListener('blur',()=>{if(grab?.keyboard)cancel();});
  }
  station.addEventListener('click',e=>{
    if(!free||held||grab||!canGrab()||!e.target.closest('[data-timer="reset"]')||!fits('timer',homes.timer,layout,occupied()))return;
    if(flight)land(flight.item);
    save('timer',homes.timer);settle(items.timer);
  });
  restore.addEventListener('click',()=>{
    if(!free||held||grab||!canGrab()){
      restore.textContent='Finish the current action first';
      window.setTimeout(()=>{restore.textContent='Restore bench layout';},1800);
      return;
    }
    const glass=occupied();
    if(Object.keys(defaults).some(id=>locked(id)&&moved(id)||defaults[id].slot===undefined&&!fits(id,defaults[id],defaults,glass))){
      restore.textContent='Move the glassware first';
      window.setTimeout(()=>{restore.textContent='Restore bench layout';},1800);
      return;
    }
    finishPassage();forget();layout={...defaults};flight=null;
    remember();
    refresh();
    for(const item of Object.values(items))land(item);
    renderer.shadowMap.needsUpdate=true;controls();frames();storage?.changed();
  });
  if(storage){
    storage.cancel.addEventListener('click',()=>release());
  }
  window.addEventListener('keyup',e=>{if(grab?.keyboard&&e.key==='Shift')finish(e);});
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      forget();
      if(held&&canGrab()){e.preventDefault();e.stopPropagation();release();return;}
    }
    if(grab&&e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}
  },true);
  window.addEventListener('blur',cancel);
  window.addEventListener('pagehide',cancel);
  document.addEventListener('visibilitychange',cancel);

  function sync(state){
    if(grab&&(!state.free||!canGrab()||locked(grab.item.id)))cancel();
    if(state.free){
      benchState=state.practical;
      if(!layout&&benchState?.layout){
        layout=load({localStorage:{getItem:()=>JSON.stringify(benchState.layout)}});
      }
      layout??=load(window);
      if(benchState)benchState.layout=layout;
      // A saved switch setting from the former stand cannot power a wand.
      if(parts.uv&&benchState?.glass)delete benchState.glass.uv;
    }
    if(free!==!!state.free){
      if(grab)cancel();
      finishPassage();
      forget();
      held=null;
      free=!!state.free;
      if(free)layout??=load(window);
      for(const label of labels){
        if(free)label.setAttribute('aria-description','Double-tap or Shift + Enter to carry. Drag or use Shift + arrows to move. Escape cancels.');
        else label.removeAttribute('aria-description');
      }
      flight=null;
      for(const item of Object.values(items))land(item);
      renderer.shadowMap.needsUpdate=true;
      refresh();
    }
    controls();
  }
  function update(now){
    if(passage)return advancePassage(now);
    if(held)handPose(held);
    if(grab?.moved)preview();
    if(!flight)return false;
    const {item,from,start,duration,across,peak}=flight;
    const {group}=item,baseY=flight.base,position=layout[item.id];
    const t=reduced.matches?1:T.MathUtils.clamp((now-start)/duration,0,1);
    const slide=T.MathUtils.smoothstep(t,.21,.79);
    const height=across?T.MathUtils.lerp(from.y,peak,T.MathUtils.smoothstep(t,0,.21))-
      (peak-baseY)*T.MathUtils.smoothstep(t,.79,1):T.MathUtils.lerp(from.y,baseY,T.MathUtils.smoothstep(t,0,1));
    group.position.set(T.MathUtils.lerp(from.x,position.x,slide),height,T.MathUtils.lerp(from.z,position.z,slide));
    if(t===1){
      land(item);
      if(flight.contact)sound('kit-move');
      flight=null;
    }
    return !!flight;
  }
  const wandAngle=new T.Quaternion().setFromEuler(new T.Euler(.2,-.78,-.45));
  const handAngle=new T.Quaternion().setFromEuler(new T.Euler(.28,-.22,0));
  return {sync,update,cancel,moved,ready,available,tap,forget,place,inSlot,stored,
    installed:id=>!!layout?.[id]&&!stored(id),
    settled:id=>ready(id)&&flight?.item.id!==id&&grab?.item.id!==id&&!passage,
    inHand:id=>held?.id===id&&!passage,holding:()=>held?.id,owns:e=>grab?.id===e.pointerId,active:()=>!!grab||!!(passage&&!held),
    fitsGlass:(p,r)=>free&&!held&&!grab&&!flight&&fitsGlass(p,r,layout)
  };
}
