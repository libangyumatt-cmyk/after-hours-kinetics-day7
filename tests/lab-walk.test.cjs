const {test}=require('node:test');
const assert=require('node:assert/strict');
const {turnHead,stepInLab,rearWalkLimit,emergencyBay,floorY,standingY,enterStandingView,walkKey,canWalk,stickVector,bindContact,attachWalkControls}=require('../dist/lab-walk.js');

test('steps follow horizontal gaze, strafe orthogonally and reverse',()=>{
  const start={x:0,z:4},front={x:0,z:-1},rear={x:0,z:1};
  assert.ok(stepInLab(start,front,'forward').z<start.z);
  assert.ok(stepInLab(start,rear,'forward').z>start.z);
  assert.ok(stepInLab(start,front,'right').x>start.x);
  assert.ok(stepInLab(start,rear,'right').x<start.x);
  const gaze={x:.5,z:.25};
  const next=stepInLab(start,gaze,'left');
  const back=stepInLab(next,gaze,'right');
  assert.ok(Math.hypot(start.x-back.x,start.z-back.z)<1e-8);
});
test('extended diagonals stop inside the service and window walls',()=>{
  for(const sign of [-1,1]){
    const start={x:0,y:2.8,z:4},gaze={x:sign,z:sign};
    let eye=start;
    for(let i=0;i<60;i++)eye=stepInLab(eye,gaze,'forward');
    assert.equal(eye.z,sign>0?rearWalkLimit(eye.x):-1.8);
    assert.ok(Math.abs(eye.x-(sign>0?emergencyBay.bowlLeft:-4.206))<1e-8);
    assert.equal(eye.y,standingY);
  }
});

test('walking after any preset stays 1.82 above the floor regardless of pitch and travel',()=>{
  assert.equal(standingY-floorY,1.82);
  for(const y of [1.69,1.78,1.95,2.62,2.67,3.67]){
    let pos={x:.2,y,z:4};
    for(const pitch of [-.9999,0,.9999,1,-1]){
      const gaze={x:0,y:pitch,z:-Math.sqrt(1-pitch*pitch)};
      for(const input of ['forward','back','left','right',[.6,.8],[0,0]]){
        const next=stepInLab(pos,gaze,input,1/60);
        assert.equal(next.y,standingY);
        const level=stepInLab(pos,{x:0,y:0,z:gaze.z?-1:0},input,1/60);
        assert.ok(Math.hypot(next.x-level.x,next.z-level.z)<1e-9);
        pos=next;
      }
    }
  }
});
test('preset handoff is bounded and ends exactly on the plane, reduced motion skips easing',()=>{
  for(const y of [1.6,standingY,1.95,3.67]){
    assert.equal(enterStandingView(y,0,false),y);
    assert.equal(enterStandingView(y,0,true),standingY);
    let gap=Math.abs(y-standingY);
    for(let ms=0;ms<=260;ms+=10){
      const height=enterStandingView(y,ms,false);
      assert.ok(Math.abs(height-standingY)<=gap);
      gap=Math.abs(height-standingY);
    }
    assert.equal(gap,0);
    assert.equal(enterStandingView(y,5000,false),standingY);
  }
});
test('idle stick has one unfilled ring, with feedback only on contact',()=>{
  const {readFileSync}=require('node:fs');
  const css=readFileSync(require.resolve('../dist/free-bench.css'),'utf8');
  const html=readFileSync(require.resolve('../dist/index.html'),'utf8');
  const idle=css.match(/#walk-stick\{([^}]+)\}/)[1];
  assert.match(idle,/background:transparent/);
  assert.match(idle,/border:1px solid/);
  assert.doesNotMatch(idle,/gradient|shadow|filter/);
  assert.match(css,/#walk-stick\[data-active\]::after/);
  assert.match(html,/id="walk-stick"[^>]*aria-label="Move[^>]*tabindex="0"><\/div>/);
});

test('keyboard walking leaves text entry, radio arrows and shortcuts alone',()=>{
  const target={closest:()=>null,matches:()=>false};
  const radio={...target,matches:()=>true,type:'radio'};
  assert.equal(walkKey({key:'ArrowLeft',target}),'left');
  assert.equal(walkKey({key:'W',target:radio}),'forward');
  assert.equal(walkKey({key:'ArrowDown',target:radio}),undefined);
  assert.equal(walkKey({key:'ArrowUp',target:{...radio,type:'number'}}),undefined);
  assert.equal(walkKey({key:'d',target:{...target,closest:()=>true}}),undefined);
  assert.equal(walkKey({key:'s',target,ctrlKey:true}),undefined);
});

test('both modes can walk the bench and respect overlay locks',()=>{
  for(const free of [null,{}]){
    for(const view of ['room','service','prep','rack','vials','probe','waste'])
      assert.ok(canWalk({view,free}));
    for(const view of ['desk','scan','window','calendar'])assert.equal(canWalk({view,free}),false);
    for(const view of ['cabinet','sink','pan'])assert.equal(canWalk({view,free}),!!free);
    for(const overlay of [{bookOpen:true},{deskOpen:true},
      {course:{terminalOpen:true}},{replaying:true}]){
      assert.equal(canWalk({view:'room',free,...overlay}),false);
    }
  }
});
test('handling tools, operating a station or reading in place keeps both modes walkable',()=>{
  for(const free of [null,{}])for(const view of ['room','prep','rack','vials','probe','waste']){
    for(const selected of ['timer','stock:A','rack:mix','rack:control','vials:spike','probe','waste']){
      const state={free,view,selected,tool:{held:true,load:{volume:50}},job:{action:'transfer'}};
      assert.ok(canWalk(state));
      assert.ok(canWalk({...state,scan:{keys:['control']}}));
      for(const lock of [{bookOpen:true},{deskOpen:true},{replaying:true},{course:{terminalOpen:true}}])
        assert.equal(canWalk({...state,...lock}),false);
    }
  }
  assert.ok(canWalk({view:'sink',free:{},glass:{running:true},motion:{source:'beaker'}}));
});

test('a single room camera can advance to either bench and cross the service aisle',()=>{
  const start={x:.79,y:2.72,z:3.91};
  let pos=start;
  const move=(n,direction,z)=>{
    for(let i=0;i<n;i++)pos=stepInLab(pos,{x:0,z},direction,1/60);
  };
  move(100,'forward',-1);
  assert.equal(pos.z,1.76);
  move(180,'forward',1);
  assert.equal(pos.z,6.59);
  assert.ok(Math.abs(pos.x-.9)<.2);
  move(91,'right',1);
  assert.ok(Math.abs(pos.x+1.15)<.2);
  move(93,'right',1);
  assert.ok(Math.abs(pos.x+3.14)<.2);
});
test('analog travel is proportional, independent of frame rate and clamped on diagonals',()=>{
  const front={x:0,z:-1},start={x:0,z:4};
  assert.deepEqual(stickVector(2,2,32),[0,0]);
  const half=stickVector(0,-56.5,100),full=stickVector(0,-100,100);
  const short=stepInLab(start,front,half,.2);
  const long=stepInLab(start,front,full,.2);
  assert.ok(Math.abs((4-short.z)*2-(4-long.z))<1e-8);
  const diagonal=stepInLab(start,front,stickVector(300,-300,100),.2);
  assert.ok(diagonal.x>0&&diagonal.z<4);
  assert.ok(Math.abs(Math.hypot(diagonal.x,4-diagonal.z)-(4-long.z))<1e-8);
  let pos=start;
  for(let i=0;i<12;i++)pos=stepInLab(pos,front,full,1/60);
  assert.ok(Math.abs(pos.z-long.z)<1e-8);
});

test('independent stick and look contacts, stop on release, cancel, lost capture, overlay and blur',t=>{
  const node=()=>Object.assign(new EventTarget(),{
    setAttribute(){},toggleAttribute(name,on){this[name]=on;},setPointerCapture(id){this.pointer=id;},
    hasPointerCapture(id){return this.pointer===id;},releasePointerCapture(){this.pointer=null;}
  });
  const toggle=node(),nav=node(),stick=node(),views=node(),viewport=node(),scene=node();
  viewport.querySelector=id=>id==='#walk'?nav:toggle;
  nav.querySelector=id=>id==='#walk-stick'?stick:views;
  stick.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});
  stick.style={setProperty(){},removeProperty(){}};
  let now=0,next=0;
  const frames=new Map();
  const tick=()=>{now+=30;const f=[...frames.values()];frames.clear();f.forEach(fn=>fn());};
  const send=(el,type,pointerId,clientX=50,clientY=5)=>el.dispatchEvent(
    Object.assign(new Event(type),{button:0,pointerId,clientX,clientY,isPrimary:pointerId===1}));
  global.window=node();global.document=node();
  global.requestAnimationFrame=fn=>{frames.set(++next,fn);return next;};
  global.cancelAnimationFrame=id=>frames.delete(id);
  t.mock.method(performance,'now',()=>now);
  t.after(()=>{delete global.window;delete global.document;delete global.requestAnimationFrame;delete global.cancelAnimationFrame;});
  let steps=0,looks=0,heading;
  const controls=attachWalkControls(viewport,v=>{steps++;heading=v;});
  bindContact(scene,()=>{},()=>looks++,()=>{});
  controls.update(true);
  toggle.dispatchEvent(new Event('click'));
  assert.ok(nav.hidden);
  // Lab always restores the stick, even with the Guided camera strip open.
  controls.update(true,true);
  assert.ok(!nav.hidden&&toggle.hidden&&views.hidden);
  views.dispatchEvent(new Event('click'));
  toggle.dispatchEvent(new Event('click'));
  assert.ok(!nav.hidden&&toggle.hidden&&views.hidden);
  controls.update(false,true);
  assert.ok(nav.hidden&&toggle.hidden&&views.hidden);
  controls.update(true);
  assert.ok(!toggle.hidden&&nav.hidden);
  toggle.dispatchEvent(new Event('click'));
  assert.ok(!nav.hidden&&!views.hidden);
  toggle.focus=()=>{};
  views.dispatchEvent(new Event('click'));
  assert.ok(nav.hidden);
  viewport.closest=selector=>selector==='#camera-views [data-view]';
  viewport.dispatchEvent(new Event('click'));
  assert.ok(!nav.hidden);
  // The expanded hit area must not increase travel to full speed.
  for(const width of [114,128,144]){
    const left=38,top=659,x=left+width/2,y=top+width/2;
    stick.getBoundingClientRect=()=>({left,top,width,height:width});
    send(stick,'pointerdown',1,x,y);
    tick();assert.equal(steps,0);
    send(stick,'pointermove',1,x+20,y);
    tick();assert.deepEqual(heading,stickVector(20,0,96*.40));
    send(stick,'pointermove',1,x+39,y);
    tick();assert.equal(heading[1],1);
    send(stick,'pointerup',1);
    steps=0;
  }
  stick.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});
  for(const type of ['pointerup','pointercancel','lostpointercapture','overlay','blur']){
    const n=steps,m=looks;
    send(stick,'pointerdown',1);
    assert.equal(stick['data-active'],true);
    // A second contact can select a station mid-stride without cancelling either pointer.
    controls.update(canWalk({view:'room',selected:'timer',free:{}}),true);
    send(scene,'pointerdown',2);
    send(scene,'pointermove',1);
    send(stick,'pointermove',2,90,50);
    tick();
    assert.equal(steps,n+1);assert.equal(looks,m);assert.equal(heading[0],1);
    send(scene,'pointermove',2);
    send(stick,'pointermove',1,90,50);
    tick();assert.equal(looks,m+1);assert.equal(heading[1],1);
    send(scene,'pointerup',2);
    tick();assert.equal(steps,n+3);
    if(type!=='pointerup')now+=25;
    if(type==='overlay')controls.update(false);
    else if(type==='blur')window.dispatchEvent(new Event('blur'));
    else send(stick,type,1);
    tick();tick();
    assert.equal(stick['data-active'],false);
    assert.equal(steps,n+3);assert.equal(frames.size,0);
    controls.update(true);
  }
});

test('room look uses the same angular scale on both axes, including diagonals',()=>{
  for(const extra of [1,1.14]){
    const slope=-Math.atan2(.515,extra*Math.hypot(.64,3.7));
    for(const d of [-100,-24,24,100]){
      const yaw=turnHead(0,0,slope,d,0);
      const pitch=turnHead(0,0,slope,0,d);
      assert.ok(Math.abs(yaw.orbit+d/320)<1e-12);
      assert.ok(Math.abs(yaw.orbit-pitch.tilt)<1e-12);
      assert.equal(yaw.tilt,0);
      assert.equal(pitch.orbit,0);
      const diagonal=turnHead(0,0,slope,d,d);
      assert.deepEqual(diagonal,{orbit:yaw.orbit,tilt:pitch.tilt});
      const reversed=turnHead(diagonal.orbit,diagonal.tilt,slope,-d,-d);
      assert.ok(Math.hypot(reversed.orbit,reversed.tilt)<1e-12);
    }
  }
});

test('head limits are absolute, release at rest and reverse immediately from a stop',()=>{
  for(const slope of [-.53,-.12,0]){
    for(const sign of [-1,1]){
      const edge=turnHead(3,0,slope,-100,sign*1000);
      const elevation=(slope+edge.tilt)*180/Math.PI;
      assert.ok(Math.abs(elevation-(sign>0?-65:55))<1e-10);
      assert.ok(edge.orbit<0&&edge.orbit>=-Math.PI);
      const still=turnHead(edge.orbit,edge.tilt,slope,0,0);
      assert.deepEqual(still,edge);
      const back=turnHead(edge.orbit,edge.tilt,slope,0,-sign*10);
      assert.ok(Math.abs(back.tilt-edge.tilt-sign*10/320)<1e-12);
    }
  }
});

test('both Room starts can round the east end, face the hood and walk back without a camera reset',()=>{
  for(const extra of [1,1.14]){
    let eye={x:.15+.64*extra,z:.21+3.7*extra};
    const gaze={x:0,z:-1};
    function walk(direction,until){
      for(let i=0;i<600&&!until(eye);i++){
        eye=stepInLab(eye,gaze,direction,1/60);
        assert.equal(eye.y,standingY);
        assert.ok(eye.x>=3.97||eye.z>=1.76||eye.x>=1.47&&eye.z<=-.67);
      }
      assert.ok(until(eye));
    }
    walk('right',p=>p.x>4);
    walk('forward',p=>p.z<=-.95);
    walk('left',p=>p.x<2.96);
    assert.ok(Math.abs(eye.x-2.95)<.03);
    walk('right',p=>p.x>4);
    walk('back',p=>p.z>3.8);
    walk('left',p=>p.x<.8);
  }
});

test('neither face of the probe bench, its ends, the sash nor the wall can be crossed',()=>{
  const move=(x,z,dir)=>stepInLab({x,z},{x:0,z:-1},dir,4);
  assert.equal(move(2.95,3,'forward').z,1.76);
  assert.ok(move(2.95,-.9,'back').z<-.65);
  assert.ok(move(2.95,-.9,'left').x>1.45);
  assert.ok(move(4.2,0,'left').x>3.95);
  assert.ok(Math.abs(move(2.95,-.9,'forward').z+1.05)<1e-8);
  assert.equal(move(4.2,0,'right').x,4.48);
  // Sliding into either inside corner should allow the next turn.
  const front=move(4.04,1.95,[.8,-.6]);
  assert.equal(front.z,1.76);
  const rear=move(4.04,-.87,[-.8,-.6]);
  assert.ok(rear.z<-.65&&rear.x>1.45);
  assert.ok(move(rear.x,rear.z,'right').x>4);
});

test('both Room starts reach the glass and return around either end of the workbench',()=>{
  for(const extra of [1,1.14]){
    const start={x:.15+.64*extra,z:.21+3.7*extra};
    const aim=extra===1?.15:require('../dist/room-layout.js').portraitRoom(390/844).aimX;
    const gaze={x:aim-start.x,z:.21-start.z};
    let eye=start;
    function walk(direction,frames){
      for(let i=0;i<frames;i++){
        const {x,z}=eye;
        eye=stepInLab(eye,gaze,direction,1/60);
        assert.equal(eye.y,standingY);
        assert.ok(Math.hypot(eye.x-x,eye.z-z)<.038,'continuous walking');
        assert.ok(eye.x>=-5.281&&eye.x<=4.48&&eye.z>=-1.8&&eye.z<=rearWalkLimit(eye.x)+1e-8);
        assert.ok(eye.x>=-4.571||eye.z<=3.28||eye.z>=5.96,'west glassware');
        assert.ok(eye.x<=1.62||eye.z>=-1.05,'hood');
        assert.ok(Math.abs(eye.x)>=3.97||eye.z>=1.76||
          eye.z<=-1.33||eye.x>=1.47&&eye.z<=-.67,'worktop');
      }
    }
    // The joystick can slide along the front, round the left corner and
    // step sideways to the middle of the left pane without a camera turn.
    walk([.8,-.6],540);
    walk('right',52);
    assert.ok(Math.abs(eye.x+3.125)<.1&&eye.z===-1.8);
    walk('left',60);
    walk('back',240);
    walk('right',extra===1?120:133);
    assert.ok(Math.abs(eye.x-1)<.3&&eye.z>3);

    eye=start;
    walk('right',150);
    walk('forward',210);
    walk('left',150);
    walk('forward',80);
    walk('left',135);
    assert.ok(Math.abs(eye.x+1.5)<.15&&eye.z<-1.3);
    walk('right',210);
    walk('back',60);
    walk('right',180);
    walk('back',200);
    assert.ok(eye.x>4&&eye.z>3);
  }
});

test('window aisle has solid stops at the sill, rear slab, shelf and west counter',()=>{
  const move=(x,z,dir)=>stepInLab({x,z},{x:0,z:-1},dir,6);
  assert.equal(move(-3,-1.45,'forward').z,-1.8);
  assert.equal(move(-3,-1.75,'back').z,-1.33);
  assert.equal(move(.2,-1.5,'forward').z,-1.8);
  assert.equal(move(-4.1,0,'right').x,-3.98);
  assert.equal(move(-4.1,0,'back').z,6.59);
  assert.ok(Math.abs(move(-3,3,'left').x+4.206)<1e-8);
  assert.equal(move(-3,3,'forward').z,1.76);
  assert.ok(Math.abs(move(-3,-1.5,'right').x-1.62)<1e-8);
  assert.ok(move(-4.2,-.56,'left').x>=-4.357);
  const {dryingTop}=require('../dist/room-layout.js');
  const corner=move(-4.2,6.59,'left');
  assert.ok(Math.abs(corner.x-dryingTop.elbowX-.23)<1e-8);
  assert.ok(corner.z<=dryingTop.frontZ-.17);
  assert.ok(move(corner.x,corner.z,'forward').z>=5.96);
  assert.ok(move(corner.x,corner.z,'right').x>2);
});

test('the west aisle clears the stool and the open leaves without shrinking the island',()=>{
  const {caseZ,deskX,stoolX}=require('../dist/room-layout.js');
  const {bench}=require('../dist/lab-walk.js');
  assert.equal(bench.right,3.725);
  assert.ok(-bench.right-(stoolX+.27)>.85);
  assert.ok(-bench.right-(deskX+1.55)>.45);
  for(const sign of [-1,1]){
    let eye={x:-4.10,z:sign>0?-1.6:5.97};
    for(let i=0;i<420;i++){
      eye=stepInLab(eye,{x:0,z:sign},'forward',1/60);
      assert.equal(eye.x,-4.10);
      if(Math.abs(eye.z-caseZ)<.03)assert.ok(eye.x-deskX>1.55);
    }
    assert.ok(sign>0?eye.z===rearWalkLimit(eye.x):eye.z===-1.8);
  }
});

test('normal and expanded portrait entry frame the courtyard and illuminated hood together',()=>{
  const T=require('../dist/vendor/three.module.min.js');
  const {portraitRoom,hoodX,hoodZ}=require('../dist/room-layout.js');
  const {courtyardWindow:win}=require('../dist/exterior.js');
  for(const aspect of [350/517,390/844]){
    const {aimX,fov}=portraitRoom(aspect);
    const cam=new T.PerspectiveCamera(fov,aspect,.01,100);
    cam.position.set(.15+.64*1.14,standingY,.21+3.7*1.14);
    cam.lookAt(aimX,1.15,.21);cam.updateMatrixWorld();
    const pane=new T.Vector3(win.x+.55,2.45,win.z).project(cam);
    const baffle=new T.Vector3(hoodX,2.2,hoodZ-.464).project(cam);
    assert.ok(pane.x>-.95&&pane.x<-.5&&Math.abs(pane.y)<.7);
    assert.ok(baffle.x>.5&&baffle.x<.95&&Math.abs(baffle.y)<.7);
  }
});
test('emergency hall is walkable both ways only through the existing east door',()=>{
  const {stepToEmergencyHall:walk}=require('../dist/lab-walk.js');
  const east={x:1,z:0},west={x:-1,z:0},north={x:0,z:-1};
  const enter=walk({x:3.45,z:4.30},east,'forward',2);
  assert.ok(enter.x>6.7&&enter.x<8.12);
  assert.equal(enter.z,4.30);
  const stop=walk(enter,north,'forward',2);
  assert.ok(stop.z>=2.71);
  assert.ok(walk(stop,west,'forward',2).x>=5.30-1e-9);
  assert.ok(walk(enter,west,'forward',2).x<=4.2);
  const blocked=walk({x:3.45,z:5.10},east,'forward',2);
  assert.ok(blocked.x<=4.48+1e-9);
});

test('automatic lab door opens approaching from either side and stays open in the doorway',()=>{
  const {stepEmergencyDoor,emergencyHall:h}=require('../dist/emergency-layout.js');
  const tick=(a,x,z,enabled=true,reduced=false)=>stepEmergencyDoor(a,{x,z},16,enabled,reduced);
  assert.equal(tick(0,3.45,4.30).angle,0);
  assert.equal(tick(0,4.3,5.7).angle,0);
  let angle=0;
  for(let i=0;i<30;i++)angle=tick(angle,4.3,4.30).angle;
  assert.ok(angle>h.clearAngle);
  for(const x of [4.5,4.9,5,5.31,6.21])assert.ok(tick(angle,x,4.30).angle>=angle);
  let exit=angle;
  for(let i=0;i<90;i++)exit=tick(exit,7.5,4.30).angle;
  assert.equal(exit,0);
  assert.ok(tick(exit,6.0,4.30).angle>0);
  assert.equal(tick(angle,5,4.30,false).angle,0);
  assert.equal(tick(exit,6.0,4.30,true,true).angle,h.openAngle);
});
test('closed door blocks both approaches but extended floor reaches the fixtures',()=>{
  const {stepToEmergencyHall:walk}=require('../dist/lab-walk.js');
  const e={x:1,z:0},w={x:-1,z:0};
  assert.ok(walk({x:4,z:4.3},e,'forward',3,false).x<=4.48);
  assert.ok(walk({x:7,z:4.3},w,'forward',3,false).x>=5.3);
  const fixtures=walk({x:4,z:4.3},e,'forward',6,true);
  assert.equal(fixtures.x,10.51);
  assert.ok(walk(fixtures,w,'forward',6,true).x<4.3);
});


test('the emergency approach extends behind the old boundary without admitting passage through the sink or basin',()=>{
  const {stepToEmergencyHall}=require('../dist/lab-walk.js');
  const south={x:0,z:1},east={x:1,z:0},west={x:-1,z:0},north={x:0,z:-1};
  for(const walk of [stepInLab,stepToEmergencyHall]){
    const step=(start,gaze,n)=>{let p={...start,y:standingY};while(n--)p=walk(p,gaze,[1,0],.04,false);return p;};
    const shower=step({x:2.57,z:6.36},south,78);
    assert.equal(shower.z,emergencyBay.back);
    assert.ok(shower.z>7.62,'can stand under the shower');
    assert.equal(step(shower,west,42).x,emergencyBay.left,'cannot sidestep through the sink');
    assert.equal(step({x:1.7,z:6.18},south,78).z,6.59,'sink remains solid from its front');
    const wash=step({x:4.33,z:6.28},south,76);
    assert.equal(wash.z,emergencyBay.bowlBack,'walk right up to the eyewash bowl without clipping');
    assert.equal(step(shower,east,90).x,emergencyBay.bowlLeft);
    assert.ok(step(wash,north,28).z<6.59,'can walk back out of the bay without a reset');
  }
});
