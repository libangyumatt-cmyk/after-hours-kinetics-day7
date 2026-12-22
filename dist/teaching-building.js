import * as T from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/geometry-utils.js';
import {building as L,serviceSpine as service,coatMount,elevatorZone,stairHeight,isBuilding} from './building-layout.js?v=7';
import {mountBuildingEntry} from './building-entry.js?v=9';
import {mountEastStair} from './east-stair.js?v=2';
import {mountInstrumentLockers} from './instrument-lockers.js?v=2';

// The lab keeps its existing lighting/exterior and all its world coordinates.
// The access wing shares the same lightly worn metal, lilac, low amber lamps,
// and compact engraved signs without replacing the lab with a different scene.
export function mountTeachingBuilding(h){
  const {world,box,tube,rod,plane,tex,std,flat,bone,charcoal,steel,silver,darkSteel,lilac}=h;
  const root=new T.Group();root.name='After Hours | Chemistry teaching wing';world.add(root);
  const fixed=new T.Group();root.add(fixed);
  const lower=L.lowerY,upper=L.floorY, head=3.23;
  // Fine, low-contrast mineral grain. Near the wall it breaks up the
  // perfectly flat finish; at the end of the hall mipmaps wash it out.
  const plasterGrain=tex(192,192,(c,w)=>{
    c.fillStyle='#efeded';c.fillRect(0,0,w,w);
    let seed=19;const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216;
    for(let i=0;i<11000;i++){
      const x=noise()*w,y=noise()*w;
      c.globalAlpha=.07+noise()*.12;
      c.fillStyle=i%5?'#807e83':'#ffffff';
      c.fillRect(x,y,i%7===0?2:1,1);
    }
    c.globalAlpha=1;
  });
  plasterGrain.wrapS=plasterGrain.wrapT=T.RepeatWrapping;
  plasterGrain.repeat.set(3,2);
  const pale=std(0xaca7b1,.028,.86,{map:plasterGrain,bumpMap:plasterGrain,bumpScale:.011});
  const plaster=std(0xb2acb6,.034,.84,{map:plasterGrain,bumpMap:plasterGrain,bumpScale:.008});
  const campusDay={value:0};
  h.finish?.(pale,'facade',campusDay);
  h.finish?.(plaster,'facade',campusDay);
  const base=std(0x4b495c,.25,.63);
  const soft=std(0x655d76,.12,.71),mullion=std(0x4b4a60,.55,.40);
  const wood=std(0x827077,.12,.66),orange=std(0xb8a07f,.06,.72);
  const glass=flat(0xbcc9e4,{transparent:true,opacity:.17,depthWrite:false,side:T.DoubleSide});
  const opal=std(0xe6d7cf,.04,.53,{emissive:0xd3b9a8,emissiveIntensity:.40});
  const lightMetal=std(0x777381,.46,.46),lightInset=std(0x524c5b,.24,.66);
  const lavender=std(0xc9b1db,.20,.64),error=flat(0xeed6a7);
  const top=tex(192,192,(c,w)=>{
    c.fillStyle='#746e7c';c.fillRect(0,0,w,w);
    for(let j=0;j<1000;j++){
      c.fillStyle=j%3?'#86808b':'#625c70';
      c.globalAlpha=.12+(j%7)*.027;c.fillRect((j*647)%w,(j*907)%w,1+(j%2),1);
    }
    c.globalAlpha=1;c.strokeStyle='#504b5b';c.lineWidth=3;c.strokeRect(0,0,w,w);
    c.strokeStyle='#a8a0ae';c.lineWidth=1;c.strokeRect(2,2,w-4,w-4);
  });
  top.wrapS=top.wrapT=T.RepeatWrapping;
  const boxAt=(w,a,d,m,x,y,z,g=fixed)=>box(w,a,d,m,x,y,z,g,false);
  const range=(x0,x1,z0,z1,y,thick,m=plaster,g=fixed)=>boxAt(x1-x0,thick,z1-z0,m,(x0+x1)/2,y-thick/2,(z0+z1)/2,g);
  function paving(x0,x1,z0,z1,y,tint=0xb7aebd){
    range(x0,x1,z0,z1,y,.174,base);
    const tiled=top.clone();tiled.repeat.set((x1-x0)/.64,(z1-z0)/.64);tiled.needsUpdate=true;
    const m=std(tint,.055,.72,{map:tiled,bumpMap:tiled,bumpScale:.016});
    const p=plane(x1-x0,z1-z0,m,(x0+x1)/2,y+.001,(z0+z1)/2,fixed);p.rotation.x=-Math.PI/2;return p;
  }
  function along(a,b,k,y=upper,m=pale,high=head){
    if(b<=a)return;
    boxAt(b-a,high,.125,m,(a+b)/2,y+high/2,k);
    if(high===head){
      boxAt(b-a,.115,.16,base,(a+b)/2,y+.062,k);
      boxAt(b-a,.03,.163,wood,(a+b)/2,y+.755,k);
    }
  }
  function cross(a,b,k,y=upper,m=pale,high=head){
    if(b<=a)return;
    boxAt(.125,high,b-a,m,k,y+high/2,(a+b)/2);
    if(high===head){
      boxAt(.16,.115,b-a,base,k,y+.062,(a+b)/2);
      boxAt(.164,.032,b-a,wood,k,y+.755,(a+b)/2);
    }
  }
  function sign(title,sub,x,y,z,yaw=0,w=1.0,g=fixed){
    const map=tex(440,126,(c,W,H)=>{
      c.fillStyle='#514d5a';c.fillRect(0,0,W,H);
      c.fillStyle='#777080';c.fillRect(0,H-5,W,5);
      c.fillStyle='#e1dce3';c.font='600 37px sans-serif';
      c.fillText(title,20,sub?53:77,W-40);
      if(sub){
        c.fillStyle='#c4bbc9';c.font='500 23px sans-serif';c.fillText(sub,21,91,W-42);
      }
    });
    const q=plane(w,w*.286,flat(0xffffff,{map,toneMapped:false}),x,y,z,g);q.rotation.y=yaw;return q;
  }
  function doorway(a,b,z,y=upper){
    const mid=(a+b)/2,w=b-a;
    boxAt(w,head-2.25,.125,plaster,mid,y+(head+2.25)/2,z);
    for(const x of[a,b])boxAt(.071,2.30,.18,mullion,x,y+1.15,z);
    boxAt(w+.14,.066,.18,mullion,mid,y+2.29,z);
    boxAt(w,.013,.22,steel,mid,y+.006,z);
  }
  function lum(x,y,z,w=1.22){
    // A shallow recessed fixture: flange, narrow shadow gasket, and an
    // opal diffuser, instead of a thick black box on the ceiling.
    boxAt(w+.092,.036,.374,lightInset,x,y-.015,z);
    boxAt(w+.060,.022,.338,lightMetal,x,y-.036,z);
    boxAt(w+.023,.018,.304,lightInset,x,y-.051,z);
    boxAt(w,.018,.286,opal,x,y-.061,z);
    for(const s of [-1,1])boxAt(.036,.011,.299,lightMetal,x+s*(w*.5+.012),y-.056,z);
  }
  const detailLight=(x,y,z,color,power=3)=>{
    const l=new T.PointLight(color,power,4.5,1.7);l.position.set(x,y,z);root.add(l);
  };
  function ceiling(x0,x1,z0,z1,y=upper+head){
    boxAt(x1-x0,.14,z1-z0,plaster,(x0+x1)/2,y+.07,(z0+z1)/2);
  }
  function glazing(a,d,z,y=upper){
    const w=d-a,q=(a+d)/2;
    // Separately modeled sill, jambs, bronze-beige gasket and glass so the
    // windows have depth under either of the existing daylight presets.
    boxAt(w,.93,.13,pale,q,y+.465,z);
    boxAt(w,.51,.13,pale,q,y+head-.255,z);
    for(const v of [a,q,d])boxAt(.068,1.82,.20,mullion,v,y+1.81,z);
    for(const v of [y+.93,y+2.73])boxAt(w+.09,.076,.28,wood,q,v,z);
    const pane=plane(w-.075,1.72,glass,q,y+1.82,z,fixed);pane.rotation.y=Math.PI;
  }
  const ash=std(0xb8a08a,.06,.77),ashEdge=std(0x8f7b6b,.12,.64);
  const mineral=std(0x918599,.04,.88),clay=std(0x806c79,.08,.86);
  const indigo=std(0x565770,.06,.87),fabric=std(0x756b8b,.04,.94);
  const brass=std(0xb29b87,.67,.47),paperWarm=std(0xd2c2ae,.05,.84);
  const guideWarm=flat(0xf1caa2,{toneMapped:false});
  const screenMat=flat(0x393951,{toneMapped:false}),illuminatedTrace=flat(0xaabcd9,{toneMapped:false});
  function railLamp(x,z,length,across=false,y=upper+head-.14){
    const horizontal=(l,_h,w,m,yy)=>boxAt(across?w:l,_h,across?l:w,m,x,yy,z);
    horizontal(length+.06,.079,.118,darkSteel,y);
    horizontal(length,.029,.071,opal,y-.047);
    horizontal(length-.09,.013,.030,guideWarm,y-.068);
  }
  function paneling(x0,x1,z,y0=upper+1.10,y1=upper+2.65,skirts=false,side=1){
    const n=Math.ceil((x1-x0)/.132),w=(x1-x0)/n;
    boxAt(x1-x0,y1-y0,.023,clay,(x0+x1)/2,(y0+y1)/2,z);
    for(let k=0;k<n;k++){
      const x=x0+(k+.5)*w;
      boxAt(w*.70,y1-y0-.018,.028,k%7===3?ashEdge:ash,x,(y0+y1)/2,z+.026*side);
    }
    if(skirts)for(const y of [y0,y1])boxAt(x1-x0+.03,.026,.061,brass,(x0+x1)/2,y,z+.022*side);
  }
  function insetTextile(w,d,x,z,baseColor,stripeColor,name){
    const map=tex(256,256,(g,W,H)=>{
      g.fillStyle=baseColor;g.fillRect(0,0,W,H);
      for(let j=3;j<255;j+=3){
        g.fillStyle='#ddd1dc';g.globalAlpha=j%9===0?.17:.045;g.fillRect(0,j,W,1);
      }
      g.globalAlpha=.85;g.strokeStyle=stripeColor;g.lineWidth=2;g.strokeRect(8,10,W-16,H-20);
      g.globalAlpha=1;
    });
    const mat=std(0xb8b2bf,.04,.95,{map});
    const face=plane(w,d,mat,x,upper+.003,z,fixed);face.rotation.x=-Math.PI/2;face.name=name;
  }
  function chamberPanel(x,z,mode,w){
    // Fabric pinboard and a wall-mounted finish; both leave the doorway free.
    boxAt(w+.075,1.87,.060,ashEdge,x,upper+1.77,z);
    boxAt(w,1.74,.034,mode==='computing'?indigo:fabric,x,upper+1.77,z+.043);
    for(const dx of [-1,1])boxAt(.025,1.74,.056,brass,x+dx*(w/2),upper+1.77,z+.051);
  }
  function notebookStack(x,y,z,width=.25){
    for(let j=0;j<3;j++){
      const o=boxAt(width+j*.006,.015,.18, j===1?lilac:paperWarm,x+j*.007,y+j*.018,z-j*.007);
      o.rotation.y=(j-1)*.085;
    }
  }
  function upholstery(x,z,turned=false){
    // Put all four feet, including the pulled-out seat, behind z=9.36.
    boxAt(.425,.063,.345,fabric,x,upper+.443,z);
    boxAt(.413,.242,.058,indigo,x,upper+.595,z+(turned?.143:-.143));
    for(const u of [-1,1])for(const v of [-1,1]){
      const leg=boxAt(.024,.410,.021,mullion,x+u*.177,upper+.217,z+v*.134);
      leg.rotation.z=u*.045;
    }
  }
  function sciencePrint(x,z){
    const w=.96,H=.83,y=upper+1.94;
    const map=tex(640,520,(g,W,h)=>{
      g.fillStyle='#a99b9e';g.fillRect(0,0,W,h);
      g.fillStyle='#d4c7b9';g.fillRect(19,19,W-38,h-38);
      g.strokeStyle='#b0a091';g.lineWidth=3;g.strokeRect(42,45,W-84,h-90);
      // Quiet, unlabelled field drawing: angular lines, overlapping washes.
      for(let j=0;j<6;j++){
        g.strokeStyle=['#6b668e','#8f7590','#b38c7f'][j%3];g.lineWidth=2+j*.69;
        g.beginPath();g.moveTo(93+j*8,333);
        g.bezierCurveTo(170,173+j*19,284,437-j*13,445,171+j*13);
        g.stroke();
      }
      g.fillStyle='#8c747a';g.globalAlpha=.70;g.beginPath();g.arc(399,197,34,0,2*Math.PI);g.fill();
      g.fillStyle='#756686';g.beginPath();g.arc(252,275,17,0,2*Math.PI);g.fill();
      g.globalAlpha=1;
    });
    boxAt(w+.05,H+.05,.041,ashEdge,x,y,z);
    const face=plane(w,H,flat(0xffffff,{map,toneMapped:false}),x,y,z+.023,fixed);face.name='Discussion room print';
  }
  function sharedDisplay(x,z){
    const w=3.52,hg=1.53,y=1.89;
    const map=tex(1280,556,(c,W,H)=>{
      const light=c.createLinearGradient(0,0,W,H);
      light.addColorStop(0,'#2f2d43');light.addColorStop(1,'#1e2232');
      c.fillStyle=light;c.fillRect(0,0,W,H);
      c.strokeStyle='#655b76';c.lineWidth=2;c.strokeRect(20,20,W-40,H-40);
      c.fillStyle='#e4dbea';c.font='600 35px monospace';
      c.fillText('MOLECULAR WORKBENCH',45,71);
      c.fillStyle='#bcb0ca';c.font='18px monospace';c.fillText('DISPLAY PREVIEW   /   CONFORMATION',45,107);
      c.strokeStyle='#625870';c.beginPath();c.moveTo(42,129);c.lineTo(1238,129);c.moveTo(620,151);c.lineTo(620,496);c.stroke();
      c.fillStyle='#bbb4cb';c.font='21px monospace';c.fillText('BUTANE',56,176);
      const atoms=[[136,370,24],[245,277,32],[379,334,37],[498,240,30]];
      c.strokeStyle='#ccb5d5';c.lineWidth=13;c.lineCap='round';
      for(let i=1;i<atoms.length;i++){c.beginPath();c.moveTo(atoms[i-1][0],atoms[i-1][1]);c.lineTo(atoms[i][0],atoms[i][1]);c.stroke();}
      for(const [x,y,r] of atoms){
        const g=c.createRadialGradient(x-r*.32,y-r*.34,1,x,y,r);
        g.addColorStop(0,'#eadbea');g.addColorStop(.60,'#af9ac2');g.addColorStop(1,'#736b95');
        c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
      }
      c.strokeStyle='#e5b988';c.setLineDash([8,8]);c.lineWidth=2;
      c.beginPath();c.ellipse(316,309,77,35,-.43,0,Math.PI*2);c.stroke();
      c.setLineDash([]);c.fillStyle='#bfb2c5';c.font='18px monospace';
      c.fillText('CENTRAL BOND',55,479);
      for(let i=0;i<6;i++){
        const y=228+i*43;
        c.strokeStyle='#45445d';c.lineWidth=1;c.beginPath();c.moveTo(671,y);c.lineTo(1205,y);c.stroke();
      }
      c.strokeStyle='#9d91b5';c.lineWidth=2.25;c.beginPath();c.moveTo(673,205);c.lineTo(673,443);c.lineTo(1205,443);c.stroke();
      c.strokeStyle='#e7c095';c.lineWidth=4;c.beginPath();
      for(let i=0;i<=520;i++){
        const u=i/520,a=u*Math.PI*2;
        const y=373-49*Math.cos(3*a)-18*Math.cos(a);
        if(!i)c.moveTo(678+i,y);else c.lineTo(678+i,y);
      }
      c.stroke();c.fillText('ILLUSTRATIVE ENERGY PROFILE',669,176);c.fillText('DIHEDRAL ANGLE',855,489);
    });
    boxAt(w+.09,hg+.09,.105,mullion,x,y,z);
    boxAt(w+.02,hg+.02,.036,darkSteel,x,y,z+.063);
    boxAt(.91,.22,.025,soft,x,y-.61,z-.062);
    const screen=plane(w,hg,flat(0xffffff,{map,toneMapped:false}),x,y,z+.087,fixed);
    screen.name='Computation room shared display';
    for(const dx of [-.045,.045])boxAt(.023,.013,.011,opal,x+w/2-.16+dx,y-hg/2-.025,z+.085);
  }
  function discussionTable(x,z,width){
    boxAt(width,.056,.64,wood,x,upper+.767,z);
    boxAt(width-.012,.017,.633,soft,x,upper+.738,z);
    boxAt(width-.12,.092,.036,mullion,x,upper+.655,z+.233);
    for(const d of [-1,1])for(const s of [-1,1]){
      const legX=x+d*(width*.5-.11),legZ=z+s*.252;
      boxAt(.037,.716,.043,mullion,legX,upper+.36,legZ);
      boxAt(.049,.018,.053,darkSteel,legX,upper+.009,legZ);
    }
    boxAt(.265,.025,.203,wood,x+.27,upper+.817,z+.041);
    boxAt(.246,.013,.185,bone,x+.27,upper+.832,z+.041);
    boxAt(.188,.011,.018,lilac,x+.271,upper+.846,z+.109);
    boxAt(.210,.032,.154,base,x-.49,upper+.817,z-.079);
  }
  function stair(s){
    const width=s.x1-s.x0,cx=(s.x0+s.x1)/2;
    const run=Math.abs(s.bottom-s.top)/s.steps,dir=Math.sign(s.bottom-s.top),rise=(upper-lower)/s.steps;
    for(let i=0;i<s.steps;i++){
      const z=s.top+(i+.5)*run*dir,y=upper-(i+.5)*rise;
      boxAt(width-.035,.162,run+.025,base,cx,y-.084,z);
      boxAt(width-.041,.034,run*.91,soft,cx,y-.009,z);
      boxAt(width-.11,.013,.028,silver,cx,y+.013,z-dir*(run*.5-.017));
    }
    const end=s.bottom,start=s.top;
    for(const x of [s.x0,s.x1]){
      cross(Math.min(start,end)-.02,Math.max(start,end)+.08,x,lower,pale,upper-lower+head);
      const railX=x+(x===s.x0?.09:-.09);
      rod([railX,stairHeight(s,start)+.94,start],[railX,stairHeight(s,end)+.94,end],.029,steel,fixed);
      for(let i=1;i<s.steps;i+=6){
        const z=start+(end-start)*i/s.steps,y=stairHeight(s,z);
        boxAt(.063,.043,.13,darkSteel,x+(x===s.x0?.073:-.073),y+.84,z);
        rod([railX,y+.83,z],[railX,y+.94,z],.018,steel,fixed);
      }
    }
    ceiling(s.x0,s.x1,Math.min(start,end),Math.max(start,end),upper+head);
    for(const u of [.2,.66]){
      const z=start+(end-start)*u,y=stairHeight(s,z);
      sign(u<.5?'02':'01',s.id==='west'?'WEST STAIR':'EAST STAIR',s.x0+.073,y+1.62,z,Math.PI/2,.61);
    }
    lum(cx,upper+head,s.top+dir*.88,.87);
    detailLight(cx,(upper+lower)*.5+2,s.top+dir*2.8,0xbdb1eb,3);
  }

  // Continuous public gallery: no teleport or camera change at Room 03.
  paving(5.17,20.2,2.42,6.18,upper);ceiling(5.045,20.2,2.42,6.18);
  along(5.10,11.22,2.42);doorway(11.22,12.08,2.42);along(12.08,service.partition,2.42);
  const [eastDoorL,eastDoorR]=L.eastStair.upperFlight;
  doorway(service.partition,service.east,2.42);
  along(16.87,eastDoorL,2.42);doorway(eastDoorL,eastDoorR,2.42);along(eastDoorR,20.2,2.42);
  cross(2.42,3.25,20.2);
  for(const [a,c] of [[3.25,4.66],[4.68,6.18]]){
    // The end-of-gallery glazing gives the player a visible destination.
    boxAt(.13,.82,c-a,pale,20.2,upper+.41,(a+c)/2);
    boxAt(.13,.61,c-a,pale,20.2,upper+head-.305,(a+c)/2);
    const p=plane(c-a,1.79,glass,20.2,upper+1.72,(a+c)/2,fixed);p.rotation.y=-Math.PI/2;
    for(const zz of [a,c])boxAt(.23,1.86,.060,mullion,20.18,upper+1.72,zz);
  }
  // A suspended ash canopy softens the long gallery, with thin warm strips
  // offset from its ribs. The end glazing is still the corridor focal point.
  for(const [a,b] of [[5.55,10.80],[11.40,15.65],[16.70,19.65]]){
    boxAt(b-a,.039,2.03,indigo,(a+b)/2,upper+head-.045,4.46);
    const n=Math.floor((b-a)/.235);
    for(let j=0;j<n;j++)boxAt(.041,.065,1.97,j%5===0?ashEdge:ash,a+.13+j*.235,upper+head-.102,4.46);
    for(const z of [3.53,5.39])railLamp((a+b)/2,z,b-a-.20,false,upper+head-.144);
  }
  for(const [a,b] of [[7.18,10.97],[12.28,13.64],[16.97,eastDoorL-.12]]){
    if(b-a>.16)paneling(a,b,2.489,upper+1.08,upper+2.54,true);
  }
  // Shallow accent band at the end of the gallery, not across its window.
  paneling(17.16,19.98,6.108,upper+.22,upper+.72,false,-1);
  boxAt(3.03,.021,.040,brass,18.51,upper+.79,6.075);
  detailLight(7.3,2.88,4.56,0xe8d7f1,3.7);detailLight(13.0,2.86,4.52,0xe7d6ca,4.5);detailLight(18.45,2.88,4.75,0xf5d8c0,4.7);
  // A shallow wall-mounted coat panel, not freestanding furniture.
  boxAt(1.63,2.48,coatMount.depth,wood,coatMount.x,1.55,coatMount.boardZ);
  for(const side of [-1,1])boxAt(.028,2.48,.036,mullion,coatMount.x+side*.815,1.55,coatMount.boardZ+.015);
  boxAt(1.65,.033,.060,mullion,coatMount.x,2.79,coatMount.boardZ+.001);
  sign('West stair','',7.40,2.46,6.06,Math.PI,.65);
  sign('East stair','',(eastDoorL+eastDoorR)/2,2.46,2.51,0,.65);
  detailLight(9.88,lower+3.02,8.35,0xffc289,5.7);

  // The full short leg joins the wider rear run without floor gaps.
  const {west:walkMin,east:walkMax,north,rooms,partition,prepDoor,instrumentsDoor}=service;
  for(const [a,c,n,s] of [[walkMin,walkMax,north,rooms],[walkMin,8.96,rooms,2.42],
    [8.96,partition,rooms,2.42],[partition,walkMax,rooms,2.42]]){
    paving(a,c,n,s,upper,0xb0a7b5);ceiling(a,c,n,s);
  }
  along(walkMin,walkMax,north);
  cross(north,-1.53,walkMin);cross(rooms,2.42,8.96);
  cross(north,L.lift.z0,walkMax);
  // Preserve the preparation hatch and the two room thresholds.
  along(walkMin,prepDoor[0],-1.53);
  cross(-1.53,rooms,prepDoor[0]);
  doorway(...prepDoor,rooms);along(prepDoor[1],instrumentsDoor[0],rooms);
  doorway(...instrumentsDoor,rooms);along(instrumentsDoor[1],partition,rooms);
  cross(rooms,2.42,partition);
  const corridorZ=(north+rooms)*.5,corridorX=(partition+walkMax)*.5;
  for(const x of [6.06,8.77,11.43,14.13])lum(x,upper+head,corridorZ,.81);
  lum(corridorX,upper+head,.84,.63);
  detailLight(9.8,2.75,corridorZ,0xe4d6df,3.0);
  sign('Service','',corridorX,2.46,2.51,0,.57);
  sign('Prep','',6.57,2.43,rooms-.078,Math.PI,.52);
  sign('Instruments','',10.93,2.43,rooms-.078,Math.PI,.59);
  sign('Instruments','',11.67,2.43,2.51,0,.59);
  // Preparation and instrument furnishings are part of the building, not
  // new chemistry controls; actual sample interaction stays in Room 03.
  for(const [x,z,d] of [[5.63,.61,2.53],[9.58,.67,2.70]]){
    boxAt(.53,.77,d,soft,x,upper+.39,z);
    boxAt(.59,.041,d+.06,base,x,upper+.803,z);
    boxAt(.554,.015,d+.043,steel,x,upper+.78,z);
    boxAt(.031,.116,d+.015,mullion,x-.262,upper+.888,z);
    boxAt(.471,.105,d-.013,darkSteel,x,upper+.061,z);
    for(const u of [-.77,0,.77]){
      boxAt(.015,.51,.64,bone,x+.267,upper+.40,z+u);
      boxAt(.034,.041,.185,steel,x+.282,upper+.54,z+u);
    }
  }
  // Distinct materials: light, wipeable prep counter on the left;
  // heavier graphite instruments and amber toe light on the right.
  for(const [x,z] of [[6.41,.34],[11.39,.22]])railLamp(x,z,1.26);
  for(const [x,z,w] of [[5.94,.61,2.44],[9.89,.67,2.60]]){
    boxAt(.033,.128,w,clay,x,upper+.908,z);
    boxAt(.039,.021,w-.06,guideWarm,x+.024,upper+.835,z);
  }
  for(const [x,z] of [[9.56,1.23],[9.58,.74],[9.57,.22]]){
    boxAt(.34,.181,.36,indigo,x,upper+.920,z);
    boxAt(.284,.114,.339,mullion,x+.018,upper+.957,z);
    boxAt(.009,.039,.19,illuminatedTrace,x+.164,upper+.982,z);
    for(const u of [-.081,.081])boxAt(.018,.019,.043,brass,x+.184,upper+.925,z+u);
  }
  for(const [z,h] of [[-.22,.152],[.09,.229],[.50,.181],[1.10,.128]]){
    const x=5.64;
    tube(.086,h,lavender,x,upper+.824+h*.5,z,fixed,false,20,.09);
    tube(.057,.025,steel,x,upper+.824+h+.013,z,fixed,false,20);
  }
  // Give the sightline through the hatch something physical to land on.
  // The cabinetry and its stored glassware sit against the far wall, well
  // behind the two handoff slots and clear of the prep-room walking lane.
  const prepCabinet=new T.Group();prepCabinet.name='Preparation room glassware shelving';
  prepCabinet.position.set(8.63,upper,.15);root.add(prepCabinet);
  const sh=(w,h,d,m,x,y,z)=>boxAt(w,h,d,m,x,y,z,prepCabinet);
  sh(.48,.94,2.00,soft,0,.50,0);
  sh(.57,.062,2.07,base,-.023,.995,0);
  sh(.058,1.13,2.03,wood,.235,1.575,0);
  for(const dz of [-1.008,1.008])sh(.38,1.13,.042,mullion,.023,1.58,dz);
  for(const dy of [1.34,1.83,2.135])sh(.40,.037,2.02,steel,.029,dy,0);
  for(let j=0;j<5;j++){
    const z=-.78+j*.37;
    sh(.024,.578,.337,bone,-.255,.58,z);
    sh(.038,.034,.141,steel,-.271,.748,z);
    const bottle=std(j===1||j===3?0xb5a6c5:0xafc0c4,.15,.52);
    tube(.077,.15+j%2*.034,bottle,-.044,1.435,z,prepCabinet,false,20);
    tube(.038,.035,j%2===1?lavender:steel,-.044,1.533+j%2*.01,z,prepCabinet,false,17);
    if(j%2===0){
      sh(.179,.093,.17,orange,-.022,1.91,z);
      sh(.184,.018,.18,steel,-.022,1.968,z);
    }
  }
  sh(.045,.022,1.83,mullion,-.183,1.801,0);
  sh(.027,.011,1.77,opal,-.187,1.786,0);
  for(const z of [-.82,-.21,.42,.83]){
    sh(.014,.093,.022,mullion,.187,1.725,z);
    sh(.043,.013,.026,steel,.176,1.814,z);
  }
  detailLight(7.77,2.54,.23,0xffe8cc,5);
  detailLight(11.9,2.85,.58,0xcfc8f0,3);
  const instrumentStorage=mountInstrumentLockers(h,root,upper,partition-.33);
  // Recessed service plates and a wall-mounted equipment inventory keep
  // the work aisle clear, with no extra loose objects to mistake for tools.
  const inventory=new T.Group();
  inventory.name='Instrument room inventory rail';
  root.add(inventory);
  boxAt(.035,.075,.98,mullion,9.035,1.659,.71,inventory);
  for(const [j,z] of [.38,.70,1.02].entries()){
    boxAt(.039,.274,.258,steel,9.048,1.477,z,inventory);
    const card=plane(.216,.210,flat(j===1?0xc5b0d4:0xd3c5be),9.069,1.485,z,inventory);
    card.rotation.y=Math.PI/2;
    for(let r=0;r<3;r++)boxAt(.006,.007,.09+r*.021,mullion,9.071,1.521-r*.034,z,inventory);
  }
  for(const z of [.58,1.43]){
    boxAt(.035,.103,.157,steel,partition-.084,upper+.524,z,inventory);
    for(const zz of [z-.035,z+.035])boxAt(.003,.024,.014,charcoal,partition-.103,upper+.527,zz,inventory);
  }

  // Two dry rooms; glazing faces outside rather than a service passage.
  along(5.18,6.12,6.18);doorway(6.14,8.66,6.18);along(8.67,9.98,6.18);
  doorway(9.98,11.06,6.18);along(11.06,14.63,6.18);
  doorway(14.63,15.90,6.18);along(15.90,20.2,6.18);
  for(const [a,c] of [[8.79,12.62],[12.62,20.20]]){
    paving(a,c,6.18,10.68,upper,0xbab4c2);ceiling(a,c,6.18,10.68);
    cross(6.18,10.68,c);
    along(a,a+.27,10.68);glazing(a+.27,c-.30,10.68);along(c-.30,c,10.68);
  }
  cross(6.18,10.68,8.79);
  sign('Discussion','',10.51,2.44,6.10,Math.PI,.65);
  sign('Computation','',15.27,2.44,6.10,Math.PI,.67);
  boxAt(2.82,.118,.62,wood,10.64,upper+.748,9.96);
  for(const x of [9.41,11.85])boxAt(.059,.74,.54,mullion,x,upper+.366,9.96);
  // Discussion room: tactile material and a quieter wall for notebooks;
  // everything on the floor remains in the existing furniture band.
  insetTextile(2.74,1.48,10.58,8.41,'#706473','#b3a5ab','Discussion inset textile');
  chamberPanel(11.82,6.273,'discussion',1.40);
  sciencePrint(11.82,6.376);
  paneling(9.00,9.79,6.273,upper+1.01,upper+2.72,true);
  notebookStack(9.77,upper+.827,9.89,.29);
  notebookStack(11.50,upper+.827,9.91,.24);
  upholstery(10.65,10.25);
  railLamp(10.68,8.29,2.66);
  detailLight(10.60,2.68,8.64,0xf3cfb9,5.2);

  // Computation room: one shared focal screen with writing benches.
  // Its furniture band stops well behind the navigable central floor.
  boxAt(4.09,1.74,.041,mineral,17.94,upper+1.83,6.267);
  for(const [a,b] of [[16.06,16.38],[19.49,20.08]])paneling(a,b,6.27,upper+.79,upper+2.73,true);
  sharedDisplay(17.94,6.304);
  insetTextile(5.72,1.96,16.48,8.22,'#5b586d','#a99eaf','Computation mineral textile');
  discussionTable(14.74,9.79,2.45);
  discussionTable(17.98,9.79,2.80);
  for(const [j,x] of [14.03,15.45,17.20,18.77].entries()){
    upholstery(x+.056,10.24);
    notebookStack(x-.15,upper+.816,9.86,.25);
    const page=boxAt(.27,.006,.19,paperWarm,x+.15,upper+.81,9.83);page.rotation.y=j%2?.11:-.07;
    boxAt(.16,.011,.012,brass,x+.19,upper+.817,9.765).rotation.y=.14;
  }
  for(const z of [7.44,8.75])railLamp(16.38,z,5.72);
  detailLight(17.92,2.66,6.95,0xdad2f2,3.4);
  // Batch the floor shade so hall and workroom surfaces retain depth
  // without adding a moving shadow light to each ceiling fixture.
  h.shadeFloor?.(root,upper+.001,[
    [5.63,.61,.88,2.71],[9.58,.67,.86,2.92],[8.63,.15,.79,2.27],
    ...[-.18,.72,1.62].map(z=>[partition-.33,z,.85,.99]),
    [9.41,9.96,.39,.77],[11.85,9.96,.39,.77],
    ...[13.71,15.79,16.70,19.20].map(x=>[x,9.79,.54,.85])
  ]);
  // Warm stair landing accents are set *on the gallery faces*, never in the
  // cutout or across the switches that steer the L stair.
  for(const x of [eastDoorL-.12,eastDoorR+.12]){
    boxAt(.054,2.15,.046,ashEdge,x,upper+1.13,2.497);
    boxAt(.019,1.76,.016,guideWarm,x,upper+1.24,2.524);
  }
  for(const x of [6.03,8.77]){
    boxAt(.054,2.12,.057,ashEdge,x,upper+1.11,6.091);
    boxAt(.019,1.76,.015,guideWarm,x,upper+1.24,6.057);
  }
  detailLight(15.82,2.93,8.42,0xd4cff8,3.3);

  // The east stair folds over a landing and opens directly into both
  // lobbies. The west stair keeps its independent exterior route.
  mountEastStair(h,root,L);
  stair(L.westStair);
  paving(6.15,8.65,13.05,13.22,lower);
  doorway(6.15,8.65,13.17,lower);
  sign('EXIT','CAMPUS WALK',7.42,lower+2.44,13.08,Math.PI,.73);
  paving(6.13,23.03,13.22,14.54,lower,0xaaa1aa);
  paving(20.28,23.03,6.18,13.22,lower,0xaaa1aa);
  const soil=std(0x393843,0,.96),bush=std(0x645a79,.04,.94);
  range(4.94,23.80,14.57,16.7,lower-.065,.17,soil);
  range(8.78,20.18,10.69,13.18,lower-.073,.17,soil);
  for(let i=0;i<13;i++){
    const at=6.7+i*1.19, z=15.02+(i%3)*.31;
    const orb=new T.Mesh(new T.DodecahedronGeometry(.30+(i%3)*.047,0),bush);
    orb.position.set(at,lower+.17,z);orb.scale.set(1.35,.79,.95);fixed.add(orb);
  }

  // Buffer small trim, mullions and steps by material. This keeps the
  // detailed wing cheap even while the original interactive lab is open.
  const groups=new Map();
  for(const m of [...fixed.children]){
    if(!m.isMesh||Array.isArray(m.material)||m.material.transparent||m.material.map||!m.geometry.index)continue;
    let list=groups.get(m.material);
    if(!list){list=[];groups.set(m.material,list);}
    list.push(m);
  }
  for(const [material,list] of groups){
    if(list.length<6)continue;
    const pieces=list.map(m=>{
      m.updateMatrix();
      return m.geometry.clone().applyMatrix4(m.matrix);
    });
    const merged=mergeGeometries(pieces,false);
    for(const part of pieces)part.dispose();
    if(!merged)continue;
    fixed.remove(...list);fixed.add(new T.Mesh(merged,material));
  }
  const {outerEast,entryZ}=L;
  const groundEntry=mountBuildingEntry({...h,campusDay},root,L);
  const liftSkin=std(0x776e64,.54,.36);
  const sliders=(width,y,z,g,glazed=false)=>{
    const parts=[-1,1].map(s=>{
      const leaf=new T.Group();g.add(leaf);
      for(const rail of [-1,1]){
        boxAt(width*.045,2.10,.063,mullion,width*.222*rail,1.07,0,leaf);
        boxAt(width*.48,.118,.063,mullion,0,1.07+rail*.992,0,leaf);
      }
        if(glazed)plane(width*.37,1.74,h.glazing?.("entry")??glass,0,1.10,.039,leaf);
      else boxAt(width*.46,1.93,.046,liftSkin,0,1.085,0,leaf);
      boxAt(.055,1.89,.078,steel,-s*width*.12,1.07,.001,leaf);
      boxAt(width*.40,.036,.076,steel,0,1.13,0,leaf);return leaf;
    });
    const slide=fraction=>parts.forEach((leaf,i)=>leaf.position.set((i*2-1)*(width*.245+fraction*width*.466),y,z));
    slide(0);
    return slide;
  };
  const entry=new T.Group();entry.position.set(outerEast,lower,entryZ);entry.rotation.y=Math.PI/2;root.add(entry);
  const entrySlide=sliders(1.35,0,0,entry,true);
  let entryFraction=0;
  const lc=L.lift;
  const shaft=new T.Group();root.add(shaft);
  // Two physical landings on the same shaft, and one moving cabin.
  for(const x of [lc.x0-.055,lc.x1+.14])cross(lc.z0,lc.z1,x,lower,mullion,upper-lower+head);
  along(lc.x0-.24,lc.x1+.19,lc.z0,lower,mullion,upper-lower+head);
  const liftSign=[1,2].map(n=>sign('Lift · 0'+n,'',lc.cx,(n===1?lower:upper)+2.45,lc.z1+.076,0,.62));
  const cabin=new T.Group();root.add(cabin);
  cabin.position.set(lc.cx,upper,lc.cz);
  const liftW=lc.x1-lc.x0,liftD=lc.z1-lc.z0;
  const gateSlides=[1,2].map(n=>{
    const y=n===1?lower:upper;
    for(const x of [lc.x0-.035,lc.x1+.035])boxAt(.079,2.29,.17,steel,x,y+1.15,lc.z1);
    boxAt(liftW+.15,.077,.17,steel,lc.cx,y+2.29,lc.z1);
    boxAt(liftW,.152,.099,soft,lc.cx,y+2.207,lc.z1-.034);
    boxAt(liftW,.91,.115,soft,lc.cx,y+2.745,lc.z1);
    // Each slider animates in its doorway's own coordinate frame, so
    // neither level can place a door leaf at the Room 03 world origin.
    const landing=new T.Group();landing.name='Lift landing '+n;
    landing.position.set(lc.cx,y,lc.z1);root.add(landing);
    return sliders(liftW,0,0,landing);
  });
  boxAt(liftW,.105,liftD,pale,0,-.052,0,cabin);
  boxAt(liftW,.105,liftD,mullion,0,2.18,0,cabin);
  boxAt(liftW,.029,.49,opal,0,2.113,0,cabin);
  for(const x of [-liftW/2,liftW/2])boxAt(.059,2.18,liftD,bone,x,1.09,0,cabin);
  boxAt(liftW,2.18,.059,soft,0,1.09,-liftD/2,cabin);
  boxAt(liftW-.17,.040,.080,steel,0,1.02,-liftD/2+.12,cabin);
  const panelMat=std(0x343341,.40,.44),called=flat(0xcab7e1);
  const controls=[];
  for(const n of [1,2]){
    const y=n===1?lower:upper;
    const cx=lc.x0-.125,cz=lc.z1+.112;
    boxAt(.154,.244,.048,panelMat,cx,y+1.19,cz);
    const button=boxAt(.079,.093,.042,called,cx,y+1.19,cz+.043);
    controls.push({floor:n,inside:false,mesh:button});
  }
  const carButtons=[2,1].map((level,i)=>{
    const x=-liftW/2+.063,y=1.31-i*.224,z=.354;
    boxAt(.045,.192,.267,panelMat,x,y,z,cabin);
    const p=sign('0'+level,level===2?'LAB':'LOBBY',x+.032,y,z,Math.PI/2,.237,cabin);
    controls.push({floor:level,inside:true,mesh:p});return p;
  });
  const status={floor:2,target:2,y:upper,door:0,moving:false,rider:false};
  let trip=null,keepOpen=0;
  const toward=(value,target,dt,speed)=>value+Math.sign(target-value)*Math.min(Math.abs(target-value),dt*speed);
  const smooth=t=>t*t*(3-2*t);
  function act(floor,position,now){
    if(status.moving||floor!==1&&floor!==2)return false;
    const zone=elevatorZone(position);
    if(!zone)return false;
    if(zone.inside&&status.floor===zone.floor&&status.floor!==floor){
      trip={from:status.y,to:floor===1?lower:upper,at:now+520,floor,rider:true};
    }else if(!zone.inside&&status.floor!==zone.floor&&floor===zone.floor){
      trip={from:status.y,to:floor===1?lower:upper,at:now+520,floor,rider:false};
    }else if(status.floor===floor){keepOpen=now+3600;return true;}
    else return false;
    status.target=floor;status.moving=true;status.rider=trip.rider;return true;
  }
  function frame(active,position,now,gap,reduced){
    root.visible=active;
    if(!active){
      entryFraction=0;keepOpen=0;trip=null;status.floor=status.target=2;status.y=upper;status.moving=status.rider=false;status.door=0;
      return {moving:false};
    }
    const dt=Math.min(75,Math.max(0,gap));
    const gateNear=position.y<L.eye+upper-2.0&&Math.abs(position.x-L.outerEast)<(entryFraction>.04?1.62:1.10)&&Math.abs(position.z-entryZ)<(entryFraction>.04?.99:.70);
    const entryTarget=gateNear?1:0;
    entryFraction=reduced?entryTarget:toward(entryFraction,entryTarget,dt,.0038);
    entrySlide(entryFraction);
    let rideY;
    if(trip&&now>=trip.at){
      const u=T.MathUtils.clamp((now-trip.at)/(reduced?780:2210),0,1);
      status.y=T.MathUtils.lerp(trip.from,trip.to,smooth(u));
      if(trip.rider)rideY=status.y+L.eye;
      if(u>=1){
        status.floor=trip.floor;trip=null;status.moving=status.rider=false;keepOpen=now+3500;
      }
    }
    const zone=elevatorZone(position);
    // Keep both doors open for a person standing in the threshold. The
    // call timeout should never shut a door during a slow approach or exit.
    const stay=zone?.floor===status.floor&&(zone.inside||
      status.door>.10&&position.z<=lc.z1+.32&&Math.abs(position.x-lc.cx)<.78);
    const doorTarget=!status.moving&&(keepOpen>now||stay)?1:0;
    status.door=reduced?doorTarget:toward(status.door,doorTarget,dt,.0031);
    gateSlides.forEach((f,i)=>f(i+1===status.floor?status.door:0));
    cabin.position.y=status.y;
    const delay=keepOpen>now&&!stay;
    return {moving:!!trip||delay||Math.abs(doorTarget-status.door)>.001||Math.abs(entryTarget-entryFraction)>.001,rideY};
  }
  function pick(ray,position){
    const zone=elevatorZone(position);
    if(!zone||status.moving)return null;
    const targets=controls.filter(c=>zone.inside?c.inside:!c.inside&&c.floor===zone.floor);
    const hit=ray.intersectObjects(targets.map(c=>c.mesh),false)[0];
    return hit&&hit.distance<2.60?targets.find(t=>t.mesh===hit.object)?.floor:null;
  }
  return {frame,pick,act,status,instrumentStorage,setHigh:groundEntry.setHigh,
    setLighting:mode=>{campusDay.value=mode==='daylight'?1:0;groundEntry.setLighting(mode);},entryOpen:()=>entryFraction>.76,zone:elevatorZone};
}
