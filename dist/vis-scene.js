import * as T from './vendor/three.module.min.js';

// A dedicated practical laid out across the existing worktop. It shares the
// room renderer, lights, pipette, glass profiles and analytical balance units.
export function buildVis(h,pipette,stage){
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
  const liquid=std(0xe4ae26,.03,.3,{transparent:true,opacity:.82});
  const clear=std(0xb0ccdc,.12,.22,{transparent:true,opacity:.51});
  const shine=flat(0xffedc8,{toneMapped:false}),violet=flat(0xd9b5ed,{toneMapped:false});
  function screen(parent,w,h,x,y,z,rotation){
    const map=tex(512,170,()=>{}),g=map.image.getContext('2d');
    plane(w,h,flat(0xffffff,{map,toneMapped:false}),x,y,z,parent).rotation.x=rotation;
    let last;
    return (a,b)=>{
      if(a+b===last)return;last=a+b;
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
  label(.245,.088,'CURCUMIN','SOLID','#322335','#f4d599',0,.132,.132,jar);
  const spoon=node(scale);
  rod([0,0,0],[-.28,.10,0],.013,steel,spoon);
  const bowl=tube(.053,.019,silver,0,0,0,spoon);bowl.scale.z=.64;
  const dose=tube(.022,.022,amber,0,.02,0,spoon,false,16,.048);
  const beaker=node(group),solution=tube(.115,1,liquid,0,0,0,beaker,false);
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
  const stock=node(group);
  tube(.124,.288,std(0xb0acbb),0,.151,0,stock);
  tube(.066,.092,steel,0,.342,0,stock);
  ring(.059,.009,rim,0,.394,0,stock);
  label(.231,.115,'50% EtOH','SOLVENT','#332e40','#ece1cd',0,.155,.123,stock);
  const flask=node(group),spec=G.specs.flask2;
  const lathe=(points,material)=>h.put(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),40),material,0,0,0,flask,false);
  lathe(spec.profile.map(p=>[p.radius+.005,p.y]),pane);
  ring(.033,.005,rim,0,spec.height,0,flask);
  ring(.032,.003,ink,0,spec.mark,0,flask);
  const plug=tube(.033,.053,lilac,0,spec.height+.018,0,flask);
  let lastVolume=-1,fill=null;
  function fillTo(ml){
    ml=Math.round(ml*1000)/1000;
    if(ml===lastVolume)return;lastVolume=ml;
    if(fill){fill.geometry.dispose();flask.remove(fill);fill=null;}
    if(!ml)return;
    const y=G.levelAt(spec,ml);
    fill=lathe([[0,.032],...spec.profile.filter(p=>p.y<y).map(p=>[p.radius,p.y]),[G.radiusAt(spec,y),y],[0,y]],liquid);
  }
  // The striped clear face is keyed to the detector on every insertion.
  const reader=node(optics,.263,0,-.037);
  plate(reader,.68,.553);
  box(.667,.194,.544,steel,0,.141,0,reader);
  box(.645,.048,.53,charcoal,0,.25,0,reader);
  box(.636,.213,.16,darkSteel,0,.19,.277,reader).rotation.x=-.68;
  const panel=screen(reader,.465,.158,-.032,.254,.345,-.68);
  box(.068,.049,.045,lilac,.251,.255,.335,reader).rotation.x=-.68;
  const well=node(reader,.134,.274,-.061);
  box(.189,.014,.19,black,0,0,0,well);
  for(const side of [-1,1]){
    box(.023,.071,.17,bone,.084*side,.03,0,well);
    box(.153,.071,.019,steel,0,.03,.082*side,well);
  }
  box(.014,.015,.07,shine,.103,.066,0,well);
  label(.217,.053,'VIS 03','SPECTROMETER','#ddd7e6','#322d39',-.158,.277,-.172,reader).rotation.x=-Math.PI/2;
  const keys=VIS.leds.map((n,i)=>{
    const key=node(reader,-.219+.145*i,.285,.038);
    tube(.057,.025,i?std(0x5daba8):std(0xa890d2),0,0,0,key);
    return key;
  });
  const cell=node(optics);
  box(.125,.235,.125,pane,0,.12,0,cell);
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
    const hits=ray.intersectObjects(pick.map(p=>p.object),true);
    for(const hit of hits){
      for(let o=hit.object;o;o=o.parent){
        if(!o.visible)break;
        const target=pick.find(p=>p.object===o);
        if(target){VisLab.hit(target.id);return;}
      }
    }
  });
  function pose(aspect){
    const x=offsets[VIS.stage(VisLab.run)],target=V(x,1.226,.59);
    // Fit the worktop horizontally without backing through the ceiling in portrait.
    const span=Math.max(1.62,1.827/aspect),d=Math.min(2.65,span/(2*Math.tan(Math.PI/9)));
    return {target,eye:target.clone().add(V(0,.565,.825).normalize().multiplyScalar(d)),
      fov:T.MathUtils.radToDeg(2*Math.atan(span/(2*d)))};
  }
  function draw(camera,now,writing){
    activeCamera=camera;
    const s=VisLab.run,g=s.glass,m=VisLab.motion,step=m?.phase,area=VIS.stage(s);
    const t=m?.duration?T.MathUtils.clamp((now-m.start)/m.duration,0,1):0;
    const u=t*t*(3-2*t),lift=Math.sin(Math.PI*u),reach=T.MathUtils.smoothstep(t,0,.4)*(1-T.MathUtils.smoothstep(t,.72,1));
    const portion=T.MathUtils.smoothstep(t,.38,.73);
    const pan=V(-.07,.222,-.04),pad=V(-.524,.012,.328),carry=V(.277,.449,.20);
    const target=V(.498,.346,.086);
    paper.position.copy(g.paper==='pan'?pan:g.paper==='hand'?carry:pad);paper.rotation.z=0;
    if(step==='paper')move(paper,pad,pan,u);
    if(step==='lift')move(paper,pan,carry,u);
    if(step==='tip'){
      move(paper,carry,target,reach,.03);
      paper.rotation.z=-reach*.94;
    }
    mound.visible=!!g.solid&&!(step==='tip'&&t>.55)||step==='dose'&&t>.55;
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
    const level=step==='solvent'?portion:step==='choose'?1-portion:g.vessels.beaker2.ml?1:0;
    solution.visible=level>0;
    solution.scale.y=.115*level;solution.position.y=.01+.0575*level;
    solution.material=dry.visible?clear:liquid;
    move(stir,V(-.568,.026,-.21),V(-.46+.06*Math.cos(15*t),.036,.086+.06*Math.sin(15*t)),step==='stir'?reach:0,.31);
    stir.rotation.z=step==='stir'?.15*Math.sin(16*t):-.21;
    const source=area===2?V(1.23,.006,-.21):V(.41,.006,-.278);
    const pouring=step==='solvent'||step==='fill',mouth=step==='solvent'?V(-.46,.226,.086):V(.474,.4,.086);
    const pitch=step==='solvent'?1.85:-1.85;
    stock.rotation.z=pouring?reach*pitch:0;
    move(stock,source,mouth.clone().add(V(.394*Math.sin(pitch),.345,0)),pouring?reach:0,.1);
    stream.visible=(pouring||step==='choose')&&t>.38&&t<.73;
    stream.material=pouring?clear:liquid;
    stream.position.copy(mouth);stream.position.y+=.099;stream.scale.y=.255;
    flask.position.copy(area===2?V(1.23,.004,.29):V(.474,.004,.086));flask.rotation.z=0;
    if(step==='invert'){
      const mix=T.MathUtils.smoothstep(t,0,.73),carry=T.MathUtils.smoothstep(t,.73,1);
      move(flask,V(.474,.004,.086),V(1.23,.004,.29),carry,.09);
      flask.rotation.z=3.10*Math.sin(Math.PI*mix);
      flask.position.y+=.597*Math.sin(Math.PI*mix);
    }
    plug.visible=step==='invert';
    fillTo(step==='choose'?60*portion:step==='fill'?60+40*portion:g.vessels.flask2.ml);
    cell.position.copy(s.inserted?seated:cellHome);
    if(step==='insert')move(cell,cellHome,seated,u,.229);
    if(step==='rinse')move(cell,seated,cellHome,u,.259);
    cell.rotation.z=step==='rinse'?Math.sin(t*Math.PI*3)*1.41*lift:0;
    const contents=step==='dispense'&&t>.55?s.tool.load:s.cell;
    sample.visible=!!contents&&!(step==='rinse'&&t>.33);
    sample.material=contents?.dissolved>0?liquid:clear;
    const dock=V(-.185,.068,-.266),held=V(-.323,.352,.084);
    tip.position.copy(s.tool.held?held:dock);tip.rotation.z=s.tool.held?-.18:0;
    if(step==='pipette')move(tip,dock,held,u,.2);
    if(step==='blank'||step==='draw'||step==='dispense'){
      const p=step==='dispense'?V(-.165,.148,.312):V(-.6,.306,step==='blank'?-.21:.29);
      move(tip,held,p,reach,.195);tip.rotation.z*=1-reach;
      if(step==='dispense'&&t>.73)move(tip,p,dock,T.MathUtils.smoothstep(t,.73,1),.303);
    }
    const scanning=['zero','absorb','emit'].includes(step);
    beam.visible=scanning;
    beam.material=s.led===405?violet:shine;
    beam.position.z=.049*Math.sin(t*6.28);
    const f=VIS.recorded(s,s.phase==='compare'?s.led:null);
    const peak=s.phase==='compare'?Math.round(f.peak.value)+' a.u.':f?f.peak.value.toFixed(3)+' AU':'';
    panel(scanning?'Scanning':s.phase==='emit'?s.led+' nm':f?f.peak.nm+' nm':s.blank?'Blank set':'VIS 03',
      scanning?Math.round(380+t*320)+' nm':s.phase==='emit'?'Excitation':peak||'Absorbance');
    const targets={paper,pan:balance,jar,cup:beaker,flask,cylinder,rod:stir,solvent:stock,pip:tip,cell,reader,405:keys[0],500:keys[1]};
    const anchor={pan:[0,.25,-.04],jar:[0,.29,0],paper:[0,.025,0],cup:[0,.27,0],cylinder:[0,.45,0],flask:[0,.408,0],
      solvent:[0,.406,0],pip:[0,.52,0],rod:[0,.51,0],cell:[0,.244,0],reader:[0,.32,.3],405:[-.067,.028,0],500:[.132,.028,0]};
    group.updateMatrixWorld();
    halo.visible=false;pick=[];
    if(!m&&!writing&&!s.complete){
      const w=stage.clientWidth,H=stage.clientHeight;
      const buttons=document.querySelectorAll('#vis-markers button');
      for(const b of buttons){
        const id=b.dataset.target,object=targets[id],pos=object.localToWorld(V(...anchor[id]));
        if(buttons.length===1){
          halo.visible=true;halo.position.copy(group.worldToLocal(pos.clone()));
          halo.scale.setScalar(id==='pan'||id==='reader'?1.44:id==='cell'?.73:1);
        }
        const p=pos.project(camera),margin=b.offsetWidth/2+5;
        b.style.left=T.MathUtils.clamp((1+p.x)*w/2,margin,w-margin)+'px';
        b.style.top=T.MathUtils.clamp((1-p.y)*H/2-32,79,H-109)+'px';
        b.style.visibility=Math.abs(p.x)<1&&p.z<1?'visible':'hidden';
        pick.push({id,object});
      }
    }
    return !!m;
  }
  return {group,pose,draw};
}
