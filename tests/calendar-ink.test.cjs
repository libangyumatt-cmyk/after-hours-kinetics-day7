'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const ink=require('../dist/calendar-ink');

test('the second stroke waits for the first to finish and the pen lift',()=>{
  assert.deepEqual(ink.progress(0),[0,0]);
  assert.ok(ink.progress(400)[0]>0);
  assert.deepEqual(ink.progress(600),[1,0]);
  const underway=ink.progress(820);
  assert.ok(underway[0]===1&&underway[1]>0&&underway[1]<1);
  assert.deepEqual(ink.progress(ink.duration),[1,1]);
  assert.match(ink.svg(),/aria-hidden="true"/);
});

test('canvas uses a smooth prefix of the same curves at every reveal fraction',()=>{
  for(const curve of ink.strokes){
    assert.deepEqual(ink.prefix(curve,0),[curve.a,curve.a,curve.a]);
    assert.deepEqual(ink.prefix(curve,1),[curve.a,curve.b,curve.c]);
    assert.deepEqual(ink.prefix(curve,.5)[2],curve.a.map((a,i)=>(a+2*curve.b[i]+curve.c[i])/4));
  }
});

test('the wall waits until in view, restarts if interrupted, and plays only once',()=>{
  const wall=ink.track();
  assert.deepEqual(wall.pending(),[]);
  wall.queue(3);wall.view(false,1000);wall.queue(3);
  assert.deepEqual(wall.pending(),[[3,null]]);
  wall.view(true,2000);wall.view(true,2200);
  assert.deepEqual(wall.pending(),[[3,2000]]);
  wall.view(false,2400);
  assert.deepEqual(wall.pending(),[[3,null]]);
  wall.view(true,3000);wall.view(false,4100);wall.view(true,4300);
  assert.deepEqual(wall.pending(),[]);
  wall.queue(7);wall.view(true,6400,true);
  assert.deepEqual(wall.pending(),[],'reduced motion shows completed marks immediately');
});

test('the bound leaves cover each original day once and only show live dates',()=>{
  const course=require('../dist/course-core');
  assert.deepEqual(ink.pages[0].days,course.days.map(d=>d.id));
  assert.deepEqual(ink.pages.map(p=>p.title),['Kinetics Lab','CHEM M2LA','Lab Safety']);
  assert.equal(ink.paged,true);
  assert.deepEqual(ink.pages[1].days,[ink.vis.id,ink.iron.id,ink.clock.id,ink.chl.id]);
  assert.deepEqual(ink.pages[2].days,ink.safety.map(d=>d.id));
  const cells=ink.layout(0);
  assert.equal(cells.length,9);
  assert.equal(new Set(cells.map(c=>c.x)).size,3);
  assert.equal(new Set(cells.map(c=>c.y)).size,3);
  const wall=ink.binding(1);
  for(const id of [8,9,1]){
    wall.enter(id);
    for(const to of [-1,0,3])assert.equal(wall.flip(to,0,true),false);
    assert.deepEqual(wall.state(),{index:0,turn:null});
    assert.ok(wall.flip(1,0,true));wall.settle();
    wall.enter(ink.vis.id);assert.equal(wall.state().index,1);
  }
  for(const [i,p] of ink.pages.entries()){
    const cells=ink.layout(i);
    assert.deepEqual(cells.map(c=>c.id),p.days);
    for(const a of cells){
      assert.equal(ink.pageOf(a.id),i);
      assert.ok(a.x>0&&a.y>=200&&a.x+a.w<=960&&a.y+a.h<750);
      for(const b of cells)if(b!==a)assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
    }
  }
});

const twoLeaves=[{days:[1,2,3,4,5,6,7]},{days:[8,9]}];

test('flips never select an experiment, overlap or outlive a return to the wall',()=>{
  const wall=ink.binding(9,twoLeaves);
  for(const n of [1,2,-1,NaN,.5])assert.equal(wall.flip(n,0,true),false);
  assert.ok(wall.flip(0,100,true));
  assert.deepEqual(wall.state(),{index:0,turn:{from:1,to:0,start:100}});
  assert.equal(wall.flip(1,101,true),false);
  wall.enter(9);
  assert.deepEqual(wall.state(),{index:1,turn:null});
  assert.ok(wall.flip(0,200,false));
  assert.deepEqual(wall.state(),{index:0,turn:null});
  assert.ok(wall.flip(1,500,true));wall.settle();
  assert.deepEqual(wall.state(),{index:1,turn:null});
  wall.enter(6);assert.equal(wall.state().index,0);
});

test('binding flexes across the leaf and stows the full sheet behind the rings',()=>{
  assert.equal(ink.bend(0,0).angle,0);
  assert.equal(ink.bend(0,0).over,0);
  assert.ok(ink.bend(.4,0).curve>.4);
  assert.ok(ink.bend(.35,-.5).twist<ink.bend(.35,.5).twist);
  assert.ok(Math.abs(ink.bend(1,0).over-1)<1e-6);
});

test('a queued completion waits for its own paper, including after a turn',()=>{
  const marks=ink.track();
  marks.queue(1);marks.queue(9);marks.view(true,0,false,twoLeaves[0].days);
  assert.deepEqual(marks.pending(),[[1,0],[9,null]]);
  marks.view(true,1200,false,[]);assert.deepEqual(marks.pending(),[[9,null]]);
  marks.view(true,1800,false,twoLeaves[1].days);assert.deepEqual(marks.pending(),[[9,1800]]);
});
