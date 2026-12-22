'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../dist/glassware.js'),C=G.CL,B=require('../dist/vis-bench.js'),Fe=require('../dist/iron-lab.js');
const F=require('../dist/free-bench.js'),{catalog,inventory}=require('../dist/stock-catalog.js');
function world(){
  const s=B.create();
  s.shared=true;s.glass.micro=false;s.layout={vis:{x:1,z:1}};
  s.sandbox=F.create();B.begin(s);s.clockRun=C.start();
  for(const [i,id] of ['beaker','beaker2','beaker3','beaker4','beaker5','beaker6','cell'].entries()){
    assert.ok(G.move(s.glass,id,'hand')&&G.place(s.glass,id,{x:-1.8+i*.46,y:1.059,z:1.19}));
  }
  return s;
}
function get(s,name){
  const data=catalog(),rack=inventory(data);
  const b=data.bottles.find(e=>e.name===name);
  assert.ok(b?.shelf&&rack.take(b)&&rack.place({x:-1.11,y:1.02,z:7.14},0));
  s.reagents=rack.snapshot();
}
function weigh(s,id,name,g){
  get(s,name);
  const use=k=>assert.ok(G.balance(s.glass,k),k);
  use('pad');use('pan');G.tare(s.glass);use('stand');
  for(let n=Math.round(g*10000);n>0;n-=2500){
    assert.ok(B.scoop(s,Math.min(n,2500)/10000));use('pan');
  }
  use('stand');use('pan');C.weighing(s);
}
function dissolve(s,id,name,g){
  weigh(s,id,name,g);
  assert.equal(s.clockRun.weighings.at(-1).g,g);
  assert.equal(G.tipPaper(s.glass,id),g);
  G.balance(s.glass,'pad');G.balance(s.glass,'rod');
  assert.ok(G.stir(s.glass,id));G.balance(s.glass,'rod');
}
function pip(s,src,id,q){
  if(!s.glass.vessels[src])get(s,src);
  s.tool.held=true;
  while(q>0){
    s.tool.volume=Math.min(q,800);
    for(const key of [src,id])assert.equal(B.pipette(s,key),'',key);
    q-=s.tool.volume;
  }
  s.tool.held=false;
  C.observe(s);
}
const advance=(s,n)=>{Fe.elapse(s.glass,Fe.benchClock(s),n);C.observe(s);};
function pour(s,src,to){
  const p=s.glass.vessels[src].point;
  assert.ok(G.move(s.glass,src,'hand'));
  assert.ok(G.pour(s.glass,to));
  assert.ok(G.place(s.glass,src,p));C.observe(s);
}
function cycle(s,d){
  const a='beaker',b='beaker2';
  for(const [id,name] of [[a,'Water'],[b,'Hydrogen peroxide 3%']])assert.equal(G.stockPour(s.glass,name,id,10000/35),10);
  dissolve(s,a,'Sodium iodate',.1);dissolve(s,a,'Sulfamic acid',.2);
  dissolve(s,b,'Malonic acid',.2);dissolve(s,b,'Manganese sulfate',.012);
  pip(s,d?'Laundry detergent':'Starch solution',b,250);
  pour(s,d?b:a,d?a:b);
  C.aimUV(s,d?a:b,Number(d));
  const band=C.uvAt(s,s.glass.vessels[d?a:b]);
  const l=s.glass.vessels[d?a:b].solution;
  assert.equal(C.kind(l),'cycle');
  assert.equal(C.optical(l,band).hue,d?'Blue glow':'Clear');
  advance(s,12.5);
  assert.equal(C.optical(l,band).hue,d?'Dim':'Blue-black');
  advance(s,13);
  assert.ok(C.progress(s.clockRun)[d?'D':'A']);
}
function stage(s,id,d,acid='White vinegar'){
  for(const [name,n] of [['Hydrogen peroxide 3%',30],[acid,15]])assert.equal(G.stockPour(s.glass,name,id,n*1000/35),n);
  pip(s,d?'Laundry detergent':'Starch solution',id,500);
}
function read(s,src){
  const v=s.glass.vessels.cell,p=v.point;
  pip(s,src,'cell',800);assert.ok(G.move(s.glass,'cell','hand'));
  assert.equal(B.seat(s),'');
  if(src!=='Water')assert.equal(B.scan(s,405),'');
  assert.equal(B.scan(s),'');
  assert.ok(B.eject(s));
  assert.ok(G.pour(s.glass,src==='Water'?'waste':src,(to,n,l)=>F.addLiquid(s.sandbox,to,n,l)));
  assert.equal(G.volume(v),4);
  assert.ok(G.place(s.glass,'cell',p));
}
function clean(s,id){
  const g=s.glass,v=g.vessels[id],p=v.point;
  assert.ok(G.move(g,id,'hand'));
  if(v.ml&&!v.film)assert.ok(G.pour(g,'waste',(to,n,l)=>F.addLiquid(s.sandbox,to,n,l)));
  assert.ok(G.rinse(g,id));G.finishRinse(g,id);
  assert.ok(G.move(g,id,'hand')&&G.place(g,id,p));
}
test('Clock A and D have separate origins and signals, no starch imposed under UV',()=>{
  const s=world();
  cycle(s,false);clean(s,'beaker2');cycle(s,true);
  assert.equal(s.clockRun.records.length,2);
  assert.ok(!C.result(s.clockRun));
});
test('Clock full session, separate weighings, cuvette film, 405 nm quench, three UV induction times, cleanup',()=>{
  const s=world();
  cycle(s,false);clean(s,'beaker2');cycle(s,true);clean(s,'beaker');
  const g=s.glass;
  pip(s,'Water','beaker3',15000);
  dissolve(s,'beaker3','Ascorbic acid',.5);
  read(s,'Water');
  for(const [id,d] of [['beaker4',false],['beaker5',true]]){
    stage(s,id,d);
    if(d)read(s,id);
    pip(s,'Iodine tincture 2%',id,1500);
    if(d)read(s,id);
    pip(s,'beaker3',id,1500);
    if(d)read(s,id);
  }
  const [base,dim,back]=s.clockRun.spectra;
  assert.ok(base.height>1000&&dim.height<150&&back.height>950&&back.film>0);
  assert.ok(C.progress(s.clockRun).Ba&&C.progress(s.clockRun).Bb);
  for(const id of ['beaker4','beaker5','beaker3'])clean(s,id);
  pip(s,'Water','beaker3',9000);dissolve(s,'beaker3','Ascorbic acid',.3);
  for(const [i,id] of ['beaker','beaker4','beaker5'].entries()){
    stage(s,id,true,'Acetic acid');
    pip(s,'Iodine tincture 2%',id,1500);
    pip(s,'beaker3',id,1000*(i+1));
    C.aimUV(s,id,1);C.observe(s);
  }
  C.aimUV(s,'beaker',1);
  advance(s,70);assert.equal(s.clockRun.records.filter(e=>e.part==='C').length,1);
  assert.ok(!C.result(s.clockRun));
  const restored=B.restore(JSON.stringify(s));
  assert.ok(restored);
  assert.equal(C.uvAt(restored,restored.glass.vessels.beaker),0);
  advance(restored,150);
  const trials=()=>restored.clockRun.records.filter(e=>e.part==='C');
  assert.equal(trials().length,1);
  for(const id of ['beaker4','beaker5']){
    C.aimUV(restored,id,1);C.observe(restored);
  }
  assert.equal(trials().length,3);
  for(const e of trials()){
    const t=C.delay(restored.glass.vessels[e.container].solution);
    assert.ok(e.interval[0]<t&&e.interval[1]>=t);
    assert.equal(e.seconds,undefined);
  }
  assert.deepEqual(C.result(restored.clockRun),{pass:true});
  assert.ok(B.observe(restored).length);
  for(const id of ['beaker','beaker2','beaker4','beaker5','beaker3','cell'])clean(restored,id);
  restored.reagents.table=[];
  assert.deepEqual(B.observe(restored),[]);
});
test('No blank or wrong sample cannot create emission data, splits retain dose and clock',()=>{
  const s=world();stage(s,'beaker',true);
  pip(s,'Iodine tincture 2%','beaker',1500);
  pip(s,'Water','beaker3',9000);dissolve(s,'beaker3','Ascorbic acid',.3);
  pip(s,'beaker3','beaker',1000);
  pip(s,'beaker','cell',800);
  assert.ok(G.move(s.glass,'cell','hand'));B.seat(s);
  B.scan(s,405);assert.equal(B.scan(s),'No DI blank');
  assert.equal(s.clockRun.spectra.length,0);
  const a=s.glass.vessels.beaker.solution,b=s.glass.vessels.cell.solution;
  assert.ok(Math.abs(a.detergent+b.detergent-500)<1e-8);
  advance(s,3);assert.equal(a.rx.age,3);assert.equal(b.rx.age,3);
});

test('UV inspection changes visible fluorescence without pausing a free-bench reaction',()=>{
  const s=world();
  cycle(s,true);
  delete s.clockRun;
  const l=s.glass.vessels.beaker.solution;
  const long=C.optical(l,1),short=C.optical(l,2);
  assert.ok(long.glow>short.glow&&short.glow>0);
  C.aimUV(s,null,0);
  assert.equal(C.optical(l,0).glow,0);
  assert.equal(C.optical(l,0).light,long.light);
  advance(s,12.5);
  assert.equal(C.optical(l,0).age,long.age+12.5);
  assert.equal(C.optical(l,0).glow,0);
  C.aimUV(s,'beaker',1);
  assert.equal(C.optical(l,C.uvAt(s,s.glass.vessels.beaker)).hue,'Dim');
  assert.equal(s.clockRun,undefined);
});

test('only the inspected sample fluoresces and can supply a Clock D record',()=>{
  const s=world();
  cycle(s,true);
  s.clockRun=C.start();
  const {beaker,beaker2}=s.glass.vessels;
  s.led=405;
  C.aimUV(s,null,0);
  advance(s,2);
  C.aimUV(s,'beaker2',1);
  advance(s,2);
  assert.equal(C.uvAt(s,beaker),0);
  assert.equal(C.uvAt(s,beaker2),1);
  assert.equal(s.clockRun.records.length,0);
  assert.equal(beaker.solution.rx.age,29.5);
  C.aimUV(s,'beaker',2);C.observe(s);
  assert.equal(C.uvAt(s,beaker2),0);
  assert.equal(s.clockRun.records[0].part,'D');
  assert.equal(s.clockRun.records[0].uv,2);
  assert.equal(s.led,405);
});

test('Clock C brackets an observed change across a gap without logging OFF or aiming away',()=>{
  const s=world(),v=s.glass.vessels.beaker;
  v.solution={volume:48000,iodine:1500,peroxide:30000,acetic:15000,detergent:500,ascorbic:1/30};
  v.ml=48;
  C.aimUV(s,'beaker',1);C.observe(s);
  advance(s,15);C.aimUV(s,null,0);advance(s,10);
  C.aimUV(s,'beaker2',1);advance(s,45);
  assert.equal(v.solution.rx.age,70);
  assert.equal(s.clockRun.records.length,0);
  C.aimUV(s,'beaker',1);C.observe(s);advance(s,5);
  assert.equal(s.clockRun.records.length,1);
  assert.deepEqual(s.clockRun.records[0].interval,[15,70]);
  assert.equal(s.clockRun.records[0].seconds,undefined);
});
