import * as T from './vendor/three.module.min.js';
import {hoodBench} from './hood-vacuum.js?v=195';
import {pigmentStage} from './pigment-scene.js?v=195';
import {clockStage} from './clock-scene.js?v=187';
import {rinseAt,rinseStation} from './cell-rinse.js?v=1';
import {visStorage} from './vis-storage.js?v=154';
// Guided and Review use the fixed lesson vignette. Lab Mode borrows only
// the reader design, leaving the room balance and glass inventory in place.
export function buildVis(h,pipette,stage,frames,drying,extractionPiece,pickup){
  const {world,V,box,tube,ring,rod,plane,tex,label,std,flat,steel,silver,black,charcoal,bone,lilac,darkSteel}=h;
  const G=Glassware,VIS=VisCore,zone=document.getElementById('vis-zone');
  function node(parent,x=0,y=0,z=0){
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
  }
  const group=node(world,0,1.061,.6),offsets=[-1.83,0,1.83];
  group.visible=false;
  const [scale,prep,optics]=offsets.map(x=>node(group,x));
  const rim=std(0xc5d6dd,.4,.23),amber=std(0xeab041,.07,.55),ink=flat(0x272332);
  const pane=std(0xd7ebfc,.07,.21,{transparent:true,opacity:.21,depthWrite:false,side:T.DoubleSide});
  // The liquid line is part of the liquid mesh, so it travels with the fill.
  // Use baked edge reflections instead of extra lights or a refraction pass.
  const wetEdge=tex(8,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [y,color] of [[0,'#fff'],[.025,'#fff'],[.055,'#b8b4ba'],[.09,'#fff'],[.76,'#f5f3f1'],[1,'#bbb8c1']])g.addColorStop(y,color);
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const liquid=std(0xffb214,.01,.22,{transparent:true,opacity:.87,map:wetEdge,emissive:0x381800});
  const clear=std(0xc3deeb,.06,.15,{transparent:true,opacity:.43,map:wetEdge});
  const shine=flat(0xffedc8,{toneMapped:false}),violet=flat(0xd9b5ed,{toneMapped:false});
  function screen(parent,w,h,x,y,z,rotation,readerFace=false){
    const map=tex(512,170,()=>{}),g=map.image.getContext('2d');
    plane(w,h,flat(0xffffff,{map,toneMapped:false}),x,y,z,parent).rotation.x=rotation;
    parent.userData.display=map.uuid;
    let last;
    return (a,b)=>{
      const key=a+'|'+b;
      if(key===last)return;last=key;
      if(readerFace){
        const face=g.createLinearGradient(0,0,40,170);
        face.addColorStop(0,'#223241');face.addColorStop(.58,'#101520');face.addColorStop(1,'#131722');
        g.fillStyle='#090c14';g.fillRect(0,0,512,170);
        g.fillStyle=face;g.fillRect(5,5,502,160);
        g.fillStyle='#526172';g.fillRect(6,164,500,3);
        g.textAlign='center';g.fillStyle='#aff6e7';g.font='bold 77px monospace';g.fillText(a,256,80,480);
        g.fillStyle='#fff5e8';g.font='600 54px sans-serif';g.fillText(b,256,143,480);
        map.needsUpdate=true;
        return;
      }
      g.fillStyle='#171a24';g.fillRect(0,0,512,170);
      g.textAlign='center';g.fillStyle='#aadbd1';g.font='600 69px monospace';g.fillText(a,256,84,483);
      g.font='500 42px monospace';g.fillStyle='#e6d7e6';g.fillText(b,256,144,481);
      map.needsUpdate=true;
    };
  }
  function plate(g,w,d){
    box(w+.02,.018,d+.02,darkSteel,0,.012,0,g);
    box(w,.022,d,steel,0,.028,0,g);
    box(w-.024,.008,d-.026,charcoal,0,.041,0,g);
  }
  // Wrap the paper around the bottle so it cannot intersect the wall at the seam.
  function bottleLabel(parent,r,y,title,sub,stockColor){
    const map=tex(384,196,(c,w,h)=>{
      c.fillStyle='#faf2df';c.fillRect(0,0,w,h);
      c.fillStyle=stockColor;c.fillRect(0,0,w,16);
      c.fillStyle='#2c2739';c.textAlign='center';c.font='bold 69px sans-serif';c.fillText(title,w/2,102,w-36);
      c.font='bold 36px monospace';c.fillText(sub,w/2,160,w-48);
    });
    return h.put(new T.CylinderGeometry(r,r,.126,24,1,true,-1,2),flat(0xffffff,{map,toneMapped:false}),0,y,0,parent,false);
  }
  // Balance, pan, draft shield and microspatula.
  const balance=node(scale,-.07,0,0);
  plate(balance,.63,.63);
  box(.61,.102,.6,bone,0,.096,0,balance);
  box(.56,.157,.178,darkSteel,0,.121,.316,balance).rotation.x=-.66;
  const mass=screen(balance,.371,.132,-.054,.183,.39,-.66);
  box(.083,.063,.04,lilac,.198,.176,.372,balance).rotation.x=-.66;
  for(const side of [-1,1]){
    box(.009,.46,.43,pane,side*.28,.38,-.069,balance);
    box(.021,.47,.022,steel,side*.28,.38,-.28,balance);
  }
  box(.564,.45,.009,pane,0,.38,-.28,balance);
  box(.58,.023,.05,darkSteel,0,.62,-.27,balance);
  label(.215,.045,'B03','ANALYTICAL','#eadfee','#322e3c',0,.569,-.269,balance);
  tube(.219,.038,black,0,.17,-.04,balance);
  tube(.192,.023,silver,0,.205,-.04,balance);
  const paper=node(scale);
  box(.252,.006,.216,std(0xf5ead9),0,0,0,paper);
  for(const side of [-1,1])box(.035,.005,.216,bone,side*.134,.008,0,paper).rotation.z=side*.5;
  const mound=tube(.013,.037,amber,0,.021,0,paper,false,18,.076);
  const jar=node(scale,-.591,0,-.088);
  tube(.131,.25,std(0x6b463b),0,.13,0,jar);
  tube(.114,.015,amber,0,.24,0,jar);
  ring(.116,.014,steel,0,.261,0,jar);
  const spiceLabel=bottleLabel(jar,.133,.132,'CURCUMIN','SOLID','#d29b38');
  const spoon=node(scale);
  rod([0,0,0],[-.28,.10,0],.013,steel,spoon);
  const bowl=tube(.053,.019,silver,0,0,0,spoon);bowl.scale.z=.64;
  const dose=tube(.022,.022,amber,0,.02,0,spoon,false,16,.048);
  const beaker=node(prep),solution=tube(.115,1,liquid,0,0,0,beaker,false);
  tube(.129,.244,pane,0,.13,0,beaker);
  for(const y of [.012,.252])ring(.13,.006,rim,0,y,0,beaker);
  for(let j=1;j<5;j++)box(.05,.005,.005,bone,0,j*.048,.13,beaker);
  const dry=tube(.018,.031,amber,0,.026,0,beaker,false,20,.078);
  const stir=node(prep);
  tube(.012,.5,rim,0,.25,0,stir);
  const cylinder=node(prep,.063,0,.068);
  tube(.095,.028,steel,0,.014,0,cylinder);
  tube(.053,.437,pane,0,.237,0,cylinder);
  ring(.053,.005,rim,0,.455,0,cylinder);
  for(let i=1;i<20;i++)box(i%5?.026:.063,.004,.003,bone,0,.044+i*.02,.052,cylinder);
  const stock=node(prep);
  tube(.124,.288,std(0xb0acbb),0,.151,0,stock);
  tube(.066,.092,steel,0,.342,0,stock);
  ring(.059,.009,rim,0,.394,0,stock);
  const ethanolLabel=bottleLabel(stock,.126,.155,'50% EtOH','SOLVENT','#9482b7');
  const flask=node(prep),spec=G.specs.flask2;
  const lathe=(points,material)=>h.put(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),40),material,0,0,0,flask,false);
  lathe(spec.profile.map(p=>[p.radius+.005,p.y]),pane);
  ring(.033,.005,rim,0,spec.height,0,flask);
  ring(.032,.003,ink,0,spec.mark,0,flask);
  const plug=tube(.033,.053,lilac,0,spec.height+.018,0,flask);
  let lastVolume=-1,fill=null;
  // Inside the straight calibrated neck only the last two rings move.
  // Reuse the vertex buffer during both rinse draws, even on a pace change.
  const neck=spec.profile.find(p=>p.y<spec.mark&&p.radius===G.radiusAt(spec,spec.mark))?.y??spec.mark;
  function fillTo(ml){
    ml=Math.round(ml*1000)/1000;
    if(ml===lastVolume)return;
    lastVolume=ml;
    const y=ml?G.levelAt(spec,ml):0;
    if(fill&&fill.userData.inNeck&&y>=neck&&y<=spec.mark){
      const {attributes,parameters}=fill.geometry;
      const n=parameters.points.length;
      for(let j=n-1;j<attributes.position.count;j+=n){
        attributes.position.setY(j-1,y);attributes.position.setY(j,y);
      }
      attributes.position.needsUpdate=true;
      return;
    }
    if(fill){fill.geometry.dispose();flask.remove(fill);fill=null;}
    if(!ml)return;
    const r=G.radiusAt(spec,y);
    fill=lathe([[0,.032],...spec.profile.filter(p=>p.y<y).map(p=>[p.radius,p.y]),[r,y],[0,y]],liquid);
    fill.userData.inNeck=y>neck&&y<=spec.mark;
    if(fill.userData.inNeck)fill.geometry.boundingSphere=new T.Sphere(V(0,spec.height/2,0),spec.height);
  }
  // The striped clear face is keyed to the detector on every insertion.
  const reader=node(optics,.263,0,-.037);
  plate(reader,.68,.553);
  // Chamfer the case within the old envelope. The screen, well and key
  // centers keep their original positions in both the lesson and the lab.
  function casing(w,height,d,r,material,y,z){
    const x=w/2-r,a=height/2-r;
    const path=new T.Shape();
    path.moveTo(-x,-a);path.lineTo(x,-a);path.lineTo(x,a);path.lineTo(-x,a);path.closePath();
    const geometry=new T.ExtrudeGeometry(path,{depth:d-2*r,bevelSize:r,bevelThickness:r,bevelSegments:2});
    geometry.center();
    return h.put(geometry,material,0,y,z,reader);
  }
  casing(.667,.194,.544,.016,std(0x9398a9,.58,.37),.141,0);
  casing(.645,.048,.53,.009,std(0x353746,.28,.46),.25,0);
  casing(.636,.213,.16,.014,std(0x444859,.44,.33),.19,.277).rotation.x=-.68;
  const panel=screen(reader,.495,.174,-.032,.254,.345,-.68,true);
  box(.068,.049,.045,lilac,.251,.255,.335,reader).rotation.x=-.68;
  const well=node(reader,.134,.274,-.061);
  box(.189,.014,.19,black,0,0,0,well);
  for(const side of [-1,1]){
    box(.023,.071,.17,bone,.084*side,.03,0,well);
    box(.153,.071,.019,steel,0,.03,.082*side,well);
  }
  box(.014,.015,.07,shine,.103,.066,0,well);
  const badge=tex(384,96,(c,w,h)=>{
    c.fillStyle='#181a26';c.fillRect(0,0,w,h);
    c.fillStyle='#bba6d8';c.fillRect(0,0,12,h);
    c.fillStyle='#e4e1ed';c.font='bold 76px monospace';c.fillText('VIS 03',45,73);
  });
  plane(.22,.074,flat(0xffffff,{map:badge}),-.158,.277,-.172,reader).rotation.x=-Math.PI/2;
  const keys=VIS.leds.map((n,i)=>{
    const key=node(reader,-.219+.145*i,.285,.038);
    tube(.065,.01,black,0,-.007,0,key,false);
    tube(.054,.025,i?std(0x74bfb6):std(0xbca4dc),0,0,0,key,true,28,.059);
    return key;
  });
  const cell=node(optics);
  const glint=tex(128,8,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,0);
    for(const [x,a] of [[0,.56],[.08,.09],[.12,.48],[.17,.12],[.76,.04],[.97,.26],[1,.49]])g.addColorStop(x,'rgba(216,240,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  box(.125,.235,.125,flat(0xffffff,{transparent:true,map:glint,depthWrite:false}),0,.12,0,cell);
  box(.014,.052,.115,ink,.064,.212,0,cell);
  for(const side of [-1,1]){
    box(.006,.24,.006,rim,side*.061,.12,.062,cell);
    box(.126,.006,.006,rim,0,.237,side*.062,cell);
    box(.006,.006,.126,rim,side*.062,.237,0,cell);
  }
  const sample=box(.114,.171,.114,clear,0,.09,0,cell,false);
  const tip=pipette.clone();optics.add(tip);
  tip.visible=true;tip.scale.setScalar(1);tip.rotation.set(0,0,0);
  const rack=node(optics,-.185,0,-.266);
  plate(rack,.184,.165);
  rod([0,.04,-.07],[0,.469,-.07],.016,steel,rack);
  box(.134,.024,.113,lilac,0,.467,-.031,rack);
  const beam=box(.25,.009,.016,shine,0,.108,0,well,false);
  beam.name='scan light';
  const stream=tube(.009,1,amber,0,0,0,group,false);
  const halo=ring(.134,.006,violet,0,0,0,group);
  const cellHome=V(-.165,.003,.312),seated=V(.397,.286,-.098);
  const move=(o,a,b,t,arc=.2)=>{
    o.position.copy(a).lerp(b,t);o.position.y+=Math.sin(t*Math.PI)*arc;
  };
  const mouse=new T.Vector2(),ray=new T.Raycaster();
  // Button and glass/body taps share targets. Only the current station is active.
  let activeCamera,pick=[];
  zone.addEventListener('click',e=>{
    if(e.target.closest('button,label,#vis-guide'))return;
    const rect=stage.getBoundingClientRect();
    mouse.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
    ray.setFromCamera(mouse,activeCamera);
    if(IronGuideUI.active&&IronGuide.area(IronGuideUI.run)===3){
      const bay=drying.target(ray.ray);
      if(bay)VisLab.hit(bay);
      return;
    }
    const hits=ray.intersectObjects(pick.map(p=>p.object),true);
    for(const hit of hits){
      for(let o=hit.object;o;o=o.parent){
        if(!o.visible)break;
        const target=pick.find(p=>p.object===o);
        if(target){VisLab.hit(target.id);return;}
      }
    }
  });
  const controls=node(optics,-offsets[2],0,0);
  controls.visible=false;
  function keycap(title,color,x,y,z,width,height){
    const map=tex(192,96,(ctx,w,h)=>{
      ctx.fillStyle=color;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#251d33';ctx.font='bold 72px monospace';
      ctx.textAlign='center';ctx.fillText(title,w/2,73,w-12);
    });
    const cap=plane(width,height,flat(0xffffff,{map,toneMapped:false}),x,y,z,controls);
    cap.rotation.x=-.66;
    return cap;
  }
  keycap('SCAN','#ceafe4',2.345,.25,.37,.096,.05);
  VIS.leds.forEach((n,i)=>keycap(String(n),i?'#95c5bd':'#ceafe4',1.874+i*.145,.329,.025,.137,.083));
  // One reader and sample well serve the whole Lab session.
  const freeReader=reader.clone();
  freeReader.position.set(0,1.061,0);freeReader.userData.assembly='vis';world.add(freeReader);
  const face=freeReader.children.find(o=>o.material?.map?.uuid===reader.userData.display);
  freeReader.remove(face);
  const standby=screen(freeReader,.495,.174,-.032,.254,.345,-.68,true);
  const caps=controls.clone();
  caps.visible=true;caps.position.set(-2.093,0,.037);freeReader.add(caps);
  const freeBeam=freeReader.getObjectByName('scan light');
  const storage=visStorage(h,freeReader,standby,frames,freeBeam);
  // Guided iron work shares the VIS cell, balance and beam. Only the
  // lesson's loose glass changes. The existing room oven and jar stay put.
  const ironRig=node(group);
  const ironTint=std(0x80b17d,.01,.36,{transparent:true,opacity:.78});
  const sampleLabel=bottleLabel(jar,.133,.132,'SAMPLE 01','IRON SALT','#729f8d');
  const waterLabel=node(stock);
  waterLabel.position.y=.088;
  flaskTag(waterLabel,'DI',.136);
  const vial=node(ironRig);
  tube(.074,.173,pane,0,.09,0,vial);ring(.074,.005,silver,0,.176,0,vial);
  tube(.074,.008,rim,0,.004,0,vial);
  const salt=tube(.069,.036,ironTint,0,.023,0,vial);
  function flaskTag(parent,title,z){
    const map=tex(256,112,(c,w,h)=>{
      c.fillStyle='#f4eddf';c.fillRect(0,0,w,h);
      c.textAlign='center';c.fillStyle='#291e39';c.font='bold 91px monospace';
      c.fillText(title,w/2,87,w-20);
    });
    plane(.137,.063,flat(0xffffff,{map,toneMapped:false}),0,.074,z,parent).rotation.x=-.43;
  }
  function ironFlask(id,title){
    const glass=node(ironRig),spec=G.specs[id],height=spec.mark;
    const shape=spec.profile.map(p=>new T.Vector2(p.radius,p.y));
    h.put(new T.LatheGeometry(shape,32),pane,0,0,0,glass,false);
    const body=h.put(new T.LatheGeometry([...shape.filter(p=>p.y<height).map(p=>new T.Vector2(p.x*.95,p.y)),new T.Vector2(.019,height),new T.Vector2(0,height)],32),ironTint,0,0,0,glass,false);
    ring(.026,.003,ink,0,height,0,glass);
    ring(.027,.004,rim,0,spec.height,0,glass);
    flaskTag(glass,title,spec.r+.012);
    glass.scale.setScalar(1.24);
    return {glass,body};
  }
  const unknown=ironFlask('unknown50','01'),reference=ironFlask('iron50','STOCK');
  const standards=Object.keys(IronGuide.portions).map((id,i)=>{
    const flask=ironFlask(id,IronGuide.name(id));
    const cap=tube(.022,.035,lilac,0,G.specs[id].height+.009,0,flask.glass);
    const home=V((i-2)*.309,.004,.254);
    return {...flask,id,cap,home};
  });
  const high=standards[4];
  // A private dial keeps the teaching pipette independent of the two Lab settings.
  const dial=tip.children.find(o=>o.material?.map&&o.position.y===.363);
  const ironMap=tex(160,160,()=>{});
  const guidedDial=flat(0xffffff,{map:ironMap,toneMapped:false});
  let volume;
  function setDial(q){
    dial.material=guidedDial;
    if(q===volume)return;
    volume=q;
    const ctx=ironMap.image.getContext('2d');
    ctx.fillStyle='#231f28';ctx.fillRect(0,0,160,160);
    ctx.textAlign='center';ctx.fillStyle='#f7dfb7';ctx.font='bold 72px monospace';ctx.fillText(q,80,83);
    ctx.font='44px monospace';ctx.fillText('µL',80,134);ironMap.needsUpdate=true;
  }
  const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
  // Only update the selected flask while liquid is entering. The top
  // follows the same calibrated neck and level as a Free Lab flask.
  function setLevel(f,ml){
    ml=Math.round(ml*1000)/1000;
    const {body,id}=f;
    body.visible=ml>0;
    if(!ml||ml===f.ml)return;
    f.ml=ml;
    const spec=G.specs[id],y=G.levelAt(spec,ml);
    const outline=spec.profile.filter(p=>p.y<y).map(p=>new T.Vector2(p.radius*.96,p.y));
    outline.push(new T.Vector2(G.radiusAt(spec,y)*.96,y),new T.Vector2(0,y));
    body.geometry.dispose();
    body.geometry=new T.LatheGeometry(outline,24);

  }
  const source=V(-.423,.004,-.293),waterHome=V(.425,.006,-.293);
  const stand=V(0,.068,-.322),drawPoint=source.clone().add(V(0,.294,0));
  function preparation(s,step,t){
    const id=step==='make'?VisLab.motion.id:'std5',q=IronGuide.portions[id],auto=step==='make';
    const dest=standards.find(f=>f.id===id),mouth=dest.home.clone().add(V(0,.317,0));
    const parts=q>800?2:1,portion=q/1000;
    const aim=mouth.clone().add(V(0,-.048,0)),ready=V(-.25,.417,-.14);
    const toTip=v=>v.clone().sub(V(offsets[2],0,0));
    const draw=step==='draw'||step==='redraw',deliver=step==='deliver'||step==='redeliver';
    rack.position.set(-offsets[2],0,stand.z);tip.rotation.z=0;
    stock.position.copy(waterHome);stock.rotation.z=0;
    const end=parts===2?.51:.39;
    let ml=s.glass.vessels[id].ml;
    const point=s.tool.held?ready:stand;
    if(auto){
      const progress=Math.min(parts,t/end*parts),i=Math.min(parts-1,Math.floor(progress)),u=progress-i;
      setDial(Math.min(800,q-800*i));
      const a=i?aim:stand;
      if(u<.35)move(tip,toTip(a),toTip(drawPoint),smooth(u,0,.35),.24);
      else move(tip,toTip(drawPoint),toTip(aim),smooth(u,.35,.79),.212);
      ml=.8*i+Math.min(.8,portion-.8*i)*smooth(u,.79,1);
      if(t>end)move(tip,toTip(aim),toTip(stand),smooth(t,end,end+.13),.224);
    }else{
      setDial(800);
      if(draw){
        move(tip,toTip(stand),toTip(drawPoint),smooth(t,0,.55),.196);
        if(t>.55)move(tip,toTip(drawPoint),toTip(ready),smooth(t,.55,1),.12);
      }else if(deliver){
        move(tip,toTip(ready),toTip(aim),smooth(t,0,.48),.183);
        ml+=.8*smooth(t,.48,.69);
        if(t>.69)move(tip,toTip(aim),toTip(stand),smooth(t,.69,1),.226);
      }else tip.position.copy(toTip(point));
    }
    const fill=auto?smooth(t,end,.79):step==='dilute'?t:0;
    if(fill>0){
      const reach=smooth(fill,0,.31)*(1-smooth(fill,.72,1));
      const pitch=1.81*(dest.home.x<waterHome.x?1:-1);
      move(stock,waterHome,mouth.clone().add(V(.394*Math.sin(pitch),.233,0)),reach,.109);
      stock.rotation.z=reach*pitch;
      stream.visible=fill>.31&&fill<.72;stream.material=clear;stream.scale.set(1,.152,1);
      stream.position.copy(mouth).y+=.067;
      ml=portion+(10-portion)*smooth(fill,.31,.72);
    }
    const mix=auto?smooth(t,.79,1):step==='mix'?t:0;
    if(mix){
      const rise=Math.sin(mix*Math.PI);
      dest.glass.position.y+=.459*rise;
      dest.glass.rotation.x=-3.09*rise;
      dest.cap.visible=true;
    }
    setLevel(dest,ml);
  }
  const drySeat=id=>group.worldToLocal(drying.seat(id));
  function ironDraw(s,step,t,u,reach,lift){
    const area=IronGuide.area(s),phase=IronGuide.phase(s),g=s.glass;
    const dry=!!s.ironRun.readings.at(-1)?.unknown;
    const pan=V(-.07,.222,-.04),pad=V(-.524,.012,.328);
    paper.visible=!dry;paper.rotation.z=0;
    paper.position.copy(g.paper==='pan'?pan:pad);
    if(step==='tare')move(paper,pad,pan,u);
    const mix=V(.454,.005,.126);
    if(step==='prepare'){
      move(paper,pan,mix.clone().add(V(-.062,.48,0)),reach,.08);
      paper.rotation.z=-1.4*reach;
    }
    mound.material=ironTint;mound.visible=!!g.solid&&!(step==='prepare'&&t>.47)||step==='weigh'&&t>.52;
    spoon.visible=!dry;spoon.rotation.z=0;
    move(spoon,V(-.58,.267,-.088),V(-.07,.277,-.04),step==='weigh'?reach:0,.11);
    dose.material=ironTint;dose.scale.setScalar(1);dose.visible=step==='weigh'&&t<.52;
    const gross=dry?(g.vessels.dryVial.slot==='pan'?G.specs.dryVial.mass+(g.vessels.dryVial.solid||0):0):G.reading(g);
    mass(IronGuide.mass(gross),dry?'B03    GROSS':'B03    NET');
    vial.visible=dry&&area!==4;
    salt.visible=!!g.vessels.dryVial.solid||step==='loaded'&&t>.47;
    const rest=V(offsets[0]+.446,.006,.174),seat=pan.clone().add(V(offsets[0],0,0));
    vial.position.copy(phase==='empty'||phase==='final'?rest:seat);
    if(step==='empty'||step==='final')move(vial,rest,seat,u,.2);
    if(step==='loaded'){
      move(jar,V(-.591,0,-.088),V(-.315,.265,-.04),reach,.15);
      jar.rotation.z=-1.74*reach;
    }else{jar.position.set(-.591,0,-.088);jar.rotation.z=0;}
    if(area===3){
      const oven=drySeat('oven'),cooler=drySeat('cooler');
      const incoming=oven.clone().add(V(.48,-.18,-.475));
      if(phase==='oven')move(vial,incoming,oven,step==='oven'?Math.min(1,u*5):0,.05);
      else move(vial,oven,cooler,step==='cool'?Math.min(1,u*4):0,.19);
      if(step==='oven'||step==='cool'){
        const slot=step==='oven'?'oven':'cooler',progress=T.MathUtils.smoothstep(t,.26,1);
        const preview={slot,drySeconds:IronLab.limits.oven*(slot==='oven'?progress:1),coolSeconds:slot==='cooler'?IronLab.limits.cooler*progress:0};
        drying.draw({vessels:{dryVial:preview}});
      }
    }
    const batch=phase==='read'||(phase==='sample'&&!s.legacy);
    const making=area===1;
    stock.visible=making||!batch;
    stock.position.set(1.23,.006,-.216);stock.rotation.z=0;
    reference.glass.visible=making;
    reference.glass.position.copy(source);
    standards.forEach((f,i)=>{
      f.glass.visible=making||area===2&&(batch?i<4:i===4);
      f.glass.rotation.x=0;
      f.cap.visible=making&&!!g.vessels[f.id].mixed;
      if(making)f.glass.position.copy(f.home);
      else f.glass.position.set(offsets[2]+(batch?-.659+.326*(i%2):-.61),.004,batch?-.393+.776*Math.floor(i/2):.236);
      if(f.glass.visible&&!(step==='make'&&VisLab.motion.id===f.id||making&&i===4))setLevel(f,g.vessels[f.id].ml);
    });
    unknown.glass.position.copy(area===0?mix.clone().add(V(offsets[0],0,0)):V(2.462,.004,.342));
    unknown.glass.visible=!dry||area===2;
    unknown.body.visible=!!s.net&&phase!=='prepare'||step==='prepare';
    unknown.body.scale.y=step==='prepare'?T.MathUtils.smoothstep(t,.42,.97):1;
    rack.visible=!batch;rack.position.set(-.185,0,-.266);
    if(making){preparation(s,step,t);return;}
    const inserting=step==='loadBlank',assisted=step==='read';
    const changing=step==='high'||step==='sample'||assisted;
    const home=batch?V(.023,.003,.438):cellHome;
    const dock=batch?V(-.081,.357,-.236):V(-.185,.068,-.266),held=V(-.323,.352,.084);
    setDial(700);
    cell.position.copy(g.vessels.cell.slot==='vis'?seated:home);
    cell.rotation.z=0;
    if(inserting)move(cell,home,seated,smooth(t,.3,1),.22);
    sample.visible=!!g.vessels.cell.ml||inserting&&t>.23;
    sample.material=g.vessels.cell.solution?.dissolved?ironTint:clear;
    tip.visible=!batch||changing;
    tip.position.copy(s.tool.held?held:dock);tip.rotation.z=0;
    if(step==='blank')move(tip,dock,V(-.6,.332,-.216),reach,.24);
    if(inserting)move(tip,held,home.clone().add(V(0,.173,0)),reach,.176);
    if(changing){
      const f=assisted?standards.find(v=>v.id===VisLab.motion.id):step==='high'?high:unknown;
      const from=f.glass.position.clone().add(V(-offsets[2],.258,0));
      const to=home.clone().add(V(0,.188,0));
      const u=assisted?Math.min(1,t/.77):t;
      move(cell,seated,home,smooth(u,0,.2)*(1-smooth(u,.78,1)),.181);
      // Empty the previous fill, condition twice, then seat the fresh fill.
      const cycle=Math.min(2.999,Math.max(0,(u-.20)/.19)),pass=Math.floor(cycle),v=cycle-pass;
      const tilt=Math.sin(Math.PI*smooth(v,0,.43));
      cell.rotation.z=tilt*1.7;cell.position.y+=.115*tilt;
      sample.visible=v<.23||v>.77;
      if(cycle>.77)sample.material=ironTint;
      sample.scale.y=cycle>.22&&cycle<2.77?.29:1;
      sample.position.y=.005+.085*sample.scale.y;
      setDial(pass===2?700:200);
      if(u<.2)move(tip,dock,from,smooth(u,0,.2),.25);
      else if(u>.77)move(tip,to,dock,smooth(u,.77,1),.23);
      else if(v<.77)move(tip,from,to,smooth(v,.28,.77),.11);
      else move(tip,to,from,pass<2?smooth(v,.8,1):0,.08);
    }
    beam.visible=['zero','spectrum','scan'].includes(step)||assisted&&t>.77;
    beam.material=shine;beam.position.z=.049*Math.sin(t*Math.PI*4);
    const row=phase==='peak'||s.legacy&&phase==='sample'?IronGuide.high(s):['read','sample'].includes(phase)?IronGuide.latest(s):null;
    const caption=row&&row.prep.id==='std5'?'S5 · peak':row?IronGuide.name(row.prep.id)+' · '+s.nm+' nm':'';
    panel(beam.visible?'Scanning':row?row.value.toFixed(3)+' AU':s.nm?s.nm+' nm':s.feBlank?'Blank set':'VIS 03',
      beam.visible?(step==='scan'||assisted?s.nm:Math.round(380+t*320))+' nm':row?caption:s.nm?'Sample 01':'Absorbance');
  }
  function pose(aspect){
    if(PigmentGuideUI.active&&PigmentGuide.collecting(PigmentGuideUI)){
      const target=pickup().localToWorld(V(0,1.30,.118));
      const d=Math.max(1.04,1.28/aspect);
      return {pickup:true,target,eye:target.clone().add(V(-1,.17,0).normalize().multiplyScalar(d)),fov:45};
    }
    const area=PigmentGuideUI.active||ClockGuideUI.active?1:IronGuideUI.active?IronGuide.area(VisLab.run):VIS.stage(VisLab.run);
    if(area===4)return null;
    if(area===3){
      const target=drying.seat('oven').lerp(drying.seat('cooler'),.5).add(V(0,.09,0));
      const d=Math.max(1.85,1.84/aspect);
      return {target,eye:target.clone().add(V(0,.39,-.921).multiplyScalar(d)),fov:47};
    }
    const x=offsets[area],target=V(x,1.226,.59);
    // One continuous near-level view of the glass, its receiver and
    // the pouring clearance above the funnel, including in replay.
    if(PigmentGuideUI.active){
      const ui=PigmentGuideUI;
      const phase=ui.motion?.phase??(ui.review?ui.run.events.at(-1)?.p:PigmentGuide.step(ui.run)[1]);
      if(['filter','settle','layer'].includes(phase)){
        const {x,y,z,scale}=hoodBench;
        target.set(x,y+.44*scale,z);
        const span=Math.max(1.67,1.79/aspect),d=Math.min(2.65,span/(2*Math.tan(Math.PI/9)));
        return {extraction:true,target,eye:target.clone().add(V(0,.255,.967).multiplyScalar(d*scale)),
          fov:T.MathUtils.radToDeg(2*Math.atan(span/(2*d)))};
      }
    }
    // Fit the worktop horizontally without backing through the ceiling in portrait.
    const span=Math.max(1.62,1.827/aspect),d=Math.min(2.65,span/(2*Math.tan(Math.PI/9)));
    return {target,eye:target.clone().add(V(0,.565,.825).normalize().multiplyScalar(d)),
      fov:T.MathUtils.radToDeg(2*Math.atan(span/(2*d)))};
  }
  let clock,pigments,rinser;
  function draw(camera,now,writing){
    activeCamera=camera;
    rinser?.reset();
    if(PigmentGuideUI.active){
      clock?.activate(false);
      pigments??=pigmentStage(h,{node,pane,rim,screen,panel,group,stage,reader,keys,cell,sample,tip,extractionPiece,pickup,balance,mass,paper,mound});
      pick=pigments.draw(camera,now,writing);
      return !!VisLab.motion;
    }
    pigments?.activate(false);
    if(ClockGuideUI.active){
      clock??=clockStage(h,{node,pane,rim,screen,panel,group,stage,reader,keys,cell,sample,tip});
      pick=clock.draw(camera,now,writing);
      return !!VisLab.motion;
    }
    clock?.activate(false);
    const s=VisLab.run,g=s.glass,m=VisLab.motion,step=m?.phase,iron=!!s.iron,area=iron?IronGuide.area(s):VIS.stage(s);
    spiceLabel.visible=ethanolLabel.visible=paper.visible=flask.visible=beaker.visible=stir.visible=cylinder.visible=!iron;
    sampleLabel.visible=waterLabel.visible=ironRig.visible=iron;
    sample.scale.y=1;sample.position.y=.09;
    rack.visible=tip.visible=stock.visible=true;rack.position.set(-.185,0,-.266);
    if(!iron){
      mound.material=dose.material=amber;jar.position.set(-.591,0,-.088);jar.rotation.z=0;
    }
    spoon.visible=jar.visible=true;
    const t=m?.duration?T.MathUtils.clamp((now-m.start)/m.duration,0,1):0;
    const u=t*t*(3-2*t),lift=Math.sin(Math.PI*u),reach=T.MathUtils.smoothstep(t,0,.4)*(1-T.MathUtils.smoothstep(t,.72,1));
    if(iron){
      stream.visible=false;
      ironDraw(s,step,t,u,reach,lift);
    }else{
      const portion=T.MathUtils.smoothstep(t,.38,.73);
      const pan=V(-.07,.222,-.04),pad=V(-.524,.012,.328),carry=V(.277,.449,.20);
      const target=V(.498,.346,.086);
      paper.position.copy(g.paper==='pan'?pan:g.paper==='hand'?carry:pad);paper.rotation.z=0;
      if(step==='paper')move(paper,pad,pan,u);
      if(step==='place')move(paper,carry,pan,u);
      if(step==='lift')move(paper,pan,carry,u);
      if(step==='tip'){
        move(paper,carry,target,reach,.03);
        paper.rotation.z=-reach*.94;
      }
      mound.visible=!!g.solid&&!(step==='tip'&&t>.55)||step==='dose'&&t>.55;
      if(step==='deposit')mound.visible=t>.55;
      const loading=s.phase==='dose'||step==='powder';
      const spoonHome=V(-.58,.267,-.088),ready=V(-.45,.472,.01);
      spoon.position.copy(loading?ready:spoonHome);
      if(step==='powder')move(spoon,spoonHome,ready,u,.07);
      if(step==='dose')move(spoon,ready,V(-.07,.277,-.04),reach,.08);
      spoon.rotation.z=step==='dose'?1.45*lift:0;
      dose.visible=loading&&(step!=='dose'||t<.55);dose.scale.setScalar(VisLab.depth/50);
      mass(G.displayMass(G.reading(g)),'B03    TARE');
      const cup0=V(offsets[0]+.5,.004,.086),cup1=V(-.46,.004,.086);
      beaker.position.copy(area===0?cup0:cup1);beaker.rotation.z=0;
      if(step==='tip'&&t>.68)move(beaker,cup0,cup1,T.MathUtils.smoothstep(t,.68,1),.05);
      if(step==='choose'){
        move(beaker,cup1,V(.225,.66,.09),reach,.09);
        beaker.rotation.z=-1.67*reach;
      }
      dry.visible=!!g.vessels.beaker2.solid&&!(step==='stir'&&t>.8)||step==='tip'&&t>.55;
      const initial=g.vessels.beaker2.ml;
      const level=step==='solvent'?portion:step==='choose'?1-portion:initial?1:0;
      solution.visible=level>0;
      solution.scale.y=.115*level;solution.position.y=.01+.0575*level;
      solution.material=dry.visible?clear:liquid;
      move(stir,V(-.568,.026,-.21),V(-.46+.06*Math.cos(36*t),.036,.086+.06*Math.sin(36*t)),step==='stir'?reach:0,.31);
      stir.rotation.z=step==='stir'?.15*Math.sin(36*t):-.21;
      const source=area===2?V(1.23,.006,-.21):V(.41,.006,-.278);
      const pouring=step==='solvent'||step==='fill',mouth=step==='solvent'?V(-.46,.226,.086):V(.474,.4,.086);
      const pitch=step==='solvent'?1.85:-1.85;
      stock.rotation.z=pouring?reach*pitch:0;
      move(stock,source,mouth.clone().add(V(.394*Math.sin(pitch),.345,0)),pouring?reach:0,.1);
      stream.visible=(pouring||step==='choose')&&t>.38&&t<.73;
      stream.material=pouring?clear:liquid;
      stream.position.copy(mouth);stream.position.y+=.099;stream.scale.y=.255;
      stream.scale.x=stream.scale.z=1;
      flask.position.copy(area===2?V(1.23,.004,.29):V(.474,.004,.086));flask.rotation.z=0;
      if(step==='invert'){
        const mix=T.MathUtils.smoothstep(t,0,.73),carry=T.MathUtils.smoothstep(t,.73,1);
        move(flask,V(.474,.004,.086),V(1.23,.004,.29),carry,.09);
        flask.rotation.z=3.10*Math.sin(Math.PI*mix);
        flask.position.y+=.597*Math.sin(Math.PI*mix);
      }
      plug.visible=step==='invert';
      const rinse=step==='rinse'&&m.portions?.length?rinseAt(t,s.cell,m.portions):null;
      const ml=step==='choose'?initial*portion:step==='fill'?60+40*portion:
        g.vessels.flask2.ml-(rinse?.removed??0)/1000;
      setDial(rinse&&t>=.24&&t<=.993?rinse.amount:800);
      fillTo(ml);
      if(area===2){
        rinser??=rinseStation(h,optics,cell,sample,tip,stream,clear,liquid);
        rinser.show(s.rinses.length?s.rinses.reduce((sum,q)=>sum+q.volume,VIS.blankUl):0);
      }
      cell.position.copy(s.inserted?seated:cellHome);
      // Clear the rim vertically before tipping. On insertion, align the
      // cuvette above the well first, then lower it without a sideways slide.
      if(step==='insert'||rinse){
        const travel=rinse?1-T.MathUtils.smoothstep(t,0,.086):u;
        const align=T.MathUtils.smoothstep(travel,.13,.80);
        cell.position.lerpVectors(cellHome,seated,align);
        cell.position.y=cellHome.y+.46*T.MathUtils.smoothstep(travel,0,.56)
          -(.46+cellHome.y-seated.y)*T.MathUtils.smoothstep(travel,.8,1);
      }
      cell.rotation.z=0;
      const fraction=step==='dispense'?T.MathUtils.smoothstep(t,.43,.71):s.cell?1:0;
      sample.visible=fraction>0;
      sample.scale.y=fraction;sample.position.y=.0045+.0855*fraction;
      sample.material=(step==='dispense'?s.tool.load:s.cell)?.dissolved?liquid:clear;
      const dock=V(-.185,.068,-.266),held=V(-.323,.352,.084);
      tip.position.copy(s.tool.held?held:dock);tip.rotation.z=s.tool.held?-.18:0;
      if(step==='pipette'||step==='repip')move(tip,dock,held,u,.2);
      if(step==='blank'||step==='draw'||step==='dispense'){
        const p=step==='dispense'?V(-.165,.148,.312):V(-.6,.306,step==='blank'?-.21:.29);
        move(tip,held,p,reach,.195);tip.rotation.z*=1-reach;
        if(step==='dispense'&&t>.73)move(tip,p,dock,T.MathUtils.smoothstep(t,.73,1),.303);
      }
      if(rinse){
        const at=flask.position.clone().sub(V(offsets[2],0,0));
        at.y+=G.levelAt(spec,ml)-.012;
        rinser.draw(rinse,t,at,dock,held,cellHome);
        const message=t<.24?'Blank → waste':('Rinse '+(rinse.index+1)+' / '+m.portions.length+' · '+rinse.amount+' µL · '+
          (rinse.u<.39?'Draw sample':rinse.u<.62?'Fill cell':rinse.u<.78?'Rinse':'Empty to waste'));
        const status=document.getElementById('vis-status');
        if(status.textContent!==message)status.textContent=message;
      }
      const scanning=['zero','absorb','emit'].includes(step);
      beam.visible=scanning;
      beam.material=s.led===405?violet:shine;
      beam.position.z=.049*Math.sin(t*Math.PI*4);
      const f=VIS.recorded(s,s.phase==='compare'?s.led:null);
      const peak=s.phase==='compare'?Math.round(f.peak.value)+' a.u.':f?f.peak.value.toFixed(3)+' AU':'';
      panel(scanning?'Scanning':s.phase==='emit'?s.led+' nm':f?f.peak.nm+' nm':s.blank?'Blank set':'VIS 03',
        scanning?Math.round(380+t*320)+' nm':s.phase==='emit'?'Excitation':peak||'Absorbance');
    }
    const targets={paper,pan:balance,jar,cup:beaker,flask,cylinder,rod:stir,solvent:stock,pip:tip,cell,reader,405:keys[0],500:keys[1]};
    const anchor={pan:[0,.25,-.04],jar:[0,.29,0],paper:[0,.025,0],cup:[0,.27,0],cylinder:[0,.45,0],flask:[0,.408,0],
      solvent:[0,.406,0],pip:[0,.52,0],rod:[0,.51,0],cell:[0,.244,0],reader:[0,.32,.3],405:[0,.028,0],500:[0,.028,0]};
    if(iron){
      targets.iron50=reference.glass;anchor.iron50=[0,.37,0];
      for(const f of standards){
        targets[f.id]=f.glass;
        anchor[f.id]=[0,area===2&&f.glass.position.z>0?.166:.242,0];
      }
      Object.assign(targets,{flask:unknown.glass,high:high.glass,vial,results:reader});
      Object.assign(anchor,{flask:[0,.34,0],high:[0,.28,0],vial:[0,.18,0],results:anchor.reader});
    }
    group.updateMatrixWorld();
    halo.visible=false;pick=[];
    if(!m&&!writing&&!s.complete){
      const w=stage.clientWidth,H=stage.clientHeight;
      const buttons=document.querySelectorAll('#vis-markers button');
      for(const b of buttons){
        const id=b.dataset.target,object=targets[id],pos=object?object.localToWorld(V(...anchor[id])):drying.seat(id).add(V(0,.19,0));
        if(buttons.length===1){
          halo.visible=true;halo.position.copy(group.worldToLocal(pos.clone()));
          halo.scale.setScalar(id==='pan'||id==='reader'?1.44:id==='cell'?.73:1);
        }
        const p=pos.project(camera),margin=b.offsetWidth/2+5;
        // Keep 500 nm over its own key, clear of the cell. On narrow
        // screens give the neighbouring LED label room on the left.
        let x=(1+p.x)*w/2;
        if(id==='405'&&buttons.length===2){
          const right=keys[1].localToWorld(V(...anchor[500])).project(camera);
          x=Math.min(x,(1+right.x)*w/2-(b.offsetWidth+buttons[1].offsetWidth)/2-7);
        }
        b.style.left=T.MathUtils.clamp(x,margin,w-margin)+'px';
        b.style.top=T.MathUtils.clamp((1-p.y)*H/2-32,79,H-109)+'px';
        b.style.visibility=Math.abs(p.x)<1&&p.z<1?'visible':'hidden';
        if(object)pick.push({id,object});
      }
    }
    return !!m;
  }
  return {group,pose,draw,freeReader,...storage};
}
