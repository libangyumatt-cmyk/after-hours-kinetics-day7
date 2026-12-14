'use strict';

function createPredictionBench() {
  const model = typeof module === 'undefined' ? PredictionLab : require('./terminal/prediction-core.js');
  const review = typeof module === 'undefined' ? BookReview : require('./book-review.js');
  const choices = ['The same A curve permits different B yields.', 'The same A curve determines one B yield.'];
  const format = value => value.toFixed(3);
  const control = (action, label) => '<button type="button" data-exp="' + action + '">' + label + '</button>';
  const options = (list, value) => list.map(x => '<option' + (x === value ? ' selected' : '') + '>' + x + '</option>').join('');
  const input = (name, label) => '<label>' + label + ' <input type="number" name="' + name + '" min="0" max="1" step="any" inputmode="decimal"></label>';
  const fraction = value => value != null && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 1;

  let half = 2, age = 2, prediction, timed = false, routes, worked = false, workedRoutes = false;
  const measured = {};
  const bothRead = () => measured.a !== undefined && measured.b !== undefined;
  const setup = () => 'Closed A → B tube: [A]₀ = 1, [B]₀ = 0. Half-life ' + half + ', target age ' + age + ' (arbitrary units).';
  const log = () => Object.entries(measured).map(([key, value]) => '[' + key.toUpperCase() + '] = ' + format(value)).join(', ');
  function panel(part) {
    if (part === 'rack') {
      if (prediction !== undefined) return '<p>' + setup() + ' Prediction recorded.</p>';
      return '<p>Prepare a first-order conversion at the rack.</p><label>Half-life <select name="half">' +
        options(model.halfTimes, half) + '</select></label><label>Target sampling age <select name="age">' +
        options(model.sampleTimes, age) + '</select></label>' + control('prepare', 'Set tube conditions');
    }
    if (part === 'timer') return '<p>' + setup() + '</p>' + (prediction === undefined ?
      '<p>Record your A prediction in the notebook first.</p>' : timed ? '<p>Sample held at age ' + age + '.</p>' : control('time', 'Advance to target age and hold'));
    if (part === 'probe') return timed ? '<p>Held aliquot at age ' + age + '.</p><p>' + log() + '</p>' +
      ['a','b'].filter(key => measured[key] === undefined).map(key => control('read-' + key, 'Measure ' + key.toUpperCase())).join('') :
      '<p>Use the notebook to record a prediction, then advance the timer.</p>';
    let html = '<p>' + setup() + '</p>';
    if (prediction === undefined) return html + '<p>You may adjust the half-life and target age at the rack. Use k = ln(2)/half-life and [A] = exp(−kt).</p>' +
      input('prediction', 'Predicted [A] at the target age') + control('predict', 'Record prediction');
    html += '<p>Predicted [A] = ' + format(prediction) + '. ' + (timed ? 'Use the probe to measure A and B.' : 'Advance the timer to the target age.') + '</p>';
    if (log()) html += '<p>Probe record: ' + log() + '.</p>';
    if (!bothRead()) return html;
    html += '<p>Two proposed schemes start from [A]₀ = 1 and send A to B or D. At t = 2, predict [B] for each. Rate constants (to B, to D): I (0.45, 0.15), II (0.15, 0.45).</p>';
    return html + (routes ? '<p>Recorded B predictions: I ' + format(routes[0]) + ', II ' + format(routes[1]) + '.</p>' :
      input('one', 'Scheme I [B]') + input('two', 'Scheme II [B]') + control('routes', 'Record branching predictions'));
  }
  function act(action, values = {}) {
    if(action==='work'&&model.halfTimes.includes(Number(values.half??half))&&model.sampleTimes.includes(Number(values.age??age))){
      half=Number(values.half??half);age=Number(values.age??age);
      const answer=model.split(model.toRate(half),0,age);
      measured.a=answer.a;measured.b=answer.b;timed=true;worked=true;
      return 'Wrote the model calculation for [A] and [B].';
    }
    if(action==='work-routes'&&bothRead()){
      routes=model.answer().map(o=>o.b);workedRoutes=true;
      return 'Wrote the B yields for both branching schemes.';
    }
    if (action === 'prepare' && prediction === undefined && model.halfTimes.includes(Number(values.half)) && model.sampleTimes.includes(Number(values.age))) {
      half = Number(values.half); age = Number(values.age);
      return setup();
    }
    if (action === 'predict' && prediction === undefined) {
      if (!fraction(values.prediction)) return 'Enter a concentration from 0 to 1.';
      prediction = Number(values.prediction);
      return 'Prediction recorded before checking the result.';
    }
    if (action === 'time' && prediction !== undefined) {
      timed = true;
      return 'Evaluate the model at age ' + age + '.';
    }
    if (timed && ['read-a', 'read-b'].includes(action)) {
      const key = action.slice(-1);
      measured[key] = model.split(model.toRate(half), 0, age)[key];
      return 'Calculated ' + log() + '.';
    }
    if (action === 'revise' && routes) {routes=undefined;return 'Revise either branch prediction.';}
    if (action === 'routes' && bothRead() && !routes) {
      if (!fraction(values.one) || !fraction(values.two)) return 'Enter both B predictions from 0 to 1.';
      routes = [Number(values.one), Number(values.two)];
      return 'Branching predictions recorded. Submit your interpretation.';
    }
    return 'Check the next step in your notebook.';
  }
  function figures() {
    if (!routes) return [];
    return [{
      title: 'Closed A → B tube', labels: ['A', 'B'], x: 'Time (a.u.)', y: 'Concentration (a.u.)',
      series: ['a','b'].map(key => review.line(0, Math.max(6, age), t => model.split(model.toRate(half), 0, t)[key])),
      observed: [], note: setup() + ' Exact model check: ' + log() + '. No instrument was used.'
    }, {
      title: 'Branching predictions for B', labels: ['Scheme I', 'Scheme II'], x: 'Time (a.u.)', y: '[B] (a.u.)',
      series: model.routeCases.map(([kB,kD]) => review.line(0, 6, t => model.split(kB, kD, t).b)),
      observed: [], note: 'Both schemes consume A at the same rate. This branching exercise contains predictions only.'
    }];
  }
  function summary(choice) {
    if (!routes) return [];
    const answer = model.answer().map(o => o.b);
    const correct = routes.every((v,i) => Math.abs(v-answer[i]) <= .005);
    if(worked)return ['Half-life '+half+', age '+age+': the rate law gives '+log()+'. No instrument reading.',
      'At t = 2 the branching calculations give [B] = '+routes.map(format).join(' and ')+'. Both schemes lose A at the same rate.',
      'Conclusion: '+(choices[choice]??choice)];
    return ['Half-life ' + half + ', age ' + age + ': predicted A ' + format(prediction) + ', calculated ' + log() + '.',
      'B predictions I/II: ' + routes.map(format).join(' / ') + '. Calculated: ' + answer.map(format).join(' / ') + '. ' + (correct ? 'Both match.' : 'Check the fraction of consumed A routed to B.'),
      'Conclusion: ' + (choices[choice] ?? choice) + ' Both schemes have total loss rate 0.60 but different fractions routed to B.'];
  }
  const desk=()=>({half,age,calculated:bothRead(),routesWorked:workedRoutes});
  return {desk,replayState:()=>({predicted:prediction!==undefined,timed,channels:Object.keys(measured),worked,workedRoutes}),panel, act, ready: () => Boolean(routes), summary, figures, choices,
    display: () => ({age: timed ? age : 0, readings: Object.entries(measured).map(([key,y]) => ['[' + key.toUpperCase() + ']',y])})};
}
if (typeof module !== 'undefined') module.exports = createPredictionBench;
