// Room axes: the window faces +Z. Only the west end of the room extends.
export const extension=.80,westX=-4.956-extension;
export const glassZ=4.62;
export const deskX=westX,deskZ=-.51,stoolX=deskX+.89,stoolZ=deskZ-.05;
// Extend towards the free east jamb. The left aisle stop remains at 1.62.
export const hoodX=3.15,hoodZ=-2.13;
export const hoodCase={width:2.54,front:.77,clear:2.20,back:-.46,deck:.146,rail:-.09};
export const caseZ=2.47;
export const dryingBench={x:-3.52,width:3.05,depth:.91,back:8.14,top:1.02};
// The service wall is at z=8.35. Keep the existing appliance positions
// and bring the landing edge flush with the balance. The west return
// ends just shy of the glass cabinet's outer stile (glassZ + .983).
export const landingDepth=.46;
export const dryingTop={
  wallX:westX-.059,wallZ:8.35,endZ:glassZ+1.005,
  elbowX:dryingBench.x-dryingBench.width/2,
  frontZ:dryingBench.back-dryingBench.depth-landingDepth,
  seamX:dryingBench.x+dryingBench.width/2
};
export const dryer={x:-4.005,z:7.75,scale:1.35,width:.92,depth:.552};
export const deskRect=([l,r,b,f])=>[deskX+b,deskX+f,deskZ-r,deskZ-l];

// Portrait framing keeps the near jamb of the hood and the courtyard in
// view together. Keep the standing eye, and cap the lens on tall phones.
export function portraitRoom(aspect){
  return {aimX:.79,fov:Math.min(79,Math.max(55,2*Math.atan(.455/aspect)*180/Math.PI))};
}

// Preserve the full work surface. The original, wide west and window-side
// footprints are disjoint from one another and the new west desk.
export function moveDeskItems(world){
  const move=p=>{
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!(Math.abs(p.y-.978)<.00001))return;
    if(p.x>=-4.84&&p.x<=-4.19&&p.z>=2.616&&p.z<=6.624){
      p.x-=extension;
      p.z+=deskZ-glassZ;
    }else if(p.x>=-6.94&&p.x<=-6.29&&p.z>=-1.644&&p.z<=2.364){
      p.x+=2.10-extension;
      p.z+=deskZ-.36;
    }else if(p.x>=.876&&p.x<=4.884&&p.z>=-2.524&&p.z<=-1.874){
      const across=p.x-2.88,depth=p.z+2.64;
      p.x=deskX+depth;
      p.z=deskZ-across;
      if(Number.isFinite(p.angle))p.angle+=Math.PI/2;
    }else return;
    return true;
  };
  for(const [id,v] of Object.entries(world.glass.vessels)){
    if(v.slot!=='table'||!move(v.point))continue;
    // The untouched-bench snapshot includes the point. Moving the desk
    // should not create a new cleanup obligation on a resumed run.
    const prior=world.baseline?.vessels;
    if(!prior?.[id])continue;
    let fields;
    try{fields=JSON.parse(prior[id]);}catch{continue;}
    if(fields?.[0]==='table'&&move(fields[1]))prior[id]=JSON.stringify(fields);
  }
  if(Array.isArray(world.reagents?.table))world.reagents.table.forEach(move);
}
