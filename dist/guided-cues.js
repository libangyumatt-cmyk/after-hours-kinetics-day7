'use strict';
// The live action gates supply the candidates. Never inspect a hidden model,
// a replay command, the expected answer or the text of a lesson.
const GuidedCues=(()=>{
  const target=(action,...parts)=>({action,parts:[...new Set(parts)]});
  const dial=(tool,volume)=>{
    if(!tool.held)return target('use','pipette');
    if(!tool.load&&volume&&tool.volume!==volume)return target('dial');
  };
  function lesson(p,tool){
    // The open-ended acquisition clock on Day 4 has no planned next sample.
    const stage=p.stage??(!p.started?(p.prepMissing.length?'prep':'mix'):
      !p.atDose?'wait-dose':!p.dosed?'dose':p.inVial?'read':p.selected?'sample':'choose');
    const key=p.key||'control';
    switch(stage){
      case 'plan':return target('plan','book');
      case 'complete':return target('results','book');
      case 'mix':return target('mix','rack:mix');
      case 'wait-dose':case 'wait-sample':return target('time','timer');
      case 'choose':
        if(!p.measured)return target('choose','timer');
        return p.canAcquire?target('review','timer','book'):target('review','book');
      case 'read':return target('read','probe');
      case 'prep':{
        const missing=p.prepMissing.map(x=>typeof x==='string'?{key:'control',reagent:x}:x);
        return dial(tool,p.volume)||target('use',...(!tool.load?missing.map(x=>'stock:'+x.reagent):
          missing.filter(x=>x.reagent===tool.load.reagent).map(x=>'rack:'+x.key)));
      }
      case 'dose':return dial(tool,p.volume)||target('use',tool.load?'rack:'+key:'stock:'+(p.reagent||'B'));
      case 'sample':return dial(tool,p.volume)||target('use',tool.load?'vials:'+key:p.reference?'stock:ref':'rack:'+key);
    }
  }
  function next(x){
    const {day,tool,p}=x;
    if(!x.guided||x.free||x.replaying||x.scan||x.view==='calendar'||x.finished||p?.submitted||!(day>=1&&day<=9))return null;
    if(day>=8){
      if(!x.bonus||!p)return null;
      if(p.volume&&tool.held&&!tool.load&&tool.volume!==p.volume)return target('dial');
      if(day===9&&p.stage==='revealing')return null;
      if(p.stage==='review'||(day===9&&p.stage==='sampled'))return target('check','book');
      if(p.stage==='complete')return target('results','book');
      return target('use',...x.bonus);
    }
    if(day===2||day===5)return target('paper','desk');
    if(p)return lesson(p,tool);
    if(day!==1&&day!==7)return null;
    if(x.read)return target('calc','book');
    if(x.canStart)return target('mix','rack:mix');
    if(!x.started){
      if(tool.load)return target('use',...(x.receivers.length?x.receivers:['waste']));
      return dial(tool)||target('use','stock:A','stock:B','stock:solvent');
    }
    if(x.dosing){
      const set=dial(tool,x.doseVolume);
      if(set)return set;
      const {control,spike}=x.doses;
      if(!tool.load)return target('use','stock:solvent',...(!spike?['stock:B']:[]));
      const legal=[];
      if(!control&&tool.load.reagent==='solvent')legal.push('rack:control');
      if(!spike)legal.push('rack:spike');
      return target('use',...(legal.length?legal:['waste']));
    }
    if(x.canRead)return target('read','probe');
    if(tool.load?.kind==='sample')return target('use','vials:'+tool.load.key);
    if(x.draw.length)return dial(tool,x.aliquot)||target('use',...x.draw.map(k=>'rack:'+k));
    if(x.canWait)return target('time','timer');
    return null;
  }
  // Decorate existing controls without inserting hit targets or shifting focus.
  const by=id=>document.getElementById(id);
  const section=name=>document.querySelector('[data-tab="'+name+'"]');
  function notebook(action,day,tab){
    if(day>=8){
      if(action==='check')return tab==='results'?by('page-results').querySelector('[data-bonus-target]'):section('results');
      if(tab==='intro'&&action!=='results')return by('day-start');
      if(tab==='results'&&action==='use')return by('page-results').querySelector('[data-bonus="bench"]')||by('put-notes');
    }
    if(action==='plan'){
      if(tab!=='plan')return section('plan');
      const plan=by('page-plan');
      if(day===6){
        const pending=[...plan.querySelectorAll('.design-doses')].find(group=>!group.querySelector('[aria-pressed="true"]'));
        if(pending)return pending;
      }
      return plan.querySelector('[data-exp="lock-plan"]:enabled')||plan.querySelector('.design-options');
    }
    if(['calc','results','review'].includes(action)){
      if(tab==='conclusion'){
        const field=by('page-conclusion').querySelector('section:not([hidden]) select, #interpret:not([hidden]) select');
        return field?.value?field.closest('section,form').querySelector('button[type="submit"],[data-bench-submit]'):field;
      }
      const name={calc:'calc',results:'results',review:'measurements'}[action];
      if(tab!==name)return section(name);
      if(tab==='calc'){
        if(day===1&&by('day-one-difference').hidden)return by('day-one-subtract');
        if(day===7&&by('difference').hidden)return document.querySelector('#twin-calc .compare-form');
      }
      return section('conclusion');
    }
    if(tab==='intro'&&action==='paper')return by('bench-intro-link');
    if(tab==='intro'&&action==='mix'&&day===1)return by('day-one-bench');
    return by('put-notes');
  }
  function station({action,parts}){
    const panel=by('station'), find=selector=>panel.querySelector(selector);
    if(find('[data-bonus-target]'))return find('[data-bonus-target]');
    const operation=action==='mix'?find('[data-op="mix"],[data-exp="mix-tube"]'):
      action==='read'?find('[data-op="read"],[data-exp="read-vial"]'):null;
    if(operation)return operation;
    if(action==='calc')return find('[data-op="notes"]')||find('[data-op="dismiss"]');
    if(action==='review'&&!parts.includes('timer'))return find('[data-bench-book]')||find('[data-op="dismiss"]');
    if(parts.includes('timer')){
      const clock=find('.manual-clock');
      if(clock)return action==='time'?clock:[clock,find('.row'),action==='review'&&find('[data-bench-book]')];
      const step=find('[data-input="step"]');
      if(step)return find('[data-op="waitToDose"]')||step.closest('.row');
      if(action==='review')return [find('[data-bench-book]'),find('[data-bench-go="timer"]')];
    }
    const matches=parts.map(id=>find('[data-op="hit"][data-arg="'+id+'"],[data-bench-go="'+id+'"]'));
    return matches.length&&matches.every(Boolean)?matches:find('[data-op="dismiss"]');
  }
  let previous=[];
  function decorate(state,tab){
    const viewport=by('viewport'), cue=state.cue;
    if(!cue&&!previous.length&&!viewport.hasAttribute('data-guidance'))return;
    viewport.toggleAttribute('data-guidance',!!cue);
    let nodes=[];
    if(cue&&!state.deskOpen){
      if(state.bookOpen)nodes=[notebook(cue.action,state.course.day,tab)];
      else if(state.selected)nodes=[station(cue)];
      else if(cue.action==='dial')nodes=[document.querySelector('#pip-controls button:is(#dose-volume,#sample-volume):not([hidden])')||by('pip-controls')];
      else{
        nodes=cue.parts.filter(id=>state.markerIds.includes(id)).map(id=>by('markers').querySelector('[data-part="'+id+'"]'));
        if(!nodes.length&&cue.parts.includes('book'))nodes=[by('book-in-view')];
      }
    }
    const current=nodes.flat().filter(el=>el&&!el.disabled);
    // The instrument pane is short above the phone dial. Reveal its first
    // action within that pane only, without scrolling the experiment page.
    if(state.selected&&!state.bookOpen&&current.length&&!previous.includes(current[0])){
      const panel=by('station'),box=panel.getBoundingClientRect(),item=current[0].getBoundingClientRect();
      if(item.top<box.top)panel.scrollTop+=item.top-box.top-6;
      else if(item.bottom>box.bottom)panel.scrollTop+=Math.min(item.top-box.top,item.bottom-box.bottom)+6;
    }
    for(const el of previous)if(!current.includes(el))el.removeAttribute('data-next');
    for(const el of current)if(!previous.includes(el))el.setAttribute('data-next','');
    previous=current;
  }
  // Only the live front leaf receives ink cues. Under-sheets and archive
  // previews are copies, so keep the cue out of the stored page markup.
  function paper(sheet,layout){
    const unit=layout?.range.find(u=>!u.ready);
    const selector=unit?'[data-unit="'+unit.key+'"]':null;
    const node=selector?sheet.querySelector('#desk-body '+selector):null;
    let target=node?.querySelector('[data-trace]:not([hidden]),[data-desk^="pull-"],[data-desk="work-routes"],select[name="verdict"]')
      ||(layout?.ready?sheet.querySelector('[data-page-grip]'):null);
    if(target?.name==='verdict'&&target.value)target=node.querySelector('[data-desk="submit"]');
    const old=sheet.querySelector('[data-ink-next]');
    if(old!==target){
      old?.removeAttribute('data-ink-next');
      target?.setAttribute('data-ink-next','');
    }
  }
  return {next,decorate,paper};
})();
if(typeof module!=='undefined')module.exports=GuidedCues;
