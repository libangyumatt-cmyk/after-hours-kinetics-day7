const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js'),F=require('../dist/free-bench.js');
function setup(volume=137){
  const s=F.create(),g=G.create(),tool={held:true,volume,load:null};
  const id='beaker',v=g.vessels[id];
  G.move(g,id,'hand');G.place(g,id,{x:-2.09,y:1.059,z:.75});
  return {s,g,v,tool,tip:(key=id)=>F.pipetteGlass(s,tool,g,key),
    pour:dest=>G.pour(g,dest,(key,ul,load)=>F.addLiquid(s,key,ul,load))};
}
test('stock 137 μL round trip via a moved beaker, including a 1 μL aliquot',()=>{
  const {s,g,v,tool,tip}=setup();
  const q={x:-1.79,y:1.059,z:.957};
  assert.ok(!tip());assert.equal(tool.load,null);
  F.stock(s,tool,'A');assert.ok(!tip().draw);assert.equal(v.ml,.137);
  assert.ok(G.slide(g,'beaker',q));tool.volume=1;
  assert.ok(tip().draw);assert.equal(v.ml,.136);assert.equal(tool.load.reagent,'A');
  assert.equal(F.amount(tool.load,0),2);F.add(s,tool,'vial','control');
  tool.volume=136;tip();F.add(s,tool,'vial','control');
  assert.equal(v.ml,0);assert.equal(v.solution,undefined);assert.deepEqual(v.point,q);
  assert.deepEqual(F.read(s,'control','A').map(r=>r.y),[2]);
});
test('empty, insufficient, full, no hand and invalid settings are atomic',()=>{
  const {s,v,g,tool,tip}=setup();
  v.ml=.136;assert.ok(!tip());assert.equal(v.ml,.136);
  v.ml=249.864;F.stock(s,tool,'B');const held=tool.load;
  assert.ok(!tip());assert.equal(tool.load,held);assert.equal(v.ml,249.864);
  v.ml=249.863;tip();assert.equal(v.ml,250);
  F.stock(s,tool,'A');assert.ok(!tip());assert.equal(tool.load.reagent,'A');assert.equal(v.ml,250);
  F.add(s,tool,'vial','control');
  tool.volume=0;assert.ok(!tip());tool.volume=1;tool.held=false;assert.ok(!tip());
  tool.held=true;G.move(g,'beaker','hand');assert.ok(!tip());
  G.move(g,'beaker','pan');G.tare(g);tip();
  assert.ok(Math.abs(G.reading(g)+.001)<1e-9);
});
test('live and quenched aliquots keep their component amounts through glass and time',()=>{
  const {s,v,g,tool,tip}=setup(500);
  F.stock(s,tool,'B');F.add(s,tool,'tube','control');F.mix(s,'control');
  tool.volume=200;F.take(s,tool,'tube','control');tip();
  assert.ok(v.solution.live);
  F.advance(s,tool,130,g);tip();
  for(let i=0;i<3;i++)assert.ok(Math.abs(F.amount(s.tube.control,i)-F.amount(tool.load,i))<1e-9);
  F.add(s,tool,'vial','control');F.quench(s,'control');
  F.take(s,tool,'vial','control');const before=[...tool.load.amounts];
  tip();F.advance(s,tool,100,g);tip();
  assert.deepEqual(tool.load.amounts,before);assert.ok(tool.load.quenched&&!tool.load.live);
});
test('tap dilution, partial glass pour, rack transfer and drain conserve matter and clear residue',()=>{
  const {s,v,g,tool,tip,pour}=setup(500);
  F.stock(s,tool,'A');tip();
  G.move(g,'beaker','hand');G.move(g,'beaker','sink');g.running=true;G.advance(g,1/36);
  assert.equal(v.ml,1);assert.equal(F.amount(v.solution,0),1);
  g.running=false;G.move(g,'beaker','hand');
  g.vessels.cylinder.ml=49.7;
  assert.equal(pour('cylinder'),.3);assert.equal(g.vessels.cylinder.solution.amounts[0],300);
  assert.equal(pour('vials:spike'),.5);assert.equal(s.vial.spike.amounts[0],500);
  assert.equal(pour('rack:control'),.2);assert.equal(s.tube.control.amounts[0],200);
  assert.equal(v.ml,0);assert.equal(v.solution,undefined);
  G.move(g,'beaker','cabinet');G.move(g,'cylinder','hand');G.move(g,'cylinder','sink');
  G.empty(g);assert.equal(g.vessels.cylinder.solution,undefined);
});
test('each cabinet piece accepts and returns a homogeneous A/B mixture without losing solute',()=>{
  const {s,g,tool,tip}=setup(100);
  for(const id of Object.keys(G.specs)){
    for(const reagent of ['A','B']){
      assert.ok(F.stock(s,tool,reagent));
      assert.equal(tip(id).draw,false);
    }
    for(let i=0;i<2;i++){
      assert.equal(tip(id).draw,true);
      assert.equal(tool.load.source,'Mixed sources');
      assert.deepEqual(tool.load.amounts,[100,100,0]);
      F.discard(s,tool);
    }
    assert.equal(g.vessels[id].ml,0);
  }
  assert.equal(s.waste,200*Object.keys(G.specs).length);
});
