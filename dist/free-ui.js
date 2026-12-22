'use strict';
const FreeBenchUI=(()=>{
  const F=typeof module==='undefined'?FreeBench:require('./free-bench.js'), by=id=>document.getElementById(id), min=F.time;
  function markers(view,tool,bench,canOperate=true){
    if(['calendar','window','service','scan'].includes(view))return [];
    const tubes=['rack:control','rack:spike'], vials=['vials:control','vials:spike'], stock=['stock:A','stock:B','stock:solvent'];
    if(tool.held){
      if(tool.load)return [...tubes,...vials,'waste','pipette'];
      const filled=F.keys.flatMap(key=>[
        ...(bench.tube[key].volume?['rack:'+key]:[]),
        ...(bench.vial[key].volume?['vials:'+key]:[])
      ]);
      return [...stock,...filled,'pipette'];
    }
    if(bench.probe?.mode)return [...(canOperate?['probe:mode','probe:scan',...vials]:[]),'rack:mix','timer','waste','pipette'];
    if(view==='waste')return ['waste','pipette'];
    if(view==='prep')return [...stock,...tubes,'pipette','waste'];
    if(view==='rack')return [...tubes,'rack:mix','timer','pipette','waste'];
    if(view==='vials')return [...vials,'probe','pipette'];
    if(view==='probe')return ['probe','timer','pipette'];
    return ['rack:mix','timer','probe','waste','pipette'];
  }
  function panel(s,part,step,tool,screen,button,row,job,reduced,iron,manual=true){
    const [zone,key]=part.split(':');
    const get=tool.held?button('Set down pipette','dropTool'):
      button('Take P1','hit','pipette')+button('Take P2','hit','pipette:2');
    const full=s.waste===F.capacity.waste;
    const wasteButton=(kind,key)=>full?button('Waste jar full','free-open','waste'):
      button(s[kind][key].volume>F.capacity.waste-s.waste?'Fill waste jar':'Empty into waste','free-empty',kind+':'+key,{disabled:!s[kind][key].volume});
    const summary=(kind,k)=>{const v=s[kind][k];return !v.volume?'Empty · holds up to '+F.capacity[kind]+' μL':v.volume+' μL · '+(v.stocks?F.liquidName(v)+' · ':'')+(v.quenched?'quenched':v.live?'reacting':'not reacting');};
    if(zone==='stock')return screen(F.stores[key],key==='solvent'?'Solvent blank.':'Stock concentration: 2.00 mM.',row(get));
    if(zone==='rack'&&key==='mix'){
      const filled=F.keys.map(k=>button('Mix '+F.names.tube[k],'free-mix',k,{disabled:!s.tube[k].volume}));
      return screen('Rack mixer',F.keys.map(k=>F.names.tube[k]+': '+s.tube[k].volume+' μL').join(' · '),row(filled.join('')+button('Mix both','free-mix','both',{disabled:!F.keys.every(k=>s.tube[k].volume)}))+row(F.keys.map(k=>button(F.names.tube[k]+' controls','free-open','rack:'+k)).join('')));
    }
    if(zone==='rack')return screen(F.names.tube[key],summary('tube',key),row(get+
      button('Mix '+F.names.tube[key],'free-mix',key,{disabled:!s.tube[key].volume})+
      wasteButton('tube',key)));
    if(zone==='vials')return screen(F.names.vial[key],summary('vial',key),row(get+
      button('Quench '+F.names.vial[key],'free-quench',key,{disabled:!s.vial[key].volume||s.vial[key].quenched})+
      wasteButton('vial',key)));
    if(zone==='timer'){
      const reaction='<div class="instrument-digits'+(job?.action==='wait'&&!reduced?' advancing':'')+'"><span id="panel-clock" aria-hidden="true">'+min(s.clock)+'</span> <small>min</small><span class="sr">Elapsed '+min(s.clock)+' minutes</span></div>'+
        row('<label class="free-field">Advance by (min)<input type="number" inputmode="decimal" min="0.01" max="999.99" step="0.01" data-free-step aria-label="Minutes to advance" value="'+step+'"></label>'+button('Advance timer','free-wait','',{class:'primary'}));
      if(!iron)return screen('Bench timer','',reaction);
      const left=IronLab.remaining(iron);
      return screen('Elapsed time','',
        '<div class="instrument-digits" id="lab-now">'+IronLab.labTime(IronLab.timerSeconds(iron))+'</div>'+button('Reset time','lab-zero')+
        '<label id="lab-pace">Speed <input type="range" id="lab-rate" min="1" max="60" step="1" value="'+iron.rate+'" aria-label="Lab time speed"><output id="lab-multiplier" for="lab-rate">'+iron.rate+'×</output></label>'+
        row('<label class="free-field">Lab minutes<input required type="number" inputmode="numeric" step="1" min="1" max="999" aria-label="Skip duration in lab minutes" data-lab-jump value="5"></label>'+
          button('Skip ahead','lab-skip','',{class:'primary'}))+
        '<details class="reaction-time" id="lab-reminder"'+(left===null?'':' open')+'><summary>Reminder · <span id="iron-timer">'+(left===null?'Off':left?IronLab.time(left):'Time up')+'</span></summary>'+
        row('<label class="free-field">Lab minutes<input required type="number" inputmode="decimal" step="any" min="0.1" max="999" aria-label="Reminder in lab minutes" data-iron-minutes value="'+iron.minutes+'"></label>'+
          button('Start','iron-start-timer')+button('Clear','iron-clear-timer'))+'</details>'+
        (manual?'<details class="reaction-time"'+(job?.action==='wait'?' open':'')+'><summary>Reaction time · '+min(s.clock)+' min</summary>'+reaction+'</details>':''));
    }
    if(zone==='waste'){
      const level=(s.waste/1000)+' / '+F.capacity.waste/1000+' mL';
      const action=full?button('Replace full jar','free-replace'):
        tool.load?button('Empty tip into waste','hit','waste',{class:'primary'}):'';
      return screen('Waste jar',level+(full?' · Full':''),row(action));
    }
    return '';
  }
  function notebook(s){
    by('free-observations').value=s.observations;
    const readings=by('free-reading-table'), log=by('free-log');
    readings.hidden=!s.readings.length;by('free-no-readings').hidden=!readings.hidden;
    by('free-readings').innerHTML=s.readings.slice().reverse().map(r=>
      '<tr><td>'+min(r.clock)+'</td><td>'+F.names.vial[r.key]+'</td><td>'+F.label(r.channel)+'</td><td>'+(r.isBlank?'Blank':F.format(r))+'</td></tr>').join('');
    log.innerHTML=s.events.slice().reverse().map(e=>'<li><time>'+min(e.clock)+' min</time> '+e.note+'</li>').join('');
    by('free-no-log').hidden=!!s.events.length;
  }
  // A transient part of the instrument. Navigating or scrolling the list
  // changes focus only. Selection is committed by a click or Enter/Space.
  function probeMenu(power,dial,choose){
    const menu=by('probe-modes'),stage=by('stage');
    let trigger=null,drag=null,dismissed=false;
    const rows=F.modes.map(mode=>{
      const b=document.createElement('button');
      b.type='button';b.tabIndex=-1;b.setAttribute('role','menuitemradio');
      b.textContent=F.channels.includes(mode)?'Concentration '+mode:mode||'Off';
      b.onclick=e=>{
        if(!trigger||e.detail&&drag?.moved)return;
        close();
        choose(mode);
        // A power change swaps the trigger. Focus its replacement before
        // the next WebGL frame positions it, while the key event is active.
        const next=mode?dial:power;
        next.hidden=false;
        next.focus({preventScroll:true});
      };
      menu.append(b);
      return b;
    });
    function close(restore=false){
      if(!trigger)return;
      const opener=trigger;
      trigger=drag=null;menu.hidden=true;
      opener.setAttribute('aria-expanded','false');
      if(restore)opener.focus({preventScroll:true});
    }
    function focus(row){
      row.focus({preventScroll:true});
      const y=row.offsetTop;
      if(y<menu.scrollTop)menu.scrollTop=y-4;
      else if(y+row.offsetHeight>menu.scrollTop+menu.clientHeight)
        menu.scrollTop=y+row.offsetHeight-menu.clientHeight+4;
    }
    function position(){
      const box=stage.getBoundingClientRect(),anchor=trigger.getBoundingClientRect();
      const width=menu.offsetWidth,stick=by('walk-stick').getBoundingClientRect();
      const limit=box.width-width-6,beside=stick.right-box.left+4;
      let x=Math.max(6,Math.min(anchor.left+anchor.width/2-box.left-width/2,limit));
      // Allow a small sideways offset on phones if that frees the space
      // below the dial without covering the joystick.
      if(stick.width&&beside<=limit&&beside>x&&beside-x<width/3)x=beside;
      const top=Math.max(6,by('viewport').querySelector('.viewport-top').getBoundingClientRect().bottom-box.top+3);
      const bottom=stick.width&&x<beside?stick.top-box.top-6:box.height-64;
      const above=anchor.top-box.top-6-top,below=bottom-(anchor.bottom-box.top+6);
      const up=above>below&&below<menu.scrollHeight+2;
      menu.style.maxHeight=Math.max(48,up?above:below)+'px';
      menu.style.left=x+'px';
      menu.style.top=(up?anchor.top-box.top-6-menu.offsetHeight:anchor.bottom-box.top+6)+'px';
    }
    function toggle(mode){
      if(trigger)return close(true);
      trigger=mode?dial:power;
      trigger.setAttribute('aria-expanded','true');
      rows.forEach((b,i)=>b.setAttribute('aria-checked',String(F.modes[i]===mode)));
      menu.hidden=false;
      position();
      menu.scrollTop=0;
      focus(rows[mode?F.modes.indexOf(mode):0]);
    }
    menu.addEventListener('keydown',e=>{
      const i=rows.indexOf(e.target);
      const next={ArrowDown:(i+1)%rows.length,ArrowUp:(i+rows.length-1)%rows.length,Home:0,End:rows.length-1}[e.key];
      if(Number.isInteger(next)){
        e.preventDefault();e.stopPropagation();focus(rows[next]);
      }else if(/^[wasd]$/i.test(e.key))close();
    });
    // Touch scroll is native. Mouse dragging scrolls the same list and
    // cannot select a row on release, even if it ends on the starting row.
    menu.addEventListener('pointerdown',e=>{
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,top:menu.scrollTop};
      if(e.pointerType==='mouse')e.target.setPointerCapture(e.pointerId);
    });
    menu.addEventListener('pointermove',e=>{
      if(e.pointerId!==drag?.id||!e.buttons)return;
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;
      if(drag.moved&&e.pointerType==='mouse')menu.scrollTop=drag.top+drag.y-e.clientY;
    });
    menu.addEventListener('pointercancel',()=>{if(drag)drag.moved=true;});
    document.addEventListener('pointerdown',e=>{
      dismissed=false;
      if(!trigger||menu.contains(e.target)||trigger.contains(e.target))return;
      close();
      // An outside tap dismisses without also scanning or grabbing equipment.
      if(e.target.closest('#markers,#stage canvas')){
        dismissed=true;e.preventDefault();e.stopPropagation();
      }
    },true);
    document.addEventListener('click',e=>{
      if(dismissed&&e.detail){dismissed=false;e.stopPropagation();e.preventDefault();}
    },true);
    document.addEventListener('focusin',e=>{
      if(trigger&&e.target!==trigger&&!menu.contains(e.target))close();
    });
    window.addEventListener('keydown',e=>{
      if(trigger&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}
    },true);
    window.addEventListener('blur',()=>close());
    window.addEventListener('resize',()=>{
      if(trigger)requestAnimationFrame(()=>{if(trigger)position();});
    });
    function enable(active){
      if(!active)close();
      for(const b of [dial,power]){
        if(active){
          b.setAttribute('aria-haspopup','menu');b.setAttribute('aria-controls',menu.id);
          b.setAttribute('aria-expanded',String(trigger===b));
        }else for(const attr of ['aria-haspopup','aria-controls','aria-expanded'])b.removeAttribute(attr);
      }
    }
    return {toggle,close,enable};
  }
  return {markers,panel,notebook,probeMenu};
})();
if(typeof module!=='undefined')module.exports=FreeBenchUI;
