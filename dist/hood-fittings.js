import * as T from './vendor/three.module.min.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const key='after-hours-hood-fittings-v1';
export function readFittings(raw){
  let data;
  try{data=JSON.parse(raw);}catch{}
  return {opening:Number.isFinite(data?.opening)?clamp(data.opening):1,lit:data?.lit!==false};
}

// Project the two stops on the actual sash guides. Invert perspective along
// that line, rather than treating a pixel as a fixed distance in the room.
export function travelAt(projection,x,y){
  const {a,b}=projection,dx=b.x-a.x,dy=b.y-a.y;
  const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/Math.max(1,dx*dx+dy*dy));
  return t*a.depth/((1-t)*b.depth+t*a.depth);
}

export function hoodFittings(h,hood,{clear,front,deck,width},top,fixture,baffle){
  const {box,plane,steel,silver,charcoal,darkSteel,flat,V,label}=h;
  const bottom=deck+.032,head=1.746,side=width/2-.085;
  const root=new T.Group(),rail=new T.Group();
  root.name='Vent 03 fittings';rail.name='Sliding sash rail';
  hood.add(root);root.add(rail);
  box(clear+.05,.062,.065,steel,0,0,front-.036,rail,false);
  let trim;
  function setHigh(high){
    if(!high){trim?.removeFromParent();return;}
    if(!trim){
      trim=new T.Group();
      box(clear,.009,.013,charcoal,0,-.026,front-.004,trim,false);
      for(const x of [-.17,.17])box(.086,.005,.006,silver,x,0,front+.077,trim,false);
      trim.traverse(o=>{if(o.isMesh)o.raycast=()=>{};});
    }
    if(!trim.parent)rail.add(trim);
  }
  for(const x of [-.247,.247])box(.04,.045,.072,silver,x,0,front+.015,rail,false);
  const grip=box(.55,.052,.045,charcoal,0,0,front+.054,rail,false);
  grip.name='Sash handle';
  label(.125,.038,'SASH','','#ebe6e3','#383944',0,0,front+.08,rail);
  const pane=plane(clear,1,flat(0x9caeca,{transparent:true,opacity:.116,depthWrite:false,side:T.DoubleSide}),0,0,front-.03,root);
  const stripe=plane(.031,1,flat(0xe7eafa,{transparent:true,opacity:.21,depthWrite:false}),-.87,0,front-.027,root);
  pane.name='Hood sash glass';
  box(.132,.226,.041,charcoal,side,.86,front+.012,root,false);
  label(.119,.046,'LIGHT','','#e9e7e0','#363744',side,.936,front+.034,root);
  const rocker=box(.087,.117,.049,darkSteel,side,.833,front+.045,root,false);
  rocker.name='Hood work light switch';
  const led=flat(0xffebb5,{toneMapped:false});
  box(.05,.013,.003,led,0,.026,.027,rocker,false);
  // The transparent viewport controls own input. Keep the existing glass,
  // hose and deck ray targets available, including through the lower pane.
  root.traverse(o=>{if(o.isMesh)o.raycast=()=>{};});
  let choice=readFittings(),open=1,lit=true,drag=null,glide=null;
  try{choice=readFittings(localStorage.getItem(key));}catch{}
  function save(){try{localStorage.setItem(key,JSON.stringify(choice));}catch{}}
  function pose(u,on){
    open=clamp(u);lit=on;
    rail.position.y=bottom+open*(top-bottom);
    const gap=head-rail.position.y-.02;
    pane.scale.y=stripe.scale.y=gap;
    pane.position.y=stripe.position.y=head-gap/2;
    stripe.rotation.z=-.08;
    rocker.rotation.x=on?.24:-.24;
    led.color.setHex(on?0xffebb5:0x716e68);
    fixture.material.color.setHex(on?0xdde8ef:0x515464);
    baffle.material.color.setScalar(on?1:.37);
  }
  pose(1,true);
  function connect(stage,camera,architecture,frames,reduced,available){
    function control(id,title){
      const el=document.createElement('button');
      el.type='button';el.id=id;el.className='hood-fitting';el.hidden=true;
      el.setAttribute('aria-label',title);el.title=title;
      stage.append(el);
      return el;
    }
    const pull=control('hood-sash','Hood sash · drag or tap to open and close');
    const light=control('hood-light','Hood work light');
    pull.setAttribute('role','slider');
    pull.setAttribute('aria-orientation','vertical');
    pull.setAttribute('aria-valuemin','0');pull.setAttribute('aria-valuemax','100');
    function screen(x,y,z){
      const p=hood.localToWorld(V(x,y,z)).applyMatrix4(camera.matrixWorldInverse);
      const depth=-p.z;p.applyMatrix4(camera.projectionMatrix);
      return {depth,x:(1+p.x)*stage.clientWidth/2,y:(1-p.y)*stage.clientHeight/2};
    }
    const path=()=>({a:screen(0,bottom,front+.077),b:screen(0,top,front+.077)});
    const distance=({a,b})=>Math.hypot(a.x-b.x,a.y-b.y);
    function put(el,p,width){
      el.hidden=p.depth<.09||p.x<4||p.y<4||p.x>stage.clientWidth-4||p.y>stage.clientHeight-4;
      if(el.hidden)return;
      el.style.left=p.x+'px';el.style.top=p.y+'px';el.style.width=width+'px';
    }
    function settle(value,animate=false){
      choice.opening=clamp(value);
      glide=animate&&!reduced.matches?{from:open,start:performance.now()}:null;
      frames();
    }
    const toggle=()=>{settle(choice.opening<.5?1:0,true);save();};
    function finish(cancel){
      if(!drag)return;
      const {id,moved,from}=drag;
      drag=null;
      if(pull.hasPointerCapture(id))pull.releasePointerCapture(id);
      if(cancel)settle(from);
      else if(!moved)toggle();
      else save();
    }
    pull.addEventListener('pointerdown',e=>{
      if(drag||!available()||e.button!==0)return;
      const r=stage.getBoundingClientRect(),line=path();
      if(distance(line)<1)return;
      e.preventDefault();
      pull.setPointerCapture(e.pointerId);
      const x=e.clientX-r.left,y=e.clientY-r.top;
      const p=screen(0,rail.position.y,front+.077);
      drag={id:e.pointerId,x,y,r,line,from:choice.opening,dx:p.x-x,dy:p.y-y,moved:false};
      glide=null;
    });
    pull.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      if(!available())return finish(true);
      const {r,x,y,dx,dy,line}=drag,u=e.clientX-r.left,v=e.clientY-r.top;
      if(!drag.moved&&Math.hypot(u-x,v-y)<4)return;
      drag.moved=true;settle(travelAt(line,u+dx,v+dy));
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture']){
      pull.addEventListener(name,e=>{if(drag?.id===e.pointerId)finish(name!=='pointerup'||!available());});
    }
    window.addEventListener('blur',()=>finish(true));
    document.addEventListener('visibilitychange',()=>{if(document.hidden)finish(true);});
    pull.addEventListener('click',e=>{if(!e.detail&&available()&&!drag)toggle();});
    pull.addEventListener('keydown',e=>{
      if(!available()||drag)return;
      const v=choice.opening;
      const next={ArrowUp:v+.05,ArrowRight:v+.05,ArrowDown:v-.05,ArrowLeft:v-.05,
        Home:0,End:1,PageUp:v+.2,PageDown:v-.2}[e.key];
      if(next===undefined)return;
      e.preventDefault();e.stopPropagation();settle(next);save();
    });
    light.addEventListener('click',()=>{
      if(!available())return;
      choice.lit=!choice.lit;save();frames();
    });
    function update(now,lab){
      const enabled=lab&&available();
      if(!enabled)finish(true);
      if(!lab||reduced.matches)glide=null;
      const u=glide?T.MathUtils.smoothstep(now-glide.start,0,340):1;
      const target=lab?choice.opening:1,lightOn=!lab||choice.lit;
      const value=glide?T.MathUtils.lerp(glide.from,target,u):target;
      if(u===1)glide=null;
      if(open!==value||lit!==lightOn){
        pose(value,lightOn);architecture.setHoodLight(lightOn);
      }
      if(glide)frames();
      if(!enabled||camera.position.z<=hood.position.z+front||
        camera.position.distanceToSquared(hood.position)>20){
        pull.hidden=light.hidden=true;return;
      }
      const p=screen(0,rail.position.y,front+.077);
      const edge=screen(.275,rail.position.y,front+.077);
      put(pull,p,Math.max(44,Math.abs(edge.x-p.x)*2));
      put(light,screen(side,.833,front+.07),44);
      const percent=Math.round(100*open);
      pull.setAttribute('aria-valuenow',String(percent));
      pull.setAttribute('aria-valuetext',percent+'% open');
      light.setAttribute('aria-pressed',String(lit));
    }
    return {update,cancel:()=>finish(true)};
  }
  return {root,connect,setHigh};
}
