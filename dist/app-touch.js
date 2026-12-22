// WebKit may ignore viewport scale limits. Cancel only native magnification,
// leaving touch, pointer and click delivery (including two-finger play) intact.
(() => {
  const blockZoom = event => {
    if (event.cancelable) event.preventDefault();
  };
  for (const type of ['gesturestart', 'gesturechange']) {
    document.addEventListener(type, blockZoom, { passive: false });
  }
  document.addEventListener('dblclick', event => {
    if (!event.target.closest('input, textarea, select, [contenteditable]')) blockZoom(event);
  });
})();
