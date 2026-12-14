'use strict';
const PredictionLab=(()=>{
  const halfTimes=[1,2,4], sampleTimes=[0,1,2,3,4,6];
  const exampleTime=2, routeCases=[[.45,.15],[.15,.45]];
  const toRate=halfLife=>Math.LN2/halfLife;
  function split(kB,kD,t,a0=1){
    const total=kB+kD;
    if(total===0)return {a:a0,b:0,d:0,used:0};
    const a=a0*Math.exp(-total*t), used=-a0*Math.expm1(-total*t);
    return {a,b:used*kB/total,d:used*kD/total,used};
  }
  const answer=()=>routeCases.map(([kB,kD])=>split(kB,kD,exampleTime));
  return {halfTimes,sampleTimes,exampleTime,routeCases,toRate,split,answer};
})();
if(typeof module!=='undefined')module.exports=PredictionLab;
