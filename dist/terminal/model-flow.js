'use strict';

(() => {
  // Model animations illustrate candidate structure only. They never use the
  // case parameters, hidden identity, or observations of the experimental run.
  const toggle = document.getElementById('flow-toggle');
  const flows = document.getElementById('model-flows');
  toggle.addEventListener('click', () => {
    const running = flows.classList.toggle('flow-playing');
    flows.classList.add('flow-started');
    toggle.textContent = running ? 'Pause animation' : 'Play animation';
  });
})();
