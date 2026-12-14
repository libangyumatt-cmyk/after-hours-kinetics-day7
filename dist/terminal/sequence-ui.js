'use strict';
const $=id=>document.getElementById(id), S=Seq;
const fresh=()=>({seed:crypto.getRandomValues(new Uint32Array(1))[0],plan:[],guess:null});
let state=fresh();
const fmt=v=>(v*100).toFixed(1)+'%';
const model=m=>m===0?'Model I':m===1?'Model II':'Insufficient evidence';
const html=(tag,text,attrs={})=>{
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=text;
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  return e;
};
const btns=S.actions.map((a,i)=>{
 const b=html('button',undefined,{class:'secondary',type:'button'}),l=html('span',a.label),r=html('small',a.cost+' pts');
 b.append(l,r);
 b.addEventListener('click',()=>{
  if(state.guess!==null||!S.available(state.plan).includes(i))return;
  state.plan.push(i);render();
  // Keep keyboard focus on the subsequent control if the last is disabled.
  if(b.disabled){const next=btns.find(o=>!o.b.disabled);if(next)next.b.focus();else $('stop').querySelector('input').focus();}
 });
 $('action-list').append(b);
 return {b,l,r};
});
function chart(data,trial){
 const svg=$('seq-chart');svg.querySelector('g')?.remove();
 const ns='http://www.w3.org/2000/svg',g=document.createElementNS(ns,'g');svg.append(g);
 function el(tag,attrs,txt){const x=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))x.setAttribute(k,v);if(txt!==undefined)x.textContent=txt;g.append(x);}
 const points=data.filter(o=>o.t!==null),left=44,right=380,top=19,bottom=148;
 const lo=Math.min(.3,...points.map(o=>Math.floor(o.y*10)/10)),hi=Math.max(.8,...points.map(o=>Math.ceil(o.y*10)/10));
 const x=t=>left+(right-left)*(t-5)/9, y=y=>bottom-(bottom-top)*(y-lo)/(hi-lo);
 const line=(x1,y1,x2,y2,color='var(--grid)',dash='')=>el('line',{x1,y1,x2,y2,stroke:color,'stroke-dasharray':dash});
 const text=(x,y,txt,anchor='middle')=>el('text',{x,y,'text-anchor':anchor},txt);
 for(let i=Math.round(lo*10);i<=Math.round(hi*10);i++){const a=i*.1;line(left,y(a),right,y(a));text(left-6,y(a)+5,a.toFixed(1),'end');}
 for(const t of [5,6,8,11,14]){line(x(t),top,x(t),bottom,t===5?'var(--axis)':'var(--grid)',t===5?'4 4':'');text(x(t),bottom+18,String(t));}
 line(left,top,left,bottom,'var(--axis)');line(left,bottom,right,bottom,'var(--axis)');
 text(left,13,'[A]','start');text((left+right)/2,bottom+38,'Time t');
 if(state.guess!==null){
  const pts=Array.from({length:71},(_,i)=>{const t=5+9*i/70;return x(t)+','+y(S.expected(trial.h,t));}).join(' ');
  el('polyline',{points:pts,stroke:'var(--a)','stroke-width':2,fill:'none'});
 }
 for(const o of points)el('circle',{cx:x(o.t),cy:y(o.y),r:4.4,fill:'var(--observed)',stroke:'var(--card)','stroke-width':1.2});
}
function history(trial){
 const table=html('table'), head=html('thead'), h=html('tr'), body=html('tbody');
 for(const l of ['Measurement','Reading','Model I probability'])h.append(html('th',l,{scope:'col'}));
 head.append(h);
 const data=S.observed(trial,state.plan);
 data.forEach((o,i)=>{
  const tr=html('tr');
  tr.append(html('td',S.actions[o.i].label),html('td',o.y.toFixed(3)),html('td',fmt(S.posterior(data.slice(0,i+1)).pI)));
  body.append(tr);
 });
 table.append(head,body);$('history').replaceChildren(table);
}
function render(){
 const {plan,guess,seed}=state, done=guess!==null, spent=S.costs(plan), allowed=S.available(plan);
 const t=plan.reduce((v,i)=>Math.max(v,S.actions[i].t??0),0);
 $('budget').textContent='Remaining: '+(S.budget-spent)+' / '+S.budget+' pts';
 $('action-note').textContent=done?'This run is complete.':!plan.length?'Spend 1 point to measure t = 6 and unlock the other choices.':!allowed.length?'No more measurements are available. Submit your conclusion.':'Current time: t = '+t+'. Measure again or stop now.';
 btns.forEach(({b,l,r},i)=>{
   const a=S.actions[i],n=plan.filter(v=>v===i).length;
   b.hidden=!plan.length&&i!==0;
   b.disabled=done||!allowed.includes(i);
   l.textContent=(n&&a.t!==null&&t===a.t?'Repeat ':'')+a.label;
   r.textContent=(a.t!==null&&a.t<t?'Time has passed':n>=a.limit?'Limit reached':a.cost+' pts');
 });
 const trial=S.trial(seed),data=S.observed(trial,plan),post=S.posterior(data);
 const last=data.at(-1);
 $('last-reading').hidden=!last;
 if(last)$('last-reading').textContent='Latest: '+S.actions[last.i].label+', reading '+last.y.toFixed(3)+'. Model I: '+fmt(post.pI)+'.';
 $('belief-i').textContent='Model I · '+fmt(post.pI);
 $('belief-ii').textContent='Model II · '+fmt(1-post.pI);
 $('belief').setAttribute('aria-label','Model I '+fmt(post.pI)+', Model II '+fmt(1-post.pI));
 $('belief-bar').style.width=(post.pI*100)+'%';
 $('stop').hidden=plan.length===0;$('history').hidden=plan.length===0;$('results').hidden=!done;
 $('history-note').textContent=!plan.length?'No measurements yet.':done?'The curve shows the generating model without the instrument offset. Reference readings appear only in the table.':'Dots show raw readings. Reference readings appear only in the table.';
 chart(data,trial);
 if(plan.length)history(trial);
 $('stop').querySelectorAll('input').forEach(x=>{x.checked=Number(x.value)===guess;x.disabled=done;});
 const submit=$('stop').querySelector('button[type="submit"]');submit.disabled=done;
 submit.textContent=done?'Submitted':'Stop and submit';
 if(done){
  const pick=guess===2?'You withheld judgment.':('You chose '+model(guess)+(guess===trial.h.model?'. Your conclusion was correct.':', which differs from the generating model.'));
  $('result-info').textContent=' This run cost '+spent+' points. '+pick+' Generating model: '+model(trial.h.model)+', k = '+trial.h.k.toFixed(2)+'. Shared instrument offset: '+(trial.offset>=0?'+':'')+trial.offset.toFixed(3)+'.';
 }
}
$('stop').addEventListener('submit',e=>{
 e.preventDefault();
 const v=new FormData(e.currentTarget).get('guess');
 if(v===null||state.guess!==null||!state.plan.length)return;
 state.guess=Number(v);render();$('result-title').focus();
 const T=window.CourseTerminal;
 if(T){
   const trial=S.trial(state.seed), data=S.observed(trial,state.plan);
   const review=T.curve({title:'Your adaptive readings',x:'Reaction time (a.u.)',y:'[A] (a.u.)',labels:['Model I','Model II'],
     observed:data.filter(o=>o.t!==null).map(o=>[o.t,o.y]),note:'Both curves use the rate revealed at the end of this run. The raw dots retain the shared offset.'},
     5,14,...[0,1].map(model=>t=>S.expected({...trial.h,model},t)));
   T.compare([review],$('result-info').textContent);
 }
});
$('again').addEventListener('click',()=>{state=fresh();render();$('run-title').focus();});
$('benchmark').addEventListener('submit',e=>{
 e.preventDefault();
 const threshold=Number($('threshold').value);
 const {n,rows}=S.benchmark(threshold,0x65bcf201);
 const labels={fixed:'Fixed plan',early:'Fixed with early stop',adaptive:'Adaptive'};
 const table=html('table'), head=html('thead'), r=html('tr'), body=html('tbody');
 for(const header of ['Strategy','Mean cost','Error rate','Early stop'])r.append(html('th',header,{scope:'col'}));
 head.append(r);
 for(const z of rows){
   const row=html('tr');
   row.append(html('th',labels[z.mode],{scope:'row'}),html('td',z.avg.toFixed(2)+' pts'),
   html('td',fmt(z.error)+' ('+z.wrong+')'),html('td',z.mode==='fixed'?'Not allowed':fmt(z.early/n)));
   body.append(row);
 }
 table.append(head,body);$('bench-data').replaceChildren(table);$('bench-data').hidden=false;
 $('bench-progress').textContent='Compared on the same '+n+' simulated runs. Early-stop threshold: '+Math.round(threshold*100)+'%.';
});
render();
