import * as T from './vendor/three.module.min.js';

// The Lab reader uses the same seat and door path as other instruments.
export function visStorage(h,reader,panel,frames,beam){
  const {V}=h;
  let on=false;
  const seat=()=>reader.localToWorld(V(.134,.282,-.061));
  function storage(free,s,stored,now){
    reader.visible=free;
    if(stored)on=false;
    beam.visible=false;
    if(!s||stored){
      panel(on?'No cell':'VIS 03',on?'Absorbance':'Standby');return;
    }
    if(s.scanning){
      beam.visible=true;beam.position.z=.049*Math.sin(now*.007);
      panel('Scanning','VIS 03');frames();return;
    }
    if(s.instrument){panel(s.instrument,'VIS 03');return;}
    if(s.feScreen){panel(s.feScreen.title,s.feScreen.value);return;}
    if(s.ironRun&&!s.led&&(!s.cell?.curcumin||!s.absorbance)){
      panel('VIS 03',s.inserted?'Absorbance':'No cell');return;
    }
    if(s.phase==='zeroed'){panel('Blank set',s.blankC?'Baseline '+s.blankC.toFixed(3)+' mg/L':'Absorbance');return;}
    const f=VisCore.recorded(s,s.phase==='compare'?s.led:null);
    if(s.phase==='emit')panel(s.led+' nm','Excitation');
    else if(s.phase==='compare'&&f)panel(f.peak.nm+' nm',Math.round(f.peak.value)+' a.u.');
    else if(f)panel(f.peak.nm+' nm','405 '+f.a405.toFixed(3)+' / 500 '+f.a500.toFixed(3));
    else panel(s.blank?'Blank set':s.inserted?'VIS 03':'VIS 03',s.inserted?'Absorbance':'No cell');
  }
  function power(){on=!on;frames();}
  // Aim at the volume occupied by the cell, including the open space
  // above the rim. A rack behind the slot must never receive its sample.
  const socket=new T.Box3(V(.021,.266,-.171),V(.247,.526,.049));
  function target(ray,state,hit,ready){
    if(!ready||!state)return null;
    const cell=state.glass.vessels.cell;
    if(cell.slot==='hand'||state.inserted){
      reader.updateWorldMatrix(true,false);
      const localRay=ray.clone().applyMatrix4(reader.matrixWorld.clone().invert());
      const p=localRay.intersectBox(socket,V());
      if(p&&(!hit||hit.kit==='vis'||hit.distance>=reader.localToWorld(p).distanceTo(ray.origin)-.002))
        return state.inserted?'cell':'insert';
    }
    const local=reader.worldToLocal(ray.at(ray.distanceToPlane(new T.Plane(V(0,1,0),-reader.position.y-.33))??0,V()));
    if(state.inserted&&(hit?.id==='cell'||hit?.kit==='vis'&&Math.hypot(local.x-.134,local.z+.061)<.104))return 'cell';
    if(hit?.kit!=='vis')return null;
    if(state.inserted&&local.z<.17&&local.z>-.12&&local.x<.027&&local.x>-.35)
      return local.x<-.146?'405':'500';
    return cell.slot==='hand'?'insert':'scan';
  }
  return {seat,storage,power,target};
}
