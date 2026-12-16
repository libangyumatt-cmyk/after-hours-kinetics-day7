'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../dist/glassware.js');
const F=require('../dist/free-bench.js');

test('rinse admits one empty vessel, preserves samples and never operates the tap',()=>{
  const s=G.create(),v=s.vessels.beaker;
  assert.ok(G.move(s,'beaker','hand'));
  assert.ok(G.move(s,'beaker','sink'));
  s.running=true;
  s.fineFlow=true;
  v.ml=.001;
  assert.equal(G.rinse(s),false);
  assert.equal(v.ml,.001);
  G.empty(s);
  v.solid=.0001;
  assert.equal(G.rinse(s),false);
  assert.equal(v.solid,.0001);
  assert.equal(v.slot,'sink');
  delete v.solid;
  assert.equal(G.rinse(s),'beaker');
  G.advance(s,5);
  assert.equal(s.running,true);
  assert.equal(v.ml,0);
  assert.equal(v.slot,'dryer');
  assert.equal(s.fineFlow,undefined);
  const p={held:true,volume:250,load:{volume:250,source:'Water'}};
  assert.equal(G.transfer(s,'beaker',p),null);
  assert.equal(p.load.volume,250);
  assert.ok(G.move(s,'flask','hand'));
  assert.equal(G.rinse(s),false);
  s.vessels.flask.ml=5;
  assert.equal(G.pour(s,'beaker'),0);
  assert.equal(G.pour(s,'drain'),5);
  assert.ok(G.move(s,'flask','cabinet'));
  assert.ok(G.move(s,'beaker','hand'));
  assert.equal(G.rinse(s),'beaker');
});

test('cloth and vessel share a single hand, hook returns it and leaves the sink alone',()=>{
  const s=G.create();
  assert.ok(G.cloth(s));
  assert.equal(G.held(s),'cloth');
  assert.equal(G.balance(s,'pad'),false);
  assert.equal(G.move(s,'beaker','hand'),false);
  assert.equal(G.rinse(s),false);
  assert.ok(G.cloth(s));
  assert.equal(s.cloth,'hook');
  assert.ok(G.move(s,'beaker','hand'));
  assert.equal(G.cloth(s),false);
  assert.equal(s.running,false);
});

test('plate requires a seated beaker, liquid, bar and motor; adding dry salt alone does nothing',()=>{
  const s=G.create(),v=s.vessels.beaker;
  assert.equal(G.motor(s,'bar'),false);
  assert.ok(G.move(s,'cylinder','hand'));
  assert.equal(G.move(s,'cylinder','plate'),false);
  assert.ok(G.move(s,'cylinder','cabinet'));
  assert.ok(G.move(s,'beaker','hand'));
  assert.ok(G.move(s,'beaker','plate'));
  assert.ok(G.move(s,'beaker2','hand'));
  assert.equal(G.move(s,'beaker2','plate'),false);
  assert.ok(G.move(s,'beaker2','cabinet'));
  assert.ok(G.balance(s,'pad'));
  s.solid=.8123;
  assert.equal(G.tipPaper(s,'beaker'),.8123);
  assert.ok(G.balance(s,'pad'));
  assert.ok(G.motor(s,'bar'));
  assert.equal(G.motor(s,'motor'),false);
  assert.equal(G.spin(s,100),false);
  assert.equal(G.concentration(v),null);
  v.ml=25;
  assert.ok(G.motor(s,'bar'));
  assert.equal(G.motor(s,'motor'),false);
  assert.equal(G.spin(s,100),false);
  assert.equal(v.solid,.8123);
});

test('motor integrates actual rpm, pauses, conserves solute, and parks bar on lift',()=>{
  const s=G.create(),v=s.vessels.beaker;
  G.move(s,'beaker','hand');G.move(s,'beaker','plate');
  v.ml=25;v.solid=.8;
  assert.ok(G.motor(s,'bar'));
  assert.ok(G.motor(s,'motor'));
  assert.equal(G.motor(s,'bar'),false);
  assert.equal(G.spin(s,1),false); // 7.5 turns
  assert.ok(G.motor(s,'motor'));
  assert.equal(G.spin(s,100),false);
  assert.equal(G.concentration(v),null);
  assert.ok(G.motor(s,'speed'));
  assert.equal(s.magnet.rpm,600);
  assert.ok(G.motor(s,'motor'));
  assert.equal(G.spin(s,.75),true);
  assert.equal(G.spin(s,3),false);
  assert.equal(G.concentration(v),32);
  assert.ok(G.move(s,'beaker','hand'));
  assert.deepEqual(s.magnet,{rpm:600,turns:0,on:false,bar:false});
  assert.ok(G.move(s,'beaker','pan'));
  assert.equal(G.reading(s),G.specs.beaker.mass+25.8);
  const p={held:true,volume:500};
  G.transfer(s,'beaker',p);
  assert.equal(p.load.dissolved,.016);
  assert.ok(Math.abs(v.solution.dissolved+p.load.dissolved-.8)<1e-10);
  G.transfer(s,'beaker',p);
  assert.equal(G.concentration(v),32);
  G.transfer(s,'beaker',p);
  G.move(s,'beaker3','hand');G.move(s,'beaker3','plate');
  G.transfer(s,'beaker3',p);
  assert.equal(s.vessels.beaker3.ml,.5);
  G.motor(s,'bar');G.motor(s,'motor');
  G.transfer(s,'beaker3',p);
  assert.equal(s.magnet.on,false);
  assert.equal(p.load.dissolved,.016);
});

test('mixing does not change kinetic species, and dilution uses the final volume',()=>{
  const s=G.create(),lab=F.create(),p={held:true,volume:500};
  const v=s.vessels.beaker;
  G.move(s,'beaker','hand');G.move(s,'beaker','plate');
  F.stock(lab,p,'A');
  F.pipetteGlass(lab,p,s,'beaker');
  v.solid=.002;
  G.motor(s,'bar');G.motor(s,'motor');
  G.spin(s,3);
  assert.equal(G.concentration(v),4);
  assert.equal(F.amount(v.solution,0),2);
  assert.equal(lab.clock,0);
  F.stock(lab,p,'solvent');
  F.pipetteGlass(lab,p,s,'beaker');
  assert.equal(G.concentration(v),2);
  assert.equal(F.amount(v.solution,0),1);
  assert.equal(v.solution.dissolved,.002);
});

test('wash rack and magnetic stirrer exclude plain tabletop drops without blocking the free strip',async()=>{
  const {fitsGlass}=await import('../dist/bench-placement.js');
  assert.equal(fitsGlass({x:-1.735,y:1.02,z:7.025},.1),false);
  assert.equal(fitsGlass({x:.075,y:1.021,z:7.53},.1),false);
  assert.ok(fitsGlass({x:-1.13,y:1.02,z:7.05},.17));
});

test('direct probe choice preserves the current blank and reading unless the mode changes',()=>{
  const s=F.create();
  assert.deepEqual(F.modes,['Absorbance','Fluorescence','A','B','C','']);
  for(const from of F.modes)for(const to of F.modes){
    F.setMode(s,from);
    assert.equal(F.setMode(s,to),from!==to);
    assert.equal(s.probe.mode,to);
  }
  F.setMode(s,'Fluorescence');
  F.addWater(s,'vials:control',100);F.scan(s);
  const blank=s.probe.blank,row=F.scan(s);
  for(const choice of ['Fluorescence',undefined,null,'unknown']){
    assert.equal(F.setMode(s,choice),false);
    assert.equal(s.probe.blank,blank);assert.equal(s.probe.result,row);
  }
  F.setMode(s,'');
  assert.equal(F.display(s).status,'Off');assert.equal(s.probe.blank,undefined);
  F.setMode(s,'Fluorescence');
  assert.equal(F.display(s).status,'Insert blank');
  assert.equal(s.readings.length,2);
});

test('optical scans require a real blank for this mode, with a captured reference and fresh sample',()=>{
  const s=F.create(),p={held:true,volume:150};
  const status=()=>F.display(s).status;
  assert.equal(status(),'Off');assert.equal(F.scan(s),null);
  F.setMode(s,'Absorbance');
  assert.equal(status(),'Insert blank');
  assert.equal(F.scan(s),null);
  F.stock(s,p,'A');F.add(s,p,'vial','spike');
  assert.equal(F.scan(s),null);
  assert.equal(status(),'Not blank');
  assert.equal(s.readings.length,0);
  F.addWater(s,'vials:control',150);
  const blank=F.scan(s);
  assert.equal(blank.isBlank,true);assert.equal(blank.y,0);
  assert.equal(status(),'Blank set');
  assert.equal(F.scan(s).y,0);
  F.selectVial(s,'spike');
  assert.equal(status(),'Ready');
  const a=F.scan(s);
  assert.equal(a.unit,'AU');assert.ok(a.y>0);
  assert.equal(a.raw-a.reference,a.y);
  assert.equal(F.display(s,false).status,'No rack');
  assert.equal(F.display(s).status,F.format(a));
  assert.ok(F.empty(s,'vial','control'));
  assert.equal(F.display(s).status,F.format(a));
  F.addWater(s,'vials:spike',150);
  assert.equal(status(),'Ready');
  assert.equal(F.scan(s).y,a.y/2);
  const stale=F.prepareScan(s);
  F.empty(s,'vial','spike');
  assert.equal(status(),'No sample');
  F.stock(s,p,'A');F.add(s,p,'vial','spike');
  assert.equal(status(),'Ready');
  assert.equal(F.scan(s,stale),null);
  assert.equal(F.scan(s).reference,blank.raw);
  assert.equal(s.readings[2],a);
  F.setMode(s,'Fluorescence');
  assert.equal(status(),'Insert blank');
  assert.equal(F.scan(s),null);
  F.stock(s,p,'solvent');F.add(s,p,'vial','control');
  assert.equal(F.scan(s).isBlank,true);
  assert.equal(F.scan(s).y,0);
  F.selectVial(s,'spike');
  const fl=F.scan(s);
  assert.equal(fl.unit,'RFU');assert.notEqual(fl.reference,blank.raw);
  assert.ok(fl.y>0);assert.notEqual(fl.y,a.y);
  F.addWater(s,'vials:spike',150);
  assert.equal(F.scan(s).y,fl.y/2);
  F.setMode(s,'A');
  assert.equal(F.scan(s).y,1);
  F.setMode(s,'Absorbance');
  assert.equal(status(),'Insert blank');
  assert.equal(F.scan(s),null);
});

test('concentration presets use the selected species without a blank and reject uncalibrated solutions',()=>{
  const s=F.create(),p={held:true,volume:125};
  F.stock(s,p,'B');F.add(s,p,'vial','control');
  F.setMode(s,'A');
  assert.equal(F.scan(s).y,0);
  F.setMode(s,'B');assert.equal(F.display(s).channel,'Conc. B');
  assert.equal(F.display(s).status,'Ready');
  assert.equal(F.format(F.scan(s)),'2.000 mM');
  F.setMode(s,'C');assert.equal(F.scan(s).y,0);
  F.addLiquid(s,'vials:control',50,{volume:50,amounts:[0,0,0],dissolved:.001,source:'Water'});
  assert.equal(F.scan(s),null);
  assert.equal(F.display(s).status,'No calibration');
  F.setMode(s,'Absorbance');
  assert.equal(F.scan(s),null);assert.equal(F.display(s).status,'Not blank');
  F.addWater(s,'vials:spike',100);F.scan(s);
  F.selectVial(s,'control');
  assert.equal(F.scan(s),null);assert.equal(F.display(s).status,'Unsupported');
  assert.equal(s.readings.length,4);
});

test('a live sample expires as it reacts, leaving the optical blank and its notebook record intact',()=>{
  const s=F.create(),p={held:true,volume:100};
  F.setMode(s,'Absorbance');F.addWater(s,'vials:control',100);F.scan(s);
  F.stock(s,p,'B');F.add(s,p,'tube','spike');F.mix(s,'spike');
  F.take(s,p,'tube','spike');F.add(s,p,'vial','spike');
  const row=F.scan(s);
  F.advance(s,p,100);
  assert.equal(F.display(s).status,'Ready');
  assert.notEqual(F.scan(s).y,row.y);
  assert.equal(row.reference,s.probe.blank.raw);
  assert.equal(s.readings[1],row);
  assert.equal(require('../dist/free-ui.js').panel(s,'probe',1,p,null,()=>''),'');
});
