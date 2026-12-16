import * as T from './vendor/three.module.min.js';
import {bindContact} from './lab-walk.js?v=83';
import {firstContact,projectedFoot,worktopAt} from './bench-placement.js?v=122';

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
  return (e,state,sash=null)=>{
    const rect=canvas.getBoundingClientRect(),point=new T.Vector2(e.clientX,e.clientY);
    const near=[];
    for(const [id,v] of Object.entries(state.vessels)){
      if(v.slot!=='table'&&v.slot!=='plate'&&!(sash&&v.slot==='pan'))continue;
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
      return firstContact(ray,world,sash);
    }
    const hit=contact(point);
    if(hit?.reagent)return null;
    if(hit?.id)return near.some(p=>p.id===hit.id)?hit.id:null;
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
    // Check the visible plate under the finger and the projected foot.
    // Ignore only the moving glass. A nearer object blocks the drop.
    overPlate(id,e){
      const rect=canvas.getBoundingClientRect();
      ray.far=5.8;
      for(const {dx,dy} of [{dx:0,dy:0},offset]){
        const x=(e.clientX+dx-rect.left)/rect.width,y=(e.clientY+dy-rect.top)/rect.height;
        if(x<0||x>1||y<0||y>1)continue;
        ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),camera);
        const hit=firstContact(ray,world,id);
        if(hit?.kit==='magnet')return true;
        if(hit?.id||hit?.kit)return false;
      }
      return false;
    },
    at(id,origin,e,fromPlate=false){
      // The plate raises the glass. A direct drop on clear worktop takes
      // precedence over the offset from the elevated rim.
      if(fromPlate){
        const rect=canvas.getBoundingClientRect();
        const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
        if(x<0||x>1||y<0||y>1)return null;
        ray.far=5.8;
        ray.setFromCamera(new T.Vector2(2*x-1,1-2*y),camera);
        const hit=firstContact(ray,world,id);
        if(hit&&worktopAt(hit.point)===worktopAt(origin)&&allowed(id,hit.point))return hit.point;
        if(hit?.kit||hit?.id)return null;
      }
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
export function bindGlass(canvas,{pair,enabled,pick,canUse,look,select,immediate=()=>false,offer=()=>{},begin,move,end}){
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
    if(immediate(p.id)){pair.cancel();select(p.id);}
    else if(pair.tap(p.id,e,p.start.timeStamp))select(p.id);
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

// The loaded spoon tracks the captured contact. Commit at the low point,
// never on release. A second stroke needs a real lift before another dip.
export function bindScoop(canvas,marker,{enabled,pick,preview,load,heldDose,shake,stroke}){
  let start=null;
  function down(e){
    if(start||!enabled())return false;
    const dose=heldDose();
    if(e.currentTarget===canvas ? !pick(e,!!dose) : !!dose)return false;
    start={x:e.clientX,y:e.clientY,pointerId:e.pointerId,dose,last:e.clientY,travel:0,armed:true};
    if(dose)stroke(0);
  }
  function amount(e){
    const depth=start.x-e.clientX,down=e.clientY-start.y;
    if(Math.hypot(depth,down)<7&&!start.dragged)return undefined;
    start.dragged=true;
    if(depth<5||depth<Math.abs(down))return 0;
    // A tapered spoon fills more slowly near its tip. Keep subpixel
    // travel until the final balance tick, with no preset mass steps.
    return Math.round(20000*Math.min(1,depth/120)**1.25)/10000;
  }
  function move(e){
    if(!enabled())return cancel();
    if(!start.dose)return preview(amount(e));
    const p=start,dx=Math.abs(e.clientX-p.x),dy=e.clientY-p.y;
    if(p.blocked||!heldDose())return;
    // Reject sideways swipes and strokes that began by pulling away.
    if(dx>Math.max(10,Math.min(24,dy*.58))||(!p.dipped&&dy< -10)){
      p.blocked=true;stroke(0);return;
    }
    const step=e.clientY-p.last;
    p.last=e.clientY;
    p.travel=Math.max(0,Math.min(34,p.travel+step));
    stroke(p.travel);
    if(!p.armed&&p.travel<=5)p.armed=true;
    if(p.armed&&p.travel>=22&&step>0&&dy>=16){
      p.armed=false;p.dipped=true;
      shake();
    }
  }
  function end(e){
    const p=start;
    const grams=!p.dose&&e&&enabled()&&!heldDose()?amount(e):0;
    start=null;
    if(p.dose)stroke(null);
    else{
      preview(null);
      if(grams!==0)load(grams);
    }
  }
  const stops=[canvas,marker].map(el=>bindContact(el,down,move,end));
  const cancel=()=>stops.forEach(stop=>stop());
  window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel();});
  // Pointer releases already went through end(). Leave native keyboard
  // activation alone for the marker and the no-WebGL fallback.
  marker.addEventListener('click',e=>{if(e.detail&&enabled())e.stopImmediatePropagation();},true);
  return {cancel,active:()=>!!start,owns:e=>start?.pointerId===e.pointerId};
}
