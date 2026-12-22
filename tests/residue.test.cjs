'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const F=require('../dist/free-bench.js');

function used(id='beaker'){
  const s=G.create(),v=s.vessels[id],lab=F.create(),tool={held:true,volume:200};
  G.move(s,id,'hand');G.move(s,id,'sink');
  assert.ok(F.stock(lab,tool,'A')&&G.transfer(s,id,tool));
  G.empty(s);
  assert.equal(v.residue,.2);
  const fill=ml=>{s.running=true;G.advance(s,ml/18);s.running=false;};
  return {s,v,fill,lab,tool};
}

test('each empty-and-refill wash thins loose film but only a finished automatic wash clears the fixed layer',()=>{
  for(const id of Object.keys(G.specs)){
    if(id==='cell')continue; // Wet-cell carryover has its own mass balance below.
    const {s,v,fill}=used(id),cap=G.specs[id].capacity;
    fill(.001);
    assert.equal(v.residueLeft,undefined);
    G.empty(s);
    assert.ok(v.residueLeft>(cap===1 ? .995 : .999)&&v.residueLeft<1);
    fill(cap*.08);
    G.move(s,id,'hand');
    assert.ok(G.pour(s,'drain'));
    const first=v.residueLeft;
    assert.ok(first>.6&&first<.8);
    assert.ok(G.move(s,id,'cabinet')&&G.move(s,id,'hand')&&G.move(s,id,'sink'));
    assert.equal(v.residueLeft,first);
    fill(cap*.08);G.empty(s);
    assert.ok(v.residueLeft<first);
    for(let i=0;i<30;i++){
      fill(2*cap);assert.equal(v.ml,cap);assert.equal(v.rinseUl,cap*1000);
      assert.equal(G.rinse(s),false);
      G.empty(s);assert.ok(v.residueLeft>=.24);
    }
    assert.equal(v.residueLeft,.24);assert.equal(v.residue,.2);
    assert.equal(G.rinse(s),id);assert.equal(v.residueLeft,.24);
    assert.ok(G.finishRinse(s,id));
    assert.equal(v.residue,undefined);assert.equal(v.residueLeft,undefined);
    G.move(s,id,'hand');G.move(s,id,'sink');fill(12);G.empty(s);
    assert.equal(v.residue,undefined);assert.equal(v.residueLeft,undefined);
  }
});

test('a partial pour counts only fresh water actually accepted, never overflows or recycles credit',()=>{
  const {s,v,fill,lab}=used(),control=used();
  fill(60);G.move(s,'beaker','hand');
  assert.equal(G.pour(s,'cylinder'),50);
  const after=v.residueLeft;
  assert.equal(v.ml,10);assert.equal(v.rinseUl,10000);
  assert.equal(G.pour(s,'cylinder'),0);
  assert.equal(v.residueLeft,after);
  const pourWaste=()=>G.pour(s,'waste',(id,q,load)=>F.addLiquid(lab,id,q,load));
  lab.waste=F.capacity.waste-2000;
  assert.equal(pourWaste(),2);assert.equal(v.ml,8);
  assert.equal(lab.waste,F.capacity.waste);assert.equal(pourWaste(),0);
  assert.equal(G.pour(s,'drain'),8);
  control.fill(60);G.empty(control.s);
  assert.ok(Math.abs(v.residueLeft-control.v.residueLeft)<1e-12);
  const last=v.residueLeft;
  G.move(s,'beaker','sink');G.move(s,'cylinder','hand');
  G.pour(s,'beaker');G.empty(s);
  assert.equal(v.residueLeft,last);
  assert.equal(s.vessels.cylinder.residue,undefined);
});

test('aspiration consumes eligible water without cleaning, adding a stock or solid invalidates the rinse',()=>{
  const {s,v,fill,lab,tool}=used();
  fill(.2);assert.ok(G.transfer(s,'beaker',tool));
  assert.equal(v.ml,0);assert.equal(v.rinseUl,undefined);
  assert.equal(v.residueLeft,undefined);
  assert.ok(G.transfer(s,'beaker',tool));fill(12);G.empty(s);
  assert.equal(v.residueLeft,undefined);
  fill(19.8);assert.ok(F.stock(lab,tool,'B')&&G.transfer(s,'beaker',tool));
  assert.equal(v.ml,20);assert.deepEqual(v.solution.amounts,[0,400,0]);
  assert.equal(v.rinseUl,undefined);
  fill(10);G.empty(s);
  assert.equal(v.residue,30);assert.equal(v.residueLeft,undefined);
  fill(30);G.move(s,'beaker','hand');G.move(s,'beaker','plate');
  s.paper='hand';s.solid=.75;
  assert.equal(G.tipPaper(s,'beaker'),.75);G.balance(s,'pad');
  assert.equal(v.rinseUl,undefined);
  G.motor(s,'bar');G.motor(s,'motor');G.spin(s,3);
  assert.equal(G.concentration(v),25);
  G.move(s,'beaker','hand');G.pour(s,'drain');
  assert.equal(v.residueLeft,undefined);
});

test('visible film fades during the pour, keeps a faint base after full rinses and vanishes after the rack',async()=>{
  const {showResidue}=await import('../dist/glass-residue.js');
  const {s,v,fill}=used(),spec=G.specs.beaker;
  // The grain texture and geometry already exist at this peak height.
  const film={userData:{peak:v.residue},geometry:{attributes:{}},material:{}};
  const piece={film,water:{}};
  const draw=(ml=0,flow=1,wash=0)=>{
    showResidue(piece,spec,v,ml,0,wash,flow);
    return film.visible?film.material.opacity:0;
  };
  const dirty=draw();
  fill(20);const wet=draw(v.ml);
  G.empty(s);
  assert.equal(draw(20,0),wet);
  const halfway=draw(10,.5);
  assert.ok(halfway<wet&&halfway>draw(1,.96));
  const first=draw();
  fill(20);G.empty(s);
  const second=draw();
  fill(500);G.empty(s);
  const trace=draw();
  assert.ok(dirty>first&&first>second&&second>trace&&trace>.2);
  assert.equal(G.rinse(s),'beaker');
  assert.ok(draw(0,1,.6)<trace);
  assert.equal(draw(0,1,1),0);
  assert.equal(draw(),trace); // an interrupted wash cannot clear the state
  assert.ok(G.finishRinse(s,'beaker'));assert.equal(draw(),0);
  assert.equal(piece.water.renderOrder,0);
});

test('water and plain solvent leave no film, even when transferred, weighed and drained',()=>{
  const s=G.create(),lab=F.create(),tool={held:true,volume:250};
  G.move(s,'beaker','hand');G.move(s,'beaker','sink');
  s.running=true;G.advance(s,1);s.running=false;
  assert.ok(s.vessels.beaker.ml);
  F.stock(lab,tool,'solvent');
  G.transfer(s,'beaker',tool);
  G.move(s,'beaker','hand');
  assert.ok(G.pour(s,'cylinder'));
  G.move(s,'beaker','cabinet');G.move(s,'cylinder','hand');
  G.move(s,'cylinder','pan');
  assert.equal(G.reading(s),G.specs.cylinder.mass+s.vessels.cylinder.ml);
  G.move(s,'cylinder','hand');
  assert.ok(G.pour(s,'drain'));
  for(const v of Object.values(s.vessels))assert.equal(v.residue,undefined);
});

test('dry powder traces survive disposal, tap refill, cabinet return and rinse initiation',()=>{
  const s=G.create(),v=s.vessels.beaker;
  G.move(s,'beaker','hand');G.move(s,'beaker','pan');
  s.paper='hand';s.solid=.4317;
  assert.equal(G.tipPaper(s,'beaker'),.4317);
  assert.equal(v.residue,0);
  G.balance(s,'pad');
  G.move(s,'beaker','hand');
  assert.equal(G.rinse(s),false);
  assert.equal(G.discardSolid(s),.4317);
  G.move(s,'beaker','cabinet');G.move(s,'beaker','hand');
  G.move(s,'beaker','sink');
  s.running=true;G.advance(s,1);s.running=false;
  assert.equal(G.rinse(s),false);
  assert.equal(G.concentration(v),null);
  G.empty(s);
  assert.equal(v.residue,0);
  assert.equal(G.rinse(s),'beaker');
  assert.equal(v.residue,0);
  assert.equal(G.finishRinse(s,'flask'),false);
  assert.ok(G.finishRinse(s,'beaker'));
  assert.equal(v.residue,undefined);
  G.move(s,'beaker','hand');G.move(s,'beaker','pan');
  assert.equal(G.reading(s),G.specs.beaker.mass);
});

test('table to stirrer and back retains the exact vessel and solvent, pauses on lift and parks bar only on valid release',()=>{
  const s=G.create(),v=s.vessels.beaker,p={x:-1.18,y:1.02,z:7.1};
  G.move(s,'beaker','hand');G.place(s,'beaker',p);
  G.move(s,'cylinder','hand');G.place(s,'cylinder',{...p,x:-.60});
  v.ml=50;v.solid=1;
  assert.ok(!G.slide(s,'cylinder',{slot:'plate'}));
  assert.ok(G.slide(s,'beaker',{slot:'plate'}));
  assert.equal(v.point,undefined);
  assert.equal(G.held(s),null);
  assert.ok(G.motor(s,'bar'));assert.ok(G.motor(s,'motor'));
  s.magnet.paused=true;
  assert.equal(G.spin(s,10),false);
  assert.ok(!G.slide(s,'beaker',{...p,x:-.60}));
  assert.ok(s.magnet.on&&s.magnet.bar);
  delete s.magnet.paused;
  assert.ok(G.spin(s,2));
  assert.ok(G.slide(s,'beaker',p));
  assert.ok(!s.magnet.on&&!s.magnet.bar);
  assert.equal(v,s.vessels.beaker);
  assert.equal(v.residue,50);
  assert.equal(G.concentration(v),20);
  assert.equal(G.slide(s,'beaker',p),false);
});

test('full pipette round trip leaves only a visual trace on each shape and no phantom sample',()=>{
  const s=G.create(),lab=F.create(),tool={held:true,volume:200};
  F.stock(lab,tool,'B');
  for(const id of Object.keys(G.specs)){
    const v=s.vessels[id];
    assert.ok(G.transfer(s,id,tool));
    assert.equal(v.residue,.2);
    assert.equal(G.transfer(s,id,tool).load.volume,200);
    assert.equal(v.ml,0);
    assert.equal(v.solution,undefined);
    assert.equal(v.residue,.2);
    assert.equal(tool.load.residue,undefined);
    assert.deepEqual(tool.load.amounts,[0,400,0]);
  }
});

test('a dissolved sample marks both vessels without changing concentration or dry mass',()=>{
  const s=G.create(),v=s.vessels.beaker,d=s.vessels.cylinder;
  G.move(s,'beaker','hand');G.move(s,'beaker','plate');
  v.ml=75;v.solid=1.5;
  G.motor(s,'bar');G.motor(s,'motor');G.spin(s,3);
  assert.equal(G.concentration(v),20);
  G.move(s,'beaker','hand');
  assert.equal(G.pour(s,'cylinder'),50);
  assert.equal(v.residue,75);assert.equal(d.residue,50);
  assert.equal(G.concentration(d),20);
  assert.equal(v.solution.dissolved+d.solution.dissolved,1.5);
  assert.equal(G.rinse(s),false);
  G.pour(s,'drain');
  const tool={held:true,volume:250};
  assert.equal(G.rinse(s),'beaker');
  G.move(s,'beaker','hand');
  assert.equal(G.finishRinse(s,'beaker'),false);
  assert.equal(v.residue,75);
  G.move(s,'beaker','cabinet');
  assert.equal(G.transfer(s,'beaker',tool),null);
  assert.equal(G.concentration(d),20);
});

test('wet cuvette loses loose residue in water, with a fixed film until the automatic wash',()=>{
  const {s,v,fill}=used('cell');
  for(let i=0;i<30;i++){
    const before=v.residueLeft??1,solute=v.solution.amounts[0];
    fill(1);assert.equal(v.ml,1);assert.equal(G.rinse(s),false);
    G.empty(s);assert.ok(v.film);assert.equal(G.volume(v),4);
    assert.ok(v.solution.amounts[0]<solute);
    assert.ok(v.residueLeft<=before&&v.residueLeft>=.24);
  }
  assert.ok(v.residueLeft<.25);assert.equal(G.rinse(s),'cell');
  assert.ok(G.finishRinse(s,'cell'));assert.ok(!v.ml&&!v.solution&&!v.residue);
});
