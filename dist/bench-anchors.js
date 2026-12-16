import * as T from './vendor/three.module.min.js';

// Resolve each opening when an action runs. localToWorld updates all parents,
// including the stock tray and the pipette rest while they are being lifted.
export function anchor(group,x,y,z){
  return ()=>group.localToWorld(new T.Vector3(x,y,z));
}

export function connectReader(probe,dock,material){
  const power=anchor(probe,.59,.213,-.49),reader=anchor(probe,-.72,.158,-.22);
  const rack=anchor(dock,.32,.052,-.157),supply=new T.Vector3(3.14,1.06,-.34);
  const leads=new T.Group();
  function wire(start,end,bends,segments,radius){
    const a=start(),b=end(),prevA=a.clone(),prevB=b.clone();
    const points=[a.clone(),...bends.map(([x,y,z])=>new T.Vector3(x,y,z)),b.clone()];
    const geometry=()=>new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,radius,7,false);
    const cable=new T.Mesh(geometry(),material);
    leads.add(cable);
    return ()=>{
      const from=start(),to=end();
      if(prevA.equals(from)&&prevB.equals(to))return;
      prevA.copy(from);prevB.copy(to);
      points[0].copy(from);points.at(-1).copy(to);
      // Keep the original slack while letting the middle lie on the worktop.
      const da=from.sub(a),db=to.sub(b);
      bends.forEach(([x,y,z],i)=>{
        const t=(i+1)/(bends.length+1);
        points[i+1].set(x+T.MathUtils.lerp(da.x,db.x,t),y,z+T.MathUtils.lerp(da.z,db.z,t));
      });
      cable.geometry.dispose();
      cable.geometry=geometry();
    };
  }
  const line=wire(power,()=>supply.clone(),[[2.64,1.09,-.31],[3.05,1.08,-.19]],15,.018);
  const signal=wire(rack,reader,[[.97,1.093,.37],[1.01,1.082,.16],[1.05,1.083,.026]],19,.011);
  return {leads,update(powered=true,connected=true){
    leads.visible=powered;
    leads.children[1].visible=connected;
    if(powered){line();if(connected)signal();}
  }};
}
