import * as T from './vendor/three.module.min.js';

// Both fixtures share a fixed back-wall station, on the lab side of the
// entry. Keep the coordinates for the walking prompt and ray pick together.
const backingX=7.73,backingZ=-.43;
export const emergencyFixtures=Object.freeze({
  eyewash:Object.freeze({x:backingX-3.37,z:backingZ+8.21}),
  shower:Object.freeze({x:backingX-5.18,z:backingZ+8.05})
});
// World-space nozzle centers shared with the SAFE 09 contact effects.
export const washOutlets={
  eyes:[-.092,.092].map(dx=>new T.Vector3(emergencyFixtures.eyewash.x+dx,1.122,emergencyFixtures.eyewash.z)),
  shower:new T.Vector3(emergencyFixtures.shower.x,2.49,emergencyFixtures.shower.z)
};
export function nearEmergencyFixture(x,z,key){
  const point=emergencyFixtures[key];
  return !!point&&x<4.99&&z<8.34&&Math.hypot(x-point.x,z-point.z)<2.24;
}

export function mountSafetyHall(h){
  const {world,V,box,tube,ring,rod,label,std,flat,tex}=h;
  const station=new T.Group();station.name='Room 03 indoor emergency station';
  station.position.set(backingX,0,backingZ);station.rotation.y=-Math.PI/2;
  station.visible=false;world.add(station);
  const trim=std(0x454756,.24,.68);
  const dark=std(0x244d41,.28,.49),mint=std(0x398761,.21,.43),metal=std(0xbfc9cc,.58,.33);
  const porcelain=std(0xd2dbdb,.16,.38),glass=flat(0x8ce4ed,{transparent:true,opacity:.79,depthWrite:false,toneMapped:false});
  const add=(w,h,d,m,x,y,z)=>box(w,h,d,m,x,y,z,station,false);
  const back=std(0x3f655b,.17,.68),tile=std(0x66746e,.04,.78);
  add(.046,2.58,2.50,back,8.61,1.32,4.23);
  add(.033,1.19,2.43,tile,8.578,.66,4.23);
  for(const z of [3.00,4.23,5.46])add(.031,1.19,.013,metal,8.556,.66,z);
  for(const y of [.070,1.255,2.61])add(.046,.027,2.50,metal,8.561,y,4.23);
  const lamp=flat(0xcbe8db,{toneMapped:false});
  add(.104,.033,1.32,metal,8.47,2.522,4.23);
  add(.090,.019,1.29,lamp,8.448,2.505,4.23);
  const light=new T.PointLight(0xc1e8d7,2.0,2.5,1.8);
  light.position.set(8.15,2.38,4.23);station.add(light);

  const title=(w,a,b,x,y,z)=>{
    const l=label(w,.194,a,b,'#eef2e9','#245548',x,y,z,station);
    l.rotation.y=-Math.PI/2;return l;
  };
  title(.83,'EYEWASH','EYE EXPOSURE',8.535,1.83,3.37);
  title(.95,'SAFETY SHOWER','BODY EXPOSURE',8.535,2.19,5.18);
  title(1.13,'EMERGENCY STATION','ROOM 03',8.535,2.73,4.30);

  const eye=V(8.21,1.03,3.37), shower=V(8.05,2.53,5.18);
  tube(.041,.88,metal,eye.x,.50,eye.z,station,false);
  tube(.127,.035,dark,eye.x,.054,eye.z,station,false);
  const basinMat=porcelain.clone();basinMat.side=T.DoubleSide;
  const basin=new T.Mesh(new T.SphereGeometry(.237,28,12,0,Math.PI*2,Math.PI/2,Math.PI/2),basinMat);
  basin.position.copy(eye);basin.scale.y=.52;station.add(basin);
  ring(.232,.019,metal,eye.x,eye.y,eye.z,station);
  const eyeValve=add(.073,.064,.128,mint,eye.x-.237,eye.y+.031,eye.z);
  const eyeNozzles=[-.092,.092].map(z=>{
    tube(.031,.078,dark,eye.x,eye.y+.032,eye.z+z,station,false);
    tube(.027,.022,metal,eye.x,eye.y+.081,eye.z+z,station,false);
    return eye.z+z;
  });
  rod([8.51,3.1,shower.z],[8.51,2.61,shower.z],.026,metal,station);
  rod([8.51,2.61,shower.z],[shower.x,2.61,shower.z],.026,metal,station);
  rod([shower.x,2.61,shower.z],[shower.x,2.56,shower.z],.027,metal,station);
  tube(.108,.052,mint,shower.x,shower.y,shower.z,station,false,32,.15);
  const handle=new T.Group();station.add(handle);handle.position.set(8.46,2.45,5.46);
  rod([0,0,0],[0,-.73,0],.015,metal,handle);
  rod([0,-.73,-.095],[0,-.73,.095],.024,mint,handle);
  tube(.35,.009,trim,shower.x,-.007,shower.z,station,false,36);
  ring(.307,.012,metal,shower.x,-.003,shower.z,station);
  for(let i=0;i<5;i++)add(.37-i*.025,.004,.011,metal,shower.x,-.002,shower.z+(i-2)*.065);

  const touch=new T.MeshBasicMaterial({visible:false});
  const targets=Object.fromEntries([
    ['eyewash',[.67,.57,.67],V(8.16,1.10,3.37)],
    ['shower',[.70,.95,.69],V(8.35,1.91,5.39)]
  ].map(([key,dim,position])=>{
    const m=new T.Mesh(new T.BoxGeometry(...dim),touch);m.position.copy(position);m.userData.fixture=key;station.add(m);return [key,m];
  }));
  const count=100,points=new Float32Array(count*3);
  const data=new T.BufferGeometry();data.setAttribute('position',new T.BufferAttribute(points,3));
  const drop=tex(32,32,(ctx,w)=>{
    const dot=ctx.createRadialGradient(w/2,w/2,2,w/2,w/2,w/2);
    dot.addColorStop(0,'#fff');dot.addColorStop(.36,'#fff9');dot.addColorStop(1,'#fff0');
    ctx.fillStyle=dot;ctx.fillRect(0,0,w,w);
  });
  const particles=new T.Points(data,new T.PointsMaterial({map:drop,color:0xb6ecf5,size:.043,opacity:.9,transparent:true,depthWrite:false,toneMapped:false}));
  particles.frustumCulled=false;station.add(particles);
  const showerStrands=Array.from({length:13},(_,i)=>{
    const a=i*2.39996,r=.036+Math.sqrt(i/13)*.091;
    const x=shower.x+r*Math.cos(a),z=shower.z+r*Math.sin(a);
    return rod([x,2.475,z],[x+(x-shower.x)*1.13,.075,z+(z-shower.z)*1.13],.004,glass,station);
  });
  const arches=eyeNozzles.map((z,i)=>{
    const pts=Array.from({length:23},(_,j)=>{const u=j/22;return V(eye.x-.075*u,1.115+.48*u*(1-u),z+(i?-.10:.10)*u);});
    const arc=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.006,6,false),glass);
    station.add(arc);return arc;
  });
  let run=null,free=null,enabled=false,wasTraining=false;
  function toggleFree(key){
    if(!targets[key])return false;
    free=free===key?null:key;return true;
  }
  function frame(open,training,selection,now,reduced,contact=false){
    enabled=open;station.visible=open;
    if(!open||training!==wasTraining)free=null;
    wasTraining=training;run=training?selection:free;
    const rinse=open&&run;
    eyeValve.rotation.z=rinse==='eyewash'?-.4:0;
    handle.rotation.z=rinse==='shower'?-.24:0;
    // While the partner occupies a fixture, the drill renders water
    // terminating on its surface instead of passing through to the drain.
    for(const f of showerStrands)f.visible=!contact&&rinse==='shower';
    for(const f of arches)f.visible=!contact&&rinse==='eyewash';
    particles.visible=!contact&&!!rinse&&!reduced;
    if(!particles.visible)return false;
    const time=now*.001;
    for(let i=0;i<count;i++){
      const u=(time*(rinse==='eyewash'?2.6:1.65)+i*.618033)%1,a=i*2.39996,j=i*3;
      if(rinse==='eyewash'){
        points[j]=eye.x-.075*u+.008*Math.cos(a);
        points[j+1]=1.115+.48*u*(1-u);
        points[j+2]=eyeNozzles[i%2]+(i%2?-.10:.10)*u+.009*Math.sin(a);
      }else{
        const r=(.025+.111*(i%13)/13)*(1+u*1.25);
        points[j]=shower.x+Math.cos(a)*r;
        points[j+1]=2.49-2.43*u*u;
        points[j+2]=shower.z+Math.sin(a)*r;
      }
    }
    data.attributes.position.needsUpdate=true;return true;
  }
  function pick(ray,camera){
    if(!enabled||!camera)return null;
    const hit=ray.intersectObjects(Object.values(targets),false)[0];
    const key=hit?.object.userData.fixture;
    return key&&hit.distance<2.35&&nearEmergencyFixture(camera.position.x,camera.position.z,key)?key:null;
  }
  return {frame,pick,toggleFree};
}
