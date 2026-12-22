import * as T from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/geometry-utils.js';

// Fixed to the teaching wing's two clear portal widths, with a real level
// U-turn landing. The circulation solver owns walking and floor changes.
export function mountEastStair(h,parent,layout={}){
  const {box,rod,label,std,flat}=h;
  const g=new T.Group();
  g.name='East stair · two flights and U-turn landing';
  parent.add(g);
  const a=17.12,b=18.47,c=18.63,d=19.96,center=(a+d)/2;
  const lobby=2.42,turn=-2.04,back=-3.48;
  const upper=layout.floorY??-.015,lower=layout.lowerY??-4.215,mid=(upper+lower)/2;
  const roof=3.215;
  const stone=h.tex?.(256,256,(ctx,w)=>{
    ctx.fillStyle='#e7e0d6';ctx.fillRect(0,0,w,w);
    let state=3681;
    const rand=()=>((state=Math.imul(state,16807)>>>0)/4294967296);
    for(let i=0;i<9500;i++){
      ctx.fillStyle=i%3?'#725d4d22':'#fffceb66';
      ctx.fillRect(rand()*w,rand()*w,.45+rand()*2,.48+rand());
    }
  });
  const wash=mat=>h.finish?.(mat,'stair')??mat;
  const mineral=(c,r=.77)=>wash(std(c,.02,r,stone?{map:stone,bumpMap:stone,bumpScale:.002}:{}));
  const tread=mineral(0x99958d);
  const riser=mineral(0x686557);
  const grip=std(0x2c3032,.15,.73);
  const edge=std(0xc0ac87,.42,.34);
  const bronze=std(0xaf7950,.38,.42);
  const support=std(0x252c35,.36,.42);
  const metal=std(0x905737,.09,.40);
  const plaster=mineral(0xb2afa2);
  const band=std(0x4b5054,.14,.72);
  const floor=mineral(0x817869);
  const warm=flat(0xffdb9e,{toneMapped:false});
  const pearl=flat(0xffefd2,{toneMapped:false});
  const B=(w,yh,dep,m,x,y,z)=>box(w,yh,dep,m,x,y,z,g,false);
  const R=(xyz,to,r,m)=>rod(xyz,to,r,m,g);
  function sign(title,sub,x,y,z,yaw,w=1.27){
    const l=label(w,.31,title,sub,'#f0e6ef','#4c425b',x,y,z,g);
    l.rotation.y=yaw;
  }
  // A two-storey curtain wall rests on the existing concrete curb.
  // Keep the landing clear and return the glazing into the back wall.
  B(.164,roof-lower,lobby-back+.08,plaster,a-.088,(roof+lower)/2,(lobby+back)/2);
  const sill=lower+.58,span=lobby-back;
  B(.164,.58,span,band,d+.088,lower+.29,(lobby+back)/2);
  B(.219,.077,span,edge,d+.072,sill,(lobby+back)/2);
  const glass=h.glazing?.('stair')??flat(0xa7c6cb,{transparent:true,opacity:.13,depthWrite:false});
  const panel=new T.Mesh(new T.PlaneGeometry(span,roof-sill),glass);
  panel.rotation.y=-Math.PI/2;panel.position.set(d+.093,(roof+sill)/2,(lobby+back)/2);g.add(panel);
  for(let j=0;j<=5;j++){
    const z=back+.033+j*(span-.066)/5;
    B(.183,roof-sill,.058,support,d+.08,(roof+sill)/2,z);
    B(.26,roof-sill,.055,bronze,d+.30,(roof+sill)/2,z);
  }
  for(const y of [-1.64,1.91,roof-.07])B(.123,.057,span,support,d+.082,y,(lobby+back)/2);
  // Board-formed wall with recessed joints and form-tie caps.
  for(const y of [-2.37,-1.14,.09,1.32,2.55]){
    B(.009,.012,span,band,a-.003,y,(lobby+back)/2);
    for(const z of [-3.12,-1.93,-1.41,-.22,.29,1.49,1.94]){
      for(const dy of [.19,.99])if(y+dy<roof)R([a-.01,y+dy,z],[a+.001,y+dy,z],.014,band);
    }
  }
  for(const z of [-1.67,.03,1.73])B(.009,roof-lower,.012,band,a-.003,(roof+lower)/2,z);
  for(let i=0;i<18;i++){
    const x=a+.07+i*.158;
    B(.084,.13,span,metal,x,roof-.062,(back+lobby)/2);
    if(i===3||i===14)B(.029,.016,span-.08,warm,x+.079,roof-.109,(back+lobby)/2);
  }
  // Recess the stair number into a ribbed walnut return alongside the portal.
  const returnX=(b+d)/2;
  B(d-b,.012+3.22,.049,support,returnX,1.59,2.324);
  for(let j=0;j<19;j++){
    B(.055,3.14,.056,j%5?metal:bronze,b+.047+j*.078,1.58,2.276);
  }
  B(d-b,.044,.06,bronze,returnX,.012,2.256);
  B(d-b-.085,.028,.042,warm,returnX,3.04,2.237);
  if(h.tex){
    const ink=h.tex(384,320,(ctx,w,H)=>{
      ctx.fillStyle='#ffe1b2';ctx.font='600 269px Arial';ctx.textAlign='center';
      ctx.fillText('02',w/2,244);
    });
    const number=new T.Mesh(new T.PlaneGeometry(1.30,1.08),flat(0xffffff,{map:ink,transparent:true,depthWrite:false,toneMapped:false}));
    number.position.set(returnX,1.52,2.226);number.rotation.y=Math.PI;g.add(number);
  }
  for(const x of [a+.027,b-.022])B(.056,2.27,.082,bronze,x,1.12,2.307);
  B(b-a,.046,.068,pearl,(a+b)/2,2.262,2.305);
  B(d-a+.34,roof-lower,.16,plaster,center,(roof+lower)/2,back-.080);
  B(d-a+.34,.09,lobby-back+.17,plaster,center,roof+.045,(lobby+back-.11)/2);
  B(d-a,.23,turn-back,floor,center,mid-.115,(turn+back)/2);
  for(const dz of [.011,.229,.451,.676,.898,1.119,1.34]){
    B(d-a-.06,.002,.008,band,center,mid+.001,back+dz);
  }
  B(d-a-.045,.018,.065,edge,center,mid-.009,turn-.024);
  function flight(x0,x1,z0,z1,y0,y1,side){
    const count=13,span=x1-x0,x=(x0+x1)/2;
    const dz=(z1-z0)/count,dir=Math.sign(dz),length=Math.abs(dz),dy=(y1-y0)/count;
    // Full-scale tread geometry with real risers, small leading noses, and
    // a darker grip band. The upper surface of each step meets navigation.
    for(let i=0;i<count;i++){
      const y=y0+(i+1)*dy,z=z0+(i+.5)*dz;
      // Recess the backing below the tread so its top cannot z-fight
      // with the aggregate finish or the bronze nosing at a grazing angle.
      const depth=-dy+.065;
      B(span-.016,depth,length-.012,riser,x,y-.060-depth/2,z);
      B(span-.012,.065,length+.011,tread,x,y-.0325,z);
      B(span-.02,.021,.018,support,x,y-.077,z+dir*(length/2+.004));
      if(i%3===1&&side==='west'){
        const xx=x0+.008;
        B(.023,.084,.186,support,xx,y+.185,z);
        B(.027,.035,.144,warm,xx,y+.168,z);
      }
      B(span-.008,.027,.050,edge,x,y-.021,z+dir*(length/2-.014));
      B(span-.045,.002,.026,grip,x,y+.001,z+dir*(length/2-.069));
    }
    const slope=(y1-y0)/(z1-z0),rot=-Math.atan(slope);
    const run=(Math.abs(z1-z0)),beamLen=Math.hypot(run,y1-y0);
    for(const xx of [x0+.067,x1-.067]){
      const beam=B(.101,.215,beamLen,support,xx,(y0+y1)/2-.206,(z0+z1)/2);
      beam.rotation.x=rot;
      const liner=B(.017,.049,beamLen,bronze,xx,(y0+y1)/2-.154,(z0+z1)/2);
      liner.rotation.x=rot;
    }
    // Slim rails with round ends. Pin the outer grab rail to wall standoffs;
    // support the glass at intervals along the open inner edge.
    const inside=side==='west'?x1-.047:x0+.047;
    const outside=side==='west'?x0+.060:x1-.060;
    const toWall=side==='west'?a:d+.093;
    const railY=.92;
    const at=u=>[y0+(y1-y0)*u,z0+(z1-z0)*u];
    const [startY,startZ]=at(.036),[lastY,lastZ]=at(.977);
    for(const railX of [inside,outside]){
      R([railX,startY+railY,startZ],[railX,lastY+railY,lastZ],.027,metal);
      if(railX===outside){
        R([railX,startY+railY,startZ],[toWall,startY+railY,startZ],.025,metal);
        R([railX,lastY+railY,lastZ],[toWall,lastY+railY,lastZ],.025,metal);
      }else{
        R([railX,startY+railY-.11,startZ],[railX,startY+railY,startZ],.029,metal);
        R([railX,lastY+railY,lastZ],[railX,lastY+railY-.11,lastZ],.029,metal);
      }
    }
    // Cut safety glass parallel to the pitch. Keep vertical ends.
    const guard=new T.PlaneGeometry(run*.952,.874),points=guard.attributes.position;
    for(let i=0;i<4;i++)points.setY(i,points.getY(i)+points.getX(i)*slope);
    const screen=new T.Mesh(guard,glass);
    screen.rotation.y=-Math.PI/2;screen.position.set(inside,(y0+y1)/2+.39,(z0+z1)/2);g.add(screen);
    R([inside,startY+.867,startZ],[inside,lastY+.867,lastZ],.011,bronze);
    R([outside,startY+.868,startZ],[outside,lastY+.868,lastZ],.012,warm);
    for(let i=0;i<count;i+=3){
      const u=(i+.51)/count,[y,z]=at(u),yTread=y0+(i+1)*dy;
      const endHeight=y+railY;
      R([inside,yTread+.007,z],[inside,endHeight-.015,z],.018,support);
      B(.068,.019,.069,bronze,inside,yTread+.011,z);
      R([toWall,endHeight-.10,z],[outside,endHeight-.05,z],.015,bronze);
      R([outside,endHeight-.054,z],[outside,endHeight-.018,z],.015,bronze);
    }
  }
  flight(a,b,lobby,turn,upper,mid,'west');
  flight(c,d,turn,lobby,mid,lower,'east');

  // Landing handrails attach to the enclosing walls; there is no bar
  // across the turning path. Signage identifies destinations in both directions.
  for(const x of [a+.063,d-.063]){
    R([x,mid+.92,back+.075],[x,mid+.92,turn-.06],.027,metal);
    for(const z of [-3.18,-2.30])R([x,mid+.92,z],[x<center?a:d,mid+.87,z],.018,bronze);
  }
  R([a+.083,mid+.92,back+.074],[d-.083,mid+.92,back+.074],.027,metal);
  for(const x of [18.0,19.05])R([x,mid+.92,back+.075],[x,mid+.86,back],.018,bronze);
  sign('EAST STAIR','01  ENTRY     /     02  LABS',center,mid+1.69,back+.024,0,1.66);
  B(d-a-.22,.062,.039,band,center,mid+.21,back+.019);
  B(d-a-.38,.024,.044,pearl,center,mid+.21,back+.035);
  for(const [x,y,z] of [[a+.24,-.05,.08],[d-.24,-2.11,.34]]){
    const light=new T.PointLight(0xffbe82,1.24,3.45,1.65);
    light.position.set(x,y,z);g.add(light);
  }
  const landingLight=new T.PointLight(0xffd09b,5.2,4.3,1.8);
  landingLight.position.set(18.99,2.47,1.57);g.add(landingLight);

  // The continuous stair meshes do not move. Batch opaque finishes so
  // treads, pickets and detail lines do not consume a separate draw call.
  g.updateMatrixWorld(true);
  const inverse=g.matrixWorld.clone().invert(),batches=new Map();
  g.traverse(m=>{
    if(!m.isMesh||m.isInstancedMesh||m.material.transparent||
      Array.isArray(m.material)||!m.geometry.index)return;
    const key=m.material;
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(m);
  });
  for(const [material,items] of batches){
    if(items.length<3)continue;
    const transformed=items.map(m=>m.geometry.clone().applyMatrix4(inverse.clone().multiply(m.matrixWorld)));
    const merged=mergeGeometries(transformed,false);
    for(const p of transformed)p.dispose();
    if(!merged)continue;
    merged.computeBoundingSphere();
    for(const m of items)m.removeFromParent();
    g.add(new T.Mesh(merged,material));
  }
  return g;
}
