'use strict';
const StressLab=(()=>{
  const dose=.400, trainN=2, testN=6, testT=.80, tubeSD=.020;
  const pairSD=tubeSD*Math.SQRT2, meanSD=pairSD/Math.sqrt(testN);
  const times=[.20,.80,1.60,25];
  const hypotheses=ReversibleLab.cases.map(({k,q,model})=>({model,k,a:model===1?q:0,b:model===0?q:0}));
  // Fixed mixed mechanism and fixed illustrative noise, not new draws on replay.
  const truth={k:.48,a:.38,b:.78}, trainingNoise=[-.010,.013];
  const checkNoise=[-.023,.011,.032,-.018,.002,.002];
  function expected({k,a,b},t,pulse){
    // Survival of excess A+B has two exponential modes. The initial slope
    // is minus the outflow rate of the species that got the pulse.
    const center=k+(a+b)/2, d=Math.hypot(k,(a-b)/2), hi=center+d;
    const lo=(k*(a+b)+a*b)/hi, w=((pulse==='A'?a:b)-lo)/(hi-lo);
    return -dose*((1-w)*Math.expm1(-lo*t)+w*Math.expm1(-hi*t));
  }
  function fitted(readings){
    const log= hypotheses.map(h=>readings.reduce((l,r)=>l-.5*((r.delta-expected(h,r.t,'B'))/pairSD)**2,0));
    const pivot=Math.max(...log), w=log.map(v=>Math.exp(v-pivot)), norm=w.reduce((s,v)=>s+v,0);
    return {log,w:w.map(v=>v/norm),p:(w[0]+w[1]+w[2])/norm};
  }
  function train(t,i){
    if(!times.includes(t)||!Number.isInteger(i)||i<0||i>=trainN)throw RangeError('Invalid read');
    return {t,delta:expected(truth,t,'B')+trainingNoise[i]};
  }
  // Normal CDF (Abramowitz-Stegun 26.2.17, absolute error < 8e-8).
  function cdf(z){
    const u=1/(1+.2316419*Math.abs(z));
    const p=(((((1.330274429*u-1.821255978)*u+1.781477937)*u-.356563782)*u+.319381530)*u)*
      Math.exp(-z*z/2)/Math.sqrt(2*Math.PI);
    return z>=0?1-p:p;
  }
  function forecast(readings){
    const stats=fitted(readings);
    return [0,1].map(model=>{
      const i=model*3, hs=hypotheses.slice(i,i+3), ls=stats.log.slice(i,i+3), top=Math.max(...ls);
      const local=ls.map(l=>Math.exp(l-top)), norm=local.reduce((s,w)=>s+w,0),
        w=local.map(x=>x/norm), means=hs.map(h=>expected(h,testT,'A'));
      const mixed=y=>means.reduce((a,m,j)=>a+w[j]*cdf((y-m)/meanSD),0);
      function quantile(p){
        let a=Math.min(...means)-8*meanSD,b=Math.max(...means)+8*meanSD;
        for(let j=0;j<52;j++){const m=(a+b)/2;if(mixed(m)<p)a=m;else b=m;}
        return (a+b)/2;
      }
      return {center:means.reduce((a,m,j)=>a+w[j]*m,0),low:quantile(.025),high:quantile(.975)};
    });
  }
  function heldOut(){
    const data=checkNoise.map(e=>expected(truth,testT,'A')+e);
    return {data,mean:data.reduce((a,y)=>a+y,0)/testN};
  }
  return {dose,trainN,testN,testT,tubeSD,pairSD,meanSD,times,hypotheses,truth,expected,train,fitted,forecast,heldOut};
})();
if(typeof module!=='undefined')module.exports=StressLab;
