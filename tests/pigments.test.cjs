const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../dist/glassware.js'),Ch=G.Ch,V=require('../dist/vis-bench.js'),I=require('../dist/iron-lab.js');
function setup(){
  const w=V.create(),g=w.glass,v=g.vessels;
  w.shared=true;g.micro=false;w.layout={vis:{x:.7,z:.6}};
  V.begin(w);w.chlRun=Ch.start();g.chlStock=10000;
  w.reagents={table:[Ch.standard,'n-Heptane','Water','Tartrazine','Erioglaucine'].map(name=>({name}))};
  const place=id=>{v[id].slot='table';v[id].point={x:.1,y:1.059,z:.3};};
  const stock=(name,id,n)=>{for(let i=0;i<n;i++)assert.equal(G.stockPour(g,name,id,0),1);};
  const job=(id,op)=>assert.ok(Ch.operate(w,id,op,G),op);
  const pour=(a,b,n)=>{assert.ok(G.move(g,a,'hand'));assert.equal(G.pour(g,b),n);place(a);};
  const pip=(from,to,ul)=>{
    Object.assign(w.tool,{held:true,volume:ul});
    assert.equal(V.pipette(w,from),'',from);
    assert.equal(V.pipette(w,to),'',to);w.tool.held=false;
  };
  const time=dt=>I.elapse(g,I.benchClock(w),dt);
  const waste=id=>{
    if(v[id].ml){assert.ok(G.move(g,id,'hand'));G.pour(g,'waste',(_,ul)=>ul);place(id);}
  };
  const scan=(from,emission=false)=>{
    place('cell');
    for(let i=0;i<2;i++){pip(from,'cell',100);waste('cell');}
    pip(from,'cell',800);
    assert.ok(G.move(g,'cell','hand'));assert.equal(V.seat(w),'');
    if(emission)assert.equal(V.scan(w,405),'');
    assert.equal(V.scan(w),'');assert.ok(V.eject(w));place('cell');waste('cell');
  };
  return {w,g,v,place,stock,pour,pip,job,time,waste,scan};
}
test('chlorophyll | one continuous bench from DI blank through five actual serial standards, two-phase isolation, TLC, diluted unknown and cleanup',()=>{
  const {w,g,v,place,stock,pour,pip,job,time,waste,scan}=setup(),r=w.chlRun;
  scan('Water');scan('Erioglaucine');scan('Tartrazine');
  place('beaker');stock('Erioglaucine','beaker',1);stock('Tartrazine','beaker',1);scan('beaker');
  scan('n-Heptane');scan(Ch.standard);scan(Ch.standard,true);
  let last=Ch.standard;
  for(let n=1;n<=4;n++){
    const id=n%2?'cylinder7':'cylinder8';place(id);waste(id);
    for(const q of [800,800,400])pip(last,id,q);
    for(const q of [800,800,400])pip('n-Heptane',id,q);
    assert.equal(v[id].ml,4);scan(id,true);
    assert.equal(r.spectra.at(-1).level,n);
    assert.ok(Math.abs(r.spectra.at(-1).ppm-Ch.levels[n])<.001);
    last=id;
  }
  assert.equal(g.chlStock,6000);
  assert.ok(Ch.progress(r).Standards);
  assert.equal(Ch.result(r),null);
  for(const [id] of Ch.pieces)place(id);
  assert.ok(G.balance(g,'pad'));assert.ok(G.balance(g,'pan'));G.tare(g);
  for(let i=0;i<6;i++)assert.equal(Ch.fromBag(g,'Spinach','pan'),.5);
  assert.equal(G.reading(g),3);
  assert.ok(G.balance(g,'pan'));assert.equal(G.tipPaper(g,'mortar'),3);
  assert.ok(G.balance(g,'pad'));
  stock('Acetone','mortar',3);job('mortar','grind');time(120);
  stock('Water','mortar',10);pour('mortar','extractor',13);
  stock('n-Heptane','mortar',10);stock('Acetone','mortar',2);pour('mortar','extractor',12);
  job('extractor','swirl');time(60);pour('extractor','filter',25);
  job('filter','vacuum');assert.equal(v.filter.cake,3);
  pour('filter','separator',25);
  for(let i=0;i<6;i++)job('separator','shake');
  time(120);place('beaker2');pour('separator','beaker2',15);
  assert.equal(v.beaker2.solution.pigment,undefined);
  pour('separator','organic1',10);
  assert.ok(Math.abs(v.organic1.solution.pigment-420)<1e-7);
  G.tipIron(g,'Anhydrous magnesium sulfate','organic1',1400);
  g.rod='hand';assert.ok(G.stir(g,'organic1'));g.rod='rest';
  pour('organic1','organic2',10);assert.ok(v.organic1.solid);
  stock('TLC eluent','tlc',5);job('tlc','line');
  for(let i=0;i<3;i++)pip('organic2','tlc',10);
  assert.equal(v.organic2.ml,9.97);
  time(60);job('tlc','develop');time(250);job('tlc','lift');job('tlc','mark');job('tlc','circle');
  assert.equal(r.plates[0].bands.length,5);assert.equal(r.plates[0].mark,5.5);
  assert.deepEqual(V.restore(JSON.stringify(w)).glass.vessels.tlc.plate,v.tlc.plate);
  scan('n-Heptane');scan('organic2');scan('organic2',true);
  assert.equal(Ch.curve(r),null);assert.equal(Ch.result(r).pass,false);
  place('beaker3');pip('organic2','beaker3',800);stock('n-Heptane','beaker3',9);
  scan('beaker3');scan('beaker3',true);
  assert.equal(Ch.result(r).pass,true,JSON.stringify(Ch.comparison(r)));
  assert.ok(Ch.curve(r)>3&&Ch.curve(r)<4);
  const before=structuredClone(r);
  r.spectra.at(-1).led=500;assert.equal(Ch.curve(r),null);r.spectra.at(-1).led=405;
  assert.ok(V.observe(w).length);
  job('tlc','replace');
  for(const [id,x] of Object.entries(v)){
    if(x.slot==='cabinet')continue;
    waste(id);assert.ok(G.move(g,id,'hand'));
    if(x.solid||x.cake)assert.ok(G.discardSolid(g));
    assert.equal(G.rinse(g),id,id);assert.ok(G.finishRinse(g,id));assert.ok(G.move(g,id,'hand'));assert.ok(G.move(g,id,'cabinet'));
  }
  w.reagents.table=[];
  assert.deepEqual(V.observe(w),[]);assert.deepEqual(r,before);
});
test('chlorophyll | sample delivery by method, no phantom unknown, finite supply',()=>{
  const {catalog,inventory}=require('../dist/stock-catalog.js'),c=catalog(),s={},store=inventory(c,()=>s);
  const [iron,chl]=c.samples;
  assert.equal(chl.name,Ch.standard);assert.equal(c.find('chlorophyll').length,0);
  assert.equal(store.take(chl),false);s.chlRun=Ch.start();assert.equal(store.take(iron),false);
  assert.ok(store.take(chl));assert.ok(store.putBack(chl));
  const {g,place}=setup();place('cylinder7');
  assert.equal(G.stockPour(g,Ch.standard,'cylinder7',2000),10);
  assert.equal(G.charge(g,Ch.standard,500),0);
});
test('chlorophyll | spectra follow excitation, mixed blank, dilution and TLC front loss',()=>{
  const {w,v,place,stock,job,time,scan}=setup();
  scan('Water');scan(Ch.standard,true);assert.equal(w.chlRun.spectra[0].matched,false);
  const l=G.stockLiquid(Ch.standard,800);
  assert.equal(Ch.spectrum(l,0).nm,430);
  assert.ok(Ch.signal(l,405,676)>Ch.signal(l,500,676));
  place('tlc');job('tlc','line');stock('TLC eluent','tlc',5);job('tlc','develop');time(600);
  job('tlc','lift');assert.equal(Ch.operate(w,'tlc','mark',G),false);assert.equal(v.tlc.plate.mark,undefined);
});

test('A single bag supplies weighed portions, survives reload, and never refills on paper return or disposal',()=>{
  const {w,g,v,place}=setup();
  Ch.issue(g);
  const leaf=()=>Ch.fromBag(g,'Spinach','pan');
  assert.equal(leaf(),0);assert.equal(Ch.fromBag(g,'Spinach','mortar'),0);
  assert.ok(G.balance(g,'pad')&&G.balance(g,'pan'));
  assert.equal(Ch.fromBag(g,'Water','pan'),0);
  assert.equal(leaf(),.5);assert.equal(G.reading(g),.9);
  G.tare(g);assert.equal(leaf(),.5);assert.equal(G.reading(g),.5);
  assert.ok(V.observe(w).includes('Spinach'));
  const saved=V.restore(JSON.stringify(w)).glass;
  assert.equal(saved.spinachLeft,5);assert.equal(saved.paperLeaves,1);assert.equal(G.reading(saved),.5);
  assert.ok(G.balance(g,'pan'));place('beaker');
  assert.equal(G.tipPaper(g,'beaker'),0);assert.equal(G.tipPaper(g,'mortar'),0);
  place('mortar');
  assert.equal(G.tipPaper(g,'mortar'),1);assert.equal(G.tipPaper(g,'mortar'),0);
  assert.equal(v.mortar.leaves,1);assert.ok(G.balance(g,'pan'));
  for(let i=0;i<10;i++)assert.equal(leaf(),.5);
  assert.equal(leaf(),0);assert.equal(g.spinachLeft,0);
  assert.ok(G.balance(g,'pan'));assert.equal(G.discardSolid(g),5);
  assert.equal(G.discardSolid(g),0);assert.ok(G.balance(g,'pad'));
  assert.equal(Ch.fromBag(g,'Spinach','mortar'),0);
});

test('Existing spinach, dry bruising and additional leaves preserve available pigment and do not require a target mass',()=>{
  const {g,v,place,time,job,stock}=setup();
  place('mortar');v.mortar.leaves=1;
  const add=()=>Ch.fromBag(g,'Spinach','mortar');
  assert.equal(add(),.5);assert.equal(g.spinachLeft,4.5);
  job('mortar','grind');time(30);
  assert.equal(v.mortar.crushed,30);assert.ok(!v.mortar.solution);
  job('mortar','grind');stock('Acetone','mortar',3);
  job('mortar','grind');time(60);assert.equal(add(),.5);time(120);
  assert.ok(Math.abs(v.mortar.solution.pigment-280)<1e-8);
  assert.equal(v.mortar.crushed,120);assert.equal(v.mortar.ground,120);
});

test('Visual transfer keeps every leaf either waiting, in flight or landed, including at both endpoints',()=>{
  const {leafFlight}=require('../dist/spinach.js');
  for(let leaves=1;leaves<=12;leaves++){
    let landed=0;
    for(let i=0;i<=100;i++){
      const phase=leafFlight({amount:leaves/2},i/100);
      const airborne=Array.from({length:leaves},(_,j)=>phase.phase(j)).filter(t=>t>0&&t<1);
      assert.equal(phase.waiting+phase.landed+airborne.length,leaves);
      if(!i)assert.equal(phase.waiting,leaves);
      assert.ok(phase.landed>=landed);
      landed=phase.landed;
    }
    assert.equal(landed,leaves);
  }
});

test('Leaf corrections debit only unprocessed paper and restore the same packet, regardless of tare',()=>{
  const {w,g,place,v}=setup();Ch.issue(g);
  const add=()=>Ch.fromBag(g,'Spinach','pan'),undo=()=>Ch.toBag(g,'Spinach');
  G.balance(g,'pad');G.balance(g,'pan');assert.equal(undo(),0);
  assert.equal(add(),.5);assert.equal(G.reading(g),.9);
  assert.equal(undo(),.5);assert.equal(G.reading(g),.4);
  assert.ok(!V.observe(w).includes('Spinach'));
  G.tare(g);
  for(let i=0;i<7;i++)assert.equal(add(),.5);
  assert.equal(G.reading(g),3.5);assert.equal(g.spinachLeft,2.5);
  assert.equal(Ch.toBag(g,'Water'),0);
  assert.equal(undo(),.5);assert.equal(G.reading(g),3);
  assert.equal(g.spinachLeft,3);assert.equal(g.offset,.4);
  const saved=V.restore(JSON.stringify(w)).glass;
  assert.equal(Ch.toBag(saved,'Spinach'),.5);
  assert.equal(saved.spinachLeft,3.5);assert.equal(G.reading(saved),2.5);
  G.balance(g,'pan');assert.equal(undo(),0);
  place('mortar');assert.equal(G.tipPaper(g,'mortar'),3);
  G.balance(g,'pan');assert.equal(undo(),0);
  assert.equal(v.mortar.leaves,3);assert.equal(g.spinachLeft,3);
  add();G.tare(g);assert.equal(undo(),.5);assert.equal(G.reading(g),-.5);
  assert.equal(undo(),0);assert.equal(g.spinachLeft,3);
  assert.equal(Ch.toBag({...g,solid:.01,paperLeaves:.5},'Spinach'),0);
  assert.equal(Ch.toBag({...g,spinachLeft:6,paperLeaves:.5},'Spinach'),0);
});

test('Lab | hose follows its filter, pipetted supernatant retains pigment lineage, no drying bed moves',()=>{
  const {w,g,v,place,job,pip}=setup(),{hoseReach,hoodBench}=require('../dist/hood-vacuum.js');
  for(const id of ['filter','organic1','organic2'])place(id);
  const f=v.filter,a=v.organic1,b=v.organic2;
  assert.ok(G.slide(g,'filter',hoodBench));assert.ok(hoseReach(f));
  f.hose=true;G.receive(f,{...G.stockLiquid('n-Heptane',10000),pigment:420,pulp:3,organic:10000});
  job('filter','vacuum');assert.equal(f.cake,3);
  const restored=V.restore(JSON.stringify(w));
  assert.ok(restored.glass.vessels.filter.hose);
  assert.ok(G.move(g,'filter','hand'));assert.ok(!f.hose);
  assert.equal(G.pour(g,'organic1'),10);assert.equal(f.cake,3);
  assert.ok(G.discardSolid(g));assert.equal(G.rinse(g),'filter');assert.ok(G.finishRinse(g,'filter'));
  assert.ok(G.move(g,'filter','hand'));assert.ok(G.move(g,'filter','cabinet'));
  const salt=G.tipIron(g,'Anhydrous magnesium sulfate','organic1',1500);
  g.rod='hand';assert.ok(G.stir(g,'organic1'));g.rod='rest';
  pip('organic1','organic2',800);
  assert.equal(a.ml,9.2);assert.equal(b.ml,.8);
  assert.equal(a.solid,salt);assert.equal(a.drySaltSolid,salt);assert.ok(!b.solution.drySalt);
  const clone=V.restore(JSON.stringify(w));
  assert.equal(clone.glass.vessels.organic1.drySaltSolid,salt);
  for(let n=0;n<11;n++)pip('organic1','organic2',800);
  pip('organic1','organic2',400);
  assert.equal(a.ml,0);assert.equal(a.drySaltSolid,salt);
  assert.equal(b.ml,10);assert.ok(!b.solution.drySalt&&!b.solid);
  assert.ok(Math.abs(b.solution.pigment-420)<1e-8&&Math.abs(b.solution.driedChl-420)<1e-8);
  assert.equal(b.solution.filtered,true);
});

test('Disposable bulb | arbitrary extract amounts, no salt, no overfill or transfer from storage',()=>{
  const {w,g,v,place}=setup(),a=v.organic1,b=v.organic2;
  place('organic1');
  G.receive(a,{...G.stockLiquid('n-Heptane',4057),pigment:41,driedChl:41});
  a.drySaltSolid=a.solid=.285;
  assert.equal(G.bulbTransfer(g,'organic1'),undefined);
  place('organic2');
  b.point={...b.point,x:1.8};
  assert.equal(G.bulbTransfer(g,'organic1'),undefined);
  b.point.x=.37;
  assert.equal(G.bulbTransfer(g,'organic1').ul,3000);
  const restored=V.restore(JSON.stringify(w)).glass;
  assert.equal(G.bulbTransfer(restored,'organic1').ul,1057);
  assert.equal(restored.vessels.organic1.solid,.285);
  assert.ok(Math.abs(restored.vessels.organic2.solution.pigment-41)<1e-9);
  assert.equal(G.bulbDraw(restored,'organic1'),undefined);
  assert.ok(!restored.vessels.organic2.solid);
  G.receive(b,G.stockLiquid('n-Heptane',16991));
  assert.equal(G.bulbTransfer(g,'organic1').ul,9);
  assert.equal(b.ml,20);
  assert.equal(G.bulbTransfer(g,'organic1'),undefined);
  assert.equal(a.ml,1.048);
  assert.equal(a.drySaltSolid,.285);
});
