'use strict';
const FreeBenchUI=(()=>{
  const F=FreeBench, by=id=>document.getElementById(id), min=F.time;
  function markers(view,tool){
    if(['calendar','window','service','scan'].includes(view))return [];
    const get=tool.held?[]:['pipette'];
    const tubes=['rack:control','rack:spike'], vials=['vials:control','vials:spike'], stock=['stock:A','stock:B','stock:solvent'];
    if(view==='waste')return ['waste',...get];
    if(view==='prep')return [...stock,...tubes,...get,'waste'];
    if(view==='rack')return [...tubes,'rack:mix','timer',...get,'waste'];
    if(view==='vials')return [...vials,'probe',...get];
    if(view==='probe')return ['probe','timer',...get];
    return ['rack:mix','timer','probe','book','waste',...get];
  }
  function panel(s,part,step,tool,screen,button,row,job,reduced){
    const [zone,key]=part.split(':');
    const get=tool.held?button('Set down pipette','dropTool'):button('Pick up pipette','hit','pipette');
    const summary=(kind,k)=>{const v=s[kind][k];return !v.volume?'Empty · holds up to '+F.capacity[kind]+' μL':v.volume+' μL · '+(v.quenched?'quenched':v.live?'reacting':'not reacting');};
    if(zone==='stock')return screen(F.stores[key],key==='solvent'?'Solvent blank.':'Stock concentration: 2.00 mM.',row(get));
    if(zone==='rack'&&key==='mix'){
      const filled=F.keys.map(k=>button('Mix '+F.names.tube[k],'free-mix',k,{disabled:!s.tube[k].volume}));
      return screen('Rack mixer',F.keys.map(k=>F.names.tube[k]+': '+s.tube[k].volume+' μL').join(' · '),row(filled.join('')+button('Mix both','free-mix','both',{disabled:!F.keys.every(k=>s.tube[k].volume)}))+row(F.keys.map(k=>button(F.names.tube[k]+' controls','free-open','rack:'+k)).join('')));
    }
    if(zone==='rack')return screen(F.names.tube[key],summary('tube',key),row(get+
      button('Mix '+F.names.tube[key],'free-mix',key,{disabled:!s.tube[key].volume})+
      button('Empty into waste','free-empty','tube:'+key,{disabled:!s.tube[key].volume})));
    if(zone==='vials')return screen(F.names.vial[key],summary('vial',key),row(get+
      button('Quench '+F.names.vial[key],'free-quench',key,{disabled:!s.vial[key].volume||s.vial[key].quenched})+
      button('Empty into waste','free-empty','vial:'+key,{disabled:!s.vial[key].volume})+button('Open probe','hit','probe')));
    if(zone==='timer')return screen('Bench timer','Time moves only when you advance it.',
      '<div class="instrument-digits'+(job?.action==='wait'&&!reduced?' advancing':'')+'"><span id="panel-clock" aria-hidden="true">'+min(s.clock)+'</span> <small>min</small><span class="sr">Elapsed '+min(s.clock)+' minutes</span></div>'+
      row('<label class="free-field">Advance by (min)<input type="number" inputmode="decimal" min="0.01" max="999.99" step="0.01" data-free-step aria-label="Minutes to advance" value="'+step+'"></label>'+button('Advance timer','free-wait','',{class:'primary'})));
    if(zone==='probe'){
      const latest=F.recent(s);
      const results=latest.length?'<dl class="probe-nums">'+latest.map(r=>'<div><dt>'+F.names.vial[r.key]+' · '+min(r.clock)+' min</dt><dd>'+r.y.toFixed(3)+' <small>mM</small></dd></div>').join('')+'</dl>':'';
      return screen('Concentration probe','Measure a single vial or both. Readings are recorded in the notebook.',
        row(F.channels.map(k=>button('['+k+']','free-channel',k,{pressed:k===s.channel})).join(''))+results+
        row(F.keys.map(k=>button('Read '+F.names.vial[k],'free-read',k,{disabled:!s.vial[k].volume})).join('')+
          button('Read both','free-read','both',{class:'primary',disabled:!F.keys.every(k=>s.vial[k].volume)}))+row(F.keys.map(k=>button(F.names.vial[k]+' controls','free-open','vials:'+k)).join('')));
    }
    if(zone==='waste')return screen('Waste jar',s.waste+' μL collected.',row(tool.load?button('Empty tip into waste','hit','waste',{class:'primary'}):''));
    return '';
  }
  function notebook(s){
    by('free-observations').value=s.observations;
    const readings=by('free-reading-table'), log=by('free-log');
    readings.hidden=!s.readings.length;by('free-no-readings').hidden=!readings.hidden;
    by('free-readings').innerHTML=s.readings.slice().reverse().map(r=>'<tr><td>'+min(r.clock)+'</td><td>'+F.names.vial[r.key]+'</td><td>['+r.channel+']</td><td>'+r.y.toFixed(3)+'</td></tr>').join('');
    log.innerHTML=s.events.slice().reverse().map(e=>'<li><time>'+min(e.clock)+' min</time> '+e.note+'</li>').join('');
    by('free-no-log').hidden=!!s.events.length;
  }
  return {markers,panel,notebook};
})();
