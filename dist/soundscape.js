'use strict';
const LabSound=(()=>{
  // The window is the only continuous bed; camera gain preserves its distance.
  const breezeGains={room:1,window:1.26,prep:.91,rack:.86,vials:.73,probe:.57,scan:.62,
    waste:.79,desk:.34,service:.31,calendar:.32};
  const dropVoicing={level:.47,attack:.026,frequency:1850,q:1.6,db:-6};
  const otherVoicing={level:1,attack:.009};
  const wasteVoicing={level:.75,attack:.021};
  const penLevel=.53;
  const voiceFor=id=>id==='drop-in-glass'?dropVoicing:id==='waste-liquid'?wasteVoicing:otherVoicing;
  const mixFor=view=>breezeGains[view]??breezeGains.room;
  // Delay from the start of the animation to the physical contact, in seconds.
  const cues={
    lift:['pipette-lift',.09],lower:['pipette-rest',.26],dial:['dial',0],
    aspirate:['aspirate',.50],aspirateSample:['aspirate',.45],
    transfer:['drop-in-glass',.49],depositSample:['drop-in-glass',.48],
    mix:['mixer-start',.05],discard:['waste-liquid',.535],
    bookLower:['notebook',.316]
  };
  const effects=[...new Set(Object.values(cues).map(x=>x[0]).concat(['probe-scan','calendar','desk-pen']))];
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
  if(typeof document==='undefined')return {mixFor,softLoop,cues,effects,ambient,voiceFor};
  const btn=document.getElementById('lab-sound'), live=document.getElementById('lab-sound-status');
  const AudioCtor=window.AudioContext??window.webkitAudioContext;
  let ctx,master,windowGain,fxGain,dropTone,loopNodes=[],loader,requested=false,serial=0;
  let current='calendar',lastJob=null,phase='off';
  let penContact=false,penVoice=null,penCursor=0;
  const files=new Map(),voices=new Set(), heardDates=new Set(), lastPlayed=new Map();
  const states={off:'Lab sound off',loading:'Loading lab sound',on:'Lab sound on',
    partial:'Lab sound on; some sounds could not load',paused:'Lab sound paused; tap to resume',error:'Could not load lab sound; tap to retry',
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
  function gate(){
    if(!ctx)return;
    const now=ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(audible()?1:0,now,.045);
    syncPen();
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
    const data=ambient.includes(id)||id==='desk-pen'?softLoop(ctx,audio):audio;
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
      // Resume synchronously in this button gesture, before awaiting network I/O.
      const ready=ctx.resume();
      if(!loader)loader=Promise.allSettled([...ambient,...effects].filter(id=>!files.has(id)).map(decode));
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
  function play(id,delay=0){
    if(!audible())return false;
    const buffer=files.get(id);
    if(!buffer||voices.size>=8)return false;
    const now=ctx.currentTime;
    if(now-(lastPlayed.get(id)??-Infinity)<(repeatGap[id]??0))return false;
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
    source.onended=()=>{voices.delete(source);source.disconnect();edge.disconnect();};
    source.start(when);return true;
  }
  function mark(id,delay){
    if(heardDates.has(id))return;
    if(play('calendar',delay))heardDates.add(id);
  }
  window.addEventListener('after-hours',({detail})=>{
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
  if(AudioCtor)btn.addEventListener('click',()=>requested&&phase!=='paused'?mute():enable());
  else{btn.disabled=true;status('unavailable');}
  return {play,mark};
})();
if(typeof module!=='undefined')module.exports=LabSound;
