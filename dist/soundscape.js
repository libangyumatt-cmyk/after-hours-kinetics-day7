'use strict';
const LabSound=(()=>{
  // The window is the only continuous bed; camera gain preserves its distance.
  const breezeGains={room:1,window:1.26,prep:.91,rack:.86,vials:.73,probe:.57,scan:.62,
    waste:.79,desk:.34,service:.31,calendar:.32};
  const dropVoicing={level:.47,attack:.026,frequency:1850,q:1.6,db:-6};
  const otherVoicing={level:1,attack:.009};
  const wasteVoicing={level:.75,attack:.021};
  const penLevel=.53;
  const equipment=['glass-rest','tap-open','tap-close','pour','tare','scoop','grains','paper-rest','kit-move','kit-shelf'];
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
  // A thin leaf flexes, then settles. Two soft, band-limited rustles
  // share one short envelope and a single voice on the effects bus.
  function turnBuffer(ctx){
    const hz=24000,buffer=ctx.createBuffer(1,Math.round(hz*.37),hz);
    const data=buffer.getChannelData(0);
    let seed=317,slow=0,fast=0,air=0;
    for(let i=0;i<data.length;i++){
      const u=i/(data.length-1);
      seed=seed*16807%2147483647;
      fast+=.41*(seed/2147483647-.5-fast);
      slow+=.115*(fast-slow);
      air+=.38*(fast-slow-air);
      const lift=Math.exp(-Math.pow((u-.34)*6,2));
      const settle=Math.exp(-Math.pow((u-.73)*12,2));
      data[i]=.12*air*(lift+.78*settle)*Math.sin(Math.PI*u);
    }
    return buffer;
  }
  function stirLoop(ctx){
    const hz=24000,src=ctx.createBuffer(1,3*hz,hz),data=src.getChannelData(0);
    const rad=2*Math.PI/hz;
    function band(freq,width){
      const r=Math.exp(-width*rad/2),a=2*r*Math.cos(freq*rad),b=r*r;
      let last=0,prior=0;
      return input=>{
        const next=input+a*last-b*prior;
        prior=last;last=next;return next;
      };
    }
    // A narrow, damped bearing sound under the rotor.
    const low=band(218,55),high=band(450,97);
    let seed=97;
    for(let i=0;i<data.length;i++){
      const n=(seed=seed*16807%2147483647)/2147483647-.5;
      data[i]=(low(n)+high(n))*.00022;
    }
    // Crossfade the grain first. Fit whole turns to the resulting loop
    // so the hum and its harmonics keep their phase across the seam.
    const loop=softLoop(ctx,src),out=loop.getChannelData(0);
    const turns=Math.round(7.5*out.length/hz); // nominal 450 rpm
    for(let i=0;i<out.length;i++){
      const t=2*Math.PI*i/out.length;
      const turn=turns*t+.033*Math.sin(3*t)+.012*Math.sin(7*t);
      const phase=16*turn+.065*Math.sin(turn)+2.2;
      // Low motor hum plus casing resonances around 240–480 Hz that
      // remain present on small speakers. One gentle pulse per turn.
      const hum=.026*Math.sin(phase)+.019*Math.sin(2*phase+.48);
      const shell=.012*Math.sin(3*phase-.82)+.006*Math.sin(4*phase+.31);
      out[i]=(out[i]+hum+shell)*(1+.115*Math.sin(turn)+.034*Math.cos(2*turn));
    }
    return loop;
  }
  if(typeof document==='undefined')return {mixFor,softLoop,stirLoop,turnBuffer,cues,effects,ambient,voiceFor,equipment};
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
    // Scale the shared output. A silent motor can release its voice.
    applyVolume();syncMachines();
    try{localStorage.setItem(volumeKey,String(volume));}catch{}
  });
  const AudioCtor=window.AudioContext??window.webkitAudioContext;
  let ctx,master,windowGain,fxGain,dropTone,loopNodes=[],loader,requested=false,serial=0;
  let current='calendar',lastJob=null,phase='off';
  let running=false,away=false,rpm=0,motorBuffer;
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
    syncPen();syncMachines();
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
  // A separate, reversible envelope per machine. The shared output
  // still owns mute and volume, and repeated scene draws are idempotent.
  function machineLoop(getBuffer,attack){
    let voice=null,retire=null;
    function stop(){
      clearTimeout(retire);retire=null;
      if(!voice)return;
      voice.source.stop(ctx.currentTime);
      voice.source.disconnect();voice.edge.disconnect();voice=null;
    }
    return rate=>{
      if(!ctx||away||document.hidden||ctx.state!=='running'){stop();return;}
      if(!rate||!audible()){
        if(voice&&retire===null){
          voice.edge.gain.setTargetAtTime(0,ctx.currentTime,.024);
          retire=setTimeout(stop,160);
        }
        return;
      }
      if(!voice){
        const buffer=getBuffer();
        if(!buffer)return;
        const source=ctx.createBufferSource(),edge=ctx.createGain();
        source.buffer=buffer;source.loop=true;edge.gain.value=0;
        if(rate!==1)source.playbackRate.value=rate;
        source.connect(edge);edge.connect(fxGain);
        voice={source,edge,rate};source.start(ctx.currentTime);
      }else{
        if(rate!==voice.rate){
          voice.rate=rate;
          voice.source.playbackRate.setTargetAtTime(rate,ctx.currentTime,.085);
        }
        if(retire===null)return;
      }
      clearTimeout(retire);retire=null;
      voice.edge.gain.setTargetAtTime(.42,ctx.currentTime,attack);
    };
  }
  const flow=machineLoop(()=>files.get('tap-flow'),.060);
  const motor=machineLoop(()=>motorBuffer??=stirLoop(ctx),.055);
  function syncMachines(){
    flow(running?1:0);
    motor(volume&&rpm?1+(rpm-450)/2500:0);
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
  function turnPage(){
    if(free||current!=='calendar'||!audible()||!volume)return false;
    if(!files.has('turn-page'))files.set('turn-page',turnBuffer(ctx));
    return play('turn-page');
  }
  function mark(id,delay){
    if(heardDates.has(id))return;
    if(play('calendar',delay))heardDates.add(id);
  }
  window.addEventListener('after-hours',({detail})=>{
    free=!!detail.free;
    running=free&&!!detail.glass?.running;
    const m=detail.glass?.magnet;
    rpm=free&&m?.on&&m.bar&&!m.paused&&
      Object.values(detail.glass.vessels).some(v=>v.slot==='plate'&&v.ml>0)?m.rpm:0;
    syncMachines();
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
  window.addEventListener('pagehide',()=>{away=true;syncMachines();stopContact();});
  window.addEventListener('pageshow',()=>{away=false;syncMachines();});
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
  return {play,turnPage,mark,stopContact};
})();
if(typeof module!=='undefined')module.exports=LabSound;
