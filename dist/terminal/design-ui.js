'use strict';
const $=id=>document.getElementById(id), L=Design;
const blank=()=>({seed:crypto.getRandomValues(new Uint32Array(1))[0],di:0,cc:L.channels.map(()=>0),stage:'design',guess:null});
let state=blank();
const html=(tag,content,attrs={})=>{
  const e=document.createElement(tag);
  if(content!==undefined)e.textContent=content;
  for(const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
  return e;
};
const name=m=>m===0?'Model I':'Model II', pct=x=>(100*x).toFixed(1)+'%';
const planText=(di,counts)=>[L.doses[di].label,...L.channels.flatMap(({label},i)=>counts[i]?[label+(counts[i]>1?' ×'+counts[i]:'')]:[])].join(' · ');
const choose=L.doses.map((dose,i)=>{
  const label=html('label'),input=html('input',undefined,{type:'radio',name:'dose',value:i});
  label.append(input,dose.label,html('small',dose.cost+' pts'));
  input.addEventListener('change',()=>{
    if(state.stage==='design'&&L.valid(i,state.cc)){state.di=i;render();}
  });
  $('doses').append(label);
  return input;
});
const stepper=L.channels.map((c,i)=>{
  const row=html('div',undefined,{class:'reading'}),d=html('div',c.label,{class:'reading-title'}),buttons=html('div',undefined,{class:'steps'});
  d.append(html('small',c.cost+' pts per reading'));
  const minus=html('button','−',{type:'button',class:'secondary','aria-label':'Remove one reading for '+c.label});
  const plus=html('button','+',{type:'button',class:'secondary','aria-label':'Add one reading for '+c.label});
  const n=html('output','0',{'aria-label':c.label+' readings'});
  function update(delta){
    const counts=state.cc.slice();counts[i]+=delta;
    if(state.stage!=='design'||!L.valid(state.di,counts))return;
    state.cc=counts;render();
  }
  minus.addEventListener('click',()=>update(-1));plus.addEventListener('click',()=>update(1));
  buttons.append(minus,n,plus);row.append(d,buttons);$('readings').append(row);
  return {minus,plus,n};
});
function chart(obs){
  const svg=$('design-chart');svg.querySelector('g')?.remove();
  const ns='http://www.w3.org/2000/svg',g=document.createElementNS(ns,'g');svg.append(g);
  function item(tag,attrs,txt){
    const el=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    if(txt!==undefined)el.textContent=txt;
    g.append(el);
  }
  const tail=obs.filter(z=>z.t!==null), ymin=Math.min(0,...tail.map(z=>Math.floor(z.y*5)/5)),ymax=Math.max(1.0,...tail.map(z=>Math.ceil(z.y*5)/5));
  const left=47, right=396, top=23, bottom=193, x=t=>left+(right-left)*t/13,y=a=>bottom-(bottom-top)*(a-ymin)/(ymax-ymin);
  const line=(x1,y1,x2,y2,color='var(--grid)',dash='')=>item('line',{x1,y1,x2,y2,stroke:color,'stroke-dasharray':dash});
  const text=(x,y,txt,anchor='middle')=>item('text',{x,y,'text-anchor':anchor},txt);
  for(let a=Math.ceil(ymin*5);a<=Math.floor(ymax*5);a++){const z=a/5;line(left,y(z),right,y(z));text(left-8,y(z)+5,z.toFixed(1),'end');}
  for(const t of [0,3,5,8,10,13]){line(x(t),top,x(t),bottom,t===5?'var(--axis)':'var(--grid)',t===5?'4 4':'');text(x(t),bottom+19,String(t));}
  line(left,bottom,right,bottom,'var(--axis)');line(left,top,left,bottom,'var(--axis)');
  text(left,15,'[A]','start');text(x(5)+4,15,'Intervention','start');text((left+right)/2,bottom+40,'Time t');
  const curve=(f,lo,hi,stroke,dash='')=>item('polyline',{
    points:Array.from({length:106},(_,i)=>{const t=lo+(hi-lo)*i/105;return x(t)+','+y(f(t));}).join(' '),
    fill:'none',stroke,'stroke-width':2.15,'stroke-dasharray':dash});
  curve(L.baseline,0,13,'var(--axis)','4 4');
  if(state.stage==='revealed'){
    curve(t=>L.expected(state.di,0,t),5,13,'var(--a)');
    curve(t=>L.expected(state.di,1,t),5,13,'var(--b)','5 4');
  }
  if(tail.length){
    tail.forEach(({t,y:a})=>item('circle',{cx:x(t),cy:y(a),r:4.5,fill:'var(--observed)',stroke:'var(--card)','stroke-width':1.2}));
  }else{
    L.channels.forEach((c,i)=>{if(c.t!==null&&state.cc[i])item('path',{d:'M'+(x(c.t)-4)+' '+bottom+'h8l-4 -7Z',fill:'var(--a)'});});
  }
  $('plot-legend').textContent=state.stage==='revealed'?'Dots: measurements | Purple solid: Model I | Teal dashed: Model II'
    :state.stage==='observed'?'Dots: biased readings | Dashed: undisturbed baseline'
    :'Triangles: planned sample times';
}
function showTable(data){
 const table=html('table'), head=html('thead'), r=html('tr'), body=html('tbody');
 for(const s of ['Sample','Reading [A]','Type'])r.append(html('th',s,{scope:'col'}));
 head.append(r);
 data.forEach(({t,y})=>{
   const row=html('tr');
   row.append(html('td',t===null?'Reference':'t = '+t),html('td',y.toFixed(3)),html('td',t===null?'True value 0.400':'Reaction sample'));
   body.append(row);
 });
 table.append(head,body);$('raw-data').replaceChildren(table);
}
function render(){
 const {stage,cc,di,guess,seed}=state, spent=L.cost(di,cc), locked=stage!=='design';
 $('budget').textContent='Spent '+spent+' / '+L.budget+' pts';
 choose.forEach((el,i)=>{el.checked=di===i;el.disabled=locked||!L.valid(i,cc);});
 stepper.forEach(({minus,plus,n},i)=>{
   minus.disabled=locked||cc[i]===0;
   plus.disabled=locked||cc[i]===L.channels[i].limit||spent+L.channels[i].cost>L.budget;
   n.value=String(cc[i]);
 });
 $('run').disabled=locked||!L.hasSample(cc);
 $('run').textContent=locked?'Plan locked':'Lock in and run';
 $('plan-label').textContent=cc.some(Boolean)?planText(di,cc):'No sample times selected yet.';
 const shot=locked?L.produce(seed,di,cc):{data:[]};
 chart(shot.data);
 $('raw-data').hidden=!locked;$('verdict').hidden=!locked;$('debrief').hidden=stage!=='revealed';
 $('data-note').textContent=stage==='revealed'?'Prediction lines exclude the offset; the dots still show the original readings.'
  :locked?'The readings share an offset. Submit your conclusion to compare predictions and evidence.'
  :'The dashed line is the known baseline. Planned times appear as you add samples.';
 if(!locked)return;
 showTable(shot.data);
 $('verdict').querySelectorAll('input[type=radio]').forEach(el=>{el.checked=Number(el.value)===guess;el.disabled=stage==='revealed';});
 const submit=$('verdict').querySelector('button');
 submit.disabled=stage==='revealed';submit.textContent=stage==='revealed'?'Conclusion submitted':'Submit conclusion';
 if(stage!=='revealed')return;
 const {prob,support}=L.infer(di,shot.data), evidence=support===2?'Below the 80% threshold: insufficient evidence.':'At the 80% threshold, the data support '+name(support)+'.';
 $('honesty').textContent='This run was generated by '+name(shot.truth)+'. '+evidence+
  ' Starting from equal odds and accounting for the shared offset, the probability of Model I is '+pct(prob)+'.';
 const benchmark=L.rank();
 $('score-grid').replaceChildren(...[
   ['Your plan',L.accuracy(di,cc)], ['Random full-budget plan',benchmark.random], ['Best within budget',benchmark.best.acc]
 ].map(([label,s])=>{const tile=html('div',undefined,{class:'surface'});tile.append(html('strong',pct(s)),html('span',label));return tile;}));
 $('winner').textContent='Of '+benchmark.n+' feasible plans, the best under these conditions is: '+planText(benchmark.best.di,benchmark.best.counts)+'.';
}
$('design').addEventListener('submit',e=>{
 e.preventDefault();if(state.stage!=='design'||!L.valid(state.di,state.cc)||!L.hasSample(state.cc))return;
 state.stage='observed';render();$('data-title').focus();
});
$('verdict').addEventListener('submit',e=>{
 e.preventDefault();const picked=new FormData(e.currentTarget).get('guess');
 if(picked===null||state.stage!=='observed')return;
 state.guess=Number(picked);state.stage='revealed';render();$('debrief-title').focus();
 const T=window.CourseTerminal;
 if(T){
   const data=L.produce(state.seed,state.di,state.cc).data;
   const review=T.curve({title:'Your sampling plan',x:'Reaction time (a.u.)',y:'[A] (a.u.)',labels:['Model I','Model II'],
     observed:data.filter(o=>o.t!==null).map(o=>[o.t,o.y]),note:'Predictions use your chosen dose. The raw readings share an offset; the curves do not include it.'},
     0,13,...[0,1].map(m=>t=>L.expected(state.di,m,t)));
   T.compare([review],$('honesty').textContent,$('winner').textContent);
 }
});
$('again').addEventListener('click',()=>{
  state=blank();$('review-details').open=false;render();$('design-title').setAttribute('tabindex','-1');$('design-title').focus();
});
render();
