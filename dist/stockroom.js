import * as T from './vendor/three.module.min.js';
import {catalog,inventory,axis,walkAisle,enteringDoor,bottleRadius,bottleHeight,waypoints,viewOf,shelfPitch,shelfFov,openingMs,arrivalX,extension,reachable} from './stock-catalog.js?v=190';
import {buildStore} from './stock-shelves.js?v=220';
import {standingY,eastStop} from './lab-walk.js?v=155';
import {bindGlass,projectedGlass,slideTarget} from './glass-gestures.js?v=189';

const by=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp;
// Use the glassware hold threshold, pointer capture and double-tap pairing.
// During a drag only the model moves. No temporary hand, checkout or pour.
export function bindStockDrag({camera,canvas,world,stock,room,pair,pick,enabled,ready,look,clearTable,preview,changed}){
  let drag;
  function clear(group,p){
    const item=group.userData.reagent;
    return clearTable(p,bottleRadius)&&stock.clear(p,bottleRadius,item);
  }
  const foot=slideTarget(camera,canvas,world,clear);
  return bindGlass(canvas,{
    pair,enabled,pick,look,
    canUse:item=>ready()&&!!stock.position(item)&&!stock.hand,
    select(item){
      if(stock.lift(item)){room.placeModels();changed();}
    },
    begin(item,e){
      const origin=stock.position(item);
      const group=room.staged.children.find(g=>g.visible&&g.userData.reagent===item);
      foot.begin(origin,e);
      drag={origin,group,last:origin,valid:false};
      group.position.y=origin.y+.035;
      preview(true,true);
    },
    move(item,e){
      const {origin,group,last}=drag;
      const point=foot.at(group,origin,e);
      // Sweep the footprint between events as well. A fast swipe cannot
      // jump a neighbouring jar or cut across an unsupported corner.
      let valid=!!point;
      if(point){
        const n=Math.ceil(Math.hypot(point.x-last.x,point.z-last.z)/.025);
        for(let i=1;valid&&i<n;i++)valid=clear(group,point.clone().lerp(last,i/n));
      }
      if(valid){
        group.position.copy(point);group.position.y+=.035;
        drag.last=point;
      }
      drag.valid=valid;
      preview(true,valid);
    },
    end(item,commit){
      const moved=commit&&drag.valid&&stock.position(item)===drag.origin&&stock.slide(item,drag.last);
      drag=null;
      room.placeModels();
      preview(false,true);
      if(moved)changed();
    }
  });
}

export function mountStockroom(h,infill,{practice,camera,canvas,viewport,frames,reduced,ready,stop,firstContact,resume,clearTable,pair,dragReady,preview,turn}){
  // One physical stockroom for the whole Lab session, including the method.
  let attempt,inLab=false;
  const data=catalog(),stock=inventory(data,()=>attempt,practice),room=buildStore(h,data,stock,infill);
  function sync(run){
    inLab=!!run;
    if(!run||run===attempt){
      if(stock.hand?.record)refresh();
      return;
    }
    attempt=run;
    if(run.reagents)stock.restore(run.reagents,clearTable);
    attempt.reagents=stock.snapshot();
    room.placeModels();refresh();
  }
  // The stock camera can cross the threshold without moving the Lab camera.
  const eye=camera.clone(),ray=new T.Raycaster(),cursor=new T.Vector2();
  const door=by('reagent-door'),tools=by('aisle-tools'),find=by('aisle-find'),search=by('aisle-query');
  const results=by('aisle-results'),panel=by('aisle-index'),leave=by('aisle-exit');
  const back=by('aisle-return'),name=by('aisle-name'),take=by('aisle-take'),bar=by('aisle-item');
  let blend=0,inside=false,trip=null,entrance,focus=null,yaw=0,pitch=-.17,opening=0;
  const busy=()=>inLab&&(inside||!!stock.hand);
  // A new pickup of the same bottle is a new gesture source.
  let grip=0;
  let closing=0,closeFrom=0,manualStart=null,entered=false;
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
    if(!inside&&!closing&&!opening&&manualStart===null)data.setRows(rows);
    const hint=rows===data.count?`All three layouts hold the same ${data.stockCount} bottles.`:'Changes take effect when the cabinet closes.';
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
    if(drag.active()||inside||!enteringDoor(position,gaze,direction)||!ready())return;
    inside=true;entered=false;blend=0;beginOpen();
    eye.copy(camera);eye.position.copy(position);
    yaw=Math.atan2(gaze.z,gaze.x);
    pitch=Math.atan2(gaze.y,Math.hypot(gaze.x,gaze.z));
    entrance=[position.x,position.z];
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
    viewport.toggleAttribute('data-reagent',inLab&&!!stock.hand);
    viewport.toggleAttribute('data-leaf-bag',inLab&&!!stock.hand?.bag);
    viewport.toggleAttribute('data-ethanol',Glassware.liquids.includes(stock.hand?.name));
    tools.hidden=!inside||!entered;
    find.disabled=!!trip||manualStart!==null;leave.disabled=trip?.type==='exit';
    syncLayout();
    if(!inside||trip)menu(false);
    const item=stock.hand||focus;
    bar.hidden=!inLab||!item;
    name.textContent=item?(item.label||item.name)+(item.shelf?' · '+item.shelf.code:''):'';
    packetLabel();
    back.title=stock.hand&&!stock.hand.shelf?'Return to Sample Pickup':'Return bottle to its shelf';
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
    trip={type,path,distance,duration,heading,slope,final,q:eye.quaternion.clone(),at:performance.now(),initial:opening,lens:blend};
    refresh();
  }
  function beginOpen(){
    closing=0;
    manualStart=opening<1?performance.now()-opening*openingMs:null;
  }
  function fold(){
    manualStart=null;
    closeFrom=opening;
    closing=opening?performance.now():0;
  }
  // The plate operates only the hinges and slide. Walking across the
  // shared sill is the sole handover from the room to the stock camera.
  function toggleDoor(){
    if(inside||!ready())return;
    clearPair();
    if(!closing&&(manualStart!==null||opening))fold();
    else beginOpen();
    refresh();
    canvas.focus({preventScroll:true});
  }
  function exit(){
    if(!inside||trip?.type==='exit')return;
    focus=null;manualStart=null;
    const through=waypoints(eye.position,entrance);
    tripTo('exit',through,0,0,0);
    trip.withdraw=Math.min(1950,480+trip.distance*83);
    trip.fold=780*trip.initial;
    trip.duration=trip.withdraw+trip.fold;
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
      button.append(code,match.label||match.name||match.category);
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
  leave.onclick=exit;door.onclick=toggleDoor;
  function contact(shelved){
    grip++;
    clearPair();focus=null;menu(false);
    LabSound.play(shelved?'kit-shelf':'kit-move');
    if(attempt)attempt.reagents=stock.snapshot();
    refresh();canvas.focus({preventScroll:true});
    window.afterHours.equipmentChanged();
  }
  function takeItem(item){
    if(!trip&&inside&&stock.take(item))contact(false);
  }
  take.onclick=()=>takeItem(focus);
  back.onclick=()=>{if((inside||ready())&&stock.putBack(stock.hand))contact(true);};
  window.addEventListener('keydown',e=>{
    if(!busy()||document.querySelector('dialog[open]')||e.key!=='Escape')return;
    e.stopPropagation();e.preventDefault();
    if(!panel.hidden)menu(false);
    else if(inside)exit();
    else back.click();
  },true);
  function reset(all){
    grip++;
    clearPair();inside=false;trip=null;focus=null;opening=closing=blend=0;manualStart=null;
    if(all){data.select(0);stock.reset();if(attempt)attempt.reagents=stock.snapshot();room.placeModels();}
    else if(!stock.hand?.record)stock.putBack(stock.hand);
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
    if(!entered&&room.space.across(eye)){entered=true;refresh();}
    blend=T.MathUtils.smoothstep(eye.position.x,eastStop,5.95);
    if(outside){
      inside=false;blend=0;fold();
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
    if(busy()||!room.staged.visible||!room.staged.children.length||(!ready()&&!attempt?.tool.held))return null;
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
  const drag=bindStockDrag({
    camera,canvas,world:h.world,stock,room,pair,pick:bottleAt,clearTable,preview,
    enabled:()=>room.staged.children.length>0&&!busy()&&dragReady()&&ready(),ready,look:turn,changed:()=>contact(false)
  });
  function tap(e,press){
    if(press.bottle){
      const item=press.bottle;
      if(attempt?.tool.held){
        clearPair();
        window.afterHours.hit('reagent:'+item.name);
        return true;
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
      const hit=ray.intersectObjects([room.front,room.tray,...room.pickups],false)[0];
      if(!ready())return !!stock.hand;
      if(hit){
        const closer=firstContact(ray,h.world,room.facade);
        if(!closer||closer.distance>=hit.distance-.01){
          const {sample}=hit.object.userData;
          if(sample){
            if(hit.distance<=5.8&&(stock.hand?stock.putBack(sample):stock.take(sample)))contact(!stock.hand);
          }else if(hit.object===room.front){
            if(!opening&&manualStart===null||closing)toggleDoor();
          }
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
        }
      }
      return true;
    }
    if(!entered)return true;
    for(const hit of ray.intersectObjects(room.surfaces,false)){
      if(hit.distance>5.8)break;
      let parent=hit.object.parent;
      while(parent&&parent.visible)parent=parent.parent;
      if(parent)continue;
      const {exit:out,shelf,item=hit.object.userData.label}=hit.object.userData;
      if(out){if(ray.ray.direction.x>=0)continue;exit();break;}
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
    const leaving=t.type==='exit';
    const d=t.distance*(leaving?T.MathUtils.smoothstep(time,0,t.withdraw):u);
    if(leaving)opening=t.fold?t.initial*(1-clamp((time-t.withdraw)/t.fold,0,1)):0;
    const k=Math.max(1,t.path.findIndex(p=>p.distance>=d));
    const a=t.path[k-1],b=t.path[k];
    eye.position.lerpVectors(a.position,b.position,(d-a.distance)/(b.distance-a.distance||1));
    eye.quaternion.slerpQuaternions(t.q,t.final,u);
    blend=leaving?t.lens*(1-u):t.lens+(1-t.lens)*u;
    if(u<1){frames();return;}
    yaw=t.heading;pitch=t.slope;trip=null;
    if(t.type==='exit'){inside=false;opening=blend=0;}
    refresh();
  }
  // The nameplate follows the cabinet, including oblique approach views.
  const anchor=h.V(4.71,1.71,axis),projected=new T.Vector3();
  const hint=by('aisle-hint');
  function packetLabel(){
    if(!stock.hand?.bag)return;
    const label=(stock.hand.label||stock.hand.name)+' · '+stock.leaves.toFixed(1)+' g left';
    if(name.textContent!==label)name.textContent=label;
  }
  function frame(now,free,away=false){
    if(free)packetLabel();
    if(!inside&&away&&(opening||manualStart!==null)){
      opening=closing=0;manualStart=null;syncLayout();
    }
    if(manualStart!==null){
      opening=reduced.matches?1:clamp((now-manualStart)/openingMs,0,1);
      if(opening===1){manualStart=null;refresh();}else frames();
    }
    if(inside){
      move(now);
      eye.aspect=camera.aspect;
      eye.near=opening>0 ? .012 : camera.near;
      // Keep both ends of the first transverse pair in portrait framing
      // at the threshold. Resume the usual shelf lens as we step closer.
      const {long}=data.layout,shelfLens=shelfFov(eye.aspect,data.layout);
      const entryLens=clamp(2*Math.atan((long ? .58 : .68)/eye.aspect)*180/Math.PI,shelfLens,long?109:115);
      const lens=T.MathUtils.lerp(entryLens,shelfLens,T.MathUtils.smoothstep(eye.position.x,arrivalX,arrivalX+1.7));
      eye.fov=T.MathUtils.lerp(camera.fov,lens,blend);
      eye.updateProjectionMatrix();eye.updateMatrixWorld();
    }
    if(closing){
      const t=reduced.matches?1:T.MathUtils.smoothstep(now-closing,0,790);
      opening=closeFrom*(1-t);
      if(t>=1){closing=0;syncLayout();frames();}else frames();
    }
    const active=inside?eye:camera;
    if(room.draw(free,inside,opening,focus,active,now,reduced.matches))frames();
    const opened=!closing&&(manualStart!==null||opening>0);
    if(door.hasAttribute('data-open')!==opened){
      door.toggleAttribute('data-open',opened);
      door.textContent=opened?'Close':'Reagents';
      door.title=opened?'Walk in to browse, or close the cabinet':'Open the reagent stockroom';
      door.setAttribute('aria-label',opened?'Close reagent cabinet':'Open reagent cabinet');
    }
    let show=free&&!inside&&!closing&&ready();
    if(show){
      projected.copy(anchor).project(camera);
      show=projected.z<1&&projected.z>0&&Math.abs(projected.x)<.97&&Math.abs(projected.y)<.74;
      // In portrait the centre of the plate can be off-screen while the
      // user is facing a leaf at arm's length. Use the visible part of
      // the doorway in the clear walking lane immediately in front of it.
      const p=camera.position;
      const close=p.x>3.93&&p.x<=eastStop+.001&&Math.abs(p.z-axis)<.61;
      if(!show&&close){
        const d=camera.getWorldDirection(projected);
        const t=(anchor.x-p.x)/d.x;
        show=d.x>.38&&Math.abs(p.z+t*d.z-axis)<.61&&Math.abs(p.y+t*d.y-1.3)<1.09;
        if(show)projected.set(0,0,0);
      }
      if(show&&!close){
        ray.setFromCamera(projected,camera);
        ray.far=camera.position.distanceTo(anchor)-.02;
        show=!firstContact(ray,h.world,room.facade);
        ray.far=Infinity;
      }
    }
    door.hidden=!free||inside||!!closing||!ready();
    door.toggleAttribute('data-away',!show);
    hint.hidden=!show||!opened;
    if(show&&!opened){
      door.style.left=clamp((1+projected.x)*canvas.clientWidth/2,55,canvas.clientWidth-55)+'px';
      door.style.top=(1-projected.y)*canvas.clientHeight/2+'px';
    }
    return active;
  }
  function receipt(text){
    if(stock.hand&&!inside)name.textContent=(stock.hand.label||stock.hand.name)+' · '+text;
  }
  return {setHigh:room.setHigh,lighting:room.space.lighting,render:room.space.render,drag,pickup:room.pickup,showPickup:room.showPickup,receipt,transit:()=>stock.hand?.name,grip:()=>grip,held:()=>!inLab||inside?null:stock.hand?.name,tilt:room.tilt,borrow:room.borrow,restoreBottle:room.restoreBottle,frame,walk,look,tap,busy,reset,cross,areas,bottleAt,clearPair,sync,
    occupied:stock.occupied,clear:stock.clear,inside:()=>inside,
    privateFrame:()=>inside&&trip?.type!=='exit'&&room.space.enclosed(eye)};
}
