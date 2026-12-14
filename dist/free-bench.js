'use strict';
const FreeBench=(()=>{
  const kinetics=typeof module==='undefined'?ReversibleLab:require('./kinetics.js');
  const rates={model:0,k:.48,q:.90};
  const keys=['control','spike'], channels=['A','B','C'];
  const stores={A:'A stock',B:'B stock',solvent:'Solvent'};
  const names={tube:{control:'Tube 1',spike:'Tube 2'},vial:{control:'Vial 1',spike:'Vial 2'}};
  const capacity={tube:1400,vial:500};
  const blank=()=>({volume:0,amounts:[0,0,0],live:false,quenched:false,source:''});
  const map=fn=>Object.fromEntries(keys.map(k=>[k,fn()]));
  const create=()=>({clock:0,tube:map(blank),vial:map(blank),waste:0,channel:'C',events:[],readings:[],observations:''});
  const isVolume=v=>Number.isInteger(v)&&v>=1&&v<=800;
  const time=n=>(n/100).toFixed(2);
  const amount=(v,i)=>v?.volume?v.amounts[i]/v.volume:0;
  const state=(s,kind,key)=>keys.includes(key)&&Object.hasOwn(capacity,kind)?s[kind][key]:null;
  function evolve(v,minutes) {
    if(!v?.live||v.quenched||!v.volume||!minutes)return;
    const x=kinetics.pulseBalance(rates,minutes), y=kinetics.pulseBalance({...rates,model:1},minutes);
    const [A,B,C]=v.amounts;
    const a=(A*y.b+B*x.a)/kinetics.dose,b=(A*y.a+B*x.b)/kinetics.dose;
    v.amounts=[Math.max(0,a),Math.max(0,b),C+Math.max(0,A+B-a-b)];
  }
  const record=(s,note)=>s.events.push({clock:s.clock,note});
  function advance(s,tool,delta){
    if(!Number.isSafeInteger(delta)||delta<1||delta>99999||!Number.isSafeInteger(s.clock+delta))return false;
    for(const group of ['tube','vial'])for(const v of Object.values(s[group]))evolve(v,delta/100);
    if(tool.load)evolve(tool.load,delta/100);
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
  function take(s,tool,kind,key){
    const v=state(s,kind,key), q=tool.volume;
    if(!v||!tool.held||tool.load||!isVolume(q)||v.volume<q)return false;
    const f=q/v.volume, amounts=v.amounts.map(n=>n*f);
    tool.load={...v,volume:q,amounts,kind:'sample',key,source:names[kind][key]};
    v.volume-=q;v.amounts=v.amounts.map((n,i)=>Math.max(0,n-amounts[i]));
    if(!v.volume)s[kind][key]=blank();
    record(s,'Drew '+q+' μL from '+names[kind][key]+'.');
    return true;
  }
  function add(s,tool,kind,key){
    const v=state(s,kind,key), load=tool.load;
    if(!v||!tool.held||!load||v.volume+load.volume>capacity[kind])return false;
    v.volume+=load.volume;v.amounts=v.amounts.map((m,i)=>m+load.amounts[i]);
    // A tube is activated by its mixer. A live sample transfers its reaction
    // to the receiving vessel. A quenched vial stays quenched until emptied.
    v.live=!v.quenched&&(v.live||load.live&&!load.quenched);
    v.source=v.source&&v.source!==load.source?'Mixed sources':load.source;
    tool.load=null;
    record(s,'Dispensed '+load.volume+' μL from '+load.source+' into '+names[kind][key]+'.');
    return true;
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
  function empty(s,kind,key){
    const v=state(s,kind,key);
    if(!v?.volume)return false;
    s.waste+=v.volume;
    s[kind][key]=blank();
    record(s,'Emptied '+names[kind][key]+' into waste ('+v.volume+' μL).');
    return true;
  }
  function discard(s,tool){
    if(!tool.load)return null;
    const v=tool.load;tool.load=null;s.waste+=v.volume;
    record(s,'Discarded '+v.volume+' μL from the tip into waste.');
    return v;
  }
  function read(s,key,channel=s.channel){
    if(!channels.includes(channel))return [];
    const only=key==='both'?keys:keys.includes(key)?[key]:[];
    const rows=only.filter(k=>s.vial[k].volume).map(k=>({key:k,clock:s.clock,channel,y:amount(s.vial[k],channels.indexOf(channel))}));
    s.readings.push(...rows);
    for(const r of rows)record(s,'Read ['+channel+'] in '+names.vial[r.key]+': '+r.y.toFixed(3)+' mM.');
    return rows;
  }
  const recent=s=>keys.flatMap(k=>s.readings.findLast(r=>r.key===k&&r.channel===s.channel)??[]);
  return {create,advance,stock,take,add,mix,quench,empty,discard,read,recent,names,keys,stores,capacity,channels,amount,isVolume,time};
})();
if(typeof module!=='undefined')module.exports=FreeBench;
