'use strict';
const VisLab=(()=>{
  const V=VisCore,by=id=>document.getElementById(id),zone=by('vis-zone'),book=by('vis-book');
  const page=by('vis-page'),tabs=by('vis-tabs'),amount=by('vis-amount');
  const key='after-hours/m2la/vis/1',reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const read=k=>{try{return V.restore(localStorage.getItem(key+k));}catch{return null;}};
  const last=read('/last');
  let filed=last?.complete?last:null,s=read('/run')||filed||V.create(),active=false,opened=false;
  let leaf='Plan',motion=null,timer,caution='',saved=true;
  const visibleLED=n=>s.emissions.includes(n);
  const hasAbs=()=>['excite','emit','compare'].includes(s.phase);
  function save(){
    try{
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
    if(leaf==='Plan')return '<p class="eyebrow">FALL 2026 / CHEM M2LA · 01</p><h3>Intro to VIS Spectroscopy</h3>'+
      '<p>Which LED will produce stronger fluorescence from curcumin? Use the absorption spectrum to decide, then test your prediction.</p>'+
      (s.complete?button('Review results','Results'):button(s.events.length?'Continue at bench':'Start experiment','close'))+
      note('prediction','Prediction · 405 or 500 nm, and why?')+
      '<p>Weigh about 5 mg. Prepare 100 mL in 50% ethanol. Use the same solvent as the blank and keep the marked face of the cell toward the detector.</p>'+
      '<p>Follow the highlighted objects. Open Results to inspect a spectrum after each scan.</p>'+
      '<p>Simulated spectra · simplified linear response at fixed path length and equal LED output. No quenching, saturation or scattering.</p>'+
      (filed&&!s.complete?button('Review saved run','review'):'');
    if(leaf==='Log')return '<h3>Bench record</h3><p>Balance B03 · Spectrometer VIS 03</p>'+
      note('observations','Observations · color, clarity and handling')+
      '<ol>'+s.events.map((e,i)=>'<li><time>'+String(i+1).padStart(2,'0')+'</time>'+e.label+'</li>').join('')+'</ol>';
    if(leaf==='Results'){
      const mass=s.transfer?V.mg(s.transfer):'Awaiting transfer';
      return '<h3>Simulated spectra</h3><p>'+(V.stage(s)===2?mass+' ÷ 0.1000 L = '+V.concentration(s).toFixed(1)+' mg/L':mass)+'</p>'+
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
      (s.complete?button('Wall calendar','calendar')+button('Repeat experiment','reset'):button('Check & file','submit'));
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
  function restart(){
    if((s.events.length||Object.keys(s.notes).length)&&!s.complete&&!confirm('Start a new VIS run and clear this draft?'))return;
    s=V.create();amount.value=48;leaf='Plan';caution='';cancel();save();
    if(opened)drawPage();else window.afterHours.courseBook('intro');
    refresh();
  }
  by('vis-close').onclick=()=>window.afterHours.closeCourseBook();
  tabs.innerHTML=['Plan','Log','Results','Conclusion'].map(t=>button(t,t)).join('');
  page.oninput=e=>{if(!s.complete&&e.target.name){s.notes[e.target.name]=e.target.value;save();}};
  book.addEventListener('click',e=>{
    const action=e.target.closest('[data-vis]')?.dataset.vis;
    if(!action)return;
    if(action==='close')by('vis-close').click();
    else if(action==='reset')restart();
    else if(action==='calendar')window.labCourse.calendar();
    else if(action==='review'){
      if((s.events.length||Object.keys(s.notes).length)&&!confirm('Discard this draft and return to the filed experiment?'))return;
      s=filed;save();turn('Results');refresh();
    }
    else if(action==='submit'){
      if(!V.submit(s,s.notes)){
        const feedback=by('vis-verdict');
        feedback.textContent='Check both peak wavelengths in Results. Compare the absorbance at the two LEDs.';
        feedback.scrollIntoView({block:'nearest'});return;
      }
      filed=s;save();window.labCourse.finishVis();drawPage();refresh();
    }else turn(action);
  });
  const sounds={paper:'paper-rest',tare:'tare',powder:'scoop',dose:'grains',tip:'grains',solvent:'pour',choose:'pour',fill:'pour',
    pipette:'pipette-lift',blank:'aspirate',draw:'aspirate',dispense:'drop-in-glass',insert:'glass-rest',zero:'probe-scan',absorb:'probe-scan',emit:'probe-scan'};
  const cancel=()=>{clearTimeout(timer);motion=null;};
  function hit(id){
    if(!active||opened||motion||s.complete)return;
    const ticks=+amount.value;
    // Preview with the same validated transition; commit only at contact.
    const trial=structuredClone(s),ok=V.act(trial,id,ticks);
    if(ok!==true){caution=ok?.message||'';refresh();return;}
    const phase=s.phase;
    const duration=reduced.matches?0:({zero:790,absorb:1050,emit:1050,rinse:1080,stir:970,invert:940,tip:770,fill:840,choose:850,solvent:850,excite:160,compare:160}[phase]||510);
    motion={phase,id,start:performance.now(),duration};caution='';
    if(sounds[phase])LabSound.play(sounds[phase]);
    refresh();
    timer=setTimeout(()=>{
      if(!motion)return;
      trial.notes=s.notes;s=trial;motion=null;save();
      if(opened)drawPage();refresh();
    },duration);
  }
  function drawGuide(){
    const [,hint,...targets]=V.actions[s.phase];
    let status=hint;
    if(s.phase==='lift')status=Glassware.displayMass(Glassware.reading(s.glass))+' · '+hint;
    if(s.phase==='solvent')status=V.mg(s.transfer)+' transferred. '+hint;
    if(s.phase==='excite')status=compare()+' · Choose an LED.';
    if(s.phase==='emit')status=s.led+' nm excitation · '+hint;
    if(s.phase==='compare')status='Emission peak '+V.spectrum(s,s.led).peak.nm+' nm · '+(s.emissions.length===2?'Open Results in the notebook.':hint);
    by('vis-status').textContent=s.complete?'Filed · Open notebook to review.':caution||status;
    by('vis-depth').hidden=s.phase!=='dose'||!!motion;
    by('vis-markers').replaceChildren();
    if(motion||s.complete||opened)return;
    for(const [id,label] of targets){
      if(visibleLED(+id))continue;
      const b=document.createElement('button');
      b.textContent=label;b.dataset.target=id;b.onclick=()=>hit(id);
      by('vis-markers').append(b);
    }
  }
  amount.oninput=()=>{amount.setAttribute('aria-valuetext','About '+Math.round(+amount.value/10)+' mg');refresh();};
  function display(on,writing){
    if(!active&&!on)return;
    if(!on)cancel();
    active=on;zone.hidden=!on||writing;book.hidden=!on;
    by('viewport').classList.toggle('vis-active',on);
    if(on){
      by('notes-summary').textContent=s.complete?'VIS · Filed':'VIS · '+s.events.length+' entries';
      by('day-strip-title').textContent='M2LA 01 · Intro to VIS Spectroscopy';
      if(writing&&!opened){if(hasAbs()&&leaf==='Plan')leaf='Results';drawPage();}
      if(!writing&&opened&&hasAbs())leaf='Results';
      opened=writing;
      drawGuide();
    }else opened=false;
  }
  return {display,restart,hit,enter(){leaf=s.complete?'Results':'Plan';caution='';},
    completed:()=>!!filed,get run(){return s;},get motion(){return motion;},get depth(){return +amount.value;}};
})();
