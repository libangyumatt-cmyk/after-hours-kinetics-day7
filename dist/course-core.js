'use strict';
const LabCourseCore=(()=>{
  const Review=typeof module==='undefined'?BookReview:require('./book-review.js');
  const days=[
    {id:1,file:'baseline.html',short:'One Curve',title:'One Curve, Two Mechanisms',goal:'Change the system so two matching curves separate.',task:'Dose the two tubes at the bench, measure A at the same reaction age, and submit what the data support.',
     notes:['An undisturbed A curve can fit either a closed A ⇌ B system or an open system where A is supplied and lost. Matching that curve is not enough to identify a mechanism.','The A probe measures A only. Compare an equal-volume dose in the two tubes, then ask whether the measured difference distinguishes the candidates.']},
    {id:2,file:'prediction.html',short:'Rate Law',title:'From Arrows to Readouts',goal:'Turn a rate law into a concentration.',task:'At the west-wall calculation desk, choose a condition and watch the rate law and both B yields get worked out.',
     notes:['An arrow defines what can happen, not how much will happen. For first-order A → B, k = ln(2)/t½ and [A](t) = [A]₀e⁻ᵏᵗ. In a closed one-to-one conversion, B gained equals A consumed.','The two quiz schemes produce the same A curve but distribute the consumed material differently. Follow each branch to calculate B rather than fitting a later reading.']},
    {id:3,file:'design.html',short:'Six Points',title:'A Six-Point Budget',goal:'Choose measurements without letting shared bias fool you.',task:'Allocate up to six points on the Plan page, then carry out that plan at the bench.',
     notes:['All readings in a run share a fixed instrument offset, in addition to independent measurement noise. Repeating an identical reading reduces random scatter but cannot remove the offset.','File your plan, then pipette 500 μL of A stock (2.00 a.u.) and 500 μL of solvent into the empty reaction tube. Preparation costs no points. Mix to start the timer, reach each scheduled age, and transfer 50 μL into the probe vial for each reading. If you planned a B spike, pipette its volume at t = 5. The clock pauses during handling; the model neglects volume changes from dosing and sampling.']},
    {id:4,file:'sequence.html',short:'Next Read',title:'Measure, Then Decide',goal:'Decide whether the next reading is worth its cost.',task:'Take a first reading, adapt or stop, then submit a conclusion.',
     notes:['A fixed plan spends the same points whatever the first reading says. Here you can stop early or choose a new measurement based on the current evidence.','A known reference measurement can help separate a shared offset from a genuine concentration difference. An inconclusive result can be the right stopping decision for a weak experiment.']},
    {id:5,file:'probability.html',short:'Posterior',title:'Where Do the Probabilities Come From?',goal:'Turn predictions and readings into model probabilities.',task:'At the west-wall calculation desk, compare three slips from one run: first reading, repeat, and reference.',
     notes:['For each mechanism and rate candidate, ask how plausible the reading would be under its prediction and noise model. Multiply the likelihood by the prior, then normalize all four candidate weights together.','To get a mechanism probability, sum the weights for its fast and slow variants. A repeat with the same instrument offset is not independent evidence about that offset.']},
    {id:6,file:'branch.html',short:'Where Is C?',title:'Where Does C Come From?',goal:'Test whether B is an intermediate or a side product.',task:'File the setup, sampling time and probe channel on the Plan page. Prepare your starting solution at the bench before mixing.',
     notes:['In the serial candidate, A → B → C. In the parallel candidate, A → B and A → C, so B is not the source of C. The arrows in this particular simulation are irreversible; the next experiment relaxes that assumption.','Pipette 500 μL of 2.00 a.u. A stock and 500 μL of solvent into each empty tube. The starting concentration is therefore 1.000 a.u. Mix to start the timer. Compare Control and B+ at the same reaction age; in a matched run, add equal volumes of solvent and B stock at t = 2.00. The model uses a fixed B pulse and neglects subsequent dilution. An A-only readout need not distinguish the pathways, even if the observed curve is precise.']},
    {id:7,file:'reversible.html',short:'Two Tubes',title:'When Should You Sample?',goal:'Choose a time that separates two reversible mechanisms.',task:'Run the physical two-tube protocol or complete the original prediction and sampling worksheet.',
     notes:['Both candidates allow A ⇌ B. Either can ultimately make more C from added B, but the time course differs depending on which state feeds C directly.','The physical bench uses your own stock volumes and records aspiration, deposition, quench, and readout separately. The original worksheet keeps the controlled prediction exercise available.']},
    {id:8,file:'stress.html',short:'Model Check',title:'The Better Model Can Still Be Wrong',goal:'Check if either candidate predicts a different intervention.',task:'Add 200 μL solvent to Control and 200 μL B stock to B+. Mix, choose a time and transfer 50 μL from each tube to its own vial. Scan both at the C probe.',
     notes:['Both models have A ⇌ B. Only B feeds C in I, only A in II. 200 μL of 2.00 stock in a final 1 mL adds 0.400 in arbitrary units. Compare the difference in C across each pair. Use one or two B trials to lock predictions for a fresh A spike.','Compare the simulated A-spike mean to both prediction intervals. A failure is evidence to reconsider the candidate set, not permission to tune it on the held-out data and claim a pass.']},
    {id:9,file:'snar.html',short:'SNAr Data',title:'Is the Amine Just a Reactant?',goal:'Test two rate laws against held-out reaction data.',task:'Advance the timer to the end of stage 2. Transfer 50 μL from C1_E1 to vial S2 and scan. Lock the predictions, then repeat with vial S3 after the phenol feed.',
     notes:['Follow one vessel through four feeds. You replay two endpoints. Reveal the remaining records in Results. The pipette is a teaching aid. The original study used in-situ IR calibrated against HPLC.','The models are fit on stages 1 and 2 and tested against stages 3 and 4 without refitting. Compare how each follows the observed concentration, but do not treat a better fit as proof of a unique mechanism.']}
  ];
  const instruments=['room','prep','rack','vials','probe'];
  const desk=['room','desk'];
  const dayViews={1:instruments,2:desk,3:instruments,4:instruments,5:desk,
    6:instruments,7:instruments,8:instruments,9:['room','rack','vials','probe']};
  function cameraViews(day,{free=false,overlay=false}={}){
    return free||overlay?[]:dayViews[day]??[];
  }
  const defaultDay=1;
  const get=id=>days.find(d=>d.id===Number(id))??null;
  function entry(search){
    const params=new URLSearchParams(search);
    if(!params.has('day')&&!params.has('guided')&&params.get('mode')!=='guided'){
      return {day:get(defaultDay),view:'room',free:true};
    }
    const linked=get(params.get('day'));
    return {day:linked??get(defaultDay),view:linked?([2,5].includes(linked.id)?'desk':'room'):'calendar'};
  }
  function cleanMeasurements(rows){
    if(!Array.isArray(rows))return [];
    return rows.slice(0,6).flatMap(row=>row&&(row.age===null||(Number.isFinite(row.age)&&row.age>=0&&row.age<=120))&&
      Number.isFinite(row.value)&&Math.abs(row.value)<100&&Number.isFinite(row.pI)&&row.pI>=0&&row.pI<=1?
      [{age:row.age,value:row.value,pI:row.pI}]:[]);
  }
  function load(value){
    try {
      const entries=JSON.parse(value??'{}');
      if(!entries||typeof entries!=='object'||Array.isArray(entries))return {};
      const results={};
      for(const d of days){
        const record=entries[d.id];
        if(!record||typeof record!=='object')continue;
        const summary=Array.isArray(record.summary)?record.summary.filter(x=>typeof x==='string').slice(0,3).map(x=>x.slice(0,400)):[];
        if(typeof record.finished!=='string'||!Number.isFinite(Date.parse(record.finished)))continue;
        const review=Review.clean(record.review);
        const measurements=[3,4].includes(d.id)?cleanMeasurements(record.measurements):[];
        results[d.id]={finished:record.finished,summary,...(review.length?{review}:{}),...(measurements.length?{measurements}:{})};
      }
      return results;
    }catch{return {};}
  }
  function record(results,id,summary,now=new Date(),figures,rows){
    if(!get(id))return results;
    const lines=Array.isArray(summary)?summary.filter(x=>typeof x==='string').map(x=>x.replace(/\s+/g,' ').trim().slice(0,400)).filter(Boolean).slice(0,3):[];
    const review=Review.clean(figures);
    const measurements=[3,4].includes(Number(id))?cleanMeasurements(rows):[];
    return {...results,[id]:{finished:now.toISOString(),summary:lines,...(review.length?{review}:{}),...(measurements.length?{measurements}:{})}};
  }
  const fromFile=file=>days.find(d=>d.file===file)?.id??null;
  return {days,cameraViews,defaultDay,get,entry,load,record,fromFile};
})();
if(typeof module!=='undefined')module.exports=LabCourseCore;
