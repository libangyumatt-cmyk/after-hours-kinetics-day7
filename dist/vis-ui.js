'use strict';
const VisLab=(()=>{
  const series=()=>PigmentGuideUI.active?PigmentGuideUI:ClockGuideUI;
  const V=VisCore,by=id=>document.getElementById(id),zone=by('vis-zone'),book=by('vis-book');
  const page=by('vis-page'),tabs=by('vis-tabs'),amount=by('vis-amount');
  const key='after-hours/m2la/vis/1',reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const read=k=>{try{return V.restore(localStorage.getItem(key+k));}catch{return null;}};
  const last=read('/last');
  let filed=last?.complete&&!last.recreate?last:null,draft=read('/run')||V.create();
  let recreation;
  try{recreation=VisBench.restore(localStorage.getItem(key+'/recreate'));}catch{}
  // One inventory for the whole Lab session, including a resumed method.
  const transferKey=key+'/tab-transfer';
  let resumed;
  try{
    if(!recreation)resumed=VisBench.restore(sessionStorage.getItem(transferKey));
    sessionStorage.removeItem(transferKey);
  }catch{}
  const world=recreation||resumed||VisBench.create();
  window.addEventListener('pagehide',()=>{
    if(recreation)return;
    try{
      const snapshot=VisBench.transferSnapshot(world);
      if(snapshot)sessionStorage.setItem(transferKey,snapshot);
      else sessionStorage.removeItem(transferKey);
    }catch{}
  });
  if(recreation){
    if(!world.shared)world.result??=VisBench.result(world);
    if(!world.shared&&world.glass.micro){
      world.glass.yellowPaper=world.glass.solid;world.glass.yellowDose=world.glass.dose;
    }
  }
  world.shared=true;world.glass.micro=false;
  // Unassigned benches have no method save. Keep the lab clock on its own,
  // without resurrecting an experiment or accruing time while the app is away.
  const clockKey=key+'/clock';
  if(!recreation){
    try{world.clock=IronLab.readClock(JSON.parse(localStorage.getItem(clockKey)));}catch{}
  }
  function saveClock(){
    if(!world.clock)return;
    try{localStorage.setItem(clockKey,JSON.stringify(world.clock));}catch{}
  }
  let reviewing=false,checkpoint=5;
  if(!recreation?.recreate)recreation=null;
  if(draft.recreate)draft=V.create();
  let s=draft,active=false,opened=false;
  let leaf='Plan',motion=null,caution='',saved=true;
  const visibleLED=n=>s.emissions.includes(n);
  const hasAbs=()=>['excite','emit','compare'].includes(s.phase);
  // A clock tick may checkpoint an existing method, never create an
  // experiment, overwrite Guided work or evaluate cleanup on its own.
  function saveBench(){
    saveClock();
    if(!recreation)return;
    try{localStorage.setItem(key+'/recreate',JSON.stringify({...world,scanning:undefined}));}catch{saved=false;}
  }
  function save(){
    if(s.recreate)recreation=s;else draft=s;
    try{
      if(s.recreate)return saveBench();
      if(s.complete)localStorage.setItem(key+'/last',V.save(s));
      localStorage.setItem(key+'/run',V.save(s));
    }catch{saved=false;}
  }
  function refresh(){window.afterHours.refreshCourse();}
  const button=(label,action)=>'<button type="button" data-vis="'+action+'">'+label+'</button>';
  const note=(key,label)=>'<label class="margin-notes">'+label+'<textarea rows="2" maxlength="1000" name="'+key+'"></textarea></label>';
  function chart(f){
    const max=f.led?1400:1.2,fmt=n=>n.toFixed(f.led?0:3),x=n=>40+(n-380)*.81,y=v=>132-104*v/max;
    const path=f.points.map((p,i)=>(i?'L':'M')+x(p.nm).toFixed(1)+' '+y(p.value).toFixed(2)).join('');
    const name=f.led?'Emission · '+f.led+' nm excitation':'Absorbance',peak=f.peak;
    return '<figure><figcaption>'+name+'</figcaption><svg role="img" aria-label="'+name+', peak at '+peak.nm+' nm" viewBox="0 0 320 174">'+
      '<path stroke="#897485" fill="none" d="M40 20V132H300"/><text x="0" y="13">'+(f.led?'Intensity':'A')+' ('+f.unit+')</text>'+
      [0,max/2,max].map(v=>'<text x="35" y="'+(y(v)+4)+'" text-anchor="end">'+Number(v.toFixed(1))+'</text>').join('')+
      [380,460,540,620,700].map(n=>'<text x="'+x(n)+'" y="147" text-anchor="middle">'+n+'</text>').join('')+
      '<text x="170" y="168" text-anchor="middle">Wavelength (nm)</text>'+
      (f.led?'':V.leds.map(n=>'<path d="M'+x(n)+' 23V132" stroke="#aa8497" stroke-dasharray="3 3"/>').join(''))+
      '<path d="'+path+'" fill="none" stroke="'+(f.led?'#28706c':'#704486')+'" stroke-width="2.3"/>'+
      '<circle r="3" cx="'+x(peak.nm)+'" cy="'+y(peak.value)+'" fill="#6d3856"/>'+
      '<text x="'+(x(peak.nm)+8)+'" y="'+(y(peak.value)-2)+'">'+peak.nm+' nm</text></svg>'+
      '<p>Peak at '+peak.nm+' nm · '+fmt(peak.value)+' '+f.unit+'</p></figure>';
  }
  function compare(){
    const f=V.spectrum(s);
    return 'A(405) '+f.a405.toFixed(3)+' · A(500) '+f.a500.toFixed(3);
  }
  function content(){
    const result=hasAbs();
    const access=reviewing?'<p>Recreate this experiment in Lab mode from the steps notebook.</p>'+
      (!draft.complete&&draft.events.length?button('Resume guided draft','resume'):''):filed?button('Review saved run','review'):'';
    if(leaf==='Plan')return '<p class="eyebrow">FALL 2026 / CHEM M2LA · 01</p><h3>Intro to VIS Spectroscopy</h3>'+
      '<p>Which LED will produce stronger fluorescence from curcumin? Use the absorption spectrum to decide, then test your prediction.</p>'+
      (s.complete?button('Review results','Results'):button(s.events.length?'Continue at bench':'Start experiment','close'))+
      note('prediction','Prediction · 405 or 500 nm, and why?')+
      '<p>Weigh about 5 mg. Prepare 100 mL in 50% ethanol. Use the same solvent as the blank and keep the marked face of the cell toward the detector.</p>'+
      '<p>Follow the highlighted objects. Open Results to inspect a spectrum after each scan.</p>'+
      '<p>Simulated spectra · simplified linear response at fixed path length and equal LED output. No quenching, saturation or scattering.</p>'+
      access;
    if(leaf==='Log')return '<h3>Bench record</h3><p>Balance B03 · Spectrometer VIS 03</p>'+
      note('observations','Observations · color, clarity and handling')+
      '<ol>'+s.events.map((e,i)=>'<li><time>'+String(i+1).padStart(2,'0')+'</time>'+e.label+'</li>').join('')+'</ol>';
    if(leaf==='Results'){
      const mass=s.transfer?V.mg(s.transfer):'Awaiting transfer';
      return '<h3>Simulated spectra</h3>'+access+'<p>'+(V.stage(s)===2?mass+' ÷ '+(s.volume/1000).toFixed(4)+' L = '+V.concentration(s).toFixed(1)+' mg/L':mass)+'</p>'+
        (result?'<p><b>'+compare()+'</b></p>'+chart(V.spectrum(s))+s.emissions.map(n=>chart(V.spectrum(s,n))).join('')+
        (s.emissions.length?button('Write conclusion','Conclusion'):''):'<p>Blank with solvent, then scan the sample.</p>')+
        '<p>Absorbance measures attenuation. Fluorescence is emitted light. Here the LED sets the excitation, and the absorbed light controls the simulated peak height.</p>';
    }
    if(s.phase==='emit')return '<h3>Conclusion</h3><p>Scan the selected '+s.led+' nm LED at the bench first.</p>';
    if(!s.emissions.length)return '<h3>Conclusion</h3><p>Measure absorption and at least one emission spectrum first.</p>';
    const field=(key,label)=>'<label>'+label+'<input type="number" name="'+key+'" inputmode="numeric" min="380" max="700" step="1"></label>';
    return '<h3>'+(s.complete?'Experiment filed':'Interpret your scans')+'</h3>'+
      '<p>Excitation tested · '+s.emissions.join(' and ')+' nm</p>'+
      '<div class="vis-responses">'+field('abs','Absorption peak (nm)')+field('em','Emission peak (nm)')+
      '<label>Stronger excitation<select name="strong"><option value="">Choose</option><option value="405">405 nm</option><option value="500">500 nm</option></select></label></div>'+
      note('reason','What in your spectra supports that choice?')+
      '<p id="vis-verdict" role="status">'+(s.complete?'The LED with higher sample absorbance gives stronger emission in this model. The emission maximum is separate from the LED wavelength.':'')+'</p>'+
      (s.complete?access+button('Wall calendar','calendar')+button('Repeat experiment','reset'):button('Check & file','submit'));
  }
  function drawPage(){
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===leaf));
    page.innerHTML=content()+(saved?'':'<p>Browser storage unavailable. This record is for this visit only.</p>');
    page.scrollTop=0;
    for(const el of page.querySelectorAll('[name]')){
      el.value=s.notes[el.name]||'';
      el.disabled=s.complete;
    }
    by('vis-margin').innerHTML=hasAbs()?chart(V.spectrum(s,s.emissions.at(-1)||null)):
      '<p>01 &nbsp; Weigh curcumin</p><p>02 &nbsp; Prepare a solution</p><p>03 &nbsp; Blank and scan</p><p>04 &nbsp; Compare the spectra</p>';
  }
  function turn(name){
    if(leaf!==name)LabSound.turnPage();
    leaf=name;drawPage();
  }
  const rail=by('vis-rail'),readout=by('vis-read');
  const cancel=()=>{GuidedPace.cancel(motion);motion=null;};
  function start(run,review,pageName){
    cancel();s=run;reviewing=review;checkpoint=5;leaf=pageName;caution='';
    if(opened)drawPage();else window.afterHours.courseBook('intro');
    refresh();
  }
  const field=by('vis-field'),paper=by('vis-method');
  let parked=null,stamp=false,lastResult=null;
  try{
    stamp=localStorage.getItem(key+'/stamp')==='passed';
    lastResult=JSON.parse(localStorage.getItem(key+'/result'));
  }catch{}
  const selector=by('lab-methods'),ironKey='after-hours/m2la/iron/1';
  let ironFile=null,ironStamp=false;
  try{
    ironFile=JSON.parse(localStorage.getItem(ironKey));
    ironStamp=localStorage.getItem(ironKey+'/stamp')==='passed';
  }catch{}
  const chlFileKey='after-hours/m2la/chlorophyll/1';
  let chlFile=null,chlStamp=false;
  try{
    chlFile=JSON.parse(localStorage.getItem(chlFileKey));
    chlStamp=localStorage.getItem(chlFileKey+'/stamp')==='passed';
  }catch{}
  if(world.chlRun)selector.value='chl';
  const clockFileKey='after-hours/m2la/clock/1';
  let clockFile=null,clockStamp=false;
  try{
    clockFile=JSON.parse(localStorage.getItem(clockFileKey));
    clockStamp=localStorage.getItem(clockFileKey+'/stamp')==='passed';
  }catch{}
  if(world.ironRun)selector.value='iron';
  if(world.clockRun)selector.value='clock';
  // Only exchange notebook observations. The bench, cuvette, instrument
  // settings, task-independent stocks and any object in hand stay live.
  const fields=['chlRun','clockRun','ironRun','used','baseline','result','previous','events','transfer','beaker','meniscus','volume'];
  const kind=x=>x.chlRun?'chl':x.clockRun?'clock':x.ironRun?'iron':'vis';
  const methods=()=>[recreation,world.pausedMethod,world.otherMethod,world.thirdMethod].filter(Boolean);
  function swapNotebook(iron,clock,chl){
    const wanted=chl?'chl':clock?'clock':iron?'iron':'vis';
    if(!recreation||kind(world)===wanted)return;
    const others=methods().slice(1);
    const chosen=others.find(x=>kind(x)===wanted);
    const held=Object.fromEntries(fields.map(k=>[k,world[k]]));
    for(const k of fields)delete world[k];
    [world.pausedMethod,world.otherMethod,world.thirdMethod]=[...others.filter(x=>x!==chosen),held]
      .sort((a,b)=>Number(!!b.ironRun)-Number(!!a.ironRun));
    if(chosen)Object.assign(world,chosen);else recreation=null;
  }
  function finishMethod(){
    saveClock();
    if(parked)detach();
    if(world.pausedMethod){
      for(const k of fields)delete world[k];
      Object.assign(world,world.pausedMethod);
      world.pausedMethod=world.otherMethod;world.otherMethod=world.thirdMethod;delete world.thirdMethod;
      selector.value=kind(world);
      recreation=world;
      saveBench();
    }else{
      recreation=null;
      try{localStorage.removeItem(key+'/recreate');}catch{saved=false;}
    }
  }
  function fileAttempt(){
    if(world.chlRun||world.ironRun||world.clockRun)return;
    if(!parked)return;
    const result=VisBench.result(world);
    if(result)world.result=result;
  }
  const completeText='Measurements complete · Start cleanup';
  const notice=by('iron-notice');
  let noticeTimer;
  function announceIron(message=''){
    clearTimeout(noticeTimer);
    notice.textContent=message;
    notice.hidden=!message;
    if(message)noticeTimer=setTimeout(()=>{notice.hidden=true;},9000);
  }
  function track(heldStock,busy){
    if(!recreation)return;
    const pending=VisBench.observe(world,heldStock);
    if(world.chlRun||world.ironRun||world.clockRun){
      const previous=world.result;
      if(world.clockRun)ClockLab.observe(world);
      world.result=world.chlRun?Pigments.result(world.chlRun):world.clockRun?ClockLab.result(world.clockRun):IronLab.result(world.ironRun);
      if(parked&&world.result&&!previous)announceIron(completeText);
      if(previous&&!world.result)announceIron();
    }
    if(!world.result||pending.length||busy){
      saveBench();
      return;
    }
    if(world.chlRun){
      try{
        localStorage.setItem(chlFileKey,JSON.stringify(world.chlRun));
        if(world.result.pass)localStorage.setItem(chlFileKey+'/stamp','passed');
      }catch{saved=false;return;}
      chlFile=world.chlRun;
      if(world.result.pass)chlStamp=true;
      announceIron('Cleanup complete · Chlorophyll record filed');
      delete world.chlRun;delete world.baseline;delete world.result;
      finishMethod();return;
    }
    if(world.clockRun){
      try{
        localStorage.setItem(clockFileKey,JSON.stringify(world.clockRun));
        if(world.result.pass)localStorage.setItem(clockFileKey+'/stamp','passed');
      }catch{saved=false;return;}
      clockFile=world.clockRun;
      if(world.result.pass)clockStamp=true;
      announceIron('Cleanup complete · Clock record filed');
      delete world.clockRun;delete world.baseline;delete world.result;
      finishMethod();return;
    }
    if(world.ironRun){
      const file=world.ironRun;
      try{
        localStorage.setItem(ironKey,JSON.stringify(file));
        if(world.result.pass)localStorage.setItem(ironKey+'/stamp','passed');
      }catch{saved=false;return;}
      ironFile=file;
      if(world.result.pass)ironStamp=true;
      announceIron('Cleanup complete · Iron record filed');
      delete world.ironRun;delete world.baseline;delete world.result;
      finishMethod();return;
    }
    delete world.baseline;
    lastResult=world.result;
    if(lastResult.pass)stamp=true;
    try{
      localStorage.setItem(key+'/result',JSON.stringify(lastResult));
      if(stamp)localStorage.setItem(key+'/stamp','passed');
    }catch{saved=false;return;}
    finishMethod();
  }
  const comparison=by('vis-comparison'),leaves=by('vis-leaves');
  let shownResult=null;
  const analysis=by('iron-analysis'),readings=by('iron-readings'),progress=by('iron-progress');
  function turnField(target=paper){
    for(const page of [paper,readings,analysis,comparison])page.hidden=page!==target;
    field.classList.toggle('comparing',target!==paper);
    by('vis-field-title').textContent=target===paper?'LAB / METHODS':selector.value==='chl'?'LAB / PIGMENTS':selector.value==='clock'?'LAB / CLOCK':selector.value==='iron'?'LAB / IRON':'LAB / VIS 03';
    for(const b of leaves.children)b.setAttribute('aria-pressed',String(b.getAttribute('aria-controls')===target.id));
    if(target!==paper)target.scrollTop=0;
  }
  leaves.onclick=e=>{
    const b=e.target.closest('button');
    if(!b||b.hidden||leaves.hidden)return;
    if(world.clockRun||world.chlRun)fieldBook(true);
    turnField(by(b.getAttribute('aria-controls')));
  };
  const mass=g=>Number.isFinite(g)?g.toFixed(4)+' g':'Not recorded';
  const volume=n=>Number.isFinite(n)?n.toFixed(3)+' mL':'Not recorded';
  function ironLabel(row,labels){
    const standard=labels.get(row);
    const kind=row.mixed?'Mixture':row.unknown?'Unknown':standard?.name||'Standard';
    const note=Glassware.noteText(row.note);
    if(!note||standard?.explicit)return kind;
    const tag=document.createElement('bdi');
    tag.textContent=note;
    return kind+' · '+tag.outerHTML;
  }
  function ironPage(r){
    const last=r.readings.at(-1),w=r.weights,labels=IronLab.assignments(r),optical=IronLab.opticalMass(r);
    const label=row=>ironLabel(row,labels);
    const high=Math.max(1,...r.readings.map(row=>row.value));
    const low=Math.min(0,...r.readings.map(row=>row.value));
    const lines=r.readings.map(row=>{
      const points=row.points.map(([nm,a])=>((nm-380)*.87+38).toFixed(1)+','+(122-104*(a-low)/(high-low)).toFixed(1));
      return '<polyline fill="none" stroke="'+(row.unknown?'#6c427b':'#286c66')+'" '+(row.unknown?'stroke-dasharray="5 3"':'')+' stroke-width="'+(row===last?2.6:1.4)+'" points="'+points.join(' ')+'"/>';
    }).join('');
    const plot=last?'<figure><figcaption>Standards · Unknown (dashed)</figcaption>'+
      '<svg viewBox="0 0 330 164" role="img" aria-label="Simulated absorption spectra"><text x="0" y="12">AU</text>'+
      '<path d="M38 18V122H319" stroke="#786c79" fill="none"/><text x="1" y="28">'+high.toFixed(1)+'</text><text x="1" y="124">'+low.toFixed(1)+'</text>'+
      lines+'<text x="31" y="139">380</text><text x="127" y="139">500</text><text x="290" y="139">700</text><text x="112" y="159">Wavelength (nm)</text></svg>'+
      '<p>Latest · '+label(last)+' · '+last.value.toFixed(3)+' AU at '+IronLab.peak+' nm</p></figure>':'';
    const rows=r.readings.map(row=>'<tr><th scope="row">'+label(row)+'</th><td>'+row.value.toFixed(3)+'</td></tr>').join('');
    return '<h3>Iron salt · Simulated readings</h3><div class="vis-spread"><div>'+plot+
      '<p>VIS 03 · 1 cm · '+(r.blanks.length?'Last blank · '+IronLab.blankLabel(r.blanks.at(-1)):'Blank not recorded')+'</p>'+
      '</div><aside><h4>Absorbance'+(last?' at '+IronLab.peak+' nm':'')+'</h4>'+
      '<table class="fe-table"><thead><tr><th>Cell</th><th>AU</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      '<h4>Sample 01 · Optical solution</h4><p>'+(optical?.label||'B03 net')+' · '+mass(optical?.mass)+'</p>'+
      (optical?.legacy?'<p>Older record. The balance reading was not saved separately.</p>':'')+
      '<h4>Sample 01 · Drying vial</h4><p>Weighed separately from the same jar · B03 gross masses</p><dl>'+[['Empty vial',w.empty],['With solid',w.loaded],['Final weighing',w.dry]].map(([name,g])=>'<div><dt>'+name+'</dt><dd>'+mass(g)+'</dd></div>').join('')+'</dl>'+
      '<p>Simulated absorption bands and drying losses.</p></aside></div>';
  }
  function ironComparison(r){
    const labels=IronLab.assignments(r),w=r.weights;
    const {standards,unknown}=IronLab.series(r);
    const stocks=new Map(standards.map(row=>[row.prep.stock.batch,row.prep.stock]));
    const line=(step,plan,actual,bad=false)=>'<tr><th scope="row">'+
      (bad?'<span class="fe-ring">'+step+'</span>':step)+'</th><td>'+plan+'</td><td>'+actual+'</td></tr>';
    const group=name=>'<tr><th colspan="3">'+name+'</th></tr>';
    let rows='';
    for(const [index,stock] of [...stocks.values()].entries()){
      rows+=group('Stock'+(stocks.size>1?' '+(index+1):''))+
        line('Mass','0.9630 g',mass(stock.grams))+line('Volume','50.00 mL',volume(stock.ml));
    }
    for(const row of [...standards,unknown].filter(Boolean)){
      const p=row.prep,issues=IronLab.issues(row),q=labels.get(row)?.portion;
      const blank=row.blank;
      rows+=group(ironLabel(row,labels)+' · '+row.value.toFixed(3)+' AU')+
        (row.unknown?line('Mass','0.1250 g',mass(p?.grams),issues.includes('Mass')):
          line('Stock aliquot',q?q+' µL':'Other series',Number.isFinite(p?.portion)?Math.round(p.portion)+' µL':'Not recorded'))+
        line('Volume',row.unknown?'50.00 mL':'10.00 mL',volume(p?.ml),issues.includes('Volume'))+
        line('Blank','DI water',IronLab.blankDetail(blank),issues.includes('Blank'));
      if(issues.includes('Sample'))rows+=line('Sample','Aqueous','Mixed',true);
      if(issues.includes('Dilution'))rows+=line('Dilution','1.0–7.5 mM','Out of range',true);
    }
    rows+=group('Drying vial')+line('Solid','0.1000 g',mass(w.loaded-w.empty),w.loaded&&w.empty&&!IronLab.dryMassOK(w));
    if(w.exposure){
      const early=IronLab.early(w);
      const observed=(n,short)=>short?'Early · '+IronLab.time(Math.floor(n*60)):'Ready';
      rows+=line('Oven','≥ '+IronLab.dryMinutes+' min',observed(w.exposure.oven,early.oven),early.oven)+
        line('Cooling','Room temp.',observed(w.exposure.cooler,early.cooler),early.cooler);
    }
    return '<h3>Preparation comparison</h3><p>Simulated · Latest scan per preparation. Circles mark recorded exceptions to the method tolerances. Other valid series may differ from this recipe.</p>'+
      '<table class="fe-table fe-comparison"><thead><tr><th>Step</th><th>Recipe</th><th>Actual</th></tr></thead><tbody>'+rows+'</tbody></table>'+
      (w.exposure?'<p>Cooling to room temperature takes about 5 min in this simulation. Early readings are flagged without adding a thermal correction.</p>':'');
  }
  function fieldBook(visible){
    const cover=by('held-book');
    if(!visible&&!field.hidden&&cover.classList.contains('is-lowering'))return;
    cover.classList.toggle('vis-field-open',visible);
    if(!visible){field.hidden=true;return;}
    if(field.hidden){
      paper.scrollTop=0;
      turnField();
    }
    field.hidden=false;
    selector.hidden=!!parked;
    const iron=selector.value==='iron',clock=selector.value==='clock',chl=selector.value==='chl';
    by('chl-method').hidden=!chl;
    by('clock-method').hidden=!clock;
    readings.setAttribute('aria-label',clock?'Clock readings':'Iron salt readings');
    by('iron-method').hidden=!iron;
    by('intro-method').hidden=iron||clock||chl;
    by('vis-leaves').querySelector('[aria-controls="iron-readings"]').hidden=!iron&&!clock&&!chl;
    leaves.querySelector('[aria-controls="iron-analysis"]').hidden=!iron;
    progress.hidden=true;
    leaves.lastElementChild.hidden=false;
    comparison.setAttribute('aria-label',iron?'Iron preparation comparison':'Absorbance comparison');
    if(chl){
      readings.setAttribute('aria-label','Chlorophyll readings');
      comparison.setAttribute('aria-label','Chlorophyll preparation comparison');
      const pending=methods().find(x=>x.chlRun)?.chlRun,r=pending||chlFile;
      const grade=r&&Pigments.result(r);
      leaves.hidden=!r;
      leaves.lastElementChild.hidden=!grade;
      if(!comparison.hidden&&!grade)turnField();
      if(r){
        progress.hidden=false;
        progress.textContent=!pending?'Cleanup complete · Record filed':grade?completeText:
          Object.entries(Pigments.progress(r)).map(([k,v])=>k+(v?' ✓':' —')).join(' · ');
        const rev=JSON.stringify([r.spectra.length,r.plates.length,r.weighings.length,r.notes]);
        if(shownResult!==r||comparison.dataset.revision!==rev){
          readings.innerHTML=PigmentBook.readings(r);
          comparison.innerHTML=grade?PigmentBook.comparison(r):'';
          shownResult=r;comparison.dataset.revision=rev;
        }
      }
      by('chl-notes').disabled=!pending;
      if(document.activeElement!==by('chl-notes'))by('chl-notes').value=r?.notes||'';
      by('chl-stamp').hidden=!chlStamp||!!pending;
      by('chl-start').hidden=!!parked;
      by('chl-start').textContent=pending?'Resume experiment':'Start experiment';
      by('chl-pause').hidden=!parked;
      by('chl-end').hidden=!world.chlRun;
      by('chl-status').textContent=grade?(grade.pass?'Within simulation bands':'Review preparation')+
        (world.chlRun?' · Cleanup · '+(VisBench.observe(world,window.afterHours.carriedStock()).join(', ')||'Finishing'):pending?' · Paused':''):'';
      return;
    }
    if(clock){
      comparison.setAttribute('aria-label','Clock reaction preparation comparison');
      const pending=methods().find(x=>x.clockRun)?.clockRun;
      const r=pending||clockFile;
      const grade=r&&ClockLab.result(r);
      leaves.hidden=!r;
      leaves.lastElementChild.hidden=!grade;
      if(!comparison.hidden&&!grade)turnField();
      if(r){
        progress.hidden=false;
        const flags=ClockLab.progress(r);
        progress.textContent=!pending?'Cleanup complete · Record filed':grade?completeText:
          Object.keys(flags).map(key=>key+(flags[key]?' ✓':' —')).join(' · ');
        const rev=JSON.stringify([r.records.length,r.weighings.length,r.blanks.length,r.spectra.length,r.notes]);
        if(shownResult!==r||comparison.dataset.revision!==rev){
          readings.innerHTML=ClockBook.readings(r);
          comparison.innerHTML=grade?ClockBook.comparison(r):'';
          shownResult=r;comparison.dataset.revision=rev;
        }
      }
      by('clock-notes').disabled=!pending;
      if(document.activeElement!==by('clock-notes'))by('clock-notes').value=r?.notes||'';
      by('clock-stamp').hidden=!clockStamp||!!pending;
      by('clock-start').hidden=!!parked;
      by('clock-start').textContent=pending?'Resume experiment':'Start experiment';
      by('clock-pause').hidden=!parked;
      by('clock-end').hidden=!world.clockRun;
      by('clock-status').textContent=(grade?(grade.pass?'Within simulation bands':'Review preparation')+
        (world.clockRun?' · Cleanup · '+(VisBench.observe(world,window.afterHours.carriedStock()).join(', ')||'Finishing'):pending?' · Paused':''):'')+
        (saved?'':' · Storage unavailable');
      return;
    }
    if(iron){
      const pending=methods().find(x=>x.ironRun)?.ironRun;
      const r=pending||ironFile;
      const grade=r&&IronLab.result(r);
      const filed=!!r&&!pending;
      leaves.hidden=!r;
      leaves.lastElementChild.hidden=!grade&&!filed;
      if(!comparison.hidden&&leaves.lastElementChild.hidden)turnField(readings);
      if(r){
        const m=IronLab.measurements(r);
        progress.hidden=false;
        progress.textContent=filed?'Cleanup complete · Record filed':grade?completeText:
          'Standards '+m.standards+'/5 · Unknown '+Number(m.unknown)+'/1 · Weighings '+m.weights+'/3';
        const revision=JSON.stringify([r.readings.length,r.blanks.length,r.weights,filed]);
        if(shownResult!==r||comparison.dataset.revision!==revision){
          readings.innerHTML=ironPage(r);
          analysis.innerHTML=IronAnalysis.page(r);
          comparison.innerHTML=grade||filed?ironComparison(r):'';
          shownResult=r;comparison.dataset.revision=revision;
        }
      }
      by('iron-stamp').hidden=!ironStamp||!!pending;
      by('iron-start').hidden=!!parked;
      by('iron-start').textContent=pending?'Resume experiment':'Start experiment';
      by('iron-pause').hidden=!parked;
      by('iron-end').hidden=!world.ironRun;
      by('iron-status').textContent=(grade?(grade.pass?'Within tolerance':'Review preparation')+
        (world.ironRun?' · Cleanup · '+(VisBench.observe(world,window.afterHours.carriedStock()).join(', ')||'Finishing'):pending?' · Paused':''):'')+
        (saved?'':' · Storage unavailable');
      return;
    }
    const intro=methods().find(x=>kind(x)==='vis');
    const attempt=intro?intro.result??intro.previous:lastResult,activeRun=!!parked;
    leaves.hidden=!attempt;
    if(attempt!==shownResult){
      shownResult=attempt;
      comparison.innerHTML=attempt?VisComparison.page(attempt):'';
      if(!attempt)turnField();
    }
    by('vis-stamp').hidden=!stamp;
    by('vis-steps').hidden=!filed;
    by('vis-locked').hidden=!!filed;
    by('vis-lab-start').hidden=!filed||activeRun;
    const started=!!intro;
    by('vis-lab-start').textContent=started?'Resume recreation':'Recreate experiment';
    by('vis-lab-exit').hidden=!activeRun;
    by('vis-lab-retry').hidden=!filed||!started||!intro?.result||intro.result.pass;
    const text=[];
    if(attempt){
      text.push(attempt.pass?'Within tolerance.':'Outside tolerance · '+[!attempt.mass?'mass':'',!attempt.volume?'volume':'',!attempt.valid?'scan':''].filter(Boolean).join(' & ')+'.');
      if(Number.isFinite(attempt.absorbance))text.push(attempt.absorbance.toFixed(3)+' AU · '+attempt.led+' nm → '+Math.round(attempt.emission)+' a.u.');
      if(intro===world&&recreation?.result){
        const pending=VisBench.observe(world,window.afterHours.carriedStock());
        text.push('Cleanup · '+(pending.join(', ')||'Finishing'));
      }
    }
    by('vis-attempt').textContent=text.join(' ');
  }
  selector.onchange=()=>{turnField();paper.scrollTop=0;fieldBook(true);};
  by('iron-start').onclick=()=>practice(false,true);
  by('iron-pause').onclick=()=>{leavePractice();window.afterHours.closeCourseBook();refresh();};
  by('chl-start').onclick=()=>practice(false,false,false,true);
  by('chl-pause').onclick=by('iron-pause').onclick;
  by('chl-notes').oninput=e=>{
    const r=methods().find(x=>x.chlRun)?.chlRun;
    if(r){r.notes=e.target.value;saveBench();}
  };
  by('chl-end').onclick=()=>{
    if(!world.chlRun||!confirm('End this record without filing it? Everything stays on the bench.'))return;
    announceIron();
    delete world.chlRun;delete world.baseline;delete world.result;
    finishMethod();turnField();refresh();
  };
  by('clock-start').onclick=()=>practice(false,false,true);
  by('clock-pause').onclick=by('iron-pause').onclick;
  by('clock-notes').oninput=e=>{
    const r=methods().find(x=>x.clockRun)?.clockRun;
    if(r){r.notes=e.target.value;saveBench();}
  };
  by('clock-end').onclick=()=>{
    if(!world.clockRun||!confirm('End this record without filing it? Everything stays on the bench.'))return;
    announceIron();
    delete world.clockRun;delete world.baseline;delete world.result;
    finishMethod();turnField();refresh();
  };
  by('iron-end').onclick=()=>{
    if(!world.ironRun||!confirm('End this record without filing it? Everything stays on the bench.'))return;
    announceIron();
    delete world.ironRun;delete world.baseline;delete world.result;
    finishMethod();
    turnField();refresh();
  };
  function practice(retry,iron=false,clock=false,chl=false){
    if(!iron&&!clock&&!chl&&!filed)return;
    swapNotebook(iron,clock,chl);
    announceIron(iron&&world.result?completeText:'');
    if(!parked)parked={s,reviewing,checkpoint,leaf};
    if(!recreation){
      VisBench.begin(world);
      if(chl){
        world.chlRun=Pigments.start();
        const inventory=world.reagents;
        if(![inventory?.sampleHand,inventory?.tray,...(inventory?.table||[]).map(p=>p.name)].includes('Spinach'))Pigments.issue(world.glass);
        world.glass.chlStock=10000;delete world.chlBlank;
      }
      if(clock)world.clockRun=ClockLab.start();
      if(iron)world.ironRun=IronLab.start(IronLab.benchClock(world),world);
    }
    if(retry){
      world.result=null;world.transfer=0;world.events=[];
    }
    cancel();s=recreation=world;
    reviewing=false;caution='';save();
    window.afterHours.closeCourseBook();refresh();
  }
  function detach(){
    cancel();({s,reviewing,checkpoint,leaf}=parked);parked=null;caution='';
  }
  function leavePractice(){
    if(!parked)return;
    announceIron();
    window.afterHours.settleWater();
    delete s.scanning;save();detach();
  }
  by('vis-field-close').onclick=()=>window.afterHours.closeCourseBook();
  by('vis-lab-start').onclick=()=>practice(false);
  by('vis-lab-retry').onclick=()=>practice(true);
  by('vis-lab-exit').onclick=()=>{
    leavePractice();window.afterHours.closeCourseBook();refresh();
  };
  function restart(){
    if(series().active)return series().restart();
    if(IronGuideUI.active)return IronGuideUI.restart();
    if(!reviewing&&(s.events.length||Object.keys(s.notes).length)&&!s.complete&&!confirm('Clear this draft and start again?'))return;
    start(V.create(),false,'Plan');save();
  }
  const rinseDuration=2460;
  // Only the two aliquots accepted by VisCore may appear in the animation.
  function portions(trial){
    return trial.rinses.slice(s.rinses.length).map(({volume})=>({volume}));
  }
  function replay(index){
    if(!reviewing)return;
    if(index===5)return start(filed,true,'Conclusion');
    const result=V.review(filed,index);
    if(!result)return;
    cancel();s=result.run;checkpoint=index;caution='';
    window.afterHours.closeCourseBook();
    const next=()=>{
      const event=result.queue.shift();
      if(!event){motion=null;refresh();return;}
      const trial=s.phase==='rinse'?structuredClone(s):null;
      if(trial)V.act(trial,event.id,event.ticks);
      const apply=()=>{
        if(trial)s=trial;else V.act(s,event.id,event.ticks);
        next();
      };
      if(reduced.matches){apply();return;}
      const duration=trial?rinseDuration:['emit','absorb','zero','invert','stir','fill','tip'].includes(s.phase)?720:390;
      motion={phase:s.phase,id:event.id,start:performance.now(),duration,ticks:event.ticks};
      if(trial)motion.portions=portions(trial);
      GuidedPace.play(motion,apply);
      refresh();
    };
    next();
  }
  V.checkpoints.forEach(([title],i)=>{
    const b=document.createElement('button');
    b.textContent=title;b.type='button';b.onclick=()=>replay(i);
    rail.append(b);
  });
  by('vis-close').onclick=()=>window.afterHours.closeCourseBook();
  tabs.innerHTML=['Plan','Log','Results','Conclusion'].map(t=>button(t,t)).join('');
  page.oninput=e=>{if(series().active)return series().input(e.target);if(IronGuideUI.active)return IronGuideUI.input(e.target);if(!reviewing&&!s.complete&&e.target.name){s.notes[e.target.name]=e.target.value;save();}};
  book.addEventListener('click',e=>{
    const action=e.target.closest('[data-vis]')?.dataset.vis;
    if(series().active){
      const id=action||e.target.closest('[data-clock]')?.dataset.clock;
      if(id)series().action(id);
      return;
    }
    if(IronGuideUI.active){
      const id=action||e.target.closest('[data-iron]')?.dataset.iron;
      if(id)IronGuideUI.action(id);
      return;
    }
    if(!action)return;
    if(action==='close')by('vis-close').click();
    else if(action==='reset')restart();
    else if(action==='calendar')window.labCourse.calendar();
    else if(action==='review'&&filed)start(filed,true,'Results');
    else if(action==='resume'&&draft)start(draft,false,'Plan');
    else if(action==='submit'){
      if(!V.submit(s,s.notes)){
        const feedback=by('vis-verdict');
        feedback.textContent='Check both peak wavelengths and your LED choice against Results.';
        feedback.scrollIntoView({block:'nearest'});return;
      }
      filed=s;reviewing=true;checkpoint=5;window.labCourse.finishVis();
      save();drawPage();refresh();
    }else turn(action);
  });
  const sounds={place:'paper-rest',repip:'pipette-lift',paper:'paper-rest',tare:'tare',powder:'scoop',dose:'grains',deposit:'grains',tip:'grains',solvent:'pour',choose:'pour',fill:'pour',
    pipette:'pipette-lift',blank:'aspirate',draw:'aspirate',dispense:'drop-in-glass',insert:'glass-rest',zero:'probe-scan',absorb:'probe-scan',emit:'probe-scan'};
  readout.onclick=e=>{if(e.target.dataset.read)window.afterHours.recordLevel(e.target.dataset.read);};
  function hit(id){
    if(series().active)return series().hit(id);
    if(IronGuideUI.active)return IronGuideUI.hit(id);
    if(!active||opened||motion||s.complete||reviewing||s.recreate)return;
    const ticks=+amount.value;
    const trial=structuredClone(s),ok=V.act(trial,id,ticks);
    if(ok!==true){
      caution=ok?.message||'';refresh();return;
    }
    const phase=s.phase;
    const duration=reduced.matches?0:({zero:790,absorb:1050,emit:1050,rinse:rinseDuration,stir:970,invert:940,tip:770,fill:840,choose:850,solvent:850,excite:160,compare:160}[phase]||510);
    motion={phase,id,start:performance.now(),duration};caution='';
    if(phase==='rinse')motion.portions=portions(trial);
    const pending=motion;
    if(sounds[phase])LabSound.play(sounds[phase]);
    function commit(){
      if(motion!==pending)return;
      trial.notes=s.notes;s=trial;motion=null;save();
      if(opened)drawPage();refresh();
    }
    if(!duration)return commit();
    GuidedPace.play(motion,commit);
    refresh();
  }
  function drawGuide(){
    const [,hint,...targets]=V.actions[s.phase];
    let status=hint;
    if(motion?.phase==='rinse')status='Emptying the blank and rinsing the cell with sample…';
    if(s.phase==='lift')status=Glassware.displayMass(Glassware.reading(s.glass))+' · '+hint;
    if(s.phase==='solvent')status=V.mg(s.transfer)+' transferred. '+hint;
    if(s.phase==='excite')status=compare()+' · Choose an LED.';
    if(s.phase==='emit')status=s.led+' nm excitation · '+hint;
    if(s.phase==='compare')status='Emission peak '+V.spectrum(s,s.led).peak.nm+' nm · '+(s.emissions.length===2?'Open Results in the notebook.':hint);
    if(reviewing)status=motion?'Review · '+V.checkpoints[checkpoint][0]:s.events.at(-1)?.label;
    by('vis-status').textContent=caution||(s.complete?'Filed · Open notebook to review.':status);
    by('vis-depth').hidden=reviewing||s.phase!=='dose'||!!motion;
    by('vis-markers').replaceChildren();
    if(reviewing||motion||s.complete||opened)return;
    for(const [id,label] of targets){
      if(visibleLED(+id))continue;
      const b=document.createElement('button');
      b.textContent=label;b.dataset.target=id;b.onclick=()=>hit(id);
      by('vis-markers').append(b);
    }
  }
  amount.oninput=()=>{amount.setAttribute('aria-valuetext','About '+Math.round(+amount.value/10)+' mg');refresh();};
  function display(on,writing){
    if(series().active)return series().display(on,writing);
    if(IronGuideUI.active)return IronGuideUI.display(on,writing);
    if(!active&&!on)return;
    if(!on||writing&&reviewing)cancel();
    active=on;zone.hidden=!on||writing;book.hidden=!on||s.recreate;
    by('viewport').classList.toggle('vis-active',on);
    rail.hidden=!on||!reviewing;
    if(on){
      by('replay').hidden=!reviewing;
      Array.from(rail.children).forEach((b,i)=>{
        if(i===checkpoint)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
        b.dataset.reached=String(i<=checkpoint);
      });
      by('notes-summary').textContent=s.complete?'VIS · Filed':'VIS · '+s.events.length+' entries';
      by('day-strip-title').textContent='M2LA 01 · Intro to VIS Spectroscopy';
      if(writing&&!opened){
        if(reviewing&&s!==filed){s=filed;checkpoint=5;leaf='Results';}
        if(hasAbs()&&leaf==='Plan')leaf='Results';
        drawPage();
      }
      if(!writing&&opened&&hasAbs())leaf='Results';
      opened=writing;
      drawGuide();
    }else opened=false;
  }
  return {world,saveBench,track,get pending(){return !!recreation;},display,restart,hit,save,fileAttempt,fieldBook,leavePractice,get practice(){return !!parked;},enter(iron=false,clock=false,chl=false){
      if(clock||chl){cancel();active=opened=false;(chl?PigmentGuideUI:ClockGuideUI).enter();return;}
      if(iron){cancel();active=opened=false;IronGuideUI.enter();return;}
      by('vis-guide').hidden=false;
      cancel();reviewing=!!filed;s=filed||draft;checkpoint=5;
      leaf=reviewing?'Results':'Plan';caution='';
    },completed:()=>!!filed,get run(){return series().active?series().run:IronGuideUI.active?IronGuideUI.run:s;},get motion(){return series().active?series().motion:IronGuideUI.active?IronGuideUI.motion:motion;},
    get depth(){return motion?.ticks??+amount.value;}};
})();
