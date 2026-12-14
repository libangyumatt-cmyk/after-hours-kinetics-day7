'use strict';
const ProbabilityLesson = (() => {
  const data = Object.freeze([
    Object.freeze({t:6,y:.495}), Object.freeze({t:6,y:.508}), Object.freeze({t:null,y:.505}),
  ]);
  const post = n => Seq.posterior(data.slice(0,n));
  function naive(n) {
    const v = Seq.tau**2+Seq.sigma**2;
    const s = post(0).stats.map(({h}) => data.slice(0,n).reduce((a,{t,y}) => a-((y-Seq.expected(h,t))**2)/(2*v),0));
    const m = Math.max(...s), w = s.map(x => Math.exp(x-m));
    return (w[0]+w[1])/w.reduce((a,b)=>a+b,0);
  }
  return {data,post,naive};
})();
if(typeof module!=='undefined')module.exports=ProbabilityLesson;
if(typeof document!=='undefined')(() => {
  const S=Seq, L=ProbabilityLesson, el=id=>document.getElementById(id);
  const pct=x=>(100*x).toFixed(1)+'%', num=x=>x.toFixed(3);
  const newState=()=>({stage:0,answers:[]});
  let state=newState();
  const text=(id,x)=>{el(id).textContent=x;};
  const details = [
    {title:'One reading, four candidates',
      setup:'As in Level 4, the system received 0.40 B at t = 5. You measure A at t = 6. Each mechanism has a fast and slow variant, and the four candidates start with 25% each.',
      caption:'Relative likelihoods are scaled so the best-fitting candidate has 1.000. Likelihood is not the probability of a candidate. With equal priors, divide each relative likelihood by the sum of the four.'},
    {title:'Repeat on the same instrument',
      setup:'You remeasure A at the same time without changing instruments or recalibrating. Both readings have independent noise, but share the same zero offset.',
      question:'Which update makes the most sense?',
      options:['Treat all the error as independent and multiply the two single-reading likelihoods.','Combine the readings conditional on one shared offset, then average over possible offsets.','Ignore the second reading because repeats on the same instrument never add information.'],
      correct:1},
    {title:'Can a reference change model probabilities?',
      setup:'Measure a reference with a known concentration of 0.400. It is not part of the reaction, but you use the same instrument as before.',
      question:'What will the reference reading do to Model I\'s probability?',
      options:['Increase it: the reference is high, so Model I scores better.','Decrease it: the instrument may read high, making Model II\'s lower predictions more plausible.','Leave it unchanged: the reference is outside the reaction and cannot distinguish the models.'],
      correct:1},
  ];
  function container(tag,str,cls){
    const e=document.createElement(tag);
    if(str!=null)e.textContent=str;
    if(cls)e.className=cls;
    return e;
  }
  function meter(label,value,cls=''){
    const row=container('div',null,'prob-meter '+cls), cap=container('div',null,'meter-label');
    cap.append(container('span',label),container('strong',pct(value)));
    const track=container('div',null,'meter-track'), fill=container('i');
    track.setAttribute('aria-hidden','true');fill.style.width=(100*value)+'%';
    track.append(fill);row.append(cap,track);return row;
  }
  function render(){
    const i=state.stage, ctx=details[i], answer=state.answers[i], revealed=answer!=null;
    const post=L.post(i+1), showPost=i===0||revealed;
    document.querySelectorAll('.phase-rail li').forEach((li,j)=>{
      if(j===i)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');
      li.classList.toggle('done',j<i);
    });
    document.querySelector('.prob-grid').classList.toggle('answered',revealed);
    text('phase-title',ctx.title);text('setup',ctx.setup);
    el('observations').replaceChildren(...L.data.slice(0,i+1).map((o,j)=>container('li',
      o.t===null?'Reference reading: '+num(o.y):'t = 6 · Reading '+(j+1)+': '+num(o.y))));
    el('exercise').hidden=revealed;el('feedback').hidden=!revealed;
    el('numeric').hidden=i!==0;el('estimate').required=i===0&&!revealed;
    el('estimate').value='';el('hint').open=false;
    el('pick').hidden=i===0;el('choices').replaceChildren();
    if(i>0&&!revealed){
      text('question',ctx.question);
      for(const [j,label] of ctx.options.entries()){
        const l=container('label'),input=container('input');
        input.type='radio';input.name='choice';input.value=j;input.required=true;
        l.append(input,container('span',label));el('choices').append(l);
      }
    }
    el('progression').hidden=!revealed;el('advance').hidden=i===2;
    el('finish-practice').hidden=i!==2;
    text('advance',i===0?'See the second reading':'Add the reference reading');
    text('evidence-title',showPost?(i===0&&!revealed?'Candidates and likelihoods':'Posteriors for four candidates'):'Predictions for four candidates');
    text('evidence-caption',revealed?'Model I (closed) and Model II (open) each have two rows. Sum both rows for a mechanism to get its probability.':i===0?ctx.caption:'These are the predictions before adding an instrument offset. Decide what the new reading would do to the evidence.');
    const like=i===0&&!revealed;
    el('weight-heading').hidden=!showPost;
    text('weight-heading',like?'Relative likelihood':'Posterior probability');
    const max=Math.max(...post.stats.map(s=>s.logw));
    el('hyp-rows').replaceChildren(...post.stats.map((s)=>{
      const tr=container('tr'), label=container('th',(s.h.model===0?'I':'II')+' · '+(s.h.rate===0?'Slow':'Fast'));
      label.scope='row';tr.append(label,container('td',num(S.expected(s.h,6))));
      if(showPost)tr.append(container('td',like?num(Math.exp(s.logw-max)):pct(s.w)));
      return tr;
    }));
    el('comparison').hidden=!revealed;el('bars').replaceChildren();
    if(!revealed)return;
    const correct=answer.skipped?null:i===0?Math.abs(answer.value-post.pI*100)<=1:answer.value===ctx.correct;
    text('feedback-title',correct===null?'See the update':correct?'That\'s right':i===0?'Check the denominator again':'The shared offset is the key');
    let copy, bars;
    if(i===0){
      const w=post.stats.map(s=>num(Math.exp(s.logw-max)));
      copy='Model I has probability about '+pct(post.pI)+'. With equal priors use ('+w[0]+' + '+w[1]+') ÷ ('+w.join(' + ')+'). Using only the best-fitting k would miss another candidate that also supports Model I.';
      bars=[meter('Before measurement',.5),meter('After reading '+num(L.data[0].y)+'.',post.pI)];
    }else if(i===1){
      copy='Repeats help average out independent noise but not the common offset. Accounting for the shared offset, Model I moves only from '+pct(L.post(1).pI)+' to '+pct(post.pI)+'. Treating all error as independent would overstate support for Model I for these readings.';
      bars=[meter('One reading',L.post(1).pI),meter('Repeat · shared offset',post.pI),meter('Repeat · incorrectly treating errors as independent',L.naive(2),'naive')];
    }else{
      const contrast=(L.data[0].y+L.data[1].y)/2-L.data[2].y;
      copy='Model I falls to '+pct(post.pI)+', so the reference shifts support toward Model II. It reads 0.105 high, suggesting the reaction readings may also be inflated. The mean reaction reading minus the measured reference is about '+(contrast<0?'−':'')+Math.abs(contrast).toFixed(4)+'. Subtracting cancels the shared offset. This is closest to the fast Model II prediction (about 0.009).';
      bars=[meter('Before the reference',L.post(2).pI),meter('After the reference',post.pI)];
    }
    text('feedback-copy',copy);el('bars').append(...bars);
  }
  function record(answer){
    state.answers[state.stage]=answer;render();el('feedback-title').focus();
    if(state.stage===2){
      const final=[0,1,2,3].map(i=>L.post(i).pI);
      window.CourseTerminal?.compare([{title:'How evidence shifted support',x:'Evidence step',y:'Model probability (%)',labels:['Model I','Model II'],
        series:[final.map((p,i)=>[i,p*100]),final.map((p,i)=>[i,(1-p)*100])],
        note:'0: prior. 1: first reading. 2: repeat. 3: reference. These curves are probability updates, not concentration measurements.'}],
        'Completed the single reading, repeat, and reference exercises.',el('feedback-copy').textContent);
    }
  }
  el('exercise').addEventListener('submit',e=>{
    e.preventDefault();
    const answer=state.stage===0?el('estimate').value:el('choices').querySelector('input:checked')?.value;
    if(answer===''||answer==null)return;
    record({value:Number(answer)});
  });
  el('show').addEventListener('click',()=>record({skipped:true}));
  el('advance').addEventListener('click',()=>{
    if(state.stage<2&&state.answers[state.stage]!=null){state.stage++;render();el('phase-title').focus();}
  });
  el('reset').addEventListener('click',()=>{state=newState();render();el('phase-title').focus();});
  render();
})();
