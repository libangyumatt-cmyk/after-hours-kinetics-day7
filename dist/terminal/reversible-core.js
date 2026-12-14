'use strict';
const ReversibleLab=(()=>{
  const dose=.4, sd=.045, pairSD=Math.SQRT2*sd, budget=2;
  const times=[.08,.35,1.2,3.8,28];
  const rates=[[.32,.72],[.48,.9],[.65,1.08]];
  const cases=[0,1].flatMap(model=>rates.map(([k,q])=>({model,k,q})));
  // For a unit of material starting in either A or B, 1 - survival gives C.
  // Both models have the same two decay modes. The initial C slope fixes
  // their weights and is q for the state attached to C, zero otherwise.
  function fraction(h,t,startsAtSink){
    const fast=h.k+h.q/2+Math.hypot(h.k,h.q/2);
    const slow=h.k*h.q/fast;
    const w=((startsAtSink?h.q:0)-slow)/(fast-slow);
    return -((1-w)*Math.expm1(-slow*t)+w*Math.expm1(-fast*t));
  }
  const control=(h,t)=>(fraction(h,t,true)+fraction(h,t,false))/2;
  const expected=(h,t)=>dose*fraction(h,t,h.model===0);
  function pulseBalance(h,t){
    // The A,B system is symmetric off the diagonal. Its two decay modes
    // give the transfer from the added B into A; mass balance gives B.
    const fast=h.k+h.q/2+Math.hypot(h.k,h.q/2), slow=h.k*h.q/fast;
    const a=dose*h.k*Math.exp(-slow*t)*(-Math.expm1(-(fast-slow)*t))/(fast-slow);
    const c=expected(h,t);
    return {a,b:dose-a-c,c,slow,fast};
  }
  function draw(rng=Math.random){
    const h=cases[Math.floor(rng()*cases.length)];
    const noise=()=>sd*Math.sqrt(-2*Math.log(1-rng()))*Math.cos(2*Math.PI*rng());
    return {h,noise};
  }
  function sample(batch,t){
    if(!times.includes(t))throw new RangeError('Unknown sample time');
    const base=control(batch.h,t);
    const blank=base+batch.noise(), added=base+expected(batch.h,t)+batch.noise();
    return {t,blank,added,delta:added-blank};
  }
  function infer(readings){
    const log=cases.map(h=>readings.reduce((s,{t,delta})=>s-.5*((delta-expected(h,t))/pairSD)**2,0));
    const max=Math.max(...log), w=log.map(x=>Math.exp(x-max));
    const a=w[0]+w[1]+w[2], b=w[3]+w[4]+w[5], p=a/(a+b);
    return {p,support:p>=.8?0:p<=.2?1:2};
  }
  return {dose,sd,pairSD,budget,times,rates,cases,control,expected,pulseBalance,draw,sample,infer};
})();
if(typeof module!=='undefined')module.exports=ReversibleLab;
