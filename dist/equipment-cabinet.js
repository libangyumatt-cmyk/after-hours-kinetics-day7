import * as T from './vendor/three.module.min.js';

const by=id=>document.getElementById(id),viewport=by('viewport'),stage=by('stage');
const card=by('equipment-cabinet'),select=by('guide-equipment-list');
const library=CabinetCatalog, ray=new T.Raycaster();
const inLevel=()=>viewport.dataset.scene==='orientation';
let bridge,rows=[],selected=null,press=null,inspection=null,returning=null;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const v=(x,y,z)=>new T.Vector3(x,y,z);
const standard=(color,metalness=.12,roughness=.46)=>new T.MeshStandardMaterial({color,metalness,roughness});
const graphite=standard(0x3b3b4b), steel=standard(0xadbac6,.65,.28), pale=standard(0xc5c3d1), violet=standard(0xa482d1), light=standard(0xdcd1e8), amber=standard(0xb2784c), ink=standard(0x222233), turquoise=standard(0x528279);
const glass=new T.MeshPhysicalMaterial({color:0xb5d6e9,transparent:true,opacity:.40,roughness:.12,metalness:.08,side:T.DoubleSide,depthWrite:false});
const glow=new T.MeshBasicMaterial({color:0x9cc9bb});
const white=new T.MeshBasicMaterial({color:0xd4e6ff});
const geo=(g,geometry,material,x=0,y=0,z=0)=>{
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);g.add(m);return m;
};
const box=(g,w,h,d,mat,x=0,y=0,z=0)=>geo(g,new T.BoxGeometry(w,h,d),mat,x,y,z);
const cylinder=(g,a,b,h,mat,x=0,y=0,z=0)=>geo(g,new T.CylinderGeometry(a,b,h,32),mat,x,y,z);
const oval=(g,rx,ry,rz,m,x=0,y=0,z=0)=>{
  const e=geo(g,new T.SphereGeometry(1,24,14),m,x,y,z);e.scale.set(rx,ry,rz);return e;
};
const ring=(g,r,m,x,y,z)=>{
  const t=geo(g,new T.TorusGeometry(r,.025,7,32),m,x,y,z);t.rotation.x=Math.PI/2;return t;
};
function lines(g,x,y,z,n,d=.10,width=.09){
  for(let i=0;i<n;i++)box(g,i%5?width*.65:width,.011,.009,i%5?pale:white,x+(i%5?width*.18:0),y+i*d,z);
}
function lathe(g,p,m=glass,x=0,z=0){
  return geo(g,new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),44),m,x,0,z);
}
function display(g,x,y,z,w=.52){
  box(g,w,.23,.022,ink,x,y,z);box(g,w-.08,.11,.022,glow,x,y,z+.014);
  for(let i=0;i<3;i++)box(g,.024,.056,.023,turquoise,x+(i-1)*.065,y,z+.027);
}
function valve(g,x,y,z){
  cylinder(g,.078,.078,.25,steel,x,y,z).rotation.z=Math.PI/2;
  box(g,.36,.054,.16,violet,x+.04,y+.105,z);
}
const makers={
  beaker(g){lathe(g,[[0,.02],[.32,.02],[.40,.09],[.405,.73],[.42,.76],[.41,.79],[.384,.75],[.376,.12],[0,.11]]);ring(g,.41,steel,0,.77,0);lines(g,.11,.19,.39,6,.087);},
  cylinder(g){cylinder(g,.29,.32,.094,pale,0,.05);lathe(g,[[0,.08],[.16,.08],[.163,1.08],[.19,1.12],[.158,1.12],[.138,1.06],[.138,.13],[0,.12]]);ring(g,.177,steel,0,1.11,0);lines(g,.04,.27,.155,11,.067);},
  flask(g){lathe(g,[[0,.025],[.27,.025],[.40,.10],[.42,.30],[.34,.53],[.099,.74],[.096,1.10],[.112,1.11],[.108,1.15],[.076,1.13],[.074,.747],[.312,.51],[.38,.28],[.355,.097],[0,.075]]);ring(g,.096,white,0,.88,0);cylinder(g,.113,.081,.105,pale,0,1.17);},
  erlen(g){lathe(g,[[0,.03],[.38,.03],[.402,.083],[.15,.72],[.145,.95],[.162,.988],[.124,.99],[.120,.728],[.366,.084],[0,.075]]);ring(g,.147,steel,0,.978,0);lines(g,.05,.165,.315,4,.08);},
  cuvette(g){box(g,.30,.052,.30,glass,0,.06);for(const side of [-1,1]){box(g,.02,.76,.29,glass,side*.145,.44);box(g,.29,.76,.02,glass,0,.44,side*.145);}box(g,.32,.065,.32,graphite,0,.83);},
  vials(g){box(g,.91,.10,.43,ink,0,.075);box(g,.91,.09,.43,violet,0,.33);for(const x of [-.26,.26]){cylinder(g,.105,.088,.54,glass,x,.36);cylinder(g,.123,.123,.085,graphite,x,.665);}},
  pipette(g){const p=new T.Group();g.add(p);p.rotation.z=-.24;cylinder(p,.17,.128,.47,pale,0,.72);cylinder(p,.166,.17,.24,violet,0,.92);box(p,.17,.10,.038,ink,0,.74,.165);cylinder(p,.052,.038,.33,steel,0,.42);cylinder(p,.058,.008,.30,glass,0,.216);cylinder(p,.077,.077,.15,graphite,0,1.14);cylinder(g,.25,.28,.055,ink,0,.035);},
  bulb(g){const a=new T.Group();g.add(a);a.rotation.z=.30;cylinder(a,.052,.014,.74,glass,0,.43);oval(a,.13,.225,.12,glass,0,.93);},
  burette(g){box(g,.81,.09,.48,graphite,0,.06);cylinder(g,.026,.026,1.16,steel,-.29,.63);box(g,.36,.056,.10,graphite,-.11,.81);cylinder(g,.072,.072,.78,glass,.09,.80);lines(g,.091,.465,.077,12,.059,.061);cylinder(g,.075,.019,.17,glass,.09,.315);valve(g,.09,.36,0);},
  balance(g){box(g,1.0,.25,.65,pale,0,.15);box(g,.78,.64,.54,glass,0,.56,-.01);box(g,.81,.044,.60,steel,0,.891);cylinder(g,.26,.25,.05,steel,0,.31);display(g,0,.15,.334,.49);},
  probe(g){box(g,.79,.16,.66,graphite,0,.10);box(g,.65,.34,.58,violet,0,.32,-.04);box(g,.60,.078,.60,steel,0,.54);display(g,0,.32,.256,.43);box(g,.28,.09,.23,ink,0,.59,.03);},
  vis(g){box(g,1.02,.25,.71,pale,0,.16);box(g,.99,.32,.65,graphite,0,.35);box(g,.34,.07,.33,ink,.205,.55,.04);display(g,-.206,.32,.33,.37);box(g,.10,.04,.10,violet,.37,.17,.385);},
  stirrer(g){box(g,.91,.23,.72,graphite,0,.14);cylinder(g,.34,.33,.06,pale,0,.285);box(g,.23,.035,.052,glow,-.21,.15,.365);cylinder(g,.065,.065,.038,violet,.28,.15,.385).rotation.x=Math.PI/2;},
  rod(g){const a=new T.Group();g.add(a);a.rotation.z=-.72;cylinder(a,.027,.027,1.16,glass,0,.60);oval(a,.029,.034,.029,glass,0,1.18);},
  scoop(g){const a=new T.Group();g.add(a);a.rotation.z=-.77;cylinder(a,.031,.035,.94,steel,0,.53);oval(a,.074,.21,.035,steel,0,1.055);},
  mortar(g){lathe(g,[[0,.04],[.32,.04],[.43,.12],[.50,.34],[.46,.38],[.418,.36],[.39,.236],[.25,.134],[0,.13]],pale);const a=new T.Group();a.position.set(-.10,.17,0);a.rotation.z=-.72;g.add(a);cylinder(a,.077,.095,.61,steel,0,.28);oval(a,.087,.089,.08,steel,0,.588);},
  vacuum(g){lathe(g,[[0,.025],[.32,.025],[.34,.08],[.128,.66],[.125,.74],[.103,.74],[.1,.66],[.296,.084],[0,.07]]);const side=cylinder(g,.045,.043,.30,glass,.23,.54);side.rotation.z=-Math.PI/2;lathe(g,[[.09,.70],[.12,.87],[.25,.87],[.255,1.07],[.228,1.08],[.222,.915],[.07,.915]],pale);},
  separator(g){lathe(g,[[0,.15],[.04,.15],[.055,.38],[.15,.51],[.26,.74],[.30,.88],[.21,1.015],[.073,1.13],[.074,1.22],[.06,1.22],[.056,1.12],[.186,1.00],[.272,.875],[.235,.75],[.126,.53],[.033,.40],[.025,.15]]);valve(g,0,.30,.005);cylinder(g,.09,.069,.08,amber,0,1.24);},
  timer(g){box(g,.76,.63,.34,graphite,0,.36);display(g,0,.44,.181,.55);for(const x of [-.19,0,.19])box(g,.09,.08,.029,violet,x,.20,.194);},
  oven(g){box(g,.95,.93,.70,graphite,0,.50);box(g,.78,.70,.055,steel,0,.53,.363);box(g,.53,.37,.038,ink,-.09,.55,.399);box(g,.12,.34,.046,violet,.29,.54,.407);display(g,-.05,.13,.40,.30);},
  desiccator(g){lathe(g,[[0,.03],[.3,.03],[.37,.09],[.43,.23],[.47,.48],[.45,.51],[.414,.51],[.398,.265],[.327,.125],[0,.10]]);oval(g,.462,.178,.462,glass,0,.50);oval(g,.102,.081,.102,steel,0,.708);cylinder(g,.36,.36,.027,pale,0,.27);},
  uv(g){box(g,.88,.21,.31,graphite,0,.18);box(g,.46,.20,.40,violet,-.22,.18);box(g,.35,.102,.014,glow,-.23,.18,.201);box(g,.10,.022,.09,steel,.23,.295);},
  goggles(g){for(const x of [-.22,.22]){oval(g,.25,.17,.13,graphite,x,.29);oval(g,.197,.119,.105,glass,x,.29,.09);}box(g,.19,.056,.078,pale,0,.30,.10);const strap=ring(g,.43,amber,0,.29,-.10);strap.scale.y=.50;},
  waste(g){lathe(g,[[0,.032],[.32,.032],[.34,.068],[.34,.76],[.23,.93],[.175,.98],[.175,1.02],[0,1.02]],amber);cylinder(g,.19,.19,.12,graphite,0,1.04);box(g,.34,.25,.014,pale,0,.51,.337);box(g,.23,.025,.014,ink,0,.57,.35);box(g,.20,.025,.014,violet,0,.49,.35);}
};
const glassSlots=[[-.48,.811],[.46,1.993],[-.48,1.401],[.45,1.401],[.43,.811],[-.48,1.993]];
const instrumentSlots=[2.222,1.722,1.222,.722,.222].flatMap((y,i)=>
  (i<3?[-.54,-.18,.18,.54]:[-.48,0,.48]).map(x=>[x,y]));
const shellMat=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false});
const guideFrame=new T.LineBasicMaterial({color:0xf1caff,transparent:true,opacity:.73,depthTest:true});
const grouped=library.map((section,index)=>({...section,kind:index===0?'glassware':'instruments'}));
select.replaceChildren(new Option('Find by name…',''));
for(const section of grouped){
  const group=document.createElement('optgroup');group.label=section.name;
  group.append(...section.items.map(i=>new Option(i.name,i.id)));select.append(group);
}
function build(){
  if(rows.length||!inLevel())return;
  bridge=window.afterHoursEquipmentGuide;
  if(!bridge?.ready)return;
  let i=0;
  bridge.inspectFrame=updateInspection;
  for(const section of grouped)for(const [index,data] of section.items.entries()){
    const isGlass=section.kind==='glassware';
    const [x,y]=isGlass?glassSlots[index]:instrumentSlots[i++];
    const parent=bridge.mountFor(section.kind),model=new T.Group();
    model.position.set(x,y,.32);model.scale.setScalar(isGlass?.40:.255);
    makers[data.id](model);
    parent.add(model);
    // Transparent hit shapes only extend within the item's own shelf slot.
    const d=isGlass?.62:.32,h=isGlass?.46:.39;
    const hit=new T.Mesh(new T.BoxGeometry(d,h,.31),shellMat);
    hit.position.set(x,y+h*.5,.35);hit.userData.equipment=data.id;parent.add(hit);
    const bounding=new T.Box3().setFromObject(model);
    const halo=new T.Box3Helper(bounding,0xf1ccff);
    halo.material=guideFrame;
    halo.visible=false;bridge.world.add(halo);
    rows.push({data,category:section.name,parent,model,hit,halo});
  }
  stage.querySelector('canvas')?.setAttribute('title','Tap an item on a shelf to read what it does');
  bridge.frame();
}
function shelfPose(row){
  const scale=row.model.scale.x;
  return {position:new T.Box3().setFromObject(row.model).getCenter(new T.Vector3()),
    rotation:row.model.getWorldQuaternion(new T.Quaternion()),scale};
}
// Lower-profile devices otherwise get scaled mostly by their wide silhouette.
const closeupScale=Object.freeze({uv:[.42,.66],stirrer:[.43,.69]});
function cameraPose(preview){
  const cam=bridge.camera;
  const narrow=stage.clientWidth<680;
  const depth=1.38;
  const y=Math.tan(T.MathUtils.degToRad(cam.fov*.5))*depth;
  const x=y*cam.aspect;
  const size=Math.min(y*(narrow?.52:.78)/Math.max(.1,preview.dim.y),
    x*(narrow?1.19:1.12)/Math.max(.1,preview.dim.x));
  return {position:cam.localToWorld(v(narrow?0:-x*.19,narrow?y*.36:y*.05,-depth)),
    rotation:cam.quaternion.clone().multiply(preview.tilt),scale:size*(closeupScale[preview.row.data.id]?.[narrow?1:0]??1)};
}
function poseOf(root){return {position:root.position.clone(),rotation:root.quaternion.clone(),scale:root.scale.x};}
function setPose(root,from,to,p){
  root.position.lerpVectors(from.position,to.position,p);
  root.quaternion.slerpQuaternions(from.rotation,to.rotation,p);
  root.scale.setScalar(T.MathUtils.lerp(from.scale,to.scale,p));
}
function clearPreview(preview){
  if(!preview)return;
  preview.root.removeFromParent();
  preview.row.model.visible=true;
}
function resetPreviews(){
  clearPreview(returning);clearPreview(inspection);
  returning=inspection=null;
}
function animateInspection(row){
  if(inspection?.row===row)return;
  clearPreview(returning);
  returning=inspection;inspection=null;
  if(returning){returning.from=poseOf(returning.root);returning.at=performance.now();}
  if(row&&bridge?.ready){
    const figure=row.model.clone(true);figure.position.set(0,0,0);figure.quaternion.identity();figure.scale.setScalar(1);figure.visible=true;
    const box=new T.Box3().setFromObject(figure),root=new T.Group();
    root.name='Equipment close-up: '+row.data.name;
    figure.position.copy(box.getCenter(new T.Vector3()).negate());
    root.add(figure);
    const from=shelfPose(row);
    const tilt=new T.Quaternion().setFromEuler(new T.Euler(-.14,-.32,-.035));
    setPose(root,from,from,1);
    bridge.world.add(root);row.model.visible=false;
    inspection={row,root,from,tilt,dim:box.getSize(new T.Vector3()),at:performance.now()};
  }
  bridge?.frame();
}
function updateInspection(now){
  if(!inLevel())return;
  const easing=(at,duration)=>{
    const t=reducedMotion.matches?1:T.MathUtils.clamp((now-at)/duration,0,1);
    return t*t*(3-2*t);
  };
  if(returning){
    const p=easing(returning.at,260);
    setPose(returning.root,returning.from,shelfPose(returning.row),p);
    if(p<1)bridge.frame();
    else{clearPreview(returning);returning=null;}
  }
  if(inspection){
    const p=easing(inspection.at,340);
    setPose(inspection.root,inspection.from,cameraPose(inspection),p);
    if(p<1)bridge.frame();
  }
}
function addLine(label,text,panel){
  const p=document.createElement('p'),strong=document.createElement('strong');
  strong.textContent=label;
  p.append(strong,document.createTextNode(text));panel.append(p);
}
function show(id){
  if(!inLevel())return;
  build();
  if(id&&id===selected)id='';
  selected=id;
  let section=grouped.find(g=>g.items.some(i=>i.id===id));
  const data=section?.items.find(i=>i.id===id);
  for(const r of rows)r.halo.visible=r.data.id===id;
  animateInspection(rows.find(r=>r.data.id===id));
  select.value=data?id:'';
  card.hidden=!data;
  if(data){
    by('cabinet-kind').textContent=(section.kind==='glassware'?'GLASSWARE CABINET':'INSTRUMENT CABINET')+' · '+section.name;
    by('cabinet-name').textContent=data.name;
    const copy=by('cabinet-copy');copy.replaceChildren();
    addLine('What it does',data.what,copy);
    addLine('How to use it',data.use,copy);
    addLine('Good to know',data.note,copy);
    card.scrollTop=0;
  }
  bridge?.frame();
}
function tap(e){
  if(!inLevel()||!e.target.matches('canvas')||!press||Math.hypot(e.clientX-press.x,e.clientY-press.y)>9)return;
  build();if(!bridge?.ready)return;
  const rect=e.target.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.x)/rect.width-1,1-2*(e.clientY-rect.y)/rect.height),bridge.camera);
  const choices=rows.filter(r=>{
    const eye=r.parent.worldToLocal(bridge.camera.position.clone());
    return eye.z>.57&&eye.z<8.8;
  });
  // Nearest real mesh wins; padded shelf targets are just a mobile fallback.
  const direct=ray.intersectObjects(choices.filter(r=>r.model.visible).map(r=>r.model),true)[0];
  let obj=direct?.object;
  while(obj&&!choices.some(r=>r.model===obj))obj=obj.parent;
  const exact=choices.find(r=>r.model===obj);
  const hit=exact?.data.id??ray.intersectObjects(choices.map(r=>r.hit),false)[0]?.object?.userData.equipment;
  if(hit)show(hit);
}
stage.addEventListener('pointerdown',e=>{
  press=inLevel()&&e.target.matches('canvas')?{x:e.clientX,y:e.clientY}:null;
},true);
stage.addEventListener('click',tap);
select.onchange=()=>show(select.value);
by('equipment-dismiss').onclick=()=>show('');
by('guide-sticky').onclick=()=>{
  if(viewport.dataset.scene!=='calendar')return;
  window.afterHours.courseView('orientation');
  if(inLevel()){
    build();
    try{localStorage.setItem('after-hours/equipment-guide/seen','yes');}catch{}
    by('guide-sticky').querySelector('small').textContent='QUICK REFERENCE';
  }
};
by('guide-level-exit').onclick=()=>{
  if(!inLevel())return;
  show('');window.labCourse.calendar();
  requestAnimationFrame(()=>by('guide-sticky').focus({preventScroll:true}));
};
viewport.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&inLevel()&&selected){e.preventDefault();e.stopPropagation();show('');}
},true);
window.addEventListener('after-hours',()=>{
  if(inLevel()){build();return;}
  press=null;selected=null;card.hidden=true;select.value='';resetPreviews();
  for(const r of rows)r.halo.visible=false;
});
const fallbackEntry=()=>{
  if(stage.classList.contains('no-3d'))by('guide-sticky').hidden=viewport.dataset.scene!=='calendar';
};
new MutationObserver(fallbackEntry).observe(viewport,{attributes:true,attributeFilter:['data-scene']});
new MutationObserver(fallbackEntry).observe(stage,{attributes:true,attributeFilter:['class']});
fallbackEntry();
try{if(localStorage.getItem('after-hours/equipment-guide/seen')==='yes')by('guide-sticky').querySelector('small').textContent='QUICK REFERENCE';}catch{}
