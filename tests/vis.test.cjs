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

test('a v130 filed archive rebuilds each checkpoint with only its recorded LED',()=>{
  const s=analyse(48);
  steps(s,'500 reader');
  s.notes={abs:'432',em:'548',strong:'405'};
  assert.ok(V.submit(s,s.notes));
  const old=JSON.parse(V.save(s));delete old.recreate;
  const archive=V.restore(JSON.stringify(old)),before=V.save(archive);
  for(const [index,phase] of ['lift','pipette','rinse','excite','compare'].entries()){
    const {run,queue}=V.review(archive,index);
    for(const e of queue)assert.equal(V.act(run,e.id,e.ticks),true);
    assert.equal(run.phase,phase);
    assert.deepEqual(run.emissions,index===4?[500]:[]);
    assert.equal(V.save(archive),before);
  }
  assert.equal(V.review(V.create(),0),null);
});
function recreate(ticks,volume,led){
  const s=V.create(true);
  steps(s,'paper pan pan jar');
  assert.equal(V.act(s,'pan'),false);
  steps(s,'scoop',ticks);assert.equal(s.glass.solid,0);
  steps(s,'pan pan cup');
  assert.equal(s.transfer,ticks/10000);
  steps(s,'solvent',50000);
  steps(s,'rod flask');
  assert.equal(V.act(s,'solvent'),false);
  assert.equal(V.act(s,'top',102000),false);
  assert.ok(V.act(s,'below').message);
  steps(s,'top',volume);
  const label=V.position(volume/1000);
  assert.ok(V.act(s,label==='above'?'below':'above').message);
  steps(s,label+' flask pip solvent cell cell reader cell pip flask cell cell reader '+led);
  assert.equal(V.assess(s),null);
  steps(s,'reader');
  return s;
}
test('independent challenge checks observed volume, measured mass and recorded spectra for either LED',()=>{
  for(const led of V.leds){
    const a=recreate(45,99800,led),b=recreate(55,100200,led);
    for(const run of [a,b]){
      assert.ok(V.assess(run).pass);
      assert.ok(V.assess(V.restore(V.save(run))).pass);
      assert.equal(V.review(run,0),null);
      assert.ok(Math.abs(V.recorded(run).c-run.transfer*1e6/run.volume)<1e-8);
    }
    assert.equal(V.assess(recreate(44,100000,led)).pass,false);
    const c=recreate(45,100201,led);
    assert.equal(V.assess(c).pass,false);
    assert.ok(V.recorded(c,led).peak.value<V.recorded(a,led).peak.value);
    a.blank=false;assert.equal(V.assess(a).pass,false);
  }
});
test('manual scoop depth and continuous filling do not snap to the nominal values',()=>{
  assert.equal(V.scoopTicks(10,390),0);
  assert.notEqual(V.scoopTicks(-75,390),V.scoopTicks(-80,390));
  const s=V.create(true);s.phase='fill';s.glass.vessels.flask2.ml=96;
  assert.ok(V.volumeAt(s,5000)<100&&V.volumeAt(s,6000)>100);
  assert.equal(V.volumeAt(s,50000),G.specs.flask2.capacity);
});

test('legacy in-progress and passing recreations retain sample and grade',()=>{
  for(const run of [V.create(true),V.create(true),recreate(48,100007,405)]){
    if(!run.events.length)steps(run,'paper pan pan jar scoop pan');
    const log=JSON.parse(V.save(run));delete log.setup;
    const migrated=V.restore(JSON.stringify(log));

    assert.equal(migrated.phase,run.phase);
    assert.deepEqual(migrated.glass,run.glass);
    assert.deepEqual(V.assess(migrated),V.assess(run));
  }
});
