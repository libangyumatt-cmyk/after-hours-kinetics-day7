'use strict';
const BonusUI=(()=>{
  const control=(id,text)=>'<button type="button" data-bonus="'+id+'">'+text+'</button>';
  const head=name=>'<div class="station-head"><h2>'+name+'</h2><button data-op="dismiss">Close</button></div>';
  const table=(headers,rows)=>'<table class="design-readings"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const figure=(chart,cursor='')=>{
    const f=NotebookFigures.review(chart);
    return '<figure class="book-sketch bonus-chart"><svg role="img" aria-label="'+chart.title+'" viewBox="0 0 264 '+f.height+'">'+f.svg+cursor+
      '</svg><figcaption>I ━ &nbsp; II ┄'+(chart.observed?.length?' &nbsp; ● Published':'')+'</figcaption></figure>';
  };
  const n=x=>x.toFixed(3), stamp=x=>x.toFixed(4);
  function instruction(day,model){
    const p=model.info();
    if(day===9)return {
      feed:'Feed timer · select event '+(p.count+1)+' of 4 in the recorded sequence.',
      seek:'Slide the timer to the last timestamp of this interval.',
      retrieve:'Tap the probe to retrieve the published trace.',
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
    if(p.stage==='feed')return head('C1_E1 · feed marks')+
      '<div class="bonus-feeds" data-bonus-target>'+e.feeds.map((f,i)=>
        '<button type="button" data-bonus="feed-'+(i+1)+'" '+(i===p.count?'':'disabled')+'>'+(i+1)+' · '+f+'</button>').join('')+
      '</div><p>One vessel · 1–2 fit · 3–4 held out</p>';
    return head(stageName(e,p.index)+'<small>'+(e.held?'Held out':'Fit')+' · End '+stamp(s.last[0])+' min</small>')+
      '<input id="feed-time" aria-label="Recorded time in stage" aria-valuetext="'+clockText(model)+'" data-bonus-target type="range" min="0" max="'+e.end+'" step="1" value="'+e.cursor+'">'+
      '<output for="feed-time" id="feed-output">'+clockText(model)+'</output>'+
      figure(model.chart(p.index),'<path id="feed-cursor" d="M0 26v80" stroke="#ffcc84" stroke-width="2" transform="translate('+cursorX(model)+' 0)"/>');
  }
  function archiveReport(model,index){
    const e=model.evidence(),p=model.info();
    if(!e.opened.length)return '<h3 id="design-results-title">C1_E1</h3><p>Open the first interval on the feed timer.</p>';
    const i=e.opened.includes(index)?index:e.opened.at(-1);
    const s=SnarPilotData.stages[i],start=s.start_mM;
    return '<h3 id="design-results-title">'+stageName(e,i)+'</h3><p>C1_E1 · '+(SnarPilotData.held_out_stages.includes(s.stage)?'Held out':'Used to fit')+
      ' · published HPLC-calibrated concentrations</p>'+
      '<div class="bonus-times">'+e.opened.map(j=>'<button type="button" data-report="'+j+'" aria-pressed="'+(i===j)+'">S'+(j+1)+'</button>').join('')+'</div>'+
      figure(model.chart(i))+
      '<p>At '+stamp(s.last[0])+' min · <b>'+stamp(s.last[1])+' mM</b> aryl ether recorded.</p>'+
      table(['Rate in amine','End (mM)','RMSE (mM)'],s.rmse_mM.map((r,j)=>[j?'II · Linear + quadratic':'I · Linear',n(s.last[j+2]),n(r)]))+
      (model.ready()?control('interpret','Review both tests'):control('bench','Back to bench'))+
      '<p>Start (mM) · aryl ether '+n(start.aroph)+' · amine '+n(start.amine)+' · phenol '+n(start.phenol)+'</p>'+
      '<p>Time starts at the first valid observation. The plot shows a subset. Lower RMSE means a closer fit across all '+s.n+' valid subsequent readings.</p>'+
      '<details><summary>Models, limits and source</summary><p>With b = amine / 100 mM, I uses k[A]b and II uses [A](k₁b + k₂b²). Fits weight stages 1 and 2 equally. Each prediction starts at the measured initial concentrations. Neither model includes phenol inhibition. Nearby readings in this single vessel may be correlated, so the errors do not establish statistical significance.</p>'+
      '<p>k = 0.00210, k₁ = 0.00111 and k₂ = 0.00208 min⁻¹. Curves are our analysis of Dalland et al. (2026). '+
      '<a href="https://doi.org/10.1039/D6RE00214E" target="_blank" rel="noopener">Paper</a> · '+
      '<a href="https://github.com/ddalland/SAKE/blob/7d729e4504508b433cd02e6d033e05a6b5a93a5d/SAKE%20datasets/C1_E1.xlsx" target="_blank" rel="noopener">C1_E1 data</a></p></details>';
  }
  return {cursorX,instruction,timePanel,checkReport,clockText,archivePanel,archiveReport};
})();
