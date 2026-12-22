import {uvWand,uvBeam} from './uv-wand.js?v=179';
import * as T from './vendor/three.module.min.js';

// Built lazily inside the Guided VIS scene. The cloned reader shares the VIS
// display texture, never the free bench's cell or its measurement state.
export function clockStage(h,kit){
  const {box,tube,ring,label,V,steel,darkSteel,flat,std,bone}=h;
  const {node,pane,rim,screen,panel,group,stage}=kit;
  const root=node(group),others=group.children.filter(o=>o!==root);
  let visibility=null;
  function activate(on){
    root.visible=on;
    if(on&&!visibility){
      visibility=others.map(o=>o.visible);
      others.forEach(o=>o.visible=false);
    }else if(!on&&visibility){
      others.forEach((o,i)=>o.visible=visibility[i]);visibility=null;
    }
  }
  const reader=kit.reader.clone();root.add(reader);reader.position.set(.337,0,.08);
  const ray=reader.getObjectByName('scan light');
  const cell=kit.cell.clone();root.add(cell);
  // The other courses can leave their clone source empty or amber.
  const liquid=cell.children[kit.cell.children.indexOf(kit.sample)];
  liquid.visible=true;
  liquid.material=flat(0xb5e3e6,{transparent:true,opacity:.74});
  const water=new T.Color(0xb5e3e6),gold=new T.Color(0xea9a36),navy=new T.Color(0x161342),uv=new T.Color(0x4f93ff);
  const lilac=flat(0xd1aeff),milk=flat(0xeeeeef);
  const targets={};
  function target(id,o,y,dx=0){targets[id]={o,y,dx};}
  function beaker(name,letter){
    const o=node(root);
    const fluid=tube(.143,1,flat(0xb5e3e6,{transparent:true,opacity:.85}),0,0,0,o,false);
    tube(.154,.307,pane,0,.169,0,o,false);
    for(const y of [.015,.324])ring(.154,.006,rim,0,y,0,o);
    for(let i=0;i<6;i++)box(i%2?.029:.05,.004,.006,bone,.061,.064+i*.04,.14,o,false);
    screen(o,.172,.064,0,.081,.156,-.38)(letter,'');
    const bar=box(.109,.025,.031,bone,0,.03,0,o,false);
    const lamp=ring(.144,.008,lilac,0,.199,0,o);
    target(name,o,.32);
    function fill(l,level=.17,light=0,spin=0){
      const tone=ClockLab.optical(l,light);
      fluid.position.y=.023+level/2;fluid.scale.y=Math.max(.001,level);
      fluid.material.color.copy(water);
      if(tone)fluid.material.color.lerp(gold,tone.brown).lerp(navy,tone.blue).lerp(uv,tone.glow);
      lamp.visible=tone?.glow>.24;lamp.position.y=level+.023;
      bar.visible=!!spin;bar.rotation.y=spin;
    }
    return {o,fill};
  }
  const left=beaker('left','I'),right=beaker('right','II'),cup=beaker('cup','Mix');
  const trials=[1,2,3].map((n,i)=>{
    const b=beaker('cup'+n,n+' mL');
    b.o.position.set((i-1)*.50,.052,.14);
    const plate=node(root,(i-1)*.50,0,.14);
    box(.423,.065,.455,darkSteel,0,.036,0,plate);
    const digits=screen(plate,.354,.103,0,.066,.233,-.75);
    return {...b,plate,digits};
  });
  const bottles={};
  for(const [key,title,sub] of [['starch','Starch','5 DROPS'],['soap','Detergent','5 DROPS'],['iodine','Iodine','TINCTURE 2%'],['vitamin','Vitamin C','ASCORBIC ACID']]){
    const o=bottles[key]=node(root);
    tube(.094,.189,std(key==='iodine'?0x895236:0x7c717e),0,.102,0,o);
    tube(.06,.049,steel,0,.22,0,o);
    tube(.028,.06,bone,0,.271,0,o);
    label(.172,.075,title,sub,'#f9ecdc','#322c40',0,.098,.094,o);
    target(key,o,.29);
  }
  const stirrer=node(root);
  box(.42,.067,.46,steel,0,.035,0,stirrer);
  tube(.185,.029,darkSteel,0,.081,0,stirrer);
  const digits=screen(stirrer,.285,.074,0,.056,.231,-.62);
  const stir=node(root);tube(.011,.442,rim,0,.223,0,stir);
  target('rod',stir,.38);
  const wand=uvWand(h,root),light=wand.group,beam=uvBeam(root);
  const aim=V(),tip=V(),axis=V(-1,0,0),direction=V(),hand=V(),angle=new T.Quaternion();
  light.scale.setScalar(.84);
  target('lamp',light,.115);
  const jet=tube(.009,1,milk,0,0,0,root,false);
  const halo=ring(.145,.009,lilac,0,0,0,root);
  const pip=kit.tip.clone();root.add(pip);
  target('cell',cell,.229);
  target('led',reader,.33,-.30);target('other',reader,.33,.116);
  const bound=x=>Math.max(0,Math.min(1,x));
  function draw(camera,now,writing){
    activate(true);
    const m=ClockGuideUI.motion,s=ClockGuideUI.run;
    const last=s.events.at(-1),review=ClockGuideUI.review&&last&&!m;
    const [part,p]=review?[last.part,last.p]:ClockGuide.step(s);
    const osc=part==='A'||part==='D',ba=part==='Ba',bb=part==='Bb',timed=part==='C';
    const u=m?bound((now-m.start)/m.duration):0;
    const action=m?.phase;
    // Return the reagent dropper before introducing the transfer pipette.
    const assisted=action==='quench'||action==='restore';
    const reach=T.MathUtils.smoothstep(u,0,assisted?.115:.19)*
      (1-T.MathUtils.smoothstep(u,assisted?.186:.332,assisted?.31:.53));
    const lift=bb&&p==='light'&&!review?bound(u/.68):1;
    const trial=timed?(m?.id||last?.id):null;
    const selected=trials.findIndex((b,i)=>trial==='cup'+(i+1));
    const lit=part==='D'||timed&&selected>=0||bb&&lift>.65;
    reader.visible=cell.visible=bb;light.visible=lit||bb;
    wand.set(lit?1:0);
    if(light.visible){
      const x=timed?trials[selected].o.position.x:bb?-.422:-.226;
      const side=x>0?1:-1;
      aim.set(x,timed?.245:bb?.223:.31,.15);
      // The lesson demonstrates the same hand tool, aimed at just one cup.
      light.position.set(-.39,0,-.205).lerp(hand.set(x+side*.285,.565,.405),lift);
      direction.subVectors(aim,light.position).normalize();
      light.quaternion.identity().slerp(angle.setFromUnitVectors(axis,direction),lift);
      tip.copy(wand.tip).multiplyScalar(light.scale.x).applyQuaternion(light.quaternion).add(light.position);
    }
    beam(tip,aim,.12,lit?1:0);
    jet.visible=pip.visible=halo.visible=false;
    for(const o of Object.values(bottles))o.visible=false;
    const set=(key,x,z)=>{
      const o=bottles[key];o.visible=true;o.position.set(x,0,z);o.rotation.z=0;
    };
    for(const [i,b] of trials.entries()){
      b.o.visible=b.plate.visible=timed;
      if(!timed)continue;
      const n=i+1,l=ClockGuide.mix('C',n),end=ClockLab.delay(l),running=m?.id==='cup'+n;
      const seconds=s.times[n]??(running?end*bound((u-.21)/.68):null);
      if(seconds===null)l.ascorbic=0;else l.rx.age=seconds;
      b.fill(l,.167+n*.006,i===selected?1:0);
      b.digits(seconds===null?'Ready':seconds.toFixed(1)+' s',n+' mL');
      if(running&&u<.25){
        const o=bottles.vitamin;set('vitamin',b.o.position.x-.16,.14);
        o.position.y=.58;o.rotation.z=-2.45;
        jet.visible=true;jet.position.set(b.o.position.x,.336,.14);jet.scale.y=.16;
      }
    }
    left.o.visible=right.o.visible=stirrer.visible=osc;
    cup.o.visible=ba||bb;
    stir.visible=p==='stir';
    if(osc){
      const d=part==='D',src=d?right:left,dst=d?left:right;
      targets.cup=targets[d?'left':'right'];
      stirrer.position.set(d?-.226:.226,0,.115);
      left.o.position.set(d?-.226:-.36,d?.096:.006,.115);
      right.o.position.set(d?.36:.226,d?.006:.096,.115);
      left.o.rotation.z=right.o.rotation.z=0;
      if(p==='stir'){
        stir.position.set(-.36+.586*bound((u-.34)/.24)+.04*Math.cos(u*35),.04+.39*Math.sin(Math.PI*bound((u-.3)/.32)),.1+.04*Math.sin(u*35));
        stir.rotation.z=.21;
      }
      if(p==='indicator')set('starch',-.035,-.233);
      if(p==='choose'){set('starch',-.535,-.2);set('soap',.49,-.2);}
      const pouring=['cycle','visible'].includes(action),finished=p==='report'||review;
      const f=finished?1:pouring?bound((u-.144)/.16):0;
      const l=ClockGuide.mix(part),period=ClockLab.period(l);
      l.rx.age=finished?period*2:period*2*bound((u-.25)/.72);
      src.fill(null,.112*(1-f));
      dst.fill(f>.3?l:null,.11+.108*f,lit?1:0,action?u*43:0);
      digits(l.rx.age.toFixed(1)+' s',d?'LONG UV':'STIR');
      if(pouring){
        const lift=Math.sin(Math.PI*bound(u/.42)),sign=d?-1:1;
        src.o.position.x+=.27*sign*lift;src.o.position.y+=.59*lift;
        src.o.rotation.z=-sign*1.40*lift;
        if(u>.142&&u<.28){
          jet.visible=true;jet.position.set(dst.o.position.x,.453,.115);jet.scale.y=.39;
        }
      }
    }else targets.cup={o:cup.o,y:.32,dx:0};
    if(ba||bb){
      cup.o.position.set(ba?0:-.422,.003,.173);
      if(ba||p==='quench')set('iodine',ba?-.471:-.035,-.115);
      if(ba||p==='restore')set('vitamin',ba?.471:-.035,-.115);
      const stage=ba?(p==='clear'?1:0):p==='restore'?1:0;
      const drop=['iodine','quench','clear','restore'].includes(p)&&(review||u>(assisted?.155:.26));
      const l=ClockGuide.mix(part,stage+Number(drop));
      cup.fill(l,.197,lit?1:0);
      if(bb){
        const measuring=['quench','restore','scan'].includes(action),zero=action==='zero';
        const home=V(-.108,.006,.39),seat=V(.471,.286,.019);
        const transfer=assisted?bound((u-.32)/.68):u;
        const lift=measuring?bound(transfer/.24)-bound((transfer-.58)/.22):zero?1-bound(u/.65):['light','zero'].includes(p)?1:0;
        cell.position.copy(seat).lerp(home,lift);
        cell.position.y+=.25*Math.sin(lift*Math.PI);cell.rotation.z=0;
        // Empty, condition and refill on the way back to the reader.
        const level=measuring?1-bound((transfer-.15)/.1)+bound((transfer-.49)/.09):1;
        liquid.scale.y=Math.max(.001,level);liquid.position.y=.0045+.0855*level;
        const previous=p==='scan'?null:ClockGuide.mix('Bb',stage);
        const signal=ClockLab.optical(measuring&&transfer<.49?previous:!measuring&&p==='scan'&&!review?null:l,1);
        liquid.material.color.copy(water);
        if(signal&&!(p==='light'||p==='zero'||p==='excite'))
          liquid.material.color.lerp(gold,signal.brown).lerp(uv,signal.glow);
        ray.visible=(zero||measuring)&&transfer>.80;ray.material=lilac;
        if(measuring&&transfer>0&&transfer<.6){
          pip.visible=true;pip.rotation.z=0;
          pip.position.copy(cup.o.position).lerp(home,bound((transfer-.23)/.25));
          pip.position.y=.255+.17*Math.sin(Math.PI*bound((transfer-.23)/.25));
        }
        const row=s.clockRun.spectra.at(-1);
        panel(ray.visible?'Scanning':row?row.height+' a.u.':s.led?'405 nm':s.uvBlank?'Blank set':'VIS 03',row?'452 nm':s.led?'Excitation':'DI blank');
      }
    }
    if(m&&bottles[m.id]?.visible){
      const o=bottles[m.id],to=osc?right.o:cup.o;
      o.position.lerp(V(to.position.x-.147,.625,to.position.z),reach);
      o.rotation.z=-2.46*reach;
      if(reach>.91){
        jet.visible=true;jet.position.set(to.position.x,.33,to.position.z);jet.scale.y=.197;
      }
    }
    root.updateMatrixWorld();
    const pick=[];
    if(!writing&&!m){
      const w=stage.clientWidth,H=stage.clientHeight;
      const buttons=document.querySelectorAll('#vis-markers button');
      for(const b of buttons){
        const id=b.dataset.target,{o,y,dx}=targets[id];
        const pos=o.localToWorld(V(dx,y,0));
        if(buttons.length===1){
          halo.visible=true;halo.position.copy(root.worldToLocal(pos.clone()));halo.scale.setScalar(id==='rod'?.47:1);
        }
        const a=pos.project(camera),margin=b.offsetWidth/2+6;
        b.style.left=T.MathUtils.clamp((1+a.x)*w/2,margin,w-margin)+'px';
        b.style.top=T.MathUtils.clamp((1-a.y)*H/2-29,77,H-113)+'px';
        pick.push({id,object:id==='led'||id==='other'?reader.children[kit.reader.children.indexOf(kit.keys[id==='led'?0:1])]:o});
      }
    }
    return pick;
  }
  return {draw,activate};
}
