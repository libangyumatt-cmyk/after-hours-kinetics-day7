import * as T from './vendor/three.module.min.js';

export function makeSafetyPartner(h,root,articulated=false){
  const {V,box,std,tube,ring,label}=h;
  const robot=new T.Group();robot.name='R-03 · Lab service robot';root.add(robot);
  const shell=std(0xd6dbdb,.21,.42),trim=std(0x777390,.43,.46),
    graphite=std(0x303445,.3,.55),steel=std(0x9babc0,.58,.36),rubber=std(0x363d5a,.09,.76),
    eye=new T.MeshStandardMaterial({color:0xa4ebd7,emissive:0x5ce3c4,emissiveIntensity:.70}),
    iris=new T.MeshStandardMaterial({color:0x283747,metalness:.26,roughness:.27});
  function capsule(rx,ry,rz,m,x,y,z,parent=robot){
    const mesh=new T.Mesh(new T.SphereGeometry(1,24,15),m);
    mesh.scale.set(rx,ry,rz);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  let chassis=capsule(.31,.23,.34,shell,0,.34,0);
  chassis.castShadow=true;chassis.receiveShadow=true;
  tube(.296,.077,graphite,0,.19,0,robot,false,32);
  ring(.278,.014,trim,0,.212,0,robot);
  const wheels=[];
  for(const sign of [-1,1]){
    let wheel=tube(.137,.07,rubber,sign*.273,.155,.015,robot,false,24);wheel.rotation.z=Math.PI/2;
    let hub=tube(.075,.079,steel,sign*.273,.155,.015,robot,false,24);hub.rotation.z=Math.PI/2;
    const wheelRig=new T.Group();wheelRig.position.copy(wheel.position);robot.add(wheelRig);
    for(let j=0;j<5;j++){
      const a=j*Math.PI*2/5;
      capsule(.008,.012,.012,graphite,sign*.044,Math.cos(a)*.050,Math.sin(a)*.050,wheelRig);
    }
    wheels.push(wheelRig);
  }
  tube(.057,.62,graphite,0,.70,-.09,robot,false,24);
  const startOfTorso=robot.children.length;
  tube(.075,.27,steel,0,.76,-.09,robot,false,24);
  capsule(.259,.221,.179,shell,0,1.019,-.055);
  capsule(.20,.132,.045,trim,0,1.054,.101);
  box(.097,.035,.018,eye,0,1.093,.144,robot,false);
  for(let i=0;i<4;i++)box(.065,.009,.009,graphite,0,1.040-i*.018,.148,robot,false);
  tube(.052,.112,graphite,0,1.301,-.05,robot,false,24);
  ring(.058,.009,steel,0,1.321,-.05,robot);
  const head=new T.Group();head.position.set(0,1.475,-.05);robot.add(head);
  capsule(.222,.153,.159,shell,0,0,0,head);
  capsule(.187,.104,.077,iris,0,0,.108,head);
  for(const sign of [-1,1]){
    capsule(.041,.024,.012,eye,sign*.062,.012,.181,head);
    let disk=tube(.063,.016,trim,sign*.213,0,0,head,false,24);disk.rotation.z=Math.PI/2;
  }
  capsule(.012,.012,.012,eye,0,.137,-.035,head);
  // SAFE 09 uses a pivot above the wheelbase and a short extension of
  // the telescoping support. All other partners keep their original rig.
  let body=robot,hinge;
  if(articulated){
    const parts=robot.children.slice(startOfTorso);
    hinge=new T.Group();body=new T.Group();
    robot.add(hinge);hinge.add(body);body.position.y=-.70;
    body.add(...parts);
    tube(.048,.28,steel,0,.697,-.085,robot,false,24);
  }
  const arms=[-1,1].map(side=>{
    const joint=capsule(.078,.075,.077,trim,0,0,0,root),elbow=capsule(.057,.057,.057,trim,0,0,0,root);
    const fore=new T.Mesh(new T.CylinderGeometry(.042,.058,1,16),shell);
    const upper=new T.Mesh(new T.CylinderGeometry(.050,.065,1,16),steel);
    const hand=new T.Group();root.add(upper,fore,hand);
    box(.07,.056,.079,graphite,0,0,0,hand,false);
    box(.013,.040,.052,eye,0,.031,.004,hand,false);
    const fingers=[];
    for(const sign of [-1,1]){
      const digit=new T.Group();digit.position.set(sign*.033,0,.026);hand.add(digit);
      const finger=box(.022,.034,.082,trim,0,0,.038,digit,false);finger.rotation.y=-sign*.13;
      box(.027,.037,.020,rubber,-sign*.006,0,.071,digit,false);fingers.push({sign,digit});
    }
    return {side,joint,elbow,fore,upper,hand,fingers,resting:null,clamp:0};
  });
  // Visible exclusively in the controlled PPE comparison, never the base character.
  const ppeBody=new T.Group(),ppeHead=new T.Group();robot.add(ppeBody);head.add(ppeHead);
  ppeBody.name='Demo only: lab coat';ppeHead.name='Demo only: splash goggles';
  const cotton=std(0xe6ece9,.01,.91),seam=std(0x839c9c,.02,.73),cuff=std(0xc3d2d0,.02,.78);
  const waist=new T.Mesh(new T.CylinderGeometry(.248,.237,.38,48),cotton);
  waist.position.set(0,.982,-.055);waist.scale.z=.765;ppeBody.add(waist);
  capsule(.275,.176,.200,cotton,0,1.082,-.055,ppeBody);
  const hem=tube(.239,.024,cuff,0,.802,-.055,ppeBody,false,48);hem.scale.z=.765;
  box(.011,.29,.012,seam,0,.957,.138,ppeBody,false);
  for(const side of [-1,1]){
    const lapel=box(.055,.133,.015,cuff,side*.045,1.117,.149,ppeBody,false);
    lapel.rotation.z=side*.43;
    box(.083,.052,.013,cuff,side*.106,.943,.135,ppeBody,false);
    box(.081,.009,.012,seam,side*.106,.973,.138,ppeBody,false);
  }
  for(const y of [.879,.935,1.010])capsule(.008,.008,.005,seam,.018,y,.148,ppeBody);
  const band=std(0x38666a,.01,.71),rim=std(0x66c9c7,.13,.42);
  const lens=new T.MeshPhysicalMaterial({color:0xa8edf0,opacity:.26,transparent:true,roughness:.18,metalness:.03,depthWrite:false});
  const gasket=tube(.228,.029,band,0,.012,.006,ppeHead,false,48);gasket.scale.z=.73;
  for(const side of [-1,1]){
    const glassLens=capsule(.088,.066,.018,lens,side*.082,.005,.209,ppeHead);glassLens.renderOrder=3;
    const lensRim=new T.Mesh(new T.TorusGeometry(.068,.009,10,42),rim);
    lensRim.scale.x=1.32;lensRim.position.set(side*.082,.005,.212);lensRim.rotation.y=side*.14;ppeHead.add(lensRim);
    box(.037,.027,.030,band,side*.177,.009,.167,ppeHead,false).rotation.y=side*.42;
  }
  box(.032,.013,.014,rim,0,.003,.215,ppeHead,false);
  const sleeves=arms.flatMap(({fore,upper})=>[upper,fore].map((anchor,i)=>{
    const fabric=new T.Mesh(new T.CylinderGeometry(i?.059:.071,i?.069:.084,i?.89:1.08,22),cotton);
    fabric.position.y=i?.02:0;anchor.add(fabric);
    const edge=new T.Mesh(new T.CylinderGeometry(i?.061:.076,i?.062:.078,.060,22),cuff);
    edge.position.y=.411;fabric.add(edge);
    return fabric;
  }));
  const rawBody=new T.Group(),rawHead=new T.Group(),coatDeposits=new T.Group(),gogglesDeposits=new T.Group(),remaining=new T.Group();
  robot.add(rawBody,remaining);head.add(rawHead);ppeBody.add(coatDeposits);ppeHead.add(gogglesDeposits);
  rawBody.name='Demo deposits: bare torso';rawHead.name='Demo deposits: bare face';
  coatDeposits.name='Demo deposits: coat';gogglesDeposits.name='Demo deposits: goggles';
  remaining.name='Demo deposits: exposed base';
  const dye=new T.MeshStandardMaterial({color:0xff6b23,emissive:0xec4908,emissiveIntensity:.38,roughness:.30});
  const glint=new T.MeshBasicMaterial({color:0xffb96d,toneMapped:false});
  function spot(g,x,y,z,w,angle){
    const drop=capsule(w,w*.68,.006,dye,x,y,z,g);
    drop.rotation.z=angle;drop.renderOrder=4;
    const tail=capsule(w*.30,w*.58,.005,dye,x+w*.40,y-w*.43,z-.001,g);
    tail.rotation.z=angle-.22;tail.renderOrder=4;
    const dot=capsule(w*.27,w*.13,.004,glint,x-w*.22,y+w*.14,z+.006,g);
    dot.rotation.z=angle;dot.renderOrder=5;
  }
  // The same scripted incident sends eight inert drops along the same paths.
  // Two hit the eye region, five the torso and one the uncovered wheelbase.
  for(const [x,y,bareZ,coveredZ,r,a] of [
    [-.073,.031,.195,.234,.025,-.40],[.096,-.020,.179,.232,.021,.37]
  ]){
    spot(rawHead,x,y,bareZ,r,a);spot(gogglesDeposits,x,y,coveredZ,r,a);
  }
  for(const [x,y,bareZ,coveredZ,r,a] of [
    [-.119,1.15,.127,.129,.026,.32], [.105,1.13,.135,.147,.035,-.39],
    [-.154,1.058,.137,.137,.027,.31], [.073,1.036,.154,.147,.028,-.54],
    [-.027,.929,.123,.139,.030,.17]
  ]){
    spot(rawBody,x,y,bareZ,r,a);spot(coatDeposits,x,y,coveredZ,r,a);
  }
  spot(remaining,.132,.417,.297,.025,-.46);
  // An illustrative, identical animated burst in both passes; no chemistry is modeled.
  const flyers=new T.Group();flyers.name='Demo only: inert spray';robot.add(flyers);
  const flightEnds=[[-.073,1.506,.183],[.096,1.455,.181],[-.119,1.15,.129],[.105,1.13,.147],[-.154,1.058,.137],[.073,1.036,.154],[-.027,.929,.139],[.132,.417,.297]];
  const spray=flightEnds.map(([x,y,z],i)=>({
    end:V(x,y,z), bead:capsule(.014,.021,.015,i%3?dye:glint,0,0,0,flyers), delay:(i%4)*.009
  }));
  const origin=V(.12,1.12,.66);
  function dress(s){
    const protectedPass=s.id===210&&!!s.ppeProtected;
    const impact=s.id===210&&!!s.ppeImpact;
    ppeBody.visible=ppeHead.visible=protectedPass;
    for(const sleeve of sleeves)sleeve.visible=protectedPass;
    rawBody.visible=rawHead.visible=impact&&!protectedPass;
    coatDeposits.visible=gogglesDeposits.visible=impact&&protectedPass;
    remaining.visible=impact;
    const p=s.progress??0;
    flyers.visible=s.id===210&&s.action==='splash'&&s.tracking&&!s.done&&!impact&&p>.37;
    if(flyers.visible)for(const {bead,end,delay} of spray){
      const u=Math.max(0,Math.min(1,(p-.37-delay)/(.18-delay)));
      bead.position.copy(origin).lerp(end,u);
      bead.position.y+=.10*Math.sin(Math.PI*u);bead.visible=u>0&&u<1;
    }
  }
  dress({});
  const upperAxis=V(0,1,0),delta=V(0,0,0);
  function link(part,a,b){
    delta.copy(b).sub(a);part.position.copy(a).lerp(b,.5);
    part.quaternion.setFromUnitVectors(upperAxis,delta.clone().normalize());part.scale.set(1,Math.max(.01,delta.length()),1);
  }
  const eased=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
  let facing=0,initialized=false,prevX=0,prevZ=0,wheelAngle=0,headPitch=0,headYaw=0;
  function frame(s,target,blend,receiver){
    dress(s);
    const [x,z]=s.location,p=s.progress,driving=s.travel;
    const work=!!target&&!driving&&s.tracking&&s.action!=='alarm'&&!s.done;
    const aim=target?.clone()??(s.station===205?V(4.87,1.07,4.62):s.station===202?V(x+.16,1.30,z-.65):V(x-.20,1.16,z-.69));
    const pouring=work&&s.action==='mix';
    const pose=(on,enter,rise,leave,fall)=>on?eased((p-enter)/rise)*(1-eased((p-leave)/fall)):0;
    const alarmLook=pose(s.action==='alarm'&&s.tracking,.05,.24,.79,.20);
    const heatFlinch=pose(work&&s.action==='hotReach',.58,.09,.76,.22);
    const surprise=pose(pouring,.58,.07,.74,.24);
    const tilt=pouring?eased((p-.29)/.20)*(1-eased((p-.64)/.24)):0;
    if(initialized)wheelAngle+=Math.hypot(x-prevX,z-prevZ)/.137;
    prevX=x;prevZ=z;
    for(const w of wheels)w.rotation.x=wheelAngle;
    if(pouring)aim.lerp(receiver.clone().add(V(.09,.22,.07)),tilt);
    const standForComparison=s.id===210&&!driving&&(s.ppeImpact||!target);
    const yaw=s.facing??(driving?s.yaw:standForComparison?.10:Math.atan2(aim.x-x,aim.z-z));
    if(initialized)facing+=Math.atan2(Math.sin(yaw-facing),Math.cos(yaw-facing))*blend;else facing=yaw;
    initialized=true;
    const recoil=Math.max(surprise,heatFlinch*.72);
    const lean=pose(work,.11,.29,.68,.30);
    const shift=lean*.033-recoil*.17;
    robot.position.set(x+Math.sin(facing)*shift,driving?.007*Math.sin(wheelAngle*2):0,z+Math.cos(facing)*shift);
    robot.rotation.set(lean*.076-recoil*.14,facing,0,'YXZ');
    const pitch=s.lookDown??(alarmLook?-.33*alarmLook:work?.24*lean:0);
    headPitch+=(pitch-recoil*.36-headPitch)*blend;
    headYaw+=((s.lookSide??((work?-.07:driving?.035*Math.sin(wheelAngle):.15*Math.sin(s.t*1.4))-.17*alarmLook))-headYaw)*blend;
    head.rotation.set(headPitch,headYaw,(s.bow||0)*1.07);
    const alert=s.incident||alarmLook>.25||heatFlinch>.20;
    eye.color.setHex(alert?0xffb477:0xa4ebd7);eye.emissive.setHex(alert?0xff9252:0x5ce3c4);
    eye.emissiveIntensity=alert?.86:driving?.72:.53+.12*Math.sin(s.t*2);
    const bow=s.bow||0;
    if(hinge){hinge.position.y=.70+.156*bow;hinge.rotation.x=.76*bow;}
    robot.updateMatrixWorld(true);
    const local=(a,b,c)=>body.localToWorld(V(a,b,c));
    const retractAt=pouring?.62:s.action==='vial'?.83:.64;
    const reach=work?eased((p-.09)/.29)*(1-eased((p-retractAt)/.25))*(1-.83*heatFlinch):0;
    for(const arm of arms){
      const {side,joint,elbow,fore,upper,hand,fingers}=arm;
      const shoulder=local(side*.247,1.148,-.04-.08*bow);
      const rest=local(side*.322,.823,.146),goal=rest.clone();
      if(bow)goal.lerp(robot.localToWorld(V(side*.307,.735,-.074)),bow);
      if(side===1&&reach){
        const offset=V(0,.04+Math.sin(Math.PI*reach)*.085,.028);
        // Aim the working glove's padded tips, not the center of its wrist.
        if(s.contact)offset.copy(s.contact).multiplyScalar(-.123).y+=Math.sin(Math.PI*reach)*.075;
        if(s.action==='vial'&&p>.54)offset.add(V(-.15*eased((p-.55)/.18),.10*eased((p-.54)/.15),.06));
        if(s.action==='bench'&&s.station===201)offset.x=-.08;
        if(s.action==='hotReach')offset.y+=.08+heatFlinch*.20;
        goal.lerp(aim.clone().add(offset),reach);
      }else if(side===-1){
        if(driving)goal.add(V(.022*Math.sin(wheelAngle),.012*Math.sin(wheelAngle*2),0));
        if(work&&s.action!=='door')goal.lerp(local(-.335,1.03,.33),reach*.72);
        if(recoil)goal.lerp(local(-.37,1.29,.38),recoil*.86);
      }
      if(!arm.resting||blend===1)arm.resting=goal;else arm.resting.lerp(goal,Math.min(1,blend*2.0));
      const wrist=arm.resting;
      // Solve the elbow with bounded lengths; favor a gently outward bend.
      const line=wrist.clone().sub(shoulder);
      if(line.length()>.85)wrist.copy(shoulder).add(line.setLength(.85));
      line.copy(wrist).sub(shoulder);
      const dir=line.clone().normalize(),out=local(side,0,0).sub(local(0,0,0)).add(V(0,-.35,0));
      out.addScaledVector(dir,-out.dot(dir)).normalize();
      const bend=Math.min(.25,Math.sqrt(Math.max(.003,.43**2-(line.length()*.5)**2)));
      const hinge=shoulder.clone().lerp(wrist,.5).addScaledVector(out,bend);
      joint.position.copy(shoulder);elbow.position.copy(hinge);
      link(upper,shoulder,hinge);link(fore,hinge,wrist);
      hand.position.copy(wrist);hand.lookAt(wrist.clone().add(wrist.clone().sub(hinge).normalize()));
      if(side===1&&s.contact&&reach>0){
        hand.quaternion.slerp(new T.Quaternion().setFromUnitVectors(V(0,0,1),s.contact),reach);
      }
      if(side===1&&pouring)hand.rotateZ(-tilt*.64);
      const close=side===1&&work?eased((p-.33)/.12)*(1-eased((p-(pouring?.67:.64))/.15)):0;
      arm.clamp+=(close-arm.clamp)*Math.min(1,blend*2.4);
      for(const {sign,digit} of fingers)digit.rotation.y=sign*(.29-.38*arm.clamp);
    }
    return arms[1].hand.position;
  }
  function readyForNewRun(){dress({});initialized=false;wheelAngle=headPitch=headYaw=0;for(const a of arms){a.resting=null;a.clamp=0;}}
  const eyePoint=()=>robot.localToWorld(V(0,1.10,0));
  return {frame,head,body,eyePoint,readyForNewRun,meshes:[robot,...arms.flatMap(a=>[a.joint,a.elbow,a.fore,a.upper,a.hand])]};
}
