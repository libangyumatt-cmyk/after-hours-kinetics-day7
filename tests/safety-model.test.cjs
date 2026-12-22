const {test}=require('node:test'), assert=require('node:assert/strict');
const M=require('../dist/safety-model');
const trace=(...actions)=>actions.reduce(M.contact,M.newTrace());
test('glove trace reveals and retains the first contaminated surface after washing',()=>{
  const s=trace('bench','book','gloves','door');
  assert.deepEqual(s.seen,['book']);
  assert.deepEqual(s.trail.filter(e=>e.transfer).map(e=>e.object),['book']);
  assert.ok(M.ready(s));assert.ok(!M.safeTrace(s));
});
test('a dry route only completes after a clean touch following glove removal',()=>{
  assert.ok(!M.safeTrace(trace('book','bench','gloves')));
  assert.ok(M.safeTrace(trace('bench','gloves','book','door')));
  assert.deepEqual(trace('bench','book','door').seen,['book','door']);
  assert.deepEqual(trace('bench','book','gloves','book','door').seen,['book','door']);
});
test('hood response does not simulate an alarm reset',()=>{
  const original={};
  assert.ok(!M.respond(202,original,'ta').finished);
  assert.ok(!M.respond(202,original,'bench').finished);
  const stopped=M.respond(202,original,'stop');
  assert.ok(stopped.stopped);
  const done=M.respond(202,stopped,'ta');assert.ok(done.finished);
  assert.equal(M.respond(202,done,'bench'),done);
});
test('unlabeled vial stays unused and is reported after inspection',()=>{
  assert.ok(!M.respond(203,{},'use').finished);
  assert.ok(!M.respond(203,{},'ta').finished);
  assert.ok(M.respond(203,M.respond(203,{},'vial'),'ta').finished);
});
test('replay retains whether the learner wore gloves at each contact',()=>{
  assert.deepEqual(trace('bench','gloves','book').trail.map(e=>e.gloved),[true,false,false]);
});
