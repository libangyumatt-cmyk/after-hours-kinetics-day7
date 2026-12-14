'use strict';
/* Closed: A ↔ B, total A+B conserved between interventions.
   Open: A' = k(p-A); B never enters the A balance.
   Both: A₀=1, B₀=0, A(t)=p+(1-p)exp(-kt). */
const Lab = (() => {
  const sigma=.02, pulseTime=5, amount=.30;
  const names=['Observe for longer','Swap equal amounts of A for B','Add B only'];
  const delta=[[0,0],[-amount,amount],[0,amount]];
  const baseline=(p,k,t)=>p+(1-p)*Math.exp(-k*t);
  function expected(p,k,t,model,choice){
    const a=baseline(p,k,t);
    if(t<pulseTime || choice==null) return a;
    const [da,db]=delta[choice], decay=Math.exp(-k*(t-pulseTime));
    return a + da*decay + (model===0?p*(da+db)*(1-decay):0);
  }
  function rng(seed){
    return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0; return (seed+.5)/4294967296};
  }
  const gaussian=r=>Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());
  const series=(p,k,seed,choice=null,model=0)=>{
    const r=rng(seed);
    const ts=choice===null?Array.from({length:11},(_,i)=>.5*i):Array.from({length:10},(_,i)=>5.5+i*.5);
    return ts.map(t=>[t,expected(p,k,t,model,choice)+sigma*gaussian(r)]);
  };
  function fit(obs){
    // Grid search k; for fixed k, least-squares p has a closed form.
    let best={sse:Infinity};
    for(let j=25;j<=750;j++){
      const k=j/500, e=obs.map(([t])=>Math.exp(-k*t));
      let xy=0,xx=0;
      obs.forEach(([,a],i)=>{const x=1-e[i]; xx+=x*x; xy+=x*(a-e[i]);});
      const p=Math.max(0,Math.min(1,xy/xx));
      const sse=obs.reduce((s,[,a],i)=>s+(a-(e[i]+p*(1-e[i])))**2,0);
      if(sse<best.sse) best={p,k,sse,rmse:Math.sqrt(sse/obs.length)};
    }
    return best;
  }
  function bootstrapCompare(p,k,chosen,seed){
    // Independent synthetic repetitions with calibrated parameters,
    // equal truth frequencies, and identical noise for the paired strategies.
    const n=240,r=rng(seed); let picked=0,random=0;
    for(let i=0;i<n;i++){
      const truth=i%2, alternative=Math.floor(r()*3), error=sigma*gaussian(r), tie=r()<.5?0:1;
      const verdict=j=>{
        const x=expected(p,k,10,0,j), y=expected(p,k,10,1,j);
        if(Math.abs(x-y)<1e-12) return tie;
        const sample=(truth===0?x:y)+error;
        return Math.abs(sample-x)<Math.abs(sample-y)?0:1;
      };
      picked+=Number(verdict(chosen)===truth); random+=Number(verdict(alternative)===truth);
    }
    return {n,picked,random};
  }
  function makeCase(seed, round){
    const r=rng(seed);
    // Second draw avoids using neighboring seeds' correlated first output for truth.
    r(); const model=r()<.5?0:1;
    return {p:round===1?.4:.33+.14*r(),k:round===1?.5:.4+.25*r(),model};
  }
  return {sigma,pulseTime,amount,names,expected,baseline,series,fit,bootstrapCompare,makeCase};
})();
if(typeof module!=='undefined') module.exports=Lab;
