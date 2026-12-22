'use strict';
// Shares the Guided VIS notebook shell, but never writes either Lab
// notebook or the Intro lesson. Review reconstructs a recorded prefix.
const IronGuideUI=(()=>{
  const I=IronGuide,by=id=>document.getElementById(id);
  const key='after-hours/m2la/iron-guided/1',book=by('vis-book'),zone=by('vis-zone');
  const rail=by('vis-rail'),page=by('vis-page'),sheet=by('iron-sheet');
  const status=by('vis-status'),markers=by('vis-markers'),tabs=by('vis-tabs');
  const read=k=>{try{return I.restore(localStorage.getItem(key+k));}catch{return null;}};
  let draft=read('/draft')||I.draft(),filed=read('/filed'),s,live=false,writing=false,review=false;
  let leaf,index,motion,oldRail,saved=true;
  const checks=()=>filed?.legacy?I.priorChecks:I.checkpoints;
  const recipe=()=>'<table class="fe-table"><caption>Stock per 10.00 mL flask</caption><thead><tr><th>Flask</th><th>Stock (µL)</th><th>Strokes (µL)</th></tr></thead><tbody>'+
    Object.entries(I.portions).map(([id,q])=>'<tr><td>'+I.name(id)+'</td><td>'+q+'</td><td>'+(q>800?'800 + '+(q-800):q)+'</td></tr>').join('')+
    '</tbody></table><p>Add DI water to the mark, then stopper and invert each flask.</p>';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const refresh=()=>window.afterHours.refreshCourse();
  const report=()=>I.phase(s)==='report';
  const controls=(text,id)=>'<button data-iron="'+id+'">'+text+'</button>';
  const note=(id,title)=>'<label class="margin-notes">'+title+'<textarea rows="2" maxlength="1000" name="'+id+'"></textarea></label>';
  function save(){
    if(review)return;
    draft=s;
    try{
      const raw=I.save(s);
      if(s.complete)localStorage.setItem(key+'/filed',raw);
      localStorage.setItem(key+'/draft',raw);
    }catch{saved=false;}
  }
  function cancel(){
    GuidedPace.cancel(motion);motion=null;
    if(sheet.hasAttribute('data-inking'))InkMotion.stop();
    sheet.hidden=true;
  }
  const open=name=>{
    leaf=name;
    if(writing)draw();else window.afterHours.courseBook('intro');
  };
  const close=()=>window.afterHours.closeCourseBook();
  function browse(i){
    if(!review)return;
    cancel();index=i;
    const target=checks()[i][1];
    if(target==='report'){s=filed;open('Conclusion');}
    else{
      s=I.restore(I.save(filed),target);
      if(target==='make')s.reviewArea=1;
      if(writing)close();
    }
    refresh();
  }
  function chrome(on){
    const title=on?I.title:'Intro to VIS Spectroscopy';
    book.querySelector('.book-subtitle').textContent=title;
    book.querySelector('.book-edge').firstChild.nodeValue='M2LA / 0'+(on?2:1);
    if(on){
      oldRail=Array.from(rail.children);
      makeRail();
    }else rail.replaceChildren(...oldRail);
  }
  function makeRail(){
    rail.replaceChildren(...checks().map(([title],i)=>{
        const b=document.createElement('button');b.textContent=title;b.onclick=()=>browse(i);return b;
    }));
  }
  function enter(){
    if(!live)chrome(true);
    live=true;writing=false;
    review=!!filed?.complete;
    s=review?filed:draft;
    index=checks().length-1;
    leaf=review?'Results':report()?'Conclusion':I.phase(s)==='peak'?'Results':'Plan';
  }
  function restart(){
    if(!review&&(s.events.length||Object.keys(s.notes).length)&&!confirm('Restart this guided draft?'))return;
    cancel();s=I.draft();review=false;save();open('Plan');refresh();
  }
  function spectrum(){
    const f=I.high(s);
    if(!f)return '';
    const line=f.points.map(([x,y])=>((x-380)*.82+35).toFixed(2)+','+(126-y*108).toFixed(2)).join(' ');
    return '<figure><figcaption>S5 · simulated absorbance</figcaption>'+
      '<svg viewBox="0 0 320 156" role="img" aria-label="S5 absorption peak at '+I.max(s)+' nanometers">'+
      '<path d="M35 14V126H299" fill="none" stroke="#827286"/><text x="3" y="13">AU</text>'+
      '<polyline points="'+line+'" fill="none" stroke="#73517f" stroke-width="2.6"/>'+
      '<text x="77" y="19">'+I.max(s)+' nm · '+f.value.toFixed(3)+' AU</text>'+
      [380,460,540,620,700].map(n=>'<text x="'+(35+(n-380)*.82)+'" y="141" text-anchor="middle">'+n+'</text>').join('')+
      '<text x="166" y="154" text-anchor="middle">Wavelength (nm)</text></svg></figure>';
  }
  function record(){
    const d=I.data(s),w=s.ironRun.weights;
    const bands=s.nm?'<h4>Absorbance at '+d.nm+' nm</h4><table class="fe-table"><thead><tr><th>Cell</th><th>mM</th><th>AU</th><th>Source</th></tr></thead><tbody>'+
      d.points.map(p=>'<tr><td>'+p.name+'</td><td>'+p.c.toFixed(3)+'</td><td>'+p.a.toFixed(3)+'</td><td>'+(p.name==='S5'?'Manual':s.legacy?'Provided':'Assisted')+'</td></tr>').join('')+
      (d.a?'<tr><td>01</td><td>'+(I.lineIndex(s)>=2?d.c.toFixed(3):'—')+'</td><td>'+d.a.toFixed(3)+'</td><td>Your scan</td></tr>':'')+
      '</tbody></table><p>All signals are simulated. Cell path 1 cm.</p>':'';
    return bands+(s.net?'<p>Sample 01 · optical portion '+I.mass(s.net)+' net'+(s.events.length>=3?' in 50.00 mL':'')+'.</p>':'')+
      (w.empty?'<h4>Separate drying portion · same jar</h4>'+[['Empty vial',w.empty],['Vial + solid',w.loaded],['After cooling',w.dry]].filter(([,x])=>x).map(([k,x])=>'<p>'+k+' · '+I.mass(x)+'</p>').join(''):'')+
      (I.lineIndex(s)>0?IronAnalysis.graph({...d,c:I.lineIndex(s)>=2?d.c:null})+
        I.lines(s).slice(0,I.lineIndex(s)).map(([k,v])=>'<p><b>'+k+'</b><br>'+v+'</p>').join(''):'');
  }
  function content(){
    const access=review?(!draft.complete&&draft.events.length?controls('Resume guided draft','resume'):''):filed?controls('Review saved run','review'):'';
    if(leaf==='Plan')return '<p class="eyebrow">CHEM M2LA · 02</p><h3>Iron Salt &amp; Beer’s Law</h3>'+
      '<p>Which ion balances the charge of ferrioxalate? Use light to measure the complex and drying to measure water. Take two portions from Sample 01.</p>'+
      (review?controls('Review results','Results'):controls(s.events.length?'Continue at bench':'Start experiment','close'))+access+
      note('prediction','Prediction · How should absorbance change with concentration?')+
      (s.legacy?'<p>Earlier lesson · S1–S4 readings supplied.</p>':
        '<h4>Five standards</h4><p>Use the supplied stock. Prepare and scan S5 step by step. Select each other flask once to prepare it, then once to scan it after setting the wavelength. All data are simulated.</p>'+recipe())+
      '<h4>Stock · why 0.9630 g?</h4>'+by('iron-stock-rationale').innerHTML;
    if(leaf==='Log')return '<h3>Bench record</h3>'+note('observations','Observations')+'<ol>'+s.events.map((e,i)=>'<li><time>'+String(i+1).padStart(2,'0')+'</time>'+e.label+'</li>').join('')+'</ol>';
    if(leaf==='Results')return '<h3>Simulated readings</h3>'+access+
      (I.high(s)?spectrum():'<p>Scan the strongest standard to locate the peak.</p>')+
      (I.phase(s)==='peak'&&!review?'<b>Which wavelength gives the strongest signal?</b><div>'+[405,426,500].map(n=>controls(n+' nm',n)).join('')+'</div><p id="fe-hint" role="status"></p>':'')+
      record()+(report()?controls('Conclusion','Conclusion'):controls('Back to bench','close'));
    if(!report())return '<h3>Conclusion</h3><p>Finish the measurements and the sheet at the calculation desk first.</p>'+controls('Continue','close');
    const d=I.data(s);
    return '<h3>'+(s.complete?'Experiment filed':'Identify the counterion')+'</h3><p>Ferrioxalate '+d.complex.toFixed(2)+'% · water '+d.water.toFixed(2)+'% · counterions '+d.rest.toFixed(2)+'%.</p>'+
      '<p>Your estimate is <b>'+d.equivalent.toFixed(2)+' g per mole of charge</b>. Compare molar mass divided by charge among these candidates.</p>'+
      (s.complete?'<p><b>Best match · '+d.lead.label+'</b></p><p>Three K⁺ ions balance one [Fe(C₂O₄)₃]³⁻. This matches the simulated salt K₃[Fe(C₂O₄)₃]·3H₂O. The comparison alone cannot rule out every other salt.</p>':
      '<label>Closest mass per charge<select name="ion"><option value="">Choose an ion</option><option value="Na">Na⁺ · 22.99</option><option value="Ca">Ca²⁺ · 20.04</option><option value="K">K⁺ · 39.10</option></select></label>')+
      note('reason','What supports your choice?')+'<p id="fe-hint" role="status"></p>'+
      (s.complete?controls('Wall calendar','calendar')+controls('Repeat experiment','reset')+access:controls('Check & file','submit'));
  }
  function draw(){
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.textContent===leaf));
    by('vis-margin').innerHTML=I.high(s)?spectrum():'<p>01 &nbsp; Sample 01 and standards</p><p>02 &nbsp; Blank and scan</p><p>03 &nbsp; Dry a second portion</p><p>04 &nbsp; Balance mass and charge</p>';
    page.innerHTML=content()+(saved?'':'<p>Storage unavailable. This visit only.</p>');page.scrollTop=0;
    for(const el of page.querySelectorAll('[name]')){el.value=s.notes[el.name]||'';el.disabled=review;}
  }
  function action(id){
    if(['Plan','Log','Results','Conclusion'].includes(id)){if(leaf!==id)LabSound.turnPage();open(id);}
    else if(id==='close')close();
    else if(id==='calendar')window.labCourse.calendar();
    else if(id==='reset')restart();
    else if(id==='resume'||id==='review'){
      cancel();review=id==='review';s=review?filed:draft;index=checks().length-1;
      open(review?'Results':'Plan');refresh();
    }else if(id==='submit'&&!review){
      if(!I.submit(s,s.notes.ion)){by('fe-hint').textContent='Compare each value with your estimate. Which is nearest?';return;}
      save();filed=s;review=true;makeRail();index=checks().length-1;
      window.labCourse.finishIron();draw();refresh();
    }else if(!review&&I.phase(s)==='peak'){
      if(!I.act(s,id)){by('fe-hint').textContent='Read the wavelength at the top of the S5 band.';return;}
      save();leaf='Results';close();
    }
  }
  function input(el){if(!review&&el.name){s.notes[el.name]=el.value;save();}}
  function paper(){
    const n=I.lineIndex(s),lines=I.lines(s),done=n===lines.length;
    const [name,result,setup]=lines[done?n-1:n],points=n===0?I.data(s).points:[];
    sheet.innerHTML='<header class="desk-header"><div><p>M2LA / 02 &nbsp; · &nbsp; '+(done?'6 / 6 · COMPLETE':(n+1)+' / 6')+'</p><h2>'+name+'</h2></div></header>'+
      '<div class="desk-body"><p>'+setup+'</p>'+
      (n===0?'<table class="fe-cards"><thead><tr><th></th>'+points.map(p=>'<th scope="col">'+p.name+'</th>').join('')+'</tr></thead><tbody><tr><th>mM</th>'+points.map(p=>'<td>'+p.c.toFixed(2)+'</td>').join('')+'</tr><tr><th>AU</th>'+points.map(p=>'<td>'+p.a.toFixed(3)+'</td>').join('')+'</tr></tbody></table>':'')+
      (n&&!done?'<p class="fe-previous">'+lines[n-1][1]+'</p>':'')+
      '<div class="fe-work"><div class="ink-math"'+(done?'':' aria-hidden="true" style="clip-path:inset(0 100% 0 0)"')+'>'+result+'</div></div>'+
      '<button class="ink-button">'+(done?'Open conclusion':'Write '+(n+1)+' / 6')+'</button></div>';
    const b=sheet.querySelector('button');
    b.onclick=()=>{
      if(done)return open('Conclusion');
      if(b.disabled||writing||review||motion)return;
      b.disabled=true;
      const work=sheet.querySelector('.fe-work'),math=work.firstChild;
      math.removeAttribute('aria-hidden');
      InkMotion.write(work,math,()=>{
        if(!live||writing)return;
        I.act(s,'write');save();
        if(report()){refresh();return;}
        b.textContent='Next line';b.disabled=false;b.onclick=()=>{LabSound.turnPage();refresh();};
      });
    };
  }
  function hit(id){
    if(!live||writing||review||motion||s.complete)return;
    if(id==='results'){open('Results');return;}
    const phase=I.phase(s),trial=structuredClone(s);
    if(!I.act(trial,id)){
      if(phase==='blank')status.textContent='S5 contains salt. Choose the solvent without salt.';
      return;
    }
    const time=phase==='oven'||phase==='cool',scan=['zero','spectrum','scan'].includes(phase);
    const durations={prepare:1060,make:id==='std4'?2200:1770,mix:940,dilute:980,read:1960,high:1480,sample:1480,desk:0};
    const duration=reduced.matches?0:time?1900:scan?960:durations[phase]??650;
    const sound=scan?'probe-scan':{draw:'aspirate',redraw:'aspirate',deliver:'drop-in-glass',redeliver:'drop-in-glass',make:'aspirate',dilute:'pour',mix:'glass-rest',read:'probe-scan',tare:'tare',weigh:'grains',prepare:'pour',blank:'aspirate',loadBlank:'drop-in-glass',high:'drop-in-glass',sample:'drop-in-glass',loaded:'grains',empty:'glass-rest',final:'glass-rest'}[phase];
    if(sound)LabSound.play(sound);
    motion={phase,id,start:performance.now(),duration};
    const commit=()=>{
      trial.notes=s.notes;s=trial;motion=null;save();
      if(writing)draw();refresh();
    };
    if(!duration)return commit();
    GuidedPace.play(motion,commit);refresh();
  }
  function display(on,opened){
    if(!on){
      cancel();live=writing=false;chrome(false);
      zone.hidden=book.hidden=rail.hidden=true;by('viewport').classList.remove('vis-active');return;
    }
    by('viewport').classList.add('vis-active');
    book.hidden=false;zone.hidden=opened;by('vis-depth').hidden=true;
    rail.hidden=by('replay').hidden=!review;
    Array.from(rail.children).forEach((b,i)=>{
      b.dataset.reached=String(i<=index);
      if(i===index)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
    });
    by('notes-summary').textContent=s.complete?'Iron salt · Filed':'Iron salt · '+s.events.length+' entries';
    by('day-strip-title').textContent='M2LA 02 · '+I.title;
    if(opened&&!writing){
      if(review&&s!==filed){s=filed;index=checks().length-1;leaf='Results';}
      if(!review&&report())leaf='Conclusion';
      else if(!review&&I.high(s)&&(leaf==='Plan'||I.phase(s)==='peak'))leaf='Results';
      draw();
    }
    writing=opened;
    const [,,hint,...targets]=I.step(s),area=I.area(s);
    if(opened&&sheet.hasAttribute('data-inking'))InkMotion.stop();
    sheet.hidden=opened||area!==4;
    if(!sheet.hidden&&!sheet.hasAttribute('data-inking'))paper();
    markers.replaceChildren();
    by('vis-guide').hidden=area===4;
    const prefix={desk:I.mass(s.ironRun.weights.dry||0),prepare:I.mass(s.net||0),sample:'λ = '+s.nm+' nm',empty:s.ironRun.readings.length?'01 · '+I.latest(s).value.toFixed(3)+' AU':'',loaded:'Vial '+I.mass(s.ironRun.weights.empty||0)};
    status.textContent=review?'Review · '+s.events.at(-1).label:(prefix[I.phase(s)]?prefix[I.phase(s)]+' · ':'')+hint;
    if(review&&checks()[index][1]==='make')status.textContent='5/5 prepared · Each stock portion diluted to 10.00 mL and mixed.';
    if(review&&checks()[index][1]==='read')status.textContent='5/5 scanned at '+s.nm+' nm · '+I.data(s).points.map(p=>p.name+' '+p.a.toFixed(3)).join(' · ')+' AU';
    if(motion?.phase==='make'){
      const q=I.portions[motion.id];
      status.textContent=I.name(motion.id)+' · '+q+' µL stock'+(q>800?' (800 + '+(q-800)+')':'')+' · DI to 10.00 mL · Invert';
    }else if(motion?.phase==='read')status.textContent=I.name(motion.id)+' · Condition · Fill 700 µL · Read at '+s.nm+' nm';
    if(review||motion||opened||area===4)return;
    for(let i=0;i<targets.length;i+=2){
      const b=document.createElement('button');
      b.textContent=targets[i+1];b.dataset.target=targets[i];
      b.onclick=()=>{if(b.isConnected)hit(targets[i]);};
      if(['make','read'].includes(I.phase(s)))b.setAttribute('aria-label',I.phase(s)==='make'?
        'Prepare '+b.textContent+' with '+I.portions[targets[i]]+' µL stock':'Scan '+b.textContent+' at '+s.nm+' nm');
      markers.append(b);
    }
  }
  return {enter,display,restart,hit,action,input,get active(){return live;},get run(){return s;},get motion(){return motion;},completed:()=>!!filed?.complete};
})();
