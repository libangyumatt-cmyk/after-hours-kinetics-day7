const assert = require('node:assert/strict');
const test = require('node:test');
const createBench = require('../dist/bench-sequence.js');
const seq = require('../dist/terminal/sequence-core.js');
const review = require('../dist/book-review.js');

function acquire(bench, index) {
  bench.act('set-' + index);
  return bench.act('read');
}

test('adaptive run permits stopping after one observation and enforces remaining budget', () => {
  const bench = createBench(4, 123);
  acquire(bench, 0);
  assert.equal(bench.ready(), false);
  bench.act('dose');
  acquire(bench, 3);
  assert.equal(bench.ready(), false);
  acquire(bench, 0);
  assert.equal(bench.ready(), true);
  assert.match(bench.panel('timer'), /Reference/);
  acquire(bench, 3);
  acquire(bench, 0); // time passed
  acquire(bench, 4);
  acquire(bench, 3); // two-point read no longer fits
  assert.match(bench.panel('book'), /Remaining budget: 1/);
  assert.equal(bench.figures()[0].observed.length, 2);
  assert.equal(bench.figures()[1].actual, seq.observed(seq.trial(123), [0,3,4])[2].y);
});

test('staged run uses a single trial and the joint offset posterior after every acquisition', () => {
  const bench = createBench(5, 847);
  const readings = seq.observed(seq.trial(847), [0,0,4]);
  bench.act('dose');
  for (const [n, observation] of readings.entries()) {
    assert.equal(bench.ready(), false);
    const feedback = acquire(bench, observation.i);
    assert.ok(feedback.includes(observation.y.toFixed(3)));
    assert.ok(feedback.includes((100 * seq.posterior(readings.slice(0, n + 1)).pI).toFixed(1) + '%'));
  }
  assert.equal(bench.ready(), true);
  const [reaction, standard] = review.clean(bench.figures());
  assert.deepEqual(reaction.observed, readings.slice(0,2).map(o => [o.t, o.y]));
  assert.equal(standard.actual, readings[2].y);
  assert.deepEqual(createBench(5, 847).figures(), []);
});
