import {stockSpace} from './stock-space.js?v=2';
import {stockFinish} from './reagent-finish.js?v=1';
import {labPacket} from './spinach.js?v=188';
import * as T from './vendor/three.module.min.js';
import {axis,start,rackDepth,levels,extension,ironTags} from './stock-catalog.js?v=187';

export const sampleHatch=Object.freeze({
  z:axis-1.24,lo:-1.43,divider:-.539,hi:.375,wasteZ:-1.00,
  width:1.805,sill:1.025,head:2.02
});

// A real aperture in the east wall. The inactive infill is the original
// wall material, so neither the cabinet nor its contents appear in Guided.
export function eastWall({world,box},wall,trim){
  const panel=(l,r,y,h,m,d,x,parent)=>box(d,h,r-l,m,x,y,(l+r)/2,parent,false);
  const infill=new T.Group(),exitPanel=new T.Group();world.add(infill,exitPanel);
  const gate=[3.71,4.89];
  const {lo,divider,hi,sill,head}=sampleHatch;
  // Split only the fixed panel next to the cabinet. The reagents aperture
  // and the separate lab door keep their own independent infills.
  const hatchPanel=new T.Group(),wasteHatchPanel=new T.Group();
  hatchPanel.name='Guided sample hatch cover';wasteHatchPanel.name='Guided waste hatch cover';
  // These are mode-dependent wall covers, not fixed wall geometry.
  // The encompassing infill is excluded from the static world merge.
  // Root-level covers would get welded into the permanent east wall.
  infill.add(hatchPanel,wasteHatchPanel);
  Object.assign(infill.userData,{hatchPanel,wasteHatchPanel});
  panel(lo,hi,(sill-.075)/2,sill+.075,wall,.15,5.09,world);
  panel(lo,hi,(4.675+head)/2,4.675-head,wall,.15,5.09,world);
  panel(lo,hi,.08,.14,trim,.16,5.09*.981,world);
  panel(divider,hi,(sill+head)/2,head-sill,wall,.15,5.09,hatchPanel);
  panel(lo,divider,(sill+head)/2,head-sill,wall,.15,5.09,wasteHatchPanel);
  // The two evacuation drills fit a glazed observation bay beside Room 03.
  // Keep this one solid panel intact for all other views and collision tests.
  const labWall=new T.Group();world.add(labWall);
  Object.assign(infill.userData,{exitPanel,labWall});
  for(const [l,r,parent] of [[-2.785,lo,world],[hi,axis-.7,world],[axis+.7,gate[0],world],[gate[1],8.545,labWall],[axis-.7,axis+.7,infill]]){
    panel(l,r,2.3,4.75,wall,.15,5.09,parent);
    panel(l,r,.08,.14,trim,.16,5.09*.981,parent);
  }
  panel(axis-.7,axis+.7,3.6375,2.075,wall,.15,5.09,world);
  panel(...gate,1.35,2.70,wall,.15,5.09,exitPanel);
  panel(...gate,3.6875,1.975,wall,.15,5.09,world);
  panel(...gate,.08,.14,trim,.16,5.09*.981,exitPanel);
  return infill;
}
export function buildStore(h,data,stock,infill){
  const {world,box,std,flat,plane,tex,steel,silver,darkSteel}=h;
  function group(parent,x=0,y=0,z=0,angle=0){
    const g=new T.Group();g.position.set(x,y,z);g.rotation.y=angle;parent.add(g);return g;
  }
  const facade=group(world,4.98,0,axis,-Math.PI/2),hand=group(world);
  hand.visible=facade.visible=false;
  const paint=std(0x746d84,.24,.58),trim=std(0x494654,.36,.54);
  const lit=c=>flat(c,{toneMapped:false});
  const cool=lit(0xc8cfed),warm=lit(0xe9c59e);
  const light=lit(0xe2ceaf),lav=lit(0xc7b5db),ink=lit(0x292637);
  const block=(g,m,w,h,d,x,y,z)=>box(w,h,d,m,x,y,z,g,false);
  function print(g,w,h,x,y,z,pixels=384){
    const map=tex(pixels,Math.round(pixels*h/w),()=>{});
    const plate=plane(w,h,flat(0xffffff,{map,toneMapped:false}),x,y,z,g);
    return (title,sub='',bg='#353143',fg='#f3ecde',paired=false)=>{
      const c=map.image.getContext('2d'),W=map.image.width,H=map.image.height;
      c.fillStyle=bg;c.fillRect(0,0,W,H);c.textAlign='center';c.fillStyle=fg;
      c.font='600 '+H*(sub ? .40 : .62)+'px sans-serif';
      c.fillText(title,W/2,H*(sub ? .43 : .72),W*.89);
      if(sub){
        if(!paired)c.font='600 '+H*.28+'px monospace';
        c.fillText(sub,W/2,H*.89,W*.92);
      }
      map.needsUpdate=true;return plate;
    };
  }
  // Recessed twin doors and a narrow pass-through tray next to the jamb.
  for(const side of [-1,1]){
    block(facade,trim,.092,2.68,.36,side*.704,1.34,.015);
    block(facade,steel,.016,2.61,.018,side*.669,1.305,.20);
  }
  block(facade,trim,1.50,.23,.34,0,2.555,.03);
  block(facade,lav,1.31,.013,.012,0,2.441,.205);
  print(facade,1.12,.173,0,2.552,.204)('R E A G E N T S');
  block(facade,darkSteel,1.39,.035,.42,0,.001,.025);
  const doors=[-1,1].map(side=>{
    const d=group(facade,side*.65,0,.126);
    block(d,paint,.646,2.42,.062,-side*.324,1.22,0);
    block(d,trim,.492,.814,.02,-side*.32,1.809,.04);
    block(d,ink,.444,.758,.018,-side*.32,1.81,.056);
    for(let i=0;i<10;i++)block(d,i%3?trim:paint,.017,.747,.015,-side*(.133+i*.042),1.81,.069);
    for(const y of [.958,1.312])block(d,darkSteel,.028,.029,.085,-side*.559,y,.076);
    block(d,silver,.036,.391,.042,-side*.559,1.135,.12);
    for(let i=0;i<4;i++)block(d,trim,.31,.016,.018,-side*.324,.225+i*.052,.037);
    return d;
  });
  const space=stockSpace(h,facade,doors,hand);
  const station=group(facade,.94,0,.02);
  block(station,trim,.381,.586,.066,0,1.27,0);
  block(station,steel,.379,.048,.31,0,1.01,.124);
  block(station,ink,.326,.015,.262,0,1.041,.129);
  print(station,.35,.088,0,1.508,.038)('TRAY   /   01');
  block(station,light,.319,.009,.011,0,1.453,.042);
  const tint=['#dec4e7','#c6c6e8','#a9ccc6','#dccfb6','#d2bdbf','#c3d3e0','#e4b797','#c9d5b2'];
  const glass=[std(0x423744,.16,.22),std(0x6b4841,.22,.3),std(0x354554,.26,.26)];
  const cap=std(0x272634,.08,.48);
  const shape=new T.LatheGeometry([[0,0],[.085,0],[.094,.012],[.094,.186],[.09,.202],[.077,.216],[.055,.228],[.055,.254],[0,.254]].map(p=>new T.Vector2(...p)),24);
  const solidShape=new T.CylinderGeometry(.094,.094,.188,32);
  const lid=new T.CylinderGeometry(.064,.064,.056,24);
  const wrap=new T.CylinderGeometry(.095,.095,.112,24,1,true,-1.32,2.64);
  const shadow=lit(0x242230);
  // Distant shelf stock has the same printed map, material, silhouette
  // profile and hit proxy. Reuse the original turned vertices (including
  // translated bodies and grain surfaces), indexing fewer radial slices.
  const distant=new WeakMap();
  function coarse(source){
    if(distant.has(source))return distant.get(source);
    const p=source.parameters;
    let geometry=source;
    if(source.type==='LatheGeometry'){
      const stride=p.points.length,step=p.segments>=80?8:2;
      geometry=new T.BufferGeometry();
      for(const [key,value] of Object.entries(source.attributes))geometry.setAttribute(key,value);
      const index=[];
      for(let i=0;i<p.segments;i+=step)for(let j=0;j<stride-1;j++){
        const a=i*stride+j,b=Math.min(i+step,p.segments)*stride+j;
        index.push(a,b,a+1,b+1,a+1,b);
      }
      geometry.setIndex(index);
    }else if(source.type==='CylinderGeometry'){
      geometry=new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,12,p.heightSegments,p.openEnded,p.thetaStart,p.thetaLength);
    }
    distant.set(source,geometry);
    return geometry;
  }
  let finishing=null,stockFinishCache;
  const refreshers=[];
  function setHigh(on){
    if(!!finishing===on)return;
    finishing=on?(stockFinishCache??=stockFinish()):null;
    for(const refresh of refreshers)refresh();
  }
  function bottle(parent,x,y,z){
    const g=group(parent,x,y,z);
    const body=h.put(shape,glass[0],0,0,0,g,false);
    const cover=h.put(lid,cap,0,.263,0,g,false);
    const map=tex(384,180,()=>{});
    const paper=h.put(wrap,flat(0xffffff,{map,toneMapped:false}),0,.115,0,g,false);
    const standard=g.children.slice();
    let id,packet,current,strip,originals;
    function distance(far){
      if(!current||current.bag||far===!!originals)return;
      if(far){
        originals=g.children.filter(m=>m===body||m===cover||m===paper||m.name==='Stock contents').map(m=>[m,m.geometry]);
        for(const [mesh,geometry] of originals)mesh.geometry=coarse(geometry);
      }else{
        for(const [mesh,geometry] of originals)mesh.geometry=geometry;
        originals=null;
      }
    }
    refreshers.push(()=>{if(current&&!current.bag)set(current,0,true);});
    function set(item,pending=0,force=false){
      if(!force&&item.id===id&&!item.bag)return;
      distance(false);
      current=item;
      if(strip){strip();strip=null;}
      if(item.bag){
        packet??=labPacket(h,g);
        packet(stock.leaves-pending);
        for(const obj of standard)obj.visible=false;
        id=item.id;return;
      }
      if(packet&&id!==item.id){
        packet(null);
        for(const obj of standard)obj.visible=true;
      }
      id=item.id;body.material=glass[item.shelf?item.shelf.index%3:0];
      const c=map.image.getContext('2d');
      c.fillStyle='#e8e2d7';c.fillRect(0,0,384,180);
      const premix=item.name==='Ethanol 50% (v/v)',solid=item.name==='Curcumin'||!!ironTags[item.name];
      body.geometry=solid?solidShape:shape;
      body.position.y=solid?.094:0;
      cover.scale.set(solid?1.50:1,solid?.62:1,solid?1.50:1);
      cover.position.y=solid?.202:.263;
      c.fillStyle=!item.shelf?'#cdbde3':premix?'#97ddcd':solid?'#f5c66c':tint[item.shelf.index%8];c.fillRect(0,0,384,52);
      c.textAlign='center';c.fillStyle='#403749';c.font='bold 31px monospace';
      if(item.shelf)c.fillText(item.shelf.code+'  /  '+(item.slot+1),192,38,240);
      const lines=item.name==='Fe standard'?item.label.split(' '):ironTags[item.name]||
        [premix?'Ethanol':item.name==='Water'?item.label:item.name,premix?'50% v/v':solid?'SOLID':item.name==='Ethanol'?'100%':item.liquid?'LIQUID':'SEALED'];
      c.font='bold '+(lines.length===3?34:41)+'px sans-serif';
      lines.forEach((line,i)=>c.fillText(line,192,lines.length===3?86+39*i:103+49*i,253));
      if(finishing){
        // Print on the existing label, keeping every line and shelf code.
        c.fillStyle='#403749aa';c.fillRect(0,51,384,2);
        c.fillRect(30,171,324,1);
        const roll=c.createLinearGradient(0,0,384,0);
        for(const [at,col] of [[0,'#3127396b'],[.19,'#42355011'],[.52,'#ffffff0b'],[.82,'#3127390e'],[1,'#31273969']])
          roll.addColorStop(at,col);
        c.fillStyle=roll;c.fillRect(0,0,384,180);
        strip=finishing.dress(item,body,cover,paper,solid);
      }
      map.needsUpdate=true;
    }
    return {g,cover,set,distance};
  }
  let tip;
  function tilt(mouth,reach,upright=false,pending=0){tip=mouth?{mouth,reach,upright,pending}:null;}
  const carried=bottle(hand,0,0,0),parked=bottle(station,0,1.05,.139);
  hand.traverse(o=>{o.raycast=()=>{};});
  // One reusable model per concurrent placement. Keep labels, contact
  // geometry and the item's shelf identity on the same live group.
  const staged=group(world),models=[];
  function placeModels(){
    let n=0;
    for(const {item,x,y,z,angle} of stock.occupied()){
      const model=models[n]??(models[n]=bottle(staged,0,0,0));
      model.set(item);
      model.g.position.set(x,y,z);model.g.rotation.set(0,angle,0);
      model.cover.visible=!item.bag;
      model.g.userData.reagent=item;
      model.g.visible=true;
      n++;
    }
    for(;n<models.length;n++)models[n].g.visible=false;
  }
  // During dispensing the staged bottle itself tips above the vessel.
  // The open powder rig similarly borrows its source's position.
  let pouring;
  function restoreBottle(){
    if(pouring){placeModels();pouring=null;}
  }
  function borrow(name,mouth){
    const model=models.find(m=>m.g.visible&&m.g.userData.reagent?.name===name);
    if(!model)return;
    pouring=model;
    if(!mouth){model.g.visible=false;return;}
    if(mouth===true){model.cover.visible=false;return;}
    model.cover.visible=false;
    model.g.rotation.set(0,0,1.96);
    model.g.position.copy(mouth).add(new T.Vector3(0,.21,0)).sub(new T.Vector3(0,.254,0).applyQuaternion(model.g.quaternion));
  }
  function target(parent,x,y,z,w,h,d){
    const obj=block(parent,ink,w,h,d,x,y,z);
    obj.visible=false;return obj;
  }
  const front=target(facade,0,1.24,.08,1.48,2.49,.28);
  const tray=target(station,0,1.25,.137,.396,.635,.36);
  // Preparation hatch to the left of the reagent doors from Room 03.
  // The adjoining cabinet keeps its independent pass-through tray.
  // Each bay is also the return target when its bottle is away.
  const pickup=group(facade,-1.24,0,.06);
  pickup.name='Room 03 sample handoff';
  // A single shop-built frame contains two physically separate bays.
  // The sample side keeps its original origin, animation, and ray targets.
  const wasteFrame=group(facade,pickup.position.x,0,pickup.position.z);wasteFrame.name='Waste-side hatch frame';
  const {z,lo,divider,hi,sill,head}=sampleHatch;
  const frameY=(sill+head)/2,frameH=head-sill;
  const reflectionMap=tex(128,96,(g,w,h)=>{
    // Only a fine reflection wash over a clear view into Prep.
    const wash=g.createLinearGradient(0,0,24,h);
    wash.addColorStop(0,'#e8e5f0');wash.addColorStop(.64,'#c2bbce');wash.addColorStop(1,'#cdb3aa');
    g.fillStyle=wash;g.fillRect(0,0,w,h);
    let seed=97;g.globalAlpha=.034;
    for(let i=0;i<1450;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      g.fillStyle=seed&16?'#fff4eb':'#716176';
      g.fillRect(seed%w,(seed>>>11)%h,1+((seed>>>20)%2),1);
    }
    g.globalAlpha=1;
  });
  const pane=flat(0xffffff,{map:reflectionMap,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  const gleam=flat(0xe4ddef,{transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  function bay(l,r,group,outer){
    const x=(l+r)/2-z,w=r-l;
    const railY=group===pickup?1.39:1.446, glassY=railY+.021;
    for(const y of [sill-.022,head+.023]){
      block(group,trim,w+.023,.047,.209,x,y,-.104);
      block(group,steel,w+.023,.016,.041,x,y,.014);
    }
    // No glass below the transom: the lower bays pass trays hand to hand.
    block(group,trim,w,.038,.222,x,railY,-.096);
    block(group,steel,w,.012,.032,x,railY,.032);
    const glass=plane(w-.047,head-glassY,pane,x,(head+glassY)/2,-.165,group);
    glass.name=group===pickup?'Sample-side clear glazing':'Waste-side clear glazing';
    // A small off-centre glint keeps the glass legible without obscuring
    // the room or cutting across either lower handoff.
    const glint=plane(.012,head-glassY-.026,gleam,x+(w*.37),(head+glassY)/2,-.160,group);
    glint.rotation.z=-.075;
    block(group,steel,.029,frameH,.061,outer-z,frameY,.023);
    block(group,trim,.032,frameH,.215,outer-z,frameY,-.084);
  }
  bay(divider,hi,pickup,hi);bay(lo,divider,wasteFrame,lo);
  // The center post is deep enough to keep the sample shutter and the
  // left-hand tray visually separate, without a freestanding obstacle.
  block(pickup,trim,.057,frameH+.08,.313,divider-z,frameY,-.061);
  block(pickup,steel,.038,frameH,.039,divider-z,frameY,.108);
  // In the Guided pickup insert there is no live prep room beyond the
  // frame. Show a small recessed backing only for that camera shot.
  const insert=block(pickup,lit(0x59516b),.876,frameH,.012,0,frameY,-.204);
  block(pickup,steel,.91,.05,.285,0,1.035,.12);
  block(pickup,ink,.87,.012,.263,0,1.066,.12);
  print(pickup,.63,.09,0,1.656,.026)('Sample Pickup','','#cdbde3','#292637');
  const pickups=data.samples.map(item=>{
    const width=.88/data.samples.length,x=(item.slot+.5)*width-.44;
    const model=bottle(pickup,x,1.072,.139);
    model.set(item);
    const tag=print(pickup,width-.02,.108,x,1.00,.266)(item.label);
    // Sliding shutter over a recessed dispatch port. The original wall
    // masks the jar behind the opening. No second sample is spawned.
    block(pickup,ink,width-.014,.022,.145,x,1.068,-.052);
    const cover=block(pickup,paint,width-.02,.284,.008,x,1.218,.032);
    block(pickup,steel,width-.008,.012,.012,x,1.37,.033);
    const hit=target(pickup,x,1.25,.125,width,.62,.30);
    hit.userData.sample=item;
    let status,away=false,t=0,last,waiting=false;
    const point=new T.Vector3();
    function update(free,camera,now,reduced){
      const next=stock.dispatch(item),home=stock.present(item);
      const request=next==='issued',show=request&&home;
      // A paused notebook reserves the sample without collecting it or
      // replaying a new delivery on resume. Restores begin at rest, too.
      const snap=reduced||!free||!status||next==='paused'||status==='paused';
      // If the last cleanup action was the return itself, the record may
      // already be filed by this frame. Collect that same returned jar.
      if(!home||snap){
        t=show?1:0;waiting=false;
      }else if(away){
        t=1;waiting=false;
      }else if(next!==status){
        // Let a new arrival play when the player first faces the hatch.
        // Never queue an unseen outgoing sample for a later experiment.
        waiting=request&&t===0;
      }
      status=next;away=!home;
      tag.visible=free&&(request||stock.hand===item);
      if(waiting){
        point.set(x,1.19,.14);pickup.localToWorld(point).project(camera);
        if(point.z>-1&&point.z<1&&Math.abs(point.x)<1&&Math.abs(point.y)<1)waiting=false;
      }
      const dt=last==null?0:Math.min(.15,Math.max(0,(now-last)/1000));
      last=now;
      if(!waiting)t=T.MathUtils.clamp(t+(show?dt:-dt)/.95,0,1);
      const travel=T.MathUtils.smoothstep(t,.24,.76);
      const open=T.MathUtils.smoothstep(t,0,.24)-T.MathUtils.smoothstep(t,.76,1);
      cover.scale.y=1-.98*open;
      cover.position.y=1.218+.139*open;
      model.g.position.z=-.091+.23*travel;
      model.g.visible=free&&home&&travel>0;
      if(model.g.visible&&item.bag)model.set(item);
      return !waiting&&t!==(show?1:0);
    }
    return {hit,item,update};
  });
  // Pool shelf bays. Each bay's fixed joinery is one instanced draw.
  const cube=new T.BoxGeometry(),finish=std(0xffffff,.08,.78);
  const interiors=new Map();
  // Build each interior on first use. Only one can be mounted or picked.
  // All share the same facade, hinge pivots, inventory, tray and hand.
  function interior({count,long,rowX,rackCentre,rackWidth,wallHalf}){
    // Four pairs use two eye-level tiers with a clear opening below.
    const decks=count===4?[1.77,1.26]:levels;
    const boards=long?[.57,1.31,1.76,2.15]:[...decks,2.15];
    const [linerHeight,linerY]=count===4?[.89,1.705]:[1.59,1.36];
    const hall=new T.Group(),surfaces=[],handles=[];
    // The liner and the rails lengthen as one
    // with the moving back and the door stays fixed to the original frame.
    const shell=group(hall,0,0,axis);
    function bay(index){
      const g=group(shell,rowX(index)),parts=[],targets=[];
      function piece(c,w,h,d,x,y,z){parts.push([c,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z)]);}
      // One thin open rack on either side of the clear centre. The long
      // dimension (Z), edge lighting, front lip and print all cross the path.
      const modules=[-1,1].flatMap(side=>[0,1].map(bank=>({side,bank,z:side*(rackCentre+bank*rackWidth)})));
      for(const {z} of modules){
        piece(0x514c61,rackDepth,.15,rackWidth,0,.077,z);
        piece(0x716a7f,rackDepth,.40,rackWidth,0,.361,z);
        piece(0x92879e,.024,.024,.21,-.185,.443,z);
        for(const d of [-1,1]){
          const post=z+d*(rackWidth/2-.021);
          piece(0x625c72,.038,2.21,.042,.145,1.22,post);
          piece(0x998faa,.03,2.21,.033,-.143,1.22,post);
        }
        // Recessed liners separate adjacent tiers from the bottles behind.
        if(!long)piece(0x524e63,.021,linerHeight,rackWidth-.062,.177,linerY,z);
        for(const y of boards){
          piece(0x9e96b0,rackDepth,.044,rackWidth,0,y,z);
          piece(0x4c465e,.019,.051,rackWidth,-.181,y,z);
          piece(0x786d88,.021,.052,rackWidth,.161,y+.029,z);
        }
        piece(0x534e63,rackDepth,.167,rackWidth,0,2.254,z);
        block(g,cool,.023,.012,rackWidth-.07,-.122,2.121,z);
      }
      const mesh=new T.InstancedMesh(cube,finish,parts.length);
      parts.forEach(([c,m],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
      g.add(mesh);
      const faces=modules.map(({side,bank,z})=>{
        const face=group(g,0,0,z,-Math.PI/2);
        // One unlit contact layer per rack face, including the vacant
        // pads. No change to the label or the bottle pick volumes.
        const pads=[],p=cube.attributes.position;
        const heights=long?[1.783,1.333]:decks.map(y=>y+.023);
        for(const y of heights)for(let i=0;i<(long?2:4);i++){
          const x=long?(i? .231:-.231):(i-1.5)*.356;
          for(const j of cube.index.array)pads.push(
            x+p.getX(j)*(long?.31:.268),y+p.getY(j)*(long?.009:.008),.027+p.getZ(j)*(long?.145:.144));
        }
        const layer=new T.BufferGeometry();
        layer.setAttribute('position',new T.Float32BufferAttribute(pads,3));
        const contact=new T.Mesh(layer,shadow);
        contact.raycast=()=>{};
        face.add(contact);
        if(long){
          const name=print(face,rackWidth-.02,.156,0,2.254,.186,512);
          const header=target(face,0,2.253,.192,rackWidth,.24,.06);
          targets.push(header);
          const slots=Array.from({length:4},(_,i)=>{
            const x=i%2?.231:-.231,y=i<2?1.783:1.333;
            const make=()=>bottle(face,x,y,0);
            const mark=block(face,lav,.29,.009,.01,x,y+.028,.218);
            const hit=target(face,x,y+.134,.064,.38,.406,.315);
            const tag=print(face,.359,.081,x,y-.022,.221,320);
            const ring=block(face,light,.367,.093,.007,x,y-.022,.216);
            targets.push(hit);
            return {hit,make,mark,tag,ring};
          });
          return {face,side,bank,header,name,tiers:[slots]};
        }
        // Keep the tier range at the inside edge, visible through the gap.
        const range=print(face,.45,.155,-side*.521,2.254,.186,256);
        const name=print(face,1.026,.155,side*.227,2.254,.186,512);
        const header=target(face,0,2.253,.192,rackWidth,.204,.055);
        targets.push(header);
        const tiers=decks.map(height=>{
          const deck=group(face,0,height+.023,0);
          return Array.from({length:4},(_,i)=>{
            const x=(i-1.5)*.356;
            const make=()=>bottle(deck,x,0,0);
            const mark=block(deck,lav,.255,.008,.012,x,.029,.185);
            // Labels sit in front of the bottles. Give them their own
            // pick plane so a low label never selects the tier below it.
            const hit=target(deck,x,.122,.018,.336,.335,.114);
            const caption=target(deck,x,-.027,.211,.344,.094,.006);
            const tag=print(deck,.344,.094,x,-.027,.211,360);
            const ring=block(deck,light,.353,.105,.007,x,-.027,.206);
            targets.push(hit,caption);
            return {hit,caption,make,mark,tag,ring};
          });
        });
        return {face,side,bank,header,name,range,tiers};
      });
      return {g,faces,index,targets};
    }
    // A recessed end panel with a brass pull and slotted vents. This
    // single rigid part travels from the hinges to the last bay. Its wide
    // side flanges cover the growing cabinet without stretching the pull.
    const back=group(hall,start,0,axis,-Math.PI/2);
    back.name='Sliding cabinet back';
    block(back,trim,2*wallHalf+.08,2.52,.063,0,1.22,-.032);
    block(back,paint,1.106,2.29,.034,0,1.225,.018);
    for(const s of [-1,1]){
      block(back,silver,.018,2.28,.022,s*.567,1.22,.026);
      block(back,darkSteel,.051,.094,.067,s*.179,1.385,.064);
      block(back,steel,.92,.023,.025,0,1.46+s*.67,.045);
    }
    block(back,warm,.409,.039,.044,0,1.385,.104);
    for(let n=0;n<5;n++)block(back,trim,.353,.017,.021,0,1.987-n*.044,.04);
    const badge=block(back,lav,.109,.109,.016,0,1.631,.047);
    badge.rotation.z=Math.PI/4;
    // Overlapping slide rails run from the fixed hinge sockets to the
    // moving back. Their sliding ends give the viewer a second depth cue.
    const rails=group(shell,start),liner=space.lining.rails(count);
    rails.name='Cabinet runners';
    block(rails,trim,1,.08,2*wallHalf,.5,-.052,0);
    block(rails,trim,1,.10,2*wallHalf,.5,2.49,0);
    for(const s of [-1,1]){
      block(rails,liner,1,2.5,.06,.5,1.22,s*wallHalf);
      for(const y of [.008,2.415]){
        block(rails,steel,1,.035,.047,.5,y,s*.625);
        block(rails,y>1?light:lav,1,.009,.014,.5,y-.013,s*.599);
      }
      block(hall,trim,.65,2.47,.076,5.32,1.22,axis+s*.692);
      block(hall,space.lining.jamb,.036,2.47,wallHalf-.65,start-.025,1.22,axis+s*(wallHalf+.65)/2);
      for(const y of [.08,2.415])block(hall,steel,.63,.047,.162,5.32,y,axis+s*.565);
    }
    block(hall,trim,.69,.08,1.406,5.30,-.052,axis);
    block(hall,trim,.69,.112,1.406,5.30,2.496,axis);
    const exit=group(hall,5.561,2.321,axis,Math.PI/2);
    block(exit,trim,.72,.198,.04,0,.043,-.021);
    block(exit,light,.58,.009,.034,0,-.055,-.024);
    print(exit,.67,.124,0,0,0)('LAB');
    // The LAB lintel and the clear walk-through beneath it share a target.
    const exitHit=target(exit,0,-1.095,0,1.19,2.41,.04);
    exitHit.userData.exit=true;
    let section=-1,built=0;
    function loadSection(rear,warm){
      if(section!==data.section){
        section=data.section;built=0;
        surfaces.length=0;surfaces.push(exitHit);
      }
      // Avoid allocating and printing every bay on the first hinge frame.
      while(built<data.count&&(built<warm||rowX(built)-.23<rear)){
        const i=built++;
        const b=handles[i]??(handles[i]=bay(i));
        for(const {face,side,bank,header,name,range,tiers} of b.faces){
          const rows=tiers.map((_,t)=>data.at(i,side,t,bank)).filter(Boolean);
          face.visible=!!rows.length;
          header.userData={shelf:rows[0]};
          if(long&&rows.length){
            const shelf=rows[0];
            name(shelf.code+'  /  '+shelf.category,'',tint[shelf.index%8],'#292639');
          }else if(rows.length){
            const tintColor=tint[(rows[0].index+2*i)%8];
            const categories=[...new Set(rows.map(r=>r.category))];
            const split=Math.ceil(categories.length/2);
            range(rows[0].code+(rows.length>1?'–'+rows.at(-1).code:''),'',tintColor,'#292639');
            name(categories.slice(0,split).join(' · '),categories.slice(split).join(' · '),'#353143',tintColor,true);
          }
          tiers.forEach((slots,t)=>slots.forEach((slot,k)=>{
            const {hit,caption,tag}=slot;
            const item=rows[t]?.items[k];hit.userData={item};
            if(caption)caption.userData={label:item};
            const label=item?.name==='Ethanol 50% (v/v)'?'Ethanol 50%':item?.label||item?.name||'';
            const space=(!long||item?.name==='Fe standard')&&!label.startsWith('Ethanol ')&&label.length>11?label.indexOf(' '):-1;
            const top=space>0?label.slice(0,space):label,sub=space>0?label.slice(space+1):'';
            tag(top,sub,'#302c3b',item?.name==='Curcumin'?'#f5c66c':item?.name==='Ethanol 50% (v/v)'?'#97ddcd':tint[(rows[t]?.index??0)%8],true).visible=!!item;
            if(item)(slot.model??=slot.make()).set(item);
          }));
        }
        surfaces.push(...b.targets.filter(o=>o.userData.item||o.userData.label||o.userData.shelf));
      }
    }
    return {hall,surfaces,extend(rear,width,focus,camera,phase){
      back.position.x=rear;
      shell.scale.z=width;
      rails.scale.x=Math.max(.0001,rear-start);
      // Spread first-use canvas printing over the slide, before each bank
      // comes into view. A skipped frame still populates every visible slot.
      loadSection(rear,Math.floor(count*T.MathUtils.smoothstep(phase,.14,.79)));
      for(const b of handles)b.g.visible=rowX(b.index)-.23<rear;
      for(const b of handles)if(b?.g.visible)for(const f of b.faces)if(f.face.visible){
        for(const slots of f.tiers)for(const {model,hit,mark,ring} of slots){
          const item=hit.userData.item;
          if(model){
            model.g.visible=!!item&&stock.present(item);
            if(model.g.visible)model.distance(Math.abs(camera.position.x-rowX(b.index))>3.45);
          }
          mark.visible=!!item&&item===stock.hand;
          ring.visible=!!item&&item===focus;
        }
      }
    }};
  }
  let active=null;
  // Show only the shared pickup ledge for the guided leaf collection.
  // Its stock bottles, bay labels and hit testing stay Lab-only.
  const ledgeHome=pickup.position.clone();
  let guidedPickup=false;
  return {front,tray,pickup,setHigh,space,doors,showPickup(on){
    guidedPickup=!!on;
    if(on&&pickup.parent===facade)world.attach(pickup);
    else if(!on&&pickup.parent!==facade){
      facade.add(pickup);pickup.position.copy(ledgeHome);pickup.quaternion.identity();
    }
  },get pickups(){
      return pickups.filter(({item})=>stock.hand===item||stock.dispatch(item)==='issued'&&stock.present(item)).map(p=>p.hit);
    },facade,placeModels,staged,tilt,borrow,restoreBottle,get surfaces(){return active?.surfaces??[];},
    draw(free,inside,phase,focus,camera,now=0,reduced=false){
      facade.visible=staged.visible=free;infill.visible=!free;
      insert.visible=!free;
      wasteFrame.visible=free;
      if(infill.userData.hatchPanel)infill.userData.hatchPanel.visible=!free&&!guidedPickup;
      if(infill.userData.wasteHatchPanel)infill.userData.wasteHatchPanel.visible=!free;
      const open=free&&(inside||phase>0);
      space.update(free&&phase>0,camera);
      const {doors:angle,rear,width}=extension(phase,data.end);
      doors.forEach((d,i)=>d.rotation.y=(i?-1:1)*angle*1.52);
      if(open&&!interiors.has(data.layout))interiors.set(data.layout,interior(data.layout));
      const next=open?interiors.get(data.layout):null;
      if(next!==active){
        active?.hall.removeFromParent();
        active=next;
        if(active)space.scene.add(active.hall);
      }
      active?.extend(rear,width,focus,camera,phase);
      let moving=false;
      if(!inside||!space.enclosed(camera)){
        for(const bay of pickups)if(bay.update(free,camera,now,reduced))moving=true;
      }
      parked.g.visible=!!stock.tray;
      if(stock.tray)parked.set(stock.tray);
      hand.visible=free&&!!stock.hand;
      if(hand.visible){
        carried.set(stock.hand,tip?.pending);
        const half=.163*Math.tan(camera.fov*Math.PI/360);
        const size=Math.min(half*1.46,half*camera.aspect*1.36);
        hand.scale.setScalar(size);
        hand.position.set(.55*half*camera.aspect,-.41*half-.145*size,-.163).applyQuaternion(camera.quaternion).add(camera.position);
        hand.quaternion.copy(camera.quaternion);
        hand.rotateZ(-.16);
        // Turn the cylindrical label toward the eye even on a wide screen.
        carried.g.rotation.y=-Math.atan((.55*camera.aspect+.065)*half/.163);
        carried.cover.visible=!tip&&!stock.hand.bag;
        if(tip){
          const end=tip.upright?new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI):
            new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),1.96);
          const lip=tip.upright?tip.mouth.clone().sub(new T.Vector3(0,.27,0)):
            tip.mouth.clone().add(new T.Vector3(0,.21,0)).sub(new T.Vector3(0,.254,0).applyQuaternion(end));
          hand.position.lerp(lip,tip.reach);
          hand.scale.setScalar(size+(1-size)*tip.reach);
          hand.quaternion.slerp(end,tip.reach);
        }
      }
      return moving;
    }};
}
