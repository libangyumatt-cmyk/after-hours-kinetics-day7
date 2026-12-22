import {dryer,dryingBench} from './room-layout.js?v=155';
import * as T from './vendor/three.module.min.js';

// Model in bench-local coordinates. Seats and hit volumes use the same
// transform as the cast base and face the aisle toward negative Z.
export function createDryingStation(h,iron){
  const {world,V,box,tube,ring,plane,tex,flat,steel,silver,darkSteel,charcoal,bone,lilac}=h;
  const group=new T.Group();
  group.name='Drying oven and desiccator';
  group.position.set(dryer.x,dryingBench.top,dryer.z);
  group.rotation.y=Math.PI;
  group.scale.setScalar(dryer.scale);
  group.visible=false;
  world.add(group);group.updateWorldMatrix(true,false);
  const bays={
    oven:{x:.225,title:'Drying oven',goal:'≥'+iron.dryMinutes+' min'},
    cooler:{x:-.225,title:'Desiccator',goal:'~'+iron.coolMinutes+' min'}
  };
  const seat=slot=>bays[slot]?group.localToWorld(V(bays[slot].x,.1325,.096)):null;
  const glaze=flat(0xc7c3ed,{transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide});
  const shell=(w,h,d,m,x,y,z)=>box(w,h,d,m,x,y,z,group,false);
  const disc=(r,h,m,y,r2=r)=>tube(r,h,m,bays.cooler.x,y,.096,group,false,32,r2);
  shell(dryer.width,.095,dryer.depth,charcoal,0,.0475,0);
  shell(dryer.width,.009,dryer.depth,steel,0,.0995,0);

  // Recessed oven, with the clear window lowered around an occupied bay.
  const oven=bays.oven.x;
  shell(.424,.304,.048,darkSteel,oven,.2565,-.102);
  for(const x of [oven-.194,oven+.194])shell(.036,.298,.364,bone,x,.2535,.095);
  shell(.424,.027,.403,bone,oven,.3985,.075);
  shell(.358,.028,.356,steel,oven,.1185,.095);
  for(let i=-2;i<=2;i++)shell(.034,.006,.002,charcoal,oven+i*.055,.3985,.278);
  const door=shell(.351,.251,.006,glaze,oven,.2585,.272);
  const handle=shell(.013,.106,.018,silver,oven+.15,.2585,.281);
  ring(.093,.004,lilac,oven,.1335,.096,group);

  // Transparent bell jar with a raised lip, tapered lid and pull knob.
  disc(.161,.028,darkSteel,.1185);
  disc(.142,.225,glaze,.2455);
  ring(.143,.006,silver,bays.cooler.x,.3595,.096,group);
  disc(.068,.042,glaze,.3825,.151);
  disc(.031,.029,steel,.4155,.021);
  disc(.038,.009,lilac,.4335);
  ring(.108,.005,bone,bays.cooler.x,.1335,.096,group);

  for(const bay of Object.values(bays)){
    const map=tex(420,84,()=>{});
    plane(.429,.086,flat(0xffffff,{map}),bay.x,.0475,.278,group);
    bay.display=reading=>{
      const value=reading?iron.time(reading.seconds):bay.goal;
      if(value===bay.last)return;
      bay.last=value;
      const g=map.image.getContext('2d');
      g.fillStyle='#24232e';g.fillRect(0,0,420,84);
      g.fillStyle='#f0ecf5';g.font='600 38px sans-serif';g.textAlign='left';
      g.fillText(reading?.state||bay.title,10,53,225);
      g.fillStyle=reading&&!reading.done?'#f4ce9e':'#a9e4d2';
      g.textAlign='right';g.font='bold 51px monospace';
      g.fillText(value,410,56,160);
      if(reading)g.fillRect(10,69,400*reading.seconds/reading.target,8);
      map.needsUpdate=true;
    };
    bay.bounds=new T.Box3(V(bay.x-.214,-.001,-.129),V(bay.x+.214,.44,.291)).applyMatrix4(group.matrixWorld);
  }
  // Check the jar itself, not the centre of the combined drying station.
  // A glance from across the room or at the extreme edge isn't a close view.
  const jar=bays.cooler.bounds.getCenter(V()),screen=V();
  function focused(camera){
    if(!group.visible||camera.position.distanceToSquared(jar)>2.2**2)return false;
    screen.copy(jar).project(camera);
    return screen.z>=-1&&screen.z<=1&&Math.abs(screen.x)<.62&&Math.abs(screen.y)<.72;
  }
  function draw(glass){
    group.visible=!!glass;
    if(!glass)return;
    const v=glass.vessels.dryVial;
    door.visible=handle.visible=v?.slot==='oven';
    for(const [slot,bay] of Object.entries(bays))
      bay.display(v?.slot===slot?iron.exposure(v):null);
  }
  function target(ray,hit){
    if(!group.visible||ray.direction.z<=0)return null;
    let nearest=hit?.distance??Infinity,result=null;
    for(const [slot,bay] of Object.entries(bays)){
      const p=ray.intersectBox(bay.bounds,V());
      if(!p)continue;
      const d=p.distanceTo(ray.origin);
      if(d<nearest){nearest=d;result=slot;}
    }
    return result;
  }
  return {draw,target,seat,focused};
}
