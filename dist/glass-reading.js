// A temporary pose on the room camera. The walk controller continues to
// own its ordinary eye and gaze, even when the viewport changes size.
import * as T from './vendor/three.module.min.js';

const smooth=T.MathUtils.smoothstep;
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function readingPose(spec,level,aspect,slot){
  // Keep the line in frame below the shoulder too. A near-full neck or
  // a cylinder gets a much closer look at the centre of the meniscus.
  if(slot==='burette')return {y:level,distance:.39,fov:Math.max(30,Math.min(49,21/aspect))};
  const y=level||spec.mark||spec.height*.53;
  const neck=spec.profile?smooth(y/spec.height,.36,.62):0;
  const radius=spec.r*(1-.76*neck);
  const span=Math.max(.132,3.6*radius/Math.min(1.15,aspect),spec.mark?2.78*Math.abs(y-spec.mark):0);
  // The front lip of the recessed sink is .36 from the nozzle. Enter
  // diagonally so the eye stays inside the opening at low water levels.
  const distance=slot==='sink'?.50:slot==='pan'?.52:spec.profile?Math.max(.43,spec.r*2.75):.36;
  return {y,distance,fov:Math.min(86,T.MathUtils.radToDeg(2*Math.atan(span/(2*distance))))};
}

export function glassObserver(camera,clear){
  const normal=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ');
  const offset=new T.Vector3(),eye=new T.Vector3(),centre=new T.Vector3();
  const near=camera.near;
  let id='',progress=0,yaw=0,lens=0,piece,level=0,empty=true,basin=false;
  function restore(){
    if(!id)return;
    camera.quaternion.copy(normal);
    camera.near=near;
    camera.updateProjectionMatrix();
    piece.group.rotation.y=0;
  }
  function apply(target,slot,p,spec,gap,reduced){
    if(!target&&!id)return false;
    normal.copy(camera.quaternion);
    angles.setFromQuaternion(normal,'YXZ');
    const entering=target&&id!==target;
    if(entering){
      id=target;piece=p;progress=0;basin=slot==='sink';
      const point=p.group.getWorldPosition(new T.Vector3());
      const bearing=Math.atan2(camera.position.x-point.x,camera.position.z-point.z);
      // Choose the nearest clear side once. Never spin when the level rises.
      yaw=slot==='sink'?Math.PI-1.02:slot==='pan'?Math.PI:bearing;
      if(slot==='burette')yaw=p.front();
      if(slot==='table'){
        point.y+=p.level||spec.mark||spec.height*.53;
        const distance=readingPose(spec,p.level,camera.aspect,slot).distance;
        for(const delta of [0,.57,-.57,1.12,-1.12,1.7,-1.7,2.25,-2.25,Math.PI]){
          const angle=bearing+delta;
          if(clear(point,angle,distance,id)){yaw=angle;break;}
        }
      }
    }
    const step=reduced?1:Math.min(110,Math.max(8,gap))/(target?660:455);
    progress=T.MathUtils.clamp(progress+(target?step:-step),0,1);
    if(!progress){id='';piece=null;return false;}
    let adjusting=false;
    if(target){
      const pose=readingPose(spec,p.level,camera.aspect,slot);
      const scale=p.group.scale.x;
      // Avoid jumping from an empty vessel's mark to its base on the
      // first drop, then track the live liquid exactly as it rises.
      if(entering||reduced)level=pose.y;
      else if(empty&&p.level){
        level=T.MathUtils.lerp(level,pose.y,Math.min(1,step*7));
        if(Math.abs(level-pose.y)<.001)level=pose.y;
      }else level=pose.y;
      empty=!p.level||level!==pose.y;
      eye.copy(p.group.localToWorld(centre.set(0,level,0)));
      eye.addScaledVector(offset.set(Math.sin(yaw),0,Math.cos(yaw)),pose.distance*scale);
      if(entering||reduced)lens=pose.fov;
      else lens=T.MathUtils.lerp(lens,pose.fov,Math.min(1,step*6));
      if(Math.abs(lens-pose.fov)<.02)lens=pose.fov;
      adjusting=empty&&!!p.level||lens!==pose.fov;
    }
    const t=smooth(progress,0,1);
    // Follow the subject throughout the approach, levelling out as
    // the eye reaches the meniscus. Clear the lip before dipping inside.
    if(basin&&eye.y<1.10){
      const y=T.MathUtils.lerp(camera.position.y,1.10,smooth(progress,0,.78));
      camera.position.lerp(eye,smooth(progress,0,.78));
      camera.position.y=T.MathUtils.lerp(y,eye.y,smooth(progress,.78,1));
    }else camera.position.lerp(eye,t);
    offset.subVectors(camera.position,centre);
    const track=smooth(progress,0,.65);
    angles.y+=shortest(Math.atan2(offset.x,offset.z)-angles.y)*track;
    angles.x=T.MathUtils.lerp(angles.x,-Math.atan2(offset.y,Math.hypot(offset.x,offset.z)),track);
    camera.quaternion.setFromEuler(angles);
    camera.fov=T.MathUtils.lerp(camera.fov,lens,t);
    camera.near=T.MathUtils.lerp(near,.014,t);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // The service group faces the back wall. Turn the actual cylinder
    // scale toward the observer on other worktops, without moving its base.
    piece.group.rotation.y=shortest(yaw-(piece.front?.()??Math.PI))*t;
    return progress<1||adjusting;
  }
  return {restore,apply};
}
