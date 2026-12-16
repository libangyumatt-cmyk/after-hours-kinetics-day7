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
    // Order comes from C1_E1. Times are relative to each interval's first
    // valid observation; there is no inferred global clock or invented dose.
    const feeds=['Initial amine','More amine','Phenol','Large amine dose'];
    const opened=[];
    let index=-1,cursor=0;
    const entry=()=>src.stages[index],seen=()=>opened.includes(index);
    const end=()=>entry()?.points.length-1;
    const held=s=>src.held_out_stages.includes(s.stage);
    const ready=()=>src.held_out_stages.every(n=>opened.some(i=>src.stages[i].stage===n));
    const stage=()=>ready()?'complete':!entry()||seen()?'feed':cursor===end()?'retrieve':'seek';
    const info=()=>({stage:stage(),volume:0,index,cursor,count:opened.length,started:!!entry()});
    const targets=()=>[stage()==='retrieve'?'probe':ready()?'book':'timer'];
    function act(action){
      const match=/^feed-([1-4])$/.exec(action);
      if(match&&Number(match[1])===opened.length+1&&stage()==='feed'){
        index=opened.length;cursor=0;return 'C1_E1 · '+feeds[index]+'. Move to the interval end.';
      }
      if(action==='retrieve'&&stage()==='retrieve'){
        opened.push(index);
        return 'C1_E1 · stage '+entry().stage+' · '+entry().last[1].toFixed(4)+' mM at '+entry().last[0].toFixed(4)+' min.';
      }
      return '';
    }
    function seek(i){
      if(!['seek','retrieve'].includes(stage())||!Number.isInteger(i)||i<0||i>end())return false;
      cursor=i;return true;
    }
    function display(){
      const s=entry(), point=s&&(cursor===end()?s.last:s.points[cursor]);
      return {mode:'archive',rig:'archive',index,count:opened.length,age:point?(cursor===end()?s.last[0]:point[0]):0,
        readings:seen()?[['STAGE '+s.stage,s.last[1]]]:[],predictions:point?.slice(2)};
    }
    function chart(i){
      const s=src.stages[i];
      if(!s||i>opened.length)return;
      return {title:'SNAr · Stage '+s.stage,picker:(held(s)?'Held-out':'Fit')+' stage '+s.stage,x:'Time in stage (min)',y:'Aryl ether (mM)',
        labels:['Linear','Linear + quadratic'],series:[2,3].map(j=>s.points.map(p=>[p[0],p[j]])),
        observed:opened.includes(i)||!held(s)?s.points.map(p=>p.slice(0,2)):[],
        note:'Published C1_E1 concentrations. Parameters fitted on stages 1–2 only. No refitting.'};
    }
    const figures=()=>opened.filter(i=>held(src.stages[i])).map(chart);
    const summary=()=>['Reviewed the four successive feed intervals of vessel C1_E1.',
      'One vessel cannot establish a unique mechanism or independent replication. Neither law includes phenol inhibition in stage 3. At higher amine concentration in stage 4 the quadratic term separates the curves.',
      ...opened.filter(i=>held(src.stages[i])).map(i=>'Stage '+(i+1)+' RMSE (mM) · I / II: '+src.stages[i].rmse_mM.map(x=>x.toFixed(2)).join(' / '))];
    return {act,seek,info,display,targets,figures,ready,summary,chart,choices:[],
      evidence:()=>({feeds,opened,entry:entry(),held:entry()&&held(entry()),end:end(),cursor})};
  }
  return {stress,archive};
})();
if(typeof module!=='undefined')module.exports=BonusBench;
