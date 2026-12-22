'use strict';
// Free-bench observations only. This is a synthetic ferrioxalate response,
// not a reference spectrum, a calibration fit, or an identification.
const IronLab=(()=>{
  const G=typeof module==='undefined'?Glassware:require('./glassware.js');
  const peak=426;
  // Synthetic sample v2. Optical and drying responses now refer to one
  // formula unit with one ferrioxalate complex and three waters. Never use
  // this model as a lookup for the identity inferred in the notebook.
  const version=2,complexMass=55.845+6*12.011+12*15.999,hydrate=3*(2*1.008+15.999);
  const formulaMass=complexMass+3*39.0983+hydrate;
  const current={mass:formulaMass,loss:hydrate/formulaMass};
  const legacy={mass:464,loss:.112};
  const model=g=>g.ironVersion===1?legacy:current;
  function oldMaterial(s){
    const g=s.glass;
    return g.unknownIronPaper||g.feDose==='unknownIron'||g.burette?.solution?.unknownIron||
      [s.tool,...(s.tool?.docks||[])].some(t=>t?.load?.unknownIron)||
      Object.values(g.vessels).some(v=>v.unknownIronSolid||v.solution?.unknownIron)||
      [s.sandbox?.tube,s.sandbox?.vial].some(map=>Object.values(map||{}).some(v=>v.unknownIron));
  }
  function restoreModel(s){
    const run=s.ironRun||s.pausedMethod?.ironRun;
    if(run&&run.version!==version||!s.glass.ironVersion&&oldMaterial(s))s.glass.ironVersion=1;
    else s.glass.ironVersion??=version;
  }
  // One hour is the protocol target, not a fitted drying constant. Cooling
  // to room temperature uses an illustrative 5 min, with no thermal bias.
  // Preserve the fraction completed in older 15 s / 5 s exposure counters.
  const rate=10,dryMinutes=60,coolMinutes=5;
  const limits={oven:15,cooler:5};
  const minutesPerUnit={oven:dryMinutes/limits.oven,cooler:coolMinutes/limits.cooler};
  const newClock=()=>({elapsed:0,minutes:dryMinutes,until:null,rate});
  function start(clock=newClock(),world){
    if(world&&!(world.glass.ironVersion===1&&oldMaterial(world)))world.glass.ironVersion=version;
    return {version:world?.glass.ironVersion??version,readings:[],weights:{},blanks:[],clock};
  }
  const validRate=value=>Number.isInteger(value)&&value>=1&&value<=60;
  // The physical bench owns the clock, even without a notebook. Restore the
  // previous Iron-only clock before linking the record after a JSON round trip.
  function benchClock(world){
    const record=world.ironRun||world.pausedMethod?.ironRun;
    const c=world.clock??=record?.clock||newClock();
    if(!validRate(c.rate))c.rate=rate;
    if(record)record.clock=c;
    return c;
  }
  function exposure(v){
    if(!v||!['oven','cooler'].includes(v.slot))return null;
    const heating=v.slot==='oven';
    const target=(heating?dryMinutes:coolMinutes)*60;
    const units=(heating?v.drySeconds:v.coolSeconds)||0;
    const seconds=Math.min(target,units*minutesPerUnit[v.slot]*60);
    const done=seconds>=target;
    return {seconds,target,done,name:heating?'Drying oven':'Desiccator',
      state:heating?(done?'Dry':'Drying'):(done?'Cooled':'Cooling'),
      goal:heating?'≥1 h':'~'+coolMinutes+' min'};
  }
  const remaining=c=>c.until==null?null:Math.max(0,Math.ceil(c.until-c.elapsed));
  const time=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
  const labTime=seconds=>String(Math.floor(seconds/3600)).padStart(2,'0')+':'+time(seconds%3600).padStart(5,'0');
  // A stopwatch reading is relative to its last zero. Reactions, exposure,
  // records and reminder deadlines always use the monotonic bench clock.
  const validZero=c=>Number.isFinite(c.timerZero)&&c.timerZero>=0&&c.timerZero<=c.elapsed;
  function timerSeconds(c){
    if(!validZero(c))return c.elapsed;
    const seconds=c.elapsed-c.timerZero,nearest=Math.round(seconds);
    // Subtracting a fractional zero after a whole-minute skip may land one
    // floating-point step below a second boundary. Round only that residue.
    return Math.abs(seconds-nearest)<=Number.EPSILON*c.elapsed?nearest:seconds;
  }
  function zeroTimer(c){
    c.timerZero=c.elapsed;
    if(remaining(c)===0)c.until=null; // acknowledge an already expired reminder
  }
  function readClock(value){
    if(!value||!validRate(value.rate)||!Number.isFinite(value.elapsed)||value.elapsed<0||
      !(value.minutes>=.1&&value.minutes<=999)||!Number.isFinite(value.minutes)||
      !(value.until===null||Number.isFinite(value.until)&&value.until>=0))return null;
    const {rate,elapsed,minutes,until}=value;
    const clock={rate,elapsed,minutes,until};
    if(validZero(value))clock.timerZero=value.timerZero;
    return clock;
  }
  // Real ticks and explicit lab-time jumps integrate the same stationary
  // process. No other action (motion, flow, scan, reaction) is dispatched.
  function elapse(glass,c,dt){
    if(!Number.isFinite(dt)||dt<=0)return false;
    const before=remaining(c);
    c.elapsed+=dt;
    G.CL.update(glass,dt);
    G.Ch.update(glass,dt);
    const slot=glass.vessels.dryVial.slot;
    if(slot==='oven'||slot==='cooler')advance(glass,dt/(60*minutesPerUnit[slot]));
    return before>0&&remaining(c)===0;
  }
  function countdown(c,minutes){
    if(minutes===null){c.until=null;return true;}
    if(!Number.isFinite(minutes)||minutes<.1||minutes>999)return false;
    c.minutes=minutes;
    c.until=c.elapsed+Math.round(minutes*60);
    return true;
  }
  // No wall-clock timestamps in saved records. The first tick following a
  // visibility change, return from Guided or reload establishes an origin.
  function timeline(){
    let last=null,active=null;
    return (glass,run,now,nextRate)=>{
      const c=run&&benchClock(run);
      const dt=c&&active===c?Math.max(0,now-last)*c.rate/1000:0;
      last=now;active=c;
      // Charge the preceding interval at the old speed, never the new one.
      if(c&&validRate(nextRate))c.rate=nextRate;
      return dt>0&&elapse(glass,c,dt);
    };
  }
  const amount=(l,k)=>l?.[k]||0;
  const mg=(v,k)=>amount(v,k)*1000;
  // Illustrative 1 cm cell and one fixed virtual unknown. The spectrum is
  // always acquired in full, so all traces can be compared at the same band.
  const band=nm=>Math.exp(-.5*((nm-peak)/(nm<peak?40:33))**2);
  const response=(l,ul,g)=>(mg(l,'iron')/428.06+mg(l,'unknownIron')/model(g).mass)*1e6/ul*.128+
    G.alcohol(l)/ul*.045;
  const reading=(v,g)=>response(v.solution,G.volume(v),g);
  // Describe the fresh blank independently of the measured baseline.
  // An absent provenance flag in a historical record is not evidence of DI.
  function blankLabel(blank){
    if(!blank)return 'Not recorded';
    return blank.diWater===true?'DI water':blank.alcohol?'Ethanol':'Water';
  }
  function blankDetail(blank){
    const details=[blankLabel(blank)];
    if(blank?.film>0)details.push((blank.diWater&&blank.alcohol?'Ethanol film':'Film')+' '+Number(blank.film.toFixed(2))+' µL');
    if(blank?.a>=.001)details.push(blank.a.toFixed(3)+' AU');
    return details.join(' · ');
  }
  function scan(s){
    const r=s.ironRun,v=s.glass.vessels.cell,l=v.solution,f=v.carry;
    const ul=G.volume(v),fresh=ul-(f?.volume||0);
    delete s.feScreen;
    if(v.film||!ul)return 'Empty cell';
    if(ul<500)return 'Below beam';
    if(G.CL.present(l))return "Unknown sample";
    if(l?.amounts?.some(x=>x>0)||Math.abs(amount(l,'dissolved')-amount(l,'iron')-amount(l,'unknownIron'))>1e-10)
      return 'Unknown sample';
    const a=reading(v,s.glass),kind=G.species.filter(k=>amount(l,k)>amount(f,k)+1e-12);
    if(!kind.length){
      const blank={ul:fresh,a,alcohol:G.alcohol(l)>0,film:f?.volume||0};
      if(v.diWater===true)blank.diWater=true;
      s.feBlank=blank;
      if(r)r.blanks.push(blank);
      s.feScreen={title:'Blank set',value:blankLabel(blank)};
      v.conditioning={count:0};
      return '';
    }
    if(!s.feBlank)return 'No blank';
    const prep=l.fePrep,unknown=kind[0]==='unknownIron';
    const value=a-s.feBlank.a;
    const row={version:s.glass.ironVersion??version,unknown,ul:fresh,film:f?.volume||0,blank:s.feBlank,value,
      wavelength:peak,prep:prep?{...prep}:null,mixed:kind.length>1,alcohol:G.alcohol(l)>0,
      points:Array.from({length:161},(_,i)=>[380+2*i,value*band(380+2*i)])};
    // Snapshot only the label of the original preparation, never the
    // vessel's inventory tag or a different batch since made in that flask.
    const flask=s.glass.vessels[prep?.id];
    if(prep&&!row.mixed&&flask?.note&&flask.solution?.fePrep?.batch===prep.batch)
      row.note=G.noteText(flask.note);
    if(r)r.readings.push(row);
    s.feScreen={title:peak+' nm',value:value.toFixed(3)+' AU'};
    if(v.conditioning)v.conditioning.scanned=true;
    return '';
  }
  // One accelerated drying cycle removes a finite bound fraction of this
  // particular simulated hydrate. Reheating never generates further losses.
  function station(s,slot){
    const g=s.glass,v=g.vessels.dryVial;
    if(!['oven','cooler'].includes(slot)||s.tool.held)return false;
    if(v.slot===slot)return G.move(g,'dryVial','hand');
    if(v.slot!=='hand'||v.ml||v.solid&&Math.abs(v.solid-(v.unknownIronSolid||0))>1e-10)return false;
    if(v.drySeconds==null){
      v.drySeconds=0;v.startMass=v.solid||0;
    }
    if(slot==='oven')v.coolSeconds=0;
    v.slot=slot;return true;
  }
  // Cap round-off at the boundary after many sub-frame integrations.
  const accumulate=(current,dt,limit)=>current+dt>=limit-1e-10?limit:current+dt;
  function advance(g,dt){
    const v=g.vessels.dryVial;
    if(!v||!(dt>0))return;
    if(v.slot==='oven'&&v.drySeconds<limits.oven){
      v.drySeconds=accumulate(v.drySeconds,dt,limits.oven);
      if(v.startMass)v.unknownIronSolid=v.solid=v.startMass*(1-model(g).loss*v.drySeconds/limits.oven);
    }else if(v.slot==='cooler')v.coolSeconds=accumulate(v.coolSeconds||0,dt,limits.cooler);
  }
  function weigh(s){
    const v=s.glass.vessels.dryVial,w=s.ironRun?.weights;
    if(!w||v.slot!=='pan'||v.ml)return;
    const gross=G.specs.dryVial.mass+(v.solid||0);
    if(!v.solid)w.empty=gross;
    else if(v.unknownIronSolid&&Math.abs(v.unknownIronSolid-v.solid)<1e-10){
      if(v.drySeconds==null){
        w.loaded=gross;delete w.dry;delete w.exposure;
      }else{
        // Always record the gross reading, including an early weighing.
        // No invented hot-vial bias. Reweighing replaces this observation.
        w.dry=gross;w.initial=v.startMass;w.version=s.glass.ironVersion??version;
        w.exposure={oven:v.drySeconds*minutesPerUnit.oven,cooler:(v.coolSeconds||0)*minutesPerUnit.cooler};
      }
    }
  }
  // A repeat scan supersedes that batch only. Never count rescanning
  // one cell as preparing additional standards.
  function series(r){
    const standards=new Map();let unknown=null;
    for(const row of r.readings){
      if(row.unknown)unknown=row;
      else if(row.prep?.stock)standards.set(row.prep.batch,row);
    }
    return {standards:[...standards.values()].slice(-5),unknown};
  }
  // Read the preparation linked to this scan, never the latest vessel on
  // the scale. Older runs saved solute mass at inversion but no B03 net.
  // A clear legacy paper transfer is useful evidence, not a balance printout.
  function opticalMass(r,row=series(r).unknown){
    const p=row?.prep;
    if(!row?.unknown||row.mixed||!p)return null;
    if(Number.isFinite(p.b03Mass)&&p.b03Mass>0)
      return {mass:p.b03Mass,label:p.b03Count>1?'Sum of B03 net readings':'B03 net'};
    const legacy=(row.version??1)===1&&(r.version??1)===1;
    if(!legacy||p.b03Mass!=null||p.weighed!==true||p.clear!==true||p.stock||p.portion!=null||
       G.specs[p.id]?.shape!=='flask'||!Number.isFinite(p.ml)||p.ml<=0||
       !Number.isFinite(p.grams)||p.grams<=0||Math.abs(p.grams-Number(p.grams.toFixed(4)))>1e-10)return null;
    return {mass:Number(p.grams.toFixed(4)),label:'Transferred mass (simulation record)',legacy:true};
  }
  const near=(a,b,d)=>Math.abs(a-b)<=d+1e-9;
  function issues(row){
    const p=row.prep,errors=[];
    if(row.blank?.alcohol||row.blank?.a>=.001)errors.push('Blank');
    if(row.mixed||row.alcohol)errors.push('Sample');
    if(!p)return errors;
    if(!near(p.ml,row.unknown?50:10,row.unknown ? .2 : .10))errors.push('Volume');
    if(row.unknown&&!near(p.grams,.125,.01))errors.push('Mass');
    if(!row.unknown&&p.stock){
      const mM=p.grams*1e6/(428.06*p.ml);
      if(mM<1-1e-8||mM>7.5+1e-8)errors.push('Dilution');
    }
    return errors;
  }
  // Sample IDs are not flask inventory numbers or scan order. A recorded
  // S-label takes priority. Without one, identify only near-recipe aliquots
  // (within 2 µL), never two distinct batches as the same standard.
  const recipe=[250,500,800,1200,1600];
  function assignments(r){
    const labels=new Map(),batches=new Map();
    for(const row of r.readings){
      const p=row.prep;
      if(row.unknown||row.mixed||!p?.stock)continue;
      const explicit=/^s([1-5])$/i.exec(row.note?.trim());
      const i=explicit?Number(explicit[1])-1:recipe.findIndex(q=>near(p.portion,q,2));
      if(i<0||(!explicit&&row.note))continue;
      if(!batches.has(i))batches.set(i,new Set());
      batches.get(i).add(p.batch);
      labels.set(row,{name:'S'+(i+1),portion:recipe[i],explicit:!!explicit});
    }
    for(const [row,label] of labels){
      if(!label.explicit&&batches.get(recipe.indexOf(label.portion)).size>1)labels.delete(row);
    }
    return labels;
  }
  function measurements(r,{standards,unknown}=series(r)){
    const weights=['empty','loaded','dry'].filter(k=>Number.isFinite(r.weights[k])).length;
    return {standards:standards.length,unknown:!!unknown,weights,
      complete:standards.length===5&&!!unknown&&weights===3};
  }
  // Older versions only recorded a final mass after both stages finished.
  function early(w){
    return {oven:w.exposure?.oven<dryMinutes,cooler:w.exposure?.cooler<coolMinutes};
  }
  const dryMassOK=w=>near(w.loaded-w.empty,.100,.01);
  function result(r){
    const {standards,unknown}=series(r),w=r.weights;
    if(!measurements(r,{standards,unknown}).complete)return null;
    const dryOK=!early(w).oven&&!early(w).cooler&&!!w.empty&&near(w.loaded-w.empty,w.initial,.00005)&&dryMassOK(w);
    const pass=dryOK&&new Set(standards.map(row=>row.prep.stock.batch)).size===1&&
      new Set(standards.map(row=>(row.prep.grams/row.prep.ml).toPrecision(6))).size===5&&
      [...standards,unknown].every(row=>!issues(row).length&&row.prep?.clear&&row.prep.weighed&&row.value>0);
    return {pass};
  }
  return {start,opticalMass,labTime,timerSeconds,zeroTimer,readClock,elapse,version,complexMass,restoreModel,benchClock,exposure,rate,limits,minutesPerUnit,dryMinutes,coolMinutes,time,countdown,timeline,remaining,early,blankLabel,blankDetail,scan,advance,station,weigh,dryMassOK,measurements,assignments,result,series,issues,peak};
})();
if(typeof module!=='undefined')module.exports=IronLab;
