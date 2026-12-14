'use strict';
const TwinBench=(()=>{
  const lab=typeof module==='undefined'?ReversibleLab:require('./kinetics.js');
  const keys=['control','spike'], names={control:'Control',spike:'B+'};
  const increments=[10,40,100,400,2400], cap=2, aliquot=50;
  const prepVolumes=[50,100,150,200,250,300,350,400,450,500,550,600,650,700,750,800], prepLimit=1400;
  const reagents={A:{name:'A stock',stock:2,target:250},B:{name:'B stock',stock:2,target:250},solvent:{name:'Solvent',stock:0,target:500}};
  const blankBase=()=>({A:0,B:0,solvent:0});
  const vol=b=>b.A+b.B+b.solvent;
  const baseMM=(b,k)=>vol(b)?reagents[k].stock*b[k]/vol(b):0;
  const disp=x=>x/100;
  const fresh=()=>Object.fromEntries(keys.map(k=>[k,{base:blankBase(),start:null,sample:null,removed:0}]));
  function create(rng=Math.random,mode='guided'){
    const {h,noise}=lab.draw(rng);
    return {h,noise,mode,review:false,pairs:[],events:[],judgment:null,round:1,clock:0,waste:0,tubes:fresh(),prepDone:false,read:false};
  }
  function concentration(h,t,b) {
    const perB=lab.expected(h,t)/lab.dose;
    const perA=lab.expected({...h,model:1-h.model},t)/lab.dose;
    return baseMM(b,'A')*perA+baseMM(b,'B')*perB;
  }
  function comparePrep(a,b){
    return [
      ...(vol(a)!==vol(b)?['Final volumes differ. Adjust solvent so both tubes have the same total volume.']:[]),
      ...(a.A!==b.A?['A stock volumes differ. Start with the same amount of A in each tube.']:[]),
      ...(b.B<=a.B?['B+ must contain more B stock than Control.']:[])
    ];
  }
  function compare(a,b){
    return [...comparePrep(a.base,b.base),
      ...(a.age!==b.age?['The two measurements represent different reaction ages. Compare the quench times, or the read time for a live vial.']:[])];
  }
  const sum=a=>a.reduce((n,x)=>n+x,0);
  const group=weights=>[0,1].map(model=>sum(weights.filter((_,i)=>lab.cases[i].model===model)));
  function normalize(scores){
    const peak=Math.max(...scores), shifted=scores.map(x=>Math.exp(x-peak));
    const total=sum(shifted);
    return shifted.map(x=>x/total);
  }
  function compareCase(h,pair){
    const control=concentration(h,disp(pair.control.age),pair.control.base);
    const spike=concentration(h,disp(pair.spike.age),pair.spike.base);
    const delta=spike-control,z=(pair.delta-delta)/lab.pairSD,logLikelihood=-.5*z*z;
    return {control,spike,delta,z,logLikelihood,likelihood:Math.exp(logLikelihood)};
  }
  function inferThrough(pairs,index=pairs.length-1){
    let scores=lab.cases.map(()=>0), valid=0, latest=null;
    for(let i=0;i<=Math.min(index,pairs.length-1);i++){
      const pair=pairs[i], prior=normalize(scores), previous=group(prior), usedBefore=valid;
      if(!pair.valid){latest={pair,rows:[],prior:previous,posterior:previous,usedBefore,valid};continue;}
      const fits=lab.cases.map(h=>compareCase(h,pair));
      scores=scores.map((x,j)=>x+fits[j].logLikelihood);
      const after=normalize(scores);
      const rows=lab.cases.map((h,j)=>({...h,bin:j%lab.rates.length+1,...fits[j],prior:prior[j],
        weight:prior[j]*fits[j].likelihood,posterior:after[j]}));
      valid++;
      latest={pair,rows,prior:previous,posterior:group(after),weightSum:sum(rows.map(x=>x.weight)),usedBefore,valid};
    }
    return latest??{pair:null,rows:[],prior:[.5,.5],posterior:[.5,.5],usedBefore:0,valid};
  }
  function infer(pairs){
    const result=inferThrough(pairs);
    return {p:result.posterior[0],valid:result.valid,remaining:cap-result.valid};
  }
  const remaining=s=>s.mode==='lab'?cap-s.pairs.length:infer(s.pairs).remaining;
  const canConclude=s=>!s.judgment&&s.read&&(s.mode==='lab'?s.pairs.length>0:infer(s.pairs).valid>0);
  const canWait=s=>!s.judgment&&!s.read&&keys.some(k=>s.tubes[k].start!==null);
  const canQuench=(s,k)=>!s.read&&!!s.tubes[k].sample&&s.tubes[k].sample.quench===null;
  function timing(t,clock){
    const a=t.sample;
    if(!a)return null;
    const endClock=a.quench?.clock??clock;
    return {drawAge:a.age,drawClock:a.clock,age:endClock-t.start,endClock,quenched:!!a.quench};
  }
  function canSample(s,k){
    const t=s.tubes[k];
    return !!t&&!s.read&&!s.judgment&&t.start!==null&&s.clock>t.start&&!t.sample&&vol(t.base)-t.removed>=aliquot;
  }
  function liftSample(s,k){
    if(!canSample(s,k))return null;
    const t=s.tubes[k], age=s.clock-t.start;
    t.removed+=aliquot;
    const load={kind:'sample',key:k,age,clock:s.clock,round:s.round,base:{...t.base},volume:aliquot};
    s.events.push({type:'aspirateSample',key:k,clock:s.clock,round:s.round,age,volume:aliquot});
    return load;
  }
  const canMix=(s,k)=>s.prepDone&&s.tubes[k].start===null;
  const canTransfer=(s,k,v)=>!s.prepDone&&prepVolumes.includes(v)&&vol(s.tubes[k].base)+v<=prepLimit;
  const canFinishPrep=s=>!s.prepDone&&keys.every(k=>s.tubes[k].base.A>0&&s.tubes[k].base.B>0);
  function change(s,action,key,value){
    const t=s.tubes[key];
    const log=(type,data={})=>s.events.push({type,clock:s.clock,round:s.round,...data});
    function need(v){if(!v)throw new Error('That operation is not available.');}
    if(action==='review'){
      need(s.mode==='lab'&&s.judgment&&!s.review);s.review=true;return s;
    }
    need(!s.judgment);
    switch(action){
      case 'mode':
        need(!s.events.length&&['guided','lab'].includes(value));s.mode=value;break;
      case 'transfer': {
        const targets=key==='both'?keys:[key];
        need((key==='both'||t)&&Object.hasOwn(reagents,value?.reagent)&&targets.every(k=>canTransfer(s,k,value.volume)));
        targets.forEach(k=>{s.tubes[k].base[value.reagent]+=value.volume;});
        log('transfer',{key,...value});break;
      }
      case 'empty':
        need(!s.prepDone&&keys.some(k=>vol(s.tubes[k].base)));
        const discarded=keys.reduce((sum,k)=>sum+vol(s.tubes[k].base),0);
        s.waste+=discarded;keys.forEach(k=>{s.tubes[k].base=blankBase();});log('empty',{volume:discarded});break;
      case 'finishPrep':
        need(canFinishPrep(s));s.prepDone=true;
        log('finishPrep',{matched:!comparePrep(s.tubes.control.base,s.tubes.spike.base).length});break;
      case 'mix':
        need(t&&canMix(s,key));t.start=s.clock;log('mix',{key});break;
      case 'mixBoth':
        need(keys.every(k=>canMix(s,k)));
        keys.forEach(k=>{s.tubes[k].start=s.clock;});log('mixBoth');break;
      case 'wait':
        need(increments.includes(value)&&s.clock+value<=12000&&canWait(s));
        s.clock+=value;log('wait',{value});break;
      case 'sample': {
        need(t&&canSample(s,key));
        t.removed+=aliquot;t.sample={age:s.clock-t.start,clock:s.clock,base:{...t.base},quench:null};
        log('sample',{key,age:t.sample.age});break;
      }
      case 'depositSample': {
        need(t&&!s.read&&!t.sample&&value?.kind==='sample'&&value.key===key&&value.round===s.round&&value.volume===aliquot&&value.clock<=s.clock);
        t.sample={age:value.age,clock:value.clock,base:{...value.base},quench:null};
        log('depositSample',{key,age:value.age,drawClock:value.clock,volume:value.volume});break;
      }
      case 'quench':
      case 'quenchBoth': {
        const targets=action==='quenchBoth'?keys:[key];
        need((action==='quenchBoth'||t)&&targets.every(k=>canQuench(s,k)));
        targets.forEach(k=>{
          const tube=s.tubes[k];tube.sample.quench={clock:s.clock};
          log('quench',{key:k,age:s.clock-tube.start});
        });
        break;
      }
      case 'read': {
        need(!s.read&&keys.every(k=>s.tubes[k].sample)&&remaining(s)>0);
        const result=Object.fromEntries(keys.map(k=>{
          const tube=s.tubes[k];
          const p={...timing(tube,s.clock),base:{...tube.sample.base}};
          return [k,{...p,y:concentration(s.h,disp(p.age),p.base)+s.noise()}];
        }));
        const reasons=compare(result.control,result.spike);
        const p={...result,round:s.round,readClock:s.clock,delta:result.spike.y-result.control.y,valid:!reasons.length,reasons};
        s.pairs.push(p);s.read=true;log('read',{valid:p.valid});break;
      }
      case 'next':
        need(remaining(s)>0&&s.read);
        s.round++;s.tubes=fresh();s.clock=0;s.read=false;s.prepDone=false;log('next');break;
      case 'submit':
        need(canConclude(s)&&[0,1,2].includes(value));
        s.judgment={answer:value,model:s.h.model,k:s.h.k,q:s.h.q};log('submit');break;
      default:throw new Error('Unknown operation.');
    }
    return s;
  }
  return {keys,names,prepVolumes,prepLimit,reagents,vol,comparePrep,baseMM,pairSD:lab.pairSD,readingSD:lab.sd,increments,aliquot,disp,concentration,compare,infer,inferThrough,create,change,canMix,canSample,canTransfer,canFinishPrep,canWait,canQuench,canConclude,timing,remaining,liftSample};
})();
if(typeof module!=='undefined')module.exports=TwinBench;
