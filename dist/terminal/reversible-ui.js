'use strict';
(()=>{
  const K=ReversibleLab, P=ReversiblePlan, byId=id=>document.getElementById(id);
  const plan=byId('rev-plan'), time=byId('rev-time'), run=byId('rev-run'), verdict=byId('rev-verdict');
  const rows=byId('rev-rows'), chart=byId('rev-chart');
  const book=byId('rev-notebook'), first=byId('rev-first'), second=byId('rev-second');
  const low=byId('rev-forecast-low'), high=byId('rev-forecast-high'), condition=byId('rev-change-condition');
  const timeline=byId('rev-timeline'), next=byId('rev-next-decision'), workbench=byId('rev-workbench');
  let batch=K.draw(), readings=[], updates=[], finished=false, ready=false, savedPlan=null;
  const labels=['Model I (B directly forms C)','Model II (only A forms C)','Insufficient evidence'];
  const fmt=n=>n.toFixed(3), prob=PosteriorView.percent;
  const tLabel=n=>'t = '+n.toFixed(2);
  const bandLabel=p=>p.low.toFixed(2)+' to '+p.high.toFixed(2);
  for(const selector of [first,second]){
    selector.replaceChildren(...[...time.options].map(o=>o.cloneNode(true)));
    selector.value='';
  }
  low.value='0';high.value='0.40';condition.value='';
  function setBand(el,a,b){
    const start=P.bandPosition(a), end=P.bandPosition(b);
    el.style.left=start+'%';
    el.style.width=(end-start)+'%';
  }
  function drawTimeline(){
    function mark(tag,props={},txt=''){
      const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [key,value] of Object.entries(props))el.setAttribute(key,value);
      if(txt)el.textContent=txt;
      timeline.append(el);
    }
    const x=t=>32+296*Math.log(t/K.times[0])/Math.log(K.times.at(-1)/K.times[0]);
    const t1=Number(first.value),t2=Number(second.value);
    timeline.replaceChildren();
    timeline.setAttribute('aria-label',
      'Sampling timeline. First: '+(t1?tLabel(t1):'not chosen')+'. Tentative second: '+(t2?tLabel(t2):'not chosen')+'.');
    mark('line',{x1:32,x2:328,y1:30,y2:30,stroke:'var(--axis)'});
    for(const t of K.times){
      mark('line',{x1:x(t),x2:x(t),y1:27,y2:35,stroke:'var(--axis)'});
      mark('text',{x:x(t),y:55,'text-anchor':'middle'},t.toFixed(2));
    }
    if(t1)mark('circle',{cx:x(t1)-(t1===t2?6:0),cy:22,r:5,fill:'var(--a)'});
    if(t2)mark('circle',{cx:x(t2)+(t1===t2?6:0),cy:22,r:5,fill:'var(--card)',stroke:'var(--b)','stroke-width':2});
  }
  function showForecast(){
    byId('rev-low-value').textContent=Number(low.value).toFixed(2);
    byId('rev-high-value').textContent=Number(high.value).toFixed(2);
    setBand(byId('rev-band-draft'),Number(low.value),Number(high.value));
  }
  first.addEventListener('change',drawTimeline);
  second.addEventListener('change',drawTimeline);
  low.addEventListener('input',()=>{
    if(Number(low.value)>Number(high.value))high.value=low.value;
    showForecast();
  });
  high.addEventListener('input',()=>{
    if(Number(high.value)<Number(low.value))low.value=high.value;
    showForecast();
  });
  book.addEventListener('submit',event=>{
    event.preventDefault();
    if(ready)return;
    savedPlan=P.lock(K.times,{
      first:Number(first.value),second:Number(second.value),
      low:Number(low.value),high:Number(high.value),note:condition.value
    });
    ready=true; time.value=String(savedPlan.first);
    render();
    run.focus();
  });
  byId('rev-edit-plan').addEventListener('click',()=>{
    if(readings.length||finished)return;
    ready=false; savedPlan=null; time.value='';
    render();
    first.focus();
  });
  byId('rev-skip-plan').addEventListener('click',()=>{
    if(ready)return;
    ready=true;
    render();
    time.focus();
  });
  time.addEventListener('change',renderAdaptation);
  function firstComparison(p,d){
    return 'First reading: ΔC = '+fmt(d)+(P.inside(p,d)?', inside':', outside')+' your forecast.';
  }
  function renderAdaptation(){
    const banner=byId('rev-adapt-note');
    banner.hidden=!savedPlan||readings.length!==1||finished;
    if(banner.hidden)return;
    const t=Number(time.value), evidence=updates[0];
    const msg=t===savedPlan.second?'Keep your planned '+tLabel(savedPlan.second)+' or choose a different time.'
      :'Original plan: '+tLabel(savedPlan.second)+'. New selection: '+tLabel(t)+'.';
    banner.textContent=firstComparison(savedPlan,readings[0].delta)+' Model I: '+prob(evidence.p)+
      '; Model II: '+prob(1-evidence.p)+'. '+msg+' You can also submit without sampling again.';
  }
  function renderNotebook(){
    const p=savedPlan, panel=byId('rev-locked-plan');
    book.closest('section').hidden=ready&&!p;
    book.hidden=ready; panel.hidden=!p;
    byId('rev-plan-state').textContent=p?'Plan locked':'Not locked';
    if(!p)return;
    byId('rev-plan-times').textContent='First: '+tLabel(p.first)+' · Tentative second: '+tLabel(p.second)+'.';
    byId('rev-plan-range').textContent='First-reading forecast: ΔC '+bandLabel(p)+'.';
    setBand(byId('rev-band-locked'),p.low,p.high);
    const conditionLine=byId('rev-plan-condition'), actualLine=byId('rev-locked-reading'), mark=byId('rev-band-reading');
    conditionLine.hidden=!p.note;
    conditionLine.textContent=p.note?'Your note: '+p.note:'';
    byId('rev-edit-plan').hidden=readings.length>0||finished;
    actualLine.hidden=mark.hidden=!readings.length;
    if(readings.length){
      actualLine.textContent=firstComparison(p,readings[0].delta);
      mark.style.left=P.bandPosition(readings[0].delta)+'%';
    }
  }
  function summarizePlan(){
    if(!savedPlan)return;
    const p=savedPlan, outcome=P.timing(p,readings);
    byId('rev-plan-review').hidden=false;
    byId('rev-review-timing').textContent='Planned '+tLabel(p.first)+' then '+tLabel(p.second)+'. '+
      (outcome==='stopped'?'You stopped after one reading.':outcome==='kept'?'You kept your original second time.':
        'You moved the second reading to '+tLabel(readings[1].t)+'.');
    byId('rev-review-range').textContent=firstComparison(p,readings[0].delta)+
      ' One reading can miss a reasonable forecast because of noise. Your forecast is not part of the model score.';
    byId('rev-review-condition').hidden=!p.note;
    byId('rev-review-condition').textContent=p.note?'Before collecting data, you wrote: '+p.note:'';
  }

  function svg(tag,props={},str=''){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(props))el.setAttribute(k,v);
    if(str)el.textContent=str;
    chart.append(el);
    return el;
  }
  function plot(){
    chart.replaceChildren();
    const xmin=.06,xmax=33,x0=55,x1=418,y0=18,y1=167;
    const ymin=Math.min(-.12,...readings.map(r=>r.delta-K.pairSD-.015));
    const ymax=Math.max(.48,...readings.map(r=>r.delta+K.pairSD+.015));
    const x=t=>x0+(x1-x0)*Math.log(t/xmin)/Math.log(xmax/xmin);
    const y=c=>y1-(y1-y0)*(c-ymin)/(ymax-ymin);
    const axis=(x1,y1,x2,y2,stroke='var(--grid)',width=1)=>svg('line',{x1,y1,x2,y2,stroke,'stroke-width':width});
    for(const m of [-.1,0,.1,.2,.3,.4]){
      axis(x0,y(m),x1,y(m),m===0?'var(--axis)':'var(--grid)');
      svg('text',{x:x0-7,y:y(m)+4,'text-anchor':'end'},m.toFixed(1));
    }
    axis(x0,y0,x0,y1,'var(--axis)');
    axis(x0,y1,x1,y1,'var(--axis)');
    svg('text',{x:9,y:13},'ΔC');
    for(const t of K.times){
      axis(x(t),y0,x(t),y1);
      const right=t===K.times.at(-1);
      svg('text',{x:right?x1:x(t),y:187,'text-anchor':right?'end':'middle'},String(t));
    }
    svg('text',{x:(x0+x1)/2,y:211,'text-anchor':'middle'},'Time after the B spike (log scale)');
    if(finished){
      for(const model of [0,1]){
        const h={...batch.h,model};
        const path=Array.from({length:181},(_,i)=>{
          const t=xmin*(xmax/xmin)**(i/180);
          return (i===0?'M':'L')+x(t).toFixed(2)+' '+y(K.expected(h,t)).toFixed(2);
        }).join(' ');
        svg('path',{d:path,fill:'none',stroke:model?'var(--b)':'var(--a)','stroke-width':2.5,'stroke-dasharray':model?'6 4':'none'});
      }
    }
    readings.forEach((r,i)=>{
      const repeats=readings.length>1&&readings[0].t===readings[1].t;
      const a=x(r.t)+(repeats?(i===0?-4:4):0);
      const top=y(r.delta+K.pairSD), bot=y(r.delta-K.pairSD);
      axis(a,top,a,bot,'var(--observed)',1.3);
      axis(a-3,top,a+3,top,'var(--observed)',1.3);
      axis(a-3,bot,a+3,bot,'var(--observed)',1.3);
      const dot=svg('circle',{cx:a,cy:y(r.delta),r:4.1,fill:'var(--observed)',stroke:'var(--card)','stroke-width':1});
      const title=document.createElementNS('http://www.w3.org/2000/svg','title');
      title.textContent='t = '+r.t+', ΔC = '+fmt(r.delta);
      dot.append(title);
    });
  }
  function render(){
    const remaining=K.budget-readings.length;
    byId('rev-budget').textContent=finished?'Run complete':'Samples left: '+remaining;
    workbench.hidden=!ready;
    const lockedFirst=savedPlan&&readings.length===0;
    time.disabled=!ready||finished||remaining===0||Boolean(lockedFirst);
    run.disabled=!ready||finished||remaining===0;
    run.textContent=finished?'Run complete':remaining===0?'Both samples used':
      lockedFirst?'Take first sample ('+tLabel(savedPlan.first)+')':readings.length?'Take second sample':'Take one sample';
    next.textContent=savedPlan&&readings.length===1&&!finished?'Keep or revise the second time':
      lockedFirst?'Take the first sample':'Choose when to sample';
    renderNotebook();
    renderAdaptation();
    rows.replaceChildren();
    for(const r of readings){
      const tr=rows.insertRow();
      for(const s of [r.t.toFixed(2),fmt(r.blank),fmt(r.added),fmt(r.delta)])tr.insertCell().textContent=s;
    }
    byId('rev-data').hidden=byId('rev-judge').hidden=readings.length===0;
    byId('rev-legend').hidden=!finished;
    byId('rev-chart-note').textContent=finished
      ?'The curves use the actual rates from this run. Dots and bars show your readings and ±1 standard deviation.'
      :'Dots show B-spiked minus control readings. Error bars show ±1 standard deviation.';
    plot();
  }
  plan.addEventListener('submit',event=>{
    event.preventDefault();
    const t=savedPlan&&!readings.length?savedPlan.first:Number(time.value);
    if(!ready||finished||readings.length>=K.budget||!K.times.includes(t))return;
    readings.push(K.sample(batch,t));
    if(savedPlan&&readings.length===1)time.value=String(savedPlan.second);
    const test=K.infer(readings);
    updates.push({...test,label:'Reading '+readings.length+' · t='+t.toFixed(2)});
    render();
    PosteriorView.render(updates,['Model I','Model II']);
    if(savedPlan&&readings.length===1)next.focus();
    if(readings.length===K.budget){
      const judge=byId('judge-title');
      judge.setAttribute('tabindex','-1');
      judge.focus();
    }
  });
  verdict.addEventListener('submit',event=>{
    event.preventDefault();
    const checked=verdict.querySelector('input[name="guess"]:checked');
    if(finished||!readings.length||!checked)return;
    const guess=Number(checked.value), actual=batch.h.model, evidence=updates.at(-1);
    finished=true;
    verdict.querySelectorAll('input,button').forEach(el=>el.disabled=true);
    byId('rev-answer').textContent='Your conclusion: '+labels[guess]+'. Generating model: '+labels[actual]+'.';
    byId('rev-posterior').textContent='Combined evidence: Model I '+prob(evidence.p)+' | Model II '+prob(1-evidence.p);
    byId('rev-evidence').textContent=evidence.support===2
      ?'Neither model reaches the 80% support threshold. Reporting insufficient evidence is more useful than grading this run by the hidden truth alone.'
      :'Under these candidates and noise assumptions, the readings support '+labels[evidence.support]+' (posterior at least 80%). Even strong evidence can occasionally lead to the wrong model in a noisy run.';
    byId('rev-rate-note').textContent='Both A ⇌ B rate constants in this run are '+batch.h.k.toFixed(2)+', and the rate constant for the exit into C is '+batch.h.q.toFixed(2)+'.';
    render();
    summarizePlan();
    byId('rev-result').hidden=false;
    byId('rev-result-title').focus();
    const T=window.CourseTerminal;
    if(T){
      const end=Math.max(4,...readings.map(r=>r.t));
      const review=T.curve({title:'Your reversible worksheet',x:'Time after B spike',y:'Δ[C] (a.u.)',labels:['Model I','Model II'],
        observed:readings.map(r=>[r.t,r.delta]),note:'Both candidates use the rates disclosed at the end of this worksheet.'},
        0,end,...[0,1].map(model=>t=>K.expected({...batch.h,model},t)));
      T.compare([review],byId('rev-answer').textContent,byId('rev-posterior').textContent);
    }
  });
  byId('rev-again').addEventListener('click',()=>window.location.reload());
  drawTimeline();
  showForecast();
  render();
})();
