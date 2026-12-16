'use strict';
(()=>{
  const C=LabCourseCore, by=id=>document.getElementById(id);
  const KEY='after-hours/calendar/v1';
  const memo={};
  const ink=CalendarInk.track(), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const $=window.afterHours;
  const frame=by('terminal-frame');
  let active=C.entry(location.search).day;
  let records={};try{records=C.load(localStorage.getItem(KEY));}catch{}
  const guide=LabQuickStart.bind({atCalendar:C.entry(location.search).view==='calendar',hasCompleted:Object.keys(records).length>0});
  let launch='', loaded=0, terminalOpen=false, didLoad=false, newRun=0,preRunNote='';
  let replayUnlocked=BenchReplay.eligible(active.id,Object.keys(records).map(Number));
  const physical=()=>active.id<=9;
  const toolView=()=>[2,3,4,6].includes(active.id)?'rack':'probe';
  const dayName=id=>'Day '+String(id).padStart(2,'0');
  const snapshot=()=>({replayUnlocked,day:active.id,short:active.short,goal:active.goal,done:Object.keys(records).map(Number),ink:ink.pending(),physical:physical(),terminalOpen,stamp:newRun});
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
  function drawFigure(){
    const reviews=records[active.id]?.review??[];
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
    review.hidden=!record;
    review.replaceChildren();
    const last=[];
    if(record){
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
    for(const button of by('wall-days').querySelectorAll('[data-day]')){
      const d=C.get(button.dataset.day), completed=!!records[d.id];
      const status=completed?', completed, open to review':', not completed';
      button.setAttribute('aria-label',dayName(d.id)+': '+d.title+status);
      button.title=dayName(d.id)+' · '+d.title+(completed?' (completed)':'');
      button.classList.toggle('done',completed);
      button.setAttribute('aria-pressed',String(active.id===d.id));
    }
  }
  function calendarView(visible){
    if(visible)for(const [id,start] of ink.pending())if(start===null)LabSound.mark(id,reduced.matches?0:.255);
    ink.view(visible,performance.now(),reduced.matches);
    const live=new Set(ink.pending().filter(([,started])=>started!==null).map(([id])=>id));
    for(const b of by('wall-days').children)b.toggleAttribute('data-marking',live.has(Number(b.dataset.day)));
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
    const d=C.get(id);if(!d)return;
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
    applyNotebook();
  }
  window.labCourse={startBonus,beginRun(){if(active.id>7){loaded=0;preRunNote='';applyNotebook();}replayUnlocked=BenchReplay.eligible(active.id,Object.keys(records).map(Number));},snapshot,handleHit,choose,calendar,calendarView,openTerminal,closeTerminal:()=>{cancelTerminal(false);$.refreshCourse();},finish,physical,overview,placeFigure,
    savedMeasurements:()=>records[active.id]?.measurements??[],
    savedReview:()=>records[active.id]?.review??[]};
  for(const d of C.days){
    const b=document.createElement('button');b.type='button';b.className='wall-day';b.dataset.day=String(d.id);
    b.innerHTML='<span class="fallback-day-number">'+String(d.id).padStart(2,'0')+'</span><span class="fallback-day-text">'+d.short+'</span>'+CalendarInk.svg();
    b.onclick=()=>choose(d.id);by('wall-days').append(b);
  }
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
})();
