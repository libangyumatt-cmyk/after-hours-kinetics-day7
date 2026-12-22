import * as T from './vendor/three.module.min.js';

// Fixed scene cues for the fictional Room 03 exercise.
export function alarmFrame(seconds,reduced){
  const t=reduced?6:seconds;
  // A fixed reveal along the side of the training entrance.
  const cueTime=t;
  return {t,cueTime,light:reduced?.9:.57+.43*(.5+.5*Math.cos(t*2.48)),
    spread:reduced?1:T.MathUtils.smoothstep(cueTime,.98,5)};
}

function tongues(){
  // Fixed depth layers along the demonstration surface, toward the jamb.
  const forms=[
    [2.19,6.76,.22,2.35,1.12],[2.36,6.84,.19,2.46,1.34],
    [2.10,6.50,.22,1.91,1.52],[2.38,6.38,.25,2.48,1.72],
    [2.31,6.09,.20,2.01,1.93],[2.58,6.57,.23,2.26,2.11],
    [2.53,6.08,.17,2.11,2.25],[2.73,6.23,.24,2.36,2.39],
    [2.86,5.92,.19,2.27,2.65],[2.98,6.19,.24,1.97,2.9],
    [3.08,5.81,.23,2.46,3.04],[3.17,5.58,.17,2.08,3.31],
    [3.28,5.79,.19,2.06,3.61],[3.42,5.52,.18,2.23,3.83],
    // Low tongues follow the door-side wall past the jamb. The route center stays clear.
    [3.76,5.33,.23,2.19,3.83,.54],[4.13,5.08,.25,2.34,4.01,.17],
    [4.52,4.96,.24,2.30,4.20,.04],[4.82,4.95,.24,2.38,4.39,.035],
    [5.06,4.96,.23,2.54,4.55,.035],[5.32,5.02,.29,2.51,4.68,.035],
    [5.58,5.16,.25,2.34,4.83,.035],[5.87,5.20,.19,2.21,4.99,.035],
    [6.14,5.24,.15,2.04,5.15,.035]
  ];
  const pos=[],shape=[],index=[];
  const sides=9,rows=13;
  for(const [i,[x,z,r,h,delay,base=1.11]] of forms.entries()){
    const start=pos.length/3;
    for(let row=0;row<=rows;row++)for(let j=0;j<sides;j++){
      const u=row/rows,angle=2*Math.PI*j/sides;
      const width=r*(1-u**1.52)*(.86+.14*Math.sin(i+u*8));
      pos.push(x,base,z);
      shape.push(width*Math.cos(angle),u,width*.73*Math.sin(angle),h,delay,i);
      if(row!==rows){
        const a=start+row*sides+j,b=start+row*sides+(j+1)%sides;
        index.push(a,a+sides,b,b,a+sides,b+sides);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  const profile=new T.InterleavedBuffer(new Float32Array(shape),6);
  geometry.setAttribute('outline',new T.InterleavedBufferAttribute(profile,4,0));
  geometry.setAttribute('cue',new T.InterleavedBufferAttribute(profile,2,4));
  geometry.setIndex(index);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(4.12,1.48,5.76),3.4);
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0},cueTime:{value:0}},toneMapped:false,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float age;
      uniform float cueTime;
      attribute vec4 outline;
      attribute vec2 cue;
      varying vec3 tint;
      void main(){
        float u=outline.y;
        float t=age*2.9+cue.y*2.43;
        float size=smoothstep(cue.x,cue.x+1.15,cueTime);
        float twist=sin(t+u*7.)+.44*sin(u*15.-t*.71);
        vec3 v=position;
        v.x+=size*(outline.x+twist*.071*u);
        v.y+=size*(outline.w-1.11)*u*(.948+.052*sin(t*.88+u*3.));
        v.z+=size*(outline.z+.044*cos(t+u*4.)*u);
        tint=vec3(u,abs(outline.x)*2.3+.04*twist,size);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        float heat=clamp(1.15-tint.x-.39*tint.y,0.,1.);
        vec3 ember=mix(vec3(.99,.038,.002),vec3(1.,.38,.018),smoothstep(.10,.61,heat));
        ember=mix(ember,vec3(1.,.88,.32),smoothstep(.56,.84,heat));
        gl_FragColor=vec4(ember,tint.z*(.94-.59*smoothstep(.72,1.,tint.x)));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);mesh.name='Room 03 • flame relief';
  return mesh;
}

function glowTexture(k){
  return k.tex(96,96,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    for(const [p,a] of [[0,.95],[.25,.64],[.68,.19],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
}
function halo(k,texture,parent,x,y,z,w,h,color,yaw=0){
  const mat=k.flat(color,{map:texture,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false,side:T.DoubleSide});
  const glow=k.plane(w,h,mat,x,y,z,parent);glow.rotation.y=yaw;
  return mat;
}

// A full-depth view from the gallery onto the very same training bench
// seen from the pickup aisle. The glazed bay has no interaction or doorway.
function observationBay(k){
  const room=k.group('Room 03 • observation bay');
  const {box,metal,trim,flat}=k,wall=k.std(0x898592,.1,.82);
  box(.15,4.75,2.395,wall,5.09,2.30,7.3475,room);
  box(.15,.966,1.26,wall,5.09,.408,5.52,room);
  box(.15,2.14,1.26,wall,5.09,3.605,5.52,room);
  for(const z of [4.95,6.09])box(.22,1.76,.079,trim,5.09,1.713,z,room);
  for(const y of [.89,2.54]){
    box(.245,.091,1.26,trim,5.09,y,5.52,room);
    box(.25,.02,1.15,metal,5.09,y+.044,5.52,room);
  }
  const glass=flat(0x9ac2d0,{opacity:.12,transparent:true,depthWrite:false,side:T.DoubleSide});
  k.plane(1.10,1.58,glass,5.08,1.712,5.52,room).rotation.y=Math.PI/2;
  k.board(1.04,.18,['03   /   TEACHING LAB'],5.20,2.71,5.52,Math.PI/2,'#333344',room);
  // A narrow rehearsal surface running towards (but clear of) the door.
  box(1.89,1.04,1.51,trim,2.72,.52,6.205,room);
  box(1.99,.094,1.65,metal,2.72,1.067,6.205,room);
  const enamel=k.std(0x898190,.27,.58);
  for(let j=0;j<3;j++){
    const x=2.10+.622*j;
    box(.612,.81,.034,enamel,x,.565,5.436,room);
    box(.21,.03,.058,metal,x,.86,5.41,room);
  }
  box(.026,.84,1.48,enamel,3.67,.556,6.205,room);
}

// One sheet of soft hand-placed smoke cards. Their centers, sizes and reveal
// times are art cues. No sampling of the room or full-screen compositing.
function smoke(k){
  const map=k.tex(96,96,(c,w,h)=>{
    for(let j=0;j<27;j++){
      const a=j*2.4,r=j===0?0:10+(j*7)%18;
      const x=w*.5+r*Math.cos(a),y=h*.5+r*Math.sin(a),size=j===0?44:14+j%7;
      const g=c.createRadialGradient(x,y,0,x,y,size);
      g.addColorStop(0,'rgba(255,255,255,.62)');g.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
  });
  const p=[],q=[],cues=[],idx=[];
  function puff(x,y,z,width,delay,alpha){
    const i=p.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      p.push(x,y,z);q.push(u,v);cues.push(width,delay,alpha,i*.738);
    }
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  // From the interior end of the bench to the head of the observation bay.
  for(const [i,[x,z,start]] of [[2.19,6.78,0],[2.37,6.40,.18],[2.88,6.19,.94],[3.35,5.97,1.57],[4.44,5.47,2.07]].entries()){
    for(let j=0;j<5;j++){
      puff(x+.103*Math.sin(i+j*2),1.71+.29*j,z+.114*Math.cos(j*2),.96+j*.094,start+.08*j,.79-.047*j);
    }
  }
  // Only the upper edge reaches into the gallery. The lane stays clear.
  for(let j=0;j<11;j++){
    const f=j/10;
    puff(5.24+f*.52,2.31+.55*Math.sqrt(f),5.75-1.59*f,.71+.28*f,2.35+1.59*f,.59-.14*f);
  }
  for(let j=0;j<4;j++)puff(4.81,2.72,5.28-.28*j,.65,2.44+.32*j,.43);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('corner',new T.Float32BufferAttribute(q,2));
  geo.setAttribute('cue',new T.Float32BufferAttribute(cues,4));
  geo.setIndex(idx);
  geo.boundingSphere=new T.Sphere(new T.Vector3(4,2.2,5.4),3.1);
  const mat=new T.ShaderMaterial({
    uniforms:{age:{value:0},cueTime:{value:0},cloud:{value:map}},toneMapped:false,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float age;
      uniform float cueTime;
      attribute vec2 corner;
      attribute vec4 cue;
      varying vec2 coord;
      varying vec4 tint;
      void main(){
        float f=smoothstep(cue.y,cue.y+.68,cueTime);
        float lift=position.x<4.8?smoothstep(cue.y+.73,cue.y+2.15,cueTime):0.;
        float phase=cue.w+age*1.27;
        float a=cue.w+.24*sin(phase);
        mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
        vec4 v=modelViewMatrix*vec4(position,1.);
        v.xy+=vec2(.082*sin(phase),.065*cos(phase*1.21)+.78*lift);
        v.xy+=rot*corner*cue.x*f*(.48+.071*cos(phase));
        gl_Position=projectionMatrix*v;
        coord=corner*.5+.5;
        float shade=.119+.102*sin(cue.w)+.058*(position.y-1.5);
        tint=vec4(vec3(shade,shade+.003,shade+.017),cue.z*f*(1.-.51*lift));
      }`,
    fragmentShader:`
      uniform sampler2D cloud;
      varying vec2 coord;
      varying vec4 tint;
      void main(){
        gl_FragColor=vec4(tint.rgb,tint.a*texture2D(cloud,coord).a);
        #include <colorspace_fragment>
      }`
  });
  mat.map=map; // disposed with the other run-local textures
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Room 03 • smoke';mesh.renderOrder=1;
  return mesh;
}

export function labWarning(k,gate,sign,poles){
  observationBay(k);
  const texture=glowTexture(k),zone=k.group('Alarm • teaching lab');
  const fire=tongues(),cloud=smoke(k);zone.add(fire,cloud);
  const inner=halo(k,texture,zone,2.32,1.61,5.53,2.22,2.16,0xff5920);
  const middle=halo(k,texture,zone,3.12,1.54,5.47,1.91,1.93,0xff671e);
  const glass=halo(k,texture,zone,5.224,1.70,5.53,1.72,2.34,0xff7216,Math.PI/2);
  const arch=halo(k,texture,zone,5.275,2.47,4.94,2.47,1.20,0xff5815,Math.PI/2);
  const trim=halo(k,texture,zone,4.807,2.31,5.39,1.28,1.56,0xff6424,Math.PI/2);
  const jamb=halo(k,texture,zone,4.85,2.13,4.84,.88,2.38,0xff6e18,Math.PI/2);
  const edge=halo(k,texture,zone,5.26,1.88,4.93,.67,2.56,0xff6b1c,Math.PI/2);
  const counter=halo(k,texture,zone,3.02,1.13,5.34,1.88,.66,0xff691a);
  const spill=halo(k,texture,zone,5.69,.012,5.12,1.85,.94,0xff651d);
  spill.opacity=0;
  // The spill uses the same layered material as the inside glow.
  zone.children.at(-1).rotation.x=-Math.PI/2;
  const amber=k.flat(0xffb042,{toneMapped:false});
  const lights=[];
  for(const z of [3.68,4.93]){
    k.box(.087,.18,.067,amber,5.247,2.38,z,gate);
    lights.push(halo(k,texture,gate,5.30,2.38,z,.52,.54,0xff7524,Math.PI/2));
  }
  // A slim luminous rim changes intensity without reducing text contrast.
  k.box(1.78,.017,.021,amber,7.4,1.733,5.921,gate);
  lights.push(halo(k,texture,gate,7.4,1.734,5.86,2.22,.19,0xff8228));
  for(const x of [6.39,8.41]){
    k.kit.tube(.093,.05,k.trim,x,1.69,5.87,gate,false,16);
    k.kit.tube(.074,.166,amber,x,1.795,5.87,gate,false,16);
    k.kit.tube(.08,.022,k.metal,x,1.88,5.87,gate,false,16);
    lights.push(halo(k,texture,gate,x,1.80,5.78,.68,.68,0xff7425));
  }
  // Small repeating fixtures along the gallery and return flight. Their
  // light is local to the signs, with no dynamic lights or viewport tint.
  for(const x of [10.3,14.3,18.18]){
    k.box(.052,.064,.40,amber,x,2.58,4.32,gate);
    lights.push(halo(k,texture,gate,x-.036,2.58,4.32,.89,.30,0xff8832,-Math.PI/2));
  }
  k.box(.28,.044,.033,amber,17.8,.055,-3.43,gate);
  k.box(.32,.043,.032,amber,19.26,-1.68,2.48,gate);
  return (active,frame,fireFrame)=>{
    zone.visible=active;
    if(!active)return;
    const {light}=frame,{t,cueTime,spread}=fireFrame;
    fire.material.uniforms.age.value=cloud.material.uniforms.age.value=t;
    fire.material.uniforms.cueTime.value=cloud.material.uniforms.cueTime.value=cueTime;
    inner.opacity=.58*T.MathUtils.smoothstep(cueTime,.84,1.93);
    middle.opacity=.46*T.MathUtils.smoothstep(cueTime,1.73,3.34);
    glass.opacity=.10*inner.opacity+.44*spread;
    arch.opacity=.49*T.MathUtils.smoothstep(cueTime,2.68,4.75);
    trim.opacity=.62*spread;
    const glint=.82+.12*Math.sin(2.8*t)+.06*Math.cos(4.1*t);
    edge.opacity=.79*glint*spread;
    jamb.opacity=.73*glint*spread;
    counter.opacity=.46*glint*spread;
    spill.opacity=.57*glint*T.MathUtils.smoothstep(cueTime,4.55,5.9);
    const strength=(light-.57)/.43;
    for(const lamp of lights)lamp.opacity=.22+.71*strength;
    amber.color.setRGB(.52+.48*strength,.095+.53*strength,.012+.12*strength);
    poles.color.copy(amber.color);
    sign.material.color.setRGB(1,.76+.24*light,.67+.33*light);
  };
}

// This signal appears at the hatch even before the player turns around.
export function windowSignal(k,tray){
  const face=k.group('Pickup • alarm indicator',-.082,1.625,0,tray);
  const plate=k.board(.708,.135,['FIRE ALARM'],0,0,0,-Math.PI/2,'#992f25',face);
  const lamp=k.flat(0xff9540,{toneMapped:false}),texture=glowTexture(k);
  const icon=k.tex(128,160,(c)=>{
    c.fillStyle='#ffe098';c.beginPath();c.moveTo(65,156);
    c.bezierCurveTo(9,154,1,96,31,60);c.quadraticCurveTo(29,92,50,92);
    c.bezierCurveTo(32,50,81,37,66,4);c.quadraticCurveTo(102,24,93,68);
    c.quadraticCurveTo(110,63,106,46);c.bezierCurveTo(146,94,118,154,65,156);c.fill();
    c.fillStyle='#ff7b33';c.beginPath();c.moveTo(64,154);c.quadraticCurveTo(32,138,67,95);
    c.quadraticCurveTo(95,133,64,154);c.fill();
  });
  const flames=[],glows=[];
  for(const side of [-1,1]){
    k.box(.023,.024,.33,lamp,.004,side*.111,0,face);
    const symbol=k.plane(.087,.112,k.flat(0xffffff,{map:icon,transparent:true,depthWrite:false,toneMapped:false}),
      -.01,0,.294*side,face);
    symbol.rotation.y=-Math.PI/2;flames.push(symbol);
    glows.push(halo(k,texture,face,-.018,.111*side,0,.77,.15,0xff6024,-Math.PI/2));
  }
  return (active,frame)=>{
    face.visible=active;
    if(!active)return;
    const {light,spread}=frame;
    lamp.color.setRGB(1,.13+.42*light*light,.032);
    plate.material.color.setRGB(1,.74+.26*light,.61+.39*light);
    for(const glow of glows)glow.opacity=light*.86;
    for(const [i,f] of flames.entries()){
      const sway=Math.sin(frame.t*3.2+i*2);
      f.scale.set(.72+.28*spread,.65+.35*spread+.06*sway,1);
      f.rotation.x=sway*.07;
    }
  };
}
