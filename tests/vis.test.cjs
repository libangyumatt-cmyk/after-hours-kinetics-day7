'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const V=require('../dist/vis-core.js'),G=require('../dist/glassware.js');
const steps=(s,keys,n=48)=>{for(const key of keys.split(' '))assert.equal(V.act(s,key,n),true,key);};
function prepare(n){
  const s=V.create();
  steps(s,'paper pan jar pan',n);
  assert.equal(G.reading(s.glass),n/10000);
  steps(s,'pan cup solvent rod');
  assert.equal(s.transfer,n/10000);
  assert.ok(V.act(s,'cylinder').message);assert.ok(V.act(s,'cup').message);
  assert.equal(s.phase,'choose');
  steps(s,'flask solvent flask pip');
  assert.equal(s.glass.vessels.flask2.ml,100);
  assert.ok(Math.abs(V.concentration(s)-n)<1e-8);
  return s;
}
function analyse(n){
  const s=prepare(n);
  assert.ok(V.act(s,'flask').message);
  assert.equal(V.spectrum(s),null);
  steps(s,'solvent cell cell reader cell');
  assert.ok(s.blank);assert.equal(s.cell,null);
  assert.ok(V.act(s,'solvent').message);
  steps(s,'flask cell cell');
  assert.equal(V.recorded(s),null);
  steps(s,'reader');
  assert.equal(V.recorded(s).peak.nm,432);
  assert.equal(V.recorded(s,405),null);
  assert.equal(s.glass.vessels.flask2.ml,98.8);
  const sum=[s.glass.vessels.flask2.solution,s.cell,...s.rinses].reduce((n,r)=>n+r.dissolved,0);
  assert.ok(Math.abs(sum-s.transfer)<1e-12);
  assert.ok(Math.abs(V.spectrum(s).c-n)<1e-8);
  return s;
}
test('VIS uses the measured net mass, solvent blank and actual mixed cell concentration',()=>{
  const s=V.create();
  assert.equal(V.act(s,'reader'),false);
  steps(s,'paper pan jar');
  for(const n of [0,NaN,50.5,75])assert.equal(V.act(s,'pan',n),false);
  const a=analyse(40),b=analyse(60);
  for(const led of [null,...V.leds]){
    const f=V.spectrum(a,led),g=V.spectrum(b,led);
    assert.ok(Math.abs(f.peak.value*1.5-g.peak.value)<1e-9);
    assert.equal(f.peak.nm,g.peak.nm);
    assert.equal(f.points.length,321);
  }
});
test('both excitation orders are allowed, and the same sample has distinct excitation, emission and absorption',()=>{
  for(const order of [[405,500],[500,405]]){
    const s=analyse(51);
    assert.ok(!V.submit(s,{}));
    for(const led of order)steps(s,led+' reader');
    const f=V.spectrum(s),l=V.spectrum(s,405),r=V.spectrum(s,500);
    assert.ok(f.a405>f.a500&&l.peak.value>r.peak.value);
    assert.equal(l.peak.nm,r.peak.nm);
    assert.ok(f.peak.nm!==r.peak.nm&&r.peak.nm>500);
    assert.equal(f.a405,f.points.find(p=>p.nm===405).value);
    assert.deepEqual(s.emissions,order);
    assert.ok(!V.submit(s,{abs:432,em:405,strong:405}));
    s.notes={abs:'432',em:'548',strong:'405',prediction:'compare'};
    assert.ok(V.submit(s,s.notes));
    const saved=V.restore(V.save(s));
    assert.deepEqual(saved.notes,s.notes);assert.ok(saved.complete);
    assert.deepEqual(saved.emissions,order);assert.equal(V.act(saved,'405'),false);
  }
});
test('only a valid log can resume or file a VIS run',()=>{
  const s=analyse(49);
  steps(s,'500 reader');
  const t=V.restore(V.save(s));
  assert.equal(t.phase,'compare');assert.deepEqual(t.emissions,[500]);
  assert.equal(V.restore('{"steps":[["reader",50]],"complete":true}'),null);
  assert.equal(V.restore('{"steps":[],"complete":true}'),null);
  assert.ok(V.submit(t,{abs:432,em:548,strong:405}));
});
