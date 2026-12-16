'use strict';
const BonusUI=(()=>{
  const control=(id,text)=>'<button type="button" data-bonus="'+id+'">'+text+'</button>';
  const head=name=>'<div class="station-head"><h2>'+name+'</h2><button data-op="dismiss">Close</button></div>';
  const table=(headers,rows)=>'<table class="design-readings"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const figure=(chart,cursor='')=>{
    const f=NotebookFigures.review(chart);
    return '<figure class="book-sketch bonus-chart"><svg role="img" aria-label="'+chart.title+'" viewBox="0 0 264 '+f.height+'">'+f.svg+cursor+
      '</svg><figcaption>I ━ &nbsp; II ┄'+(chart.observed?.length?' &nbsp; ● Archive':'')+(chart.replayed?' &nbsp; ◉ Replayed':'')+'</figcaption></figure>';
  };
  const n=x=>x.toFixed(3), stamp=x=>x.toFixed(4);
  function instruction(day,model){
    const p=model.info();
    if(day===9)return {
      seek:(p.frozen?'S3 · Phenol':'S2 · More amine')+' — slide the feed timer to the end of the interval.',
      sample:'Transfer 50 μL from the C1_E1 reactor to vial S'+(p.index+1)+'.',
      read:'Scan vial S'+(p.index+1)+' at the probe for its recorded IR value.',
      review:'Lock both predictions in Results before sampling after the phenol feed.',
      sampled:'Both endpoints recorded. Reveal the archive in Results.',
      revealing:'Opening the recorded intervals in time order.',
      complete:'All four intervals filed. Compare the held-out errors in Results.'
    }[p.stage];
    return {
      prep:'Add 200 μL solvent to Control and 200 μL '+p.stock+' stock to '+p.stock+'+. Both start with 800 μL.',
      mix:'Mix the matched pair to start the clock.',
      time:p.frozen?'Set the timer to the held-out age.':'Choose a time on the timer. Repeats are allowed.',
      sample:'Transfer 50 μL from each tube to its matching vial.',
      read:'Tap the C probe to measure the pair.',
      review:'Review the B data in Results before freezing both predictions.',
      complete:'Compare the mean to both intervals, then file your conclusion.'
    }[p.stage];
  }
  function timePanel(model){
    const e=model.evidence();
    return head('Sample time · a.u.')+'<div class="bonus-times" data-bonus-target>'+
      e.times.map(t=>control('time-'+t,t.toFixed(2))).join('')+'</div>';
  }
  function checkReport(model){
    const {rows,ranges,validation,limit}=model.evidence();
    const pct=x=>PosteriorView.percent(x).replace('<','&lt;');
    let html='<h3 id="design-results-title">B spike · paired readings</h3>';
    if(!rows.length)return html+'<p>No pairs read yet.</p>';
    html+=table(['Time','ΔC','P(I)','P(II)'],rows.map(r=>[r.t.toFixed(2),n(r.delta),pct(r.p),pct(1-r.p)]))+
      '<p>Spike minus Control. The probabilities start at 50% each and use all B readings.</p>';
    if(!ranges){
      if(model.info().stage==='review')html+='<div class="bonus-choices" data-bonus-target>'+
        (rows.length<limit?control('repeat','Fresh B pair'):'')+control('freeze','Lock A predictions')+'</div>';
      return html;
    }
    html+='<h3>A spike · locked at t = 0.80</h3>'+
      '<p>Check the mean of six pairs against each 95% interval. A mean outside the interval fails that model.</p>'+
      figure(model.figures()[0])+table(['Model','Mean','95% interval'],ranges.map((r,i)=>[i?'II':'I',n(r.center),n(r.low)+' – '+n(r.high)]));
    if(validation)html+='<p><b>Mean ΔC '+n(validation.mean)+'</b> · six simulated pairs</p><p>Bench pair '+n(validation.data[0])+' · parallel pairs '+validation.data.slice(1).map(n).join(' · ')+'</p><button data-bench-book="conclusion">Compare intervals</button>';
    else if(model.info().stage==='prep')html+='<p>Use the fresh A pair on the bench. Five parallel replicates are simulated alongside yours.</p>'+control('bench','Prepare the A pair');
    return html+'<details><summary>How the intervals work</summary><p>Three rates per model are weighted by B likelihood. The mean noise SD is √2 × 0.020 / √6. The limits are the 2.5th and 97.5th percentiles of this mixture. No A reading changes the fit.</p></details>';
  }
  const stageName=(e,i)=>'Stage '+(i+1)+' · '+e.feeds[i];
  function clockText(model){
    const {entry:s,end,cursor}=model.evidence(),p=cursor===end?s.last:s.points[cursor];
    return stamp(p[0])+' min · I '+n(p[2])+' / II '+n(p[3])+' mM';
  }
  function cursorX(model){
    return 41+206*(model.display().age/model.evidence().entry.last[0]);
  }
  function archivePanel(model){
    const e=model.evidence(),p=model.info(),s=e.entry;
    return head(stageName(e,p.index)+'<small>'+(e.held?'Held out':'Fit')+' · End '+stamp(s.last[0])+' min</small>')+
      '<input id="feed-time" aria-label="Recorded time in stage" aria-valuetext="'+clockText(model)+'" data-bonus-target type="range" min="0" max="'+e.end+'" step="1" value="'+e.cursor+'">'+
      '<output for="feed-time" id="feed-output">'+clockText(model)+'</output>'+
      figure(model.chart(p.index),'<path id="feed-cursor" d="M0 26v80" stroke="#ffcc84" stroke-width="2" transform="translate('+cursorX(model)+' 0)"/>');
  }
  // Compare stage-local clocks side by side. The two replayed samples
  // sit above the changing archive layer and never animate or rescale.
  const plotX=(i,fraction)=>32+68*i+57*fraction;
  const plotY=c=>103-.6*c;
  function archiveDots(model){
    return model.evidence().feeds.map((_,i)=>{
      const trace=model.chart(i),end=trace.series[0].at(-1)[0];
      const points=trace.replayed?trace.observed.slice(0,-1):trace.observed;
      return points.map(([t,c])=>'<circle cx="'+plotX(i,t/end).toFixed(2)+'" cy="'+plotY(c).toFixed(2)+'" r="1.65"/>').join('');
    }).join('');
  }
  function archiveStrip(model){
    const e=model.evidence(),done=model.ready();
    const label=(x,y,text)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle">'+text+'</text>';
    const grid=[0,60,120].map(c=>label(13,plotY(c)+4,c)+'<path d="M32 '+plotY(c)+'h261" stroke="currentColor" opacity=".22"/>').join('');
    const axes=e.feeds.map((_,i)=>{
      const x=plotX(i,0),end=model.chart(i).series[0].at(-1)[0];
      return label(x+28,15,'S'+(i+1))+'<path d="M'+x+' 22v81h57" stroke="currentColor" fill="none"/>'+
        label(x+28,117,'0–'+Number(end.toFixed(1)));
    }).join('');
    const marks=e.samples.map(i=>{
      const [,c]=model.chart(i).observed.at(-1);
      return '<g class="archive-sample" transform="translate('+plotX(i,1)+' '+plotY(c)+')">'+
        '<circle r="5.5" fill="#efe4d5" stroke="currentColor" stroke-width="2"/><circle r="2.6" fill="currentColor"/></g>';
    }).join('');
    const values=e.samples.map(i=>{
      const [t,c]=SnarPilotData.stages[i].last;
      return '<div>S'+(i+1)+' · '+stamp(t)+' min · <b>'+stamp(c)+' mM</b></div>';
    }).join('');
    const action=done?'':model.info().stage==='sampled'?'<div data-bonus-target>'+control('reveal','Reveal recorded data')+'</div>':
      '<div role="status">Revealing recorded data…</div>';
    return '<section class="archive-strip"><h3>Replayed endpoints · Aryl ether</h3>'+values+
      '<figure class="book-sketch"><svg viewBox="0 0 304 123" font-size="13" role="img" aria-label="Aryl ether in mM by time in each stage. Rings mark the two replayed readings.">'+
      grid+axes+'<g data-archive-dots fill="currentColor">'+(done?archiveDots(model):'')+'</g>'+marks+
      '</svg><figcaption>Time in stage (min) · ◉ Replayed</figcaption></figure>'+action+
      '<small>● Plotted subset of the in-situ IR archive</small></section>';
  }
  function archiveReport(model,index){
    const e=model.evidence(),p=model.info();
    if(p.stage==='sampled'||p.stage==='revealing')return archiveStrip(model);
    const i=e.opened.includes(index)?index:e.samples.at(-1)??e.opened[0];
    const replayed=e.samples.includes(i);
    const s=SnarPilotData.stages[i],start=s.start_mM;
    return (model.ready()?archiveStrip(model):'')+'<h3 id="design-results-title">'+stageName(e,i)+'</h3><p>C1_E1 · '+(SnarPilotData.held_out_stages.includes(s.stage)?'Held out':'Used to fit')+
      ' · IR calibrated against HPLC</p>'+
      (p.stage==='review'?'<div data-bonus-target>'+control('freeze','Lock S1–2 fit')+'</div>':
        model.ready()?'<p>Two points replayed. All four archive traces are open.</p>':'')+
      '<div class="bonus-times">'+e.opened.map(j=>'<button type="button" data-report="'+j+'" aria-pressed="'+(i===j)+'">S'+(j+1)+(e.samples.includes(j)?' ◉':'')+'</button>').join('')+'</div>'+
      figure(model.chart(i))+
      '<p>'+(replayed?'Replayed endpoint':'Archive endpoint')+' · '+stamp(s.last[0])+' min · <b>'+stamp(s.last[1])+' mM</b> aryl ether recorded.</p>'+
      table(['Rate in amine','End (mM)','RMSE (mM)'],s.rmse_mM.map((r,j)=>[j?'II · Linear + quadratic':'I · Linear',n(s.last[j+2]),n(r)]))+
      (model.ready()?control('interpret','Review both tests'):p.stage==='review'?'<p>Lock both fits before replaying S3. Reveal the archive after the second scan.</p>':control('bench','Back to bench'))+
      '<p>Start (mM) · aryl ether '+n(start.aroph)+' · amine '+n(start.amine)+' · phenol '+n(start.phenol)+'</p>'+
      '<p>Only S2 and S3 endpoints use the pipette reenactment. All concentrations come from the published in-situ IR record. Time starts at the first valid observation. The plot shows a subset. Lower RMSE means a closer fit across all '+s.n+' valid subsequent readings.</p>'+
      '<details><summary>Models, limits and source</summary><p>With b = amine / 100 mM, I uses k[A]b and II uses [A](k₁b + k₂b²). Fits weight stages 1 and 2 equally. Each prediction starts at the measured initial concentrations. Neither model includes phenol inhibition. Nearby readings in this single vessel may be correlated, so the errors do not establish statistical significance.</p>'+
      '<p>k = 0.00210, k₁ = 0.00111 and k₂ = 0.00208 min⁻¹. Curves are our analysis of Dalland et al. (2026). '+
      '<a href="https://doi.org/10.1039/D6RE00214E" target="_blank" rel="noopener">Paper</a> · '+
      '<a href="https://github.com/ddalland/SAKE/blob/7d729e4504508b433cd02e6d033e05a6b5a93a5d/SAKE%20datasets/C1_E1.xlsx" target="_blank" rel="noopener">C1_E1 data</a></p></details>';
  }
  return {cursorX,instruction,timePanel,checkReport,clockText,archivePanel,archiveReport,archiveDots};
})();
