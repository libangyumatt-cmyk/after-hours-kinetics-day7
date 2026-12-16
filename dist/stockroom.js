import * as T from './vendor/three.module.min.js';
import {catalog,inventory,axis,approach,walkAisle,enteringDoor,bottleRadius,bottleHeight,waypoints,viewOf,shelfPitch,shelfFov,openingMs,arrivalX,extension,reachable} from './stock-catalog.js?v=129';
import {buildStore} from './stock-shelves.js?v=129';
import {standingY,eastStop} from './lab-walk.js?v=122';
import {projectedGlass} from './glass-gestures.js?v=122';

const by=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp;
export function mountStockroom(h,infill,{camera,canvas,viewport,frames,reduced,ready,stop,firstContact,resume,clearTable,pair}){
  const data=catalog(),stock=inventory(data),room=buildStore(h,data,stock,infill);
  // A second camera in the same world keeps the original lab pose intact.
  const eye=camera.clone(),ray=new T.Raycaster(),cursor=new T.Vector2();
  const door=by('reagent-door'),tools=by('aisle-tools'),find=by('aisle-find'),search=by('aisle-query');
  const results=by('aisle-results'),panel=by('aisle-index'),leave=by('aisle-exit');
  const back=by('aisle-return'),name=by('aisle-name'),take=by('aisle-take'),bar=by('aisle-item');
  let blend=0,inside=false,trip=null,route=[],focus=null,yaw=0,pitch=-.17,opening=0;
  const busy=()=>inside||!!stock.hand;
  let closing=0,closeFrom=0,manualStart=null,framing=0;
  const approachMs=680,stepMs=420;
  const clearPair=pair.cancel;
  const layout=by('cabinet-layout'),note=by('cabinet-note');
  const preference='after-hours-reagent-rows';
  let rows=2;
  try{
    const saved=localStorage.getItem(preference);
    if(saved==='4'||saved==='8')rows=Number(saved);
    else if(saved==='1')localStorage.setItem(preference,'2');
  }catch{}
  function syncLayout(){
    // Never shorten the cabinet under a visitor or during retraction.
    if(!inside&&!closing)data.setRows(rows);
    const hint=rows===data.count?'All three layouts hold the same 64 bottles.':'Changes take effect when the cabinet closes.';
    if(note.textContent!==hint)note.textContent=hint;
  }
  for(const radio of layout.elements)radio.checked=Number(radio.value)===rows;
  layout.disabled=false;
  layout.onchange=e=>{
    rows=Number(e.target.value);
    try{localStorage.setItem(preference,String(rows));}catch{}
    syncLayout();
  };
  syncLayout();
  // Enter the vestibule directly from the room's east walking limit. No
  // preset transition or input cancellation: the same stick drives both.
  function cross(position,gaze,direction){
    clearPair();
    if(inside||(closing&&rows!==data.count)||!enteringDoor(position,gaze,direction)||!ready())return;
    inside=true;blend=0;closing=0;
    manualStart=performance.now()-opening*openingMs;
    eye.copy(camera);eye.position.copy(position);
    yaw=Math.atan2(gaze.z,gaze.x);
    pitch=Math.atan2(gaze.y,Math.hypot(gaze.x,gaze.z));
    route=[[position.x,position.z],[arrivalX,axis]];
    refresh();
    window.afterHours.equipmentChanged();
  }
  function menu(open){
    panel.hidden=!open;
    find.setAttribute('aria-expanded',String(open));
    if(open){
      search.value='';list();search.focus({preventScroll:true});
    }else if(panel.contains(document.activeElement))find.focus({preventScroll:true});
  }
  function refresh(){
    viewport.toggleAttribute('data-stockroom',inside);
    viewport.toggleAttribute('data-reagent',!!stock.hand);
    tools.hidden=!inside;
    find.disabled=!!trip||manualStart!==null;leave.disabled=trip?.type==='exit';
    syncLayout();
    if(!inside||trip)menu(false);
    const item=stock.hand||focus;
    bar.hidden=!item;
    name.textContent=item?item.name+' · '+item.shelf.code:'';
    back.hidden=!stock.hand;
    take.hidden=!!stock.hand||!focus;
    take.disabled=!!trip;
    frames();
  }
  function tripTo(type,points,heading,slope,duration){
    stop();
    let distance=0;
    const path=[{position:eye.position.clone(),distance}];
    for(const [x,z] of points){
      const position=h.V(x,standingY,z);
      distance+=position.distanceTo(path.at(-1).position);
      path.push({position,distance});
    }
    const final=type==='exit'?camera.quaternion.clone():new T.Quaternion().setFromEuler(new T.Euler(slope,-Math.PI/2-heading,0,'YXZ'));
    trip={type,path,distance,duration,heading,slope,final,q:eye.quaternion.clone(),at:performance.now(),initial:opening,lens:blend,framing};
    refresh();
  }
  function enter(){
    if(inside||!ready())return;
    clearPair();inside=true;blend=0;closing=0;manualStart=null;
    eye.copy(camera);
    route=approach(eye.position);
    route.unshift([eye.position.x,eye.position.z]);
    tripTo('enter',route.slice(1),0,-.115,approachMs+openingMs+stepMs);
    window.afterHours.equipmentChanged();
    canvas.focus({preventScroll:true});
  }
  function exit(){
    if(!inside||trip?.type==='exit')return;
    focus=null;manualStart=null;
    const way=route.slice(0,-1).reverse();
    // A cancelled approach retraces only the part already travelled.
    if(trip?.type==='enter'){
      const passed=trip.path.filter(p=>p.distance<=(trip.atDistance||0));
      tripTo('exit',passed.reverse().map(p=>[p.position.x,p.position.z]),0,0,670);
    }else tripTo('exit',[...waypoints(eye.position,way[0]),...way.slice(1)],0,0,1350);
    canvas.focus({preventScroll:true});
  }
  function face(shelf,item=null){
    if(!inside||trip||!shelf||opening<1)return;
    data.select(shelf.section);
    focus=stock.hand?null:item;
    const target=viewOf(shelf);
    tripTo('find',waypoints(eye.position,target),shelf.heading,shelfPitch(eye.aspect,data.layout),
      Math.min(1200,510+Math.hypot(target[0]-eye.position.x,target[1]-eye.position.z)*97));
    canvas.focus({preventScroll:true});
  }
  function list(){
    results.replaceChildren();
    // Extra collections reuse this layout. The starter collection fits in full.
    if(data.sections>1&&!search.value.trim()){
      for(const n of [data.section-1,data.section+1]){
        if(n<0||n>=data.sections)continue;
        const button=document.createElement('button');
        button.type='button';
        button.textContent=(n<data.section?'‹ Previous':'Next ›')+' · Section '+(n+1)+' of '+data.sections;
        button.onclick=()=>{
          if(!data.select(n))return;
          focus=null;refresh();list();search.focus({preventScroll:true});
        };
        results.append(button);
      }
    }
    for(const match of data.find(search.value)){
      const shelf=match.shelf||match;
      const button=document.createElement('button');
      button.type='button';button.dataset.match='';
      const code=document.createElement('span');code.textContent=shelf.code;
      button.append(code,match.name||match.category);
      if(match.name&&!stock.present(match)){
        button.append(match===stock.tray?' · On tray':match===stock.hand?' · In hand':' · On bench');button.disabled=true;
      }
      button.onclick=()=>face(shelf,match.shelf?match:null);
      results.append(button);
    }
    if(!results.childElementCount)results.textContent='No matches';
    results.scrollTop=0;
  }
  search.oninput=list;
  search.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();results.querySelector('button[data-match]:not(:disabled)')?.click();}
  };
  find.onclick=()=>menu(panel.hidden);
  leave.onclick=exit;door.onclick=enter;
  function contact(shelved){
    clearPair();focus=null;menu(false);
    LabSound.play(shelved?'kit-shelf':'kit-move');
    refresh();canvas.focus({preventScroll:true});
  }
  function takeItem(item){
    if(!trip&&inside&&stock.take(item))contact(false);
  }
  take.onclick=()=>takeItem(focus);
  back.onclick=()=>{if(stock.putBack(stock.hand))contact(true);};
  window.addEventListener('keydown',e=>{
    if(!busy()||document.querySelector('dialog[open]')||e.key!=='Escape')return;
    e.stopPropagation();e.preventDefault();
    if(!panel.hidden)menu(false);
    else if(inside)exit();
    else back.click();
  },true);
  function reset(all){
    clearPair();inside=false;trip=null;focus=null;opening=closing=framing=0;manualStart=null;
    if(all){data.select(0);stock.reset();room.placeModels();}
    else stock.putBack(stock.hand);
    refresh();
  }
  function walk(direction,dt){
    if(trip)return;
    menu(false);
    if(focus){focus=null;refresh();}
    const {x,z,outside}=walkAisle({...eye.position,yaw},direction,dt,data.layout);
    // A continuous walk can start the mechanism, pause, or back out.
    // Only constrain the forward step until the moving parts clear it.
    const {doors,rear}=extension(opening,data.end);
    const limit=doors<1?eastStop+.22*doors:rear-.43;
    eye.position.set(Math.min(x,limit),standingY,opening<1?clamp(z,axis-.44,axis+.44):z);
    blend=T.MathUtils.smoothstep(eye.position.x,eastStop,5.95);
    if(outside){
      inside=false;manualStart=null;
      closeFrom=opening;closing=performance.now();
      resume(eye.position,yaw,pitch);
      refresh();
    }
    frames();
  }
  function look(dx,dy){
    if(trip)return;
    menu(false);
    // Aisle heading is the negative of the Three.js camera yaw.
    yaw+=dx/320;pitch=clamp(pitch-dy/320,-1.13,.96);
    if(focus){focus=null;refresh();}
    frames();
  }
  function areas(rect){
    const areas=[];
    for(const group of room.staged.children){
      if(!group.visible)continue;
      const bounds=projectedGlass({group,height:bottleHeight},camera,rect,bottleRadius);
      if(bounds)areas.push({...bounds,item:group.userData.reagent});
    }
    return areas;
  }
  // Only expand a small target onto clear surface. Raycast the centre
  // again so a fingertip beside a foreground object cannot reach through it.
  function bottleAt(e){
    if(busy()||!room.staged.visible||!room.staged.children.length||!ready())return null;
    const rect=canvas.getBoundingClientRect();
    function contact(x,y){
      cursor.set((x-rect.left)*2/rect.width-1,1-(y-rect.top)*2/rect.height);
      ray.setFromCamera(cursor,camera);
      return firstContact(ray,h.world);
    }
    const hit=contact(e.clientX,e.clientY);
    if(hit?.reagent)return hit.distance<=5.8?hit.reagent:null;
    if(hit?.id||hit?.kit)return null;
    const point=new T.Vector2(e.clientX,e.clientY);
    let closest=Infinity,result=null;
    for(const {a,b,r,item} of areas(rect)){
      const delta=b.clone().sub(a);
      const foot=point.clone().sub(a).dot(delta)/(delta.lengthSq()||1);
      const target=a.lerp(b,clamp(foot,.16,.84)),d=target.distanceTo(point);
      if(d>Math.max(e.pointerType==='touch'?21:0,r+4)||d>=closest)continue;
      const centre=contact(target.x,target.y);
      if(centre?.reagent===item&&centre.distance<=5.8&&(!hit||hit.distance>=centre.distance)){
        result=item;closest=d;
      }
    }
    return result;
  }
  function tap(e,press){
    if(press.bottle){
      const item=press.bottle;
      if(!ready()||e.timeStamp-press.at>550)clearPair();
      else if(pair.tap(item,e,press.at)&&stock.lift(item)){
        room.placeModels();contact(false);
        window.afterHours.equipmentChanged();
      }
      return true;
    }
    clearPair();
    if(trip)return true;
    if(!panel.hidden){menu(false);return true;}
    const rect=canvas.getBoundingClientRect();
    cursor.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
    ray.setFromCamera(cursor,inside?eye:camera);
    if(!inside){
      const hit=ray.intersectObjects([room.front,room.tray],false)[0];
      if(!ready())return !!stock.hand;
      if(hit){
        const closer=firstContact(ray,h.world,room.facade);
        if(!closer||closer.distance>=hit.distance-.01){
          if(hit.object===room.front)enter();
          else if(stock.exchange())contact(!stock.hand);
          return true;
        }
      }
      if(!stock.hand)return false;
      const surface=firstContact(ray,h.world);
      if(surface&&surface.distance<=5.8&&!surface.id&&!surface.kit&&!surface.reagent){
        const p=surface.point;
        const angle=Math.atan2(camera.position.x-p.x,camera.position.z-p.z);
        if(clearTable(p,bottleRadius)&&stock.place(p,angle)){
          room.placeModels();contact(true);
          window.afterHours.equipmentChanged();
        }
      }
      return true;
    }
    for(const hit of ray.intersectObjects(room.surfaces,false)){
      if(hit.distance>5.8)break;
      let parent=hit.object.parent;
      while(parent&&parent.visible)parent=parent.parent;
      if(parent)continue;
      const {exit:out,shelf,item=hit.object.userData.label}=hit.object.userData;
      if(out){exit();break;}
      if(opening<1)break;
      const address=shelf||item?.shelf;
      if(address&&!reachable(eye.position,hit.point,address))continue;
      if(shelf){face(shelf);break;}
      if(!item)continue;
      if(hit.distance>2.4){face(item.shelf,item);break;}
      if(stock.hand===item){back.click();break;}
      takeItem(item);break;
    }
    return true;
  }
  function move(now){
    const t=trip;
    if(!t){eye.rotation.set(pitch,-Math.PI/2-yaw,0,'YXZ');return;}
    const time=reduced.matches?t.duration:clamp(now-t.at,0,t.duration);
    const u=T.MathUtils.smoothstep(time,0,t.duration);
    let advance=t.distance*u;
    if(t.type==='enter'){
      const approach=T.MathUtils.smoothstep(time,0,approachMs);
      const step=T.MathUtils.smoothstep(time,approachMs+openingMs,t.duration);
      // Keep the camera, lens and hinges stationary for the entire draw.
      const pause=t.path.at(-2).distance;
      advance=pause*approach+(t.distance-pause)*step;
      opening=t.initial+(1-t.initial)*clamp((time-approachMs)/openingMs,0,1);
      framing=approach*(1-step);
      blend=step;
    }
    const d=t.atDistance=advance;
    const k=Math.max(1,t.path.findIndex(p=>p.distance>=d));
    const a=t.path[k-1],b=t.path[k];
    eye.position.lerpVectors(a.position,b.position,(d-a.distance)/(b.distance-a.distance||1));
    if(t.type!=='enter')eye.quaternion.slerpQuaternions(t.q,t.final,u);
    if(t.type==='enter'){
      // Face the aperture while approaching, then look straight down the aisle.
      const angle=Math.atan2(axis-eye.position.z,Math.max(.1,5.15-eye.position.x));
      t.final.setFromEuler(new T.Euler(t.slope,-Math.PI/2-angle,0,'YXZ'));
      eye.quaternion.slerpQuaternions(t.q,t.final,T.MathUtils.smoothstep(time,0,approachMs));
    }
    if(t.type==='find')blend=t.lens+(1-t.lens)*u;
    if(t.type==='exit'){
      blend=t.lens*(1-u);framing=t.framing*(1-u);
      opening=t.initial*(1-T.MathUtils.smoothstep(u,.90,1)*T.MathUtils.smoothstep(5.4-eye.position.x,0,.83));
    }
    if(u<1){frames();return;}
    yaw=t.heading;pitch=t.slope;trip=null;
    if(t.type==='exit'){inside=false;opening=0;}
    refresh();
  }
  // The nameplate follows the cabinet, including oblique approach views.
  const anchor=h.V(4.71,1.71,axis),projected=new T.Vector3();
  const normalFog=h.world.fog,cabinetFog=new T.Fog(normalFog.color,13,29);
  function frame(now,free){
    if(inside){
      if(manualStart!==null){
        opening=reduced.matches?1:clamp((now-manualStart)/openingMs,0,1);
        if(opening===1){manualStart=null;refresh();}else frames();
      }
      move(now);
      eye.aspect=camera.aspect;
      // Keep both ends of the first transverse pair in portrait framing
      // at the threshold. Resume the usual shelf lens as we step closer.
      const {long}=data.layout,shelfLens=shelfFov(eye.aspect,data.layout);
      const entryLens=clamp(2*Math.atan((long ? .58 : .68)/eye.aspect)*180/Math.PI,shelfLens,long?109:115);
      const lens=T.MathUtils.lerp(entryLens,shelfLens,T.MathUtils.smoothstep(eye.position.x,arrivalX,arrivalX+1.7));
      const cabinetLens=clamp(2*Math.atan(.84/eye.aspect)*180/Math.PI,76,121);
      eye.fov=T.MathUtils.lerp(T.MathUtils.lerp(camera.fov,lens,blend),cabinetLens,framing);
      eye.updateProjectionMatrix();eye.updateMatrixWorld();
    }
    if(closing){
      const t=reduced.matches?1:T.MathUtils.smoothstep(now-closing,0,790);
      opening=closeFrom*(1-t);
      if(t>=1){closing=0;syncLayout();}else frames();
    }
    const active=inside?eye:camera;
    h.world.fog=inside&&data.layout.long?cabinetFog:normalFog;
    room.draw(free,inside,opening,focus,active);
    let show=free&&!inside&&!closing&&ready();
    if(show){
      projected.copy(anchor).project(camera);
      show=projected.z<1&&projected.z>0&&Math.abs(projected.x)<.97&&Math.abs(projected.y)<.74;
      if(show){
        ray.setFromCamera(projected,camera);
        const block=firstContact(ray,h.world,room.facade);
        show=!block||block.distance>=camera.position.distanceTo(anchor)-.02;
      }
    }
    door.hidden=!free||inside||!!closing||!ready();
    door.toggleAttribute('data-away',!show);
    if(show){
      projected.copy(anchor).project(camera);
      door.style.left=clamp((1+projected.x)*canvas.clientWidth/2,55,canvas.clientWidth-55)+'px';
      door.style.top=(1-projected.y)*canvas.clientHeight/2+'px';
    }
    return active;
  }
  return {frame,walk,look,tap,busy,reset,cross,areas,bottleAt,clearPair,
    occupied:stock.occupied,clear:stock.clear,inside:()=>inside};
}
