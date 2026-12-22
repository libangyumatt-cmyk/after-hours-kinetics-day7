import * as T from './vendor/three.module.min.js';
import {extractionBench} from './guided-extraction.js?v=195';
import {hoodBench} from './hood-vacuum.js?v=195';
import {leafPrep} from './spinach.js?v=187';

// Reuse the room's extraction models and the actual VIS controls. All
// transforms are local to the teaching bench, including in Review.
export function pigmentStage(h,kit){
  const {box,tube,ring,V,flat,bone,darkSteel}=h;
  const {node,pane,rim,screen,panel,group,stage}=kit;
  const root=node(group),others=group.children.filter(o=>o!==root);
  let visibility=null;
  function activate(on){
    root.visible=on;
    if(on&&!visibility){visibility=others.map(o=>o.visible);others.forEach(o=>o.visible=false);}
    else if(!on&&visibility){others.forEach((o,i)=>o.visible=visibility[i]);visibility=null;}
  }
  const clone=source=>{const o=source.clone();root.add(o);return o;};
  const reader=clone(kit.reader),cell=clone(kit.cell),pip=clone(kit.tip);
  reader.position.set(.337,0,.08);
  const smooth=T.MathUtils.smoothstep;
  const plunger=pip.children.find(o=>o.isGroup);
  const droplet=tube(.009,.062,flat(0x739249),0,.045,0,pip,false);
  // Timed stops follow the actual seats. Leave the tip upright on entry
  // and clear both rims before translating between liquids.
  function travel(u,path){
    const next=path.findIndex(([at])=>at>u);
    if(next<=0)return pip.position.copy(path.at(-1)[1]);
    const [start,from]=path[next-1],[end,to,arc=0]=path[next];
    const t=smooth(u,start,end);
    pip.position.copy(from).lerp(to,t);
    pip.position.y+=arc*Math.sin(Math.PI*t);
    pip.rotation.z=.065*Math.sin(2*Math.PI*t)*arc/.15;
  }
  const beam=reader.getObjectByName('scan light'),milk=flat(0xe5dbff);
  const liquid=cell.children[kit.cell.children.indexOf(kit.sample)];
  liquid.material=flat(0xbbdfd8,{transparent:true,opacity:.78});
  const halo=ring(.138,.01,milk,0,0,0,root);
  let extraction;
  function vial(x,z,r){
    const o=node(root,x,0,z);
    tube(r,.316,pane,0,.171,0,o,false);
    for(const y of [.014,.329])ring(r,.005,rim,0,y,0,o);
    const fill=tube(r*.91,1,flat(0x56772b,{transparent:true,opacity:.83}),0,0,0,o,false);
    for(let i=0;i<5;i++)box(.04,.003,.006,bone,r*.33,.09+.044*i,r-.004,o,false);
    const print=screen(o,.19,.062,0,.078,r+.006,-.18);
    return {o,set(color,height,title,sub=''){
      fill.material.color.setHex(color);fill.scale.y=height;fill.position.y=.022+height*.5;
      print(title,sub);
    }};
  }
  const cup=vial(-.385,.2,.122),donor=vial(-.605,-.18,.094),solvent=vial(-.264,-.18,.094);
  const pieces={};
  for(const id of ['mortar','tlc']){
    const o=node(root);
    const show=kit.extractionPiece(id,Glassware.specs[id],o);
    pieces[id]={o,show};
  }
  const prep=leafPrep(h,kit,root,pieces.mortar,clone);
  const pool=tube(.112,.043,flat(0xb5bdd4),0,.044,0,pieces.tlc.o,false);
  const plate=pieces.tlc.o.children.find(o=>o.isGroup);
  const clock=node(root,0,.024,.42);
  box(.52,.082,.164,darkSteel,0,.025,0,clock,false);
  const display=screen(clock,.46,.13,0,.074,.058,-.87);
  const readout=clock.children.at(-1);
  const led=kit.keys.map(k=>reader.children[kit.reader.children.indexOf(k)]);
  const bound=x=>Math.min(1,Math.max(x,0));
  function draw(camera,now,writing){
    activate(true);
    const s=PigmentGuideUI.run,m=PigmentGuideUI.motion,review=PigmentGuideUI.review&&!m&&s.events.length;
    const last=s.events.at(-1),[part,p]=review?[last.part,last.p]:PigmentGuide.step(s);
    const u=m?bound((now-m.start)/m.duration):review?1:0;
    const v=s.glass.vessels,trial=m?.trial.glass.vessels||v;
    const C=part==='C',D=part==='D',serial=p.startsWith('serial');
    const targets={reader,cell,cup:cup.o,violet:led[0],green:led[1],plate:plate||pieces.tlc.o,jar:pieces.tlc.o,
      mortar:pieces.mortar.o};
    for(const o of root.children)o.visible=false;
    const preparing=C&&['collect','paper','tare','weigh','tipLeaves'].includes(p);
    const extracting=C&&!preparing&&p!=='grind';
    root.position.set(0,0,0);
    if(extracting)root.position.copy(group.worldToLocal(V(hoodBench.x,hoodBench.y,hoodBench.z)));
    root.scale.setScalar(extracting?hoodBench.scale:1);
    if(preparing){
      Object.assign(targets,prep.draw(p,u,s,m?.trial));
    }else if(!C&&!D){
      const blanks=['water','zero'].includes(p),load=p==='load',seat=['abs','emit','led','compare','report'].includes(p);
      const dye=p==='blue'?0x335ccc:p==='yellow'?0xe7c82c:p==='blend'?0x8cac35:blanks?0xb3d6e3:0x48763c;
      reader.visible=cell.visible=true;cup.o.visible=!blanks;
      const title=serial?Pigments.levels[+p.at(-1)+1]+' ppm':p==='blue'?'Blue':p==='yellow'?'Yellow':p==='blend'?'1 : 1':part==='A'||part==='B'?'6 ppm':'Leaf';
      const assisted=serial||p==='blend',scanOnly=seat||blanks;
      const first=smooth(u,.157,.218),second=smooth(u,.386,.449);
      const fill=assisted?(first+second)/2:1;
      cup.set(dye,.008+.212*fill,title,serial?(u>.45?'4 mL':''):'');
      if(assisted){
        donor.o.visible=solvent.o.visible=true;
        donor.set(serial?0x507838:0x325df0,.205-.072*smooth(u,.052,.102),serial?'Previous':'Blue');
        solvent.set(serial?0xc4e0eb:0xf7d137,.205-.072*smooth(u,.284,.333),serial?'Heptane':'Yellow');
      }
      const home=V(-.094,.007,.36),well=V(.471,.286,.019);
      const f=assisted?smooth(u,.449,.731):smooth(u,.014,.613);
      const seatTime=assisted?.733:.59;
      const lift=seat?(p==='abs'?1-smooth(u,.057,.566):0):blanks?1-smooth(u,.037,.496):load?1:
        1-smooth(u,seatTime,assisted?.866:.822);
      // Between repeats remove the previous cell before dispensing.
      const returnCell=assisted?1-smooth(u,0,.153):0;
      const raised=lift*(1-returnCell);
      cell.position.copy(well).lerp(home,raised);
      cell.position.y+=.317*Math.sin(raised*Math.PI);
      const sample=scanOnly?1:smooth(f,.61,.82);
      liquid.visible=scanOnly||sample>0||returnCell>0;
      liquid.scale.y=Math.max(.005,sample,returnCell);
      liquid.position.y=.005+.085*liquid.scale.y;
      liquid.material.color.setHex(dye);
      if(m&&!scanOnly){
        const above=(o,y)=>V(o.position.x,y,o.position.z);
        const raised=above(cup.o,.44),draw=above(cup.o,.176),dispense=home.clone().add(V(0,.149,0));
        pip.visible=assisted?u<.73:f<1;
        pip.rotation.z=0;
        let press=0,loaded=0;
        if(assisted&&u<.449){
          const src=above(donor.o,.164),diluent=above(solvent.o,.165),drop=above(cup.o,.268);
          travel(u,[[0,above(donor.o,.54)],[.048,src],[.093,src],[.165,drop,.234],[.207,drop],
            [.283,diluent,.241],[.328,diluent],[.404,drop,.228],[.432,drop],[.449,raised]]);
          loaded=smooth(u,.044,.093)-first+smooth(u,.28,.33)-second;
          press=smooth(u,0,.048)-smooth(u,.05,.092)+first-smooth(u,.28,.33)+second;
        }else{
          travel(f,[[0,raised],[.177,draw],[.32,draw],[.604,dispense,.257],[.79,dispense],[1,V(-.138,.79,.281)]]);
          loaded=smooth(f,.17,.32)-sample;
          press=1-smooth(f,.17,.32)+sample-smooth(f,.81,.98);
        }
        droplet.visible=loaded>.01;droplet.scale.y=Math.max(.01,loaded);
        if(plunger)plunger.position.y=.468-.032*press;
      }
      const start=scanOnly?p==='abs'||blanks?.56:.055:assisted?.861:.817;
      const sweep=smooth(u,start,.968),scanning=!!m&&!load&&p!=='led'&&u>=start&&u<.969;
      beam.visible=scanning;
      beam.position.z=.057*Math.sin(sweep*Math.PI*2);
      led.forEach((key,i)=>key.position.y=.285-(p==='led'&&!i?.018*Math.sin(Math.PI*smooth(u,.14,.81)):0));
      const row=(m&&u>.97?m.trial:s).chlRun.spectra.at(-1);
      const zero=blanks||p==='blue'&&!(m&&u>.97||review)||load;
      const preparing=assisted&&m&&u<start;
      panel(scanning?'Scanning':preparing?u<.218?'Aliquot':u<.449?'Dilute':u<seatTime?'Fill cell':'Seat cell':zero?'Baseline':row?row.value.toFixed(row.led?1:3)+(row.led?' a.u.':' AU'):'VIS 03',
        preparing?title:scanning?'VIS 03':zero?(p==='water'||p==='blue'?'DI water':'Heptane'):row?row.nm+' nm':'Absorbance');
    }else{
      clock.visible=true;
      clock.position.set(0,.024,.42);
      // Clear the case edge at the shallower extraction viewing angle.
      const low=C&&p!=='grind';
      readout.position.set(0,low?.093:.074,low?.074:.058);
      readout.rotation.x=low?-.54:-.87;
      if(C&&p==='grind'){
        const mortar=pieces.mortar.o;
        mortar.visible=true;mortar.position.set(0,0,0);mortar.scale.setScalar(1.95);
        prep.grind(u);
        display('3.0000 g','2 min · accelerated');
      }else if(C){
        clock.position.set(-.363,.024,.31);
        extraction??=extractionBench(h,kit,root);
        Object.assign(targets,extraction.draw(p,u,v,trial,display));
      }else{
        const jar=pieces.tlc;
        jar.o.visible=true;jar.o.position.set(0,.005,-.067);jar.o.scale.setScalar(1.73);
        const growing=p==='run';
        const t=growing?smooth(u,.02,.982):p==='mark'?1:0;
        const strip=structuredClone((m?trial:v).tlc.plate||{spots:0,pigment:0});
        strip.inJar=growing||p==='mark'&&u<.26;
        strip.circled=strip.mark=p==='mark'&&u>.57;
        if(strip.mark)strip.mark=5.5;
        strip.front=5.5*t;
        jar.show({plate:strip,ml:5,solution:{eluent:5000}},0,{water:pool});
        if(p==='spot'&&m){
          pip.visible=true;pip.position.set(0,.35+.15*Math.abs(Math.cos(3*u*Math.PI)),.19);
        }
        display(p==='spot'?'Silica · 1 cm':'Front '+(5.5*t).toFixed(1)+' cm',p==='spot'?'3 spots · air dry':p==='run'?'Time lapse':'Pencil mark');
      }
    }
    root.updateMatrixWorld();
    const pick=[];
    if(!writing&&!m){
      const w=stage.clientWidth,h=stage.clientHeight;
      const buttons=document.querySelectorAll('#vis-markers button');
      for(const b of buttons){
        const id=b.dataset.target,o=targets[id];
        if(!o)continue;
        const pos=o.getWorldPosition(V());
        if(p==='layer')new T.Box3().setFromObject(o,true).getCenter(pos);
        else if(id==='filter')pos.y+=.186*hoodBench.scale;
        else if(id==='funnel')pos.y+=.747*hoodBench.scale;
        else if(preparing)pos.y+=({bag:.202,balance:.32,paper:.05,leafMortar:.32})[id];
        else if(o.isGroup)pos.y+=id==='cell'?.225:id==='reader'?.35:id==='cup'?.32:id==='mortar'?.554:.52;
        const a=pos.clone().project(camera),margin=b.offsetWidth/2+6;
        let x=T.MathUtils.clamp((1+a.x)*w/2,margin,w-margin),y=T.MathUtils.clamp((1-a.y)*h/2-28,76,h-116);
        if(id==='bag'&&p==='collect'){
          const lip=kit.pickup().localToWorld(V(0,1.01,.266)).project(camera);
          y=Math.min(h-103,(1-lip.y)*h/2+32);
        }
        else if(buttons.length===1){
          halo.visible=true;halo.position.copy(root.worldToLocal(pos));
          halo.scale.setScalar(id==='cell'?.55:1);
        }else if(p==='led')x+=id==='violet'?-25:12;
        else if(p==='layer'){
          // Keep both phase surfaces visible, even on narrow screens.
          const edge=pos.clone().add(V(.154*hoodBench.scale,0,0)).project(camera);
          const distance=Math.max(66,(edge.x-a.x)*w/2+margin);
          x+=id==='upper'?-distance:distance;
          y+=(id==='upper'?15:48);
        }
        b.style.left=T.MathUtils.clamp(x,margin,w-margin)+'px';b.style.top=y+'px';
        pick.push({id,object:o});
      }
    }
    return pick;
  }
  return {draw,activate};
}
