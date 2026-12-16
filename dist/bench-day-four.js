'use strict';
function createPipetteSequence(seed){
  const sequence=typeof module==='undefined'?createManualSequence:require('./bench-manual-sequence.js');
  const base=sequence(seed);
  const prepVolume=500, doseVolume=200, sampleVolume=50;
  const prep={A:0,solvent:0}, prepNames={A:'A stock',solvent:'solvent'};
  let started=false, dosed=false, selected=null, inVial=false, removed=0, ticks=0;
  const atDose=()=>ticks>=500;
  const age=()=>ticks/100;
  const clockText=()=>age().toFixed(2);
  const isReference=()=>selected?.t===null;
  const prepMissing=()=>Object.keys(prep).filter(key=>prep[key]<prepVolume);
  const expectedVolume=()=>!started&&prepMissing().length?prepVolume:!dosed?(atDose()?doseVolume:0):selected!==null&&!inVial?sampleVolume:0;
  const display=()=>({...base.display(),
    age:age(),
    volume:prep.A+prep.solvent+(dosed?doseVolume:0)-removed,vial:inVial,mode:'pipette'});
  const info=()=>({started,measured:base.ready(),
    canAcquire:base.allowed(null)||base.allowed(age())||base.allowed((ticks+1)/100),atDose:atDose(),dosed,selected,inVial,reference:isReference(),volume:expectedVolume(),prepMissing:prepMissing()});
  const button=(action,label)=>'<button type="button" data-exp="'+action+'">'+label+'</button>';
  const choose=(part,label)=>'<button type="button" data-bench-go="'+part+'">'+label+'</button>';
  const timer=limit=>'<p class="instrument-digits">'+clockText()+' <small>a.u.</small></p>'+
    '<div class="manual-clock"><label for="day-four-target">Target reaction age <small>(a.u.)</small></label>'+
    '<input id="day-four-target" name="targetAge" type="number" inputmode="decimal" min="'+clockText()+
    '" max="'+limit+'" step="0.01" value="'+clockText()+'">'+button('advance-clock','Advance timer')+'</div>';
  function panel(part){
    if(part==='book'){
      const intro='<p>Start with the empty reaction tube. Pipette 500 μL of 2.00 a.u. A stock and 500 μL of solvent into it, then mix to start the clock. Set the timer to t = 5 and pipette in 200 μL of B stock. To measure, set the timer to the reaction age you want, then transfer 50 μL into the probe vial. For a reference, sample from the separate 0.400 a.u. A reference bottle.</p>';
      return (dosed?'':intro)+'<p>The simulated 200 μL B dose delivers the prescribed 0.40 concentration-unit pulse. The kinetic model neglects changes in volume from dosing and sampling.</p>'+
        base.status()+'<p>All readings in this run share one instrument offset.</p><button type="button" data-bench-book="measurements">Open measurements</button>';
    }
    if(!started){
      const state='<p>Reaction tube: '+(prep.A+prep.solvent)+' / 1000 μL. A stock: '+prep.A+' / 500 μL. Solvent: '+prep.solvent+' / 500 μL.</p>';
      if(part!=='rack')return state+'<p>The timer starts at mixing.</p>'+choose('rack','Go to the tube rack');
      if(!prepMissing().length)return state+'<p>Both transfers are complete. Mix to start at t = 0.</p>'+button('mix-tube','Mix prepared tube');
      return state+'<p>Use the pipette to transfer 500 μL of A stock and 500 μL of solvent into the reaction tube.</p>'+
        choose('pipette','Pick up pipette')+prepMissing().map(k=>choose('stock:'+k,k==='A'?'A stock':'Solvent')).join('')+
        choose('rack:control','Reaction tube');
    }
    if(!atDose())return part==='timer'?'<p>B is due at t = 5.00. Enter a target up to 5.00 to advance the timer.</p>'+timer('5.00'):
      '<p>A tube started at t = 0. B is due at t = 5.</p>'+choose('timer','Go to timer');
    if(!dosed)return '<p>B pulse due at t = 5. Use 200 μL B stock in the reaction tube.</p>'+
      choose('pipette','Pick up pipette')+choose('stock:B','B stock')+choose('rack:control','Reaction tube');
    if(part==='timer'&&selected===null){
      const fee=base.cost(age()), sample=base.allowed(age())?
        button('sample-now','Sample at '+clockText()+' · '+fee+' pt'+(fee===1?'':'s')):
        '<p>'+(ticks===500?'Advance past 5.00 before sampling.':base.remaining()<fee?'Not enough points for a sample at this age.':'This age already has two readings.')+'</p>';
      return base.status()+timer('14.00')+'<p>Reaction readings cost 1 point through t = 8.00, then 2. A reference costs 2 and does not advance the timer.</p>'+
        '<div class="row">'+sample+(base.allowed(null)?button('sample-reference','Select A reference · 2 pts'):'')+'</div>'+
        (base.ready()?'<p>You can stop and submit a conclusion after any reading.</p>':'');
    }
    if(selected===null)return '<p>No sample selected. Choose the next acquisition on the timer, or submit your conclusion if you have evidence.</p>'+choose('timer','Go to timer');
    const which=isReference()?'A reference (0.400 a.u.)':'Reaction at t = '+selected.t.toFixed(2);
    if(inVial)return '<p>Probe vial: '+which+' · 50 μL.</p>'+(part==='probe'?button('read-vial','Read probe vial'):choose('probe','Go to probe'));
    return '<p>'+which+' selected. Transfer a 50 μL aliquot into the probe vial.</p>'+
      choose('pipette','Pick up pipette')+choose(isReference()?'stock:ref':'rack:control',isReference()?'A reference':'Reaction tube')+
      choose('vials:control','Probe vial');
  }
  function act(action,values={}){
    if(!started&&action==='mix-tube'){
      if(prepMissing().length)return 'Add both 500 μL transfers before mixing.';
      started=true;return 'Mixed the prepared 1000 μL tube at t = 0. Initial [A] = 1.000 a.u.';
    }
    if(started&&selected===null&&action==='advance-clock'){
      if(atDose()&&!dosed)return 'Pipette the B dose before advancing past 5.00.';
      const input=String(values.targetAge??'').trim();
      if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(input))return 'Enter a time with up to two decimal places.';
      const target=Math.round(100*Number(input)), max=dosed?1400:500;
      if(target<=ticks)return 'Set a time later than '+clockText()+'. To repeat a reading, sample at the current age.';
      if(target>max)return dosed?'The last available time is 14.00.':'Stop at 5.00 for the B pulse first.';
      ticks=target;
      return !dosed&&atDose()?'Stopped at t = 5.00 for the B pulse.':'Advanced the timer to t = '+clockText()+'.';
    }
    if(dosed&&selected===null&&['sample-now','sample-reference'].includes(action)){
      const t=action==='sample-reference'?null:age();
      if(!base.allowed(t))return 'That acquisition is not available.';
      selected={t};
      return (t===null?'A reference':'A at t = '+t.toFixed(2))+' selected. Transfer 50 μL into the probe vial.';
    }
    if(dosed&&selected!==null&&inVial&&action==='read-vial'){
      const result=base.read(selected.t);selected=null;inVial=false;return result;
    }
    return 'Follow the selected sample through the pipette and probe vial.';
  }
  function transfer(part,tool){
    const fail=(note)=>({note});
    if(!tool.held)return fail('Pick up the pipette from its stand.');
    const load=tool.load;
    const make=(note,job,data)=>({note,job,data});
    const check=vol=>!load&&tool.volume===vol;
    if(!started){
      if(part==='rack:control'){
        if(load?.role!=='prep'||!prepMissing().includes(load.reagent)||load.volume!==prepVolume)return fail('Load 500 μL of a missing reagent first.');
        prep[load.reagent]+=load.volume;tool.load=null;
        return make('Dispensed 500 μL '+prepNames[load.reagent]+'. '+(prepMissing().length?'Prepare the remaining reagent.':'Both transfers complete. Select Mixer.'),
          'transfer',{key:'control',...load});
      }
      const reagent=part.startsWith('stock:')?part.slice(6):'';
      if(!prepMissing().includes(reagent))return fail('Prepare the empty tube with A stock and solvent, 500 μL each.');
      if(!check(prepVolume))return fail(load?'The tip already holds liquid.':'Set the pipette to 500 μL for preparation.');
      tool.load={role:'prep',reagent,volume:prepVolume};
      return make('500 μL '+prepNames[reagent]+' loaded. Select the reaction tube.','aspirate',tool.load);
    }
    if(!dosed&&part==='stock:B'){
      if(!atDose())return fail('Advance to t = 5.00 before adding B.');
      if(!check(doseVolume))return fail(load?'The tip already holds liquid.':'Set the pipette to 200 μL for the B dose.');
      tool.load={role:'pulse',reagent:'B',volume:doseVolume};
      return make('200 μL B stock loaded. Select the reaction tube.','aspirate',{reagent:'B',volume:doseVolume});
    }
    if(!dosed&&part==='rack:control'){
      if(!atDose()||load?.role!=='pulse'||load.volume!==doseVolume)return fail('Load 200 μL from B stock first.');
      dosed=true;tool.load=null;
      return make('Dispensed 200 μL B stock into the reaction tube at t = 5.00.','transfer',{key:'control',...load});
    }
    if(!dosed||selected===null)return fail('Select a sample or reference on the timer.');
    if(inVial)return fail('The probe vial already holds this sample.');
    if(part==='vials:control'){
      if(load?.kind!=='sample'||load.selection!==selected||load.volume!==sampleVolume)return fail('Draw a 50 μL aliquot from the selected source first.');
      tool.load=null;inVial=true;
      return make('Filled the probe vial with 50 μL. Select the probe to read it.','depositSample',{key:'control',volume:sampleVolume});
    }
    const wanted=isReference()?'stock:ref':'rack:control';
    if(part!==wanted)return fail(isReference()?'Draw this sample from the A reference bottle.':'Draw this sample from the reaction tube.');
    if(!check(sampleVolume))return fail(load?'The tip already holds liquid.':'Set the pipette to 50 μL for sampling.');
    if(!isReference()&&display().volume<sampleVolume)return fail('Not enough liquid remains in the reaction tube.');
    tool.load={role:isReference()?'reference':'reaction',kind:'sample',key:'control',volume:sampleVolume,selection:selected};
    if(isReference())return make('50 μL A reference loaded. Fill the probe vial.','aspirate',{reagent:'ref',volume:sampleVolume});
    removed+=sampleVolume;
    return make('50 μL reaction sample loaded. Fill the probe vial.','aspirateSample',tool.load);
  }
  return {...base,panel,act,display,info,transfer};
}
if(typeof module!=='undefined')module.exports=createPipetteSequence;
