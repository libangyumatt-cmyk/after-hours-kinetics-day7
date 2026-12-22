'use strict';
// Teaching model. All bands, rates, yields and detector responses below are
// synthetic. Tracers use µL of stock, µg of extracted pigment and g of pulp.
const Pigments=(()=>{
  const standard='Chlorophyll a 6 ppm';
  const liquids={'n-Heptane':'heptane',Acetone:'acetone',Tartrazine:'yellowDye',Erioglaucine:'blueDye','TLC eluent':'eluent',[standard]:'stdChl'};
  const keys=[...Object.values(liquids),'pigment','pulp','organic','driedChl'];
  const present=l=>keys.some(k=>l?.[k]>0);
  const pieces=[
    ['mortar','Mortar',-.735,.145,.184,40,85],
    ['extractor','Erlenmeyer',-.452,.111,.311,50,44],
    ['filter','Vacuum filter',-.16,.143,.418,125,79],
    ['separator','Separatory funnel',.145,.131,.485,50,58],
    ['organic1','Tube 1',.367,.061,.269,20,14],
    ['organic2','Tube 2',.52,.061,.269,20,14],
    ['tlc','TLC chamber',.743,.129,.372,35,62]
  ];
  const start=()=>({spectra:[],plates:[],weighings:[],notes:''});
  const levels=[6,3,1.5,.75,.375];
  const peaks=[['Carotenes','#e89a28',.94],['Pheophytin','#867854',.78],['Chl a','#167861',.62],['Chl b','#84a637',.46],['Xanthophylls','#f1c542',.26]];
  const tn=(v,k)=>v?.solution?.[k]||0;
  const clip=x=>Math.max(0,Math.min(1,x));
  function update(g,dt){
    const worked=seconds=>seconds>120-1e-7?120:seconds;
    for(const [id,v] of Object.entries(g.vessels)){
      if(v.agitate>0){
        const step=Math.min(v.agitate,dt);
        v.agitate-=step;
        if(v.agitate<1e-7)v.agitate=0;
        // Leaf texture changes under the pestle independently of extraction.
        if(id==='mortar'&&v.leaves)v.crushed=worked((v.crushed??v.ground??0)+step);
        if(id==='mortar'&&v.leaves&&tn(v,'acetone')){
          const yieldMg=.14*v.leaves*clip(v.solution.acetone/3000);
          v.solution.pigment=(v.solution.pigment||0)+yieldMg*1000*step/120;
          v.ground=worked((v.ground||0)+step);
        }
      }
      if(id==='separator'&&!v.sealed&&v.vents)v.rest=Math.min(120,(v.rest||0)+dt);
      if(v.plate){
        const p=v.plate;
        if(p.inJar&&v.ml)p.front=Math.min(6,p.front+dt*.022*clip(v.ml/4));
        else if(p.spots)p.dry=Math.min(60,(p.dry||0)+dt);
      }
    }
  }
  function actions(id,v){
    switch(id){
      case 'mortar':return [['grind',v.agitate?'Stop pestle':'Grind']];
      case 'extractor':return [['swirl',v.agitate?'Stop swirl':'Swirl']];
      case 'filter':return [['vacuum','Apply vacuum']];
      case 'separator':return [['shake',v.sealed?'Vent':'Cap & swirl']];
      case 'tlc':{
        const p=v.plate;
        if(!p)return [['line','Pencil baseline']];
        if(p.inJar)return [['lift','Lift plate']];
        if(p.front)return [['mark','Mark front'],['circle','Circle bands'],['replace','Discard plate']];
        return [['develop','Lower & cap'],['replace','Discard plate']];
      }
      default:return [];
    }
  }
  // A packet contains twelve model leaves. The lab owns the packet even
  // when its notebook is paused. A migrated run keeps its existing pulp.
  function issue(g){
    if(!g.paperLeaves)g.spinachLeft=6;
  }
  function fromBag(g,source,id){
    if(source!=='Spinach')return 0;
    const left=g.spinachLeft??Math.max(0,6-(g.vessels.mortar.leaves||0));
    if(!(left>0))return 0;
    const n=Math.min(.5,left);
    if(id==='pan'&&g.paper==='pan'&&!g.solid)g.paperLeaves=(g.paperLeaves||0)+n;
    else if(id!=='mortar'||!addLeaves(g.vessels.mortar,n))return 0;
    g.spinachLeft=left-n;
    return n;
  }
  // Only the loose, unmixed portion still on the pan can go back.
  // Quantities move together, independently of the balance offset.
  function returnable(g,source){
    return source==='Spinach'&&g.paper==='pan'&&!g.solid&&g.paperLeaves>=.5&&
      g.spinachLeft>=0&&g.spinachLeft+g.paperLeaves<=6;
  }
  function toBag(g,source){
    if(!returnable(g,source))return 0;
    g.spinachLeft+=.5;
    g.paperLeaves-=.5;
    if(!g.paperLeaves)delete g.paperLeaves;
    return .5;
  }
  function addLeaves(v,n){
    if(!n||!['table','pan'].includes(v.slot)||v.ml>=40)return false;
    // Adding fresh leaves to partly processed leaves preserves the work
    // already done. Only the remaining pigment may be extracted.
    const old=v.leaves||0;
    v.leaves=old+n;
    if(v.crushed)v.crushed*=old/v.leaves;
    if(v.ground){
      v.ground*=old/v.leaves;
      if(v.agitate)v.agitate=120-v.ground;
    }
    return true;
  }
  function operate(w,id,key,G){
    const g=w.glass,v=g.vessels[id],s=v.solution,r=w.chlRun,p=v.plate;
    if(!['pan','table'].includes(v.slot)||!actions(id,v).some(([a])=>a===key))return false;
    switch(key){
      case 'grind':{
        if(!v.leaves)return false;
        const done=tn(v,'acetone')?v.ground:v.crushed??v.ground;
        v.agitate=v.agitate?0:Math.max(0,120-(done||0));break;
      }
      case 'swirl':
        if(!s)return false;
        v.agitate=v.agitate?0:60;s.swirled=true;break;
      case 'vacuum':
        if(!s)return false;
        v.cake=(v.cake||0)+(s.pulp||0);delete s.pulp;s.filtered=true;break;
      case 'shake':
        if(!s)return false;
        v.sealed=!v.sealed;
        if(!v.sealed)v.vents=(v.vents||0)+1;
        v.rest=0;break;
      case 'line':v.plate={spots:0,front:0,pigment:0};break;
      case 'develop':p.inJar=true;p.blurred=!!(p.large||p.dry<60||v.ml>8);break;
      case 'lift':p.inJar=false;break;
      case 'mark':if(p.front>=6)return false;p.mark=p.front;break;
      case 'circle':
        p.circled=true;
        if(r&&bands(v).length)r.plates.push({mark:p.mark,blurred:p.blurred,spots:p.spots,bands:bands(v),ml:v.ml});
        break;
      case 'replace':delete v.plate;break;
    }
    return true;
  }
  function spot(v,tool){
    const p=v.plate,l=tool.load;
    if(!p||p.front||p.inJar||!l)return false;
    p.pigment+=(l.pigment||0)+(l.stdChl||0)*.006;
    p.extract=!!(p.extract||l.pigment);
    p.spots++;p.dry=0;p.large=!!(p.large||l.volume>30);
    tool.load=null;return true;
  }
  function bands(v){
    const p=v.plate;
    if(!p?.pigment||!p.front)return [];
    const f=Math.max(0,p.front-1),mix=clip(tn(v,'eluent')/Math.max(1,v.ml*1000));
    return peaks.filter((_,i)=>p.extract||i===2).map(([name,color,ratio])=>({name,color,cm:f*ratio*(.18+.82*mix)}));
  }
  function note(v){
    if(v.agitate)return Math.ceil(v.agitate)+' lab s left';
    if(v.leaves)return (v.crushed??v.ground)>=120?'Ground spinach':'Spinach leaves';
    if(v.sealed)return 'Capped';
    if(v.vents)return v.vents+' vents · '+(v.rest>=120?'Layers settled':Math.floor(v.rest)+' s');
    if(v.cake)return 'Pulp on filter';
    const p=v.plate;
    if(p)return p.inJar?'Front '+p.front.toFixed(1)+' cm':p.front?(p.mark?'Marked':'Plate out'):p.spots?p.spots+' spots · '+(p.dry===60?'Dry':'Drying'):'Baseline · 1 cm';
    return '';
  }
  function combine(out,a,b,film){
    if(!present(out))return;
    for(const k of ['filtered','swirled','batch'])if(a[k]&&!film||b[k])out[k]=b[k]||a[k];
    if(out.stdChl){
      const basis=b.stdChl?b:a;
      out.dilution=basis.dilution||0;
      // Keep a distinct lineage for each serial dilution, even with several
      // small additions of solvent to one batch. A transfer starts a new batch.
      if(!film&&a.blending&&b.stdChl){
        out.dilution=a.dilution;out.blending=true;
      }else if(!film&&a.volume&&(a.stdChl&&!b.stdChl||!a.stdChl&&b.stdChl)){
        if(!a.blending)out.dilution++;
        out.blending=true;
      }
    }
  }
  function partition(v,ul,sample){
    const s=v.solution;
    if(!s?.heptane||!v.vents||v.rest<120||v.sealed)return null;
    // Ideal two-layer approximation. Acetone stays in the aqueous phase.
    const aq=Math.round(s.volume-s.heptane);
    if(aq<=0)return null;
    const water=Math.min(ul,aq),org=sample(v,s.heptane);
    org.heptane=org.volume;org.organic=org.volume;
    const load=sample(v,water);
    for(const k of keys){
      if(k==='heptane'||k==='organic'||k==='pigment'){
        if(s[k])org[k]=s[k];
        delete load[k];
      }else if(s[k]){delete org[k];load[k]=s[k]*water/aq;}
    }
    org.batch={vents:v.vents,filtered:!!s.filtered,swirled:!!s.swirled,heptane:s.heptane/1000,acetone:(s.acetone||0)/1000,water:(aq-(s.acetone||0))/1000};
    if(aq===water){v.solution=org;v.ml=org.volume/1000;}
    else{for(const k of keys)if(load[k])s[k]-=load[k];s.volume-=water;v.ml=s.volume/1000;}
    return load;
  }
  const gaussian=(x,c,w)=>Math.exp(-.5*((x-c)/w)**2);
  function signal(l,led,x){
    const q=k=>(l?.[k]||0)/(l?.volume||1),a=6*q('stdChl')+1000*q('pigment');
    const b=q('pigment')*1000;
    // Both LEDs use the absorption envelope of the actual sample.
    if(led)return 3389*signal(l,0,led)*gaussian(x,676,13)+b*8*gaussian(x,712,14);
    return a*(.14*gaussian(x,430,16)+.0062*gaussian(x,500,22)+.095*gaussian(x,662,13))+
      b*(.048*gaussian(x,470,28)+.019*gaussian(x,644,14))+
      .78*q('blueDye')*gaussian(x,630,26)+.82*q('yellowDye')*gaussian(x,426,24);
  }
  function spectrum(l,led,blank){
    const points=[];
    for(let x=led?led+16+(led%2):380;x<=750;x+=2){
      const y=signal(l,led,x)-signal(blank,led,x);
      points.push([x,+Math.min(led?1200:2,y).toFixed(5)]);
    }
    const [nm,value]=points.reduce((a,b)=>b[1]>a[1]?b:a);
    return {points,nm,value,saturated:value>=(led?1200:2),intensity:led?Math.min(1200,signal(l,led,676)-signal(blank,led,676)):null};
  }
  function scan(w){
    const v=w.glass.vessels.cell,l=v.solution||{volume:Math.round(v.ml*1000)},r=w.chlRun,led=w.led||0;
    if(v.film||l.volume<500)return 'Cell below beam';
    const fresh=k=>(l[k]||0)-(v.carry?.[k]||0)>1e-8;
    const solvent=fresh('heptane')||fresh('stdChl')||fresh('pigment')?'Heptane':v.diWater?'DI water':'Water';
    const dye=fresh('blueDye')||fresh('yellowDye');
    const label=dye?fresh('blueDye')&&fresh('yellowDye')?'Blend':fresh('blueDye')?'Blue':'Yellow':fresh('pigment')?'Extract':fresh('stdChl')?'Standard':'';
    if(!label){
      if(led||l.acetone||l.eluent)return 'No pigment';
      w.chlBlank={solvent,solution:{...l}};w.feScreen={title:solvent,value:'Zeroed'};return '';
    }
    if(!w.chlBlank)return 'Blank required';
    const blank=w.chlBlank;
    const e={...spectrum(l,led,blank.solution),led,label,solvent,blank:blank.solvent,
      matched:(dye||((l.heptane||0)+(l.stdChl||0))/l.volume>.98)&&blank.solvent===(dye?'DI water':'Heptane')&&signal(blank.solution,0,430)<.01&&signal(blank.solution,0,630)<.01,
      a405:signal(l,0,405)-signal(blank.solution,0,405),a500:signal(l,0,500)-signal(blank.solution,0,500),
      level:l.dilution||0,ppm:6*(l.stdChl||0)/l.volume,batch:l.batch,dry:!!l.driedChl};
    w.feScreen={title:led?'Ex '+led+' · '+e.nm+' nm':e.nm+' nm',value:(e.saturated?'≥ ':'')+e.value.toFixed(led?1:3)+(led?' a.u.':' AU')};
    if(r)r.spectra.push(e);
    return '';
  }
  function progress(r){
    const list=r.spectra,s=list.filter(e=>e.label==='Standard');
    return {Dyes:['Blue','Yellow','Blend'].every(k=>list.some(e=>e.label===k&&!e.led)),
      Standards:s.some(e=>!e.led&&e.level===0)&&levels.every((_,i)=>s.some(e=>e.led&&e.level===i)),
      TLC:r.plates.some(p=>p.bands.length>1),Extract:[true,false].every(flag=>list.some(e=>e.label==='Extract'&&!!e.led===flag))};
  }
  function curve(r){
    const u=r.spectra.findLast(e=>e.label==='Extract'&&e.led);
    const rows=levels.map((x,i)=>r.spectra.findLast(e=>e.label==='Standard'&&e.led&&e.level===i));
    if(!u||!u.matched||u.saturated||u.intensity<0||rows.some((e,i)=>!e?.matched||e.led!==u.led||e.saturated||Math.abs(e.ppm/levels[i]-1)>.06))return null;
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1].intensity,b=rows[i].intensity;
      if(a<=b||b<0)return null;
      if(u.intensity>=b&&u.intensity<=a)return levels[i]*(1+(u.intensity-b)/(a-b));
    }
    return null;
  }
  function comparison(r){
    const rows=[],check=(name,goal,actual,bad)=>rows.push({name,goal,actual,bad});
    for(const [i,x] of levels.entries()){
      const e=r.spectra.findLast(e=>e.label==='Standard'&&e.led&&e.level===i);
      if(e)check('Standard '+(i+1),x+' ppm',e.ppm.toFixed(3),Math.abs(e.ppm/x-1)>.06);
    }
    const u=r.spectra.findLast(e=>e.label==='Extract'&&e.led);
    if(u&&!u.batch)check('Separation','Organic layer','Unseparated',true);
    if(u?.batch){
      for(const [key,label] of [['filtered','Vacuum filter'],['swirled','Swirl']])
        check(label,'Yes',u.batch[key]?'Yes':'Not observed',!u.batch[key]);
      check('Vents','3',u.batch.vents,u.batch.vents<3);
    }
    if(u?.batch)for(const [k,n] of [['heptane',10],['acetone',5],['water',10]])check(k,n+' mL',u.batch[k].toFixed(2),Math.abs(u.batch[k]-n)>.5);
    if(u)check('Drying agent','Dried',u.dry?'Dried':'No drying recorded',!u.dry);
    const p=r.plates.at(-1);
    if(p?.blurred)check('Spot','Dry, above liquid','Spread',true);
    if(p)check('Front','5.5 ± 0.4 cm',p.mark?.toFixed(1)??'Unmarked',!p.mark||Math.abs(p.mark-5.5)>.4);
    const last=new Map(r.spectra.map(e=>[[e.label,e.level,e.led].join('/'),e]));
    for(const e of [...last.values()].filter(e=>!e.matched))check(e.label+' blank',e.label==='Blue'||e.label==='Yellow'||e.label==='Blend'?'DI water':'Heptane',e.blank+' · check baseline',true);
    return rows;
  }
  function result(r){
    if(!Object.values(progress(r)).every(Boolean))return null;
    return {pass:curve(r)!=null&&!comparison(r).some(e=>e.bad)};
  }
  function color(l,uv){
    if(l?.pigment||l?.stdChl)return uv?uv===1?0xf42c54:0xb33360:0x517435;
    if(l?.blueDye||l?.yellowDye)return l.blueDye&&l.yellowDye?0x499450:l.blueDye?0x325df0:0xffcc29;
  }
  return {issue,fromBag,returnable,toBag,addLeaves,standard,liquids,keys,pieces,present,start,levels,peaks,update,operate,actions,spot,note,bands,combine,partition,signal,spectrum,scan,progress,curve,comparison,result,color};
})();
if(typeof module!=='undefined')module.exports=Pigments;
