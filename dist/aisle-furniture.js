import * as T from './vendor/three.module.min.js';

// Keep the old perimeter IDs so stored layouts need only rehome the
// centre bay (4). Each glazed door covers one lower and one upper place.
export const shelfSlots=[0,3,1,2,6,7,5,8];
export function bayCentre(slot){
  const i=shelfSlots.indexOf(slot);
  if(i<0)return null;
  return {x:(i%4<2?-1.304:1.304)+(i%2?.302:-.302),y:i<4?1.739:2.222};
}
// The glass door provides a large target for a small instrument. Test
// just in front of the handles, leaving the gap over the desk untouched.
export function shelfAt(ray,cases){
  const local=ray.clone().applyMatrix4(cases.matrixWorld.clone().invert());
  if(local.direction.z>=0||local.origin.z<.571)return null;
  const distance=(.571-local.origin.z)/local.direction.z;
  const p=local.at(distance,new T.Vector3());
  for(const slot of shelfSlots){
    const {x,y}=bayCentre(slot);
    if(Math.abs(x-p.x)<.293&&p.y>=y-.045&&p.y<y+.438)return {slot,distance};
  }
  return null;
}

// Static furniture for the west wall and the open aisle. No bench hit targets.
export function buildAisleFurniture(h){
  const {world,box,tube,rod,ring,plane,tex,label,std,flat,steel,silver,darkSteel,charcoal,black}=h;
  const cases=new T.Group();cases.name='West-wall instrument storage';
  cases.position.set(-4.956,0,4.62);cases.rotation.y=Math.PI/2;world.add(cases);
  const frame=std(0x535365,.22,.59), lower=std(0x8c879c,.22,.48), upper=std(0xa09aaf,.17,.57);
  const edge=std(0x515361,.52,.44), counter=std(0x353442,.12,.57), inset=std(0x4f495e,.06,.72);
  const glaze=flat(0xc6b6da,{transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide});
  const trim=flat(0xc1bbd0);
  const xl=-1.96,xr=1.96,len=xr-xl;
  for(const x of [-1.305,1.305]){
    box(1.29,.132,.67,black,x,.089,.324,cases,false);
    box(1.29,.753,.696,frame,x,.482,.375,cases,false);
  }
  box(len+.088,.088,.765,counter,0,.934,.386,cases,false);
  box(len+.074,.021,.025,edge,0,.92,.767,cases,false);
  box(len,.169,.061,edge,0,1.028,.073,cases,false);
  // Two equipment cupboards with an open knee space and drawers in the middle.
  const columns=[{x:-1.305,w:1.30},{x:1.305,w:1.30}];
  for(const {x,w} of columns){
    for(const u of [-.25,.25]){
      const xx=x+u*w;
      box(w/2-.042,.697,.048,lower,xx,.491,.748,cases,false);
      box(w/2-.098,.583,.006,upper,xx,.474,.774,cases,false);
      box(.024,.125,.040,steel,xx-Math.sign(u)*.229,.618,.790,cases,false);
    }
  }
  // Recess with a shallower back plate: the stool can tuck clear of the aisle.
  // Dark interior matches the other cabinets; the drawers sit above the knee opening.
  box(1.19,.708,.040,black,0,.475,.094,cases,false);
  box(1.19,.157,.055,lower,0,.805,.773,cases,false);
  box(.286,.021,.043,silver,0,.807,.810,cases,false);
  for(const x of [-.637,.637])box(.071,.655,.678,frame,x,.407,.374,cases,false);
  label(.60,.129,'SUPPLIES','WEST WALL / 03','#dfd3eb','#453d50',-.8,1.365,.166,cases);

  const supplies=new T.Group(),doors=new T.Group();cases.add(supplies,doors);
  // Upper wall storage: each glazed door has a visible frame, shelf and labeled cases.
  for(const x of [-1.304,1.304]){
    box(1.230,.996,.061,frame,x,2.21,.045,cases,false);
    for(const side of [-.604,.604])box(.057,1.022,.463,frame,x+side,2.210,.282,cases,false);
    for(const y of [1.710,2.193,2.720])box(1.239,.058,.464,y===2.193?inset:frame,x,y,.274,cases,false);
    for(const dx of [-.302,.302]){
      // The local +Z axis faces into the room. Hang each leaf from its
      // outer stile and keep the handle, frame and glass on the same pivot.
      const door=new T.Group(),side=Math.sign(dx),d=-side*.298;
      door.position.set(x+dx-d,0,.522);
      doors.add(door);
      for(const edgeX of [-.278,.278])box(.041,.980,.038,lower,d+edgeX,2.217,0,door,false);
      for(const y of [1.747,2.689])box(.571,.045,.041,lower,d,y,0,door,false);
      plane(.513,.884,glaze,d,2.217,-.018,door);
      box(.021,.140,.031,steel,d-side*.211,2.194,.032,door,false);
    }
    for(let i=0;i<3;i++){
      const xx=x-.374+i*.357;
      box(.28,.230,.25,i!==1?inset:lower,xx,1.859,.286,supplies,false);
      box(.285,.024,.255,edge,xx,1.979,.289,supplies,false);
      box(.143,.036,.006,trim,xx,1.888,.416,supplies,false);
    }
    for(let i=0;i<2;i++){
      const xx=x-.274+i*.511;
      box(.373,.174,.257,i===0?lower:inset,xx,2.314,.274,supplies,false);
      box(.14,.038,.008,trim,xx+.031,2.338,.407,supplies,false);
    }
    box(.61,.026,.073,flat(0xbcb5cd),x,1.679,.364,cases,false);
  }
  // Keep the open centre useful but quiet: a single tray and a clipped inventory slip.
  box(.43,.059,.32,inset,.73,.999,.278,cases,false);
  for(const dx of [-.206,.206])box(.019,.026,.33,edge,.73+dx,1.033,.278,cases,false);
  label(.51,.145,'INVENTORY','RETURN TO SHELF','#e5dceb','#494057',.03,2.48,.146,cases);
  box(.217,.068,.027,steel,.03,2.380,.148,cases,false);
  box(.377,.442,.020,upper,.03,2.134,.122,cases,false);
  for(let i=0;i<4;i++)box(.258,.006,.006,frame,.030,2.241-i*.071,.135,cases,false);
  // Reuse the same doors, lighting and fittings in both modes.
  // Only the contents differ. Show a small locator while carrying.
  const guides=new T.Group();cases.add(guides);
  const available=flat(0xc2e4dc);
  const lips=shelfSlots.map(slot=>{
    const {x,y}=bayCentre(slot);
    return box(.22,.018,.006,available,x,y-.018,.547,guides,false);
  });
  guides.visible=false;
  const lamp=new T.PointLight(0xcdbde4,9,5.0,2);lamp.position.set(-3.84,2.86,4.47);world.add(lamp);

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
  stool('Storage counter stool',-3.67,4.53,.11,seatPlum);
  function swing(slot,amount){
    const i=shelfSlots.indexOf(slot)%4;
    doors.children[i].rotation.y=(i%2?1:-1)*amount*1.69;
  }
  return {cases,guides,supplies,doors,swing,show(free,holding,occupied){
    supplies.visible=!free;
    guides.visible=!!(free&&holding);
    if(guides.visible)lips.forEach((lip,i)=>{lip.visible=!occupied(shelfSlots[i]);});
  }};
}
