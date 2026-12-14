'use strict';
const CalendarInk=(()=>{
  const delay=255, first=300, lift=95, second=325;
  const duration=delay+first+lift+second;
  // Slightly different arcs and weights make the cross look drawn rather than stamped.
  const strokes=[
    {a:[23,25],b:[72,64],c:[116,100],width:7},
    {a:[123,22],b:[76,55],c:[20,101],width:6}
  ];
  const fraction=t=>Math.max(0,Math.min(1,t));
  const ease=t=>t*t*(3-2*t);
  function progress(elapsed){
    return [ease(fraction((elapsed-delay)/first)),ease(fraction((elapsed-delay-first-lift)/second))];
  }
  const blend=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*t);
  function prefix({a,b,c},t){
    const lead=blend(a,b,t);
    return [a,lead,blend(lead,blend(b,c,t),t)];
  }
  function track(){
    const queued=new Map();
    return {
      queue(id){if(!queued.has(id))queued.set(id,null);},
      view(visible,now,reduced=false){
        for(const [id,start] of queued){
          if(reduced||start!==null&&now-start>=duration)queued.delete(id);
          else if(visible&&start===null)queued.set(id,now);
          else if(!visible&&start!==null)queued.set(id,null);
        }
      },
      pending:()=>Array.from(queued.entries())
    };
  }
  const svg=()=>'<svg class="calendar-ink" viewBox="0 0 145 122" aria-hidden="true" focusable="false">'+strokes.map(s=>
    '<path d="M '+s.a.join(' ')+' Q '+s.b.join(' ')+' '+s.c.join(' ')+'" pathLength="1" stroke-width="'+s.width+'"/>').join('')+'</svg>';
  return {progress,prefix,strokes,duration,track,svg};
})();
if(typeof module!=='undefined')module.exports=CalendarInk;
