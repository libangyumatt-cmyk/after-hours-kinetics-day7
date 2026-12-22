import * as T from './vendor/three.module.min.js';

const {smoothstep,clamp}=T.MathUtils;

// Sample the validated VIS transition, even when GuidedPace moves the
// playhead backwards. The animation owns no experiment or timers.
export function rinseAt(t,blank,portions){
  const first=.24,cycle=(1-first)/portions.length;
  const index=clamp(Math.floor((t-first)/cycle),0,portions.length-1);
  const u=clamp((t-first-index*cycle)/cycle,0,1);
  const span=(a,b)=>smoothstep(u,a,b);
  const draw=span(.205,.324),give=span(.505,.598),drain=span(.812,.925);
  const discard=smoothstep(t,.128,.196);
  const turn=t<first?smoothstep(t,.072,.128)*(1-smoothstep(t,.196,first)):
    span(.734,.812)*(1-span(.925,1));
  const amount=portions[index].volume;
  let used=0;
  for(let j=0;j<index;j++)used+=portions[j].volume;
  return {index,u,amount,draw,give,turn,
    roll:Math.sin(Math.PI*2*span(.638,.751))*.46,
    removed:used+amount*draw,
    cellVolume:blank.volume*(1-discard)+amount*(give-drain),
    tipVolume:amount*(draw-give),
    waste:blank.volume*discard+used+amount*drain,
    draining:t<first?discard:drain};
}

// Rectangular cell cross-section clipped by a horizontal plane. Once one
// corner dries out only the triangular part of the cross-section is filled.
export function cellSection(h,angle,r=.057,H=.226){
  if(h<=0)return {left:0,right:0,a:0,b:0};
  const slope=Math.min(Math.abs(Math.tan(angle)),h>=H/2?(H-h)/r:H*H/(4*r*h));
  const width=slope*r>h?Math.sqrt(4*r*h/slope):2*r;
  const mid=h*2*r/width,lo=Math.max(0,mid-width*slope/2),hi=mid+width*slope/2;
  return angle<0?{left:r-width,right:r,a:lo,b:hi}:{left:-r,right:width-r,a:hi,b:lo};
}

export function rinseStation(h,optics,cell,sample,tip,stream,clear,liquid){
  const {V,put,tube,ring,plane,tex,flat,steel,darkSteel}=h;
  const receiver=new T.Group();
  receiver.name='Cell rinse receiver';
  receiver.position.set(-.379,.001,.436);
  optics.add(receiver);
  const shell=new T.LatheGeometry([[.064,0],[.073,.009],[.073,.124],[.051,.141],[.051,.15]]
    .map(([r,y])=>new T.Vector2(r,y)),24);
  put(shell,flat(0x9195ab,{transparent:true,opacity:.42,depthWrite:false}),0,0,0,receiver,false);
  const funnel=new T.LatheGeometry([[.013,.136],[.023,.15],[.066,.177],[.066,.183]]
    .map(([r,y])=>new T.Vector2(r,y)),24);
  const lip=darkSteel.clone();lip.side=T.DoubleSide;
  put(funnel,lip,0,0,0,receiver,false);
  ring(.066,.004,steel,0,.181,0,receiver);
  ring(.069,.006,steel,0,.007,0,receiver);
  const collected=tube(.068,1,flat(0xcaa970),0,0,0,receiver,false,20);
  const map=tex(288,96,c=>{
    c.fillStyle='#e9e0cd';c.fillRect(0,0,288,96);
    c.fillStyle='#2c2839';c.textAlign='center';c.font='bold 73px monospace';c.fillText('WASTE',144,73);
  });
  plane(.141,.047,flat(0xffffff,{map,toneMapped:false}),0,.074,.074,receiver);
  const outlet=receiver.position.clone().add(V(0,.161,0)),edge=V(-.061,.238,0);
  const original=sample.geometry,fluid=original.clone(),pos=fluid.attributes.position;
  const corners=original.attributes.position;
  fluid.boundingSphere=new T.Sphere(V(0,.11,0),.17);
  const piston=tip.getObjectByName('Teaching plunger'),charge=tip.getObjectByName('Teaching charge');
  charge.material=charge.material.clone();charge.material.color.setHex(0xf8b43a);
  charge.renderOrder=4;
  const wasteMat=flat(0xa2cce1);
  function reset(){
    receiver.visible=false;
    if(sample.geometry===fluid){
      sample.geometry=original;sample.position.set(0,.09,0);sample.scale.set(1,1,1);
      cell.rotation.z=0;stream.visible=false;
      piston.position.y=.468;charge.visible=false;
    }
  }
  function show(total){
    receiver.visible=true;
    collected.visible=total>0;
    collected.scale.y=.106*total/1200;
    collected.position.y=.01+collected.scale.y/2;
  }
  function jet(from,to,progress,material){
    if(progress<=0||progress>=1)return;
    stream.visible=true;stream.material=material;
    // The shared stream lives on the full Guided bench, one station to the left.
    stream.position.lerpVectors(from,to,.5).add(optics.position);
    const r=1.04*Math.sqrt(4*progress*(1-progress));
    stream.scale.set(r,Math.max(.001,from.y-to.y),r);
  }
  function draw(a,t,source,dock,held,home){
    const {index,u,turn,roll,cellVolume,tipVolume,draw,give,draining}=a;
    const span=(l,r)=>smoothstep(u,l,r);
    const height=.171*cellVolume/800;
    const slope=height>=.113?Math.atan((.226-height)/.057):Math.atan2(.226*.226,4*.057*height);
    const angle=turn*slope+roll;
    const spout=outlet.clone().add(V(0,.223,0));
    cell.rotation.z=angle;
    const offset=edge.clone().applyQuaternion(cell.quaternion);
    cell.position.lerp(spout.sub(offset),turn);
    cell.position.y+=.117*Math.sin(Math.PI*turn)+.046*Math.abs(roll);
    const {left,right,a:y0,b:y1}=cellSection(height,angle);
    for(let i=0;i<pos.count;i++){
      const near=corners.getX(i)<0;
      pos.setXY(i,near?left:right,.005+(corners.getY(i)>0?(near?y0:y1):0));
    }
    pos.needsUpdate=true;sample.geometry=fluid;
    sample.visible=height>0;sample.scale.set(1,1,1);sample.position.set(0,0,0);
    sample.material=t<.24?clear:liquid;
    const approach=span(.01,.132),down=span(.132,.205)*(1-span(.324,.399));
    const across=span(.399,.451),lower=span(.451,.505)*(1-span(.598,.638)),out=span(.638,.736);
    const above=source.clone();above.y=.474;
    const over=home.clone();over.y=.421;
    const end=home.clone();end.y=.204;
    tip.position.lerpVectors(index?held:dock,above,approach);
    tip.position.y+=Math.sin(approach*Math.PI)*(index?.087:.205);
    tip.position.lerp(source,down).lerp(over,across).lerp(end,lower).lerp(held,out);
    tip.rotation.z=-.18*(out+(index?1-approach:0));
    piston.position.y=.468-.019*(span(.11,.205)*(1-draw)+give*(1-span(.64,.74)));
    charge.visible=tipVolume>0;
    charge.scale.y=tipVolume/800;charge.position.y=.0245+.0315*charge.scale.y;
    stream.visible=false;
    jet(tip.position,home.clone().add(V(0,.01+height,0)),give,liquid);
    jet(cell.position.clone().add(offset),outlet,draining,t<.24?wasteMat:liquid);
    show(a.waste);
  }
  return {show,draw,reset};
}
