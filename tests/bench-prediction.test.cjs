const test = require('node:test');
const assert = require('node:assert/strict');
const create = require('../dist/bench-prediction.js');
const review = require('../dist/book-review.js');

test('worksheet parameters stay locked and exact predictions never become observations', () => {
  const bench = create();
  bench.act('prepare', {half:'4', age:'1'});
  bench.act('time');
  bench.act('read-a');
  bench.act('predict', {prediction:''});
  assert.match(bench.panel('book'), /Record prediction/);
  bench.act('predict', {prediction:'.84'});
  bench.act('prepare', {half:'1', age:'4'});
  bench.act('time');
  bench.act('read-b');
  assert.equal(bench.ready(), false);
  bench.act('read-a');
  bench.act('routes', {one:'.524', two:'.175'});
  assert.equal(bench.ready(), true);
  const [tube, routes] = review.clean(bench.figures());
  assert.deepEqual(tube.observed, []);
  assert.equal(bench.desk().age, 1);
  assert.ok(Math.abs(bench.display().readings.find(([label])=>label==='[A]')[1] - Math.pow(.5,.25)) < 1e-12);
  assert.deepEqual(routes.observed, []);
  assert.match(bench.summary(0)[1], /Both match/);
  assert.deepEqual(create().figures(), []);
});
