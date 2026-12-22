import * as T from './vendor/three.module.min.js';
import {makeSafetyPartner} from './safety-partner.js?v=8';
import {washOutlets} from './safety-hall.js?v=6';

const V=(...p)=>new T.Vector3(...p);
const ease=t=>T.MathUtils.smoothstep(t,0,1);

// This partner, fabric and all water effects have the lifetime of one drill.
// The ordinary room still owns both valves, the picking volumes and the drain.
export function exposure(k,patient){
  const {kit,group,root,box,flat,std}=k;
  const robot=makeSafetyPartner(kit,root,true);
  // Mark the edge of the moving partner's lane on the existing tile.
  const line=std(0xd0b579,.06,.68);
  for(const x of [2.38,3.08,3.78,4.48])box(.56,.004,.056,line,x,-.010,6.30);
  robot.head.name='R-03 • rinse visor';
  const face=group('Inert marker • eye',0,0,0,robot.head);
  const cloth=group('Chest • test swatch',0,1.035,.168,robot.body);
  const cotton=std(0xe3d1ee,.02,.84),seam=std(0x876795,.08,.72);
  box(.35,.347,.025,cotton,0,0,0,cloth);
  for(const side of [-1,1]){
    box(.017,.34,.008,seam,side*.158,0,.012,cloth);
    box(.047,.051,.042,kit.steel,side*.124,.163,-.004,cloth);
    box(.111,.02,.012,seam,side*.047,.145,.014,cloth).rotation.z=.37*side;
  }
  box(.343,.018,.007,seam,0,-.16,.013,cloth);

  const wet=group('Absorbed water',0,0,.016,cloth);
  const stain=std(0x706c95,.02,.55);
  const dye=flat(0xff944e,{toneMapped:false});
  const spray=group('Inert droplets');
  const orb=new T.SphereGeometry(1,12,8);
  function bead(parent,m,x,y,z,a,b,c){
    const o=new T.Mesh(orb,m);o.position.set(x,y,z);o.scale.set(a,b,c);parent.add(o);return o;
  }
  const drops=[];
  for(let i=0;i<12;i++){
    const a=i*2.4,x=Math.cos(a),y=Math.sin(a),r=i%3===0?.022:.013;
    const eye=bead(face,dye,(i%2?1:-1)*.066+x*.034,.014+y*.026,.194,r*.6,r*.76,.006);
    const shirt=bead(cloth,dye,x*(.058+i*.005),.031+y*(.072+i*.004),.026,r,r*1.24,.007);
    const air=bead(spray,dye,0,0,0,r,r,r);
    drops.push({eye,shirt,air,x,y});
    bead(wet,stain,x*.088,.021+y*.095,.001,.055,.063,.002);
  }
  bead(wet,stain,0,.016,.001,.119,.118,.002);

  // Build a stream just once after the rig has settled. Its destination is
  // the world transform of the viewer-facing surface, not a nominal height.
  const water=flat(0x7ee4f6,{toneMapped:false,transparent:true,opacity:.80,depthWrite:false});
  function stream(parent,name,path,radius){
    const curve=new T.CatmullRomCurve3(path);
    const mesh=new T.Mesh(new T.TubeGeometry(curve,16,radius,6,false),water);
    mesh.name=name;parent.add(mesh);
    return curve;
  }
  function jets(){
    const jets=group('Eyewash • contact');
    const paths=washOutlets.eyes.map((start,i)=>{
      const hit=robot.head.localToWorld(V(i?.062:-.062,.012,.193));
      const mid=start.clone().lerp(hit,.5);
      mid.y+=.037;
      return stream(jets,'Nozzle '+(i+1),[start,mid,hit],.011);
    });
    return {group:jets,paths};
  }
  function shower(){
    const fan=group('Shower • contact');
    const intoRoom=(x,y,z)=>robot.body.localToWorld(V(x,y,z));
    const paths=[];
    // Flow around the visor to the front of the swatch. The center
    // streams stop on the crown, and the outer curtain clears the arms.
    for(let i=0;i<7;i++){
      const x=(i-3)/3;
      const start=intoRoom(.062*x,washOutlets.shower.y,.092-.025*x*x);
      const front=intoRoom(.135*x,1.60,.199);
      const hit=cloth.localToWorld(V(.136*x,.092-.026*(i%3),.0125));
      paths.push(stream(fan,'Fabric jet '+i,[start,front,hit],i%2?.006:.009));
      stream(fan,'Runoff',[hit,intoRoom(.131*x,.90,.205),intoRoom(.152*x,.56,.34),intoRoom(.165*x,.055,.372)],.003);
    }
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      const start=washOutlets.shower.clone().add(V(.056*Math.cos(a),0,.046*Math.sin(a)));
      paths.push(stream(fan,'Crown spray',[start,robot.head.localToWorld(V(.091*Math.cos(a),.132,.049*Math.sin(a)))],.006));
    }
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const x=side*(.38+.042*i);
        stream(fan,'Outer curtain',[intoRoom(side*.102,2.484,-.052+.052*i),intoRoom(x*.88,1.44,-.11+.12*i),intoRoom(x,.05,-.18+.17*i)],.003);
      }
    }
    return {group:fan,paths};
  }

  // Tiny beads accelerate down the cloth and fan out from actual impacts.
  const coords=new T.BufferAttribute(new Float32Array(144*3),3);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',coords);
  const foam=new T.Points(geometry,new T.PointsMaterial({color:0xd5faff,size:.022,toneMapped:false,transparent:true,opacity:.91,depthWrite:false}));
  foam.frustumCulled=false;root.add(foam);
  const point=V();
  function droplets(paths,time,eye){
    for(let i=0;i<coords.count;i++){
      const path=paths[i%paths.length],a=i*2.4,u=(time*(eye?3.5:1.53)+i*.618034)%1;
      if(i<54)path.getPoint(eye?u:u*u,point);
      else{
        path.getPoint(1,point);
        const r=u*(eye?.084:.096);
        point.x+=r*Math.cos(a);point.z+=r*Math.sin(a)-(eye?0:r);
        point.y+=(eye?.14:.25)*u-(eye?.255:.49)*u*u;
      }
      coords.setXYZ(i,point.x,point.y,point.z);
    }
    coords.needsUpdate=true;
  }
  let arcs,curtain;
  return {
    update(s){
      const t=s.approach,p=patient(s);
      robot.frame({location:[p.x,p.z],travel:p.travel,progress:0,t,
        facing:p.yaw,bow:p.bow,lookDown:p.look,lookSide:p.side,
        incident:!s.practice&&s.contact<.42},null,1);

      const active=s.phase==='water'&&s.arrived;
      const cleaned=ease(s.contact/2.1);
      face.visible=s.eye&&!s.practice;
      cloth.visible=!s.eye&&t>.64;
      wet.visible=cloth.visible&&active;
      wet.scale.setScalar(.1+.9*ease(s.contact/1.5));
      const splash=s.eye?t:t-.82;
      for(let i=0;i<drops.length;i++){
        const {eye,shirt,air,x,y}=drops[i];
        const hit=s.eye?eye:shirt;
        const progress=(splash-i*.013)/.32;
        eye.visible=shirt.visible=false;
        hit.visible=progress>=1&&cleaned<1-i*.031;
        air.visible=!s.practice&&progress>=0&&progress<1;
        if(air.visible){
          const f=1-progress;
          air.position.copy(hit.position).add(V((x*.15-.19)*f,y*.14*f+.38*progress*f,.74*f));
          hit.parent.localToWorld(air.position);
        }
      }
      if(active&&s.eye&&!arcs)arcs=jets();
      if(active&&!s.eye&&!curtain)curtain=shower();
      if(arcs)arcs.group.visible=active&&s.eye;
      if(curtain)curtain.group.visible=active&&!s.eye;
      foam.visible=active;
      if(active)droplets((s.eye?arcs:curtain).paths,s.contact,s.eye);
    },available(){}
  };
}
