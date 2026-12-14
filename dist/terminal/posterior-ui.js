'use strict';
const PosteriorView=(()=>{
  // Don't display rounding as literal certainty.
  const percent=p=>p<.001?'<0.1%':p>.999?'>99.9%':(100*p).toFixed(1)+'%';
  function render(steps,modelNames){
    const body=document.getElementById('posterior-steps'), status=document.getElementById('posterior-status');
    body.replaceChildren();
    const add=(label,p)=>{
      const row=body.insertRow();
      const th=document.createElement('th');
      th.scope='row'; th.textContent=label; row.append(th);
      row.insertCell().textContent=percent(p);
      row.insertCell().textContent=percent(1-p);
    };
    if(!steps.length){status.textContent='';return;}
    add('Prior · before sampling',.5);
    for(const {label,p} of steps)add(label,p);
    const last=steps.at(-1);
    status.textContent=last.label+': '+modelNames[0]+' '+percent(last.p)+', '+modelNames[1]+' '+percent(1-last.p)+'.';
  }
  return {percent,render};
})();
if(typeof module!=='undefined')module.exports=PosteriorView;
