'use strict';
(()=>{
  const by=id=>document.getElementById(id), core=TwinBench, keys=core.keys;
  const modes=[...document.querySelectorAll('[name=mode]')], views=[...document.querySelectorAll('[data-view]')], tabs=[...document.querySelectorAll('[data-tab]')];
  const names=core.names, min=n=>(n/100).toFixed(2), num=n=>(Math.abs(n)<.0005?0:n).toFixed(3), reagentNames={A:'A stock',B:'B stock',solvent:'Solvent'};
  const buttons={
    'stock:A':'A stock','stock:B':'B stock','stock:solvent':'Solvent','stock:ref':'A reference','rack:control':'Control tube','rack:spike':'B+ tube',
    'rack:mix':'Mixer','desk':'Calculation sheet','calendar':'Wall calendar','pipette':'Pipette','pipette:2':'P2','waste':'Waste jar','timer':'Timer','vials:control':'Control vial','vials:spike':'B+ vial','probe':'C probe','probe:mode':'Mode','probe:scan':'Scan','book':'Notebook'
  };
  const G=Glassware;
  const equipmentNames={
    hose:'Vacuum hose',uv:'UV wand',notes:'Write a flask label',burette:'Burette',valve:'Stopcock',buret:'Receiver',sink:'Under spout',pan:'Balance pan',leafBack:'Return leaf',cabinet:'Return to shelf',tap:'Water on',drain:'Pour into sink',empty:'Empty into sink',tare:'Tare',unit:'Unit',
    rinse:'Rinse & dry',cloth:'Cloth',plate:'Stir plate',bar:'Add bar',motor:'Start',speed:'Speed',
    rod:'Glass rod',solidWaste:'Discard solid',pad:'Weighing paper',stand:'Scoop',salt:'Scoop salt',jar:'Salt jar'
  };
  for(const [id,spec] of Object.entries(G.specs))equipmentNames[id]=spec.name;
  for(const [key,label] of Object.entries(equipmentNames))buttons['glass:'+key]=label;
  const world=VisLab.world;
  let glass=world.glass,flowTime=performance.now(),motion=null;
  let focusGlass='',added=0;
  const glassName=id=>[G.specs[id].tag||G.specs[id].name.split(' · ')[0],glass.vessels[id].note].filter(Boolean).join(' · ');
  function residueLabel(v){
    return v.residueLeft<=.33?'Trace residue':v.residueLeft<=.7?'Light residue':'Residue';
  }
  function describeLiquid(v,id=focusGlass){
    if(id==='dryVial'&&v.solid&&!v.ml)return v.drySeconds>=IronLab.limits.oven?'Dried solid':v.drySeconds?'Partly dried':'Solid';
    if(v.leaves&&!v.ml)return Pigments.note(v);
    if(v.cake&&!v.ml)return 'Retained pulp';
    if(v.film)return G.volume(v)+' µL film';
    if(v.residue!=null&&!v.ml&&!v.solid)return 'Empty · '+residueLabel(v);
    const spec=G.specs[id],volume=G.volumeLabel(spec,v.ml);
    const composition=!VisLab.practice&&G.strength(v.solution);
    const content=composition?volume+' · '+composition:volume;
    const c=G.concentration(v);
    const concentration=c===null?'':' · '+(c<.0001?'<0.0001':Number(c.toPrecision(5)))+' g/L';
    if(v.solid){
      const mg=v.solid*1000;
      return (v.ml?content+concentration+' · ':'')+(mg<.001?'<0.001':Number(mg.toPrecision(4)))+' mg undissolved';
    }
    return content+concentration+(v.mixed?' · Mixed':'');
  }
  const glassTools=by('glass-tools'),readButton=by('read-level');
  let readingId='',eyeSlot='';
  function syncReader(id){
    const tube=id==='burette'&&buretteDocked();
    const v=tube?{slot:'burette'}:glass.vessels[id],spec=tube?{shape:'tube'}:G.specs[id];
    by('vis-read').hidden=true;
    if(!spec||spec.chl||spec.shape==='cell'||spec.shape==='beaker'||v.slot==='cabinet'||v.slot==='dryer'||bookOpen||probeScan||station){
      glassTools.hidden=true;readingId='';eyeSlot='';return;
    }
    if(id!==readingId||eyeSlot!==v.slot)eyeSlot='';
    glassTools.hidden=false;readingId=id;
    by('vis-read').hidden=!(VisLab.practice&&!world.ironRun&&!world.clockRun&&!world.chlRun&&eyeSlot==='table'&&id==='flask2'&&v.ml&&VisLab.run.meniscus?.ml!==v.ml);
    readButton.textContent=eyeSlot?'Back':'Eye level';
    readButton.setAttribute('aria-label',eyeSlot?'Back from eye level':'Eye level');
    readButton.setAttribute('aria-pressed',String(!!eyeSlot));
    labelButton.hidden=!!eyeSlot||spec.shape!=='flask'||tool.held||!!pendingNote;
    labelButton.textContent=v.note?'Edit label':'Label';
    by('fine-flow').hidden=v.slot!=='sink';
    by('fine-flow').setAttribute('aria-pressed',String(!!glass.fineFlow));
    by('invert-flask').hidden=!spec.profile||v.slot!=='hand'||!v.ml;
    by('invert-flask').disabled=motion?.source==='stopper';
    readButton.disabled=motion?.source==='stopper';
  }
  // The pad can be used before choosing a flask. Only an explicit
  // pending slip changes the next flask tap; it never occupies a hand.
  const labelButton=by('flask-label'),editor=by('note-editor'),input=by('note-text'),slip=by('pending-note');
  let pendingNote='',editing='';
  function cancelNote(){
    pendingNote='';slip.hidden=true;
  }
  function editNote(id='',draft){
    if(!inFree||bookOpen||probeScan||tool.held||heldStock()||carriedKit()||eyeSlot||editor.open)return;
    const hand=G.held(glass);
    if((id&&G.specs[id]?.shape!=='flask')||(hand&&hand!==id))return;
    editing=id;
    const v=glass.vessels[id];
    by('note-caption').textContent=id?'Flask label · '+(G.specs[id].tag||G.specs[id].nominal+' mL'):'Flask label';
    input.value=draft??v?.note??'';
    by('note-remove').hidden=!v?.note;
    by('note-attach').textContent=id?'Stick on':'Choose flask';
    by('note-attach').disabled=!G.noteText(input.value);
    editor.showModal();
    input.focus({preventScroll:true});input.select();
  }
  labelButton.onclick=()=>editNote(readingId);
  input.oninput=()=>{by('note-attach').disabled=!G.noteText(input.value);};
  editor.onkeydown=e=>e.stopPropagation();
  by('note-cancel').onclick=()=>editor.close();
  function applyNote(text){
    editor.close();
    cancelNote();
    if(editing)G.labelFlask(glass,editing,text);
    else if(text){
      pendingNote=text;
      slip.textContent='“'+text+'”  ×';
      slip.setAttribute('aria-label','Cancel label: '+text);
      slip.hidden=false;
    }
    draw();
  }
  by('note-remove').onclick=()=>applyNote('');
  editor.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const text=G.noteText(input.value);
    if(text)applyNote(text);
  };
  slip.onclick=()=>{cancelNote();draw();};
  function stickPending(id){
    if(!pendingNote)return false;
    const text=pendingNote;
    cancelNote();
    if(!inFree||bookOpen||tool.held||G.held(glass)||heldStock()||carriedKit()||
       G.specs[id]?.shape!=='flask'||!equipmentMarkers().includes('glass:'+id))return false;
    if(glass.vessels[id].note)editNote(id,text);
    else G.labelFlask(glass,id,text);
    focusGlass=id;added=0;draw();
    return true;
  }
  function leaveEyeLevel(){
    if(!eyeSlot)return;
    eyeSlot='';syncReader(readingId);emit();
  }
  readButton.onclick=()=>{
    if(!inFree||!readingId||motion&&performance.now()<motion.start+motion.duration)return;
    if(eyeSlot)return leaveEyeLevel();
    eyeSlot=readingId==='burette'?'burette':glass.vessels[readingId].slot;toolMessage='';
    syncReader(readingId);emit();
  };
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!document.querySelector('dialog[open]'))leaveEyeLevel();
  });
  by('fine-flow').onclick=()=>{
    if(!inFree||glass.vessels[readingId]?.slot!=='sink')return;
    settleWater();glass.fineFlow=!glass.fineFlow;syncReader(readingId);draw();
  };
  by('invert-flask').onclick=()=>{
    if(!inFree||bookOpen||probeScan||motion&&performance.now()<motion.start+motion.duration)return;
    const id=G.held(glass);
    if(!G.specs[id]?.profile||!glass.vessels[id].ml)return;
    eyeSlot='';mixGlass(id,true);
  };
  function toggleTap(){
    glass.running=!glass.running;
    LabSound.play(glass.running?'tap-open':'tap-close');
  }
  let motorWake;
  const buretteVolume=b=>(Math.round(G.volume(b)/10)/100).toFixed(2);
  const buretteLabel=b=>'Burette · '+buretteVolume(b)+' / 50 mL'+(b.ml?' · '+F.liquidName(b.solution):'');
  function meter(){
    const b=glass.burette;
    if(toolMessage.startsWith('Burette · ')){
      toolMessage=buretteLabel(b);
      if(by('tool-feedback').textContent!==toolMessage)by('tool-feedback').textContent=toolMessage;
    }
    const text=(b.open?'Open':'Closed')+' · '+buretteVolume(b)+' mL left';
    const key=markers['glass:valve'];
    if(key.textContent!==text){
      key.textContent=text;
      key.setAttribute('aria-label','Stopcock · '+text);
    }
  }
  const ironTick=IronLab.timeline(),passage=by('lab-passage');
  const runningIron=()=>inFree&&VisLab.practice&&(world.ironRun||world.clockRun||world.chlRun);
  const progress=by('dry-progress');
  let ironInterval,lastSave=0;
  function tickIron(now,nextRate){
    if(ironTick(glass,inFree&&!document.hidden&&passage.hidden?world:null,now,nextRate))
      by('iron-alarm').textContent='Timer · Time up';
  }
  function showIronTime(){
    const c=IronLab.benchClock(world),left=IronLab.remaining(c);
    const now=by('lab-now'),dial=by('iron-timer');
    if(now)now.textContent=IronLab.labTime(IronLab.timerSeconds(c));
    if(dial)dial.textContent=left===null?'Off':left?IronLab.time(left):'Time up';
    const bay=IronLab.exposure(glass.vessels.dryVial);
    progress.toggleAttribute('data-cooler',glass.vessels.dryVial.slot==='cooler');
    progress.hidden=!bay;
    if(bay){
      const title=bay.name+' · '+bay.state;
      const value=IronLab.time(bay.seconds)+' / '+bay.goal+' · '+c.rate+'×';
      if(progress.firstElementChild.textContent!==title)progress.firstElementChild.textContent=title;
      if(progress.children[1].textContent!==value)progress.children[1].textContent=value;
      progress.lastElementChild.value=bay.seconds/bay.target;
    }
  }
  function skipTime(){
    const input=by('station').querySelector('[data-lab-jump]');
    if(!inFree||station!=='timer'||!passage.hidden||document.hidden||!input?.reportValidity())return;
    const seconds=input.valueAsNumber*60;
    const now=performance.now(),clock=world.clock;
    tickIron(now);
    const from=IronLab.timerSeconds(clock);
    // Commit once, then display the transition. Disconnect the time origin
    // until it is over, including on visibility changes or intervening draws.
    ironTick(glass,null,now);
    const due=IronLab.elapse(glass,clock,seconds);
    const message='+'+input.valueAsNumber+' lab min'+(due?' · Time up':'');
    passage.hidden=false;
    const digits=passage.querySelector('strong'),still=reduced(),duration=still?350:850;
    passage.querySelector('span').textContent=message;
    const when=IronLab.labTime(IronLab.timerSeconds(clock));
    by('iron-alarm').textContent=message+' · '+when;
    VisLab.saveBench();showIronTime();
    window.dispatchEvent(new Event('iron-tick'));
    function roll(t){
      if(passage.hidden)return;
      const x=still?1:Math.max(0,Math.min(1,(t-now)/(duration*.76)));
      digits.textContent=x===1?when:IronLab.labTime(from+seconds*x*x*(3-2*x));
      if(x<1)requestAnimationFrame(roll);
    }
    roll(now);
    setTimeout(()=>{
      passage.hidden=true;
      tickIron(performance.now());
    },duration);
  }
  by('station').addEventListener('input',e=>{
    if(!inFree||e.target.id!=='lab-rate')return;
    tickIron(performance.now(),e.target.valueAsNumber);
    if(!passage.hidden)world.clock.rate=e.target.valueAsNumber; // no active timeline during a skip
    by('lab-multiplier').textContent=world.clock.rate+'×';
    showIronTime();window.dispatchEvent(new Event('iron-tick'));
  });
  by('station').addEventListener('change',e=>{
    if(inFree&&e.target.id==='lab-rate')VisLab.saveBench();
  });
  function syncIronClock(){
    tickIron(performance.now());
    if(!inFree){
      by('pigment-tools').hidden=true;
      progress.hidden=true;
      if(ironInterval)VisLab.saveBench();
      clearInterval(ironInterval);ironInterval=null;
      by('iron-alarm').textContent='';
      return;
    }
    showIronTime();
    if(!ironInterval)ironInterval=setInterval(()=>{
      if(document.hidden||!inFree)return;
      const now=performance.now();
      tickIron(now);showIronTime();
      if(!by('pigment-tools').hidden)updatePigmentTools();
      if(world.clockRun){
        const count=world.clockRun.records.length;
        ClockLab.observe(world);
        if(world.clockRun.records.length!==count)drawFree();
      }
      window.dispatchEvent(new Event('iron-tick'));
      if(now-lastSave>3000){VisLab.saveBench();lastSave=now;}
    },250);
  }
  function suspendIron(){
    if(!inFree)return;
    const now=performance.now();
    ironTick(glass,world,now);
    ironTick(glass,null,now);
    VisLab.saveBench();
  }
  window.addEventListener('pagehide',suspendIron);
  let wasDocked=true;
  function settleWater(){
    const now=performance.now();
    // Never deliver the elapsed time spent carrying a stand, even if the
    // scene stopped rendering while the player stood still.
    if(inFree)tickIron(now);
    const docked=buretteDocked(),continuous=wasDocked&&docked;
    wasDocked=docked;
    if(continuous&&inFree&&glass.burette?.open&&!document.hidden&&
       !(motion?.destination==='burette'&&now<motion.start+motion.duration)){
      if(G.dispense(glass,(now-flowTime)/1000)){
        meter();
        const id=G.at(glass,'buret');
        if(by('equipment-status').dataset.outlet===id)
          by('equipment-status').textContent=glassName(id)+' · '+describeLiquid(glass.vessels[id],id);
      }
    }
    if(inFree&&G.spin(glass,(now-flowTime)/1000))queueMicrotask(()=>{if(inFree)draw();});
    if(inFree&&glass.running){
      G.advance(glass,(now-flowTime)/1000);
      const status=by('equipment-status');
      if(status.dataset.filling&&glass.vessels[status.dataset.filling]?.slot==='sink'){
        const id=status.dataset.filling;
        const text=glassName(id)+' · '+describeLiquid(glass.vessels[id],id);
        if(status.textContent!==text)status.textContent=text;
      }
    }
    flowTime=now;
  }
  document.addEventListener('visibilitychange',()=>{
    flowTime=performance.now();
    if(document.hidden)suspendIron();else tickIron(flowTime);
  });
  // Physical state belongs to the movable flask, including in an
  // unassigned room or after restoring the same bench.
  function vacuum(key){
    const v=glass.vessels.filter;
    if(!inFree||bookOpen||G.held(glass)||tool.held||heldStock()||carriedKit()||!hoseReach(v))return;
    if(motion?.source==='bulb')return;
    if(key==='hose'){
      if(v.hose)delete v.hose;else v.hose=true;
      if(motion?.source==='vacuum')motion=null;
    }else{
      if(!v.hose||motion&&performance.now()<motion.start+motion.duration||
         !Pigments.operate(world,'filter','vacuum',G))return;
      if(!reduced()){
        const run=motion={source:'vacuum',destination:'filter',amount:0,start:performance.now(),duration:1160};
        setTimeout(()=>{if(motion===run){motion=null;draw();}},run.duration);
      }
    }
    focusGlass='filter';station='';toolMessage='';
    LabSound.play('glass-rest');draw();
  }
  function updatePigmentTools(){
    const b=by('pigment-tools'),v=glass.vessels[focusGlass];
    const choices=inFree&&!bookOpen&&!station&&!tool.held&&!G.held(glass)&&!heldStock()&&!carriedKit()&&
      v&&['table','pan'].includes(v.slot)?Pigments.actions(focusGlass,v):[];
    if(focusGlass==='filter'&&choices.length){
      if(!hoseReach(v)||!v.hose||!v.ml)choices.length=0;
      if(hoseReach(v))choices.push(['hose',v.hose?'Disconnect hose':'Connect hose']);
    }
    const bulb=G.bulbDraw(glass,focusGlass);
    if(bulb&&inFree&&!bookOpen&&!station&&!tool.held&&!heldStock()&&!carriedKit()&&
       (!motion||performance.now()>=motion.start+motion.duration))
      choices.push(['bulb','Transfer pipet → '+G.specs[bulb.to].name]);
    b.hidden=!choices.length;
    if(b.hidden)return;
    const key=JSON.stringify(choices);
    if(b.dataset.keys!==key){
      b.dataset.keys=key;
      b.innerHTML='<output></output>'+choices.map(([k,title])=>'<button data-op="'+k+'">'+title+'</button>').join('');
    }
    b.firstElementChild.textContent=Pigments.note(v);
  }
  by('pigment-tools').onclick=e=>{
    if(!inFree||bookOpen||tool.held||G.held(glass)||heldStock()||carriedKit())return;
    if(e.target.dataset.op==='bulb'){
      if(motion&&performance.now()<motion.start+motion.duration)return;
      const stroke=G.bulbTransfer(glass,focusGlass);
      if(!stroke)return;
      if(!reduced()){
        const run=motion={source:'bulb',...stroke,destination:stroke.to,amount:0,start:performance.now(),duration:1960};
        setTimeout(()=>{if(motion===run){motion=null;draw();}},run.duration);
      }
      LabSound.play('glass-rest');toolMessage='';return draw();
    }
    if(focusGlass==='filter'&&['hose','vacuum'].includes(e.target.dataset.op))return vacuum(e.target.dataset.op);
    if(Pigments.operate(world,focusGlass,e.target.dataset.op,G)){
      LabSound.play('glass-rest');draw();
    }
  };
  function equipmentMarkers(){
    const hand=G.held(glass),source=glass.vessels[hand];
    if(heldStock()==='Spinach'){
      const targets=['glass:tare','glass:unit'];
      if(glass.paper==='pan'&&!glass.solid)targets.push('glass:pan','glass:leafBack');
      if(['pan','table'].includes(glass.vessels.mortar.slot))targets.push('glass:mortar');
      return targets;
    }
    const wide=['room','service'].includes(view)||walking;
    const ids=hand||tool.held?[]:['uv'];
    if(wide&&!hand&&!tool.held&&hoseReach(glass.vessels.filter))ids.push('hose');
    if(wide||view==='sink'){
      ids.push('tap');
      if(source&&!G.at(glass,'sink'))ids.push('sink');
      if(source?.ml)ids.push('drain');
      const placed=G.at(glass,'sink');
      if(placed&&!hand&&!tool.held&&glass.vessels[placed].ml)ids.push('empty');
      if(!tool.held){
        if(!hand||hand==='cloth')ids.push('cloth');
        if(source||!hand&&placed)ids.push('rinse');
      }
    }
    if(wide||view==='pan'){
      ids.push('tare','unit');
      if(!tool.held){
        if(!G.at(glass,'plate')){
          if(!hand||G.specs[hand]?.shape==='beaker')ids.push('plate');
        }else if(!hand){
          if(!glass.magnet.on)ids.push('bar');
          if(glass.magnet.bar)ids.push('motor','speed');
        }
        if(!hand||hand==='jar')ids.push('jar');
        if(!hand||hand==='scoop')ids.push('stand');
        if(!hand||hand==='rod')ids.push('rod');
        if(!hand&&glass.paper==='pad'||hand==='paper')ids.push('pad');
        if(hand==='paper'&&(glass.solid||glass.paperLeaves)||hand==='scoop'&&glass.dose||(source?.solid||source?.cake||source?.leaves)&&!source.ml)ids.push('solidWaste');
        if(hand==='scoop'&&!glass.dose)ids.push('salt');
        if(G.panFree(glass)&&(source||hand==='paper')||
           glass.paper==='pan'&&(!hand||hand==='jar'||hand==='scoop'&&glass.dose))ids.push('pan');
      }
    }
    if((wide||view==='cabinet')&&!tool.held&&(!hand||G.specs[hand]?.shape==='flask'))ids.push('notes');
    if((wide||view==='cabinet')&&source&&!source.ml&&!source.solid)ids.push('cabinet');
    for(const [id,v] of Object.entries(glass.vessels)){
      if(['oven','cooler'].includes(v.slot)||v.slot==='vis'||v.slot==='hand'||!wide&&view!==v.slot)continue;
      if(v.slot==='dryer'&&(hand||tool.held||motion?.source==='wash'))continue;
      if(!hand||hand==='rod'&&G.canStir(v,id)||G.acceptsSolid(glass,id)||source?.ml&&v.ml<G.specs[id].capacity)ids.push(id);
    }
    if(hand==='jar')return ids.concat('valve').filter(k=>k==='jar'||k==='valve'||k==='unit'||k==='tare'||G.acceptsSolid(glass,k)).map(k=>'glass:'+k);
    const regular=FreeBenchUI.markers(walking?'room':view,tool,sandbox,!hand&&available('probe'));
    if(!walking&&['cabinet','sink','pan'].includes(view))regular.length=0;
    if(source?.ml)regular.push('rack:control','rack:spike','vials:control','vials:spike');
    if(hand==='cloth')return ['glass:cloth','glass:tare','glass:unit','glass:valve'];
    ids.push('valve','burette');
    if(source&&G.specs[hand].shape!=='cell'&&!G.at(glass,'buret'))ids.push('buret');
    if(!hand&&!tool.held&&regular.includes('pipette'))regular.push('pipette:2');
    return [...regular.filter(id=>id!=='pipette'||!hand),...ids.map(id=>'glass:'+id)];
  }
  // The 3D view acknowledges contact on the frame the move reaches its
  // support. Keep the audio-only fallback usable without WebGL.
  function landing(id){
    if(by('stage').classList.contains('no-3d'))LabSound.play(id==='paper'?'paper-rest':'glass-rest');
    else window.afterHoursEquipmentGuide?.landing?.(glass,id);
  }
  function animateEquipment(source,destination,amount,dipped=false,powder=false,leaves=false,draining=null){
    if(amount>0){
      const duration=leaves?820:source==='bottle'?560:dipped?470:destination==='salt'?760:1250,instant=reduced();
      if(!instant){
        motion={source,destination,amount,dipped,powder,leaves,draining,start:performance.now(),duration};
        if(leaves||source==='bottle'||source==='jar'||source==='paper'&&glass.vessels[destination]){
          const pour=motion;
          setTimeout(()=>{if(motion===pour){motion=null;draw();}},duration);
        }
      }
      // The stream starts at 28% of the reach. The scoop turns halfway through.
      const cue=leaves?'paper-rest':powder||destination==='solidWaste'?'grains':source==='scoop'&&destination==='salt'?'scoop':
        source==='paper'||source==='jar'||source==='scoop'?'grains':'pour';
      const phase=source==='bottle'?0:dipped?.26:cue==='pour'?.28:source==='paper'?.35:.45;
      LabSound.play(cue,instant?0:duration*phase/1000);
    }
    draw();
  }
  const amountInput=by('scoop-amount'),amountText=by('scoop-value');
  function showAmount(grams){
    const value=G.estimate(grams);
    amountText.textContent=value;
    amountInput.setAttribute('aria-valuetext',value);
  }
  amountInput.oninput=()=>showAmount(+amountInput.value);
  // Keep keyboard control practical even with a four-place range step.
  amountInput.addEventListener('keydown',e=>{
    if(!/^Arrow(Left|Right|Down|Up)$/.test(e.key)||e.metaKey||e.ctrlKey||e.altKey)return;
    e.preventDefault();
    const step=e.shiftKey?10:1;
    if(e.key==='ArrowLeft'||e.key==='ArrowDown')amountInput.stepDown(step);
    else amountInput.stepUp(step);
    showAmount(+amountInput.value);
  });
  const scoopControls=by('scoop-adjust');
  function shakeBack(){
    const pinch=G.pinch(glass);
    if(!inFree||bookOpen||probeScan||tool.held||
       motion&&performance.now()<motion.start+motion.duration||!G.balance(glass,'shake'))return false;
    // The pointer already placed the spoon. Only the released grains need
    // to continue moving, so the next stroke needn't wait for a tool job.
    toolMessage='';
    LabSound.play('grains');
    draw();
    return pinch;
  }
  scoopControls.addEventListener('keydown',e=>{
    if(e.key!=='-'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!glass.dose)return;
    e.preventDefault();
    const pinch=shakeBack();
    if(pinch)scoopControls.dispatchEvent(new CustomEvent('pinch-returned',{detail:pinch}));
  });
  function mixGlass(id,invert=false){
    const v=glass.vessels[id];
    if(!invert&&(!G.canStir(v,id)||!v.ml||!v.solid&&!G.needsMix(v)&&!ClockLab.present(v.solution)))return draw();
    const action=motion={remaining:v.ml?G.equilibrium(v).solid:0,source:invert?'stopper':'rod',destination:id,amount:0,start:performance.now(),duration:invert?1860:1540};
    function finish(){
      // Leaving Lab or resetting cancels the pending stir, never its mass.
      if(action!==motion||!inFree)return;
      if(invert)G.invert(glass,id);else G.stir(glass,id);
      motion=null;draw();
    }
    if(reduced()||by('stage').classList.contains('no-3d'))return finish();
    setTimeout(finish,action.duration);
    draw();
  }
  function useEquipment(key,dragGrams,holdMs){
    settleWater();
    const hand=G.held(glass);
    const carriedDose=glass.dose;
    const leafReading=key==='pan'&&glass.paperLeaves?G.reading(glass):null;
    added=0;
    if(key==='cloth'){
      if(!tool.held&&G.cloth(glass)){station='';focusGlass='';}
      return draw();
    }
    if(key==='rinse'){
      const id=G.rinse(glass);
      if(!id){toolMessage='';washStatus=G.at(glass,'dryer')?'Drying rack occupied':'Vessel still contains sample';return draw();}
      station='';focusGlass='';
      const action=motion={source:'wash',destination:id,amount:0,start:performance.now(),duration:2400};
      LabSound.play('pour',reduced()?0:.55);
      function finish(){
        if(action!==motion||!inFree)return;
        G.finishRinse(glass,id);
        motion=null;draw();
      }
      if(reduced())return finish();
      setTimeout(finish,action.duration);
      return draw();
    }
    if(['bar','motor','speed'].includes(key)){
      station='';focusGlass=G.at(glass,'plate');
      if(!G.motor(glass,key))toolMessage='No liquid';
      return draw();
    }
    if(key==='plate'&&!hand){
      toolMessage='Stir plate · Empty';
      return draw();
    }
    if(key==='valve'){
      glass.burette.open=!glass.burette.open;
      focusGlass=G.at(glass,'buret')||'';station='';
      return draw();
    }
    if(key==='burette'){
      station='';focusGlass='burette';
      if(glass.vessels[hand]?.ml){
        const amount=G.pour(glass,'burette');
        if(amount)return animateEquipment(hand,'burette',amount);
      }
      toolMessage=buretteLabel(glass.burette);
      return draw();
    }
    if(glass.vessels[key])focusGlass=key;
    else if(key==='tap')focusGlass=G.at(glass,'sink')||'';
    else if(key==='empty')focusGlass=G.at(glass,'sink')||'';
    else if(key==='sink'||key==='pan'||key==='plate'||key==='buret')focusGlass=glass.vessels[hand]?hand:'';
    else if(key!=='rod')focusGlass='';
    if(hand==='jar'&&key!=='jar'&&key!=='tare'){
      if(!G.acceptsSolid(glass,key))return draw();
      added=G.tipJar(glass,key,holdMs);
      return animateEquipment(hand,key,added);
    }
    if(hand==='rod'&&glass.vessels[key])return mixGlass(key);
    if(key==='solidWaste'){
      const leafy=hand==='paper'&&!!glass.paperLeaves;
      return animateEquipment(hand,key,G.discardSolid(glass),false,false,leafy);
    }
    if(hand==='paper'&&glass.vessels[key]){
      station='';
      const measured=glass.yellowPaper||0,leafy=!!glass.paperLeaves;
      const amount=G.tipPaper(glass,key);
      if(amount&&VisLab.pending&&measured){
        world.transfer=+(world.transfer+measured).toFixed(10);world.beaker=key;
        world.events.push({id:'weigh',grams:measured,vessel:key});
      }
      added=leafy?0:amount;
      if(leafy&&amount)focusGlass=key;
      return animateEquipment(hand,key,amount,false,false,leafy);
    }
    if(key==='empty'){
      const id=G.at(glass,'sink');
      const amount=glass.vessels[id].ml;
      G.empty(glass);
      return animateEquipment(id,'drain',amount);
    }
    if(key==='tap')toggleTap();
    else if(key==='tare'){
      G.tare(glass);
      LabSound.play('tare');
    }else if(key==='drain'||glass.vessels[key]&&hand){
      const v=glass.vessels[hand];
      const draining=hand==='separator'&&v.vents&&v.rest>=120&&v.solution?.heptane
        ?{organic:v.solution.heptane/1000,pigment:v.solution.pigment}:null;
      return animateEquipment(hand,key,G.pour(glass,key),false,false,false,draining);
    }else if(glass.vessels[key]){
      if(G.move(glass,key,'hand',tool.held))LabSound.stopContact('glass-rest');
    }else if(glass.vessels[hand]){
      if(G.move(glass,hand,key))landing(hand);
    }else if(key==='salt'&&VisBench.atBalance(world)?VisBench.scoop(world,dragGrams):
      G.balance(glass,key,tool.held,dragGrams??+amountInput.value)){
      station='';
      if(key==='pan'&&!hand){
        ClockLab.weighing(world);
        if(glass.paperLeaves&&world.chlRun&&glass.paper==='hand'){
          world.chlRun.weighings.push(leafReading);
        }
      }
      if(hand==='scoop'&&key!=='stand'){
        if(dragGrams&&!VisLab.practice)amountInput.value=String(dragGrams);
        return animateEquipment(hand,key,carriedDose||glass.dose,!!dragGrams);
      }
      if(hand==='paper'){
        landing('paper');
        if(VisLab.practice&&glass.vessels[VisLab.run.beaker]?.solid)focusGlass=VisLab.run.beaker;
      }
      else if(!hand&&glass.paper==='hand')LabSound.stopContact('paper-rest');
    }
    draw();
  }
  const entry=LabCourseCore.entry(location.search), one=DayOneBench;
  const createRun=(mode,id)=>id===1?one.create(mode):AfterRun.create(mode);
  let s=createRun('guided',entry.day.id),view=entry.free?'calendar':entry.view,job=null,station='',step=100,tab='intro',feedback='',lastLog=-1,lastPairCount=-1;
  let walking=false,cameraReset=0,probeScan=null,probeWake=null;
  let forecastRound=0,forecastDirty=false;
  const PROBE_SCAN_MS=1650;
  let tool=AfterRun.pipette(),deskOpen=false,bookOpen=false,bookFocus=null,bookDismissTimer=null,toolMessage='';
  const F=FreeBench;
  let methods=false;
  let sandbox=world.sandbox??F.create(),freeTool=world.tool,freeStep=1,inFree=false,parked=null,freeBookStamp='';
  if(!world.sandbox){
    sandbox.waste=world.waste||0;
    if(!VisLab.pending)freeTool=world.tool=AfterRun.pipette();
  }
  world.sandbox=sandbox;
  F.initPipettes(freeTool);
  const freeLabel={timer:'Timer','rack:control':'Tube 1','rack:spike':'Tube 2','vials:control':'Vial 1','vials:spike':'Vial 2','probe':'Probe'};
  function switchMode(mode,toCalendar=false){
    if(probeScan||(!inFree&&mode==='guided')||(inFree&&mode==='lab'))return;
    settleWater();
    probeMenu.enable(mode==='lab');
    if(mode==='lab'){
      stopReplay();
      parked={view,station,deskOpen,tab,bookOpen,tool,toolMessage,feedback,terminal:window.labCourse?.snapshot().terminalOpen};
      if(parked.terminal)window.labCourse.closeTerminal();
      if(bookOpen)lowerBook(false);
      if(deskOpen)LessonBench.closePaper();
      freeBookStamp='';
      inFree=true;tool=freeTool;view='room';station='';deskOpen=false;
      toolMessage='';feedback='';job=null;
    }else{
      if(bookOpen)lowerBook(false);
      by('equipment-status').hidden=by('scoop-adjust').hidden=true;
      by('set-pipette').disabled=false;
      glassTools.hidden=true;readingId='';eyeSlot='';
      clearTimeout(motorWake);glass.magnet.on=false;
      delete world.scanning;VisLab.leavePractice();methods=false;by('vis-read').hidden=true;
      motion=null;inFree=false;syncIronClock();
      ({view,station,deskOpen,tab,tool,toolMessage,feedback}=parked);
      if(toCalendar){view='calendar';station='';deskOpen=false;}
      job=null;lastLog=-1;
      for(const id of Object.keys(freeLabel)){
        markers[id].textContent=buttons[id];markers[id].removeAttribute('aria-label');
      }
    }
    by('book-in-view').setAttribute('aria-label',inFree?'Open notebook':'Pick up notebook from below the bench');
    walking=false;cameraReset++;
    if(!inFree&&!toCalendar&&parked.terminal){window.labCourse.openTerminal();return;}
    if(!inFree&&!toCalendar&&parked.bookOpen){openBook(parked.tab);return;}
    draw();
  }
  let hoseReach=()=>false,carriedKit=()=>null,available=()=>true,heldStock=()=>null,buretteDocked=()=>true,transitStock=()=>null;
  // Station panels can address another device (waste, pipette or scanner).
  // Guard those routes as well as the model and its marker.
  function needs(op,arg){
    if(op==='free-empty')return 'waste';
    if(op==='dropTool')return 'pipette';
    if(op==='free-open'||op==='hit')return arg;
    return station;
  }
  function freePicture(){
    const practical=world;
    return {view,cameraReset,recreate:VisLab.practice,ironClock:world.clock,practical,course:window.labCourse?.snapshot()??null,lessonDisplay:null,
      job,scan:probeScan,clock:sandbox.clock,started:keys.some(k=>sandbox.tube[k].live),read:null,bookOpen,deskOpen:false,tool:{...tool},
      tubes:Object.fromEntries(keys.map(k=>[k,sandbox.vial[k].volume?{...sandbox.vial[k]}:null])),
      bases:Object.fromEntries(keys.map(k=>[k,{A:sandbox.tube[k].volume,B:0,solvent:0}])),
      removed:{control:0,spike:0},waste:sandbox.waste,collection:sandbox.lastCollection?.volume??0,selected:station,markerIds:equipmentMarkers(),
      glass,motion,readable:readingId,eyeLevel:eyeSlot?readingId:'',free:F.display(sandbox,available('vials'))};
  }
  function panelOpen(part){
    station=part;
  }
  function practicalHit(part,grams){
    const run=world;
    const hand=G.held(glass),id=part.slice(6),v=glass.vessels[id];
    station='';toolMessage='';
    const report=text=>{toolMessage=text;draw();return true;};
    if(part.startsWith('dry:')){
      settleWater();
      if(IronLab.station(run,part.slice(4))){
        focusGlass=G.held(glass)?'dryVial':'';added=0;LabSound.play(G.held(glass)?'kit-move':'glass-rest');
      }
      return report('');
    }
    if(run.scanning&&part.startsWith('vis:'))return true;
    if(part.startsWith('vis:')){
      const action=part.slice(4);
      if(tool.held)return true;
      if(action==='insert'){
        const error=VisBench.seat(run);
        if(!error){LabSound.play('glass-rest');focusGlass='';}
        run.instrument=error;
        return report('');
      }
      if(hand)return true;
      if(action==='cell'){
        if(VisBench.eject(run))focusGlass='cell';
        return report('');
      }
      if(action==='405'||action==='500'){
        run.instrument=VisBench.scan(run,+action);
        return report('');
      }
      if(!run.inserted){run.instrument='No cell';return report('');}
      run.scanning=performance.now();LabSound.play('probe-scan');draw();
      const finish=()=>{
        if(!inFree||!run.scanning)return;
        delete run.scanning;run.instrument=VisBench.scan(run);
        if(!run.instrument)VisLab.fileAttempt();
        draw();
      };
      if(reduced())finish();else setTimeout(finish,940);
      return true;
    }
    if(!part.startsWith('glass:')&&!part.startsWith('reagent:'))return false;
    if(v?.slot==='vis')return true;
    if(tool.held&&(part.startsWith('reagent:')||v&&VisLab.pending)){
      const source=part.startsWith('reagent:')?part.slice(8):id;
      const drawLiquid=!tool.load,q=tool.load?.volume||tool.volume;
      const pigment=tool.load?.pigment||(!tool.load&&v?.solution?.pigment);
      const problem=VisBench.pipette(run,source);
      if(problem)return report(problem);
      toolJob(!v?'aspirate':drawLiquid?'aspirateSample':'transfer',
        {glassId:v?id:null,volume:q,reagent:'solvent',pigment,bottle:v?null:VisBench.staged(run,source)});
      return report(q+(drawLiquid?' µL loaded':' µL added'));
    }
    if(!part.startsWith('glass:'))return true;
    if(id==='salt'&&VisBench.atBalance(run)&&!grams)return true;
    if(hand==='flask2'&&v&&VisLab.pending)VisBench.sampleSource(run);
    return false;
  }
  let washStatus='';
  function freeHit(part,dragGrams,holdMs){
    washStatus='';
    if(part==='glass:hose')return vacuum('hose');
    if(part==='glass:notes'){editNote(G.held(glass)||'',pendingNote||undefined);return;}
    if(stickPending(part.startsWith('glass:')?part.slice(6):''))return;
    // Reading a different unit must never interrupt a transfer or retare.
    if(['glass:valve','glass:buret','glass:burette'].includes(part)&&!buretteDocked())return;
    if(part==='glass:valve'){
      toolMessage='';return useEquipment('valve');
    }
    if(part==='glass:tare'){
      settleWater();G.tare(glass);LabSound.play('tare');toolMessage='';return draw();
    }
    if(part==='glass:unit'){
      G.cycleUnit(glass);
      return draw();
    }
    if(motion?.source==='bulb'||motion?.source==='bottle'||motion?.source==='jar'||motion?.source==='wash'||motion?.source==='stopper'||motion?.source==='rod'||motion?.source==='paper'&&glass.vessels[motion.destination]){
      if(part==='glass:tap'){
        settleWater();toggleTap();draw();
      }
      return;
    }
    if(motion&&performance.now()<motion.start+motion.duration*.75){
      if(part==='glass:tap')useEquipment('tap');
      return;
    }
    motion=null;
    if(practicalHit(part,dragGrams))return;
    if(part.startsWith('glass:')){
      toolMessage='';
      const id=part.slice(6),v=glass.vessels[id];
      if(!equipmentMarkers().includes(part))return;
      if(tool.held&&v){
        station='';
        settleWater();
        const name=G.specs[id].name.split(' · ')[0],q=tool.load?.volume??tool.volume;
        const result=F.pipetteGlass(sandbox,tool,glass,id);
        if(result){
          const {draw:pull,load}=result;
          toolJob(pull?'aspirateSample':'transfer',{glassId:id,volume:q,reagent:load.reagent,pigment:load.pigment});
          focusGlass=id;added=0;
          toolMessage=pull?F.liquidName(load)+' · '+q+' μL loaded':name+' · '+q+' μL added';
          if(G.concentration(v)!==null||G.specs[id].profile)toolMessage+=' · '+describeLiquid(v,id);
        }else if(tool.load)toolMessage='Not enough room · '+q+' μL left in tip.';
        else toolMessage=v.ml?name+' only holds '+G.volume(v)+' μL.':name+' is empty.';
        draw();
      }else useEquipment(id,dragGrams,holdMs);
      return;
    }
    const hand=G.held(glass);
    if(hand==='cloth'||part.startsWith('pipette')&&hand)return;
    if(glass.vessels[hand]?.ml&&/^(rack:(control|spike)|vials:(control|spike)|waste)$/.test(part)){
      const liquid=F.liquidName(glass.vessels[hand].solution);
      const amount=G.pour(glass,part,(id,ul,load)=>F.addLiquid(sandbox,id,ul,load));
      if(part==='waste'&&VisLab.practice)VisLab.run.waste=sandbox.waste;
      if(part==='waste'&&sandbox.waste===F.capacity.waste){
        toolMessage=glass.vessels[hand].ml?'Waste jar full · Excess retained.':'Waste jar full.';
        if(!amount)panelOpen('waste');
      }else if(!amount)toolMessage=glass.vessels[hand].ml<.001?'Less than 1 μL left.':'No room for another μL.';
      else toolMessage=Math.round(amount*1000)+' μL of '+liquid+' added';
      return animateEquipment(hand,part,amount);
    }
    if(part==='desk'||part==='stock:ref')return;
    if(part==='calendar'){switchMode('guided',true);return;}
    const [zone,key]=part.split(':');
    if(zone==='dial'){turnDial(50);return;}
    feedback='';toolMessage='';
    if(zone==='probe'){
      if(tool.held||hand)return;
      station='';
      if(key==='scan')return freeRead();
      draw();
      return probeMenu.toggle(sandbox.probe.mode);
    }else if(zone==='pipette'){
      if(F.liftPipette(tool,key==='2'?1:0)){
        toolJob('lift');
        if(tool.load)toolMessage=F.liquidName(tool.load)+' · '+tool.load.volume+' μL loaded';
      }
      station='';
    }else if(zone==='stock'&&Object.hasOwn(F.stores,key)){
      station='';
      if(!tool.held)panelOpen(part);
      else if(F.stock(sandbox,tool,key)){
        toolJob('aspirate',{reagent:key,volume:tool.volume});
        toolMessage=F.stores[key]+' · '+tool.volume+' μL loaded';
      }else toolMessage='Pipette tip already loaded.';
    }else if((zone==='rack'||zone==='vials')&&keys.includes(key)){
      const kind=zone==='rack'?'tube':'vial',name=F.names[kind][key],v=sandbox[kind][key];
      if(!tool.held&&!hand&&kind==='vial'&&sandbox.probe.mode&&available('probe')){
        F.selectVial(sandbox,key);
        station='';
      }else if(!tool.held)panelOpen(part);
      else{
        station='';
        if(tool.load){
          const load=tool.load;
          if(F.add(sandbox,tool,kind,key)){
            toolJob(kind==='tube'?'transfer':'depositSample',{...load,key,previousVolume:v.volume-load.volume});
            toolMessage=name+' · '+v.volume+' μL total';
          }else toolMessage=name+' holds at most '+F.capacity[kind]+' μL.';
        }else if(F.take(sandbox,tool,kind,key)){
          toolJob('aspirateSample',{...tool.load,key,vial:kind==='vial'});
          toolMessage=name+' · '+tool.load.volume+' μL loaded';
        }else toolMessage=v.volume?name+' only holds '+v.volume+' μL.':name+' is empty.';
      }
    }else if(zone==='waste'){
      const disposed=F.discard(sandbox,tool);
      if(tool.held){
        station='';
        if(disposed)toolJob('discard',disposed);
        toolMessage=disposed?'Discarded '+disposed.volume+' μL into waste.':'No liquid in the tip.';
        if(tool.load){
          toolMessage='Waste jar full · '+tool.load.volume+' μL left in tip.';
          if(!disposed)panelOpen('waste');
        }
      }else panelOpen('waste');
    }else panelOpen(part);
    draw();
  }
  function freeRead(){
    const run=sandbox, request=available('vials')&&F.prepareScan(run);
    if(!request)return draw();
    LabSound.play('probe-scan');
    const commit=()=>{
      probeScan=null;probeWake=null;
      if(F.scan(run,request))toolJob('read');
      draw();
    };
    if(reduced()||by('stage').classList.contains('no-3d')){commit();return;}
    const ref={at:performance.now(),duration:PROBE_SCAN_MS,clock:run.clock,keys:[request.key]};
    probeScan=ref;draw();
    probeWake=setTimeout(()=>{if(probeScan===ref&&run===sandbox)commit();},ref.duration);
  }
  function freeOperate(op,key){
    if(!available(needs(op,key)))return;
    feedback='';
    if(op==='dropTool'){
      if(F.parkPipette(tool)){station='';toolJob('lower');toolMessage='';}
    }else if(op==='free-open')panelOpen(key);
    else if(op==='free-mix'){
      const targets=key==='both'?keys:[key];
      if(targets.every(k=>sandbox.tube[k]?.volume)){
        targets.forEach(k=>F.mix(sandbox,k));toolJob('mix',{keys:targets});
      }
    }else if(op==='free-quench'){
      if(F.quench(sandbox,key))toolJob('quench',{key});
    }else if(op==='free-replace'){
      if(F.replaceWaste(sandbox)){
        motion=null;job=null;toolMessage='';
        feedback='Fresh jar in place.';
      }
    }else if(op==='free-empty'){
      const [kind,k]=key.split(':');
      if(F.empty(sandbox,kind,k)){
        toolMessage='';
        if(sandbox[kind][k].volume)feedback='Waste jar full. Excess retained.';
      }
    }else if(op==='lab-zero'){
      if(!inFree||station!=='timer'||!passage.hidden||document.hidden)return;
      tickIron(performance.now());
      IronLab.zeroTimer(world.clock);
      by('iron-alarm').textContent='Elapsed time reset';
      VisLab.saveBench();showIronTime();
      window.dispatchEvent(new Event('iron-tick'));
      return; // leave the player's current skip and reminder inputs intact
    }else if(op==='lab-skip'){
      return skipTime();
    }else if(op==='iron-start-timer'||op==='iron-clear-timer'){
      if(!inFree||station!=='timer'||!passage.hidden)return;
      tickIron(performance.now());
      const input=by('station').querySelector('[data-iron-minutes]');
      if(!IronLab.countdown(world.clock,op==='iron-clear-timer'?null:input.valueAsNumber)){
        input.reportValidity();return;
      }
      by('iron-alarm').textContent='';VisLab.saveBench();
    }else if(op==='free-wait'&&!runningIron()){
      const value=Number(by('station').querySelector('[data-free-step]')?.value);
      const ticks=Math.round(value*100),from=sandbox.clock;
      if(Number.isFinite(value)&&Math.abs(ticks-value*100)<1e-7&&F.advance(sandbox,tool,ticks,glass)){
        freeStep=value;toolJob('wait',{from,to:sandbox.clock});
      }else{
        const input=by('station').querySelector('[data-free-step]');
        input?.reportValidity();
        if(input?.validity.valid){feedback='Enter a duration from 0.01 to 999.99 min.';draw();}
        return;
      }
    }
    draw();
  }
  function syncFreeDial(){
    by('pip-access-volume').textContent=String(tool.volume).padStart(3,'0')+' μL';
    by('pip-controls').querySelectorAll('[data-dial]').forEach(b=>{
      const step=Number(b.dataset.dial);
      b.disabled=!!tool.load||(step<0?tool.volume<=1:tool.volume>=800);
      if(Math.abs(step)===50)b.textContent=step>0?'+50':'−50';
    });
  }
  function drawViews(){
    const course=window.labCourse?.snapshot();
    const allowed=LabCourseCore.cameraViews(course?.day??entry.day.id,{
      free:inFree,overlay:view==='calendar'||bookOpen||deskOpen||probeScan||course?.terminalOpen
    });
    by('turn-room').hidden=inFree||view!=='calendar'||bookOpen;
    by('camera-views').hidden=!allowed.length;
    for(const b of views){
      const kind=b.dataset.view;
      b.hidden=b.disabled=!allowed.includes(kind);
      if(kind!=='terminal')b.setAttribute('aria-pressed',String(kind===view));
    }
  }
  function drawFree(){
    by('guide-level-bar').hidden=true;
    clearTimeout(motorWake);
    // Complete a cycle even when reduced motion or an occluded canvas stops frames.
    if(glass.magnet.on&&!glass.magnet.paused&&G.needsMix(glass.vessels[G.at(glass,'plate')])){
      const delay=60000*(G.turnsPerMix-glass.magnet.turns)/glass.magnet.rpm;
      motorWake=setTimeout(()=>{
        settleWater();
        if(glass.magnet.on&&G.needsMix(glass.vessels[G.at(glass,'plate')]))drawFree();
      },Math.ceil(delay)+10);
    }
    IronLab.weigh(world);
    world.waste=sandbox.waste;
    VisLab.track(transitStock(),motion?.source==='wash'||!!world.scanning);
    syncIronClock();
    const v=by('viewport');
    v.toggleAttribute('data-sandbox',!VisLab.practice);
    v.dataset.free='yes';v.dataset.scene=view;v.dataset.deskCourse='no';v.dataset.designCourse='no';v.dataset.bookView=bookOpen?'open':'closed';
    window.labCourse?.calendarView(false);
    modes.forEach(b=>{b.checked=b.value==='lab';b.disabled=!!probeScan;});
    drawViews();
    by('wall-calendar').hidden=false;by('wall-calendar').setAttribute('aria-pressed','false');
    by('wall-calendar').textContent='Calendar';by('wall-days').hidden=true;
    by('desk-close').hidden=by('desk-sheet').hidden=by('guided').hidden=by('replay').hidden=true;
    by('free-strip-title').textContent=VisLab.practice?(world.chlRun?'Free bench · Chlorophyll':world.clockRun?'Free bench · Clock reaction':world.ironRun?'Free bench · Iron salt':'Free bench · VIS recreation'):'Free bench · No assigned experiment';
    by('open-notes').querySelector('strong').textContent=VisLab.practice?'Lab notebook':'Session record';
    by('view-zone').textContent=VisLab.practice?(world.chlRun?'CHL · LAB':world.clockRun?'CLOCK · LAB':world.ironRun?'IRON · LAB':'VIS · LAB'):'FREE BENCH';
    by('look-help').textContent='';
    by('free-strip-title').hidden=false;
    by('station').hidden=!station||bookOpen||!!probeScan;
    if(!by('station').hidden){
      by('station').innerHTML=FreeBenchUI.panel(sandbox,station,freeStep,tool,screen,button,row,job,reduced(),world.clock,!runningIron());
      for(const b of by('station').querySelectorAll('[data-op]')){
        const part=needs(b.dataset.op,b.dataset.arg);
        if(!available(part)){
          b.disabled=true;b.title='Equipment stored';
        }
      }
      animatePanelClock();
    }
    by('probe-notice').hidden=true;
    const display=F.display(sandbox,available('vials'));
    const dial=markers['probe:mode'];
    const probeStatus=probeScan?'Scanning':display.status;
    const mode=F.channels.includes(sandbox.probe.mode)?'Concentration '+sandbox.probe.mode+' · Calibrated':display.channel;
    dial.textContent=display.channel+' ▾\n'+display.slot+' · '+probeStatus;
    dial.setAttribute('aria-label','Mode · '+mode+' · Vial '+display.slot+' · '+probeStatus);
    dial.setAttribute('aria-live','polite');
    const pip=by('pip-controls');
    const hideTool=bookOpen||!!probeScan||view==='window'||view==='service'&&!walking;
    pip.hidden=!tool.held||hideTool;
    pip.dataset.loaded=tool.load?'yes':'no';
    by('pipette-fine').hidden=true;by('free-pipette-field').hidden=false;
    by('pip-slot').textContent='P'+(tool.slot+1);
    by('dose-volume').hidden=by('sample-volume').hidden=true;
    by('set-pipette').textContent='Set down';
    by('set-pipette').disabled=false;
    by('tip-waste').hidden=!tool.load||!available('waste');
    const input=by('free-pipette-volume');
    input.disabled=!!tool.load;
    if(document.activeElement!==input||input.disabled)input.value=String(tool.volume);
    syncFreeDial();
    const show=toolMessage||(tool.held?(tool.load?tool.load.volume+' μL loaded':'Pipette empty'):'');
    by('tool-feedback').textContent=show;
    by('tool-feedback').hidden=VisLab.practice||!show||hideTool||!!station;
    const active=equipmentMarkers();
    const held=G.held(glass);
    meter();
    markers['glass:cloth'].textContent=held==='cloth'?'Hang cloth':'Cloth';
    markers['glass:plate'].textContent=held==='dryVial'?'Place vial':held?'Place beaker':'Stir plate';
    markers['glass:bar'].textContent=glass.magnet.bar?'Lift bar':'Add bar';
    markers['glass:motor'].textContent=glass.magnet.on?'Stop':'Start';
    markers['glass:speed'].textContent=glass.magnet.rpm+' rpm';
    markers['glass:rod'].textContent=held==='rod'?'Rest rod':'Glass rod';
    markers['glass:tap'].textContent=glass.running?'Water off':'Water on';
    markers['glass:stand'].textContent=held==='scoop'?'Rest scoop':'Scoop';
    markers['glass:pad'].textContent=held==='paper'?'Return paper':'Paper';
    markers['glass:jar'].textContent=held==='jar'?'Return jar':'Salt jar';
    markers['glass:leafBack'].disabled=!Pigments.returnable(glass,heldStock());
    markers['glass:pan'].textContent=heldStock()==='Spinach'?'Add leaf':held==='jar'?'Pour salt':held==='scoop'?(glass.yellowDose?'Add portion':'Add salt'):glass.paper==='pan'?'Lift paper':'Balance pan';
    markers['glass:salt'].textContent=VisBench.atBalance(world)?'Microspatula':'Scoop salt';
    const grams=G.reading(glass),weight='Balance · '+G.summaryMass(grams);
    markers['glass:tare'].setAttribute('aria-description',weight);
    const unit=markers['glass:unit'];
    unit.textContent=G.displayMass(grams,glass.unit);
    unit.title='Change balance unit';
    unit.setAttribute('aria-label','Change balance unit');
    unit.setAttribute('aria-description',unit.textContent);

    for(const [id,v] of Object.entries(glass.vessels)){
      const marker=markers['glass:'+id];
      const name=v.slot==='table'?G.specs[id].name.split(' · ')[0]+' · '+G.specs[id].nominal+' mL':buttons['glass:'+id];
      marker.textContent=(v.note?v.note+' · ':'')+(G.acceptsSolid(glass,id)?glass.paperLeaves?'Transfer leaves to ':'Add solid to ':held==='rod'?'Stir ':'')+name+(v.solid?' · Undissolved':v.residue!=null&&!v.ml?' · '+residueLabel(v):'');
    }
    const carried=glass.vessels[held];
    if(carried?.ml){
      for(const [id,label] of Object.entries(freeLabel)){
        if(id.startsWith('rack:')||id.startsWith('vials:'))markers[id].setAttribute('aria-label','Pour into '+label);
      }
    }else for(const id of Object.keys(freeLabel))markers[id].removeAttribute('aria-label');
    const status=by('equipment-status');
    const items=[];
    if(VisBench.atBalance(world)&&held==='scoop')items.push(VisBench.atBalance(world).name+(glass.dose?' · Loaded':' · Spatula'));
    if(held==='jar')items.push(motion?.source==='jar'?'Pouring salt…':added?G.displayMass(added)+' salt added':'Salt');
    if(held==='cloth')items.push('Cloth');
    if(washStatus)items.push(washStatus);
    if(motion?.source==='wash')items.push('Rinsing · Drain to rack');
    const selectedGlass=glass.vessels[focusGlass];
    const showLiquid=!station&&!tool.held&&selectedGlass&&(!held||held==='rod'||held==='paper'&&!glass.solid)&&
      (selectedGlass.slot==='buret'||selectedGlass.solution?.stocks||selectedGlass.slot==='plate'||selectedGlass.solid||selectedGlass.solution?.dissolved||held==='rod'||selectedGlass.slot==='sink'||
        G.specs[focusGlass].shape!=='beaker'&&selectedGlass.slot!=='cabinet');
    delete status.dataset.filling;
    delete status.dataset.outlet;
    if(showLiquid&&selectedGlass.slot==='buret')status.dataset.outlet=focusGlass;
    if(showLiquid){
      const pouring=motion?.source==='paper'&&motion.destination===focusGlass;
      const spinning=selectedGlass.slot==='plate'&&glass.magnet.on;
      items.push(spinning?'Stirring · '+glass.magnet.rpm+' rpm':glassName(focusGlass));
      if(added&&!pouring)items.push(G.displayMass(added)+' added');
      // The pestle control already shows the live leaf state. A second
      // snapshot here would still show the initial countdown after grinding.
      const pestle=focusGlass==='mortar'&&selectedGlass.leaves&&!selectedGlass.ml&&!held&&!pouring;
      if(!pestle&&(!spinning||!G.needsMix(selectedGlass)))items.push(pouring?(motion?.leaves?'Transferring leaves…':'Adding powder…'):motion?.source==='rod'?'Stirring…':describeLiquid(selectedGlass));
      if(selectedGlass.slot==='sink'&&glass.running)status.dataset.filling=focusGlass;
    }
    const showWeight=!items.length&&!showLiquid&&!held&&!tool.held&&!station&&!toolMessage&&(!G.panFree(glass)||glass.offset!==0);
    status.toggleAttribute('data-weight',showWeight);
    status.toggleAttribute('data-solute',!!(showLiquid&&(selectedGlass.solid||selectedGlass.solution?.dissolved)));
    if(showWeight)items.push(weight);
    if(carried){
      const spec=G.specs[held];
      items.push(glassName(held)+(spec.profile&&carried.ml?'':' · '+spec.nominal+' mL'));
      items.push(motion?.source==='stopper'?'Mixing…':describeLiquid(carried,held));
      if(carried.solution&&(!carried.solution.stocks||VisLab.practice)&&carried.solution.source!=='Water')items.push(carried.solution.source);
    }else if(!showLiquid&&held==='paper')items.push(glass.paperLeaves?'Spinach on paper':glass.solid?'Loaded paper':'Weighing paper');
    else if(!showLiquid&&held==='rod')items.push('Glass rod');
    const adjusting=!VisBench.atBalance(world)&&held==='scoop'&&!bookOpen&&!probeScan;
    by('scoop-adjust').hidden=!adjusting;
    if(adjusting){
      const loaded=glass.dose>0;
      amountInput.hidden=loaded;
      scoopControls.dataset.loaded=loaded?'yes':'no';
      scoopControls.tabIndex=loaded?0:-1;
      if(loaded)scoopControls.setAttribute('aria-keyshortcuts','-');
      else scoopControls.removeAttribute('aria-keyshortcuts');
      by('scoop-guide').textContent=loaded?'Microspatula · Loaded':'Microspatula';
      showAmount(glass.dose||+amountInput.value);
    }
    updatePigmentTools();
    syncReader(focusGlass==='burette'?focusGlass:held||focusGlass);
    status.hidden=!items.length||bookOpen||adjusting||!!toolMessage&&!by('tool-feedback').hidden;
    status.textContent=washStatus||items.join('   /   ');
    syncStand();
    for(const [id,b] of Object.entries(markers)){
      if(freeLabel[id])b.textContent=freeLabel[id];
      if(id.startsWith('vials:')&&sandbox.probe.mode&&!tool.held&&!held&&available('probe')){
        b.setAttribute('aria-pressed',String(id==='vials:'+display.key));
      }else if(id==='glass:uv'||id==='glass:unit'||id==='probe'||id.startsWith('probe:'))b.removeAttribute('aria-pressed');
      else b.setAttribute('aria-pressed',String(id===station));
      if(!active.includes(id))b.hidden=true;
      else if(by('stage').classList.contains('no-3d'))b.hidden=false;
    }
    if(VisLab.pending){
      by('reset').hidden=true;
      by('notes-summary').textContent='Experiment steps';
      emit();return;
    }
    by('reset').textContent='Reset free bench';
    by('reset').hidden=!sandbox.events.length&&!sandbox.observations.trim()&&!tool.held&&!held&&
      !glass.running&&!glass.burette.open&&!glass.burette.ml&&!glass.offset&&!glass.solid&&!glass.dose&&glass.paper==='pad'&&
      Object.values(glass.vessels).every(v=>!v.ml&&v.slot==='cabinet');
    by('notes-summary').textContent=sandbox.readings.length?sandbox.readings.length+' probe '+(sandbox.readings.length===1?'scan':'scans')+' · Free bench':'Free bench · session notebook';
    const stamp=sandbox.events.length+':'+sandbox.readings.length;
    if(bookOpen&&stamp!==freeBookStamp){FreeBenchUI.notebook(sandbox);freeBookStamp=stamp;}
    emit();
  }
  const guided=()=>s.mode==='guided', read=()=>s.read?s.pairs.at(-1):null, mixed=()=>keys.some(k=>s.tubes[k].start!==null);
  const first=()=>!!s.dayOne, probeName=()=>first()?'A probe':'C probe';
  const picture=()=>{
    if(inFree)return freePicture();
    if(view==='vis')return {view,cameraReset,course:window.labCourse.snapshot(),clock:0,job,bookOpen,
      markerIds:[],tool:{held:false,volume:VisLab.run.tool.volume},tubes:{control:null,spike:null},bases:{},removed:{},waste:0};
    const lessonDisplay=LessonBench.display(), pipetteRig=lessonDisplay?.mode==='pipette';
    const course=window.labCourse?.snapshot()??null;
    const cue=GuidedCues.next({day:course?.day,guided:guided(),replaying:replayTarget!==null,scan:probeScan,view,
      bonus:LessonBench.bonusDay()?LessonBench.bonusTargets(tool):null,
      finished:s.judgment||LessonBench.submitted(),tool,p:LessonBench.pipetteInfo(),read:s.read,started:mixed(),canStart:canStart(),
      dosing:first()&&one.dosing(s),doses:s.dayOne?.doses,doseVolume:one.doseVolume,
      receivers:tool.load&&!mixed()?keys.filter(k=>core.canTransfer(s,k,tool.load.volume)).map(k=>'rack:'+k):[],
      canRead:canRead(),draw:keys.filter(canDraw),aliquot:core.aliquot,
      canWait:first()?one.canAdvanceToDose(s)||one.canWait(s,step):core.canWait(s)});
    return {view,cameraReset,replaying:replayTarget!==null,course,cue,lessonDisplay,job,scan:probeScan,clock:s.clock,started:mixed(),read:read(),bookOpen,deskOpen,tool:{...tool},
      tubes:pipetteRig?Object.fromEntries(keys.map(k=>[k,(lessonDisplay.vials?.[k]??(k==='control'&&lessonDisplay.vial))?{quenched:false}:null])):Object.fromEntries(keys.map(k=>[k,core.timing(s.tubes[k],s.clock)])),
      bases:pipetteRig?Object.fromEntries(keys.map(k=>[k,{A:lessonDisplay.volumes?.[k]??(k==='control'?lessonDisplay.volume:0),B:0,solvent:0}])):Object.fromEntries(keys.map(k=>[k,{...s.tubes[k].base}])),
      removed:Object.fromEntries(keys.map(k=>[k,s.tubes[k].removed])),waste:s.waste,selected:station,markerIds:ids()};
  };
  const emit=()=>{
    const detail=picture();
    GuidedCues.decorate(detail,tab);
    window.dispatchEvent(new CustomEvent('after-hours',{detail}));
  };
  function ids(){
    if(view==='orientation'||view==='safety')return [];
    const active=benchIds(view);
    if(tool.held&&!probeScan&&!deskOpen&&!bookOpen&&replayTarget===null&&
      !['calendar','window','service'].includes(view)&&!active.includes('pipette'))active.push('pipette');
    // Stepping away from a close-up restores the current lesson's room
    // targets without moving the camera or rebuilding an open panel.
    if(!walking||view==='room'||view==='service')return active;
    return [...new Set([...active,...benchIds('room')])];
  }
  function benchIds(view){
    const prep=['stock:A','stock:B','stock:solvent'], rack=['rack:control','rack:spike'], vials=['vials:control','vials:spike'];
    const get=!tool.held&&!s.read?['pipette']:[];
    if(view==='calendar'||probeScan||view==='window')return [];
    if(LessonBench.onDesk()){
      if(deskOpen)return [];
      if(view==='service')return ['calendar','desk'];
      return ['calendar','book','desk'];
    }
    if(view==='service')return ['calendar'];
    const catalog=['calendar','book'];
    if(LessonBench.bonusDay())return [...new Set([...catalog,...LessonBench.bonusTargets(tool),...(tool.load?['waste']:[])])];
    const p=LessonBench.pipetteInfo();
    if(p&&LessonBench.branchDay()){
      const key=p.key, getTool=!tool.held&&['prep','dose','sample'].includes(p.stage)?['pipette']:[];
      const prepOptions=tool.load?
        [...new Set(p.prepMissing.filter(x=>x.reagent===tool.load.reagent).map(x=>'rack:'+x.key)),'waste']:
        [...new Set(p.prepMissing.map(x=>'stock:'+x.reagent))];
      const targets={plan:[],mix:['rack:mix'],'wait-dose':['timer'],'wait-sample':['timer'],read:['probe'],complete:['probe'],
        prep:tool.held?prepOptions:[],
        dose:tool.load?['rack:'+key,'waste']:['stock:'+p.reagent],
        sample:tool.load?['vials:'+key,'waste']:['rack:'+key]};
      return [...catalog,...getTool,...targets[p.stage]];
    }
    if(p&&LessonBench.designDay()){
      const targets={plan:[],mix:['rack:mix'],'wait-dose':['timer'],
        prep:!tool.held?[]:tool.load?['rack:control','waste']:p.prepMissing.map(r=>'stock:'+r),
        dose:tool.load?['rack:control','waste']:['stock:B'],
        'wait-sample':['timer'],sample:tool.load?['vials:control','waste']:[p.reference?'stock:ref':'rack:control'],
        read:['probe'],complete:['probe']};
      return [...catalog,...(!p.submitted&&['prep','sample','dose'].includes(p.stage)&&!tool.held?['pipette']:[]),...targets[p.stage]];
    }
    if(p){
      const prepTargets=tool.load?['rack:control']:p.prepMissing.map(key=>'stock:'+key);
      const doseTargets=tool.load?['rack:control']:['stock:B'];
      const sampleTargets=tool.load?['vials:control']:[p.reference?'stock:ref':'rack:control'];
      const sources=!p.started&&p.prepMissing.length?prepTargets:
        p.atDose&&!p.dosed?doseTargets:p.selected!==null&&!p.inVial?sampleTargets:[];
      const inReach=!p.submitted&&!tool.held&&(!p.started||p.atDose||p.volume)?['pipette']:[];
      const waste=tool.load?['waste']:[];
      if(tool.held&&sources.length)return [...sources,...waste,'timer'];
      if(view==='rack'||view==='vials')return ['rack:mix','timer','probe',...inReach,...sources,...waste];
      return [...catalog,'rack:mix','timer','probe',...inReach,...sources,...waste];
    }
    if(LessonBench.active())return [...catalog,"rack:mix","timer","probe"];
    if(window.labCourse&&!window.labCourse.physical()){
      if(view==='probe')return ['probe'];
      if(view==='rack'||view==='prep'||view==='vials')return ['timer','rack:mix','probe'];
      return [...catalog,'probe'];
    }
    // A pipette can reach its current sources and destinations from any
    // bench angle. The lesson still validates each volume, dose and sample.
    if(tool.held&&!s.read){
      if(first()&&one.dosing(s))return tool.load?[...rack,'waste']:['stock:B','stock:solvent','timer'];
      if(!s.prepDone&&!first())return tool.load?[...rack,'waste']:[...prep,...(canStart()?['rack:mix']:[])];
      if(mixed()&&(!first()||one.dosed(s)))return tool.load?[...vials,'waste']:[...rack,'timer','probe',...catalog];
    }
    if(first()){
      if(view==='waste')return ['waste',...get];
      if(view==='probe')return ['probe'];
      if(!mixed())return view==='rack'||view==='prep'?['rack:mix']:['rack:mix',...catalog];
      if(!one.dosed(s)){
        if(one.dosing(s)&&view==='prep')return [...get,'stock:B','stock:solvent',...rack,'waste','timer'];
        if(one.dosing(s))return [...get,'timer',...catalog];
        return ['timer',...catalog];
      }
      if(view==='vials')return [...vials,'timer','probe'];
      if(view==='rack'||view==='prep')return [...rack,'timer',...get,...(tool.load?.kind==='sample'?vials:[]),...(tool.load?['waste']:[])];
      return ['timer','probe',...catalog,...get,'waste'];
    }
    if(view==='waste')return ['waste',...get];
    if(view==='prep')return [...prep,...(!s.prepDone?[...rack,...get,...(canStart()?['rack:mix']:[])]:[]),'waste'];
    if(view==='rack')return mixed()?[...rack,'timer',...get,...(tool.load?.kind==='sample'?vials:[]),...(tool.load?['waste']:[])]:[...rack,'rack:mix',...get,'waste'];
    if(view==='vials')return [...vials,'timer',...(tool.load?['waste']:[])];
    if(view==='probe')return ['probe'];
    return mixed()?['timer','probe',...catalog,...get,'waste']:['pipette','rack:mix',...catalog,'waste'];
  }
  function viewTo(next){
    if(!inFree)window.labCourse?.closeTerminal();
    walking=false;deskOpen=false;view=next;station='';cameraReset++;draw();
  }
  function openDesk(focus=true){
    if(!LessonBench.onDesk()||probeScan)return;
    if(bookOpen)lowerBook(false);
    if(view!=='desk'){view='desk';cameraReset++;}
    station='';deskOpen=true;draw();
    if(focus){
      const paper=by('desk-sheet');
      if(paper.hasAttribute('data-anchored')||by('stage').classList.contains('no-3d'))by('desk-title').focus({preventScroll:true});
      else paper.dataset.focusPending='';
    }
  }
  function closeDesk(focus=true){
    if(!deskOpen)return;
    deskOpen=false;draw();
    if(focus)by('desk-view').focus({preventScroll:true});
  }
  const button=(label,op,arg='',opts={})=>'<button type="button" data-op="'+op+'" data-arg="'+arg+'"'+(opts.class?' class="'+opts.class+'"':'')+(opts.disabled?' disabled':'')+(opts.pressed!==undefined?' aria-pressed="'+opts.pressed+'"':'')+'>'+label+'</button>';
  const row=content=>'<div class="row">'+content+'</div>';
  const stepValues=()=>first()?core.increments.filter(v=>v<2400&&(!mixed()||one.dosed(s)||s.clock+v<=one.pulse)):core.increments;
  const steps=()=>'<select data-input="step" aria-label="Time to advance">'+stepValues().map(v=>'<option value="'+v+'"'+(step===v?' selected':'')+'>+'+min(v)+' min</option>').join('')+'</select>';
  const volstr=k=>core.vol(s.tubes[k].base)+' / '+core.prepLimit+' μL';
  const fmtVial=k=>{
    const a=core.timing(s.tubes[k],s.clock);
    return !a?'Empty vial':'Draw '+min(a.drawAge)+' min · '+(a.quenched?'quenched at ':s.read?'read at ':'age ')+min(a.age)+' min';
  };
  const canRead=()=>!probeScan&&!s.read&&keys.every(k=>s.tubes[k].sample)&&(first()?one.readyToSample(s):core.remaining(s)>0);
  const canAdvance=()=>!probeScan&&(first()?one.canWait(s,step):core.canWait(s)&&s.clock+step<=12000);
  const canStart=()=>!mixed()&&!tool.load&&(first()||core.canFinishPrep(s));
  const canDraw=k=>!s.read&&(!first()||one.readyToSample(s))&&core.canSample(s,k);
  const doseJump=()=>first()&&one.canAdvanceToDose(s)?button('Advance to 5:00','waitToDose','',{class:'primary'}):'';
  const timerHint=()=>!mixed()?'The timer starts at mixing.':first()&&one.dosing(s)?
    'At 5.00 min: add an equal volume to both tubes before advancing.':
    first()&&!one.dosed(s)?'Advance to 5.00 min. Both tubes start with the same A concentration.':
    'Simulation time advances only when you press Advance.';
  function screen(name,copy,fields){
    if(inFree&&station==='timer'&&!by('stage').classList.contains('no-3d')){
      if(!tool.held&&!G.held(glass)){
        copy+=' Drag the timer to move it.';
        fields+='<button type="button" data-timer="reset">Reset position</button>';
      }else copy+=' Set down the held item to move the timer.';
    }
    return '<div class="station-head"><h2>'+name+'</h2>'+button('Close','dismiss','',{class:'dismiss'})+'</div>'+fields+(copy?'<p>'+copy+'</p>':'')+(feedback?'<p role="status">'+feedback+'</p>':'');
  }
  function readings(p){
    const card=(k)=>'<div><dt>'+names[k]+'</dt><dd>'+num(p[k].y)+' <small>mM</small></dd></div>';
    return '<dl class="probe-nums">'+card('control')+card('spike')+'</dl>';
  }
  function stationMarkup(){
    const [zone,key]=station.split(':');
    if(zone==='rack'){
      if(key==='mix'&&first())return screen('Rack mixer',mixed()?'Both tubes are running.':'Control and B+ each start with 1.000 mL of 1.000 mM A, with no B.',
        row(mixed()?button('Timer','hit','timer'):button('Start both tubes','mix','',{disabled:!canStart(),class:'primary'})));
      if(key==='mix')return screen('Rack mixer',mixed()?'Both tubes are running.':'Control '+volstr('control')+' · B+ '+volstr('spike'),
        row(button('Mix both tubes','mix','',{disabled:!canStart(),class:'primary'})+
        (!mixed()?button('Empty tubes','empty','',{disabled:!keys.some(k=>core.vol(s.tubes[k].base))}):button('Timer','hit','timer'))));
      return screen(names[key]+' tube',mixed()?fmtVial(key):volstr(key),
        row(mixed()?button('Pick up pipette','hit','pipette',{class:'primary'})+button('Timer','hit','timer'):
        button('Pick up pipette','hit','pipette',{class:'primary'})+button('Open mixer','hit','rack:mix')));
    }
    if(zone==='timer')return screen('Bench timer',timerHint(),
      '<div class="instrument-digits'+(job?.action==='wait'&&!reduced()? ' advancing':'')+'"><span id="panel-clock" aria-hidden="true">'+min(s.clock)+'</span> <small>min</small><span class="sr">Elapsed '+min(s.clock)+' minutes</span></div>'+
      row(first()&&one.dosing(s)?button('Pick up pipette','hit','pipette',{class:'primary'}):doseJump()+steps()+button('Advance','wait','',{disabled:!canAdvance(),class:first()&&one.canAdvanceToDose(s)?'':'primary'})));
    if(zone==='waste')return screen('Waste jar',s.waste+' μL collected. Waste is not measured by the probe.',row(tool.load?button('Empty tip into waste','hit','waste',{class:'primary'}):''));
    if(zone==='vials')return screen(names[key]+' vial',fmtVial(key),
      row(button('Quench '+names[key],'quench',key,{disabled:!core.canQuench(s,key),class:'primary'})+
      button('Quench both','quenchBoth','',{disabled:!keys.every(k=>core.canQuench(s,k))})+button(probeName(),'hit','probe')));
    if(zone==='probe'){
      const p=read();
      return screen(probeName()+' · enlarged display',p?'Control '+min(p.control.age)+' min · B+ '+min(p.spike.age)+' min':'Ready when there is one sample in each vial.',
        (p?readings(p):'')+row(p?button('Notebook','notes','calc',{class:'primary'})+(!first()&&!s.judgment&&core.remaining(s)>0?button('New pair','next'):''):
        button('Read '+probeName(),'read','',{disabled:!canRead(),class:'primary'})));
    }
    return '';
  }
  function guidedMarkup(){
    if(probeScan)return ['Reading both vials','The probe is acquiring both concentrations at the same simulated time.',''];
    const p=read();
    if(first()){
      if(p)return ['Compare the A readings',p.valid?'Both samples represent the same reaction age. Open the notebook to calculate ΔA.':p.reasons.join(' '),
        readings(p)+row(button('Calculate from A readings','notes','calc',{class:'primary'})+button('Conclusion','notes','conclusion'))];
      if(!mixed())return ['Start two identical tubes','The rack is preloaded with identical 1.000 mM A solutions. Start both together, then advance to 5.00 min.',
        row(button('Start both tubes','mix','',{class:'primary'}))];
      if(one.dosing(s))return ['Dose both tubes at 5.00 min','Set 150 μL. Use solvent for Control; choose B stock or solvent for B+. Both tubes need one dose.',
        row(tool.held?'':button('Pick up pipette','hit','pipette',{class:'primary'}))+
        row(button('Solvent','hit','stock:solvent',{disabled:!tool.held||!!tool.load||tool.volume!==one.doseVolume})+
          button('B stock','hit','stock:B',{disabled:!tool.held||!!tool.load||tool.volume!==one.doseVolume}))+
        row(button('Dispense to Control','hit','rack:control',{disabled:tool.load?.reagent!=='solvent'||!!s.dayOne.doses.control})+
          button('Dispense to B+','hit','rack:spike',{disabled:!tool.load||!!s.dayOne.doses.spike}))+
        '<p class="short-status">Control: '+(s.dayOne.doses.control?'Solvent':'Waiting')+' · B+: '+(s.dayOne.doses.spike?reagentNames[s.dayOne.doses.spike]:'Waiting')+'</p>'];
      if(!one.dosed(s))return ['Watch the shared baseline','Move the timer to 5.00 min. You will choose a dose at that point.',
        row(doseJump()+steps()+button('Advance clock','wait','',{disabled:!canAdvance()}))];
    }
    if(p)return ['Review the pair',p.valid?'These samples represent the same reaction age. Compare the C readings in the notebook.':p.reasons.join(' '),
      readings(p)+row(button('Calculate from readings','notes','calc',{class:'primary'})+button('Conclusion','notes','conclusion')+(!s.judgment&&core.remaining(s)>0?button('New pair','next'):''))];
    if(!mixed())return ['Prepare two solutions','Pick up the pipette, set its volume, tap a bottle to aspirate, then tap a tube to dispense. Match total volume and the amount of A.',
      row((tool.held?'':button('Pick up pipette','hit','pipette'))+Object.entries(reagentNames).map(([k,n])=>button(n,'hit','stock:'+k,{disabled:!tool.held||!!tool.load})).join(''))+
      row(button('Dispense to Control','hit','rack:control',{disabled:!tool.load})+button('Dispense to B+','hit','rack:spike',{disabled:!tool.load}))+
      row(button('Mix both tubes','mix','',{disabled:!canStart(),class:'primary'})+button('Empty tubes','empty','',{disabled:!keys.some(k=>core.vol(s.tubes[k].base))}))];
    return ['Sample, stop, then measure','Set the pipette to 50 μL. Draw from a reaction tube, then dispense into its labeled vial. The sample keeps reacting inside the tip.',
      row(steps()+button('Advance clock','wait','',{disabled:!canAdvance()}))+
      (!tool.held?row(button('Pick up pipette','hit','pipette')):'')+
      keys.map(k=>'<p class="short-status"><strong>'+names[k]+'</strong> · '+fmtVial(k)+'</p>'+row(
        button('Draw from '+names[k],'hit','rack:'+k,{disabled:!canDraw(k)||!!tool.load||!tool.held||tool.volume!==core.aliquot})+
        button('Fill '+names[k]+' vial','hit','vials:'+k,{disabled:tool.load?.kind!=='sample'||tool.load?.key!==k})+
        button('Quench '+names[k],'quench',k,{disabled:!core.canQuench(s,k)}))).join('')+
      row(button('Quench both','quenchBoth','',{disabled:!keys.every(k=>core.canQuench(s,k))})+button('Read '+probeName(),'read','',{disabled:!canRead(),class:'primary'}))];
  }
  function note(e){
    if(e.type==='transfer')return 'Dispensed '+e.volume+' μL '+reagentNames[e.reagent]+' into '+names[e.key]+'.';
    if(e.type==='mixBoth')return 'Mixed both tubes and started the reaction.';
    if(e.type==='empty')return 'Emptied '+e.volume+' μL from both tubes into waste.';
    if(e.type==='next')return 'Set out two clean tubes for a new pair.';
    if(e.type==='wait')return 'Advanced the timer by '+min(e.value)+' min.';
    if(e.type==='discard')return 'Discarded '+e.volume+' μL '+(e.reagent?reagentNames[e.reagent]:'from the '+names[e.key]+' sample')+' into the waste jar.';
    if(e.type==='aspirateSample')return 'Drew '+e.volume+' μL from '+names[e.key]+' at reaction age '+min(e.age)+' min.';
    if(e.type==='depositSample')return 'Dispensed into the '+names[e.key]+' vial (drawn at '+min(e.drawClock)+' min).';
    if(e.type==='sample')return 'Collected 50 μL from '+names[e.key]+' (reaction age '+min(e.age)+' min).';
    if(e.type==='quench')return 'Quenched '+names[e.key]+' at reaction age '+min(e.age)+' min.';
    if(e.type==='read'){
      const p=s.pairs.find(p=>p.round===e.round);
      return probeName()+': '+keys.map(k=>names[k]+' '+num(p[k].y)+' mM at '+min(p[k].age)+' min').join('; ')+'.';
    }
    if(e.type==='submit')return 'Logged a mechanism conclusion.';
    return '';
  }
  const pct=x=>(x*100).toFixed(1)+'%';
  const modelName=i=>i===0?'Model I':'Model II';
  const factor=x=>x!==0&&Math.abs(x)<.001?x.toExponential(2):x.toFixed(4);
  function clearProbability(){
    by('prob-result').hidden=true;
    by('prob-result').innerHTML='';
    by('prob-state').textContent=s.pairs.length?'Choose a recorded pair to see how the probabilities change.':'Read both vials to unlock a probability update.';
  }
  function calculateProbability(){
    const id=by('prob-run').value;
    if(id===''||!s.pairs[Number(id)])return;
    const {pair,rows,prior,posterior,usedBefore,weightSum}=core.inferThrough(s.pairs,Number(id));
    const el=by('prob-result');
    const models=[0,1].map(i=>'<div class="posterior-model"><div><strong>'+modelName(i)+'</strong><span>'+pct(prior[i])+' <span aria-hidden="true">→</span><span class="sr"> to </span> <b>'+pct(posterior[i])+'</b></span></div>'+
      '<div class="prob-bar" aria-hidden="true"><span style="width:'+100*posterior[i]+'%"></span></div></div>').join('');
    if(!pair.valid){
      by('prob-state').textContent='Run '+pair.round+' was not used to update the probabilities.';
      el.innerHTML='<div class="calculation probability-sheet"><p>'+pair.reasons.join(' ')+'</p>'+models+'</div>';
      el.hidden=false;
      return;
    }
    const x=rows[1];
    const howPrior=usedBefore===0?'Starting weights: 50% per model, split equally between its three rate sets.':
      'Starting weights carry over from '+usedBefore+' earlier comparable '+(usedBefore===1?'pair':'pairs')+'.';
    const example='<ol class="prob-math"><li><strong>Predict.</strong> Model I, rate set 2 predicts '+num(x.spike)+' mM for B+ and '+num(x.control)+' mM for Control, using the actual recipes and reaction age. That gives predicted ΔC = '+num(x.delta)+' mM.</li>'+
      '<li><strong>Score the difference.</strong> The difference between two independent readings has noise σΔ = √2 × '+core.readingSD.toFixed(3)+' = '+core.pairSD.toFixed(4)+' mM. Here <code>z = ['+num(pair.delta)+' − ('+num(x.delta)+')] / '+core.pairSD.toFixed(4)+' ≈ '+x.z.toFixed(2)+'</code>, so the relative likelihood <code>e<sup>−z²/2</sup> ≈ '+factor(x.likelihood)+'</code>. A prediction closer to the reading gives a larger likelihood.</li>'+
      '<li><strong>Update.</strong> This rate set contributes weight <code>'+factor(x.prior)+' × '+factor(x.likelihood)+' ≈ '+factor(x.weight)+'</code>. Divide each weight by the sum of all six weights ('+factor(weightSum)+'). Add the three resulting probabilities for each model.</li></ol>';
    const table='<table class="prob-table"><caption>All rate sets · ΔC predictions in mM</caption><thead><tr><th scope="col">Case</th><th scope="col">Pred. ΔC</th><th scope="col">Prior</th><th scope="col">Likelihood</th><th scope="col">Posterior</th></tr></thead><tbody>'+
      rows.map(r=>'<tr><th scope="row" aria-label="'+modelName(r.model)+', rate set '+r.bin+'">'+(r.model===0?'I':'II')+'·'+r.bin+'</th><td>'+num(r.delta)+'</td><td>'+pct(r.prior)+'</td><td>'+factor(r.likelihood)+'</td><td>'+pct(r.posterior)+'</td></tr>').join('')+'</tbody></table>';
    by('prob-state').textContent='Run '+pair.round+' · measured ΔC '+num(pair.delta)+' mM at '+min(pair.control.age)+' min.';
    el.innerHTML='<div class="calculation probability-sheet">'+models+'<p>'+howPrior+'</p><details class="prob-details"><summary>Show the calculation</summary>'+example+'<div class="prob-table-wrap">'+table+'</div><p>These are probabilities within this model set and noise assumption, not proof that either mechanism is true.</p></details></div>';
    el.hidden=false;
  }
  const forecastName=model=>model==='I'?'Model I':model==='II'?'Model II':'No preference yet';
  const signed=x=>(x>=.0005?'+':'')+num(x);
  const escapeNote=t=>t.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
  function drawForecast(){
    const saved=s.forecasts[s.round], locked=!!probeScan||s.read||!!s.judgment;
    const fieldIds=['forecast-model','forecast-age','forecast-delta','forecast-why','forecast-save'];
    if(forecastRound!==s.round){
      forecastRound=s.round;forecastDirty=false;
      by('forecast-model').value=saved?.model??'';
      by('forecast-age').value=saved?.age==null?'':min(saved.age);
      by('forecast-delta').value=saved?.delta??'';
      by('forecast-why').value=saved?.why??'';
    }
    for(const id of fieldIds)by(id).disabled=locked;
    by('forecast-round').textContent='· Run '+s.round;
    by('forecast-state').textContent=locked?(saved?'Saved and locked for this run. See Conclusion for the comparison.':'No hypothesis was saved before the probe started.'):
      forecastDirty?(saved?'Unsaved changes. The last saved hypothesis remains on record.':'Save this to compare it with the probe reading later.'):
      saved?'Saved '+(saved.beforeMix?'before mixing.':'before the probe, at '+min(saved.clock)+' min.')+' You can still revise it.':'Optional. Your experiment is not locked to this plan.';
    const destination=by('forecast-comparison');
    if(!s.pairs.length){
      destination.innerHTML='<p>Read both vials to compare the result with your hypothesis.</p>';return;
    }
    destination.innerHTML=s.pairs.map(pair=>{
      const plan=s.forecasts[pair.round];
      const comparison=AfterRun.compareForecast(pair,plan);
      const predicted=plan?'<strong>'+forecastName(plan.model)+'</strong>'+
        (plan.age===null?'<p>No age specified.</p>':'<p>Reaction age '+min(plan.age)+' min</p>')+
        (plan.delta===null?'':'<p>ΔC '+signed(plan.delta)+' mM</p>')+
        (plan.why?'<p class="forecast-reason">'+escapeNote(plan.why)+'</p>':'')+
        '<p class="forecast-tag">'+(plan.beforeMix?'Saved before mixing':'Saved before reading')+'</p>':'<p>No hypothesis saved.</p>';
      const observation='<strong>ΔC '+signed(pair.delta)+' mM</strong><p>Control '+min(pair.control.age)+' min · B+ '+min(pair.spike.age)+' min</p>';
      const matchNote=!comparison.matchedAge?'The two readings represent different reaction ages.':
        comparison.atPlannedAge===false?'The actual reaction age differs from your plan.':
        comparison.error!==null?'Measured minus predicted ΔC: '+signed(comparison.error)+' mM.':'';
      return '<article class="forecast-record"><h4>Run '+pair.round+'</h4><div class="forecast-pair"><div><h5>Prediction</h5>'+predicted+'</div><div><h5>Observation</h5>'+observation+'</div></div>'+
        (matchNote?'<p class="forecast-match">'+matchNote+'</p>':'')+'</article>';
    }).join('');
  }
  let oneShown=null;
  function drawDayOne(p){
    const prediction=by('day-one-prediction'), lock=Object.keys(s.dayOne.doses).length>0;
    prediction.disabled=lock;
    if(prediction.value!==s.dayOne.prediction)prediction.value=s.dayOne.prediction;
    by('day-one-prediction-state').textContent=lock?'Prediction locked at the first dose.':'Optional. The prediction won’t change the readings.';
    if(p!==oneShown){
      oneShown=p;by('day-one-difference').hidden=true;
    }
    const line=k=>names[k]+' '+min(p[k].age)+' min';
    by('day-one-readings').innerHTML=p?readings(p)+'<p>Effective ages: '+keys.map(line).join(' · ')+'</p>':'<p>The notebook is waiting for the A probe to read both vials.</p>';
    by('day-one-subtract').disabled=!p;
    by('day-one-decide').hidden=!p||!!s.judgment;
    by('day-one-retry').hidden=!s.judgment;
    by('day-one-conclusion-note').textContent=!p?'Take two probe readings at the bench first.':
      s.judgment?'Conclusion saved.':'Decide from your measurements. A null difference only helps if the chosen test could have separated the predictions.';
    const outcome=by('day-one-outcome');
    outcome.hidden=!s.judgment;
    if(s.judgment){
      const j=s.judgment;
      outcome.innerHTML='<p><strong>Hidden system:</strong> '+one.names[j.model]+'</p><p><strong>You concluded:</strong> '+one.names[j.answer]+'</p>'+
        '<p><strong>What the readings support:</strong> '+one.names[j.support]+'. '+j.reason+'</p>';
    }
  }
  function bookDraw(){
    if(!first())drawForecast();
    const p=read(), eventCount=s.events.length;
    if(lastLog!==eventCount){
      const events=s.events.filter(e=>e.type!=='finishPrep');
      by('no-log').hidden=!!events.length;
      by('log').innerHTML=events.map(e=>'<li><time>R'+e.round+' / '+min(e.clock)+' min</time>'+note(e)+'</li>').join('');
      by('entry-count').textContent=events.length?events.length+(events.length===1?' entry':' entries'):'';
      by('notes-summary').textContent=events.length?events.length+(events.length===1?' entry':' entries')+' · Run '+s.round:'No entries yet';
      lastLog=eventCount;
    }
    if(first()){drawDayOne(p);return;}
    by('recipe-results').innerHTML='<div class="recipe-grid">'+keys.map(k=>{
      const b=s.tubes[k].base, v=core.vol(b);
      return '<div><strong>'+names[k]+'</strong><p>'+b.A+' μL A · '+b.B+' μL B · '+b.solvent+' μL solvent</p>'+
      (v?'<details><summary>Calculate initial concentrations</summary><output>[A]₀ = 2.00 × '+b.A+'/'+v+' = '+num(core.baseMM(b,'A'))+' mM<br>[B]₀ = 2.00 × '+b.B+'/'+v+' = '+num(core.baseMM(b,'B'))+' mM</output></details>':'<p>No stock dispensed.</p>')+'</div>';
    }).join('')+'</div>';
    if(lastPairCount!==s.pairs.length){
      const options=s.pairs.flatMap((p,i)=>keys.map(k=>'<option value="'+i+':'+k+'">Run '+p.round+' · '+names[k]+' · '+num(p[k].y)+' mM</option>')).join('');
      by('calc-left').innerHTML=options;by('calc-right').innerHTML=options;
      if(options){by('calc-left').value=(s.pairs.length-1)+':spike';by('calc-right').value=(s.pairs.length-1)+':control';}
      by('difference').hidden=true;
      by('do-compare').disabled=!options;
      const rounds=s.pairs.map((p,i)=>'<option value="'+i+'">Run '+p.round+' · '+(p.control.age===p.spike.age?min(p.control.age)+' min':'different ages')+'</option>').join('');
      by('prob-run').innerHTML=rounds;
      if(rounds)by('prob-run').value=String(s.pairs.length-1);
      by('do-prob').disabled=by('prob-run').disabled=!rounds;
      clearProbability();
      lastPairCount=s.pairs.length;
    }
    const visible=guided()||s.review;
    by('interpret').hidden=!p||!!s.judgment;by('review').hidden=!s.judgment||visible;
    by('conclusion-status').textContent=s.judgment?'Conclusion saved.':p?'Use your notebook or record another pair before choosing.':'Record a pair of readings to log a conclusion.';
    by('outcome').hidden=!s.judgment||!visible;
    if(s.judgment&&visible){
      const a=core.infer(s.pairs), pc=Math.round(a.p*100), model=s.judgment.model?'II · indirect':'I · direct';
      by('outcome').textContent='You chose '+['Model I','Model II','not enough evidence'][s.judgment.answer]+'. Hidden model: '+model+'. '+(a.valid?'From '+a.valid+' comparable pair(s): Model I '+pc+'%; Model II '+(100-pc)+'%.':'No pair met the prep and timing criteria, so no model probability was updated.')+(s.review?' '+s.pairs.filter(x=>!x.valid).map(x=>'Run '+x.round+': '+x.reasons.join(' ')).join(' '):'');
    }
  }
  const playback=BenchReplay.player(setTimeout,clearTimeout);
  let replayDay=0,replayTarget=null;
  function stopReplay(message){
    playback.cancel();replayTarget=null;
    if(message){by('replay-status').textContent=message;emit();}
    if(probeScan?.replay){
      clearTimeout(probeWake);probeWake=null;probeScan=null;
      if(view==='scan'){view='probe';station='probe';}
    }
  }
  function renderReplay(){
    const course=window.labCourse?.snapshot();
    const visible=course?.replayUnlocked&&!course.terminalOpen&&!bookOpen&&
      !['calendar','window','service'].includes(view);
    by('replay').hidden=!visible;
    if(!visible){if(replayTarget!==null)stopReplay();return;}
    if(replayDay!==course.day){
      replayDay=course.day;
      by('replay-stages').replaceChildren(...BenchReplay.labels[replayDay].map((label,index)=>{
        const b=document.createElement('button');
        b.type='button';b.textContent=label;b.onclick=()=>playTo(index);return b;
      }));
    }
    const reached=BenchReplay.reached(course.day,replayInputs());
    const last=reached.findLastIndex(Boolean);
    Array.from(by('replay-stages').children).forEach((b,i)=>{
      // Keep the canvas and stick in place during an in-room reading.
      b.disabled=!!probeScan&&replayTarget===null;
      b.dataset.reached=String(!!reached[i]);
      b.setAttribute('aria-label',b.textContent+(reached[i]?', reached':''));
      if(i===last)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
    });
  }
  function replayInputs(){
    const recipes=AfterRun.recipes;
    const custom=keys.some(k=>Object.entries(recipes[k]).some(([r,v])=>{
      const n=s.tubes[k].base[r];return n!==0&&n!==v;
    }));
    return {tool,p:LessonBench.pipetteInfo()??LessonBench.replayState(),s,mixed:mixed(),canDraw,recipes,custom};
  }
  function playTo(target){
    if(replayTarget===target||by('replay').hidden)return;
    const run=s,day=replayDay;
    stopReplay();replayTarget=target;emit();
    by('replay-status').textContent='Playing to '+BenchReplay.labels[day][target]+' · Tap the bench to pause.';
    let previous='';
    playback.start(()=>{
      if(run!==s||by('replay').hidden||replayTarget!==target)return;
      if(day===2&&InkMotion.isWriting())return 125;
      const inputs=replayInputs();
      if(BenchReplay.reached(day,inputs)[target]){
        stopReplay('Checkpoint reached. Continue manually.');return;
      }
      const command=BenchReplay.next(day,target,inputs);
      if(command.message){
        stopReplay(command.complete?
          'This checkpoint does not match the current run. Continue manually.':command.message);
        return;
      }
      const signature=JSON.stringify(command);
      if(signature===previous){stopReplay('Check the instrument settings and continue manually.');return;}
      previous=signature;
      const [a,b,c]=command.args;
      if(command.type==='hit'){
        view=command.view;
        hit(a);
      }
      if(command.type==='volume')setVolume(a);
      if(command.type==='operate'){
        operate(a);
        if(a==='read'&&probeScan)probeScan.replay=true;
      }
      if(command.type==='act'){
        if(LessonBench.onDesk()){openDesk(false);LessonBench.replayDesk(b);LessonBench.act(b,c);return reduced()?200:800;}
        if(day===3||day===6){
          if(a==='probe')lessonScan(()=>LessonBench.act(b,c),true);
          else window.afterHours.designInstrument('rack',()=>LessonBench.act(b,c));
          return probeScan?probeScan.duration+100:reduced()?180:1200/GuidedPace.rate;
        }
        window.afterHours.lessonStation(a);
        if(a==='probe')lessonScan(()=>LessonBench.act(b,c),true);
        else LessonBench.act(b,c);
      }
      return probeScan?probeScan.duration+100:reduced()?180:1200/GuidedPace.rate;
    });
  }
  function interruptReplay(e){
    if(replayTarget!==null&&!e.target.closest?.('#replay-stages, #guided-rate')){
      const scanning=!!probeScan;
      stopReplay('Paused. Continue manually or choose a checkpoint.');
      if(scanning)draw();
    }
  }
  document.addEventListener('pointerdown',interruptReplay,true);
  document.addEventListener('keydown',interruptReplay,true);
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animatePanelClock(){
    if(job?.action!=='wait'||reduced())return;
    const activeJob=job,node=by('panel-clock');
    if(!node)return;
    function tick(now){
      if(!node.isConnected||job!==activeJob)return;
      const t=Math.min(1,(now-activeJob.at)*(activeJob.rate||1)/920);
      const n=AfterRun.frameTime(activeJob.from,activeJob.to,t);
      node.textContent=min(n);
      if(t<1)requestAnimationFrame(tick);else node.parentElement.classList.remove('advancing');
    }
    tick(performance.now());
  }
  function draw(){
    if(pendingNote&&(!inFree||bookOpen||probeScan||station||tool.held||G.held(glass)||carriedKit()||heldStock()))cancelNote();
    const vis=!inFree&&view==='vis';
    VisLab.fieldBook(inFree&&bookOpen&&(methods||VisLab.practice));
    VisLab.display(vis,bookOpen);
    by('guided-rate').hidden=inFree||bookOpen||deskOpen||view==='calendar'||
      (vis?by('vis-guide').hidden:LessonBench.onDesk()||!window.labCourse?.physical());
    if(inFree){drawFree();return;}
    by('open-notes').querySelector('strong').textContent='Lab notebook';
    by('viewport').removeAttribute('data-sandbox');
    by('viewport').dataset.free='no';
    by('tip-waste').hidden=by('free-strip-title').hidden=by('free-pipette-field').hidden=true;
    modes.forEach(b=>{b.checked=b.value==='guided';b.disabled=!!probeScan;});
    if(vis){
      window.labCourse.calendarView(false);
      const v=by('viewport');
      Object.assign(v.dataset,{scene:view,course:'physical',bookView:bookOpen?'open':'closed',deskCourse:'no',designCourse:'no'});
      for(const id of ['wall-days','guided','turn-room','pip-controls','camera-views','station','probe-notice','tool-feedback','desk-sheet','desk-close'])by(id).hidden=true;
      by('wall-calendar').hidden=false;by('wall-calendar').setAttribute('aria-pressed','false');
      by('view-zone').textContent='VIS / 03';
      by('reset').hidden=false;by('reset').textContent='Reset experiment';
      emit();return;
    }
    if(view==='safety'){
      window.labCourse?.calendarView(false);
      Object.assign(by('viewport').dataset,{scene:'safety',bookView:'closed',deskCourse:'no',designCourse:'no'});
      by('guide-level-bar').hidden=true;
      for(const id of ['wall-days','guided','turn-room','pip-controls','camera-views','station','probe-notice','tool-feedback','desk-sheet','desk-close','wall-calendar','reset','replay','guide-invite','guided-rate'])by(id).hidden=true;
      for(const button of Object.values(markers))button.hidden=true;
      emit();return;
    }
    if(view==='orientation'){
      const v=by('viewport');
      window.labCourse?.calendarView(false);
      Object.assign(v.dataset,{scene:view,bookView:'closed',deskCourse:'no',designCourse:'no'});
      by('view-zone').textContent='DAY 00 / ORIENTATION';
      by('guide-level-bar').hidden=false;
      for(const id of ['wall-days','guided','turn-room','pip-controls','camera-views','station','probe-notice','tool-feedback','desk-sheet','desk-close','wall-calendar','reset','replay','guide-invite'])by(id).hidden=true;
      for(const button of Object.values(markers))button.hidden=true;
      emit();return;
    }
    by('guide-level-bar').hidden=true;
    const canDesk=LessonBench.onDesk();
    by('viewport').dataset.deskCourse=canDesk?'yes':'no';
    by('viewport').dataset.designCourse=LessonBench.plannedDay()?'yes':'no';
    drawViews();
    by('desk-sheet').hidden=!deskOpen;
    by('desk-close').hidden=!deskOpen;
    if(deskOpen)LessonBench.paper();else{LessonBench.closePaper();delete by('desk-sheet').dataset.focusPending;}
    by('viewport').dataset.scene=view;
    const atCalendar=view==='calendar';
    window.labCourse?.calendarView(atCalendar&&!bookOpen);
    by('view-zone').textContent=atCalendar?'EXPERIMENT WALL':view==='service'?'SERVICE WALL':view==='desk'?'WEST WALL / DESK':'WORKBENCH 01';
    by('look-help').textContent=atCalendar?'Choose a day to open its notebook':view==='service'?(matchMedia('(pointer: coarse)').matches?'Swipe to look around':'Drag to look around'):view==='desk'?(deskOpen?'Write at the desk':'Tap the paper to look down'):'Drag to look · Tap a bench object';
    const physical=!window.labCourse||window.labCourse.physical();
    const pipetteLesson=LessonBench.pipetteInfo();
    by('wall-calendar').setAttribute('aria-pressed',String(view==='calendar'));
    const bonus=LessonBench.bonusDay(),archive=bonus&&!pipetteLesson.stock;
    const timerName=archive?'Feed timer':buttons.timer;
    if(markers.timer.textContent!==timerName)markers.timer.textContent=timerName;
    for(const id of ['rack:spike','vials:spike']){
      const text=archive&&id==='vials:spike'?'S3 vial':bonus&&pipetteLesson.stock==='A'?buttons[id].replace('B+','A+'):buttons[id];
      if(markers[id].textContent!==text)markers[id].textContent=text;
    }
    if(markers.probe)markers.probe.textContent=bonus?(archive?'Probe · S'+(pipetteLesson.index+1):'C probe'):LessonBench.branchDay()&&LessonBench.display()?.channel?'['+LessonBench.display().channel+'] probe':LessonBench.designDay()?'A probe':LessonBench.active()?'Concentration probe':physical?probeName():'Bench terminal';
    by('wall-calendar').hidden=atCalendar;
    by('wall-days').hidden=!atCalendar||bookOpen;
    by('guided').hidden=atCalendar||!physical||!guided();by('recipe-help').hidden=first()||mixed();
    by('viewport').dataset.bookView=bookOpen?'open':'closed';
    if(LessonBench.active()&&guided()){LessonBench.guided();by("recipe-help").hidden=true;}
    else if(physical&&guided()){
      const [t,c,h]=guidedMarkup();by('phase-title').textContent=t;by('phase-copy').textContent=c;by('shortcuts').innerHTML=h;
    }
    by('station').hidden=!station||bookOpen||!!probeScan;
    if(!by('station').hidden){
      by('station').innerHTML=LessonBench.active()?LessonBench.station(station):stationMarkup();
      if(!LessonBench.active())animatePanelClock();
    }
    const notice=by('probe-notice');
    notice.hidden=!probeScan||bookOpen;
    if(probeScan){
      by('scan-label').textContent=archive?'Looking up IR record · S'+(pipetteLesson.index+1):(LessonBench.branchDay()||LessonBench.bonusDay())&&pipetteLesson?.paired?'Reading matched vials':pipetteLesson?'Reading probe vial':LessonBench.active()?'Acquiring reading':'Reading both vials';
      by('scan-time').textContent=archive?LessonBench.display().age.toFixed(4)+' min':min(probeScan.clock)+(LessonBench.active()?' a.u.':' min');
    }
    by('pip-controls').hidden=!tool.held||bookOpen||!!probeScan||view==='window'||view==='service';
    by('pip-access-volume').textContent=String(tool.volume).padStart(3,'0')+' μL';
    by('set-pipette').textContent=tool.load?'Find waste jar':'Set down';
    const design=LessonBench.designDay(), planned=LessonBench.plannedDay();
    const dosePhase=first()&&one.dosing(s)||[200,300,360,500].includes(pipetteLesson?.volume);
    const targetDose=pipetteLesson?.volume||one.doseVolume;
    by('pipette-fine').hidden=!design||pipetteLesson?.stage!=='dose';
    by('pip-controls').dataset.loaded=tool.load?'yes':'no';
    by('dose-volume').textContent='Set '+targetDose+' μL';
    by('dose-volume').hidden=!dosePhase||!!tool.load||tool.volume===targetDose||planned&&!guided();
    by('sample-volume').hidden=!(mixed()||pipetteLesson?.volume===50)||dosePhase||!!tool.load||tool.volume===core.aliquot;
    by('pip-controls').querySelectorAll('[data-dial]').forEach(b=>{
      const d=Number(b.dataset.dial);b.disabled=!!tool.load||(d<0?tool.volume<=50:tool.volume>=800);
      if(Math.abs(d)===50)b.textContent=d>0?'+':'−';
    });
    const loadName=tool.load?.role==='reference'?'A reference':tool.load?.role==='reaction'?'Reaction sample':tool.load?.kind==='sample'?names[tool.load.key]+' sample':reagentNames[tool.load?.reagent];
    const show=toolMessage||(tool.held?(tool.load?loadName+' · '+tool.load.volume+' μL loaded':'Pipette empty'):'');
    by('tool-feedback').textContent=show;by('tool-feedback').hidden=!show||bookOpen||!!probeScan||view==='window'||view==='service'||!!station;

    const active=ids();
    syncStand();
    for(const [id,b] of Object.entries(markers)){
      if(id==='rack:control'||id==='vials:control'){
        const named=archive?(id==='rack:control'?'C1_E1 reactor':'S2 vial'):pipetteLesson&&!LessonBench.branchDay()&&!LessonBench.bonusDay()?{'rack:control':'Reaction tube','vials:control':'Probe vial'}[id]:
          LessonBench.branchDay()&&!pipetteLesson.paired?{'rack:control':'Untreated tube','vials:control':'Untreated vial'}[id]:buttons[id];
        if(b.textContent!==named)b.textContent=named;
      }
      b.setAttribute('aria-pressed',String(id===station));
      if(!active.includes(id))b.hidden=true;
      else if(by('stage').classList.contains('no-3d'))b.hidden=false;
    }
    by('reset').textContent='Reset experiment';
    by('reset').hidden=!physical||(!LessonBench.active()&&!s.events.length);
    if(LessonBench.active())LessonBench.notebook();
    else bookDraw();
    renderReplay();emit();
  }
  function toolJob(action,data={}){
    // Kinetics uses discrete jobs. Latch each rate so the next replay
    // command and the current sweep/transfer stay synchronized.
    job={action,...data,at:performance.now()};
    if(!inFree&&!['bookLift','bookLower','dial'].includes(action))job.rate=GuidedPace.rate;
  }
  function lessonTool(part){
    if(probeScan)return;
    const p=LessonBench.pipetteInfo();
    if(!p)return;
    if(part==='pipette'&&tool.held)return;
    feedback='';station='';toolMessage='';
    if(part==='pipette'){
      AfterRun.pickUp(tool);toolJob('lift');
      if(guided()&&p.volume)toolMessage='Set '+p.volume+' μL, then tap the sample source.';
    }else if(part==='waste'){
      const disposed=AfterRun.discard(s,tool);
      if(disposed){
        toolJob('discard',disposed);toolMessage='Discarded '+disposed.volume+' μL into waste.';
        LessonBench.recordWaste(toolMessage);
      }else toolMessage='No liquid in the tip.';
    }else{
      const change=LessonBench.transfer(part,tool);
      toolMessage=change?.note||'';
      if(change?.job)toolJob(change.job,change.data);
    }
    draw();
  }
  // Only replay directs the camera during physical operations. Presets
  // selected by the user are handled separately by viewTo.
  function instrumentView(next){
    if(replayTarget!==null||view==='scan')view=next;
  }
  function lessonScan(commit,replay=false){
    if(probeScan||(!replay&&!LessonBench.pipetteInfo()?.inVial))return;
    LabSound.play('probe-scan');
    if(reduced()||by('stage').classList.contains('no-3d')){commit();return;}
    const rig=LessonBench.display();
    const ref={replay,at:performance.now(),duration:PROBE_SCAN_MS/GuidedPace.rate,clock:Math.round(rig.age*100),keys:rig.rig==='archive'?[rig.key]:undefined};
    probeScan=ref;instrumentView('scan');station=LessonBench.plannedDay()||LessonBench.bonusDay()?'':'probe';draw();
    probeWake=setTimeout(()=>{
      if(probeScan!==ref)return;
      probeScan=null;probeWake=null;instrumentView('probe');station=LessonBench.plannedDay()||LessonBench.bonusDay()?'':'probe';commit();
    },ref.duration);
  }
  function hit(part){
    if(view==='orientation'||view==='safety')return;
    if(inFree&&heldStock()==='Spinach'){
      if(bookOpen||probeScan||tool.held||G.held(glass)||carriedKit())return;
      if(part==='glass:tare'||part==='glass:unit')return freeHit(part);
      if(motion&&performance.now()<motion.start+motion.duration)return;
      if(part==='glass:leafBack'){
        const returned=Pigments.toBag(glass,heldStock());
        if(returned)animateEquipment('pan','bag',returned,false,false,true);
        return;
      }
      if(part!=='glass:pan'&&part!=='glass:mortar')return;
      const key=part.slice(6),amount=Pigments.fromBag(glass,heldStock(),key);
      if(amount){
        station='';focusGlass=key;
        if(key==='mortar'&&glass.vessels.mortar.slot==='pan')world.chlRun?.weighings.push(G.reading(glass));
        animateEquipment('bottle',key,amount,false,true,true);
      }
      return;
    }
    if(part==='glass:leafBack'||inFree&&!available(part))return;
    if(part==='pipette'&&tool.held){
      if(bookOpen||probeScan||deskOpen||replayTarget!==null||(!inFree&&!ids().includes('pipette')))return;
      station='';feedback='';
      if(inFree)return freeOperate('dropTool');
      if(tool.load)toolMessage=tool.load.volume+' μL in tip · Dispense or empty into waste first.';
      else{AfterRun.setDown(tool);toolMessage='';toolJob('lower');}
      return draw();
    }
    if(inFree){if(!bookOpen&&!probeScan)freeHit(part);return;}
    if(part==='desk'&&!bookOpen){openDesk();return;}
    if(bookOpen||probeScan||view==='service'&&part!=='calendar')return;
    if(window.labCourse?.handleHit(part))return;
    const [zone,key]=part.split(':');
    if(zone==='book'){openBook('intro');return;}
    if(zone==='dial'){turnDial(50);return;}
    feedback='';toolMessage='';
    if(zone==='pipette'){
      if(s.read||s.judgment||first()&&(!mixed()||!one.dosed(s)&&!one.dosing(s)))return;
      if(!tool.held){AfterRun.pickUp(tool);toolJob('lift');}
      const dosing=first()&&one.dosing(s);
      station='';
      if(guided())toolMessage=dosing?'Set 150 μL and tap Solvent or B stock.':mixed()?'Set 50 μL and tap a reaction tube.':'Adjust the dial, then tap a stock bottle.';
      return draw();
    }
    if(first()&&zone==='stock'){
      if(!one.dosing(s)||key==='A')return;
      station='';
      if(!tool.held)toolMessage='Pick up the pipette from its stand.';
      else if(tool.load)toolMessage='Tip loaded. Dispense into a tube or use the waste jar.';
      else if(tool.volume!==one.doseVolume)toolMessage='The paired dose is 150 μL.';
      else if(one.aspirate(s,tool,key)){
        toolJob('aspirate',{reagent:key,volume:tool.volume});toolMessage=reagentNames[key]+' · 150 μL loaded';
      }
      return draw();
    }
    if(first()&&zone==='rack'&&keys.includes(key)&&!one.dosed(s)){
      if(!one.dosing(s))return;
      station='';
      const dose=one.dose(s,tool,key);
      if(dose){
        toolJob('transfer',{key,...dose});
        toolMessage=one.dosed(s)?'Both doses delivered. Advance the timer before sampling.':names[key]+' · '+reagentNames[dose.reagent]+' added';
      }else toolMessage=s.dayOne.doses[key]?'This tube already received its dose.':
        key==='control'&&tool.load?.reagent==='B'?'Control receives solvent only. Put B into B+ or discard the tip.':'Load a 150 μL dose before dispensing.';
      return draw();
    }
    if(zone==='stock'&&!s.prepDone){
      station='';
      if(!tool.held){toolMessage='Pick up the pipette from its stand.';return draw();}
      if(AfterRun.aspirate(s,tool,key)){
        toolJob('aspirate',{reagent:key,volume:tool.volume});
        toolMessage=reagentNames[key]+' · '+tool.volume+' μL loaded';
      } else toolMessage='Tip loaded. Dispense into a tube or use the waste jar.';
      return draw();
    }
    if(zone==='rack'&&core.keys.includes(key)&&!s.prepDone&&tool.held){
      station='';
      const deposited=AfterRun.dispense(s,tool,key);
      if(deposited){
        toolJob('transfer',{key,...deposited});
        toolMessage=names[key]+' · '+volstr(key)+' total';
      }else toolMessage=tool.load?'That volume would overfill '+names[key]+'.':'No liquid in the pipette tip.';
      return draw();
    }
    if(zone==='stock')return;
    if(zone==='waste'){
      station='';
      const disposed=AfterRun.discard(s,tool);
      if(disposed)toolJob('discard',disposed);
      toolMessage=disposed?'Waste jar · '+s.waste+' μL total':'Waste jar · '+s.waste+' μL · no liquid in tip';
      return draw();
    }
    if(zone==='rack'&&core.keys.includes(key)&&mixed()&&!s.read){
      station='';
      if(!tool.held)toolMessage='Pick up the pipette from its stand.';
      else if(tool.load)toolMessage=tool.load.kind==='sample'?'Fill the '+names[tool.load.key]+' vial first, or discard into waste.':'Tip already loaded.';
      else if(tool.volume!==core.aliquot)toolMessage='Set the pipette to 50 μL for a sample.';
      else if(first()&&!one.readyToSample(s))toolMessage='Advance past 5.00 min after dosing before taking an aliquot.';
      else if(AfterRun.drawAliquot(s,tool,key)){
        toolJob('aspirateSample',tool.load);
        toolMessage=names[key]+' · 50 μL in tip. Select its vial.';
      }else toolMessage=s.tubes[key].sample?'This vial already holds a sample.':s.clock===s.tubes[key].start?'Advance the timer before sampling.':'Not enough liquid remains in this tube.';
      return draw();
    }
    if(zone==='vials'&&tool.load?.kind==='sample'){
      station='';
      const deposit=AfterRun.depositAliquot(s,tool,key);
      if(deposit){
        toolJob('depositSample',deposit);
        toolMessage=names[key]+' vial filled. Sample is still reacting.';
      }else toolMessage='This sample belongs in the '+names[tool.load.key]+' vial.';
      return draw();
    }
    station=part;
    if(['rack','vials','probe'].includes(zone))instrumentView(zone);
    if(zone==='timer'&&view!=='vials')instrumentView('rack');
    draw();
  }
  function commitProbe(run,ref){
    if(s!==run||ref!==probeScan)return;
    probeScan=null;probeWake=null;
    try{
      if(first()){
        if(!one.read(s))throw new Error('No A reading');
      }else core.change(s,'read');
      toolJob('read');
      instrumentView('probe');station='probe';
    }catch(e){feedback='The probe could not record these vials.';instrumentView('probe');station='probe';}
    draw();
  }
  function readProbe(){
    if(!canRead())return;
    LabSound.play('probe-scan');
    const run=s;
    feedback='';
    if(reduced()||by('stage').classList.contains('no-3d')){commitProbe(run,null);return;}
    const ref={at:performance.now(),duration:PROBE_SCAN_MS/GuidedPace.rate,clock:s.clock};
    probeScan=ref;instrumentView('scan');station=LessonBench.plannedDay()?'':'probe';draw();
    probeWake=setTimeout(()=>commitProbe(run,ref),ref.duration);
  }
  function operate(a,k){
    if(probeScan)return;
    if(inFree){freeOperate(a,k);return;}
    if(a==='read'){readProbe();return;}
    feedback='';
    try{
      const from=s.clock;
      if(a==='mix'){
        if(tool.load){feedback='Dispense or empty the tip into waste before mixing.';return draw();}
        if(first()){
          if(!one.mix(s))return;
        }else AfterRun.mix(s);
        AfterRun.setDown(tool);toolMessage='';
      }
      else if(a==='waitToDose'){
        if(!first()||!one.advanceToDose(s))return;
      }
      else {
        if(first()&&(a==='next'||a==='empty'||a==='wait'&&!canAdvance()))return;
        core.change(s,a,k,a==='wait'?step:undefined);
        if(a==='wait'&&first()&&!one.dosed(s)&&s.clock<one.pulse&&s.clock+step>one.pulse)step=one.pulse-s.clock<40?10:40;
      }
      const timeAction=a==='wait'||a==='waitToDose';
      toolJob(timeAction?'wait':a,timeAction?{from,to:s.clock,key:k}:{key:k});
      if(a==='mix'){instrumentView('rack');station='timer';}
      if(a==='quench'&&keys.some(key=>core.canQuench(s,key)))station='vials:'+keys.find(key=>core.canQuench(s,key));
      if(a==='quenchBoth'||a==='quench'&&keys.every(key=>s.tubes[key].sample&&!core.canQuench(s,key))){station='probe';instrumentView('probe');}
      if(a==='next'){station='';tool=AfterRun.pipette();toolMessage='';}
    }catch(e){feedback='This operation is not available. Check the tubes and samples.';}
    draw();
  }
  function tabTo(t){
    tab=t;
    tabs.forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.tab===tab));by('page-'+b.dataset.tab).hidden=b.dataset.tab!==tab;});
    if(!inFree)window.labCourse?.placeFigure(t);
    if(!inFree&&t==='results')LessonBench.resumeArchive();
    if(bookOpen&&!inFree)GuidedCues.decorate(picture(),tab);
  }
  function openBook(t){
    if(inFree){methods=t==='methods'||VisLab.practice;t='free';freeBookStamp='';}
    deskOpen=false;
    tabTo(t);by('book-pages').scrollTop=0;
    if(bookOpen)return;
    clearTimeout(bookDismissTimer);
    bookFocus=document.activeElement;bookOpen=true;
    const book=by('held-book');book.hidden=false;book.classList.remove('is-lowering');
    by('stage').classList.add('has-book');by('viewport').classList.add('holding-book');
    by('open-notes').setAttribute('aria-expanded','true');
    toolJob('bookLift');draw();by(inFree&&methods?'vis-field-close':view==='vis'?'vis-close':'put-notes').focus({preventScroll:true});
  }
  function lowerBook(restoreFocus=true){
    if(!bookOpen)return;
    bookOpen=false;
    const book=by('held-book');book.classList.add('is-lowering');
    const clean=()=>{
      if(bookOpen)return;
      book.hidden=true;book.classList.remove('is-lowering');VisLab.fieldBook(false);by('stage').classList.remove('has-book');by('viewport').classList.remove('holding-book');
      if(restoreFocus!==false){if(bookFocus&&!bookFocus.hidden&&bookFocus.isConnected)bookFocus.focus({preventScroll:true});else by('open-notes').focus({preventScroll:true});}
    };
    by('open-notes').setAttribute('aria-expanded','false');toolJob('bookLower');draw();
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)clean();else bookDismissTimer=setTimeout(clean,310);
  }
  function connect(w){
    w.addEventListener('click',e=>{
      const b=e.target.closest('[data-op]');if(!b)return;
      const {op,arg}=b.dataset;
      if(op==='hit')hit(arg);
      else if(op==='notes')openBook(arg);
      else if(op==='dismiss'){station='';feedback='';draw();}
      else operate(op,arg);
      const next=[...w.querySelectorAll('[data-op]')].find(b=>b.dataset.op===op&&b.dataset.arg===arg&&!b.disabled);
      if(e.detail===0&&next)next.focus({preventScroll:true});
    });
    w.addEventListener('change',e=>{
      if(inFree||LessonBench.active())return;
      if(e.target.dataset.input==='step')step=Number(e.target.value);
      const ref=e.target.dataset.input;
      feedback='';draw();
      if(ref)w.querySelector('[data-input="'+ref+'"]')?.focus({preventScroll:true});
    });
  }
  const markers=Object.fromEntries(Object.entries(buttons).map(([id,name])=>{
    const b=document.createElement('button');b.type='button';b.className='marker';b.textContent=name;b.dataset.part=id;b.hidden=true;
    b.onclick=()=>hit(id);by('markers').append(b);return [id,b];
  }));
  markers['glass:leafBack'].id='return-leaf';
  markers['probe:mode'].id='probe-lcd';
  markers['probe:scan'].id='probe-key';
  const probeMenu=FreeBenchUI.probeMenu(markers.probe,markers['probe:mode'],mode=>{
    if(inFree&&!bookOpen&&!probeScan&&available('probe')&&!tool.held&&!G.held(glass)&&F.setMode(sandbox,mode))draw();
  });
  function syncStand(){
    const stand=markers.pipette;
    if(inFree&&!tool.held){
      for(const [i,b] of [stand,markers['pipette:2']].entries()){
        const tip=tool.docks[i];
        b.textContent='P'+(i+1)+(tip.load?' •':'');
        b.setAttribute('aria-label','Pipette '+(i+1)+' · '+tip.volume+' μL'+
          (tip.load?' · '+F.liquidName(tip.load)+' · '+tip.load.volume+' μL loaded':''));
      }
      return;
    }
    stand.textContent=tool.held?'Stand':buttons.pipette;
    stand.setAttribute('aria-label',tool.held?'Stand · Return pipette':buttons.pipette);
  }
  const expand=()=>{
    LabSound.stopContact();
    const on=by('viewport').classList.toggle('is-expanded');
    const label=on?'Exit expanded view':'Expand view';
    by('expand').setAttribute('aria-expanded',String(on));by('expand').setAttribute('aria-label',label);by('expand').lastElementChild.textContent=label;
    by('expand').focus({preventScroll:true});
  };
  by('expand').onclick=expand;
  by('desk-close').onclick=()=>closeDesk();
  by('turn-room').onclick=()=>{if(!inFree&&view==='calendar')viewTo('room');};
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(pendingNote){cancelNote();draw();return;}
    if(window.labCourse?.snapshot()?.terminalOpen){window.labCourse.closeTerminal();return;}
    if(bookOpen){lowerBook();return;}
    if(deskOpen){closeDesk();return;}
    if(by('viewport').classList.contains('is-expanded'))expand();
  });
  function turnDial(v){
    if(inFree){
      if(!tool.held||tool.load)return;
      tool.volume=Math.max(1,Math.min(800,tool.volume+v));
      // Safari may leave the field focused when tapping a stepper.
      by('free-pipette-volume').value=String(tool.volume);
      if(job?.action!=='lift'||(performance.now()-job.at)*(job.rate||1)>560)toolJob('dial',{direction:Math.sign(v)});
      draw();return;
    }
    const fine=LessonBench.designDay()&&Math.abs(v)===10&&tool.held&&!tool.load;
    if(fine)tool.volume=Math.min(800,Math.max(50,tool.volume+v));
    if(fine||AfterRun.dial(tool,v)){
      toolMessage='';
      if(job?.action!=='lift'||(performance.now()-job.at)*(job.rate||1)>560)toolJob('dial',{direction:Math.sign(v)});
      draw();
    }
  }
  by('pip-controls').querySelectorAll('[data-dial]').forEach(b=>b.onclick=()=>turnDial(Number(b.dataset.dial)));
  function setVolume(value){
    if(!tool.load&&tool.held){
      const direction=Math.sign(value-tool.volume);
      tool.volume=value;toolMessage='';toolJob('dial',{direction});draw();
    }
  }
  by('sample-volume').onclick=()=>setVolume(core.aliquot);
  by('dose-volume').onclick=()=>{
    const v=LessonBench.pipetteInfo()?.volume;
    setVolume(v||one.doseVolume);
  };
  by('free-pipette-volume').oninput=e=>{if(inFree&&tool.held&&!tool.load&&F.isVolume(Number(e.target.value))){const volume=Number(e.target.value),direction=Math.sign(volume-tool.volume);tool.volume=volume;if(direction)toolJob('dial',{direction});syncFreeDial();emit();}};
  by('free-pipette-volume').onblur=e=>{if(inFree&&!F.isVolume(Number(e.target.value)))e.target.value=String(tool.volume);};
  by('station').addEventListener('input',e=>{
    if(inFree&&e.target.matches('[data-free-step]')&&e.target.value&&e.target.validity.valid)
      freeStep=e.target.valueAsNumber;
  });
  by('free-observations').oninput=e=>{if(inFree)sandbox.observations=e.target.value;};
  by('tip-waste').onclick=()=>{if(inFree&&tool.held&&tool.load)hit('waste');};
  by('set-pipette').onclick=()=>{
    if(inFree){freeOperate('dropTool');return;}
    if(tool.load){instrumentView('waste');station='';toolMessage='Tap the waste jar to empty the tip.';}
    else{AfterRun.setDown(tool);toolMessage='';toolJob('lower');}
    draw();
  };
  for(const id of ['station','shortcuts'])connect(by(id));
  const toggleCourseNotebook=()=>{if(view==='orientation'||view==='safety')return;if(bookOpen)lowerBook();else{if(!inFree)window.labCourse?.closeTerminal();openBook('intro');}};
  by('open-notes').onclick=toggleCourseNotebook;
  const refreshPaperCue=()=>{if(!inFree&&bookOpen)GuidedCues.decorate(picture(),tab);};
  by('held-book').addEventListener('change',refreshPaperCue);
  by('held-book').addEventListener('click',refreshPaperCue);
  by('put-notes').onclick=lowerBook;by('book-in-view').onclick=()=>inFree&&!bookOpen?openBook('methods'):toggleCourseNotebook();
  tabs.forEach(b=>b.onclick=()=>{tabTo(b.dataset.tab);by('book-pages').scrollTop=0;});
  by('calc-left').onchange=by('calc-right').onchange=()=>{by('difference').hidden=true;};
  by('forecast-form').addEventListener('input',()=>{
    if(probeScan||s.read)return;
    forecastDirty=true;
    by('forecast-state').textContent=s.forecasts[s.round]?'Unsaved changes. The last saved hypothesis remains on record.':'Save this to compare it with the probe reading later.';
  });
  by('forecast-form').onsubmit=e=>{
    e.preventDefault();
    if(probeScan)return;
    const value=id=>by(id).value;
    const saved=AfterRun.saveForecast(s,{
      model:value('forecast-model'),age:value('forecast-age')===''?null:Math.round(Number(value('forecast-age'))*100),
      delta:value('forecast-delta')===''?null:Number(value('forecast-delta')),why:value('forecast-why')
    });
    if(saved){forecastDirty=false;drawForecast();}
    else by('forecast-state').textContent='Choose a model and check the optional values.';
  };
  by('prob-run').onchange=clearProbability;
  by('do-prob').onclick=calculateProbability;
  by('do-compare').onclick=()=>{
    const find=id=>{const [i,k]=by(id).value.split(':');return {i,k,reading:s.pairs[i]?.[k]};};
    const left=find('calc-left'),right=find('calc-right'),a=left.reading,b=right.reading;
    if(!a||!b)return;
    const d=AfterRun.difference(a,b), el=by('difference');el.hidden=false;
    const paired=left.i===right.i&&left.k!==right.k;
    if(paired&&by('prob-run').value!==left.i){by('prob-run').value=left.i;clearProbability();}
    const note=paired?(left.k==='control'?'<p>The model update below uses the opposite subtraction: B+ minus Control.</p>':''):'<p>This subtraction is descriptive only. The model update uses B+ and Control from one recorded pair.</p>';
    el.innerHTML='<p><code>ΔC = '+num(a.y)+' − ('+num(b.y)+') = '+num(d.c)+' mM</code></p><p><code>Δt = '+min(a.age)+' − '+min(b.age)+' = '+min(d.t)+' min</code></p>'+
      (d.t?'<p>These readings represent different reaction ages.</p>':'<p>These readings represent the same reaction age.</p>')+note;
  };
  by('interpret').onsubmit=e=>{
    e.preventDefault();
    if(by('decision').value==='')return;
    const previous=s.judgment;AfterRun.conclude(s,Number(by('decision').value));draw();
    if(!previous&&s.judgment&&read()){
      const r=read(),answer=['Model I','Model II','Not enough evidence'][s.judgment.answer];
      window.labCourse?.finish(7,['Your conclusion: '+answer+'.','Last pair: ΔC '+signed(r.delta)+' mM; Control '+min(r.control.age)+' min, B+ '+min(r.spike.age)+' min.'],BookReview.physicalSeven(s,core,ReversibleLab));
    }
  };
  by('review').onclick=()=>operate('review');
  by('day-one-prediction').addEventListener('input',e=>{
    if(first()&&!Object.keys(s.dayOne.doses).length)s.dayOne.prediction=e.target.value;
  });
  by('day-one-bench').onclick=()=>{lowerBook(false);hit(mixed()?'timer':'rack:mix');};
  by('day-one-subtract').onclick=()=>{
    const p=read();if(!first()||!p)return;
    const result=one.evaluate(p,s.dayOne.doses.spike==='B');
    const el=by('day-one-difference');el.hidden=false;
    el.innerHTML='<p><strong>Measured ΔA:</strong> '+num(p.spike.y)+' − '+num(p.control.y)+' = '+signed(p.delta)+' mM</p>'+
      '<p><strong>Age difference:</strong> '+min(p.spike.age-p.control.age)+' min</p>'+
      (result.predicted===null?'<p>Do not compare these as a matched pair.</p>':
        '<p><strong>Predicted ΔA:</strong> Closed '+signed(result.predicted)+' mM · Open 0.000 mM</p>'+
        '<p>Each reading has noise σ = 0.020 mM; their difference has σ ≈ '+one.pairSD.toFixed(3)+' mM.</p>');
  };
  by('day-one-decide').onsubmit=e=>{
    e.preventDefault();if(!first()||by('day-one-answer').value==='')return;
    const j=one.conclude(s,Number(by('day-one-answer').value));if(!j)return;
    const p=read();
    window.labCourse?.finish(1,[
      'Your conclusion: '+one.names[j.answer]+'. Evidence: '+one.names[j.support]+'.',
      'A probe: Control '+num(p.control.y)+' mM at '+min(p.control.age)+' min; B+ '+num(p.spike.y)+' mM at '+min(p.spike.age)+' min. ΔA '+signed(p.delta)+' mM.',
      'Hidden system: '+one.names[j.model]+'.'+(s.dayOne.prediction.trim()?' Prediction: '+s.dayOne.prediction.trim():'')
    ],BookReview.physicalOne(s,one));
    draw();
  };
  by('day-one-retry').onclick=()=>{reset();openBook('intro');};
  function reset(mode=s.mode){
    stopReplay();by("replay-status").textContent="";window.labCourse?.beginRun();
    clearTimeout(probeWake);probeWake=null;probeScan=null;
    LessonBench.reset(window.labCourse?.snapshot().day);
    window.labCourse?.overview();
    cameraReset++;
    s=createRun(mode,window.labCourse?.snapshot().day??entry.day.id);view=LessonBench.onDesk()?'desk':'room';deskOpen=false;job=null;station='';feedback='';tool=AfterRun.pipette();toolMessage='';if(bookOpen)lowerBook();step=guided()?100:10;
    by('decision').value='';by('day-one-answer').value='';by('day-one-difference').hidden=true;oneShown=null;
    by('observations').value='';lastLog=-1;lastPairCount=-1;forecastRound=0;draw();
  }
  by('reset').onclick=()=>{
    if(inFree&&VisLab.pending)return;
    if(!inFree&&view==='vis'){VisLab.restart();return;}
    if(!inFree){reset();return;}
    if((sandbox.events.length||sandbox.observations.trim())&&!confirm('Clear the free bench and its notebook? Guided progress is not affected.'))return;
    clearTimeout(probeWake);probeWake=null;probeScan=null;
    cancelNote();
    washStatus='';focusGlass='';added=0;amountInput.value='0.001';motion=null;glass=G.create();flowTime=performance.now();sandbox=F.create();freeTool=tool=AfterRun.pipette();freeStep=1;
    F.initPipettes(tool);
    world.clock={elapsed:0,minutes:IronLab.dryMinutes,rate:world.clock?.rate||IronLab.rate,until:null};VisLab.saveBench();
    Object.assign(world,{glass,tool,sandbox,inserted:false,cell:null,blank:false,blankC:0,phase:'ready',emissions:[],instrument:''});
    job=null;feedback='';toolMessage='';station='';freeBookStamp='';
    if(bookOpen)lowerBook(false);
    walking=false;view='room';cameraReset++;draw();
  };
  modes.forEach(b=>b.onchange=()=>switchMode(b.value));
  views.forEach(b=>b.onclick=()=>{
    if(inFree||b.hidden||b.disabled)return;
    if(b.dataset.view==='desk')openDesk();
    else if(b.dataset.view==='terminal')window.labCourse.openTerminal();
    else viewTo(b.dataset.view);
  });
  window.afterHours={settleWater,shakeBack,leaveEyeLevel,cancelNote,carriedStock:()=>heldStock(),
    chargeBurette(source,ms,sent){
      if(!inFree||bookOpen||probeScan||tool.held||!buretteDocked()||
         (heldStock()||G.held(glass))!==source||motion&&!motion.pulse&&performance.now()<motion.start+motion.duration)return 0;
      if(motion?.pulse)motion=null;
      const ul=G.charge(glass,source,ms,sent);
      if(ul)meter();
      return ul;
    },
    endCharge(amount,tapSource){
      if(!inFree||!amount)return;
      station='';added=0;focusGlass='burette';toolMessage='';
      if(tapSource&&!reduced()){
        const pulse=motion={source:tapSource,destination:'burette',amount:amount/1000,start:performance.now(),duration:330,pulse:true};
        setTimeout(()=>{if(motion===pulse){motion=null;draw();}},pulse.duration);
      }
      draw();
    },
    drainBurette(){
      if(!inFree||bookOpen||probeScan||carriedKit()!=='burette'||G.held(glass)||transitStock())return 0;
      const ul=G.drainBurette(glass,(dest,n,load)=>F.addLiquid(sandbox,dest,n,load));
      if(ul){station='';focusGlass='';toolMessage='';draw();}
      return ul;
    },
    stockPour(id,ms,expected){
      const name=heldStock();
      if(name!==expected)return '';
      if(id==='burette'&&!buretteDocked())return '';
      if(!inFree||bookOpen||probeScan||tool.held||G.held(glass)||
        motion&&motion.source!=='bottle'&&performance.now()<motion.start+motion.duration)return '';
      settleWater();
      const v=id==='burette'?glass.burette:glass.vessels[id];
      if(!v)return '';
      if(name===VisBench.powder||G.salts[name]){
        const mass=G.salts[name]?G.tipIron(glass,name,id,ms):G.tipCurcumin(glass,name,id,ms);
        if(!mass)return '';
        station='';toolMessage='';added=mass;focusGlass=id;
        animateEquipment('bottle',id,mass,false,true);
        return +(mass*1000).toFixed(1)+' mg added';
      }
      if(!G.liquids.includes(name))return '';
      let amount;
      if(VisLab.practice&&!world.ironRun&&!world.clockRun&&!world.chlRun&&id!=='burette'&&G.stocks.includes(name)){
        const before=v.ml;
        const error=VisBench.pourStock(VisLab.run,id,ms<180?75:ms,name);
        if(error)return error;
        amount=v.ml-before;
      }else amount=G.stockPour(glass,name,id,ms);
      if(!amount)return v.sealed?'Capped':name===Pigments.standard&&!glass.chlStock?'Empty standard':'Full';
      station='';toolMessage='';added=0;focusGlass=id;
      if(ms<180||id==='burette')animateEquipment('bottle',id,amount);
      else{motion=null;LabSound.play('pour');draw();}
      return +amount.toFixed(3)+' mL added'+(G.strength(v.solution)?' · '+G.strength(v.solution):'');
    },
    recordLevel(id){
      if(!VisLab.practice||bookOpen||!eyeSlot||readingId!=='flask2')return;
      VisBench.read(VisLab.run,id);
      draw();
    },
    pourSalt(id,ms){
      if(inFree&&!bookOpen&&!probeScan&&!tool.held&&G.held(glass)==='jar'&&G.acceptsSolid(glass,id))
        freeHit('glass:'+id,undefined,ms);
    },
    loadScoop(grams){
      if(inFree&&!bookOpen&&!probeScan&&G.held(glass)==='scoop'&&!glass.dose)freeHit('glass:salt',grams);
    },
    bindEquipment(fn,stock,docked,transit,kit,reach){hoseReach=reach;carriedKit=kit;available=fn;heldStock=stock;buretteDocked=docked;transitStock=transit;},
    collectWaste(){
      if(!inFree||bookOpen||probeScan||tool.held||G.held(glass)||transitStock())return 0;
      const amount=F.handoffWaste(sandbox,carriedKit());
      if(amount){station='';toolMessage='';draw();}
      return amount;
    },
    equipmentChanged(){
      if(!inFree)return;
      if(motion?.source==='bottle')motion=null;
      if(carriedKit()==='burette')focusGlass='';
      probeMenu.close();
      station='';toolMessage='';feedback='';
      draw();
    },
    inspectGlass(id){
      if(!inFree||bookOpen||probeScan||G.held(glass)||tool.held||glass.vessels[id]?.slot!=='table')return;
      if(stickPending(id))return true;
      focusGlass=id;added=0;draw();
    },
    suspendPlate(hold){
      settleWater();
      if(hold){
        glass.magnet.paused=true;clearTimeout(motorWake);
        if(glass.magnet.on)emit();
      }
      else delete glass.magnet.paused;
    },
    slideGlass(id,point){
      const lifted=glass.magnet.paused;
      if(lifted)this.suspendPlate(false);
      if(!inFree||bookOpen||probeScan||tool.held)return;
      if(point&&(point.slot!=='plate'||available('glass:plate'))&&G.slide(glass,id,point)){
        if(id==='filter'&&!hoseReach(glass.vessels.filter))delete glass.vessels.filter.hose;
        focusGlass=id;added=0;toolMessage='';station='';
        landing(id);
        draw();
      }else if(lifted)draw();
    },
    placeGlass(point){
      if(!inFree||bookOpen||probeScan||tool.held||motion&&performance.now()<motion.start+motion.duration)return;
      settleWater();
      const id=G.held(glass);
      if(!G.place(glass,id,point))return;
      focusGlass=id;added=0;
      motion=null;station='';toolMessage='';
      landing(id);
      draw();
    },
    setWalking(on){
      if(on)probeMenu.close();
      if(inFree&&!on)LabSound.stopContact();
      if(walking===on)return;
      walking=on;
      if(view==='room')return;
      if(inFree)drawFree();
      else emit();
    },
    picture,hit,lessonTool,lessonScan,openDesk,guidedMode:guided,
    previewTrace(){if(!inFree&&LessonBench.bonusDay())emit();},
    lessonRefresh(from,to,mixedTube,note=''){
      // Worksheet ages are model inputs, not actions on the bench timer.
      if(!LessonBench.onDesk()){
        if(mixedTube)toolJob('mix');
        else if(to>from)toolJob('wait',{from:Math.round(from*100),to:Math.round(to*100)});
      }
      if(note)toolMessage=note;
      draw();
    },
    designStatus(note){toolMessage=note;draw();},
    designInstrument(target,commit){if(probeScan)return;instrumentView(target);station='';commit();},
    lessonStation(part){if(probeScan)return;if(bookOpen)lowerBook(false);instrumentView(part==='probe'?'probe':'rack');station=part;if(replayTarget!==null)cameraReset++;draw();},
    courseView(next){if(next==='orientation'&&(inFree||view!=='calendar'))return;if(next==='safety'&&(inFree||view!=='calendar'))return;if(inFree){if(next==='calendar')switchMode('guided',true);return;}if(bookOpen)lowerBook(false);deskOpen=false;view=next;station='';cameraReset++;draw();},
    courseBook(next){openBook(next);},
    closeCourseBook(){if(bookOpen)lowerBook(false);},
    resetCourse(){reset();},
    refreshCourse(){draw();},
    graphicsFallback(){
    by('stage').classList.add('no-3d');draw();
  }};
  // Park the Guided calendar before the first paint, just as on a mode switch.
  if(entry.free)switchMode('lab');
  else draw();
})();
