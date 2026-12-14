'use strict';
(()=>{
  const M=StressLab, el=id=>document.getElementById(id), num=x=>x.toFixed(3);
  const names=['Model I','Model II'], phase=el('stress-holdout'), verdict=el('stress-verdict');
  let rows=[], ranges=null, validation=null;
  function row(target,header,values){
    const tr=target.insertRow(), th=document.createElement('th');
    th.scope='row';th.textContent=header;tr.append(th);
    for(const s of values)tr.insertCell().textContent=s;
    return tr;
  }
  function displayBands(){
    const body=el('stress-bands'), plot=el('stress-chart');
    body.replaceChildren(); plot.replaceChildren();
    function shape(tag,attrs={},s=''){
      const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
      if(s)n.textContent=s;
      plot.append(n);
    }
    const x=y=>64+(y+.02)*343/.32, y=i=>34+35*i;
    const line=(x1,y1,x2,y2,stroke,width=1,dash='none')=>shape('line',{x1,y1,x2,y2,stroke,'stroke-width':width,'stroke-dasharray':dash,'stroke-linecap':'round'});
    for(const v of [0,.05,.10,.15,.20,.25,.30]){
      line(x(v),15,x(v),93,'var(--grid)');
      shape('text',{x:x(v),y:110,'text-anchor':'middle'},v.toFixed(2));
    }
    shape('text',{x:235,y:131,'text-anchor':'middle'},'Mean ΔC after the A spike');
    ranges.forEach(({low,center,high},i)=>{
      const item=row(body,names[i],[num(center),num(low)+' to '+num(high),validation?(low<=validation.mean&&validation.mean<=high?'Inside':'Outside'):'Not yet measured']);
      item.cells[2].className='stress-band-value';
      const color=i?'var(--b)':'var(--a)';
      shape('text',{x:6,y:y(i)+4},names[i]);
      line(x(low),y(i),x(high),y(i),color,6,i?'8 5':'none');
      shape('circle',{cx:x(center),cy:y(i),r:5,fill:color,stroke:'var(--card)','stroke-width':1});
    });
    if(validation){
      line(x(validation.mean),12,x(validation.mean),94,'var(--observed)',2);
      shape('text',{x:x(validation.mean),y:11,'text-anchor':'middle'},'Measured');
    }
  }
  el('stress-plan').addEventListener('submit',e=>{
    e.preventDefault();
    if(ranges||rows.length===M.trainN||!M.times.includes(Number(el('stress-time').value)))return;
    const r=M.train(Number(el('stress-time').value),rows.length);
    rows.push(r);
    const p=M.fitted(rows).p, fmt=PosteriorView.percent;
    row(el('stress-observations'),r.t.toFixed(2),[num(r.delta),fmt(p),fmt(1-p)]);
    el('stress-evidence').hidden=false;
    const left=M.trainN-rows.length;
    el('stress-budget').textContent='Samples left: '+left;
    if(!left)el('stress-run').disabled=el('stress-time').disabled=true;
  });
  el('stress-freeze').addEventListener('click',()=>{
    if(!rows.length||ranges)return;
    ranges=M.forecast(rows);
    el('stress-run').disabled=el('stress-freeze').disabled=el('stress-time').disabled=true;
    el('stress-budget').textContent='Training readings locked';
    displayBands();phase.hidden=false;el('hold-title').focus();
  });
  el('stress-reveal').addEventListener('click',()=>{
    if(!ranges||validation)return;
    validation=M.heldOut();
    displayBands();
    el('stress-reveal').disabled=true;
    el('stress-readout').hidden=verdict.hidden=false;
    el('stress-mean').textContent='A spike: mean ΔC across six pairs = '+num(validation.mean);
    el('stress-raw').textContent=validation.data.map(num).join(', ');
  });
  verdict.addEventListener('submit',e=>{
    e.preventDefault();
    const choice=new FormData(verdict).get('pass');
    if(choice===null||!validation||!el('stress-result').hidden)return;
    const n=ranges.filter(({low,high})=>low<=validation.mean&&validation.mean<=high).length;
    el('stress-feedback').textContent=(Number(choice)===n?'Correct.':'Check the intervals in the table again.')+
      ' Under the pre-set rule, '+['neither model passed.','one model passed.','both models passed.'][n];
    verdict.querySelector('fieldset').disabled=true;verdict.querySelector('button').disabled=true;
    el('stress-result').hidden=false;el('stress-result-title').focus();
    window.CourseTerminal?.compare([{title:'Test against the A spike',x:'Mean Δ[C] after the A spike',labels:['Model I','Model II'],
      bands:ranges.map(({low,high})=>[low,high]),actual:validation.mean,note:'One held-out time: show frozen prediction intervals and the measured mean, not a fabricated time course.'}],
      el('stress-feedback').textContent,el('stress-mean').textContent);
  });
  el('stress-reset').addEventListener('click',()=>window.location.reload());
})();
