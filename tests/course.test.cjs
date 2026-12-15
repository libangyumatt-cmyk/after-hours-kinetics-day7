const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const C=require('../dist/course-core.js');

test('only the current Guided experiment offers camera shortcuts, never a focused overlay or Lab',()=>{
  const bench=['room','prep','rack','vials','probe'];
  const desk=['room','desk'], bonus=['room','terminal'];
  const expected={1:bench,2:desk,3:bench,4:bench,5:desk,6:bench,7:bench,8:bonus,9:bonus};
  for(const {id} of C.days){
    assert.deepEqual(C.cameraViews(id),expected[id],'Day '+id);
    assert.deepEqual(C.cameraViews(id,{free:true}),[]);
    assert.deepEqual(C.cameraViews(id,{overlay:true}),[]);
  }
  assert.deepEqual(C.cameraViews(0),[]);
});

test('every numbered or bonus day maps to a working, independent terminal document',()=>{
  assert.deepEqual(C.days.map(d=>d.id),[1,2,3,4,5,6,7,8,9]);
  for(const d of C.days){
    assert.equal(C.fromFile(d.file),d.id);
    assert.ok(d.goal&&d.task&&d.notes.length===2);
    const location=path.join(__dirname,'../dist/terminal',d.file);
    const html=fs.readFileSync(location,'utf8');
    assert.ok(html.includes('data-experiment="'+d.id+'"'));
    assert.ok(html.includes('course-bridge.js'));
    for(const m of html.matchAll(/(?:<script[^>]*src|<link[^>]*href)="([^"]+)"/g)){
      if(!m[1].includes('://'))assert.ok(fs.existsSync(path.join(path.dirname(location),m[1].split('?')[0])),m[1]);
    }
  }
});
test('completed days are marked and their latest review survives reload without changing other days',()=>{
  const now=new Date('2026-12-13T08:00:00Z');
  const a=C.record({},1,['First conclusion.'],now);
  const b=C.record(a,7,['Physical bench finished.'],now);
  const c=C.record(b,1,['Updated   evidence.'],now);
  assert.deepEqual(C.load(JSON.stringify(c)),c);
  assert.equal(a[1].summary[0],'First conclusion.');
  assert.equal(c[1].summary[0],'Updated evidence.');
  assert.equal(c[7].summary[0],'Physical bench finished.');
  assert.ok(!c[2]);assert.deepEqual(C.load('{'),{});
  assert.equal(C.record(c,99,['Invalid day.'],now),c);
});

test('home opens the free room and Guided links retain their destinations',()=>{
  for(const search of ['', '?utm_source=test','?mode=lab']){
    assert.deepEqual(C.entry(search),{day:C.get(1),view:'room',free:true});
  }
  for(const search of ['?guided','?mode=guided','?day=', '?day=0', '?day=wrong', '?day=10']){
    assert.deepEqual(C.entry(search),{day:C.get(1),view:'calendar'});
  }
  for(const day of C.days){
    assert.deepEqual(C.entry('?day='+day.id),{day,view:[2,5].includes(day.id)?'desk':'room'});
  }
});
