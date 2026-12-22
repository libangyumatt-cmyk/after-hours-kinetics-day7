'use strict';
// Shared journal, transactional animation and replay rail for short M2LA lessons.
function seriesGuide(I,pigment=false){
  const by=id=>document.getElementById(id),key='after-hours/m2la/'+(pigment?'pigment':'clock')+'-guided/1';
  const book=by('vis-book'),page=by('vis-page'),tabs=by('vis-tabs'),rail=by('vis-rail');
  const zone=by('vis-zone'),status=by('vis-status'),markers=by('vis-markers');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const refresh=()=>window.afterHours.refreshCourse();
  const close=()=>window.afterHours.closeCourseBook();
  const read=k=>{try{return I.restore(localStorage.getItem(key+k));}catch{return null;}};
  let draft=read('/draft')||I.draft(),filed=read('/filed'),s,live=false,writing=false;
  let review=false,index,leaf,motion,oldRail,saved=true;
  function save(){
    if(review)return;
    draft=s;
    try{
      localStorage.setItem(key+'/draft',I.save(s));
      if(s.complete)localStorage.setItem(key+'/filed',I.save(s));
    }catch{saved=false;}
  }
  const cancel=()=>{GuidedPace.cancel(motion);motion=null;};
  const b=(text,id)=>'<button data-clock="'+id+'">'+text+'</button>';
  const note=(title,id)=>'<label>'+title+'<textarea maxlength="1000" name="'+id+'" rows="2"></textarea></label>';
  const start=()=>review?b('Review results','Results'):b(s.events.length?'Continue at bench':'Start experiment','close');
  const access=()=>review?(!draft.complete&&draft.events.length?b('Resume guided draft','resume'):''):filed?b('Review saved run','review'):'';
  const done=()=>I.step(s)[1]==='report';
  function pigmentContent(){
    if(leaf==='Plan')return '<h3>Spectroscopic Analysis of Chlorophyll</h3><p>Is a green leaf a single dye? Compare absorption, emission and the bands left on silica.</p>'+
      start()+access()+note('Prediction · What might the spectrum of a blue and yellow blend look like?','prediction')+
      '<p>Simulated · The first standard is yours to load and scan. Each subsequent cylinder starts its own accelerated 1:1 dilution and reading. '+(s.legacy?'This earlier record began extraction with spinach in the mortar.':'In Part C, collect bagged spinach at Sample Pickup. Weigh the leaves on tared paper, then transfer them to the mortar.')+'</p>';
    if(leaf==='Log')return '<h3>Bench record</h3><ol>'+s.events.map(e=>'<li>'+e.part+' · '+e.label+'</li>').join('')+'</ol>'+start();
    if(leaf==='Results')return (done()?b('Interpret results','Conclusion'):start())+access()+PigmentBook.readings(s.chlRun);
    if(!done())return '<h3>Conclusion</h3><p>Compare your spectra and plate after measuring the extract.</p>'+start();
    return '<h3>Light and leaf color</h3>'+
      (s.complete?'<p><strong>Filed · Chlorophyll</strong></p><p>405 nm light excites the standard. Its strongest simulated emission is at 676 nm. The silica plate resolves multiple pigments in the leaf extract. A chlorophyll a equivalent describes the response, not the purity of the extract.</p>':
        '<div class="vis-responses"><label>Standard emission maximum<select name="peak"><option value="">Choose</option><option>405</option><option>430</option><option>676</option></select> nm</label>'+
        '<label>The silica plate supports<select name="mixture"><option value="">Choose</option><option value="one">One pure dye</option><option value="several">Several pigments</option></select></label></div>')+
      note('Which observation best supports your interpretation?','reason')+
      '<p id="pigment-hint" role="status"></p>'+
      (s.complete?b('Wall calendar','calendar')+b('Repeat experiment','reset')+access():b('Check & file','submit')+b('Review data','Results'));
  }
  function content(){
    if(pigment)return pigmentContent();
    if(leaf==='Plan')return '<h3>Clock Reaction</h3><p>How can a reaction keep time? Follow the same chemical signal with starch, then a fluorescent brightener.</p>'+
      start()+access()+note('Prediction · Which vitamin C dose (1, 2 or 3 mL) will keep the glow on longest?','prediction')+
      '<p><b>Week 1</b> · Observe the oscillator, isolate the color change and compare three emission spectra.</p><p><b>Week 2</b> · Time three vitamin C trials and switch indicators.</p>'+
      '<p>Guided uses measured portions supplied at the bench. Repeated transfers and timing are accelerated. All values are illustrative.</p>'+
      '<details><summary>What is in each simulated mixture?</summary>'+
      '<p><b>A and D</b> · I contains 100 mg sodium iodate and 200 mg sulfamic acid in 10 mL water. II contains 200 mg malonic acid and 12 mg manganese sulfate in 10 mL of 3% peroxide. Each trial uses 250 µL of its indicator.</p>'+
      '<p><b>Ba and Bb</b> · Each starts with 30 mL of 3% peroxide, 15 mL white vinegar and 500 µL of starch solution or detergent. Each addition is 1.5 mL. The VIS uses 800 µL of conditioned sample per scan. The model neglects carryover here.</p>'+
      '<p><b>C</b> · The detergent trials use acetic acid solution in place of vinegar. Only the volume of vitamin C solution changes. Each milliliter contains about 33.3 mg ascorbic acid.</p></details>';
    if(leaf==='Log')return '<h3>Bench record</h3><p>Simulated observations in order.</p><ol>'+
      s.events.map(e=>'<li>'+e.part+' · '+e.label+'</li>').join('')+'</ol>'+start();
    if(leaf==='Results'){
      const scans=s.clockRun.spectra;
      return '<h3>Clock observations</h3><p>Simulated signals · Lab seconds</p>'+
        (s.A?'<p>A · Starch period '+s.A.toFixed(1)+' s</p>':'')+
        s.events.filter(e=>e.part==='Ba').map(e=>'<p>'+e.label+'</p>').join('')+
        (scans.length?'<h4>Bb · 405 nm excitation</h4>'+ClockBook.chart(scans)+
          '<table class="fe-table"><tr><th>Stage</th><th>Peak</th><th>Signal</th></tr>'+scans.map(e=>'<tr><td>'+e.label+'</td><td>452 nm</td><td>'+e.height+' a.u.</td></tr>').join('')+'</table>':'')+
        (Object.keys(s.times).length?'<h4>C · Glow duration</h4>'+Object.entries(s.times).map(([n,t])=>'<p>'+n+' mL vitamin C · '+t.toFixed(1)+' s</p>').join(''):'')+
        (s.D?'<p>D · UV brightness period '+s.D.toFixed(1)+' s</p>':'')+
        (done()?b('Interpret results','Conclusion'):start())+access();
    }
    if(!done())return '<h3>Conclusion</h3><p>Compare the signals after the last cycle.</p>'+start();
    return '<h3>What kept time?</h3>'+
      (s.complete?'<p><strong>Filed · Clock Reaction</strong></p><p>In this simulation the 3 mL trial stayed bright longest. Vitamin C reduces iodine species, postponing their return. When these species return, they quench the brightener. With detergent instead of starch, brightness cycles under UV.</p>':
        '<div class="vis-responses"><label>Longest glow in C<select name="trial"><option value="">Dose</option><option value="1">1 mL</option><option value="2">2 mL</option><option value="3">3 mL</option></select></label>'+
        '<label>Cycling signal in D<select name="signal"><option value="">Choose</option><option value="blue">Starch color</option><option value="light">UV glow</option></select></label></div>')+
      note('Which observation supports your interpretation?','reason')+
      '<p id="clock-hint" role="status"></p>'+
      (s.complete?b('Wall calendar','calendar')+b('Repeat experiment','reset')+access():b('Check & file','submit')+b('Review data','Results'));
  }
  function draw(){
    by('vis-margin').innerHTML=pigment?'<p>A · Absorption</p><p>B · Serial dilution</p><p>C · Extraction</p><p>D · Chromatography</p><p>E–F · Leaf spectra</p>':'<p>A · Visible cycles</p><p>Ba · Iodine and vitamin C</p><p>Bb · Brightener spectrum</p><p>C · Timing</p><p>D · UV cycles</p>';
    for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.textContent===leaf));
    page.innerHTML=content()+(saved?'':'<p>Storage unavailable. This visit only.</p>');page.scrollTop=0;
    for(const el of page.querySelectorAll('[name]')){el.value=s.notes[el.name]||'';el.disabled=review;}
  }
  function open(name){leaf=name;if(writing)draw();else window.afterHours.courseBook('intro');}
  const checkpoints=()=>pigment?I.checkpoints(filed):I.checks;
  function browse(i){
    if(!review)return;
    cancel();index=i;
    const phase=checkpoints()[i][1];
    if(phase==='report'){s=filed;open('Conclusion');refresh();return;}
    // Extract is one review stop covering the recorded filter, separation
    // and collection, in order. Reduced motion can show the end directly.
    const start=pigment&&phase==='layer'&&!reduced.matches?'filter':phase;
    const count=filed.events.findLastIndex(e=>e.p===start);
    s=I.restore(I.save(filed),count);
    if(writing)close();
    play(filed.events[count].id,true);
  }
  function enter(){
    if(!live){
      book.querySelector('.book-subtitle').textContent=pigment?'Chlorophyll Spectroscopy':'Clock Reaction';
      book.querySelector('.book-edge').firstChild.nodeValue=pigment?'M2LA / 04':'M2LA / 03';
      oldRail=Array.from(rail.children);
      makeRail();
    }
    live=true;writing=false;review=!!filed?.complete;s=review?filed:draft;
    leaf=review?'Results':done()?'Conclusion':'Plan';index=checkpoints().length-1;
  }
  function makeRail(){
      rail.replaceChildren(...checkpoints().map(([title],i)=>{
        const el=document.createElement('button');el.textContent=title;el.onclick=()=>browse(i);return el;
      }));
  }
  function restart(){
    if(!review&&s.events.length&&!confirm('Restart this guided draft?'))return;
    cancel();s=I.draft();review=false;save();open('Plan');refresh();
  }
  function action(id){
    if(['Plan','Log','Results','Conclusion'].includes(id)){if(leaf!==id)LabSound.turnPage();open(id);}
    if(id==='close')close();
    if(id==='calendar')window.labCourse.calendar();
    if(id==='reset')restart();
    if(id==='review'||id==='resume'){
      cancel();review=id==='review';s=review?filed:draft;index=checkpoints().length-1;
      open(review?'Results':'Plan');refresh();
    }
    if(id==='submit'&&!review){
      if(!I.submit(s)){
        if(pigment){by('pigment-hint').textContent='Compare the emission maximum with the LED setting and count the separated bands.';return;}
        by('clock-hint').textContent='Compare the three times in Results and check which indicator you used in D.';return;}
      save();filed=s;review=true;makeRail();index=checkpoints().length-1;
      if(pigment)window.labCourse.finishPigment();else window.labCourse.finishClock();draw();refresh();
    }
  }
  function input(el){if(!review&&el.name){s.notes[el.name]=el.value;save();}}
  function play(id,replaying){
    const [part,phase,,ms]=I.step(s),trial=structuredClone(s);
    if(!I.act(trial,id)){
      if(pigment){status.textContent=phase==='led'?'Compare A405 and A500 in Results. Use the larger absorption.':'Look for the green layer containing the leaf pigments.';return;}
      status.textContent=phase==='choose'?'Starch shows visible color. Which mixture glowed in Bb?':'Use 405 nm so all three spectra share one excitation.';
      return;
    }
    const duration=reduced.matches?0:ms;
    const cue={visible:'pour',cycle:'pour',stir:'glass-rest',zero:'probe-scan',scan:'probe-scan',light:'tare',excite:'tare'};
    if(pigment){
      Object.assign(cue,{collect:'paper-rest',paper:'paper-rest',tare:'tare',weigh:'paper-rest',tipLeaves:'paper-rest',abs:'probe-scan',emit:'probe-scan',extract:'probe-scan',compare:'probe-scan',water:'probe-scan',filter:'pour',layer:'pour',led:'tare',mark:'paper-rest',grind:'glass-rest',run:'glass-rest'});
      if(phase.startsWith('serial'))cue[phase]='probe-scan';
    }
    LabSound.play(cue[phase]||'drop-in-glass');
    motion={part,phase,id,start:performance.now(),duration,trial};
    const commit=()=>{
      trial.notes=s.notes;s=trial;motion=null;
      if(!replaying)save();
      else if(pigment&&!reduced.matches){
        const stop=checkpoints()[index][1];
        if((stop==='collect'&&phase!=='grind')||(stop==='layer'&&phase!=='layer')){
          return play(filed.events[s.events.length].id,true);
        }
      }
      if(writing)draw();refresh();
    };
    if(!duration)return commit();
    GuidedPace.play(motion,commit);refresh();
  }
  function hit(id){
    if(!live||review||writing||motion||s.complete)return;
    if(done()){open('Results');return;}
    play(id,false);
  }
  function display(on,opened){
    if(!on){
      cancel();live=writing=false;rail.replaceChildren(...oldRail);
      book.querySelector('.book-subtitle').textContent='Intro to VIS Spectroscopy';
      book.querySelector('.book-edge').firstChild.nodeValue='M2LA / 01';
      zone.hidden=book.hidden=rail.hidden=true;by('viewport').classList.remove('vis-active');return;
    }
    by('viewport').classList.add('vis-active');
    book.hidden=false;zone.hidden=opened;by('vis-depth').hidden=true;by('vis-guide').hidden=false;
    if(opened&&!writing){
      if(review&&s!==filed){cancel();s=filed;index=checkpoints().length-1;leaf='Results';}
      if(!review&&done())leaf='Results';
      draw();
    }
    writing=opened;
    rail.hidden=by('replay').hidden=!review;
    Array.from(rail.children).forEach((el,i)=>{
      el.dataset.reached=String(i<=index);
      if(i===index)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
    });
    by('notes-summary').textContent=pigment?'Chlorophyll · '+(s.complete?'Filed':s.events.length+' entries'):s.complete?'Clock · Filed':'Clock · '+s.events.length+' entries';
    by('day-strip-title').textContent=pigment?'M2LA 04 · Chlorophyll':'M2LA 03 · Clock Reaction';
    const [part,phase,hint,,...targets]=I.step(s);
    markers.replaceChildren();
    const prev=s.events.at(-1);
    const prefix=pigment?(prev&&['abs','emit','compare','extract','weigh'].includes(prev.p)?prev.label+' ':''):prev&&['time','scan','quench','restore','clear','visible','cycle'].includes(prev.p)?prev.label+' ':'';
    const playing={visible:'Starch · accelerated cycles',cycle:'Detergent · accelerated UV cycles',time:'Timing the glow · accelerated',scan:'Condition · Fill · Scan',quench:'Iodine · Refill · Scan',restore:'Vitamin C · Refill · Scan'};
    if(pigment&&phase.startsWith('serial'))playing[phase]='Assisted · Dilute, condition and scan';
    status.textContent=motion?playing[motion.phase]||hint:review?'Review · '+prev?.label:prefix+part+' · '+hint;
    if(review||motion||opened)return;
    for(let i=0;i<targets.length;i+=2){
      const el=document.createElement('button');
      el.textContent=targets[i+1];el.dataset.target=targets[i];
      el.onclick=()=>{if(el.isConnected)hit(targets[i]);};markers.append(el);
    }
  }
  return {enter,display,restart,action,input,hit,get review(){return review;},get active(){return live;},get run(){return s;},get motion(){return motion;},completed:()=>!!filed?.complete};
}
const ClockGuideUI=seriesGuide(ClockGuide),PigmentGuideUI=seriesGuide(PigmentGuide,true);
