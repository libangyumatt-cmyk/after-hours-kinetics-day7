'use strict';
// A phenomenological classroom display. Tracers count material added, not
// instantaneous chemical species. No rate law, chemical yield or UV exposure
// can be inferred from these synthetic colours, periods or intensities.
const ClockLab=(()=>{
  const solids={'Sodium iodate':'iodate','Sulfamic acid':'sulfamic','Malonic acid':'malonic','Manganese sulfate':'manganese','Ascorbic acid':'ascorbic'};
  const liquids={'Hydrogen peroxide 3%':'peroxide','White vinegar':'vinegar','Acetic acid':'acetic','Iodine tincture 2%':'iodine','Laundry detergent':'detergent','Starch solution':'starch'};
  // Approximate display capacities (g per mL of water), not property data.
  const limits={iodate:.048,sulfamic:.14,malonic:.55,manganese:.35,ascorbic:.26};
  const keys=[...Object.values(solids),...Object.values(liquids)];
  const present=l=>!!l&&keys.some(k=>l[k]>1e-12);
  const start=()=>({version:1,weighings:[],records:[],spectra:[],blanks:[],notes:''});
  const clamp=x=>Math.min(1,Math.max(0,x));
  function kind(l){
    if(!present(l)||!l.volume)return '';
    if(l.peroxide&&l.iodate&&l.sulfamic&&l.malonic&&l.manganese)return 'cycle';
    if(l.iodine&&l.ascorbic&&(l.vinegar||l.acetic)&&l.peroxide)return 'delay';
    if(l.iodine)return 'iodine';
    return 'base';
  }
  // A split keeps the reaction origin. Fresh reaction partners create a new
  // origin only on mixing. Another dose can extend an induction in progress.
  function combine(l,a,b,film){
    if(!present(l))return;
    const k=kind(l);
    const prior=film?b:kind(a)===k?a:kind(b)===k?b:null;
    if(prior?.rx&&kind(prior)===k)l.rx={...prior.rx};
    if(k==='delay'&&b.ascorbic&&a.rx?.kind==='delay'&&a.rx.age>=delay(a))delete l.rx;
  }
  const delay=l=>Math.max(.5,60*(l.ascorbic*30)*(1500/l.iodine)*(30000/l.peroxide)*(l.volume/48000));
  const period=l=>Math.max(9,Math.min(120,25*Math.sqrt(.012/Math.max(.0001,l.manganese)*l.volume/20250)));
  function optical(l,uv=0){
    const k=kind(l);
    if(!k)return null;
    const age=l.rx?.age||0;
    let iodine=clamp(32*(l.iodine||0)/l.volume);
    if(k==='delay'&&age<delay(l))iodine*=1-clamp(l.ascorbic*500000/l.iodine);
    if(k==='cycle'){
      const extent=Math.min(l.iodate/.1,l.sulfamic/.2,l.malonic/.2,l.manganese/.01,l.peroxide/10000)*20250/l.volume;
      const turns=age/period(l);
      iodine=turns<6?clamp(extent)*(.5-.5*Math.cos(2*Math.PI*turns)):0;
    }
    const blue=clamp((l.starch||0)*90/l.volume)*clamp((iodine-.28)*1.8);
    const light=clamp((l.detergent||0)*90/l.volume)*(1-.944*iodine);
    const glow=light*(uv===1?1:uv===2?.26:0);
    const brown=k==='cycle'&&l.detergent&&!l.starch?0:iodine;
    const hue=glow>.2?'Blue glow':blue>.42?'Blue-black':brown>.18?'Amber':uv&&l.detergent?'Dim':'Clear';
    return {hue,glow,blue,brown,light,k,age};
  }
  function update(g,dt=0){
    for(const v of [...Object.values(g.vessels),g.burette]){
      const l=v?.solution,k=kind(l);
      if(!k||v.film)continue;
      if(l.rx?.kind!==k){
        g.serial=(g.serial||0)+1;
        l.rx={kind:k,age:0,id:g.serial};
      }else if(k==='cycle'||k==='delay')l.rx.age+=dt;
    }
  }
  // Keep only readings from an actual tared paper lift. Raw bench metadata
  // below is private to the preparation comparison, not a balance reading.
  function weighing(s){
    const g=s.glass,r=s.clockRun;
    if(!r||g.offset!==.4||g.paper!=='hand')return;
    for(const [name,k] of Object.entries(solids))if(g[k+'Paper']&&g[k+'Paper']===g.solid)
      r.weighings.push({name,g:g.solid});
  }
  function prep(l){
    return Object.fromEntries(keys.filter(k=>l[k]).map(k=>[k,l[k]]));
  }
  const labelling=(l,o)=>o.k==='base'?'Initial':o.k==='iodine'?'Iodine':o.k==='delay'&&o.age<delay(l)?'Reduced':'Returned';
  // The beam belongs to the current hand, never to the last desk position
  // or a stored run. Photograph only the vessel actually under inspection.
  const beams=new WeakMap();
  function aimUV(s,id,mode){
    const v=s?.glass?.vessels?.[id];
    if(!s?.glass)return;
    if((mode===1||mode===2)&&v&&['table','plate','pan','buret'].includes(v.slot))
      beams.set(s.glass,{v,mode});
    else beams.delete(s.glass);
  }
  function uvAt(s,v){
    const beam=beams.get(s.glass);
    return beam&&beam.v===v&&['table','plate','pan','buret'].includes(v.slot)?beam.mode:0;
  }
  function observe(s){
    const g=s.glass,r=s.clockRun;
    update(g);
    if(!r)return;
    for(const [id,v] of Object.entries(g.vessels)){
      if(!id.startsWith('beaker')||!['table','plate','pan','buret'].includes(v.slot))continue;
      const l=v.solution,uv=uvAt(s,v),o=optical(l,uv);
      if(!o||!l.rx)continue;
      const {k,age}=o;
      const add=(part,label,seconds,interval)=>{
        if(r.records.some(e=>e.batch===l.rx.id&&e.part===part))return;
        r.records.push({part,label,seconds,interval,batch:l.rx.id,container:id,uv,prep:prep(l)});
      };
      if(k==='cycle'&&age>=period(l)){
        if(l.starch)add('A','Visible cycle',period(l));
        if(l.detergent&&uv&&age<6*period(l)&&!l.starch)add('D','UV cycle',period(l));
      }
      if(l.peroxide&&l.vinegar&&l.starch&&k!=='cycle'){
        const stage=labelling(l,o);
        if(stage!=='Returned')add('Ba',stage+' · '+o.hue);
      }
      if(uv&&k==='delay'&&l.detergent&&l.acetic){
        // The turn can fall between observations (including while looking
        // away). Only bracket it with a bright and a later dark reading.
        if(age<delay(l)&&o.light>.2)l.rx.lastLit=age;
        else if(age>=delay(l)&&o.light<=.2&&(l.rx.lastLit!=null||l.rx.seen))
          add('C','Glow faded',undefined,[l.rx.lastLit??0,age]);
      }
    }
  }
  function scan(s){
    const v=s.glass.vessels.cell,l=v.solution,r=s.clockRun;
    if(v.film||!v.ml)return 'Empty cell';
    if(v.ml<.5)return 'Below beam';
    if(!l&&v.diWater&&!s.led){
      s.uvBlank=true;
      if(r)r.blanks.push({ml:v.ml});
      s.feScreen={title:'Blank set',value:'DI water'};
      return '';
    }
    if(!present(l))return 'Use DI blank';
    if(!s.led)return 'Select LED';
    if(!s.uvBlank)return 'No DI blank';
    const o=optical(l);
    const height=Math.round(1150*o.light*(s.led===405?1:.05));
    const points=Array.from({length:126},(_,i)=>[420+i*2,Math.round(height*Math.exp(-.5*((420+i*2-452)/19)**2))]);
    const label=labelling(l,o);
    s.feScreen={title:height+' a.u.',value:height?'452 nm · '+s.led+' ex':'No band'};
    if(r)r.spectra.push({label,led:s.led,height,points,prep:prep(l),volume:v.ml,film:v.carry?.volume||0});
    return '';
  }
  function progress(r){
    const has=(part,label='')=>r.records.some(e=>e.part===part&&e.label.startsWith(label));
    const scans=r.spectra.filter(e=>e.led===405&&e.prep.detergent&&e.prep.peroxide&&e.prep.vinegar);
    const stages=['Initial','Iodine','Reduced'];
    const trials=r.records.filter(e=>e.part==='C');
    const series=new Set(trials.map(e=>e.batch)).size;
    return {A:has('A'),Ba:stages.every(label=>has('Ba',label)),Bb:stages.every(label=>scans.some(e=>e.label===label)),
      C:series>=3,D:has('D')};
  }
  // Recipe comparisons use the observed batch, never a reading inferred
  // from signal intensity. Bands are simulation tolerances only.
  function comparison(r){
    const rows=[];
    function compare(part,e,key,target,tolerance,unit){
      if(!e)return;
      const name=Object.keys({...solids,...liquids}).find(n=>solids[n]===key||liquids[n]===key);
      const value=e.prep[key]*(unit==='mg'?1000:.001);
      if(Number.isFinite(value))rows.push({part,name,unit,value,target,tolerance,
        outside:Math.abs(value-target)>tolerance+1e-8});
    }
    for(const part of ['A','D']){
      const e=r.records.findLast(x=>x.part===part);
      for(const [k,n,t] of [['iodate',100,10],['sulfamic',200,20],['malonic',200,20],['manganese',12.5,2.5]])compare(part,e,k,n,t,'mg');
      compare(part,e,'peroxide',10,1,'mL');
      compare(part,e,part==='A'?'starch':'detergent',.25,.08,'mL');
    }
    const ba=r.records.findLast(e=>e.part==='Ba'&&e.label.startsWith('Reduced'));
    compare('Ba',ba,'iodine',1.375,.125,'mL');
    compare('Ba',ba,'starch',.55,.05,'mL');
    const trials=r.records.filter(e=>e.part==='C').slice(-3).sort((a,b)=>a.prep.ascorbic-b.prep.ascorbic);
    trials.forEach((e,i)=>compare('C'+(i+1),e,'ascorbic',(i+1)*100/3,4,'mg'));
    return rows;
  }
  function result(r){
    if(!Object.values(progress(r)).every(Boolean))return null;
    return {pass:!comparison(r).some(row=>row.outside)};
  }
  return {solids,liquids,limits,present,combine,start,kind,period,delay,optical,aimUV,uvAt,update,observe,scan,weighing,progress,comparison,result};
})();
if(typeof module!=='undefined')module.exports=ClockLab;
