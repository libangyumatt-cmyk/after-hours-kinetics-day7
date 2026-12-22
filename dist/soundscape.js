'use strict';
const LabSound=(()=>{
  // The window is the default bed; camera gain preserves its distance.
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
  // Sparse clusters of overlapping dry leaf flicks. Silence on both
  // ends keeps the loop seamless without scheduling per-leaf timers.
  function leavesLoop(ctx){
    const hz=16000,buffer=ctx.createBuffer(1,19*hz,hz),out=buffer.getChannelData(0);
    let seed=416;
    const random=()=>(seed=seed*16807%2147483647)/2147483647;
    for(const [at,len,level] of [[.25,1.5,1],[5.2,.75,.64],[10.8,2.4,.93],[15.6,.8,.52]]){
      for(let k=0;k<len*16;k++){
        const start=Math.floor((at+random()*len)*hz),n=Math.floor((.06+.29*random())*hz);
        const gain=level*(.012+.027*random()),cut=.32+.39*random();
        let high=0,low=0,air=0;
        for(let i=0;i<n;i++){
          high+=cut*(random()-.5-high);
          low+=.23*(high-low);
          air+=.58*(high-low-air);
          const u=i/n;
          out[start+i]+=gain*air*6*u*(1-u)**2;
        }
      }
    }
    return buffer;
  }
  // Soft filtered duct airflow with a faint, phase-matched fan tone.
  function hoodLoop(ctx){
    const hz=12000,src=ctx.createBuffer(1,5*hz,hz),data=src.getChannelData(0);
    let seed=139,air=0,soft=0,low=0;
    for(let i=0;i<data.length;i++){
      seed=seed*16807%2147483647;
      air+=.26*(seed/2147483647-.5-air);
      soft+=.24*(air-soft);low+=.047*(soft-low);
      data[i]=.043*(soft-low);
    }
    const loop=softLoop(ctx,src),out=loop.getChannelData(0);
    const cycles=Math.round(111*out.length/hz);
    for(let i=0;i<out.length;i++){
      const t=2*Math.PI*i/out.length,phase=cycles*t+.12*Math.sin(2*t);
      out[i]+=.0023*Math.sin(phase)+.0012*Math.sin(2*phase+.7);
    }
    return loop;
  }
  // The slider sets the level at the sash. Treat the broad opening as
  // a near field, then roll off smoothly over the width of the hood.
  function hoodGain(distance){
    const beyond=Math.max(0,distance-.9);
    return 1/(1+(beyond/2.4)**2);
  }
  // Blue Hour has a fading final chord and a quiet lead-in. Mix the
  // opening over that tail in place, then loop back past the overlap.
  // The first play still starts with the original, unmodified attack.
  const pianoOverlap=2.4;
  function joinPiano(buffer){
    const n=Math.round(buffer.sampleRate*pianoOverlap);
    if(buffer.length<2*n)throw new Error('Incomplete piano track');
    for(let c=0;c<buffer.numberOfChannels;c++){
      const data=buffer.getChannelData(c);
      for(let i=0;i<n;i++){
        const j=data.length-n+i;
        const u=Math.min(1,i/(.10*buffer.sampleRate));
        const v=Math.min(1,(n-1-i)/(.10*buffer.sampleRate));
        data[j]=data[j]*v*v*(3-2*v)+data[i]*u*u*(3-2*u);
      }
    }
    return buffer;
  }
  // One mono impulse preserves the piano's stereo image. The earliest
  // reflections fuse with the attack; the diffuse tail loses treble first.
  const roomMix={trim:.91,send:.16};
  function roomImpulse(ctx){
    const hz=ctx.sampleRate,b=ctx.createBuffer(1,Math.round(.32*hz),hz);
    const x=b.getChannelData(0);
    for(const [ms,level] of [[6.8,.52],[10.7,.39],[15.3,-.31],[21.1,.23],[27.5,-.17]]){
      x[Math.round(hz*ms/1000)]=level;
    }
    let seed=9227,bass=0,soft=0;
    const highpass=1-Math.exp(-2*Math.PI*150/hz);
    for(let i=0;i<x.length;i++){
      const t=i/hz;
      if(t>.013){
        seed=seed*16807%2147483647;
        const scatter=(seed/2147483647-.5)*Math.sqrt(200/hz);
        x[i]+=scatter*Math.min(1,(t-.013)/.008)*Math.exp(-(t-.013)/.047);
      }
      bass+=highpass*(x[i]-bass);
      const cutoff=5500/(1+12*t);
      soft+=(1-Math.exp(-2*Math.PI*cutoff/hz))*(x[i]-bass-soft);
      x[i]=soft*Math.min(1,(x.length-1-i)/(.012*hz));
    }
    return b;
  }
  // A deliberately musical two-note call for the fictional drill. Its
  // silent tail makes a seamless Web Audio loop without a timer or a file.
  function drillCall(ctx){
    const hz=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.round(hz*2.85),hz);
    const out=buffer.getChannelData(0);
    for(const [start,freq,level] of [[0,587,.53],[.51,784,.46],[1.15,587,.36]]){
      const begin=Math.round(start*hz);
      for(let j=0;j<hz*.68;j++){
        const t=j/hz,a=2*Math.PI*freq*t;
        const env=Math.min(1,t/.055)**2*Math.exp(-3.6*t)*Math.min(1,(.68-t)/.12);
        out[begin+j]+=level*env*(Math.sin(a)+.23*Math.sin(2*a)+.08*Math.sin(3*a));
      }
    }
    return buffer;
  }
  if(typeof document==='undefined')return {drillCall,roomImpulse,roomMix,pianoOverlap,joinPiano,hoodGain,mixFor,softLoop,stirLoop,turnBuffer,leavesLoop,hoodLoop,cues,effects,ambient,voiceFor,equipment};
  const btn=document.getElementById('lab-sound'),live=document.getElementById('lab-sound-status');
  function read(key){
    try{return localStorage.getItem(key);}catch{return null;}
  }
  function save(key,value){
    try{localStorage.setItem(key,String(value));}catch{}
  }
  function percent(key,fallback){
    const raw=read(key);
    return /^\d{1,3}$/.test(raw)&&Number(raw)<=100?Number(raw):fallback;
  }
  // Freeze the old shared volume for operations. Wind starts at the same
  // level until explicitly adjusted, including on pre-mixer saves.
  const effectsLevel=percent('after-hours/volume/v1',100)/100;
  function channel(id,fallback,makeLoop,player){
    const key='after-hours/ambient/'+id+'/v1';
    const check=makeLoop&&document.getElementById(id+'-on');
    const slider=document.getElementById(makeLoop?id+'-volume':'lab-volume');
    const readout=document.getElementById(makeLoop?id+'-value':'volume-value');
    let buffer;
    const layer={slider,check,level:percent(key,fallback),
      voice:makeLoop&&gatedLoop(player?makeLoop:()=>buffer??=makeLoop(ctx),.085,player)};
    function display(){
      slider.value=String(layer.level);
      readout.textContent=layer.level+'%';
      slider.setAttribute('aria-valuetext',readout.textContent);
    }
    display();
    slider.addEventListener('input',()=>{
      layer.level=Number(slider.value);
      display();save(key,layer.level);
      if(check)syncLayers();else applyMix(current,.045);
    });
    if(check){
      check.checked=read(key+'/enabled')==='on';
      check.addEventListener('change',()=>{
        save(key+'/enabled',check.checked?'on':'off');
        syncLayers();
      });
    }
    return layer;
  }
  const wind=channel('wind',Math.round(effectsLevel*100));
  const hood=channel('hood',35,hoodLoop);
  const tracks={
    'blue-hour':{title:'Blue Hour',gain:.15,start:pianoOverlap,trim:0},
    // The final 1.43 s is below -94 dBFS. Leave a breath after the
    // resolution in D major before restarting the intact minor opening.
    'last-light':{title:'Last Light',gain:.11,start:0,trim:.8}
  };
  const trackKey='after-hours/ambient/piano/v1/track';
  const picker=document.getElementById('piano-track'),savedTrack=read(trackKey);
  let selected=Object.hasOwn(tracks,savedTrack)?savedTrack:'blue-hour';
  const roomKey='after-hours/ambient/piano/v1/room';
  const roomCheck=document.getElementById('piano-room');
  roomCheck.checked=read(roomKey)==='on';
  roomCheck.addEventListener('change',()=>{
    save(roomKey,roomCheck.checked?'on':'off');
    syncLayer(piano);
  });
  let impulse;
  // The dry path stays connected. Both paths end at the same volume
  // envelope, so a fading song cannot leave a tail on the next track.
  function pianoMix(voice,level){
    const on=roomCheck.checked;
    if(on&&!voice.room){
      const reverb=ctx.createConvolver(),wet=ctx.createGain();
      reverb.normalize=false;
      reverb.buffer=impulse??=roomImpulse(ctx);
      wet.gain.value=0;
      voice.source.connect(reverb);reverb.connect(wet);wet.connect(voice.edge);
      voice.room={reverb,wet,on:false};
    }
    const room=voice.room;
    if(room&&room.on!==on){
      room.on=on;
      room.wet.gain.setTargetAtTime(on?roomMix.send:0,ctx.currentTime,.085);
    }
    return on?level*roomMix.trim:level;
  }
  const piano=channel('piano',30,pianoBuffer,{current:()=>tracks[selected],refresh:()=>syncLayer(piano),mix:pianoMix});
  const layers=[channel('leaves',45,leavesLoop),hood,piano];
  const pianoStatus=document.getElementById('piano-status');
  const pianoLoading=new Set();
  picker.value=selected;
  picker.addEventListener('change',()=>{
    if(!Object.hasOwn(tracks,picker.value)||picker.value===selected)return;
    selected=picker.value;save(trackKey,selected);
    pianoStatus.textContent='';
    syncLayer(piano);
  });
  // Load on audible demand only. A late decode may populate the cache,
  // but only the current choice may change the status or start a voice.
  function pianoBuffer(){
    const id=selected;
    if(files.has(id))return files.get(id);
    pianoStatus.textContent='Loading '+tracks[id].title+'…';
    if(pianoLoading.has(id))return;
    pianoLoading.add(id);
    decode(id).then(()=>{
      pianoLoading.delete(id);
      if(selected!==id)return;
      pianoStatus.textContent='';
      syncLayer(piano);
    },()=>{
      pianoLoading.delete(id);
      if(selected===id&&piano.check.checked&&piano.level&&audible())
        pianoStatus.textContent=tracks[id].title+' unavailable. Switch it off and on to retry.';
    });
  }
  let proximity=0;
  function syncLayer(layer){
    if(!ctx)return;
    // The mastered recording is louder than the ambient stems.
    const gain=layer===hood ? proximity : layer===piano ? tracks[selected].gain : 1;
    if(layer===piano&&(!layer.check.checked||!layer.level||!audible()))pianoStatus.textContent='';
    layer.voice(layer.check.checked&&layer.level?1:0,layer.level/100*gain,master);
  }
  function syncLayers(){
    for(const layer of layers)syncLayer(layer);
  }
  function setHoodDistance(distance){
    const gain=hoodGain(distance);
    if(gain===proximity)return;
    proximity=gain;
    // Keep the same loop running even across the stockroom threshold.
    // gatedLoop ramps its edge gain and ignores unchanged targets.
    syncLayer(hood);
  }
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
  function applyMix(view=current,fade=.24){
    if(!ctx)return;
    windowGain.gain.setTargetAtTime(mixFor(view)*wind.level/100,ctx.currentTime,fade);
  }
  function applyVolume(){
    if(!ctx)return;
    const now=ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(audible()?1:0,now,.045);
  }
  function gate(){
    if(!ctx)return;
    applyVolume();
    if(!audible())stopContact();
    syncPen();syncMachines();syncLayers();syncDrill();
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
    fxGain=ctx.createGain();fxGain.gain.value=.59*effectsLevel;fxGain.connect(master);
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
    const data=id==='blue-hour'?joinPiano(audio):
      ambient.includes(id)||id==='tap-flow'||id==='desk-pen'?softLoop(ctx,audio):audio;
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
  const audible=()=>requested&&ctx&&!away&&!document.hidden&&ctx.state==='running'&&['on','partial'].includes(phase);
  // A reversible envelope per machine or optional layer. Rapid toggles
  // reuse a fading voice, and steady scene redraws schedule nothing.
  function gatedLoop(getBuffer,attack,player){
    let voice=null,retire=null,cursor=0,cursorTrack;
    function stop(){
      clearTimeout(retire);retire=null;
      if(!voice)return;
      // Resume the music after mute/backgrounding instead of replaying
      // the opening. The other loops still restart at their usual offset.
      if(player){
        const {loopStart,loopEnd}=voice.source;
        cursor+=ctx.currentTime-voice.started;
        const length=loopEnd-loopStart;
        if(cursor>=loopEnd)cursor=loopStart+(cursor-loopStart)%length;
      }
      voice.source.stop(ctx.currentTime);
      if(voice.room){
        voice.room.reverb.disconnect();voice.room.wet.disconnect();
      }
      voice.source.disconnect();voice.edge.disconnect();voice=null;
    }
    return (rate,level=.42,output=fxGain)=>{
      if(!ctx||away||document.hidden||ctx.state!=='running'){stop();return;}
      const track=player?.current();
      if(!rate||!audible()||(voice&&voice.track!==track)){
        if(voice&&retire===null){
          voice.edge.gain.setTargetAtTime(0,ctx.currentTime,.024);
          // Finish the release before starting the next song. A quick
          // reversal cancels retirement and reuses this same voice.
          retire=setTimeout(()=>{
            stop();
            if(player&&cursorTrack!==player.current())player.refresh();
          },160);
        }
        return;
      }
      if(!voice){
        const buffer=getBuffer();
        if(!buffer)return;
        const source=ctx.createBufferSource(),edge=ctx.createGain();
        source.buffer=buffer;source.loop=true;edge.gain.value=0;
        if(rate!==1)source.playbackRate.value=rate;
        source.connect(edge);edge.connect(output);
        if(player){
          if(cursorTrack!==track){cursorTrack=track;cursor=0;}
          source.loopStart=track.start;source.loopEnd=buffer.duration-track.trim;
        }
        voice={source,edge,rate,track,started:ctx.currentTime};source.start(voice.started,cursor);
      }else{
        if(rate!==voice.rate){
          voice.rate=rate;
          voice.source.playbackRate.setTargetAtTime(rate,ctx.currentTime,.085);
        }
      }
      if(player)level=player.mix(voice,level);
      if(retire===null&&voice.level===level)return;
      clearTimeout(retire);retire=null;
      voice.level=level;
      voice.edge.gain.setTargetAtTime(level,ctx.currentTime,attack);
    };
  }
  const flow=gatedLoop(()=>files.get('tap-flow'),.060);
  const motor=gatedLoop(()=>motorBuffer??=stirLoop(ctx),.055);
  let drillLevel=0,drillBuffer;
  const drill=gatedLoop(()=>drillBuffer??=drillCall(ctx),.06);
  function syncDrill(){
    drill(effectsLevel&&drillLevel?1:0,drillLevel);
  }
  function setDrillSignal(level){
    if(level===drillLevel)return;
    drillLevel=level;syncDrill();
  }
  function syncMachines(){
    flow(running?1:0);
    motor(effectsLevel&&rpm?1+(rpm-450)/2500:0);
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
    if(free||current!=='calendar'||!audible()||!effectsLevel)return false;
    if(!files.has('turn-page'))files.set('turn-page',turnBuffer(ctx));
    return play('turn-page');
  }
  function mark(id,delay){
    if(heardDates.has(id))return;
    if(play('calendar',delay))heardDates.add(id);
  }
  window.addEventListener('after-hours',({detail})=>{
    if(detail.view!=='safety')setDrillSignal(0);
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
  window.addEventListener('pagehide',()=>{away=true;gate();});
  window.addEventListener('pageshow',()=>{away=false;gate();});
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
  }else{
    for(const {slider,check} of [wind,...layers]){
      slider.disabled=true;
      if(check)check.disabled=true;
    }
    roomCheck.disabled=true;btn.disabled=true;status('unavailable');
  }
  return {play,turnPage,mark,stopContact,setHoodDistance,setDrillSignal};
})();
if(typeof module!=='undefined')module.exports=LabSound;
