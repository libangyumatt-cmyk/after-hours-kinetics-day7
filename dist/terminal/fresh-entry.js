'use strict';
// History can revive an entire previous page, including its JavaScript state.
// Reload just those restored documents; in-page actions do not trigger this.
if ('scrollRestoration' in history) history.scrollRestoration='manual';
window.addEventListener('pageshow',event=>{
  if(event.persisted) window.location.reload();
});
