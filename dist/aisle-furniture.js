import {deskX,deskZ,stoolX,stoolZ,caseZ} from './room-layout.js?v=154';
import * as T from './vendor/three.module.min.js';

// Preserve all eight saved locations. The continuous centre shelf is
// reserved for the VIS, which has always been stored as {slot:'vis'}.
export const shelfSlots=[0,3,1,2,6,7,5,8];
const bays=[...shelfSlots,'vis'],pitch=.5,base=.222;
export function bayCentre(slot){
  if(slot==='vis')return {x:0,y:base+2*pitch};
  const i=shelfSlots.indexOf(slot);
  if(i<0)return null;
  const row=Math.floor(i/2)+(i>=4?1:0);
  return {x:i%2?.358:-.358,y:base+row*pitch};
}
// The front of each glazed bay is tappable, including its shelf lip.
export function shelfAt(ray,cases){
  const local=ray.clone().applyMatrix4(cases.matrixWorld.clone().invert());
  if(local.direction.z>=0||local.origin.z<.571)return null;
  const distance=(.571-local.origin.z)/local.direction.z;
  const p=local.at(distance,new T.Vector3());
  for(const slot of bays){
    const {x,y}=bayCentre(slot);
    if(Math.abs(x-p.x)<(slot==='vis'?.704:.348)&&p.y>=y-.066&&p.y<y+pitch-.066)return {slot,distance};
  }
  return null;
}

// Static furniture for the west wall and service aisle. No bench hit targets.
export function buildAisleFurniture(h){
  const {world,box,tube,rod,ring,plane,tex,label,std,flat,steel,silver,darkSteel,charcoal,black}=h;
  const desk=new T.Group();desk.name='Calculation desk';
  desk.position.set(deskX,0,deskZ);desk.rotation.y=Math.PI/2;world.add(desk);
  const cases=new T.Group();cases.name='West equipment cabinet';
  cases.position.set(deskX,0,caseZ);cases.rotation.y=Math.PI/2;world.add(cases);
  const frame=std(0x535365,.22,.59), lower=std(0x8c879c,.22,.48), upper=std(0xa09aaf,.17,.57);
  const edge=std(0x515361,.52,.44), counter=std(0x353442,.12,.57), inset=std(0x4f495e,.06,.72);
  const glaze=flat(0xc6b6da,{transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide});
  const trim=flat(0xc1bbd0);
  // A thin writing surface spans one drawer pedestal and an open sled leg.
  // Retain its exact usable top, including the landing space at each end.
  const oak=std(0x876e65,.06,.67),felt=std(0x625669,.07,.85);
  box(4.008,.062,.765,counter,0,.947,.386,desk,false);
  box(4.002,.023,.012,oak,0,.928,.767,desk,false);
  box(3.65,.09,.063,frame,0,.871,.113,desk,false);
  box(.88,.10,.554,charcoal,-1.32,.042,.357,desk,false);
  box(.97,.845,.629,frame,-1.32,.492,.355,desk,false);
  for(const [y,height] of [[.266,.34],[.571,.233],[.797,.183]]){
    box(.934,height,.036,lower,-1.32,y,.685,desk,false);
    box(.23,.022,.033,edge,-1.32,y+height*.26,.719,desk,false);
  }
  for(const z of [.097,.669])box(.064,.92,.059,edge,1.77,.45,z,desk,false);
  box(.064,.048,.63,edge,1.77,.014,.383,desk,false);
  box(2.6,.072,.042,frame,.465,.878,.640,desk,false);
  box(1.23,.116,.53,counter,0,.853,.406,desk,false);
  box(1.215,.105,.032,frame,0,.853,.687,desk,false);
  box(.224,.018,.033,oak,0,.868,.707,desk,false);

  // Clamp to the wall instead of occupying a spot on the table. Keep the
  // arm and reflector outside the projection of the active and filed pages.
  box(2.38,.88,.036,frame,-.04,1.59,-.022,desk,false);
  box(2.335,.833,.016,felt,-.04,1.59,.001,desk,false);
  box(2.375,.026,.066,oak,-.04,1.167,.016,desk,false);
  label(.57,.142,'CALCULATION','WEST WALL / 03','#e5d7c3','#3a3743',-.841,1.852,.013,desk);
  const brass=std(0xbf976f,.55,.36);
  box(.128,.214,.047,charcoal,.987,1.55,.041,desk,false);
  rod([.987,1.55,.074],[.795,1.88,.19],.023,brass,desk);
  rod([.795,1.88,.19],[.63,1.81,.352],.023,brass,desk);
  tube(.059,.044,brass,.63,1.81,.352,desk,false);
  tube(.104,.136,charcoal,.63,1.733,.352,desk,false,32,.21);
  ring(.205,.009,brass,.63,1.665,.352,desk);
  tube(.202,.01,flat(0xffdfae),.63,1.663,.352,desk,false);
  const writingLight=new T.PointLight(0xffd3a1,1.16,1.64,2);
  writingLight.position.set(.53,1.583,.352);desk.add(writingLight);

  const supplies=new T.Group(),doors=new T.Group();cases.add(supplies,doors);
  // Two continuous glass leaves on a single plinth. Keep the centre seam
  // fine so it doesn't obscure the reader display behind it.
  box(1.46,.16,.51,charcoal,0,.065,.258,cases,false);
  box(1.5,2.53,.052,inset,0,1.431,.022,cases,false);
  box(1.56,.096,.591,frame,0,2.716,.258,cases,false);
  for(let i=0;i<5;i++){
    const y=base+i*pitch;
    box(1.46,.05,.46,i===2?edge:frame,0,y-.025,.278,cases,false);
    if(i!==2)box(.028,.45,.433,frame,0,y+.225,.269,cases,false);
  }
  let guidePlaque;
  for(const side of [-1,1]){
    box(.06,2.54,.53,lower,.753*side,1.434,.237,cases,false);
    const door=new T.Group(),d=-side*.358;
    door.position.set(side*.716,0,.522);
    doors.add(door);
    for(const x of [side*.334,-side*.347])box(x*side>0?.043:.012,2.51,.034,edge,d+x,1.413,0,door,false);
    for(const y of [.178,2.648])box(.71,.048,.034,lower,d,y,0,door,false);
    plane(.682,2.424,glaze,d,1.414,-.012,door);
    if(side>0){
      const plaque=guidePlaque=new T.Group();plaque.visible=false;plaque.name='Equipment guide plaque';plaque.position.set(-.386,2.38,.032);door.add(plaque);
      box(.57,.183,.021,brass,0,0,0,plaque,false);
      label(.536,.153,'EQUIPMENT GUIDE','DAY 00','#ebd6bd','#392b42',0,0,.013,plaque);
    }
    box(.027,.176,.036,silver,d-side*.277,1.067,.032,door,false);
  }
  label(.61,.113,'EQUIPMENT','WEST WALL / 03','#e5dcef','#454050',-.409,2.727,.559,cases);
  const visLabel=label(.464,.102,'VIS 03','SPECTROMETER','#ece8f1','#423e52',0,base+pitch*2-.014,.548,cases);
  for(const slot of shelfSlots){
    const {x,y}=bayCentre(slot);
    box(.418,.202,.264,lower,x,y+.101,.285,supplies,false);
    box(.43,.024,.271,edge,x,y+.212,.285,supplies,false);
    box(.145,.048,.006,trim,x,y+.119,.421,supplies,false);
  }
  // Writing tray
  box(.43,.059,.32,inset,.73,.999,.278,desk,false);
  for(const dx of [-.206,.206])box(.019,.026,.33,edge,.73+dx,1.033,.278,desk,false);
  // Reuse the same doors, lighting and fittings in both modes.
  // Only the contents differ. Show a small locator while carrying.
  const guides=new T.Group();cases.add(guides);
  const available=flat(0xc2e4dc);
  const lips=bays.map(slot=>{
    const {x,y}=bayCentre(slot);
    return box(.22,.018,.006,available,x,y-.018,.551,guides,false);
  });
  guides.visible=false;
  const lamp=new T.PointLight(0xcdbde4,9,5.0,2);lamp.position.set(deskX+1.436,2.86,2.64);world.add(lamp);

  const shadow=tex(96,96,(g,w,h)=>{
    const fade=g.createRadialGradient(48,48,8,48,48,47);fade.addColorStop(0,'rgba(15,13,22,.40)');fade.addColorStop(.68,'rgba(15,13,22,.21)');fade.addColorStop(1,'rgba(15,13,22,0)');
    g.fillStyle=fade;g.fillRect(0,0,w,h);
  });
  const contact=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,toneMapped:false});
  const seatDark=std(0x48444f,.09,.77), seatPlum=std(0x665870,.06,.72), seatsEdge=std(0x6e6479,.14,.68);
  function stool(name,x,z,yaw,finish){
    const g=new T.Group();g.name=name;g.position.set(x,0,z);g.rotation.y=yaw;world.add(g);
    const shade=plane(.82,.82,contact,0,-.009,0,g);shade.rotation.x=-Math.PI/2;
    tube(.268,.059,darkSteel,0,.595,0,g,false,32);
    tube(.254,.077,finish,0,.642,0,g,false,36);
    tube(.240,.017,finish,0,.687,0,g,false,36,.251);
    ring(.252,.006,seatsEdge,0,.661,0,g);
    const up=.135,down=.221;
    for(const a of [-1,1])for(const b of [-1,1]){
      rod([a*up,.575,b*up],[a*down,.027,b*down],.025,steel,g);
      tube(.034,.026,black,a*down,.018,b*down,g,false,16);
    }
    ring(.270,.014,steel,0,.255,0,g);
  }
  stool('Bench stool, near the notebook',-1.26,1.95,-.13,seatDark);
  stool('Bench stool, near the probe',1.25,1.79,.09,seatPlum);
  stool('Balance stool',-1.17,6.76,-.21,seatDark);
  stool('Calculation desk stool',stoolX,stoolZ,.11,seatPlum);
  function swing(slot,amount){
    const {x}=bayCentre(slot);
    for(const door of doors.children){
      const side=Math.sign(door.position.x);
      if(x===0||side*x>0)door.rotation.y=side*amount*Math.PI/2;
    }
  }
  return {desk,cases,guides,supplies,doors,guidePlaque,swing,show(free,holding,occupied){
    supplies.visible=!free;
    visLabel.visible=free;
    guides.visible=!!(free&&holding);
    if(guides.visible)lips.forEach((lip,i)=>{lip.visible=(holding.id==='vis')===(bays[i]==='vis')&&!occupied(bays[i]);});
  }};
}
