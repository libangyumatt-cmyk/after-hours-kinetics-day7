import * as T from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/geometry-utils.js';
import {turnHead,limitTilt,stepInLab,bench,floorY,standingY,enterStandingView,walkScene,canWalk,attachWalkControls,bindContact} from './lab-walk.js?v=122';
import {tubeX,nearestTube,tubeSize,vialSize,mouth,fillHeight} from './bench-vessels.js?v=79';
import {glassObserver} from './glass-reading.js?v=104';
import {pouringWater} from './pouring-water.js?v=103';
import {homes,assembly,mountBench,worktopAt,firstContact,clearLeads} from './bench-placement.js?v=122';
import {bindGlass,bindScoop,glassPicker,projectedGlass,slideTarget} from './glass-gestures.js?v=122';
import {anchor,connectReader} from './bench-anchors.js?v=95';
import {buildExterior,courtyardWindow} from './exterior.js?v=6';
import {buildSunlight,lightingMode,setDaylightFill} from './daylight.js?v=94';
import {buildServiceRoom,mountWallNotes} from './service-room.js?v=120';
import {counterTools} from './counter-tools.js?v=107';
import {showResidue} from './glass-residue.js?v=108';
import {scoopRig} from './scoop-rig.js?v=102';
import {buildAisleFurniture,shelfAt} from './aisle-furniture.js?v=97';
import {eastWall} from './stock-shelves.js?v=129';
import {mountStockroom} from './stockroom.js?v=129';
import {mountSchedule} from './wall-schedule.js?v=130';
import {buildVis} from './vis-scene.js?v=130.1';

const by=id=>document.getElementById(id);
const stage=by('stage');
const V=(x,y,z)=>new T.Vector3(x,y,z);
let renderer;
try{renderer=new T.WebGLRenderer({antialias:stage.clientWidth>720,powerPreference:'high-performance'});}
catch(e){by('renderer-note').textContent='3D is not available in this browser. The experiment controls still work.';by('look-help').hidden=true;window.afterHours?.graphicsFallback();}
if(renderer)makeRoom(renderer);

function makeRoom(renderer){
  const world=new T.Scene();
  world.background=new T.Color(0x141320); world.fog=new T.Fog(0x191824,10,21);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));
  renderer.domElement.tabIndex=0;
  renderer.domElement.setAttribute('aria-label','Interactive 3D lab.');
  stage.insertBefore(renderer.domElement,by('fallback')); by('fallback').hidden=true;
  let seed=4973;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)>>>8)/16777216;
  function tex(w,h,paint){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d');paint(ctx,w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());return map;
  }
  function grain(g,w,h,spread=10,alpha=.16){
    const d=g.getImageData(0,0,w,h);
    for(let i=0;i<d.data.length;i+=4){
      const n=(random()-.5)*spread;
      for(let j=0;j<3;j++)d.data[i+j]+=n;
    }g.putImageData(d,0,0);
    g.globalAlpha=alpha;
    for(let j=0;j<w*h/190;j++){
      g.fillStyle=random()>.64?'#abb1c2':'#17212b';g.fillRect(random()*w,random()*h,1+random()*2,1);
    }g.globalAlpha=1;
  }
  const std=(c,metalness=0,roughness=.72,opts={})=>new T.MeshStandardMaterial({color:c,metalness,roughness,...opts});
  const flat=(c,opts={})=>new T.MeshBasicMaterial({color:c,...opts});
  const bone=std(0xbebdc2,.13,.53), charcoal=std(0x272630,.18,.55), black=std(0x1a1b25,.17,.67);
  const steel=std(0x8892a2,.72,.31), silver=std(0xc4c3cb,.52,.28), darkSteel=std(0x494955,.54,.38);
  const gray=std(0x767783,.22,.68), lilac=std(0xae99c4,.37,.33), soft=std(0x454151,.06,.76);
  const amberEmit=std(0xf0d9ad,0,.45,{emissive:0xffd0a4,emissiveIntensity:1.35});
  const status=flat(0xbdd5cd), hush=flat(0xac9ac2), on=flat(0xf5ce94), dark=flat(0x0c0e22);
  const ambient=new T.HemisphereLight(0xc6c7e7,0x77717d,1.74);world.add(ambient);
  const key=new T.SpotLight(0xffe3be,34,8,0.88,.7,1.9);
  key.position.set(-.45,2.55,.16);key.target.position.set(-.08,1,.46);
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00042;key.shadow.normalBias=.014;key.shadow.camera.near=.28;key.shadow.camera.far=7;
  world.add(key,key.target);
  const fill=new T.DirectionalLight(0xc7c4eb,1.18);fill.position.set(2.6,3.8,5);world.add(fill);
  const cool=new T.PointLight(0xbaacdf,11,8,2);cool.position.set(-2.63,2.98,-1.7);world.add(cool);
  const rt=new T.PointLight(0xb1ced3,4,6,2);rt.position.set(3.4,2.55,-1.0);world.add(rt);
  const env=tex(256,128,(g,w,h)=>{
    const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#a1a0bb');bg.addColorStop(.49,'#383442');bg.addColorStop(1,'#1d2025');g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.fillStyle='#e5ded6';g.fillRect(17,22,54,10);g.fillRect(107,29,13,36);g.fillStyle='#af9cd2';g.fillRect(187,33,42,19);
  });env.mapping=T.EquirectangularReflectionMapping;world.environment=env;world.environmentIntensity=.70;
  function put(geom,mat,x,y,z,parent=world,shadow=true){
    const mesh=new T.Mesh(geom,mat);mesh.position.set(x,y,z);mesh.castShadow=shadow;mesh.receiveShadow=shadow;parent.add(mesh);return mesh;
  }
  const bgCache=new Map();
  function box(w,h,d,m,x,y,z,g=world,sh=true){
    const id=[w,h,d].join(',');if(!bgCache.has(id))bgCache.set(id,new T.BoxGeometry(w,h,d));
    return put(bgCache.get(id),m,x,y,z,g,sh);
  }
  function tube(r,h,m,x,y,z,g=world,sh=true,seg=28,r2=r){
    return put(new T.CylinderGeometry(r,r2,h,seg),m,x,y,z,g,sh);
  }
  function rod(a,b,r,m,g=world){
    const va=V(...a),vb=V(...b),d=vb.clone().sub(va),mid=va.clone().add(vb).multiplyScalar(.5);
    const o=tube(r,d.length(),m,...mid.toArray(),g);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;
  }
  const sphere=(r,m,x,y,z,g=world,sh=true)=>put(new T.SphereGeometry(r,16,12),m,x,y,z,g,sh);
  function ring(r,w,m,x,y,z,g=world){const o=put(new T.TorusGeometry(r,w,9,40),m,x,y,z,g,false);o.rotation.x=-Math.PI/2;return o;}
  function plane(w,h,m,x,y,z,g=world){return put(new T.PlaneGeometry(w,h),m,x,y,z,g,false);}
  function labelTexture(title,sub='#',color='#ddd8da',paper='#232431'){
    return tex(512,132,(g,w,h)=>{
      g.fillStyle=paper;g.fillRect(0,0,w,h);g.strokeStyle='#ad9fb2';g.globalAlpha=.52;g.lineWidth=2;g.strokeRect(4,4,w-8,h-8);g.globalAlpha=1;
      g.fillStyle=color;g.font='700 48px monospace';g.fillText(title,19,63);
      if(sub!=='#'){g.fillStyle='#c2bac8';g.font='500 22px monospace';g.fillText(sub,21,105);}
    });
  }
  const label=(w,h,title,sub,color,paper,x,y,z,g)=>plane(w,h,new T.MeshBasicMaterial({map:labelTexture(title,sub,color,paper)}),x,y,z,g);
  const benchTop=tex(512,256,(g,w,h)=>{
    g.fillStyle='#33313b';g.fillRect(0,0,w,h);grain(g,w,h,29,.12);
    g.globalAlpha=.075;g.strokeStyle='#b9abba';for(let j=0;j<89;j++){const x=random()*w,y=random()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+2+random()*25,y+(random()-.5)*3);g.stroke();}
    g.globalAlpha=1;g.strokeStyle='#6c606d';g.lineWidth=.5;g.beginPath();g.ellipse(177,151,15,14,0,0,2*Math.PI);g.stroke();
  });
  const floorMap=tex(256,256,(g,w,h)=>{
    g.fillStyle='#494751';g.fillRect(0,0,w,h);grain(g,w,h,25,.1);g.strokeStyle='#22232d';g.lineWidth=5;g.strokeRect(0,0,w,h);
    g.strokeStyle='#65606b';g.lineWidth=1;g.strokeRect(3,3,w-6,h-6);
  });floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;floorMap.repeat.set(13,12);
  const wallMap=tex(128,128,(g,w,h)=>{
    g.fillStyle='#777780';g.fillRect(0,0,w,h);grain(g,w,h,18,.09);
    g.strokeStyle='#45454e';g.lineWidth=2;g.strokeRect(0,0,w,h);
    g.strokeStyle='#8f8b94';g.lineWidth=1;g.strokeRect(2,2,w-4,h-4);
  });wallMap.wrapS=wallMap.wrapT=T.RepeatWrapping;wallMap.repeat.set(18,8);
  const wallMat=std(0x9893a5,.05,.88,{map:wallMap});
  const floor=plane(10.34,11.31,std(0x9c95ab,0,.9,{map:floorMap}),0,floorY,2.93);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  // The original high sill hid the skyline from standing eye level.
  const {x:winX,z:wz,bottom:frameBot,top:frameTop,width}=courtyardWindow;
  const frameLeft=winX-width/2,frameRight=winX+width/2,winHeight=frameTop-frameBot;
  const winY=(frameBot+frameTop)/2;
  function backPanel(l,r,b,t){box(r-l,t-b,.18,wallMat,(l+r)/2,(b+t)/2,-2.79,world,false);}
  backPanel(-5.1,frameLeft,-.08,4.67);backPanel(frameRight,5.1,-.08,4.67);
  backPanel(frameLeft,frameRight,-.08,frameBot);backPanel(frameLeft,frameRight,frameTop,4.67);
  const outside=buildExterior();world.add(outside);
  const sideWall=std(0x626075,.08,.79);
  const eastInfill=eastWall({world,box},sideWall,charcoal);
  box(.15,4.75,11.33,sideWall,-5.09,2.3,2.88,world,false);
  box(.16,.14,11.28,charcoal,-5.09*.981,.08,2.90,world,false);
  box(10.19,4.75,.18,wallMat,0,2.3,8.44,world,false);
  box(10.17,.16,.15,darkSteel,0,.09,8.29,world,false);
  box(10.23,.13,11.41,std(0x92909a,.03,.81),0,4.69,2.87,world,false);
  const scenery={world,V,put,box,tube,rod,ring,plane,tex,label,std,flat,bone,charcoal,black,steel,silver,darkSteel,gray,lilac,soft};
  const equipment=buildServiceRoom(scenery);
  const doorWall=mountWallNotes(scenery,true,eastInfill);
  const storage=buildAisleFurniture(scenery),westDesk=storage.cases;
  const schedule=mountSchedule(scenery,[...LabCourseCore.days,CalendarInk.vis],doorWall);
  box(10.12,.17,.30,darkSteel,0,.1,-2.64,world,false);
  const railY=frameBot-.2;
  box(10.0,.08,.18,charcoal,0,railY,-2.64,world,false);
  for(let i=0;i<12;i++){box(.055,.06,.08,silver,-4.8+i*.85,railY+.03,-2.52,world,false);}
  for(const x of [frameLeft,winX,frameRight])box(.061,winHeight+.04,.20,darkSteel,x,winY,wz+.07);
  for(const y of [frameBot-.01,frameTop+.01])box(width+.11,.075,.20,darkSteel,winX,y,wz+.07);
  box(width+.3,.08,.37,gray,winX,frameBot-.06,wz+.11);
  const glassPane=plane(width-.02,winHeight-.04,flat(0x9eaccd,{transparent:true,opacity:.067,depthWrite:false}),winX,winY,wz+.013);
  const winGlint=plane(.021,winHeight-.19,flat(0xc6bada,{transparent:true,opacity:.22,depthWrite:false}),winX-.6,winY,wz+.136);winGlint.rotation.z=-.044;
  const hood=new T.Group();hood.position.set(2.95,1,-2.13);world.add(hood);
  // The underside is visible from the side aisle.
  box(1.94,1.02,1.00,charcoal,0,-.49,0,hood);
  for(const x of [-.48,.48]){
    box(.936,.85,.035,gray,x,-.445,.51,hood);
    box(.26,.032,.046,darkSteel,x,-.14,.54,hood);
  }
  box(2.0,.12,1.07,bone,0,.08,.0,hood);
  box(2.03,1.99,.10,gray,0,1.05,-.52,hood);
  box(.12,2.00,1.04,bone,-.98,1.04,0,hood);box(.12,2.00,1.04,bone,.98,1.04,0,hood);
  box(2.14,.29,1.07,charcoal,0,1.99,0,hood);
  box(1.9,.14,.04,steel,0,1.43,.51,hood);box(1.88,.06,.06,darkSteel,0,.51,.51,hood);
  box(1.83,.035,.07,flat(0xc6cede),0,1.82,.26,hood,false);
  plane(1.75,.83,flat(0xaba9c3,{transparent:true,opacity:.097,depthWrite:false,side:T.DoubleSide}),0,1.0,.52,hood);
  label(.43,.10,'VENT 03','EXTRACTION','#e5e0e7','#373845',.63,1.98,.543,hood);
  for(let i=0;i<11;i++)box(.08,.018,.02,darkSteel,-.78+i*.12,1.98,.551,hood);
  box(1.75,.05,.41,charcoal,0,.35,-.10,hood);
  for(let i=0;i<5;i++){
    let x=-.7+i*.26;tube(.081,.28,i%2?gray:soft,x,.51,-.24,hood);
    tube(.066,.071,steel,x,.686,-.24,hood);
  }
  const alcove=new T.Group();world.add(alcove);alcove.position.set(.25,1.0,-2.4);
  box(1.26,.07,.52,steel,0,1.4,.0,alcove);
  box(1.26,.07,.49,steel,0,.80,.0,alcove);
  for(const x of [-.57,.57])box(.08,1.70,.1,charcoal,x,1.02,-.10,alcove);
  for(let i=0;i<4;i++){box(.21,.24,.31,i%2?bone:soft,-.42+i*.25,.97,.04,alcove);box(.17,.022,.008,silver,-.42+i*.25,1.01,.20,alcove);}
  const table=new T.Group();world.add(table);
  const workSurface=std(0x9b94a7,.09,.63,{map:benchTop});
  const slab=[charcoal,charcoal,workSurface,black,charcoal,charcoal];
  // Trim only the unused corner behind the probe.
  for(const [left,rightEdge,back] of [[-bench.right,bench.cutX,bench.back],[bench.cutX,bench.right,bench.cutZ]]){
    box(rightEdge-left,.13,bench.front-back,slab,(left+rightEdge)/2,.994,(back+bench.front)/2,table);
  }
  box(7.48,.033,.024,darkSteel,0,1.053,1.612,table);
  box(7.26,.15,.13,black,0,.889,1.37,table);
  for(const x of [-3.42,3.42]){
    const rearLeg=(x>0?bench.cutZ:bench.back)+.2;
    for(const z of [rearLeg,1.36]){box(.132,.89,.13,darkSteel,x,.44,z,table);box(.19,.045,.18,black,x,.03,z,table);}
    box(.12,.10,1.36-rearLeg,black,x,.23,(rearLeg+1.36)/2,table);
  }
  box(1.51,.73,1.73,charcoal,-2.39,.445,.17,table);
  for(const yy of [.2,.428,.66]){
    box(1.42,.202,.030,gray,-2.39,yy,1.043,table);
    box(.55,.043,.071,darkSteel,-2.39,yy+.025,1.087,table);
    box(.16,.043,.01,bone,-2.94,yy-.041,1.062,table);
  }
  box(1.19,.66,1.24,black,2.51,.414,.305,table);
  label(.54,.115,'KINETICS','WORKSTATION 01','#d8cbdf','#30303c',-1.10,.89,1.445,table);

  const lamp=new T.Group();world.add(lamp);
  tube(.25,.059,darkSteel,-2.06,1.095,-.59,lamp);
  tube(.16,.035,steel,-2.06,1.142,-.59,lamp);
  rod([-2.06,1.15,-.59],[-2.06,2.34,-.59],.038,steel,lamp);
  sphere(.067,darkSteel,-2.06,2.34,-.59,lamp);
  rod([-2.06,2.34,-.59],[-1.5,2.64,-.43],.031,steel,lamp);
  rod([-1.5,2.64,-.43],[-.60,2.60,.08],.034,darkSteel,lamp);
  sphere(.052,steel,-1.5,2.64,-.43,lamp);
  rod([-.60,2.60,.08],[-.48,2.54,.16],.048,darkSteel,lamp);
  const shade=tube(.144,.16,charcoal,-.45,2.56,.16,lamp,true,36,.30);shade.rotation.z=.055;
  tube(.265,.012,amberEmit,-.454,2.475,.16,lamp,false,36);
  ring(.281,.014,steel,-.453,2.477,.16,lamp);
  const shadeGlow=tex(128,128,(g,w,h)=>{
    const gg=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);gg.addColorStop(0,'rgba(255,232,191,.50)');gg.addColorStop(.28,'rgba(250,218,193,.23)');gg.addColorStop(1,'rgba(218,200,246,0)');g.fillStyle=gg;g.fillRect(0,0,w,h);
  });
  const glow=new T.Sprite(new T.SpriteMaterial({map:shadeGlow,transparent:true,depthWrite:false,opacity:.34}));glow.position.set(-.454,2.45,.16);glow.scale.set(.74,.58,1);world.add(glow);

  const hits=[], anchors={}, react={},vials={},stockPoint={},scanHeads={};
  function hitbox(part,w,h,d,x,y,z,g=world){
    const o=box(w,h,d,new T.MeshBasicMaterial({visible:false}),x,y,z,g,false);o.userData.part=part;hits.push(o);
    const point=V(x,y+h*.37,z+d*.35);anchors[part]={group:g,point};
  }
  const {pieces,service,sink,instrument,cabinet,stream,screen:balanceScreen,accessories}=equipment;
  const {bin,grains,guardDoor,kit,stirrer,rodHome,paper,scoop,heap,jar,paperHome,jet,faucet,shield,stationery}=accessories;
  const auxiliary=counterTools(scenery,service,hitbox);
  const specs=Glassware.specs;
  for(const [id,{group,height}] of Object.entries(pieces)){
    group.userData.vessel=id;
    const width=Math.max(.14,specs[id].r*2);
    hitbox('glass:'+id,width,height,width,0,height/2,0,group);
    anchors['glass:'+id].point.set(0,height/2,0);
  }
  hitbox('glass:cabinet',1.86,1.96,.55,0,1.68,.34,cabinet);
  hitbox('glass:sink',1.12,.17,.55,0,.925,.501,sink);
  anchors['glass:sink'].point.set(.27,1.07,.42);
  anchors['glass:empty']={group:sink,point:V(-.38,1.00,.65)};
  hitbox('glass:tap',.52,.145,.15,0,1.09,.13,sink);
  hitbox('glass:tap',.19,.57,.39,0,1.375,.26,sink);
  hitbox('glass:drain',1.12,.17,.55,0,.925,.501,sink);
  anchors['glass:drain'].point.set(-.39,.96,.62);
  hitbox('glass:pan',.33,.12,.33,0,.25,-.022,instrument);
  hitbox('glass:tare',.18,.11,.09,.204,.111,.311,instrument);
  hitbox('glass:unit',.36,.105,.045,-.061,.109,.310,instrument);
  hitbox('glass:solidWaste',.265,.25,.265,bin.x,bin.y+.125,bin.z,service);
  hitbox('glass:pad',.34,.10,.25,.605,1.071,.61,service);
  hitbox('glass:stand',.40,.09,.15,1.70,1.062,.76,service);
  hitbox('glass:rod',.143,.72,.155,rodHome.x,rodHome.y+.33,rodHome.z,service);
  hitbox('glass:salt',.25,.19,.25,0,-.07,0,jar);
  hitbox('glass:salt',.35,.086,.096,.009,0,0,scoop);
  const deskHome=new T.Group();deskHome.position.set(.01,.980,.387);westDesk.add(deskHome);
  const pageY=.039,pageW=PaperProjection.width,pageD=PaperProjection.depth;
  const sheet=by('desk-sheet'), underSheet=by('desk-under-sheet');
  const pageCorners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>V(x*pageW/2,pageY,z*pageD/2));
  const archiveButton=by('desk-archive'), archiveSheet=by('archive-sheet');
  const discardDeck=new T.Group();discardDeck.position.set(-.695,.005,.012);deskHome.add(discardDeck);
  const paperLeaves=[];
  for(let i=0;i<5;i++){
    const page=box(pageW+.005,.006,pageD+.004,i%2===0?bone:lilac,0,i*.007,0,discardDeck,false);
    page.rotation.y=(i-1)*.035;paperLeaves.push(page);
  }
  const archiveMap=tex(256,294,()=>{});
  let lastPreview='';
  function paintArchive(data){
    if(data===lastPreview||!data)return;
    lastPreview=data;
    const {title,lines}=JSON.parse(data),canvas=archiveMap.image,g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    g.fillStyle='#e9decb';g.fillRect(0,0,w,h);grain(g,w,h,19,.09);g.strokeStyle='#a192a6';
    for(let y=57;y<h-18;y+=20){g.beginPath();g.moveTo(15,y);g.lineTo(w-16,y);g.stroke();}
    g.fillStyle='#4d3b58';g.font='700 22px Georgia';g.fillText(title,15,31);
    g.font='14px Georgia';let y=55;
    for(const line of lines){
      let row='';
      for(const word of line.split(' ')){
        if(row&&g.measureText(row+' '+word).width>w-34){g.fillText(row,17,y);y+=20;row=word;}
        else row+=(row?' ':'')+word;
      }
      if(row){g.fillText(row,17,y);y+=20;}
    }
    archiveMap.needsUpdate=true;
  }
  const looseSheet=plane(pageW,pageD,new T.MeshStandardMaterial({map:archiveMap,roughness:.93}),0,.01,0,discardDeck);
  looseSheet.rotation.x=-Math.PI/2;
  // A single matte clipboard: no decorative sheets beneath the interactive one.
  box(pageW+.048,.036,pageD+.077,soft,0,.019,0,deskHome,false);
  const deskMaps=['RATE LAW','POSTERIOR'].map((title,i)=>tex(512,528,(g,w,h)=>{
    g.fillStyle='#e5daca';g.fillRect(0,0,w,h);grain(g,w,h,14,.08);
    g.strokeStyle='#b5a5be';g.lineWidth=1;
    for(let y=96;y<h-22;y+=22){g.beginPath();g.moveTo(24,y);g.lineTo(w-24,y);g.stroke();}
    g.strokeStyle='#b87b7e';g.beginPath();g.moveTo(68,79);g.lineTo(68,h-23);g.stroke();
    g.fillStyle='#3e334b';g.font='700 34px Georgia';g.fillText(title,31,63);
    g.font='600 17px monospace';g.fillText(i?'FILE 05     FIRST / AGAIN / REF':'SHEET 02    FROM ARROWS TO RATES',77,124);
    g.font='italic 27px Georgia';g.fillText(i?'Prior × likelihood':'k = ln(2) / t½',83,190);
    g.strokeStyle='#786289';g.lineWidth=4;
    if(i){for(let j=0;j<3;j++)g.strokeRect(115+j*88,225-j*9,69,58);}
    else{g.beginPath();g.moveTo(255,304);g.lineTo(255,218);g.bezierCurveTo(301,248,354,288,447,292);g.lineTo(447,304);g.stroke();}
  }));
  const deskFace=plane(pageW,pageD,new T.MeshStandardMaterial({map:deskMaps[0],roughness:.95}),0,pageY,0,deskHome);deskFace.rotation.x=-Math.PI/2;
  const brass=std(0xb09a6e,.52,.37);
  box(.145,.026,.040,brass,-.03,.050,-.349,deskHome,false);
  const parkPen=new T.Group();parkPen.position.set(.398,.013,.076);parkPen.rotation.y=.22;deskHome.add(parkPen);
  rod([0,.012,-.105],[0,.012,.102],.012,soft,parkPen);
  rod([0,.012,-.126],[0,.012,-.104],.006,brass,parkPen);
  rod([.008,.015,.050],[.008,.015,.092],.005,silver,parkPen);
  box(.159,.013,.112,lilac,-.442,.006,.144,deskHome,false).rotation.y=-.23;
  hitbox('desk',.70,.115,.71,0,.030,0,deskHome);
  anchors.desk.point.set(.08,.08,.13);
  let lastDeskDay=-1;
  const bookHome=V(-2.09,1.075,.75);
  hitbox('calendar',schedule.width,schedule.height,.10,...schedule.anchor,schedule.wall);
  const notes=new T.Group();notes.position.copy(bookHome);notes.rotation.y=.25;world.add(notes);
  box(.85,.030,.59,soft,0,.008,0,notes);
  box(.82,.025,.55,bone,0,.031,0,notes);
  const notebookPaper=tex(512,320,(g,w,h)=>{
    g.fillStyle='#e4dcce';g.fillRect(0,0,w,h);grain(g,w,h,17,.07);g.strokeStyle='#bcafa4';g.lineWidth=1;
    for(let y=69;y<h;y+=21){g.beginPath();g.moveTo(18,y);g.lineTo(w-18,y);g.stroke();}
    g.fillStyle='#383244';g.font='25px Georgia';g.fillText('After Hours  /  Notebook',25,47);
    g.font='16px monospace';g.fillText('Control      B+          Room 03',27,102);g.fillText('Draw / Quench / Read',27,125);
    g.strokeStyle='#86789a';g.lineWidth=2;g.beginPath();g.moveTo(292,260);g.bezierCurveTo(311,256,341,191,409,176);g.stroke();g.beginPath();g.moveTo(290,259);g.bezierCurveTo(326,255,375,242,409,209);g.stroke();
  });
  const noteTop=plane(.819,.549,new T.MeshStandardMaterial({map:notebookPaper,roughness:.86}),0,.045,0,notes);noteTop.rotation.x=-Math.PI/2;
  box(.024,.011,.55,charcoal,-.40,.053,0,notes);
  const pen=rod([.22,.061,-.24],[.37,.061,.10],.017,darkSteel,notes);
  rod([.218,.061,-.24],[.19,.061,-.30],.011,silver,notes);
  hitbox('book',.88,.15,.62,0,.052,0,notes);
  const parts={magnet:auxiliary.plate};
  function appliance(id,y){
    const group=new T.Group();
    group.position.set(homes[id].x,y,homes[id].z);
    group.userData.assembly=id;
    parts[id]=group;
    world.add(group);
    return group;
  }
  const props=appliance('stock',1.07),bottleSize={};
  const bottle=(x,z,r,h,c,tag,key,g=props,subtitle='STOCK')=>{
    tube(r,h,std(c,.25,.55),x,h/2,z,g);
    tube(r*.72,.055,steel,x,h+.011,z,g);
    tube(r*.56,.013,black,x,h+.042,z,g,false,26);
    label(r*1.57,h*.30,tag,subtitle,'#ede2eb','#42404e',x,h*.49,z+r+.001,g);
    hitbox('stock:'+key,2*r+.035,h+.08,2*r+.025,x,h/2,z,g);
    stockPoint[key]=anchor(g,x,h+.051,z);
    bottleSize[key]={r,h};
  };
  box(1.37,.045,.61,black,.08,.018,0,props);box(1.37,.025,.07,darkSteel,.08,.062,.30,props);
  bottle(-.36,-.02,.13,.37,0x6d757d,'A','A');
  bottle(.04,.07,.15,.46,0x645a76,'B','B');
  bottle(.48,-.048,.14,.34,0x73768a,'SOL','solvent');
  const referenceBottle=new T.Group();referenceBottle.visible=false;props.add(referenceBottle);
  // Leave the notebook clear on days with a fourth bottle.
  referenceBottle.position.set(-.80,0,.18);
  box(.26,.032,.25,black,0,.013,0,referenceBottle);
  bottle(0,0,.108,.29,0x5f7373,'REF','ref',referenceBottle,'A · 0.400');

  const rack=appliance('rack',1.063);
  // Two independent cradles on one slim drive. Keep the original tube
  // bottom and pivot heights so the same mixer and pipette paths apply.
  box(.68,.023,.36,black,0,.0115,.035,rack);
  box(.74,.068,.42,charcoal,0,.056,.035,rack);
  box(.74,.012,.42,darkSteel,0,.096,.035,rack);
  const collar=.341*tubeSize.vertical,pivotY=.139+collar;
  // Bench labels stay legible on angled, full-size holders below each vessel.
  function tags(parent,x,y,z,width,lesson,free,color,replay){
    const plate=new T.Group();parent.add(plate);
    plate.position.set(x,y,z);plate.rotation.x=-.82;
    box(width+.012,.08,.017,charcoal,0,0,0,plate,false);
    const make=title=>{
      const map=tex(384,112,(ctx,w,h)=>{
        ctx.fillStyle='#302d38';ctx.fillRect(0,0,w,h);
        ctx.fillStyle=color;ctx.font='bold 84px monospace';ctx.textAlign='center';
        ctx.fillText(title,w/2,86);
      });
      return plane(width,.069,flat(0xffffff,{map,toneMapped:false}),0,0,.009,plate);
    };
    return {lessonLabel:make(lesson),freeLabel:make(free),replayLabel:replay?make(replay):null,aLabel:lesson==='B+'?make('A+'):null};
  }
  const mixerFace=tex(512,100,(ctx,w,h)=>{
    ctx.fillStyle='#282832';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#ddd2ec';ctx.textAlign='center';ctx.font='bold 76px monospace';
    ctx.fillText('TUBE MIXER',w/2,77);
  });
  plane(.30,.058,flat(0xffffff,{map:mixerFace,toneMapped:false}),0,.056,.246,rack);
  box(.136,.012,.108,black,0,.108,.181,rack);
  box(.118,.023,.09,lilac,0,.122,.181,rack);
  hitbox('rack:mix',.28,.14,.21,0,.112,.214,rack);
  // Keep the mixer hint above the short tubes without moving its button.
  anchors['rack:mix'].point.set(0,.139+tubeSize.rim*tubeSize.vertical,0);
  const timer=appliance('timer',1.071);timer.rotation.y=.077;
  box(.72,.31,.43,charcoal,0,.159,0,timer);
  box(.74,.045,.46,darkSteel,0,.042,0,timer);
  box(.69,.034,.42,gray,0,.318,-.01,timer);
  box(.58,.216,.023,black,-.026,.186,.228,timer);
  const buttonCap=tube(.058,.054,lilac,.26,.355,.095,timer);
  const timerCanvas=document.createElement('canvas');timerCanvas.width=512;timerCanvas.height=160;
  const tg=timerCanvas.getContext('2d'),timerMap=new T.CanvasTexture(timerCanvas);timerMap.colorSpace=T.SRGBColorSpace;
  const timerFace=plane(.555,.177,new T.MeshBasicMaterial({map:timerMap}),-.032,.183,.244,timer);
  hitbox('timer',.75,.41,.48,0,.19,.013,timer);
  let lastTimer='';
  function showTimer(n,progress=1,delta=0,unit='min',archive=null){
    const running=progress<1,key=n+':'+Math.round(progress*36)+':'+delta+':'+unit+':'+(archive?.age??'');
    if(key===lastTimer)return;lastTimer=key;
    const glow=running?Math.sin(progress*Math.PI):0;
    tg.fillStyle='#201c1e';tg.fillRect(0,0,512,160);
    if(running){
      const air=tg.createRadialGradient(385,91,3,385,91,310);
      air.addColorStop(0,'rgba(222,137,67,'+(.29*glow)+')');air.addColorStop(1,'rgba(180,92,51,0)');
      tg.fillStyle=air;tg.fillRect(0,0,512,160);
    }
    tg.fillStyle='#bba999';tg.font='bold 21px monospace';tg.fillText(archive?'C1_E1  /  STAGE TIME':'REACTION TIMER',26,35);
    tg.font='bold 82px monospace';tg.fillStyle=running?'#ffe2b0':'#f3d7a8';
    if(archive)tg.fillText(archive.age.toFixed(4),24,116,355);
    else tg.fillText((n/100).toFixed(2),24,116);
    tg.font='28px monospace';tg.fillText(unit,399,111);
    if(running){
      tg.fillStyle='#e8c39a';tg.font='bold 20px monospace';tg.fillText('+'+(delta/100).toFixed(2),390,34);
      tg.fillStyle='#6e4934';tg.fillRect(25,137,461,5);
      tg.fillStyle='#e5af77';tg.fillRect(25,137,461*progress,5);
    }
    timerMap.needsUpdate=true;
  }
  function fluid(radius,maxY,color,g){
    const joint=new T.Group();g.add(joint);
    const bodyM=new T.MeshPhysicalMaterial({color,metalness:0,roughness:.25,transparent:true,opacity:.54,clearcoat:.47,depthWrite:false});
    const geom=new T.CylinderGeometry(radius,radius*.90,1,32);
    const body=put(geom,bodyM,0,0,0,joint,false);body.renderOrder=2;
    const surface=put(new T.LatheGeometry([new T.Vector2(0,-.013),new T.Vector2(radius*.72,-.012),new T.Vector2(radius*.93,-.006),new T.Vector2(radius,0)],32),new T.MeshPhysicalMaterial({color,roughness:.19,metalness:.12,clearcoat:.9,side:T.DoubleSide,transparent:true,opacity:.93,depthWrite:false}),0,0,0,joint,false);surface.renderOrder=3;
    const lip=ring(radius*.977,.004,std(color,.24,.3),0,0,0,joint);lip.renderOrder=3;
    return {
      joint,
      level(h){
        h=Math.min(maxY,Math.max(.002,h));body.position.y=h/2+.014;body.scale.y=h;
        surface.position.y=h+.014;lip.position.y=h+.013;
        surface.scale.y=Math.min(1,h/.013);
      }
    };
  }
  function glass(r,h,outer){
    const profile=[[0,0],[r*.55,.019],[r*.86,.043],[r,.078],[r,h],[r*.927,h],[r*.927,.081],[r*.78,.049],[r*.48,.025],[0,.022]].map(a=>new T.Vector2(...a));
    return put(new T.LatheGeometry(profile,40),new T.MeshPhysicalMaterial({color:0xded5e9,metalness:.12,roughness:.13,opacity:.17,transparent:true,side:T.DoubleSide,depthWrite:false,clearcoat:.8,envMapIntensity:1.7}),0,0,0,outer,false);
  }
  const waste=appliance('waste',1.071);
  tube(.267,.048,black,0,.024,0,waste,false,36);ring(.255,.008,darkSteel,0,.052,0,waste);
  const wasteGlass=new T.Group();wasteGlass.position.y=.050;waste.add(wasteGlass);
  const wasteBody=glass(.222,.408,wasteGlass);wasteBody.renderOrder=4;
  ring(.218,.017,darkSteel,0,.403,0,wasteGlass);ring(.223,.006,silver,0,.413,0,wasteGlass);
  ring(.214,.007,gray,0,.066,0,wasteGlass);
  const wasteFill=fluid(.201,.31,0xc09673,wasteGlass);
  label(.278,.097,'WASTE','LIQUID ONLY','#f4d5a2','#4c3a37',0,.264,.220,wasteGlass);
  for(let i=0;i<4;i++)box(i%2?.033:.054,.003,.005,silver,.058,.117+i*.039,.210,wasteGlass,false);
  hitbox('waste',.53,.47,.52,0,.235,.019,waste);
  const wasteOpening=anchor(waste,0,.474,0);
  for(const [k,x,tint,font] of [['control',tubeX.control,0x749c9f,'#c8e3de'],['spike',tubeX.spike,0x9078aa,'#e2c9f0']]){
    const g=new T.Group();g.position.set(x,pivotY,0);rack.add(g);
    const radius=.176*tubeSize.radial;
    ring(radius,.007,darkSteel,0,0,0,g);ring(radius,.002,silver,0,.006,0,g);
    rod([x,.102,-.108],[x,pivotY,-.108],.014,steel,rack);
    box(.032,.018,.066,steel,0,0,-.088,g);
    tube(.083,.027,black,x,.1155,0,rack);
    box(.10,.055,.042,darkSteel,x,.1295,.176,rack);
    tube(.075,.012,soft,x,.135,0,rack);
    const pivot=new T.Group();g.add(pivot);
    const tubeBody=new T.Group();pivot.add(tubeBody);tubeBody.position.y=-collar;
    tubeBody.scale.set(tubeSize.radial,tubeSize.vertical,tubeSize.radial);
    const glassBody=glass(.159,.86,tubeBody);glassBody.renderOrder=4;
    ring(.155,.009,silver,0,.853,0,tubeBody);
    ring(.150,.003,flat(0xd3c5df),0,.865,0,tubeBody);
    const f=fluid(.143,tubeSize.fill,tint,tubeBody);
    for(let i=0;i<8;i++){
      const tick=box(i%2===0?.071:.042,.0036,.006,silver,.051,.22+i*.060,.153,tubeBody,false);tick.renderOrder=5;
    }
    const spec=box(.005,.54,.01,flat(0xffffff,{transparent:true,opacity:.27,depthWrite:false}),-.10,.542,.124,tubeBody,false);spec.renderOrder=5;
    const labels=tags(rack,x,.182,.176,.232,k==='control'?'CTL':'B+',k==='control'?'TUBE 1':'TUBE 2',font,k==='control'?'C1_E1':null);
    hitbox('rack:'+k,.51,1.03,.55,x,.575,.04,rack);
    anchors['rack:'+k].point.set(x,.139+tubeSize.rim*tubeSize.vertical,0);
    react[k]={body:tubeBody,pivot,size:tubeSize,fill:f,...labels};
  }
  const dock=appliance('vials',1.062);
  // Fit the deck around the two scanner feet without moving the optics.
  box(.69,.019,.32,black,0,.0095,0,dock);
  box(.74,.057,.36,darkSteel,0,.0475,0,dock);
  box(.71,.013,.34,soft,0,.080,0,dock);
  const dockLabel=label(.37,.065,'QUENCH','50 uL / ALIQUOT','#ded2e9','#252633',0,.044,.182,dock);
  const freeDockLabel=label(.37,.065,'VIAL RACK','01 / 02','#ded2e9','#252633',0,.044,.182,dock);
  box(.38,.026,.044,black,0,.099,-.127,dock,false);
  box(.38,.007,.044,darkSteel,0,.115,-.127,dock,false);
  for(const [k,x,tint] of [['control',-.244,0x749c9f],['spike',.244,0x9078aa]]){
    const g=new T.Group();g.position.set(x,.089,0);dock.add(g);
    g.scale.set(vialSize.radial,vialSize.vertical,vialSize.radial);
    tube(.061,.01,black,x,.089,0,dock);
    const glazing=glass(.101,.32,g);glazing.renderOrder=4;
    ring(.100,.009,silver,0,.329,0,g);
    ring(.104,.006,darkSteel,0,.305,0,g);ring(.098,.009,charcoal,0,.018,0,g);
    const f=fluid(.09,vialSize.fill,tint,g);f.joint.visible=false;
    const led=ring(.111,.008,flat(0xddefff),0,.069,0,g);led.visible=false;
    const font=k==='control'?'#c8e3de':'#e2c9f0';
    box(.09,.022,.032,darkSteel,x,.097,.115,dock);
    const labels=tags(dock,x,.12,.120,.183,k==='control'?'CTL':'B+',k==='control'?'01':'02',font,k==='control'?'S2':'S3');
    hitbox('vials:'+k,.42,.48,.41,x,.275,.02,dock);
    anchors['vials:'+k].point.set(x,.089+vialSize.rim*vialSize.vertical,0);
    vials[k]={body:g,size:vialSize,fill:f,ring:led,...labels};
    const scanner=new T.Group();scanner.position.set(x,.082,-.113);dock.add(scanner);
    scanner.scale.set(.72,.74,.72);
    box(.126,.151,.116,charcoal,0,.076,0,scanner,false);
    box(.098,.039,.018,steel,0,.091,.065,scanner,false);
    const color=k==='control'?0xa8e2d3:0xc3a6e9;
    const barMat=flat(color);
    box(.066,.016,.015,barMat,0,.093,.078,scanner,false);
    const sweep=new T.Group();g.add(sweep);
    const bandMat=flat(color,{transparent:true,opacity:.60,depthWrite:false,toneMapped:false,side:T.DoubleSide});
    const fogMat=flat(color,{transparent:true,opacity:.16,depthWrite:false,toneMapped:false,side:T.DoubleSide});
    const halo=put(new T.CylinderGeometry(.113,.113,.043,34,1,true),fogMat,0,0,0,sweep,false);
    const slice=put(new T.CylinderGeometry(.115,.115,.013,34,1,true),bandMat,0,0,0,sweep,false);
    halo.renderOrder=6;slice.renderOrder=7;
    sweep.visible=false;
    const seat=ring(.084,.008,flat(color),x,.092,0,dock);
    scanHeads[k]={sweep,bandMat,fogMat,barMat,color,seat};

  }
  const probe=appliance('probe',1.067);probe.rotation.y=-.058;
  // Keep the display at its physical size while trimming the case and vents.
  probe.scale.set(.85,.92,.69);
  box(1.45,.52,.98,bone,0,.278,0,probe);
  box(1.47,.058,1.0,darkSteel,0,.073,0,probe);
  box(1.47,.048,1.01,steel,0,.54,0,probe);
  box(1.42,.392,.06,charcoal,0,.294,.497,probe);
  box(1.102,.319,.031,black,-.118,.311,.537,probe);
  for(let i=0;i<6;i++)box(.030,.013,.68,darkSteel,.48+i*.043,.568,-.12,probe);
  const dial=tube(.095,.05,darkSteel,.568,.313,.563,probe);dial.rotation.x=Math.PI/2;
  const dialEdge=ring(.082,.006,silver,.568,.313,.591,probe);dialEdge.rotation.x=0;
  box(.005,.042,.012,bone,.568,.36,.601,probe);
  const dialLamp=sphere(.017,status.clone(),.57,.185,.537,probe,false);
  box(.19,.035,.02,steel,.565,.427,.539,probe);
  const branchProbeBadge=label(.39,.065,'A / B / C','READOUT','#d6c7e3','#32323b',-.34,.131,.533,probe);
  const cProbeBadge=label(.29,.065,'C-PROBE','READOUT','#d6c7e3','#32323b',-.39,.131,.533,probe);
  const aProbeBadge=label(.29,.065,'A-PROBE','READOUT','#d6c7e3','#32323b',-.39,.131,.533,probe);
  hitbox('probe',1.56,.73,1.13,0,.33,.04,probe);
  const lcd=by('probe-lcd'),scanKey=by('probe-key');
  const screen=document.createElement('canvas');screen.width=640;screen.height=245;
  const sg=screen.getContext('2d');const smap=new T.CanvasTexture(screen);smap.colorSpace=T.SRGBColorSpace;
  plane(.905/.85,.256/.92,new T.MeshBasicMaterial({map:smap}),-.118,.313,.558,probe);
  const wiring=connectReader(probe,dock,black);
  world.add(wiring.leads);
  let oldScreen='';
  function showProbe(read,progress=null,lesson=null,lessonDisplay=null,free=null,scanKeys){
    const scanning=progress!==null;
    const out=read?[read.control.y.toFixed(3),read.spike.y.toFixed(3)]:null;
    const archive=lessonDisplay?.rig==='archive',stress=lessonDisplay?.rig==='stress';
    const legacy=lesson&&!lesson.physical, branch=lessonDisplay?.rig==='branch';
    const channel=free?free.channel:branch?(lessonDisplay.channel||'MULTI'):lesson?.day===1?'A':lesson?.day>=2&&lesson.day<=6?'MULTI':'C';
    const s=(archive?'archive:'+lessonDisplay.index+':'+lessonDisplay.age:stress?'stress:'+lessonDisplay.stock:free?'free:':branch?'branch:':'')+channel+':'+(scanning?'scan:'+Math.floor(progress*48)+':'+(scanKeys??[]).join(','):free?JSON.stringify([free,placement.ready('vials')]):lessonDisplay?JSON.stringify(lessonDisplay.readings):legacy?'lesson:'+lesson.day+':'+lesson.terminalOpen:out?out.join(','):'blank');
    if(s===oldScreen)return;oldScreen=s;
    branchProbeBadge.visible=!!branch||!!free;
    cProbeBadge.visible=!archive&&!free&&!branch&&!legacy&&channel==='C';aProbeBadge.visible=!free&&!branch&&!legacy&&channel==='A';
    const fg=sg.createLinearGradient(0,0,640,245);fg.addColorStop(0,'#201d2d');fg.addColorStop(1,'#272337');sg.fillStyle=fg;sg.fillRect(0,0,640,245);
    if(legacy){
      sg.fillStyle='#e4d0f4';sg.font='bold 26px monospace';sg.fillText('KINETICS / BENCH TERMINAL',24,42);
      sg.fillStyle='#d5badf';sg.font='bold 45px monospace';sg.fillText('DAY '+String(lesson.day).padStart(2,'0'),26,108);
      sg.fillStyle='#d6ece2';sg.font='bold 29px monospace';sg.fillText(lesson.short.toUpperCase(),26,159);
      sg.fillStyle='#b09ebd';sg.font='22px monospace';sg.fillText(lesson.terminalOpen?'WORKSHEET OPEN':'TAP INSTRUMENT TO OPEN',26,210);
      smap.needsUpdate=true;return;
    }
    if(free&&!scanning){
      if(free.channel){
        sg.fillStyle='#e4d0f4';sg.font='bold 48px monospace';
        const mode=free.channel.replace('Conc. ','Conc. · CAL ');
        sg.fillText(mode+'  /  0'+free.slot,22,65,594);
        sg.fillStyle=free.slot===1?'#c4eae4':'#e5d0f4';sg.font='bold 88px monospace';
        sg.fillText(placement.ready('vials')?free.status:'No rack',22,190,594);
      }
      smap.needsUpdate=true;return;
    }
    if(archive){
      const {index,readings,predictions}=lessonDisplay;
      sg.fillStyle='#e4d0f4';sg.font='bold 31px monospace';
      sg.fillText('C1_E1  /  '+(index<0?'ARCHIVE':'STAGE '+(index+1)),24,54);
      sg.fillStyle='#d6ece2';sg.font='bold 46px monospace';
      if(scanning){
        sg.fillText('IR RECORD',24,139);
        sg.font='28px monospace';sg.fillText(lessonDisplay.age.toFixed(4)+' min',24,194);
        sg.fillStyle='#bb9ed8';sg.fillRect(26,218,586*progress,4);
        smap.needsUpdate=true;return;
      }
      if(readings.length)sg.fillText(readings[0][1].toFixed(4)+' mM',24,139);
      else sg.fillText(predictions?predictions.map(v=>v.toFixed(2)).join(' / '):'Select feed',24,139,586);
      sg.font='28px monospace';
      sg.fillText(readings.length?'PUBLISHED  /  ARYL ETHER':predictions?'PREDICTED I / II  (mM)':'RECORDED SERIES',24,202);
      smap.needsUpdate=true;return;
    }
    if(lessonDisplay&&!scanning){
      sg.fillStyle='#e4d0f4';sg.font='bold 26px monospace';
      sg.fillText((stress?'ΔC PROBE':branch&&lessonDisplay.channel?'['+channel+'] PROBE':'CONCENTRATION PROBE')+'  /  '+(lessonDisplay.readings.length?'LATEST':'READY'),24,42);
      sg.strokeStyle='#766286';sg.lineWidth=2;sg.beginPath();sg.moveTo(24,57);sg.lineTo(616,57);sg.stroke();
      if(lessonDisplay.readings.length){
        lessonDisplay.readings.forEach(([label,y],i)=>{
          const x=27+i*305;sg.font='24px monospace';sg.fillStyle='#dcc8e6';sg.fillText(label,x,102);
          sg.font='bold 52px monospace';sg.fillStyle=i?'#e5d0f4':'#d6ece2';sg.fillText(y.toFixed(3),x,169);
        });
        sg.font='22px monospace';sg.fillStyle='#c2adc9';sg.fillText('Concentration (a.u.)',27,218);
      }else{
        sg.font='28px monospace';sg.fillStyle='#c2adc9';sg.fillText('Select a sample to read',27,136);
      }
      smap.needsUpdate=true;return;
    }
    sg.fillStyle='#e4d0f4';sg.font='bold 26px monospace';sg.fillText(channel+' PROBE  /  '+(scanning?'ACQUIRING':out?'READ COMPLETE':'STANDBY'),24,41);
    sg.strokeStyle='#766286';sg.lineWidth=2;sg.beginPath();sg.moveTo(24,57);sg.lineTo(616,57);sg.stroke();
    if(scanning){
      const waves=free?(scanKeys??[]).map(k=>k==='control'?['VIAL 1','#abddce',109]:['VIAL 2','#d5b7ec',169]):(stress||branch)&&lessonDisplay.paired?[['CTRL','#abddce',109],[stress?lessonDisplay.stock+'+':'B+','#d5b7ec',169]]:lessonDisplay?[[lessonDisplay.mode==='pipette'?'VIAL':'SAMPLE','#abddce',134]]:[['CTRL','#abddce',109],['B+','#d5b7ec',169]];
      sg.lineWidth=2.5;sg.font='20px monospace';
      for(const [label,c,y] of waves){
        sg.fillStyle=c;sg.fillText(label,26,y+7);
        sg.strokeStyle='#52465f';sg.beginPath();sg.moveTo(117,y);sg.lineTo(611,y);sg.stroke();
        const length=Math.floor(492*progress);
        sg.strokeStyle=c;sg.beginPath();sg.moveTo(117,y);
        for(let x=0;x<=length;x+=3){
          const u=x/492, amplitude=9*Math.sin(u*Math.PI)*Math.sin(progress*Math.PI*.8+.2);
          sg.lineTo(117+x,y+amplitude*(Math.sin(u*23+progress*4)+.50*Math.sin(u*61)));
        }
        sg.stroke();
      }
      sg.fillStyle='#4a3e59';sg.fillRect(26,218,586,4);
      sg.fillStyle='#bb9ed8';sg.fillRect(26,218,586*progress,4);
    }else if(out){
      sg.font='26px monospace';sg.fillText('CTRL',27,105);sg.fillText('B+',332,105);
      sg.font='bold 53px monospace';sg.fillStyle='#d6ece2';sg.fillText(out[0],27,176);sg.fillStyle='#e5d0f4';sg.fillText(out[1],332,176);
      sg.font='25px monospace';sg.fillText('mmol / L',27,217);
    }else{
      sg.font='30px monospace';sg.fillStyle='#c2adc9';sg.fillText('Awaiting aliquots',27,135);
      sg.strokeStyle='#6f677e';sg.beginPath();sg.moveTo(28,189);sg.lineTo(278,189);sg.stroke();
    }
    smap.needsUpdate=true;
  }

  const pipette=new T.Group();world.add(pipette);
  const tipMat=new T.MeshPhysicalMaterial({color:0xe1d8e8,transparent:true,opacity:.66,roughness:.20,depthWrite:false,clearcoat:.65});
  tube(.022,.115,tipMat,0,.058,0,pipette,false,22,.004);
  tube(.026,.086,silver,0,.154,0,pipette,true,24,.019);
  tube(.046,.177,bone,0,.270,0,pipette);
  tube(.050,.124,lilac,0,.414,0,pipette);
  const plunger=new T.Group();plunger.position.y=.468;pipette.add(plunger);
  tube(.020,.071,darkSteel,0,.019,0,plunger);
  tube(.048,.040,bone,0,.069,0,plunger);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(.006,.029,.006,darkSteel,.047*Math.sin(a),.069,.047*Math.cos(a),plunger,false);
  }
  box(.105,.038,.068,lilac,.014,.457,0,pipette);
  box(.086,.102,.025,charcoal,0,.363,.043,pipette);
  const dialMap=tex(384,410,()=>{}),dialCtx=dialMap.image.getContext('2d');
  plane(.074,.088,new T.MeshBasicMaterial({map:dialMap,toneMapped:false}),0,.363,.057,pipette);
  let shownVolume=-1;
  function showPipetteVolume(n){
    if(n===shownVolume)return;shownVolume=n;
    const light=dialCtx.createLinearGradient(0,0,0,410);light.addColorStop(0,'#25252a');light.addColorStop(1,'#171721');
    dialCtx.fillStyle=light;dialCtx.fillRect(0,0,384,410);
    dialCtx.fillStyle='#d3ba95';dialCtx.font='bold 139px monospace';dialCtx.textAlign='center';dialCtx.fillText(String(n).padStart(3,'0'),192,222);
    dialCtx.fillStyle='#e8dccb';dialCtx.font='bold 79px monospace';dialCtx.fillText('µL',192,337);
    dialCtx.strokeStyle='#82758b';dialCtx.lineWidth=10;dialCtx.strokeRect(9,9,366,392);dialMap.needsUpdate=true;
  }
  const chargeMaterial=new T.MeshBasicMaterial({color:0xb5ace2,opacity:.75,transparent:true,depthWrite:false});
  const charge=tube(.009,.063,chargeMaterial,0,.056,0,pipette,false,16,.004);charge.visible=false;
  hitbox('dial:increment',.119,.091,.133,0,.542,.02,pipette);
  pipette.traverse(o=>{o.castShadow=false;});
  const drop=sphere(.017,new T.MeshPhysicalMaterial({color:0xcac3e4,roughness:.13,metalness:.20,clearcoat:1,transparent:true,opacity:.76}),0,0,0,world,false);drop.visible=false;
  const rest=appliance('pipette',1.061);
  pipette.userData.assembly='pipette';
  const pipetteHome=anchor(rest,.02,.055,.02);
  box(.38,.034,.28,darkSteel,0,.029,0,rest);
  rod([0,.05,-.08],[0,.47,-.08],.022,steel,rest);
  box(.29,.036,.13,gray,0,.466,-.025,rest);
  hitbox('pipette',.38,.69,.31,0,.345,.003,rest);
  anchors.pipette.point.y=.62;
  // Keep the room in batches; reserve separate draws for movable or transparent objects.
  // Keep the entire reference assembly together when a lesson hides its bottle.
  const animated=new Set([eastInfill,auxiliary.group,storage.doors,storage.guides,storage.supplies,...Object.values(parts),wiring.leads,...Object.values(pieces).map(p=>p.group),kit,stirrer,paper,scoop,jet,shield,stationery,faucet,stream,balanceScreen,pipette,drop,notes,parkPen,discardDeck,referenceBottle]);
  for(const part of [...Object.values(react),...Object.values(vials)]){
    animated.add(part.body);animated.add(part.freeLabel);animated.add(part.lessonLabel);if(part.aLabel)animated.add(part.aLabel);
    if(part.replayLabel)animated.add(part.replayLabel);
  }
  const moving=o=>{for(let p=o;p;p=p.parent)if(animated.has(p))return true;return false;};
  world.updateMatrixWorld(true);
  const batches=new Map();
  world.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||!o.material.visible||Array.isArray(o.material)||o.material.transparent||moving(o))return;
    const key=[o.material.uuid,o.castShadow,o.receiveShadow].join('-');
    if(!batches.has(key))batches.set(key,[]);batches.get(key).push(o);
  });
  for(const batch of batches.values()){
    if(batch.length<3)continue;
    const next=batch.map(o=>(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld));
    const geometry=mergeGeometries(next,false);
    next.forEach(g=>g.dispose());
    if(!geometry)continue;
    const out=put(geometry,batch[0].material,0,0,0,world,false);
    out.castShadow=batch[0].castShadow;out.receiveShadow=batch[0].receiveShadow;
    batch.forEach(o=>o.removeFromParent());
  }
  // The numbered tabs belong to the recorded timeline, not the stock tray.
  const feedStrip=new T.Group();world.add(feedStrip);feedStrip.visible=false;
  feedStrip.position.set(-.06,1.076,.203);
  box(.612,.038,.195,charcoal,0,0,0,feedStrip,false);
  const feedLamps=['01','02','03','04'].map((number,i)=>{
    const x=(i-1.5)*.15;
    const key=box(.137,.043,.148,lilac,x,.038,0,feedStrip,false);
    const map=tex(144,120,(g,w,h)=>{
      g.fillStyle='#353341';g.fillRect(0,0,w,h);
      g.fillStyle='#efe3f6';g.textAlign='center';g.font='bold 66px monospace';g.fillText(number,w/2,67);
      g.font='bold 26px monospace';g.fillText(i===2?'PHENOL':'AMINE',w/2,104);
    });
    const face=plane(.129,.119,flat(0xffffff,{map}),x,.076,0,feedStrip);
    face.rotation.x=-1.15;
    key.rotation.x=.42;
    hitbox('feed:'+(i+1),.148,.105,.19,x,.04,0,feedStrip);
    return key;
  });
  const camera=new T.PerspectiveCamera(38,1,.07,75);
  const cur=V(0,0,0),up=V(0,1,0),right=V(1,0,0);
  const lookMatrix=new T.Matrix4(), destinationFacing=new T.Quaternion();
  const presets={
    room:[V(.79,standingY,3.91),V(.15,1.15,.21)],
    desk:[V(-2.55,2.13,4.23),V(-4.48,1.14,4.62)],
    cabinet:[V(-3.14,1.78,4.48),V(-3.14,1.65,7.75)],
    sink:[V(.89,1.95,6.14),V(.90,1.02,7.73)],
    pan:[V(-1.09,1.69,6.43),V(-1.15,1.18,7.78)],
    service:[V(.03,standingY,2.19),V(.02,1.03,7.52)],
    prep:[V(-1.68,2.67,3.66),V(-1.79,1.45,.04)],
    rack:[V(-.27,2.39,3.04),V(-.77,1.42,.31)],
    vials:[V(1.37,2.30,3.12),V(.48,1.28,.59)],
    scan:[V(1.64,2.33,3.93),V(1.29,1.30,.48)],
    probe:[probe.position.clone().add(V(1.21,.913,2.52)),probe.position.clone().add(V(-.16,.273,.02))],
    window:[V(-1.65,3.14,.44),V(-2.45,2.98,-2.73)],
    waste:[waste.position.clone().add(V(.72,1.22,2.30)),waste.position.clone().add(V(.18,.23,-.18))]
  };
  const pointer=new T.Vector2(),ray=new T.Raycaster();
  let aspect=1,orbit=0,tilt=0,basePitch=0,panStart=null, dragging=false, scheduled=false;
  let current=window.afterHours?.picture()??{view:'calendar',clock:0,tubes:{control:null,spike:null},job:null};
  let lastView=current.view,lastReset=current.cameraReset,small=false;
  const viewport=by('viewport'),guide=by('lab-guide'),settings=by('lab-settings');
  const viewEl=renderer.domElement,defaultLabel=viewEl.getAttribute('aria-label');
  const spoon=scoopRig(accessories,service,camera,viewEl);
  const walkable=()=>walkScene(current);
  const walkActive=()=>!crashed&&canWalk(current)&&!settings.open&&!guide.open&&!viewport.classList.contains('holding-book');
  let walkPosition=null,entryY=standingY,entryTime=0,looking=false;
  const walkStart=V(0,0,0),gaze=V(0,0,-1);
  const pickButton=by('pick-glass'),pair=Glassware.pickupPair();
  let pickTimer;
  const pickup={tap:pair.tap,cancel(){
    pair.cancel();clearTimeout(pickTimer);pickButton.hidden=true;
  }};
  const walkControls=attachWalkControls(viewport,(direction,seconds)=>{
    if(!walkActive())return;
    if(store.inside())return store.walk(direction,seconds);
    window.afterHours.leaveEyeLevel();
    pickup.cancel();placement.forget();
    if(!walkPosition){
      entryY=cur.y;
      entryTime=performance.now();
    }
    walkPosition=stepInLab(walkPosition??walkStart,gaze,direction,seconds);
    if(current.free)store.cross(walkPosition,gaze,direction);
    window.afterHours?.setWalking(true);
    frames();
  });
  function updateWalkNav(){
    const enabled=walkActive();
    walkControls.update(enabled,!!current.free);
    if(!enabled){scoopInput.cancel();glassInput.cancel();cancelLook();placement.cancel();}
    by('carried-kit').hidden=!enabled||!placement.holding();
    viewEl.setAttribute('aria-label',!enabled?defaultLabel:
      'Interactive 3D lab. Drag to look, tap to use, move with WASD or arrow keys. Home resets the view.');
  }
  // Book lowering and the tour finish independently of the simulation.
  const overlays=new MutationObserver(()=>{updateWalkNav();frames();});
  overlays.observe(settings,{attributes:true,attributeFilter:['open']});
  overlays.observe(guide,{attributes:true,attributeFilter:['open']});
  overlays.observe(viewport,{attributes:true,attributeFilter:['class']});
  const exploring=()=>looking||!!walkPosition;
  const panorama=()=>current.view==='room'||current.view==='service'||exploring();
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const q=V(0,0,0);
  let crashed=false,lastFrame=0,slowFrames=0,lowered=false;
  function frames(){
    if(!scheduled&&!crashed){scheduled=true;requestAnimationFrame(frame);}
  }
  window.addEventListener('desk-pen',frames);
  function resize(){
    const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    aspect=w/h;small=aspect<.92;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,lowered?.87:small?1.16:1.25));
    renderer.setSize(w,h,false);camera.aspect=aspect;camera.updateProjectionMatrix();frames();
  }
  function pipettePose(now,t){
    const j=current.job,k=j?.key??'control',home=pipetteHome();
    pipette.scale.copy(rest.scale);
    if(!placement.ready('pipette')){
      pipette.position.copy(home);
      pipette.rotation.set(.09,0,-.07);
      pipette.quaternion.premultiply(rest.quaternion);
      drop.visible=false;
      return;
    }
    const holding=current.tool?.held;
    const depth=1.86,fy=Math.tan(T.MathUtils.degToRad(camera.fov)/2)*depth;
    const hand=camera.localToWorld(V(fy*aspect*(small?(current.free?.12:.65):.79),-fy*.62,-depth));
    const lean=new T.Quaternion().setFromEuler(new T.Euler(-.155,-.12,-.16));
    const facing=camera.quaternion.clone().multiply(lean);
    const vertical=new T.Quaternion();
    const ease=x=>x*x*(3-2*x);
    charge.visible=!!current.tool?.load;
    showPipetteVolume(current.tool?.volume??250);
    const tint={A:0xa7d5d8,B:0xb399d1,solvent:0xe0e0eb,ref:0xa8d6bf,control:0x91c8c2,spike:0xc4a4df};
    const liquidColor=data=>tint[data.reagent??data.key]??0xc6b9db;
    if(charge.visible)chargeMaterial.color.setHex(liquidColor(current.tool.load));
    plunger.rotation.y=j?.action==='dial'&&t<1?j.direction*t*Math.PI*.50:0;
    plunger.position.y=.468;
    if(holding||j?.action==='lower'&&t<1){
      drop.visible=false;
      const kind=j?.action;
      if(!reduced.matches&&t<1&&(kind==='lift'||kind==='lower')){
        const f=ease(kind==='lift'?t:1-t);
        q.copy(home).lerp(hand,f);q.y+=.24*Math.sin(f*Math.PI);
        pipette.position.copy(q);pipette.quaternion.copy(vertical).slerp(facing,f);return;
      }
      if(holding&&!reduced.matches&&t<1&&['aspirate','transfer','aspirateSample','depositSample','discard'].includes(kind)){
        const fill=kind==='aspirate'||kind==='aspirateSample';
        const vessel=current.free&&pieces[j.glassId];
        const opening=vessel?vessel.group.localToWorld(V(0,vessel.height,0)):
          kind==='aspirate'?stockPoint[j.reagent]():
          kind==='discard'?wasteOpening():
          mouth(kind==='depositSample'||j.vial?vials[k]:react[k],V(0,0,0));
        const down=opening.clone().add(V(0,fill?-.041:.034,0)), above=opening.clone().add(V(0,.23,0));
        if(vessel&&fill){
          // Approach the actual meniscus, keeping the barrel out of a narrow neck.
          const level=vessel.level;
          down.y=opening.y-T.MathUtils.clamp(vessel.height-level+.008,.02,.17);
        }
        const aboveTime=.34,nadir=.49,leave=.66,depart=.79;
        let f=0;
        if(t<aboveTime){f=ease(t/aboveTime);q.copy(hand).lerp(above,f);q.y+=.16*Math.sin(f*Math.PI);}
        else if(t<nadir){f=1;q.copy(above).lerp(down,ease((t-aboveTime)/(nadir-aboveTime)));}
        else if(t<leave){f=1;q.copy(down);plunger.position.y-=.022*Math.sin((t-nadir)/(leave-nadir)*Math.PI);}
        else if(t<depart){f=1;q.copy(down).lerp(above,ease((t-leave)/(depart-leave)));}
        else{f=1-ease((t-depart)/(1-depart));q.copy(hand).lerp(above,f);q.y+=.13*Math.sin(f*Math.PI);}
        pipette.position.copy(q);pipette.quaternion.copy(facing).slerp(vertical,f);
        chargeMaterial.color.setHex(liquidColor(j));charge.visible=fill?t>=.51:t<.55||!!current.tool.load;
        if(!fill&&t>.52&&t<.71){
          drop.visible=true;drop.position.set(down.x,opening.y-(t-.52)*.75,down.z);
          drop.material.color.setHex(liquidColor(j));drop.scale.set(.77,1.15,.77);
        }
        return;
      }
      if(holding){
        pipette.position.copy(hand);pipette.quaternion.copy(facing);return;
      }
    }
    pipette.position.copy(home);pipette.rotation.set(.09,0,-.07);drop.visible=false;
  }
  const slots={
    plate:auxiliary.place,dryer:auxiliary.deck,
    sink:sink.position.clone().add(V(0,.823,.407)),
    pan:instrument.position.clone().add(V(0,.245,-.022))
  };
  const tiltedWater=pouringWater(pieces.beaker.water.material,Glassware);
  const originalScreen=balanceScreen.material.map;
  // Repaint a single full-height LCD texture as the mass settles.
  const readingTexture=tex(512,120,()=>{});
  const unitButton=by('markers').querySelector('[data-part="glass:unit"]');
  let readingText='',lastPose=0;
  let hovered='',pendingAmount=0;
  let panLoad=null,guardUntil=0;
  function updateGuard(state,now,action){
    if(!state){
      panLoad=null;guardUntil=0;
      shield.scale.y=1;shield.position.y=guardDoor.position.y=0;
      return false;
    }
    const load=Glassware.at(state,'pan')??(state.paper==='pan'?'paper':null);
    if(load!==panLoad){
      panLoad=load;
      guardUntil=now+480;
    }
    // Slide the sash during transfers. Extend the chamber above its base
    // only as far as needed for glassware taller than the original guard.
    const height=specs[load]?.height??0;
    const tipping=load&&['paper','rod'].includes(action?.source)&&action.destination===load&&now<action.start+action.duration;
    const clearance=tipping ? (action.source==='rod'?.81:.46)*T.MathUtils.smoothstep(Math.min(now-action.start,action.start+action.duration-now),0,210):0;
    const scale=Math.max(1,(height+.070+clearance)/.39);
    shield.scale.y=scale;shield.position.y=.20*(1-scale);
    if(load&&current.tool?.held&&current.job?.glassId===load)
      guardUntil=Math.max(guardUntil,current.job.at+1000);
    if(action&&(action.destination==='pan'||load&&action.destination===load)){
      guardUntil=Math.max(guardUntil,action.start+action.duration);
    }
    const remaining=guardUntil-now;
    guardDoor.position.y=reduced.matches?0:.38*T.MathUtils.smoothstep(remaining,0,210);
    return remaining>0&&!reduced.matches;
  }
  function opening(id){
    if(id==='drain')return sink.position.clone().add(V(-.32,.831,.54));
    if(id==='waste')return service.worldToLocal(wasteOpening());
    if(id==='solidWaste')return bin.clone().add(V(0,.25,0));
    if(id==='pan')return slots.pan.clone().add(V(0,.05,0));
    if(id==='salt')return jar.position;
    const [kind,key]=id.split(':');
    const rackTarget=kind==='rack';
    return service.worldToLocal(mouth((rackTarget?react:vials)[key],V(0,0,0)));
  }
  function liquidLevel(id,ml){
    const p=pieces[id],{water}=p,spec=specs[id];
    water.visible=ml>0;
    if(!water.visible){p.level=0;p.lastML=0;return;}
    // Keep the original top surface when looking down into a vessel.
    const reading=current.eyeLevel===id?1:0;
    if(water.userData.surface)water.userData.surface.value.z=reading;
    if(p.lastML===ml)return;
    p.lastML=ml;
    const level=p.level=Glassware.levelAt(spec,ml);
    if(spec.shape==='beaker'){
      water.scale.y=Math.max(.0001,level-.034);
      water.position.y=.034+water.scale.y/2;
      return;
    }
    // Revolve the wetted inner profile and a concave surface into a
    // reusable buffer. The lowest point coincides with the reading.
    const bottom=spec.profile?.[0].y??.034;
    const rise=Math.min(.0045,level-bottom,(spec.height-level)*.5);
    const edge=level+rise,radius=Glassware.radiusAt(spec,edge);
    const section=[[0,bottom]];
    for(const {y,radius:r} of spec.profile??[])if(y<edge)section.push([r,y]);
    if(!spec.profile)section.push([radius,bottom]);
    section.push([radius,edge],[radius*.93,level+rise*.38],[radius*.72,level+rise*.08],[radius*.39,level],[0,level]);
    const sides=28,count=(spec.profile?.length??1)+6;
    if(!water.userData.dynamic){
      water.geometry.dispose();
      water.geometry=new T.LatheGeometry(Array.from({length:count},(_,i)=>new T.Vector2(radius,i)),sides);
      // Draw after the translucent inner and outer glass walls, before
      // the graduation decal, so the liquid is legible against the room.
      water.renderOrder=2;
      // A translucent contact band on the actual liquid. At eye height
      // the curved edge is strongest at grazing angles. Keep the centre
      // clear down to the calibrated low point of the meniscus.
      const surface=water.userData.surface={value:new T.Vector3()};
      water.material=water.material.clone();
      water.material.onBeforeCompile=shader=>{
        shader.uniforms.liquidSurface=surface;
        shader.vertexShader='varying vec2 contact;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec2 radial=normalize(position.xz+vec2(1e-9));
          contact=vec2((mat3(modelViewMatrix)*vec3(radial.x,0.,radial.y)).x/length(modelViewMatrix[0].xyz),position.y);`);
        shader.fragmentShader='varying vec2 contact; uniform vec3 liquidSurface;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          float edge=pow(min(1.,abs(contact.x)),4.);
          float line=liquidSurface.x+liquidSurface.y*edge;
          float delta=(contact.y-line)/max(liquidSurface.y,.000001);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016,.105,.165),liquidSurface.z*smoothstep(-.45,-.18,delta));
          diffuseColor.a*=1.-liquidSurface.z*smoothstep(-.06,.08,delta);`);
      };
      water.userData.dynamic=true;
      water.frustumCulled=false;
    }
    water.userData.surface.value.set(level,rise,reading);
    const pos=water.geometry.attributes.position;
    for(let i=0;i<=sides;i++){
      const theta=i*2*Math.PI/sides,sin=Math.sin(theta),cos=Math.cos(theta);
      for(let j=0;j<count;j++){
        const [r,y]=section[j]??section.at(-1);
        pos.setXYZ(i*count+j,sin*r,y,cos*r);
      }
    }
    pos.needsUpdate=true;
    water.geometry.computeBoundingSphere();
  }
  // The rear station faces the opposite direction. Keep both the mesh and
  // its pour target in that same parent space, even across the room.
  function restingPoint(id,v){
    if(v.slot!=='table')return slots[v.slot]??pieces[id].home;
    const {x,y,z}=v.point;
    const bottom={beaker:.010,flask:.013,cylinder:-.0005}[specs[id].shape];
    return service.worldToLocal(V(x,y-bottom,z));
  }
  let lastGlass=null;
  function drawGlass(now,t){
    const state=current.free&&current.glass;
    const returning=state!==lastGlass;
    lastGlass=state;
    const guardMoving=updateGuard(state,now,current.motion);
    auxiliary.reset(!!state);
    stationery.visible=!state;
    kit.visible=stirrer.visible=paper.visible=scoop.visible=!!state;
    faucet.scale.y=state?1.37:1;
    stream.visible=!!state?.running;
    tiltedWater.mesh.visible=false;jet.visible=false;pendingAmount=0;
    for(const p of Object.values(pieces)){
      if(p.original){p.original.visible=!state;p.calibrated.visible=!!state;}
      if(p.plug)p.plug.visible=false;
    }
    if(!state){
      for(const p of Object.values(pieces)){
        p.group.position.copy(p.home);p.group.rotation.z=0;p.group.scale.setScalar(1);
        p.bed.visible=p.water.visible=p.halo.visible=false;
        if(p.film)p.film.visible=false;
      }
      balanceScreen.material.map=originalScreen;
      return false;
    }
    window.afterHours.settleWater();
    const held=Glassware.held(state);
    const halfHeight=Math.tan(T.MathUtils.degToRad(camera.fov)/2);
    const depth=Math.max(1.22,(specs[held]?.height??.25)/halfHeight,.48/(aspect*halfHeight));
    // Keep the grip outside the working area when the camera moves.
    // Keep the hand in front of the counter even at the closest stop.
    // Scale it with depth so its screen footprint stays consistent.
    const gripScale=Math.min(1,.66/depth);
    const gripX=held==='cloth'&&small?.70:small&&(held==='rod'||held==='paper')?.64:small?.84:.79;
    const gripY=small&&held&&!specs[held]?-.50:-.67;
    const hand=service.worldToLocal(camera.localToWorld(V(gripX*depth*halfHeight*aspect,gripY*depth*halfHeight,-depth).multiplyScalar(gripScale)));
    if(held&&current.eyeLevel===held){
      // Lift the actual glass out of its low carry pose before reading
      // it, including when the visitor was looking steeply down.
      const forward=camera.getWorldDirection(V()).setY(0).normalize();
      const lift=camera.position.clone().addScaledVector(forward,.46);
      lift.y-=.28;
      hand.copy(service.worldToLocal(lift));
    }
    const blend=returning||reduced.matches?1:1-Math.exp(-Math.min(.08,(now-lastPose)/1000)*17);
    lastPose=now;
    const pipId=t<1&&!reduced.matches&&current.tool?.held?current.job?.glassId:null;
    const action=current.motion;
    const progress=action&&!reduced.matches?T.MathUtils.clamp((now-action.start)/action.duration,0,1):1;
    const active=progress<1,source=active?action.source:null,dest=active?action.destination:null;
    const reach=T.MathUtils.smoothstep(progress,0,.28)*(1-T.MathUtils.smoothstep(progress,.72,1));
    const flow=T.MathUtils.smoothstep(progress,.28,.72);
    pendingAmount=active?action.amount*(1-flow):0;
    let moving=active||guardMoving;
    function follow(obj,target){
      if(obj.position.distanceTo(target)<.001||!obj.position.lengthSq())obj.position.copy(target);
      else{obj.position.lerp(target,blend);moving=true;}
    }
    const inverting=source==='stopper';
    const receiverId=pipId||dest,receiver=pieces[receiverId];
    const target=receiver?restingPoint(receiverId,state.vessels[receiverId]).clone():null;
    const extend=pipId?T.MathUtils.smoothstep(t,0,.29)*(1-T.MathUtils.smoothstep(t,.79,1)):reach;
    if(receiver&&state.vessels[receiverId].slot==='cabinet'){
      // Draw the receiver clear of the shelf above it while pouring.
      target.z+=.48*extend;
      target.y=T.MathUtils.lerp(target.y,T.MathUtils.clamp(target.y,1.04,1.74-receiver.height/2),extend);
    }
    const mouth=receiver?target.clone().add(V(0,receiver.height,0)):active?opening(dest):null;
    const stirring=source==='rod';
    const rodScale=small?.31:.47;
    if(stirring){
      // Approach from above the live mouth, then insert vertically.
      // Even the smallest flask neck must clear the full circular sweep.
      const spec=specs[dest],neck=spec.r*(spec.shape==='flask'?.27:1);
      const dip=T.MathUtils.smoothstep(progress,.28,.37)*(1-T.MathUtils.smoothstep(progress,.63,.72));
      const radius=Math.min(.057,(neck-.019)*.72)*dip;
      const phase=flow*Math.PI*6;
      const tip=mouth.clone().add(V(radius*Math.cos(phase),.06-dip*(receiver.height+.011),radius*Math.sin(phase)));
      stirrer.position.copy(hand).lerp(tip,reach);
      stirrer.rotation.z=-.23*(1-reach);
      stirrer.scale.setScalar(T.MathUtils.lerp(rodScale,1,reach));
    }else{
      follow(stirrer,held==='rod'?hand:rodHome);
      stirrer.rotation.z=held==='rod'?-.23:0;
      stirrer.scale.setScalar(held==='rod'?rodScale:1);
    }
    for(const [id,p] of Object.entries(pieces)){
      const vessel=state.vessels[id],slot=vessel.slot;
      const sliding=slide?.id===id;
      p.halo.visible=sliding||hovered==='glass:'+id&&current.markerIds.includes(hovered);
      p.group.rotation.z=0;
      const size=slot==='hand'?gripScale*(small?.62:1):1;
      p.group.scale.setScalar(id===source?T.MathUtils.lerp(size,1,reach):size);
      if(slot==='dryer'){
        auxiliary.rack(p,source==='wash'&&id===dest?progress:1,follow);
      }else if(inverting&&id===dest){
        // Seat the plug before rotating. Pivot around the flask centre
        // in front of the viewer, then unstopper only when upright.
        const ramp=(a,b)=>T.MathUtils.smoothstep(progress,a,b);
        const seal=ramp(0,.15)*(1-ramp(.85,1));
        const turn=ramp(.16,.47)*(1-ramp(.53,.84));
        const angle=turn*Math.PI;
        p.plug.visible=true;p.plug.position.y=p.height+.048*(1-seal);
        p.plug.scale.setScalar(seal);
        const middle=service.worldToLocal(camera.localToWorld(V(.10,-.045,-.66)));
        p.group.rotation.z=angle;
        const pivot=V(0,p.height*size*.5,0).applyAxisAngle(V(0,0,1),angle);
        p.group.position.copy(hand).lerp(middle.sub(pivot),reach);
      }else if(id===source){
        const angle=reach*(1.55+.54*flow);
        const lipRadius=specs[id].profile?Glassware.radiusAt(specs[id],p.height)+.006:specs[id].r;
        const lip=mouth.clone().add(V(0,dest==='drain'?.46:.24,0));
        const origin=lip.clone().sub(V(-lipRadius,p.height,0).applyAxisAngle(V(0,0,1),angle));
        p.group.rotation.z=angle;
        p.group.position.copy(slot==='sink'?slots.sink:hand).lerp(origin,reach);
        jet.visible=dest!=='solidWaste'&&progress>=.28&&progress<=.72;
        jet.position.copy(mouth).lerp(lip,.5);jet.scale.y=lip.y-mouth.y;
      }else if(sliding){
        p.group.position.copy(restingPoint(id,slide));
        p.group.position.y+=.055;
      }else if(p===receiver)p.group.position.copy(target);
      else follow(p.group,slot==='hand'?hand:restingPoint(id,vessel));
      const draw=pipId===id&&current.job.action==='aspirateSample';
      const beforeTip=pipId===id&&t<(draw?.51:.56)?current.job.volume*(draw?1:-1)/1000:0;
      const solidTransfer=source==='paper'||dest==='solidWaste';
      const delta=source===id?pendingAmount:dest===id?-pendingAmount:0;
      const ml=vessel.ml+beforeTip+(solidTransfer?0:delta);
      const dissolving=(stirring||inverting)&&dest===id;
      const grams=(vessel.solid||0)*(dissolving?1-flow:1)+(solidTransfer?delta:0);
      p.bed.visible=grams>0;
      if(p.bed.visible){
        const size=Math.cbrt(grams),radius=Math.min(specs[id].r*.65,.044*size);
        const h=Math.min(.035,.021*size);
        p.bed.scale.set(radius,h,radius);
        p.bed.position.y=.032+h/2;
      }
      if(p.group.rotation.z>.02&&ml>0){
        p.water.visible=false;
        tiltedWater.show(p.group,specs[id],ml);
      }else liquidLevel(id,ml);
      showResidue(p,specs[id],vessel,ml,grams,action?.source==='wash'&&id===action.destination?progress:0,id===source?flow:1);
    }
    if(auxiliary.update(state,pieces,now,reduced.matches,hand,gripScale,wipePoint,follow))moving=true;
    if(pieces[held])anchors['glass:cabinet']={group:service,point:pieces[held].home};
    if(stream.visible){
      const placed=Glassware.at(state,'sink');
      const level=placed?pieces[placed].level:0;
      const bottom=level&&placed!==source?slots.sink.y+level:.824;
      stream.scale.x=stream.scale.z=state.fineFlow?.33:1;
      const nozzle=1.041+.314*faucet.scale.y;
      stream.scale.y=nozzle-bottom;stream.position.y=(nozzle+bottom)/2;
      if(placed&&state.vessels[placed].ml<specs[placed].capacity)moving=true;
    }
    paper.scale.setScalar(held==='paper'?T.MathUtils.lerp(gripScale,1,reach):1);
    paper.rotation.z=0;
    grains.visible=false;
    if(source==='paper'||dest==='solidWaste'){
      grains.position.copy(mouth);
      const fall=receiver?receiver.height-.034:0;
      grains.visible=flow>0&&flow<1;
      grains.children.forEach((grain,i)=>{
        const drop=T.MathUtils.clamp((flow-i*.022)*1.65,0,1);
        grain.visible=drop>0&&drop<1;
        const start=source==='paper'?.135:.24;
        grain.position.y=start-(start+fall+.01)*drop*drop;
      });
    }
    if(source==='paper'){
      const angle=reach*1.12;
      const tip=mouth.clone().add(V(0,.135,0));
      const grip=tip.sub(V(-.133,.015,0).applyAxisAngle(V(0,0,1),angle));
      paper.rotation.z=angle;
      paper.position.copy(hand).lerp(grip,reach);
    }else{
      follow(paper,state.paper==='hand'?hand:state.paper==='pan'?slots.pan:paperHome);
    }
    const spoonAction=source==='scoop'?action:null;
    if(spoon.draw(state,now,returning||reduced.matches,scoopPreview,spoonAction,progress,reach,flow,mouth))moving=true;
    const mass=source==='paper'?pendingAmount:state.solid-(source==='scoop'&&dest==='pan'?pendingAmount:0);
    heap.position.x=source==='paper'?-.105*reach:0;
    heap.visible=mass>0;heap.scale.setScalar(Math.min(1.32,Math.cbrt(mass/3)));
    heap.position.y=.0075+.0275*heap.scale.y;
    const pendingMass=dest==='pan'||state.vessels[dest]?.slot==='pan'?pendingAmount:0;
    const reading=Glassware.displayMass(Glassware.reading(state)-pendingMass,state.unit);
    if(reading!==readingText){
      const lcd=readingTexture.image.getContext('2d');
      lcd.fillStyle='#283639';lcd.fillRect(0,0,512,120);
      lcd.fillStyle='#e0f3e9';lcd.font='700 94px monospace';
      lcd.textAlign='right';lcd.fillText(reading,500,90,488);
      readingTexture.needsUpdate=true;
      readingText=reading;
    }
    // The same reading remains legible on the local touch control at a distance.
    if(unitButton.textContent!==reading){
      unitButton.textContent=reading;
      unitButton.setAttribute('aria-description',reading);
    }
    balanceScreen.material.map=readingTexture;
    return moving;
  }
  const sight=new T.Raycaster();
  sight.camera=camera;
  const observer=glassObserver(camera,(point,angle,distance,id)=>{
    const outward=V(Math.sin(angle),0,Math.cos(angle));
    sight.far=distance+.04;
    for(const margin of [0,-.042,.042]){
      const origin=point.clone().add(V(margin*outward.z,0,-margin*outward.x));
      sight.set(origin,outward);
      if(firstContact(sight,world,id))return false;
    }
    return true;
  });
  let spectroscopy;
  const kineticsKit=[...Object.values(parts),notes,pipette,drop,wiring.leads,feedStrip];
  function frame(now){
    scheduled=false;if(crashed)return;
    observer.restore();
    const vis=current.view==='vis';
    if(vis&&!spectroscopy)spectroscopy=buildVis(scenery,pipette,stage);
    const calendarShot=vis?spectroscopy.pose(aspect):current.view==='calendar'?schedule.camera(stage.clientWidth,stage.clientHeight):null;
    const [eye,originalCenter]=presets[current.view]??presets.room;
    const desired=calendarShot?.eye??eye.clone(), center=calendarShot?.target??originalCenter.clone();
    const atPaper=current.view==='desk'&&current.deskOpen;
    const roomLens=small?55:T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(3.77/(4.06*aspect))),49,66);
    const fov=calendarShot?calendarShot.fov:current.view==='scan'?(small?57:36):current.view==='service'?(small?56:T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(4.58/(5.27*aspect))),48,63)):current.view==='room'?roomLens:(small?43:38);
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    if(atPaper){
      const w=stage.clientWidth,h=stage.clientHeight, [px]=PaperProjection.size(w,h);
      const d=h*pageW/(2*Math.tan(T.MathUtils.degToRad(fov*.5))*px);
      center.copy(deskHome.localToWorld(V(0,pageY,0)));
      desired.copy(center).add(V(.245*d,.970*d,0));
      const shift=small?.048:.327;
      center.z+=shift;desired.z+=shift;
    }
    if(small&&!vis&&!atPaper&&current.view!=='service'&&current.view!=='scan'&&current.view!=='calendar'){
      const extra=current.view==='room'?1.14:current.view==='prep'?1.38:1.11;
      desired.sub(center).multiplyScalar(extra).add(center);
      if(current.view==='room')desired.y=standingY;
    }
    if(current.free&&['cabinet','sink'].includes(current.view)){
      const width={cabinet:2.08,sink:1.42}[current.view];
      const minHeight=current.view==='cabinet'&&!small?2.94:0;
      const minDistance=Math.max(minHeight,width/aspect)/(2*Math.tan(T.MathUtils.degToRad(fov)/2));
      const offset=desired.clone().sub(center);
      if(offset.length()<minDistance)desired.copy(center).add(offset.setLength(minDistance));
    }
    // The original portrait close-up crops the side bench. Follow just
    // the tipping action, then settle back into the exact preset.
    if(small&&current.view==='pan'&&!exploring()&&current.motion?.source==='paper'&&!reduced.matches){
      const u=(now-current.motion.start)/current.motion.duration;
      const follow=T.MathUtils.smoothstep(u,0,.24)*(1-T.MathUtils.smoothstep(u,.70,1));
      center.x+=.28*follow;
    }
    let entering=false;
    const aim=center.clone();
    if(panorama()||walkable()){
      if(walkable())walkStart.copy(desired);
      // Ease the initial return from a close-up. Compute the reference
      // pitch before translating, so walking never tracks the subject.
      if(walkPosition){
        desired.y=enterStandingView(entryY,now-entryTime,reduced.matches);
        entering=desired.y!==standingY;
      }
      const look=center.clone().sub(desired).applyAxisAngle(up,orbit);
      basePitch=Math.atan2(look.y,Math.hypot(look.x,look.z));
      tilt=limitTilt(tilt,basePitch);
      right.copy(look).cross(up).normalize();look.applyAxisAngle(right,tilt);
      if(walkable()){
        gaze.copy(look);
        if(walkPosition)desired.set(walkPosition.x,desired.y,walkPosition.z);
      }
      aim.copy(desired).add(look);
    }else if(!atPaper){
      const shift=desired.clone().sub(center).applyAxisAngle(up,orbit);desired.copy(center).add(shift);
    }
    destinationFacing.setFromRotationMatrix(lookMatrix.lookAt(desired,aim,up));
    const cameraMoving=cur.distanceToSquared(desired)>.000014||camera.quaternion.angleTo(destinationFacing)>.003;
    const firstFrame=lastFrame===0,gap=now-lastFrame;lastFrame=now;
    // A slightly longer lean into the desk; looking up and the other views keep the usual pace.
    const cameraEaseMs=atPaper?148:124;
    const smooth=1-Math.exp(-Math.max(16,Math.min(gap,650))/cameraEaseMs);
    if(!firstFrame&&cameraMoving&&!reduced.matches){
      // Translation is already integrated in real time. Avoid coasting after release.
      if(walkPosition)cur.copy(desired);else cur.lerp(desired,smooth);
      // Follow the pointer directly. Reserve easing for preset transitions.
      if(looking)camera.quaternion.copy(destinationFacing);
      else camera.quaternion.slerp(destinationFacing,smooth);
    }
    else{cur.copy(desired);camera.quaternion.copy(destinationFacing);}
    camera.position.copy(cur);camera.updateMatrixWorld();
    const j=current.job,t=j?Math.min(1,Math.max(0,(now-j.at)/(({aspirate:1080,transfer:1000,aspirateSample:980,depositSample:980,discard:940,wait:920,lift:560,lower:420,bookLift:340,bookLower:370,dial:210})[j.action]??670))):1;
    const deskDay=current.course?.day??0;
    if(deskDay!==lastDeskDay){
      lastDeskDay=deskDay;
      deskFace.material.map=deskMaps[deskDay===5?1:0];
    }
    notes.visible=!current.free&&(!current.bookOpen||(j?.action==='bookLift'&&t<.80&&!reduced.matches));
    notes.position.copy(bookHome);notes.rotation.set(0,.25,0);
    if(!reduced.matches&&(j?.action==='bookLift'||j?.action==='bookLower')&&t<1){
      const u=j.action==='bookLift'?t:1-t;
      notes.position.y+=.34*u;
      notes.position.z+=.40*u;
      notes.rotation.x=.47*u;
    }
    const progress=current.scan&&!reduced.matches?T.MathUtils.clamp((now-current.scan.at)/current.scan.duration,0,1):null;
    const sweepProgress=progress===null?1:T.MathUtils.clamp((progress-.13)/.70,0,1);
    const scanning=progress!==null&&progress<1;
    const mix=j?.action==='mix'&&t<1&&!reduced.matches;
    const archive=current.lessonDisplay?.rig==='archive'?current.lessonDisplay:null;
    referenceBottle.visible=current.lessonDisplay?.mode==='pipette'&&!archive&&!['branch','stress'].includes(current.lessonDisplay?.rig);
    const atService=current.view==='service'&&!(current.free&&exploring());
    pipette.visible=!((current.view==='calendar'||atService||scanning)&&current.tool?.held);
    const movingKit=placement.update(now);
    auxiliary.syncPlate();
    wiring.update(placement.ready('probe'),placement.ready('vials'));
    const glassAnimating=drawGlass(now,t);
    // A previous selection may still be in memory after walking around.
    // Don't offer a shortcut across the room to a vessel behind the viewer.
    const tools=by('glass-tools');
    if(!tools.hidden&&!current.eyeLevel){
      const selected=pieces[current.readable];
      const p=selected?.group.localToWorld(V(0,selected.height/2,0)).project(camera);
      tools.toggleAttribute('data-away',placement.holding()||!!p&&current.glass.vessels[current.readable].slot!=='hand'&&
        (p.z< -1||p.z>1||Math.abs(p.x)>1.16||Math.abs(p.y)>1.22));
    }else tools.removeAttribute('data-away');
    pipettePose(now,t);
    const read=current.eyeLevel;
    const bending=observer.apply(read,current.glass?.vessels[read]?.slot,pieces[read],specs[read],gap,reduced.matches||!current.free);
    dockLabel.visible=!current.free&&!archive;freeDockLabel.visible=!!current.free||!!archive;
    for(const k of ['control','spike']){
      react[k].freeLabel.visible=vials[k].freeLabel.visible=!!current.free;
      const sampled=!!current.tubes[k],stopped=!!current.tubes[k]?.quenched;
      const inUse=k==='control'||!['branch','design'].includes(current.lessonDisplay?.rig)||current.lessonDisplay.paired;
      react[k].body.visible=inUse&&(!archive||k==='control');vials[k].body.visible=inUse;
      if(react[k].replayLabel)react[k].replayLabel.visible=!!archive;
      vials[k].replayLabel.visible=!!archive;
      const aSpike=k==='spike'&&current.lessonDisplay?.rig==='stress'&&current.lessonDisplay.stock==='A';
      if(k==='spike')react[k].aLabel.visible=vials[k].aLabel.visible=aSpike;
      react[k].lessonLabel.visible=vials[k].lessonLabel.visible=inUse&&!current.free&&!aSpike&&!archive;
      react[k].pivot.rotation.z=mix&&(!j.keys||j.keys.includes(k))?Math.sin(t*Math.PI*3)*.115*(1-t):0;
      const b=current.bases?.[k],v=b?b.A+b.B+b.solvent:0;
      const change=j?.action==='transfer'&&j.key===k&&t<.56&&!reduced.matches;
      const previous=change?(j.volume??0):0;
      const pull=j?.action==='aspirateSample'&&!j.vial&&j.key===k&&t<.51&&!reduced.matches?j.volume:0;
      const pouring=current.motion?.destination==='rack:'+k?pendingAmount*1000:0;
      const actual=Math.max(0,v-pouring-previous-(current.removed?.[k]??0)+pull);
      react[k].fill.joint.visible=actual>0;
      react[k].fill.level(fillHeight(actual,FreeBench.capacity.tube,tubeSize.fill));
      if(current.free){
        const incoming=j?.action==='depositSample'&&j.key===k&&t<.56&&!reduced.matches;
        const outgoing=j?.action==='aspirateSample'&&j.vial&&j.key===k&&t<.51&&!reduced.matches;
        const added=current.motion?.destination==='vials:'+k?pendingAmount*1000:0;
        const volume=(incoming?j.previousVolume:current.tubes[k]?.volume??0)+(outgoing?j.volume:0)-added;
        vials[k].fill.joint.visible=volume>0;vials[k].fill.level(fillHeight(volume,FreeBench.capacity.vial,vialSize.fill));
      }else{
        vials[k].fill.joint.visible=sampled&&!(j?.action==='depositSample'&&j.key===k&&t<.56&&!reduced.matches);
        vials[k].fill.level(fillHeight(TwinBench.aliquot,FreeBench.capacity.vial,vialSize.fill));
      }
      vials[k].ring.visible=stopped;
      const flash=stopped&&t<1&&(j?.action==='quenchBoth'||j?.action==='quench'&&j.key===k)&&!reduced.matches;
      vials[k].ring.scale.setScalar(flash?1+.3*Math.sin(Math.PI*t):1);
      const head=scanHeads[k];
      const active=scanning&&sweepProgress>0&&sweepProgress<1&&sampled&&(!current.scan.keys||current.scan.keys.includes(k));
      head.sweep.visible=active;
      if(active){
        head.sweep.position.y=T.MathUtils.lerp(.296,.097,sweepProgress);
        const power=Math.sin(Math.PI*sweepProgress);
        head.bandMat.opacity=.48+.42*power;head.fogMat.opacity=.16+.22*power;
      }
      head.barMat.color.setHex(scanning&&(!archive||archive.key===k)?head.color:0x51495e);
      head.seat.visible=!!current.free;
      if(current.free){
        const selected=current.free.channel&&placement.ready('probe')&&current.free.key===k;
        head.seat.material.color.setHex(active?0xffffff:selected?head.color:!sampled?0x484754:0x716878);
      }
    }
    const wasteVolume=Math.max(0,(current.waste??0)-(current.motion?.destination==='waste'?pendingAmount*1000:0)-
      (j?.action==='discard'&&t<.56&&!reduced.matches?j.volume:0));
    wasteFill.joint.visible=wasteVolume>0;
    wasteFill.level(fillHeight(wasteVolume,FreeBench.capacity.waste,.305));
    const isTick=j?.action==='wait'&&t<1&&!reduced.matches;
    dialLamp.material.color.setHex(scanning?0xd9b2f1:(current.read||current.lessonDisplay?.readings.length||current.free?.channel)?0xbde0cf:0x79717e);
    dialLamp.scale.setScalar(scanning?1+.25*Math.sin(progress*3*Math.PI)**2:1);
    showProbe(current.read,scanning?progress:null,current.course,current.lessonDisplay,current.free,current.scan?.keys);
    const calendarMarking=schedule.draw(current.course,now,!reduced.matches);
    feedStrip.visible=!!archive;
    if(archive)feedLamps.forEach((lamp,i)=>{lamp.material=archive.readings.length&&archive.index===2?steel:i===archive.index?lilac:i<archive.index?steel:darkSteel;});
    const clock=current.lessonDisplay?Math.round(current.lessonDisplay.age*100):current.clock;
    showTimer(isTick?Math.round(T.MathUtils.lerp(j.from,j.to,t*t*(3-2*t))):clock,isTick?t:1,isTick?j.to-j.from:0,current.lessonDisplay&&!archive?'a.u.':'min',archive);
    parkPen.visible=!sheet.hasAttribute('data-inking');
    deskFace.visible=!atPaper||sheet.hidden;
    const archived=Math.min(5,Number(sheet.dataset.archived)||0);
    discardDeck.visible=archived>0;
    const olderLeaves=Math.max(0,archived-1);
    paperLeaves.forEach((leaf,i)=>{leaf.visible=i<olderLeaves;});
    looseSheet.position.y=olderLeaves*.007+.006;
    if(archived)paintArchive(sheet.dataset.archivePreview);
    if(!vis)positionMarkers();
    positionCalendar();positionPaper(atPaper,cameraMoving);
    guideFrame(now,!reduced.matches&&t<1);
    // The projected sheet already shows the newest archived page in the close-up.
    looseSheet.visible=archived>0&&!(atPaper&&!archiveSheet.hidden&&archiveSheet.hasAttribute('data-anchored'));
    const masked=vis?kineticsKit.filter(o=>o.visible):null;
    if(masked)for(const o of masked)o.visible=false;
    if(spectroscopy){
      if(spectroscopy.group.visible!==vis)renderer.shadowMap.needsUpdate=true;
      spectroscopy.group.visible=vis;
      if(vis&&spectroscopy.draw(camera,now,current.bookOpen))frames();
    }
    const start=performance.now();
    try{renderer.render(world,store.frame(now,!!current.free));}catch(e){store.reset(false);crashed=true;updateWalkNav();renderer.domElement.hidden=true;by('fallback').hidden=false;by('renderer-note').textContent='The 3D view could not start. The controls still work.';by('look-help').hidden=true;window.afterHours?.graphicsFallback();return;}
    if(masked)for(const o of masked)o.visible=true;
    if(performance.now()-start>95)slowFrames++;
    if(slowFrames>=2&&!lowered){lowered=true;resize();}
    if(bending||movingKit||glassAnimating||(entering||cameraMoving||t<1||scanning||calendarMarking)&&!reduced.matches)frames();
  }
  function positionPaper(show,cameraInFlight){
    if(!show||sheet.hidden){
      delete sheet.dataset.anchored;delete underSheet.dataset.anchored;delete archiveButton.dataset.anchored;delete archiveSheet.dataset.anchored;return;
    }
    const w=stage.clientWidth,h=stage.clientHeight;
    const [pw,ph]=PaperProjection.size(w,h);
    if(stage.style.getPropertyValue('--paper-w')!==pw+'px'){
      stage.style.setProperty('--paper-w',pw+'px');stage.style.setProperty('--paper-h',ph+'px');
    }
    const quad=pageCorners.map(v=>deskHome.localToWorld(v.clone()).project(camera)).map(v=>[(v.x+1)*w*.5,(1-v.y)*h*.5,v.z]);
    const width=Math.hypot(quad[1][0]-quad[0][0],quad[1][1]-quad[0][1]);
    if(quad.some(v=>v[2]<-1||v[2]>1)||width<47){delete sheet.dataset.anchored;delete underSheet.dataset.anchored;return;}
    const matrix=PaperProjection.matrix(quad.map(p=>p.slice(0,2)),pw,ph);
    if(matrix){
      stage.style.setProperty('--paper-matrix','matrix3d('+matrix.join(',')+')');sheet.dataset.anchored='';underSheet.dataset.anchored='';
      const ar=discardDeck.localToWorld(V(.282,.043,.045)).project(camera);
      const wide=w>755&&w/h>1.28;
      const ax=Math.max(wide?38:19,(ar.x+1)*w*.5),ay=Math.max(105,Math.min(h-100,(1-ar.y)*h*.5));
      archiveButton.style.setProperty('--archive-x',ax+'px');
      archiveButton.style.setProperty('--archive-y',ay+'px');
      const leftQuad=pageCorners.map(v=>discardDeck.localToWorld(V(v.x,looseSheet.position.y+.003,v.z)).project(camera))
        .map(v=>[(v.x+1)*w*.5,(1-v.y)*h*.5,v.z]);
      const left=PaperProjection.matrix(leftQuad.map(p=>p.slice(0,2)),pw,ph);
      if(left&&leftQuad.every(p=>p[2]>-1&&p[2]<1)){
        for(const el of [archiveSheet,archiveButton]){
          el.style.setProperty('--archive-w',pw+'px');el.style.setProperty('--archive-h',ph+'px');
          el.style.setProperty('--archive-matrix','matrix3d('+left.join(',')+')');
          el.dataset.anchored='';
        }
        archiveButton.dataset.wide=String(wide);
        archiveSheet.dataset.leafBounds=JSON.stringify({left:Math.min(...leftQuad.map(p=>p[0])),top:Math.min(...leftQuad.map(p=>p[1]))});
      }else{
        delete archiveSheet.dataset.anchored;delete archiveSheet.dataset.leafBounds;
        archiveButton.dataset.anchored='';archiveButton.dataset.wide='false';
      }
      if(!cameraInFlight&&sheet.hasAttribute('data-focus-pending')){
        delete sheet.dataset.focusPending;(sheet.inert?archiveButton:by('desk-title')).focus({preventScroll:true});
      }
    }else{delete sheet.dataset.anchored;delete underSheet.dataset.anchored;}
  }
  // Depth-tested light on the live cap, mouth or actuator. These are outside
  // the hit list and the static room batches, and never write depth or shadows.
  const bearing=by('cue-bearing'), guides=[];
  const cueEdge=new T.MeshBasicMaterial({color:0xfff2e0,transparent:true,depthWrite:false,toneMapped:false});
  const cueGlow=cueEdge.clone();cueGlow.color.setHex(0xddbfff);
  // Keep a narrow wash on the sides too: the cap alone can be edge-on.
  const wash=new T.MeshBasicMaterial({color:0xffe4c9,transparent:true,depthWrite:false,toneMapped:false});
  const controls={
    'rack:mix':[0,.144,.181,.097],timer:[.26,.39,.095,.084],
    probe:[.568,.313,.605,.112],
    desk:[0,.099,0,.33],book:[0,.142,0,.34]
  };
  function guidePoint(id){
    const {group}=anchors[id],[zone,key]=id.split(':');
    if(zone==='stock'){
      const {r,h}=bottleSize[key];
      return [stockPoint[key](),r*.8,r+.006,h-.035,.051];
    }
    if(id==='pipette')return [pipette.localToWorld(V(0,.475,0)),.068,.057,.279,0];
    if(id==='waste')return [wasteOpening(),.226];
    if(controls[id]){
      const [x,y,z,r]=controls[id];
      return [group.localToWorld(V(x,y,z)),r];
    }
    return zone==='vials'?[mouth(vials[key],V()),.116*vialSize.radial,.116*vialSize.radial,.32*vialSize.vertical,0]:
      [mouth(react[key],V()),.19*tubeSize.radial,.175*tubeSize.radial,.85*tubeSize.vertical,0];
  }
  function createGuide(){
    const group=new T.Group();
    for(const [mat,width] of [[cueGlow,.27],[cueEdge,.102]]){
      const rim=ring(1,width,mat,0,0,0,group);
      rim.renderOrder=mat===cueEdge?9:8;
    }
    const side=new T.Mesh(new T.CylinderGeometry(1,1,1,28,1,true),wash);
    side.renderOrder=7;
    group.add(side);group.userData.side=side;
    world.add(group);guides.push(group);return group;
  }
  let lastCue='',cueStart=0;
  function guideFrame(now,busy){
    const cue=current.cue;
    if(!cue&&!lastCue&&!viewport.hasAttribute('data-cue-busy'))return;
    viewport.toggleAttribute('data-cue-busy',!!cue&&busy);
    const active=cue&&!busy&&!current.bookOpen&&!current.deskOpen&&!current.selected&&
      !settings.open&&!guide.open&&!viewport.classList.contains('holding-book');
    const ids=active?cue.parts.filter(id=>anchors[id]&&current.markerIds.includes(id)):[];
    const signature=ids.join('|');
    if(signature!==lastCue){cueStart=now;lastCue=signature;}
    for(const group of guides)group.visible=false;
    bearing.hidden=true;
    if(!ids.length)return;
    const phase=reduced.matches?1:Math.min(1,(now-cueStart)/1450);
    const light=Math.sin(Math.PI*phase)**2;
    cueEdge.opacity=.78+.22*light;cueGlow.opacity=.17+.23*light;
    wash.opacity=.18+.24*light;
    if(phase<1)frames();
    let outside=null,visible=0;
    for(const id of ids){
      const [point,radius,width,height,offset]=guidePoint(id);
      const eye=point.clone().applyMatrix4(camera.matrixWorldInverse);
      const ndc=point.clone().project(camera);
      if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||Math.abs(ndc.z)>1){
        outside=eye;
        continue;
      }
      const group=guides[visible++]||createGuide();
      group.visible=true;group.position.copy(point);group.scale.setScalar(radius);
      group.rotation.x=id==='probe'?Math.PI/2:0;
      const side=group.userData.side;
      side.visible=!!height;
      if(height){
        side.scale.set(width/radius,height/radius,width/radius);
        side.position.y=-(height/2+offset)/radius;
      }
    }
    // One bearing, even for several equally valid choices. A target behind
    // the viewer requires turning rather than following the inverted projection.
    if(outside&&!visible){
      const dx=outside.x,dy=outside.z>=0?0:-outside.y;
      const w=stage.clientWidth,h=stage.clientHeight;
      const angle=Math.atan2(dy,dx),x=Math.cos(angle),y=Math.sin(angle);
      const span=Math.min((w/2-23)/Math.abs(x),Math.max(1,h/2-85)/Math.abs(y));
      const left=w/2+x*span;
      const bottom=left<192?h-192:current.tool?.held&&left>w-125?h-255:h-82;
      bearing.style.left=left+'px';
      bearing.style.top=T.MathUtils.clamp(h/2+y*span,78,Math.max(82,bottom))+'px';
      bearing.style.transform='translate(-50%,-50%) rotate('+angle+'rad)';
      bearing.hidden=false;
    }
  }
  function positionMarkers(){
    const active=current.markerIds??[],w=stage.clientWidth,h=stage.clientHeight,placed=[];
    const closeToScale=exploring()&&camera.position.distanceTo(instrument.getWorldPosition(V(0,0,0)))<2.85;
    // Keep floating equipment labels off the glass and its touch margin.
    const glassAreas=current.free?store.areas({left:0,top:0,width:w,height:h}):[];
    if(current.free)for(const [id,v] of Object.entries(current.glass.vessels)){
      if(v.slot!=='table')continue;
      const bounds=projectedGlass(pieces[id],camera,{left:0,top:0,width:w,height:h},specs[id].r);
      if(bounds)glassAreas.push(bounds);
    }
    const panel=by('scoop-adjust').hidden?by('pip-controls'):by('scoop-adjust');
    let keepClear=null;
    if(!panel.hidden){
      const host=stage.getBoundingClientRect(),controls=panel.getBoundingClientRect();
      keepClear={left:controls.left-host.left,top:controls.top-host.top,right:controls.right-host.left,bottom:controls.bottom-host.top};
    }
    // A relocated timer can sit in front of several instruments. Give its
    // drag handle priority so collision avoidance doesn't push it into the sky.
    const buttons=by('markers').children;
    const relocated=placement.moved('timer');
    // Keep the LCD and its one key together above the lid, including on phones.
    if(active.includes('probe:mode')&&placement.available('probe')&&!current.eyeLevel){
      const p=probe.localToWorld(V(0,.58,-.38)).project(camera);
      lcd.hidden=scanKey.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;
      if(!lcd.hidden){
        // Mirror the LCD on the dial only when it is small, cropped or
        // viewed from behind. At the instrument the LCD itself is enough.
        const a=probe.localToWorld(V(-.65,.45,.56)).project(camera);
        const b=probe.localToWorld(V(.41,.17,.56)).project(camera);
        const readable=(b.x-a.x)*w>204&&(a.y-b.y)*h>58&&
          a.x>-.98&&b.x<.98&&a.y<.96&&b.y>-.96;
        lcd.classList.toggle('legible',readable);
        const width=lcd.offsetWidth+4+scanKey.offsetWidth;
        const left=T.MathUtils.clamp((p.x+1)*w/2-width/2,5,w-width-5);
        const y=T.MathUtils.clamp((1-p.y)*h/2-27,83,h-98);
        lcd.style.left=(left+lcd.offsetWidth/2)+'px';
        scanKey.style.left=(left+width-scanKey.offsetWidth/2)+'px';
        lcd.style.top=scanKey.style.top=y+'px';
        placed.push({id:'probe',x:left+width/2,y,hw:width/2});
      }
    }else lcd.hidden=scanKey.hidden=true;
    for(const b of relocated?[...buttons].sort((a,b)=>(b.dataset.part==='timer')-(a.dataset.part==='timer')):buttons){
      const id=b.dataset.part,anchor=anchors[id];
      if(id.startsWith('probe:'))continue;
      if(!placement.available(id)||!active.includes(id)||!anchor){b.hidden=true;continue;}
      if(current.eyeLevel){
        // The handle itself can be above the frame while water is running.
        if(id==='glass:tap'&&current.glass.vessels[current.eyeLevel].slot==='sink'){
          b.hidden=false;b.classList.remove('direct');
          b.style.left=(w-60)+'px';b.style.top='81px';continue;
        }
        if(id!=='glass:'+current.eyeLevel){b.hidden=true;continue;}
      }
      // Keep the three small controls together below the plate, clear of
      // the beaker mouth, even when seen obliquely on a narrow screen.
      if(id==='glass:bar'||id==='glass:motor'||id==='glass:speed'){
        const a=anchors['glass:plate'],p=a.group.localToWorld(a.point.clone()).project(camera);
        b.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1;
        if(b.hidden)continue;
        const span=active.includes('glass:motor')?72:0;
        const offset=id==='glass:bar'?-span:id==='glass:speed'?span:0;
        const x=T.MathUtils.clamp((p.x+1)*w/2,span+38,w-span-38)+offset;
        const y=T.MathUtils.clamp((1-p.y)*h/2+41,90,h-(x<180?172:92));
        b.style.left=x+'px';b.style.top=y+'px';
        placed.push({id,x,y,hw:b.offsetWidth/2});
        continue;
      }
      const px=anchor.group.localToWorld(anchor.point.clone()).project(camera);
      const gear=id.startsWith('glass:');
      const accessory=['glass:pad','glass:stand','glass:salt','glass:solidWaste'].includes(id);
      const besidePan=accessory&&(current.view==='pan'&&!exploring()||
        closeToScale&&Math.abs(px.x)<1.22&&Math.abs(px.y)<1);
      if((current.free||exploring())&&!besidePan&&(gear||panorama())&&(Math.abs(px.x)>1||Math.abs(px.y)>1)){b.hidden=true;continue;}
      // If the raised jar covers the scoop rest, expose its existing
      // return marker above the jar instead of taking another dose.
      let restLimit=null;
      if(id==='glass:stand'&&current.glass.scoop==='hand'){
        const lip=jar.getWorldPosition(V()).applyMatrix4(camera.matrixWorldInverse);
        const radius=.16*jar.scale.x*camera.projectionMatrix.elements[5]*h/(-2*lip.z);
        lip.applyMatrix4(camera.projectionMatrix);
        if(Math.abs(px.x-lip.x)*w/2<radius&&Math.abs(px.y-lip.y)*h/2<radius*1.5)
          restLimit=(1-lip.y)*h/2-radius-20;
      }
      if(gear){
        const key=id.slice(6);
        // A tap on the basin drains a loaded vessel. Keep the alternative
        // placement visible so users can dilute without pouring it away.
        const refill=key==='sink'&&active.includes('glass:drain');
        const direct=key==='salt'||!!pieces[key]||panorama()&&!closeToScale&&restLimit===null&&
          !refill&&!['tap','tare','unit','solidWaste','rod','plate','cloth','rinse','bar','speed','motor'].includes(key);
        b.classList.toggle('direct',direct);
        b.toggleAttribute('data-table',isTablePart(id));
        if(direct){
          b.hidden=px.z<-1||px.z>1;
          b.style.left=(px.x+1)*w/2+'px';b.style.top=(1-px.y)*h/2+'px';
          continue;
        }
      }
      if(id==='calendar'&&(Math.abs(px.x)>1||Math.abs(px.y)>1)){b.hidden=true;continue;}
      if(px.z<-1||px.z>1||!besidePan&&panorama()&&(Math.abs(orbit)>.4||Math.abs(tilt)>.25)&&(Math.abs(px.x)>1.11||Math.abs(px.y)>1.12)){b.hidden=true;continue;}
      b.hidden=false;
      let x=T.MathUtils.clamp((px.x+1)*w/2,Math.max(40,b.offsetWidth/2+4),w-Math.max(40,b.offsetWidth/2+4));
      // Keep the longer Return paper label clear of the numeric display.
      let lift=gear&&panorama()&&!closeToScale?45:14;
      if(id.startsWith('rack:')||id.startsWith('vials:'))lift=25;
      if(current.cue&&id.startsWith('stock:')){
        const cap=stockPoint[id.slice(6)]().project(camera);
        lift=Math.max(lift,(cap.y-px.y)*h/2+32);
      }
      if(id==='glass:solidWaste')lift=52;
      if(id==='glass:pan')lift=46;
      if(id==='glass:plate')lift=-30;
      if(id==='glass:cloth')lift=10;
      // Follow the upper shield instead of relying on a fixed gap from
      // the LCD. The pan must remain tappable even when standing close.
      if(id==='glass:unit'||(id==='glass:tare'&&!closeToScale)){
        const guard=instrument.localToWorld(V(0,.46,.19)).project(camera);
        lift=Math.max(lift,(guard.y-px.y)*h/2);
      }
      if(id==='glass:pad'&&small&&besidePan)lift=exploring()?36:55;
      let y=T.MathUtils.clamp((1-px.y)*h/2-lift,74,h-(gear&&small?125:88));
      if(restLimit!==null)y=Math.max(74,Math.min(y,restLimit));
      const hw=b.offsetWidth/2,halfH=b.offsetHeight/2;
      if(id==='glass:unit'&&!closeToScale){
        const tare=placed.find(a=>a.id==='glass:tare');
        if(tare&&tare.x-tare.hw>hw*2+10){
          x=tare.x-tare.hw-hw-6;
          y=tare.y;
        }
      }
      if(keepClear&&x+hw>keepClear.left-5&&x-hw<keepClear.right+5&&y+halfH>keepClear.top-5&&y-halfH<keepClear.bottom+5)
        y=Math.max(74,keepClear.top-halfH-8);
      const gap=current.cue?Math.max(40,2*halfH+5):0;
      const overlaps=left=>placed.some(a=>Math.abs(a.x-left)<a.hw+hw+4&&Math.abs(a.y-y)<(gap||(a.id==='probe'&&current.free?42:35)))||
        glassAreas.some(({a,b,r})=>left+hw>=Math.min(a.x,b.x)-r-8&&left-hw<=Math.max(a.x,b.x)+r+8&&
          y+halfH>=b.y-r-6&&y-halfH<=a.y+r+6);
      // Keep the stand and stock labels out of the feedback strip when
      // several targets line up in a narrow view.
      while(y>100&&overlaps(x)){
        if(current.tool?.held&&(id==='pipette'||id.startsWith('stock:')&&y<165)){
          const step=hw*2+12;
          const spot=[x+step,x-step].find(cx=>cx-hw>2&&cx+hw<w-2&&!overlaps(cx)&&
            (!keepClear||cx+hw<keepClear.left-5||cx-hw>keepClear.right+5||y+halfH<keepClear.top-5));
          if(spot!==undefined){x=spot;break;}
        }
        y-=gap||36;
      }
      // At the top edge a clamped stand can otherwise cover another valid
      // source. Try free space beside the row before stacking downwards.
      if(gap&&overlaps(x)){
        for(;y<h-88;y+=gap){
          const spot=[x,...placed.flatMap(a=>[a.x+a.hw+hw+6,a.x-a.hw-hw-6])]
            .find(cx=>cx-hw>=3&&cx+hw<=w-3&&!overlaps(cx)&&
              (!keepClear||cx+hw<keepClear.left-5||cx-hw>keepClear.right+5||y+halfH<keepClear.top-5));
          if(spot!==undefined){x=spot;break;}
        }
      }
      placed.push({id,x,y,hw});b.style.left=x+'px';b.style.top=y+'px';
    }
  }
  function positionCalendar(){
    if(current.view!=='calendar'||by('wall-days').hidden)return;
    const w=stage.clientWidth,h=stage.clientHeight;
    for(const cell of schedule.cells){
      const button=by('wall-days').querySelector(cell.selector);
      if(!button||button.hidden)continue;
      const a=cell.topLeft.clone().project(camera),b=cell.bottomRight.clone().project(camera);
      const left=(a.x+1)*w/2,right=(b.x+1)*w/2,top=(1-a.y)*h/2,bottom=(1-b.y)*h/2;
      const cx=(left+right)/2,cy=(top+bottom)/2;
      const visible=a.z<1&&b.z<1&&right>3&&left<w-3&&bottom>30&&top<h-35;
      button.style.visibility=visible?'visible':'hidden';
      if(!visible)continue;
      button.style.left=cx+'px';button.style.top=cy+'px';
      button.style.width=Math.max(cell.min,right-left-1)+'px';button.style.height=Math.max(cell.min,bottom-top-1)+'px';
    }
  }
  viewEl.addEventListener('webglcontextlost',e=>{e.preventDefault();crashed=true;updateWalkNav();viewEl.hidden=true;by('fallback').hidden=false;by('renderer-note').textContent='The graphics device paused. Reload to reopen 3D, or continue with the controls.';window.afterHours?.graphicsFallback();});
  const withinTap=(dx,dy)=>walkable()?Math.hypot(dx,dy)<=7:Math.abs(dx)<=6&&Math.abs(dy)<=8;
  function benchSurface(part){
    // Use actual surfaces for grabbing. Enlarged tap volumes remain available
    // to a stationary finger, but empty space between bottles still turns the head.
    const models=[...Object.values(parts),notes];
    if(!current.tool?.held)models.push(pipette);
    const hits=ray.intersectObjects(models,true);
    for(const hit of hits){
      let node=hit.object;
      if(!node.material.visible)continue;
      while(node.visible&&node.parent!==world)node=node.parent;
      if(!node.visible)continue;
      if(node===notes)return null;
      if(node===pipette)return placement.ready('pipette')?'pipette':null;
      const id=node.userData.assembly;
      if(!placement.ready(id))return null;
      if(id==='magnet')return 'glass:plate';
      if(id==='probe'&&current.free?.channel){
        const local=node.worldToLocal(hit.point);
        return local.x<.43&&local.z>.48?'probe:scan':'probe:mode';
      }
      if(assembly(part)===id&&id!=='stock')return part;
      const x=node.worldToLocal(hit.point).x;
      if(id==='stock')return x<-.16?'stock:A':x<.26?'stock:B':'stock:solvent';
      if(id==='vials')return x<0?'vials:control':'vials:spike';
      if(id==='rack')return Math.abs(x)<.10?'rack:mix':x<0?'rack:control':'rack:spike';
      return id;
    }
    return null;
  }
  function canGrab(){
    if(store.busy()||!current.free||!walkActive()||current.scan||current.tool?.held||Glassware.held(current.glass))return false;
    const now=performance.now(),m=current.motion,j=current.job;
    if(m&&now<m.start+m.duration)return false;
    return reduced.matches||!j||now>=j.at+({lower:420,mix:670,discard:940,transfer:1000,depositSample:980}[j.action]??0);
  }
  function isTablePart(part){
    return part?.startsWith('glass:')&&current.glass?.vessels[part.slice(6)]?.slot==='table';
  }
  function lookAround(dx,dy){
    window.afterHours.leaveEyeLevel();
    if(!looking){
      looking=true;
      window.afterHours.setWalking(true);
    }
    ({orbit,tilt}=turnHead(orbit,tilt,basePitch,dx,dy));
    frames();
  }
  function clearForGlass(id,p){
    const r=Glassware.footprint(id);
    return store.clear(p,r)&&placement.fitsGlass(p,r)&&Glassware.clearSpot(current.glass,id,p)&&clearLeads(p,r,wiring.leads);
  }
  const slideFoot=slideTarget(camera,viewEl,world,clearForGlass);
  const tablePick=glassPicker(camera,viewEl,world,pieces,specs);
  const hint=by('bench-placement');
  let slide=null;
  const glassInput=bindGlass(viewEl,{
    pair:pickup,enabled:()=>canGrab()&&!placement.holding()&&!placement.active()&&!panStart&&!!(Glassware.at(current.glass,'table')||Glassware.at(current.glass,'plate')),
    pick:e=>{
      const id=tablePick(e,current.glass);
      return current.eyeLevel&&current.eyeLevel!==id?null:id;
    },
    canUse:id=>canGrab()&&['table','plate'].includes(current.glass.vessels[id].slot),
    immediate:id=>current.glass.vessels[id].slot==='plate',
    look:lookAround,select:id=>window.afterHours.hit('glass:'+id),
    offer(id,e){
      if(current.glass.vessels[id].slot==='plate')return;
      window.afterHours.inspectGlass(id);
      // Keep the optional action away from the second tap.
      const rect=viewEl.getBoundingClientRect();
      pickButton.style[e.clientX-rect.left>rect.width/2?'left':'right']='12px';
      pickButton.style[e.clientX-rect.left>rect.width/2?'right':'left']='auto';
      pickButton.hidden=false;
      pickButton.onclick=()=>{
        pickup.cancel();
        if(canGrab()&&current.glass.vessels[id].slot==='table')window.afterHours.hit('glass:'+id);
      };
      clearTimeout(pickTimer);pickTimer=setTimeout(pickup.cancel,3000);
    },
    begin(id,e){
      const vessel=current.glass.vessels[id],fromPlate=vessel.slot==='plate';
      const origin=fromPlate?auxiliary.plate.position.clone():vessel.point;
      window.afterHours.leaveEyeLevel();
      slideFoot.begin(origin,e);
      if(fromPlate)window.afterHours.suspendPlate(true);
      slide={id,origin,slot:vessel.slot,point:origin,valid:false};
      stage.classList.add('placing-kit');
      hint.textContent='Drag to move · Release to set down';hint.hidden=false;
      frames();
    },
    move(id,e){
      const dock=specs[id].shape==='beaker'&&!Glassware.at(current.glass,'plate')&&
        placement.settled('magnet')&&slideFoot.overPlate(id,e);
      const point=dock?{slot:'plate'}:slideFoot.at(id,slide.origin,e,current.glass.vessels[id].slot==='plate');
      slide.valid=!!point;
      if(point){slide.point=point;slide.slot=dock?'plate':'table';}
      hint.textContent=dock?'Release on stir plate':'No space here · Release to return';
      hint.hidden=!!point&&!dock;
      frames();
    },
    end(id,commit){
      const {point,valid}=slide;
      slide=null;hint.hidden=true;stage.classList.remove('placing-kit');
      window.afterHours.slideGlass(id,commit&&valid?point:null);
      frames();
    }
  });
  const placement=mountBench({
    storage:{...storage,sound:id=>LabSound.play(id),look:lookAround,bar:by('carried-kit'),message:by('carry-label'),cancel:by('cancel-kit'),
      selectingVials:()=>current.markerIds.includes('probe:mode')&&placement.ready('probe'),
      changed(){
        pickup.cancel();
        window.afterHours.equipmentChanged();
      }
    },
    stage,parts,camera,frames,renderer,reduced,canGrab:()=>!current.eyeLevel&&!glassInput.active()&&canGrab(),
    occupied:()=>current.free?Glassware.onTable(current.glass).concat(store.occupied()):[],
    locked:id=>id==='magnet'&&current.free&&!!(current.glass.magnet.on||Glassware.at(current.glass,'plate')),
    pick:e=>{
      const part=pointedPart(e);
      const hit=firstContact(ray,world);
      const bay=shelfAt(ray.ray,westDesk);
      if(bay&&bay.distance<=5.8&&(!hit||hit.distance>=bay.distance-.01)){
        return placement.inSlot(bay.slot);
      }
      if(hit?.kit&&hit.distance<=5.8){
        if(placement.stored(hit.kit))return hit.kit;
        return benchSurface(part);
      }
      // Keep both taps on a thin rim in the same recognizer as the model.
      // A drag on just the padded target still turns the view.
      if(assembly(part)&&(!hit||worktopAt(hit.point))&&
          camera.position.distanceTo(parts[assembly(part)].position)<5.8){
        return {part,margin:true};
      }
      return null;
    },
    restore:by('restore-layout'),open:part=>window.afterHours?.hit(part)
  });
  const store=mountStockroom(scenery,eastInfill,{
    camera,canvas:viewEl,viewport,frames,reduced,firstContact,pair:Glassware.pickupPair(),
    clearTable:(p,r)=>placement.fitsGlass(p,r)&&clearLeads(p,r,wiring.leads)&&
      Glassware.onTable(current.glass).every(v=>Math.hypot(v.x-p.x,v.z-p.z)>=v.r+r),
    resume(position,yaw,pitch){
      // Preserve the world gaze and the ongoing pointer or key contact.
      // The normal room camera expresses its turn relative to the preset.
      const angle=orbit+Math.atan2(gaze.z,gaze.x)-yaw;
      orbit=Math.atan2(Math.sin(angle),Math.cos(angle));
      tilt=limitTilt(pitch-basePitch,basePitch);
      entryY=standingY;looking=true;
      walkPosition=position.clone();
      gaze.set(Math.cos(yaw),0,Math.sin(yaw));
      window.afterHours.setWalking(true);
    },
    ready:()=>walkActive()&&!!current.free&&!current.eyeLevel&&!current.tool?.held&&
      !Glassware.held(current.glass)&&!current.scan&&!placement.holding()&&!placement.active()&&
      !glassInput.active()&&(!current.motion||performance.now()>=current.motion.start+current.motion.duration),
    stop(){walkControls.stop();cancelLook();pickup.cancel();placement.forget();}
  });
  placement.sync(current);
  window.afterHours.bindEquipment(placement.available);
  window.addEventListener('blur',store.clearPair);
  document.addEventListener('visibilitychange',store.clearPair);
  window.addEventListener('blur',pickup.cancel);
  document.addEventListener('visibilitychange',pickup.cancel);
  document.addEventListener('pointerdown',e=>{
    if(e.target!==viewEl||panStart||glassInput.active()||placement.active())store.clearPair();
    if(e.target!==viewEl&&!e.target.closest('[data-part]'))placement.forget();
    if(e.target===pickButton)return;
    if(e.target!==viewEl||panStart||placement.active()||glassInput.active())pickup.cancel();
  },true);
  let scoopPreview=0;
  const measure=by('scoop-amount'),saltMarker=by('markers').querySelector('[data-part="glass:salt"]');
  const scoopInput=bindScoop(viewEl,saltMarker,{
    enabled:()=>current.free&&walkActive()&&!panStart&&current.glass.scoop==='hand'&&
      (!current.motion||performance.now()>=current.motion.start+current.motion.duration),
    pick:spoon.pick,heldDose:()=>current.glass.dose,
    stroke(dy){spoon.stroke(dy);frames();},
    shake(){
      const pinch=window.afterHours.shakeBack();
      if(pinch){spoon.release(pinch);frames();}
    },
    preview(grams){
      scoopPreview=grams||0;
      const pending=grams||+measure.value;
      by('scoop-value').textContent=grams===0?'Cancel':Glassware.estimate(pending);
      frames();
    },
    load:grams=>window.afterHours.loadScoop(grams)
  });
  by('scoop-adjust').addEventListener('pinch-returned',e=>{
    spoon.release(e.detail);frames();
  });
  // Claim a wipe only on exposed worktop. A miss still starts normal look.
  let wipePoint=null;
  function surfaceForCloth(e){
    pointedPart(e);
    const hit=firstContact(ray,world,auxiliary.cloth);
    if(!hit||hit.distance>5.8||!worktopAt(hit.point)||!placement.fitsGlass(hit.point,.10))return null;
    if(Glassware.onTable(current.glass).some(p=>Math.hypot(p.x-hit.point.x,p.z-hit.point.z)<p.r+.10))return null;
    return service.worldToLocal(hit.point.clone());
  }
  const cancelLook=bindContact(viewEl,e=>{
    if(scoopInput.owns(e))return false;
    if(current.free&&current.glass.scoop==='hand'&&spoon.pick(e))return false;
    if(glassInput.owns(e)){placement.forget();return false;}
    if(placement.owns(e)){pickup.cancel();return false;}
    if(current.view==='calendar'||current.deskOpen||current.bookOpen)return false;
    if(current.free&&current.glass.cloth==='hand'&&walkActive())wipePoint=surfaceForCloth(e);
    const bottle=current.free&&store.bottleAt(e);
    if(!bottle)store.clearPair();
    panStart={x:e.clientX,y:e.clientY,orbit,wiping:!!wipePoint,bottle,at:e.timeStamp};
    if(wipePoint)frames();
    dragging=false;
  },e=>{
    if(walkable()&&!walkActive())return;
    if(panStart.wiping){
      if(current.free&&current.glass.cloth==='hand')wipePoint=surfaceForCloth(e)||wipePoint;
      frames();return;
    }
    const dx=e.clientX-panStart.x,dy=e.clientY-panStart.y;
    if(!dragging&&(walkable()?withinTap(dx,dy):Math.abs(dx)<=6))return;
    pickup.cancel();store.clearPair();dragging=true;
    if(store.inside()){
      store.look(dx,dy);panStart.x=e.clientX;panStart.y=e.clientY;return;
    }
    if(walkable()){
      lookAround(dx,dy);
      // Consume even the distance past a limit so reversing responds at once.
      panStart.x=e.clientX;panStart.y=e.clientY;
    }else orbit=T.MathUtils.clamp(panStart.orbit-dx/230,-.34,.34);
    frames();
  },e=>{
    if(panStart.wiping){
      wipePoint=null;panStart=null;pickup.cancel();frames();return;
    }
    const click=e&&!dragging&&withinTap(e.clientX-panStart.x,e.clientY-panStart.y);
    const press=panStart;
    panStart=null;dragging=false;
    if(!click||scoopInput.active()||placement.active()||glassInput.active()){pickup.cancel();store.clearPair();return;}
    if(current.free&&store.tap(e,press)){pickup.cancel();return;}
    let part=pointedPart(e);
    if(current.eyeLevel&&part!=='glass:'+current.eyeLevel)return;
    if(placement.holding()){
      placement.place(firstContact(ray,world,placement.holding()),shelfAt(ray.ray,westDesk));
      return;
    }
    // The handheld barrel may be in front of the stand or another target.
    // Only the empty stand returns the pipette. Its dial stays usable in hand.
    if(current.tool?.held&&pipette.visible&&ray.intersectObject(pipette,true).some(
      it=>it.object.visible&&it.object.material.visible)){
      window.afterHours.hit('dial:increment');
      return;
    }
    if(current.free){
      const state=current.glass,held=Glassware.held(state);
      if(held==='paper'&&state.solid||held==='rod'){
        // Only the transparent sliding sash may open out of the way.
        // Do not let padded vessel targets behind other objects accept a dose.
        const id=tablePick(e,state,guardDoor);
        if(id){
          if(walkActive()&&(held==='rod'?Glassware.canStir(state.vessels[id],id):Glassware.acceptsSolid(state,id))&&
            camera.position.distanceTo(pieces[id].group.getWorldPosition(V(0,0,0)))<=5.8)
            window.afterHours.hit('glass:'+id);
          return;
        }
        if(part?.startsWith('glass:')&&pieces[part.slice(6)])return;
      }
      if(current.tool?.held){
        const glass=tablePick(e,state);
        if(glass)part='glass:'+glass;
        else if(isTablePart(part))part=null;
      }else if(!held&&isTablePart(part))return;
      if(state.vessels[held]){
        const hit=firstContact(ray,world);
        if(hit?.id&&hit.id===held){pickup.cancel();return;}
        if(hit?.id&&state.vessels[hit.id].slot==='table'){
          part='glass:'+hit.id;
          if(!walkActive()||!current.markerIds.includes(part)){pickup.cancel();return;}
        }else if(isTablePart(part)){
          // A larger hitbox may extend behind an occluder or into open air.
          part=null;
        }
        if(hit&&!hit.id&&worktopAt(hit.point)){
          pickup.cancel();
          // Cover the default Room reach, without reaching across the whole lab.
          if(walkActive()&&hit.distance<=5.8&&clearForGlass(held,hit.point))
            window.afterHours?.placeGlass(hit.point);
          return;
        }
      }
    }
    pickup.cancel();
    // After rearranging, an enlarged tube target may be nearer than a
    // visible stock bottle. Prefer the actual liquid destination or source.
    if(current.free&&(current.tool?.held||Glassware.held(current.glass))&&(!part||assembly(part))){
      const surface=benchSurface(part);
      if(surface&&(/^(stock:|rack:(control|spike)|vials:|waste$)/.test(surface)||
          surface==='pipette'&&current.tool?.held))part=surface;
    }
    if(assembly(part)&&canGrab())return; // handled on press, or occluded
    else if(part)window.afterHours?.hit(part);
  });
  viewEl.addEventListener('keydown',e=>{
    if(e.key!=='Home'||!walkActive()||store.inside())return;
    e.preventDefault();
    scoopInput.cancel();glassInput.cancel();placement.cancel();
    window.afterHours.leaveEyeLevel();
    orbit=0;tilt=0;looking=false;walkPosition=null;walkControls.stop();
    window.afterHours?.setWalking(false);
    frames();
  });
  function pointedPart(event){
    const r=viewEl.getBoundingClientRect();
    pointer.set((event.clientX-r.left)/r.width*2-1,-((event.clientY-r.top)/r.height)*2+1);
    ray.setFromCamera(pointer,camera);
    const intersections=ray.intersectObjects(hits,false);
    if(current.free){
      const vessels=intersections.filter(it=>{
        const part=it.object.userData.part;
        const id=part.slice(6);
        return part.startsWith('glass:')&&pieces[id]&&current.glass.vessels[id].slot!=='hand';
      });
      if(vessels.length){
        let part=vessels[0].object.userData.part;
        // On an oblique shelf view the broad box around one bulb may
        // cover its neighbour's neck. Prefer the visible glass surface.
        if(vessels.length>1&&current.glass.vessels[part.slice(6)].slot==='cabinet'){
          const children=vessels.map(it=>pieces[it.object.userData.part.slice(6)].group);
          const hit=firstContact(ray,{children});
          if(hit?.id)part='glass:'+hit.id;
        }
        if(current.markerIds.includes(part))return part;
        if(current.markerIds.includes('glass:drain'))return '';
      }
    }
    const eligible=intersections.filter(it=>{
      const part=it.object.userData.part;
      if(part.startsWith('feed:'))return current.lessonDisplay?.rig==='archive';
      if(['archive','stress'].includes(current.lessonDisplay?.rig)&&!current.markerIds.includes(part)&&part!=='dial:increment')return false;
      if(!placement.available(part)||current.free&&part==='book')return false;
      if(part==='glass:sink'&&current.markerIds?.includes('glass:drain'))return false;
      if(part.startsWith('glass:'))return !!current.free&&current.markerIds.includes(part);
      if(exploring()&&!current.free&&!current.markerIds.includes(part)&&part!=='dial:increment')return false;
      if(!exploring()&&['cabinet','sink','pan'].includes(current.view))return false;
      return (part!=='dial:increment'||current.tool?.held)&&(part!=='stock:ref'||referenceBottle.visible)&&
        (!(['branch','design'].includes(current.lessonDisplay?.rig)&&!current.lessonDisplay.paired)||!['rack:spike','vials:spike'].includes(part));
    });
    const hit=eligible[0];
    // The oversized vial and tube targets can cover a visible clock face.
    // Respect actual glass in front of it and keep transfer targets generous.
    if(current.free&&!current.tool?.held&&!Glassware.held(current.glass)&&
       /^(vials|rack):(control|spike)$/.test(hit?.object.userData.part)&&
       eligible.some(it=>it.object.userData.part==='timer')){
      const face=ray.intersectObject(timerFace,false)[0];
      if(face&&placement.ready('timer')){
        const glass=[...Object.values(react),...Object.values(vials)].map(v=>v.body);
        const obscured=ray.intersectObjects(glass,true).some(it=>it.object.visible&&it.distance<face.distance);
        if(!obscured)return 'timer';
      }
    }
    // A tube's oversized touch volume may extend in front of the parked
    // pipette. Resolve that overlap using the visible surfaces in depth order.
    if(!current.tool?.held&&hit?.object.userData.part.startsWith('rack:')&&
       eligible.some(it=>it.object.userData.part==='pipette')){
      const barrel=ray.intersectObject(pipette,true).find(it=>it.object.material.visible&&it.object.visible);
      if(barrel){
        const tubes=Object.values(react).map(t=>t.body).filter(body=>body.visible);
        const glassHit=ray.intersectObjects(tubes,true).find(it=>it.object.visible);
        if(!glassHit||barrel.distance<glassHit.distance)return 'pipette';
      }
    }
    if(['rack:control','rack:spike'].includes(hit?.object.userData.part)&&
       eligible.some(it=>it.object.userData.part===(hit.object.userData.part==='rack:control'?'rack:spike':'rack:control'))){
      return 'rack:'+nearestTube(ray.ray,rack,V(0,0,0));
    }
    if(hit||!current.free)return hit?.object.userData.part;
    // Small distant controls get a screen-space touch margin. A direct
    // intersection always takes precedence over this nearest-centre fallback.
    let nearest='',limit=event.pointerType==='touch'?22:10;
    for(const id of current.markerIds){
      if(!placement.available(id)||!id.startsWith('glass:')||id==='glass:empty'||id==='glass:solidWaste')continue;
      const {group,point}=anchors[id];
      const px=group.localToWorld(point.clone()).project(camera);
      if(Math.abs(px.z)>1)continue;
      const distance=Math.hypot((pointer.x-px.x)*r.width/2,(pointer.y-px.y)*r.height/2);
      if(distance<limit){nearest=id;limit=distance;}
    }
    return nearest;
  }
  function highlight(next){
    if(next===hovered)return;
    hovered=next;viewEl.style.cursor=next?'pointer':'';frames();
  }
  viewEl.addEventListener('pointermove',e=>{
    if(current.free&&!store.busy()&&!panStart&&!glassInput.active()&&e.pointerType==='mouse'){
      const part=pointedPart(e);
      highlight(part?.startsWith('glass:')?part:'');
    }
  });
  viewEl.addEventListener('pointerleave',()=>highlight(''));
  window.addEventListener('after-hours',e=>{
    if(!e.detail.free||e.detail.glass!==current.glass||e.detail.cameraReset!==current.cameraReset||
      e.detail.tool?.held||e.detail.scan||Glassware.held(e.detail.glass))glassInput.cancel();
    if(e.detail.cameraReset!==current.cameraReset)placement.cancel();
    if(!e.detail.free||e.detail.glass!==current.glass||e.detail.glass.scoop!=='hand'||e.detail.motion!==current.motion)scoopInput.cancel();
    if(current.free&&(!e.detail.free||e.detail.cameraReset!==current.cameraReset||e.detail.bookOpen))
      store.reset(!!e.detail.free&&e.detail.cameraReset!==current.cameraReset);
    current=e.detail;
    placement.sync(current);
    if(hovered&&!current.markerIds?.includes(hovered))highlight('');
    updateWalkNav();
    if(lastView!==current.view||lastReset!==current.cameraReset){
      orbit=0;tilt=0;looking=false;walkPosition=null;cancelLook();walkControls.stop();
      lastView=current.view;lastReset=current.cameraReset;
      window.afterHours?.setWalking(false);
    }
    frames();
  });
  // Keep the switchable diffusers out of the permanent room batches. The
  // ceiling underside is at 4.625, with just 39 mm of trim below it.
  const strips=new T.Group();
  world.add(strips);
  function ceilingStrip(x,z,length,tint,spill){
    const fixture=new T.Group();
    fixture.position.set(x,4.625,z);
    strips.add(fixture);
    box(length,.022,.238,darkSteel,0,-.009,0,fixture,false);
    box(length-.018,.014,.217,bone,0,-.027,0,fixture,false);
    box(length-.078,.005,.166,soft,0,-.036,0,fixture,false);
    const diffuser=flat(tint,{toneMapped:false});
    plane(length-.096,.148,diffuser,0,-.039,0,fixture).rotation.x=Math.PI/2;
    // A feathered wash on the ceiling only, using the task lamp's soft map.
    const wash=flat(0xffffff,{map:shadeGlow,transparent:true,opacity:spill,depthWrite:false,toneMapped:false});
    const pool=plane(length*1.85,1.55,wash,0,-.004,0,fixture);
    pool.rotation.x=Math.PI/2;
    return mode=>{
      diffuser.color.setHex(mode==='daylight'?0x878896:tint);
      if(mode==='original')diffuser.color.multiplyScalar(.72);
      pool.visible=mode!=='daylight';
      wash.opacity=spill*(mode==='dusk'?1:.6);
    };
  }
  const fixtures=[ceilingStrip(-.23,.61,3.24,0xfff9f2,.55),ceilingStrip(2.48,4.30,2.34,0xe4e1df,.36)];
  const lighting=by('lab-lighting'),preference='after-hours-lab-lighting';
  let mode='original',sun;
  try{mode=lightingMode(localStorage.getItem(preference));}catch{}
  function applyLighting(){
    const day=mode==='daylight',dusk=mode==='dusk';
    for(const set of fixtures)set(mode);
    if(day&&!sun){sun=buildSunlight();world.add(sun);}
    if(sun)sun.visible=day;
    outside.setDaylight(day);
    // Continue the top of the sky beyond the courtyard plane at steep angles.
    world.background.setHex(day?0x79a1ca:0x141320);
    // The existing window light and broad fill do the work. Original
    // retains its previous room mix. The task lamp is the only shadow caster.
    ambient.color.setHex(day?0xe0eaf7:dusk?0xe6e4ef:0xc6c7e7);
    ambient.groundColor.setHex(day?0xa89fa0:dusk?0x918b96:0x77717d);
    ambient.intensity=day?2.65:dusk?2.32:1.74;
    fill.color.setHex(day?0xfff6ee:dusk?0xe5e4ed:0xc7c4eb);
    fill.intensity=day?1.56:dusk?1.48:1.18;
    key.color.setHex(dusk?0xffead4:0xffe3be);
    key.intensity=day?27:dusk?39:34;
    setDaylightFill(cool,equipment.backWork,day);
    for(const radio of lighting.elements)radio.checked=radio.value===mode;
    frames();
  }
  lighting.addEventListener('change',event=>{
    mode=lightingMode(event.target.value);
    try{localStorage.setItem(preference,mode);}catch{}
    applyLighting();
  });
  lighting.disabled=false;
  applyLighting();
  updateWalkNav();new ResizeObserver(resize).observe(stage);resize();
}
