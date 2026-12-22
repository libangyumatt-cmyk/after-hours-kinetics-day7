'use strict';
(()=>{
  const C=LabCourseCore, by=id=>document.getElementById(id);
  const KEY='after-hours/calendar/v1';
  const memo={};
  const ink=CalendarInk.track(), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const $=window.afterHours;
  const frame=by('terminal-frame');
  let active=C.entry(location.search).day;
  const wall=by('wall-days'),binding=CalendarInk.binding(active.id),pages=CalendarInk.pages;
  const {vis,iron,clock,chl,safety}=CalendarInk,dates=[...C.days,vis,iron,clock,chl,...safety];
  let visPage=false,safetyReturn=false;
  const isSafety=id=>safety.some(d=>d.id===id);
  const joined=id=>BeyondModel.joins[id];
  const chapter=id=>BeyondBench.status(joined(id));
  const complete=d=>isSafety(d.id)?joined(d.id)?chapter(d.id).complete:SafetyDrills.completed(d.id):d.id===chl.id?PigmentGuideUI.completed():d.id===clock.id?ClockGuideUI.completed():d.id===iron.id?IronGuideUI.completed():d.id===vis.id?VisLab.completed():!!records[d.id];
  let atWall=false,settleTimer;
  let records={};try{records=C.load(localStorage.getItem(KEY));}catch{}
  const guide=LabQuickStart.bind({atCalendar:C.entry(location.search).view==='calendar',hasCompleted:Object.keys(records).length>0});
  let launch='', loaded=0, terminalOpen=false, didLoad=false, newRun=0,preRunNote='';
  let replayUnlocked=BenchReplay.eligible(active.id,Object.keys(records).map(Number));
  const physical=()=>active.id<=9;
  const toolView=()=>[2,3,4,6].includes(active.id)?'rack':'probe';
  const dayName=id=>isSafety(id)?'Safety '+String(safety.findIndex(d=>d.id===id)+1).padStart(2,'0'):id===chl.id?'M2LA 04':id===clock.id?'M2LA 03':id===iron.id?'M2LA 02':id===vis.id?'M2LA 01':'Day '+String(id).padStart(2,'0');
  const snapshot=()=>({calendar:binding.state(),replayUnlocked,day:active.id,short:active.short,goal:active.goal,wallDay:visPage||active.id,done:dates.filter(complete).map(d=>d.id),ink:ink.pending(),physical:physical(),terminalOpen,stamp:newRun});
  const singleLeaf=matchMedia('(max-width: 520px)'), bookFigure=by('book-figure');
  let reviewing=false, selectedReview=0, page='intro';
  function placeFigure(tab){
    if(typeof tab==='string')page=tab;
    by(!singleLeaf.matches?'book-figure-left':page==='conclusion'?'book-figure-compact-result':'book-figure-narrow').append(bookFigure);
  }
  singleLeaf.addEventListener('change',placeFigure);placeFigure();
  function overview(){
    reviewing=false;selectedReview=0;drawFigure();
  }
  by('book-toggle-review').onclick=()=>{
    const sets=records[active.id]?.review;
    if(!sets?.length)return;
    reviewing=!reviewing;
    if(reviewing)selectedReview=LessonBench.active()?0:sets.length-1;
    drawFigure();
  };
  by('book-review-choice').onchange=e=>{selectedReview=Number(e.target.value);drawFigure();};
  // Prior work stays reviewable before starting over, never alongside a live blind check.
  const hidePrior=()=>active.id===9&&loaded===9&&!LessonBench.submitted();
  function drawFigure(){
    const reviews=hidePrior()?[]:records[active.id]?.review??[];
    const selected=reviewing?reviews[selectedReview]:null;
    const f=selected?NotebookFigures.review(selected):NotebookFigures.get(active.id);
    bookFigure.dataset.day=String(active.id);
    bookFigure.dataset.review=selected?'true':'false';
    bookFigure.hidden=!f;
    if(!f)return;
    const toggle=by('book-toggle-review');
    toggle.hidden=!reviews.length;toggle.textContent=selected?'Show overview':'Review last result';
    by('book-review-picker').hidden=!selected||reviews.length<2;
    const choice=by('book-review-choice');
    choice.replaceChildren(...reviews.map((chart,i)=>new Option(chart.picker||('Comparison '+(i+1)),i)));
    choice.value=String(selectedReview);
    by('book-figure-title').textContent=f.title;
    by('book-figure-caption').textContent=f.caption;
    const svg=by('book-figure-svg');
    svg.setAttribute('viewBox','0 0 264 '+f.height);
    svg.innerHTML=f.svg;
    const legend=by('book-figure-legend');
    legend.replaceChildren(...f.legend.map(label=>{
      const span=document.createElement('span');span.textContent=label;
      if(label==='Measured')span.className='measured';
      return span;
    }));
    legend.hidden=!f.legend.length;
  }
  function applyNotebook(){
    const record=records[active.id], intro=by('day-brief');
    intro.hidden=false;
    const first=active.id===1, twin=active.id===7;
    by('physical-intro').hidden=!twin;
    by('day-one-intro').hidden=by('day-one-calc').hidden=by('day-one-conclusion').hidden=!first;
    by('twin-calc').hidden=by('twin-conclusion').hidden=!twin;
    by('terminal-plan').hidden=active.id<=7;
    by('original-lesson').hidden=!twin;
    by('physical-log').hidden=!physical();
    by('terminal-log').hidden=physical();
    LessonBench.notebook();
    drawFigure();
    for(const name of ['calc','conclusion'])document.querySelector('[data-tab="'+name+'"]').hidden=!physical()||(LessonBench.active()&&name==='calc');
    document.querySelector('[data-tab="measurements"]').hidden=active.id!==4;
    by('day-heading').textContent=dayName(active.id)+(active.id>7?' / BONUS EXPERIMENT':' / EXPERIMENT');
    by('day-title').textContent=active.title;
    by('day-task').textContent=active.task;
    by('phone-day-goal').textContent=active.goal;
    by('day-notes').replaceChildren(...active.notes.map(line=>{
      const p=document.createElement('p');p.textContent=line;return p;
    }));
    const started=loaded===active.id;
    by('terminal-prediction').disabled=started;
    by('terminal-prediction').value=started?preRunNote:memo[active.id]??'';
    by('day-save-state').textContent=started?(preRunNote?'Saved before starting.':'No prediction recorded before starting.'):
      memo[active.id]?'Prediction noted.':'Optional. It won’t change the model or readings.';
    by('day-start').textContent=loaded===active.id?'Continue experiment':'Start experiment';
    const review=by('day-review');
    review.hidden=!record||hidePrior();
    review.replaceChildren();
    const last=[];
    if(record&&!hidePrior()){
      const title=document.createElement('h3');title.textContent='Last completed run';
      last.push(...(record.summary.length?record.summary:['This experiment was completed.']).map(line=>{
        const p=document.createElement('p');p.textContent=line;return p;
      }));
      review.append(title,...last.map(node=>node.cloneNode(true)));
    }
    const log=by('terminal-log-content');
    if(record)log.replaceChildren(...last);
    else{const p=document.createElement('p');p.textContent='Use the bench terminal to collect evidence. Your latest completed result will appear here.';log.replaceChildren(p);}
    by('day-strip-title').textContent=dayName(active.id)+' · '+active.title+(record?' · Completed':'');
    by('strip-terminal').hidden=physical();
    by('calendar-progress').textContent=Object.keys(records).length+'/'+C.days.length+' complete';
    by('viewport').dataset.course=physical()?'physical':'terminal';
    syncCalendar();
  }
  function syncCalendar(){
    const {index,turn}=binding.state();
    const leaf=pages[index];
    const extra=wall.querySelector('[data-beyond]');
    if(extra){extra.hidden=index!==2;extra.disabled=!!turn;}
    by('phone-day-goal').textContent=index===2?'Choose a chapter. Find Fire Response, pickup and equipment under Beyond the Bench.':index===1?(visPage===chl.id?chl.goal:visPage===clock.id?clock.goal:visPage===iron.id?iron.goal:visPage===vis.id?vis.goal:'Choose a course experiment on the calendar.'):active.goal;
    const extraDone=index===2?['handoff','service','response'].filter(id=>BeyondBench.status(id).complete).length:0;
    const count=leaf.days.filter(id=>complete(dates.find(d=>d.id===id))).length;
    by('calendar-progress').textContent=(count+extraDone)+'/'+(leaf.days.length+(index===2?3:0))+' complete';
    by('day-strip-title').textContent=index===2?'Lab Safety · Practice drills':index===1?'Fall 2026 · CHEM M2LA':dayName(active.id)+' · '+active.title+(records[active.id]?' · Completed':'');
    const header=wall.querySelector('.wall-heading'),label=pages[index].title+(CalendarInk.paged?' · '+(index+1)+' / '+pages.length:'');
    if(header.textContent!==label)header.textContent=label;
    wall.toggleAttribute('data-turning',!!turn);
    for(const b of wall.querySelectorAll('[data-leaf]')){
      b.setAttribute('aria-pressed',String(+b.dataset.leaf===index));
    }
    for(const b of wall.querySelectorAll('[data-turn]')){
      b.setAttribute('aria-disabled',String(!pages[index+Number(b.dataset.turn)]));
    }
    for(const button of by('wall-days').querySelectorAll('[data-day]')){
      const d=dates.find(d=>d.id===+button.dataset.day), completed=complete(d);
      button.hidden=!pages[index].days.includes(d.id);
      button.disabled=!!turn;
      const stamp=joined(d.id)&&chapter(d.id);
      const status=stamp?.partial?', '+stamp.mark+', remaining '+stamp.remaining:completed?', completed, open to review':', not completed';
      button.setAttribute('aria-label',dayName(d.id)+': '+d.title+status);
      button.title=dayName(d.id)+' · '+d.title+(completed?' (completed)':'');
      button.classList.toggle('done',completed);
      button.setAttribute('aria-pressed',String((visPage||active.id)===d.id));
    }
  }
  function flip(index){
    const animate=!reduced.matches&&!by('stage').classList.contains('no-3d');
    if(!atWall||!binding.flip(index,performance.now(),animate))return;
    if(document.activeElement?.hasAttribute('data-day'))wall.querySelector('[data-leaf="'+index+'"]').focus({preventScroll:true});
    LabSound.turnPage();
    syncCalendar();
    if(animate)settleTimer=setTimeout(()=>{
      binding.settle();syncCalendar();$.refreshCourse();
    },CalendarInk.turnMs);
    $.refreshCourse();
  }
  function calendarView(visible){
    if(visible!==atWall){
      atWall=visible;
      clearTimeout(settleTimer);
      binding.enter(visible&&safetyReturn?safety[0].id:visPage||active.id);
      if(visible)safetyReturn=false;
      syncCalendar();
    }
    const {index,turn}=binding.state(),ids=turn?[]:pages[index].days;
    if(visible)for(const [id,start] of ink.pending())if(start===null&&ids.includes(id))LabSound.mark(id,reduced.matches?0:.255);
    ink.view(visible,performance.now(),reduced.matches,ids);
    const live=new Set(ink.pending().filter(([,started])=>started!==null).map(([id])=>id));
    for(const b of wall.querySelectorAll('[data-day]'))b.toggleAttribute('data-marking',live.has(Number(b.dataset.day)));
  }
  function cancelTerminal(dispose=false){
    terminalOpen=false;
    by('terminal-panel').hidden=true;by('viewport').classList.remove('terminal-active');
    if(dispose){
      launch='';loaded=0;didLoad=false;preRunNote='';frame.removeAttribute('src');
    }
  }
  function calendar(){
    cancelTerminal(false);$.courseView('calendar');
  }
  function choose(id){
    if(isSafety(id)){
      if(!atWall||binding.state().index!==2||binding.state().turn)return;
      guide.dismissInvite();
      safetyReturn=true;
      if(joined(id))return building(joined(id),'[data-day="'+id+'"]');
      SafetyDrills.open(id,()=>{syncCalendar();$.refreshCourse();},()=>{
        $.courseView('calendar');
        requestAnimationFrame(()=>wall.querySelector('[data-day="'+id+'"]')?.focus({preventScroll:true}));
      });
      $.courseView('safety');
      return;
    }
    if(id===vis.id||id===iron.id||id===clock.id||id===chl.id){
      guide.dismissInvite();cancelTerminal(true);visPage=id;
      VisLab.enter(id===iron.id,id===clock.id,id===chl.id);$.courseView('vis');$.courseBook('intro');return;
    }
    const d=C.get(id);if(!d)return;
    visPage=false;
    guide.dismissInvite();
    cancelTerminal(true);
    by('filed-calendar').hidden=by('terminal-calendar').hidden=true;
    active=d;LessonBench.reset(id);newRun++;overview();if(records[d.id])delete memo[d.id];applyNotebook();
    $.resetCourse();$.courseBook('intro');
  }
  function openTerminal(){
    $.closeCourseBook();
    terminalOpen=true;$.courseView(toolView());
    by('terminal-panel').hidden=false;by('viewport').classList.add('terminal-active');
    by('terminal-title').textContent=active.title;
    by('terminal-kicker').textContent=dayName(active.id)+' / BENCH TERMINAL';
    frame.title=active.title+' · Interactive worksheet';
    if(loaded!==active.id){
      launch=(++newRun)+'-'+Math.random().toString(36).slice(2);
      loaded=active.id;didLoad=false;preRunNote=memo[active.id]?.trim()??'';
      frame.src='terminal/'+active.file+'?launch='+encodeURIComponent(launch);
    }
    applyNotebook();by('terminal-close').focus({preventScroll:true});
  }
  function finish(id,summary,figures,measurements){
    if(id!==active.id)return;
    const first=!records[id];
    if(first)ink.queue(id);
    replayUnlocked=false;
    records=C.record(records,id,preRunNote?['Prediction: '+preRunNote,...summary]:summary,new Date(),figures,measurements);
    const comparisons=records[id].review??[];
    reviewing=!!comparisons.length;selectedReview=LessonBench.active()?0:Math.max(0,comparisons.length-1);
    try{localStorage.setItem(KEY,JSON.stringify(records));}catch{}
    applyNotebook();$.refreshCourse();
    const button=by('filed-calendar');
    if(first){
      button.querySelector('.filed-date').textContent=String(id).padStart(2,'0');
      button.hidden=false;by('terminal-calendar').hidden=false;
    }
    by('day-complete').textContent=dayName(id)+' crossed off the wall calendar. You can reopen it to review.';
  }
  function handleHit(part){
    if(part==='calendar'){calendar();return true;}
    if(LessonBench.active()&&part!=='book')return LessonBench.hit(part);
    if(physical()||part==='book')return false;
    if(['probe','timer','rack:mix','rack:control','rack:spike'].includes(part))openTerminal();
    return true;
  }
  function startBonus(){
    if(active.id<=7||loaded===active.id)return;
    loaded=active.id;preRunNote=memo[active.id]?.trim()??'';
    if(active.id===9)reviewing=false;
    applyNotebook();
  }
  window.labCourse={finishPigment(){ink.queue(chl.id);syncCalendar();},finishClock(){ink.queue(clock.id);syncCalendar();},finishIron(){ink.queue(iron.id);syncCalendar();},finishVis(){ink.queue(vis.id);syncCalendar();},startBonus,beginRun(){if(active.id>7){loaded=0;preRunNote='';applyNotebook();}replayUnlocked=BenchReplay.eligible(active.id,Object.keys(records).map(Number));},snapshot,handleHit,choose,calendar,calendarView,openTerminal,closeTerminal:()=>{cancelTerminal(false);$.refreshCourse();},finish,physical,overview,placeFigure,
    savedMeasurements:()=>records[active.id]?.measurements??[],
    savedReview:()=>records[active.id]?.review??[]};
  const heading=document.createElement('span');
  heading.className='wall-heading';heading.setAttribute('role','status');wall.append(heading);
  function control(type,value,label,short,run){
    const b=document.createElement('button');b.type='button';b.className='wall-control';
    b.dataset[type]=value;b.title=label;b.setAttribute('aria-label',label);
    const text=document.createElement('span');text.textContent=short;b.append(text);
    b.onclick=run;wall.append(b);
  }
  wall.toggleAttribute('data-paged',CalendarInk.paged);
  if(CalendarInk.paged)pages.forEach((p,i)=>control('leaf',i,p.title,p.tab,()=>flip(i)));
  function building(direct,selector){
    BeyondBench.open(()=>{
      guide.dismissInvite();safetyReturn=true;$.courseView('safety');
    },()=>{
      $.courseView('calendar');
      requestAnimationFrame(()=>wall.querySelector(selector)?.focus({preventScroll:true}));
    },direct);
  }
  if(CalendarInk.paged)control('beyond','building','Beyond the Bench','Beyond the Bench',()=>{
    if(!atWall||binding.state().index!==2||binding.state().turn)return;
    building(null,'[data-beyond]');
  });
  for(const d of dates){
    const b=document.createElement('button');b.type='button';b.className='wall-day';b.dataset.day=String(d.id);
    b.innerHTML='<span class="fallback-day-number">'+String(d===chl?4:d===clock?3:d===iron?2:d===vis?1:isSafety(d.id)?safety.indexOf(d)+1:d.id).padStart(2,'0')+'</span><span class="fallback-day-text">'+d.short+'</span>'+CalendarInk.svg();
    b.onclick=()=>{if(!b.hidden&&!b.disabled)choose(d.id);};wall.append(b);
  }
  if(CalendarInk.paged)for(const dir of [-1,1])control('turn',dir,dir<0?'Previous page':'Next page',dir<0?'←':'→',()=>flip(binding.state().index+dir));
  if(CalendarInk.paged)by('stage').addEventListener('keydown',e=>{
    if(!atWall||SafetyDrills.active()||document.querySelector('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    if(!e.repeat)flip(binding.state().index+(e.key==='ArrowLeft'?-1:1));
  });
  window.addEventListener('message',event=>{
    const data=event.data;
    if(event.origin!==location.origin||event.source!==frame.contentWindow||data?.source!=='after-hours-terminal'||data.launch!==launch||data.day!==active.id)return;
    if(data.type==='finish'&&!LessonBench.active()&&didLoad&&Array.isArray(data.summary))finish(active.id,data.summary,data.review);
    else if(data.type==='ready')didLoad=true;
    else if(data.type==='select')choose(data.target);
    else if(data.type==='calendar')calendar();
  });
  by('wall-calendar').onclick=calendar;
  by('filed-calendar').querySelector('.filed-symbol').insertAdjacentHTML('beforeend',CalendarInk.svg());
  by('filed-calendar').onclick=by('terminal-calendar').onclick=calendar;
  by('day-start').onclick=()=>{startBonus();$.closeCourseBook();};
  by('strip-terminal').onclick=by('day-worksheet').onclick=by('log-terminal').onclick=openTerminal;
  by('terminal-close').onclick=()=>{cancelTerminal(false);$.refreshCourse();by('strip-terminal').focus({preventScroll:true});};
  by('terminal-notebook').onclick=()=>{cancelTerminal(false);$.courseBook('intro');};
  by('terminal-prediction').addEventListener('input',event=>{memo[active.id]=event.target.value;by('day-save-state').textContent=event.target.value?'Prediction noted for this session.':'Optional. It won’t change the model or readings.';});
  LessonBench.reset(active.id);
  by('bench-worksheet').onclick=openTerminal;
  applyNotebook();$.refreshCourse();
  // Preserve numeric day addresses. Wait for the actual 3D adapter before
  // resolving the address, and never take over after the user leaves the wall.
  const requested=Number(new URLSearchParams(location.search).get('day'));
  if(atWall&&isSafety(requested)){
    binding.enter(requested);syncCalendar();$.refreshCourse();
    window.addEventListener('after-hours-building-ready',()=>{
      if(atWall&&binding.state().index===2)choose(requested);
    },{once:true});
  }
})();
