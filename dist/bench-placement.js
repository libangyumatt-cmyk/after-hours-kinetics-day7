import * as T from './vendor/three.module.min.js';
import {bench,bindContact} from './lab-walk.js?v=83';

// Bounds relative to each group's origin, including the rotated reader dial,
// the timer display and the stock tray's off-centre lip. Last entry is lift.
export const homes={
  timer:{x:-.06,z:-.23},rack:{x:-.77,z:.31},vials:{x:.55,z:.63},
  probe:{x:1.84,z:.22},stock:{x:-2.37,z:0},pipette:{x:-1.36,z:.145},waste:{x:-2.99,z:.88}
};
const shapes={
  timer:[-.42,.42,-.30,.30,.43],rack:[-.38,.38,-.21,.30,.50],
  vials:[-.38,.38,-.19,.26,.36],probe:[-.78,.80,-.56,.66,.64],
  stock:[-.62,.78,-.34,.34,.54],pipette:[-.20,.20,-.165,.165,.78],
  waste:[-.28,.28,-.28,.28,.49]
};
const fixed=[[-2.33,-1.79,-.86,-.34,.58]];
const ids=Object.keys(homes),surface=1.059;
const preference='after-hours.free.layout.v1',legacy='after-hours.free.timer-position';
export function assembly(part){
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
    let node=obj,id;
    while(node&&node.visible){
      if(node.userData.vessel)id=node.userData.vessel;
      node=node.parent;
    }
    if(!node&&(!ignore||id!==ignore))return {id,point:hit.point,distance:hit.distance};
  }
  return null;
}
// The leads are world-space tube geometry, rebuilt when either end moves.
export function clearLeads({x,y,z},r,leads){
  if(Math.abs(y-surface)>.00001)return true;
  for(const {geometry} of leads.children){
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
  {y:1.021,area:[-.15,.30,7.16,8.015],blocked:[[-.09,.23,7.48,7.84]]},
  {y:1.02,area:[-1.995,-.345,7.23,8.14],blocked:[
    [-1.51,-.79,7.45,8.07],[-1.84,-1.56,7.53,8],[-1.90,-1.50,7.40,7.55],
    [-.77,-.44,7.49,7.75],[-.76,-.46,7.82,8.12]
  ]}
];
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
    (top.y!==surface||obstacles(null,layout).every(box=>clearOf(disk,box)));
}
function obstacles(id,layout){
  return fixed.concat(ids.filter(key=>key!==id).map(key=>bounds(key,layout[key])));
}
export function fits(id,p,layout=homes,glass=[]){
  if(!Object.hasOwn(shapes,id)||!Number.isFinite(p?.x)||!Number.isFinite(p.z))return false;
  const box=bounds(id,p),[l,r,b,f]=box;
  if(l < -bench.right||r>bench.right||b<bench.back||f>bench.front||
    (r>bench.cutX&&b<bench.cutZ))return false;
  return glass.every(p=>clearOf(p,box))&&obstacles(id,layout).every(other=>gap(box,other)>=-epsilon);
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
      if(Number.isFinite(p?.x)&&Number.isFinite(p.z))result[id]={x:p.x,z:p.z};
    }
    // Validate as a set so a pair of exchanged locations survives a reload.
    // Restoring one corrupt entry can displace another. Each pass permanently
    // restores at least one original slot or finishes.
    for(let again=true;again;){
      again=false;
      for(const id of ids)if(result[id]!==homes[id]&&!fits(id,result[id],result)){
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

export function mountBench({stage,parts,camera,frames,renderer,reduced,canGrab,pick,open,restore,occupied=()=>[]}){
  const canvas=renderer.domElement,station=stage.querySelector('#station'),hint=stage.querySelector('#bench-placement');
  const foot=projectedFoot(),items={},labels=[...stage.querySelectorAll('[data-part]')].filter(b=>assembly(b.dataset.part));
  const outline=new T.LineLoop(new T.BufferGeometry().setFromPoints(
    [[0,0],[1,0],[1,1],[0,1]].map(([x,z])=>new T.Vector3(x,0,z))
  ),new T.LineBasicMaterial({transparent:true,opacity:.9,depthTest:false,depthWrite:false,toneMapped:false}));
  outline.renderOrder=10;outline.visible=false;
  parts.timer.parent.add(outline);
  for(const [id,group] of Object.entries(parts)){
    const casters=[];
    group.traverse(o=>{if(o.castShadow)casters.push(o);});
    items[id]={id,group,baseY:group.position.y,casters};
  }
  let free=false,layout,grab=null,flight=null,skipClick=null;
  function shadows(item,on){
    if(!item.casters.length||item.casters[0].castShadow===on)return;
    for(const part of item.casters)part.castShadow=on;
    renderer.shadowMap.needsUpdate=true;
  }
  function land(item){
    const p=(free?layout:homes)[item.id];
    item.group.position.set(p.x,item.baseY,p.z);
    shadows(item,true);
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
  function settle(item){
    const from=item.group.position.clone(),position=layout[item.id];
    const across=from.x!==position.x||from.z!==position.z;
    let peak=from.y;
    if(across){
      for(let i=0;i<=24;i++){
        const x=T.MathUtils.lerp(from.x,position.x,i/24),z=T.MathUtils.lerp(from.z,position.z,i/24);
        peak=Math.max(peak,item.baseY+clearance(item,x,z));
      }
    }
    flight={item,from,start:performance.now(),across,peak,duration:across?370:140};
    shadows(item,false);frames();
  }
  function preview(){
    const {item}=grab,{id,group,baseY}=item;
    const p=grab.keyboard?grab:foot.project(camera,canvas.getBoundingClientRect(),grab);
    grab.valid=fits(id,p,layout,occupied());
    if(p){
      // Limit only the off-table preview. Never commit a clamped position.
      const x=T.MathUtils.clamp(p.x,-bench.right,bench.right);
      const z=T.MathUtils.clamp(p.z,bench.back,bench.front);
      group.position.set(x,baseY+clearance(item,x,z),z);
    }
    const [l,r,b,f]=bounds(id,group.position);
    outline.position.set(l,surface+.005,b);outline.scale.set(r-l,1,f-b);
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
    if(grab||!free||!canGrab())return false;
    const part=label?label.dataset.part:pick(e),item=items[assembly(part)];
    if(!item)return false;
    const offset=foot.offset(camera,canvas.getBoundingClientRect(),item.group.position,e);
    grab={...offset,id:e.pointerId,label,item,part,startX:e.clientX,startY:e.clientY};
  }
  function move(e){
    if(!grab.moved){
      if(Math.hypot(e.clientX-grab.startX,e.clientY-grab.startY)<=6)return;
      lift();
    }
    grab.clientX=e.clientX;grab.clientY=e.clientY;
    preview();frames();
  }
  function finish(e){
    if(e&&!grab.keyboard)move(e);
    const g=grab;
    grab=null;
    if(g.label&&(g.moved||!e))skipClick=g.label;
    if(!g.moved){
      if(e&&!g.label)open(g.part);
      return;
    }
    stage.classList.remove('placing-kit');
    hint.hidden=true;outline.visible=false;
    if(e&&g.valid&&free&&canGrab())save(g.item.id,g.item.group.position);
    settle(g.item);
  }
  // Each grab has one owner. The camera and walk stick retain their own contacts.
  const cancelBody=bindContact(canvas,begin,move,finish);
  const cancelLabels=labels.map(label=>bindContact(label,begin,move,finish));
  function cancel(){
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
      if(!free||!canGrab()||!delta||!e.shiftKey||grab&&!grab.keyboard)return;
      e.preventDefault();
      const item=items[assembly(label.dataset.part)];
      if(!grab){grab={keyboard:true,item,...layout[item.id]};lift();}
      grab.x+=delta[0]*.04;grab.z+=delta[1]*.04;
      preview();frames();
    });
    label.addEventListener('blur',()=>{if(grab?.keyboard)cancel();});
  }
  station.addEventListener('click',e=>{
    if(!free||grab||!canGrab()||!e.target.closest('[data-timer="reset"]')||!fits('timer',homes.timer,layout,occupied()))return;
    if(flight)land(flight.item);
    save('timer',homes.timer);settle(items.timer);
  });
  restore.addEventListener('click',()=>{
    if(!free||grab||!canGrab()){
      restore.textContent='Finish the current action first';
      window.setTimeout(()=>{restore.textContent='Restore bench layout';},1800);
      return;
    }
    const glass=occupied();
    if(ids.some(id=>!fits(id,homes[id],homes,glass))){
      restore.textContent='Move the glassware first';
      window.setTimeout(()=>{restore.textContent='Restore bench layout';},1800);
      return;
    }
    layout={...homes};flight=null;
    persist(window,layout);
    for(const item of Object.values(items))land(item);
    renderer.shadowMap.needsUpdate=true;controls();frames();
  });
  window.addEventListener('keyup',e=>{if(grab?.keyboard&&e.key==='Shift')finish(e);});
  window.addEventListener('keydown',e=>{
    if(grab&&e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}
  },true);
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);

  function sync(state){
    if(grab&&(!state.free||!canGrab()))cancel();
    if(free!==!!state.free){
      free=!!state.free;
      if(free)layout??=readLayout(window);
      for(const label of labels){
        if(free)label.setAttribute('aria-description','Drag to move, or hold Shift and use arrow keys. Release to place. Escape cancels.');
        else label.removeAttribute('aria-description');
      }
      flight=null;
      for(const item of Object.values(items))land(item);
      renderer.shadowMap.needsUpdate=true;
    }
    controls();
  }
  function update(now){
    if(grab?.moved)preview();
    if(!flight)return false;
    const {item,from,start,duration,across,peak}=flight;
    const {baseY,group}=item,position=layout[item.id];
    const t=reduced.matches?1:T.MathUtils.clamp((now-start)/duration,0,1);
    const slide=T.MathUtils.smoothstep(t,.21,.79);
    const height=across?T.MathUtils.lerp(from.y,peak,T.MathUtils.smoothstep(t,0,.21))-
      (peak-baseY)*T.MathUtils.smoothstep(t,.79,1):T.MathUtils.lerp(from.y,baseY,T.MathUtils.smoothstep(t,0,1));
    group.position.set(T.MathUtils.lerp(from.x,position.x,slide),height,T.MathUtils.lerp(from.z,position.z,slide));
    if(t===1){land(item);flight=null;}
    return !!flight;
  }
  return {sync,update,cancel,moved,fitsGlass:(p,r)=>free&&!grab&&!flight&&fitsGlass(p,r,layout),owns:e=>grab?.id===e.pointerId,active:()=>!!grab};
}
