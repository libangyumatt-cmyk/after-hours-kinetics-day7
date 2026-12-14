'use strict';
const InkMotion=(()=>{
  const clip=(x,top,bottom)=>'polygon(0 0,100% 0,100% '+top+'px,'+x+'px '+top+'px,'+x+'px '+bottom+'px,0 '+bottom+'px)';
  const smooth=x=>x*x*(3-2*x);
  const strokeTime=width=>Math.max(720,width/.086);
  const signal=()=>window.dispatchEvent(new Event('desk-pen'));
  const lowMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  let run=null;
  function controls(e,mode){
    const current=e.sheet.hasAttribute('data-inking');
    if(mode)e.sheet.dataset.inking='';else delete e.sheet.dataset.inking;
    if(current!==mode)signal();
  }
  function contact(e,touching){
    if(e.touching===touching)return;
    e.touching=touching;
    window.dispatchEvent(new CustomEvent('desk-ink-contact',{detail:touching}));
  }
  function penPause(e){
    contact(e,false);
    cancelAnimationFrame(e.frame);e.frame=0;e.pen?.remove();e.pen=null;
    controls(e,false);
  }
  function stop(){
    if(!run)return;
    const r=run;run=null;penPause(r);
    if(r.math.isConnected){r.math.style.clipPath=r.completed?'':'inset(0 100% 0 0)';}
  }
  function pen(doc){
    const el=doc.createElement('div');el.className='water-pen';el.setAttribute('aria-hidden','true');
    el.innerHTML='<i></i><span></span><b></b>';return el;
  }
  function bands(el){
    const out=[], rect=el.getBoundingClientRect(), line=parseFloat(getComputedStyle(el).lineHeight)||21;
    const walk=el.ownerDocument.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const range=el.ownerDocument.createRange();
    for(let n=walk.nextNode();n;n=walk.nextNode()){
      range.selectNodeContents(n);
      for(const r of range.getClientRects()){
        if(r.width<1)continue;
        const i=Math.max(0,Math.floor((r.top+r.height*.48-rect.top)/line));
        const left=Math.max(0,r.left-rect.left), end=Math.min(rect.width,r.right-rect.left+.5);
        const b=out[i];
        if(b){b.end=Math.max(b.end,end);b.left=Math.min(b.left,left);}
        else out[i]={left,end,top:i*line,bottom:Math.min(rect.height,(i+1)*line),baseline:i*line+line*.79};
      }
    }
    return {rect,rows:out.filter(Boolean)};
  }
  function write(work,math,done){
    if(run||!work||!math)return false;
    const sheet=work.closest('.desk-sheet'),e={sheet,work,math,frame:0,pen:null,touching:false,completed:false};
    const finish=()=>{
      e.completed=true;stop();done();
    };
    run=e;
    if(lowMotion()){finish();return true;}
    const restore=sheet.style.transform;sheet.style.transform='none';
    const base=work.getBoundingClientRect(), {rect,rows}=bands(math);
    sheet.style.transform=restore;
    if(!rows.length){finish();return true;}
    const width=e.sheet.clientWidth,ox=rect.left-base.left,oy=rect.top-base.top;

    e.pen=pen(e.sheet.ownerDocument);e.work.append(e.pen);controls(e,true);
    let index=0,start=null;
    const pose=(x,y,air=false,wiggle=0)=>{
      const a=-37+Math.sin(wiggle)*2;
      // Scale around the nib, after positioning it on the ink edge.
      e.pen.style.transform='translate('+(ox+x)+'px,'+(oy+y+wiggle-(air?5:0))+'px) rotate('+a+'deg) scale(1.26)';
      e.pen.classList.toggle('in-air',air);
    };
    function tick(now){
      if(e!==run)return;
      if(e.sheet.hidden||!math.isConnected){stop();return;}
      if(e.sheet.clientWidth!==width){finish();return;}
      if(start===null)start=now;
      const row=rows[index],elapsed=now-start,duration=strokeTime(row.end-row.left),p=Math.min(1,elapsed/duration);
      const x=row.left+(row.end-row.left)*p;
      contact(e,p<1);
      if(p<1){math.style.clipPath=clip(x,row.top,row.bottom);pose(x,row.baseline,false,Math.sin(elapsed*.054)*.40);}
      else{
        const next=rows[index+1];
        math.style.clipPath=clip(rect.width,row.top,row.bottom);
        if(!next){
          if(elapsed>=duration+230){finish();return;}
          pose(row.end,row.baseline,true);
        }else{
          const t=smooth(Math.min(1,(elapsed-duration)/310));
          pose(row.end+(next.left-row.end)*t,row.baseline+(next.baseline-row.baseline)*t,true);
          if(t===1){index++;start=now;}
        }
      }
      e.frame=requestAnimationFrame(tick);
    }
    e.frame=requestAnimationFrame(tick);return true;
  }
  return {write,stop,isWriting:()=>run!==null,strokeTime};
})();
if(typeof module!=='undefined')module.exports=InkMotion;
