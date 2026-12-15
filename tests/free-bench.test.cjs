'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const f=require('../dist/free-bench.js');
const pipette=(volume=250)=>({held:true,volume,load:null});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test('advance, fill a single tube, or measure an unmixed stock directly at any time',()=>{
  const s=f.create(),p=pipette(123);
  assert.ok(f.advance(s,p,345));
  assert.ok(f.stock(s,p,'B'));
  assert.ok(f.add(s,p,'vial','spike'));
  assert.equal(f.read(s,'spike','B')[0].y,2);
  assert.deepEqual(f.read(s,'control'),[]);
  assert.equal(f.read(s,'both','B').length,1);
  assert.equal(s.readings.length,2);
  assert.equal(s.tube.control.volume,0);
});

test('mix independently, add after mixing, preserve mass and account for dilution',()=>{
  const s=f.create(),p=pipette(250);
  f.stock(s,p,'A');f.add(s,p,'tube','control');f.mix(s,'control');
  f.advance(s,p,200);
  let v=s.tube.control;
  assert.ok(v.amounts[0]<500&&v.amounts[2]>0);
  near(v.amounts.reduce((a,b)=>a+b),500);
  const a=f.amount(v,0),b=f.amount(v,1),c=f.amount(v,2);
  f.stock(s,p,'solvent');f.add(s,p,'tube','control');
  near(f.amount(v,0),a/2);near(f.amount(v,1),b/2);near(f.amount(v,2),c/2);
  assert.equal(v.volume,500);
  assert.equal(s.tube.spike.live,false);
});

test('allows cross-transfer, live tip chemistry, repeat readings and quenching',()=>{
  const s=f.create(),p=pipette(200);
  f.stock(s,p,'B');f.add(s,p,'tube','control');f.mix(s,'control');
  p.volume=101;f.take(s,p,'tube','control');
  f.advance(s,p,150);assert.ok(p.load.amounts[2]>0);
  f.add(s,p,'vial','spike');let first=f.read(s,'spike','C')[0].y;
  f.advance(s,p,120);let second=f.read(s,'spike','C')[0].y;
  assert.ok(first>0&&second>first);f.quench(s,'spike');f.advance(s,p,200);
  near(second,f.read(s,'spike','C')[0].y);
  p.volume=65;assert.ok(f.take(s,p,'vial','spike'));assert.ok(f.add(s,p,'tube','spike'));
  assert.equal(s.tube.spike.volume,65);
  assert.equal(s.tube.control.volume,99);
  assert.ok(f.empty(s,'vial','spike'));assert.equal(s.vial.spike.volume,0);
  assert.equal(s.waste,36);
});

test('only physical capacity, empty vessels and invalid input block actions',()=>{
  const s=f.create(),p=pipette(800);
  assert.equal(f.mix(s,'control'),false);
  assert.equal(f.take(s,p,'tube','control'),false);
  f.stock(s,p,'B');assert.equal(f.add(s,p,'vial','control'),false);
  assert.equal(p.load.volume,800);
  assert.equal(f.add(s,p,'tube','control'),true);
  f.stock(s,p,'A');assert.equal(f.add(s,p,'tube','control'),false);
  assert.equal(f.discard(s,p).volume,800);assert.equal(s.waste,800);
  assert.equal(f.advance(s,p,0),false);assert.equal(f.advance(s,p,99999),true);
  assert.equal(f.advance(s,p,99999),true);
  assert.equal(s.clock,199998);
});

test('composition is independent of how timer increments are split',()=>{
  const a=f.create(),b=f.create(),p=pipette();
  for(const s of [a,b]){f.stock(s,p,'A');f.add(s,p,'tube','control');f.mix(s,'control');}
  f.advance(a,p,1000);for(let i=0;i<10;i++)f.advance(b,p,100);
  a.tube.control.amounts.forEach((n,i)=>near(n,b.tube.control.amounts[i]));
});

test('the held pipette exposes physical sources and receivers independent of the bench preset',()=>{
  const {markers}=require('../dist/free-ui.js');
  for(const view of ['room','prep','rack','vials','probe','waste']){
    const s=f.create(),p=pipette(137);
    const active=()=>markers(view,p,s);
    assert.ok(active().includes('stock:B'));
    assert.ok(!active().includes('rack:control'));
    assert.ok(f.stock(s,p,'B'));
    for(const id of ['rack:control','rack:spike','vials:control','vials:spike','waste'])assert.ok(active().includes(id));
    assert.ok(f.add(s,p,'tube','control'));
    assert.ok(active().includes('rack:control'));
    assert.ok(f.take(s,p,'tube','control'));
    assert.ok(f.add(s,p,'vial','spike'));
    assert.equal(s.vial.spike.volume,137);
    assert.ok(active().includes('vials:spike'));
    assert.ok(!active().includes('rack:control'));
  }
});

test('a 1 L jar accepts only its remaining space and preserves a live pipette load',()=>{
  const s=f.create(),p=pipette(500);
  assert.deepEqual(f.capacity,{tube:1400,vial:500,waste:1000000});
  assert.equal(f.addWater(s,'waste',999875),999875);
  assert.equal(f.replaceWaste(s),false);
  f.stock(s,p,'A');f.add(s,p,'tube','control');f.mix(s,'control');
  f.take(s,p,'tube','control');f.advance(s,p,200);
  const before=p.load.amounts.slice();
  const discarded=f.discard(s,p);
  assert.equal(discarded.volume,125);
  assert.equal(s.waste,1000000);
  assert.equal(p.load.volume,375);
  assert.equal(p.load.live,true);
  before.forEach((n,i)=>{
    near(discarded.amounts[i],n*.25);
    near(p.load.amounts[i],n*.75);
  });
  const snapshot=structuredClone(s);
  assert.equal(f.discard(s,p),null);
  assert.equal(f.addWater(s,'waste',100),0);
  assert.deepEqual(s,snapshot);
  assert.ok(f.replaceWaste(s));
  assert.equal(s.clock,200);
  assert.equal(f.discard(s,p).volume,375);
  assert.equal(s.waste,375);
  assert.equal(p.load,null);
});

test('partially emptying a vial does not change concentration or clear its quench',()=>{
  const s=f.create(),p=pipette(400);
  f.stock(s,p,'B');f.add(s,p,'vial','spike');f.quench(s,'spike');
  f.addWater(s,'waste',999650);
  assert.ok(f.empty(s,'vial','spike'));
  assert.equal(s.waste,1000000);
  assert.equal(s.vial.spike.volume,50);
  assert.equal(s.vial.spike.quenched,true);
  near(f.amount(s.vial.spike,1),2);
  assert.equal(f.empty(s,'vial','spike'),false);
  assert.ok(f.replaceWaste(s));
  assert.ok(f.empty(s,'vial','spike'));
  assert.equal(s.waste,50);assert.equal(s.vial.spike.volume,0);
  assert.equal(s.vial.spike.quenched,false);
});

test('the same local waste panel reports mL and offers replacement only at the limit',()=>{
  const {panel}=require('../dist/free-ui.js'),s=f.create(),p=pipette();
  const show=part=>panel(s,part,1,p,(name,copy,fields)=>copy+' '+fields,
    (text,op)=>text+' '+op,content=>content);
  f.stock(s,p,'A');
  f.addWater(s,'waste',999925);
  assert.match(show('waste'),/999\.925 \/ 1000 mL/);
  assert.doesNotMatch(show('waste'),/free-replace/);
  f.discard(s,p);
  assert.match(show('waste'),/1000 \/ 1000 mL · Full.*free-replace/);
  assert.match(show('vials:spike'),/Waste jar full/);
  f.replaceWaste(s);
  assert.match(show('waste'),/0 \/ 1000 mL.*Empty tip into waste/);
  assert.equal(p.load.volume,175);
});

test('the pipette stand stays available and returning an empty tip preserves the setting',()=>{
  const {markers}=require('../dist/free-ui.js'),run=require('../dist/run.js');
  const s=f.create(),p=pipette(137);
  assert.ok(markers('room',p,s).includes('pipette'));
  f.stock(s,p,'A');const sample=p.load;
  assert.ok(markers('room',p,s).includes('pipette'));
  assert.throws(()=>run.setDown(p));assert.equal(p.load,sample);assert.ok(p.held);
  f.add(s,p,'tube','control');run.setDown(p);
  assert.ok(!p.held);assert.equal(p.volume,137);assert.equal(s.tube.control.volume,137);
});
