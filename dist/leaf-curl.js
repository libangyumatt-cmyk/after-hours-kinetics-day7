'use strict';
const LeafCurl=(()=>{
  const clamp=x=>Math.max(0,Math.min(1,x));
  // Cylindrical strip: the trailing section stays flat and the leading edge rolls.
  // A straight ruling from top to bottom keeps adjacent strips and the ink aligned.
  function bendPoint(x,y,w,direction,amount){
    const roll=amount;
    const reach=clamp(((direction>0?x/w:1-x/w)-.16)/.84);
    if(!reach||roll<.0001)return {x,y,lift:0,slope:0};
    const angle=reach*roll,radius=.84*w/roll;
    return {x:x+direction*radius*(Math.sin(angle)-angle),y,lift:radius*(1-Math.cos(angle)),slope:angle};
  }
  const flightCurl=(progress,start,returning)=>clamp(start*(1-progress)**2+
    (returning?1:.91)*Math.sin(Math.PI*clamp(progress))**1.15);
  let state=null;
  function clear(){
    if(!state)return;
    cancelAnimationFrame(state.frame);
    state.source.removeAttribute('data-curl-source');
    state.overlay.remove();
    state=null;
  }
  function begin(source){
    if(state?.source===source)return state;
    clear();
    const stage=source.closest('.stage');
    if(!stage||!source.classList.contains('desk-sheet')||!source.clientWidth||
      matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
    const width=source.offsetWidth,height=source.offsetHeight;
    const overlay=document.createElement('div');
    overlay.className='paper-curl';overlay.setAttribute('aria-hidden','true');overlay.inert=true;
    const style=getComputedStyle(source), base=source.cloneNode(true);
    base.classList.add('curl-copy');
    if(source.id==='archive-sheet')base.classList.add('curl-archive');
    for(const node of base.querySelectorAll('#folio-measure,.sr,.water-pen'))node.remove();
    for(const node of base.querySelectorAll('[id]'))node.removeAttribute('id');
    base.removeAttribute('id');base.removeAttribute('data-anchored');
    base.removeAttribute('data-lifted');base.removeAttribute('data-curl-source');
    base.inert=true;
    Object.assign(base.style,{visibility:'visible',top:'0px',right:'auto',bottom:'auto',width:width+'px',height:height+'px',
      background:style.backgroundColor==='rgba(0, 0, 0, 0)'?style.backgroundImage:style.background,
      borderRadius:style.borderRadius,color:style.color});
    const selected=Array.from(source.querySelectorAll(':scope > .desk-body:not([inert]) select'),node=>node.value);
    for(const [i,node] of Array.from(base.querySelectorAll('select')).entries()){
      if(selected[i]!==undefined)node.value=selected[i];
    }
    // Stroke clipping belongs to the live pen, not the moving snapshot.
    base.querySelectorAll('.ink-math[aria-hidden=true]').forEach(el=>el.style.removeProperty('clip-path'));
    const slices=[],n=width<360?9:13;
    let fragment=document.createDocumentFragment();
    for(let i=0;i<n;i++){
      const x=i*width/n,end=(i+1)*width/n;
      const strip=document.createElement('div'), copy=base.cloneNode(true), sheen=document.createElement('i');
      strip.className='curl-strip';sheen.className='curl-sheen';
      strip.style.width=(end-x+.55)+'px';strip.style.height=height+'px';copy.style.left=-x+'px';
      for(const [j,node] of Array.from(copy.querySelectorAll('select')).entries()){
        if(selected[j]!==undefined)node.value=selected[j];
      }
      strip.append(copy,sheen);fragment.append(strip);slices.push({strip,sheen,x,end});
    }
    overlay.append(fragment);stage.append(overlay);
    state={source,stage,overlay,width,height,slices,frame:0};
    return state;
  }
  const num=(n,fallback=0)=>Number.isFinite(parseFloat(n))?parseFloat(n):fallback;
  function draw(s,direction,amount){
    if(!s.source.isConnected||s.source.hidden){clear();return;}
    const st=getComputedStyle(s.source);
    const matrix=new DOMMatrixReadOnly(st.transform==='none'?undefined:st.transform);
    const [ox,oy]=st.transformOrigin.split(' ').map(num);
    const shift=st.translate.split(' ').map(num), rotate=num(st.rotate)*Math.PI/180,scale=num(st.scale,1);
    const cos=Math.cos(rotate)*scale,sin=Math.sin(rotate)*scale;
    const bx=s.source.offsetLeft+ox+(shift[0]||0),by=s.source.offsetTop+oy+(shift[1]||0);
    const project=(b)=>{
      const p=matrix.transformPoint({x:b.x-ox,y:b.y-oy,z:0,w:1});
      const z=b.lift, x=(p.x+direction*.09*z)/p.w,y=(p.y-.42*z)/p.w;
      return [bx+cos*x-sin*y,by+sin*x+cos*y];
    };
    // All strips meet on the same bent surface; subpixel overlap avoids hairlines.
    const top=[],bottom=[];
    for(const x of [...s.slices.map(p=>p.x),s.width]){
      top.push(project(bendPoint(x,0,s.width,direction,amount)));
      bottom.push(project(bendPoint(x,s.height,s.width,direction,amount)));
    }
    for(let i=0;i<s.slices.length;i++){
      const {strip,sheen,x,end}=s.slices[i],quad=[top[i],top[i+1],bottom[i+1],bottom[i]];
      const m=PaperProjection.matrix(quad,end-x,s.height);
      if(!m){clear();return;}
      strip.style.transform='matrix3d('+m.join(',')+')';
      const face=bendPoint((x+end)/2,s.height*.35,s.width,direction,amount);
      sheen.style.opacity=(face.slope*.32).toFixed(3);
    }
    s.overlay.style.setProperty('--curl-shadow',(3+amount*14)+'px');
    if(!s.source.hasAttribute('data-curl-source'))s.source.dataset.curlSource='';
  }
  function grip(source,dir,amount){
    if(amount<=.005){clear();return;}
    const s=begin(source);
    if(s)draw(s,dir,amount);
  }
  function follow(source,dir,animation,duration,start,onlySettle=false){
    const s=begin(source);
    if(!s)return;
    const tick=()=>{
      if(s!==state)return;
      const time=clamp((animation.currentTime??0)/duration);
      draw(s,dir,onlySettle?start*(1-time)**1.45:flightCurl(time,start,dir>0));
      if(s===state&&time<1)s.frame=requestAnimationFrame(tick);
    };
    tick();
  }
  return {bendPoint,flightCurl,grip,follow,clear};
})();
if(typeof module!=='undefined')module.exports=LeafCurl;
