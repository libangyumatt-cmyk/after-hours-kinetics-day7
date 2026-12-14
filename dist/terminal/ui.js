'use strict';
const $=id=>document.getElementById(id);
const fresh=(round=1)=>({seed:crypto.getRandomValues(new Uint32Array(1))[0],round,choice:null,guess:null,fit:false});
let state=fresh();
let model, before, fitted, after, plotted;
function calculate(){
  model=Lab.makeCase(state.seed,state.round);
  before=Lab.series(model.p,model.k,state.seed ^ 0x32120aa4);
  fitted=Lab.fit(before);
  after=state.choice===null?[]:Lab.series(model.p,model.k,state.seed ^ 0xab12fe55,state.choice,model.model);
}
const fmt=(v,d=3)=>v.toFixed(d);
const label=m=>m===0?'Model I (closed and reversible)':'Model II (open, with supply and loss)';
const svgNS='http://www.w3.org/2000/svg';
function node(tag,attrs={},content=''){
  const e=document.createElementNS(svgNS,tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  if(content)e.textContent=content;
  plotted.append(e);
  return e;
}
function draw(){
  const chart=$('chart'); chart.querySelector('g')?.remove();
  plotted=document.createElementNS(svgNS,'g'); chart.append(plotted);
  const left=54,right=443,top=21,bottom=225;
  const xmax=state.choice===null?5:10;
  const x=t=>left+(right-left)*t/xmax, y=a=>bottom-(bottom-top)*a/1.10;
  const grid=(x1,y1,x2,y2,color='var(--grid)',dash='')=>node('line',{x1,y1,x2,y2,stroke:color,'stroke-dasharray':dash,'stroke-width':1});
  const txt=(x,y,s,anchor='middle')=>node('text',{x,y,'text-anchor':anchor},s);
  for(let j=0;j<=5;j++){
    const a=j/5; grid(left,y(a),right,y(a));txt(left-9,y(a)+4,a.toFixed(1),'end');
  }
  for(let j=0;j<=xmax;j+=xmax===5?1:2){
    grid(x(j),top,x(j),bottom);txt(x(j),bottom+20,String(j));
  }
  grid(left,top,left,bottom,'var(--axis)');grid(left,bottom,right,bottom,'var(--axis)');
  txt(left,14,'[A]','start');txt((left+right)/2,bottom+41,'Time t');
  if(after.length){
    grid(x(5),top,x(5),bottom,'var(--axis)','4 4');txt(x(5)+7,top+13,'Intervention','start');
    $('chart-desc').textContent='Circles show baseline readings; squares show readings after the intervention. Open the table for exact values.';
  } else $('chart-desc').textContent='Circles show baseline readings. Open the table for exact values.';
  function line(fn,start,end,color,dash=''){
    const pts=Array.from({length:101},(_,i)=>{const t=start+(end-start)*i/100;return [x(t),y(fn(t))].join(',');}).join(' ');
    node('polyline',{points:pts,fill:'none',stroke:color,'stroke-width':2.5,'stroke-dasharray':dash});
  }
  const legend=[['dot','Baseline measurements']];
  if(state.fit||state.guess!==null){
    line(t=>Lab.baseline(fitted.p,fitted.k,t),0,5,'var(--axis)','3 4');
    legend.push(['line fit','Shared fit']);
  }
  if(after.length)legend.push(['mark','After intervention']);
  if(state.guess!==null){
    line(t=>Lab.expected(fitted.p,fitted.k,t,0,state.choice),5,10,'var(--a)');
    line(t=>Lab.expected(fitted.p,fitted.k,t,1,state.choice),5,10,'var(--b)','7 4');
    legend.push(['line','Model I prediction'],['line b','Model II prediction']);
  }
  before.forEach(([t,a])=>node('circle',{cx:x(t),cy:y(a),r:4.3,fill:'var(--observed)'}));
  after.forEach(([t,a])=>node('rect',{x:x(t)-4,y:y(a)-4,width:8,height:8,rx:1,fill:'var(--observed)'}));
  $('legend').replaceChildren(...legend.map(([cls,msg])=>{
    const s=document.createElement('span'),i=document.createElement('i');i.className=cls;s.append(i,msg);return s;
  }));
  const data=[...before.map(d=>[...d,'Baseline']),...after.map(d=>[...d,'Post-intervention'])];
  $('samples').innerHTML='<table><thead><tr><th>Time</th><th>[A]</th><th>Stage</th></tr></thead><tbody>'+
    data.map(([t,a,b])=>'<tr><td>'+t.toFixed(1)+'</td><td>'+fmt(a)+'</td><td>'+b+'</td></tr>').join('')+'</tbody></table>';
}
function formState(id,name,value,locked){
  const form=$(id);
  for(const input of form.querySelectorAll('input[name="'+name+'"]')){
    input.checked=value!==null&&Number(input.value)===value; input.disabled=locked;
  }
  const submit=form.querySelector('button[type=submit]');
  submit.disabled=locked;
  if(id==='plan')submit.textContent=locked?'Completed: '+Lab.names[value]:'Lock in and run';
  if(id==='decide')submit.textContent=locked?'Submitted':'Submit and reveal';
}
function render(){
  calculate();
  $('round').textContent='Run '+state.round;
  $('fit-out').hidden=!state.fit;
  $('fit-out').textContent=state.fit?'Both models share one fitted curve. Estimated steady-state concentration: '+fmt(fitted.p)+'; decay constant: '+fmt(fitted.k)+'; RMSE: '+fmt(fitted.rmse)+'.':'';
  $('fit').disabled=state.fit;
  $('fit').textContent=state.fit?'Fitted':'Fit baseline';
  formState('plan','choice',state.choice,state.choice!==null);
  formState('decide','guess',state.guess,state.guess!==null);
  $('result').hidden=state.choice===null;
  $('debrief').hidden=state.guess===null;
  $('plot-note').textContent=state.choice===null?'Initially A = 1 and B = 0. The probe measures only A.':'Circles show baseline readings; squares show A measured after the intervention at t = 5.';
  draw();
  if(after.length){
    const tail=after.at(-1)[1];
    $('obs-summary').textContent='“'+Lab.names[state.choice]+'” complete. At t = 10, A = '+fmt(tail)+'. Compare the curves above, then choose a conclusion.';
    if(state.guess!==null){
      const indistinguishable=state.choice!==2;
      const evidential=indistinguishable?2:model.model;
      $('outcome').textContent=(state.guess===evidential?'Correct conclusion':'Separate the evidence from the hidden truth')+'. This run was generated by '+label(model.model)+'.';
      const reasons=[
        'Watching longer does not separate the predictions. Both models can reproduce the same undisturbed A curve indefinitely.',
        'An equal swap leaves A + B unchanged. A drops immediately in both models, but then follows the same curve. Changing the sample does not always add useful evidence.',
        'Adding B does not immediately change A. Only the reversible model can convert extra B back into A, gradually pulling its prediction away from the baseline.'
      ];
      $('explanation').textContent=reasons[state.choice];
      const i=Lab.expected(fitted.p,fitted.k,10,0,state.choice),j=Lab.expected(fitted.p,fitted.k,10,1,state.choice);
      $('measurement').textContent='At t = 10: Model I predicts '+fmt(i)+', Model II predicts '+fmt(j)+' (fit using the baseline only); measured: '+fmt(tail)+'.';
    }
  }
}
$('fit').addEventListener('click',()=>{state.fit=true;render();});
$('plan').addEventListener('submit',e=>{
  e.preventDefault();
  const v=new FormData(e.currentTarget).get('choice');
  if(v===null||state.choice!==null)return;
  state.choice=Number(v);render();$('decision-title').focus();
});
$('decide').addEventListener('submit',e=>{
  e.preventDefault();
  const v=new FormData(e.currentTarget).get('guess');
  if(v===null||state.choice===null||state.guess!==null)return;
  state.guess=Number(v);render();$('outcome').focus();
  window.CourseTerminal?.finish($('outcome').textContent,$('measurement').textContent);
});
$('compare').addEventListener('click',()=>{
  const {n,picked,random}=Lab.bootstrapCompare(model.p,model.k,state.choice,state.seed^0x125ab086);
  $('score').textContent='Repeat this simulation '+n+' times, with each model generating half the runs. Classify using the t = 10 reading only. Your intervention: '+picked+'/'+n+' correct. Random intervention: '+random+'/'+n+'. If the predictions coincide, the classifier can only guess. These scores apply only to this simulation.';
  $('score').hidden=false;
});
$('next').addEventListener('click',()=>{
  state=fresh(state.round+1);$('score').hidden=true;$('theory').open=false;render();$('main-content').focus();window.scrollTo(0,0);
});
render();
