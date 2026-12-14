'use strict';
const Seq = (() => {
  const budget=6, p=.4, pulse=.40, sigma=.03, tau=.085, rates=[.24,.70];
  const actions=[
    {t:6,label:'t = 6',cost:1,limit:2},
    {t:8,label:'t = 8',cost:1,limit:2},
    {t:11,label:'t = 11',cost:2,limit:2},
    {t:14,label:'t = 14',cost:2,limit:2},
    {t:null,label:'Measure the reference',cost:2,limit:1},
  ];
  const fixed=[0,1,4,3];
  const hypotheses=[0,1].flatMap(model=>rates.map((k,rate)=>({model,k,rate})));
  const expected=(h,t)=>{
    if(t===null)return .4;
    const baseline=p+(1-p)*Math.exp(-h.k*t);
    return baseline+(h.model===0&&t>=5 ? p*pulse*(-Math.expm1(-h.k*(t-5))) : 0);
  };
  const costs=plan=>plan.reduce((a,i)=>a+actions[i].cost,0);
  function available(plan){
    if(plan.length===0)return [0];
    const last=plan.reduce((t,i)=>Math.max(t,actions[i].t??0),0),money=budget-costs(plan);
    return actions.flatMap((c,i)=>(c.t===null||c.t>=last)&&c.cost<=money&&plan.filter(x=>x===i).length<c.limit?[i]:[]);
  }
  function valid(plan){
    return Array.isArray(plan)&&plan.length<=budget&&plan.every((i,j)=>available(plan.slice(0,j)).includes(i));
  }
  function rng(seed){
    let a=seed>>>0;
    return ()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return(a+.5)/4294967296;};
  }
  function trial(seed,balanced){
    const r=rng(seed);r();r();
    const h=hypotheses[balanced??Math.floor(4*r())];
    if(balanced!==undefined)r();
    const normal=()=>Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());
    const offset=tau*normal();
    // Pre-generate all possible readings. Policies get identical readings for
    // the same action and replicate in this case, regardless of action order.
    const readings=actions.map(c=>Array.from({length:c.limit},()=>expected(h,c.t)+offset+sigma*normal()));
    return {h,offset,readings};
  }
  function observed(c,plan){
    const counts=actions.map(()=>0);
    return plan.map(i=>({i,t:actions[i].t,y:c.readings[i][counts[i]++]}));
  }
  function manualTrial(seed){
    const {h,offset}=trial(seed);
    const r=rng((seed>>>0)^0x83c41b75);r();r();
    const gaussian=()=>Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r());
    const noise=Array.from({length:budget},()=>sigma*gaussian());
    return {h,offset,read:(t,i)=>({t,y:expected(h,t)+offset+noise[i]})};
  }
  function posterior(data){
    const variance=tau**2*sigma**2/(sigma**2+data.length*tau**2);
    const stats=hypotheses.map(h=>{
      let rr=0,r=0;
      for(const o of data){const z=o.y-expected(h,o.t);rr+=z*z;r+=z;}
      return {h,b:variance*r/sigma**2,logw:-.5*(rr-variance*r*r/sigma**2)/sigma**2};
    });
    const max=Math.max(...stats.map(x=>x.logw));
    const denom=stats.reduce((s,x)=>s+Math.exp(x.logw-max),0);
    stats.forEach(x=>{x.w=Math.exp(x.logw-max)/denom;});
    return {stats,variance,pI:stats[0].w+stats[1].w};
  }
  const nodes=[-2.856970,-1.355626,0,1.355626,2.856970];
  const weights=[.011257411,.222075922,.533333333,.222075922,.011257411];
  const entropy=x=>x<=0||x>=1?0:-x*Math.log(x)-(1-x)*Math.log(1-x);
  function gain(i,post){
    const v=post.variance+sigma**2,sd=Math.sqrt(v);
    const mu=post.stats.map(s=>expected(s.h,actions[i].t)+s.b);
    let future=0;
    for(let j=0;j<post.stats.length;j++)for(let q=0;q<nodes.length;q++){
      const z=mu[j]+sd*nodes[q];
      const l=post.stats.map((s,k)=>s.w*Math.exp(-((z-mu[k])**2)/(2*v)));
      const sum=l.reduce((a,b)=>a+b,0);
      if(sum>0)future+=post.stats[j].w*weights[q]*entropy((l[0]+l[1])/sum);
    }
    return (entropy(post.pI)-future)/actions[i].cost;
  }
  function simulate(c,mode,threshold){
    let plan=[], stop='budget';
    while(plan.length<budget){
      const post=posterior(observed(c,plan));
      if(mode!=='fixed'&&plan.length&&Math.max(post.pI,1-post.pI)>=threshold){stop='confidence';break;}
      const candidates=available(plan);
      if(!candidates.length)break;
      if(mode==='adaptive'&&plan.length){
        const options=candidates.map(i=>({i,s:gain(i,post)})).sort((x,y)=>y.s-x.s);
        plan.push(options[0].i);
      }else{
        if(plan.length>=fixed.length)break;
        plan.push(fixed[plan.length]);
      }
    }
    const post=posterior(observed(c,plan));
    return {plan,spent:costs(plan),verdict:post.pI>=.5?0:1,stop};
  }
  function benchmark(threshold,seed,n=1200){
    const r=rng(seed);
    const rows=['fixed','early','adaptive'].map(mode=>({mode,wrong:0,spent:0,early:0}));
    for(let i=0;i<n;i++){
      const c=trial(Math.floor(r()*2**32),i%4);
      for(const row of rows){
        const z=simulate(c,row.mode,threshold);
        row.wrong+=Number(z.verdict!==c.h.model);
        row.spent+=z.spent;
        row.early+=Number(z.stop==='confidence'&&z.spent<budget);
      }
    }
    return {n,rows:rows.map(row=>({...row,avg:row.spent/n,error:row.wrong/n}))};
  }
  return {budget,pulse,sigma,tau,rates,actions,fixed,expected,costs,available,valid,trial,manualTrial,observed,posterior,gain,simulate,benchmark};
})();
if(typeof module!=='undefined')module.exports=Seq;
