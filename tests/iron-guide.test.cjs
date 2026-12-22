'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const I=require('../dist/iron-guide.js'),Fe=require('../dist/iron-lab.js');
const G=require('../dist/glassware.js'),V=require('../dist/vis-core.js');
const old=['pan','jar','flask','solvent','cell','reader','high','reader','426','flask','reader','vial','jar','oven','cooler','pan','pan',...Array(6).fill('write')];
const manual=['iron50','std5','iron50','std5','solvent','std5'];
const make=['std4','std1','std3','std2'],read=['std2','std4','std1','std3'];
const clicks=[...old.slice(0,3),...manual,...make,...old.slice(3,9),...read,...old.slice(9)];
function through(n=clicks.length,s=I.draft()){
  for(const id of clicks.slice(s.events.length,n))assert.ok(I.act(s,id),I.phase(s));
  return s;
}
test('Guided Iron uses real balance, aliquot and cell state, without touching Lab or Intro',()=>{
  const open=Fe.start(),intro=V.create(),baseline=JSON.stringify([open,intro]);
  const s=through(3),v=s.glass.vessels;
  assert.equal(s.net,.125);
  assert.equal(v.unknown50.solution.fePrep.b03Mass,s.net);
  assert.equal(v.unknown50.ml,50);
  assert.equal(v.iron50.solution.fePrep.grams,.963);
  assert.equal(I.act(s,'high'),false);
  assert.equal(I.act(s,'reader'),false);
  assert.equal(s.ironRun.readings.length,0);
  through(16,s);
  assert.equal(s.feBlank.diWater,true);
  assert.equal(s.feBlank.a,0);
  assert.equal(G.volume(v.cell),700);
  through(18,s);
  assert.equal(I.max(s),426);
  assert.equal(s.ironRun.readings.length,1);
  const before=I.save(s);
  assert.equal(I.act(s,'405'),false);
  assert.equal(I.act(s,'500'),false);
  assert.equal(I.save(s),before);
  through(25,s);
  assert.deepEqual(I.data(s).points.map(p=>p.a),[.144,.288,.461,.691,.921]);
  assert.deepEqual(s.ironRun.readings.map(row=>!!row.assisted),[false,true,true,true,true,false]);
  assert.ok(s.ironRun.readings.every(row=>row.wavelength===s.nm&&row.version===Fe.version));
  assert.equal(v.unknown50.ml,48.9);
  assert.equal(s.waste+G.volume(v.cell),7300);
  assert.equal(I.data(s).a,.651);
  assert.equal(I.latest(s).prep.b03Mass,.125);
  assert.equal(JSON.stringify([open,intro]),baseline);
});
test('A second portion of the same synthetic hydrate is measured in the oven and desiccator',()=>{
  const s=through(27),v=s.glass.vessels.dryVial,w=s.ironRun.weights;
  assert.equal(v.unknownIronSolid,.1);
  assert.equal(w.empty,G.specs.dryVial.mass);
  assert.equal(w.loaded,w.empty+.1);
  assert.equal(I.act(s,'cooler'),false);
  assert.equal(I.act(s,'write'),false);
  through(28,s);
  assert.equal(v.slot,'oven');
  assert.equal(v.drySeconds,Fe.limits.oven);assert.equal(v.coolSeconds,0);
  through(29,s);assert.equal(v.slot,'cooler');
  assert.equal(w.dry,undefined);
  through(30,s);assert.equal(v.slot,'pan');
  assert.equal(G.reading(s.glass).toFixed(4),w.dry.toFixed(4));
  assert.deepEqual(w.exposure,{oven:60,cooler:5});
  assert.equal(I.phase(s),'desk');
  assert.equal(Fe.result(s.ironRun).pass,true);
  const d=I.data(s),formula=Fe.complexMass+3*39.0983+3*18.015;
  assert.ok(Math.abs(d.moles*formula-s.net)<.0001);
  assert.ok(Math.abs((w.loaded-w.dry)*formula-.1*3*18.015)<1e-9);
  assert.ok(Math.abs(d.complex+d.water+d.rest-100)<1e-8);
  assert.ok(Math.abs(d.equivalent-39.0983)<.1);
  assert.ok(d.fit.b!==0&&d.fit.good);
  assert.equal(d.match,'K');
});
test('Guided Iron preserves drafts, desk lines and filed review without allowing skips or invented choices',()=>{
  let s=I.draft();
  s.notes.prediction='<example>';
  for(const id of clicks){
    assert.equal(I.submit(s,'K'),false);
    assert.ok(I.act(s,id));
    const saved=I.save(s);
    s=I.restore(saved);assert.equal(I.save(s),saved);
  }
  assert.equal(I.lines(s).length,6);
  assert.ok(!I.lines(s).flat().join(' ').includes('Potassium'));
  assert.equal(I.act(s,'write'),false);
  assert.equal(I.submit(s,'Na'),false);
  assert.equal(I.submit(s,'K'),true);
  const log=I.save(s);
  for(const [,phase] of I.checkpoints.slice(0,-1)){
    const review=I.restore(log,phase);
    assert.equal(review.events.at(-1).phase,phase);
    assert.equal(review.complete,false);
  }
  assert.equal(I.save(I.restore(log)),log);
  assert.equal(I.restore(log).notes.prediction,'<example>');
  assert.equal(I.restore('{"version":1,"ids":["oven"]}'),null);
  assert.equal(I.restore('{"version":1,"ids":["pan"],"choice":"K"}'),null);
  assert.equal(I.restore('bad'),null);
  assert.equal(I.draft().events.length,0);
});

test('Separate preparations transfer each stock volume once, then fill each to 10.00 mL',()=>{
  let s=through(3);
  for(const id of Object.keys(I.portions))assert.equal(s.glass.vessels[id].ml,0);
  through(4,s);assert.equal(s.tool.load.volume,800);
  assert.equal(I.act(s,'iron50'),false);
  through(5,s);assert.equal(s.glass.vessels.std5.ml,.8);
  through(7,s);assert.equal(s.glass.vessels.std5.ml,1.6);
  through(8,s);assert.equal(s.glass.vessels.std5.ml,10);
  assert.ok(!s.glass.vessels.std5.mixed);
  through(9,s);assert.ok(s.glass.vessels.std5.mixed);
  for(const id of make){
    assert.equal(I.act(s,'reader'),false);
    assert.ok(I.act(s,id));
    const saved=I.save(s);
    assert.equal(I.act(s,id),false);
    assert.equal(I.save(s),saved);
    s=I.restore(saved);
    assert.equal(s.ironRun.readings.length,0);
  }
  assert.equal(s.glass.vessels.iron50.ml,45.65);
  for(const [id,q] of Object.entries(I.portions)){
    const v=s.glass.vessels[id];
    assert.equal(v.ml,10);assert.ok(v.mixed);
    assert.equal(Math.round(v.solution.fePrep.portion),q);
    assert.equal(v.solution.fePrep.stock.batch,s.glass.vessels.iron50.solution.fePrep.batch);
  }
});
test('A selected scan alone consumes its aliquots and contributes to the common calibration',()=>{
  let s=through(19);
  for(const [i,id] of read.entries()){
    assert.equal(I.data(s).fit,undefined);
    assert.equal(I.data(s).points.length,i+1);
    assert.equal(I.act(s,'flask'),false);
    assert.equal(I.act(s,'std5'),false);
    const before=I.save(s),trial=structuredClone(s);
    assert.ok(I.act(trial,id));
    assert.equal(I.save(s),before);
    assert.equal(I.restore(before).ironRun.readings.length,i+1);
    s=I.restore(I.save(trial));
    assert.equal(s.glass.vessels[id].ml,8.9);
    assert.equal(I.latest(s).prep.id,id);
    assert.equal(I.latest(s).wavelength,s.nm);
    assert.equal(I.act(s,id),false);
    assert.equal(s.ironRun.readings.length,i+2);
  }
  assert.ok(I.data(s).fit.good);
  assert.equal(I.phase(s),'sample');
  assert.equal(I.restore(I.save(s),'read').ironRun.readings.length,5);
});
test('An archived v166 report retains supplied readings and original provenance',()=>{
  const saved=JSON.stringify({version:1,ids:old,notes:{reason:'old'},choice:'K'});
  const s=I.restore(saved);
  assert.ok(s.complete&&s.legacy);
  assert.equal(I.save(s),saved);
  assert.equal(s.ironRun.readings.filter(r=>r.provided).length,4);
  for(const [,phase] of I.priorChecks.slice(0,-1))assert.equal(I.restore(saved,phase).events.at(-1).phase,phase);
  assert.equal(I.restore(JSON.stringify({version:2,ids:old})),null);
  assert.equal(I.phase(I.restore(JSON.stringify({version:1,ids:old.slice(0,3)}))),'draw');
});
