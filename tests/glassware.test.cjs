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
test('all fifteen cabinet pieces have individual homes and can pour into each other',()=>{
  const ids=Object.keys(G.specs);
  assert.equal(ids.length,15);
  assert.equal(new Set(ids.map(id=>G.specs[id].name)).size,15);
  for(const id of ids){
    const s=G.create(),v=s.vessels[id];
    assert.ok(G.move(s,id,'hand'));
    v.ml=20;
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
    assert.equal(G.pour(s,'drain'),20);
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
  assert.equal(G.reading(s),1.5);
  assert.ok(use('salt'));assert.ok(use('pan'));
  assert.equal(G.reading(s),3);
  assert.ok(use('stand'));assert.ok(use('pan'));
  assert.equal(G.reading(s),-.4);
  assert.ok(use('pad'));assert.equal(s.solid,3);
});
test('solid waste accepts only carried loaded paper and preserves the tared pan',()=>{
  const s=G.create(),use=key=>assert.ok(G.balance(s,key));
  s.vessels.flask.ml=11.25;
  use('pad');use('pan');G.tare(s);
  for(let round=0;round<2;round++){
    use('stand');use('salt');use('pan');use('stand');
    assert.equal(G.reading(s),1.5);
    assert.equal(G.discardSolid(s),0);
    use('pan');use('pad');
    assert.equal(G.discardSolid(s),0);
    assert.equal(s.solid,1.5);
    use('pad');
    assert.equal(G.discardSolid(s),1.5);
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
