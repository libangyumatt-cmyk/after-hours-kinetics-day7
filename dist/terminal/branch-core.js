'use strict';
const BranchLab=(()=>{
  const k=.60, spikeAt=2, spike=.30, sd=.028;
  const cases=[
    ...[.18,.45,.85].map(q=>({model:0,q})),
    ...[.25,.50,.75].map(q=>({model:1,q})),
  ];
  const species=['A','B','C'];
  const times={observe:[.40,1.50,4.00],pulse:[.20,.80,2.80]};
  const clock=[0,.4,.8,1.4,2,2.8,4];
  const A=t=>Math.exp(-k*t);
  function concentration(h,t,add=false){
    const a=A(t), used=-Math.expm1(-k*t);
    let b=h.model===0
      ? Math.abs(h.q-k)<1e-8?k*t*a:k*(a-Math.exp(-h.q*t))/(h.q-k)
      : (1-h.q)*used;
    let c=used-b;
    if(add&&t>=spikeAt){
      const progress=h.model===0?-Math.expm1(-h.q*(t-spikeAt)):0;
      b+=spike*(1-progress);c+=spike*progress;
    }
    return [a,b,c];
  }
  function expected(h,p) {
    const i=species.indexOf(p.species);
    if(p.mode==='observe')return concentration(h,p.time)[i];
    if(i===0)return 0;
    if(h.model===1)return i===1?spike:0;
    // Use the analytic contrast so identical null predictions are exactly zero.
    const d=spike*-Math.expm1(-h.q*p.time);
    return i===1?spike-d:d;
  }
  const sigma=p=>sd*(p.mode==='pulse'?Math.SQRT2:1);
  const valid=p=>Object.hasOwn(times,p.mode)&&times[p.mode].includes(p.time)&&species.includes(p.species);
  function draw(r=Math.random){
    const noise=()=>sd*Math.sqrt(-2*Math.log(1-r()))*Math.cos(2*Math.PI*r());
    return {h:cases[Math.floor(r()*cases.length)],baseline:clock.map((t,i)=>[t,A(t)+(i?noise():0)]),noise};
  }
  function read(batch,p){
    if(!valid(p))throw new RangeError('Invalid experiment');
    const t=p.time+(p.mode==='pulse'?spikeAt:0), i=species.indexOf(p.species);
    const control=concentration(batch.h,t)[i]+batch.noise();
    if(p.mode==='observe')return {t,control,signal:control};
    const added=concentration(batch.h,t,true)[i]+batch.noise();
    return {t,control,added,signal:added-control};
  }
  function infer(p,y){
    const means=cases.map(h=>expected(h,p));
    const logw=means.map(m=>-.5*((y-m)/sigma(p))**2), hi=Math.max(...logw);
    const weights=logw.map(l=>Math.exp(l-hi));
    const s=weights[0]+weights[1]+weights[2], q=weights[3]+weights[4]+weights[5], prob=s/(s+q);
    return {prob,support:prob>=.8?0:prob<=.2?1:2,
      ranges:[means.slice(0,3),means.slice(3)].map(a=>[Math.min(...a),Math.max(...a)])};
  }
  return {k,spikeAt,spike,sd,cases,species,times,A,concentration,expected,valid,draw,read,infer,sigma};
})();
if(typeof module!=='undefined')module.exports=BranchLab;
