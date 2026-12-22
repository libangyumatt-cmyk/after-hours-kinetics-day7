import {dryingTop,hoodX,hoodZ,hoodCase,glassZ,westX} from './room-layout.js?v=189';
import {emergencyHall} from './emergency-layout.js?v=1';
// The eye is 1.82 above the floor, about 0.75 above the two worktops.
export const floorY=-.015,standingY=floorY+1.82;

const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
// The same CSS distance turns the head by the same angle on both axes.
// Bound the resulting elevation, including the preset's initial slope.
const pixelsPerRadian=320;
export function limitTilt(tilt,basePitch){
  return clamp(tilt,-65*Math.PI/180-basePitch,55*Math.PI/180-basePitch);
}
export function turnHead(orbit,tilt,basePitch,dx,dy){
  // Three.js positive rotation around Y turns the camera left.
  const yaw=orbit-dx/pixelsPerRadian;
  return {
    orbit:Math.atan2(Math.sin(yaw),Math.cos(yaw)),
    tilt:limitTilt(tilt-dy/pixelsPerRadian,basePitch)
  };
}

// Shared with the worktop mesh. Its shallower right end leaves a standing
// bay in front of the hood, connected to the main aisle on the east.
export const bench={right:3.725,front:1.61,back:-1.09,cutX:1.2,cutZ:-.44};
const frontStop=bench.front+.15, serviceStop=6.59;
export const emergencyBay=Object.freeze({
  left:2.115, back:8.025, bowlLeft:4.005, bowlBack:7.445
});
export function rearWalkLimit(x){
  return x<emergencyBay.left?serviceStop:x>emergencyBay.bowlLeft?emergencyBay.bowlBack:emergencyBay.back;
}
// The sill projects to z=-2.425. Keep the viewing spot at the window.
export const eastStop=4.48;
// Only the short gap south of the glassware case reaches this edge.
const windowStop=-1.8,westStop=dryingTop.elbowX+.23;
// Padded footprints [left, right, back, front]. The worktop slabs overlap
// at their joint. Leave room around the desk, stool, hood and glassware rack.
const obstacles=[
  [-bench.right-.255,bench.cutX+.28,bench.back-.24,frontStop],
  [bench.cutX,bench.right+.255,bench.cutZ-.24,frontStop],
  // One continuous stop lets the user slide the length of the narrow
  // west aisle, past the tucked stool and the full door swing, in either direction.
  [-Infinity,westX+1.55,-Infinity,glassZ+1.34],
  [hoodX-hoodCase.width/2-.26,Infinity,-Infinity,hoodZ+hoodCase.front+.31],
  // The counter stops just before the emergency station. Leave its actual
  // floor open, but keep the padded sink edge and eyewash bowl solid.
  [-Infinity,emergencyBay.left,serviceStop,Infinity],
  [emergencyBay.bowlLeft,Infinity,emergencyBay.bowlBack,Infinity]
];
const directions={forward:[1,0],back:[-1,0],left:[0,-1],right:[0,1]};
export function stepInLab(position,gaze,direction,seconds=.2){
  const [forward,side]=typeof direction==='string'?directions[direction]:direction;
  const length=Math.hypot(gaze.x,gaze.z);
  if(!length)return {x:position.x,y:standingY,z:position.z};
  let {x,z}=position;
  const clearance=Math.min(z-frontStop,rearWalkLimit(x)-z);
  const speed=1.28+clamp(clearance,0,1)*.96;
  const distance=speed*seconds/length;
  const dx=(forward*gaze.x-side*gaze.z)*distance;
  const dz=(forward*gaze.z+side*gaze.x)*distance;
  // Slide along a blocked edge. Keep each step shorter than the clearance
  // at either corner even with a diagonal input or a long frame.
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.10));
  for(let i=0;i<steps;i++){
    // Resolve one axis at a time so a diagonal can slide around a corner
    // without crossing a slab or snapping between adjacent aisles.
    let nextX=clamp(x+dx/steps,westStop,eastStop);
    for(const [left,right,back,front] of obstacles){
      if(z>back&&z<front&&nextX>left&&nextX<right)nextX=x<=left?left:right;
    }
    x=nextX;
    let nextZ=clamp(z+dz/steps,windowStop,emergencyBay.back);
    for(const [left,right,back,front] of obstacles){
      if(x>left&&x<right&&nextZ>back&&nextZ<front)nextZ=z<=back?back:front;
    }
    z=nextZ;
  }
  return {x,y:standingY,z};
}

// A second door, distinct from the reagent-room portal. At the threshold
// resolve a padded doorway before allowing travel along the alcove.
const {opening:exitWidth,width:hallWidth,extent:hallEnd,threshold:throat}=emergencyHall;
export function stepToEmergencyHall(position,gaze,direction,seconds=.2,doorClear=true){
  const [forward,side]=typeof direction==='string'?directions[direction]:direction;
  const length=Math.hypot(gaze.x,gaze.z);
  if(!length)return {...position,y:standingY};
  const dx=(forward*gaze.x-side*gaze.z)*1.94*seconds/length;
  const dz=(forward*gaze.z+side*gaze.x)*1.94*seconds/length;
  let {x,z}=position;
  // Only use the teaching wing's throat inside its own lane. The Reagent
  // doorway shares this east wall, but must retain the full lab-side aisle
  // even when a player is already pressed against the wall at eastStop.
  if(x<=eastStop&&(x+dx<eastStop-.06||z<exitWidth[0]-.25||z>exitWidth[1]+.25)){
    return stepInLab(position,gaze,direction,seconds);
  }
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.075));
  for(let i=0;i<steps;i++){
    const inGate=z>=exitWidth[0]&&z<=exitWidth[1];
    const next=x+dx/steps;
    if(!doorClear)x=x<=eastStop?clamp(next,4.06,eastStop):clamp(next,throat,hallEnd);
    else x=x<throat?clamp(next,4.06,inGate||x>eastStop?hallEnd:eastStop):
      clamp(next,inGate?4.06:throat,hallEnd);
    z=x>eastStop&&x<throat?clamp(z+dz/steps,...exitWidth):
      x>=throat?clamp(z+dz/steps,...hallWidth):clamp(z+dz/steps,frontStop,serviceStop);
  }
  return {x,y:standingY,z};
}

// Only the handoff from a framed shot needs easing. Neither distance
// travelled nor pitch changes the walking plane.
export function enterStandingView(fromY,elapsed,reduced){
  if(reduced||elapsed>=250||fromY===standingY)return standingY;
  const u=clamp(elapsed/250,0,1);
  return fromY+(standingY-fromY)*u*u*(3-2*u);
}

const keys=new Map([
  ['w','forward'],['s','back'],['a','left'],['d','right'],
  ['arrowup','forward'],['arrowdown','back'],['arrowleft','left'],['arrowright','right']
]);
export function walkKey(event){
  if(event.altKey||event.metaKey||event.ctrlKey||event.defaultPrevented||event.isComposing)return;
  // Keep native arrow selection for radio buttons. WASD works immediately
  // after choosing Lab mode, even while its radio still has focus.
  if(event.target.closest('textarea,select,[contenteditable],[role="textbox"],[role="dialog"]'))return;
  if(event.target.matches('input')&&(event.target.type!=='radio'||event.key.startsWith('Arrow')))return;
  return keys.get(event.key.toLowerCase());
}

// Only camera state is shared. Guided still owns its lesson and targets.
const benchViews=new Set(['room','service','prep','rack','vials','probe','waste','orientation','safety']);
export function walkScene({view,free}){
  return benchViews.has(view)||!!free&&['cabinet','sink','pan'].includes(view);
}
export function canWalk(state){
  // Station panels and in-place probe reads are part of the physical bench.
  return walkScene(state)&&!state.bookOpen&&!state.deskOpen&&
    !state.course?.terminalOpen&&!state.replaying;
}

// A circular dead zone avoids drift at rest. Outside the disc speed is
// capped, but heading continues to follow the thumb under pointer capture.
export function stickVector(x,y,radius){
  const length=Math.hypot(x,y);
  const speed=clamp((length/radius-.13)/.87,0,1);
  if(!speed)return [0,0];
  return [-y/length*speed,x/length*speed];
}

// Each surface owns exactly one contact. A secondary touch can start
// either gesture, regardless of which thumb touched the screen first.
export function bindContact(element,begin,move,finish){
  let id=null;
  element.addEventListener('pointerdown',event=>{
    if(id!==null||event.button!==0||begin(event)===false)return;
    id=event.pointerId;
    element.setPointerCapture(id);
  });
  element.addEventListener('pointermove',event=>{
    if(event.pointerId===id)move(event);
  });
  function cancel(event){
    if(id===null||event&&id!==event.pointerId)return;
    const pointer=id;
    id=null;
    if(element.hasPointerCapture(pointer))element.releasePointerCapture(pointer);
    finish(event?.type==='pointerup'?event:null);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(type,cancel);
  window.addEventListener('blur',()=>cancel());
  document.addEventListener('visibilitychange',()=>cancel());
  return cancel;
}

export function attachWalkControls(viewport,move){
  const toggle=viewport.querySelector('#walk-toggle'),nav=viewport.querySelector('#walk');
  const stick=nav.querySelector('#walk-stick');
  let expanded=true,center,vector=[0,0],last=0,frame=null;
  const held=new Map();
  function advance(){
    const now=performance.now();
    const dt=Math.min(.1,(now-last)/1000);
    last=now;
    if(dt>0&&(vector[0]||vector[1]))move(vector,dt);
  }
  function tick(){
    frame=null;
    advance();
    if(vector[0]||vector[1])frame=requestAnimationFrame(tick);
  }
  function drive(next){
    advance();
    vector=next;
    if(frame!==null)cancelAnimationFrame(frame);
    frame=vector[0]||vector[1]?requestAnimationFrame(tick):null;
  }
  function steer(event){
    const [forward,right]=stickVector(event.clientX-center.x,event.clientY-center.y,center.radius);
    stick.style.setProperty('--stick-x',right*37+'px');
    stick.style.setProperty('--stick-y',-forward*37+'px');
    drive([forward,right]);
  }
  const cancelStick=bindContact(stick,event=>{
    if(nav.hidden)return false;
    const box=stick.getBoundingClientRect();
    center={x:box.left+box.width/2,y:box.top+box.height/2,radius:Math.min(box.width,96)*.40};
    held.clear();
    stick.toggleAttribute('data-active',true);
    steer(event);
  },steer,event=>{
    // A cancelled contact has no final interval to integrate.
    if(!event)vector=[0,0];
    center=null;
    stick.toggleAttribute('data-active',false);
    stick.style.removeProperty('--stick-x');
    stick.style.removeProperty('--stick-y');
    drive([0,0]);
  });
  stick.addEventListener('contextmenu',event=>event.preventDefault());
  function stop(){
    vector=[0,0];
    held.clear();
    cancelStick();
    if(frame!==null)cancelAnimationFrame(frame);
    frame=null;
  }
  const views=nav.querySelector('#walk-views');
  let activeWalk=false;
  function update(enabled,free=false){
    activeWalk=enabled;
    // A collapsed Guided stick must never carry over to the free room.
    toggle.hidden=views.hidden=!enabled||free;
    nav.hidden=!enabled||(!free&&!expanded);
    toggle.setAttribute('aria-expanded',String(!nav.hidden));
    if(!enabled)stop();
  }
  toggle.addEventListener('click',()=>{
    if(toggle.hidden)return;
    stop();expanded=!expanded;
    update(activeWalk);
  });
  views.addEventListener('click',()=>{
    if(views.hidden)return;
    stop();expanded=false;
    update(activeWalk);
    toggle.focus({preventScroll:true});
  });
  // A quick view only borrows the stick's space until a preset is chosen.
  viewport.addEventListener('click',event=>{
    if(!activeWalk||expanded||!event.target.closest('#camera-views [data-view]'))return;
    expanded=true;
    update(activeWalk);
  });
  function keyboardDrive(){
    let f=0,r=0;
    for(const key of new Set(held.values())){
      f+=directions[key][0];r+=directions[key][1];
    }
    const length=Math.max(1,Math.hypot(f,r));
    drive([f/length,r/length]);
  }
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',stop);
  document.addEventListener('focusin',event=>{
    if(held.size&&(!viewport.contains(event.target)||event.target.closest('input,textarea,select,[contenteditable]')))stop();
  });
  document.addEventListener('keydown',event=>{
    if(!activeWalk||center)return;
    const direction=walkKey(event);
    if(!direction)return;
    const active=viewport.contains(event.target)||event.target.matches('input[name="mode"]')||
      event.target===document.body&&viewport.matches(':hover');
    if(!active)return;
    const rect=viewport.getBoundingClientRect();
    if(rect.bottom<=0||rect.top>=window.innerHeight)return;
    event.preventDefault();
    if(event.repeat)return;
    held.set(event.key.toLowerCase(),direction);
    keyboardDrive();
  });
  document.addEventListener('keyup',event=>{
    if(held.delete(event.key.toLowerCase()))keyboardDrive();
  });
  return {update,stop};
}
