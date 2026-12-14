'use strict';
const BookReview=(()=>{
  const line=(from,to,fn)=>Array.from({length:49},(_,i)=>{
    const t=from+(to-from)*i/48;return [t,fn(t)];
  });
  const physicalOne=(state,model)=>{
    if(!state.judgment||!state.pairs[0])return [];
    const pair=state.pairs[0], age=pair.spike.age/100, hasB=state.dayOne.doses.spike==='B';
    const dose=model.pulse/100, until=Math.max(age,dose+2), labels=['I · Closed','II · Open'];
    if(pair.valid)return [{
      title:'Your paired A result',x:'Time since mixing (min)',y:'Δ[A] (mM)',labels,
      series:[line(0,until,t=>model.separation(t*100,hasB)),line(0,until,()=>0)],
      observed:[[age,pair.delta]],note:hasB?'B+ minus Control. Both models receive your actual dose.':'Both tubes received solvent; the two predictions overlap.'
    }];
    const reagent=state.dayOne.doses.spike;
    return [{
      title:'Your B+ tube only',x:'Time since mixing (min)',y:'B+ [A] (mM)',labels,
      series:[0,1].map(i=>[...line(0,dose,t=>model.baseline(t)),...line(dose,until,t=>model.expected(t*100,i,reagent))]),
      observed:[[age,pair.spike.y]],note:'Reaction ages differ, so no paired difference is plotted. The drop at dosing is dilution.'
    }];
  };
  const sameRecipe=(a,b)=>['A','B','solvent'].every(k=>a[k]===b[k]);
  function physicalSeven(state,bench,lab){
    if(!state.judgment)return [];
    const [k,q]=lab.rates[1],labels=['I · B feeds C','II · A feeds C'];
    return state.pairs.map(pair=>{
      const matched=pair.valid, age=pair.spike.age/100;
      const others=matched?state.pairs.filter(p=>p.valid&&sameRecipe(p.control.base,pair.control.base)&&sameRecipe(p.spike.base,pair.spike.base)):[pair];
      const until=Math.max(...others.map(p=>p.spike.age/100),age*1.21,.5);
      const predict=(model,t)=>{
        const h={model,k,q}, spike=bench.concentration(h,t,pair.spike.base);
        return matched?spike-bench.concentration(h,t,pair.control.base):spike;
      };
      return {
        title:matched?'Your paired C result':'Your B+ tube only',
        picker:'Run '+pair.round+(matched?' · matched':' · excluded pair'),x:'Reaction age (min)',y:matched?'Δ[C] (mM)':'B+ [C] (mM)',labels,
        series:[0,1].map(i=>line(0,until,t=>predict(i,t))),
        observed:others.map(p=>[p.spike.age/100,matched?p.delta:p.spike.y]),
        note:matched?'B+ minus Control for your recipe. Lines use the middle rate pair, not a fit to the dots.':
          'The pair was excluded: '+(pair.reasons?.[0]??'the samples are not matched.')+' Only B+ is plotted; lines use the middle rates.'
      };
    });
  }
  const safeText=(text,limit)=>typeof text==='string'?text.replace(/\s+/g,' ').trim().slice(0,limit):'';
  const finite=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e6;
  const pairs=(values,max)=>Array.isArray(values)?values.slice(0,max).filter(p=>Array.isArray(p)&&p.length===2&&p.every(finite)):[];
  function clean(value){
    if(!Array.isArray(value))return [];
    return value.slice(0,10).flatMap(v=>{
      if(!v||!Array.isArray(v.labels)||v.labels.length!==2)return [];
      const labels=v.labels.map(s=>safeText(s,29));
      if(labels.some(s=>!s))return [];
      const title=safeText(v.title,55);
      if(!title)return [];
      const note=safeText(v.note,260), picker=safeText(v.picker,45), x=safeText(v.x,49), y=safeText(v.y,36);
      if(Array.isArray(v.bands)&&v.bands.length===2&&v.bands.every(b=>Array.isArray(b)&&b.length===2&&b.every(finite)&&b[0]<=b[1])&&finite(v.actual)){
        return [{title,note,picker,x,y,labels,bands:v.bands,actual:v.actual}];
      }
      if(!Array.isArray(v.series)||v.series.length!==2)return [];
      const series=v.series.map(t=>pairs(t,200));
      if(!series.every(s=>s.length>=2&&s.every((p,i)=>!i||p[0]>=s[i-1][0])))return [];
      return [{title,note,picker,x,y,labels,series,observed:pairs(v.observed,200)}];
    });
  }
  return {physicalOne,physicalSeven,clean,line};
})();
if(typeof module!=='undefined')module.exports=BookReview;
