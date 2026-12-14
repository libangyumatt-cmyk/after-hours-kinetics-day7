'use strict';
function createManualSequence(seed=Math.floor(Math.random()*2**32)){
  const model=typeof module==='undefined'?Seq:require('./terminal/sequence-core.js');
  const review=typeof module==='undefined'?BookReview:require('./book-review.js');
  const trial=model.manualTrial(seed), rows=[];
  const choices=['Model I · closed','Model II · open','Insufficient evidence'];
  const pct=n=>(100*n).toFixed(1)+'%';
  const cost=t=>t===null||t>8?2:1;
  let spent=0;
  const remaining=()=>model.budget-spent;
  const latestAge=()=>rows.reduce((age,r)=>Math.max(age,r.t??0),5);
  const allowed=t=>remaining()>=cost(t)&&(t===null?
    rows.length>0&&!rows.some(r=>r.t===null):
    Number.isFinite(t)&&t>5&&t<=14&&t>=latestAge()&&rows.filter(r=>r.t===t).length<2);
  const belief=rs=>{
    const p=model.posterior(rs).pI;
    return 'Model I '+pct(p)+' · Model II '+pct(1-p);
  };
  const readings=()=>rows.map((r,i)=>({age:r.t,value:r.y,pI:model.posterior(rows.slice(0,i+1)).pI}));
  const status=()=>'<p>Remaining budget: '+remaining()+' / '+model.budget+' points.</p>';
  function read(t){
    if(!allowed(t))return 'That acquisition is not available.';
    const row=trial.read(t,rows.length);
    rows.push(row);spent+=cost(t);
    return (t===null?'Reference · 0.400':'A at t = '+t.toFixed(2))+': '+row.y.toFixed(3)+'. '+belief(rows)+'.';
  }
  function figures(){
    if(!rows.length)return [];
    const labels=choices.slice(0,2), reference=rows.find(r=>r.t===null);
    const sample={title:'Your A readings after the B pulse',picker:'Reaction tube',labels,
      x:'Reaction time (a.u.)',y:'[A] (a.u.)',
      series:[0,1].map(m=>review.line(5,14,t=>model.expected({model:m,k:trial.h.k},t))),
      observed:rows.filter(r=>r.t!==null).map(r=>[r.t,r.y]),
      note:'Both curves use the run rate k = '+trial.h.k+' and a 0.40 B pulse at t = 5. Raw readings include the shared offset.'};
    return reference?[sample,{title:'Known reference',picker:'Reference vial',labels,x:'Concentration (a.u.)',y:'Reference',bands:[[.4,.4],[.4,.4]],actual:reference.y,
      note:'Both mechanisms predict this same concentration. The reading helps estimate the instrument offset.'}]:[sample];
  }
  function summary(choice){
    return ['Conclusion: '+choice+'. '+belief(rows)+'.',spent+' of '+model.budget+' points used. All readings shared one instrument offset.'];
  }
  const display=()=>{
    const last=rows.at(-1);
    return {readings:last?[[last.t===null?'REFERENCE':'[A]',last.y]]:[]};
  };
  return {choices,cost,remaining,allowed,read,figures,summary,display,status,measurements:readings,ready:()=>rows.length>0};
}
if(typeof module!=='undefined')module.exports=createManualSequence;
