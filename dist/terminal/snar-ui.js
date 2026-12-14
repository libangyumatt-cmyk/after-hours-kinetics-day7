'use strict';
(()=>{
  const src=SnarPilotData, el=id=>document.getElementById(id), chooser=el('snar-stage'), plot=el('snar-chart');
  const reveal=el('snar-show');
  const notes=[
    'This stage helped fit both models. Its measurements are already visible.',
    'This stage also helped fit both models. Its measurements are already visible.',
    'Phenol can slow the reaction, but neither of these rate laws includes it. Its starting concentration is shown for context.',
    'At higher amine concentration, the quadratic term can pull the two predictions apart.'
  ];
  let show=false;
  const fmt=x=>x.toFixed(2);
  function readStage(){
    const stage=src.stages[Number(chooser.value)-1];
    const held=src.held_out_stages.includes(stage.stage);
    return {stage,held,showActual:show||!held};
  }
  function renderPlot(){
    const {stage,showActual}=readStage(), points=stage.points;
    const width=Math.max(240,Math.round(plot.clientWidth)||480);
    const height=Math.max(180,Math.round(plot.clientHeight)||245);
    const left=43, right=width-23, topY=13, base=height-26;
    plot.setAttribute('viewBox','0 0 '+width+' '+height);
    plot.replaceChildren();
    function shape(tag,attrs,s=''){
      const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [a,b] of Object.entries(attrs))n.setAttribute(a,b);
      if(s)n.textContent=s;
      plot.append(n);
    }
    // Use predictions alone to choose the axes, which stay fixed during reveal.
    const dt=stage.last[0], pred=points.flatMap(p=>p.slice(2));
    const floor=Math.max(0,Math.floor((Math.min(...pred)-2)/5)*5);
    const top=Math.ceil((Math.max(...pred)+2)/5)*5;
    const x=t=>left+t/dt*(right-left), y=a=>base-(a-floor)/(top-floor)*(base-topY);
    const xTicks=width<380?3:4;
    for(let i=0;i<=4;i++){
      const v=floor+(top-floor)*i/4;
      shape('line',{x1:left,x2:right,y1:y(v),y2:y(v),stroke:'var(--grid)'});
      shape('text',{x:left-6,y:y(v)+4,'text-anchor':'end'},String(Math.round(v*10)/10));
    }
    for(let i=0;i<=xTicks;i++){
      const t=dt*i/xTicks;
      shape('text',{x:x(t),y:base+20,'text-anchor':'middle'},String(Math.round(t)));
    }
    for(let j=2;j<=3;j++){
      const line=points.map(p=>x(p[0])+','+y(p[j])).join(' ');
      shape('polyline',{points:line,fill:'none',stroke:j===2?'var(--a)':'var(--b)','stroke-width':2.4,'stroke-dasharray':j===3?'6 4':'none'});
    }
    if(showActual)for(const [t,a] of points)shape('circle',{cx:x(t),cy:y(a),r:2.6,fill:'var(--observed)'});
  }
  function render(){
    const {stage,held,showActual}=readStage();
    el('snar-stage-kind').textContent=held?'Held-out test':'Used to fit';
    el('snar-stage-note').textContent=notes[stage.stage-1];
    el('snar-start-aryl').textContent=fmt(stage.start_mM.aroph);
    el('snar-start-amine').textContent=fmt(stage.start_mM.amine);
    el('snar-start-phenol').textContent=fmt(stage.start_mM.phenol);
    reveal.hidden=!held;
    reveal.disabled=show;
    reveal.textContent=show?'Measured data shown':'Reveal measured data';
    el('snar-obs-legend').hidden=!showActual;
    el('snar-scores').hidden=!showActual;
    el('snar-summary').textContent=showActual?'Final measured concentration: '+fmt(stage.last[1])+' mM. Error scored on '+stage.n+' readings.':'';
    const rows=el('snar-rows');
    rows.replaceChildren();
    for(let i=0;i<2;i++){
      const r=rows.insertRow(), h=document.createElement('th');
      h.scope='row';
      h.textContent=i?'Model II':'Model I';
      r.append(h);
      r.insertCell().textContent=fmt(stage.last[2+i]);
      r.insertCell().textContent=fmt(stage.rmse_mM[i]);
    }
    renderPlot();
  }
  chooser.value='4';
  chooser.addEventListener('change',()=>{show=false;render();});
  const checkedStages=new Set();
  reveal.addEventListener('click',()=>{
    show=true;render();
    const day=readStage().stage.stage;
    checkedStages.add(day);
    const status=el('terminal-held-status');
    if(status)status.textContent=checkedStages.size===2?'Both held-out stages reviewed.':'Stage '+day+' reviewed. Check held-out stage '+(day===3?4:3)+' to finish.';
    if(checkedStages.has(3)&&checkedStages.has(4)){
      const review=src.stages.filter(stage=>src.held_out_stages.includes(stage.stage)).map(s=>({
        title:'SNAr · Stage '+s.stage,picker:'Held-out stage '+s.stage,x:'Time in stage (min)',y:'Aryl ether (mM)',labels:['Linear','Linear + quadratic'],
        series:[2,3].map(i=>s.points.map(p=>[p[0],p[i]])),observed:s.points.map(p=>p.slice(0,2)),
        note:'Published concentration measurements. Both curves use parameters fit in stages 1–2 and were not refit here.'
      }));
      window.CourseTerminal?.compare(review,'Compared both rate laws with the measured data in held-out stages 3 and 4.',el('snar-summary').textContent);
    }
  });
  render();
  if(typeof ResizeObserver==='function')new ResizeObserver(renderPlot).observe(plot);
})();
