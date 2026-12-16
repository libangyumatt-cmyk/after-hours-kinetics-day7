'use strict';
const NotebookFigures=(()=>{
  const load=(global,path)=>typeof module==='undefined'?global:require(path);
  const one=load(typeof DayOneBench==='undefined'?null:DayOneBench,'./day-one.js');
  const reversible=load(typeof ReversibleLab==='undefined'?null:ReversibleLab,'./kinetics.js');
  const bench=load(typeof TwinBench==='undefined'?null:TwinBench,'./bench-core.js');
  const firstOrder=load(typeof PredictionLab==='undefined'?null:PredictionLab,'./terminal/prediction-core.js');
  const mark=(x,y,label,anchor='middle',size=14)=>
    '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'">'+label+'</text>';
  const box=(x,y,w,h,label)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="5"/>'+
    mark(x+w/2,y+h/2+5,label);
  const rule=d=>'<path d="'+d+'" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>';
  const dot=(x,y,r=3)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="currentColor"/>';
  const diagram=(height,svg)=>({height,svg});
  const graph=(config)=>{
    const {min,ticks,yMax,yTicks,yTitle,xTitle,traces,endLabel}=config, w=212,left=35, bottom=106;
    const x=t=>left+w*t/min, y=c=>bottom-80*c/yMax;
    const grid=yTicks.map(n=>'<path opacity=".37" d="M'+left+' '+y(n)+'H247" stroke="currentColor"/>'+mark(29,y(n)+4,n,'end',12)).join('');
    const tick=ticks.map(t=>rule('M'+x(t)+' 106v4')+mark(x(t),125,t,'middle',12)).join('');
    const curves=traces.map((predict,i)=>{
      const points=Array.from({length:65},(_,j)=>{
        const t=j*min/64;return x(t).toFixed(2)+','+y(predict(t)).toFixed(2);
      }).join(' ');
      return '<polyline fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"'+(i?' stroke-dasharray="6 4" class="ink-alt"':'')+' points="'+points+'"/>';
    }).join('');
    const last=endLabel?dot(x(min),y(traces[0](min)))+mark(241,y(traces[0](min))-8,endLabel,'end',12):'';
    return diagram(149,mark(left,16,yTitle,'start',13)+grid+tick+rule('M35 26v80h212')+curves+last+mark(141,145,xTitle,'middle',13));
  };
  const make=(title,caption,art,legend=[])=>({title,caption,legend,...art});
  const tDose=one.pulse/100;
  const bPlus={A:250,B:550,solvent:500};
  const midRate=reversible.rates[1];
  const daySevenConcentration=(model,time)=>bench.concentration({model,k:midRate[0],q:midRate[1]},time,bPlus);
  const workedA=t=>firstOrder.split(firstOrder.toRate(2),0,t).a;
  const workedB=t=>firstOrder.split(firstOrder.toRate(2),0,t).b;
  const figures={
    1:make('One curve, two models','The models overlap exactly before dosing: 1.000 to 0.449 mM. Prediction, not measurement.',
      graph({min:tDose,ticks:[0,1,2,3,4,5],yMax:1,yTicks:[0,.25,.5,.75,1],yTitle:'[A] (mM)',xTitle:'Time since mixing (min)',traces:[one.baseline],endLabel:one.baseline(tDose).toFixed(3)})),
    2:make('A disappears as B forms','Worked A → B example, half-life 2 time units. These are predictions, not measurements.',
      graph({min:6,ticks:[0,2,4,6],yMax:1,yTicks:[0,.5,1],yTitle:'Concentration (a.u.)',xTitle:'Time (a.u.)',traces:[workedA,workedB]}),['[A]','[B]']),
    3:make('One shared offset','Schematic: repeating a reading reduces random scatter, not the offset shared by every reading.',
      diagram(105,mark(132,17,'Readings (example)')+rule('M32 40h194')+'<path d="M32 75h194" class="ink-alt" stroke="currentColor" stroke-dasharray="5 4"/>'+
      [[62,35],[86,44],[110,39],[133,43]].map(p=>dot(...p,3.5)).join('')+rule('M207 42v31m-4-28 4-4 4 4m-8 24 4 4 4-4')+mark(129,99,'True value (reference)'))),
    4:make('After the first reading','Take another reading only if it could change what you conclude.',
      diagram(112,box(76,6,112,33,'First reading')+rule('M132 39v20M48 72V59h168v13m-84-13v13')+
      box(9,72,78,33,'New time')+box(93,72,78,33,'Reference')+box(177,72,78,33,'Stop'))),
    5:make('How evidence changes odds','Divide each weight by the total. Add the normalized weights of a model’s fast and slow variants.',
      diagram(104,box(6,7,90,31,'Prior')+mark(132,28,'×', 'middle',20)+box(168,7,90,31,'Likelihood')+
      rule('M51 38v15h162V38m-81 15v14m-4-4 4 4 4-4')+box(58,68,148,31,'Unnormalized weight'))),
    6:make('Two routes to C','Serial: C comes from B. Parallel: A makes C directly. Both candidates here use irreversible arrows.',
      diagram(116,mark(14,31,'Serial','start',13)+mark(107,31,'A')+mark(168,31,'B')+mark(230,31,'C')+
      rule('M120 27h33m-4-4 4 4-4 4m32-4h34m-4-4 4 4-4 4')+
      mark(14,85,'Parallel','start',13)+mark(107,85,'A')+mark(230,66,'B')+mark(230,105,'C')+
      rule('M119 80h35l60-17m-5-2 5 2-3 5m-60 12 63 18m-3-5 3 5-5 2'))),
    7:make('Two paths to product C','Example predictions for the same B+ tube, using the middle rate pair. Not probe readings.',
      graph({min:8,ticks:[0,2,4,6,8],yMax:1.2,yTicks:[0,.4,.8,1.2],yTitle:'[C] in B+ (mM)',xTitle:'Time since mixing (min)',
        traces:[t=>daySevenConcentration(0,t),t=>daySevenConcentration(1,t)]}),['I · B feeds C','II · A feeds C']),
    8:make('Fit here. Check elsewhere.','Freeze both predictions before the held-out test. Winning the first comparison does not guarantee a pass.',
      diagram(73,box(5,6,112,35,'B spike')+box(147,6,112,35,'A spike')+rule('M123 23h17m-4-4 4 4-4 4')+
      mark(61,64,'Compare models','middle',13)+mark(203,64,'Check predictions','middle',13))),
    9:make('Four stages, one vessel','Stages 1–2 fit the models; stages 3–4 test them without refitting. The diagram shows order, not elapsed time.',
      diagram(98,rule('M27 28h210')+[27,97,167,237].map((x,i)=>dot(x,28,4)+mark(x,18,i+1)+
      mark(x,52,['Initial','More','Phenol','Large'][i],'middle',12)+(i===2?'':mark(x,67,'amine','middle',12))).join('')+
      mark(62,94,'FIT','middle',12)+mark(202,94,'TEST','middle',12)))
  };
  const get=id=>figures[id]??null;
  const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
  const readable=n=>String(Number(n.toPrecision(3)));
  const clampTick=n=>Math.abs(n)<1e-12?0:n;
  function scale(lo,hi){
    if(lo===hi){lo-=.025;hi+=.025;}
    const desired=(hi-lo)/4, step10=10**Math.floor(Math.log10(desired));
    const step=([1,2,2.5,5,10].find(v=>v*step10>=desired)??10)*step10;
    const min=Math.floor(lo/step)*step,max=Math.ceil(hi/step)*step;
    const ticks=Array.from({length:Math.round((max-min)/step)+1},(_,i)=>clampTick(min+i*step));
    return {min,max,ticks};
  }
  function drawBands(p){
    const all=[...p.bands.flat(),p.actual].filter(Number.isFinite), {min,max,ticks}=scale(Math.min(...all),Math.max(...all));
    const x=t=>38+208*(t-min)/(max-min);
    return diagram(126,ticks.map(t=>rule('M'+x(t)+' 29v54')+mark(x(t),101,readable(t),'middle',11)).join('')+
      p.bands.map(([lo,hi],i)=>'<path '+(i?'class="ink-alt" stroke-dasharray="6 5" ':'')+'d="M'+x(lo)+' '+(43+29*i)+'H'+x(hi)+'" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>').join('')+
      (Number.isFinite(p.actual)?'<path class="review-dot" d="M'+x(p.actual)+' 25v59" fill="none" stroke="currentColor" stroke-width="2"/>'+
      mark(Math.max(57,Math.min(x(p.actual),217)),17,'Measured','middle',12):'')+mark(142,122,esc(p.x),'middle',13));
  }
  function review(p){
    if(!p)return null;
    const legend=p.observed?.length?[...p.labels,'Measured']:p.bands&&Number.isFinite(p.actual)?[...p.labels,'Measured']:p.labels;
    if(p.bands)return make(p.title,p.note,drawBands(p),legend);
    const positions=[...p.series.flat(),...p.observed], a=positions.map(pt=>pt[0]), b=positions.map(pt=>pt[1]);
    const first=Math.min(...a), last=Math.max(...a), duration=Math.max(last-first,1e-6);
    const x=t=>41+206*(t-first)/duration;
    const {min,max,ticks}=scale(Math.min(...b),Math.max(...b));
    const y=c=>106-80*(c-min)/(max-min);
    const tz=last-first===3&&p.x==='Evidence step'?3:4;
    const timeTicks=Array.from({length:tz+1},(_,i)=>first+(last-first)*i/tz);
    const grid=ticks.map(t=>'<path opacity=".37" d="M41 '+y(t)+'H247" stroke="currentColor"/>'+mark(35,y(t)+4,readable(t),'end',11)).join('');
    const curves=p.series.map((trace,i)=>'<polyline '+(i?'class="ink-alt" stroke-dasharray="6 4" ':'')+
      'fill="none" stroke="currentColor" stroke-width="2.25" points="'+trace.map(([t,c])=>x(t).toFixed(2)+','+y(c).toFixed(2)).join(' ')+'"/>').join('');
    const dots=p.observed.map(([t,c])=>'<circle class="review-dot" cx="'+x(t)+'" cy="'+y(c)+'" r="3.5" fill="currentColor" stroke="#efe4d5" stroke-width=".9"><title>'+
      readable(t)+', '+readable(c)+'</title></circle>').join('');
    const endpoint=p.replayed&&p.observed.at(-1);
    const replayMark=endpoint?'<circle cx="'+x(endpoint[0])+'" cy="'+y(endpoint[1])+'" r="7" fill="none" stroke="currentColor" stroke-width="2"><title>Replayed endpoint</title></circle>':'';
    const art=diagram(149,mark(41,16,esc(p.y),'start',13)+grid+rule('M41 26v80h206')+
      timeTicks.map(t=>rule('M'+x(t)+' 106v4')+mark(x(t),125,readable(t),'middle',11)).join('')+
      curves+dots+replayMark+mark(144,145,esc(p.x),'middle',13));
    return make(p.title,p.note,art,legend);
  }
  return {get,review,daySevenConcentration};
})();
if(typeof module!=='undefined')module.exports=NotebookFigures;
