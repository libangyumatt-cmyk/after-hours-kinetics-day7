import * as T from './vendor/three.module.min.js';

// A sealed tabletop display and a rack of replicas. Everything is owned by
// this run, with no changes to the building, its alarm or the Lab inventory.
const pi=Math.PI;

function plaque(k,g,w,h,x,y,z,paint){
  const map=k.tex(640,Math.round(640*h/w),(c,W,H)=>{
    c.textBaseline='middle';c.textAlign='center';
    const line=(str,fy,size,color='#fff7e8',family='sans-serif')=>{
      c.fillStyle=color;c.font='bold '+Math.round(H*size)+'px '+family;
      c.fillText(str,W/2,H*fy,W*.94);
    };
    paint(c,W,H,line);
  });
  return k.plane(w,h,k.flat(0xffffff,{map,toneMapped:false}),x,y,z,g);
}

function rack(k,s,base){
  const {kit,group,box,flat,metal,trim,target}=k;
  const grips=flat(0x242331),rim=flat(0xdad3bb),gold=flat(0xfcd076);
  const slots=group('Rated training cylinders',0,0,0,base);
  const shelf=s.devices.map((unit,i)=>{
    const x=(i-1)*.445;
    const socket=group('Simulator • '+unit.name,x,0,0,slots);
    const body=group('Canister',0,-.317,.007,socket);
    const paint=k.std([0xa4bbc5,0x9c302d,0xc94734][i],i===0?.55:.29,.34);
    const stripe=flat([0x5cd5ed,0x282635,0xf8c24e][i]);
    const cyl=(a,h,m,y,r=a)=>kit.tube(a,h,m,0,y,0,body,false,20,r);
    cyl(.12,.041,grips,.026);
    cyl(.115,.433,paint,.258);
    cyl(.102,.035,paint,.488,.115);
    cyl(.055,.037,paint,.524,.103);
    cyl(.041,.052,metal,.552);
    cyl(.116,.046,stripe,.418);
    cyl(.116,.11,rim,.289);
    cyl(.117,.013,grips,.07);
    box(.218,.029,.056,grips,-.035,.585,0,body).rotation.z=-.07;
    box(.179,.021,.04,metal,-.052,.617,0,body).rotation.z=-.17;
    const gauge=kit.tube(.04,.027,metal,0,.553,.055,body,false,16);
    gauge.rotation.x=pi/2;
    const dial=kit.tube(.032,.008,rim,0,.553,.072,body,false,16);
    dial.rotation.x=pi/2;
    box(.005,.035,.004,grips,.004,.556,.077,body).rotation.z=-.57;
    const path=[[.04,.56,0],[.148,.501,.008],[.167,.38,.05],[.164,.262,.069]];
    const hose=new T.CatmullRomCurve3(path.map(a=>new T.Vector3(...a)));
    kit.put(new T.TubeGeometry(hose,12,.014,7,false),grips,0,0,0,body,false);
    kit.tube(.021,.138,grips,.165,.206,.07,body,false,12,i===1?.053:.023);
    plaque(k,body,.165,.095,0,.289,.118,(c,W,H,line)=>{
      c.fillStyle='#e8dfc5';c.fillRect(0,0,W,H);
      line(unit.plate,.53,.77,'#222535');
    });
    const highlight=box(.412,.259,.045,gold,0,-.341,.212,socket);
    plaque(k,socket,.398,.238,0,-.341,.236,(c,W,H,line)=>{
      c.fillStyle='#f9f1de';c.fillRect(0,0,W,H);
      c.fillStyle='#242639';c.fillRect(0,0,W,H*.47);
      line(['WATER','CO₂','DRY CHEM.'][i],.253,.317);
      line(unit.plate,.76,.43,'#1a5044');
    });
    target(unit.key,[0,-.052,.236],[.431,.858,.054],4,socket);
    return {body,highlight,unit};
  });
  const shutter=group('Report station',0,0,0,base);
  box(1.335,.919,.041,metal,0,-.02,.138,shutter);
  for(let i=0;i<7;i++)box(1.326,.014,.011,trim,0,.393-i*.134,.163,shutter);
  box(1.14,.428,.037,trim,0,0,.19,shutter);
  plaque(k,shutter,1.105,.39,0,0,.214,(c,W,H,line)=>{
    c.fillStyle='#106253';c.fillRect(0,0,W,H);
    line('EXIT & REPORT',.38,.31);line('NO EQUIPMENT',.77,.19,'#b9f4db','monospace');
  });
  target('evacuate',[0,0,.224],[1.13,.53,.035],4,shutter);
  return (s,reduced)=>{
    const locked=!s.display.type;
    shutter.visible=locked;slots.visible=!locked;
    for(const {body,highlight,unit} of shelf){
      const selected=s.selected===unit;
      highlight.visible=selected;
      body.position.z=.007+(selected&&!reduced?.061:0);
      body.position.y=-.317+(selected&&!reduced?.032:0);
    }
  };
}

function specimens(k,g,s){
  const {group,box,flat,metal,trim,kit}=k;
  const scene=s.displays.map(({cue,label},i)=>{
    const item=group(cue,0,0,0,g);
    plaque(k,item,1.266,.186,0,.376,.131,(c,W,H,line)=>{
      c.fillStyle=i===3?'#913f36':'#262a40';c.fillRect(0,0,W,H);
      line(cue.toUpperCase(),.315,.437);
      line(label,.77,.289,'#ffdb9b','monospace');
    });
    return item;
  });
  const paper=flat(0xfbf0d4),edge=flat(0xb7a88b);
  for(let i=0;i<8;i++){
    const leaf=box(.55,.017,.228,i%2?paper:edge,-.029*Math.sin(i),-.312+.017*i,.004,scene[0]);
    leaf.rotation.y=.20*Math.sin(i*2);
  }
  box(.084,.058,.007,flat(0xb57654),.17,-.246,.154,scene[0]);
  const resin=flat(0x61c5cf);
  kit.tube(.275,.083,metal,0,-.272,-.08,scene[1],false,32,.227);
  kit.tube(.263,.04,resin,0,-.217,-.08,scene[1],false,32);
  plaque(k,scene[1],.55,.082,0,-.268,.181,(c,W,H,line)=>{
    c.fillStyle='#245565';c.fillRect(0,0,W,H);line('LIQUID  /  PROP',.52,.62);
  });
  box(.61,.218,.219,metal,0,-.208,.011,scene[2]);
  box(.582,.187,.028,trim,0,-.209,.128,scene[2]);
  const led=flat(0x87ffbb);
  kit.tube(.032,.015,led,-.218,-.222,.15,scene[2],false,16).rotation.x=pi/2;
  plaque(k,scene[2],.258,.086,-.031,-.22,.149,(c,W,H,line)=>{
    c.fillStyle='#142932';c.fillRect(0,0,W,H);line('ON',.53,.78,'#95fbd7');
  });
  for(let i=0;i<5;i++)box(.014,.088,.009,metal,.14+i*.027,-.216,.147,scene[2]);
  for(const x of [-.43,0,.43])box(.39,.13,.224,trim,x,-.25,0,scene[3]);
  for(const x of [-.356,.356]){
    for(let i=0;i<5;i++)box(.021,.057,.008,flat(0xfbc372),x,-.254+.112*i,-.128,g);
  }
  return index=>scene.forEach((o,i)=>o.visible=i===index);
}

// Nine tapered, independently bending lobes in a single draw. The two
// silhouettes are composed in display coordinates, independent of room time.
function displayFire(k,parent){
  const geo=new T.BufferGeometry(),p=[],profiles=[],indices=[];
  for(let i=0;i<9;i++){
    const start=p.length/3;
    for(let j=0;j<=9;j++){
      for(let n=0;n<8;n++){
        const a=pi*n/4,t=j/9;
        p.push((i-4)*.13,t,0);
        profiles.push(i,t,Math.cos(a),Math.sin(a));
        const b=start+8*j+n,d=start+8*j+(n+1)%8;
        if(j<9)indices.push(b,b+8,d,d,b+8,d+8);
      }
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('profile',new T.Float32BufferAttribute(profiles,4));
  geo.setIndex(indices);
  const uniforms={age:{value:0},strength:{value:1},wide:{value:0},remaining:{value:new Float32Array(9).fill(1)}};
  const mat=new T.ShaderMaterial({uniforms,toneMapped:false,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float age,strength,wide;
      uniform float remaining[9];
      attribute vec4 profile;
      varying vec2 shade;
      void main(){
        float i=profile.x,t=profile.y;
        float a=i*3.67+age*3.1;
        float h=(.321+.10*cos(i*1.9)+.054*sin(a+t*3.))*remaining[int(i)];
        float r=(1.-pow(t,1.45))*(.079+wide*.037);
        vec3 v=vec3(position.x*(.47+.53*wide)+r*profile.z+.031*t*sin(a+t*6.),
          t*h*(1.074+wide*.088)*strength,r*profile.w*.52-.023*cos(i*3.3));
        shade=vec2(t,abs(profile.z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying vec2 shade;
      uniform float strength;
      void main(){
        float u=clamp(shade.x+.122*shade.y,0.,1.);
        vec3 c=mix(vec3(1.,.83,.25),vec3(1.,.32,.016),smoothstep(.15,.66,u));
        c=mix(c,vec3(.99,.056,.004),smoothstep(.66,1.,u));
        gl_FragColor=vec4(c,strength*(1.-.68*smoothstep(.72,1.,u)));
        #include <colorspace_fragment>
      }`});
  const fire=k.kit.put(geo,mat,0,-.208,.057,parent,false);
  fire.name='Response • display light';
  const map=k.tex(128,128,(ctx,w,h)=>{
    const grad=ctx.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'rgba(255,225,127,1)');grad.addColorStop(.42,'rgba(255,145,58,.68)');
    grad.addColorStop(1,'rgba(255,80,15,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  });
  const glow=k.plane(1.04,.66,k.flat(0xff791a,{map,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false}),0,-.04,-.077,parent);
  return (age,level,wide,s,reduced)=>{
    const row=uniforms.remaining.value;
    for(let i=0;i<9;i++){
      const empty=s.covered[Math.round(i*.75)];
      row[i]=empty?(reduced?0:Math.max(0,row[i]-.24)):1;
    }
    uniforms.age.value=age;uniforms.strength.value=level;uniforms.wide.value=wide?1:0;
    fire.visible=glow.visible=level>0;
    glow.scale.x=wide?1.28:1;
    glow.material.opacity=level*(1-s.count/s.lanes.length)*(.71+.08*Math.sin(age*3.2));
  };
}

// A compact practice board, the same seven contact marks in each case,
// and a held replica. All coordinates are relative to the front of the bay.
function controls(k,g,s){
  const {box,kit,group,metal,flat,trim}=k;
  const board=group('Unlit practice board',0,0,0,g);
  const ink=flat(0x142435),mint=flat(0x84f1ce),ivory=flat(0xfff3d8),gold=flat(0xffc742);
  const grip=flat(0x282539),edge=flat(0x677680);
  box(1.28,.68,.036,flat(0x174656),0,-.04,-.008,board);
  plaque(k,board,1.253,.168,0,.37,.143,(ctx,w,h,line)=>{
    ctx.fillStyle='#193a4b';ctx.fillRect(0,0,w,h);
    line('SWEEP BOARD',.34,.47);line('PRACTICE   /   NO FIRE',.77,.27,'#96e8d2','monospace');
  });
  for(let i=-5;i<=5;i++)box(.005,.46,.01,flat(0x295864),i*.104,-.055,.019,board);
  for(const y of [-.2,.098])box(1.15,.006,.008,edge,0,y,.023,board);
  for(const sign of [-1,1])for(const j of [-1,1])
    box(.102,.018,.012,ivory,sign*.48,-.055+j*.028,.062,board).rotation.z=-sign*j*.67;
  const rig=group('Extinguisher • handheld',0,0,0,g);
  const strip=group('Coverage',0,0,.224,rig);
  const ring=(p,name,r,d,m,x,y,z)=>{
    const o=kit.put(new T.TorusGeometry(r,d,7,28),m,x,y,z,p,false);
    o.name=name;return o;
  };
  const lamp=s.lanes.map(x=>box(.154,.032,.018,edge,x*1.74,-.423,.178,rig));
  const targets=s.lanes.map((x,i)=>{
    const pad=group('Band • '+i,x,0,0,strip);
    ring(pad,'Mark',.035,.009,ink,0,0,0);
    const circle=ring(pad,'Target',.034,.0046,ivory,0,0,.009);
    const dot=box(.014,.014,.012,gold,0,0,.008,pad);
    const check=group('Contact',0,0,.017,pad);
    box(.021,.012,.005,mint,-.011,-.006,0,check).rotation.z=-.78;
    box(.038,.012,.005,mint,.007,.001,0,check).rotation.z=.87;
    return {circle,dot,check};
  });
  const sight=group('Spray sight',0,0,.26,rig);
  ring(sight,'Outer sight',.075,.011,ink,0,0,0);
  const aimRing=ring(sight,'Sight',.075,.006,ivory,0,0,.009);
  for(let i=0;i<4;i++){
    const a=i*pi/2;
    box(.04,.011,.012,ivory,.078*Math.cos(a),.078*Math.sin(a),.01,sight).rotation.z=a;
  }
  const unit=group('Training cylinder',-.39,-.65,.424,rig);
  const drum=k.std(0x7793aa,.36,.35),paint=flat(0x52cde8);
  const tube=(rt,rb,h,y,mat)=>kit.tube(rt,h,mat,0,y,0,unit,false,26,rb);
  tube(.126,.126,.34,-.174,drum);
  tube(.12,.126,.029,.003,drum);
  tube(.065,.12,.049,.039,drum);
  tube(.041,.041,.069,.084,metal);
  tube(.128,.128,.038,-.052,paint);
  box(.23,.026,.07,grip,-.05,.126,0,unit);
  const lever=box(.192,.028,.058,metal,-.062,.17,.002,unit);
  box(.148,.013,.062,edge,-.085,.124,.001,unit);
  const dial=kit.tube(.049,.026,grip,-.026,.083,.062,unit,false,22);
  dial.rotation.x=pi/2;
  kit.tube(.039,.009,ivory,-.026,.083,.079,unit,false,20).rotation.x=pi/2;
  box(.007,.035,.005,ink,-.024,.091,.087,unit).rotation.z=-.46;
  const pin=group('Pull ring',.184,.146,.098,unit);
  box(.164,.014,.015,gold,-.147,0,0,pin);
  ring(pin,'Gold pin',.066,.015,gold,0,0,0);
  box(.121,.072,.01,ink,.091,-.079,0,pin).rotation.z=.15;
  plaque(k,pin,.128,.07,.09,-.076,.01,(ctx,w,h,line)=>{
    ctx.fillStyle='#ffd659';ctx.fillRect(0,0,w,h);line('PULL',.53,.54,'#31283b');
  }).rotation.z=.15;
  k.target('pin',[.014,-.018,.016],[.32,.222,.055],4,pin);
  const nozzle=group('Tracked nozzle',0,0,0,rig);
  const collar=(r,b,h,y,m)=>kit.tube(r,h,m,0,y,0,nozzle,false,18,b);
  collar(.052,.058,.187,-.11,grip);
  collar(.055,.055,.029,-.15,paint);collar(.058,.053,.035,-.034,metal);
  const spout=collar(.037,.047,.116,.035,edge);
  const horn=collar(.095,.042,.122,.035,grip);
  collar(.041,.042,.017,-.214,metal);
  // Segments are allocated once. Their endpoints follow the nozzle barrel.
  const hose=Array.from({length:12},()=>kit.tube(.019,1,grip,0,0,0,rig,false,9));
  const V=T.Vector3,up=new V(0,1,0),dir=new V(),end=new V(),point=new V(),prior=new V();
  const tip=new V(),focus=new V(),curve=new T.CubicBezierCurve3(
    new V(-.352,-.555,.414),new V(-.21,-.839,.536),new V(.56,-.773,.49),end);
  return (s,visible)=>{
    rig.visible=visible;board.visible=s.practice&&visible;
    if(!visible)return;
    const j=s.devices.indexOf(s.selected);
    paint.color.setHex([0x57d5ee,0xc7c2d0,0xffc54b][j]);
    drum.color.setHex([0x95b2c2,0x9c302d,0xc94734][j]);
    pin.visible=s.phase==='pin';
    lever.rotation.z=s.spraying?-.018:-.22;
    lever.position.y=s.spraying?.143:.174;
    strip.position.y=s.band;
    targets.forEach(({circle,dot,check},i)=>{
      const hit=s.covered[i];check.visible=hit;dot.visible=!hit;
      lamp[i].material=hit?mint:edge;
      circle.material=hit?mint:ivory;
    });
    sight.visible=s.phase==='aim';
    sight.position.set(s.x,s.y,.26);
    aimRing.material=s.spraying?gold:ivory;
    focus.set(s.x,s.y,.26);
    nozzle.position.set(.41+s.x*.257,-.456+s.y*.23,.47);
    dir.subVectors(focus,nozzle.position).normalize();
    nozzle.quaternion.setFromUnitVectors(up,dir);
    horn.visible=j===1;spout.visible=!horn.visible;
    end.copy(nozzle.position).addScaledVector(dir,-.22);
    curve.getPoint(0,prior);
    hose.forEach((seg,i)=>{
      curve.getPoint((i+1)/hose.length,point);
      dir.subVectors(point,prior);seg.scale.y=dir.length()+.005;
      seg.position.lerpVectors(prior,point,.5);
      seg.quaternion.setFromUnitVectors(up,dir.normalize());prior.copy(point);
    });
    tip.copy(up).applyQuaternion(nozzle.quaternion).multiplyScalar(.097).add(nozzle.position);
    return tip;
  };
}

// Short illustrative effects from the replica to the sight on the panel.
function burst(k,g){
  const options=[
    ['water',0x7cdcff,71,.008,.049],
    ['co2',0xf2f7ff,33,.135,.115],
    ['powder',0xffdf90,124,.013,.013]
  ];
  const haze=k.tex(64,64,(c,w,h)=>{
    const grad=c.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'#fff');grad.addColorStop(.46,'rgba(255,255,255,.69)');
    grad.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=grad;c.fillRect(0,0,w,h);
  });
  const sprays=options.map(([key,color,count,w,h])=>{
    const mat=k.flat(color,{toneMapped:false,transparent:true,depthWrite:false});
    if(key==='co2')mat.map=haze;
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(w,h),mat,count);
    mesh.name='Response • '+key;mesh.frustumCulled=false;mesh.renderOrder=4;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);g.add(mesh);return mesh;
  });
  const cursor=new T.Object3D(),aim=new T.Vector3();
  return (s,reduced,tip)=>{
    for(const [j,mesh] of sprays.entries()){
      mesh.visible=!!tip&&s.spraying&&options[j][0]===s.selected?.key;
      if(!mesh.visible)continue;
      const u=reduced?.56:s.time;
      mesh.material.opacity=j===1?.57:.94;
      aim.set(s.x,s.y,.26);
      const angle=Math.atan2(tip.x-aim.x,aim.y-tip.y);
      for(let i=0;i<mesh.count;i++){
        const seed=i*.618%1,t=(seed+u*(j===0?2.15:1.25))%1;
        const radius=(j===0?.055:j===1?.063:.079)*t;
        cursor.position.lerpVectors(tip,aim,t);
        cursor.position.x+=Math.sin(i*15.03)*radius;
        cursor.position.y+=Math.cos(i*5.47)*radius;
        cursor.rotation.z=j===0?angle:j===1?0:seed*8;
        cursor.scale.setScalar(j===1?.49+.94*t:.64+.45*seed);
        cursor.updateMatrix();mesh.setMatrixAt(i,cursor.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

export function responseStation(k,s){
  const {box,flat,trim,metal,group}=k;
  const trainer=group('Fire Response • simulator',0,1.805,2.4);
  const bay=group('Scenario bay',0,0,0,trainer),cabinet=group('Replica rack',0,0,0,trainer);
  const shell=k.std(0x515967,.26,.48),lining=flat(0x202330);
  for(const module of [bay,cabinet]){
    box(1.393,1.018,.088,shell,0,0,-.208,module);
    box(1.306,.95,.026,lining,0,0,-.145,module);
    for(const side of [-1,1]){
      box(.048,1.032,.438,metal,side*.692,0,-.02,module);
      box(1.411,.046,.438,shell,0,side*.496,-.02,module);
      box(1.329,.014,.024,metal,0,side*.485,.20,module);
    }
    box(1.335,.052,.468,trim,0,-.341,-.04,module);
    box(1.313,.016,.027,flat(0xd0eee7),0,.458,.122,module);
  }
  const leg=group('Training plinth',0,0,0,trainer);
  box(1.328,1.20,.41,shell,0,-.60,0,leg);
  box(1.358,.058,.46,metal,0,-.056,0,leg);
  const marker=flat(0xfbb657);
  box(1.297,.084,.027,trim,0,-.423,.127,bay);
  const rail=box(1.238,.022,.031,marker,0,-.423,.143,bay);
  const selectCase=specimens(k,bay,s),selectTool=rack(k,s,cabinet);
  const fire=displayFire(k,bay),spray=burst(k,bay),hold=controls(k,bay,s);
  const glass=flat(0xb2d4e3,{transparent:true,opacity:.072,depthWrite:false});
  k.plane(1.304,.614,glass,0,-.025,.205,bay);
  const success=k.board(.93,.152,['DISPLAY CLEAR'],0,.136,.231,0,'#1d5c4e',bay);
  const point=new T.Vector3(),origin=new T.Vector3();
  const focused=()=>['pin','aim','resolved'].includes(s.phase);
  return {
    point(x,y,cam){
      // Match the sight plane exactly, including after resizing or rotating.
      bay.worldToLocal(origin.copy(cam.position));
      bay.worldToLocal(point.set(x,y,.5).unproject(cam));
      return point.lerpVectors(origin,point,(.26-origin.z)/(point.z-origin.z));
    },
    pose(aspect){
      const stack=aspect<1.22;
      bay.position.set(stack?0:-.737,stack?.63:.016,0);
      cabinet.position.set(stack?0:.737,stack?-.43:.016,0);
      leg.position.y=cabinet.position.y-.508;leg.scale.x=stack?1:2.082;
      cabinet.visible=!focused();
      if(focused()){
        bay.position.set(0,.17,0);
        leg.position.y=-.334;leg.scale.x=1;
      }
      const half=focused()?Math.max(.91,.803/aspect):Math.max(stack?1.54:.981,(stack?.81:1.555)/aspect);
      return {eye:new T.Vector3(0,1.805,4.65),target:new T.Vector3(0,1.805,2.40),
        fov:T.MathUtils.radToDeg(2*Math.atan(half/2.045))};
    },
    available(s,t){
      if(t.key==='pin')return s.phase==='pin'?'Pull pin':null;
      if(t.key==='evacuate')return s.phase==='withdraw'?'Exit & report':null;
      if(s.phase==='inspectPlate')return s.devices.find(d=>d.key===t.key)?.name;
    },
    update(s,cam,find,reduced){
      const level=s.review||s.practice||s.phase==='resolved'?0:1;
      rail.visible=!focused();
      marker.color.setHex(level===0?0x83e2bc:s.display.type?0xe6b460:0xff6746);
      selectCase(s.round);selectTool(s,reduced);
      success.visible=s.phase==='resolved';
      fire(reduced?1:s.time,level,!s.display.type,s,reduced);
      spray(s,reduced,hold(s,focused()));
    },
    moving(s){return !s.review&&s.phase!=='resolved'&&(!s.practice||s.spraying);}
  };
}
