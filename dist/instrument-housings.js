import * as T from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/geometry-utils.js';

// Adapted from the v2.1 housing study. Keep the established body dimensions,
// the two pipette docks, and the live controls in their existing assemblies.
function roundedCase({width,height,depth},radius){
  const half=new T.Vector3(width,height,depth).multiplyScalar(.5);
  radius=Math.min(radius,half.x,half.y,half.z);
  const core=half.clone().addScalar(-radius);
  const corner=new T.Vector3(),n=new T.Vector3();
  // Five segments per face axis reserve a wide, flat centre and two bands
  // per edge. Only the highlight rolls around a corner.
  const geo=new T.BoxGeometry(1,1,1,5,5,5);
  const {position,normal}=geo.attributes;
  for(let i=0;i<position.count;i++){
    n.fromBufferAttribute(position,i);
    corner.set(Math.sign(n.x),Math.sign(n.y),Math.sign(n.z)).multiply(core);
    n.set(Math.round(5*n.x-Math.sign(n.x)*.5),Math.round(5*n.y-Math.sign(n.y)*.5),
      Math.round(5*n.z-Math.sign(n.z)*.5)).normalize();
    corner.addScaledVector(n,radius);
    position.setXYZ(i,corner.x,corner.y,corner.z);
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  return geo;
}

function knurl({radiusTop,radiusBottom,height},teeth){
  const geo=new T.CylinderGeometry(radiusTop,radiusBottom,height,2*teeth);
  const {position}=geo.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i);
    if(Math.round(Math.atan2(x,z)*teeth/Math.PI)%2)position.setXYZ(i,x*.944,position.getY(i),z*.944);
  }
  geo.computeVertexNormals();
  return geo;
}

const ink=0x252531,steel=0x848592,bright=0xc6c4ce,slate=0x4e4c59;
function ornaments(kind,material){
  const shapes=[];
  function add(geo,color,x,y,z,rx=0,rz=0){
    geo.rotateX(rx);geo.rotateZ(rz);geo.translate(x,y,z);
    const c=new T.Color(color),rgb=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<rgb.length;i+=3){rgb[i]=c.r;rgb[i+1]=c.g;rgb[i+2]=c.b;}
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));shapes.push(geo);
  }
  const bar=(w,h,d,...rest)=>add(new T.BoxGeometry(w,h,d),...rest);
  const disk=(r,h,...rest)=>add(new T.CylinderGeometry(r,r,h,16),...rest);
  const rim=(r,t,c,x,y,z,front=false)=>add(new T.TorusGeometry(r,t,6,32),c,x,y,z,front?0:Math.PI/2);
  function stud(x,y,z,r){
    disk(r,.002,steel,x,y,z);
    bar(r*1.36,.0013,r*.29,ink,x,y+.001,z);
  }
  function feet(dx,dz,r,height){
    for(const a of [-1,1])for(const b of [-1,1])disk(r,height,ink,a*dx,height/2,b*dz);
  }
  function ticks(x,y,z,r,count,step,length,width,from=0,direction=1){
    for(let i=-count;i<=count;i++){
      if(Math.abs(i)<from)continue;
      const angle=step*i;
      bar(width,i===0||Math.abs(i)===count?length:length*.72,.0025,bright,
        x+r*Math.sin(angle),y+direction*r*Math.cos(angle),z,0,-direction*angle);
    }
  }
  if(kind==='timer'){
    feet(.289,.16,.033,.017);
    for(const a of [-1,1]){
      for(let i=0;i<6;i++)bar(.003,.097,.012,ink,a*.3603,.158,-.157+i*.029);
      stud(a*.304,.335,-.164,.009);
    }
    bar(.64,.005,.003,steel,0,.304,.216);
    rim(.061,.004,ink,.26,.337,.095);
    rim(.061,.0018,bright,.26,.341,.095);
    bar(.29,.152,.006,slate,0,.16,-.216);
    for(const x of [-.119,.119])disk(.008,.004,steel,x,.16,-.22,Math.PI/2);
  }else if(kind==='probe'){
    feet(.61,.398,.056,.027);
    for(const a of [-1,1]){
      for(const z of [-.398,.398])stud(a*.663,.564,z,.011);
      for(let i=0;i<14;i++){
        const z=-.341+i*.046;
        bar(.006,.18,.018,slate,a*.726,.286,z);
        bar(.004,.154,.008,ink,a*.73,.289,z);
      }
    }
    bar(.89,.306,.012,slate,-.045,.308,-.494);
    for(let i=0;i<5;i++)bar(.30,.009,.004,ink,.126,.225+i*.037,-.501);
    // Leave the top of the dial clear for the existing metal tab.
    ticks(.568,.313,.528,.11,7,.294,.018,.005,3);
    rim(.093,.003,ink,.568,.313,.539,true);
  }else if(kind==='pipette'){
    bar(.012,.161,.015,bright,-.044,.305,-.014);
    bar(.014,.018,.028,slate,-.045,.407,-.012);
    rim(.024,.0017,ink,0,.198,0);
    rim(.046,.002,steel,0,.225,0);
    rim(.046,.0016,slate,0,.296,0);
    rim(.05,.0018,steel,0,.438,0);
  }else if(kind==='stand'){
    feet(.144,.093,.017,.015);
    disk(.045,.01,ink,0,.049,-.08);
    disk(.034,.02,bright,0,.056,-.08);
    for(const y of [.105,.385,.439])rim(.022,.0028,slate,0,y,-.08);
    for(const a of [-1,1])stud(a*.134,.046,-.069,.007);
  }else if(kind==='magnet'){
    feet(.172,.163,.023,.013);
    for(const a of [-1,1]){
      for(const b of [-1,1])stud(.185*a,.0996,.172*b,.006);
      for(let i=0;i<8;i++)bar(.002,.024,.008,ink,a*.215,.072,.056+i*.014);
      bar(.017,.0008,.002,steel,a*.141,.128,-.018);
      bar(.002,.0008,.017,steel,0,.128,-.018+a*.141);
    }
    rim(.185,.003,steel,0,.115,-.018);
    add(roundedCase({width:.399,height:.078,depth:.003},.0015),ink,0,.056,.2092);
    rim(.015,.0025,steel,-.172,.065,.213,true);
    rim(.032,.002,steel,.147,.061,.212,true);
    // The live pointer points down at 450 rpm, with a .9 radian step.
    ticks(.147,.061,.211,.037,2,.9,.006,.0024,0,-1);
  }
  // A single draw per moving assembly. Decorative trim is never an input
  // surface, even for raycasters that traverse hidden meshes.
  const mesh=new T.Mesh(mergeGeometries(shapes,false),material);
  mesh.name='Housing trim • '+kind;
  mesh.raycast=()=>{};
  return mesh;
}

export function instrumentHousings(){
  const shells=[],owners=[];
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.47});
  function surface(mesh,make,arg){
    shells.push({mesh,plain:mesh.geometry,make,arg});
    return mesh;
  }
  return {
    bevel:(mesh,radius)=>surface(mesh,roundedCase,radius),
    grip:(mesh,teeth)=>surface(mesh,knurl,teeth),
    trim(parent,kind){owners.push({parent,kind});},
    setHigh(high){
      for(const slot of shells){
        if(high)slot.detail??=slot.make(slot.plain.parameters,slot.arg);
        slot.mesh.geometry=high?slot.detail:slot.plain;
      }
      for(const slot of owners){
        if(high&&!slot.mesh){
          slot.mesh=ornaments(slot.kind,material);slot.parent.add(slot.mesh);
        }
        if(slot.mesh)slot.mesh.visible=high;
      }
    }
  };
}
