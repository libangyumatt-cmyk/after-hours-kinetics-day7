import * as T from './vendor/three.module.min.js';

export const courtyardWindow={x:-2.25,z:-2.72,bottom:1.36,top:3.86,width:3.5};
// The structural paving rests at -4.215. Planting between slabs is a shallow
// step lower, including below the existing landing at the campus entrance.
export const exteriorGrade=-4.235;
const {PI}=Math;
const palette=['#303746','#3a4354','#5b5054','#4c4957','#424a59','#343c4e'];
const treeColors=['#365658','#496557','#385957','#597164'];
const ash='#85695e', quartz='#786f73', planting='#3a4848', water='#252f47';
const sunlit={
  '#303746':'#b7b2aa','#3a4354':'#babcc0','#5b5054':'#baaaa1','#4c4957':'#c0b8af',
  '#424a59':'#b0b5bb','#343c4e':'#b5b5bb',
  '#365658':'#66816c','#496557':'#809475','#385957':'#6e8973','#597164':'#8e9f7f',
  '#28343c':'#5c7468','#34434a':'#778e75','#304047':'#647e70','#414c4b':'#84977b',
  '#85695e':'#c2a182','#786f73':'#c6bab0','#3a4848':'#748870','#252f47':'#849fa7',
  '#516068':'#9daeb0','#c29376':'#d3b296','#68554e':'#a78d70',
  '#49455a':'#aea9a4','#736375':'#c4bba9','#71647a':'#c4bba9',
  '#686071':'#aea69e','#69647a':'#b1a998','#363044':'#606674','#6c5967':'#868186',
  '#ddba9a':'#d8d0c0','#d6c1bd':'#d8c0b6','#6f5762':'#a4a093','#65627f':'#999994',
  '#252840':'#a8a2a0','#30324b':'#aeafbb','#3e3b55':'#b8afa3','#494458':'#b6a7a3',
  '#3e405b':'#a3a7b1','#292d44':'#9797a3','#4f4a60':'#b9bdc1','#65576a':'#d8c9ba',
  '#37364d':'#878997','#e5bea1':'#d9c0a9','#908299':'#879cac','#282b42':'#748092',
  '#252a40':'#65758a','#422f3f':'#675a56','#343342':'#62766a','#42404c':'#809277',
  '#373649':'#778876','#45404f':'#939d7c','#555164':'#9c9da4','#625967':'#b2a5a3',
  '#494758':'#818b82','#493f54':'#a19da2','#746479':'#b1a999','#5a5065':'#9d99a6',
  '#3f414f':'#869083','#4d4d55':'#8e9a8f','#58525c':'#a3a593','#575765':'#99a9ac',
  '#4c4c5d':'#92a1a4','#403b4c':'#8b8c95','#5a5361':'#a1a7ab','#575468':'#a4a7b1',
  '#615467':'#b5a9ae','#d2bcaa':'#dcd4bf','#b8a7a2':'#d0bfb0'
};
export const campusTreePalette={original:treeColors,daylight:treeColors.map(c=>sunlit[c]),trunk:['#422f3f',sunlit['#422f3f']]};
const rn=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216;

export function exteriorLayout(){
  const grade=exteriorGrade, legacy=rn(7003), extra=rn(9283);
  const masses=[],canopy=[],pools=[];
  const add=(x,y,z,w,h,d,c,r=0,kind='detail')=>masses.push({x,y,z,w,h,d,c,r,kind});
  // Nothing in this exterior layout forms a giant rectangular plinth.
  // Paths sit just proud of the continuous terrain rather than on a block.
  const strip=(x,z,w,d,p='#49455a')=>add(x,grade+.014,z,w,.020,d,p,0,'paving');
  const road=(x0,x1,z)=>{
    strip((x0+x1)/2,z,x1-x0,2.25);
    for(const zz of [z-1.10,z+1.10])strip((x0+x1)/2,zz,x1-x0,.074,'#736375');
    for(let x=x0+1.6;x<x1-1.52;x+=2.1)strip(x,z,.59,.025,'#686071');
  };
  road(-44,8.59,-5.0);
  road(8.55,22.04,-7.25);
  road(22.00,48,-5.0);
  for(const x of [8.54,22.03])strip(x,-6.1,2.24,2.32);
  for(const [x0,x1] of [[-36,6.87],[31.01,43.31]])strip((x0+x1)/2,13.86,x1-x0,1.36,'#625967');
  strip(37.7,2.02,1.45,13.25,'#555164');
  strip(37.7,21.90,1.45,16.08,'#555164');
  strip(12.6,24.05,51,.84,'#555164');
  strip(-8.0,18.7,1.42,10.7,'#625967');
  for(let x=-30;x<=36;x+=1.5){
    if(x>6.88&&x<31.01)continue;
    strip(x,13.86,.014,1.32,'#5a5065');
  }

  const lamp=(x,z,h=2.83,alternate=false)=>{
    add(x,grade+h/2,z,.052,h,.056,'#363044',0,'lamps');
    add(x,grade+.08,z,.16,.16,.17,'#6c5967',0,'lamps');
    add(x,grade+h,z-.13,.11,.072,.35,'#6c5967',0,'lamps');
    add(x,grade+h-.04,z-.15,.113,.026,.26,alternate?'#ddba9a':'#d6c1bd',0,'lamps');
    pools.push([x,z-.33,1.95,1.85,alternate ? .40 : .27]);
  };
  // Preserve the old street orientation and foreground accents along it.
  for(let i=0;i<16;i++){
    const x=-20+i*3.05,z=x>=8.59&&x<22.00?-7.58:-5.48;
    lamp(x,z,2.70,i%3!==0);
  }
  for(const [x,z] of [[-7,13.17],[-1,13.17],[34,13.19],[39,13.19],[37.0,20.1],[36.92,-.45],[39.72,-3.69],[18.0,23.57],[24.5,23.57],[31.0,23.57]])lamp(x,z,2.50,true);

  // Deliberate gaps in the foreground grove frame the entrance of the
  // long study gallery; plant in offsets, with real access paving and beds.
  function tree(x,z,scale=1,offset=0,tall=false){
    const branchY=grade+scale*(tall?3.53:2.64+extra()*.38);
    add(x,(branchY+grade)/2,z,.14*scale,branchY-grade,.14*scale,'#463c36',offset,'tree trunk');
    const tree=masses.at(-1);
    const clusters=tall?9:7;
    for(let j=0;j<clusters;j++){
      const theta=2.39996*j+offset,spread=j===0?.06:j<4?.78:.57;
      const y=j===0?1.01:j<4?.35:.71;
      canopy.push({tree,x:x+Math.cos(theta)*spread*scale,y:branchY+(y+extra()*.19)*scale,
        z:z+Math.sin(theta)*spread*scale,w:(.56+extra()*.35)*scale,h:(.42+extra()*.31)*scale*(tall?1.12:1),
        d:(.61+extra()*.38)*scale,c:treeColors[(j+Math.round(offset))%4],r:theta});
    }
  }
  for(const [x,z,k,a] of [[-21,-10.5,1.54,2],[-17,-9.4,.97,3],[-13,-11.3,1.42,1],
    [-9.8,-8.9,1.53,2],[-6.7,-10.0,1.06,1],[-5.94,-10.36,1.33,3],
    [2.71,-10.15,1.37,0],[3.9,-10.5,1.16,2],[7.2,-9.9,1.50,1],
    [12.3,-11.7,1.34,2],[17.3,-13.0,1.50,3],[23.0,-10.5,1.15,1]]){
    tree(x,z,k,a,k>1.3);
  }
  // The court is behind the service lane and away from player paths.
  // Grounded terraces with a shallow still rill and staggered warm seats.
  strip(-7.5,-14.0,42,2.48,'#625967');
  strip(-5.45,-16.78,16.6,2.98,'#736375');
  for(let x=-27.8;x<13.2;x+=1.56)strip(x,-14.0,.018,2.44,'#493f54');
  for(let x=-13.3;x<2.8;x+=1.39)strip(x,-16.77,.018,2.93,'#493f54');
  const bed=(x,z,w,d)=>{
    add(x,grade+.135,z,w,.28,d,quartz,0,'concrete pier');
    add(x,grade+.281,z,w-.17,.018,d-.17,planting,0,'groundcover');
    for(let i=0;i<Math.floor(w/.93);i++){
      const rx=rn(Math.floor((x+70)*251)+i*131)();
      const off=(rx-.48)*d*.53;
      canopy.push({x:x-w*.45+(i+.49)*w/Math.floor(w/.93),z:z+off,y:grade+.32+rx*.12,
        w:.18+rx*.20,h:.125+rx*.14,d:.17+rx*.19,c:treeColors[i%4],r:i*.93});
    }
  };
  for(const [x,z,w,d] of [[-17.4,-11.9,4.8,1.25],[-10.4,-11.9,3.2,1.02],[-5.45,-11.8,2.80,1.24],
    [1.1,-11.8,3.8,1.14],[8.0,-11.8,3.8,1.15],[12.3,-12.0,2.95,1.26],
    [-12.8,-15.9,2.21,.99],[3.2,-15.95,2.61,1.15]])bed(x,z,w,d);
  add(-5.57,grade+.112,-16.92,5.9,.220,1.25,quartz,0,'concrete pier');
  add(-5.57,grade+.224,-16.92,5.7,.012,1.03,water,0,'reflecting water');
  for(const [x,z] of [[-16.9,-12.72],[-9.7,-12.74],[-1.6,-12.74],[6.9,-12.68],[-10.4,-15.19],[.3,-15.23]]){
    add(x,grade+.335,z,1.66,.096,.43,ash,0,'seat');
    for(const dx of [-.59,.59])add(x+dx,grade+.165,z,.105,.33,.35,quartz,0,'seat footing');
    for(const dx of [-.77,.77]){
      add(x+dx,grade+.305,z-.26,.095,.61,.090,'#363044',0,'bollard');
      add(x+dx,grade+.575,z-.26,.088,.056,.092,'#ddba9a',0,'bollard light');
      pools.push([x+dx,z-.20,1.65,1.36,.36]);
    }
  }
  // Irregular groves sit off the student terrace; leave open space around
  // its existing planted areas and the west stair discharge.
  for(const [x,z,s,a] of [
    [-6.0,11.60,.90,0],[-11.1,14.80,1.11,2],[-2.42,17.8,1.24,3],[1.7,18.2,1.17,1],
    [6.0,21.10,1.05,0],[9.1,18.9,1.08,2],[14.9,19.0,1.12,3],[20.74,20.5,1.25,1],
    [24.90,17.70,.94,1],[28.8,20.60,1.29,1],[32.9,17.02,.95,2],[36.2,10.43,1.24,1],
    [40.50,2.50,1.13,3],[34.5,-1.69,.94,1],[29.0,-3.01,1.04,1],[49,9.01,1.29,2],
    [47,28,1.30,1],[39.7,27.7,1.06,2],[21.8,25.76,1.05,3],[13.56,27.24,.86,1]
  ])tree(x,z,s,a);

  // Full-size academic blocks instead of the former wall of tiny boxes.
  // Lower roofs frame the sky, while taller halls sit across a second court.
  // Keep each face, roof, and entry in the same metre-scale coordinate set.
  function hall(x,z,w,d,floors,k,face='south',far=false){
    const course=3.02,h=floors*course+.21;
    const c=palette[k%palette.length],coping=k%3?'#69647a':'#65576a';
    const ink='#282b42',trim=k%2?'#686071':'#575468';
    add(x,grade+h/2,z,w,h,d,c,0,'campus hall');
    add(x,grade+.165,z,w+.09,.33,d+.088,trim,0,'foundation rim');
    add(x,grade+h+.08,z,w+.32,.22,d+.28,coping,0,'roof coping');
    if(k%3!==2){
      add(x-w*.15,grade+h+.52,z+d*.10,w*.31,.70,d*.45,'#37364d',0,'roof service core');
      add(x-w*.15,grade+h+.91,z+d*.10,w*.33,.12,d*.47,coping,0,'roof coping');
    }
    const facades=far?[face,'east']:
      face==='west'?['west','north','south']:face==='south'?['south','east','west']:['north','east','west'];
    for(const side of facades){
      const end=side==='west'||side==='east',span=end?d:w;
      const normal=side==='west'||side==='north'?-1:1;
      const fl=end?x+normal*w*.5:z+normal*d*.5;
      const n=Math.max(3,Math.round(span/1.92)),bay=span/n;
      const at=(u,y,out,wide,tall,deep,color,kind)=>
        end?add(fl+normal*out,y,z+u,deep,tall,wide,color,0,kind):
            add(x+u,y,fl+normal*out,wide,tall,deep,color,0,kind);
      // Parapet shadow line and a drained sill at grade. On a few blocks,
      // pilasters break the long facade without adding fake window rows.
      at(0,grade+h-.12,.09,span+.045,.12,.15,ink,'roof edge shadow');
      if(!far){
        at(0,grade+.36,.069,span-.12,.052,.09,coping,'foundation rim');
        for(const u of k%2?[-span*.465,span*.465]:[-span*.465,-span*.22,span*.465]){
          at(u,grade+h*.49,.077,.14,h*.95,.14,coping,'concrete pier');
        }
      }
      const study=side==='south'&&k===2&&z>-27;
      for(let floor=0;floor<floors;floor++){
        const y=grade+floor*course;
        if(study){
          const cover=floor===0?1.21:.86;
          at(0,y+2.82,cover*.32,span+.21,.145,cover,quartz,'gallery canopy');
          at(0,y+2.73,cover*.77,span-.22,.041,.055,'#68554e','gallery soffit');
          if(floor===0)for(const dx of [-span*.393,0,span*.393]){
            at(dx,y+1.345,cover*.76,.112,2.69,.128,quartz,'concrete pier');
          }
        }
        if(k%3!==1||floor===0)at(0,y+.29,.043,span-.12,.095,.074,trim,'facade joint');
        for(let j=0;j<n;j++){
          // Keep the random distribution stable even on the entrance bay.
          const r=extra(),u=(j+.5)*bay-span/2;
          if(study){
            // Projecting concrete spandrels and paired vertical sunscreens.
            // The occupied envelope and roofline stay at the surveyed setback.
            if(j%2===0){
              at(u-bay*.46,y+1.48,.36,.15,2.94,.71,'#927e6e','concrete pier');
              at(u-bay*.46+.19,y+1.49,.37,.047,2.86,.65,'#463f3d','sun screen');
            }
            if(j===0){
              at(0,y+2.926,.35,span+.33,.23,.94,'#a89882','concrete pier');
              at(0,y+2.779,.61,span+.12,.056,.31,'#473832','soffit');
              at(0,y+2.72,.62,span-.09,.024,.045,'#ffc47d','warm reveals');
            }
            if((j+floor*2)%6===1){
              for(let k=0;k<8;k++){
                at(u-bay*.39+k*bay*.112,y+1.48,.398,.066,2.68,.29,'#895735','cedar screens');
              }
            }
            const edge=j===0||j===n-1, pane=bay*(edge?.92:.978),head=y+1.512;
            const lit=floor===0||j===2||j===5||j===7||r>.72;
            at(u,head,.063,pane,2.42,.053,'#282b42','window surround');
            at(u,head+.026,.105,pane-.052,2.34,.033,lit?'#e5bea1':'#516068','campus glazing');
            at(u-bay*.458,head,.138,.061,2.54,.082,'#363044','window mullion');
            at(u,head+.52,.138,pane,.043,.079,'#363044','window mullion');
            if(lit){
              at(u,head-.68,.19,pane*.86,.079,.12,'#634339','study desk');
              at(u-bay*.19,head-.48,.18,.52,.37,.07,'#3c3331','study monitor');
              at(u+bay*.25,head-.61,.18,.039,.36,.06,'#4a3330','reading lamp');
              at(u+bay*.25,head-.42,.19,.32,.043,.06,'#ffd994','reading lamp');
            }
            if(floor===0){
              at(u,head+.95,.21,pane*.73,.034,.056,'#ddba9a','entry light');
              at(u+bay*.25,head-.54,.13,pane*.27,.58,.026,'#c29376','glazing interior');
              pools.push([x+u,fl+1.05,bay*1.48,2.9,.34]);
            }
          }else if(side===face&&floor===0&&j===Math.floor(n/2)){
            at(u,y+1.30,.046,bay*.81,2.53,.090,ink,'entry recess');
            at(u,y+2.61,.36,bay*1.36,.118,.83,coping,'entry canopy');
            at(u,y+2.53,.43,bay*.76,.039,.12,'#e5bea1','entry light');
            at(u,y+1.24,.10,.035,2.42,.034,trim,'entry mullion');
          }else{
            const pane=bay*(k%3===1?.77:.68),head=y+1.68;
            const glass=(study&&j%3!==1)||r>.70?'#e5bea1':r>.51?'#908299':'#252a40';
            if(!far)at(u,head,.031,pane+.13,1.46,.060,trim,'window surround');
            at(u,head,.066,pane,1.29,.024,glass,'campus glazing');
            if(!far)at(u,head,.082,.042,1.29,.025,ink,'window mullion');
            if(!far)at(u,head-.716,.08,pane+.17,.06,.11,coping,'window sill');
          }
        }
      }
    }
  }
  // Setbacks are measured from the facade, not the building centre.
  // The closest new north facing block is still well beyond the trees.
  for(const [i,b] of [
    [-35,-26,12,9,3],[-22,-28,10,9.2,3],[-5.4,-24.15,18.2,9.4,3],
    [11.7,-27.3,10.7,9.6,3],[25.0,-25,12.1,8.1,3],[39.5,-27.5,11.2,8.4,3]
  ].entries())hall(...b,i);
  for(const [i,b] of [
    [-36,-44,14,8,4],[-20,-42,10.8,8,5],[-3.0,-40,13.8,8.6,4],
    [14.4,-46,12,8.5,5],[31.1,-45,15,9,4]
  ].entries())hall(...b,i+2,'south',true);
  for(const [i,b] of [
    [-22,45,12,7.2,3],[-6,46,14,8.4,3],[12.1,42,13.2,7.4,3],
    [28.5,45.5,13,8,4],[44.9,46,11,7.8,3]
  ].entries())hall(...b,i+4,'north');
  for(const [i,b] of [
    [50.5,-18.0,9.6,11.2,3],[53,.2,10.4,12.5,4],
    [50.8,17.6,9.8,10.5,3],[54.0,32,11,11.8,4]
  ].entries())hall(...b,i+1,'west');
  return {masses,canopy,pools};
}

function skyMap(stops,night=false){
  const canvas=document.createElement('canvas'),W=night?768:1536,H=night?256:512;
  canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,H);
  for(const [position,tint] of stops)gradient.addColorStop(position,tint);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
  // Bake horizontal cirrus into the sky once, using periodic noise so the
  // equirectangular join remains invisible at the end of the gallery.
  if(ctx.getImageData){
    const rng=rn(1123),noise=Float32Array.from({length:256*256},rng);
    const get=(x,y)=>noise[(x&255)+256*(y&255)];
    const mix=(a,b,u)=>a+(b-a)*u*u*(3-2*u);
    const sample=(u,v,s)=>{
      const x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y;
      return mix(mix(get(x%s,y),get((x+1)%s,y),a),mix(get(x%s,y+1),get((x+1)%s,y+1),a),b);
    };
    const sky=ctx.getImageData(0,0,W,H);
    for(let j=night?48:95;j<H/2;j++)for(let i=0;i<W;i++){
      const u=i/W,v=j/H,wave=v+.007*Math.sin(25.13274*u+v*7);
      const n=sample(u*16,wave*90,16)*.5+sample(u*32,wave*165,32)*.26+
        sample(u*128,wave*300,128)*.15+sample(u*256,wave*610,256)*.09;
      const strength=Math.max(0,n-.51)*Math.exp(-((v-.407)**2)/.0043);
      const p=4*(j*W+i);
      sky.data[p]+=strength*(night?26:136);
      sky.data[p+1]+=strength*(night?35:85);
      sky.data[p+2]+=strength*(night?49:53);
    }
    ctx.putImageData(sky,0,0);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

// World-space tiling has no plane-edge seam. Fade into the sky well before
// the camera far plane so a level gaze never reveals a sharp black horizon.
function makeTerrain(){
  const terrain=new T.Mesh(new T.PlaneGeometry(176,176),new T.ShaderMaterial({
    uniforms:{
      stone:{value:new T.Color('#524b5b')},green:{value:new T.Color('#424650')},
      haze:{value:new T.Color('#6c5d76')},
      exteriorGain:{value:1}
    },
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 land;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.0);
        land=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec2 land;
      uniform vec3 stone;
      uniform vec3 green;
      uniform vec3 haze;
      uniform float exteriorGain;
      float hash(vec2 i){return fract(sin(dot(i,vec2(13.41,71.95)))*18467.19);}
      void main(){
        vec2 cell=floor(land*0.28);
        vec2 f=fract(land*0.28);
        vec2 s=f*f*(3.0-2.0*f);
        float broad=mix(mix(hash(cell),hash(cell+vec2(1.0,0.0)),s.x),
                        mix(hash(cell+vec2(0.0,1.0)),hash(cell+vec2(1.0,1.0)),s.x),s.y);
        float finish=hash(floor(land*13.6))-.5;
        vec3 color=mix(stone,green,smoothstep(0.19,0.80,broad))*(1.0+0.11*finish);
        float distanceToEye=length(land-cameraPosition.xz);
        color=mix(color,haze,smoothstep(27.0,62.0,distanceToEye));
        gl_FragColor=vec4(color*exteriorGain,1.0-smoothstep(60.0,73.0,distanceToEye));
        #include <colorspace_fragment>
      }
    `
  }));
  terrain.name='Continuous campus grade';
  terrain.position.set(6,exteriorGrade,4);terrain.rotation.x=-PI/2;
  terrain.renderOrder=-10;
  return terrain;
}

// One draw call for the campus architecture. The instance profile chooses
// concrete, glazing, or trim without a second material pass or image asset.
export function finishCampusEnvelope(geometry,material,parts,foliage=false,exteriorGain={value:0},campusDay={value:0},campusNight={value:0}){
  const profile=parts.map(({kind,c})=>foliage?4:kind==='reflecting water'?5:kind==='campus glazing'?c==='#e5bea1'?3:2:
    ['campus hall','concrete pier','foundation rim','roof service core'].includes(kind)?1:0);
  geometry.setAttribute('campusFinish',new T.InstancedBufferAttribute(new Float32Array(profile),1));
  material.customProgramCacheKey=()=> 'campus-envelope-v5';
  material.onBeforeCompile=shader=>{
    shader.uniforms.exteriorGain=exteriorGain;
    shader.uniforms.campusDay=campusDay;
    shader.uniforms.campusNight=campusNight;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute float campusFinish;
        varying float vCampusFinish;
        varying vec3 vCampusPosition, vCampusLocal, vCampusNormal;
      `)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vCampusFinish=campusFinish;
        vCampusLocal=position;
        vCampusPosition=(modelMatrix*instanceMatrix*vec4(position,1.0)).xyz;
        vCampusNormal=normalize(mat3(modelMatrix*instanceMatrix)*(campusFinish>3.5&&campusFinish<4.5?position:normal));
      `);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        uniform float exteriorGain, campusDay, campusNight;
        varying float vCampusFinish;
        varying vec3 vCampusPosition, vCampusLocal, vCampusNormal;
        float campusNoise(vec3 p){
          p=fract(p*.1031);
          p+=dot(p,p.yxz+33.33);
          return fract((p.x+p.y)*p.z);
        }
      `)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 n=normalize(vCampusNormal);
        float skyFacing=dot(n,normalize(vec3(-.33,.74,.61)));
        float shade=.89+.18*skyFacing;
        if(vCampusFinish>.5&&vCampusFinish<1.5){
          // Coarse stone tint and fine speckles, softened in the distance.
          vec3 p=vCampusPosition;
          float coarse=sin(p.y*1.58+p.x*.49)*sin(p.z*.67-p.x*.83);
          float fine=campusNoise(floor(p*57.0))-.5;
          float detail=1.0-smoothstep(17.0,47.0,length(p-cameraPosition));
          float lower=smoothstep(-.50,-.12,vCampusLocal.y);
          float topShadow=1.0-.16*smoothstep(.423,.504,vCampusLocal.y)*(1.0-abs(n.y));
          diffuseColor.rgb*=shade*(.92+.08*lower+.040*coarse+.070*fine*detail)*topShadow;
        }else if(vCampusFinish>4.5){
          // Sky reflected by the rill at grazing angles; a quiet hint of
          // ripple rather than the extra render pass of a true mirror.
          float v=abs(dot(n,normalize(cameraPosition-vCampusPosition)));
          float ripple=sin(vCampusPosition.x*9.5+vCampusPosition.z*31.0)*sin(vCampusPosition.x*3.4-vCampusPosition.z*4.2);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.30,.43),pow(1.0-v,3.0)*(.27+.045*ripple));
        }else if(vCampusFinish>3.5){
          // Diffuse canopy lighting applied to smooth directional normals
          // rather than faceting each low-poly crown into flat rocks.
          float d=1.0-smoothstep(12.0,40.0,length(vCampusPosition-cameraPosition));
          float texture=(campusNoise(floor(vCampusPosition*30.0))-.5)*.12*d;
          float canopyLight=.87+.28*skyFacing+.07*vCampusLocal.y;
          diffuseColor.rgb*=canopyLight+texture;
        }else if(vCampusFinish>=1.5){
          float facing=abs(dot(n,normalize(cameraPosition-vCampusPosition)));
          float lift=smoothstep(-.42,.43,vCampusLocal.y);
          float reflectance=(.14+.86*pow(1.0-facing,3.0))*(.44+.56*lift);
          vec3 reflected=vec3(.18,.37,.64);
          if(vCampusFinish<2.5){
            diffuseColor.rgb=mix(diffuseColor.rgb*(.76+lift*.42),reflected,reflectance*1.36);
          }else{
            // Recess and reveal: shift the far-office pattern with the eye.
            vec3 toEye=normalize(cameraPosition-vCampusPosition);
            vec2 uv=vCampusLocal.xy-.22*toEye.xy;
            float layer=fract(uv.x*3.8+.27);
            float reveal=smoothstep(-.49,-.27,vCampusLocal.y)*(1.-smoothstep(.30,.5,vCampusLocal.y));
            float frame=smoothstep(.0,.095,.5-abs(vCampusLocal.x));
            float shelf=step(.81,layer)*step(uv.y,.18)*step(-.27,uv.y);
            float panel=step(.295,uv.y)*step(uv.y,.328)*step(abs(uv.x),.30);
            float varied=campusNoise(floor(vCampusPosition*.3+.5));
            diffuseColor.rgb*=mix(vec3(.16,.113,.075),vec3(1.16,.78,.40),reveal*frame*(.55+.38*lift))
              *(.76+varied*.24)*(1.-.42*shelf);
            diffuseColor.rgb+=vec3(1.1,.75,.52)*panel;
          }
        }else{
          diffuseColor.rgb*=.96+.10*skyFacing;
        }
        // The outdoor massing is intentionally unlit for mobile. Shade only
        // its architecture here, from the same elevated side as the entry sun.
        if(campusDay>.5&&vCampusFinish<3.5){
          float sun=max(0.,dot(n,normalize(vec3(.67,.64,.34))));
          float vertical=1.-smoothstep(.11,.71,abs(n.y));
          float roof=vertical*smoothstep(.32,.49,vCampusLocal.y);
          float course=mod(vCampusPosition.y+4.235,3.02);
          float apron=vertical*smoothstep(2.27,2.61,course)*(1.-smoothstep(2.73,2.99,course));
          float inset=(1.-smoothstep(.01,.12,.5-vCampusLocal.y))*vertical;
          bool glazing=vCampusFinish>=1.5;
          float shadows=glazing?.24*inset:.58*roof+.36*apron;
          vec3 light=mix(vec3(.54,.62,.78),vec3(.97,.89,.77),smoothstep(.04,.78,sun));
          diffuseColor.rgb*=light*(1.-min(.67,shadows));
        }
        // Grade only the outdoor layer. Dim bright windows more than
        // the canopy, so foliage is still legible against the skyline.
        float duskReduction=(vCampusFinish>2.5&&vCampusFinish<3.5)?.43:
          (vCampusFinish>3.5&&vCampusFinish<4.5)?.20:.29;
        diffuseColor.rgb*=1.0-exteriorGain*duskReduction;
        if(campusNight>.5){
          // Recessed offices and path lamps retain warm light. Unlit
          // windows reflect the much darker sky, including at grazing angles.
          if(vCampusFinish>2.5&&vCampusFinish<3.5)
            diffuseColor.rgb*=vec3(.65,.57,.50);
          else if(vCampusFinish>1.5&&vCampusFinish<2.5)
            diffuseColor.rgb*=vec3(.085,.135,.225);
          else if(vCampusFinish<.5&&diffuseColor.r>.39)
            diffuseColor.rgb*=vec3(.68,.61,.55);
          else
            diffuseColor.rgb*=vec3(.155,.235,.365);
        }
      `);
  };
}

// Irregular sprays of leaves occupying a volume. One small alpha-tested
// atlas for all crowns, including their negative space between branches.
export function foliageShape(coarse=false){
  if(coarse){
    // Four overlapping sprays per clump, still using the original atlas.
    // Tilt alternate cards so the crown holds up through upstairs windows.
    const pos=[],uv=[];
    for(let i=0;i<4;i++){
      const angle=i*PI/4,dx=Math.cos(angle),dz=Math.sin(angle);
      const rise=i%2?.22:-.14;
      for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]]){
        const lean=v*(i%2?.45:-.47);
        pos.push(lean*dx-u*1.16*dz,rise+v*.91,lean*dz+u*1.16*dx);
        uv.push((u+1)*.5,(v+1)*.5);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return geo;
  }
  const rng=rn(717);
  const pos=[],uv=[];
  for(let i=0;i<19;i++){
    const angle=i*2.39996,dx=Math.cos(angle),dz=Math.sin(angle);
    const q=i/19,r=Math.sqrt(q),y=.52-.93*q,tilt=.09+rng()*.39;
    const size=.38+.32*rng();
    for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]]){
      const axis=r*.77+tilt*v*size;
      pos.push(axis*dx-u*size*dz,y+v*size*.86,axis*dz+u*size*dx);
      uv.push((u+1)*.5,(v+1)*.5);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  return geo;
}
export function leaves(){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d'),rng=rn(3151);
  if(!ctx.ellipse)return null;
  ctx.strokeStyle='#777372';
  for(let i=0;i<36;i++){
    const a=i*2.39996,r=18+84*Math.sqrt(rng()),x=128+Math.sin(a)*r,y=120+Math.cos(a)*r*.86;
    ctx.lineWidth=1.4;
    ctx.beginPath();ctx.moveTo(128,220);ctx.quadraticCurveTo(132,y+40,x,y);ctx.stroke();
    for(let j=0;j<33;j++){
      const t=rng()*6.28,l=rng()*33;
      const shade=Math.round(93+rng()*123+.23*(200-y));
      ctx.fillStyle='rgb('+shade+','+shade+','+shade+')';
      ctx.beginPath();ctx.ellipse(x+l*Math.cos(t),y+l*Math.sin(t),4+rng()*7,2+rng()*3,t,0,6.29);ctx.fill();
    }
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return map;
}

// Tapered woody branches and individual feather palms. Independent of the
// legacy building RNG so changing a crown never changes occupied offices.
function grove(masses,canopy,coarse=false){
  const rng=rn(2015),P=[],C=[];
  const point=(p,c)=>{P.push(...p);C.push(c.r,c.g,c.b);};
  const quad=(p,q,r,s,c)=>{for(const v of [p,q,r,r,s,p])point(v,c);};
  const limb=(a,b,r,t,color,n=5)=>{
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const right=axis.clone().cross(new T.Vector3(0,0,1)).normalize(),up=axis.clone().cross(right);
    const at=(i,p,w)=>new T.Vector3(...p).addScaledVector(right,w*Math.sin(2*PI*i/n))
      .addScaledVector(up,w*Math.cos(2*PI*i/n)).toArray();
    for(let i=0;i<n;i++)quad(at(i,a,r),at(i+1,a,r),at(i+1,b,t),at(i,b,t),
      color.clone().multiplyScalar(.67+.31*Math.cos(2*PI*i/n)));
  };
  const bark=new T.Color(0x695446);
  for(const tree of masses.filter(p=>p.kind==='tree trunk')){
    const {x,y,z,h,w}=tree;
    for(const cluster of canopy){
      if(cluster.tree!==tree)continue;
      const a=[x,y+h*.19,z],b=[cluster.x,cluster.y,cluster.z];
      if(coarse){
        if(cluster.y<y+h)limb(a,b,w*.235,.021,bark,3);
        continue;
      }
      const mid=[(x+b[0])*.5+(rng()-.5)*.39,y+h*.46,(z+b[2])*.5+(rng()-.5)*.39];
      limb(a,mid,w*.29,w*.155,bark);
      limb(mid,b,w*.16,.019,bark);
    }
  }
  function palm(x,z,h,size,drift){
    const y=exteriorGrade+h;
    let base=[x,exteriorGrade,z];
    const sections=coarse?4:11;
    for(let i=1;i<=sections;i++){
      const t=i/sections,top=[x+drift*t*t,exteriorGrade+h*t,z+.09*Math.sin(PI*t)];
      limb(base,top,.15-.053*t,.14-.051*t,bark.clone().multiplyScalar(.79+rng()*.4),coarse?5:8);
      base=top;
    }
    x+=drift;
    for(let j=0;j<22;j++){
      const angle=j*2.39996,dx=Math.cos(angle),dz=Math.sin(angle),k=j/22;
      const length=size*(.58+.93*Math.sin(PI*k)+rng()*.3);
      const color=new T.Color([0x273d40,0x264348,0x3b5450,0x425744][j%4]).multiplyScalar(1.13-.53*k);
      const at=(u,w=0,sag=0)=>{
        const l=u*length;
        return [x+l*dx-w*dz,y+size*((1.84-1.92*k)*u-(.41+k)*u*u)-sag,z+l*dz+w*dx];
      };
      if(coarse){
        // Keep the droop and span of the palm, replace individual leaflets
        // with a single tapered ribbon following the same arc.
        for(let i=0;i<4;i++){
          const u=i/4,v=u+.25;
          const width=t=>size*(.012+.17*Math.sin(t*PI));
          quad(at(u,-width(u)),at(u,width(u)),at(v,width(v)),at(v,-width(v)),color);
        }
        continue;
      }
      for(let i=0;i<20;i++){
        const u=i/20,v=u+.05;
        quad(at(u,-.021),at(u,.021),at(v,.017),at(v,-.017),color);
        if(i<2)continue;
        for(const dir of [-1,1]){
          const w=size*Math.pow(Math.sin(u*PI),.72)*(.175+.13*rng());
          quad(at(u),at(v),at(v+.13,w*dir,w*(.76+k)),at(u+.15,w*dir,w*(.81+k)),color);
        }
      }
    }
  }
  for(const args of [[-11.8,-14,9.38,1.48,.54],[-9.64,-14.65,7.44,1.25,-.28],
    [4.22,-14.62,10.8,1.54,-.55],[7.03,-14.52,7.73,1.41,.12],
    [26.8,6.5,9.8,1.37,-.45],[27.9,8.1,7.6,1.37,.1],[11.4,16.6,8.2,1.3,-.1]]){
    palm(...args);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(C,3));
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));
  mesh.name='Courtyard branches and feather palms';mesh.raycast=()=>{};
  return mesh;
}

// These belong to distant, decorative campus blocks only. The teaching
// building, playable entrances, paving, street lights and signs are separate.
const fineTrim=new Set(['window surround','window mullion','window sill','facade joint',
  'gallery soffit','cedar screens','study desk',
  'study monitor','reading lamp','glazing interior']);

// Bake a broad highlight per vertex for Low. The standard unlit shader then
// needs no per-fragment reflection, office interiors or procedural grain.
function simpleFinish(geometry,material){
  const {position,normal}=geometry.attributes,colors=[];
  for(let i=0;i<position.count;i++){
    const face=normal?-.33*normal.getX(i)+.74*normal.getY(i)+.61*normal.getZ(i):0;
    const tone=geometry.type==='PlaneGeometry'?.74+.48*position.getY(i):.86+.16*face+.18*position.getY(i);
    colors.push(tone,tone,tone);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  material.vertexColors=true;
}

export function buildExterior(high=true){
  const outside=new T.Group();outside.name='Irvine-inspired campus and skyline';
  const {masses,canopy,pools}=exteriorLayout();
  const haze=new T.Color(0xcbd5e0),duskHaze=new T.Color(0x4c6181);
  const grade={value:0},campusDay={value:0},campusNight={value:0};
  let canopyMap;
  function instances(name,geom,parts,kind,level){
    const {coarse,palettes}=level;
    const material=new T.MeshBasicMaterial({color:0xffffff,fog:false});
    if(kind==='canopy'){
      material.side=T.DoubleSide;material.map=(canopyMap??=leaves());
      material.alphaTest=.43;material.alphaToCoverage=true;
    }
    if(kind==='panes')material.side=T.DoubleSide;
    if(coarse)simpleFinish(geom,material);
    else finishCampusEnvelope(geom,material,parts,kind==='canopy',grade,campusDay,campusNight);
    const mesh=new T.InstancedMesh(geom,material,parts.length),cube=new T.Object3D();
    mesh.name=name;mesh.raycast=()=>{};
    for(let i=0;i<parts.length;i++){
      const {x,y,z,w,h,d,c,r}=parts[i];
      cube.position.set(x,y,z);cube.scale.set(w,h,d);cube.rotation.set(0,r,0);cube.updateMatrix();
      mesh.setMatrixAt(i,cube.matrix);
      const distant=Math.max(0,Math.hypot(x-5,z-4)-21);
      mesh.setColorAt(i,new T.Color(c).lerp(duskHaze,Math.min(.34,distant*.011)));
    }
    let day;
    const night=mesh.instanceColor.array.slice();
    const tints=new Map();
    palettes.push(mode=>{
      const enabled=mode==='daylight';
      if(enabled&&!day){
        day=new Float32Array(night.length);
        const colour=new T.Color();
        parts.forEach(({c,x,z},i)=>{
          const distance=Math.hypot(x-5,z-4);
          colour.set(sunlit[c]??c).lerp(haze,T.MathUtils.clamp((distance-12)*.018,0,.44)).toArray(day,i*3);
        });
      }
      const source=enabled?day:night;
      if(!coarse)mesh.instanceColor.array.set(source);
      else{
        if(!tints.has(mode)){
          const rgb=new Float32Array(source.length),color=new T.Color();
          parts.forEach(({c,kind},i)=>{
            const pane=kind==='campus glazing',lit=pane&&c==='#e5bea1';
            color.fromArray(source,i*3);
            if(lit)color.multiplyScalar(.73).multiply(warm);
            else if(pane)color.lerp(reflection,.12);
            if(enabled&&kind)color.multiply(dayShade);
            if(mode==='dusk')color.multiplyScalar(lit?.57:kind?.71:.80);
            if(mode==='night'){
              if(lit||kind&&color.r>.39)color.multiply(nightLamp);
              else color.multiply(pane?nightGlass:nightShade);
            }
            color.toArray(rgb,i*3);
          });
          tints.set(mode,rgb);
        }
        mesh.instanceColor.array.set(tints.get(mode));
      }
      mesh.instanceColor.needsUpdate=true;
    });
    mesh.computeBoundingSphere();return mesh;
  }
  const warm=new T.Color(1.1,.77,.44),reflection=new T.Color(.18,.37,.64);
  const dayShade=new T.Color(.72,.76,.79),nightShade=new T.Color(.11,.17,.26);
  const nightLamp=new T.Color(.37,.32,.29),nightGlass=new T.Color(.06,.096,.16);
  function makeLevel(coarse){
    const level={coarse,palettes:[],meshes:[]};
    const blocks=coarse?masses.filter(p=>p.kind!=='campus glazing'&&!fineTrim.has(p.kind)):masses;
    level.meshes.push(instances('Campus paths, street lamps, and grounded facades',
      new T.BoxGeometry(1,1,1),blocks,'blocks',level));
    if(coarse){
      // Flat, two-sided glazing keeps every opening and the original lit
      // window pattern without the six faces of each thin box.
      const panes=masses.filter(p=>p.kind==='campus glazing').map(p=>({
        ...p,w:Math.max(p.w,p.d),d:1,r:p.d>p.w?PI/2:0
      }));
      level.meshes.push(instances('Campus window planes',new T.PlaneGeometry(1,1),panes,'panes',level));
    }
    level.meshes.push(instances('Instanced courtyard canopies',foliageShape(coarse),canopy,'canopy',level));
    level.trees=grove(masses,canopy,coarse);
    level.meshes.push(level.trees);
    return level;
  }
  const pt=makeTerrain();outside.add(pt);
  // Soft ground spill is a bounded, instanced decal, not dozens of lights.
  const spillGeo=new T.PlaneGeometry(1,1);
  spillGeo.rotateX(-PI/2);
  spillGeo.setAttribute('strength',new T.InstancedBufferAttribute(Float32Array.from(pools,p=>p[4]),1));
  const spillMat=new T.ShaderMaterial({
    uniforms:{dayMix:{value:0},exteriorGain:grade},
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`attribute float strength; varying vec2 uvAt; varying float gain;
      void main(){uvAt=uv;gain=strength;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec2 uvAt; varying float gain; uniform float dayMix; uniform float exteriorGain;
      void main(){float d=length((uvAt-.5)*2.0);float fade=1.0-smoothstep(.04,1.0,d);
        gl_FragColor=vec4(.93,.51,.25,.52*fade*fade*gain*(1.0-dayMix)*(1.0-.40*exteriorGain));
        #include <colorspace_fragment>
      }`
  });
  const spills=new T.InstancedMesh(spillGeo,spillMat,pools.length),spillPose=new T.Object3D();
  for(const [i,[x,z,w,d]] of pools.entries()){
    spillPose.position.set(x,exteriorGrade+.027,z);spillPose.scale.set(w,1,d);spillPose.updateMatrix();
    spills.setMatrixAt(i,spillPose.matrix);
  }
  spills.name='Courtyard path light spill';spills.renderOrder=-8;spills.raycast=()=>{};
  spills.computeBoundingSphere();
  // Build only the saved quality on first load. Keep the inactive set out
  // of the scene graph so neither traversal nor rendering visits it.
  let active=makeLevel(!high);
  const levels=new Map([[high,active]]);
  outside.add(...active.meshes,spills);

  // A UV-sphere surrounds every playable viewpoint; its U seam is invisible
  // because the sky texture varies only with elevation. Draw it behind walls.
  const eveningSky=skyMap([[0,'#0b1c3b'],[.27,'#174277'],[.37,'#255790'],[.427,'#5986ba'],
    [.466,'#cea6ac'],[.492,'#f8be8d'],[.53,'#787995'],[1,'#323948']]);
  const sky=new T.Mesh(new T.SphereGeometry(42,40,26),new T.MeshBasicMaterial({
    map:eveningSky,fog:false,toneMapped:false,side:T.BackSide,depthTest:false,depthWrite:false
  }));
  sky.name='Continuous campus sky';
  sky.position.set(6,.2,4);sky.renderOrder=-1000;
  outside.add(sky);
  let current='original',daySky,nightSky;
  function paint(updatePalette){
    const {trees,coarse,palettes}=active;
    if(current==='night')trees.material.color.setRGB(.15,.21,.33);
    else trees.material.color.setScalar(current==='daylight'?2.4:current==='dusk'?.80:1);
    if(updatePalette||coarse)for(const apply of palettes)apply(current);
  }
  outside.setHigh=enabled=>{
    if(active===levels.get(enabled))return;
    outside.remove(...active.meshes);
    if(!levels.has(enabled))levels.set(enabled,makeLevel(!enabled));
    active=levels.get(enabled);
    outside.add(...active.meshes,spills,sky);
    paint(true);
  };
  if(!high)paint(true);
  outside.setLighting=(mode='original')=>{
    if(mode===current)return;
    const enabled=mode==='daylight',dusk=mode==='dusk',night=mode==='night',wasDay=current==='daylight';
    current=mode;
    grade.value=dusk||night?1:0;
    campusDay.value=enabled?1:0;
    campusNight.value=night?1:0;
    const ground=pt.material.uniforms;
    ground.exteriorGain.value=night?.44:dusk?.73:1;
    ground.stone.value.set(enabled?'#a99f92':night?'#354159':'#524b5b');
    ground.green.value.set(enabled?'#869480':night?'#253246':'#424650');
    ground.haze.value.set(enabled?'#b7c3cb':night?'#455576':'#6c5d76');
    if(dusk)sky.material.color.setRGB(.57,.60,.69);
    else sky.material.color.setScalar(1);
    if(enabled)daySky??=skyMap([[0,'#648dbe'],[.29,'#80acd6'],[.41,'#a7c9e2'],[.49,'#dbd3c0'],[.59,'#b8b9bb'],[1,'#959da7']]);
    if(night)nightSky??=skyMap([[0,'#050b19'],[.27,'#09152c'],[.37,'#10203c'],[.427,'#172d4b'],
      [.466,'#223958'],[.496,'#354661'],[.53,'#26334b'],[1,'#101829']],true);
    sky.material.map=enabled?daySky:night?nightSky:eveningSky;
    spills.visible=!enabled;
    // High uses the original lighting uniforms. Low bakes its palette
    // only on changes, never during movement.
    paint(enabled!==wasDay);
  };
  outside.setDaylight=enabled=>outside.setLighting(enabled?'daylight':'original');
  return outside;
}
