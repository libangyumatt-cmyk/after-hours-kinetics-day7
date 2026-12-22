'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js'),B=require('../dist/vis-bench.js');
const Fe=require('../dist/iron-lab.js'),F=require('../dist/free-bench.js');
const {inventory,catalog}=require('../dist/stock-catalog.js');
function setup(){
  const s=B.create();
  s.shared=true;s.glass.micro=false;s.layout={vis:{x:3,z:.7}};
  s.sandbox=F.create();B.begin(s);s.ironRun=Fe.start();
  return s;
}
function place(s,id,x,z=1.19){
  const g=s.glass;
  if(G.held(g)!==id)assert.ok(G.move(g,id,'hand'),id);
  assert.ok(G.place(g,id,{x,y:1.059,z}),id);
}
function fetch(s,name){
  const c=catalog(),room=inventory(c,()=>s);
  room.restore(s.reagents);
  const item=c.bottles.find(b=>b.name===name);
  assert.ok(room.take(item));
  assert.ok(room.place(name==='Water'?{x:-.41,y:1.059,z:.98}:{x:-1.11,y:1.02,z:7.14},0));
  s.reagents=room.snapshot();
}
function weigh(s,id,grams){
  const g=s.glass;
  const use=key=>assert.ok(G.balance(g,key),key);
  use('pad');use('pan');G.tare(g);use('stand');
  for(let left=Math.round(grams*10000);left>0;left-=2500){
    assert.ok(B.scoop(s,Math.min(left,2500)/10000));
    use('pan');
  }
  assert.equal(G.reading(g),grams);
  use('stand');use('pan');assert.equal(G.tipPaper(g,id),grams);use('pad');
}
function dilute(s,id,ul){
  const g=s.glass,v=g.vessels[id],p=v.point;
  const space=G.specs[id].nominal*1000-G.volume(v)-400;
  const ms=175+space/(id.startsWith('std')?7:25)+(380+ul)/.22;
  assert.ok(G.stockPour(g,'Water',id,ms));
  assert.ok(G.move(g,id,'hand')&&G.invert(g,id)&&G.place(g,id,p));
}
function transfer(s,id,to,q){
  s.tool.held=true;
  while(q>0){
    s.tool.volume=Math.min(800,q);
    assert.equal(B.pipette(s,id),'');
    assert.equal(B.pipette(s,to),'');
    q-=s.tool.volume;
  }
  s.tool.held=false;
}
function drain(s){
  if(s.inserted)assert.ok(B.eject(s));
  const g=s.glass;
  if(!G.held(g))assert.ok(G.move(g,'cell','hand'));
  assert.ok(G.pour(g,'waste',(to,n,l)=>F.addLiquid(s.sandbox,to,n,l)));
  assert.equal(G.volume(g.vessels.cell),4);
  place(s,'cell',.45);
}
function seat(s){
  assert.ok(G.move(s.glass,'cell','hand'));assert.equal(B.seat(s),'');
}
function series(s){
  const g=s.glass;
  place(s,'iron50',-1.85);
  fetch(s,'Fe standard');weigh(s,'iron50',.963);dilute(s,'iron50',0);
  const stock=g.vessels.iron50;
  assert.equal(stock.ml,50);
  assert.equal(stock.solution.iron,.963);
  assert.equal(F.liquidName(stock.solution),'ammonium ferrioxalate solution');
  for(const [i,q] of [250,500,800,1200,1600].entries()){
    const id='std'+(i+1);
    place(s,id,-1.56+i*.22);
    transfer(s,'iron50',id,q);dilute(s,id,0);
    assert.equal(g.vessels[id].ml,10);
    assert.ok(Math.abs(g.vessels[id].solution.fePrep.portion-q)<1e-5);
  }
  assert.ok(Math.abs(Object.values(g.vessels).reduce((n,v)=>n+(v.solution?.iron||0),0)-.963)<1e-9);
  s.reagents.table=[];fetch(s,'Fe unknown');
  place(s,'unknown50',-.14);weigh(s,'unknown50',.125);dilute(s,'unknown50',0);
  assert.equal(F.liquidName(g.vessels.unknown50.solution),'Iron Salt · Sample 01');
  fetch(s,'Water');place(s,'cell',.45);
  transfer(s,'Water','cell',700);seat(s);assert.equal(B.scan(s),'');drain(s);
  for(const id of ['std5','std4','std3','std2','std1','unknown50']){
    transfer(s,id,'cell',150);drain(s);transfer(s,id,'cell',700);seat(s);
    assert.equal(B.scan(s),'');drain(s);
  }
  return s;
}
function dry(s){
  const g=s.glass;
  assert.ok(G.move(g,'dryVial','hand')&&G.move(g,'dryVial','pan'));Fe.weigh(s);
  place(s,'dryVial',.85);weigh(s,'dryVial',.1);
  assert.ok(G.move(g,'dryVial','hand')&&G.move(g,'dryVial','pan'));Fe.weigh(s);
  assert.ok(G.move(g,'dryVial','hand'));assert.ok(Fe.station(s,'oven'));
  Fe.advance(g,15);assert.ok(Fe.station(s,'oven'));assert.ok(Fe.station(s,'cooler'));
  Fe.advance(g,5);assert.ok(Fe.station(s,'cooler'));
  assert.ok(G.move(g,'dryVial','pan'));Fe.weigh(s);
}
test('iron method from weighed paper through six readings, gravimetry and cleanup',()=>{
  const s=series(setup()),g=s.glass,r=s.ironRun;
  assert.equal(r.readings.length,6);
  assert.equal(r.blanks.length,1);
  assert.ok(r.readings.slice(1,5).every((x,i)=>x.value<r.readings[i].value));
  assert.equal(Fe.result(r),null);dry(s);
  assert.deepEqual(Fe.result(r),{pass:true});
  assert.equal(Fe.result(B.restore(JSON.stringify(s)).ironRun).pass,true);
  assert.ok(B.observe(s).length);
  const saved=JSON.stringify(r);
  assert.ok(G.move(g,'dryVial','hand'));G.discardSolid(g);assert.equal(G.rinse(g),'dryVial');
  assert.ok(G.finishRinse(g,'dryVial'));
  assert.ok(G.move(g,'dryVial','hand')&&G.move(g,'dryVial','cabinet'));
  for(const [id,v] of Object.entries(g.vessels)){
    if(!v.ml)continue;
    assert.ok(G.move(g,id,'hand'));
    G.pour(g,'waste',(to,n,l)=>F.addLiquid(s.sandbox,to,n,l));
    assert.equal(G.rinse(g),id);assert.ok(G.finishRinse(g,id));
    assert.ok(G.move(g,id,'hand')&&G.move(g,id,'cabinet'));
  }
  s.reagents.table=[];
  assert.deepEqual(B.observe(s),[]);
  assert.equal(JSON.stringify(r),saved);
});
test('actual matrix changes blank and readout, repeats cannot replace different concentrations',()=>{
  const s=setup();place(s,'cell',.45);fetch(s,'Fe standard');place(s,'iron50',-1.85);
  weigh(s,'iron50',.125);dilute(s,'iron50',0);
  transfer(s,'iron50','cell',700);seat(s);assert.equal(B.scan(s),'No blank');drain(s);
  s.reagents.table=[];fetch(s,'Ethanol');transfer(s,'Ethanol','cell',700);seat(s);assert.equal(B.scan(s),'');drain(s);
  transfer(s,'iron50','cell',700);seat(s);for(let i=0;i<6;i++)assert.equal(B.scan(s),'');
  assert.ok(Fe.issues(s.ironRun.readings[0]).includes('Blank'));
  assert.equal(Fe.series(s.ironRun).standards.length,0);
  const r=series(setup()).ironRun;
  r.readings.splice(1,4,...Array(4).fill(r.readings[0]));
  assert.equal(Fe.series(r).standards.length,1);
});
test('solubility leaves solids and dilution conserves weighed identity',()=>{
  const s=setup(),g=s.glass;
  place(s,'iron50',0);fetch(s,'Fe standard');weigh(s,'iron50',.2);
  const v=g.vessels.iron50;
  G.receive(v,G.stockLiquid('Water',1000));
  assert.ok(G.move(g,'iron50','hand')&&G.invert(g,'iron50'));
  assert.equal(v.solution.iron,.08);
  assert.ok(Math.abs(v.ironSolid-.12)<1e-9);
  G.receive(v,G.stockLiquid('Water',5000));G.invert(g,'iron50');
  assert.equal(v.solution.iron,.2);assert.ok(!v.solid);
});
test('an old VIS save gains empty low-shelf glass without changing existing samples',()=>{
  const s=B.create();
  for(const [id,p] of Object.entries(G.specs))if(p.tag)delete s.glass.vessels[id];
  s.glass.vessels.beaker.ml=37;
  const next=B.restore(JSON.stringify(s));assert.equal(next.glass.vessels.beaker.ml,37);
  assert.equal(next.glass.vessels.std3.slot,'cabinet');
});

test('a top-up changes the recorded volume only on mixing and never creates a standard from its own stock',()=>{
  const s=setup(),g=s.glass,v=g.vessels.iron50;
  place(s,'iron50',0);fetch(s,'Fe standard');weigh(s,'iron50',.2);
  G.receive(v,G.stockLiquid('Water',49000));G.move(g,'iron50','hand');G.invert(g,'iron50');
  const before=v.solution.fePrep;
  G.receive(v,G.stockLiquid('Water',1000));
  assert.equal(v.solution.fePrep,undefined);
  G.invert(g,'iron50');
  assert.equal(before.ml,49);assert.equal(v.solution.fePrep.ml,50);
  assert.equal(v.solution.fePrep.stock,null);assert.ok(v.solution.fePrep.weighed);
});

test('an interrupted drying cycle records the early weight without shedding the same water twice',()=>{
  const s=setup(),g=s.glass,v=g.vessels.dryVial;
  place(s,'dryVial',0);fetch(s,'Fe unknown');weigh(s,'dryVial',.1118);
  G.move(g,'dryVial','hand');Fe.station(s,'oven');Fe.advance(g,5);
  Fe.station(s,'oven');G.move(g,'dryVial','pan');Fe.weigh(s);
  assert.equal(s.ironRun.weights.dry,G.specs.dryVial.mass+v.solid);
  assert.deepEqual(Fe.early(s.ironRun.weights),{oven:true,cooler:true});
  G.move(g,'dryVial','hand');Fe.station(s,'oven');Fe.advance(g,12);
  const mass=v.solid;Fe.advance(g,40);
  assert.equal(v.solid,mass);
  assert.ok(Math.abs(mass-.1118*(1-54.045/491.2389))<1e-10);
  assert.equal(Fe.dryMassOK({empty:8,loaded:8.11}),true);
  assert.equal(Fe.dryMassOK({empty:8,loaded:8.1118}),false);
});
test('unrelated optics stay operable and an excitation selection never records an Fe absorbance',()=>{
  const s=series(setup());
  transfer(s,'unknown50','cell',700);seat(s);
  assert.equal(B.scan(s,405),'');
  assert.equal(B.scan(s),'No emission model');
  assert.equal(s.ironRun.readings.length,6);
  assert.equal(B.scan(s,405),'');
  assert.equal(B.scan(s),'');
  assert.equal(s.ironRun.readings.length,7);
});

test('a removable slip follows one flask without changing inventory, calibration, mass or cleanup',()=>{
  const s=setup(),g=s.glass,v=g.vessels.std2;
  const before=JSON.stringify(G.specs);
  assert.equal(G.labelFlask(g,'cell','No'),false);
  assert.equal(G.labelFlask(g,'dryVial','No'),false);
  assert.ok(G.labelFlask(g,'std2','  Dilution\n  甲 '));
  assert.equal(v.note,'Dilution 甲');
  assert.equal(g.vessels.std1.note,undefined);
  assert.deepEqual(B.observe(s),[]);
  place(s,'std2',0);
  assert.ok(G.slide(g,'std2',{x:.33,y:1.059,z:1.19}));
  assert.ok(G.move(g,'std2','hand')&&G.move(g,'std2','pan'));
  assert.equal(G.reading(g),G.specs.std2.mass);
  assert.ok(G.move(g,'std2','hand')&&G.move(g,'std2','cabinet'));
  assert.equal(v.note,'Dilution 甲');
  const next=B.restore(JSON.stringify(s)).glass;
  assert.equal(next.vessels.std2.note,'Dilution 甲');
  assert.ok(G.labelFlask(next,'std2','a'.repeat(50)));
  assert.equal(next.vessels.std2.note,'a'.repeat(16));
  assert.ok(G.labelFlask(next,'std2',''));
  assert.equal(next.vessels.std2.note,undefined);
  assert.equal(JSON.stringify(G.specs),before);
});
test('iron scan snapshots optional duplicate sample labels without assigning vessel roles or grading by text',()=>{
  const s=setup(),g=s.glass;
  for(const id of ['std1','std2','unknown50'])G.labelFlask(g,id,'<test & ">"');
  series(s);
  const {readings}=s.ironRun;
  assert.equal(readings[0].note,undefined);
  for(const row of readings.slice(-3))assert.equal(row.note,'<test & ">"');
  assert.deepEqual(readings.slice(-3).map(row=>row.prep.id),['std2','std1','unknown50']);
  G.labelFlask(g,'std1','Rename');
  G.labelFlask(g,'std2','');
  assert.equal(readings[4].note,'<test & ">"');
  assert.equal(readings[3].note,'<test & ">"');
  dry(s);assert.deepEqual(Fe.result(s.ironRun),{pass:true});
});

test('the notebook recipe matches five separate measured dilutions and the scan and drying controls',()=>{
  const html=require('node:fs').readFileSync(require.resolve('../dist/index.html'),'utf8');
  const method=html.split('id="iron-method"')[1].split('id="intro-method"')[0];
  const table=method.split('<tbody>')[1].split('</tbody>')[0];
  const rows=[...table.matchAll(/<tr><th scope="row">S(\d)<\/th><td>([\d,]+)<\/td><td>([\d.]+)<\/td><td>([\d.]+)<\/td><\/tr>/g)];
  const s=series(setup()),r=s.ironRun;
  const {standards,unknown}=Fe.series(r);
  assert.equal(rows.length,5);
  assert.equal(new Set(rows.map(row=>row[1])).size,5);
  for(const [,index,portion,water,final] of rows){
    const stock=Number(portion.replace(',',''));
    const {prep}=standards.find(row=>row.prep.id==='std'+index);
    assert.ok(Math.abs(prep.portion-stock)<1e-5);
    assert.equal(stock+Number(water)*1000,prep.ml*1000);
    assert.equal(Number(final),prep.ml);
    assert.equal(prep.stock.grams,.963);
    assert.equal(prep.stock.ml,50);
    if(stock>800)assert.ok(method.includes('S'+index+' (800 + '+(stock-800)+' µL)'));
  }
  assert.equal(unknown.prep.ml,50);
  assert.equal(unknown.prep.grams,.125);
  assert.equal(r.blanks[0].ul,700);
  assert.ok(r.readings.every(row=>row.ul===700));
  dry(s);
  for(const amount of ['0.9630 g','0.1250 g','0.1000 g','50.00 mL','150 µL','700 µL','60 min','5 min'])
    assert.ok(method.includes(amount),amount);
  assert.deepEqual(Fe.result(r),{pass:true});
});

test('optional Iron note distinguishes the target stock from the actual recipe dilutions',()=>{
  const html=require('node:fs').readFileSync(require.resolve('../dist/index.html'),'utf8');
  const method=html.split('id="iron-method"')[1].split('id="intro-method"')[0];
  const disclosure=method.match(/<details class="iron-why">\s*<summary>Why 0\.9630 g\?<\/summary>([\s\S]*?)<\/details>/);
  assert.ok(disclosure&&disclosure.index<method.indexOf('Tare the weighing paper'));
  const copy=disclosure[1].replace(/<[^>]+>/g,'');
  const {standards}=Fe.series(series(setup()).ironRun);
  const {stock}=standards[0].prep;
  assert.ok(copy.includes((.045*stock.ml/1000*428.06).toFixed(4)+' g'));
  assert.ok(copy.includes((stock.grams*1e6/(stock.ml*428.06)).toFixed(2)+' mM'));
  const values=standards.map(({prep})=>prep.grams*1e6/(prep.ml*428.06)).sort((a,b)=>a-b);
  assert.ok(values.every(v=>v>=1&&v<=7.5));
  for(const v of values)assert.ok(copy.includes(v.toFixed(2)));
});

test('Iron readings separate measured signals from preparation errors and do not use scan order or flask IDs',()=>{
  const r=series(setup()).ironRun;
  const sample=r.readings[4];
  sample.prep.portion=249;sample.prep.ml=10.007;
  sample.prep.id='std4';
  assert.deepEqual([...Fe.assignments(r).values()].map(x=>x.name),['S5','S4','S3','S2','S1']);
  const recheck=structuredClone(sample);
  r.readings.push(recheck);
  assert.equal(Fe.assignments(r).get(recheck).name,'S1');
  recheck.prep.batch++;
  assert.equal(Fe.assignments(r).has(recheck),false);
  sample.note='S2';
  assert.equal(Fe.assignments(r).get(sample).name,'S2');
  delete sample.note;delete sample.prep.portion;
  assert.equal(Fe.assignments(r).has(sample),false);
  const source=require('node:fs').readFileSync(require.resolve('../dist/vis-ui.js'),'utf8');
  const readings=source.split('function ironPage(r){')[1].split('function ironComparison')[0];
  assert.doesNotMatch(readings,/Latest stock|portion|\.ml\b|\.grams\b|fe-ring/i);
  assert.match(readings,/Final weighing/);
  assert.match(readings,/row.value.toFixed/);
});

test('completion requires the six observations and three gross measurements independently of passing or filing',()=>{
  const s=series(setup()),r=s.ironRun;
  assert.deepEqual(Fe.measurements(r),{standards:5,unknown:true,weights:0,complete:false});
  dry(s);
  assert.equal(Fe.measurements(r).complete,true);
  assert.ok(B.observe(s).length);
  const saved=B.restore(JSON.stringify(s)).ironRun;
  saved.readings[0].prep.ml=10.11;
  assert.deepEqual(Fe.result(saved),{pass:false});
  assert.equal(Fe.measurements(saved).complete,true);
  assert.deepEqual(Fe.issues(saved.readings[0]),['Volume']);
  for(const key of ['empty','loaded','dry']){
    const copy=structuredClone(saved);delete copy.weights[key];
    assert.equal(Fe.result(copy),null);
  }
  for(const i of [0,5]){
    const copy=structuredClone(saved);copy.readings.splice(i,1);
    assert.equal(Fe.measurements(copy).complete,false);
  }
});

test('at 60× one visible Iron minute per second, reminder only, with no elapsed time replay on reload or restart',()=>{
  const s=setup(),g=s.glass,r=s.ironRun,v=g.vessels.dryVial;
  delete r.clock;
  const tick=Fe.timeline();
  tick(g,r,420000,60);
  assert.equal(r.clock.elapsed,0);
  assert.equal(Fe.remaining(r.clock),null);
  assert.ok(!Fe.countdown(r.clock,0));
  assert.ok(Fe.countdown(r.clock,1.5));
  assert.equal(Fe.time(Fe.remaining(r.clock)),'1:30');
  assert.equal(tick(g,r,420500),false);
  assert.equal(Fe.remaining(r.clock),60);
  assert.equal(tick(g,r,420500),false);
  tick(g,null,420500);
  tick(g,r,800000);
  assert.equal(r.clock.elapsed,30);
  assert.equal(tick(g,r,801000),true);
  assert.equal(tick(g,r,801500),false);
  assert.equal(v.slot,'cabinet');
  assert.equal(s.sandbox.clock,0);
  assert.ok(Fe.countdown(r.clock,5));
  const restored=B.restore(JSON.stringify(s)),again=Fe.timeline();
  again(restored.glass,restored.ironRun,9999999);
  assert.equal(Fe.remaining(restored.ironRun.clock),300);
  again(restored.glass,restored.ironRun,10000999);
  assert.equal(Fe.remaining(restored.ironRun.clock),240);
  Fe.countdown(restored.ironRun.clock,null);
  assert.equal(Fe.remaining(restored.ironRun.clock),null);
  assert.equal(restored.ironRun.clock.elapsed,180);
});

test('early heat or cooling allows results and repeats, only in-station time counts, no invented hot-weight error',()=>{
  const s=series(setup()),r=s.ironRun,g=s.glass,v=g.vessels.dryVial,tick=Fe.timeline();
  tick(g,r,0,60);
  G.move(g,'dryVial','hand');G.move(g,'dryVial','pan');Fe.weigh(s);
  place(s,'dryVial',.85);weigh(s,'dryVial',.1);G.move(g,'dryVial','hand');G.move(g,'dryVial','pan');Fe.weigh(s);
  G.move(g,'dryVial','hand');Fe.station(s,'oven');
  tick(g,r,5000);Fe.station(s,'oven');tick(g,r,50000);
  G.move(g,'dryVial','pan');Fe.weigh(s);
  const first=structuredClone(r.weights);
  assert.deepEqual(first.exposure,{oven:5,cooler:0});
  assert.deepEqual(Fe.result(r),{pass:false});
  G.move(g,'dryVial','hand');Fe.station(s,'oven');tick(g,r,105000);Fe.station(s,'oven');
  Fe.station(s,'cooler');tick(g,r,107000);Fe.station(s,'cooler');
  G.move(g,'dryVial','pan');Fe.weigh(s);
  const warm=structuredClone(r.weights);
  assert.ok(warm.dry<first.dry);
  assert.deepEqual(Fe.early(warm),{oven:false,cooler:true});
  assert.deepEqual(Fe.result(r),{pass:false});
  G.move(g,'dryVial','hand');Fe.station(s,'cooler');tick(g,r,110000);Fe.station(s,'cooler');
  G.move(g,'dryVial','pan');Fe.weigh(s);
  assert.equal(r.weights.dry,warm.dry);
  assert.equal(v.coolSeconds,5);
  assert.deepEqual(Fe.result(r),{pass:true});
  delete r.weights.exposure;
  assert.deepEqual(Fe.result(r),{pass:true});
});

test('an almost dry but fully cooled vial flags only the oven, even if both masses round identically',()=>{
  const s=series(setup()),g=s.glass,r=s.ironRun,tick=Fe.timeline();
  G.move(g,'dryVial','hand');G.move(g,'dryVial','pan');Fe.weigh(s);
  place(s,'dryVial',.85);weigh(s,'dryVial',.1);G.move(g,'dryVial','hand');G.move(g,'dryVial','pan');Fe.weigh(s);
  tick(g,r,0,60);G.move(g,'dryVial','hand');Fe.station(s,'oven');
  tick(g,r,5000);
  const v=g.vessels.dryVial,before=structuredClone(v);
  Fe.countdown(r.clock,20);
  Fe.countdown(r.clock,null);
  assert.deepEqual(v,before);
  tick(g,null,5000);tick(g,r,95000); // hidden for 90 s, then visible
  assert.deepEqual(v,before);
  tick(g,r,149950);Fe.station(s,'oven');Fe.station(s,'cooler');
  tick(g,r,154950);Fe.station(s,'cooler');G.move(g,'dryVial','pan');Fe.weigh(s);
  const early=r.weights.dry;
  assert.deepEqual(Fe.early(r.weights),{oven:true,cooler:false});
  assert.deepEqual(Fe.result(r),{pass:false});
  G.move(g,'dryVial','hand');Fe.station(s,'oven');tick(g,r,155000);Fe.station(s,'oven');
  Fe.station(s,'cooler');tick(g,r,160000);Fe.station(s,'cooler');G.move(g,'dryVial','pan');Fe.weigh(s);
  assert.ok(early>r.weights.dry);
  assert.equal(early.toFixed(4),r.weights.dry.toFixed(4));
  assert.deepEqual(Fe.early(r.weights),{oven:false,cooler:false});
  assert.deepEqual(Fe.result(r),{pass:true});
});

test('unassigned bench and notebook use one adjustable clock across placement, method changes and reload',()=>{
  const s=B.create(),g=s.glass,v=g.vessels.dryVial,tick=Fe.timeline();
  tick(g,s,4000);
  assert.equal(s.clock.rate,10);
  assert.ok(!s.ironRun&&!s.baseline);
  assert.ok(G.move(g,'dryVial','hand'));
  Object.assign(v,{solid:.1,unknownIronSolid:.1});
  assert.ok(Fe.station(s,'oven'));
  Fe.countdown(s.clock,1);
  tick(g,s,6000,7);
  assert.equal(s.clock.elapsed,20);
  assert.equal(Fe.exposure(v).seconds,20);
  assert.equal(Fe.remaining(s.clock),40);
  tick(g,s,8000,1);
  assert.equal(s.clock.elapsed,34);
  assert.equal(Fe.remaining(s.clock),26);
  assert.ok(!s.ironRun);
  s.ironRun=Fe.start(Fe.benchClock(s));
  tick(g,s,9000,60);
  assert.equal(s.ironRun.clock.elapsed,35);
  assert.equal(Fe.remaining(s.clock),25);
  assert.equal(tick(g,s,10000),true);
  assert.equal(s.clock.elapsed,95);
  assert.ok(Math.abs(Fe.exposure(v).seconds-95)<1e-8);
  assert.ok(v.solid<.1&&v.solid>.0888);
  Fe.countdown(s.clock,null);
  const copy=B.restore(JSON.stringify(s)),again=Fe.timeline(),v2=copy.glass.vessels.dryVial;
  again(copy.glass,copy,400000);
  assert.equal(copy.clock,copy.ironRun.clock);
  assert.equal(copy.clock.elapsed,95);
  assert.equal(copy.clock.rate,60);
  again(copy.glass,copy,400000,61);
  assert.equal(copy.clock.rate,60);
  delete copy.ironRun;
  again(copy.glass,copy,459000);
  assert.equal(Fe.exposure(v2).state,'Dry');
  assert.ok(Math.abs(v2.solid-.1*(1-54.045/491.2389))<1e-10);
  assert.ok(Fe.station(copy,'oven'));
  again(copy.glass,copy,465000,7);
  assert.equal(Fe.exposure(v2),null);
  assert.ok(Fe.station(copy,'cooler'));
  again(copy.glass,copy,467000,1);
  assert.equal(Fe.exposure(v2).seconds,14);
  again(copy.glass,copy,468000,60);
  assert.equal(Fe.exposure(v2).seconds,15);
  again(copy.glass,copy,472750);
  assert.equal(Fe.exposure(v2).state,'Cooled');
  assert.equal(Fe.exposure(v2).seconds,300);
  assert.ok(!copy.ironRun);
});

test('default rate and legacy Iron elapsed time survive adoption without counting time away',()=>{
  const s=B.create(),g=s.glass,tick=Fe.timeline();
  s.ironRun={clock:{elapsed:77,minutes:60,until:137}};
  tick(g,s,450000);
  assert.equal(s.clock.rate,10);
  assert.equal(Fe.remaining(s.clock),60);
  tick(g,s,451000);
  assert.equal(s.ironRun.clock.elapsed,87);
  tick(g,null,451000);
  tick(g,s,990000);
  assert.equal(Fe.remaining(s.clock),50);
  tick(g,s,990500,0);
  assert.equal(s.clock.rate,10);
  assert.equal(Fe.remaining(s.clock),45);
});

test('accelerated station endpoints are stable over many rendering and interval ticks',()=>{
  const s=B.create(),g=s.glass,v=g.vessels.dryVial,tick=Fe.timeline();
  G.move(g,'dryVial','hand');Fe.station(s,'oven');
  tick(g,s,0);
  for(let ms=10;ms<360000;ms+=10)tick(g,s,ms);
  assert.equal(Fe.exposure(v).done,false);
  tick(g,s,360000);
  assert.equal(Fe.exposure(v).seconds,3600);
  Fe.station(s,'oven');Fe.station(s,'cooler');
  for(let ms=360010;ms<=390000;ms+=10)tick(g,s,ms);
  assert.equal(Fe.exposure(v).seconds,300);
});

test('DI bottle to cuvette keeps its label on the screen and the six archived scan snapshots',()=>{
  const s=setup();place(s,'cell',.45);
  s.tool.held=true;s.tool.volume=700;
  assert.equal(B.pipette(s,'Water'),'Bottle not on worktop');
  fetch(s,'Water');
  assert.equal(B.pipette(s,'Water'),'');
  assert.equal(s.tool.load.diWater,true);
  const saved=B.restore(JSON.stringify(s));
  assert.equal(B.pipette(saved,'cell'),'');
  saved.tool.held=false;seat(saved);
  assert.equal(B.scan(saved),'');
  assert.deepEqual(saved.feScreen,{title:'Blank set',value:'DI water'});
  assert.equal(Fe.blankDetail(saved.ironRun.blanks[0]),'DI water');
  const file=series(setup());dry(file);
  const run=B.restore(JSON.stringify(file)).ironRun;
  for(const row of run.readings)assert.equal(Fe.blankDetail(row.blank),'DI water');
  assert.ok(Fe.result(run).pass);
  for(const row of run.readings)delete row.blank.diWater;
  assert.equal(Fe.blankDetail(run.readings[0].blank),'Water');
  assert.ok(Fe.result(run).pass);
  assert.equal(Fe.blankDetail(undefined),'Not recorded');
});

test('stock pour through cylinder, beaker and pipette keeps DI, tap or unknown additions invalidate it',()=>{
  for(const kind of ['DI','tap','tap first','tap last','legacy']){
    const s=setup(),g=s.glass;
    place(s,'cell',.45);place(s,'beaker',-1);place(s,'cylinder',-1.7);
    const tap=()=>{
      assert.ok(G.move(g,'cylinder','hand')&&G.move(g,'cylinder','sink'));
      g.running=true;G.advance(g,kind==='tap'?1:1/18000);g.running=false;
      place(s,'cylinder',-1.7);
    };
    if(kind==='tap'||kind==='tap first')tap();
    if(kind==='legacy')g.vessels.cylinder.ml=.001;
    if(kind!=='tap')assert.ok(G.stockPour(g,'Water','cylinder',0));
    if(kind==='tap last')tap();
    assert.ok(G.move(g,'cylinder','hand'));assert.ok(G.pour(g,'beaker'));G.move(g,'cylinder','cabinet');
    transfer(s,'beaker','cell',350);transfer(s,'beaker','cell',350);
    seat(s);assert.equal(B.scan(s),'');
    assert.equal(Fe.blankLabel(s.feBlank),kind==='DI'?'DI water':'Water',kind);
    assert.equal(s.feBlank.ul,700);
    assert.equal(s.feBlank.a,0);
  }
});

test('fresh DI blank and prior film are distinct, changing water later cannot relabel an old scan',()=>{
  const s=series(setup()),g=s.glass;
  transfer(s,'Water','cell',700);seat(s);assert.equal(B.scan(s),'');
  const blank=s.feBlank;
  assert.equal(blank.film,4);
  assert.equal(blank.ul,700);
  assert.ok(blank.a>=.001);
  assert.match(Fe.blankDetail(blank),/^DI water · Film 4 µL · .* AU$/);
  drain(s);transfer(s,'std1','cell',700);seat(s);assert.equal(B.scan(s),'');
  const row=s.ironRun.readings.at(-1);
  assert.ok(Fe.issues(row).includes('Blank'));
  drain(s);assert.ok(G.move(g,'cell','hand'));assert.equal(G.rinse(g),'cell');assert.ok(G.finishRinse(g,'cell'));
  assert.ok(G.move(g,'cell','hand')&&G.move(g,'cell','sink'));
  g.running=true;G.advance(g,.04);g.running=false;
  place(s,'cell',.45);seat(s);assert.equal(B.scan(s),'');
  assert.equal(Fe.blankDetail(s.feBlank),'Water');
  assert.equal(Fe.blankLabel(row.blank),'DI water');
  assert.ok(row.blank.a>0);
});

const Analysis=require('../dist/iron-analysis.js');
function analysedRun(){
  const s=series(setup());dry(s);
  return s.ironRun;
}
test('new salt model gives one consistent formula across distinct optical and drying portions',()=>{
  const r=analysedRun(),archive=JSON.stringify(r),d=Analysis.analyse(r);
  assert.equal(d.mass,.125);
  assert.deepEqual(d.notes,[]);
  assert.equal(d.match,'K');
  assert.equal(d.points.length,5);
  assert.ok(Math.abs(d.water-11)<.01&&Math.abs(d.complex-65.12)<.08);
  assert.ok(Math.abs(d.moles-.125/491.2389)<1e-6);
  assert.ok(Math.abs(d.fit.eps-128)<.1&&Math.abs(d.fit.sd-.0514)<.0001);
  assert.match(Analysis.page(r),/0.1250 g/);
  assert.equal(JSON.stringify(r),archive);
  assert.deepEqual(Analysis.analyse(JSON.parse(archive)),d);
  const u=Fe.series(r).unknown;
  delete u.prep.b03Mass;
  assert.equal(Analysis.analyse(r).complex,undefined);
  assert.match(Analysis.page(r),/No nominal mass/);
  u.prep.b03Mass=.1234;
  assert.ok(Analysis.analyse(r).complex>d.complex);
});
test('old optical scans retain a preparation mass, never a fabricated B03 reading or the other vial mass',()=>{
  const run=analysedRun();
  delete run.version;delete run.weights.version;
  for(const row of run.readings){delete row.version;delete row.prep.b03Mass;}
  const u=Fe.series(run).unknown;
  u.prep.grams=.1234;u.note='Sample A';
  const archive=JSON.stringify(run),r=JSON.parse(archive);
  assert.deepEqual(Fe.opticalMass(r),{mass:.1234,label:'Transferred mass (simulation record)',legacy:true});
  assert.equal(Analysis.analyse(r).mass,.1234);
  assert.match(Analysis.page(r),/Transferred mass .simulation record. · 0.1234 g/);
  assert.equal(JSON.stringify(r),archive);
  for(const change of [{weighed:false},{clear:false},{id:'cell'},{grams:null},{grams:.123412},{stock:{}},{portion:125}]){
    const uncertain=structuredClone(r);
    Object.assign(Fe.series(uncertain).unknown.prep,change);
    assert.equal(Fe.opticalMass(uncertain),null);
    assert.equal(Analysis.analyse(uncertain).lead,undefined);
  }
  for(const row of [{mixed:true},{version:2},{prep:null}]){
    const repeat=structuredClone(r);
    repeat.readings.push({...u,...row});
    assert.equal(Fe.opticalMass(repeat),null);
  }
});

test('multiple measured additions follow the optical preparation through dilution, scan and restore',()=>{
  const s=setup();
  fetch(s,'Fe unknown');place(s,'unknown50',-.14);
  weigh(s,'unknown50',.12);weigh(s,'unknown50',.0034);dilute(s,'unknown50',9);
  fetch(s,'Water');place(s,'cell',.45);
  transfer(s,'Water','cell',700);seat(s);assert.equal(B.scan(s),'');drain(s);
  transfer(s,'unknown50','cell',700);seat(s);assert.equal(B.scan(s),'');
  const r=B.restore(JSON.stringify(s)).ironRun;
  assert.deepEqual(Fe.opticalMass(r),{mass:.1234,label:'Sum of B03 net readings'});
  assert.equal(Analysis.analyse(r).mass,.1234);
});

test('B03 follows a complete beaker transfer but not a sampled remainder or a jar pour',()=>{
  for(const partial of [false,true]){
    const s=setup(),g=s.glass;
    fetch(s,'Fe unknown');place(s,'beaker',.4);place(s,'unknown50',-.14);
    weigh(s,'beaker',.1234);G.receive(g.vessels.beaker,G.stockLiquid('Water',10000));
    assert.ok(G.balance(g,'rod')&&G.stir(g,'beaker')&&G.balance(g,'rod'));
    if(partial){place(s,'cell',.8);transfer(s,'beaker','cell',500);}
    assert.ok(G.move(g,'beaker','hand')&&G.pour(g,'unknown50')&&G.move(g,'beaker','cabinet'));
    dilute(s,'unknown50',0);
    assert.equal(g.vessels.unknown50.solution.fePrep.b03Mass,partial?undefined:.1234);
  }
  const s=setup(),g=s.glass;
  fetch(s,'Fe unknown');place(s,'unknown50',-.14);
  assert.ok(G.tipIron(g,'Fe unknown','unknown50',300));
  weigh(s,'unknown50',.1);dilute(s,'unknown50',0);
  assert.equal(g.vessels.unknown50.solution.fePrep.b03Mass,undefined);
});
test('a common nonzero baseline shifts the intercept, not the slope or unknown projection',()=>{
  const r=analysedRun(),d=Analysis.analyse(r);
  for(const row of r.readings)row.points.find(t=>t[0]===426)[1]+=.025;
  const raised=Analysis.analyse(r);
  assert.ok(Math.abs(raised.fit.b-d.fit.b-.025)<1e-10);
  assert.ok(Math.abs(raised.c-d.c)<1e-10);
  const u=Fe.series(r).unknown;
  r.readings.push({...u,points:[[426,1.9]]});
  assert.equal(Analysis.analyse(r).c,undefined);
  assert.match(Analysis.page(r),/no quantitative result/);
  assert.equal(Analysis.analyse(r).fit.m,raised.fit.m);
});
test('incomplete, conflicting, flat, warm, contaminated and impossible records never identify a salt',()=>{
  const r=analysedRun();
  for(const mutate of [
    a=>a.readings.splice(1,1),a=>a.readings[0].prep.batch=a.readings[1].prep.batch,
    a=>a.readings[0].note='S4',a=>a.readings[0].points=[[426,.6]],
    a=>a.readings.forEach(x=>x.points=[[426,.2]]),
    a=>a.readings[1].prep.portion=1100,a=>a.weights.exposure.oven=59.99,
    a=>a.weights.exposure.cooler=3,a=>a.weights.dry=a.weights.loaded+.01,
    a=>a.readings[0].blank.a=.01,a=>a.readings[5].version=1,
    a=>a.readings[5].prep.b03Mass=.05,a=>delete a.version]){
    const a=structuredClone(r);mutate(a);
    assert.equal(Analysis.analyse(a).match,undefined,String(mutate));
    assert.doesNotMatch(Analysis.page(a),/NaN|Infinity|undefined/);
  }
  assert.match(Analysis.page(Fe.start()),/not yet recorded/);
  assert.ok(Analysis.candidates(29.55)[1].matches.length>1);
  r.weights.exposure.cooler=1;assert.match(Analysis.page(r),/Warm weighing/);
  r.weights.exposure.cooler=5;assert.equal(Analysis.analyse(r).match,'K');
});
test('legacy active sample retains historical mass loss and response, a fresh bench adopts v2',()=>{
  const s=series(setup());
  delete s.glass.ironVersion;delete s.ironRun.version;
  const old=B.restore(JSON.stringify(s));assert.equal(old.glass.ironVersion,1);
  dry(old);
  assert.ok(Math.abs(old.glass.vessels.dryVial.solid-.0888)<1e-10);
  assert.match(Analysis.page(old.ironRun),/Legacy/);
  assert.equal(Fe.start(undefined,old).version,1);
  const fresh=setup();delete fresh.glass.ironVersion;delete fresh.ironRun;
  assert.equal(B.restore(JSON.stringify(fresh)).glass.ironVersion,Fe.version);
});

test('the free Timer advances lab time exactly once without advancing manual kinetics or moving a sample',()=>{
  const world=setup(),g=world.glass,v=g.vessels.dryVial,tick=Fe.timeline();
  const c=Fe.benchClock(world);
  tick(g,world,0,7);
  assert.equal(Fe.labTime(c.elapsed),'00:00:00');
  const original=JSON.stringify(world.sandbox);
  v.solid=v.unknownIronSolid=.1;assert.ok(G.move(g,'dryVial','hand'));
  assert.ok(Fe.station(world,'oven'));
  assert.ok(Fe.countdown(c,10));
  tick(g,world,1000);tick(g,null,1000);
  assert.equal(Fe.elapse(g,c,3600),true);
  assert.equal(Fe.labTime(c.elapsed),'01:00:07');
  assert.equal(v.slot,'oven');assert.ok(Fe.exposure(v).done);assert.ok(!v.coolSeconds);
  const dry=v.solid;
  tick(g,null,1250);tick(g,world,1850);assert.equal(c.elapsed,3607);
  tick(g,world,2850);assert.equal(c.elapsed,3614);
  assert.ok(Fe.station(world,'oven'));
  assert.equal(Fe.elapse(g,c,300),false);
  assert.equal(v.slot,'hand');assert.ok(!v.coolSeconds);
  assert.ok(Fe.station(world,'cooler'));
  assert.equal(Fe.elapse(g,c,180),false);assert.equal(Fe.exposure(v).seconds,180);
  assert.equal(Fe.elapse(g,c,120),false);assert.ok(Fe.exposure(v).done);
  assert.equal(c.rate,7);assert.equal(v.solid,dry);
  assert.equal(Fe.labTime(c.elapsed),'01:10:14');
  assert.deepEqual(Fe.readClock(JSON.parse(JSON.stringify(c))),c);
  assert.equal(JSON.stringify(world.sandbox),original);
  assert.equal(Fe.labTime(101*3600+61),'101:01:01');
  assert.equal(Fe.readClock({...c,rate:61}),null);
  assert.equal(Fe.readClock({...c,elapsed:-1}),null);
});

test('the Iron analysis names a data-derived ion above the fold, with alternatives for a close call',()=>{
  const r=analysedRun(),before=JSON.stringify(r);
  const outcome=()=>Analysis.page(r).split('</section>')[0];
  assert.match(outcome(),/Most likely counterion · Potassium \(K⁺\).*39.16 g inferred vs 39.10 g/);
  assert.equal(before,JSON.stringify(r));
  const p=Fe.series(r).unknown.prep;
  p.b03Mass=.1111;
  assert.match(outcome(),/Tentative best match · Sodium \(Na⁺\)/);
  p.b03Mass=.1167;
  assert.match(outcome(),/Tentative best match · Cobalt \(Co²⁺\).*Nearly tied with Nickel/);
  p.b03Mass=.125;
  r.weights.exposure.cooler=2;
  assert.match(outcome(),/Tentative best match · Potassium.*Warm weighing/);
  r.weights.exposure.cooler=5;
  assert.match(outcome(),/Most likely counterion/);
});
test('imperfect signals can give a qualitative lead without qualifying as a fit or identifying the salt',()=>{
  const r=analysedRun();
  for(const [change,warning] of [
    [a=>{a.weights.exposure.oven=55;a.weights.dry=8.5211;},'Early oven removal'],
    [a=>a.readings[1].blank.a=.02,'Blank absent'],
    [a=>a.readings[2].points=[[426,.49]],'Scattered calibration'],
    [a=>{a.readings[5].points=[[426,.94]];a.readings[5].prep.b03Mass=.18;},'Extrapolated ranking only']
  ]){
    const a=structuredClone(r);change(a);
    const d=Analysis.analyse(a),top=Analysis.page(a).split('</section>')[0];
    assert.equal(d.lead.symbol,'K');
    assert.equal(d.match,undefined);
    assert.match(top,/Tentative best match/);
    assert.ok(top.includes(warning));
    if(!d.fit.good||warning.startsWith('Extra'))assert.equal(d.c,undefined);
  }
});
test('legacy, incomplete, impossible and uncorrelated records cannot acquire an invented answer',()=>{
  const r=analysedRun(),u=Fe.series(r).unknown;
  const outcome=()=>Analysis.page(r).split('</section>')[0];
  delete r.version;delete r.weights.version;
  for(const row of r.readings)delete row.version;
  assert.match(outcome(),/Tentative best match.*Legacy model.*numerical resemblance/);
  delete u.prep.b03Mass;
  assert.match(outcome(),/Tentative best match.*Legacy model.*recorded transfer/);
  assert.equal(Analysis.analyse(r).match,undefined);
  delete u.prep.grams;
  assert.match(outcome(),/Counterion unresolved.*Net B03 mass/);
  delete r.weights.dry;r.readings.shift();
  assert.match(outcome(),/S5.*final/);
  const flat=analysedRun();
  flat.readings.forEach(row=>row.points=[[426,.5]]);
  assert.equal(Analysis.analyse(flat).lead,undefined);
  const bad=analysedRun();
  bad.weights.dry=bad.weights.empty+.001;
  assert.match(Analysis.page(bad),/Counterion unresolved.*positive counterion mass/);
});

test('A restored sample in transit counts for cleanup before the room mounts',()=>{
  const s=setup();
  s.reagents={sampleHand:'Fe unknown',tray:null,table:[]};
  const restored=B.restore(JSON.stringify(s));
  assert.deepEqual(B.observe(restored),['Reagents']);
  delete restored.reagents.sampleHand;
  assert.deepEqual(B.observe(restored),[]);
});

test('zeroing the physical timer keeps the lab timeline, oven, reaction and records intact',()=>{
  const s=setup(),g=s.glass,c=Fe.benchClock(s),v=g.vessels.dryVial,tick=Fe.timeline();
  const tool={held:true,volume:200};
  assert.ok(F.stock(s.sandbox,tool,'A')&&F.add(s.sandbox,tool,'tube','control'));
  assert.ok(F.mix(s.sandbox,'control')&&F.advance(s.sandbox,tool,125,g));
  v.solid=v.unknownIronSolid=.1;
  assert.ok(G.move(g,'dryVial','hand')&&Fe.station(s,'oven'));
  tick(g,s,0,7);tick(g,s,3000);
  assert.equal(Fe.exposure(v).seconds,21);
  const experimental=()=>JSON.stringify([s.sandbox,s.ironRun.weights,s.ironRun.readings,v]);
  const saved=experimental();
  Fe.zeroTimer(c);
  assert.equal(Fe.timerSeconds(c),0);assert.equal(c.elapsed,21);
  assert.equal(experimental(),saved);
  tick(g,s,5000);assert.equal(Fe.timerSeconds(c),14);
  Fe.elapse(g,c,300);
  assert.equal(Fe.labTime(Fe.timerSeconds(c)),'00:05:14');
  assert.equal(Fe.exposure(v).seconds,335);
  assert.equal(c.rate,7);assert.equal(s.sandbox.clock,125);
  const copy=B.restore(JSON.stringify(s)),restored=Fe.benchClock(copy);
  assert.equal(restored,copy.ironRun.clock);
  assert.equal(Fe.timerSeconds(restored),314);
  Fe.zeroTimer(restored);Fe.zeroTimer(restored);
  assert.equal(restored.elapsed,335);assert.equal(Fe.timerSeconds(restored),0);
  assert.equal(copy.glass.vessels.dryVial.drySeconds,v.drySeconds);
  assert.deepEqual(copy.sandbox,s.sandbox);
});

test('elapsed zero preserves a future reminder, acknowledges an expired one and never fires twice',()=>{
  const world=B.create(),c=Fe.benchClock(world),tick=Fe.timeline(),g=world.glass;
  tick(g,world,0,1);tick(g,world,3250);
  assert.ok(Fe.countdown(c,1));
  tick(g,world,11250);Fe.zeroTimer(c);
  assert.equal(Fe.remaining(c),52);
  tick(g,null,12000);tick(g,world,99000);
  assert.equal(Fe.timerSeconds(c),0);
  assert.equal(Fe.elapse(g,c,52),true);
  assert.equal(Fe.elapse(g,c,3),false);
  assert.equal(Fe.remaining(c),0);
  Fe.zeroTimer(c);
  assert.equal(Fe.remaining(c),null);
  assert.equal(Fe.elapse(g,c,60),false);
  assert.equal(Fe.timerSeconds(c),60);
});

test('unassigned timer baseline survives reload and invalid offsets cannot erase the lab clock',()=>{
  const legacy={elapsed:1234.5,rate:12,minutes:60,until:null};
  const c=Fe.readClock(legacy);
  assert.equal(Fe.timerSeconds(c),legacy.elapsed);
  Fe.zeroTimer(c);c.elapsed+=5.5;
  assert.equal(Fe.timerSeconds(Fe.readClock(JSON.parse(JSON.stringify(c)))),5.5);
  const fractional=Fe.readClock({...legacy,elapsed:4.002});
  Fe.zeroTimer(fractional);fractional.elapsed+=60;
  assert.equal(Fe.labTime(Fe.timerSeconds(fractional)),'00:01:00');
  for(const timerZero of [-1,Infinity,1235,'12',null]){
    const old=Fe.readClock({...legacy,timerZero});
    assert.deepEqual(old,legacy);assert.equal(Fe.timerSeconds(old),legacy.elapsed);
  }
});
