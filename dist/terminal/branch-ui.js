'use strict';
(() => {
  const M=BranchLab, el=id=>document.getElementById(id), set=(id,x)=>{el(id).textContent=x;};
  const fmt=n=>n.toFixed(3), sign=n=>(n>=0?'+':'−')+fmt(Math.abs(n)), tnum=n=>n.toFixed(2);
  const names=['Serial','Parallel','Insufficient evidence'];
  let batch=M.draw(), plan=null, obs=null, evidence=null;
  const form=el('branch-design'), protocol=el('protocol'), species=el('species'), time=el('sample-time'), verdict=el('branch-verdict');
  function options(){
    const paired=protocol.value==='pulse';
    time.replaceChildren(...M.times[protocol.value].map(t=>new Option(tnum(t)+(paired?' (after the B spike)':''),t)));
    set('time-label',paired?'Time after the B spike':'Time after reaction start');
    set('protocol-note',paired?'Add 0.300 B at t = 2.00. Measure the same species in both tubes at the same time; compare spiked minus control.':'No spike. Choose a time and measure one species in the untreated sample.');
  }
  function svgPlot(){
    const chart=el('branch-chart'), ns='http://www.w3.org/2000/svg';
    chart.querySelector('g')?.remove();
    const g=document.createElementNS(ns,'g');chart.append(g);
    function add(tag,attrs,txt){
      const item=document.createElementNS(ns,tag);
      for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v);
      if(txt)item.textContent=txt;
      g.append(item);
    }
    const x=t=>47+81.5*t, y=a=>163-125*a;
    const line=(x1,y1,x2,y2,stroke='var(--grid)')=>add('line',{x1,y1,x2,y2,stroke});
    const text=(x,y,s,anchor='middle')=>add('text',{x,y,'text-anchor':anchor},s);
    for(const a of [0,.25,.5,.75,1]){
      line(47,y(a),374,y(a));text(40,y(a)+4,a.toFixed(2),'end');
    }
    for(const t of [0,1,2,3,4]){line(x(t),25,x(t),163);text(x(t),184,String(t));}
    line(47,25,47,163,'var(--axis)');line(47,163,374,163,'var(--axis)');
    text(47,18,'[A]','start');text(210,207,'Time t');
    add('polyline',{points:Array.from({length:81},(_,i)=>x(i/20)+','+y(M.A(i/20))).join(' '),
      fill:'none',stroke:'var(--axis)','stroke-width':2,'stroke-dasharray':'4 3'});
    batch.baseline.forEach(([t,a])=>add('circle',{cx:x(t),cy:y(a),r:4,fill:'var(--observed)'}));
  }
  function tile(label,value){
    const cell=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=label;dd.textContent=value;cell.append(dt,dd);return cell;
  }
  protocol.addEventListener('change',options);
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(plan)return;
    const p={mode:protocol.value,species:species.value,time:Number(time.value)};
    if(!M.valid(p))return;
    plan=p;obs=M.read(batch,p);const pair=p.mode==='pulse';
    el('branch-fields').disabled=true;el('run-branch').disabled=true;
    set('run-branch','Plan locked');
    set('read-meta','t = '+tnum(obs.t)+': measure ['+p.species+']. '+(pair?'The tubes differ only in whether B was added.':'Nothing was added in this run.'));
    el('branch-readings').replaceChildren(...(pair?[
      tile('Control tube',fmt(obs.control)),tile('B-spiked tube',fmt(obs.added)),tile('Paired difference',sign(obs.signal))
    ]:[tile('Untreated reading',fmt(obs.signal))]));
    set('read-note',pair?'Could the difference be noise, or did adding B change the species you measured?':'This is a noisy absolute concentration. Could both mechanisms have given this reading?');
    el('branch-data').hidden=false;
    evidence=M.infer(p,obs.signal);
    PosteriorView.render([{label:'After the measurement',p:evidence.prob}],names);
    el('branch-data-title').focus();
  });
  function explain(p) {
    if(p.species==='A')return 'A alone cannot separate the models. They consume A in the same way, with or without the B spike.';
    if(p.mode==='observe'&&p.species==='C')return 'The serial model must build up B first, so the initial rate of C formation is zero. The parallel model forms C directly from A and has a nonzero rate at the start. A single reading may not suffice when rates vary and measurements are noisy.';
    if(p.mode==='observe')return 'In the serial model, B forms and then becomes C. In the parallel model, B is a final product. One reading won\'t distinguish those roles if the predictions are too similar.';
    if(p.species==='C')return 'In the serial model, extra B gradually becomes C. In the parallel model, C depends only on A, so the spike has no true effect. Too early, even a serial model\'s extra C can be smaller than the noise.';
    return 'In the parallel model the extra B does not react, so the noise-free difference stays at +0.300. In the serial model some extra B becomes C; the two tubes become more alike as you wait.';
  }
  verdict.addEventListener('submit',e=>{
    e.preventDefault();
    if(!plan||!el('branch-result').hidden)return;
    const g=new FormData(verdict).get('guess');
    if(g===null)return;
    const idx=Number(g), test=evidence;
    const pair=plan.mode==='pulse', name=plan.species, h=batch.h;
    set('branch-answer',(idx===test.support?'Your conclusion matches the evidence in this run.':'Your conclusion differs from the level\'s evidence rule.')+
      ' The data were generated by the '+names[h.model]+' model. Under the 80% threshold, this reading '+(test.support===2?'does not distinguish the two models.':'supports the '+names[test.support].toLowerCase()+' model'+'.'));
    set('prediction-title',pair?'Predicted Δ['+name+']':'Predicted ['+name+']');
    const box=el('prediction-ranges');box.replaceChildren(...test.ranges.map(([low,high],i)=>{
      const f=pair?sign:fmt, s=document.createElement('span');
      s.textContent=names[i]+': '+(Math.abs(high-low)<1e-12?f(low):f(low)+' to '+f(high));return s;
    }));
    set('branch-reason',explain(plan));
    verdict.querySelector('fieldset').disabled=true;
    verdict.querySelector('button').disabled=true;
    el('branch-result').hidden=false;el('branch-result-title').focus();
    const T=window.CourseTerminal;
    if(T){
      const review=T.curve({title:'Your '+name+' measurement',x:pair?'Time after B spike':'Reaction time',y:(pair?'Δ[':'[')+name+'] (a.u.)',
        labels:['Serial','Parallel'],observed:[[plan.time,obs.signal]],note:(pair?'Paired difference. ':'Untreated concentration. ')+'Both curves use the middle rate option for their mechanism.'},
        0,Math.max(...M.times[plan.mode]),...[M.cases[1],M.cases[4]].map(h=>t=>M.expected(h,{...plan,time:t})));
      T.compare([review],el('branch-answer').textContent,el('branch-reason').textContent);
    }
  });
  function reset(){
    batch=M.draw();plan=null;obs=null;evidence=null;
    protocol.value='observe';species.value='A';
    el('branch-fields').disabled=false;el('run-branch').disabled=false;set('run-branch','Lock in and run');
    verdict.reset();verdict.querySelector('fieldset').disabled=false;verdict.querySelector('button').disabled=false;
    el('branch-result').hidden=true;el('branch-result').querySelector('details').open=false;
    el('branch-data').hidden=true;
    PosteriorView.render([],names);
    options();svgPlot();
  }
  el('again-branch').addEventListener('click',()=>{reset();el('experiment-title').focus();});
  reset();
})();
