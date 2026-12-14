'use strict';
function createBranchBench(random=Math.random) {
  const model = typeof module === 'undefined' ? BranchLab : require('./terminal/branch-core.js');
  const review = typeof module === 'undefined' ? BookReview : require('./book-review.js');
  const choices = ['Serial', 'Parallel', 'Insufficient evidence'];
  const batch = model.draw(random), portion=500, volume=300, aliquot=50;
  const tubes={control:'Control',spike:'B+'}, keys=Object.keys(tubes);
  const reagents={control:'solvent',spike:'B'};
  const stockNames={A:'A stock',solvent:'solvent'};
  const prep={control:{A:0,solvent:0},spike:{A:0,solvent:0}};
  const added={control:false,spike:false}, vial={control:false,spike:false}, removed={control:0,spike:0};
  let mode='', time=null, species='', locked=false, started=false, age=0, read=null;
  const paired=()=>mode==='pulse';
  const present=()=>paired()?keys:['control'];
  const tubeName=key=>paired()?tubes[key]:'Untreated';
  const prepMissing=()=>present().flatMap(key=>Object.keys(prep[key]).filter(r=>prep[key][r]<portion).map(reagent=>({key,reagent})));
  const fmt=(x,n=3)=>x.toFixed(n);
  const target=()=>Math.round(100*(time+(paired()?model.spikeAt:0)))/100;
  const nextDose=()=>paired()?keys.find(k=>!added[k]):null;
  const nextSample=()=>present().find(k=>!vial[k]);
  const stage=()=>!locked?'plan':!started?(prepMissing().length?'prep':'mix'):paired()&&age<model.spikeAt?'wait-dose':
    nextDose()?'dose':age<target()?'wait-sample':read?'complete':nextSample()?'sample':'read';
  const validPlan=()=>model.valid({mode,time,species});
  const splits=p=>{const i=Math.round(1000*p);return [fmt(i/10,1)+'%',fmt((1000-i)/10,1)+'%',i/10];};
  function info(){
    const phase=stage(), missing=prepMissing(), pending=phase==='prep'?missing[0]:null;
    const key=pending?.key??(phase==='dose'?nextDose():phase==='sample'?nextSample():null);
    return {stage:phase,locked,started,paired:paired(),atDose:age>=model.spikeAt,dosed:!nextDose(),prepMissing:missing,
      volume:phase==='prep'?portion:phase==='dose'?volume:phase==='sample'?aliquot:0, key,reagent:pending?.reagent??(phase==='dose'?reagents[key]:null),
      nextAge:phase==='wait-dose'?model.spikeAt:time!==null?target():null,
      selected:phase==='sample'?{t:age}:null, reference:false,inVial:phase==='read',count:read?present().length:0, finished:!!read};
  }
  const previewTime=()=>time===null?'':fmt(target(),2);
  const button=(action,label,pressed)=>'<button type="button" data-exp="'+action+'"'+(pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+label+'</button>';
  function planPage(){
    const modeLabel=paired()?'Matched pair':'Untreated tube';
    const check='<div class="branch-plan-note"><strong>Keep the comparison fair.</strong> Both tubes start alike. At t = 2.00, add 300 μL solvent to Control and 300 μL B stock to B+. Read the same species at the same reaction age.</div>';
    const recipe='<div class="branch-plan-note"><strong>Starting solution'+(paired()?' · per tube':'')+'.</strong> Use the bench pipette to combine 500 μL of A stock (2.00 a.u.) with 500 μL of solvent in each empty tube. This gives 1.000 mL at [A] = 1.000 a.u. Start the clock by mixing after preparation.</div>';
    if(locked)return '<div class="design-plan branch-plan"><h3 id="design-plan-title" tabindex="-1">Filed experiment plan</h3><dl class="branch-plan-record"><div><dt>Setup</dt><dd>'+modeLabel+
      '</dd></div><div><dt>Reaction age</dt><dd>t = '+previewTime()+'</dd></div><div><dt>Probe channel</dt><dd>['+species+
      ']</dd></div></dl>'+recipe+(paired()?check:'')+'<button type="button" data-design-close>Back to the bench</button></div>';
    return '<div class="design-plan branch-plan"><h3 id="design-plan-title" tabindex="-1">Experiment plan</h3>'+
      '<h4>Tube setup</h4><div class="design-doses" role="group" aria-label="Tube setup">'+button('mode-observe','<strong>Untreated tube</strong><small>Measure one sample</small>',mode==='observe')+
      button('mode-pulse','<strong>Matched pair</strong><small>Control and B+</small>',mode==='pulse')+'</div>'+
      (mode?recipe:'')+(paired()?check:'')+'<h4>Sampling time</h4>'+
      (mode?'<div class="design-doses branch-options" role="group" aria-label="Sampling time">'+model.times[mode].map(t=>button('age-'+t,fmt(t,2),t===time)).join('')+
        '</div><p class="design-foot">'+(paired()?'Time after the addition at t = 2.00.':'Time since mixing.')+(time!==null?' The timer stops at t = '+previewTime()+'.':'')+'</p>':'<p class="design-foot">Choose a tube setup first.</p>')+
      '<h4>Probe channel</h4><div class="design-doses branch-options" role="group" aria-label="Probe channel">'+model.species.map(x=>button('channel-'+x,'['+x+']',x===species)).join('')+
      '</div><p class="design-foot">Choose a setup, time and channel before you go to the bench.</p>'+
      '<button type="button" data-exp="lock-plan"'+(validPlan()?'':' disabled')+'>Lock plan and go to bench</button></div>';
  }
  function panel(){return '<p>Preparation, mixing, timed additions, sampling and scanning are recorded here.</p>'+(locked?'':'<button type="button" data-bench-book="plan">Open experiment plan</button>');}
  function display(){
    const readings=read?[['CTRL ['+species+']',read.control],...(paired()?[['B+ ['+species+']',read.added]]:[])]:[];
    const volumes=Object.fromEntries(keys.map(k=>[k,prep[k].A+prep[k].solvent+(added[k]?volume:0)-removed[k]]));
    return {age,readings,mode:'pipette',rig:'branch',paired:paired(),channel:species,volumes,vials:{...vial}};
  }
  function act(action){
    if(!locked){
      if(/^mode-(pulse|observe)$/.test(action)){
        const next=action.slice(5);
        if(mode!==next){mode=next;time=null;}
      }else if(action.startsWith('age-')&&model.times[mode]?.includes(Number(action.slice(4))))time=Number(action.slice(4));
      else if(action.startsWith('channel-')&&model.species.includes(action.slice(8)))species=action.slice(8);
      else if(action==='lock-plan'&&validPlan()){locked=true;return 'Filed the experiment plan for ['+species+'] at t = '+previewTime()+'.';}
      return '';
    }
    const p=info();
    if(action==='mix-tube'&&p.stage==='mix'){
      started=true;
      return (paired()?'Mixed both matched tubes':'Mixed the untreated tube')+' at t = 0.00. Initial [A] = 1.000 a.u.';
    }
    if(action==='advance-clock'&&['wait-dose','wait-sample'].includes(p.stage)){
      age=p.nextAge;
      return 'Timer stopped at t = '+fmt(age,2)+'.';
    }
    if(action==='read-vial'&&p.stage==='read'){
      read=model.read(batch,{mode,time,species});
      return paired()?'Scanned both vials on ['+species+']. Readings filed in Results.':'Scanned the untreated vial on ['+species+']. Reading filed in Results.';
    }
    return '';
  }
  function transfer(part,tool){
    const fail=note=>({note}), move=(note,job,data)=>({note,job,data});
    if(!tool.held)return fail('Pick up the pipette first.');
    const p=info(), load=tool.load;
    if(p.stage==='prep'){
      const [zone,key]=part.split(':');
      if(zone==='stock'&&p.prepMissing.some(x=>x.reagent===key)){
        if(load)return fail('The tip already holds liquid.');
        if(tool.volume!==portion)return fail('Dial 500 μL for the starting solution.');
        tool.load={role:'branch-prep',reagent:key,volume:portion};
        return move('Drew 500 μL of '+stockNames[key]+'.','aspirate',tool.load);
      }
      if(zone==='rack'&&load?.role==='branch-prep'&&load.volume===portion&&p.prepMissing.some(x=>x.key===key&&x.reagent===load.reagent)){
        prep[key][load.reagent]=portion;tool.load=null;
        return move('Dispensed 500 μL of '+stockNames[load.reagent]+' into '+tubeName(key)+'.'+
          (prepMissing().length?'':' Preparation complete. Select Mixer.'),'transfer',{...load,key});
      }
      if(zone==='rack'&&load?.role==='branch-prep')return fail('This tube does not need that stock. Choose a highlighted tube or empty the tip into waste.');
      return fail('Prepare each empty tube with 500 μL of A stock and 500 μL of solvent.');
    }
    if(p.stage==='dose'){
      const name=p.reagent==='B'?'B stock':'solvent';
      if(part==='stock:'+p.reagent){
        if(load)return fail('The tip already holds liquid.');
        if(tool.volume!==volume)return fail('Dial 300 μL for the matched additions.');
        tool.load={role:'branch-dose',reagent:p.reagent,key:p.key,volume};
        return move('Drew 300 μL of '+name+'.','aspirate',tool.load);
      }
      if(part==='rack:'+p.key&&load?.role==='branch-dose'&&load.key===p.key&&load.reagent===p.reagent&&load.volume===volume){
        added[p.key]=true;tool.load=null;
        return move('Dispensed 300 μL of '+name+' into '+tubes[p.key]+' at t = 2.00.','transfer',load);
      }
      return fail('The '+tubes[p.key]+' tube is due for 300 μL of '+name+'.');
    }
    if(p.stage!=='sample')return fail('No aliquot is due at this timer setting.');
    if(part==='vials:'+p.key){
      if(load?.kind!=='sample'||load.key!==p.key||load.volume!==aliquot)return fail('Use the aliquot from the matching reaction tube.');
      tool.load=null;vial[p.key]=true;
      return move('Filled the '+tubeName(p.key)+' vial with 50 μL.','depositSample',load);
    }
    if(part!=='rack:'+p.key)return fail('The '+tubeName(p.key)+' vial needs a sample from its matching tube.');
    if(load)return fail('The tip already holds liquid.');
    if(tool.volume!==aliquot)return fail('Dial 50 μL for sampling.');
    if(display().volumes[p.key]<aliquot)return fail('There is not enough liquid in that reaction tube.');
    tool.load={role:'branch-sample',kind:'sample',key:p.key,volume:aliquot};removed[p.key]+=aliquot;
    return move('Drew 50 μL from '+tubeName(p.key)+' at t = '+fmt(age,2)+'.','aspirateSample',tool.load);
  }
  function savedResult(saved){
    if(!saved?.title||!Array.isArray(saved.observed)||!saved.observed.length)return null;
    const match=/^(Effect of added B on|Untreated) ([ABC])$/.exec(saved.title);
    if(!match)return null;
    const savedMode=match[1]==='Untreated'?'observe':'pulse', savedSpecies=match[2], [savedTime,signal]=saved.observed[0];
    const fitted={mode:savedMode,species:savedSpecies,time:savedTime};
    if(!model.valid(fitted)||!Number.isFinite(signal))return null;
    const values=/Readings: control (-?\d+\.\d{3}), B\+ (-?\d+\.\d{3})\./.exec(saved.note??'');
    return {fitted,signal,control:savedMode==='observe'?signal:values?Number(values[1]):null,added:values?Number(values[2]):null};
  }
  const currentResult=()=>read?{fitted:{mode,time,species},signal:read.signal,control:read.control,added:paired()?read.added:null}:null;
  function resultsPage(saved) {
    const header='<h3 id="design-results-title">Probe readings</h3>';
    const archive=!locked?savedResult(saved):null, current=currentResult()??archive;
    const [i,ii,width]=splits(current?model.infer(current.fitted,current.signal).prob:.5);
    const odds='<div class="design-posterior"><div class="design-odds-heading"><strong>Model probabilities</strong><span>'+
      (current?(current.fitted.mode==='pulse'?'After the paired read':'After the untreated reading'):'Before the probe read')+
      '</span></div><div class="design-odds-labels"><span>Serial <b>'+i+'</b></span><span>Parallel <b>'+ii+
      '</b></span></div><div class="design-odds-bar" aria-hidden="true"><i style="width:'+width+'%"></i></div></div>';
    if(!current)return header+odds+'<p>No readings yet. Fill the planned vial'+(paired()?'s':'')+' and start the probe.</p>';
    const cp=current.fitted, delta=cp.mode==='pulse';
    const row=(heading,value)=>'<tr><th scope="row">'+heading+'</th><td>'+fmt(value)+'</td></tr>';
    return header+odds+'<table class="design-readings"><caption>'+(archive?'Last completed run':'Current run')+' · ['+cp.species+
      '] at t = '+fmt(cp.time+(delta?model.spikeAt:0),2)+'</caption><thead><tr><th scope="col">Sample</th><th scope="col">Reading <small>(a.u.)</small></th></tr></thead><tbody>'+
      (current.control!==null?row(delta?'Control':'Untreated',current.control):'')+
      (current.added!==null?row('B+',current.added):'')+(delta?row('Δ['+cp.species+'] (B+ − Control)',current.signal):'')+
      '</tbody></table><p class="design-odds-note">'+
      (delta?'The paired difference updates both models together. '+(archive&&current.control===null?'This older run saved only the difference. ': ''):'The untreated reading updates both models. ')+
      'Each probability includes all three rate variants for that mechanism.</p>';
  }
  function summary(choice){
    if(!read)return [];
    const r=currentResult(),evidence=model.infer(r.fitted,r.signal);
    return [(paired()?'Matched pair; equal-volume additions at t = 2.00. ':'Untreated tube. ')+'['+species+'] at reaction age '+fmt(age,2)+'.',
      'Your conclusion: '+(choices[choice]??choice)+'. Evidence at the 80% threshold: '+choices[evidence.support]+'.',
      'Serial posterior: '+splits(evidence.prob)[0]+'. '+(species==='A'?'Both mechanisms consume A identically.':'The inference includes all three rate variants of each mechanism.')];
  }
  function figures(){
    if(!read)return [];
    return [{title:paired()?'Effect of added B on '+species:'Untreated '+species,x:paired()?'Time after B addition':'Reaction age',
      y:(paired()?'Δ[':'[')+species+'] (a.u.)',labels:choices.slice(0,2),
      series:[model.cases[1],model.cases[4]].map(h=>review.line(0,Math.max(...model.times[mode]),t=>model.expected(h,{mode,species,time:t}))),
      observed:[[time,read.signal]], note:(paired()?'B+ minus Control after adding 0.300 B at t = 2. Readings: control '+fmt(read.control)+', B+ '+fmt(read.added)+'. ':'No B added. ')+
        'Curves show the middle rate for each mechanism.'}];
  }
  return {info,replayState:info,planPage,resultsPage,panel,act,transfer,ready:()=>!!read,summary,figures,choices,display};
}
if(typeof module!=='undefined')module.exports=createBranchBench;
