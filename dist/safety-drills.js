'use strict';
const SafetyDrills=(()=>{
  const O=SafetyObserve, KEY='after-hours/safety-observer/v1';
  const stage=document.getElementById('stage'),viewport=document.getElementById('viewport');
  const ui=document.createElement('section');
  ui.id='safety-drill';ui.setAttribute('aria-labelledby','safety-title');ui.hidden=true;
  ui.innerHTML='<header><div><p id="safety-serial"></p><h2 id="safety-title"></h2><p id="safety-intro"></p></div><button type="button" data-close>Back to calendar</button></header><div class="safety-foot"><p id="safety-status" role="status"></p><div class="safety-actions"><button type="button" data-start>Start observation</button><button type="button" data-flag hidden>Mark observation</button><button type="button" data-uv hidden aria-pressed="false">UV lamp</button><button type="button" data-check hidden></button><button type="button" data-alt hidden></button><button type="button" data-clear hidden>Clear empty crate</button><button type="button" data-review hidden>Debrief</button></div></div><section id="safety-review" aria-labelledby="safety-review-title" hidden><div class="review-head"><div><p>DEBRIEF</p><h3 id="safety-review-title" tabindex="-1">What happened</h3></div><button type="button" data-watch>Back to lab</button></div><div id="safety-review-list"></div><button type="button" data-restart>New observation</button><small>Practice only. Follow your course’s procedures and your TA’s directions in a real lab.</small></section>';
  stage.append(ui);
  const q=s=>ui.querySelector(s),status=q('#safety-status'),review=q('#safety-review'),reviewButton=q('[data-review]'),start=q('[data-start]'),mark=q('[data-flag]'),uv=q('[data-uv]'),check=q('[data-check]'),clear=q('[data-clear]'),alt=q('[data-alt]');
  const practice={
    201:{intro:'Follow R-03. Then use a simulated UV lamp to trace what its gripper touched.',next:'Switch on UV, then tap a glowing surface near you.',button:'Inspect nearby surface'},
    202:{intro:'Watch R-03 at the hood. Then check what the airflow fault changed.',next:'Inspect the alarm monitor or look at the airflow near the sash.',button:'Check airflow monitor'},
    203:{intro:'Watch how R-03 handles an unidentified bottle. The training liquids are fictional.',next:'Stay back. Inspect the tray from where you stand.',button:'Inspect tray from here',key:'spill'},
    206:{intro:'Watch R-03 set up a glass vessel. Then look for the source of the leak.',next:'Use the inspection light, or tap the vessel in the tray.',button:'Use inspection light',key:'crack'},
    207:{intro:'Follow a routine delivery to the exit. Then compare the route before and after clearing it.',next:'Check the walking route at the door.',button:'Check exit route',key:'crate'},
    208:{intro:'Watch R-03 switch off the heating plate. Compare its surface with a tile that was never heated.',next:'Use the simulated thermal scanner on both surfaces without touching them.',button:'Scan hot plate',key:'heater',alternate:'Scan reference tile',altKey:'tile'},
    210:{intro:'Watch an inert splash land on bare R-03, then repeat the same splash with a coat and goggles.',next:'8 marks reached the shell. Run the same splash with PPE.',button:'Repeat with PPE'},
    211:{intro:'Practice locating the eyewash and safety shower inside Room 03.',next:'Walk toward the green station on the rear wall. Tap the eyewash paddle and the shower pull handle.',button:'Use eyewash',key:'eyewash',alternate:'Use shower',altKey:'shower'},
    209:{intro:'Watch where R-03 stages a sealed practice sample. Read the labels before deciding where it belongs.',next:'Read the sample label and compare it with the receiving stations. No liquid is transferred.',button:'Read sample label',key:'sample',alternate:'Check station B',altKey:'receiver'}
  };
  let done=[];try{const saved=JSON.parse(localStorage.getItem(KEY));if(Array.isArray(saved))done=saved.filter(id=>O.script(id).length>0);}catch{}
  let id,run,active,reviewed,notify,onClose,raf,last,viewer,visible,stamp;
  const redraw=()=>window.dispatchEvent(new Event('after-hours-safety'));
  const fallback=()=>stage.classList.contains('no-3d')||!!stage.querySelector('canvas[hidden]');
  function markDone(){
    if(!done.includes(id)){done.push(id);try{localStorage.setItem(KEY,JSON.stringify(done));}catch{}notify?.();}
  }
  function sync(){
    const s=run.snapshot();
    start.hidden=active||s.done;
    start.disabled=fallback();start.textContent=id===211?'Start station practice':'Start observation';
    mark.hidden=id!==204||!active||s.done;
    uv.hidden=id!==201||!s.done;uv.setAttribute('aria-pressed',String(s.uv));uv.textContent=s.uv?'UV on':'UV lamp';
    check.hidden=!practice[id]||!s.done||id===210&&s.ppeProtected;
    if(id===211)check.hidden=!s.done||!nearFixture('eyewash');
    check.textContent=practice[id]?.button??'';
    alt.hidden=!s.done||!practice[id]?.alternate||id===211&&!nearFixture('shower');
    alt.textContent=practice[id]?.alternate??'';
    clear.hidden=id!==207||s.routeCheck!==1;
    reviewButton.hidden=!s.done||(id===210?!s.ppeProtected:(id!==204&&!s.checked.length)||(id===207&&s.routeCheck!==2)||([208,209,211].includes(id)&&s.checked.length<2));
  }
  function stop(){active=false;last=0;cancelAnimationFrame(raf);sync();}
  function tick(now){
    if(!active||ui.hidden)return;
    if(fallback()){stop();status.textContent='This observation needs the 3D room. Reload to try again.';return;}
    let dt=last&&!document.hidden?Math.min(.60,(now-last)/1000):0;last=now;
    while(dt>0){const slice=Math.min(.15,dt);run.tick(slice,viewer,visible);dt-=slice;}
    redraw();
    if(run.snapshot().done){
      const s=run.snapshot();stop();status.textContent=(id===210&&s.ppeProtected?'Same 8 drops: 7 landed on the coat or goggles, 1 still reached the shell. Simulation only.':practice[id]?.next)??'R-03 has finished. Open the debrief when you’re ready.';redraw();return;
    }
    raf=requestAnimationFrame(tick);
  }
  function begin(){
    if(ui.hidden||active||fallback())return;
    active=true;last=0;status.textContent=id===204?'':id===211?'Find the green station on the rear wall.':'R-03 is working. Follow from a clear spot.';sync();if(id===204)mark.focus({preventScroll:true});raf=requestAnimationFrame(tick);
  }
  function flag(){
    if(!active||id!==204)return;
    if(run.tag()){status.textContent='Observation noted.';clearTimeout(stamp);stamp=setTimeout(()=>{if(active)status.textContent='';},1300);}
  }
  function nearFixture(key){
    return !!viewer&&!!window.SafetyDrills3D?.nearEmergencyFixture?.(viewer[0],viewer[1],key);
  }
  function inspect(key){
    if(id===211&&!nearFixture(key))return;
    const line=id===211?run.fixture(key):run.inspect(key);
    if(line){status.textContent=line;sync();redraw();}
  }
  function checkNearby(){
    if(id===210){if(run.repeatProtected()){begin();redraw();}return;}
    if(id===201){
      if(!run.snapshot().uv){status.textContent='Turn on the UV lamp first.';return;}
      const near=window.SafetyDrills3D.nearTrace;
      if(!near){status.textContent='Move closer and point the lamp at the tray, notebook or door handle.';return;}
      inspect(near);
    }else inspect(practice[id]?.key??'monitor');
  }
  function renderReview(){
    const host=q('#safety-review-list');host.replaceChildren();
    for(const e of run.findings()){
      const card=document.createElement('article'),meta=document.createElement('small'),title=document.createElement('h4'),why=document.createElement('p');
      card.dataset.hazard=String(e.hazard);meta.textContent=id===204?e.result:'Training takeaway';
      title.textContent=e.title;why.textContent=e.why;card.append(meta,title,why);host.append(card);
    }
        if(id===201){const p=document.createElement('p');p.textContent='The glow is from a simulated fluorescent tracer. UV does not reveal every real contaminant.';host.prepend(p);}
    if(id===211){const using=run.snapshot().rinse;if(using)run.fixture(using);}
    review.hidden=false;reviewed=true;markDone();redraw();q('#safety-review-title').focus();
  }
  function close(){
    if(ui.hidden)return;
    stop();clearTimeout(stamp);ui.hidden=true;review.hidden=true;onClose?.();redraw();
  }
  function reset(){
    if(run)stop();
    run=O.live(id);active=reviewed=false;last=0;viewer=null;visible=false;window.SafetyDrills3D.nearTrace=null;
    clearTimeout(stamp);review.hidden=true;status.textContent='';sync();
    if(fallback())status.textContent='This observation needs the 3D room. Reload to try again.';
    window.dispatchEvent(new Event('after-hours-safety-reset'));redraw();
  }
  ui.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.hasAttribute('data-close'))close();
    else if(b.hasAttribute('data-start'))begin();
    else if(b.hasAttribute('data-flag'))flag();
    else if(b.hasAttribute('data-uv')){run.toggleUV();status.textContent=run.snapshot().uv?'Sweep the lamp across a surface R-03 touched.':'UV lamp switched off.';sync();redraw();}
    else if(b.hasAttribute('data-check'))checkNearby();
    else if(b.hasAttribute('data-alt'))inspect(practice[id]?.altKey);
    else if(b.hasAttribute('data-clear')&&run.clearRoute()){status.textContent='The empty crate is moved aside. The marked exit route is clear.';sync();redraw();}
    else if(b.hasAttribute('data-restart')){reset();start.focus();}
    else if(b.hasAttribute('data-review'))renderReview();
    else if(b.hasAttribute('data-watch')){review.hidden=true;reviewButton.focus();}
  });
  window.addEventListener('keydown',e=>{
    if(ui.hidden||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){
      e.preventDefault();if(!review.hidden){review.hidden=true;reviewButton.focus();}else close();
    }else if(id===204&&e.key.toLowerCase()==='m'&&!e.repeat&&review.hidden){e.preventDefault();flag();}
  });
  function open(which,onComplete,exit){
    if(!O.script(which).length||!ui.hidden)return;
    id=which;notify=onComplete;onClose=exit;
    const info=CalendarInk.safety.find(d=>d.id===id);
    q('#safety-title').textContent=info.title;
    q('#safety-intro').textContent=(practice[id]?.intro??'Walk with R-03 and mark unsafe actions.')+' Drag to look; move with the joystick or WASD.';
    q('#safety-serial').textContent=id===204?'LAB SAFETY / FULL SHIFT':'LAB SAFETY / R-03';
    ui.hidden=false;reset();requestAnimationFrame(()=>start.focus({preventScroll:true}));
  }
  new MutationObserver(()=>{
    if(!ui.hidden&&viewport.dataset.scene!=='safety'){stop();ui.hidden=true;review.hidden=true;}
  }).observe(viewport,{attributeFilter:['data-scene']});
  window.SafetyDrills3D={
    act(action){if(ui.hidden||!review.hidden)return;if(action==='observe')flag();else inspect(action);},
    nearTrace:null,
    nearEmergencyFixture:null,
    witness(x,z,inFrame){
      const oldEye=id===211&&nearFixture('eyewash'),oldShower=id===211&&nearFixture('shower');
      viewer=[x,z];visible=inFrame;
      if(id===211&&run?.snapshot().done&&(oldEye!==nearFixture('eyewash')||oldShower!==nearFixture('shower')))sync();
    },
    snapshot:()=>ui.hidden?null:{...run.snapshot(),active,reviewed}
  };
  return {open,completed:id=>done.includes(id),active:()=>!ui.hidden};
})();
