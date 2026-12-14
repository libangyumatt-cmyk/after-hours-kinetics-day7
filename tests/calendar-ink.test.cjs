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
