'use strict';
// Exercise 1 reuses the physical bench's sample handling but observes A, not C.
const DayOneBench=(()=>{
  const core=typeof module==='undefined'?TwinBench:require('./bench-core.js');
  const run=typeof module==='undefined'?AfterRun:require('./run.js');
  const pulse=500,doseVolume=150,initialVolume=1000,sd=.020,p=.4,k=.5,limit=2000;
  const pairSD=Math.SQRT2*sd, dilution=initialVolume/(initialVolume+doseVolume);
  const bAdded=2*doseVolume/(initialVolume+doseVolume);
  const names=['Model I · closed','Model II · open','Insufficient evidence'];
  const baseline=t=>p+(1-p)*Math.exp(-k*t);
  const separation=(age,hasB)=>hasB&&age>pulse?p*bAdded*(-Math.expm1(-k*(age-pulse)/100)):0;
  function expected(age,model,reagent){
    if(!reagent||age<pulse)return baseline(age/100);
    return dilution*baseline(age/100)+(model===0?separation(age,reagent==='B'):0);
  }
  function create(mode='guided',rng=Math.random){
    const model=Number(rng()>=.5),s=run.create(mode,rng);
    const noise=()=>sd*Math.sqrt(-2*Math.log(Math.max(Number.EPSILON,rng())))*Math.cos(2*Math.PI*rng());
    s.dayOne={model,noise,doses:{},prediction:''};
    core.keys.forEach(key=>{s.tubes[key].base={A:500,B:0,solvent:500};});
    return s;
  }
  const mixed=s=>s.tubes.control.start!==null;
  const dosed=s=>core.keys.every(key=>!!s.dayOne.doses[key]);
  const dosing=s=>mixed(s)&&s.clock===pulse&&!dosed(s);
  const readyToSample=s=>dosed(s)&&s.clock>pulse;
  const canWait=(s,inc)=>core.canWait(s)&&core.increments.includes(inc)&&
    (s.clock<pulse?s.clock+inc<=pulse:dosed(s)&&s.clock+inc<=limit);
  const canAdvanceToDose=s=>s.clock<pulse&&core.canWait(s);
  function advanceToDose(s){
    if(!canAdvanceToDose(s))return false;
    const inc=pulse-s.clock;
    s.clock=pulse;
    s.events.push({type:'wait',clock:s.clock,round:s.round,value:inc});
    return true;
  }
  function mix(s){
    if(mixed(s))return false;
    s.prepDone=true;core.change(s,'mixBoth');return true;
  }
  function aspirate(s,tool,reagent){
    if(!dosing(s)||!['B','solvent'].includes(reagent)||!tool.held||tool.load||tool.volume!==doseVolume)return false;
    tool.load={reagent,volume:doseVolume};return true;
  }
  function dose(s,tool,key){
    const load=tool.load;
    if(!tool.held||!dosing(s)||!core.keys.includes(key)||s.dayOne.doses[key]||load?.volume!==doseVolume||
        !(load.reagent==='solvent'||key==='spike'&&load.reagent==='B'))return null;
    s.dayOne.doses[key]=load.reagent;
    s.tubes[key].base[load.reagent]+=doseVolume;tool.load=null;
    s.events.push({type:'transfer',key,round:1,clock:s.clock,...load});
    return load;
  }
  function read(s){
    if(s.read||!readyToSample(s)||!core.keys.every(key=>s.tubes[key].sample))return null;
    const entries=core.keys.map(key=>{
      const tube=s.tubes[key],timing=core.timing(tube,s.clock);
      return [key,{...timing,base:{...tube.sample.base},y:expected(timing.age,s.dayOne.model,s.dayOne.doses[key])+s.dayOne.noise()}];
    });
    const [control,spike]=entries.map(entry=>entry[1]);
    const sameAge=control.age===spike.age;
    const pair={control,spike,round:1,readClock:s.clock,delta:spike.y-control.y,valid:sameAge,
      reasons:sameAge?[]:['The samples represent different reaction ages. Compare equal effective ages.']};
    s.pairs.push(pair);s.read=true;s.events.push({type:'read',clock:s.clock,round:1,valid:sameAge});
    return pair;
  }
  function evaluate(pair,hasB){
    const predicted=separation(pair.control.age,hasB), band=2*pairSD;
    if(!pair.valid)return {predicted:null,band,support:2,reason:'The effective ages differ. Take both readings at the same reaction age before interpreting ΔA.'};
    if(!hasB)return {predicted,band,support:2,reason:'Both tubes received solvent. Both models predict the same mean difference, so this control cannot distinguish them.'};
    if(predicted<band)return {predicted,band,support:2,reason:'At this sampling time, the predicted separation is smaller than twice the noise of the difference. Wait longer after the dose on a fresh run.'};
    const closedFits=Math.abs(pair.delta-predicted)<=band,openFits=Math.abs(pair.delta)<=band;
    const support=closedFits===openFits?2:closedFits?0:1;
    const reason=closedFits&&openFits?'The reading is within two noise standard deviations of both predictions.':
      !closedFits&&!openFits?'Neither prediction is within two noise standard deviations of this reading. Repeat the comparison rather than forcing a choice.':
      'Only '+names[support]+' is within two noise standard deviations of the measured difference.';
    return {predicted,band,support,reason};
  }
  function conclude(s,answer){
    if(!s.read||s.judgment||![0,1,2].includes(answer))return null;
    const result=evaluate(s.pairs[0],s.dayOne.doses.spike==='B');
    s.judgment={answer,model:s.dayOne.model,...result};
    s.events.push({type:'submit',clock:s.clock,round:1});
    return s.judgment;
  }
  return {create,mix,canWait,canAdvanceToDose,advanceToDose,aspirate,dose,dosed,dosing,readyToSample,read,evaluate,conclude,
    names,baseline,expected,separation,pulse,doseVolume,limit,bAdded,sd,pairSD};
})();
if(typeof module!=='undefined')module.exports=DayOneBench;
