'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const I=require('../dist/clock-guide'),C=require('../dist/clock-lab');
test('A–D use distinct indicators and a real blank, one observed trial at a time',()=>{
  let s=I.draft();
  assert.equal(I.act(s,'cup'),false);
  assert.equal(I.submit(s),false);
  for(const id of ['rod','starch','left','iodine','vitamin','lamp','cell']){
    assert.ok(I.act(s,id));assert.equal(I.act(s,id),false);
  }
  assert.equal(s.clockRun.blanks.length,1);
  assert.equal(I.act(s,'other'),false);
  assert.equal(s.clockRun.spectra.length,0);
  for(const id of ['led','cup','iodine','vitamin','cup2','cup1','cup3']){
    s=I.restore(I.save(s));assert.ok(I.act(s,id));assert.equal(I.act(s,id),false);
  }
  const [a,b,c]=s.clockRun.spectra;
  assert.ok(a.height>b.height&&c.height>b.height&&c.led===405);
  assert.ok(s.times[1]<s.times[2]&&s.times[2]<s.times[3]);
  assert.equal(I.act(s,'starch'),false);
  assert.ok(I.act(s,'soap'));assert.ok(I.act(s,'right'));
  assert.equal(s.A,C.period(I.mix('A')));assert.equal(s.D,C.period(I.mix('D')));
  assert.equal(I.mix('D').starch,undefined);
  s.notes={trial:'1',signal:'light'};assert.equal(I.submit(s),false);
  s.notes.trial='3';assert.ok(I.submit(s));assert.deepEqual(I.restore(I.save(s)),s);
  assert.equal(I.restore(I.save(s),8).clockRun.spectra.length,0);
  assert.ok(!I.restore('{"version":1,"ids":["led"]}'));
});
