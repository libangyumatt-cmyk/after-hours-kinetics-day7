import * as T from './vendor/three.module.min.js';
import {saltJar} from './scoop-rig.js?v=102';

// Local +Z faces the aisle. The movable pieces retain service-local coordinates.
export function buildServiceRoom(h){
  const {world,V,put,box,tube,rod,ring,plane,tex,label,std,flat,bone,charcoal,black,steel,silver,darkSteel,gray,lilac,soft}=h;
  const service=new T.Group();service.name='Wash station and equipment storage';service.rotation.y=Math.PI;
  service.position.z=8.23;world.add(service);
  const part=(x,y=0,z=0)=>{
    const g=new T.Group();g.position.set(x,y,z);service.add(g);return g;
  };
  const enamel=std(0x8a8896,.23,.52), slab=std(0x373540,.16,.58), porcelain=std(0xb6b5c1,.21,.33);
  const basinDark=std(0x727785,.58,.32), glassRim=std(0xbbbdcd,.28,.23), tick=flat(0xb6b4c0);
  const cleanGlass=new T.MeshPhysicalMaterial({color:0xd1c9e3,metalness:.13,roughness:.17,transparent:true,opacity:.33,depthWrite:false,side:T.DoubleSide,clearcoat:.7});
  const lit=flat(0xe0cac1), softLit=flat(0xd2c7e5);
  const counterY=1.02;
  function counter(x,w,depth=.88){
    const g=part(x,0,.09);
    box(w-.075,.74,depth-.075,charcoal,0,.466,depth/2,g,false);
    box(w-.085,.13,depth-.18,darkSteel,0,.099,depth/2-.04,g,false);
    box(w,.086,depth,slab,0,counterY-.043,depth/2,g,false);
    const n=w>1.40?2:1, interval=w/n;
    for(let i=0;i<n;i++){
      const px=-w/2+(i+.5)*interval;
      box(interval-.05,.665,.041,enamel,px,.491,depth-.027,g,false);
      box(.22,.025,.04,steel,px,.748,depth+.003,g,false);
    }
    box(w,.018,depth+.014,silver,0,counterY-.068,depth/2+.005,g,false);
    return g;
  }
  function metalCurve(points,r,mat,g,segments=26){
    return put(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),segments,r,10,false),mat,0,0,0,g,false);
  }
  const sinkX=-.9,sinkW=2.1,sinkDepth=.94;
  const sink=part(sinkX,0,.13);sink.name='Recessed stainless steel basin';
  box(sinkW-.08,.741,sinkDepth-.052,charcoal,0,.463,sinkDepth/2-.015,sink,false);
  box(sinkW-.15,.132,sinkDepth-.14,black,0,.10,sinkDepth/2-.058,sink,false);
  for(const x of [-.516,.516]){
    box(1.00,.690,.046,enamel,x,.485,.914,sink,false);box(.22,.026,.044,steel,x,.751,.952,sink,false);
    box(.47,.094,sinkDepth,slab,Math.sign(x)*.815,.974,sinkDepth/2,sink,false);
  }
  box(1.16,.094,.23,slab,0,.974,.115,sink,false);box(1.16,.094,.17,slab,0,.974,.855,sink,false);
  // Individual facets leave a real opening at the top. The drain sits below the countertop.
  box(1.12,.034,.55,porcelain,0,.802,.496,sink,false);
  for(const x of [-.567,.567]){
    box(.031,.218,.569,basinDark,x,.908,.502,sink,false);
    box(.050,.024,.586,silver,x,1.014,.498,sink,false);
  }
  for(const z of [.233,.767]){
    box(1.13,.218,.028,basinDark,0,.905,z,sink,false);
    box(1.13,.025,.047,silver,0,1.015,z,sink,false);
  }
  tube(.083,.012,darkSteel,0,.825,.497,sink,false,24);ring(.068,.008,silver,0,.834,.497,sink);
  for(const x of [-.036,-.018,0,.018,.036])box(.005,.003,.064,black,x,.835,.497,sink,false);
  box(2.08,.43,.076,porcelain,0,1.19,.037,sink,false);
  for(let i=0;i<8;i++)box(.006,.40,.002,gray,-.91+i*.26,1.19,.077,sink,false);
  tube(.076,.026,silver,0,1.038,.128,sink,false,24);
  const faucet=new T.Group();sink.add(faucet);
  faucet.position.y=1.041;
  metalCurve([[0,0,.127],[0,.251,.127],[0,.399,.149],[0,.449,.27],[0,.389,.388],[0,.339,.407]],.028,silver,faucet);
  const aerator=tube(.043,.041,steel,0,.334,.407,faucet,false,22);aerator.rotation.x=-.13;
  for(const [x,m] of [[-.19,lilac],[.19,silver]]){
    tube(.042,.056,steel,x,1.053,.13,sink,false,20);box(.111,.025,.031,m,x+.033,1.089,.13,sink,false);
  }
  const dispenser=std(0x85899c,.21,.53);
  tube(.092,.175,dispenser,-.77,1.119,.23,sink,false,24);tube(.067,.024,steel,-.77,1.213,.23,sink,false,20);
  tube(.018,.047,silver,-.77,1.248,.23,sink,false,16);box(.076,.016,.103,silver,-.77,1.275,.262,sink,false);
  box(.32,.029,.36,charcoal,.83,1.036,.44,sink,false);
  for(let i=0;i<7;i++)box(.26,.012,.012,silver,.83,1.055,.29+i*.05,sink,false);
  label(.49,.118,'WASH','RINSE STATION','#eee0d5','#39333d',-.7,1.56,.089,sink);

  const dryer=part(-.93,2.104,.10);
  box(1.24,.52,.054,slab,0,0,0,dryer,false);
  box(1.17,.445,.016,enamel,0,0,.034,dryer,false);
  for(const y of [-.13,.085]){
    for(let i=0;i<5;i++){
      const x=-.451+i*.225;
      rod([x,y,.047],[x,y+.10,.282],.013,silver,dryer);
      put(new T.SphereGeometry(.026,9,7),gray,x,y+.10,.282,dryer,false);
    }
  }
  box(1.27,.037,.353,steel,0,-.267,.182,dryer,false);
  box(1.27,.018,.041,silver,0,-.248,.353,dryer,false);

  const weigh=counter(1.17,1.65,.91);
  weigh.name='Analytical balance bench';
  const instrument=part(1.15,1.021,.46);
  const scaleBase=std(0xadadb9,.23,.39);
  box(.71,.16,.57,scaleBase,0,.088,0,instrument,false);
  box(.69,.037,.55,charcoal,0,.032,.007,instrument,false);
  box(.54,.099,.024,black,0,.106,.294,instrument,false);
  const screen=label(.37,.087,'0.000 g','STANDBY','#d8e8df','#283639',-.056,.109,.310,instrument);
  box(.039,.028,.015,lilac,.204,.111,.311,instrument,false);
  box(.58,.049,.46,steel,0,.179,-.034,instrument,false);
  tube(.152,.033,steel,0,.217,-.022,instrument,false,30);
  tube(.131,.014,silver,0,.236,-.022,instrument,false,30);
  ring(.141,.004,gray,0,.245,-.022,instrument);
  const shield=new T.Group();instrument.add(shield);
  const shieldMat=flat(0xa7accc,{transparent:true,opacity:.112,depthWrite:false,side:T.DoubleSide});
  for(const x of [-.284,.284]){
    const pane=plane(.452,.388,shieldMat,x,.408,-.035,shield);pane.rotation.y=Math.PI/2;
    for(const z of [-.259,.190])box(.018,.397,.019,steel,x,.397,z,shield,false);
  }
  const guardDoor=new T.Group();shield.add(guardDoor);
  plane(.554,.376,shieldMat,0,.408,.194,guardDoor);
  plane(.553,.374,shieldMat,0,.413,-.261,shield);
  box(.013,.385,.012,steel,-.059,.407,.204,guardDoor,false);
  box(.109,.021,.027,black,-.125,.416,.212,guardDoor,false);
  box(.589,.044,.467,steel,0,.618,-.032,shield,false);
  for(let i=0;i<3;i++)tube(.030,.028,darkSteel,.49+i*.079,.013,.211,instrument,false,18);
  label(.56,.132,'BALANCE','MEASUREMENT BAY','#d6dedc','#353543',1.16,1.85,.07,service);
  const stationery=part(0);
  box(.154,.035,.216,bone,1.57,1.046,.47,stationery,false);
  box(.151,.006,.212,lilac,1.57,1.065,.47,stationery,false);
  box(.005,.018,.145,darkSteel,1.58,1.078,.48,stationery,false).rotation.y=.32;

  const kit=part(0),paper=part(0),scoop=part(0);
  // A clear, flush leaf along the front of the weighing station.
  // Its 1.46 m front edge leaves clearance to the existing walking stop.
  box(1.65,.068,.46,std(0x595764,.14,.58),1.17,counterY-.034,1.23,kit,false);
  box(1.65,.012,.014,silver,1.17,counterY-.05,1.458,kit,false);
  for(const x of [.51,1.83])box(.052,.105,.31,charcoal,x,.9,1.115,kit,false);
  const stirrer=part(0),rodHome=V(1.917,1.044,.38);
  stirrer.position.copy(rodHome);
  tube(.073,.026,steel,rodHome.x,1.033,rodHome.z,kit,false);
  tube(.05,.123,charcoal,rodHome.x,1.095,rodHome.z,kit,false);
  ring(.047,.004,silver,rodHome.x,1.157,rodHome.z,kit);
  const clearRod=flat(0xb0d0dd,{transparent:true,opacity:.66,depthWrite:false});
  tube(.012,.67,clearRod,0,.335,0,stirrer,false,16);
  tube(.0025,.664,flat(0xe2edf2),.005,.335,.01,stirrer,false,8);
  for(const y of [.01,.668])put(new T.SphereGeometry(.012,12,8),clearRod,0,y,0,stirrer,false);
  ring(.012,.0025,lilac,0,.59,0,stirrer);
  const paperHome=V(.605,1.064,.61),scoopHome=V(1.70,1.057,.76);
  box(.316,.038,.25,charcoal,.605,1.04,.61,kit,false);
  box(.29,.009,.224,bone,.605,1.06,.61,kit,false);
  box(.225,.006,.186,bone,0,.004,0,paper,false);
  for(const side of [-1,1]){
    box(.049,.006,.186,bone,side*.133,.015,0,paper,false).rotation.z=side*.48;
  }
  const crystals=flat(0xf1e6da);
  const heap=tube(.036,.055,crystals,0,.035,0,paper,false,13,.087);
  const salt=saltJar(h,kit,crystals,porcelain);
  box(.393,.019,.135,charcoal,1.70,1.033,.76,kit,false);
  box(.244,.017,.035,silver,.055,0,0,scoop,false);
  box(.129,.029,.049,lilac,.117,0,0,scoop,false);
  tube(.041,.021,silver,-.109,0,0,scoop,false,22,.031).scale.x=1.17;
  const dose=tube(.017,.032,crystals,-.109,.027,0,scoop,false,12,.036);
  const jet=tube(.012,1,flat(0xb5dae7,{transparent:true,opacity:.83}),0,0,0,service,false,14);
  const bin=V(.61,1.021,.256);
  const binBody=std(0x706778,.24,.48);
  tube(.135,.246,binBody,bin.x,bin.y+.123,bin.z,kit,false,32,.108);
  tube(.124,.006,black,bin.x,bin.y+.247,bin.z,kit,false,32);
  ring(.132,.009,silver,bin.x,bin.y+.25,bin.z,kit);
  label(.20,.072,'SOLIDS','WASTE','#eee1eb','#433b4b',bin.x,bin.y+.145,bin.z+.129,kit);
  const grains=new T.Group();kit.add(grains);
  grains.position.copy(bin);grains.position.y+=.25;
  for(let i=0;i<18;i++){
    const radius=.012+.025*(i%5)/5;
    box(.009,.011,.009,crystals,Math.cos(i*2.4)*radius,0,Math.sin(i*2.4)*radius,grains,false);
  }
  grains.visible=false;
  const accessories={...salt,stirrer,rodHome,bin,grains,guardDoor,stationery,shield,faucet,kit,paper,scoop,heap,dose,paperHome,scoopHome,jet};
  for(const item of [kit,paper,scoop,stirrer,jet])item.visible=false;

  const cabinet=part(3.14,0,.12);
  cabinet.name='Glassware cabinet';
  box(1.90,.14,.69,darkSteel,0,.089,.31,cabinet,false);
  box(1.90,2.62,.062,charcoal,0,1.444,-.005,cabinet,false);
  for(const x of [-.942,.942]){
    box(.082,2.64,.68,enamel,x,1.438,.302,cabinet,false);
    box(.049,2.64,.026,silver,x,1.437,.654,cabinet,false);
  }
  for(const y of [.21,.78,1.37,1.96,2.67]){
    box(1.83,.059,.638,slab,0,y,.319,cabinet,false);
    box(1.82,.029,.026,steel,0,y+.009,.656,cabinet,false);
  }
  box(1.59,.020,.060,softLit,0,2.621,.557,cabinet,false);
  for(const x of [-.448,.448]){
    box(.864,.51,.048,enamel,x,.485,.641,cabinet,false);
    box(.144,.027,.062,steel,x,.664,.677,cabinet,false);
  }
  label(.68,.12,'GLASSWARE','RETURN CLEAN','#e5dcef','#454050',-.47,2.756,.648,cabinet);
  function hollow(outline,x,y,z,g=cabinet){
    const v=outline.map(([r,h])=>new T.Vector2(r,h));
    return put(new T.LatheGeometry(v,28),cleanGlass,x,y,z,g,false);
  }
  function beaker(x,y,z,r,h,g=cabinet){
    hollow([[0,.010],[r*.82,.01],[r,.035],[r,h],[r-.013,h],[r-.013,.045],[0,.030]],x,y,z,g);
    ring(r-.002,.006,glassRim,x,y+h,z,g);
    for(let i=1;i<=4;i++)box(i%2?.043:.059,.004,.007,tick,x+.019,y+.035+(h-.045)/5*i,z+r+.002,g,false);
    const nose=plane(.038,.053,flat(0xd1c9e3,{transparent:true,opacity:.26,side:T.DoubleSide,depthWrite:false}),x+r*.45,y+h-.015,z+r*.91,g);
    nose.rotation.z=-.29;
  }
  function cylinder(x,y,z,r,h,g=cabinet){
    tube(r*1.9,.025,gray,x,y+.012,z,g,false,10);
    hollow([[0,.025],[r,.025],[r,h],[r-.007,h],[r-.007,.06],[0,.025]],x,y,z,g);
    ring(r,.005,glassRim,x,y+h,z,g);
    for(let i=1;i<=8;i++)box(i%2?.028:.044,.003,.005,tick,x+.010,y+h*.18+i*h*.078,z+r+.002,g,false);
  }
  function flask(x,y,z,r,h,g){
    hollow([[0,.013],[r*.79,.013],[r,.041],[r*.95,.082],[r*.42,h*.64],[r*.32,h*.78],[r*.32,h],[r*.27,h],[r*.27,h*.78],[r*.34,h*.63],[r*.82,.080],[r*.75,.032],[0,.027]],x,y,z,g);
    ring(r*.313,.006,glassRim,x,y+h,z,g);
    ring(r*.83,.003,glassRim,x,y+.075,z,g);
  }
  // Print the scale directly around the cylinder. Fine outlines keep
  // the ticks readable against both liquid and empty glass.
  function graduated(spec,g){
    const {r,height,division,nominal}=spec;
    tube(r*1.9,.025,gray,0,.012,0,g,false,10);
    hollow([[0,.025],[r,.025],[r,height],[r-.007,height],[r-.007,.034],[0,.034]],0,0,0,g);
    ring(r,.004,glassRim,0,height,0,g);
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=2048;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#282439';ctx.strokeStyle='#f0ecf7';
    ctx.font='bold 54px monospace';ctx.textBaseline='middle';ctx.lineWidth=7;
    for(let ml=division;ml<=nominal;ml+=division){
      const y=canvas.height*(1-Glassware.levelAt(spec,ml)/height);
      const major=ml%(division*5)===0;
      const w=major?246:ml%(division*2)===0?140:98,h=major?8:5;
      ctx.fillStyle='#eeeaf5';ctx.fillRect(22,y-h/2-1.6,w+3,h+3.2);
      ctx.fillStyle='#282439';ctx.fillRect(23,y-h/2,w,h);
      if(major){
        ctx.strokeText(ml,291,y);
        ctx.fillText(ml,291,y);
      }
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const scale=flat(0xffffff,{map,transparent:true,depthWrite:false});
    put(new T.CylinderGeometry(r+.0006,r+.0006,height,24,1,true,-.79,1.58),scale,0,height/2,0,g,false).renderOrder=4;
  }
  function volumetric(spec,g){
    const {r,height:h,profile,mark}=spec,neck=profile.at(-1).radius;
    const wall=profile.map(({radius,y})=>[radius+.006,y]);
    hollow([[0,.013],[r*.44,.013],...wall,...wall.slice().reverse().map(([x,y])=>[x-.005,y]),[0,.032]],0,0,0,g);
    ring(neck+.005,.004,glassRim,0,h,0,g);
    ring(neck+.006,.00115,flat(0x962747,{transparent:true,depthWrite:false}),0,mark,0,g).renderOrder=4;
    const plug=new T.Group();g.add(plug);plug.visible=false;
    tube(neck*.91,.024,glassRim,0,-.007,0,plug,false,22,neck*.74);
    tube(neck*1.33,.016,lilac,0,.011,0,plug,false,24);
    box(neck*1.95,.026,.017,silver,0,.029,0,plug,false);
    return plug;
  }
  const pieces={};
  const waterMat=flat(0x85b8c5,{transparent:true,opacity:.78,depthWrite:false});
  for(const [id,spec] of Object.entries(Glassware.specs)){
    const {shape,x,y,z,r,height}=spec;
    const home=V(cabinet.position.x+x,y,cabinet.position.z+z);
    const group=part(...home.toArray());
    const build={beaker,cylinder,flask}[shape];
    let original,calibrated,plug;
    if(shape==='beaker')build(0,0,0,r,height,group);
    else{
      original=new T.Group();calibrated=new T.Group();group.add(original,calibrated);
      build(0,0,0,r,spec.shelfHeight??height,original);
      if(shape==='flask')plug=volumetric(spec,calibrated);
      else graduated(spec,calibrated);
    }
    const water=tube(Glassware.radiusAt(spec,0),1,waterMat,0,0,0,group,false,32);
    water.visible=false;
    const halo=ring(r+.012,.005,softLit,0,.01,0,group);
    halo.visible=false;
    // Undissolved grains stay in the base until stirred.
    const bed=tube(.50,1,crystals,0,0,0,group,false,15,1);
    bed.visible=false;
    pieces[id]={group,home,height,water,halo,bed,original,calibrated,plug,level:0};
  }

  // Two coats with modeled sleeves, collar facets and stitched pocket panels.
  const coatRack=part(-3.30,0,.11);
  box(1.68,.126,.086,slab,0,2.72,.034,coatRack,false);
  for(const x of [-.53,0,.53]){
    tube(.027,.098,steel,x,2.735,.103,coatRack,false,14).rotation.x=Math.PI/2;
    sphereDot(x,2.746,.154,coatRack);
  }
  function sphereDot(x,y,z,g){put(new T.SphereGeometry(.028,12,8),silver,x,y,z,g,false);}
  const clothLight=std(0xc2bcc8,0,.91),clothMid=std(0x9e95af,0,.90),clothSeam=std(0x7d7489,0,.97),clothPocket=std(0xa9a4b4,0,.93);
  const poly=(coords,mat,z,g,depth=.026)=>{
    const sh=new T.Shape();
    coords.forEach(([x,y],i)=>i?sh.lineTo(x,y):sh.moveTo(x,y));sh.closePath();
    return put(new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelSize:.011,bevelThickness:.010,bevelSegments:2,curveSegments:3,steps:1}),mat,0,0,z,g,false);
  };
  function coat(x,z,f,turn,material){
    const g=new T.Group();g.position.set(x,2.60,z);g.scale.setScalar(f);g.rotation.y=turn;coatRack.add(g);
    metalCurve([[0,.104,0],[.079,.174,0],[.106,.230,0],[.062,.267,0],[.003,.253,0]],.013,silver,g,14);
    rod([-.30,-.105,0],[0,.10,0],.023,lilac,g);rod([0,.10,0],[.30,-.105,0],.023,lilac,g);
    poly([[-.15,.035],[-.315,-.036],[-.438,-.22],[-.526,-.86],[-.372,-.90],[-.282,-.46],[-.301,-1.290],[-.11,-1.347],[.091,-1.324],[.302,-1.300],[.286,-.43],[.373,-.90],[.515,-.88],[.433,-.254],[.302,-.038],[.149,.041],[.073,-.072],[-.065,-.072]],material,0,g,.062);
    poly([[-.154,.033],[-.064,-.074],[.007,-.389],[-.169,-.19],[-.219,-.16]],bone,.078,g,.015);
    poly([[+.148,.037],[.055,-.077],[.007,-.388],[.154,-.21],[.217,-.138]],bone,.077,g,.015);
    poly([[-.294,-.677],[-.105,-.691],[-.113,-.855],[-.284,-.866]],clothPocket,.052,g,.017);
    poly([[.114,-.702],[.284,-.682],[.278,-.865],[.122,-.867]],clothPocket,.052,g,.017);
    poly([[.128,-.305],[.224,-.297],[.230,-.424],[.139,-.437]],clothPocket,.070,g,.013);
    rod([.014,-.39,.089],[.035,-1.307,.089],.008,clothSeam,g);
    rod([-.278,-.47,.056],[-.247,-1.285,.065],.009,clothSeam,g);
    rod([.278,-.46,.049],[.249,-1.273,.062],.009,clothSeam,g);
    for(let j=0;j<4;j++){const pin=tube(.017,.012,porcelain,.037,-.524-.176*j,.094,g,false,12);pin.rotation.x=Math.PI/2;}
  }
  coat(-.37,.17,.88,-.12,clothMid);
  coat(.36,.21,1.0,.087,clothLight);
  label(.61,.12,'LAB COATS','ROOM 03','#e3d9eb','#413744',-.33,2.994,.09,coatRack);

  // Continuous wall line and low-output task fixtures echo the original bench.
  box(9.76,.092,.10,slab,0,3.34,.033,service,false);
  for(const [x,w,mat] of [[-.82,1.42,lit],[2.67,1.45,softLit]]){
    box(w+.1,.119,.19,charcoal,x,3.178,.112,service,false);
    box(w,.048,.127,mat,x,3.137,.174,service,false);
  }
  const backWork=new T.PointLight();world.add(backWork);
  const cabinetLight=new T.PointLight(0xc2b4df,8,4.9,2);cabinetLight.position.set(-2.82,3.34,7.14);world.add(cabinetLight);
  const stream=tube(.018,1,flat(0xb0d8dc,{transparent:true,opacity:.72}),0,0,.407,sink,false,16);
  stream.visible=false;
  return {service,pieces,stream,screen,sink,instrument,cabinet,accessories,backWork};
}

export function mountWallNotes(h,calendarMounted=false,infill){
  const {world,box,plane,tex,std,flat}=h;
  const mat=std(0x454254,.16,.75);
  function print(w,height,x,y,style){
    const map=tex(256,308,(g,W,H)=>{
      g.fillStyle=style==='notes'?'#b6aebd':'#9e99af';g.fillRect(0,0,W,H);
      g.strokeStyle='#625873';g.lineWidth=3;g.strokeRect(14,14,W-28,H-28);
      g.fillStyle='#3a3146';g.font='700 22px monospace';
      g.fillText(style==='notes'?'ROOM 03':'SHIFT NOTES',31,51);
      g.font='14px monospace';
      g.fillText(style==='notes'?'SAMPLE / QUENCH':'AFTER HOURS',31,82);
      g.strokeStyle='#655870';g.lineWidth=2;
      if(style==='notes'){
        g.beginPath();g.moveTo(37,116);g.lineTo(37,248);g.lineTo(218,248);g.stroke();
        for(let i=0;i<2;i++){g.beginPath();g.moveTo(39,236);g.bezierCurveTo(83,232,105+i*33,124+i*30,210,122+i*49);g.stroke();}
      }else{
        for(let i=0;i<4;i++){g.strokeRect(33,115+i*38,12,12);g.fillRect(56,121+i*38,117-i*12,2);}
      }
    });
    box(w+.051,height+.054,.043,mat,x,y,-2.662,world,false);
    plane(w,height,new T.MeshBasicMaterial({map,toneMapped:false}),x,y,-2.636);
  }
  if(!calendarMounted){print(.64,.77,.50,3.40,'notes');print(.39,.49,1.15,3.18,'shift');}

  // The right-hand wall closes the panorama with a recessed, uninteractive lab door.
  const jamb=new T.Group();jamb.position.set(4.988,0,4.30);jamb.rotation.y=-Math.PI/2;world.add(jamb);
  const door=std(0x686478,.13,.64), doorTrim=std(0x9691a2,.40,.44);
  box(1.18,2.68,.10,mat,0,1.34,.003,jamb,false);
  box(1.03,2.59,.058,door,0,1.304,.073,jamb,false);
  for(const x of [-.576,.576])box(.061,2.73,.053,doorTrim,x,1.35,.124,jamb,false);
  box(1.18,.055,.055,doorTrim,0,2.705,.122,jamb,false);
  box(.36,.61,.022,mat,-.035,1.927,.110,jamb,false);
  plane(.286,.537,flat(0x45465d),-.035,1.927,.129,jamb);
  plane(.023,.51,flat(0x69677d),.065,1.928,.132,jamb).rotation.z=-.04;
  box(.089,.21,.025,doorTrim,.36,1.025,.127,jamb,false);
  box(.171,.031,.052,doorTrim,.314,1.066,.163,jamb,false);
  h.label(.43,.106,'ROOM 03','LABORATORY','#e2d9e8','#42384d',.06,2.92,.057,jamb);
  box(.14,.113,.023,doorTrim,.82,1.31,.058,jamb,false);
  box(.079,.070,.009,mat,.82,1.31,.074,jamb,false);
  box(1.18,.74,.045,doorTrim,-1.58,2.12,.047,jamb,false);
  const roomPlan=tex(420,255,(g,w,h)=>{
    g.fillStyle='#494455';g.fillRect(0,0,w,h);
    g.strokeStyle='#9c8ea8';g.lineWidth=3;g.strokeRect(9,9,w-18,h-18);
    g.strokeStyle='#a294ab';g.lineWidth=2;g.strokeRect(38,85,178,136);
    g.strokeRect(72,99,106,24);g.strokeRect(72,163,106,36);
    g.fillStyle='#d9ccd9';g.font='700 23px monospace';g.fillText('AFTER HOURS  /  ROOM 03',34,51);
    g.font='15px monospace';g.fillText('REAR SERVICE',241,114);g.fillText('KINETICS BENCH',241,177);
    g.fillStyle='#d5b5a1';g.fillRect(200,158,8,8);
  });
  plane(1.123,.687,new T.MeshBasicMaterial({map:roomPlan}),-1.58,2.12,.072,jamb);
  // The removable section of the rail follows the stockroom infill.
  if(infill)box(.04,.057,1.43,mat,4.955,1.45,1.175,infill,false);
  const frontRail=infill?[-5.335,2.99]:[-4.62,4.42];
  for(const [x,w] of [frontRail,[2.55,3.72]])box(w,.057,.04,mat,x,1.45,.033,jamb,false);
  return jamb;
}
