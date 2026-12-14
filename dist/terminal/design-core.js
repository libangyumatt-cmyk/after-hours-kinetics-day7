'use strict';
// Two candidate means with a shared, Gaussian measurement offset.
const Design = (() => {
 const budget=6, noise=.03, offsetSD=.085, p=.4, k=.5;
 const doses=[{amount:0,cost:0,label:'No spike'}, {amount:.20,cost:1,label:'B +0.20'}, {amount:.36,cost:2,label:'B +0.36'}, {amount:.50,cost:4,label:'B +0.50'}];
 const channels=[5.5,6.5,8,10,13].map(t=>({t,cost:t===13?2:1,limit:2,label:'t = '+t}));
 channels.push({t:null,cost:2,limit:1,label:'Known reference'});
 const baseline=t=>p+(1-p)*Math.exp(-k*t);
 const expected=(di,m,t)=>t===null?.4:baseline(t)+(m===0&&t>=5?p*doses[di].amount*(-Math.expm1(-k*(t-5))):0);
 const cost=(di,counts)=>doses[di].cost+counts.reduce((s,n,i)=>s+n*channels[i].cost,0);
 const valid=(di,counts)=>!!doses[di]&&Array.isArray(counts)&&counts.length===channels.length&&counts.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=channels[i].limit)&&cost(di,counts)<=budget;
 const hasSample=c=>c.slice(0,-1).some(n=>n>0);
 const samples=counts=>channels.flatMap((c,i)=>Array.from({length:counts[i]},()=>c.t));
 function pair(x,y){
   // xᵀΣ⁻¹y, where Σ = noise² I + offsetSD² 11ᵀ.
   const sum=a=>a.reduce((s,v)=>s+v,0);
   const a=offsetSD**2/(noise**2+x.length*offsetSD**2);
   return (x.reduce((s,v,i)=>s+v*y[i],0)-a*sum(x)*sum(y))/noise**2;
 }
 function accuracy(di,cc){
   const d=samples(cc).map(t=>expected(di,0,t)-expected(di,1,t));
   const x=Math.sqrt(Math.max(0,pair(d,d)))/2;
   // Standard normal CDF, absolute error < 8e-8.
   const z=1/(1+.2316419*x);
   return 1-Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*z*(.319381530+z*(-.356563782+z*(1.781477937+z*(-1.821255978+z*1.330274429))));
 }
 function infer(di,data){
   const delta=data.map(({t})=>expected(di,0,t)-expected(di,1,t));
   const centered=data.map(({t,y})=>y-(expected(di,0,t)+expected(di,1,t))/2);
   const logOdds=pair(delta,centered), prob=1/(1+Math.exp(-logOdds));
   return {prob, support:prob>=.8?0:prob<=.2?1:2};
 }
 function produce(seed,di,counts){
   let a=seed>>>0;
   const r=()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return(a+.5)/4294967296;};
   const g=()=>Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());
   r();
   const truth=r()<.5?0:1, drift=g()*offsetSD;
   return {truth, data:samples(counts).map(t=>({t,y:expected(di,truth,t)+drift+noise*g()}))};
 }
 function rank(){
   const plans=[];
   function walk(di,counts,spent){
     const c=channels[counts.length];
     if(!c){
       if(hasSample(counts))plans.push({di,counts,spent,acc:accuracy(di,counts)});
       return;
     }
     for(let n=0;n<=c.limit&&spent+n*c.cost<=budget;n++)walk(di,[...counts,n],spent+n*c.cost);
   }
   doses.forEach((d,di)=>walk(di,[],d.cost));
   const full=plans.filter(x=>x.spent===budget);
   return {n:plans.length,best:plans.reduce((a,b)=>b.acc>a.acc?b:a),random:full.reduce((s,d)=>s+d.acc,0)/full.length};
 }
 return {budget,noise,offsetSD,doses,channels,baseline,expected,cost,valid,hasSample,samples,accuracy,infer,produce,rank};
})();
if(typeof module!=='undefined')module.exports=Design;
