// Graphics cost and room lighting are independent user choices.
export const qualityKey='after-hours-graphics-quality';
export const qualityMode=value=>value==='low'?'low':'high';

export function readQuality(){
  try{return qualityMode(localStorage.getItem(qualityKey));}catch{return 'high';}
}

export function pixelRatio(mode,dpr,portrait,lowered){
  // Leave the existing automatic fallback in place. Low remains cheaper
  // even when High has already dropped its resolution on a slow device.
  const cap=mode==='low'?(portrait?.70:.68):lowered?.87:portrait?1.16:1.25;
  return Math.min(dpr||1,cap);
}

export function configureGraphics(field,detail,renderer,shadow,resize,initial=readQuality()){
  let mode=initial;
  const coarse=matchMedia('(pointer: coarse)').matches;
  function apply(){
    const high=mode==='high';
    detail.setHigh(high);
    const pixels=high?(coarse?1024:1536):(coarse?384:768);
    shadow.mapSize.set(pixels,pixels);
    // Three creates the cached target lazily. Changing mapSize alone leaves
    // the previous attachment allocated after the first frame.
    shadow.map?.setSize(pixels,pixels);
    renderer.shadowMap.needsUpdate=true;
    for(const radio of field.elements)radio.checked=radio.value===mode;
  }
  field.addEventListener('change',event=>{
    const next=qualityMode(event.target.value);
    if(next===mode)return;
    mode=next;
    try{localStorage.setItem(qualityKey,mode);}catch{}
    apply();resize();
  });
  apply();field.disabled=false;
  return (portrait,lowered)=>pixelRatio(mode,window.devicePixelRatio,portrait,lowered);
}
