'use strict';
(()=>{
  const M=PredictionLab, el=id=>document.getElementById(id), fmt=n=>n.toFixed(3);
  const half=el('pred-half'), time=el('pred-time'), chart=el('pred-chart');
  const form=el('pred-quiz'), output=el('pred-answer'), a1=el('pred-ans-one'), a2=el('pred-ans-two');
  const ns='http://www.w3.org/2000/svg';
  function render(){
    const t=Number(time.value), k=M.toRate(Number(half.value)), v=M.split(k,0,t);
    el('pred-calc').textContent='k = '+fmt(k)+', t = '+t+' → [A] = '+fmt(v.a)+'; [B] = '+fmt(v.b);
    chart.replaceChildren();
    const at=t=>43+54*t, y=v=>153-128*v;
    function add(tag,attrs,txt){
      const node=document.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
      if(txt)node.textContent=txt;
      chart.append(node);
    }
    function line(x1,y1,x2,y2,stroke='var(--grid)'){
      add('line',{x1,y1,x2,y2,stroke});
    }
    for(const a of [0,.25,.5,.75,1]){
      line(at(0),y(a),at(6),y(a));
      add('text',{x:36,y:y(a)+4,'text-anchor':'end'},a.toFixed(2));
    }
    for(const t of [0,1,2,3,4,5,6]){
      line(at(t),y(0),at(t),y(1));
      add('text',{x:at(t),y:174,'text-anchor':'middle'},String(t));
    }
    add('text',{x:200,y:194,'text-anchor':'middle'},'Time t');
    line(at(0),y(0),at(6),y(0),'var(--axis)');
    line(at(0),y(0),at(0),y(1),'var(--axis)');
    line(at(t),y(0),at(t),y(1),'var(--axis)');
    for(const [index,key] of ['a','b'].entries()){
      const stroke=index?'var(--b)':'var(--a)';
      const points=Array.from({length:121},(_,i)=>at(i/20)+','+y(M.split(k,0,i/20)[key])).join(' ');
      add('polyline',{points,fill:'none',stroke,'stroke-width':2.3,'stroke-dasharray':index?'6 4':'none'});
      const radius=index?3.3:5.5;
      add('circle',{cx:at(t),cy:y(v[key]),r:radius,fill:stroke,stroke:'var(--card)','stroke-width':1});
    }
  }
  function reveal(submitted){
    const [I,II]=M.answer();
    el('pred-common').textContent=fmt(I.a);
    el('pred-used').textContent=fmt(I.used);
    el('pred-b1').textContent=fmt(I.b);
    el('pred-b2').textContent=fmt(II.b);
    const feedback=el('pred-feedback');
    if(submitted){
      const match=[Math.abs(a1.valueAsNumber-I.b)<=.005, Math.abs(a2.valueAsNumber-II.b)<=.005];
      feedback.textContent=match.every(Boolean)?'Both predictions are correct.':
        match.some(Boolean)?'Hypothesis '+(match[0]?'I':'II')+' is correct. Use the steps below to check the other value.':
        'Not quite. Check whether you used the A remaining instead of the A consumed, or counted only one pathway.';
    }
    feedback.hidden=!submitted;
    if(submitted&&window.CourseTerminal){
      const T=window.CourseTerminal;
      const review=T.curve({title:'Two predictions for B',x:'Time (a.u.)',y:'[B] (a.u.)',labels:['Hypothesis I','Hypothesis II'],
        note:'Both schemes consume A at the same rate, but send different fractions to B. This exercise has no measured points.'},
        0,6,...M.routeCases.map(([kB,kD])=>t=>M.split(kB,kD,t).b));
      T.compare([review],feedback.textContent,'B predictions: I = '+fmt(I.b)+'; II = '+fmt(II.b)+'.');
    }
    output.hidden=false;
    el('pred-answer-title').focus();
  }
  half.addEventListener('change',render);
  time.addEventListener('change',render);
  form.addEventListener('submit',e=>{e.preventDefault();reveal(true);});
  el('pred-show').addEventListener('click',()=>reveal(false));
  el('pred-reset').addEventListener('click',()=>{
    half.value='2';time.value='2';form.reset();el('pred-hint').open=false;output.hidden=true;
    render();half.focus();
  });
  half.value='2';time.value='2';form.reset();render();
})();
