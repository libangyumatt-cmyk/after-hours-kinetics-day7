import * as T from './vendor/three.module.min.js';

// The lens points down local -X. Both benches use this model, but the
// guided demonstration has its own pose, emitter and observation state.
export function uvWand(h,parent){
  const {V,tube,box,flat,steel,darkSteel,charcoal,lilac,tex,plane}=h;
  const group=new T.Group();
  parent.add(group);
  const lens=flat(0x776483),band=flat(0x9986ac);
  const barrel=(x,r,length,material)=>{
    const part=tube(r,length,material,x,.08,0,group,false);
    part.rotation.z=Math.PI/2;
  };
  barrel(.048,.059,.412,charcoal);
  barrel(.241,.064,.042,darkSteel);
  for(const x of [.115,.138,.161,.184])barrel(x,.061,.008,steel);
  barrel(-.147,.069,.04,steel);
  barrel(-.208,.08,.107,darkSteel);
  barrel(-.238,.081,.018,band);
  barrel(-.262,.067,.005,lens);
  box(.117,.024,.084,darkSteel,.004,.133,0,group,false);
  const key=box(.052,.017,.068,lilac,0,.151,0,group,false);
  box(.286,.026,.077,darkSteel,.02,.014,0,group,false);
  const mark=tex(128,64,ctx=>{
    ctx.fillStyle='#353241';ctx.fillRect(0,0,128,64);
    ctx.fillStyle='#f2eaff';ctx.font='bold 59px monospace';ctx.fillText('UV',28,52);
  });
  plane(.092,.046,flat(0xffffff,{map:mark}),-.054,.082,.060,group);
  const tip=V(-.266,.08,0);
  function set(mode){
    lens.color.setHex([0x776483,0xf3dcff,0xbfdeff][mode]);
    band.color.setHex([0x9986ac,0xd0a2ff,0x8caeff][mode]);
    key.position.x=(mode-1)*.028;
  }
  set(0);
  return {group,set,tip};
}

// An unlit, non-pickable shaft terminates at the selected liquid. It never
// casts a room-wide light or participates in tabletop placement raycasts.
export function uvBeam(parent){
  const mat=new T.MeshBasicMaterial({transparent:true,opacity:.11,depthWrite:false,toneMapped:false});
  const shaft=new T.Mesh(new T.CylinderGeometry(1,.15,1,18,1,true),mat);
  const spot=new T.Mesh(new T.RingGeometry(.89,1,36),mat.clone());
  spot.material.opacity=.78;spot.material.side=T.DoubleSide;
  spot.rotation.x=-Math.PI/2;
  for(const mesh of [shaft,spot]){
    mesh.visible=false;mesh.raycast=()=>{};mesh.renderOrder=5;
    parent.add(mesh);
  }
  const axis=new T.Vector3(0,1,0),delta=new T.Vector3();
  return function direct(from,to,r,mode,aimed=true){
    shaft.visible=!!mode;spot.visible=!!mode&&aimed;
    if(!mode)return;
    mat.color.setHex(mode===1?0xdeafff:0x98cdff);spot.material.color.copy(mat.color);
    spot.position.copy(to);spot.scale.setScalar(r);
    delta.subVectors(to,from);
    shaft.position.copy(from).lerp(to,.5);
    shaft.scale.set(r,delta.length(),r);
    shaft.quaternion.setFromUnitVectors(axis,delta.normalize());
  };
}
