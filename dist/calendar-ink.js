'use strict';
const CalendarInk=(()=>{
  const vis={id:101,short:'VIS Spectroscopy',title:'Intro to VIS Spectroscopy',
    goal:'Use an absorption spectrum to choose a fluorescence excitation wavelength.'};
  const pages=[
    {title:'Kinetics Lab',tab:'KIN',days:[1,2,3,4,5,6,7,8,9]},
    {title:'CHEM M2LA',tab:'VIS',days:[vis.id]}
  ];
  const paged=pages.length>1;
  const pageOf=(id,leaves=pages)=>Math.max(0,leaves.findIndex(p=>p.days.includes(id)));
  const turnMs=760;
  function binding(day,leaves=pages){
    let index=pageOf(day,leaves),turn=null;
    return {
      state:()=>({index,turn}),
      enter(id){index=pageOf(id,leaves);turn=null;},
      flip(to,now,animate){
        if(turn||!Number.isInteger(to)||!leaves[to]||to===index)return false;
        if(animate)turn={from:index,to,start:now};
        index=to;return true;
      },
      settle(){turn=null;}
    };
  }
  // Coordinates in the printed leaf's 960 × 910 drawing space.
  function layout(index){
    const ids=pages[index].days;
    return ids.map((id,i)=>ids.length<=2?
      {id,x:50+438*i,y:220,w:ids.length===1?860:422,h:500}:
      {id,x:48+292*(i%3),y:203+186*Math.floor(i/3),w:280,h:170});
  }
  // Integrate each column of a bound sheet from its top edge. The free
  // corner leads, then the turned length slips over the top binding.
  function bend(p,x){
    const lift=Math.min(1,p/.73),angle=Math.PI*lift*lift*(3-2*lift);
    const slip=Math.max(0,(p-.57)/.43),over=slip*slip*(3-2*slip);
    const flex=Math.sin(angle);
    return {angle,over,curve:flex*(.77+.2*x),twist:flex*.16*x};
  }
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
      view(visible,now,reduced=false,ids){
        for(const [id,start] of queued){
          const onPaper=visible&&(!ids||ids.includes(id));
          if(reduced||start!==null&&now-start>=duration)queued.delete(id);
          else if(onPaper&&start===null)queued.set(id,now);
          else if(!onPaper&&start!==null)queued.set(id,null);
        }
      },
      pending:()=>Array.from(queued.entries())
    };
  }
  const svg=()=>'<svg class="calendar-ink" viewBox="0 0 145 122" aria-hidden="true" focusable="false">'+strokes.map(s=>
    '<path d="M '+s.a.join(' ')+' Q '+s.b.join(' ')+' '+s.c.join(' ')+'" pathLength="1" stroke-width="'+s.width+'"/>').join('')+'</svg>';
  return {vis,progress,prefix,strokes,duration,track,svg,pages,paged,pageOf,binding,layout,turnMs,bend};
})();
if(typeof module!=='undefined')module.exports=CalendarInk;
