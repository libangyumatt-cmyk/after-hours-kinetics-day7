import * as T from './vendor/three.module.min.js';
import {bayCentre,shelfSlots} from './aisle-furniture.js?v=97';
import {bench,bindContact} from './lab-walk.js?v=83';

// Bounds relative to each group's origin, including the rotated reader dial,
// the timer display and the stock tray's off-centre lip. Last entry is lift.
export const homes={
  timer:{x:-.06,z:-.23},rack:{x:-.77,z:.31},vials:{x:.55,z:.63},
  probe:{x:1.84,z:.22},stock:{x:-2.37,z:0},pipette:{x:-1.36,z:.145},waste:{x:-2.99,z:.88},
  magnet:{x:-1.735,z:7.025}
};
const shapes={
  timer:[-.42,.42,-.30,.30,.43],rack:[-.38,.38,-.21,.30,.50],
  vials:[-.38,.38,-.19,.26,.36],probe:[-.66,.67,-.39,.47,.58],
  stock:[-.62,.78,-.34,.34,.54],pipette:[-.20,.20,-.165,.165,.78],
  waste:[-.28,.28,-.28,.28,.49],magnet:[-.23,.23,-.24,.24,.15]
};
const fixed=[[-2.33,-1.79,-.86,-.34,.58]];
const ids=Object.keys(homes),surface=1.059;
const preference='after-hours.free.layout.v1',legacy='after-hours.free.timer-position';
export function assembly(part){
  if(part==='glass:plate')return 'magnet';
  const id=part?.split(':')[0];
  return Object.hasOwn(homes,id)?id:null;
}
function bounds(id,{x,z}){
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
    if(!node&&(!ignore||id!==ignore&&kit!==ignore))return {id,kit,reagent,point:hit.point,distance:hit.distance};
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
const tops=[
  {y:surface,area:[-bench.right,bench.right,bench.back,bench.front-.01],blocked:[[bench.cutX,bench.right,bench.back,bench.cutZ]]},
  {y:.978,area:[-4.84,-4.19,2.616,6.624],blocked:[
    [-4.84,-4.19,4.12,5.66], // clipboard, pen and paper stack
    [-4.84,-4.51,3.67,4.11] // tray
  ]},
  {y:1.021,area:[1.50,1.95,7.16,8.015],blocked:[[1.56,1.78,7.75,7.98]]},
  {y:1.021,area:[-.15,.30,7.16,8.015],blocked:[[-.15,.30,7.33,8.015]]},
  {y:1.02,area:[-1.995,-.345,6.77,8.14],blocked:[
    [-1.997,-1.837,7.76,7.94], // upright stirring rod and socket
    [-1.51,-.79,7.45,8.07],[-1.84,-1.56,7.53,8],[-1.90,-1.50,7.40,7.55],
    [-.77,-.44,7.49,7.75],[-.76,-.46,7.82,8.12]
  ]}
];
// Only the stirrer travels between the two equipment benches. Persist
// its footprint in world X/Z and derive the height and facing from the top.
const rear=tops.at(-1);
function topFor(id,p){
  return id==='magnet'&&p?.z>bench.front?rear:tops[0];
}
function clearOf({x,z,r},[l,right,b,f]){
  return Math.hypot(Math.max(l-x,0,x-right),Math.max(b-z,0,z-f))>=r;
}
export function worktopAt({x,y,z}){
  return tops.find(top=>{
    const [l,r,b,f]=top.area;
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
  return fixed.concat(ids.filter(key=>key!==id&&layout[key].slot===undefined).map(key=>bounds(key,layout[key])));
}
export function fits(id,p,layout=homes,glass=[]){
  if(!Object.hasOwn(shapes,id)||!Number.isFinite(p?.x)||!Number.isFinite(p.z))return false;
  const box=bounds(id,p),[l,r,b,f]=box;
  if(topFor(id,p)===rear){
    const [left,right,back,front]=rear.area;
    if(l<left||r>right||b<back||f>front||rear.blocked.some(other=>gap(box,other)<-epsilon))return false;
  }else if(l < -bench.right||r>bench.right||b<bench.back||f>bench.front||
    (r>bench.cutX&&b<bench.cutZ))return false;
  return glass.every(p=>clearOf(p,box))&&obstacles(id,layout).every(other=>gap(box,other)>=-epsilon);
}
// Extend the existing layout with a discriminated shelf location. An item
// in hand keeps its last committed origin for cancellation and reload.
export function shelfFits(slot,layout,except){
  return shelfSlots.includes(slot)&&!ids.some(id=>id!==except&&layout[id].slot===slot);
}
function persist(host,layout){
  try{
    host.localStorage.setItem(preference,JSON.stringify(layout));
    host.localStorage.removeItem(legacy);
  }catch{/* Layout still works for this session when storage is blocked. */}
}
export function readLayout(host){
  const result={...homes};
  try{
    const data=JSON.parse(host.localStorage.getItem(preference));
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

export function mountBench({stage,parts,camera,frames,renderer,reduced,canGrab,pick,open,restore,storage,occupied=()=>[],locked=()=>false}){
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
  const names={magnet:'Magnetic stirrer',timer:'Timer',pipette:'Pipette stand',stock:'Stock tray',vials:'Vial rack',waste:'Waste jar',rack:'Mixer',probe:'Probe'};
  let held=null,pending=null,passage=null;
  const sound=id=>storage?.sound?.(id);
  const stored=id=>free&&layout[id]?.slot!==undefined;
  const available=id=>!free||(!held&&!stored(assembly(id)));
  const ready=id=>!free||(!stored(id)&&held?.id!==id);
  const inSlot=slot=>ids.find(id=>id!==held?.id&&layout[id].slot===slot);
  function refresh(){
    if(!storage)return;
    storage.show(free,passage?null:held,inSlot);
    storage.bar.hidden=!held;
    if(held)storage.message.textContent=names[held.id]+(held.id==='magnet'?' · Tap a shelf or either bench':' · Tap a shelf or the bench');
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
      persist(window,layout);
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
      if(shelfFits(bay.slot,layout,held.id))return release({slot:bay.slot});
      storage.message.textContent='Shelf occupied · Choose an empty spot';
      return;
    }
    if(hit&&hit.distance<=5.8&&worktopAt(hit.point)===topFor(held.id,hit.point)&&fits(held.id,hit.point,layout,occupied())){
      return release({x:hit.point.x,z:hit.point.z});
    }
    storage.message.textContent='Choose a clear spot or an empty shelf';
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
      if(!stored(item.id))open(part);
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
    group.quaternion.copy(camera.quaternion).multiply(handAngle);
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
    // Close to the desk there is no room to pass in front of the swept
    // leaf. Bring the instrument up from below the door instead.
    const depth=camera.position.x-seat.x;
    const low=1-T.MathUtils.smoothstep(depth,1.55,1.93);
    const reach=T.MathUtils.clamp(depth-.46,.35,1.04);
    passage={item,out,slot,seat,size,turn,low,reach,start:performance.now(),contact:false};
    if(!out)handPose(item);
  }
  function finishPassage(){
    if(!passage)return;
    const {item,out,slot}=passage;
    passage=null;
    storage.swing(slot,0);
    if(out)handPose(item);else land(item);
    storage.show(free,held,inSlot);
    frames();
  }
  function advancePassage(now){
    const {item,out,slot,seat,size,turn,start,low,reach}=passage;
    const u=reduced.matches?1:T.MathUtils.clamp((now-start)/(out?580:880),0,1);
    const t=out?1-u:u,smooth=T.MathUtils.smoothstep;
    // Open outwards, align in front of the leaf, slide in straight and
    // settle the final few millimetres before the hinge eases shut.
    storage.swing(slot,smooth(t,.08*low,.29)*(1-smooth(t,.76,1)));
    const {group}=item;
    handPose(item);
    const approach=smooth(t,.045,.46-.12*low),insert=smooth(t,.46+.06*low,.72);
    group.quaternion.slerp(turn,approach);
    // At arm's length keep the load smaller until it recedes into the
    // opening. The front of the case must stay clear of the near plane.
    group.scale.lerp(size,approach).multiplyScalar(1-.54*low*approach*(1-insert));
    group.position.lerp(seat,approach);
    const lift=.035*approach*(1-smooth(t,.67,.75));
    // Cabinet local +Z faces into the room along world +X.
    group.position.x+=approach*(1-insert)*reach;
    const duck=low*smooth(t,0,.11)*(1-smooth(t,.34,.52));
    group.position.y=T.MathUtils.lerp(group.position.y+lift,1.30,duck);
    if(!passage.contact&&u>=(out ? .29 : .75)){
      passage.contact=true;
      sound(out?'kit-move':'kit-shelf');
    }
    if(u===1)finishPassage();
    return !!passage;
  }
  function shelfPose(item,slot){
    const {group}=item;
    const {x,y}=bayCentre(slot);
    const [l,r,b,f,h]=shapes[item.id];
    const size=Math.min(.48/(r-l),.36/(f-b),.37/h);
    group.scale.copy(item.scale).multiplyScalar(size);
    group.position.copy(storage.cases.localToWorld(new T.Vector3(
      x-(l+r)*.5*size,y+(item.baseY-surface)*size,.474-f*size)));
    group.rotation.set(0,Math.PI/2,0);
  }
  function land(item){
    const p=(free?layout:homes)[item.id];
    const {group}=item;
    if(p.slot!==undefined)shelfPose(item,p.slot);
    else{
      group.scale.copy(item.scale);
      group.quaternion.copy(item.baseRotation);
      const top=topFor(item.id,p);
      if(top===rear)group.rotation.y=Math.PI;
      group.position.set(p.x,item.baseY+(top.y-surface),p.z);
    }
    shadows(item,true);
  }
  function displaced(a,b){
    return a.slot!==undefined||Math.hypot(a.x-b.x,a.z-b.z)>.001;
  }
  function save(id,{x,z}){
    layout[id]={x,z};persist(window,layout);
    controls();
  }
  function moved(id){
    return free&&(layout[id].x!==homes[id].x||layout[id].z!==homes[id].z);
  }
  function controls(){
    restore.hidden=!free||!ids.some(moved);
    const reset=station.querySelector('[data-timer="reset"]');
    if(reset&&free){
      reset.disabled=!fits('timer',homes.timer,layout,occupied());
      reset.title=reset.disabled?'Clear the original spot or restore the bench layout.':'';
    }
  }
  function clearance(item,x,z){
    const box=bounds(item.id,{x,z});
    let height=.075;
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
    grab.valid=!!p&&topFor(id,p)===top&&fits(id,p,layout,occupied());
    if(p){
      // Limit only the off-table preview. Never commit a clamped position.
      const [left,right,back,front]=top.area;
      const x=T.MathUtils.clamp(p.x,left,right);
      const z=T.MathUtils.clamp(p.z,back,front);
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
    hint.textContent='No space here · Release to return';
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
    if(changed)save(g.item.id,g.item.group.position);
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
    if(ids.some(id=>locked(id)&&moved(id)||!fits(id,homes[id],homes,glass))){
      restore.textContent='Move the glassware first';
      window.setTimeout(()=>{restore.textContent='Restore bench layout';},1800);
      return;
    }
    finishPassage();forget();layout={...homes};flight=null;
    persist(window,layout);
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
    if(free!==!!state.free){
      finishPassage();
      forget();
      held=null;
      free=!!state.free;
      if(free)layout??=readLayout(window);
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
  const handAngle=new T.Quaternion().setFromEuler(new T.Euler(.28,-.22,0));
  return {sync,update,cancel,moved,ready,available,tap,forget,place,inSlot,stored,
    settled:id=>ready(id)&&flight?.item.id!==id&&grab?.item.id!==id&&!passage,
    holding:()=>held?.id,owns:e=>grab?.id===e.pointerId,active:()=>!!grab||!!(passage&&!held),
    fitsGlass:(p,r)=>free&&!held&&!grab&&!flight&&fitsGlass(p,r,layout)
  };
}
