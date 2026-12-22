import * as T from './vendor/three.module.min.js';

const {lerp,smoothstep}=T.MathUtils;
const V=(...xyz)=>new T.Vector3(...xyz);
const home=V(1.70,1.18,.37);

// All tool paths are in jar coordinates, with y=0 at the open lip.
// Keep the bowl centered while crossing the rim, then sweep sideways.
export function spoonPath(depth,grams,loaded){
  const inside=smoothstep(depth,.43,1);
  const align=smoothstep(depth,0,.5);
  const x=lerp(.081,.012,loaded);
  return {
    x:lerp(x,.032,smoothstep(depth,0,.395))-.067*inside*grams/2,
    y:lerp(.086+.044*loaded,.018,align)-inside*(.072+.01*grams),
    angle:lerp(lerp(.68,.34,loaded),1.08,align)
  };
}

export function saltJar(h,kit,crystals,porcelain,options={}){
  const {put,box,ring,label,silver,std}=h;
  const jar=new T.Group();kit.add(jar);jar.position.copy(home);
  // Turned exterior and return on the inside, open at the top.
  const profile=[[0,-.158],[.107,-.158],[.122,-.145],[.122,-.008],
    [.118,0],[.108,0],[.108,-.141],[0,-.141]].map(([x,y])=>new T.Vector2(x,y));
  const jarBody=put(new T.LatheGeometry(profile,40),porcelain,0,0,0,jar,false);
  ring(.115,.006,silver,0,0,0,jar);
  ring(.122,.002,silver,0,-.018,0,jar);
  // A banked surface cut to the inside wall. Even the high side is
  // recessed by at least 35 mm. No solid cap closes the mouth.
  const surface=new T.CircleGeometry(.108,40,Math.PI/40);
  surface.rotateX(-Math.PI/2);
  const points=surface.attributes.position;
  for(let i=0;i<points.count;i++)points.setY(i,.20*points.getX(i)+.13*points.getZ(i));
  surface.computeVertexNormals();
  const powder=put(surface,options.surface??std(0xf1e6da,0,.96),0,-.066,0,jar,false);
  const tag=label(.155,.064,options.name??'SALT','DEMO','#edddee','#504453',0,-.083,.123,jar);
  const rain=new T.Group();jar.add(rain);rain.visible=false;
  for(let i=0;i<10;i++)box(.008,.009,.008,crystals,0,0,0,rain,false);
  return {jar,jarBody,powder,rain,tag};
}

// Derive the near pose from the camera without moving it. The jar and
// spoon are the same meshes on the counter and in hand.
export function scoopRig({jar,powder,rain,scoop,scoopHome,dose},service,camera,canvas,restPosition=home){
  const face=new T.Quaternion(),rest=new T.Quaternion(),rotation=new T.Quaternion();
  const ray=new T.Raycaster();
  let raised=0,last=0,insertion=0;
  let travel=null,offset=0;
  const drops=[];
  function stroke(dy){
    travel=dy;
    if(dy!==null)offset=dy;
  }
  function release(grams=.0001){
    drops.push({at:performance.now(),offset,grams});
    if(drops.length>3)drops.shift();
  }
  function pick(e,loaded=false){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera);
    if(ray.intersectObjects(loaded?[scoop]:[jar,scoop],true)
        .some(hit=>hit.object.visible&&hit.object.parent.visible))return true;
    // Preserve a finger-width target around the projected shaft, even
    // when it points away from the viewer on a narrow screen.
    if(!loaded)return false;
    const screen=x=>{
      const v=scoop.localToWorld(V(x,0,0)).project(camera);
      return V(r.left+(1+v.x)*r.width/2,r.top+(1-v.y)*r.height/2,0);
    };
    const point=V(e.clientX,e.clientY,0);
    const axis=new T.Line3(screen(-.109),screen(.18));
    return axis.closestPointToPoint(point,true,V()).distanceTo(point)<(e.pointerType==='mouse'?15:24);
  }
  function draw(state,now,snap,preview,action,progress,reach,flow,pan,source=restPosition,fine=false){
    const held=state.scoop==='hand';
    const dt=Math.min(.1,(now-last)/1000);last=now;
    if(!held){travel=null;offset=0;}
    if(snap||!held)drops.length=0;
    while(drops.length&&now-drops[0].at>=280)drops.shift();
    if(travel===null)offset=snap?0:Math.max(0,offset-260*dt);
    if(!held&&!raised&&!snap)return false;
    raised=snap?Number(held):T.MathUtils.clamp(raised+(held?1:-1)*dt*3,0,1);
    const lift=smoothstep(raised,0,1);
    const taking=action?.destination==='salt';
    const placing=action?.destination==='pan';
    // A short stroke must still travel through the lip before emerging.
    // Continue a long drag from its live preview without replaying entry.
    const entering=preview>0||taking&&action.dipped&&progress<.36;
    insertion=snap?Number(entering):T.MathUtils.clamp(insertion+(entering?1:-1)*dt/.135,0,1);
    const depth=taking&&!action.dipped?reach:taking&&progress>=.36?
      1-smoothstep(progress,.36,1):smoothstep(insertion,0,1);
    const amount=preview>0?preview:action?.amount||0;
    const loaded=taking?flow:placing?1-flow:Number(!!state.dose||travel!==null||offset>0||drops.length>0);
    // Leave room for the extended handle on a phone and clear the stand
    // on a wide screen. Tip the opening toward the viewer at oblique angles.
    const w=canvas.clientWidth,h=Math.max(1,canvas.clientHeight);
    const distance=.30,pixels=Math.min(w*1.02,h*1.19,700);
    const narrow=1-smoothstep(w/h,1.32,2);
    // Bring the opening toward the middle while leaving room for
    // the walk control below it and a clear route to the pan above.
    // As the scoop crosses the pan, move the other hand clear of the LCD.
    const aside=placing?narrow*reach:0;
    const lipX=Math.min((.67-.08*narrow+.21*aside)*w,w*.5+.41*h);
    const half=distance*Math.tan(camera.fov*Math.PI/360);
    const size=pixels*2*half/h;
    const origin=service.worldToLocal(camera.localToWorld(V(
      (2*lipX-w)*half/h,-(.34+.18*aside)*half,-distance)));
    service.getWorldQuaternion(face).invert().multiply(camera.quaternion);
    const pitch=.45+.20*smoothstep((lipX-w*.5)/h,.18,.45);
    face.multiply(rotation.setFromEuler(new T.Euler(pitch,0,-.53+.36*loaded)));
    jar.position.copy(source).lerp(origin,lift);
    jar.position.y+=.14*Math.sin(lift*Math.PI);
    jar.quaternion.copy(rest).slerp(face,lift);
    jar.scale.setScalar(lerp(1,size,lift));
    // Only removed powder lowers the surface. The preview doesn't debit
    // the jar until release, and a returning pinch counts as it lands.
    let returning=0;
    for(const drop of drops)returning+=drop.grams*(1-smoothstep(now-drop.at,115,280));
    const collected=taking&&action.dipped?Math.max(smoothstep(depth,.77,1),smoothstep(progress,.28,.36)):flow;
    const net=state.drawn-(taking?amount*(1-collected):0)+returning;
    powder.position.y=-.066-.009*(1-Math.exp(-net/12));
    const capacity=state.micro?.007:.015;
    const path=spoonPath(depth,2*Math.min(1,amount/capacity),loaded);
    // Translate CSS pixels to jar units. Limit the dip before the rim.
    const dip=dy=>Math.min(.072,dy/(pixels*.90));
    // Offset the sideways drift from the jar tilt and perspective.
    const across=.17+Math.tan(pitch)*(2*lipX-w)*half/h;
    const shift=dy=>Math.min(.036,dip(dy)*across);
    const bowl=V(path.x+shift(offset),path.y-dip(offset),.009);
    // Keep the handle clear of the scoop rest on phones. Return to the
    // original insertion angle as the tip passes through the opening.
    const turn=narrow*(1-depth);
    const angle=path.angle-.32*dip(offset)-.14*turn*loaded;
    rotation.setFromEuler(new T.Euler(0,(.82-.17*loaded)*turn,angle,'YXZ'));
    const grip=bowl.clone().add(V(.109,0,0).applyQuaternion(rotation));
    grip.multiplyScalar(size).applyQuaternion(face).add(origin);
    scoop.position.copy(scoopHome).lerp(grip,lift);
    scoop.position.y+=.14*Math.sin(lift*Math.PI);
    rotation.premultiply(face);
    scoop.quaternion.copy(rest).slerp(rotation,lift);
    scoop.scale.copy(jar.scale);
    if(placing){
      // Hold the left rim over the pan while the handle rises. The
      // emitter is the very same point on the bowl, including its scale.
      const tip=fine?smoothstep(progress,.225,.42)*(1-smoothstep(progress,.66,.79)):0;
      // Roll the bowl toward its front edge instead of lifting the
      // handle into the fixed roof of the balance.
      if(fine)rotation.setFromEuler(new T.Euler(.83*tip,-.52,.17+.36*tip,'YZX'));
      else rotation.setFromAxisAngle(V(0,0,1),.63);
      const rim=fine?V(-.146,.01,.02):V(-.109,0,0);
      const drop=pan.clone().add(V(0,.089,0)).sub(rim.applyQuaternion(rotation));
      scoop.position.lerp(drop,reach);
      scoop.quaternion.slerp(rotation,reach);
      scoop.scale.setScalar(lerp(size,1,reach));
    }
    const grams=preview>0?preview*smoothstep(depth,.77,1):
      taking?amount*collected:placing?amount*(1-flow):state.dose;
    dose.visible=grams>0;
    const mound=Math.cbrt(Math.min(1,grams/capacity));
    dose.scale.setScalar(mound);dose.position.y=.011+.016*mound;
    rain.visible=drops.length>0;
    if(rain.visible)rain.children.forEach((particle,i)=>{
      const drop=drops[i%drops.length];
      const t=(now-drop.at-i*8)/205;
      particle.visible=t>=0&&t<1;
      // Shed from the visible leading edge, clear of the bowl silhouette.
      const x=shift(drop.offset)-.03+.012*Math.sin(i*2.4)-.036*t;
      const z=.021+.012*Math.cos(i*2.4)-.026*t*t;
      particle.position.set(x,lerp(.119-dip(drop.offset),powder.position.y+.20*x+.13*z,t*t),z);
    });
    return rain.visible||travel===null&&offset>0||raised>0&&raised<1||insertion>0&&insertion<1;
  }
  return {draw,pick,stroke,release,get lifted(){return raised>0;}};
}
