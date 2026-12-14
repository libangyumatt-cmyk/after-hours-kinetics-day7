'use strict';
(()=>{
  const K=ReversibleLab, el=id=>document.getElementById(id), time=el('rev-example-time');
  const t0=.75, demo={k:.50,q:1.00}, modelNames=['Model I','Model II'];
  const num=x=>Math.abs(x)<.0005?'0.000':x.toFixed(3);
  function update(t){
    const rows=el('rev-example-rows'), values=modelNames.map((_,model)=>K.pulseBalance({...demo,model},t));
    rows.replaceChildren();
    for(const [i,{a,b,c}] of values.entries()){
      const row=rows.insertRow(), th=document.createElement('th');
      th.scope='row';th.textContent=modelNames[i];row.append(th);
      for(const x of [a,b,c])row.insertCell().textContent=num(x);
    }
    el('rev-ex-at').textContent='t = '+String(t)+': Track where the added 0.400 ends up across A, B, and C.';
    const [{slow,fast}]=values;
    el('rev-ex-rates').textContent=num(slow)+' and '+num(fast);
  }
  el('rev-example-form').addEventListener('submit',e=>{
    e.preventDefault();
    const t=time.valueAsNumber;
    if(Number.isFinite(t)&&t>=0&&t<=40)update(t);
  });
  time.value=String(t0);update(t0);
})();
