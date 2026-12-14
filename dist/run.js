'use strict';
const AfterRun=(()=>{
  const core=typeof module==='undefined'?TwinBench:require('./bench-core.js');
  const recipes={control:{A:250,B:250,solvent:800},spike:{A:250,B:550,solvent:500}};
  const create=(mode='guided',rng=Math.random)=>({...core.create(rng,mode),forecasts:{}});
  const start=(mode='guided',rng=Math.random)=>{
    const s=create(mode,rng);
    for(const [k,recipe] of Object.entries(recipes))for(const [reagent,volume] of Object.entries(recipe))core.change(s,'transfer',k,{reagent,volume});
    core.change(s,'finishPrep');core.change(s,'mixBoth');
    s.events=s.events.filter(e=>e.type==='mixBoth');
    return s;
  };
  function mix(s){
    if(!s.prepDone)core.change(s,'finishPrep');
    return core.change(s,'mixBoth');
  }
  function conclude(s,answer){
    if(core.canConclude(s))return core.change(s,'submit',null,answer);
    if(s.read&&!s.judgment&&[0,1,2].includes(answer)){
      s.judgment={answer,model:s.h.model};
      s.events.push({type:'submit',clock:s.clock,round:s.round});
    }
    return s;
  }
  const pipette=()=>({held:false,volume:250,load:null});
  function pickUp(tool){
    tool.held=true;return tool;
  }
  function setDown(tool){
    if(tool.load)throw new Error('Empty the loaded tip into waste before setting down the pipette.');
    tool.held=false;return tool;
  }
  function dial(tool,step){
    if(!tool.held||tool.load||![50,-50,250,-250].includes(step))return false;
    tool.volume=Math.max(50,Math.min(800,tool.volume+step));return true;
  }
  function aspirate(s,tool,reagent){
    if(!tool.held||s.prepDone||!Object.hasOwn(core.reagents,reagent)||tool.load)return false;
    tool.load={reagent,volume:tool.volume};return true;
  }
  function dispense(s,tool,key){
    if(!tool.held||!tool.load||tool.load.kind==='sample'||!core.keys.includes(key)||!core.canTransfer(s,key,tool.load.volume))return null;
    const load=tool.load;
    core.change(s,'transfer',key,load);tool.load=null;return load;
  }
  function drawAliquot(s,tool,key){
    if(!tool.held||tool.load||tool.volume!==core.aliquot)return false;
    const load=core.liftSample(s,key);
    if(!load)return false;
    tool.load=load;return true;
  }
  function depositAliquot(s,tool,key){
    const load=tool.load;
    if(!tool.held||load?.kind!=='sample'||load.key!==key||load.round!==s.round||s.tubes[key].sample||s.read||s.judgment)return null;
    core.change(s,'depositSample',key,load);tool.load=null;return load;
  }
  function discard(s,tool){
    if(!tool.held||!tool.load)return null;
    const load=tool.load;tool.load=null;s.waste+=load.volume;
    s.events.push({type:'discard',clock:s.clock,round:s.round,volume:load.volume,reagent:load.reagent,key:load.key});
    return load;
  }
  function saveForecast(s,values){
    if(s.read||s.judgment||!['I','II','unsure'].includes(values.model))return null;
    const age=values.age==null?null:values.age, delta=values.delta==null?null:values.delta;
    if(age!==null&&(!Number.isInteger(age)||age<10||age>12000||age%10))return null;
    if(delta!==null&&(!Number.isFinite(delta)||delta< -2||delta>2))return null;
    const mixed=core.keys.some(k=>s.tubes[k].start!==null);
    const why=String(values.why??'').trim().slice(0,450);
    const forecast={round:s.round,model:values.model,age,delta,why,clock:s.clock,beforeMix:!mixed};
    s.forecasts[s.round]=forecast;
    return forecast;
  }
  function compareForecast(pair,forecast){
    const unplanned=forecast?.age==null;
    const matchedAge=pair.spike.age===pair.control.age;
    const atPlannedAge=unplanned?null:matchedAge&&pair.control.age===forecast.age;
    const error=pair.valid&&atPlannedAge&&forecast?.delta!=null?pair.delta-forecast.delta:null;
    return {matchedAge,atPlannedAge,error};
  }
  const frameTime=(start,end,progress)=>{
    const u=Math.max(0,Math.min(1,progress));
    return Math.round(start+(end-start)*(u*u*(3-2*u)));
  };
  const difference=(a,b)=>({c:a.y-b.y,t:a.age-b.age});
  return {create,start,mix,conclude,recipes,difference,pipette,pickUp,setDown,dial,aspirate,dispense,drawAliquot,depositAliquot,discard,frameTime,saveForecast,compareForecast};
})();
if(typeof module!=='undefined')module.exports=AfterRun;
