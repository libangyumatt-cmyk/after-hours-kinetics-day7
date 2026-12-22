'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const B=require('../dist/vis-bench.js');
const V=require('../dist/vis-core.js');

function place(g,id,x){
  if(G.held(g)!==id)assert.ok(G.move(g,id,'hand'));
  assert.ok(G.place(g,id,{x,y:1.059,z:1.26}));
}

const {catalog,inventory}=require('../dist/stock-catalog.js');
function fetchStock(s,name,x,y,z){
  const c=catalog(),stock=inventory(c);
  stock.restore(s.reagents);
  const bottle=c.bottles.find(b=>b.name===name);
  assert.ok(stock.take(bottle)&&stock.place({x,y,z},0));
  s.reagents=stock.snapshot();
}
function supply(s){fetchStock(s,B.premix,.097,1.059,1.23);}

function solution(portion,ml,beaker='beaker5',topUp=0,carry=false,read=false,shared=false){
  const s=B.create(),g=s.glass;
  if(shared){s.shared=true;g.micro=false;B.begin(s);}
  assert.equal(V.act(s,'paper'),false);
  assert.ok(Object.values(g.vessels).every(v=>v.slot==='cabinet'));
  assert.equal(B.scan(s),'VIS stored');
  // No equipment bundle, mat or reader prerequisite for weighing.
  place(g,beaker,.2);
  G.balance(g,'pad');G.balance(g,'pan');G.tare(g);
  assert.ok(!B.atBalance(s));
  fetchStock(s,B.powder,-1.05,1.02,7.21);
  assert.ok(B.atBalance(s));
  G.balance(g,'stand');assert.ok(B.scoop(s,portion+.0001-topUp));
  G.balance(g,'shake');G.balance(g,'pan');
  if(topUp){
    assert.ok(!G.balance(g,'jar'));
    assert.ok(B.scoop(s,topUp));assert.ok(G.balance(g,'pan'));
  }
  G.balance(g,'stand');
  assert.equal(G.reading(g),portion);
  G.balance(g,'pan');
  assert.ok(!G.acceptsSolid(g,'cell'));
  assert.equal(g.solid,portion);

  s.transfer=G.tipPaper(g,beaker);s.beaker=beaker;G.balance(g,'pad');
  assert.ok(!B.add(s,'beaker',1700));
  assert.ok(!B.add(s,beaker,1400));
  if(carry){
    assert.equal(g.vessels[beaker].ml,0);
    assert.ok(B.add(s,beaker,1400,B.premix));
  }else{
    place(g,'cylinder3',.8);
    assert.ok(B.add(s,'cylinder3',1400,B.premix));
    assert.ok(G.move(g,'cylinder3','hand'));
    assert.equal(G.pour(g,beaker),49);
    G.move(g,'cylinder3','cabinet');
  }
  G.balance(g,'rod');assert.ok(G.stir(g,beaker));G.balance(g,'rod');
  place(g,'flask2',-.5);
  assert.ok(G.move(g,beaker,'hand'));
  assert.equal(G.pour(g,'flask2'),49);
  G.move(g,beaker,'cabinet');
  assert.ok(B.add(s,'flask2',47/.026+(ml-96)/.00073,B.premix));
  supply(s);
  if(read){
    assert.equal(B.read(s,V.position(ml)==='line'?'below':'line'),false);
    assert.ok(B.read(s,V.position(ml)));
    assert.ok(B.read(s,V.position(ml)));
    assert.equal(s.events.filter(e=>e.phase==='fill').length,1);
  }
  assert.ok(G.move(g,'flask2','hand'));assert.ok(G.invert(g,'flask2'));
  place(g,'flask2',-.6);
  return s;
}

const F=require('../dist/free-bench.js');
function drain(s,waste){
  assert.equal(G.held(s.glass),'cell');
  return G.pour(s.glass,'waste',(...a)=>F.addLiquid(waste,...a));
}
function portion(s,source,ul){
  const t=s.tool;
  t.held=true;t.volume=ul;
  for(const id of [source,'cell'])assert.equal(B.pipette(s,id),'');
  t.held=false;assert.ok(G.move(s.glass,'cell','hand'));
}
function measure(s,led,rinses=2){
  const g=s.glass,waste=F.create();
  place(g,'cell',.5);
  portion(s,B.premix,800);
  s.layout={vis:{slot:'vis'}};
  assert.ok(B.seat(s));assert.equal(G.held(g),'cell');
  s.layout.vis={x:3,z:.7};
  assert.equal(B.scan(s),'No cell');
  assert.equal(B.seat(s),'');assert.equal(B.scan(s),'');
  assert.ok(s.blank);assert.equal(V.spectrum(s),null);
  assert.ok(B.eject(s));assert.equal(G.volume(g.vessels.cell),800);
  assert.ok(!B.eject(s));
  assert.equal(drain(s,waste),.796);assert.equal(drain(s,waste),0);
  for(let i=0;i<rinses;i++){
    place(g,'cell',.65);portion(s,'flask2',200);
    assert.equal(drain(s,waste),.2);
  }
  place(g,'cell',.65);portion(s,'flask2',800);
  assert.equal(B.seat(s),'');assert.equal(s.cell,g.vessels.cell.solution);
  assert.equal(V.recorded(s),null);
  assert.equal(B.scan(s),'');assert.equal(B.scan(s,led),'');
  assert.equal(V.assess(s),null);assert.equal(B.scan(s),'');
  assert.equal(V.recorded(s,led).peak.nm,548);
  const total=g.vessels.flask2.solution.dissolved+(waste.wasteSolute||0)+s.cell.dissolved;
  assert.ok(Math.abs(total-s.transfer)<1e-12);
  return V.assess(s);
}

test('either excitation passes with actual mass, measured flask volume and matched blank',()=>{
  for(const [led,id] of [[405,'beaker2'],[500,'beaker5']]){
    const s=solution(.005,100.104,id);
    assert.ok(measure(s,led).pass);
    const r=B.restore(JSON.stringify(s));
    assert.equal(r.cell,r.glass.vessels.cell.solution);
    assert.ok(V.assess(r).pass);
    assert.ok(Math.abs(V.recorded(r).c-5000/100.104)<.0001);
  }
  assert.equal(measure(solution(.0044,100),405).pass,false);
  assert.equal(measure(solution(.005,99.79),500).pass,false);
  assert.equal(measure(solution(.005,100.21),500).pass,false);
  assert.equal(measure(solution(.005,100,'beaker3',0,true,true),500).pass,true);
});

test('the cuvette accepts liquid only and cannot stand in for a mixing vessel',()=>{
  const g=G.create();
  place(g,'cell',1);
  assert.equal(G.canStir(g.vessels.cell,'cell'),false);
  g.paper='hand';g.solid=.005;
  assert.equal(G.tipPaper(g,'cell'),0);
  assert.equal(g.solid,.005);
  assert.equal(G.volumeLabel(G.specs.cell,.8),'800 µL');
});

test('v132 in-flight preparations recover the sample but no obsolete installation',()=>{
  const s=V.create(true);
  for(const a of 'paper pan pan jar scoop pan pan cup solvent rod flask top line flask'.split(' '))
    assert.equal(V.act(s,a,a==='solvent'?45000:a==='top'?100000:50),true);
  const r=B.restore(JSON.stringify({...JSON.parse(V.save(s)),setup:{held:null,installed:['scale','prep','optics']}}));
  assert.equal(r.setup,undefined);
  assert.equal(G.held(r.glass),'flask2');
  assert.equal(r.glass.vessels.flask2.solution.dissolved,.005);
  assert.equal(r.volume,100);assert.ok(!r.blank);
  place(r.glass,'flask2',-.62);
  supply(r);
  assert.ok(measure(r,405).pass);
  assert.equal(B.restore('not a run'),null);
});

test('sealed shelf bottles cannot replace the matched blank or a weighed portion',()=>{
  const s=solution(.005,100);
  const c=require('../dist/stock-catalog.js'),catalog=c.catalog(),stock=c.inventory(catalog);
  const [curcumin]=catalog.find('Curcumin'),[ethanol]=catalog.find('Ethanol');
  assert.ok(stock.take(curcumin)&&stock.exchange()&&stock.take(ethanol)&&
    stock.place({x:-1.05,y:1.02,z:7.21},0));
  s.reagents=stock.snapshot();
  const restored=B.restore(JSON.stringify(s));
  assert.equal(restored.transfer,.005);
  restored.tool.held=true;restored.tool.volume=800;
  assert.ok(B.pipette(restored,curcumin.name));
  assert.match(B.pipette(restored,B.premix),/worktop/);
  assert.ok(!restored.tool.load&&!restored.blank);
  restored.tool.held=false;
  supply(restored);
  s.reagents=structuredClone(restored.reagents);
  assert.ok(measure(restored,500).pass);
  assert.deepEqual(restored.reagents,s.reagents);
});

test('the balance requires the retrieved solid and only the carried premix can pour',()=>{
  const s=B.create(),g=s.glass,c=catalog(),stock=inventory(c);
  const [solid]=c.find('Curcumin'),[pure,premix]=c.find('Ethanol');
  assert.ok(G.balance(g,'stand'));
  const update=()=>{s.reagents=stock.snapshot();};
  const rear={x:-1.05,y:1.02,z:7.21},front={x:.9,y:1.059,z:1.23};
  for(const item of [pure,premix,solid]){
    assert.ok(stock.take(item));
    assert.ok(stock.place(item===solid?front:rear,0));
    update();
    assert.ok(!B.scoop(s,.005));assert.equal(g.dose,0);
    assert.ok(stock.lift(item)&&stock.putBack(item));
  }
  stock.take(solid);stock.exchange();update();
  assert.ok(!B.scoop(s,.005));assert.ok(!g.drawn);
  stock.exchange();stock.place(rear,0);
  assert.ok(stock.slide(solid,{...rear,x:-1.12}));update();
  assert.equal(B.atBalance(s).x,-1.12);
  assert.ok(B.scoop(s,.0051));assert.ok(!B.scoop(s,.0051));
  assert.equal(g.drawn,.0051);
  assert.equal(s.events.at(-1).source,solid.name);
  G.balance(g,'stand');
  place(g,'beaker',-.3);s.beaker='beaker';g.vessels.beaker.solid=.0051;
  stock.take(premix);stock.place({...rear,x:-1.4},0);
  assert.ok(stock.slide(premix,{...rear,x:-1.44}));update();
  assert.ok(!B.add(s,'beaker',1000));
  stock.lift(premix);stock.place(front,0);update();
  assert.ok(!B.add(s,'beaker',1000));
  assert.ok(!B.add(s,'beaker',1000,B.premix));
  stock.lift(premix);update();
  assert.ok(B.add(s,'beaker',1000,B.premix));
  stock.place(front,0);update();
  assert.ok(!B.add(s,'beaker',1000));
  assert.equal(g.vessels.beaker.ml,35);
});
test('two strokes from the staged solid count as one weighed portion without snapping to target',()=>{
  for(const [portion,pass] of [[.0044,false],[.0049,true],[.005,true],[.0056,false]]){
    const s=solution(portion,100,'beaker2',.0003);
    assert.equal(s.transfer,portion);
    assert.equal(s.events.filter(e=>e.id==='scoop'&&e.source==='Curcumin').length,2);
    assert.equal(measure(s,405).pass,pass);
    assert.equal(V.assess(B.restore(JSON.stringify(s))).pass,pass);
  }
});

test('VIS accepts a carried premix and still requires the matched blank after resume',()=>{
  const s=solution(.005,100,'beaker4',0,true);
  assert.deepEqual(s.glass.vessels.flask2.solution.stocks,[0,100000]);
  assert.ok(measure(B.restore(JSON.stringify(s)),500).pass);
});

test('no staged stock or empty hand can pour into the beaker, cylinder or flask',()=>{
  const s=B.create(),g=s.glass;
  s.beaker='beaker';g.vessels.beaker.solid=s.transfer=.005;
  place(g,'beaker',.5);place(g,'cylinder',-.5);place(g,'flask2',1);
  G.receive(g.vessels.flask2,{...G.stockLiquid(B.premix,50000),dissolved:.005});
  supply(s);
  for(const id of ['beaker','cylinder','flask2']){
    const before=G.volume(g.vessels[id]);
    assert.equal(B.dose(s,id,600),0);
    assert.equal(B.add(s,id,600,B.premix),false);
    assert.equal(G.volume(g.vessels[id]),before);
  }
  delete s.reagents;
  assert.ok(B.add(s,'cylinder',600,G.stocks[0]));
  assert.ok(B.add(s,'cylinder',600,B.premix));
  assert.equal(G.volume(g.vessels.cylinder),42000);
  assert.ok(!B.add(s,'cylinder',600));
});

test('a partially dissolved VIS portion survives restore and cannot bypass the required transfer',()=>{
  const s=B.create(),g=s.glass;
  place(g,'beaker',-.3);place(g,'flask2',.5);
  s.beaker='beaker';
  assert.equal(G.tipCurcumin(g,B.powder,'beaker',50),0);
  g.paper='hand';g.solid=.0055;g.offset=.4;
  s.transfer=G.tipPaper(g,'beaker');G.balance(g,'pad');
  assert.ok(B.add(s,'beaker',200,B.premix));
  G.balance(g,'rod');
  assert.ok(G.stir(g,'beaker'));G.balance(g,'rod');
  const run=B.restore(JSON.stringify(s)),h=run.glass,v=h.vessels.beaker;
  assert.ok(v.solid>.003);assert.ok(Math.abs(v.solid+v.solution.dissolved-.0055)<1e-12);
  G.move(h,'beaker','hand');assert.ok(v.solid);
  place(h,'beaker',-.3);
  assert.ok(B.add(run,'beaker',23000/35,B.premix));assert.equal(v.ml,30);
  G.balance(h,'rod');G.stir(h,'beaker');G.balance(h,'rod');
  assert.ok(!v.solid);assert.ok(Math.abs(v.solution.curcumin-.0055)<1e-12);
  G.move(h,'beaker','hand');assert.equal(G.pour(h,'flask2'),30);
});

test('VIS premix reaches any worktop beaker before powder, including after resume',()=>{
  for(const [id,spec] of Object.entries(G.specs)){
    if(spec.shape!=='beaker')continue;
    const initial=B.create();
    assert.ok(G.move(initial.glass,id,'hand'));
    assert.ok(G.place(initial.glass,id,{x:-1.02,y:1.02,z:6.97}));
    const s=B.restore(JSON.stringify(initial)),g=s.glass,v=g.vessels[id];
    assert.ok(B.pourStock(s,id,75,'Unrelated'));
    assert.equal(B.dose(s,id,75,B.premix),2.625);
    assert.ok(B.add(s,id,75,B.premix));
    const duration=id==='dryVial'?400:800;
    assert.ok(B.add(s,id,duration,B.premix));
    assert.equal(v.ml,(2625+duration*35)/1000);
    assert.deepEqual(v.solution.stocks,[0,2625+duration*35]);
    assert.ok(!s.transfer&&!s.beaker);
    g.paper='hand';g.offset=.4;g.solid=.005;
    s.transfer=G.tipPaper(g,id);s.beaker=id;G.balance(g,'pad');
    assert.equal(s.transfer,.005);
    assert.ok(B.add(s,id,20000,B.premix));
    assert.equal(v.ml,spec.capacity);
    assert.match(B.pourStock(s,id,75,B.premix),/full/);
    assert.equal(v.solid,.005);
  }
});

test('carryover biases a fresh sample, real rinses attenuate it without scoring flags',()=>{
  const readings=[0,1,2].map(n=>{
    const s=solution(.005,100);
    assert.ok(!s.meniscus);
    assert.ok(measure(s,405,n).pass);
    return V.recorded(s).c;
  });
  assert.ok(Math.abs(readings[0]-50*800/804)<1e-9);
  assert.ok(readings[0]<readings[1]&&readings[1]<readings[2]&&readings[2]<50);
});
test('early sample and mismatched blank are measurable actions, not false calibration',()=>{
  const s=solution(.005,100),w=F.create(),g=s.glass;
  s.layout={vis:{x:3,z:.7}};
  place(g,'cell',.5);portion(s,'flask2',800);
  assert.equal(B.seat(s),'');assert.equal(B.scan(s),'No blank');
  assert.ok(B.eject(s));drain(s,w);
  place(g,'cell',.5);portion(s,B.premix,800);
  assert.equal(B.seat(s),'');assert.equal(B.scan(s),'');
  assert.ok(Math.abs(s.blankC-50*4/804)<1e-8);
  assert.ok(B.eject(s));drain(s,w);
  place(g,'cell',.5);portion(s,'flask2',800);
  assert.equal(B.seat(s),'');assert.equal(B.scan(s,500),'');assert.equal(B.scan(s),'');
  assert.equal(V.recorded(s),null);assert.equal(V.assess(s).pass,false);
  assert.equal(B.scan(s,500),'');assert.equal(B.scan(s),'');
  assert.ok(V.recorded(s).c<49.6);assert.ok(V.assess(s).pass);
  const {scan}=B.result(s);
  assert.ok(Math.abs(scan.blank.baseline-50*4/804)<1e-8);
  assert.equal(scan.film.ul,4);
  assert.equal(scan.points[432-380][1],V.recorded(s).peak.value);
  assert.ok(B.eject(s));drain(s,w);
  place(g,'cell',.5);assert.ok(B.add(s,'cell',30,'Ethanol'));
  G.move(g,'cell','hand');B.seat(s);assert.equal(B.scan(s),'Solvent mismatch');
  assert.equal(V.recorded(s),null);
});
test('cell film is finite, survives movement and can be removed by a complete wash',()=>{
  const s=B.create(),w=F.create(),g=s.glass,v=g.vessels.cell;
  place(g,'cell',.5);G.receive(v,{...G.stockLiquid(B.premix,800),curcumin:.00008,dissolved:.00008});
  G.move(g,'cell','hand');w.waste=F.capacity.waste-100;
  assert.equal(drain(s,w),.1);assert.equal(G.volume(v),700);assert.ok(!G.rinse(g));
  F.replaceWaste(w);assert.equal(drain(s,w),.696);assert.equal(G.volume(v),4);
  assert.equal(drain(s,w),0);assert.ok(!G.move(g,'cell','cabinet'));
  assert.equal(G.rinse(g),'cell');assert.ok(G.finishRinse(g,'cell'));
  assert.equal(v.ml,0);assert.ok(!v.film&&!v.residue&&!v.solution);
});

test('result survives ejection and cleanup ignores unrelated glass, waste and the original layout',()=>{
  for(const ml of [100,100.3]){
    const s=solution(.005,ml),g=s.glass,waste=F.create();
    place(g,'beaker',1);G.receive(g.vessels.beaker,G.stockLiquid('Ethanol',1200));
    const record=JSON.stringify(g.vessels.beaker);
    B.begin(s);s.transfer=.005;
    const assessment=measure(s,500,1);
    s.result=B.result(s);
    assert.equal(s.result.pass,assessment.pass);
    assert.equal(s.result.pass,ml===100);
    assert.ok(B.observe(s).includes('Microcuvette'));
    s.scanning=1;assert.equal(B.eject(s),false);delete s.scanning;
    assert.ok(B.eject(s));
    assert.equal(drain(s,waste),.8);
    assert.ok(B.observe(s).length);
    assert.ok(G.rinse(g));G.finishRinse(g,'cell');
    assert.ok(B.observe(s).length);
    G.move(g,'cell','hand');G.move(g,'cell','cabinet');
    G.move(g,'flask2','hand');G.pour(g,'waste',(...a)=>F.addLiquid(waste,...a));
    G.rinse(g);G.finishRinse(g,'flask2');
    assert.deepEqual(B.observe(s,B.premix),['Reagents']);
    assert.deepEqual(B.observe(s),[]);
    assert.equal(JSON.stringify(g.vessels.beaker),record);
    assert.equal(B.restore(JSON.stringify(s)).result.pass,ml===100);
  }
});

test('original Free Lab tools preserve curcumin identity through weighing, mixing and the two scans',()=>{
  const s=solution(.005,100,'beaker2',0,true,false,true);
  assert.equal(s.glass.micro,false);
  assert.equal(s.glass.vessels.flask2.solution.curcumin,.005);
  assert.equal(measure(s,405,1).pass,true);
  assert.equal(s.meniscus,undefined);
  assert.ok(B.eject(s));
  assert.equal(G.volume(s.glass.vessels.cell),804);
});

test('a legacy in-flight practical gets complete stations without losing its sample or blank',()=>{
  const s=solution(.005,100);
  delete s.glass.burette;delete s.glass.magnet;s.blank=true;
  const restored=B.restore(JSON.stringify(s));
  assert.equal(restored.glass.burette.open,false);
  assert.equal(restored.glass.magnet.on,false);
  assert.equal(restored.blankVolume,800);
  assert.equal(restored.glass.vessels.flask2.ml,100);
  assert.equal(restored.glass.vessels.flask2.solution.curcumin,.005);
});

test('scanning a cell already seated at the start adds only that cell to cleanup',()=>{
  const s=B.create();
  s.layout={vis:{x:1,z:1}};
  G.move(s.glass,'cell','hand');
  G.receive(s.glass.vessels.cell,G.stockLiquid(B.premix,800));
  assert.equal(B.seat(s),'');
  B.begin(s);
  assert.deepEqual(B.observe(s),[]);
  assert.equal(B.scan(s),'');
  assert.deepEqual(B.observe(s),['Microcuvette']);
});

const C=require('../dist/vis-comparison.js');
test('VIS comparison freezes the original scan, transfer, flask, blank and film through filing',()=>{
  for(const [n,grams,ml] of [[0,.005,100],[1,.004,99.9],[2,.006,100.2]]){
    const s=solution(grams,ml,'beaker2',0,true,false,true);
    measure(s,405,n);
    const file=B.result(s),snapshot=file.scan;
    assert.equal(snapshot.points.length,321);
    assert.deepEqual(snapshot.points,V.recorded(s).points.map(p=>[p.nm,p.value]));
    assert.equal(snapshot.grams,grams);
    assert.equal(snapshot.ml,ml);
    assert.deepEqual(snapshot.blank,{ul:800,baseline:0});
    assert.equal(snapshot.film.ul,4);
    assert.equal(snapshot.rinses,n);
    assert.equal(snapshot.film.grams>0,!!n);
    const {maximum}=C.compare(snapshot.points);
    assert.equal(maximum.nm,432);
    assert.ok(Math.abs(maximum.delta-Math.abs(file.absorbance-.82))<1e-12);
    assert.doesNotMatch(C.page(file),/<circle/);
    const before=JSON.stringify(file);
    s.result=file;
    assert.ok(B.eject(s));drain(s,F.create());
    assert.ok(G.rinse(s.glass));G.finishRinse(s.glass,'cell');
    s.blankC=5;s.blankSample.ul=200;s.transfer=.012;
    s.glass.vessels.flask2.solution.preparation.ml=42;
    assert.equal(JSON.stringify(s.result),before);
    assert.deepEqual(B.restore(JSON.stringify(s)).result,JSON.parse(before));
    assert.equal(C.page(file),C.page(JSON.parse(before)));
  }
});
const circled=file=>Array.from(C.page(file).matchAll(/class="vis-deviation"><dt>([^<]+)<\/dt>/g),m=>m[1]);
test('a spectrum difference alone does not implicate an operation, even with missing data',()=>{
  const points=[[381,.9],[382,1],[383,.7],[582,.001],[600,.21],[701,2],[420,null]];
  const a=C.compare(points);
  assert.equal(a.data.length,5);
  assert.equal(a.maximum.nm,382);
  assert.equal(C.compare([[701,1],['432',1],null]).maximum,null);
  const scan={points,grams:.005,ml:100,rinses:1,film:{ul:4,grams:1e-7},blank:{ul:800,baseline:0}};
  for(const record of [scan,{points},{points,rinses:0},{points,film:{ul:4}},{points,rinses:0,film:{ul:0}}]){
    const file={scan:record,pass:false};
    assert.deepEqual(circled(file),[]);
    assert.match(C.page(file),/Max .* at 382 nm/);
    assert.doesNotMatch(C.page(file),/<circle|regional maxima|○/);
  }
  assert.deepEqual(circled({absorbance:.3,pass:false}),[]);
});
test('weighing and volumetric flags use exactly the graded edges for either LED',()=>{
  for(const [grams,ml,expected] of [[.0045,100.2,[]],[.0055,99.8,[]],[.0044,100,['Weighing']],
    [.0056,100,['Weighing']],[.005,99.799,['Final volume']],[.005,100.201,['Final volume']]]){
    const s=solution(grams,ml);
    const grade=measure(s,grams>.005?405:500);
    const file=B.result(s);
    assert.equal(grade.pass,!expected.length);
    assert.deepEqual(circled(file),expected);
    assert.equal(C.page(file).includes('Target 5.0 ± 0.5 mg'),!grade.mass);
    assert.equal(C.page(file).includes('Target 100.00 ± 0.20 mL'),!grade.volume);
    assert.doesNotMatch(C.page(file),/<circle/);
  }
});
test('a recorded blank discrepancy and an unrinsed wet cell are independent observations',()=>{
  const s=solution(.005,100);
  assert.ok(measure(s,405,0).pass);
  const file=B.result(s);
  assert.deepEqual(circled(file),['Sample rinses']);
  assert.match(C.page(file),/4 µL of film carried over/);
  file.scan.rinses=2;
  assert.deepEqual(circled(file),[]);
  file.scan.blank.ul=700;
  assert.deepEqual(circled(file),['Blank']);
  assert.match(C.page(file),/Target 800 µL/);
  file.scan.blank={ul:800,baseline:.22};
  assert.deepEqual(circled(file),['Blank']);
  assert.match(C.page(file),/Curcumin present in blank/);
  assert.equal(file.pass,true);
});
test('older VIS grades show stored values without inventing wavelengths or rinse evidence',()=>{
  const old={absorbance:.67,grams:.004,ml:100,pass:false};
  const page=C.page(old);
  assert.match(page,/Simulated reference/);assert.match(page,/Scan trace not recorded/);
  assert.match(page,/0.670 AU/);assert.match(page,/4.0 mg/);
  assert.match(page,/Blank<\/dt><dd>Not recorded/);
  assert.doesNotMatch(page,/<circle|Max .* at|undefined|NaN/);
  const s=solution(.005,100);measure(s,500,1);
  const record=B.result(s);
  B.eject(s);assert.equal(B.seat(s),'');assert.equal(s.absorptionScan,undefined);
  assert.equal(B.result(s),null);assert.ok(record.scan.points.length);
});

test('a partial drain and discarding a scanned cell do not create extra sample rinses',()=>{
  const s=solution(.005,100),w=F.create(),g=s.glass,cell=g.vessels.cell;
  measure(s,405,2);
  const recorded=B.result(s);
  assert.equal(recorded.scan.rinses,2);
  B.eject(s);drain(s,w);
  assert.equal(cell.conditioning.count,0);
  place(g,'cell',.5);portion(s,'flask2',200);
  w.waste=F.capacity.waste-50;assert.equal(drain(s,w),.05);
  assert.equal(cell.conditioning.count,0);
  F.replaceWaste(w);assert.equal(drain(s,w),.15);
  assert.equal(cell.conditioning.count,1);
  assert.equal(drain(s,w),0);
  assert.equal(cell.conditioning.count,1);
  G.rinse(g);G.finishRinse(g,'cell');
  assert.equal(cell.conditioning.count,0);
  assert.equal(recorded.scan.rinses,2);
});

test('cleanup accounts for both parked tips across saves and preserves pre-existing aliquots',()=>{
  const w=B.create(),t=w.tool;
  w.shared=true;w.sandbox=F.create();
  F.initPipettes(t);
  F.liftPipette(t,0);t.volume=188;F.stock(w.sandbox,t,'A');F.parkPipette(t);
  B.begin(w);
  assert.deepEqual(B.observe(w),[]);
  F.liftPipette(t,1);
  w.reagents={table:[{name:B.premix}]};
  assert.equal(B.pipette(w,B.premix),'');
  w.reagents.table=[];
  const held=B.restore(JSON.stringify(w));
  assert.equal(held.tool.slot,1);assert.equal(held.tool.docks[1],null);
  assert.ok(F.parkPipette(held.tool));
  const parked=B.restore(JSON.stringify(held));
  assert.deepEqual(B.observe(parked),['Pipette']);
  F.liftPipette(parked.tool,1);
  assert.deepEqual(parked.tool.load.stocks,[0,250]);
  F.discard(parked.sandbox,parked.tool);
  F.parkPipette(parked.tool);
  assert.equal(parked.tool.docks[0].load.reagent,'A');
  assert.deepEqual(B.observe(parked),[]);
});
