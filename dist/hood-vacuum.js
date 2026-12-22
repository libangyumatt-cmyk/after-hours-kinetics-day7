import * as T from './vendor/three.module.min.js';
import {hoodX,hoodZ,hoodCase} from './room-layout.js?v=189';

// Both benches use the room's actual back baffle, exhaust bay and worktop.
export const hoodBench={x:hoodX,y:1+hoodCase.deck,z:hoodZ+.32,scale:.60};
export function hoseReach(v){
  const p=v?.point;
  return v?.slot==='table'&&!!p&&Math.abs(p.y-hoodBench.y)<1e-5&&
    Math.abs(p.x-hoodX)<hoodCase.clear/2&&p.z>hoodZ+hoodCase.rail&&p.z<hoodZ+hoodCase.front;
}
export function vacuumOutlet(h,hood,hitbox){
  const {V,box,tube,put,steel,darkSteel,lilac,std,flat,label}=h;
  const plate=new T.Group();
  hood.add(plate);
  plate.position.set(-.32,.595,-.451);
  box(.385,.142,.022,darkSteel,-.106,0,0,plate,false);
  label(.24,.092,'VACUUM','VENT 03','#f7f3fa','#30313c',-.16,0,.013,plate);
  const light=flat(0xb5a7ba);
  for(const [r,d,z,mat] of [[.061,.032,.024,steel],[.048,.035,.049,lilac],[.026,.062,.087,darkSteel],[.028,.018,.105,light]]){
    tube(r,d,mat,0,0,z,plate,false).rotation.x=Math.PI/2;
  }
  const port=hitbox('glass:hose',.4,.16,.13,-.10,0,.066,plate);
  const start=V(0,0,.116),park=V(.13,.026,.08);
  box(.054,.055,.09,steel,.13,.026,.033,plate,false);
  const mesh=put(new T.BufferGeometry(),std(0x84708e,.08,.45),0,0,0,plate,false);
  // A hose hanging over the bench should not mask the instruments below.
  mesh.raycast=()=>{};
  const end=V(),last=V(9,9,9);
  const loop=[start,V(.009,-.05,.147),V(.035,-.103,.146),V(.091,-.107,.117),V(.13,-.063,.097),park];
  return (visible,barb,release=0,on=false)=>{
    plate.visible=visible;
    port.position.y=visible?0:-40;
    if(!visible)return;
    light.color.setHex(on?0x99efce:0xb5a7ba);
    if(barb&&release<1){
      plate.worldToLocal(barb.getWorldPosition(end));
      end.lerp(park,release);end.y+=.16*Math.sin(Math.PI*release);
    }else end.copy(park);
    if(end.distanceToSquared(last)<1e-9)return;
    last.copy(end);
    // Route above the rail. Descend behind the neck, turn onto the
    // side arm, or loop the free end back onto the hook next to the port.
    const path=!barb||release>=1?loop:
      [start,V(0,.078,.2),V(end.x*.55,.134,end.z*.55+.1),
        V(end.x-.033,.098,end.z-.062),V(end.x-.025,end.y+.062,end.z-.042),end];
    if(path!==loop&&release>0){
      // Gather the slack as the free end returns to the hook.
      for(let i=1;i<5;i++)path[i].lerp(loop[i],T.MathUtils.smoothstep(release,.64,1));
    }
    mesh.geometry.dispose();
    mesh.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(path),36,.013,10,false);
  };
}
