'use strict';
const FreeBench=(()=>{
  const kinetics=typeof module==='undefined'?ReversibleLab:require('./kinetics.js');
  const G=typeof module==='undefined'?Glassware:require('./glassware.js');
  const rates={model:0,k:.48,q:.90};
  const keys=['control','spike'], channels=['A','B','C'];
  const stores={A:'A stock',B:'B stock',solvent:'Solvent'};
  const names={tube:{control:'Tube 1',spike:'Tube 2'},vial:{control:'Vial 1',spike:'Vial 2'}};
  // All volumes in this module are integer μL, including the 1 L waste jar.
  const capacity={tube:1400,vial:500,waste:1000000};
  const blank=()=>({volume:0,amounts:[0,0,0],live:false,quenched:false,source:''});
  const map=fn=>Object.fromEntries(keys.map(k=>[k,fn()]));
  const create=()=>({clock:0,tube:map(blank),vial:map(blank),waste:0,probe:{mode:'',key:'control'},events:[],readings:[],observations:''});
  const isVolume=v=>Number.isInteger(v)&&v>=1&&v<=800;
  // The active hand stays the original tool object for every transfer path.
  // An occupied dock owns its tip exclusively. Old saves are pipette 1.
  function initPipettes(tool){
    if(tool.docks)return;
    tool.slot=0;
    tool.docks=[tool.held?null:{volume:tool.volume,load:tool.load},{volume:250,load:null}];
    if(!tool.held)tool.load=null;
  }
  function pipetteAt(tool,slot){
    if(tool.held&&slot===(tool.slot??0))return tool;
    return tool.docks?.[slot]??(!slot?tool:null);
  }
  function liftPipette(tool,slot){
    initPipettes(tool);
    if(tool.held||![0,1].includes(slot)||!tool.docks[slot])return false;
    const {volume,load}=tool.docks[slot];
    tool.docks[slot]=null;
    Object.assign(tool,{held:true,slot,volume,load});
    return true;
  }
  function parkPipette(tool){
    if(!tool.held)return false;
    initPipettes(tool);
    if(tool.docks[tool.slot])return false;
    tool.docks[tool.slot]={volume:tool.volume,load:tool.load};
    tool.held=false;tool.load=null;
    return true;
  }
  const time=n=>(n/100).toFixed(2);
  const amount=(v,i)=>v?.volume?v.amounts[i]/v.volume:0;
  const state=(s,kind,key)=>keys.includes(key)&&(kind==='tube'||kind==='vial')?s[kind][key]:null;
  function evolve(v,minutes) {
    if(!v?.live||v.quenched||!v.volume||!minutes)return;
    const x=kinetics.pulseBalance(rates,minutes), y=kinetics.pulseBalance({...rates,model:1},minutes);
    const [A,B,C]=v.amounts;
    const a=(A*y.b+B*x.a)/kinetics.dose,b=(A*y.a+B*x.b)/kinetics.dose;
    v.amounts=[Math.max(0,a),Math.max(0,b),C+Math.max(0,A+B-a-b)];
  }
  const record=(s,note)=>s.events.push({clock:s.clock,note});
  function advance(s,tool,delta,glass){
    if(!Number.isSafeInteger(delta)||delta<1||delta>99999||!Number.isSafeInteger(s.clock+delta))return false;
    for(const group of ['tube','vial'])for(const v of Object.values(s[group]))evolve(v,delta/100);
    if(tool.load)evolve(tool.load,delta/100);
    for(const parked of tool.docks??[])if(parked?.load)evolve(parked.load,delta/100);
    if(glass){
      for(const v of Object.values(glass.vessels))evolve(v.solution,delta/100);
      evolve(glass.burette?.solution,delta/100);
    }
    s.clock+=delta;
    record(s,'Advanced the timer by '+time(delta)+' min.');
    return true;
  }
  function stock(s,tool,reagent){
    if(!tool.held||tool.load||!isVolume(tool.volume)||!Object.hasOwn(stores,reagent))return false;
    const n=2*tool.volume;
    tool.load={...blank(),volume:tool.volume,amounts:[reagent==='A'?n:0,reagent==='B'?n:0,0],reagent,source:stores[reagent]};
    record(s,'Loaded '+tool.volume+' μL from '+stores[reagent]+'.');
    return true;
  }
  // A new sample needs a new scan even if it has the same composition.
  function changed(s,kind,key){
    if(kind!=='vial')return;
    if(s.probe.key===key)clearDisplay(s);
    s.revisions??={};
    s.revisions[key]=(s.revisions[key]||0)+1;
  }
  function splitStocks(v,out){
    if(!v.stocks)return;
    out.stocks=v.stocks.map(n=>n*out.volume/v.volume);
    v.stocks=v.stocks.map((n,i)=>n-out.stocks[i]);
  }
  function mergeStocks(v,load,f=1){
    if(load?.stocks)v.stocks=load.stocks.map((n,i)=>(v.stocks?.[i]||0)+n*f);
  }
  function take(s,tool,kind,key){
    const v=state(s,kind,key), q=tool.volume;
    if(!v||!tool.held||tool.load||!isVolume(q)||v.volume<q)return false;
    changed(s,kind,key);
    const f=q/v.volume, amounts=v.amounts.map(n=>n*f);
    tool.load={...v,volume:q,amounts,kind:'sample',key,source:names[kind][key]};
    splitStocks(v,tool.load);
    for(const k of G.tracers)if(v[k]){tool.load[k]=v[k]*f;v[k]-=tool.load[k];}
    if(v.curcumin){
      tool.load.curcumin=v.curcumin*f;
      v.curcumin-=tool.load.curcumin;
    }
    if(v.dissolved){
      tool.load.dissolved=v.dissolved*f;
      v.dissolved-=tool.load.dissolved;
    }
    v.volume-=q;v.amounts=v.amounts.map((n,i)=>Math.max(0,n-amounts[i]));
    if(!v.volume)s[kind][key]=blank();
    record(s,'Drew '+q+' μL from '+names[kind][key]+'.');
    return true;
  }
  function add(s,tool,kind,key){
    const v=state(s,kind,key), load=tool.load;
    if(!v||!tool.held||!load||v.volume+load.volume>capacity[kind])return false;
    changed(s,kind,key);
    if(kind==='vial')selectVial(s,key);
    mergeStocks(v,load);
    for(const k of G.tracers)if(load[k])v[k]=(v[k]||0)+load[k];
    if(load.curcumin)v.curcumin=(v.curcumin||0)+load.curcumin;
    if(load.dissolved)v.dissolved=(v.dissolved||0)+load.dissolved;
    v.volume+=load.volume;v.amounts=v.amounts.map((m,i)=>m+load.amounts[i]);
    // A tube is activated by its mixer. A live sample transfers its reaction
    // to the receiving vessel. A quenched vial stays quenched until emptied.
    v.live=!v.quenched&&(v.live||load.live&&!load.quenched);
    v.source=v.source&&v.source!==load.source?'Mixed sources':load.source;
    tool.load=null;
    record(s,'Dispensed '+load.volume+' μL from '+liquidName(load)+' into '+names[kind][key]+'.');
    return true;
  }
  function collect(s,available){
    const accepted=Math.min(available,capacity.waste-s.waste);
    s.waste+=accepted;
    return accepted;
  }
  // Collection is scoped to one carried jar. Keep the constituent totals
  // on its receipt rather than accumulating a new mixed reservoir.
  function handoffWaste(s,held){
    if(held!=='waste'||!Number.isSafeInteger(s.waste)||s.waste<1||s.waste>capacity.waste)return 0;
    const volume=s.waste;
    s.lastCollection={volume,stocks:s.stocks?.slice(),dissolved:s.wasteSolute||0};
    s.waste=0;delete s.stocks;delete s.wasteSolute;
    record(s,'Liquid Waste collected '+volume/1000+' mL from the jar.');
    return volume;
  }
  function replaceWaste(s){
    if(s.waste!==capacity.waste)return false;
    s.waste=0;delete s.wasteSolute;delete s.stocks;
    record(s,'Replaced the full waste jar.');
    return true;
  }
  // Preserve the stock source key for mixing. Describe dissolved powder
  // in plain water accurately in the pipette feedback and notebook.
  const liquidName=load=>G.CL.present(load)?(load.source==='Water'?'Clock solution':load.source||'Clock mixture'):load?.unknownIron?'Iron Salt · Sample 01':load?.iron?'ammonium ferrioxalate solution':load?.stocks?G.strength(load):load?.curcumin?'Curcumin solution':load?.source==='Water'&&load.dissolved?'Salt solution':load?.source??'water';
  function pipetteGlass(s,tool,glass,id){
    const result=G.transfer(glass,id,tool);
    if(!result)return null;
    const {draw,load}=result,name=G.specs[id].name.split(' · ')[0];
    record(s,(draw?'Drew ':'Dispensed ')+load.volume+' μL of '+liquidName(load)+(draw?' from ':' into ')+name+'.');
    return result;
  }
  function addLiquid(s,destination,available,liquid){
    if(!Number.isSafeInteger(available)||available<=0)return 0;
    if(destination==='waste'){
      const accepted=collect(s,available);
      if(accepted&&liquid?.stocks)mergeStocks(s,liquid,accepted/liquid.volume);
      if(accepted&&liquid?.dissolved)s.wasteSolute=(s.wasteSolute||0)+liquid.dissolved*accepted/liquid.volume;
      if(accepted)record(s,'Poured '+accepted+' μL of '+liquidName(liquid)+' into waste.');
      return accepted;
    }
    const [zone,key]=destination.split(':');
    const kind={rack:'tube',vials:'vial'}[zone];
    const v=state(s,kind,key);
    if(!v)return 0;
    const volume=Math.min(available,capacity[kind]-v.volume);
    if(!volume)return 0;
    const load=liquid?{...liquid,volume,amounts:liquid.amounts.map(n=>n*(volume/liquid.volume))}:
      {...blank(),volume,source:'Water'};
    if(load.stocks)load.stocks=load.stocks.map(n=>n*volume/liquid.volume);
    for(const k of G.tracers)if(load[k])load[k]*=volume/liquid.volume;
    if(load.curcumin)load.curcumin*=volume/liquid.volume;
    if(load.dissolved)load.dissolved*=volume/liquid.volume;
    return add(s,{held:true,load},kind,key)?volume:0;
  }
  function mix(s,key){
    const v=state(s,'tube',key);
    if(!v?.volume)return false;
    v.live=true;
    record(s,'Mixed '+names.tube[key]+'.');
    return true;
  }
  function quench(s,key){
    const v=state(s,'vial',key);
    if(!v?.volume||v.quenched)return false;
    v.live=false;v.quenched=true;
    record(s,'Quenched '+names.vial[key]+'.');
    return true;
  }
  // Leave any excess in its source with the same concentration and reaction state.
  function toWaste(s,v){
    if(!v?.volume)return null;
    const volume=collect(s,v.volume);
    if(!volume)return null;
    const removed={...v,volume,amounts:v.amounts.map(n=>n*(volume/v.volume))};
    splitStocks(v,removed);mergeStocks(s,removed);
    for(const k of G.tracers)if(v[k]){removed[k]=v[k]*volume/v.volume;v[k]-=removed[k];}
    if(v.curcumin){
      removed.curcumin=v.curcumin*(volume/v.volume);
      v.curcumin-=removed.curcumin;
    }
    if(v.dissolved){
      removed.dissolved=v.dissolved*(volume/v.volume);
      v.dissolved-=removed.dissolved;
      s.wasteSolute=(s.wasteSolute||0)+removed.dissolved;
    }
    v.volume-=volume;
    v.amounts=v.amounts.map((n,i)=>n-removed.amounts[i]);
    return removed;
  }
  function empty(s,kind,key){
    const v=state(s,kind,key),removed=toWaste(s,v);
    if(!removed)return false;
    changed(s,kind,key);
    if(!v.volume)s[kind][key]=blank();
    record(s,'Discarded '+removed.volume+' μL from '+names[kind][key]+' into waste.');
    return true;
  }
  function discard(s,tool){
    const removed=toWaste(s,tool.load);
    if(!removed)return null;
    if(!tool.load.volume)tool.load=null;
    record(s,'Discarded '+removed.volume+' μL from the tip into waste.');
    return removed;
  }
  // Purely simulated responses for the three fictional species, in mM.
  // The solvent baseline is measured by the same detector as the sample.
  const optics={
    Absorbance:{unit:'AU',baseline:.035,response:[.40,.22,.32]},
    Fluorescence:{unit:'RFU',baseline:12,response:[55,195,400]}
  };
  const modes=Object.freeze([...Object.keys(optics),...channels,'']);
  const signature=(s,k)=>JSON.stringify([s.revisions?.[k],s.vial[k].volume,s.vial[k].amounts,s.vial[k].dissolved,s.vial[k].quenched]);
  const format=r=>r.y.toFixed(r.unit==='RFU'?1:3)+' '+r.unit;
  const label=mode=>channels.includes(mode)?'Conc. '+mode:mode;
  function clearDisplay(s){
    delete s.probe.result;
    delete s.probe.error;
  }
  function selectVial(s,key){
    if(!keys.includes(key)||s.probe.key===key)return;
    clearDisplay(s);
    s.probe.key=key;
  }
  function setMode(s,mode){
    if(!modes.includes(mode)||mode===s.probe.mode)return false;
    s.probe.mode=mode;
    delete s.probe.blank;
    clearDisplay(s);
    return true;
  }
  function display(s,connected=true){
    const {mode,key,result,error,blank}=s.probe;
    const sample=s.vial[key],optical=!!optics[mode];
    const title=label(mode),slot=keys.indexOf(key)+1;
    const status=!mode?'Off':!connected?'No rack':error?error:
      result?.sample===signature(s,key)?(result.isBlank?'Blank set':format(result)):
      optical&&!blank?'Insert blank':!sample.volume?'No sample':'Ready';
    return {channel:title,key,slot,status};
  }
  // The scan animation may outlive a reset. Never commit against a different
  // vial, sample, setting or blank from the one that began acquisition.
  function prepareScan(s){
    const p=s.probe,{mode,key,blank}=p,v=s.vial[key];
    if(!mode)return null;
    clearDisplay(s);
    const isBlank=!!optics[mode]&&!blank;
    if(!v.volume)p.error=isBlank?'Insert blank':'No sample';
    else if(isBlank&&(G.CL.present(v)||G.Ch.present(v)||v.stocks||v.dissolved||v.amounts.some(n=>n!==0)))p.error='Not blank';
    else if(G.CL.present(v)||G.Ch.present(v)||v.stocks||v.dissolved)p.error=optics[mode]?'Unsupported':'No calibration';
    if(p.error)return null;
    return {mode,key,blank,isBlank,sample:signature(s,key)};
  }
  function saveReading(s,row){
    s.readings.push(row);
    const detail=row.unit==='mM'?' (preset calibration)':
      ' (raw '+format({...row,y:row.raw})+(row.isBlank?'':', blank '+format({...row,y:row.reference}))+')';
    record(s,(row.isBlank?'Blank · ':'')+label(row.channel)+' · '+names.vial[row.key]+' · '+format(row)+detail+'.');
    return row;
  }
  // Concentration presets apply only to the model's A/B/C system.
  function read(s,key,channel){
    if(!channels.includes(channel))return [];
    const targets=key==='both'?keys:keys.includes(key)?[key]:[];
    return targets.filter(k=>s.vial[k].volume&&!G.CL.present(s.vial[k])&&!G.Ch.present(s.vial[k])&&!s.vial[k].stocks&&!s.vial[k].dissolved).map(k=>
      saveReading(s,{key:k,clock:s.clock,channel,unit:'mM',sample:signature(s,k),y:amount(s.vial[k],channels.indexOf(channel))}));
  }
  function scan(s,request=prepareScan(s)){
    if(!request)return null;
    const p=s.probe,{key,mode,blank,isBlank,sample}=request;
    if(mode!==p.mode||key!==p.key||blank!==p.blank||sample!==signature(s,key))return null;
    const detector=optics[mode];
    if(!detector)return p.result=read(s,key,mode)[0];
    const raw=detector.response.reduce((sum,gain,i)=>sum+gain*amount(s.vial[key],i),detector.baseline);
    if(isBlank)p.blank={mode,key,raw};
    const reference=p.blank.raw;
    return p.result=saveReading(s,{key,clock:s.clock,channel:mode,unit:detector.unit,sample,isBlank,raw,reference,y:raw-reference});
  }
  return {initPipettes,pipetteAt,liftPipette,parkPipette,modes,setMode,selectVial,display,prepareScan,scan,format,label,create,advance,liquidName,pipetteGlass,addLiquid,addWater:addLiquid,stock,take,add,mix,quench,empty,discard,handoffWaste,replaceWaste,read,names,keys,stores,capacity,channels,amount,isVolume,time};
})();
if(typeof module!=='undefined')module.exports=FreeBench;
