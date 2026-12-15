import * as T from './vendor/three.module.min.js';

export const courtyardWindow={x:-2.25,z:-2.72,bottom:1.36,top:3.86,width:3.5};

// The window opens onto a separate exterior scene. Buildings, roofs, mullions,
// trees and street furniture have depth in world coordinates; only the sky is a gradient.
export function buildExterior(){
  const outside=new T.Group();outside.name='Irvine-inspired courtyard';
  // Put the courtyard one step below the lab floor, with the taller facades
  // visible between the lamp and the edge of the right pane.
  outside.position.set(1.2,1.52,2);
  let seed=7003;
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)>>>8)/16777216;
  const palette=['#252840','#30324b','#3e3b55','#494458','#3e405b','#292d44'];
  const masses=[], canopy=[];
  const add=(x,y,z,w,h,d,c,r=0)=>masses.push({x,y,z,w,h,d,c,r});
  add(0,-1.84,-19,97,.16,35,'#343346');
  add(0,-1.735,-7,57,.06,2.25,'#49455a');
  add(0,-1.712,-7.88,57,.042,.12,'#736375');
  add(0,-1.712,-6.05,57,.042,.105,'#71647a');
  add(-4,-1.694,-4.8,.97,.09,4.0,'#686071');
  add(-4,-1.64,-4.88,7.6,.11,.14,'#69647a');
  for(let i=0;i<15;i++){
    const x=-21+3.05*i,z=-7.4;add(x,-.34,z,.048,2.74,.05,'#363044');
    add(x,1.02,z-.13,.10,.065,.34,'#6c5967');
    add(x,1.01,z+.02,.111,.036,.268,i%3?'#ddba9a':'#d6c1bd');
    add(x,-1.67,-7.3,.88,.025,.76,i%3?'#6f5762':'#65627f');
  }
  // Scale the buildings about their foundations, including roofs and windows.
  const grade=-1.76,verticalScale=1.23;
  const buildingPart=(x,y,z,w,h,d,c)=>add(x,grade+(y-grade)*verticalScale,z,w,h*verticalScale,d,c);
  for(let l=0;l<3;l++)for(let i=0;i<19;i++){
    const x=-31+i*3.5+rnd()*1.28,z=-12.0-l*6.5-rnd()*2.2;
    const w=1.30+rnd()*2.3,d=.85+rnd()*2.4,h=1.1+rnd()*(l?6.1:3.18);
    const c=palette[(i+l*2)%palette.length];
    buildingPart(x,-1.759+h/2,z,w,h,d,c);
    buildingPart(x,-1.75+h+.06,z,w+.08,.13,d+.075,l?'#4f4a60':'#65576a');
    if(rnd()<.58)buildingPart(x+w*.14,-1.75+h+.24,z-.10,w*.40,.35,d*.53,'#37364d');
    const cols=Math.max(2,Math.floor(w/.45)),rows=Math.floor(h/.46);
    for(let a=0;a<cols;a++)for(let b=0;b<rows;b++){
      const lit=rnd();
      buildingPart(x-w/2+(a+.5)*w/cols,-1.51+b*.44,z+d*.5+.013,.185,.20,.035,lit>.84?'#e5bea1':lit>.76?'#908299':l?'#282b42':'#252a40');
    }
  }
  for(let i=0;i<17;i++){
    const x=-20+2.28*i+rnd()*.63,z=-9.7-rnd()*1.46,h=1.08+rnd()*.65;
    add(x,-1.77+h/2,z,.09,h,.09,'#422f3f',.1);
    for(let j=0;j<4;j++)canopy.push({x:x+(rnd()-.50)*.75,y:-1.29+h+(rnd()-.45)*.80,z:z+(rnd()-.5)*.62,w:.42+rnd()*.46,h:.59+rnd()*.46,d:.42+rnd()*.33,c:['#343342','#42404c','#373649','#45404f'][j],r:rnd()*3});
  }
  // The facades and the trees use unlit instance colours. Keep the original
  // palette intact so switching back doesn't progressively change the tones.
  const sunlit={
    '#343346':'#939591','#49455a':'#aea9a4','#736375':'#c4bba9','#71647a':'#c4bba9',
    '#686071':'#aea69e','#69647a':'#b1a998','#363044':'#606674','#6c5967':'#868186',
    '#ddba9a':'#d8d0c0','#d6c1bd':'#d8d0c0','#6f5762':'#a4a093','#65627f':'#999994',
    '#252840':'#a8a2a0','#30324b':'#aeafbb','#3e3b55':'#b8afa3','#494458':'#b6a7a3',
    '#3e405b':'#a3a7b1','#292d44':'#9797a3','#4f4a60':'#b9bdc1','#65576a':'#d8c9ba',
    '#37364d':'#878997','#e5bea1':'#a3bcca','#908299':'#879cac','#282b42':'#748092',
    '#252a40':'#65758a','#422f3f':'#675a56','#343342':'#62766a','#42404c':'#809277',
    '#373649':'#778876','#45404f':'#939d7c'
  };
  const palettes=[];
  function instances(geom,parts){
    const material=new T.MeshBasicMaterial({color:0xffffff,fog:false});
    const mesh=new T.InstancedMesh(geom,material,parts.length),cube=new T.Object3D();
    for(let i=0;i<parts.length;i++){
      const {x,y,z,w,h,d,c,r}=parts[i];
      cube.position.set(x,y,z);cube.scale.set(w,h,d);cube.rotation.set(0,r,0);cube.updateMatrix();
      mesh.setMatrixAt(i,cube.matrix);mesh.setColorAt(i,new T.Color(c));
    }
    let day;
    const night=mesh.instanceColor.array.slice();
    palettes.push(enabled=>{
      if(enabled&&!day){
        day=new Float32Array(night.length);
        const colour=new T.Color();
        parts.forEach(({c,z},i)=>{
          // A little aerial perspective keeps distant rooflines distinct.
          colour.set(sunlit[c]??c).lerp(haze,T.MathUtils.clamp((-z-12)*.023,0,.38)).toArray(day,i*3);
        });
      }
      mesh.instanceColor.array.set(enabled?day:night);
      mesh.instanceColor.needsUpdate=true;
    });
    mesh.computeBoundingSphere();outside.add(mesh);
  }
  instances(new T.BoxGeometry(1,1,1),masses);
  instances(new T.IcosahedronGeometry(1,1),canopy);
  const haze=new T.Color(0xcbd5e0);
  function skyMap(stops){
    const sky=document.createElement('canvas');sky.width=128;sky.height=256;
    const ctx=sky.getContext('2d'),color=ctx.createLinearGradient(0,0,0,256);
    for(const [position,tint] of stops)color.addColorStop(position,tint);
    ctx.fillStyle=color;ctx.fillRect(0,0,128,256);
    const map=new T.CanvasTexture(sky);map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  const nightSky=skyMap([[0,'#1b203a'],[.46,'#3c3c57'],[.72,'#73647b'],[1,'#373247']]);
  const gradient=new T.Mesh(new T.PlaneGeometry(115,37),new T.MeshBasicMaterial({map:nightSky,fog:false,toneMapped:false}));
  gradient.position.set(0,8.8,-41);outside.add(gradient);
  let isDay=false,daySky;
  outside.setDaylight=enabled=>{
    if(enabled===isDay)return;
    isDay=enabled;
    if(enabled)daySky??=skyMap([[0,'#79a1ca'],[.37,'#a6c5e0'],[.64,'#ebe3d8'],[1,'#b8c4d3']]);
    gradient.material.map=enabled?daySky:nightSky;
    for(const apply of palettes)apply(enabled);
  };
  return outside;
}
