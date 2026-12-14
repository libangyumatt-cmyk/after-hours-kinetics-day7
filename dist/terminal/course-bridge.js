'use strict';
(()=>{
  if(window.parent===window)return;
  const query=new URLSearchParams(location.search);
  const launch=query.get('launch');
  if(!launch)return;
  const day=Number(document.documentElement.dataset.experiment);
  const files=['baseline.html','prediction.html','design.html','sequence.html','probability.html','branch.html','reversible.html','stress.html','snar.html'];
  const send=(type,data={})=>window.parent.postMessage({source:'after-hours-terminal',type,day,launch,...data},location.origin);
  window.CourseTerminal={
    finish(...summary){send('finish',{summary});},
    compare(review,...summary){send('finish',{summary,review});},
    curve(spec,from,to,...predict){
      return {...spec,series:predict.map(fn=>Array.from({length:49},(_,i)=>{
        const x=from+(to-from)*i/48;return [x,fn(x)];
      }))};
    }
  };
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[href]');
    if(!link)return;
    const raw=link.getAttribute('href');
    if(raw.startsWith('#'))return;
    const url=new URL(link.href);
    if(url.origin!==location.origin){link.target='_blank';link.rel='noopener noreferrer';return;}
    const file=url.pathname.split('/').at(-1);
    const target=files.indexOf(file)+1;
    if(target||raw==='./'||!file){event.preventDefault();send(target?'select':'calendar',target?{target}:{});}
  });
  send('ready');
})();
