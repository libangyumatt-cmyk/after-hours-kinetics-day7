'use strict';
function createDesignBench(seed = Math.floor(Math.random() * 4294967296)) {
  const model = typeof module === 'undefined' ? Design : require('./terminal/design-core.js');
  const review = typeof module === 'undefined' ? BookReview : require('./book-review.js');
  const counts = model.channels.map(() => 0);
  const choices = ['Model I', 'Model II', 'Evidence is inconclusive'];
  const volumes = model.doses.map(d => Math.round(d.amount * 1000));
  const sampleVolume = 50, prepVolume = 500;
  const prep = {A:0, solvent:0}, stockNames = {A:'A stock', solvent:'solvent'};
  const prepMissing = () => Object.keys(prep).filter(r => prep[r] < prepVolume);
  const recipe = '<p class="design-foot"><strong>Starting solution (0 points).</strong> Pipette 500 μL of A stock (2.00 a.u.) and 500 μL of solvent into the empty reaction tube. Mix the prepared tube to start at [A] = 1.000 a.u.</p>';
  let dose = 0, batch = null, started = false, dosed = false, age = 0, removed = 0, inVial = false;
  const observed = [];
  const label = t => t === null ? 'A reference' : 'A at t = ' + t;
  const ready = () => !!batch && observed.length === batch.data.length;
  const budget = () => model.cost(dose, counts) + ' of 6 points allocated.';
  const next = () => batch?.data[observed.length];
  const selected = () => started && dosed && next() && (next().t === null || next().t === age) ? next() : null;
  const stage = () => !batch ? 'plan' : !started ? (prepMissing().length ? 'prep' : 'mix') : !dosed ? (age < 5 ? 'wait-dose' : 'dose') :
    ready() ? 'complete' : inVial ? 'read' : selected() ? 'sample' : 'wait-sample';
  function info() {
    const step = stage(), o = selected();
    return {stage:step, locked:!!batch, started, dosed, atDose:age >= 5, inVial, selected:o ? {t:o.t} : null,
      reference:o?.t === null, prepMissing:prepMissing(), volume:step === 'prep' ? prepVolume : step === 'dose' ? volumes[dose] : step === 'sample' ? sampleVolume : 0,
      nextAge:step === 'wait-dose' ? 5 : next()?.t, count:observed.length, finished:ready()};
  }
  const display = () => {
    const last = observed.at(-1);
    return {age, volume:prep.A + prep.solvent + (dosed ? volumes[dose] : 0) - removed, vial:inVial, mode:'pipette', rig:'design',
      readings:last ? [[last.t === null ? 'REFERENCE' : '[A]',last.y]] : []};
  };
  function validChange(i, delta) {
    const proposed = counts.slice();
    proposed[i] += delta;
    return model.valid(dose, proposed);
  }
  function planPage() {
    const allocated = model.cost(dose, counts);
    const pips = Array.from({length:6},(_,i)=>'<i class="'+(i<allocated?'filled':'')+'"></i>').join('');
    const budgetStrip = '<div class="design-budget"><span>POINTS</span><span class="design-pips" aria-hidden="true">'+pips+'</span><output aria-live="polite">'+allocated+' / 6</output></div>';
    if (batch) {
      return '<div class="design-plan"><h3 id="design-plan-title" tabindex="-1">Filed sampling plan</h3>'+budgetStrip+
        recipe+'<p>'+(dose ? model.doses[dose].label+' at t = 5.00 · '+volumes[dose]+' μL from B stock.' : 'No B spike.')+'</p>'+
        '<ol class="design-queue">'+batch.data.map((row,i)=>'<li><span>'+label(row.t)+'</span><span>'+
        (i < observed.length ? 'Recorded' : i === observed.length ? 'Next' : 'Planned')+'</span></li>').join('')+'</ol>'+
        '<button type="button" data-design-close>Back to the bench</button></div>';
    }
    const stepper = (kind, i, c, disabled) => '<button type="button" data-exp="'+kind+'-'+i+'" aria-label="'+
      (kind==='plus'?'Add ':'Remove ')+(c.t===null?'A reference':'sample at '+c.t)+'"'+(disabled?' disabled':'')+'>'+
      (kind==='plus'?'+':'−')+'</button>';
    return '<div class="design-plan"><h3 id="design-plan-title" tabindex="-1">Sampling plan</h3>'+budgetStrip+recipe+
      '<h4>B spike <small>at t = 5</small></h4><div class="design-doses" role="group" aria-label="B spike">'+
      model.doses.map((d,i)=>'<button type="button" data-exp="dose-'+i+'" aria-pressed="'+(dose===i)+'"'+
        (model.valid(i,counts)?'':' disabled')+'><strong>'+d.label+'</strong><small>'+
        (i ? volumes[i]+' μL · ' : '')+d.cost+' pt'+(d.cost===1?'':'s')+'</small></button>').join('')+
      '</div><h4>Readings <small>cost per reading</small></h4><div class="design-options">'+model.channels.map((c,i)=>
        '<div class="design-option"><span>'+(c.t===null?'A reference <small>(0.400)</small>':c.label)+' <small>· '+c.cost+' pt'+(c.cost===1?'':'s')+'</small></span>'+
        '<div class="design-qty">'+stepper('minus',i,c,!validChange(i,-1))+'<output aria-label="'+(c.t===null?'A reference':c.label)+' planned">'+counts[i]+'</output>'+
        stepper('plus',i,c,!validChange(i,1))+'</div></div>').join('')+'</div><p class="design-foot">'+
      'Reserve at least one reaction sample. You can leave points unused.</p><button type="button" data-exp="lock-plan"'+
      (model.hasSample(counts)?'':' disabled')+'>Lock plan and go to bench</button></div>';
  }
  function panel() {
    if (!batch) return '<p>Preparation, mixing, transfers and timer changes will appear here.</p><button type="button" data-bench-book="plan">Open sampling plan</button>';
    return '<p>Preparation, mixing, transfers, timer changes and probe use are recorded here.</p>';
  }
  // Recompute each prefix with the joint shared-offset likelihood. Multiplying
  // independent likelihoods here would count the same instrument bias twice.
  const updateRows=(doseIndex,data)=>data.map(({t,y},i)=>({
    age:t,value:y,pI:doseIndex>=0?model.infer(doseIndex,data.slice(0,i+1)).prob:null
  }));
  const measurements=()=>updateRows(dose,observed);
  const split=(p)=>{const x=Math.round(p*1000);return [(x/10).toFixed(1)+'%',((1000-x)/10).toFixed(1)+'%',x/10];};
  function resultsPage(saved,savedMeasurements=[]) {
    let rows = measurements(), archived = false, approximate = false;
    if (!batch && savedMeasurements.length) {
      rows = savedMeasurements;
      archived = true;
    } else if (!batch && saved?.title === 'Your six-point experiment' && Array.isArray(saved.observed)) {
      // Older completed runs retain exact reaction samples in the figure and a
      // three-decimal reference in its caption. Mark reconstructed values.
      const data = saved.observed.filter(([t,y])=>Number.isFinite(t)&&Number.isFinite(y)).map(([t,y])=>({t,y}));
      const note = saved.note??'';
      const ref = /Reference \(true 0\.400\): (-?\d+\.\d{3})\./.exec(note);
      if (ref) data.push({t:null,y:Number(ref[1])});
      const di=model.doses.findIndex(d=>note.startsWith(d.label+' at t = 5.'));
      rows=updateRows(di,data);
      archived=rows.length>0;
      approximate=!!ref&&di>=0;
    }
    const header='<h3 id="design-results-title">Probe readings</h3>';
    const last=rows.at(-1), p=last?last.pI:0.5;
    let odds='';
    if (Number.isFinite(p)) {
      const [i,ii,bar]=split(p);
      odds='<div class="design-posterior"><div class="design-odds-heading"><strong>Model probabilities</strong><span>'+
        (rows.length?'After '+rows.length+' reading'+(rows.length===1?'':'s'):'Before the first reading')+'</span></div>'+
        '<div class="design-odds-labels"><span>Model I <b>'+i+'</b></span><span>Model II <b>'+ii+'</b></span></div>'+
        '<div class="design-odds-bar" aria-hidden="true"><i style="width:'+bar+'%"></i></div></div>';
    }
    if (!rows.length) return header+odds+'<p>No readings yet. Read a prepared vial on the A probe to add a row.</p>';
    return header+odds+'<table class="design-readings"><caption>'+(archived?'Last completed run':'Current run')+'</caption>'+
      '<thead><tr><th scope="col">Sample</th><th scope="col">Reading <small>(a.u.)</small></th><th scope="col">Model I</th><th scope="col">Model II</th></tr></thead><tbody>'+
      rows.map(o=>{
        const [i,ii]=Number.isFinite(o.pI)?split(o.pI):['—','—'];
        return '<tr><th scope="row">'+label(o.age)+(o.age===null?'<small>Known: 0.400 a.u.</small>':'')+
          '</th><td>'+o.value.toFixed(3)+'</td><td class="design-prob-i">'+i+'</td><td class="design-prob-ii">'+ii+'</td></tr>';
      }).join('')+'</tbody></table>'+
      '<p class="design-odds-note">'+(approximate?'Archived probabilities are approximate: the saved reference was rounded. ':'')+
      (Number.isFinite(p)?'Each row uses all readings up to that point, accounting for one shared instrument offset.':'This older run did not retain enough detail to recover the probabilities.')+'</p>';
  }
  function act(action) {
    const match = /^(dose|plus|minus)-(\d+)$/.exec(action);
    if (!batch && match) {
      const i = Number(match[2]);
      if (match[1] === 'dose' && model.valid(i, counts)) dose = i;
      else if (match[1] !== 'dose' && model.channels[i]) {
        const delta = match[1] === 'plus' ? 1 : -1;
        if (validChange(i, delta)) counts[i] += delta;
      }
      return '';
    }
    if (!batch && action === 'lock-plan' && model.hasSample(counts) && model.valid(dose,counts)) {
      batch = model.produce(seed, dose, counts);
      return 'Filed the sampling plan. '+budget();
    }
    const step = stage();
    if (action === 'mix-tube' && step === 'mix') {
      started = true;dosed = dose === 0;
      return 'Mixed the 1000 μL A solution at t = 0.00. Initial [A] = 1.000 a.u.';
    }
    if (action === 'advance-clock' && (step === 'wait-dose' || step === 'wait-sample')) {
      age = step === 'wait-dose' ? 5 : next().t;
      return 'Timer stopped at t = ' + age.toFixed(2) + '.';
    }
    if (action === 'read-vial' && step === 'read') {
      const o = next();
      observed.push(o);inVial = false;
      return label(o.t)+' · '+o.y.toFixed(3)+(ready()?'. Sampling plan complete.':'.');
    }
    return '';
  }
  function transfer(part, tool) {
    const fail = note => ({note});
    const move = (note,job,data) => ({note,job,data});
    if (!tool.held) return fail('Pick up the pipette first.');
    const p = info(), load = tool.load;
    if (p.stage === 'prep') {
      const reagent = part.startsWith('stock:') ? part.slice(6) : '';
      if (p.prepMissing.includes(reagent)) {
        if (load) return fail('The tip already holds liquid.');
        if (tool.volume !== prepVolume) return fail('Dial 500 μL for the starting solution.');
        tool.load = {role:'design-prep', reagent, volume:prepVolume};
        return move('Drew 500 μL of '+stockNames[reagent]+'.','aspirate',tool.load);
      }
      if (part === 'rack:control' && load?.role === 'design-prep' && p.prepMissing.includes(load.reagent) && load.volume === prepVolume) {
        prep[load.reagent] += load.volume;tool.load = null;
        return move('Dispensed 500 μL of '+stockNames[load.reagent]+' into the reaction tube.'+
          (prepMissing().length?'':' Preparation complete. Select Mixer.'),'transfer',{...load,key:'control'});
      }
      return fail('Prepare the empty reaction tube with 500 μL each of A stock and solvent.');
    }
    if (p.stage === 'dose') {
      if (part === 'stock:B') {
        if (load) return fail('The tip already holds liquid.');
        if (tool.volume !== p.volume) return fail('This plan calls for '+p.volume+' μL of B stock.');
        tool.load = {role:'pulse', reagent:'B', volume:p.volume};
        return move(p.volume+' μL B stock in the tip.','aspirate',tool.load);
      }
      if (part === 'rack:control' && load?.role === 'pulse' && load.volume === p.volume) {
        dosed = true;tool.load = null;
        return move('Dispensed '+p.volume+' μL B stock at t = 5.00.','transfer',{key:'control',...load});
      }
      return fail('The reaction tube is waiting for its planned B dose.');
    }
    if (p.stage !== 'sample') return fail('There is no aliquot due at this timer setting.');
    const target = next();
    if (part === 'vials:control') {
      if (load?.kind !== 'sample' || load.selection !== target || load.volume !== sampleVolume) return fail('Draw the planned 50 μL aliquot first.');
      tool.load = null;inVial = true;
      return move('Filled the probe vial with 50 μL.','depositSample',{key:'control',volume:sampleVolume});
    }
    const source = p.reference ? 'stock:ref' : 'rack:control';
    if (part !== source) return fail(p.reference ? 'This reading uses the A reference bottle.' : 'This reading uses the reaction tube.');
    if (load) return fail('The tip already holds liquid.');
    if (tool.volume !== sampleVolume) return fail('Set the pipette to 50 μL for an aliquot.');
    if (!p.reference && display().volume < sampleVolume) return fail('The reaction tube does not have enough liquid.');
    tool.load = {role:p.reference?'reference':'reaction', kind:'sample', key:'control', volume:sampleVolume, selection:target};
    if (p.reference) return move('Drew 50 μL from the A reference bottle.','aspirate',{reagent:'ref',volume:sampleVolume});
    removed += sampleVolume;
    return move('Drew 50 μL from the reaction tube at t = '+age.toFixed(2)+'.','aspirateSample',tool.load);
  }
  function summary(choice) {
    if (!ready()) return [];
    const result = model.infer(dose, observed);
    return ['Your conclusion: ' + (choices[choice] ?? choice), model.doses[dose].label + '. ' + budget(),
      'P(Model I) = ' + split(result.prob)[0] + ' with a shared offset. Evidence: ' + choices[result.support] + '.'];
  }
  function figures() {
    if (!ready()) return [];
    const ref = observed.find(o => o.t === null);
    return [{title:'Your six-point experiment', x:'Time', y:'[A]', labels:['Model I','Model II'],
      series:[0,1].map(m => review.line(0,13,t => model.expected(dose,m,t))),
      observed:observed.filter(o => o.t !== null).map(o => [o.t,o.y]),
      note:model.doses[dose].label + ' at t = 5. Lines exclude the shared offset.' +
        (ref ? ' Reference (true 0.400): ' + ref.y.toFixed(3) + '.' : '')}];
  }
  return {replayState:info,planPage,resultsPage,measurements,info,transfer,panel,act,ready,summary,figures,choices,display};
}
if (typeof module !== 'undefined') module.exports = createDesignBench;
