import * as T from './vendor/three.module.min.js';
import {emergencyHall} from './emergency-layout.js?v=1';
import {makeSafetyPartner} from './safety-partner.js?v=6';

export function mountSafetyScene(h,hood,hoodSize,door){
  const {world,V,box,plane,tube,std,flat,label}=h;
  const wrap=new T.Group();wrap.name='Safety training props';world.add(wrap);wrap.visible=false;
  const ids=[201,202,203,206,207,208,209];
  const scenes=ids.map(id=>{const g=new T.Group();g.name='Safety '+id;wrap.add(g);return g;});
  const [glove,alarm,vial,glassDrill,exitDrill,heatDrill,wasteDrill]=scenes;
  const slate=std(0x354350,.18,.67), liner=std(0x68877e,.04,.76), warm=std(0xd8c7a1,0,.89),
    dark=std(0x242937,.22,.55), cobalt=std(0x6387ac,.09,.54), metal=std(0xb1bdba,.37,.55);
  const glass=std(0xc6e0d7,.08,.24,{transparent:true,opacity:.48,depthWrite:false});
  const fluid=std(0xa6c8b8,.02,.32,{transparent:true,opacity:.7});
  const keys=Object.fromEntries(ids.map(id=>[id,{}]));
  const touchMat=new T.MeshBasicMaterial({visible:false});
  function focus(id,key,pos,size){
    const obj=new T.Mesh(new T.BoxGeometry(...size),touchMat);obj.position.copy(pos);scenes[ids.indexOf(id)].add(obj);obj.userData.action=key;
    keys[id][key]=obj;return obj;
  }
  function tray(x,y,z,parent,width=.58){
    box(width,.027,.37,slate,x,y,z,parent);
    box(width-.03,.008,.34,liner,x,y+.016,z,parent);
    for(const f of [-1,1]){
      box(.022,.045,.37,slate,x+f*(width/2-.01),y+.02,z,parent);
      box(width-.02,.045,.022,slate,x,y+.02,z+f*.175,parent);
    }
  }
  function bottle(x,y,z,parent,filled){
    tube(.090,.19,glass,x,y+.103,z,parent,false,36);
    tube(.086,.020,metal,x,y+.012,z,parent,false,36);
    tube(.072,.042,glass,x,y+.206,z,parent,false,32);
    const cap=tube(.079,.037,dark,x,y+.240,z,parent,false,28);
    if(filled)tube(.081,.085,fluid,x,y+.052,z,parent,false,36);
    return cap;
  }
  tray(-1.21,1.079,1.17,glove);
  bottle(-1.22,1.105,1.13,glove,false);
  box(.17,.014,.12,warm,-1.35,1.109,1.25,glove).rotation.y=-.12;
  focus(201,'bench',V(-1.21,1.18,1.17),[.61,.25,.40]);
  focus(201,'book',V(-2.09,1.135,.75),[.86,.19,.58]);
  const grip=door.localToWorld(V(.314,1.066,.165));
  focus(201,'door',grip,[.24,.19,.28]);

  const hoodPoint=(x,y,z)=>hood.localToWorld(V(x,y,z));
  const face=hoodPoint(.83,.70,hoodSize.front+.09);
  box(.275,.20,.087,dark,face.x,face.y,face.z,alarm,false);
  const statusMat=new T.MeshStandardMaterial({color:0xff8b72,emissive:0xdb3b30,emissiveIntensity:.9,roughness:.5});
  box(.128,.053,.012,statusMat,face.x,face.y+.032,face.z+.051,alarm,false);
  const okayLabel=label(.24,.071,'FLOW OK','MONITOR','#d6eed5','#262c32',face.x,face.y-.054,face.z+.053,alarm);
  const alarmLabel=label(.24,.071,'LOW FLOW','ALARM','#f9c2b1','#312832',face.x,face.y-.054,face.z+.053,alarm);
  focus(202,'monitor',face.clone().add(V(0,0,.058)),[.32,.28,.13]);
  const dev=hoodPoint(.18,hoodSize.deck,hoodSize.front-.22);
  tray(dev.x,dev.y+.013,dev.z,alarm,.43);
  bottle(dev.x,dev.y+.039,dev.z,alarm,true);
  focus(202,'bench',dev.clone().add(V(0,.12,0)),[.45,.26,.35]);

  tray(-.86,1.079,1.20,vial,.53);
  const sample=new T.Group(),sampleHome=V(-.91,1.105,1.19);vial.add(sample);sample.position.copy(sampleHome);
  const cap=bottle(0,0,0,sample,true),capHome=cap.position.clone();
  const sink=V(-.66,1.105,1.21);
  const sampleCapElsewhere=V(-1.08,1.118,1.25);
  const cupMat=std(0x788591,.37,.61);
  tube(.083,.035,cupMat,sink.x,sink.y+.019,sink.z,vial,false,28);
  const cupWall=new T.Mesh(new T.CylinderGeometry(.083,.078,.072,32,1,true),glass);
  cupWall.position.copy(sink).add(V(0,.056,0));vial.add(cupWall);
  focus(203,'spill',sink.clone().add(V(0,.065,0)),[.18,.15,.18]);
  const note=box(.43,.018,.29,warm,-1.51,1.068,1.29,vial,false);note.rotation.y=.12;
  const noteMap=h.tex(256,168,g=>{
    g.fillStyle='#d9c8a5';g.fillRect(0,0,256,168);
    g.fillStyle='#4c444d';g.font='bold 24px Georgia';g.fillText('Prep notes',18,40);
    g.font='18px monospace';['Training liquids','No ID on bottle'].forEach((s,i)=>g.fillText(s,18,84+i*28));
  });
  const print=plane(.405,.268,new T.MeshBasicMaterial({map:noteMap}),-1.51,1.079,1.29,vial);print.rotation.set(-Math.PI/2,0,.12);
  focus(203,'vial',V(-.86,1.24,1.19),[.29,.32,.25]);
  focus(203,'log',V(-1.51,1.14,1.29),[.46,.16,.33]);

  // Simulated fluorescent tracer, not a general-purpose contamination detector.
  const texture=h.tex(128,128,(g,w,v)=>{
    const paint=g.createRadialGradient(w/2,v/2,3,w/2,v/2,w*.47);
    paint.addColorStop(0,'#ffffff');paint.addColorStop(.18,'#ffffffcf');paint.addColorStop(.55,'#ffffff51');paint.addColorStop(1,'#ffffff00');
    g.fillStyle=paint;g.fillRect(0,0,w,v);
  });
  const glow={};
  // Transfer marks read as smears from a gripper, not UI beacons.
  const smudge=h.tex(128,128,(g)=>{
    for(const [x,y,rx,ry,rot] of [[36,64,14,28,-.43],[60,52,12,27,-.46],[82,67,10,24,-.50]]){
      g.save();g.translate(x,y);g.rotate(rot);g.scale(rx,ry);
      const ink=g.createRadialGradient(0,0,0,0,0,1);
      ink.addColorStop(0,'#fff');ink.addColorStop(.63,'#fff9');ink.addColorStop(1,'#fff0');
      g.fillStyle=ink;g.fillRect(-1,-1,2,2);g.restore();
    }
    g.fillStyle='#fff8';
    for(let i=0;i<35;i++){
      const x=21+(i*37%82),y=26+(i*23%72);
      if(((x-61)/43)**2+((y-64)/38)**2<1){g.beginPath();g.arc(x,y,1+i%3*.30,0,Math.PI*2);g.fill();}
    }
  });
  for(const [key,p] of Object.entries({bench:[-1.33,1.118,1.25],book:[-2.13,1.13,.82],door:[grip.x-.045,grip.y,grip.z]})){
    const m=new T.MeshBasicMaterial({map:smudge,color:0xe992ff,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const a=new T.Mesh(new T.PlaneGeometry(key==='door'?.145:.31,key==='door'?.17:.27),m);a.position.set(...p);
    a.rotation.set(key==='door'?0:-Math.PI/2,key==='door'?-Math.PI/2:0,0);a.renderOrder=10;
    glove.add(a);glow[key]=a;a.visible=false;
  }
  const sprite=(parent,color,blend=T.NormalBlending)=>{
    const m=new T.SpriteMaterial({map:texture,color,transparent:true,depthWrite:false,blending:blend,toneMapped:false});
    const p=new T.Sprite(m);p.visible=false;parent.add(p);return p;
  };
  const haze=Array.from({length:14},()=>sprite(alarm,0xa8dbdc));
  const airflowGeometry=new T.BufferGeometry();
  airflowGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(3*2*6*10),3));
  const flowLines=new T.LineSegments(airflowGeometry,new T.LineBasicMaterial({color:0xb4eeee,transparent:true,opacity:.56,depthWrite:false,toneMapped:false}));
  flowLines.frustumCulled=false;alarm.add(flowLines);
  const flash=sprite(vial,0xffb97c,T.AdditiveBlending);flash.position.copy(sink).add(V(0,.20,0));
  const plume=Array.from({length:12},(_,i)=>sprite(vial,i<5?0xff9e55:i<8?0xf5be73:0x99919f,i<8?T.AdditiveBlending:T.NormalBlending));
  const scorch=new T.Mesh(new T.PlaneGeometry(.30,.24),new T.MeshBasicMaterial({map:texture,color:0x221915,transparent:true,opacity:.92,depthWrite:false}));
  scorch.position.copy(sink).add(V(0,.018,0));scorch.rotation.x=-Math.PI/2;vial.add(scorch);
  const stream=tube(.010,.12,new T.MeshBasicMaterial({color:0xc0dfdd,transparent:true,opacity:.77}),sink.x,sink.y+.15,sink.z,vial,false,16);
  const lamp=new T.Group();wrap.add(lamp);
  box(.106,.05,.28,dark,0,0,0,lamp,false);
  box(.072,.014,.12,new T.MeshBasicMaterial({color:0xbd83ff}),0,-.020,-.06,lamp,false);
  box(.050,.02,.035,cobalt,0,.029,.02,lamp,false);
  const fault=V(-1.84,1.105,1.18);
  tray(fault.x,1.079,fault.z,glassDrill,.63);
  const jar=new T.Group();jar.position.copy(fault);glassDrill.add(jar);
  tube(.107,.019,metal,0,.017,0,jar,false,32);
  const wall=new T.Mesh(new T.CylinderGeometry(.119,.105,.25,48,1,true),glass);
  wall.position.y=.142;jar.add(wall);
  tube(.121,.013,glass,0,.268,0,jar,false,48);
  const water=tube(.102,.13,std(0x6aafbc,.16,.23,{opacity:.73,transparent:true}),0,.091,0,jar,false,32);
  const branches=[
    [[-.015,.267,.122],[-.008,.222,.117],[-.032,.180,.112],[.003,.137,.111],[-.026,.099,.106],[.004,.045,.103]],
    [[-.032,.180,.112],[-.054,.153,.110],[-.073,.123,.109]],
    [[.003,.137,.111],[.041,.117,.110],[.044,.090,.104]]
  ];
  const crackMat=new T.LineBasicMaterial({color:0x4a5964,transparent:true,opacity:.80,depthTest:false});
  for(const path of branches){
    const line=new T.Line(new T.BufferGeometry().setFromPoints(path.map(p=>V(...p))),crackMat);
    line.renderOrder=12;jar.add(line);
  }
  const leakMat=new T.MeshBasicMaterial({map:texture,color:0x77d0e8,transparent:true,opacity:.66,depthWrite:false});
  const wet=new T.Mesh(new T.PlaneGeometry(.47,.25),leakMat);
  wet.rotation.x=-Math.PI/2;wet.position.copy(fault).add(V(.045,-.005,.04));glassDrill.add(wet);
  const dropletMat=new T.MeshBasicMaterial({color:0x91d8e8,transparent:true,opacity:.88});
  const droplets=Array.from({length:4},()=>{const d=new T.Mesh(new T.SphereGeometry(.015,12,8),dropletMat);glassDrill.add(d);return d;});
  const rippleMat=new T.MeshBasicMaterial({color:0x92dce1,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  const ripple=new T.Mesh(new T.RingGeometry(.045,.053,36),rippleMat);
  ripple.rotation.x=-Math.PI/2;ripple.position.copy(fault).add(V(.085,.002,.122));glassDrill.add(ripple);
  const checkLight=new T.PointLight(0xffffdf,1.8,.57,1.15);
  checkLight.position.copy(fault).add(V(-.14,.36,.19));glassDrill.add(checkLight);
  const rakingMat=new T.MeshBasicMaterial({color:0xe7edd3,toneMapped:false});
  const torch=new T.Group();torch.position.copy(fault).add(V(-.21,.055,.09));glassDrill.add(torch);
  const torchBody=tube(.029,.19,slate,0,0,0,torch,false,22);torchBody.rotation.z=Math.PI/2;
  const torchLens=tube(.032,.009,rakingMat,.095,0,0,torch,false,22);torchLens.rotation.z=Math.PI/2;
  focus(206,'crack',fault.clone().add(V(0,.15,0)),[.31,.31,.31]);
  focus(206,'glassNote',fault.clone().add(V(-.21,.06,.05)),[.10,.10,.12]);

  const boxPark=V(4.18,0,3.36),boxBlock=V(4.28,0,4.31);
  const bin=new T.Group();exitDrill.add(bin);
  const binShell=std(0x8276a3,.07,.78),binEdge=std(0xbeb0d1,.19,.53);
  box(.66,.052,.75,binShell,0,.055,0,bin,false);
  for(const side of [-1,1]){
    box(.033,.30,.74,binShell,side*.314,.215,0,bin,false);
    box(.66,.30,.035,binShell,0,.215,side*.358,bin,false);
    box(.052,.048,.77,binEdge,side*.314,.37,0,bin,false);
    box(.68,.048,.05,binEdge,0,.37,side*.358,bin,false);
  }
  label(.32,.071,'EMPTY','DELIVERY CRATE','#ece2f0','#494154',-.333,.265,.02,bin).rotation.y=-Math.PI/2;
  const routeM=new T.MeshBasicMaterial({color:0xffa375,transparent:true,opacity:.78,toneMapped:false});
  const route=[];
  for(let i=0;i<7;i++)route.push(box(.20,.008,.12,routeM,2.95+i*.284,.015,4.32,exitDrill,false));
  const exitTarget=focus(207,'crate',boxBlock.clone().add(V(0,.23,0)),[.74,.55,.78]);
  focus(207,'route',V(4.54,.37,4.33),[.18,.31,.20]);
  let clearingAt=null;
  const heater=V(.02,1.078,1.27),tile=V(.48,1.083,1.23);
  const ceramic=std(0xc1c3c9,.07,.61);
  box(.36,.11,.34,slate,heater.x,heater.y+.055,heater.z,heatDrill);
  box(.30,.024,.27,ceramic,heater.x,heater.y+.118,heater.z-.014,heatDrill);
  box(.31,.026,.26,ceramic,tile.x,tile.y+.015,tile.z,heatDrill);
  const power=new T.MeshBasicMaterial({color:0x8ee2ad,toneMapped:false});
  box(.036,.014,.012,power,heater.x-.115,heater.y+.066,heater.z+.173,heatDrill,false);
  const heatOn=label(.192,.042,'POWER ON','','#a5ebbd','#303640',heater.x+.03,heater.y+.055,heater.z+.173,heatDrill);
  const heatOff=label(.192,.042,'POWER OFF','','#e6e2d7','#303640',heater.x+.03,heater.y+.055,heater.z+.174,heatDrill);
  const thermal=(where,y,color)=>{
    const mat=new T.MeshBasicMaterial({map:texture,color,transparent:true,toneMapped:false,depthWrite:false});
    const layer=new T.Mesh(new T.PlaneGeometry(.39,.35),mat);layer.rotation.x=-Math.PI/2;
    layer.position.copy(where).add(V(0,y,0));heatDrill.add(layer);
    const p=layer.position;
    const card=label(.25,.067,color===0xff761b?'HOT':'COOL','THERMAL SCAN','#fbf0df','#383247',p.x,p.y+.245,p.z+.025,heatDrill);
    return {layer,mat,card};
  };
  const hotFX=thermal(heater,.135,0xff761b),coolFX=thermal(tile,.037,0x65c7ff);
  focus(208,'heater',heater.clone().add(V(0,.12,0)),[.37,.26,.35]);
  focus(208,'tile',tile.clone().add(V(0,.07,0)),[.32,.17,.28]);
  focus(208,'switchOff',heater.clone().add(V(-.115,.066,.17)),[.10,.10,.10]);
  focus(208,'hotReach',heater.clone().add(V(0,.17,.005)),[.15,.17,.15]);

  const aBin=V(1.09,1.082,1.24),bBin=V(1.78,1.082,1.24),homeTube=V(.73,1.083,1.35);
  const atA=aBin.clone().add(V(-.11,.016,.015)),atB=bBin.clone().add(V(-.11,.016,.015));
  const violet=std(0x877da4,.12,.62),aLabel='#59496b',bLabel='#315e64';
  for(const [i,w] of [aBin,bBin].entries()){
    tray(w.x,w.y,w.z,wasteDrill,.48);
    tube(.082,.15,i===0?violet:cobalt,w.x+.077,w.y+.10,w.z-.044,wasteDrill,false,30);
    tube(.085,.039,dark,w.x+.077,w.y+.185,w.z-.044,wasteDrill,false,24);
    label(.39,.086,'STREAM '+(i?'B':'A'),i?'B ONLY':'A ONLY','#efede9',i?bLabel:aLabel,w.x,w.y+.088,w.z+.176,wasteDrill);
  }
  const wasteSample=new T.Group();wasteDrill.add(wasteSample);
  tube(.049,.136,glass,0,.073,0,wasteSample,false,28);
  tube(.050,.035,slate,0,.153,0,wasteSample,false,24);
  label(.113,.065,'B','SAMPLE','#fff0d7',bLabel,0,.073,.053,wasteSample);
  const sampleHit=focus(209,'sample',atA.clone().add(V(0,.10,0)),[.35,.27,.29]);
  focus(209,'receiver',bBin.clone().add(V(0,.12,0)),[.47,.29,.40]);
  focus(209,'wastePick',homeTube.clone().add(V(0,.095,0)),[.15,.27,.16]);
  focus(209,'wasteWrong',atA.clone().add(V(0,.11,0)),[.15,.25,.16]);
  const stageOkay=label(.32,.074,'MATCH','B TO B','#ccead5','#344b46',bBin.x,bBin.y+.31,bBin.z,wasteDrill);
  let sortingAt=null;
  const demo=new T.Group();demo.name='Inert splash comparison';wrap.add(demo);
  const splashPoint=V(-1.08,1.13,3.05);
  // A numbered inert calibration target, not a real reagent or recipe.
  const pedestal=V(-.83,.60,3.08);
  tube(.049,1.03,slate,pedestal.x,pedestal.y-.055,pedestal.z,demo,false);
  tube(.18,.06,slate,pedestal.x,.05,pedestal.z,demo,false);
  box(.39,.048,.29,liner,pedestal.x,1.09,pedestal.z,demo,false);
  label(.29,.078,'INERT TRACER','SPLASH TEST','#f5dfb2','#55546b',pedestal.x,1.035,pedestal.z+.152,demo);
  const partner=makeSafetyPartner(h,wrap);
  const ndc=new T.Vector2();
  function aim(event,canvas,camera,ray){
    const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return false;
    ndc.set(2*(event.clientX-r.left)/r.width-1,1-2*(event.clientY-r.top)/r.height);ray.setFromCamera(ndc,camera);return true;
  }
  // Entrance pose only. Passing a station never changes the viewer camera.
  function pose(s,small){
    if(s.id===210)return {eye:V(-.54,1.805,4.22),target:V(-1.22,1.13,2.76),fov:small?72:52};
    if(s.id===211)return {eye:V(3.42,1.805,5.87),target:V(3.48,1.57,7.93),fov:small?70:58};
    if(s.id===208)return {eye:V(-.94,1.805,2.73),target:V(.24,1.18,1.21),fov:small?68:54};
    if(s.id===209)return {eye:V(.43,1.805,2.93),target:V(1.41,1.20,1.24),fov:small?70:56};
    if(s.id===206)return {eye:V(-2.74,1.805,2.78),target:fault.clone().add(V(.03,.09,0)),fov:small?68:53};
    if(s.id===207)return {eye:V(2.37,1.805,4.99),target:V(4.35,.79,4.39),fov:small?69:55};
    if(s.id===202)return {eye:V(4.29,1.805,.69),target:V(3.49,1.31,-1.13),fov:small?68:57};
    if(s.id===203)return {eye:V(-2.03,1.805,3.04),target:V(-.89,1.16,1.40),fov:small?69:55};
    if(s.id===204)return {eye:V(-1.80,1.805,3.33),target:V(-.91,1.17,1.47),fov:small?68:56};
    return {eye:V(-2.80,1.805,3.35),target:V(-1.55,1.22,1.39),fov:small?68:56};
  }
  const projected=V(0,0,0), sight=V(0,0,0);
  let state;
  function frame(s,camera,stage,now,reduced){
    state=s;wrap.visible=!!s;if(!s)return false;
    demo.visible=s.id===210;
    for(const m of partner.meshes)m.visible=s.id!==211;
    const partId=s.station===205?201:s.station;
    for(const [i,g] of scenes.entries())g.visible=s.id===204||s.id===ids[i];
    const key=s.action==='continue'?'bench':s.action==='alarm'?'monitor':s.action==='mix'?'vial':s.action==='glassSet'?'crack':s.action;
    const target=s.id===210&&s.action==='splash'?splashPoint:keys[partId]?.[key]?.position;
    const stepAside=s.action==='standClear'&&(s.id===208||s.id===209);
    const side=s.id===208?-1:1;
    const step=T.MathUtils.smoothstep(s.progress,.18,.92);
    const actor=stepAside?{...s,travel:!s.done&&s.tracking,location:[s.location[0]+side*(s.id===208?.96:1.12)*step,s.location[1]+.08*step],yaw:side*Math.PI/2}:s;
    const wrist=partner.frame(actor,target,reduced?1:.14,sink);
    const cue=target??partner.eyePoint();
    projected.copy(cue).project(camera);
    const inView=projected.z>-1&&projected.z<1&&Math.abs(projected.x)<.90&&Math.abs(projected.y)<.82&&camera.position.distanceTo(cue)<4.0;
    window.SafetyDrills3D?.witness(camera.position.x,camera.position.z,inView,emergencyHall.extra);
    camera.getWorldDirection(sight);
    let near=null,best=-1;
    for(const [k,o] of Object.entries(glow)){
      const dir=o.position.clone().sub(camera.position),range=dir.length(),angle=sight.dot(dir.normalize());
      const illuminated=s.id===201&&s.uv&&s.trace.includes(k)&&range<3.4&&angle>.81;
      o.visible=illuminated||(s.id===204&&s.reviewed&&s.trace.includes(k));
      o.material.color.setHex(0xc963ff);
      o.material.opacity=illuminated?T.MathUtils.smoothstep(angle,.81,.96)*.94:.85;
      if(illuminated&&angle>best){best=angle;near=k;}
    }
    if(window.SafetyDrills3D)window.SafetyDrills3D.nearTrace=near;
    lamp.visible=s.id===201&&s.uv;
    if(lamp.visible){
      lamp.position.copy(camera.localToWorld(V(.205,-.19,-.52)));
      lamp.quaternion.copy(camera.quaternion);
      lamp.rotateY(-.24);lamp.rotateX(.26);
    }
    const p=s.progress,mixing=s.station===203&&s.action==='mix'&&s.tracking&&!s.done;
    sample.position.copy(sampleHome);sample.rotation.set(0,0,0);
    if(mixing){
      const lift=T.MathUtils.smoothstep(p,.25,.42)*(1-T.MathUtils.smoothstep(p,.65,.90));
      sample.position.lerp(wrist.clone().add(V(0,-.09,-.03)),lift);
      sample.rotation.z=-1.72*T.MathUtils.smoothstep(p,.39,.53)*(1-T.MathUtils.smoothstep(p,.63,.78));
    }
    cap.position.copy(capHome);
    if(s.capOpen){sample.updateMatrixWorld(true);cap.position.copy(sample.worldToLocal(sampleCapElsewhere.clone()));cap.quaternion.copy(sample.quaternion).invert();}
    else if(s.station===203&&s.action==='vial'&&s.tracking&&p>.43){
      cap.position.lerp(wrist.clone().sub(sampleHome),T.MathUtils.smoothstep(p,.43,.68));
      cap.position.lerp(sampleCapElsewhere.clone().sub(sampleHome),T.MathUtils.smoothstep(p,.66,.83));
    }
    if(!s.capOpen)cap.rotation.set(0,0,0);
    stream.visible=mixing&&p>.49&&p<.59;
    const fx=now*.001;
    // Only the standalone observation shows the airflow visualization during the live scene.
    // The full shift keeps its ordinary alarm indicator but does not reveal the simulated tracer.
    const showFlow=s.id===202&&s.alarm;
    const flowAge=reduced?0:fx*.47;
    flowLines.visible=showFlow;
    if(showFlow){
      const points=airflowGeometry.attributes.position;
      const setFlow=(n,u,lane)=>points.setXYZ(n,dev.x+.02+lane*.046+.15*u+.073*Math.sin(u*6+lane*.6),dev.y+.12+u*.35+.038*Math.cos(u*4+lane),dev.z+.03+1.10*u);
      for(let i=0;i<60;i++){
        const lane=Math.floor(i/10)-2.5,j=i%10;
        const u=(((j/10+lane*.025+flowAge)%1)+1)%1;
        setFlow(i*2,u,lane);setFlow(i*2+1,Math.min(1,u+.042),lane);
      }
      points.needsUpdate=true;
    }
    for(const [i,m] of haze.entries()){
      const u=((reduced?i/14:fx*.42+i/14)%1+1)%1;
      m.visible=s.id===202&&s.alarm;
      m.position.copy(dev).add(V(.04+u*.18+Math.sin(u*6+i)*.12,.19+u*.34,.06+u*1.18));
      m.scale.set(.20+u*.43,.09+u*.24,1);
      m.material.opacity=.34*Math.sin(Math.PI*u);
    }
    scorch.visible=s.id===203&&s.incident;
    flash.visible=mixing&&p>=.58&&p<.68&&!reduced;
    const burst=T.MathUtils.clamp((p-.58)/.10,0,1);
    flash.scale.setScalar(.14+burst*.90);
    flash.material.opacity=.93*(1-burst);
    for(const [i,m] of plume.entries()){
      const age=(p-.58)/.42,u=((fx*(i<8?2.1:.56)+i*.31)%1+1)%1;
      const heat=i<8;
      m.visible=s.id===203&&s.incident&&!s.done&&age>=0&&(!heat||age<.76);
      m.position.copy(sink).add(V(Math.sin(i*2+u*2)*(.047+u*.05),.06+u*(heat?.22:.44),Math.cos(i*2+u)*.054));
      m.scale.set(heat?.095:.12+u*.20,heat?.17:.11+u*.14,1);
      m.material.opacity=reduced?.2:(heat?.69:.36)*Math.sin(Math.PI*u)*(heat?1-Math.max(0,age-.18):1);
    }
    const placing=s.station===206&&s.action==='glassSet'&&s.tracking&&!s.done;
    const settle=placing?T.MathUtils.smoothstep(p,.18,.46):1;
    jar.position.copy(fault).add(V(0,.12*(1-settle),.085*(1-settle)));jar.rotation.z=(1-settle)*.19;
    water.scale.y=1-s.leak*.43;water.position.y=.091-s.leak*.024;
    crackMat.color.setHex(s.light?0xfff0cd:0x566375);
    crackMat.opacity=s.light?1:.58;checkLight.visible=s.light;torchLens.visible=s.light;
    wet.visible=s.leak>0;wet.scale.setScalar(.13+s.leak*.87);
    const showDrips=(s.id===206||s.id===204&&s.station===206)&&s.leak>0&&!s.done&&s.action==='glassSet'&&!reduced;
    for(const [i,d] of droplets.entries()){
      const u=(fx*2.4+i*.23)%1;
      d.visible=showDrips&&u<.82;
      d.position.copy(fault).add(V(.011+u*.071,.12*(1-u*u),.115+.016*u));
      d.scale.set(.73,1+u*.42,.73);
    }
    const wave=fx*2.4%1;
    ripple.visible=showDrips;ripple.scale.setScalar(.32+wave*1.25);rippleMat.opacity=.8*(1-wave);
    if(s.routeCheck!==2)clearingAt=null;else if(clearingAt===null)clearingAt=now;
    const clearing=s.routeCheck===2?(reduced?1:T.MathUtils.smoothstep((now-clearingAt)/650,0,1)):0;
    bin.position.copy(boxPark).lerp(boxBlock,T.MathUtils.smoothstep(s.crate,0,1)*(1-clearing));
    bin.position.y=.03*Math.sin(Math.PI*clearing);bin.rotation.y=-.22*clearing;
    bin.visible=s.id===207||s.id===204&&(s.station===207||s.crate>0);
    exitTarget.position.copy(bin.position).add(V(0,.23,0));
    for(const mesh of route)mesh.visible=s.id===207&&s.routeCheck>0;
    routeM.color.setHex(clearing>=.99?0x9bebbe:0xffa375);
    power.color.setHex(s.powerOff?0x383841:0x8ee2ad);
    heatOn.visible=!s.powerOff;heatOff.visible=s.powerOff;
    for(const [i,fx] of [hotFX,coolFX].entries()){
      const scanned=s.id===208&&s.checked.includes(i?'tile':'heater');
      fx.layer.visible=fx.card.visible=scanned;
      fx.mat.opacity=i?.83:.98;
    }
    if(!s.wasteSorted)sortingAt=null;else if(sortingAt===null)sortingAt=now;
    const sorting=sortingAt===null?0:reduced?1:T.MathUtils.smoothstep((now-sortingAt)/850,0,1);
    const transit=s.station===209&&s.tracking&&!s.done;
    if(transit&&s.action==='wastePick'){
      const reach=T.MathUtils.smoothstep(p,.30,.77);
      wasteSample.position.copy(homeTube).lerp(homeTube.clone().add(V(.10,.16,.11)),reach);
    }else if(transit&&s.action==='wasteWrong'){
      const phase=T.MathUtils.smoothstep(p,.12,.82);
      wasteSample.position.copy(homeTube).add(V(.10,.16,.11)).lerp(atA,phase);
      wasteSample.position.y+=.14*Math.sin(phase*Math.PI);
    }else{
      wasteSample.position.copy(s.wasteAtWrong?atA:homeTube).lerp(atB,sorting);
      wasteSample.position.y+=.18*Math.sin(Math.PI*sorting);
    }
    wasteSample.rotation.z=.10*Math.sin(Math.PI*sorting);
    sampleHit.position.copy(wasteSample.position).add(V(0,.10,0));
    stageOkay.visible=sorting>=.99;
    const warn=s.alarm;
    statusMat.color.setHex(warn?0xff8b72:0x9be4bc);
    statusMat.emissive.setHex(warn?0xdb3b30:0x429966);
    statusMat.emissiveIntensity=warn?(reduced?.66:.65+.24*Math.sin(s.t*6)**2):.36;
    alarmLabel.visible=warn;okayLabel.visible=!warn;
    return !reduced&&(s.active&&(s.id===202&&s.alarm||s.id===203&&s.incident)||s.routeCheck===2&&clearing<1||s.wasteSorted&&sorting<1);
  }
  function pick(ray){
    if(!state)return null;
    if(state.id===204)return ray.intersectObjects(partner.meshes,true).length?'observe':null;
    if(!state.done)return null;
    const objects=Object.values(keys[state.id]).filter(o=>state.id!==201||(state.uv&&o.userData.action===window.SafetyDrills3D?.nearTrace));
    const hit=ray.intersectObjects(objects,false)[0];
    if(!hit||hit.distance>=4.8)return null;
    const action=hit.object.userData.action;
    return action==='glassNote'?'crack':action==='route'?'crate':action;
  }
  return {pose,frame,aim,pick,reset(){clearingAt=sortingAt=null;partner.readyForNewRun();}};
}
