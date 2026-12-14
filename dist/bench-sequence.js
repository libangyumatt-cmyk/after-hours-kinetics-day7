'use strict';

function createSequenceBench(day, seed = Math.floor(Math.random() * 2 ** 32)) {
  const model = typeof module === 'undefined' ? Seq : require('./terminal/sequence-core.js');
  const review = typeof module === 'undefined' ? BookReview : require('./book-review.js');
  const staged = Number(day) === 5;
  const trial = model.trial(seed);
  const plan = [];
  let dosed = false, selected = null;
  const choices = ['Model I · closed', 'Model II · open', 'Insufficient evidence'];
  const pct = n => (100 * n).toFixed(1) + '%';
  const data = () => model.observed(trial, plan);
  const available = () => staged ? [0, 0, 4].slice(plan.length, plan.length + 1) : model.available(plan);
  const ready = () => staged ? plan.length === 3 : plan.length > 0;
  const button = (action, label) => '<button type="button" data-exp="' + action + '">' + label + '</button>';
  const label = i => model.actions[i].t === null ? 'Reference · 0.400' : 'A at t = ' + model.actions[i].t;
  const belief = observations => {
    const p = model.posterior(observations).pI;
    return 'Model I ' + pct(p) + ' · Model II ' + pct(1 - p);
  };
  const history = () => {
    const observations = data();
    return '<ol>' + observations.map((o, j) => '<li>' + label(o.i) + ' · ' +
      o.y.toFixed(3) + ' · ' + belief(observations.slice(0, j + 1)) + '</li>').join('') + '</ol>';
  };
  function interpretation() {
    if (!staged || !plan.length) return '';
    if (plan.length === 1) return 'The likelihood of this reading weights each rate candidate. The two rate weights for each mechanism add to its posterior.';
    if (plan.length === 2) return 'The repeat reduces independent scatter. The two readings still share one unknown zero offset.';
    return 'The reference is known to be 0.400. Its discrepancy helps estimate the common offset and changes how both reaction readings weigh the models.';
  }
  function panel(part,includeMeasurements=true) {
    const budget = staged ? 'Acquisitions: ' + plan.length + ' / 3.' :
      'Remaining budget: ' + (model.budget - model.costs(plan)) + ' / 6 points.';
    const intro = '<p>' + budget + '</p>';
    if (part === 'rack') return intro + (dosed ? '<p>B added at t = 5. Set the timer for the next acquisition.</p>' :
      '<p>The tube contains A. Add the scheduled B pulse to test the closed and open mechanisms.</p>' + button('dose', 'Add 0.40 B at t = 5'));
    if (part === 'book') return intro + '<p>Each candidate starts with a 25% prior: closed or open, slow or fast. All readings in this run share one instrument offset.</p>' +
      (includeMeasurements?(plan.length ? history() + '<p>' + interpretation() + '</p>' : '<p>No readings yet. Start at the tube rack.</p>'):'') +
      (ready() && !staged ? '<p>Stop here and submit, or use the timer to select another measurement.</p>' : '');
    if (!dosed) return intro + '<p>First add the B pulse at the rack.</p>';
    if (part === 'timer') {
      const options = available();
      if (!options.length) return intro + '<p>Measurements complete. Record a conclusion in the notebook.</p>';
      return intro + '<p>Choose the next acquisition, then use the probe.' +
        (!staged && ready() ? ' You may also stop and submit your conclusion now.' : '') + '</p>' +
        options.map(i => button('set-' + i, label(i) + (staged ? '' : ' · ' + model.actions[i].cost + ' pt'))).join('') +
        (selected === null ? '' : '<p>Selected: ' + label(selected) + '.</p>');
    }
    if (part === 'probe') return intro + (selected === null ? '<p>Select a measurement at the timer.</p>' :
      button('read', 'Measure ' + label(selected))) + history();
    return intro;
  }
  function act(action) {
    if (action === 'dose' && !dosed) {
      dosed = true;
      return 'Added 0.40 B at t = 5. Choose the first acquisition at the timer.';
    }
    if (dosed && /^set-[0-4]$/.test(action)) {
      const i = Number(action.slice(4));
      if (available().includes(i)) {
        selected = i;
        return label(i) + ' selected. Use the probe to collect the reading.';
      }
    }
    if (action === 'read' && dosed && selected !== null && available().includes(selected)) {
      plan.push(selected);
      selected = null;
      const readings = data(), last = readings.at(-1);
      return label(last.i) + ': ' + last.y.toFixed(3) + '. ' + belief(readings) + '. ' + interpretation();
    }
    return 'Use the rack, timer and probe for the next available measurement.';
  }
  function figures() {
    if (!ready()) return [];
    const observations = data();
    const sample = {
      title: 'Your A readings after the B pulse', picker: 'Reaction tube', labels: ['Model I · closed', 'Model II · open'],
      x: 'Reaction time (a.u.)', y: '[A] (a.u.)',
      series: [0, 1].map(m => review.line(5, 14, t => model.expected({model: m, k: trial.h.k}, t))),
      observed: observations.filter(o => o.t !== null).map(o => [o.t, o.y]),
      note: 'Both curves use the run rate k = ' + trial.h.k + ' and a 0.40 B pulse at t = 5. Raw readings include the shared offset.'
    };
    const ref = observations.find(o => o.t === null);
    return ref ? [sample, {title: 'Known reference', picker: 'Reference vial', labels: sample.labels,
      x: 'Concentration (a.u.)', y: 'Reference', bands: [[.4,.4],[.4,.4]], actual: ref.y,
      note: 'Both mechanisms predict the same known standard. This reading informs the shared instrument offset.'}] : [sample];
  }
  function summary(choice) {
    const readings = data();
    return ['Conclusion: ' + choice + '. ' + belief(readings) + '.',
      readings.map((o,i) => label(o.i) + ' = ' + o.y.toFixed(3) + ' (I: ' + pct(model.posterior(readings.slice(0,i+1)).pI) + ')').join(' · '),
      (staged ? 'One reading, a repeat and a reference.' : model.costs(plan) + ' of 6 points used.') + ' All readings shared one instrument offset.'];
  }
  const desk=()=>({dosed, selected, readings:data().map(({t,y})=>({t,y}))});
  const measurements=()=>{
    const readings=data();
    return readings.map((row,i)=>({age:row.t,value:row.y,pI:model.posterior(readings.slice(0,i+1)).pI}));
  };
  return {desk,replayState:()=>({dosed,count:plan.length,selected:selected!==null,next:available()[0]}),panel, act, ready, summary, figures, choices,measurements,planState:()=>({available:available()}),display:()=>{
    const readings=data(), last=readings.at(-1);
    return {age:dosed?Math.max(5,...readings.map(o=>o.t??0)):0,readings:last?[[last.t===null?'REFERENCE':'[A]',last.y]]:[]};
  }};
}
if (typeof module !== 'undefined') module.exports = createSequenceBench;
