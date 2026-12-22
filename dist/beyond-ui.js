'use strict';
window.BeyondBench=(()=>{
  const {lessons,create,key,saved,chapterKey,joins,progress}=BeyondModel,stage=document.getElementById('stage');
  let done=new Set(),finished=new Set(),run=null,exit,captured,context=null,scene=null;
  try{done=saved(localStorage);finished=saved(localStorage,chapterKey);}catch{}
  function status(id){
    const slot=Object.keys(joins).find(n=>joins[n]===id);
    return progress(id,!!slot&&SafetyDrills.completed(+slot),done,finished);
  }
  const menu=document.createElement('dialog');menu.id='beyond-menu';
  menu.setAttribute('aria-labelledby','beyond-name');document.body.append(menu);
  menu.innerHTML='<header><div><small>SAFE &nbsp; / &nbsp; BUILDING PRACTICE</small><h2 id="beyond-name">Beyond the Bench</h2></div><button data-back>Calendar</button></header><p>Three more drills in the teaching building.</p><div class="beyond-grid"></div><details><summary>Shortcuts to four chapters on SAFE</summary><div class="beyond-grid"></div></details><p>Fictional practice site. Use your own building’s posted plan and local emergency procedures in real life.</p>';
  const panel=document.createElement('section');panel.hidden=true;panel.id='beyond';
  panel.innerHTML=`<header><div><small id="b-place"></small><h2 id="b-title"></h2></div><button data-act="restart" aria-label="Restart drill">Restart</button><button data-act="leave">Calendar</button></header>
    <div id="b-aim" hidden></div>
    <div id="b-turn"><button aria-label="Turn left" data-act="left">↶</button><button aria-label="Turn right" data-act="right">↷</button></div>
    <footer><p id="b-message" role="status"></p><div id="b-options"></div></footer>
    <section id="b-paper" hidden tabindex="-1" aria-labelledby="b-heading"><small id="b-kicker"></small><h3 id="b-heading"></h3><div id="b-copy"></div><div id="b-buttons"></div></section>`;
  stage.append(panel);
  const q=name=>panel.querySelector('#b-'+name);
  const redraw=()=>window.dispatchEvent(new Event('after-hours-safety'));
  const write=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
  function controls(node,rows){
    const signature=JSON.stringify(rows);
    if(node.dataset.buttons===signature)return;
    node.dataset.buttons=signature;
    node.replaceChildren(...rows.map(([id,text])=>{
      const b=document.createElement('button');b.type='button';b.dataset.act=id;b.textContent=text;
      if(id==='uv')b.setAttribute('aria-pressed',String(run.s.uv));
      return b;
    }));
  }
  function paper(kicker,heading,rows,buttons){
    const body=q('copy');body.replaceChildren();
    for(const [a,b] of rows){
      const line=document.createElement('p'),strong=document.createElement('strong');
      strong.textContent=a;line.append(strong,document.createTextNode(b));body.append(line);
    }
    write(q('kicker'),kicker);write(q('heading'),heading);controls(q('buttons'),buttons);
    q('paper').hidden=false;q('paper').scrollTop=0;q('paper').focus({preventScroll:true});
    scene?.stop();redraw();
  }
  function sync(p,action){
    if(!run)return;
    const {s}=run;
    if(s.id==='response'){
      q('aim').hidden=s.phase!=='aim';
      panel.toggleAttribute('data-spraying',s.spraying);
      if(s.phase!=='aim')inputs?.clear();
      if(s.practiced&&!practiceKnown){
        practiceKnown=true;
        try{localStorage.setItem(BeyondModel.practiceKey,'1');}catch{}
      }
    }
    if(s.review){
      if(captured===run)return;
      inputs?.dispose();inputs=null;captured=run;
      if(s.retired){
        paper('FIRE RESPONSE  /  PRACTICE ENDED',s.title,[...s.log,['Real alarms',s.review]],[['restart','Restart'],['leave','Back to SAFE']]);
        return;
      }
      let failed=false;
      try{
        for(const other of saved(localStorage,chapterKey))finished.add(other);
        finished.add(s.id);localStorage.setItem(chapterKey,JSON.stringify([...finished]));
        for(const other of saved(localStorage))done.add(other);
        done.add(s.id);localStorage.setItem(key,JSON.stringify([...done]));
      }catch{finished.add(s.id);failed=true;}
      paper('DEBRIEF  /  '+(failed?'SESSION ONLY':'COMPLETE'),s.title,[...s.log,['Before next time',s.review]],[['restart','Replay'],['leave','Back to SAFE']]);
      return;
    }
    context=action;
    if(s.id!=='response')write(q('place'),(s.alarm&&!s.final?'ALARM DRILL':s.id==='exit'?'ROUTE PRACTICE':'SAFE')+'  /  '+(p.y<-.4?'01':'02'));
    write(q('title'),s.title);
    let message=s.message;
    const options=[];
    if(s.id==='response'){
      const step=s.phase==='aim'?'  •  '+s.count+' / '+s.lanes.length:'';
      if(s.phase==='aim'&&s.readyToSpray){
        message=touchUI.matches?
          '3  Squeeze • Hold Spray and slide, or aim with a second finger.':
          '3  Squeeze • Hold the mouse button or Space and sweep.';
      }
      write(q('place'),(s.practice?'PASS  /  PRACTICE':'CASE  /  '+(s.round+1)+' OF 4')+step);
      if(s.phase==='pin'){
        options.push(['pin','Pull pin']);
        if(!s.practice)options.push(['change','Change']);
        else if(s.practiced)options.push(['skip','Skip practice']);
      }
      if(s.phase==='aim')options.push(['spray','Hold Spray']);
      if(s.phase==='resolved')options.push(['advance',s.practice?'Start cases':'Next case']);
      options.push(['evacuate','Exit & report']);
    }else if(action)options.push(['use',action.label]);
    if(s.phase==='blocked')options.push(['practice','Practice on 01']);
    if(s.phase==='splash'&&s.eye&&!s.rinse&&!(p.z>5.31))options.push(['practice','Try the station first']);
    if(s.phase==='locate'&&p.z>5.4&&p.z<8.25&&p.x>1.95&&p.x<4.95)options.push(['cases','Start cases here']);
    if(['inspect','pull','desk','compare'].includes(s.phase))options.push(['uv',s.uv?'UV on':'UV wand']);
    if(s.phase==='compare')options.push(['again','Try prevention']);
    if(s.phase==='decision')options.push(['stop','Call stop'],['allow','Let R-03 pass']);
    if(s.phase==='missed')options.push(['retry','Try again']);
    if(s.phase==='water'&&s.contact>=1.2)options.push(s.eye?['next','New case here']:['finish','End simulation']);
    if(s.phase==='withheld')options.push(['finish','Debrief']);
    write(q('message'),message);
    controls(q('options'),options);
    q('message').parentElement.hidden=!s.message&&!options.length;
  }
  const touchUI=matchMedia('(pointer: coarse)');
  let practiceKnown=false,inputs;
  // The scene owns the coordinate transform. The two captures are independent
  // so a thumb can stay on Spray while another finger steers the sight.
  function practiceInput(session){
    const {s,act,aim}=session,zone=q('aim');
    const controller=new AbortController();
    const listen=(el,type,fn)=>el.addEventListener(type,fn,{capture:true,signal:controller.signal});
    const active=()=>s.phase==='aim'&&!document.hidden&&!document.querySelector('dialog[open]');
    let steering=null,trigger=null,keyboard=false,origin;
    function pressure(){
      if(s.phase==='aim')act(active()&&(keyboard||trigger!==null)?'spray':'release');
      redraw();
    }
    function stop(){
      keyboard=false;trigger=steering=origin=null;pressure();
    }
    function direct(e,continuous=true){
      const r=zone.getBoundingClientRect();
      const point=scene.point(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
      if(point)aim(point.x,point.y,continuous);
    }
    function down(e){
      if(!active()||e.button!==0)return;
      const handle=e.target.closest('[data-act=spray]');
      const sight=e.target===zone;
      if(!handle&&!sight)return;
      const id=e.pointerId;
      if((handle&&trigger!==null)||(sight&&steering!==null))return;
      e.preventDefault();
      (handle||zone).setPointerCapture(id);
      if(sight){
        steering=id;direct(e,false);
        if(e.pointerType==='mouse'&&trigger===null)trigger=id;
      }else{
        trigger=id;origin={left:e.clientX,top:e.clientY,x:s.x,y:s.y};
      }
      pressure();
    }
    function move(e){
      if(!active())return;
      const id=e.pointerId;
      if(id===steering||(steering===null&&e.target===zone&&e.pointerType==='mouse')){
        direct(e);
      }else if(id===trigger&&origin&&steering===null){
        // Single-thumb fallback. Drag on the held button after setting aim.
        const scale=1.94/Math.min(zone.clientWidth,zone.clientHeight);
        const dx=e.clientX-origin.left,dy=e.clientY-origin.top;
        if(Math.hypot(dx,dy)<4)return;
        aim(origin.x+dx*scale,origin.y-dy*scale);
      }else return;
      pressure();
    }
    function up(e){
      if(e.pointerId!==trigger&&e.pointerId!==steering)return;
      if(e.type==='pointercancel'){stop();return;}
      if(e.pointerId===steering){
        steering=null;origin=null;
      }
      if(e.pointerId===trigger){trigger=null;origin=null;}
      pressure();
    }
    listen(panel,'pointerdown',down);listen(panel,'pointermove',move);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(window,type,up);
    listen(window,'blur',stop);listen(window,'pagehide',stop);
    listen(document,'visibilitychange',stop);
    listen(window,'keydown',e=>{
      if(!active()||e.ctrlKey||e.altKey||e.metaKey)return;
      if(e.code==='Space'&&!e.target.closest('button:not([data-act=spray])')){
        e.preventDefault();keyboard=true;pressure();
      }else if(e.key.startsWith('Arrow')){
        e.preventDefault();e.stopPropagation();
        aim(s.x+.045*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),
          s.y+.045*((e.key==='ArrowUp')-(e.key==='ArrowDown')));
        pressure();
      }
    });
    listen(window,'keyup',e=>{
      if(e.code==='Space'&&keyboard){keyboard=false;pressure();}
    });
    const dialogs=new MutationObserver(()=>{if(!active())stop();});
    dialogs.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
    return {
      clear(){keyboard=false;trigger=steering=origin=null;},
      dispose(){controller.abort();dialogs.disconnect();act('release');}
    };
  }
  function reset(id){
    scene?.stop();scene?.clear();context=captured=null;
    inputs?.dispose();inputs=null;
    if(id==='response'){
      try{practiceKnown=practiceKnown||localStorage.getItem(BeyondModel.practiceKey)==='1';}catch{}
    }
    run=create(id,practiceKnown);
    if(id==='response')inputs=practiceInput(run);
    panel.toggleAttribute('data-response',id==='response');panel.toggleAttribute('data-station',id==='exposure');panel.hidden=false;q('paper').hidden=true;
    sync({y:run.s.spawn[1]},null);
    window.dispatchEvent(new Event('after-hours-safety-reset'));redraw();
    stage.querySelector('canvas')?.focus({preventScroll:true});
  }
  function close(back=true){
    if(!run)return;
    scene?.stop();scene?.clear();
    inputs?.dispose();inputs=null;q('aim').hidden=true;panel.removeAttribute('data-spraying');
    run=context=captured=null;panel.removeAttribute('data-station');panel.removeAttribute('data-response');panel.hidden=true;q('paper').hidden=true;
    const callback=exit;exit=null;
    if(back)callback?.();
    redraw();
  }
  function open(start,back,direct){
    if(menu.open||run)return;
    const unavailable=!scene||stage.classList.contains('no-3d');
    function play(id){
      if(menu.open)menu.close();
      exit=back;reset(id);start();
    }
    if(direct&&!unavailable&&lessons.some(([id])=>id===direct))return play(direct);
    const [list,links]=menu.querySelectorAll('.beyond-grid');
    list.replaceChildren();links.replaceChildren();
    menu.querySelector('details').open=false;
    for(const [id,name,blurb] of lessons){
      const b=document.createElement('button');b.dataset.lesson=id;
      const linked=Object.values(joins).includes(id);
      const {mark,remaining}=status(id);
      b.innerHTML='<small>'+(mark||(linked?'SAFE':id==='handoff'?'11':id==='service'?'12':'13'))+'</small><b>'+name+'</b><span>'+(remaining?'Next • '+remaining:blurb)+'</span>';
      b.disabled=unavailable;b.onclick=()=>play(id);
      (linked?links:list).append(b);
    }
    if(unavailable)list.append('This practice needs the 3D room. Reload with WebGL enabled.');
    menu.showModal();
  }
  menu.querySelector('[data-back]').onclick=()=>menu.close();
  panel.onclick=e=>{
    const name=e.target.closest('[data-act]')?.dataset.act;if(!run||!name)return;
    if(name==='spray')return;
    if(name==='leave')return close();
    if(name==='restart')return reset(run.s.id);
    if(name==='resume'){q('paper').hidden=true;redraw();return;}
    if(!q('paper').hidden)return;
    if(name==='left'||name==='right')scene.turn(name==='left'?1:-1);
    else if(name==='use')scene.use(context);
    else run.act(name);
    redraw();
  };
  window.addEventListener('keydown',e=>{
    if(!run||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){
      e.preventDefault();
      if(!q('paper').hidden&&!run.s.review){q('paper').hidden=true;redraw();}else close();
    }else if(run.s.id==='response'){
      if(e.repeat||!q('paper').hidden||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='ArrowDown'||e.key.toLowerCase()==='s'){
        e.preventDefault();run.act('evacuate');redraw();
      }else if(['1','2','3'].includes(e.key)){
        e.preventDefault();run.act(run.s.devices[Number(e.key)-1].key);redraw();
      }
    }else if(!e.repeat&&q('paper').hidden&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&['q','e'].includes(e.key.toLowerCase())){
      scene.turn(e.key.toLowerCase()==='q'?1:-1);redraw();
    }
  });
  const viewport=document.getElementById('viewport');
  new MutationObserver(()=>{if(run&&viewport.dataset.scene!=='safety')close(false);}).observe(viewport,{attributeFilter:['data-scene']});
  return {open,sync,paper,status,bind:adapter=>{scene=adapter;requestAnimationFrame(()=>window.dispatchEvent(new Event('after-hours-building-ready')));},get run(){return run;},get blocked(){return !!run&&!q('paper').hidden;}};
})();
