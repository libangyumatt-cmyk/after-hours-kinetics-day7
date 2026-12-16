'use strict';
const LessonBench=(()=>{
  const by=id=>document.getElementById(id);
  const names={rack:'Tube rack',timer:'Timer',probe:'Concentration probe'};
  const factories={2:createPredictionBench,3:()=>createDesignBench(),4:()=>createPipetteSequence(),5:createSequenceBench,6:()=>createBranchBench(),
    8:()=>BonusBench.stress(StressLab),9:()=>BonusBench.archive(SnarPilotData)};
  let day,lesson,message='',submitted=false,history=[],result=[],showSavedMeasurements=false;
  let deskDraft={},folioIndex=0,folioBack=false,inkLedger=new Set(),lastPaper='',folioToken=0,folioMoving=false;
  let sheetStarts=[null],savedSheets=[],layout=null,parked=null,leafFlight=null,ticketFlip=null;
  const onDesk=()=>DeskSheets.supports(day);
  let frame=null,elapsed=0,lastTick=null;
  function reset(id){
    if(frame!==null)cancelAnimationFrame(frame);
    frame=lastTick=null;elapsed=0;
    if(ticketFlip){ticketFlip.onfinish=null;ticketFlip.cancel();ticketFlip=null;}
    day=Number(id);
    lesson=factories[day]?.(day);
    message='';
    submitted=false;
    history=[];
    result=[];
    showSavedMeasurements=false;
    deskDraft={};folioIndex=0;folioBack=false;inkLedger=new Set();sheetStarts=[null];savedSheets=[];layout=null;parked=null;lastPaper='';folioToken++;folioMoving=false;clearSlide();
    by('bench-conclusion').replaceChildren();
  }
  const display=()=>lesson?.display()??null;
  const pipetteDay=()=>day===4;
  const designDay=()=>day===3;
  const branchDay=()=>day===6;
  const plannedDay=()=>branchDay()||designDay();
  const bonusDay=()=>day===8||day===9;
  const pipetteInfo=()=>lesson&&(pipetteDay()||plannedDay()||bonusDay())?{...lesson.info(),submitted}:null;
  const fluidParts=['pipette','stock:A','stock:B','stock:solvent','stock:ref','rack:control','vials:control','rack:spike','vials:spike','waste'];
  function designHit(part){
    const p=lesson.info();
    const api=window.afterHours;
    if(part==='plan'){api.courseBook('plan');return true;}
    if(submitted){if(part==='probe')api.courseBook(branchDay()?'results':'conclusion');return true;}
    if(fluidParts.includes(part)){api.lessonTool(part);return true;}
    if(p.stage==='plan'){api.courseBook('plan');return true;}
    if(part==='rack'||part==='rack:mix'){
      if(p.stage==='mix')api.designInstrument('rack',()=>act('mix-tube'));
      else api.designStatus(p.stage==='prep'?'Finish preparing every tube before mixing.':'The tube has already been mixed.');
    }else if(part==='timer'){
      if(p.stage==='wait-dose'||p.stage==='wait-sample')api.designInstrument('rack',()=>act('advance-clock'));
      else api.designStatus(p.stage==='prep'?'Prepare and mix the solution to start the timer.':p.stage==='mix'?'Mix the prepared solution to start the timer.':p.stage==='complete'?'Sampling plan complete.':'Timer paused at the current reaction age.');
    }else if(part==='probe'){
      if(p.stage==='read')api.lessonScan(()=>act('read-vial'));
      else if(p.stage==='complete')api.courseBook(branchDay()?'results':'conclusion');
      else api.designStatus(branchDay()?'Fill the vial'+(p.paired?'s':'')+' in your plan first.':'The probe vial is empty.');
    }
    return true;
  }
  function bonusHit(part){
    const api=window.afterHours,p=lesson.info();
    if(submitted){api.courseBook('results');return true;}
    if(part==='dial:increment')return false;
    window.labCourse.startBonus();
    if(p.volume&&fluidParts.includes(part))api.lessonTool(part);
    else if(day===8){
      if(p.stage==='mix'&&part==='rack:mix')api.designInstrument('rack',()=>act('mix'));
      else if(p.stage==='time'&&part==='timer')api.lessonStation('timer');
      else if(p.stage==='read'&&part==='probe')api.lessonScan(()=>{act('read');api.courseBook('results');});
      else if(p.stage==='review'||p.stage==='complete')api.courseBook('results');
    }else if(p.stage==='seek'&&(part==='timer'||part==='feed:'+(p.index+1)))api.lessonStation('timer');
    else if(part==='probe'&&p.stage==='read'){
      api.lessonScan(()=>{
        if(!act('read'))return;
        api.courseBook('results');
      });
    }
    return true;
  }
  function hit(part){
    if(bonusDay())return bonusHit(part);
    if(plannedDay())return designHit(part);
    if(pipetteDay()&&fluidParts.includes(part)&&!part.endsWith(':spike')){
      if(!submitted||part==='waste')window.afterHours.lessonTool(part);
      return true;
    }
    const target=part.startsWith('rack:')?'rack':part;
    if(onDesk()&&Object.hasOwn(names,target)){window.afterHours.openDesk();return true;}
    if(Object.hasOwn(names,target))window.afterHours.lessonStation(target);
    return true;
  }
  const go=(key,label=names[key])=>'<button type="button" data-bench-go="'+key+'">'+label+'</button>';
  function station(part){
    if(bonusDay())return day===8?BonusUI.timePanel(lesson):BonusUI.archivePanel(lesson);
    const measurements=part==='probe'&&pipetteDay()&&lesson.measurements().length;
    return '<div class="station-head"><h2>'+names[part]+'</h2><button data-op="dismiss">Close</button></div>'+
      (submitted?'Run complete. Review the conclusion in your notebook.':lesson.panel(part))+
      '<p role="status" class="bench-status"></p>'+
      (measurements?'<button data-bench-book="measurements">Open measurements</button>':'<button data-bench-book>Open notebook</button>');
  }
  function guided(){
    by('phase-title').textContent=LabCourseCore.get(day).short;
    by('phase-copy').textContent=LabCourseCore.get(day).goal;
    const p=pipetteInfo();
    if(bonusDay()){
      by('phase-copy').textContent=submitted?'Filed. Review the results in your notebook.':BonusUI.instruction(day,lesson);
      by('shortcuts').innerHTML=(lesson.targets({}).includes('timer')?go('timer',day===9?'Feed timer':'Timer'):'')+
        '<button data-bench-book="results">Results</button>';
      return;
    }
    let rig='';
    if(p&&pipetteDay()&&!p.submitted){
      if(!p.started&&p.prepMissing.length)rig=go('pipette','Pick up pipette')+p.prepMissing.map(key=>go('stock:'+key,key==='A'?'A stock':'Solvent')).join('')+go('rack:control','Reaction tube');
      if(p.atDose&&!p.dosed)rig=go('pipette','Pick up pipette')+go('stock:B','B stock')+go('rack:control','Reaction tube');
      if(p.selected!==null&&!p.inVial)rig=go('pipette','Pick up pipette')+go(p.reference?'stock:ref':'rack:control',p.reference?'A reference':'Reaction tube')+go('vials:control','Probe vial');
    }
    if(branchDay()){
      const tube=p.key==='spike'?'B+':p.paired?'Control':'Untreated', reagent=p.reagent==='B'?'B stock':'solvent';
      const stockLabels={A:'A stock',solvent:'Solvent'};
      const missing=[...new Set(p.prepMissing.map(x=>x.reagent))];
      const unfilled=[...new Set(p.prepMissing.map(x=>x.key))];
      const status={plan:'Choose a single untreated tube or a matched pair, then set the time and probe channel on paper.',
        prep:'Prepare '+(p.paired?'each tube':'the tube')+' with 500 μL of A stock and 500 μL of solvent. '+p.prepMissing.length+' transfer'+(p.prepMissing.length===1?'':'s')+' remaining.',
        mix:p.paired?'Mix the two matched tubes together to start the timer.':'Mix the untreated tube to start the timer.',
        'wait-dose':'Advance to t = 2.00 for the matched additions.',
        dose:'Transfer 300 μL of '+reagent+' into '+tube+'. The timer is paused at t = 2.00.',
        'wait-sample':'Advance to the scheduled reaction age t = '+(p.nextAge?.toFixed(2)??'')+'.',
        sample:'Draw 50 μL from '+tube+' and place it in the matching vial.',
        read:p.paired?'Scan both vials on the planned probe channel.':'Scan the vial on the planned probe channel.',
        complete:'Review the readings and file your conclusion.'};
      const pick=go('pipette','Pick up pipette');
      const extra='<button data-bench-book="results">View results</button> <button data-bench-book="conclusion">Open conclusion</button>';
      const shortcuts={plan:go('plan','Open experiment plan'),
        prep:pick+missing.map(r=>go('stock:'+r,stockLabels[r])).join('')+unfilled.map(k=>go('rack:'+k,(k==='spike'?'B+':p.paired?'Control':'Untreated')+' tube')).join(''),
        mix:go('rack:mix','Mix'), 'wait-dose':go('timer','Timer'),
        dose:pick+go('stock:'+p.reagent,reagent)+go('rack:'+p.key,tube+' tube'),
        'wait-sample':go('timer','Timer'),sample:pick+go('rack:'+p.key,tube+' tube')+go('vials:'+p.key,tube+' vial'),
        read:go('probe','Read the probe'),complete:extra};
      by('phase-copy').textContent=p.submitted?'Review your result in the notebook.':status[p.stage];
      by('shortcuts').innerHTML=p.submitted?extra:shortcuts[p.stage]+(p.stage==='plan'||p.stage==='complete'?'':go('plan','View experiment plan'));
      return;
    }
    if(designDay()){
      const status={
        plan:'Set your six-point budget in the notebook.',
        prep:'Prepare the reaction tube with 500 μL of A stock and 500 μL of solvent. Preparation costs no points.',
        mix:'Mix the prepared A solution to start the timer.',
        'wait-dose':'Advance the timer to the planned B spike at t = 5.',
        dose:'Dial '+p.volume+' μL. Draw B stock and dispense it into the reaction tube.',
        'wait-sample':'Advance the timer to the next planned age, t = '+p.nextAge+'.',
        sample:'Draw a 50 μL aliquot from '+(p.reference?'the A reference bottle':'the reaction tube')+' and fill the probe vial.',
        read:'Read the prepared vial on the A probe.',
        complete:'All planned readings are recorded. Review them and file a conclusion.'
      };
      const fluid=(source,dest,label)=>go('pipette','Pick up pipette')+go(source,label)+go(dest,dest==='rack:control'?'Reaction tube':'Probe vial');
      const shortcuts={
        plan:go('plan','Open sampling plan'),
        prep:go('pipette','Pick up pipette')+p.prepMissing.map(r=>go('stock:'+r,r==='A'?'A stock':'Solvent')).join('')+go('rack:control','Reaction tube'),
        mix:go('rack:mix','Mix reaction tube'),
        'wait-dose':go('timer','Timer'),dose:fluid('stock:B','rack:control','B stock'),
        'wait-sample':go('timer','Timer'),sample:fluid(p.reference?'stock:ref':'rack:control','vials:control',p.reference?'A reference':'Reaction tube'),
        read:go('probe','Read A probe'),complete:'<button data-bench-book="conclusion">Open conclusion</button>'
      };
      by('phase-copy').textContent=p.submitted?'Review your result in the notebook.':status[p.stage];
      const resultsButton=p.count?'<button data-bench-book="results">View results</button>':'';
      by('shortcuts').innerHTML=(p.submitted?shortcuts.complete:(shortcuts[p.stage]+(p.stage==='plan'?'':go('plan','View sampling plan'))))+resultsButton;
      return;
    }
    if(onDesk()){
      by('phase-copy').textContent=day===2?'Choose the conditions. Swipe each ruled line to write. You can slide the sheet aside by its edge.':'Open one run’s evidence slips and work out how each changes the odds.';
      by('shortcuts').innerHTML=go('desk','Go to calculation desk')+'<button data-bench-book>Notebook</button>';
      return;
    }
    by('shortcuts').innerHTML=Object.keys(names).map(key=>go(key)).join('')+rig+'<button data-bench-book>Notebook</button>';
  }
  function transfer(part,tool){
    if(!pipetteInfo()||submitted)return null;
    const change=lesson.transfer(part,tool);
    if(change?.note&&change.job)history.push(change.note);
    return change;
  }
  const recordWaste=text=>{if(pipetteInfo())history.push(text);};
  function act(action,values){
    const before=display()?.age??0, beforeStart=pipetteInfo()?.started;
    const countBefore=pipetteDay()?lesson.measurements().length:0;
    if(day===2&&action==='work'){
      const before=lesson.desk();
      values={half:deskDraft.half??before.half,age:deskDraft.age??before.age,...values};
      if(Number(values.half)!==before.half||Number(values.age)!==before.age){
        for(const key of inkLedger)if(key.startsWith('rate-line-'))inkLedger.delete(key);
        if(before.calculated){sheetStarts=[null];savedSheets=[];folioIndex=0;folioBack=false;}
      }
    }
    message=lesson.act(action,values)||'';
    if(day===5&&action==='read')message='Unsealed evidence slip '+lesson.desk().readings.length+'.';
    if(message){
      if(plannedDay())history.push(designDay()&&action==='read-vial'?'Read the probe vial. Reading filed in Results.':message);
      else if(pipetteDay()&&action==='read-vial'){
        if(lesson.measurements().length>countBefore){
          history.push('Read the probe vial. Result filed in Measurements.');
          showSavedMeasurements=false;
        }
      }else history.push(message);
    }
    window.afterHours.lessonRefresh(before,display()?.age??0,day!==9&&beforeStart===false&&pipetteInfo()?.started,plannedDay()||bonusDay()?message:'');
    return message;
  }
  function drawMeasurements(){
    if(!pipetteDay())return;
    const current=lesson.measurements(), saved=window.labCourse?.savedMeasurements()??[];
    const previous=showSavedMeasurements&&saved.length>0&&!submitted;
    const rows=previous?saved:current;
    const toggle=by('bench-measurements-toggle');
    toggle.hidden=!saved.length||submitted;
    toggle.textContent=previous?'Show current run':'Review last completed run';
    by('bench-measurements-caption').textContent=previous?'Last completed run':'Current run';
    by('bench-measurements-empty').hidden=!!rows.length;
    by('bench-measurements-table').hidden=!rows.length;
    const fragment=document.createDocumentFragment();
    for(const [i,reading] of rows.entries()){
      const tr=document.createElement('tr'), label=document.createElement('th'), detail=document.createElement('small');
      label.scope='row';label.textContent=reading.age===null?'A reference':'A at t = '+reading.age;
      detail.textContent=reading.age===null?'Known: 0.400 a.u.':'Reading '+(i+1);
      label.append(detail);tr.append(label);
      const tenths=Math.round(reading.pI*1000);
      for(const value of [reading.value.toFixed(3),(tenths/10).toFixed(1)+'%',((1000-tenths)/10).toFixed(1)+'%']){
        const td=document.createElement('td');td.textContent=value;tr.append(td);
      }
      fragment.append(tr);
    }
    by('bench-measurements-body').replaceChildren(fragment);
  }
  // Keep one playback clock per run. Closing the book or changing leaf
  // pauses it. A redraw may replace the SVG but never restarts the clock.
  function resumeArchive(){
    if(day!==9||lesson.info().stage!=='revealing'||frame!==null)return;
    const run=lesson;
    function tick(now){
      frame=null;
      if(run!==lesson||run.ready())return;
      const page=by('page-results'),dots=page.querySelector('[data-archive-dots]');
      if(!dots||!page.getClientRects().length||by('held-book').classList.contains('is-lowering')){
        lastTick=null;
        return;
      }
      if(lastTick!==null)elapsed+=now-lastTick;
      lastTick=now;
      run.advance(reducedMotion.matches?1:elapsed/1950);
      if(!run.ready()){
        dots.innerHTML=BonusUI.archiveDots(run);
        frame=requestAnimationFrame(tick);
        return;
      }
      submitted=true;result=run.summary();
      window.labCourse.finish(day,result,run.figures());
      if(document.activeElement===document.body)page.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    }
    if(reducedMotion.matches)tick(performance.now());
    else frame=requestAnimationFrame(tick);
  }
  function notebook(){
    for(const name of ['plan','results'])document.querySelector('[data-tab="'+name+'"]').hidden=!plannedDay();
    if(bonusDay()){
      document.querySelector('[data-tab="results"]').hidden=false;
      const page=by('page-results'),html=day===8?BonusUI.checkReport(lesson):BonusUI.archiveReport(lesson);
      if(page._content!==html){page._content=html;page.innerHTML=html;}
      resumeArchive();
    }else if(plannedDay()){
      const plan=by('page-plan'), html=lesson.planPage();
      if(plan._content!==html){plan._content=html;plan.innerHTML=html;}
      const results=by('page-results'), readings=lesson.resultsPage(window.labCourse?.savedReview()[0],window.labCourse?.savedMeasurements());
      if(results._content!==readings){results._content=readings;results.innerHTML=readings;}
    }else{
      for(const name of ['plan','results']){const page=by('page-'+name);if(page._content){page.replaceChildren();page._content='';}}
    }
    for(const key of ['intro','log','conclusion'])by('bench-'+key).hidden=!lesson;
    if(!lesson)return;
    by('physical-log').hidden=true;
    const log=by('bench-log');
    if(bonusDay())by('bench-intro').hidden=true;
    const intro=by('bench-intro-link');
    intro.textContent=plannedDay()?(branchDay()?'Open experiment plan':'Open sampling plan'):onDesk()?'Go to the calculation desk':'Go to the rack';
    intro.dataset.benchGo=plannedDay()?'plan':onDesk()?'desk':'rack';
    log.innerHTML=bonusDay()?'<h3>Operations log</h3><button data-bench-book="results">Results</button>':(plannedDay()?'<h3>Operations log</h3>':'<h3>Experiment record</h3>')+(onDesk()?'<p>The worksheet lives on the west-wall desk. These are the entries filed from this session.</p>'+go('desk','Go to calculation desk'):lesson.panel('book'));
    const list=document.createElement('ol');
    for(const entry of history){const li=document.createElement('li');li.textContent=entry;list.append(li);}
    log.append(list);
    drawMeasurements();
    by('notes-summary').textContent=history.length+' entries';
    const form=by('bench-conclusion');
    const previous=form.querySelector('select')?.value;
    form.innerHTML=submitted?'<p>Conclusion recorded.</p><button data-bench-retry>Start a fresh run</button>':
      day===9?'<p>Review all four recorded intervals first.</p>':
      day===8&&!lesson.ready()?'<p>Test the locked predictions with the A pair first.</p>':
      onDesk()?'<p>Complete the sheet and file your conclusion at the calculation desk.</p>'+go('desk','Go to calculation desk'):
      '<h3>What do your readings support?</h3><label>Conclusion <select name="verdict"><option value="">Choose a conclusion</option>'+
      lesson.choices.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select></label><button data-bench-submit '+(lesson.ready()?'':'disabled')+'>Submit conclusion</button>';
    if(previous&&form.querySelector('select'))form.querySelector('select').value=previous;
    if(submitted)for(const text of result){
      const line=document.createElement('p');line.textContent=text;form.append(line);
    }
    for(const el of document.querySelectorAll('.bench-status'))el.textContent=message;
  }
  function submit(value){
    if(submitted||!lesson.ready()||!/^\d$/.test(String(value??''))||!lesson.choices[Number(value)])return false;
    result=lesson.summary(lesson.choices[Number(value)]);submitted=true;if(onDesk())message='Filed in the lab notebook.';
    window.labCourse.finish(day,result,lesson.figures(),pipetteDay()||designDay()?lesson.measurements():undefined);
    return true;
  }
  const deck=()=>day===2?DeskFolio.rate(lesson.desk(),deskDraft,lesson.choices):DeskFolio.bayes(lesson.desk(),deskDraft,lesson.choices);
  const receipt='<div class="file-stamp">FILED</div><p>Interpretation saved in your notebook.</p><button type="button" data-desk="notebook">Review notebook</button> <button type="button" data-desk="calendar">Wall calendar</button> <button type="button" data-desk="fresh">Start fresh</button>';
  function unitsNow(){
    const units=DeskFolio.stream(deck(),inkLedger,submitted);
    return units.map(u=>submitted&&u.key==='verdict-print'?{...u,html:receipt}:u);
  }
  function plainCopy(html){
    const copy=document.createElement('div');copy.innerHTML=html;
    for(const el of copy.querySelectorAll('select')){
      const text=document.createElement('b');text.className='archive-value';text.textContent=el.options[el.selectedIndex]?.textContent??'';
      el.replaceWith(text);
    }
    for(const e of copy.querySelectorAll('button'))e.remove();
    for(const e of copy.querySelectorAll('[aria-hidden=true]'))e.remove();
    return copy.innerHTML;
  }
  function fitRight(body,units,index=folioIndex,startKey=null){
    const measuring=by('folio-measure'),knownStart=startKey??sheetStarts[index]??null;
    const start=knownStart?Math.max(0,units.findIndex(u=>u.key===knownStart)):0;
    const knownNext=startKey&&startKey!==sheetStarts[index]?null:sheetStarts[index+1];
    const anchor=knownNext?units.findIndex(u=>u.key===knownNext):-1;
    const candidate=units.slice(start,anchor>start?anchor:undefined);
    let pendingSeen=false;
    const output=candidate.map(u=>{
      const current=!pendingSeen&&u.type==='line'&&!u.ready;
      if(!u.ready)pendingSeen=true;
      return DeskFolio.unitMarkup(u,current&&!submitted);
    });
    measuring.style.width=body.clientWidth+'px';measuring.innerHTML=output.join('');
    const padding=parseFloat(getComputedStyle(body).paddingBottom)||0;
    const heights=Array.from(measuring.children,e=>e.offsetTop+e.offsetHeight);
    const measured=DeskFolio.fit(heights,body.clientHeight-padding-3);
    const limit=Math.min(candidate.length,measured||1),range=candidate.slice(0,limit);
    const next=units[start+limit];
    return {range,next,html:output.slice(0,limit).join(''),ready:!!next&&(submitted||range.every(u=>u.ready))};
  }
  const availableTable=range=>range.map(u=>u.page).findLast(p=>p.ledger&&p.lines.every((_,i)=>inkLedger.has(p.key+'-line-'+i)));
  function prepareUnderSheet(units,name,title){
    const under=by('desk-under-sheet'),body=by('desk-under-body'),table=by('desk-under-ledger');
    // The same spare leaf is visible from the moment the desk opens. It
    // becomes the next worksheet when there is an actual next page to show.
    under.hidden=false;
    const ready=layout.ready&&!folioBack&&!parked;
    under.toggleAttribute('data-spare',!ready);
    if(!ready){
      if(body.dataset.rendered){body.replaceChildren();delete body.dataset.rendered;}
      table.hidden=true;
      return;
    }
    // Use the actual next page, measured before the upper leaf moves.
    const serial=name+' / '+String(folioIndex+2).padStart(2,'0');
    const serialEl=by('desk-under-serial'),titleEl=by('desk-under-title');
    if(serialEl.textContent!==serial)serialEl.textContent=serial;
    if(titleEl.textContent!==title)titleEl.textContent=title;
    let upcoming=fitRight(body,units,folioIndex+1,layout.next.key);
    const showTable=!!availableTable(upcoming.range);
    if(table.hidden===showTable){
      table.hidden=!showTable;
      upcoming=fitRight(body,units,folioIndex+1,layout.next.key);
    }
    if(body.dataset.rendered!==upcoming.html){
      body.innerHTML=upcoming.html;
      body.dataset.rendered=upcoming.html;
    }
  }
  function paper(){
    if(!onDesk()||by('desk-sheet').hidden||folioMoving)return;
    const body=by('desk-body'),output=by('desk-status'),archive=by('desk-archive'),sheet=by('desk-sheet');
    const name=day===2?'RATE-LAW WORKSHEET':'POSTERIOR CASE FILE';
    const all=unitsNow();
    layout=fitRight(body,all);
    const table=availableTable(layout.range);
    const ledger=by('folio-ledger');ledger.hidden=!table;ledger.textContent=folioBack?'Front':'Table';
    if(!table)folioBack=false;
    const recalc=by('desk-recalculate');
    recalc.hidden=day!==2||submitted||folioBack||!lesson.desk().calculated||!layout.range.some(u=>u.key==='setup-print');

    const title=day===2?'Rate-law worksheet':'Posterior worksheet';
    by('desk-title').textContent=title;
    by('desk-serial').textContent=name+' / '+String(folioIndex+1).padStart(2,'0');
    const html=folioBack&&table?table.ledger:layout.html;
    if(html!==lastPaper||!body.firstChild){InkMotion.stop();body.innerHTML=html;lastPaper=html;}
    if(submitted)for(const b of body.querySelectorAll('select,[data-desk]:not([data-desk="fresh"],[data-desk="notebook"])'))b.disabled=true;
    const past=parked??savedSheets[folioIndex-1]??null;
    archive.hidden=!past;by('archive-sheet').hidden=!past;
    by('folio-forward').hidden=!!parked;
    by('folio-forward').setAttribute('aria-label',layout.ready&&!folioBack?'Move to the next sheet':'Set this sheet aside');
    sheet.toggleAttribute('data-parked',!!parked);sheet.inert=!!parked;
    sheet.dataset.archived=String(folioIndex+Number(!!parked));
    if(past){
      by('archive-serial').textContent=name+' / '+String(folioIndex+Number(!!parked)).padStart(2,'0');
      by('archive-title').textContent=day===2?'Rate-law worksheet':'Posterior worksheet';
      if(by('archive-body').dataset.record!==past.html){by('archive-body').innerHTML=past.html;by('archive-body').dataset.record=past.html;}
    }
    const preview=past?JSON.stringify({title:past.title,lines:past.lines}):'';
    if(sheet.dataset.archivePreview!==preview){sheet.dataset.archivePreview=preview;window.dispatchEvent(new Event('desk-pen'));}
    prepareUnderSheet(all,name,title);
    GuidedCues.paper(sheet,submitted||folioBack||parked?null:layout);
    if(!InkMotion.isWriting())output.textContent='';
  }
  new ResizeObserver(()=>{
    if(onDesk()&&!by('desk-sheet').hidden&&!folioMoving)paper();
  }).observe(by('desk-body'));
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  function clearSlide(){
    LeafCurl.clear();
    delete by('desk-under-sheet').dataset.landing;
    if(leafFlight){leafFlight.onfinish=null;leafFlight.cancel();leafFlight=null;}
    for(const id of ['desk-sheet','archive-sheet','desk-archive']){
      const el=by(id);if(!el)continue;
      delete el.dataset.lifted;
      for(const key of ['x','y','tilt','light'])el.style.removeProperty('--leaf-'+key);
    }
  }
  function closePaper(){
    InkMotion.stop();lastPaper='';folioToken++;folioMoving=false;
    clearSlide();by('desk-archive').hidden=true;by('archive-sheet').hidden=true;by('desk-under-sheet').hidden=true;
  }
  function snapshot(){
    const html=plainCopy(lastPaper||layout.html);
    const staging=document.createElement('div');staging.innerHTML=html;
    const lines=Array.from(staging.querySelectorAll('.ink-math,.archive-value,.folio-reading'),x=>x.innerText||x.textContent);
    return {html,lines,title:day===2?'RATE LAW':'POSTERIOR'};
  }
  const existingPosition=el=>{
    const raw=el.hasAttribute('data-anchored')&&el.dataset.leafBounds;
    if(!raw)return null;
    const p=JSON.parse(raw),stage=el.closest('.stage').getBoundingClientRect();
    return {left:p.left+stage.left,top:p.top+stage.top};
  };
  const leftLeaf=()=>{
    const sheet=by('archive-sheet'),tab=by('desk-archive');
    return sheet.hasAttribute('data-anchored')?sheet:tab;
  };
  function grip(el,dx,dy){
    if(folioMoving)return;
    const pose=DeskFolio.paperPose(dx,dy);
    el.toggleAttribute('data-lifted',pose.light>0);
    el.style.setProperty('--leaf-x',pose.x+'px');
    el.style.setProperty('--leaf-y',pose.y+'px');
    el.style.setProperty('--leaf-tilt',pose.tilt+'deg');
    el.style.setProperty('--leaf-light',pose.light);
    LeafCurl.grip(el,Math.sign(dx),pose.light*.78);
  }
  const poseOf=el=>({
    translate:(el.style.getPropertyValue('--leaf-x')||'0px')+' '+(el.style.getPropertyValue('--leaf-y')||'0px'),
    rotate:el.style.getPropertyValue('--leaf-tilt')||'0deg'
  });
  function settle(el){
    if(reducedMotion.matches||!el.hasAttribute('data-lifted')){clearSlide();return;}
    const from=poseOf(el),bend=(+el.style.getPropertyValue('--leaf-light'))*.78;
    const direction=Math.sign(parseFloat(from.translate))||1;
    clearSlide();el.dataset.lifted='';
    leafFlight=el.animate([from,{translate:'0px -1px',rotate:'0.35deg',offset:.78},{translate:'0px 0px',rotate:'0deg'}],
      {duration:230,easing:'cubic-bezier(.22,.8,.28,1)',fill:'both'});
    LeafCurl.follow(el,direction,leafFlight,230,bend,true);
    leafFlight.onfinish=clearSlide;
  }
  function moveSheet(dir,origin){
    const sheet=by('desk-sheet');
    if(!onDesk()||folioMoving||ticketFlip||sheet.hidden||!layout)return false;
    const turn=DeskFolio.paperTurn(dir,{parked:!!parked,index:folioIndex,advance:layout.ready&&!folioBack});
    if(!turn)return false;
    const el=dir>0?sheet:leftLeaf(),from=poseOf(el),bend=(+el.style.getPropertyValue('--leaf-light'))*.78;
    const archivePosition=existingPosition(by('archive-sheet'));
    const current=(dir<0&&el.id==='archive-sheet'&&archivePosition)||origin||el.getBoundingClientRect();
    const right=dir<0?sheet.getBoundingClientRect():current;
    const distance=dir<0?right.left-current.left:(archivePosition?archivePosition.left-current.left:-Math.min(right.width*.76,380));
    const dy=dir<0?right.top-current.top:archivePosition?archivePosition.top-current.top:8;
    const puttingAway=dir>0?snapshot():null;
    const keepFocus=document.activeElement===el||sheet.contains(document.activeElement)||document.activeElement===by('desk-archive');
    InkMotion.stop();clearSlide();folioMoving=true;GuidedCues.paper(sheet,null);
    const token=++folioToken;
    const move=()=>{
      if(token!==folioToken)return;
      if(turn==='advance'){
        savedSheets[folioIndex]=puttingAway;
        if(sheetStarts[folioIndex+1]!==layout.next.key){
          sheetStarts.length=folioIndex+1;savedSheets.length=folioIndex+1;
          sheetStarts.push(layout.next.key);
        }
        folioIndex++;folioBack=false;
      }else if(turn==='park')parked=puttingAway;
      else if(turn==='retrieve')parked=null;
      else {folioIndex--;folioBack=false;}
      folioMoving=false;clearSlide();lastPaper='';paper();
      if(keepFocus)(parked?by('desk-archive'):by('desk-title')).focus({preventScroll:true});
    };
    if(reducedMotion.matches)move();
    else{
      el.dataset.lifted='';
      if(turn==='advance')by('desk-under-sheet').dataset.landing='';
      const dx=dir>0?Math.min(-30,distance):Math.max(30,distance);
      const compact=dir>0&&!archivePosition;
      const landing={translate:dx+'px '+dy+'px',rotate:(dir>0?-1.2:0)+'deg',scale:compact?'.78':'1'};
      const flight=dir<0?[
        {...from,scale:'1'},
        {translate:(dx*.78)+'px '+(dy*.78-20)+'px',rotate:'1.8deg',scale:'1',offset:.57},
        {...landing,translate:dx+'px '+(dy-4)+'px',rotate:'0.45deg',offset:.83},
        landing
      ]:[
        {...from,scale:'1'},
        {translate:(dx*.64)+'px '+(dy*.62-13)+'px',rotate:'-3.2deg',scale:compact?'.93':'1',offset:.61},
        landing
      ];
      const duration=dir<0?460:410;
      leafFlight=el.animate(flight,{duration,easing:'cubic-bezier(.24,.64,.36,1)',fill:'both'});
      LeafCurl.follow(el,-dir,leafFlight,duration,bend);
      leafFlight.onfinish=move;
    }
    return true;
  }
  function replayDesk(){folioBack=false;}
  const showPrompt=text=>{by('desk-status').textContent=text;};
  function trace(row){
    if(!onDesk()||submitted||folioMoving||folioBack||InkMotion.isWriting())return;
    const actual=row.dataset.folioLine;
    if(actual==='rate-start'){
      if(day!==2||lesson.desk().calculated)return;
      act('work');
      const first=by('desk-body').querySelector('[data-folio-line="rate-line-0"]');
      if(first)trace(first);
      return;
    }
    if(inkLedger.has(actual)||layout?.range.find(u=>!u.ready)?.key!==actual)return;
    const math=row.querySelector('.ink-math');
    row.classList.add('writing');showPrompt('Writing…');
    InkMotion.write(row,math,()=>{
      if(!row.isConnected)return;
      inkLedger.add(actual);lastPaper='';paper();
    });
  }
  function capture(area,select,action,preview,cancel){
    let touch=null;
    area.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary||folioMoving||ticketFlip)return;
      const el=select(e);if(!el)return;
      touch={el,id:e.pointerId,x:e.clientX,y:e.clientY,box:preview?el.getBoundingClientRect():null};
      el.setPointerCapture(e.pointerId);
    });
    area.addEventListener('pointermove',e=>{
      if(touch?.id!==e.pointerId)return;
      preview?.(e.clientX-touch.x,e.clientY-touch.y);
    });
    area.addEventListener('pointerup',e=>{
      if(touch?.id!==e.pointerId)return;
      const p=touch;touch=null;
      action(p.el,DeskFolio.directions(e.clientX-p.x,e.clientY-p.y),p.box,e);
    });
    function abort(e){if(touch?.id===e.pointerId){touch=null;cancel?.();}}
    area.addEventListener('pointercancel',abort);
    area.addEventListener('lostpointercapture',abort);
  }
  capture(by('desk-body'),e=>e.target.closest('.folio-trace:not([hidden])'),
    (el,d)=>{if(d)trace(el.closest('[data-folio-line]'));});
  capture(by('desk-sheet'),e=>{
    if(e.target.closest('button,select,label,input,textarea,a'))return null;
    if(leafFlight)clearSlide();
    return by('desk-sheet');
  },(el,d,box)=>{if(d!==-1||!moveSheet(1,box))settle(el);},
  (dx,dy)=>grip(by('desk-sheet'),Math.min(0,dx),dy),
  ()=>settle(by('desk-sheet')));
  let suppressArchiveClick=false;
  capture(by('desk-archive'),e=>{if(leafFlight)clearSlide();return e.currentTarget;},
    (_,d,box)=>{
      if(d===1&&moveSheet(-1,box)){suppressArchiveClick=true;setTimeout(()=>{suppressArchiveClick=false;},480);}
      else settle(leftLeaf());
    },(dx,dy)=>grip(leftLeaf(),Math.max(0,dx),dy),()=>settle(leftLeaf()));
  by('desk-archive').onclick=()=>{if(!suppressArchiveClick)moveSheet(-1);};
  by('folio-forward').onclick=()=>moveSheet(1);
  by('desk-recalculate').onclick=()=>{
    if(day===2&&onDesk()&&!submitted&&!by('desk-sheet').hidden&&!by('desk-recalculate').hidden)act('work');
  };
  by('desk-title').addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      if(moveSheet(e.key==='ArrowLeft'?1:-1))e.preventDefault();
    }
  });
  by('folio-ledger').onclick=()=>{folioBack=!folioBack;lastPaper='';paper();};
  for(const eventName of ['input','change'])by('desk-body').addEventListener(eventName,e=>{
    if(onDesk()&&e.target.name){
      deskDraft[e.target.name]=e.target.value;
      if(e.target.name==='verdict'&&!submitted)GuidedCues.paper(by('desk-sheet'),layout);
    }
  });
  function turnReadingSlip(index,tap,keyboard){
    if(day!==5||ticketFlip||folioMoving||folioBack||parked||index!==lesson.desk().readings.length||index>2)return;
    const caseRun=lesson, motion=!reducedMotion.matches&&typeof tap.animate==='function';
    const reveal=()=>{
      if(lesson!==caseRun||submitted||index!==lesson.desk().readings.length)return;
      if(!lesson.desk().dosed)act('dose');
      if(!lesson.replayState().selected)act('set-'+lesson.replayState().next);
      act('read');
      if(by('desk-sheet').hidden)return;
      const slip=by('desk-body').querySelector('[data-reading-ticket="'+index+'"]');
      if(!slip)return;
      if(motion)slip.dataset.setting='';
      if(keyboard&&!slip.closest('[inert]'))slip.focus({preventScroll:true});
    };
    if(!motion){reveal();return;}
    tap.setAttribute('aria-busy','true');
    ticketFlip=tap.animate([
      {transform:'perspective(640px) translateY(0px) rotateY(0deg)'},
      {transform:'perspective(640px) translateY(-6px) rotateY(-88deg)'}
    ],{duration:170,easing:'cubic-bezier(.42,0,.66,1)',fill:'forwards'});
    ticketFlip.onfinish=()=>{
      const flight=ticketFlip;ticketFlip=null;
      reveal();flight.cancel();
      tap.removeAttribute('aria-busy');
    };
  }
  by('desk-body').addEventListener('click',event=>{
    const tap=event.target.closest('button');if(!tap||!onDesk())return;
    if(tap.dataset.trace!==undefined){if(event.detail===0||tap.dataset.trace==='rate-start')trace(tap.closest('[data-folio-line]'));return;}
    const action=tap.dataset.desk;
    if(action==='fresh'){window.labCourse.choose(day);return;}
    if(action==='notebook'){window.afterHours.courseBook('conclusion');return;}
    if(action==='calendar'){window.labCourse.calendar();return;}
    if(submitted)return;
    if(action==='submit'){if(!submit(deskDraft.verdict))showPrompt('Choose an interpretation.');return;}
    if(action==='work'||action==='work-routes')act(action);
    else if(action?.startsWith('pull-'))turnReadingSlip(Number(action.slice(5)),tap,event.detail===0);
  });
  document.addEventListener('click',event=>{
    if(!lesson)return;
    const button=event.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if(bonusDay()&&d.bonus){
      const action=d.bonus,api=window.afterHours;
      if(action==='bench')api.closeCourseBook();
      else if(action==='interpret')api.courseBook('conclusion');
      else if(day===9&&action==='reveal')act(action);
      else if(day===9&&action==='freeze'&&act(action))api.closeCourseBook();
      else if(day===8&&action.startsWith('time-'))api.designInstrument('rack',()=>act(action));
      else if(day===8&&['freeze','repeat'].includes(action)&&act(action)){
        if(action==='repeat')api.closeCourseBook();
        else api.courseBook('results');
      }
    }else if(day===9&&'report' in d){
      const page=by('page-results');
      page.innerHTML=BonusUI.archiveReport(lesson,Number(d.report));
      if(event.detail===0)page.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    }else if(d.benchGo==='desk')window.afterHours.openDesk();
    else if(d.benchGo)hit(d.benchGo);
    else if('benchBook' in d)window.afterHours.courseBook(d.benchBook==='measurements'&&pipetteDay()?'measurements':(plannedDay()||bonusDay())&&['plan','results','conclusion'].includes(d.benchBook)?d.benchBook:'log');
    else if('designClose' in d&&plannedDay())window.afterHours.closeCourseBook();
    else if('benchMeasurementsToggle' in d&&pipetteDay()){
      showSavedMeasurements=!showSavedMeasurements;drawMeasurements();
    }
    else if('benchRetry' in d)window.labCourse.choose(day);
    else if('benchSubmit' in d&&!submitted&&lesson.ready()){
      const value=by('bench-conclusion').querySelector('select').value;
      if(value===''){by('bench-conclusion').querySelector('select').focus();return;}
      submit(value);
    }else if(d.exp&&!submitted){
      const root=button.closest('#station,#bench-log,#page-plan');
      if(!root)return;
      const values=Object.fromEntries([...root.querySelectorAll('[name]')].map(el=>[el.name,el.value]));
      if(pipetteDay()&&d.exp==='read-vial'){
        if(lesson.info().inVial)window.afterHours.lessonScan(()=>act(d.exp,values));
      }else{
        const planEdit=plannedDay()&&root.id==='page-plan';
        act(d.exp,values);
        if(planEdit&&d.exp==='lock-plan'&&lesson.info().locked)window.afterHours.courseView('room');
        else if(planEdit&&event.detail===0){
          const successor=root.querySelector('[data-exp="'+d.exp+'"]:not(:disabled)')??root.querySelector('[data-exp="lock-plan"]:not(:disabled)')??by('design-plan-title');
          successor?.focus({preventScroll:true});
        }
      }
    }
  });
  // Update the real timer and reader without replacing the slider mid-drag.
  by('station').addEventListener('input',event=>{
    const slider=event.target;
    if(day!==9||slider.id!=='feed-time'||!lesson.seek(slider.valueAsNumber))return;
    const text=BonusUI.clockText(lesson);
    by('feed-output').textContent=text;slider.setAttribute('aria-valuetext',text);
    by('feed-cursor').setAttribute('transform','translate('+BonusUI.cursorX(lesson)+' 0)');
    window.afterHours.previewTrace();
  });
  by('station').addEventListener('change',event=>{
    if(day!==9||event.target.id!=='feed-time'||lesson.info().stage!=='seek')return;
    const e=lesson.evidence();
    if(e.cursor===e.end&&event.target.valueAsNumber===e.end)window.afterHours.designInstrument('rack',()=>act('align'));
  });
  return {act,bonusDay,resumeArchive,bonusTargets:tool=>lesson.targets(tool),onDesk,submitted:()=>submitted,paper,closePaper,replayDesk,replayState:()=>lesson?.replayState?.(),active:()=>!!lesson,started:()=>!!history.length,reset,hit,station,guided,notebook,display,pipetteInfo,designDay,branchDay,plannedDay,transfer,recordWaste};
})();
