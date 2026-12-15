import * as T from './vendor/three.module.min.js';
import {bindContact} from './lab-walk.js?v=83';
import {firstContact,projectedFoot,worktopAt} from './bench-placement.js?v=90';

// Lock a visible vessel on press. A narrow cylinder may be much smaller
// than a fingertip. Prefer the real mesh, then a visible nearby centreline.
export function projectedGlass(piece,camera,rect,radius){
  const screen=h=>{
    const p=piece.group.localToWorld(new T.Vector3(0,h,0)).project(camera);
    return new T.Vector2(rect.left+(p.x+1)*rect.width/2,rect.top+(1-p.y)*rect.height/2);
  };
  const center=piece.group.localToWorld(new T.Vector3(0,piece.height/2,0));
  const depth=-center.applyMatrix4(camera.matrixWorldInverse).z;
  if(depth<camera.near)return null;
  const r=radius*rect.height*camera.projectionMatrix.elements[5]/(2*depth);
  return {a:screen(0),b:screen(piece.height),r};
}
export function glassPicker(camera,canvas,world,pieces,specs){
  const ray=new T.Raycaster();
  return (e,state)=>{
    const rect=canvas.getBoundingClientRect(),point=new T.Vector2(e.clientX,e.clientY);
    const near=[];
    for(const [id,v] of Object.entries(state.vessels)){
      if(v.slot!=='table')continue;
      const shape=projectedGlass(pieces[id],camera,rect,specs[id].r);
      if(!shape)continue;
      const {a,b,r}=shape,axis=b.clone().sub(a);
      const t=T.MathUtils.clamp(point.clone().sub(a).dot(axis)/(axis.lengthSq()||1),0,1);
      const d=point.distanceTo(a.clone().lerp(b,t));
      if(d<=(e.pointerType==='touch'?Math.max(21,r+10):r+5))
        near.push({id,d,center:a.lerp(b,T.MathUtils.clamp(t,.12,.88))});
    }
    if(!near.length)return null;
    function contact({x,y}){
      ray.setFromCamera(new T.Vector2(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height),camera);
      return firstContact(ray,world);
    }
    const hit=contact(point);
    if(hit?.id)return state.vessels[hit.id].slot==='table'?hit.id:null;
    // Never steal a press on a foreground device or grab through a wall.

    for(const candidate of near.sort((a,b)=>a.d-b.d)){
      const centre=contact(candidate.center);
      if(centre?.id===candidate.id&&(!hit||worktopAt(hit.point)||hit.distance>=centre.distance))return candidate.id;
    }
    return null;
  };
}

// Track the base, retaining the offset from where the vessel was grabbed.
// Keep saved coordinates untouched until a valid release.
export function slideTarget(camera,canvas,world,allowed){
  const foot=projectedFoot(),ray=new T.Raycaster();
  let offset;
  return {
    begin(point,e){
      offset=foot.offset(camera,canvas.getBoundingClientRect(),point,e,point.y);
    },
    at(id,origin,e){
      const p=foot.project(camera,canvas.getBoundingClientRect(),{...offset,clientX:e.clientX,clientY:e.clientY},origin.y);
      if(!p||worktopAt(p)!==worktopAt(origin)||!allowed(id,p))return null;
      const distance=p.distanceTo(camera.position);
      if(distance>5.8)return null;
      ray.far=distance+.001;
      ray.setFromCamera(p.clone().project(camera),camera);
      const hit=firstContact(ray,world,id);
      return hit&&hit.point.distanceTo(p)<.0001?p.clone():null;
    }
  };
}

const holdMs=340;
export function bindGlass(canvas,{pair,enabled,pick,canUse,look,select,offer=()=>{},begin,move,end}){
  let press=null,timer;
  const clear=()=>{clearTimeout(timer);pair.cancel();};
  function lift(){
    if(!press||press.looking||press.lifted||!canUse(press.id))return;
    // Under a busy renderer the timer can run before an already queued
    // pointerup. Let the event timestamps decide if this was a quick tap.
    press.lifted=true;
    begin(press.id,press.start);
  }
  function down(e){
    if(!enabled())return false;
    const id=pick(e);
    if(!id){pair.cancel();return false;}
    press={start:e,last:e,id,slop:e.pointerType==='touch'?12:8};
    timer=setTimeout(lift,holdMs);
  }
  function track(e){
    const p=press;
    const d=Math.hypot(e.clientX-p.start.clientX,e.clientY-p.start.clientY);
    if(e.timeStamp-p.start.timeStamp>=holdMs)lift();
    if(p.lifted){
      if(!p.moved&&d>4){clear();p.moved=true;}
      if(p.moved)move(p.id,e);
    }else if(p.looking||d>p.slop){
      clear();p.looking=true;
      look(e.clientX-p.last.clientX,e.clientY-p.last.clientY);
      p.last=e;
    }
  }
  function finish(e){
    if(e)track(e);
    clearTimeout(timer);
    const p=press;press=null;
    if(p.lifted){
      const tap=e&&!p.moved&&e.timeStamp-p.start.timeStamp<holdMs;
      end(p.id,!!e&&p.moved&&canUse(p.id));
      if(!tap){
        clear();
        // A stationary hold never arms a double tap, but still gives the
        // user an explicit way to pick up the piece on slow devices.
        if(e&&!p.moved&&canUse(p.id))offer(p.id,e);
        return;
      }
    }
    if(!e||p.looking||!canUse(p.id)){pair.cancel();return;}
    // Slight drift off the rim is fine. Crossing to another vessel isn't.
    const other=e.clientX===p.start.clientX&&e.clientY===p.start.clientY?p.id:pick(e);
    if(other&&other!==p.id){pair.cancel();return;}
    if(pair.tap(p.id,e,p.start.timeStamp))select(p.id);
    else offer(p.id,e);
  }
  // bindContact releases ownership before finish. A normal lost capture
  // following pointerup must not clear a successful first tap.
  const stop=bindContact(canvas,down,track,finish);
  const cancel=()=>{clear();stop();};
  canvas.addEventListener('contextmenu',e=>{if(press)e.preventDefault();});
  window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel();});
  return {cancel,active:()=>!!press,owns:e=>press?.start.pointerId===e.pointerId};
}
