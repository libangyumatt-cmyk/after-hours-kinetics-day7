'use strict';
// Bonus experiments reuse the original model and the immutable published
// series. Only completed, matched pairs or aligned records count as evidence.
const BonusBench=(()=>{
  const keys=['control','spike'];
  const label=k=>k==='control'?'Control':'Spike';
  function stress(model){
    const rows=[],choices=['Both passed','One passed','Neither passed'];
    let ranges=null,validation=null,pair,review=false;
    // 200 µL of 2.00 stock in a 1 mL final volume delivers the original
    // 0.400 excess. Both tubes start with the same 800 µL background.
    const dose=1000*model.dose/2,sample=50;
    const fresh=()=>({stock:ranges?'A':'B',started:false,age:0,added:{},vials:{},removed:{control:0,spike:0}});
    pair=fresh();
    const stage=()=>validation?'complete':review?'review':!keys.every(k=>pair.added[k])?'prep':
      !pair.started?'mix':!pair.age?'time':!keys.every(k=>pair.vials[k])?'sample':'read';
    function info(){
      const step=stage();
      return {stage:step,started:pair.started,volume:step==='prep'?dose:step==='sample'?sample:0,
        inVial:step==='read',paired:true,stock:pair.stock,count:rows.length,frozen:!!ranges};
    }
    function targets(tool){
      const step=stage();
      if(step==='prep'||step==='sample'){
        if(!tool.held)return ['pipette'];
        if(tool.load)return [(step==='sample'?'vials:':'rack:')+tool.load.key];
        if(step==='sample')return keys.filter(k=>!pair.vials[k]).map(k=>'rack:'+k);
        return keys.filter(k=>!pair.added[k]).map(k=>'stock:'+(k==='control'?'solvent':pair.stock));
      }
      return [{mix:'rack:mix',time:'timer',read:'probe',review:'book',complete:'book'}[step]];
    }
    function transfer(part,tool){
      const p=info(),load=tool.load,fail=note=>({note});
      if(!tool.held||!p.volume||!targets(tool).includes(part))return fail('Check the matching tube or vial.');
      if(!load&&tool.volume!==p.volume)return fail('Set '+p.volume+' μL.');
      const sampling=p.stage==='sample';
      if(load){
        if(load.volume!==p.volume||load.role!==(sampling?'check-sample':'check-stock')||
           !keys.includes(load.key)||(!sampling&&load.reagent!==(load.key==='control'?'solvent':pair.stock)))
          return fail('This tip does not match the pair.');
        (sampling?pair.vials:pair.added)[load.key]=true;
        tool.load=null;
        return {job:sampling?'depositSample':'transfer',data:load,note:label(load.key)+(sampling?' vial filled.':' received '+load.reagent+' · '+dose+' μL.')};
      }
      const source=part.split(':')[1],key=sampling?source:source==='solvent'?'control':'spike';
      if(sampling){
        if(1000-pair.removed[key]<sample)return fail('Tube empty. Reset to start fresh.');
        pair.removed[key]+=sample;
        tool.load={role:'check-sample',kind:'sample',key,volume:sample};
      }else tool.load={role:'check-stock',reagent:source,key,volume:dose};
      return {job:sampling?'aspirateSample':'aspirate',data:tool.load,note:(sampling?label(key)+' sample':source)+' · '+p.volume+' μL loaded'};
    }
    function act(action){
      const step=stage();
      if(action==='mix'&&step==='mix'){
        pair.started=true;return 'Mixed matched '+pair.stock+' pair.';
      }
      if(step==='time'&&action.startsWith('time-')){
        const t=Number(action.slice(5));
        if(!(ranges?[model.testT]:model.times).includes(t))return '';
        pair.age=t;return 'Timer · '+t.toFixed(2)+' a.u. Take 50 μL from each tube.';
      }
      if(step==='read'&&action==='read'){
        if(ranges){
          validation=model.heldOut();
          return 'A spike · mean ΔC '+validation.mean.toFixed(3)+' across six simulated pairs.';
        }
        const row=model.train(pair.age,rows.length);
        rows.push({...row,p:model.fitted([...rows,row]).p});review=true;
        return 'B spike at '+pair.age.toFixed(2)+' · ΔC '+row.delta.toFixed(3)+'.';
      }
      if(step==='review'&&(action==='freeze'||action==='repeat'&&rows.length<model.trainN)){
        if(action==='freeze')ranges=model.forecast(rows);
        pair=fresh();review=false;
        return ranges?'Predictions locked. Fresh A pair · matched blank and A stock.':'Fresh B pair · repeat or choose another time.';
      }
      return '';
    }
    function display(){
      const readings=validation?[['PAIR ΔC',validation.data[0]],['MEAN ×6',validation.mean]]:review?[['ΔC',rows.at(-1).delta]]:[];
      return {mode:'pipette',rig:'stress',paired:true,age:pair.age,stock:pair.stock,readings,
        volumes:Object.fromEntries(keys.map(k=>[k,1000-dose+(pair.added[k]?dose:0)-pair.removed[k]])),vials:{...pair.vials}};
    }
    const figures=()=>!ranges?[]:[{title:'A spike · frozen predictions',x:'Mean ΔC at '+model.testT.toFixed(2),labels:['Model I','Model II'],
      bands:ranges.map(r=>[r.low,r.high]),actual:validation?.mean,
      note:'95% intervals for the six-pair mean. Only the B readings set the weights.'}];
    function summary(choice){
      const passed=ranges.filter(r=>r.low<=validation.mean&&validation.mean<=r.high).length;
      return ['Your call: '+choice+'. '+(choices[2-passed]===choice?'Correct.':'Check the intervals again. '+choices[2-passed]+'.'),
        'A spike · mean ΔC '+validation.mean.toFixed(3)+'. The simulation includes both A → C and B → C.',
        'Relative support among candidates cannot establish adequacy. A miss can also point to a noise assumption.'];
    }
    return {info,targets,transfer,act,display,figures,choices,summary,ready:()=>!!validation,
      evidence:()=>({rows,ranges,validation,times:ranges?[model.testT]:model.times,limit:model.trainN})};
  }

  function archive(src){
    // One C1_E1 run. Reenact only the last fit and first held-out endpoints.
    // The 50 µL transfers are bench props. They never enter the published fit.
    const feeds=['Initial amine','More amine','Phenol','Large amine dose'];
    const fit=src.fit_stages.at(-1)-1,test=src.held_out_stages[0]-1;
    const sample=50,vials={},samples=[];
    let index=fit,cursor=0,stage='seek',frozen=null,remaining=1000,progress=0;
    const entry=()=>src.stages[index],end=()=>entry().points.length-1;
    const slot=()=>index===fit?'control':'spike';
    const held=s=>src.held_out_stages.includes(s.stage);
    const ready=()=>stage==='complete';
    const preview=()=>stage==='sampled'||stage==='revealing';
    const opened=()=>preview()?[]:src.stages.flatMap((s,i)=>ready()||i<fit||samples.includes(i)?[i]:[]);
    function info(){
      return {stage,index,cursor,volume:stage==='sample'?sample:0,inVial:stage==='read',key:slot(),
        started:true,count:samples.length,frozen:!!frozen};
    }
    function targets(tool){
      if(stage==='sample')return [!tool.held?'pipette':tool.load?'vials:'+slot():'rack:control'];
      return [stage==='seek'?'timer':stage==='read'?'probe':'book'];
    }
    function seek(i){
      if(stage!=='seek'||!Number.isInteger(i)||i<0||i>end())return false;
      cursor=i;return true;
    }
    function transfer(part,tool){
      const fail=note=>({note});
      if(stage!=='sample'||!tool.held||!targets(tool).includes(part))return fail('Use the C1_E1 tube and vial S'+entry().stage+'.');
      const load=tool.load;
      if(!load){
        if(tool.volume!==sample)return fail('Set 50 μL.');
        if(remaining<sample)return fail('Reactor empty. Reset the replay.');
        remaining-=sample;
        tool.load={kind:'sample',role:'archive',key:'control',volume:sample,index};
        return {job:'aspirateSample',data:tool.load,note:'C1_E1 · 50 μL drawn for S'+entry().stage+'.'};
      }
      if(load.role!=='archive'||load.index!==index||load.volume!==sample||load.key!=='control')
        return fail('Wrong sample. Empty the tip into waste.');
      vials[slot()]=true;
      tool.load=null;stage='read';
      return {job:'depositSample',data:{...load,key:slot()},note:'S'+entry().stage+' · 50 μL in vial.'};
    }
    function act(action){
      if(action==='align'&&stage==='seek'&&cursor===end()){
        stage='sample';
        return 'S'+entry().stage+' · '+entry().last[0].toFixed(4)+' min. Transfer 50 μL to vial S'+entry().stage+'.';
      }
      if(action==='read'&&stage==='read'){
        samples.push(index);
        stage=index===fit?'review':'sampled';
        return 'S'+entry().stage+' · replayed IR record · '+entry().last[1].toFixed(4)+' mM at '+entry().last[0].toFixed(4)+' min.'+
          (preview()?' Open Results to reveal the archive.':'');
      }
      if(action==='reveal'&&stage==='sampled'){
        stage='revealing';
        return 'Recorded data requested for all four intervals.';
      }
      if(action==='freeze'&&stage==='review'){
        // Both curves were fitted offline from S1–2. Snapshot only their
        // predictions, before unlocking any held-out observations.
        frozen=src.stages.map(s=>s.points.map(([t,,a,b])=>[t,a,b]));
        index=test;cursor=0;stage='seek';
        return 'S1–2 fit locked. Advance the phenol interval on the timer.';
      }
      return '';
    }
    function display(){
      const s=entry(),point=cursor===end()?s.last:s.points[cursor];
      return {mode:'pipette',rig:'archive',index,age:point[0],key:slot(),volumes:{control:remaining,spike:0},
        vials:{...vials},readings:samples.includes(index)?[['STAGE '+s.stage,s.last[1]]]:[],
        predictions:frozen?frozen[index][cursor].slice(1):point.slice(2)};
    }
    // One pass through the four feeds. Each source interval has its own
    // zero and duration. Never pass a future observation to the chart.
    function advance(fraction){
      if(stage!=='revealing'||!Number.isFinite(fraction)||fraction<=progress)return false;
      progress=Math.min(fraction,1);
      if(progress===1)stage='complete';
      return true;
    }
    function chart(i){
      const s=src.stages[i];
      if(!s||held(s)&&!frozen)return;
      const manual=samples.includes(i),visible=opened().includes(i);
      const limit=(progress*src.stages.length-i)*s.points.at(-1)[0];
      const points=visible?s.points:!preview()?[]:s.points.filter(([t],j)=>
        (manual&&j===s.points.length-1)||(stage==='revealing'&&t<=limit));
      return {title:'SNAr · Stage '+s.stage,picker:(held(s)?'Held-out':'Fit')+' stage '+s.stage,x:'Time in stage (min)',y:'Aryl ether (mM)',
        labels:['Linear','Linear + quadratic'],
        series:[0,1].map(j=>frozen?frozen[i].map(p=>[p[0],p[j+1]]):s.points.map(p=>[p[0],p[j+2]])),
        observed:points.map(p=>p.slice(0,2)),replayed:manual,
        note:'C1_E1 · in-situ IR calibrated against HPLC. '+(manual?'Endpoint replayed on the bench. ':'Archive trace. ')+'Fit on stages 1–2 only.'};
    }
    const figures=()=>ready()?src.held_out_stages.map(n=>chart(n-1)):[];
    const summary=()=>!ready()?[]:['Replayed S2 and S3 of vessel C1_E1. S1 and S4 came from the archive. All readings are published IR data.',
      src.held_out_stages.map(n=>'Stage '+n+' RMSE (mM) · I / II: '+src.stages[n-1].rmse_mM.map(x=>x.toFixed(2)).join(' / ')).join('. '),
      'Neither law includes phenol inhibition in stage 3. Higher amine levels separate the curves in stage 4. One vessel cannot establish a unique mechanism.'];
    return {act,seek,advance,transfer,info,display,targets,figures,ready,summary,chart,choices:[],
      evidence:()=>({feeds,opened:opened(),samples:[...samples],entry:entry(),held:held(entry()),end:end(),cursor})};
  }
  return {stress,archive};
})();
if(typeof module!=='undefined')module.exports=BonusBench;
