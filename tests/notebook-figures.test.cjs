const test=require('node:test');
const assert=require('node:assert/strict');
const Course=require('../dist/course-core.js'), Figures=require('../dist/notebook-figures.js');

test('every calendar day has its own bounded, labeled field-book figure',()=>{
  const titles=new Set();
  for(const day of Course.days){
    const f=Figures.get(day.id);
    assert.ok(f.title&&f.caption&&f.svg);
    assert.ok(f.height>0&&f.height<=150);
    assert.ok(!f.svg.includes('NaN'));
    assert.ok(!titles.has(f.title));
    titles.add(f.title);
  }
  assert.equal(Figures.get(99),null);
  assert.match(Figures.get(1).svg,/0\.449/);
  assert.equal((Figures.get(1).svg.match(/<polyline/g)??[]).length,1);
  assert.equal((Figures.get(7).svg.match(/<polyline/g)??[]).length,2);
});

test('Day 7 shows rising concentrations from the same B+ recipe without exposing the hidden model',()=>{
  const c=Figures.daySevenConcentration;
  for(const model of [0,1]){
    assert.equal(c(model,0),0);
    assert.ok(c(model,.1)<c(model,2));
    assert.ok(c(model,2)<c(model,8));
    assert.ok(c(model,8)<1.2);
  }
  assert.ok(c(0,2)>c(1,2));
  assert.ok(Math.abs(c(0,100)-c(1,100))<1e-8);
});
