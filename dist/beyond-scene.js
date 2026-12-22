import * as T from './vendor/three.module.min.js';
import {makeSafetyPartner} from './safety-partner.js?v=8';
import {alarmFrame,labWarning,windowSignal} from './alarm-effects.js?v=4';
import {responseStation} from './response-scene.js?v=2';
import {exposure} from './exposure-scene.js?v=1';
import {uvWand,uvBeam} from './uv-wand.js?v=179';
const V=(...v)=>new T.Vector3(...v),pi=Math.PI;
const ease=t=>T.MathUtils.smoothstep(t,0,1);
const ink='#eff6ec',pine='#195849',rust='#81352f',slate='#34314a';

function setup(h,root){
  // Use local geometry and finishes for every temporary mesh. None of the
  // lab's cached boxes, shared steel or label maps are owned by a run.
  const {std,flat,tex,plane,tube}=h;
  const box=(w,d,l,m,x,y,z,g=root)=>h.put(new T.BoxGeometry(w,d,l),m,x,y,z,g,false);
  const metal=std(0x9fa6b4,.56,.32),trim=std(0x3a394a,.22,.56);
  const kit={...h,box,steel:metal,darkSteel:std(0x535162,.45,.45),charcoal:trim,lilac:std(0xc2add1)};
  function group(name,x=0,y=0,z=0,parent=root){
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
  }
  function board(w,height,rows,x,y,z,yaw=0,bg=pine,parent=root){
    const map=tex(640,Math.max(112,Math.round(640*height/w)),(c,W,H)=>{
      c.fillStyle=bg;c.fillRect(0,0,W,H);
      c.strokeStyle='#eff6ec88';c.lineWidth=3;c.strokeRect(7,7,W-14,H-14);
      c.textBaseline='middle';c.textAlign='center';
      rows.forEach((line,i)=>{
        const size=rows.length===1?.51:i===0?.32:.20;
        c.fillStyle=i===0?ink:'#ffe2ac';
        c.font='bold '+Math.floor(Math.min(H*size,86))+'px sans-serif';
        c.fillText(line,W/2,H*(rows.length===1?.5:i===0?.355:.717),W-50);
      });
    });
    const b=plane(w,height,flat(0xffffff,{map,toneMapped:false}),x,y,z,parent);
    b.rotation.y=yaw;b.name=rows.join(' • ');return b;
  }
  const targets=[];
  function target(key,xyz,size,range,parent=root){
    const m=box(...size,flat(0xffffff,{visible:false}),...xyz,parent);
    m.name='Practice • '+key;targets.push({key,m,range});return m;
  }
  return {box,kit,metal,trim,group,board,target,targets,root,flat,plane,tex,std,tube};
}

function route(k,final){
  const {kit,metal,trim,box,group,board,flat,target,root,plane,tex}=k;
  const gate=group('West stair closure'),stand=group('Assembly A • check-in');
  const load=group('West stair • delivery left in passage',6.98,0,5.55);
  load.scale.set(.89,.99,.94);
  const timber=k.std(0x97735c,.09,.76),edge=k.std(0xbc966e,.04,.49);
  box(1.30,.86,.77,timber,0,.44,0,load);
  for(const x of [-.56,.56])box(.087,.91,.815,edge,x,.46,0,load);
  for(const y of [.115,.79])box(1.36,.086,.84,edge,0,y,0,load);
  for(const x of [-.35,.35])box(.047,.88,.794,trim,x,.45,0,load);
  box(.42,.207,.014,k.flat(0xe5dac5),0,.48,-.39,load);
  for(let j=0;j<19;j++)box(.003+(j%3)*.003,.092,.005,trim,-.136+.015*j,.476,-.401,load);
  box(.88,.212,.65,edge,.065,.997,0,load);
  box(.115,.222,.656,timber,.065,.997,0,load);
  target('crate',[.09,.79,-.31],[1.37,.85,.32],3.45,load);
  const marshal=group('Route marshal');
  const guide=final?null:makeSafetyPartner(kit,marshal);
  const pole=flat(0xf9b568,{toneMapped:false});
  for(const x of [6.35,8.45]){
    box(.10,1.21,.10,trim,x,.6,5.985,gate);
    box(.18,.17,.18,pole,x,1.25,5.985,gate);
  }
  const band=flat(0xa03937,{toneMapped:false});
  box(2.23,.27,.08,band,7.4,.94,5.981,gate);
  for(let i=0;i<12;i++)box(.073,.252,.012,pole,6.40+.18*i,.94,5.934,gate).rotation.z=-.37;
  const sign=board(1.78,.378,['WEST STAIR CLOSED','←  EAST STAIR   /   NO LIFT'],7.40,1.535,5.915,pi,rust,gate);
  const warning=labWarning(k,gate,sign,pole),inside=V();
  let firstSight=null;
  const plan=tex(720,236,(g,w,h)=>{
    g.fillStyle='#fff2d6';g.fillRect(0,0,w,h);
    g.fillStyle='#343147';g.font='bold 29px sans-serif';g.fillText('02    ALTERNATE ROUTE',24,41);
    g.strokeStyle=pine;g.lineWidth=12;g.beginPath();g.moveTo(637,120);g.lineTo(105,120);g.lineTo(105,157);g.stroke();
    g.fillStyle=pine;g.beginPath();g.moveTo(105,185);g.lineTo(83,151);g.lineTo(127,151);g.fill();
    g.fillStyle=rust;g.beginPath();g.arc(637,120,13,0,pi*2);g.fill();
    g.font='bold 26px sans-serif';g.fillText('YOU ARE HERE',492,88);
    g.fillStyle=pine;g.fillText('EAST STAIR',26,215);g.fillText('01   →   GLASS EXIT   →   A',285,201);
  });
  if(final){
    plane(1.30,.424,flat(0xffffff,{map:plan,toneMapped:false}),7.54,1.125,5.91,gate).rotation.y=pi;
  }else{
    const post=group('East stair • gallery map',5.61,0,4.24,gate);
    post.rotation.y=pi/2;
    box(.071,1.67,.062,metal,0,.84,-.03,post);
    box(.58,.045,.33,trim,0,.025,-.03,post);
    board(1.06,.34,['LAB 03  /  ALARM','WEST CLOSED  •  EAST BEHIND YOU'],0,1.89,0,0,rust,post);
    plane(1.02,.334,flat(0xffffff,{map:plan,toneMapped:false}),0,1.54,.005,post);
    target('plan',[0,1.67,.018],[1.15,.82,.07],3.6,post);
  }
  for(const x of [10.3,14.3])board(1.88,.38,['EAST STAIR  ↑'],x,2.33,4.32,-pi/2,pine,gate);
  board(1.55,.43,['LIFT OFF','USE STAIRS'],15.95,1.64,2.59,0,rust,gate);
  board(1.70,.46,['← EAST STAIR','DOWN TO 01'],18.18,2.12,4.33,-pi/2,pine,gate);
  board(1.18,.31,['01   ↓'],17.78,2.18,2.54,0,pine,gate);
  // The landing is shallow. Center each sign on the approaching flight
  // so its arrow stays in view through a narrow portrait lens.
  board(.58,.20,['RIGHT  →','RETURN FLIGHT'],17.80,-.087,-3.436,0,pine,gate);
  board(.57,.177,['EXIT →'],19.89,-.41,-2.74,-pi/2,pine,gate);
  board(1.33,.35,['01   /   EXIT'],19.26,-1.90,2.48,pi,pine,gate);
  board(.72,.20,['←  GLASS EXIT'],19.29,-2.31,5.16,pi,pine,gate);
  board(1.50,.30,['EXIT   /   A'],20.02,-1.87,4.5,-pi/2);
  board(1.35,.46,['ASSEMBLY A  →','OUTSIDE  /  01'],22.86,-2.32,4.52,-pi/2);
  const bot=makeSafetyPartner(kit,stand);
  bot.frame({location:[22.04,9.32],t:0,progress:0},V(22,1,6),1);
  stand.position.y=-4.2;
  box(.052,2.48,.052,metal,22.04,-2.97,9.80);
  board(1.58,.58,['ASSEMBLY A','REPORT TO R-03'],22.04,-2.04,9.64,pi);
  target('report',[22.04,-2.94,9.32],[1.07,1.92,.63],2.35);
  return {
    update(s,signal,reduced,cam){
      const active=s.alarm||s.phase==='blocked',a=s.alarm?(reduced||s.phase!=='alarm'?1:ease(s.time/.7)):0;
      // The last shift starts facing the hatch. The alarm is immediate,
      // but reserve the reveal for the first glance at the lab bench.
      let fire=signal;
      if(final&&s.alarm&&!reduced){
        inside.set(2.29,1.68,6.34).project(cam);
        if(firstSight===null&&(s.leftLab||Math.abs(inside.x)<.94&&Math.abs(inside.y)<.94&&Math.abs(inside.z)<1)){
          firstSight=s.signalAge;
        }
        fire=alarmFrame(firstSight===null?0:s.signalAge-firstSight,false);
      }
      warning(BeyondModel.signalActive(s),signal,fire);
      load.visible=active;gate.visible=active&&a>0;
      gate.position.y=-.21*(1-a);
      marshal.visible=active&&!s.final;
      const near=s.alarm&&s.phase==='alarm';
      const turn=near?(reduced?1:ease((s.time-.12)/.83)):0;
      if(!s.final){
        guide.frame({location:[6.25,3.53],t:s.time,progress:near?(reduced?.58:Math.min(.58,s.time/2.1)):0,
          facing:1.17+turn*.24,lookSide:.12-turn*.31,tracking:near,action:'signal',incident:near},
          V(7.09,1.30,3.54),1);
      }
    },
    available(s,t,p){
      if(t.key==='crate'&&s.phase==='blocked'&&p.z<5.1)return 'Report blocked stair';
      if(t.key==='plan'&&!s.final&&s.alarm&&p.y>1&&p.z<5.91)return 'Read evacuation map';
      if(t.key==='report'&&p.x>20.55&&p.y< -2&&['outside','practice'].includes(s.phase))return 'Check in at A';
    },
    use(s,key){
      if(key!=='plan')return false;
      window.BeyondBench.paper('TRAINING PLAN  /  02','Alternate route',[
        ['West stair closed','Face the lab door and turn around. Follow the gallery to the East stair next to the lift.'],
        ['East stair','Go down to the landing, turn right twice and descend to floor 01.'],
        ['Floor 01','Leave through the glass doors. Turn right outside and report to R-03 at Assembly A.'],
        ['Fictional building','For a real alarm follow your local evacuation plan.']
      ],[['resume','Return to drill']]);return true;
    }
  };
}

function transfer(k){
  const {kit,metal,trim,box,group,board,flat,target,root,plane,tex,std}=k;
  const actor=makeSafetyPartner(kit,root);
  const tray=V(2.94,1.108,1.404),book=V(2.32,1.096,1.406);
  box(.48,.022,.32,trim,tray.x,1.073,1.39);
  for(const d of [-1,1]){
    box(.019,.045,.34,metal,tray.x+d*.232,1.088,1.39);
    box(.482,.045,.018,metal,tray.x,1.088,1.39+d*.16);
  }
  box(.324,.019,.217,std(0x9bc7c4,.08,.79),tray.x,1.094,1.39);
  box(.46,.028,.336,std(0x475475),book.x,1.075,1.39);
  const page=tex(496,338,c=>{
    c.fillStyle='#f1e7d0';c.fillRect(0,0,496,338);
    c.fillStyle='#41374a';c.font='bold 36px monospace';c.fillText('LAB  /  03',57,66);
    for(let j=0;j<6;j++)c.fillRect(54,103+j*39,392,2);
    for(let i=0;i<10;i++)c.fillRect(14,13+i*33,22,8);
  });
  plane(.433,.308,flat(0xffffff,{map:page}),book.x,1.091,1.39,root).rotation.x=-pi/2;
  target('tray',tray.toArray(),[.47,.104,.35],3.36);
  target('book',book.toArray(),[.46,.103,.36],3.36);
  const door=group('Computation sliding door',15.26,0,6.105);
  box(1.19,2.18,.046,std(0x546077,.16,.48),0,1.10,0,door);
  box(.82,.54,.021,std(0x7b909d,.4,.25),0,1.63,-.033,door);
  board(.78,.175,['COMPUTATION'],0,1.58,-.049,pi,slate,door);
  for(const d of [-1,1])box(.045,.038,.092,metal,.387,1.105+d*.16,-.061,door);
  box(.051,.36,.06,metal,.387,1.105,-.118,door);
  target('pull',[.387,1.105,-.13],[.235,.52,.18],2.85,door);
  const keyX=14.86,mouseX=14.40,z=9.63;
  box(.58,.031,.201,trim,keyX,.796,z);
  const keys=tex(512,176,(g,w,h)=>{
    g.fillStyle='#272734';g.fillRect(0,0,w,h);
    for(let j=0;j<5;j++)for(let i=0;i<15;i++){
      if(j===4&&i>2&&i<11)continue;
      g.fillStyle='#87879d';g.fillRect(4+i*34,6+j*33,30,28);
      g.fillStyle='#515463';g.fillRect(5+i*34,6+j*33,28,24);
    }
    g.fillStyle='#898da2';g.fillRect(106,138,264,23);
  });
  plane(.57,.19,flat(0xffffff,{map:keys}),keyX,.813,z,root).rotation.x=-pi/2;
  const mouse=new T.Mesh(new T.SphereGeometry(1,18,12),std(0xdadde2,.15,.49));
  mouse.scale.set(.053,.038,.079);mouse.position.set(mouseX,.815,z);root.add(mouse);
  box(.013,.01,.047,trim,mouseX,.85,z-.026);
  box(.027,.23,.032,metal,14.78,.907,10.01);
  box(.72,.393,.044,trim,14.78,1.186,10.01);
  board(.68,.351,['STATION 03','Shared computer'],14.78,1.186,9.985,pi,slate);
  target('keys',[keyX,.824,z],[.59,.14,.28],2.55);
  target('mouse',[mouseX,.841,z],[.22,.17,.26],2.55);
  const glove=group('Inert tracer • removable gripper cover',0,0,0,actor.meshes.at(-1));
  const rubber=std(0x6bb7b4,.03,.72);
  box(.101,.079,.09,rubber,0,0,.006,glove);
  for(const x of [-.034,.034])box(.042,.052,.078,rubber,x,0,.085,glove);
  const flecks={tray:group('UV tray'),book:group('UV notebook')};
  const spots=group('Fluorescent practice marks'),glow=flat(0xb0ff90,{toneMapped:false});
  for(let j=0;j<13;j++){
    const x=Math.cos(j*2.4),y=Math.sin(j*2.4),r=.008+.003*(j%3);
    for(const [id,v] of [['tray',tray],['book',book]]){
      box(r*2.35,.007,r*1.95,glow,v.x+x*.102,v.y+.002,v.z+y*.061,flecks[id]);
    }
    box(r*1.36,r,.008,glow,.387+x*.016,1.10+y*.058,-.154,door).name='UV pull';
    box(r*1.3,.004,r,glow,keyX+x*.094,.818,z+y*.041,spots);
  }
  const marks=door.children.filter(m=>m.name==='UV pull');
  const wand=uvWand(kit,root),beam=uvBeam(root),tip=V(),aim=V(),toward=V(),axis=V(-1,0,0);
  wand.group.scale.setScalar(.62);
  const origin=V(15.647,1.10,5.954),end=V(keyX,.82,z),down=V(0,-1,0),forward=V(0,0,1);
  const uvRay=new T.Raycaster(),point=new T.Vector2(0,-.16);
  let aimed=false,lit='',reading='';
  function illuminate(s,camera,find){
    wand.group.visible=s.uv;
    if(!s.uv){beam();aimed=false;point.set(0,-.16);lit='';reading='';}
    else{
      wand.set(1);
      uvRay.setFromCamera(point,camera);
      const hit=aimed&&find(uvRay);
      if(hit)aim.copy(hit.hit.point);else uvRay.ray.at(1.85,aim);
      wand.group.position.set(Math.min(.232,.23*camera.aspect),-.205,-.42).applyMatrix4(camera.matrixWorld);
      toward.subVectors(aim,wand.group.position).normalize();
      wand.group.quaternion.setFromUnitVectors(axis,toward);
      tip.copy(wand.tip);wand.group.localToWorld(tip);
      beam(tip,aim,.082,1,!!hit);
      lit=hit?.key||'';
      if(lit)reading=lit;
    }
    for(const key of ['tray','book'])flecks[key].visible=lit===key;
    for(const m of marks)m.visible=lit==='pull'&&!s.clean;
    spots.visible=lit==='keys'&&!s.clean;
  }
  return {
    aim(v){point.copy(v);aimed=true;},
    available(s,t,p){
      if(!s.uv)return;
      if(['inspect','escort'].includes(s.phase)&&['tray','book'].includes(t.key)&&p.x<4.78&&p.z>1.65)return t.key;
      if(!['pull','follow','desk','compare'].includes(s.phase))return;
      if(t.key==='pull'&&p.z<6.06&&['pull','follow'].includes(s.phase))return 'Door pull';
      if(['keys','mouse'].includes(t.key)&&p.z>6.45&&['desk','compare'].includes(s.phase))return t.key;
    },
    update(s,cam,find){
      const stage=s.phase,t=s.time,clean=s.clean;
      const atBench=['tray','book','inspect','escort'].includes(stage);
      const before=atBench||['handle','decision','miss','missed','stop'].includes(stage);
      door.position.x=15.26-1.17*(before?0:stage==='slide'?ease(t/1.25):1);
      const working=stage==='tray'||stage==='book';
      const handle=stage==='handle'||stage==='miss',typing=stage==='reach'&&!clean;
      const near=['reach','desk','compare','aside'].includes(stage);
      const reach=working||handle||typing;
      const focus=stage==='tray'?tray:stage==='book'?book:near?end:origin;
      let location,travel=false,yaw,progress=0,lookSide=0,lookDown=.07;
      if(working||stage==='inspect'){
        const second=stage==='book',u=second?ease(t/.68):0,v=second?ease((t-1.73)/.67):0;
        location=stage==='inspect'?[3.34,2.22]:[3.33-.62*u+.63*v,1.98+.24*v];
        yaw=stage==='inspect'?-.6:-2.96+2.36*v;
        progress=second?Math.max(0,(t-.48)/1.92):t/2.2;
        lookDown=stage==='inspect'?.06:.46*(1-v);
        lookSide=stage==='inspect'?.13:.29-.44*v;
      }else if(stage==='escort'){
        const {pathAt,pathLength}=BeyondModel;
        const d=s.distance;
        location=pathAt(d);
        const [x,z]=pathAt(Math.max(0,d-.38)),[a,b]=pathAt(Math.min(pathLength,d+.5));
        yaw=Math.atan2(a-x,b-z)-.60*(1-ease(d/.55))+.67*ease((d-pathLength+.55)/.55);
        travel=true;
        const [nx,nz]=pathAt(Math.min(pathLength,d+1.2));
        lookSide=T.MathUtils.clamp(Math.atan2(nx-x,nz-z)-yaw,-.42,.42);
      }else{
        const moving=stage==='roll',aside=stage==='aside';
        const u=moving?ease(t/3.45):near?1:0;
        const v=aside?ease(t/1.85):['desk','compare'].includes(stage)?1:0;
        const withdraw=stage==='stop'?ease(t/1.6):clean&&!near?1:0;
        location=[15.28+.05*u+1.42*v,5.48+3.69*u-.33*v-.25*withdraw*(1-u)];
        progress=handle?t/(stage==='miss'?2.3:2.45):typing?t/2.35:0;
        if(stage==='decision'||stage==='stop')progress=.222*(1-withdraw);
        const swivel=stage==='slide'?ease(t/1.25):before?0:1;
        yaw=.67*(1-swivel)-.84*ease((u-.68)/.32)+2.42*ease(v/.38)+2.38*ease((v-.64)/.36);
        lookDown=typing?.53:handle?.35:.12;
        lookSide=stage==='stop'?-.54*withdraw:stage==='slide'?-.39*(1-swivel):0;
        travel=moving||aside;
      }
      glove.visible=!clean||stage==='stop'&&t<1.35;
      actor.frame({location,t,progress,travel,facing:yaw,lookSide,lookDown,
        contact:handle||stage==='decision'||stage==='stop'?forward:down,
        tracking:reach||stage==='decision'||stage==='stop',action:handle?'door':'touch'},focus,1);
      illuminate(s,cam,find);
      return reach?focus:null;
    },
    scan(run){if(reading){run.scan(reading);reading='';}},
    use(){return true;}
  };
}

function pickup(k,s){
  const {root,group,kit,box,board,metal,trim,std,target}=k;
  const bot=makeSafetyPartner(kit,root);
  const center=-.082;
  // The same opening and sill as Sample Pickup. This removable tray has
  // no stock bottle, recipe, receipt, waste trigger or drag interaction.
  const tray=group('Training tray • Sample Pickup',4.98,0,center);
  const forward=-pi/2;
  for(const side of [-1,1])box(.17,1.02,.032,trim,.052,1.52,.431*side,tray);
  for(const y of [1.04,1.98])box(.18,.05,.90,metal,.037,y,0,tray);
  box(.45,.042,.90,trim,-.03,1.07,0,tray);
  box(.14,.036,.90,metal,.025,1.398,0,tray);
  board(.52,.117,['Sample Pickup'], -.044,1.86,-.157,forward,slate,tray);
  const pack=group('Sealed inert training packet',-.054,1.223,-.197,tray);
  // The dispatch runner brings the sealed packet back to the prep side.
  box(.87,.031,.345,trim,.492,1.075,-.197,tray);
  box(.263,.017,.323,metal,.014,-.124,0,pack);
  for(const d of [-1,1]){
    box(.876,.008,.012,metal,.248,1.095,-.197+d*.139,tray);
    box(.263,.042,.016,metal,.014,-.102,d*.154,pack);
    box(.035,.124,.016,trim,.126,-.061,d*.092,pack);
  }
  box(.036,.029,.202,metal,.126,.008,0,pack);
  box(.169,.246,.281,std(0xe0bea1),0,0,0,pack);
  box(.174,.023,.287,trim,0,.112,0,pack);
  board(.266,.169,[s.packet,'SEALED'], -.087,0,0,forward,pine,pack);
  target('label',[-.101,0,0],[.04,.264,.31],1.44,pack);
  box(.054,.284,.33,metal,-.095,1.236,.175,tray);
  board(.30,.229,[s.order,'PICKUP SLIP'], -.124,1.242,.175,forward,slate,tray);
  target('slip',[-.145,1.244,.175],[.05,.28,.345],1.44,tray);
  const light=k.flat(0xffd678,{toneMapped:false});
  const scans=[box(.004,.009,.26,light,-.145,1.24,-.197,tray),
    box(.004,.009,.29,light,-.128,1.24,.175,tray)];
  const button=board(.266,.133,['PAUSE','INTERCOM'], -.05,1.86,.258,forward,rust,tray);
  const paused=board(.222,.133,['ON HOLD'], -.05,1.86,.222,forward,pine,tray);
  target('intercom',[-.065,1.86,.258],[.035,.18,.289],1.45,tray);
  target('verify',[.11,1.618,0],[.055,.36,.746],1.52,tray);
  const call=board(.49,.085,['VERIFY WITH PREP'], -.036,1.456,0,forward,pine,tray);
  const bell=s.final?windowSignal(k,tray):null;
  return {
    update(s,signal,reduced){
      const checking=s.phase==='verify',done=s.phase==='withheld';
      const t=checking?s.time/2.8:done?1:0;
      const u=reduced?(t>.56?1:0):ease((t-.45)/.35);
      pack.position.x=-.054+u*.59;
      for(const [i,bar] of scans.entries()){
        const v=(t-i*.21)/.20;
        bar.visible=checking&&!reduced&&v>=0&&v<1;
        bar.position.y=(i?1.343:1.298)-(i?.20:.15)*ease(v);
      }
      const goal=V(4.98+pack.position.x+.144,1.231,center-.197);
      const check=ease((t-.15)/.12)-ease((t-.35)/.13);
      bot.frame({location:[5.93+.20*u,center-.30],t:s.time,progress:reduced?u:.42*ease(t/.45)+.21*u+.37*ease((t-.8)/.2),
        facing:forward,lookDown:checking?.29:.12,lookSide:.1+(reduced?0:.32*check),
        tracking:checking,contact:V(-1,0,0),action:'touch'},goal,1);
      paused.visible=s.hold;button.visible=!s.hold;
      call.visible=s.phase==='hold';bell?.(BeyondModel.signalActive(s),signal);
    },
    available(s,t,p){
      if(p.x>4.6||p.x<3.91||Math.abs(p.z-center)>.56)return;
      if(s.phase==='pickup'){
        if(t.key==='label'&&!s.checks.includes('label'))return 'Read outer label';
        if(t.key==='slip'&&!s.checks.includes('slip'))return 'Read pickup slip';
        if(t.key==='intercom')return 'Pause pickup';
      }
      if(s.phase==='hold'&&t.key==='verify')return 'Ask for verification';
      if(s.alarm&&!s.leftLab&&['label','slip','intercom'].includes(t.key))return 'Intercom';
    }
  };
}

function service(k,s){
  const {root,kit,box,board,group,flat,metal,trim,target}=k;
  const actor=makeSafetyPartner(kit,root),forward=-pi/2;
  const tags=[],holds=[];
  const face=flat(0x151a26,{toneMapped:false});
  for(const [idx,z] of [.72,1.62].entries()){
    const code=idx?s.second:s.first;
    const unit=group('Practice meter • '+code,13.493,1.09,z);
    box(.356,.294,.526,metal,0,.155,0,unit);
    box(.022,.26,.50,trim,-.181,.155,0,unit);
    box(.018,.129,.232,face,-.197,.173,-.063,unit);
    board(.216,.115,[code,'OFF'], -.209,.174,-.063,forward,slate,unit);
    for(const dy of [.109,.213]){
      const dial=kit.tube(.041,.034,metal,-.209,dy,.121,unit,false,16);
      dial.rotation.z=pi/2;
    }
    const tag=board(.55,.155,['HOLD  '+code], -.31,.014,0,forward,pine,unit);
    tags.push(tag);
    const held=group('Service cover • '+code,-.306,.155,0,unit);
    box(.022,.263,.595,trim,0,0,0,held);
    board(.574,.16,['ON HOLD  /  '+code],-.012,0,0,forward,rust,held);
    for(const d of [-1,1]){
      box(.044,.314,.019,metal,-.292,.153,d*.308,unit);
      box(.023,.026,.572,flat(0xf4c061),0,d*.104,0,held);
    }
    holds.push(held);
    target(idx?'b':'a',[-.33,.159,0],[.078,.476,.61],2.58,unit);
    const flagged=code===s.fault;
    if(flagged)box(.021,.19,.012,metal,-.311,.73,0,unit);
    board(.61,.30,flagged?['DO NOT USE',code+'   /   SERVICE']:['REPAIR LOG',s.fault+'   /   OPEN'], -.322,.615,0,forward,flagged?rust:slate,unit);
    target(flagged?'tag':'log',[-.34,.614,0],[.048,.346,.655],2.58,unit);
  }
  const call=board(1.16,.16,['NOTIFY  R-03'],13.125,1.489,1.17,forward,pine);
  target('notify',[13.10,1.489,1.17],[.052,.168,1.22],2.56);
  target('notify',[12.49,1.16,-.29],[.65,1.1,.55],2.5);
  return {
    update(s,signal,reduced){
      call.visible=s.phase==='flagged';
      const slide=call.visible&&!reduced?ease(s.time/.72):1;
      const watch=call.visible?slide:0;
      const bay=s.first===s.fault?.72:1.62;
      actor.frame({location:[12.49,-.29],t:s.time,progress:0,incident:call.visible,
        lookDown:.21*watch,lookSide:-.24*watch},V(s.reported?11.58:13.21,1.18,1.14+(bay-1.14)*watch),1);
      for(let i=0;i<2;i++){
        const stop=(i?s.second:s.first)===s.fault&&(s.reported||s.deferred||call.visible);
        tags[i].visible=!s.reported&&!s.deferred&&!call.visible;
        const shield=holds[i];shield.visible=stop;
        shield.scale.y=.05+.95*slide;
        shield.position.y=.155+.1315*(1-shield.scale.y);
      }
    },
    available(s,t,p){
      if(p.x<9.94||p.x>13.12||p.z<-.9||p.z>2.27)return;
      if(s.phase==='flagged'&&t.key==='notify')return 'Notify R-03';
      if(s.phase!=='equipment'||s.checks.includes(t.key))return;
      return ({tag:'Inspect stop tag',log:'Check repair log',a:'Hold '+s.first,b:'Hold '+s.second})[t.key];
    }
  };
}

// A shift uses the same targets, actions and physical distances as its
// constituent drills. In the final shift no proximity buttons are generated.
function assemble(k,s){
  if(s.id==='response')return responseStation(k,s);
  if(s.id==='trace')return transfer(k);
  if(s.id==='exposure')return exposure(k,BeyondModel.patient);
  const parts=[];
  if(s.meters)parts.push(service(k,s));
  if(s.handoff)parts.push(pickup(k,s));
  if(s.id==='exit'||s.final)parts.push(route(k,s.final));
  return {
    update(s,cam,find,reduced){
      const signal=s.alarm?alarmFrame(s.signalAge,reduced):null;
      for(const part of parts)part.update(s,signal,reduced,cam);
    },
    available(s,t,p){
      for(const part of parts){
        const label=part.available(s,t,p);
        if(label)return label;
      }
    },
    use(s,key){return parts.some(part=>part.use?.(s,key));}
  };
}

export function buildingPractice(h,redraw){
  const api=window.BeyondBench;
  let root,kit,run,lesson,epoch,last=0,camera,wake=0;
  function clear(){
    if(!root)return;
    clearTimeout(wake);wake=0;
    if(run.s.alarm)LabSound.setDrillSignal(0);
    root.removeFromParent();
    const resources=new Set();
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry)resources.add(o.geometry);
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map);}
    });
    for(const r of resources)r.dispose();
    root=kit=run=lesson=epoch=camera=null;last=0;
  }
  function pose(next,small,reset,aspect){
    if(run!==next){
      clear();run=next;
      root=new T.Group();root.name='Beyond the Bench';h.world.add(root);
      kit=setup(h,root);
      lesson=assemble(kit,run.s);
    }
    const {s}=run,[x,y,z,dx,dz,pitch]=s.spawn;
    if(epoch!==s.epoch){epoch=s.epoch;last=0;reset(V(x,y,z));}
    if(lesson.pose)return lesson.pose(aspect);
    // Blend into the close-up as the player approaches the pickup window.
    // Inspecting the cabinet or stepping outside never cuts the camera.
    const atHatch=s.final&&camera?1-ease((Math.hypot(camera.position.x-4.14,camera.position.z)-1.42)/2.42):s.id==='handoff'?1:0;
    const bench=s.id==='trace'?1-ease(s.distance/2):0;
    const field=s.id==='exposure'?(small?100:75):(small?77:62+12*atHatch)-bench*10;
    return {eye:V(x,1.805,z),target:V(x+dx,1.805+pitch+(-.44-pitch)*atHatch+.043*bench,z+dz),fov:field};
  }
  function enabled(t){
    if(!camera||!run||api.blocked)return;
    const pt=t.m.getWorldPosition(V()),p=camera.position;
    if(pt.distanceTo(p)>t.range)return;
    const label=lesson.available(run.s,t,p);
    if(!label)return;
    const ndc=pt.project(camera);
    if(ndc.z>1||ndc.z< -1||Math.abs(ndc.x)>1.08||Math.abs(ndc.y)>1.07)return;
    return label;
  }
  function find(ray){
    let nearest;
    for(const t of kit.targets){
      if(!enabled(t))continue;
      const hit=ray.intersectObject(t.m,false)[0];
      if(hit&&(!nearest||hit.distance<nearest.hit.distance))nearest={...t,hit};
    }
    return nearest;
  }
  function use(t){
    if(!t||!enabled(t))return;
    if(!lesson.use?.(run.s,t.key))run.act(t.key,camera.position);
  }
  function pick(ray){
    if(!run||!camera||api.blocked)return;
    if(lesson.aim&&run.s.uv){
      const pt=ray.ray.at(1,V()).project(camera);lesson.aim(new T.Vector2(pt.x,pt.y));
    }else use(find(ray));
  }
  function frame(cam,now,doorClear,reduced){
    if(!run||api.blocked)return false;
    camera=cam;
    const {s}=run;
    const p=cam.position;
    const target=lesson.update(s,cam,find,reduced);
    let watching=true;
    if(target){
      const v=target.clone().project(cam);
      watching=v.z<1&&v.z> -1&&Math.abs(v.x)<.98&&Math.abs(v.y)<.97&&p.distanceTo(target)<4.5;
      if(!watching)s.message='Look toward R-03 to see the next contact.';
    }
    let action;
    if(!lesson.aim&&!s.final&&s.id!=='response')for(const t of kit.targets){
      // The two units must be chosen from the cabinet, never a suggested answer.
      if(t.key==='a'||t.key==='b')continue;
      const label=enabled(t);
      if(label){action={...t,label};break;}
    }
    if(s.id==='exit'&&s.phase==='alarm'){
      s.message=action?.key==='plan'&&cam.getWorldDirection(V()).x<-.76
        ?'Lab alarm • Turn around. Take the East stair to A.'
        :'Follow the East stair signs to floor 01. Avoid the lift.';
    }
    if(s.id==='exposure'&&s.phase==='splash'&&s.eye&&!s.rinse&&p.z>5.31){
      s.message='Eye splash • Tap the correct control to start flushing.';
    }
    if(action?.key==='label'&&s.phase==='pickup'&&!s.checks.includes('slip'))s.message='Tap the outer label and the pickup slip.';
    const dt=last&&!document.hidden?(now-last)/1000:0;last=now;
    const animate=run.tick(dt,p,watching,doorClear);
    if(s.alarm)LabSound.setDrillSignal(BeyondModel.signalLevel(s,p));
    const phase=s.phase;
    lesson.scan?.(run);
    api.sync(p,action);
    // Keep the existing input/animation cadence. Once stationary, only
    // request ~20 frames/s on portrait screens for the slow warning pulse.
    const pulse=!reduced&&(BeyondModel.signalActive(s)||lesson.moving?.(s));
    if(!animate&&!wake&&pulse){
      wake=setTimeout(()=>{wake=0;redraw();},cam.aspect<.92?40:26);
    }
    return animate||phase!==s.phase;
  }
  return {clear,pose,frame,pick,use,point:(x,y)=>camera&&lesson?.point?.(x,y,camera)};
}
