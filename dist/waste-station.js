import * as T from './vendor/three.module.min.js';

export const prepWasteHatch=Object.freeze({
  x:4.82, y:1.060, z:-1.00, reach:2.40, transferMs:1860
});
const smooth=(u,a,b)=>T.MathUtils.smoothstep(u,a,b);

// One sealed-jar handoff behind the window, not an intake for direct pours.
export function handoffFrame(u,amount){
  const onTray=smooth(u,0,.20)*(1-smooth(u,.82,1));
  const intoPrep=smooth(u,.19,.38)*(1-smooth(u,.62,.86));
  return {onTray,intoPrep,remaining:u<.54?amount:0,covered:u>.13&&u<.86};
}

export function wasteStation(h,jar,stage){
  const {world,V,box,tube,ring,plane,tex,std,flat,steel,darkSteel,lilac}=h;
  const {x,y,z,reach,transferMs}=prepWasteHatch;
  const stand=new T.Group();
  stand.name='Prep room · waste handoff tray';
  stand.position.set(x,y,z);
  stand.rotation.y=-Math.PI/2;
  world.add(stand);
  const enamel=std(0x635769,.24,.48),brass=std(0xc3a078,.39,.50),gasket=std(0x34303b);
  box(.67,.043,.435,darkSteel,0,-.020,.018,stand,false);
  box(.595,.008,.365,enamel,0,.005,.044,stand,false);
  for(const sx of [-.313,.313]){
    box(.023,.032,.444,steel,sx,.014,.012,stand,false);
    box(.017,.006,.408,brass,sx,.033,.016,stand,false);
  }
  box(.660,.156,.034,gasket,0,-.014,.256,stand,false);
  box(.641,.011,.038,brass,0,.069,.258,stand,false);
  ring(.152,.006,lilac,0,.012,.056,stand);
  const screen=tex(512,114,()=>{});
  plane(.612,.133,flat(0xffffff,{map:screen,toneMapped:false}),0,-.014,.275,stand);
  // Simulated lid for the trip behind the glazed divider only. The normal
  // bench jar remains usable for lab transfers outside of this animation.
  const lid=new T.Group();lid.visible=false;jar.add(lid);
  tube(.228,.029,darkSteel,0,.472,0,lid,false,36);
  tube(.203,.010,brass,0,.492,0,lid,false,36);
  box(.095,.028,.037,steel,0,.508,0,lid,false);
  const point=V(0,-.015,.277);
  const action=document.createElement('button');
  action.type='button';action.hidden=true;action.className='marker direct';
  action.textContent='Hand off waste jar';
  action.setAttribute('aria-label','Hand off held waste jar to the prep room');
  stage.append(action);
  let last='',trip=null;
  function display(phase,ul){
    const key=phase+':'+ul;
    if(last===key)return;
    last=key;
    const g=screen.image.getContext('2d');
    g.fillStyle=phase==='transfer'?'#65536d':'#36303f';g.fillRect(0,0,512,114);
    g.textAlign='center';g.fillStyle='#f4dfbd';g.font='bold 38px monospace';
    g.fillText('WASTE RETURN',256,53);
    g.fillStyle='#ded0e1';g.font='24px monospace';
    g.fillText(phase==='transfer'?'WITH PREP ROOM':ul?'LAST HANDOFF  '+ul/1000+' mL':'PREP ROOM',256,92,477);
    screen.needsUpdate=true;
  }
  function hit(contact,position){
    if(!stand.visible||!contact||!position||position.x>5.07||contact.distance>reach)return false;
    const p=stand.worldToLocal(contact.point.clone());
    return Math.abs(p.x)<=.346&&p.y>=-.100&&p.y<=.042&&p.z>=-.224&&p.z<=.284;
  }
  function start(amount,instant){
    if(!amount)return;
    if(!instant)trip={amount,at:performance.now(),sent:false,returned:false};
    else LabSound.play('kit-shelf',.20);
  }
  function update(now,camera,free,carrying,active,receipt,instant,hasWaste){
    stand.visible=free;
    lid.visible=false;
    const ready=free&&carrying&&active&&camera.position.x<5.08;
    if(!ready||instant)trip=null;
    action.hidden=true;
    if(!free)return 0;
    if(!trip)display('ready',receipt);
    if(!ready)return 0;
    if(!trip){
      if(!hasWaste)return 0;
      const anchor=stand.localToWorld(point.clone());
      const p=anchor.clone().project(camera);
      action.hidden=anchor.distanceTo(camera.position)>reach||p.z<=-1||p.z>=1||Math.abs(p.x)>.95||Math.abs(p.y)>.95;
      if(!action.hidden){
        action.style.left=(p.x+1)*stage.clientWidth/2+'px';
        action.style.top=(1-p.y)*stage.clientHeight/2+'px';
      }
      return 0;
    }
    const t=(now-trip.at)/transferMs;
    if(t>=1){trip=null;display('ready',receipt);return 0;}
    const f=handoffFrame(t,trip.amount);
    lid.visible=f.covered;
    const jarAnchor=V(x+f.intoPrep*.96,y+.026+Math.sin(Math.PI*f.onTray)*.13,z);
    jar.position.lerp(jarAnchor,f.onTray);
    jar.scale.lerp(V(.62,.62,.62),f.onTray);
    jar.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(0,-Math.PI/2,0)),f.onTray);
    if(t>.18&&!trip.sent){LabSound.play('kit-shelf',.21);trip.sent=true;}
    if(t>.80&&!trip.returned){LabSound.play('glass-rest',.15);trip.returned=true;}
    display(t<.78?'transfer':'ready',receipt);
    return f.remaining;
  }
  return {stand,action,hit,start,update,busy:()=>!!trip,contact:()=>stand.localToWorld(point.clone())};
}
