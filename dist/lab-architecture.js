import * as T from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/geometry-utils.js';

// Fixed, decorative Room 03 finish. It never supplies a collider, apparatus
// anchor or ray target: the real room and instruments continue to own those.
export function mountLabArchitecture(h,{window,hood,hoodCase,extension}){
  const {world,box,plane,tex,std,flat}=h;
  const root=new T.Group();
  root.name='Room 03 architectural finishes';
  world.add(root);
  const skipPick=m=>{m.raycast=()=>{};return m;};
  const b=(w,a,d,m,x,y,z,g=root)=>skipPick(box(w,a,d,m,x,y,z,g,false));
  const p=(w,a,m,x,y,z,g=root)=>skipPick(plane(w,a,m,x,y,z,g));

  const alloy=std(0xa3a8b4,.53,.39),dark=std(0x444857,.40,.46);
  const gasket=std(0x31343e,.06,.84),enamel=std(0xc6c1b9,.10,.64);
  const felt=std(0x8e89a0,.015,.91);
  const practical=flat(0xffeee0,{toneMapped:false});
  const hoodLamp=flat(0xe3e9ef,{toneMapped:false});

  const warmWash=tex(128,64,(c,w,a)=>{
    const g=c.createRadialGradient(w*.50,a*.49,0,w*.50,a*.49,a*.49);
    g.addColorStop(0,'rgba(255,212,159,.56)');
    g.addColorStop(.44,'rgba(243,212,186,.22)');
    g.addColorStop(1,'rgba(206,175,200,0)');
    c.save();c.translate(-w*.27,0);c.scale(1.55,1);
    c.fillStyle=g;c.fillRect(0,0,w,a);c.restore();
  });
  const washMat=flat(0xffffff,{map:warmWash,transparent:true,depthWrite:false,toneMapped:false,opacity:.43});
  const ceilingY=4.625;
  // Two suspended acoustic rafts and three thin, regularly spaced luminaires
  // change the silhouette without putting a box in the standing view.
  const ceiling=new T.Group();
  ceiling.name='Room 03 suspended acoustic lights';
  root.add(ceiling);
  for(const [x,z,length,span] of [[-.38,.27,6.7,1.15],[-.37,4.20,6.68,1.15]]){
    b(length,.066,span,dark,x,ceilingY-.132,z,ceiling);
    for(const i of [-1,0,1]){
      b(length/3-.022,.040,span-.026,felt,x+i*(length/3),ceilingY-.171,z,ceiling);
    }
    for(const dx of [-length*.37,length*.37]){
      for(const dz of [-span*.34,span*.34]){
        b(.020,.16,.020,alloy,x+dx,ceilingY-.066,z+dz,ceiling);
        b(.052,.009,.052,dark,x+dx,ceilingY-.005,z+dz,ceiling);
      }
    }
    for(const dx of [-length*.264,length*.264]){
      b(length*.365,.080,.133,dark,x+dx,ceilingY-.217,z,ceiling);
      b(length*.353,.012,.101,enamel,x+dx,ceilingY-.260,z,ceiling);
      b(length*.341,.005,.088,practical,x+dx,ceilingY-.268,z,ceiling);
      b(length*.348,.010,.074,alloy,x+dx,ceilingY-.181,z+.104,ceiling);
    }
    const wash=p(length*1.05,1.98,washMat,x,ceilingY-.007,z,ceiling);
    wash.rotation.x=Math.PI/2;
  }
  // Screw caps, shadow joints and a muted brushed-metal liner make the
  // window read as a deep opening, not a bright sticker stuck on a wall.
  const {x,z,width,top,bottom}=window,center=(bottom+top)*.5;
  for(const v of [x-width*.5+.008,x+width*.5-.008]){
    b(.020,top-bottom-.05,.135,alloy,v,center,z+.091);
    b(.019,top-bottom-.074,.015,gasket,v+(v<x?.016:-.016),center,z+.156);
    for(const y of [bottom+.266,center,top-.26])b(.005,.024,.004,dark,v,y,z+.161);
  }
  b(width+.20,.025,.184,alloy,x,bottom-.025,z+.147);
  b(width+.20,.014,.023,gasket,x,bottom-.043,z+.234);
  for(const x0 of [x-width*.44,x-width*.20,x+width*.19,x+width*.44]){
    b(.018,.007,.019,alloy,x0,bottom-.035,z+.239);
  }
  const liner=std(0x99724c,.47,.32);
  // Recessed pelmet sits above the clear opening.
  b(width+.32,.116,.204,dark,x,top+.111,z+.107);
  b(width+.32,.061,.032,liner,x,top+.091,z+.218);
  b(width+.20,.014,.027,practical,x,top+.052,z+.189);
  for(const side of [-1,1]){
    b(.043,top-bottom+.19,.072,liner,x+side*(width/2+.069),center+.03,z+.181);
  }
  const tileEdge=x+width*.5;
  b(.027,4.05,.012,alloy,tileEdge+.42,2.19,z+.022);
  b(.027,4.05,.012,alloy,-5.0-extension,2.19,z+.022);

  // The baffle has recessed-looking black slots with stainless lips. No
  // base, rail or sash positions are changed, so vessels fit as before.
  const service=new T.Group();
  service.name='Fume hood baffle and recessed light detail';
  hood.add(service);
  const rear=hoodCase.back;
  for(const y of [.57,1.14,1.66]){
    for(let col=0;col<4;col++){
      const dx=(col-1.5)*hoodCase.clear*.232;
      b(hoodCase.clear*.196,.019,.010,gasket,dx,y,rear+.006,service);
      b(hoodCase.clear*.196,.009,.020,alloy,dx,y-.014,rear+.012,service);
    }
  }
  for(const dx of [-hoodCase.clear*.467,hoodCase.clear*.467]){
    b(.018,1.54,.023,alloy,dx,1.026,rear+.015,service);
    for(const y of [.31,1.01,1.73])b(.012,.012,.009,dark,dx,y,rear+.03,service);
  }
  b(hoodCase.clear*.91,.015,.079,dark,0,1.80,hoodCase.front-.33,service);
  b(hoodCase.clear*.89,.006,.058,hoodLamp,0,1.787,hoodCase.front-.33,service);
  const tape=flat(0xdfe5ef,{transparent:true,opacity:.13,depthWrite:false,toneMapped:false});
  const inner=p(hoodCase.clear*.90,.035,tape,0,1.782,hoodCase.front-.33,service);
  inner.rotation.x=Math.PI/2;

  // Bake the dense rivets and rail caps in local coordinates, preserving
  // separate diffuser materials and the scene's pointer semantics.
  function batchFinish(group){
    const materials=new Map();
    for(const o of group.children){
      if(!o.isMesh||o.material.transparent||o.geometry.type!=='BoxGeometry')continue;
      if(!materials.has(o.material))materials.set(o.material,[]);
      materials.get(o.material).push(o);
    }
    for(const [material,list] of materials){
      if(list.length<3)continue;
      const fragments=list.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);});
      const geometry=mergeGeometries(fragments,false);
      for(const g of fragments)g.dispose();
      if(!geometry)continue;
      group.remove(...list);
      group.add(skipPick(new T.Mesh(geometry,material)));
    }
  }
  for(const group of [root,ceiling,service])batchFinish(group);
  const backwash=new T.SpotLight(0xffe3bf,8,8,.85,.90,2);
  backwash.name='Soft architectural fill below acoustic raft';
  backwash.position.set(1.4,4.23,3.05);backwash.target.position.set(1.45,.75,4.73);
  const hoodwash=new T.PointLight(0xd6e4ff,2.65,2.05,2);
  hoodwash.name='Recessed hood light';
  hoodwash.position.set(0,1.69,hoodCase.front-.33);service.add(hoodwash);
  root.add(backwash,backwash.target);
  // No new realtime shadow lights; practical glows and true task-lamp
  // shadows stay within the existing mobile GPU budget.
  let lightOn=true,mood;
  function setMood(mode){
    mood=mode;
    const day=mode==='daylight',dusk=mode==='dusk';
    practical.color.setHex(day?0x8c8b90:dusk?0xffe9d1:0xece3d9);
    washMat.opacity=day?0:dusk?.69:.44;
    hoodLamp.color.setHex(!lightOn?0x434758:day?0xe5eef1:0xdce8ee);
    tape.opacity=lightOn?.13:0;
    hoodwash.intensity=lightOn?(day?1.24:2.6):0;
    backwash.intensity=day?0:dusk?9:6.7;
  }
  setMood('original');
  return {root,service,setMood,setHoodLight(on){lightOn=on;setMood(mood);}};
}
