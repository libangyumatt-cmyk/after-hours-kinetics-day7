const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
test('one hand, exclusive slots and empty cabinet returns',()=>{
  const s=G.create(),move=(id,slot)=>G.move(s,id,slot);
  assert.equal(G.move(s,'beaker','hand',true),false);
  assert.ok(move('beaker','hand'));
  assert.equal(move('cylinder','hand'),false);
  assert.ok(move('beaker','sink'));
  assert.ok(move('cylinder','hand'));
  assert.equal(move('cylinder','sink'),false);
  assert.ok(move('cylinder','cabinet'));
});
test('flow, retention, pan contact and tare across a water transfer',()=>{
  const s=G.create(),v=s.vessels.cylinder,move=slot=>assert.ok(G.move(s,'cylinder',slot));
  move('hand');move('pan');assert.equal(G.reading(s),38);
  G.tare(s);assert.equal(G.reading(s),0);
  move('hand');assert.equal(G.reading(s),-38);move('sink');
  G.advance(s,2);assert.equal(v.ml,0);
  s.running=true;G.advance(s,1);assert.equal(v.ml,18);
  s.running=false;G.advance(s,2);assert.equal(v.ml,18);
  s.running=true;move('hand');G.advance(s,3);assert.equal(v.ml,18);
  assert.equal(G.move(s,'cylinder','cabinet'),false);
  move('pan');assert.equal(G.reading(s),18);
  move('hand');move('sink');G.advance(s,30);assert.equal(v.ml,50);
  s.running=false;G.empty(s);move('hand');move('cabinet');assert.equal(v.ml,0);
});

const F=require('../dist/free-bench.js');
test('all cabinet vessels except the optical cell have individual homes and can pour into each other',()=>{
  const ids=Object.keys(G.specs).filter(id=>id!=='cell');
  assert.equal(ids.length,32);
  assert.equal(new Set(ids.map(id=>G.specs[id].name)).size,ids.length);
  for(const id of ids){
    const s=G.create(),v=s.vessels[id];
    assert.ok(G.move(s,id,'hand'));
    v.ml=10;
    for(const other of ids){
      const before=v.ml;
      assert.equal(G.pour(s,other),id===other?0:before);
      if(id===other)continue;
      assert.equal(v.ml,0);
      assert.ok(G.move(s,id,'cabinet'));
      assert.ok(G.move(s,other,'hand'));
      assert.equal(G.pour(s,id),before);
      assert.ok(G.move(s,other,'cabinet'));
      assert.ok(G.move(s,id,'hand'));
    }
    assert.equal(G.pour(s,'drain'),10);
    assert.equal(v.ml,0);
    assert.ok(G.move(s,id,'cabinet'));
  }
});
test('limited headroom, full targets and direct basin disposal conserve the remainder',()=>{
  const s=G.create();
  G.move(s,'cylinder','hand');G.move(s,'cylinder','pan');
  G.tare(s);
  G.move(s,'flask','hand');
  s.vessels.flask.ml=100.125;
  assert.equal(G.pour(s,'cylinder'),50);
  assert.equal(G.reading(s),50);
  assert.equal(G.pour(s,'cylinder'),0);
  assert.equal(G.pour(s,'drain'),50.125);
  assert.equal(G.reading(s),50);
  assert.equal(G.held(s),'flask');
});
test('water into tubes, vials and waste uses μL, honoring solute amounts and quench state',()=>{
  const s=G.create(),bench=F.create(),tool={held:true,volume:400};
  const pour=id=>G.pour(s,id,(dest,ul)=>F.addWater(bench,dest,ul));
  G.move(s,'beaker','hand');
  const v=s.vessels.beaker;
  v.ml=2;
  F.stock(bench,tool,'A');F.add(bench,tool,'tube','control');F.mix(bench,'control');
  assert.equal(pour('stock:A'),0);
  assert.equal(pour('rack:control'),1);
  assert.equal(bench.tube.control.live,true);
  assert.equal(F.amount(bench.tube.control,0),800/1400);
  assert.equal(pour('rack:control'),0);
  F.stock(bench,tool,'B');F.add(bench,tool,'vial','spike');F.quench(bench,'spike');
  assert.equal(pour('vials:spike'),.1);
  assert.equal(bench.vial.spike.quenched,true);
  assert.equal(bench.vial.spike.volume,500);
  assert.deepEqual(bench.vial.spike.amounts,[0,800,0]);
  assert.equal(pour('waste'),.9);
  assert.equal(bench.waste,900);
  assert.equal(v.ml,0);
  v.ml=.0004;
  assert.equal(pour('rack:spike'),0);
  assert.equal(G.pour(s,'drain'),.0004);
});
test('paper, scoop and glass compete for the same hand and pan, only deposited salt weighs',()=>{
  const s=G.create(),use=key=>G.balance(s,key);
  assert.equal(G.balance(s,'pad',true),false);
  assert.ok(use('pad'));assert.equal(use('stand'),false);
  assert.equal(G.move(s,'flask','hand'),false);
  assert.ok(use('pan'));assert.equal(G.reading(s),.4);
  G.tare(s);
  G.move(s,'beaker','hand');
  assert.equal(G.move(s,'beaker','pan'),false);
  G.move(s,'beaker','cabinet');
  assert.ok(use('stand'));assert.ok(use('salt'));assert.equal(use('salt'),false);
  assert.equal(G.reading(s),0);
  assert.ok(use('pan'));assert.equal(use('pan'),false);
  assert.equal(G.reading(s),.001);
  assert.ok(use('salt'));assert.ok(use('pan'));
  assert.equal(G.reading(s),.002);
  assert.ok(use('stand'));assert.ok(use('pan'));
  assert.equal(G.reading(s),-.4);
  assert.ok(use('pad'));assert.equal(s.solid,.002);
});
test('solid waste accepts only carried loaded paper and preserves the tared pan',()=>{
  const s=G.create(),use=key=>assert.ok(G.balance(s,key));
  s.vessels.flask.ml=11.25;
  use('pad');use('pan');G.tare(s);
  for(let round=0;round<2;round++){
    use('stand');use('salt');use('pan');use('stand');
    assert.equal(G.reading(s),.001);
    assert.equal(G.discardSolid(s),0);
    use('pan');use('pad');
    assert.equal(G.discardSolid(s),0);
    assert.equal(s.solid,.001);
    use('pad');
    assert.equal(G.discardSolid(s),.001);
    assert.equal(G.discardSolid(s),0);
    assert.equal(G.held(s),'paper');
    assert.equal(G.reading(s),-.4);
    use('pan');
    assert.equal(G.reading(s),0);
    assert.equal(s.vessels.flask.ml,11.25);
  }
});

test('fractional frame times leave no unpourable residue after tube, vial and waste transfers',()=>{
  const s=G.create(),bench=F.create(),v=s.vessels.beaker;
  G.move(s,'beaker','hand');G.move(s,'beaker','sink');s.running=true;
  for(let i=0;i<111;i++)G.advance(s,1/73);
  const ul=Math.floor(111/73*18000);
  assert.equal(v.ml,ul/1000);
  G.move(s,'beaker','hand');
  const pour=id=>G.pour(s,id,(dest,available)=>F.addWater(bench,dest,available));
  assert.equal(pour('rack:control'),1.4);
  assert.equal(pour('vials:control'),.5);
  F.addWater(bench,'waste',999900);
  assert.equal(pour('waste'),.1);
  assert.equal(pour('waste'),0);
  assert.ok(Math.abs(v.ml-(ul-2000)/1000)<1e-10);
  assert.equal(bench.waste,1000000);
  F.replaceWaste(bench);
  assert.equal(pour('waste'),(ul-2000)/1000);
  assert.equal(bench.waste,ul-2000);
  assert.equal(v.ml,0);
  assert.ok(G.move(s,'beaker','cabinet'));
});

test('depth doses sum in spoon increments, keep tare and transfer once to moved glass',()=>{
  const g=G.create(),use=(key,q)=>G.balance(g,key,false,q);
  const id='beaker3',v=g.vessels[id],point={x:1.189,y:1.059,z:.955};
  G.move(g,id,'hand');G.place(g,id,{...point,x:-2.3});G.slide(g,id,point);
  use('pad');use('pan');G.tare(g);use('stand');
  for(const q of [0,-.1,.00001,NaN,Infinity,2.1,'1.2',null])assert.equal(use('salt',q),false);
  assert.equal(g.dose,0);
  for(const [q,before,after] of [[.0002,0,.0002],[.0003,.0002,.0005],[.015,.0005,.0155]]){
    assert.ok(use('salt',q));assert.equal(use('salt',1),false);
    assert.equal(g.dose,q);assert.equal(G.reading(g),before);
    assert.ok(use('pan'));assert.equal(G.reading(g),after);
    assert.equal(g.dose,0);assert.equal(G.tipPaper(g,id),0);
  }
  use('stand');use('pan');
  assert.equal(G.reading(g),-.4);
  for(const invalid of ['beaker','stand','vials:control','solidWaste','unknown'])assert.equal(G.tipPaper(g,invalid),0);
  v.ml=50;assert.equal(G.tipPaper(g,id),0);v.ml=0;
  assert.equal(g.solid,.0155);assert.equal(G.tipPaper(g,id),.0155);
  assert.equal(G.tipPaper(g,id),0);assert.equal(g.solid,0);
  assert.equal(v.solid,.0155);assert.equal(v.ml,0);assert.deepEqual(v.point,point);
  use('pan');assert.equal(G.reading(g),0);use('pan');use('pad');
  G.move(g,id,'hand');assert.equal(G.move(g,id,'cabinet'),false);
  G.move(g,id,'pan');assert.equal(G.reading(g),33.6155);
  G.tare(g);use('pad');assert.equal(G.tipPaper(g,id),0);
  g.solid=.4;assert.equal(G.tipPaper(g,id),.4);assert.equal(G.reading(g),.4);
  assert.equal(v.solid,.4155);
});

test('liquid-only transfers, refill and drain leave grains for explicit dry discard',()=>{
  const s=F.create(),g=G.create(),tool={held:true,volume:200,load:null};
  for(const id of Object.keys(G.specs)){
    if(id==='cell')continue; // The optical cell accepts liquid samples only.
    const v=g.vessels[id];
    G.move(g,id,'hand');G.place(g,id,{x:1.16,y:1.059,z:.91});
    F.stock(s,tool,'A');F.pipetteGlass(s,tool,g,id);
    const solution=structuredClone(v.solution);
    tool.held=false;G.balance(g,'pad');g.solid=.9;
    assert.equal(G.tipPaper(g,id),.9);G.balance(g,'pad');
    assert.deepEqual(v.solution,solution);
    tool.held=true;tool.volume=100;
    assert.ok(F.pipetteGlass(s,tool,g,id).draw);
    assert.equal(tool.load.reagent,'A');assert.equal(F.amount(tool.load,0),2);
    assert.equal(v.solid,.9);assert.equal(v.ml,.1);
    assert.ok(!F.pipetteGlass(s,tool,g,id).draw);tool.held=false;tool.volume=200;
    G.move(g,id,'hand');G.move(g,id,'pan');assert.equal(G.reading(g),G.specs[id].mass+1.1);
    G.move(g,id,'hand');assert.equal(G.discardSolid(g),0);
    const dest=id==='beaker'?'flask':'beaker';
    assert.equal(G.pour(g,dest),.2);assert.equal(g.vessels[dest].solid,undefined);
    assert.equal(v.ml,0);assert.equal(v.solid,.9);
    G.move(g,id,'sink');g.running=true;G.advance(g,1);g.running=false;
    assert.equal(v.ml,Math.min(18,G.specs[id].capacity));G.empty(g);assert.equal(v.solid,.9);
    G.move(g,id,'hand');assert.equal(G.discardSolid(g),.9);assert.equal(G.discardSolid(g),0);
    assert.ok(G.move(g,id,'cabinet'));
    G.move(g,dest,'hand');G.pour(g,'drain');G.move(g,dest,'cabinet');
    tool.held=true;
  }
});

test('only a loaded, held spoon returns tenths of a milligram, conserving the dose before and after weighing',()=>{
  const g=G.create(),use=(id,q)=>G.balance(g,id,false,q);
  use('pad');use('pan');G.tare(g);use('stand');
  assert.ok(!use('shake'));
  assert.ok(use('salt',.0003));use('stand');
  assert.ok(!use('shake'));assert.equal(g.dose,.0003);use('stand');
  for(const q of [.0002,.0001,0]){
    assert.ok(use('shake'));
    assert.equal(g.drawn,q);assert.equal(g.dose,q);assert.equal(G.reading(g),0);
  }
  assert.ok(!use('shake'));assert.ok(!use('pan'));assert.equal(g.drawn,0);
  for(const q of [.015,.004]){
    assert.ok(use('salt',q));assert.ok(!use('salt',q));assert.ok(use('shake'));
    assert.equal(g.drawn,Number((g.solid+g.dose).toFixed(4)));
    assert.ok(use('pan'));assert.equal(g.dose,0);assert.ok(!use('shake'));
    assert.equal(G.reading(g),g.drawn);
  }
  assert.equal(g.solid,.0188);use('stand');use('pan');assert.equal(G.reading(g),-.4);
  use('pad');G.move(g,'beaker','hand');G.move(g,'beaker','pan');G.tare(g);
  use('pad');assert.equal(G.tipPaper(g,'beaker'),.0188);assert.equal(G.reading(g),.0188);
  assert.equal(g.vessels.beaker.solid,g.drawn);
});

test('bowl passes inside the hollow rim and the handle clears the jar at every dose',async()=>{
  const {spoonPath}=await import('../dist/scoop-rig.js');
  for(let q=1;q<=20;q++){
    for(let i=0;i<=100;i++)for(const loaded of [0,1]){
      const {x,y,angle}=spoonPath(i/100,q/10,loaded);
      if(y<.05)assert.ok(Math.hypot(x,.009)+.05<.108);
      if(y<0){
        const shaft=x-y/Math.tan(angle);
        assert.ok(Math.hypot(shaft+.012,.027)<.108);
        assert.ok(y>-.11);
      }
    }
  }
});

test('balance units share 0.1 mg resolution and never display a negative zero',()=>{
  for(const [value,g,mg,kg,summary] of [
    [0,'0.0000','0.0','0.0000000','0.0'],
    [-.000049,'0.0000','0.0','0.0000000','0.0'],
    [.0001,'0.0001','0.1','0.0000001','0.0'],
    [-.00015,'-0.0002','-0.2','-0.0000002','0.0'],
    [.05001,'0.0500','50.0','0.0000500','0.1'],
    [-.4,'-0.4000','-400.0','-0.0004000','-0.4'],
    [668.12345,'668.1235','668123.5','0.6681235','668.1']
  ]){
    assert.equal(G.displayMass(value),g+' g');
    assert.equal(G.displayMass(value,'mg'),mg+' mg');
    assert.equal(G.displayMass(value,'kg'),kg+' kg');
    assert.equal(G.summaryMass(value),summary+' g');
  }
});

test('unit changes preserve real pipette mass, tare, signed net and scoop dose',()=>{
  const s=G.create(),display=()=>G.displayMass(G.reading(s),s.unit);
  assert.equal(s.unit,'g');
  G.move(s,'beaker','hand');G.move(s,'beaker','pan');
  G.tare(s);
  const tool={held:true,volume:1,load:{source:'Water',volume:1}};
  assert.ok(G.transfer(s,'beaker',tool));
  assert.equal(display(),'0.0010 g');
  G.cycleUnit(s);assert.equal(display(),'1.0 mg');
  G.cycleUnit(s);assert.equal(display(),'0.0000010 kg');
  assert.equal(s.offset,92);
  G.tare(s);
  assert.ok(G.transfer(s,'beaker',tool));
  assert.equal(display(),'-0.0000010 kg');
  G.cycleUnit(s);assert.equal(display(),'-0.0010 g');
  G.move(s,'beaker','hand');G.move(s,'beaker','cabinet');
  G.balance(s,'pad');G.balance(s,'pan');G.tare(s);
  G.balance(s,'stand');G.balance(s,'salt',false,.008);G.balance(s,'shake');
  G.cycleUnit(s);assert.equal(s.dose,.0079);
  G.balance(s,'pan');assert.equal(display(),'7.9 mg');
  assert.equal(G.create().unit,'g');
});

test('hand-scooped mass survives repeated tare, a partial final pinch, dry addition, water and stirring',()=>{
  const s=G.create(),v=s.vessels.beaker,op=(k,n)=>G.balance(s,k,false,n);
  G.move(s,'beaker','hand');G.place(s,'beaker',{x:-.72,y:1.02,z:7.08});
  op('pad');op('pan');G.tare(s);op('stand');
  op('salt',.0001);op('shake');assert.equal(s.drawn,0);assert.equal(s.dose,0);
  op('salt',.0084);op('shake');op('pan');
  assert.equal(G.displayMass(G.reading(s)),'0.0083 g');
  G.tare(s);G.cycleUnit(s);
  op('salt',.0085);op('pan');assert.equal(G.displayMass(G.reading(s),s.unit),'8.5 mg');
  op('stand');op('pan');assert.equal(G.tipPaper(s,'beaker'),.0168);
  assert.equal(G.tipPaper(s,'beaker'),0);assert.equal(G.concentration(v),null);
  op('pad');op('rod');assert.equal(G.held(s),'rod');
  assert.ok(!G.stir(s,'beaker'));assert.equal(v.solid,.0168);
  assert.ok(!G.move(s,'beaker','hand'));assert.ok(!op('stand'));op('rod');
  G.move(s,'beaker','hand');G.move(s,'beaker','sink');s.running=true;
  G.advance(s,1);assert.equal(G.concentration(v),null);
  G.move(s,'beaker','hand');G.move(s,'beaker','pan');G.tare(s);
  op('rod');assert.ok(G.stir(s,'beaker'));assert.ok(!G.stir(s,'beaker'));
  assert.equal(G.reading(s),0);assert.equal(v.solution.dissolved,.0168);
  assert.equal(G.concentration(v),.0168*1000/18);
  op('rod');op('jar');assert.equal(G.tipJar(s,'beaker',2176.5),1.7832);op('jar');
  assert.equal(s.drawn,1.8);assert.equal(G.reading(s),1.7832);
  assert.equal(G.concentration(v),null);op('rod');G.stir(s,'beaker');op('rod');
  assert.ok(Math.abs(G.concentration(v)-100)<1e-9);
  G.move(s,'beaker','hand');G.move(s,'beaker','sink');G.advance(s,1);
  assert.ok(Math.abs(G.concentration(v)-50)<1e-9);
  G.empty(s);assert.equal(G.concentration(v),null);assert.ok(!v.solution);
});

test('dissolved mass follows water across glass, pipette, kinetics samples and capped waste',()=>{
  const b=F.create(),s=G.create(),a=s.vessels.beaker,d=s.vessels.beaker3;
  const op=k=>G.balance(s,k),near=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,x+' vs '+y);
  const tool={held:true,volume:500,load:null};
  G.move(s,'beaker','hand');G.move(s,'beaker','pan');
  F.stock(b,tool,'A');G.transfer(s,'beaker',tool);a.solid=.04;
  op('rod');G.stir(s,'beaker');op('rod');
  assert.equal(a.solution.reagent,'A');near(F.amount(a.solution,0),2);
  tool.volume=200;G.transfer(s,'beaker',tool);
  near(tool.load.dissolved,.016);near(G.concentration(a),80);
  F.add(b,tool,'tube','control');F.mix(b,'control');F.advance(b,tool,100,s);
  tool.volume=100;F.take(b,tool,'tube','control');G.transfer(s,'beaker3',tool);
  near(G.concentration(d),80);near(b.tube.control.dissolved,.008);
  G.move(s,'beaker','hand');d.ml=49.9;d.solution.volume=49900;
  near(G.pour(s,'beaker3'),.1);near(d.solution.dissolved,.016);near(a.solution.dissolved,.016);
  b.vial.spike.volume=450;
  const pour=dest=>G.pour(s,dest,(...args)=>F.addLiquid(b,...args));
  near(pour('vials:spike'),.05);near(b.vial.spike.dissolved,.004);
  b.waste=F.capacity.waste-30;near(pour('waste'),.03);
  near(b.wasteSolute,.0024);near(a.solution.dissolved,.0096);
  near([b.wasteSolute,a.solution.dissolved,d.solution.dissolved,b.tube.control.dissolved,b.vial.spike.dissolved].reduce((x,y)=>x+y),.04);
  assert.equal(pour('waste'),0);
  F.replaceWaste(b);F.empty(b,'vial','spike');near(b.wasteSolute,.004);
  G.move(s,'beaker','pan');G.transfer(s,'beaker',tool);F.discard(b,tool);
  near(b.wasteSolute,.012);near(G.concentration(a),80);
});

test('the smallest pipette draw preserves sub-tick solute and labels it as a solution',()=>{
  const b=F.create(),s=G.create(),v=s.vessels.beaker;
  G.move(s,'beaker','hand');G.move(s,'beaker','pan');
  v.ml=100;v.solid=.0001;
  G.balance(s,'rod');G.stir(s,'beaker');G.balance(s,'rod');
  const tool={held:true,volume:1,load:null};
  assert.ok(F.pipetteGlass(b,tool,s,'beaker'));
  assert.ok(Math.abs(tool.load.dissolved-1e-9)<1e-20);
  assert.match(b.events.at(-1).note,/Salt solution/);
  assert.deepEqual(tool.load.amounts,[0,0,0]);
  assert.ok(F.pipetteGlass(b,tool,s,'beaker'));
  assert.equal(v.ml,100);assert.equal(G.displayMass(G.reading(s)),'192.0001 g');
  assert.ok(Math.abs(G.concentration(v)-.001)<1e-15);
});

test('bulk salt uses the jar, an eligible receiver and no liquid or extra spoon dose',()=>{
  const g=G.create(),v=g.vessels.beaker;
  assert.equal(G.tipJar(g,'pan'),0);
  G.balance(g,'pad');G.balance(g,'pan');G.tare(g);
  assert.ok(!G.balance(g,'jar',true));
  assert.ok(G.balance(g,'jar'));assert.equal(G.held(g),'jar');
  assert.ok(!G.balance(g,'stand'));assert.ok(!G.move(g,'beaker','hand'));
  assert.equal(G.tipJar(g,'beaker'),0);
  assert.equal(G.tipJar(g,'pan'),.25);assert.equal(G.reading(g),.25);
  assert.ok(!G.tipPaper(g,'pan'));assert.ok(!g.dose);
  G.balance(g,'jar');G.balance(g,'pan');G.balance(g,'pad');
  G.move(g,'beaker','hand');G.move(g,'beaker','pan');G.tare(g);
  G.balance(g,'jar');
  assert.equal(G.tipJar(g,'pan'),0);
  assert.equal(G.tipJar(g,'beaker',1260),1.05);
  assert.equal(G.reading(g),1.05);assert.equal(v.ml,0);
  assert.equal(G.tipJar(g,'beaker',40000),2);
  assert.equal(G.reading(g),3.05);assert.equal(g.drawn,3.3);
  assert.equal(G.tipJar(g,'beaker',NaN),0);
  v.ml=G.specs.beaker.capacity;assert.equal(G.tipJar(g,'beaker'),0);
  v.ml=10;v.solution={source:'Water',volume:10000};
  assert.equal(G.tipJar(g,'beaker'),.25);assert.equal(v.ml,10);
  assert.equal(v.solution.source,'Water');assert.equal(g.solid,.25);
  assert.equal(v.solid,3.3);assert.equal(g.drawn,3.55);
  G.balance(g,'jar');assert.ok(!G.held(g));
  assert.equal(G.tipJar(g,'beaker'),0);g.micro=true;
  assert.ok(!G.balance(g,'jar'));
});

test('shallow strokes span 0.2 to 0.5 mg with room for thumb jitter and top-ups',()=>{
  for(const w of [300,350,390,810,1250])for(const micro of [false,true]){
    const ticks=Array.from({length:221},(_,i)=>G.scoopTicks(i,w,micro));
    assert.ok(ticks.every((t,i)=>!i||t>=ticks[i-1]));
    assert.equal(ticks[6],0);assert.equal(ticks[7],1);
    assert.equal(ticks.at(-1),micro?70:150);
    for(const n of [2,3,4,5])assert.ok(ticks.filter(t=>t===n).length>=2);
    const g=G.create();g.micro=micro;
    for(const k of ['pad','pan'])G.balance(g,k);
    G.tare(g);G.balance(g,'stand');
    assert.ok(!G.balance(g,'salt',false,micro?.0071:.0151));
    const base=ticks.find(n=>n>=45);
    for(const n of [base,50-base]){
      assert.ok(ticks.includes(n));
      assert.ok(G.balance(g,'salt',false,n/10000));
      assert.ok(G.balance(g,'pan'));
    }
    assert.equal(G.reading(g),.005);assert.equal(g.drawn,.005);
  }
});
