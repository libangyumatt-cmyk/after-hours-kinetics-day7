const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../dist/pigment-guide.js'),C=require('../dist/pigments.js');
test('guided chlorophyll | actions produce five serial reads before extraction, independent of the shared bench',()=>{
  let s=G.draft();
  assert.equal(G.submit(s),false);
  assert.equal(G.act(s,'cup'),false);
  for(let i=0;i<27;i++){
    const [part,p,,,id]=G.step(s);
    const prev=G.save(s);
    if(p==='led'||p==='layer'){
      assert.equal(G.act(s,p==='led'?'green':'lower'),false);
      assert.equal(G.save(s),prev);
    }
    const count=s.chlRun.spectra.length;
    assert.ok(G.act(s,id),p);
    if(p.startsWith('serial')){
      assert.equal(s.chlRun.spectra.length,count+1);
      const row=s.chlRun.spectra.at(-1);
      assert.equal(row.ppm,C.levels[+p.at(-1)+1]);assert.equal(row.nm,676);
    }
    assert.equal(s.events[i].part,part);
    const restored=G.restore(G.save(s));
    assert.deepEqual(restored,s);
    s=restored;
  }
  assert.equal(G.step(s)[1],'report');
  assert.ok(C.result(s.chlRun).pass);
  const standard=s.chlRun.spectra.filter(e=>e.led&&e.label==='Standard');
  assert.deepEqual(standard.map(e=>e.ppm),C.levels);
  assert.equal(s.chlRun.plates[0].bands.length,5);
  assert.ok(C.curve(s.chlRun)>4&&C.curve(s.chlRun)<5);
  s.notes={peak:'405',mixture:'several'};
  assert.equal(G.submit(s),false);
  s.notes.peak='676';assert.ok(G.submit(s));assert.equal(G.submit(s),false);
  const saved=G.save(s);
  assert.ok(G.restore(saved).complete);
  for(const [,phase] of G.checks.slice(0,-1)){
    const i=s.events.findIndex(e=>e.p===phase);
    const review=G.restore(saved,i);
    assert.ok(G.act(review,s.events[i].id));
    assert.deepEqual(review.events,s.events.slice(0,i+1));
  }
  assert.equal(G.restore(saved.replace('"cell"','"skip"')),null);
  assert.equal(G.restore('{"version":1,"ids":["cup"]}'),null);
});
test('Part C collects once, tares empty paper, weighs only leaves, then moves the same portion into the bowl',()=>{
  const Glass=require('../dist/glassware.js');
  let s=G.draft();
  const advance=()=>{assert.ok(G.act(s,G.step(s)[4]));s=G.restore(G.save(s));};
  while(G.step(s)[1]!=='collect')advance();
  assert.ok(G.collecting({run:s}));
  assert.equal(G.act(s,'mortar'),false);
  advance();assert.equal(s.bag.leaves,3);assert.equal(G.act(s,'bag'),false);
  advance();assert.equal(Glass.reading(s.glass),.4);
  advance();assert.equal(Glass.reading(s.glass),0);
  advance();assert.equal(Glass.reading(s.glass),3);assert.deepEqual(s.chlRun.weighings,[3]);
  assert.equal(s.bag.leaves,0);assert.equal(s.glass.vessels.mortar.leaves,undefined);
  advance();assert.equal(s.glass.solid,0);assert.equal(s.glass.vessels.mortar.leaves,3);
  assert.equal(s.glass.vessels.mortar.ground,undefined);
  advance();assert.equal(s.glass.vessels.mortar.ground,120);
});
test('v174 drafts before extraction get collection, old ground and filed records retain only their actual history',()=>{
  const s=G.draft();
  while(G.step(s)[1]!=='report')assert.ok(G.act(s,G.step(s)[4]));
  s.notes={peak:'676',mixture:'several'};assert.ok(G.submit(s));
  const ids=s.events.filter(e=>!['collect','paper','tare','weigh','tipLeaves'].includes(e.p)).map(e=>e.id);
  const old=JSON.stringify({version:1,ids,notes:s.notes,complete:true});
  const loaded=G.restore(old);
  assert.equal(loaded.complete,true);assert.equal(loaded.events.length,22);
  assert.equal(G.checkpoints(loaded).length,7);
  assert.ok(!loaded.bag);assert.equal(G.step(loaded)[1],'report');
  assert.equal(G.step(G.restore(old,13))[1],'grind');
  assert.equal(G.step(G.restore(JSON.stringify({version:1,ids:ids.slice(0,13)})))[1],'collect');
  const partial=G.restore(JSON.stringify({version:1,ids:ids.slice(0,14)}));
  assert.equal(G.step(partial)[1],'filter');
  assert.deepEqual(G.restore(G.save(partial)),partial);
  assert.deepEqual(loaded.chlRun.spectra,s.chlRun.spectra);
});
