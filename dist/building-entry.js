import * as T from './vendor/three.module.min.js';
import {campusTreePalette,foliageShape} from './exterior.js?v=18';
import {mergeGeometries} from './vendor/geometry-utils.js';

// The entry shell is separate from access, doors, lift and stair navigation.
// Positions below align with the 01 lobby and 02 circulation cutouts.
export function mountBuildingEntry(h, parent, L={}){
  const {box,tube,plane,tex,label,std,flat,steel,silver,rod}=h;
  const g=new T.Group();
  g.name='01 · Campus entry, waiting lounge and terrace';
  parent.add(g);
  const f=L.lowerY??-4.215;
  const cap=(L.floorY??-.015)-.175, height=cap-f;
  const group=(name)=>{
    const o=new T.Group();
    o.name=name;
    g.add(o);
    return o;
  };
  const lobby=group('01 · Lobby shell and furnishings');
  const waiting=group('01 · Waiting lounge');
  const garden=group('01 · Campus terrace and plantings');
  const b=(w,yh,d,m,x,y,z,p=lobby)=>box(w,yh,d,m,x,f+y,z,p,false);

  let seed=9266;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function speckle(ctx,w,h,base,amount){
    ctx.fillStyle=base;ctx.fillRect(0,0,w,h);
    const image=ctx.getImageData(0,0,w,h);
    for(let i=0;i<image.data.length;i+=4){
      const delta=(rand()-.5)*amount;
      for(let c=0;c<3;c++)image.data[i+c]+=delta;
    }
    ctx.putImageData(image,0,0);
  }
  const concrete=tex(128,128,(ctx,w,h)=>{
    speckle(ctx,w,h,'#e4dee1',23);
    for(let i=0;i<22;i++){
      ctx.globalAlpha=.09;ctx.fillStyle=i%5?'#474453':'#fff2e2';
      ctx.fillRect(rand()*w,rand()*h,1+rand()*3,rand()*1.4+.40);
    }
    ctx.globalAlpha=1;
  });
  concrete.wrapS=concrete.wrapT=T.RepeatWrapping;concrete.repeat.set(3,2.3);
  const ashMap=tex(256,128,(ctx,w,h)=>{
    speckle(ctx,w,h,'#d3b9a3',17);
    for(let i=0;i<89;i++){
      const yy=i*h/89,xx=rand()*w,span=30+rand()*180;
      ctx.globalAlpha=i%4===0?.12:.045;ctx.lineWidth=.48+rand()*1.05;
      ctx.strokeStyle=i%3?'#513646':'#ffebce';
      ctx.beginPath();ctx.moveTo(xx-span*.50,yy);
      ctx.bezierCurveTo(xx-span*.28,yy+.65,xx+span*.19,yy-.48,xx+span*.50,yy+.27);ctx.stroke();
    }
    ctx.globalAlpha=1;
  });
  ashMap.wrapS=ashMap.wrapT=T.RepeatWrapping;ashMap.repeat.set(2.4,1);
  function floorTexture(nx,nz,isExterior=false){
    const map=tex(128,128,(ctx,w,h)=>{
      speckle(ctx,w,h,isExterior?'#92878c':'#9e9a93',19);
      ctx.strokeStyle=isExterior?'#585360':'#747069';
      ctx.lineWidth=isExterior?4:2;ctx.strokeRect(0,0,w,h);
      ctx.strokeStyle='#a49baf';ctx.lineWidth=1;ctx.globalAlpha=.33;
      ctx.strokeRect(2.5,2.5,w-5,h-5);
      for(let j=0;j<210;j++){
        ctx.fillStyle=['#463e4e','#ede3cd','#b6a298','#747d88','#ab9eaa','#dac6b7'][j%6];
        ctx.globalAlpha=.19+(j%3)*.08;
        const x=rand()*w,y=rand()*h,k=.22+rand()*1.38;
        if(j%5){ctx.fillRect(x,y,k*1.35,k);}
        else{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+k*2.2,y+.14);ctx.lineTo(x+.27,y+k*1.45);ctx.fill();}
      }
      ctx.globalAlpha=1;
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(nx,nz);
    return map;
  }
  const mineral=tex(128,128,(ctx,w,h)=>speckle(ctx,w,h,'#ece9eb',16));
  mineral.wrapS=mineral.wrapT=T.RepeatWrapping;mineral.repeat.set(4,3);
  const plaster=std(0xb3b1a7,.03,.86,{map:mineral,bumpMap:mineral,bumpScale:.006});
  const sill=std(0x565565,.20,.64);
  const warm=std(0x807987,.10,.81), dusk=std(0xb5b3aa,.07,.84);
  const frame=std(0x464858,.40,.45), trim=std(0x777582,.27,.62);
  const ash=std(0xa87b57,.06,.53,{map:ashMap,bumpMap:ashMap,bumpScale:.012});
  const ashLight=std(0xc09772,.05,.56,{map:ashMap});
  const ashDark=std(0x704328,.10,.59,{map:ashMap});
  const indigo=std(0x394257,.34,.44);
  const darkMetal=std(0x252b3b,.39,.46);
  const champagne=std(0xb69b8f,.53,.42);
  const concreteLight=std(0xa49a9f,.08,.82,{map:concrete,bumpMap:concrete,bumpScale:.014});
  const travertine=std(0xa79287,.07,.87,{map:concrete,bumpMap:concrete,bumpScale:.018});
  const weave=tex(128,128,(ctx,w,h)=>{
    speckle(ctx,w,h,'#ded9e1',19);
    for(let i=0;i<w;i+=3){
      ctx.globalAlpha=.058;ctx.fillStyle='#6a606f';ctx.fillRect(i,0,1,h);
      ctx.globalAlpha=.045;ctx.fillStyle='#ffffff';ctx.fillRect(0,i,w,1);
    }
    ctx.globalAlpha=1;
  });
  const upholstered=std(0x42615c,0,.91,{map:weave,bumpMap:weave,bumpScale:.008}), welt=std(0xb0a0bf,0,.79);
  const seatWood=ash, planter=std(0x706879,.13,.73,{map:concrete,bumpMap:concrete,bumpScale:.009});
  const soil=std(0x524654,0,.95), greyStone=std(0x817887,.09,.84);
  const pale=flat(0xffdcb7,{toneMapped:false}), softLilac=flat(0xd4c7e1,{toneMapped:false});
  const honeyGlow=flat(0xffba79,{toneMapped:false});
  const floorLightMap=tex(96,96,(ctx,w,h)=>{
    const fade=ctx.createRadialGradient(w*.50,h*.50,0,w*.50,h*.50,w*.49);
    fade.addColorStop(0,'#ffd8ab8c');fade.addColorStop(.48,'#ffc59043');fade.addColorStop(1,'#ffbb8600');
    ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
  });
  const poolMat=flat(0xffffff,{map:floorLightMap,toneMapped:false,transparent:true,opacity:.235,
    blending:T.AdditiveBlending,depthWrite:false});
  const pool=(x,z,w,d,p=lobby,y=.007)=>{
    const wash=plane(w,d,poolMat,x,f+y,z,p);
    wash.rotation.x=-Math.PI/2;wash.renderOrder=4;
  };
  const archPanel=(w,h,p,x,y,z,rot,paint,size=[512,192])=>{
    const map=tex(...size,paint);
    const graphic=plane(w,h,flat(0xffffff,{map,transparent:true,depthWrite:false,toneMapped:false}),x,f+y,z,p);
    graphic.rotation.y=rot;return graphic;
  };
  h.finish?.(plaster,'lobby',h.campusDay);
  h.finish?.(warm,'facade',h.campusDay);
  const pane=h.glazing?.('entry')??std(0xa3b5cc,.035,.20,{
    transparent:true,opacity:.103,depthWrite:false,side:T.DoubleSide,envMapIntensity:.55
  });

  // Plane texture scale is per bay, so joints stay the same size.
  function tile(x0,x1,z0,z1,exterior=false,p=lobby){
    const map=floorTexture((x1-x0)/.69,(z1-z0)/.69,exterior);
    const mat=std(0xe4e0d5,.09,exterior?.89:.43,{map,bumpMap:map,bumpScale:.013});
    if(x0===5)h.finish?.(mat,"terrazzo");
    const face=plane(x1-x0,z1-z0,mat,(x0+x1)/2,f,(z0+z1)/2,p);
    face.rotation.x=-Math.PI/2;
    b(x1-x0,.18,z1-z0,sill,(x0+x1)/2,-.100,(z0+z1)/2,p);
  }
  tile(5,20.2,2.42,10.6);
  tile(10.45,14.2,-.95,2.42,false,waiting);
  tile(20.2,24.26,2.73,6.18,true,garden);
  // Keep the west stair opening clear beneath the upper landing.
  function lid(x0,x1,z0,z1,p=lobby){
    b(x1-x0,.12,z1-z0,dusk,(x0+x1)/2,height+.06,(z0+z1)/2,p);
  }
  lid(5,6.0875,2.42,10.6);lid(6.0875,8.7125,2.42,6.17);
  lid(8.7125,20.2,2.42,10.6);lid(10.45,14.2,-.95,2.42,waiting);

  function wall(a,c,at,alongX,lo=0,hi=height,mat=plaster,p=lobby,thickness=.17){
    if(c<=a||hi<=lo)return;
    const d=c-a;
    b(alongX?d:thickness,hi-lo,alongX?thickness:d,mat,alongX?(a+c)/2:at,(lo+hi)/2,alongX?at:(a+c)/2,p);
  }
  function baseboard(a,c,at,alongX,p=lobby){
    wall(a,c,at,alongX,.015,.115,sill,p,.20);
  }
  const solid=(a,c,at,alongX,p=lobby)=>{
    wall(a,c,at,alongX,0,height,plaster,p);
    baseboard(a,c,at,alongX,p);
  };
  function windowBay(a,c,at,alongX,p=lobby,bottom=.84,top=3.27){
    wall(a,c,at,alongX,0,bottom,plaster,p);
    wall(a,c,at,alongX,top,height,plaster,p);
    baseboard(a,c,at,alongX,p);
    const middle=(a+c)/2, span=c-a;
    const x=alongX?middle:at,z=alongX?at:middle;
    const y=(bottom+top)/2;
    const glass=plane(span-.08,top-bottom-.03,pane,x,f+y,z,p);
    if(!alongX)glass.rotation.y=Math.PI/2;
    for(const vy of [bottom,top])b(alongX?span+.12:.24,.058,alongX?.24:span+.12,frame,x,vy,z,p);
    for(const i of [a,middle,c]){
      b(alongX?.049:.18,top-bottom,alongX?.18:.049,frame,alongX?i:at,y,alongX?at:i,p);
    }
    b(alongX?span:.18,.026,alongX?.18:span,trim,x,2.78,z,p);
    for(const u of [a+.026,middle-.026,middle+.026,c-.026]){
      b(alongX?.009:.084,top-bottom-.074,alongX?.084:.009,sill,alongX?u:at,y,alongX?at:u,p);
    }
  }

  // The north wall only occupies the solid gaps between the facing rooms.
  const [stairsA,stairsB]=L.eastStair?.lowerFlight??[18.63,19.96];
  for(const [a,c] of [[5,10.45],[14.2,15.10],[16.8,stairsA],[stairsB,20.2]])solid(a,c,2.42,true);
  for(const [a,c] of [[10.45,14.2],[15.10,16.8],[stairsA,stairsB]]){
    wall(a,c,2.42,true,2.84,height,plaster);
    b(c-a,.064,.22,trim,(a+c)/2,2.86,2.42);
  }
  solid(2.42,10.6,5,false);
  // South windows leave the independent west stair passage unobstructed.
  solid(5,6.04,10.6,true);
  solid(8.75,9.33,10.6,true);
  windowBay(9.33,12.16,10.6,true);
  solid(12.16,12.44,10.6,true);
  windowBay(12.44,15.54,10.6,true);
  solid(15.54,15.84,10.6,true);
  windowBay(15.84,18.5,10.6,true);
  solid(18.5,20.2,10.6,true);
  // East entrance: the moving double entrance door is mounted by the controller.
  solid(2.42,3.83,20.2,false);
  wall(3.83,5.17,20.2,false,2.67,height,warm);
  solid(5.17,5.48,20.2,false);
  windowBay(5.48,7.37,20.2,false);
  solid(7.37,7.7,20.2,false);
  windowBay(7.7,10.18,20.2,false);
  solid(10.18,10.6,20.2,false);
  for(const z of [3.79,5.21])b(.20,2.72,.095,frame,20.2,1.36,z);
  b(.20,.075,1.51,frame,20.2,2.71,4.50);
  // Fixed transom fills the space above the moving 2.10 m leaf.
  b(.20,.055,1.36,frame,20.2,2.133,4.50);
  const transom=plane(1.28,.507,pane,20.2,f+2.405,4.50,lobby);
  transom.rotation.y=Math.PI/2;

  solid(-.95,2.42,10.45,false,waiting);
  solid(-.95,2.42,14.2,false,waiting);
  solid(10.45,10.75,-.95,true,waiting);
  windowBay(10.75,13.89,-.95,true,waiting,.61,3.19);
  solid(13.89,14.2,-.95,true,waiting);
  // The lounge sits behind an open ash-lined portal; depth comes from the
  // metal reveal, timber jambs, bottom saddle and a lit perimeter joint.
  for(const x of [10.49,14.15]){
    b(.12,2.84,.29,darkMetal,x,1.42,2.44,waiting);
    b(.08,2.73,.320,ash,x+Math.sign(12.3-x)*.045,1.36,2.43,waiting);
    b(.013,2.69,.028,champagne,x+Math.sign(12.3-x)*.088,1.355,2.59,waiting);
  }
  b(3.65,.102,.31,ash,12.32,2.855,2.42,waiting);
  b(3.52,.013,.046,pale,12.32,2.801,2.31,waiting);
  b(3.02,.006,.116,champagne,12.32,.001,2.42,waiting);

  // Finishes change across real reveals rather than reading as a flat
  // material palette. The large concrete panel avoids a dead blank wall.
  b(4.18,2.39,.022,concreteLight,7.48,1.43,2.521);
  b(4.08,.012,.026,champagne,7.48,2.63,2.538);
  for(let i=0;i<24;i++){
    const x=5.64+i*.147;
    b(.076,2.26,.050,i%4===0?ashLight:ash,x,1.436,2.537);
  }
  archPanel(1.73,.48,lobby,7.65,1.78,2.568,0,(ctx,w,h)=>{
    ctx.fillStyle='#282b3c';ctx.fillRect(2,2,w-4,h-4);
    ctx.fillStyle='#d6b9a7';ctx.fillRect(36,30,48,3);
    ctx.fillStyle='#eee5e1';ctx.font='700 47px Arial';ctx.fillText('01',35,98);
    ctx.font='600 35px Arial';ctx.fillText('ENTRY LEVEL',133,92);
    ctx.fillStyle='#b6b5c1';ctx.font='500 22px Arial';ctx.fillText('CHEMISTRY TEACHING WING',134,127);
  });

  // Pacific ridge. Layered ceramic relief carried by the west stair wall.
  // The return ends within the wall's original 100 mm casework allowance.
  const X=8.716,Z=8.34;
  b(.032,3.89,4.25,darkMetal,X,2.02,Z);
  for(let j=0;j<49;j++)b(.036,3.87,.058,j%4?ash:ashDark,X+.024,2.02,Z-2.064+j*.086);
  b(.022,2.54,3.53,champagne,X+.054,1.99,Z);
  b(.014,2.48,3.47,indigo,X+.078,1.99,Z);
  const disc=tube(.422,.012,flat(0xffcb7e,{toneMapped:false}),X+.095,f+2.42,Z+.54,lobby,false,64);
  disc.rotation.z=Math.PI/2;
  // Thin extruded contour lines stand proud of the enamel.
  const enamel=[0xb06d48,0x995234,0x41706e,0x21505a,0x152f3f];
  for(let i=0;i<5;i++){
    const profile=new T.Shape();
    profile.moveTo(-1.712,.78);
    for(let j=0;j<=58;j++){
      const t=j/58,u=t*3.424-1.712;
      const v=2.27-i*.263+.16*Math.sin(4.4*t+i*1.6)+.13*Math.cos(9*t+1.7*i)+.042*Math.sin(t*20+i);
      profile.lineTo(u,v);
    }
    profile.lineTo(1.712,.78);profile.closePath();
    const geo=new T.ExtrudeGeometry(profile,{depth:.008,bevelSize:.004,bevelThickness:.002,bevelSegments:1});
    const wave=new T.Mesh(geo,std(enamel[i],.16,.54));
    wave.rotation.y=Math.PI/2;wave.position.set(X+.111+i*.014,f,Z);lobby.add(wave);
  }
  b(.22,.064,3.68,ashDark,X+.102,3.41,Z);
  b(.036,.015,3.51,pale,X+.168,3.372,Z);
  pool(9.16,Z,2.37,4.05);
  // Thin concrete blades and a continuous reveal along the garden glazing.
  for(const x of [9.18,12.30,15.69,18.61]){
    b(.215,3.89,.32,concreteLight,x,1.985,10.37);
    b(.041,3.76,.047,champagne,x-.077,1.97,10.201);
    b(.224,.128,.339,darkMetal,x,.066,10.365);
  }
  b(9.52,.137,.34,ashDark,13.88,3.37,10.343);
  b(9.4,.023,.035,pale,13.88,3.299,10.23);
  b(9.4,.059,.296,ashLight,13.87,.824,10.348);
  for(let k=0;k<6;k++)b(9.41,.05,.053,ash,13.87,3.505+.084*k,10.48);
  // Suspended bronze hoops, brass suspension rods and frosted downlights.
  function pendant(x,z,y,r){
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3+.24;
      const xx=x+r*Math.cos(a),zz=z+r*Math.sin(a);
      tube(.006,height-y,frame,xx,f+(height+y)/2,zz,lobby,false,6);
      tube(.043,.06,darkMetal,xx,f+height-.03,zz,lobby,false,16);
    }
    for(const [dy,dr,t,m] of [[.062,0,.036,champagne],[.024,0,.038,darkMetal],[0,0,.032,pale]]){
      const hoop=new T.Mesh(new T.TorusGeometry(r+dr,t,8,64),m);
      hoop.rotation.x=Math.PI/2;hoop.position.set(x,f+y+dy,z);lobby.add(hoop);
    }
    pool(x,z,3.34,3.2);
  }
  pendant(16.28,8.07,2.84,.892);
  pendant(14.52,8.58,2.59,.55);
  pendant(12.91,7.83,3.04,.84);
  pendant(11.36,8.70,2.68,.48);
  // Wood reveals at the lift and at the end of the entrance walk.
  for(const x of [14.5,17.61]){
    const n=x<15?6:14;
    for(let i=0;i<n;i++)b(.068,3.91,.051,i%4?ash:ashDark,x+(i-(n-1)/2)*.112,2.034,2.538);
  }
  for(const x of [14.87,16.91]){
    b(.061,3.94,.09,darkMetal,x,2.036,2.551);
    b(.015,3.83,.021,pale,x-.003,2.036,2.60);
  }
  b(1.96,.133,.166,ashDark,15.904,2.676,2.531);
  b(1.92,.019,.025,pale,15.904,2.602,2.597);
  for(let i=0;i<9;i++)b(.05,3.90,.094,i%4?ash:ashLight,5.113,2.05,4.93+i*.132);
  b(.042,3.85,2.18,concreteLight,5.109,2.044,3.65);
  for(let i=0;i<4;i++)b(.046,.015,2.18,sill,5.11,.68+i*.97,3.65);
  b(.062,3.79,.036,pale,5.12,2.04,6.03);

  // A floating ash canopy carries the entry axis indoors. Individual
  // slats are geometrically deep enough to catch the warm light.
  const ceilingY=height-.137;
  b(10.38,.091,2.92,indigo,14.42,ceilingY+.025,5.27);
  for(let i=0;i<17;i++){
    const z=3.92+i*.163;
    b(10.27,.054,.086,i%4===0?ashLight:ash,14.42,ceilingY-.034,z);
  }
  for(const z of [3.84,6.70]){
    b(10.36,.064,.083,ashDark,14.42,ceilingY-.008,z);
    b(10.20,.014,.032,pale,14.42,ceilingY-.047,z);
  }
  for(const x of [9.27,19.57])b(.076,.092,2.92,indigo,x,ceilingY+.011,5.27);
  // One quieter full-length floor stripe, inlaid flush along the room's
  // edge, ties the portal, lift bank and waiting room together.
  for(const z of [3.76,6.78]){
    b(10.34,.003,.026,champagne,14.48,.002,z);
    b(10.34,.002,.117,sill,14.48,.001,z+.082*Math.sign(z-5.27));
  }
  b(8.35,.003,.052,concreteLight,15.12,.002,3.53);
  for(const x of [11.01,13.64,16.30,18.89])pool(x,5.20,3.14,3.53);


  function lightStrip(x,z,w,d,p=lobby){
    b(w+.072,.033,d+.050,frame,x,height-.018,z,p);
    b(w+.040,.020,d+.028,trim,x,height-.039,z,p);
    b(w,.016,d,pale,x,height-.052,z,p);
  }
  for(const [x,z] of [[7.18,4.28]]){
    lightStrip(x,z,1.65,.165);
  }
  // The lounge uses a shallow wood soffit and a longer uninterrupted
  // warm line. Light sources stay within the original three-light budget.
  b(2.93,.072,1.16,indigo,12.32,height-.025,.97,waiting);
  for(let j=0;j<11;j++)b(.118,.05,1.07,j%4?ash:ashLight,11.07+j*.249,height-.080,.97,waiting);
  b(2.82,.015,.034,pale,12.32,height-.116,1.52,waiting);
  pool(12.08,.71,2.79,2.41,waiting);
  const entryLights=[];
  for(const [x,z,power,range,color,y] of [
    [17.35,4.26,10.8,5.1,0xffbc81,3.09],[14.84,8.4,15,5.10,0xffc78f,2.95],
    [12.26,.88,8.85,3.65,0xffceab,3.17]
  ]){
    const light=new T.PointLight(color,power,range,1.78);
    light.position.set(x,f+y,z);lobby.add(light);
    entryLights.push(light);
  }
  // A raised lilac frieze, a few metal joints and tint variations echo Room 03.
  b(1.87,.11,.03,welt,19.28,1.32,10.49);
  b(.031,.10,3.29,welt,5.095,1.26,4.24);
  b(.031,.10,3.19,welt,5.095,1.26,8.75);
  const rugmap=tex(128,96,(ctx,w,h)=>{
    speckle(ctx,w,h,'#49444f',18);
    ctx.strokeStyle='#6f6579';ctx.globalAlpha=.62;ctx.lineWidth=2;ctx.strokeRect(4,4,w-8,h-8);
    ctx.lineWidth=1;
    for(let y=12;y<86;y+=6){ctx.beginPath();ctx.moveTo(10,y);ctx.lineTo(w-10,y);ctx.stroke();}
  });
  const rug=plane(1.68,1.32,std(0xb4a4b5,0,.97,{map:rugmap}),19.19,f+.003,4.50,lobby);
  rug.rotation.x=-Math.PI/2;
  b(1.36,.012,.08,silver,20.11,.007,4.50).rotation.y=Math.PI/2;

  // Substantial furniture: inset toe kicks, cushions with a rounded
  // profile, and ash backs. Geometry stays inside the existing blockers.
  function softBox(w,yh,d,mat,x,y,z,parent,bevel=.023){
    const r=Math.min(bevel,w/6,yh/5,d/6);
    const shape=new T.Shape();
    shape.moveTo(-w/2+r,-yh/2+r);shape.lineTo(w/2-r,-yh/2+r);
    shape.lineTo(w/2-r,yh/2-r);shape.lineTo(-w/2+r,yh/2-r);shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelSize:r,
      bevelThickness:r,bevelSegments:2,steps:1,curveSegments:1});
    geo.translate(0,0,-(d-2*r)/2);
    const piece=new T.Mesh(geo,mat);piece.position.set(x,y,z);parent.add(piece);return piece;
  }
  const wine=std(0x556c69,.03,.83,{map:weave,bumpMap:weave,bumpScale:.007});
  const seatCream=std(0x71817a,.04,.87,{map:weave,bumpMap:weave,bumpScale:.006});
  function bench(x,z,w,d,yaw,p,useWood=false){
    const a=new T.Group();a.rotation.y=yaw;a.position.set(x,f,z);p.add(a);
    const add=(w,h,d,x,y,z,m)=>box(w,h,d,m,x,y,z,a,false);
    add(w-.12,.102,d-.11,0,.058,0,darkMetal);
    add(w,.30,d-.071,0,.255,.002,ashDark);
    add(w-.042,.028,d-.03,0,.412,.004,ashLight);
    for(const i of [-1,1]){
      add(.035,.369,d-.043,i*(w/2-.019),.237,0,ash);
      add(.033,.025,d-.052,i*(w/2-.020),.060,0,champagne);
    }
    if(useWood){
      for(let i=0;i<4;i++)add(w-.018,.046,d/4-.010,0,.45,(i-1.5)*d/4,i%3?ash:ashLight);
      add(w-.21,.013,.018,0,.106,d/2-.035,honeyGlow);
    }else{
      const n=w>2?3:2,unit=(w-.065)/n;
      for(let i=0;i<n;i++){
        const q=(i-(n-1)/2)*unit;
        softBox(unit-.021,.100,d-.045,i%2?seatCream:upholstered,q,.474,0,a,.024);
        softBox(unit-.018,.301,.077,i%3?upholstered:wine,q,.667,-d*.365,a,.021);
        add(unit-.053,.017,.015,q,.492,d/2-.014,welt);
      }
      add(w-.061,.306,.035,0,.639,-d*.457,ash);
      for(const i of [-1,1])add(.036,.288,.051,i*(w/2-.055),.654,-d*.409,ashLight);
      add(w-.21,.014,.017,0,.102,d/2-.043,champagne);
    }
  }
  bench(10.83,.46,1.94,.30,Math.PI/2,waiting);
  bench(12.35,-.397,2.40,.437,0,waiting);
  bench(13.95,10.17,2.30,.51,Math.PI,lobby);
  h.shadeFloor?.(waiting,f,[[10.83,.46,.74,2.16],[12.35,-.397,2.51,.89],[12.155,.745,1.10,.90]]);
  h.shadeFloor?.(lobby,f,[[13.95,10.17,2.44,.91],[18.79,10.25,1.17,.51]]);
  h.shadeFloor?.(garden,f+.003,[[22.35,3.59,.68,.61],[22.35,5.41,.68,.61]]);
  softBox(.98,.058,.72,ashLight,12.155,f+.373,.745,waiting,.028);
  b(.62,.027,.46,ashDark,12.155,.134,.745,waiting);
  for(const x of [11.84,12.47]){
    b(.046,.33,.59,indigo,x,.168,.745,waiting);
    b(.06,.027,.51,champagne,x,.027,.745,waiting);
  }
  const paper=std(0xc5b8b0,.04,.74), bound=std(0x626679,.17,.61);
  for(const [x,z,rot,color,w,d] of [
    [12.32,.80,.16,bound,.24,.172],[11.98,.65,-.11,wine,.166,.219]
  ]){
    b(w,.021,d,color,x,.412,z,waiting).rotation.y=rot;
    b(w-.013,.006,d-.010,paper,x,.423,z,waiting).rotation.y=rot;
  }
  b(.205,.009,.017,champagne,12.08,.416,.87,waiting).rotation.y=-.39;

  function wallSign(w,hg,title,sub,x,y,z,yaw,p=lobby,ink='#ede5f2',panel='#484157'){
    const sign=label(w,hg,title,sub,ink,panel,x,f+y,z,p);
    sign.rotation.y=yaw;
    return sign;
  }

  // Entry identity is integrated into the exterior lintel, not repeated inside.
  const noticeMat=new T.MeshBasicMaterial({map:tex(512,340,(ctx,w,h)=>{
    ctx.fillStyle='#52495d';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#c6b3c8';ctx.fillRect(11,12,w-22,3);
    ctx.fillStyle='#eee2eb';ctx.font='bold 27px monospace';ctx.fillText('DEPARTMENT NOTICES',24,58);
    const cards=[[28,91,159,207,'#ddd1c8','OPEN LAB'],[216,99,120,174,'#cbbad6','SAFETY'],[367,84,114,207,'#c2c3cf','HOURS']];
    for(const [x,y,w,h,c,title] of cards){
      ctx.fillStyle='#362e49';ctx.fillRect(x+4,y+6,w,h);ctx.fillStyle=c;ctx.fillRect(x,y,w,h);
      ctx.fillStyle='#524659';ctx.font='bold 18px monospace';ctx.fillText(title,x+10,y+27);
      for(let row=0;row<6;row++)ctx.fillRect(x+10,y+53+row*17,w-(row%3)*15-22,2);
    }
  })});
  b(.061,.95,1.49,warm,14.10,2.22,.99,waiting);
  const notice=plane(1.44,.89,noticeMat,14.063,f+2.22,.99,waiting);
  notice.rotation.y=-Math.PI/2;
  // Directory is shallow and wall-backed, leaving the student flow unobstructed.
  b(1.14,.066,.47,sill,18.79,.032,10.135);
  b(1.05,.271,.37,travertine,18.79,.185,10.135);
  b(.918,1.66,.118,darkMetal,18.79,1.083,10.232);
  for(const side of [-1,1])b(.075,1.72,.131,ashLight,18.79+side*.489,1.092,10.230);
  archPanel(.91,1.21,lobby,18.79,1.27,10.168,Math.PI,(ctx,w,h)=>{
    ctx.fillStyle='#374156';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#be9786';ctx.fillRect(29,38,w-58,2.4);
    ctx.fillStyle='#eeded5';ctx.font='700 31px Arial';ctx.fillText('DIRECTORY',28,90);
    ctx.fillStyle='#f2d1bc';ctx.font='700 65px Arial';ctx.fillText('02',30,204);ctx.fillText('01',30,352);
    ctx.fillStyle='#e2dde5';ctx.font='600 29px Arial';ctx.fillText('Teaching',123,180);ctx.fillText('Computation',123,221);
    ctx.fillText('Entry',123,318);ctx.fillText('Waiting lounge',123,359);
    ctx.strokeStyle='#ada4b5';ctx.lineWidth=1.2;
    ctx.beginPath();ctx.moveTo(29,256);ctx.lineTo(w-30,256);ctx.stroke();
    ctx.fillStyle='#c3bbcd';ctx.font='400 18px Arial';ctx.fillText('AFTER HOURS · CHEMISTRY',29,455);
  },[384,512]);
  b(.89,.013,.028,pale,18.79,1.908,10.172);
  pool(18.62,9.55,1.75,1.22);

  // Blue-hour exterior: thin bronze reveals, deep indigo metal fascia,
  // stone piers and a downlit ash soffit. Preserve the full door opening.
  b(4.09,.16,3.83,greyStone,22.27,-.15,4.49,garden);
  b(2.44,.14,2.66,indigo,21.34,3.003,4.50,garden);
  b(2.46,.24,.071,darkMetal,21.35,2.969,3.197,garden);
  b(2.46,.24,.071,darkMetal,21.35,2.969,5.803,garden);
  for(let i=0;i<15;i++){
    const z=3.25+i*.178;
    b(2.29,.044,.091,i%4?ash:ashLight,21.34,2.908,z,garden);
  }
  b(.065,.252,2.68,indigo,22.55,2.97,4.50,garden);
  b(.027,.025,2.67,champagne,22.595,3.087,4.50,garden);
  b(.028,.014,2.50,honeyGlow,22.591,2.847,4.50,garden);
  for(const z of [3.28,5.73]){
    b(2.27,.016,.028,pale,21.33,2.873,z,garden);
  }
  for(const z of [3.58,5.42]){
    b(.168,2.90,.143,indigo,22.35,1.45,z,garden);
    b(.048,2.72,.029,champagne,22.438,1.48,z,garden);
    b(.219,.13,.216,concreteLight,22.35,.062,z,garden);
    b(.27,2.66,.118,ashDark,20.34,1.332,z,garden);
    b(.029,2.61,.041,pale,20.491,1.355,z,garden);
  }
  // A small sign at the far edge of the overhang stays readable from the
  // path, followed by a second, unlabelled visual frame at the door.
  archPanel(2.47,.21,garden,22.585,2.974,4.50,Math.PI/2,(ctx,w,h)=>{
    ctx.fillStyle='#2f3749';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#e7ae83';ctx.fillRect(20,151,w-40,3);
    ctx.fillStyle='#f3e0d4';ctx.textAlign='center';ctx.font='700 60px Arial';
    ctx.fillText('AFTER HOURS',w/2,111);
  });
  archPanel(1.91,.26,garden,20.317,2.92,4.50,Math.PI/2,(ctx,w,h)=>{
    ctx.fillStyle='#34384b';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#ece5df';ctx.textAlign='center';ctx.font='600 41px Arial';ctx.fillText('CHEMISTRY',w/2,94);
    ctx.fillStyle='#c4b8bd';ctx.font='500 23px Arial';ctx.fillText('TEACHING BUILDING',w/2,136);
  });
  pool(21.48,4.50,2.92,2.13,garden,.009);
  pool(22.37,3.59,1.12,.69,garden,.009);
  pool(22.37,5.41,1.12,.69,garden,.009);

  b(29,.20,18.5,std(0x60596b),21.30,-.21,17.55,garden);
  b(4.08,.11,13.95,std(0x60596b),26.25,-.18,1.33,garden);
  b(8.75,.10,1.38,greyStone,27.02,-.038,4.49,garden);
  b(1.41,.10,10.08,greyStone,30.85,-.038,9.10,garden);
  b(10.15,.10,1.64,greyStone,25.92,-.035,14.27,garden);
  // Visually connect the west exit and forecourt, without reusing its walk collider.
  // The walkable west path uses the adjacent wing's continuous pavers.
  for(const [x,z] of [[23.02,3.20],[23.02,5.77],[26.08,3.45],[26.08,5.55],[29.58,8.38],[29.58,11.91],[22.12,13.40],[17.42,13.12],[13.76,13.1]]){
    b(.095,.69,.096,frame,x,.35,z,garden);
    b(.123,.12,.123,pale,x,.735,z,garden);
    b(.145,.039,.145,frame,x,.806,z,garden);
  }

  const greenery=[],trunks=[];
  function addFoliage(x,y,z,sx,sy,sz,angle,color){
    greenery.push([x,f+y,z,sx,sy,sz,angle,color]);
  }
  function raised(x,z,w,d,tree=false,p=garden){
    b(w-.065,.10,d-.060,darkMetal,x,.043,z,p);
    b(w,.280,d,planter,x,.214,z,p);
    b(w+.07,.063,d+.07,travertine,x,.383,z,p);
    b(w-.096,.011,d-.096,soil,x,.421,z,p);
    if(p!==waiting){
      for(const zz of [z-d*.5-.005,z+d*.5+.005])
        b(w-.052,.016,.018,champagne,x,.320,zz,p);
    }
    if(tree){
      const tall=2.15+rand()*.43;
      trunks.push([x,f+.42+tall/2,z,.11,tall,.11,0,campusTreePalette.trunk[0]]);
      const pos=[x,f+.42+tall,z];
      for(let i=0;i<7;i++){
        const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),len=.21+rand()*.38;
        rod([x,pos[1]-.61,z],[x+dx*len,pos[1]+.22,z+dz*len],.031,frame,p);
        addFoliage(x+dx*len,.42+tall+rand()*.53,z+dz*len,.50+rand()*.42,.42+rand()*.38,.51+rand()*.40,a,{tree:i%4});
      }
    }else for(let i=0;i<7;i++){
      const a=i*2.39996;
      addFoliage(x+Math.cos(a)*w*.28,.46+rand()*.21,z+Math.sin(a)*d*.25,.18+rand()*.15,.14+rand()*.12,.17+rand()*.15,a,[0x6b7477,0x63776f,0x81808b][i%3]);
    }
  }
  raised(13.73,-.35,.43,.42,false,waiting);
  raised(21.42,3.12,1.57,.56);
  raised(21.42,5.85,1.57,.57);
  raised(24.64,2.56,1.88,1.37,true);
  raised(25.08,6.84,2.03,1.42,true);
  raised(13.24,12.29,2.32,1.51,true);
  raised(16.41,12.09,1.48,1.05);
  raised(19.96,12.04,2.65,1.50,true);
  raised(11.77,-2.72,2.19,1.45,true);
  // Vista beyond the waiting windows. Kept below the old lab/outside scenery.
  b(8.92,.15,3.8,std(0x6a6170),12.2,-.13,-2.96,garden);
  b(6.10,.08,.98,greyStone,12.3,-.035,-4.16,garden);
  for(const [x,z] of [[9.76,-3.35],[14.88,-3.30]])raised(x,z,1.24,.65,false);
  const foliageMap=h.leaves?.();
  const inst=(geo,parts,bark=false)=>{
    const hasTree=parts.some(part=>typeof part[7]==='object');
    const mat=hasTree||bark?flat(0xffffff):std(0xb5a9c1,.02,.95);
    if(hasTree){mat.map=foliageMap??null;mat.side=T.DoubleSide;mat.alphaTest=foliageMap ? .43 : 0;}
    const mesh=new T.InstancedMesh(geo,mat,parts.length);
    const o=new T.Object3D();
    parts.forEach(([x,y,z,sx,sy,sz,a,c],i)=>{
      o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.y=a;o.updateMatrix();
      mesh.setMatrixAt(i,o.matrix);
      mesh.setColorAt(i,new T.Color(campusTreePalette.original[c?.tree]??c));
    });
    mesh.computeBoundingSphere();g.add(mesh);return mesh;
  };
  const fullFoliage=foliageShape();
  const leaves=inst(fullFoliage,greenery);
  let lightFoliage;
  // Only the planting cards change. Keep every planter, trunk and door.
  leaves.raycast=()=>{};
  g.setHigh=high=>{
    leaves.geometry=high?fullFoliage:(lightFoliage??=foliageShape(true));
    leaves.computeBoundingSphere();
  };
  leaves.name='Entry plantings · campus foliage palette';
  const bark=inst(new T.CylinderGeometry(.59,.86,1,7),trunks,true);

  // Stylized California ornamental grasses and low agave: one mesh built
  // from tapered blade arcs, rather than a collection of small spheres.
  const bladePos=[],bladeColor=[];
  function blade(x,z,y,length,width,angle,color,bend){
    const co=Math.cos(angle),si=Math.sin(angle),tint=new T.Color(color);
    const at=(u,side)=>{
      const lead=bend*u*u;
      const r=width*(1-u*.95)*side*.5;
      return [x+lead*co-r*si,f+y+length*Math.sin(u*1.52),z+lead*si+r*co];
    };
    for(let j=0;j<4;j++){
      const u=j/4,v=(j+1)/4;
      for(const [fraction,side] of [[u,-1],[u,1],[v,1],[u,-1],[v,1],[v,-1]]){
        bladePos.push(...at(fraction,side));
        const shade=.74+.37*fraction;bladeColor.push(tint.r*shade,tint.g*shade,tint.b*shade);
      }
    }
  }
  for(const [x,z,w] of [[21.42,3.12,1.57],[21.42,5.85,1.57],[25.08,6.84,1.89],[19.96,12.04,2.50]]){
    for(const q of [-.35,-.11,.14,.36]){
      const x0=x+q*w,z0=z+(rand()-.5)*.15;
      for(let j=0;j<8;j++){
        const a=j*2.39996;
        blade(x0,z0,.424,.18+rand()*.24,.020+rand()*.031,a,[0x81877d,0x9e9c7c,0x787b85][j%3],.122+rand()*.107);
      }
    }
  }
  for(const [x,z] of [[24.18,2.37],[13.82,12.04],[20.86,12.12]]){
    for(let j=0;j<9;j++){
      const a=j*2.39996;
      blade(x,z,.426,.15+rand()*.30,.095,a,[0x8d9d9a,0x698484,0x789795][j%3],.10+rand()*.28);
    }
  }
  // Fluted pots of broad-leaved strelitzia at the window piers.
  for(const [x,z,scale] of [[10.11,9.87,.94],[16.10,9.85,1.15],[12.23,9.99,.72]]){
    tube(.32,.59,travertine,x,f+.32,z,lobby,false,32,.23);
    tube(.304,.022,soil,x,f+.623,z,lobby,false,32);
    tube(.242,.047,darkMetal,x,f+.026,z,lobby,false,24);
    for(let j=0;j<21;j++){
      const angle=j*2.40,dx=Math.cos(angle),dz=Math.sin(angle);
      const height=scale*(.41+rand()*.89),reach=scale*(.24+rand()*.39);
      const green=new T.Color([0x486b41,0x54804b,0x246051,0x376648][j%4]);
      const at=(u,side)=>{
        const curve=reach*(.09+u*u),fold=.14*Math.sin(Math.PI*u);
        const w=side*(.007+fold);
        return [x+dx*curve-w*dz,f+.622+height*(1.46*u-.55*u**4)-Math.abs(side)*fold*.39,z+dz*curve+w*dx];
      };
      for(let i=0;i<8;i++)for(let side of [-1,1]){
        for(const [v,s] of [[i,0],[i,side],[i+1,side],[i,0],[i+1,side],[i+1,0]]){
          bladePos.push(...at(v/8,s));
          const k=(.34+.13*v)*(side>0?1:.68);
          bladeColor.push(green.r*k,green.g*k,green.b*k);
        }
      }
    }
    h.shadeFloor?.(lobby,f+.002,[[x,z,1.15,.98]]);
  }
  const blades=new T.BufferGeometry();
  blades.setAttribute('position',new T.Float32BufferAttribute(bladePos,3));
  blades.setAttribute('color',new T.Float32BufferAttribute(bladeColor,3));blades.computeVertexNormals();
  garden.add(new T.Mesh(blades,std(0xbcbed1,.035,.86,{vertexColors:true,side:T.DoubleSide})));

  // Batch opaque, stationary geometry by material and bay. No exterior
  // transparency or movable circulation mesh gets rendered out of order.
  function batchOpaque(bay){
    const batches=new Map();
    bay.updateMatrixWorld(true);
    const inverse=bay.matrixWorld.clone().invert();
    bay.traverse(m=>{
      if(!m.isMesh||m.isInstancedMesh||m.material.transparent||Array.isArray(m.material)||!m.geometry.index)return;
      const key=m.material;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(m);
    });
    for(const [material,parts] of batches){
      if(parts.length<3)continue;
      const transformed=parts.map(m=>m.geometry.clone().applyMatrix4(inverse.clone().multiply(m.matrixWorld)));
      const geom=mergeGeometries(transformed,false);
      for(const p of transformed)p.dispose();
      if(!geom)continue;
      geom.computeBoundingSphere();
      for(const m of parts)m.removeFromParent();
      const batched=new T.Mesh(geom,material);
      batched.name='Static entry details';
      bay.add(batched);
    }
  }
  for(const bay of [lobby,waiting,garden])batchOpaque(bay);
  const doorLight=entryLights[0];
  const originalDoorLight={position:doorLight.position.clone(),intensity:doorLight.intensity,
    distance:doorLight.distance,color:doorLight.color.clone()};
  const leafColor=new T.Color();
  g.setLighting=mode=>{
    const day=mode==='daylight';
    if(pane.uniforms?.entryClarity) pane.uniforms.entryClarity.value=day?1:0;
    else pane.opacity=day?.045:.103;
    poolMat.opacity=day?.035:.235;
    greyStone.color.setHex(day?0xa99b86:0x817887);
    if(day){
      doorLight.position.set(20.73,f+3.34,4.49);
      doorLight.intensity=21;
      doorLight.distance=6.5;
      doorLight.color.setHex(0xffdbac);
    }else{
      doorLight.position.copy(originalDoorLight.position);
      doorLight.intensity=originalDoorLight.intensity;
      doorLight.distance=originalDoorLight.distance;
      doorLight.color.copy(originalDoorLight.color);
    }
    const palette=day?campusTreePalette.daylight:campusTreePalette.original;
    greenery.forEach((part,i)=>{
      const c=part[7];
      if(c?.tree!==undefined)leaves.setColorAt(i,leafColor.set(palette[c.tree]));
    });
    leaves.instanceColor.needsUpdate=true;
    leafColor.set(campusTreePalette.trunk[day?1:0]);
    for(let i=0;i<bark.count;i++)bark.setColorAt(i,leafColor);
    bark.instanceColor.needsUpdate=true;
  };
  return g;
}
