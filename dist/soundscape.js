'use strict';
const LabSound=(()=>{
  // The window is the only continuous bed; camera gain preserves its distance.
  const breezeGains={room:1,window:1.26,prep:.91,rack:.86,vials:.73,probe:.57,scan:.62,
    waste:.79,desk:.34,service:.31,calendar:.32};
  const dropVoicing={level:.47,attack:.026,frequency:1850,q:1.6,db:-6};
  const otherVoicing={level:1,attack:.009};
  const wasteVoicing={level:.75,attack:.021};
  const penLevel=.53;
  const equipment=['glass-rest','tap-open','tap-close','pour','tare','scoop','grains','paper-rest'];
  const contactVoicing={level:.42,attack:.012};
  const voiceFor=id=>id==='drop-in-glass'?dropVoicing:id==='waste-liquid'?wasteVoicing:
    equipment.includes(id)?contactVoicing:otherVoicing;
  const mixFor=view=>breezeGains[view]??breezeGains.room;
  // Delay from the start of the animation to the physical contact, in seconds.
  const cues={
    lift:['pipette-lift',.09],lower:['pipette-rest',.26],dial:['dial',0],
    aspirate:['aspirate',.50],aspirateSample:['aspirate',.45],
    transfer:['drop-in-glass',.49],depositSample:['drop-in-glass',.48],
    mix:['mixer-start',.05],discard:['waste-liquid',.535],
    bookLower:['notebook',.316]
  };
  const effects=[...new Set(Object.values(cues).map(x=>x[0]).concat(['probe-scan','calendar','desk-pen'],equipment))];
  const ambient=['window-breeze'];
  const revisions={aspirate:2,'notebook':3,'window-breeze':2,'drop-in-glass':2,dial:2,calendar:2,'waste-liquid':2};
  const repeatGap={dial:.116,notebook:.25,'drop-in-glass':.125};
  function softLoop(ctx,src){
    // Trim possible codec padding and overlap quiet ends, preserving an exact
    // continuous cut even when a decoder reports a few extra MP3 samples.
    const guard=Math.round(src.sampleRate*.028), n=Math.round(src.sampleRate*.055);
    const length=src.length-2*guard-n;
    if(length<n||!n)return src;
    const out=ctx.createBuffer(src.numberOfChannels,length,src.sampleRate);
    for(let c=0;c<src.numberOfChannels;c++){
      const source=src.getChannelData(c),dest=out.getChannelData(c);
      dest.set(source.subarray(guard+n,src.length-guard));
      for(let i=0;i<n;i++){
        const t=i/n, w=t*t*(3-2*t), j=length-n+i;
        dest[j]=dest[j]*(1-w)+source[guard+i]*w;
      }
    }
    return out;
  }
  if(typeof document==='undefined')return {mixFor,softLoop,cues,effects,ambient,voiceFor,equipment};
  const btn=document.getElementById('lab-sound'), live=document.getElementById('lab-sound-status');
  const slider=document.getElementById('lab-volume'),readout=document.getElementById('volume-value');
  const volumeKey='after-hours/volume/v1';
  let volume=100;
  try{
    const raw=localStorage.getItem(volumeKey);
    if(raw!==null&&/^\d{1,3}$/.test(raw)&&Number(raw)<=100)volume=Number(raw);
  }catch{}
  function showVolume(){
    slider.value=String(volume);
    readout.textContent=volume+'%';
    slider.setAttribute('aria-valuetext',readout.textContent);
  }
  showVolume();
  slider.addEventListener('input',()=>{
    volume=Number(slider.value);
    showVolume();
    // Scale the shared output, leaving the native mix and active loops alone.
    applyVolume();
    try{localStorage.setItem(volumeKey,String(volume));}catch{}
  });
  const AudioCtor=window.AudioContext??window.webkitAudioContext;
  let ctx,master,windowGain,fxGain,dropTone,loopNodes=[],loader,requested=false,serial=0;
  let current='calendar',lastJob=null,phase='off';
  let running=false,away=false,flow=null,retire=null;
  let free=false,reset,contact=null;
  let penContact=false,penVoice=null,penCursor=0;
  const files=new Map(),voices=new Set(), heardDates=new Set(), lastPlayed=new Map();
  const states={ready:'Lab sound on · waiting for interaction',off:'Lab sound off',loading:'Loading lab sound',on:'Lab sound on',
    partial:'Lab sound on; some sounds could not load',paused:'Lab sound paused · interact to resume',error:'Could not load lab sound; tap to retry',
    unavailable:'Lab sound is unavailable in this browser'};
  function status(state){
    phase=state;
    btn.setAttribute('aria-busy',String(state==='loading'));
    btn.setAttribute('aria-pressed',String(requested));
    btn.dataset.soundState=state;
    btn.title=states[state];
    live.textContent=states[state];
  }
  function applyMix(view=current){
    if(!ctx)return;
    windowGain.gain.setTargetAtTime(mixFor(view),ctx.currentTime,.24);
  }
  function applyVolume(){
    if(!ctx)return;
    const now=ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(audible()?volume/100:0,now,.045);
  }
  function gate(){
    if(!ctx)return;
    applyVolume();
    if(!audible())stopContact();
    syncPen();syncFlow();
  }
  function soften({frequency,q,db}){
    const filter=ctx.createBiquadFilter();
    filter.type='peaking';filter.frequency.value=frequency;filter.Q.value=q;filter.gain.value=db;
    return filter;
  }
  function graph(){
    ctx=new AudioCtor();
    master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
    windowGain=ctx.createGain();windowGain.connect(master);
    fxGain=ctx.createGain();fxGain.gain.value=.59;fxGain.connect(master);
    dropTone=soften(dropVoicing);dropTone.connect(fxGain);
    applyMix();
    ctx.addEventListener('statechange',()=>{
      if(!requested)return;
      if(ctx.state==='running'&&phase==='ready'){enable();return;}
      if(ctx.state==='running'&&phase==='paused'&&loopNodes.length){status('on');gate();}
      else if(ctx.state!=='running'&&['on','partial'].includes(phase)){status('paused');gate();}
    });
  }
  async function decode(id){
    const version=Object.hasOwn(revisions,id)?'?v='+revisions[id]:'';
    const r=await fetch('audio/'+id+'.mp3'+version);
    if(!r.ok)throw new Error('Could not fetch '+id);
    const bytes=await r.arrayBuffer();
    const audio=await new Promise((ok,fail)=>ctx.decodeAudioData(bytes,ok,fail));
    const data=ambient.includes(id)||id==='tap-flow'||id==='desk-pen'?softLoop(ctx,audio):audio;
    files.set(id,data);
    return data;
  }
  function buildLoops(){
    if(loopNodes.length)return;
    loopNodes=ambient.flatMap(id=>{
      const buffer=files.get(id);
      if(!buffer)return [];
      const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;
      source.connect(windowGain);
      return [source];
    });
    const when=ctx.currentTime+.025;
    for(const node of loopNodes)node.start(when);
  }
  async function enable(){
    const version=++serial;
    requested=true;status('loading');
    try{
      if(!ctx)graph();
      // Call resume in the user gesture before awaiting network I/O.
      const ready=ctx.state==='running'?undefined:ctx.resume();
      if(!loader)loader=Promise.allSettled([...ambient,...effects,'tap-flow'].filter(id=>!files.has(id)).map(decode));
      const [,results]=await Promise.all([ready,loader]);
      if(version!==serial||!requested)return;
      loader=null;
      if(!files.size)throw new Error('No audio files could be loaded');
      buildLoops();
      status(ctx.state!=='running'?'paused':results.some(x=>x.status==='rejected')?'partial':'on');gate();
    }catch{
      if(version!==serial)return;
      requested=false;loader=null;status('error');gate();
    }
  }
  function mute(){
    const version=++serial;
    requested=false;status('off');gate();
    if(!ctx)return;
    for(const source of voices){try{source.stop(ctx.currentTime+.05);}catch{}}
    setTimeout(()=>{if(version===serial&&!requested&&ctx.state==='running')ctx.suspend().catch(()=>{});},220);
  }
  const audible=()=>requested&&ctx&&!document.hidden&&ctx.state==='running'&&['on','partial'].includes(phase);
  function stopFlow(){
    clearTimeout(retire);retire=null;
    if(!flow)return;
    flow.source.stop(ctx.currentTime);
    flow.source.disconnect();flow.edge.disconnect();flow=null;
  }
  function syncFlow(){
    const buffer=files.get('tap-flow');
    if(!ctx||!buffer)return;
    if(away||document.hidden||ctx.state!=='running'){stopFlow();return;}
    if(!running||!audible()){
      if(flow&&retire===null){
        flow.edge.gain.setTargetAtTime(0,ctx.currentTime,.024);
        retire=setTimeout(stopFlow,160);
      }
      return;
    }
    // Reverse a pending fade on the same voice during a rapid reopen.
    if(flow&&retire===null)return;
    if(!flow){
      const source=ctx.createBufferSource(),edge=ctx.createGain();
      source.buffer=buffer;source.loop=true;edge.gain.value=0;
      source.connect(edge);edge.connect(fxGain);
      flow={source,edge};source.start(ctx.currentTime);
    }
    clearTimeout(retire);retire=null;
    flow.edge.gain.setTargetAtTime(.42,ctx.currentTime,.060);
  }
  function syncPen(){
    const buffer=files.get('desk-pen');
    if(!penContact||!audible()||!buffer){
      if(!penVoice)return;
      const {source,edge}=penVoice,now=ctx.currentTime;
      penVoice=null;
      // A short release removes clicks even if writing is interrupted.
      edge.gain.setTargetAtTime(0,now,.011);
      source.stop(now+.044);
      return;
    }
    if(penVoice)return;
    const now=ctx.currentTime,source=ctx.createBufferSource(),edge=ctx.createGain();
    source.buffer=buffer;source.loop=true;
    edge.gain.setValueAtTime(0,now);
    edge.gain.setTargetAtTime(penLevel,now,.032);
    source.connect(edge);edge.connect(fxGain);
    source.onended=()=>{source.disconnect();edge.disconnect();};
    // Offset each line so repeated equations don't repeat the same grain.
    penCursor=(penCursor+1.73)%buffer.duration;
    source.start(now,penCursor);penVoice={source,edge};
  }
  // One apparatus voice, including contacts scheduled ahead of the animation.
  // Stop a pending start outright. A playing contact gets a short de-click.
  function stopContact(id){
    if(!contact||id&&contact.id!==id)return;
    const {source,edge,when}=contact,now=ctx.currentTime;
    contact=null;
    voices.delete(source);
    if(when>=now||ctx.state!=='running'){
      source.stop(now);
      edge.disconnect();
    }else{
      edge.gain.cancelScheduledValues(now);
      edge.gain.setTargetAtTime(0,now,.002);
      source.stop(now+.009);
    }
  }
  function play(id,delay=0){
    if(!audible())return false;
    const buffer=files.get(id);
    if(!buffer||voices.size>=8)return false;
    const now=ctx.currentTime;
    const gear=equipment.includes(id);
    if(gear&&!free)return false;
    if(now-(lastPlayed.get(id)??-Infinity)<(gear?.095:repeatGap[id]??0))return false;
    if(gear)stopContact();
    lastPlayed.set(id,now);
    const when=now+Math.max(0,delay), end=when+buffer.duration;
    const source=ctx.createBufferSource();source.buffer=buffer;
    const edge=ctx.createGain(), voice=voiceFor(id);
    // Keep the onset tactile without an abrupt step; the bed uses a separate bus.
    edge.gain.setValueAtTime(0,when);
    edge.gain.linearRampToValueAtTime(voice.level,when+Math.min(voice.attack,buffer.duration*.20));
    edge.gain.setValueAtTime(voice.level,end-Math.min(.028,buffer.duration*.20));
    edge.gain.linearRampToValueAtTime(0,end);
    source.connect(edge);edge.connect(id==='drop-in-glass'?dropTone:fxGain);voices.add(source);
    if(gear)contact={id,source,edge,when};
    source.onended=()=>{
      if(contact?.source===source)contact=null;
      voices.delete(source);source.disconnect();edge.disconnect();
    };
    source.start(when);return true;
  }
  function mark(id,delay){
    if(heardDates.has(id))return;
    if(play('calendar',delay))heardDates.add(id);
  }
  window.addEventListener('after-hours',({detail})=>{
    free=!!detail.free;
    running=free&&!!detail.glass?.running;
    syncFlow();
    if(!free||current!==detail.view||reset!==detail.cameraReset||detail.bookOpen)stopContact();
    reset=detail.cameraReset;
    if(current!==detail.view){current=detail.view;applyMix();}
    const next=detail.job;
    if(next&&next!==lastJob){
      const cue=cues[next.action];
      if(cue)play(cue[0],cue[1]);
    }
    lastJob=next;
  });
  window.addEventListener('desk-ink-contact',({detail})=>{penContact=detail===true;syncPen();});
  document.addEventListener('visibilitychange',gate);
  window.addEventListener('pagehide',()=>{away=true;stopFlow();stopContact();});
  window.addEventListener('pageshow',()=>{away=false;syncFlow();});
  document.getElementById('quick-start').addEventListener('click',()=>stopContact());
  const preference='after-hours/sound/v1';
  function unlock(event){
    if(!event.isTrusted||!requested||document.hidden||btn.contains(event.target))return;
    if(event.type==='keydown'&&(event.repeat||event.ctrlKey||event.metaKey||event.altKey))return;
    // A touch may be authorized only on release. Retry just the pending
    // resume in that gesture, without creating a second graph or loader.
    if(phase==='ready'||phase==='paused'){
      if(event.type==='pointerdown'&&event.pointerType!=='mouse')return;
      enable();
    }
    else if(phase==='loading'&&ctx?.state==='suspended')ctx.resume().catch(()=>{});
  }
  if(AudioCtor){
    requested=true;
    try{requested=localStorage.getItem(preference)!=='off';}catch{}
    btn.addEventListener('click',()=>{
      const on=!requested;
      try{localStorage.setItem(preference,on?'on':'off');}catch{}
      if(on)enable();else mute();
    });
    for(const type of ['pointerdown','pointerup','touchend','keydown','click']){
      document.addEventListener(type,unlock,{capture:true,passive:true});
    }
    if(requested){
      status('ready');
      // A fresh context can run immediately only when browser policy allows.
      try{graph();if(ctx.state==='running')enable();}catch{ctx=null;}
    }else status('off');
  }else{slider.disabled=btn.disabled=true;status('unavailable');}
  return {play,mark,stopContact};
})();
if(typeof module!=='undefined')module.exports=LabSound;
