'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sound=require('../dist/soundscape');
test('the window breeze is the only default bed and its camera gains are preserved',()=>{
  assert.deepEqual(sound.ambient,['window-breeze']);
  assert.equal(sound.mixFor('room'),1);
  assert.equal(sound.mixFor('window'),1.26);
  assert.equal(sound.mixFor('desk'),.34);
  assert.equal(sound.mixFor('probe'),.57);
});
function buffer(channels,length,sampleRate){
  const data=Array.from({length:channels},()=>new Float32Array(length));
  return {numberOfChannels:channels,length,sampleRate,getChannelData:i=>data[i]};
}
test('codec padding is removed and both channels crossfade into the next start',()=>{
  const b=buffer(2,1000,1000);
  const a=b.getChannelData(0),z=b.getChannelData(1);
  for(let i=28;i<972;i++){a[i]=i/1000;z[i]=-i/1000;}
  const loop=sound.softLoop({createBuffer:buffer},b);
  assert.equal(loop.length,889);
  for(const i of [0,1]){
    const c=loop.getChannelData(i);
    assert.ok(Math.abs(c[0]-c.at(-1))<.003);
    assert.ok(c[0]*(i?-1:1)>.07);
  }
});
test('active cues are packaged; timer and hood have no playback assets',()=>{
  assert.equal(sound.effects.length,11+sound.equipment.length);
  assert.ok(sound.effects.includes('desk-pen')&&sound.effects.includes('calendar'));
  assert.equal(sound.cues.wait,undefined);
  assert.ok(!sound.effects.includes('time-advance'));
  assert.ok(sound.cues.transfer[1]>.4);
  assert.deepEqual(sound.cues.discard,['waste-liquid',.535]);
  for(const id of [...sound.ambient,...sound.effects]){
    assert.ok(fs.statSync(path.join(__dirname,'../dist/audio/',id+'.mp3')).size>512,id);
  }
  for(const id of ['fume-hood','time-advance']){
    assert.ok(!fs.existsSync(path.join(__dirname,'../dist/audio/',id+'.mp3')),id);
  }
});

test('drop has its own gentle attack and waste is quieter than a generic cue',()=>{
  assert.ok(sound.voiceFor('drop-in-glass').level<.5);
  assert.ok(sound.voiceFor('drop-in-glass').attack>sound.voiceFor('notebook').attack);
  assert.ok(sound.voiceFor('waste-liquid').level<sound.voiceFor('notebook').level);
  assert.ok(sound.voiceFor('waste-liquid').attack>sound.voiceFor('notebook').attack);
  assert.equal(sound.voiceFor('notebook').level,1);
});

test('notebook is silent while lifting and only sounds near set-down',()=>{
  assert.equal(sound.cues.bookLift,undefined);
  assert.deepEqual(sound.cues.bookLower,['notebook',.316]);
  const desk=fs.readFileSync(path.join(__dirname,'../dist/bench-lessons.js'),'utf8');
  assert.ok(!desk.includes("LabSound.play('notebook'"));
});

test('stock and sample aspiration share a dry cue at their respective fill timing',()=>{
  assert.deepEqual(sound.cues.aspirate,['aspirate',.50]);
  assert.deepEqual(sound.cues.aspirateSample,['aspirate',.45]);
  assert.notEqual(sound.cues.transfer[0],sound.cues.aspirate[0]);
});

test('the Lab contacts are quiet one-shots outside Guided tool jobs',()=>{
  assert.deepEqual(sound.equipment,['glass-rest','tap-open','tap-close','pour','tare','scoop','grains','paper-rest','kit-move','kit-shelf']);
  for(const id of sound.equipment){
    assert.ok(sound.effects.includes(id));
    assert.ok(!sound.ambient.includes(id));
    assert.ok(!Object.values(sound.cues).some(([name])=>name===id));
    assert.ok(sound.voiceFor(id).level<sound.voiceFor('drop-in-glass').level);
    assert.ok(sound.voiceFor(id).attack>=.01);
  }
});

function soundHarness(saved='off',level=null,storage=new Map(),fetchMusic){
  if(saved!==null)storage.set('after-hours/sound/v1',saved);
  if(level!==null)storage.set('after-hours/volume/v1',level);
  const vm=require('node:vm'),sources=[],elements={};
  const node=()=>Object.assign(new EventTarget(),{
    dataset:{},outputs:[],connect(output){this.outputs.push(output);this.output??=output;},disconnect(){this.disconnected=true;},setAttribute(){},
    gain:{cancelScheduledValues(){},setTargetAtTime(value){this.target=value;},setValueAtTime(){},linearRampToValueAtTime(){}}
  });
  let ctx;
  class AudioContext extends EventTarget {
    constructor(){super();ctx=this;this.currentTime=1;this.state='suspended';this.resumes=0;this.destination={};this.sampleRate=48000;this.convolvers=[];}
    resume(){this.resumes++;this.state='running';return Promise.resolve();}
    createGain(){return node();}
    createConvolver(){const c=node();this.convolvers.push(c);return c;}
    createBuffer(...args){return buffer(...args);}
    createBiquadFilter(){return {...node(),frequency:{},Q:{}};}
    decodeAudioData(file,ok){
      if(file.includes('last-light'))ok({...buffer(2,96837,1000),duration:96.837,file});
      else if(file.includes('blue-hour'))ok({...buffer(2,65000,1000),duration:65,file});
      else ok({...buffer(1,100,1000),duration:.3,file});
    }
    createBufferSource(){
      const source=Object.assign(node(),{
        playbackRate:{value:1,setTargetAtTime(value,time,tau){this.target=value;this.tau=tau;}},
        start(t,offset){this.startAt=t;this.offset=offset;sources.push(this);},stop(t){this.stopAt=t;}
      });
      return source;
    }
  }
  const window=Object.assign(node(),{AudioContext});
  const document=Object.assign(node(),{getElementById:id=>elements[id]??=node()});
  const listeners={},timers=new Set();
  document.addEventListener=(type,fn)=>listeners[type]=fn;
  const file=fs.readFileSync(require.resolve('../dist/soundscape'),'utf8');
  const audio=vm.runInNewContext(file+'\nLabSound',{
    window,document,localStorage:{getItem:key=>storage.get(key)??null,
      setItem:(key,value)=>storage.set(key,value)},setTimeout(fn,ms){if(ms===160)timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn),fetch:async url=>{
      if(fetchMusic&&/blue-hour|last-light/.test(url))await fetchMusic(url);
      return {ok:true,arrayBuffer:async()=>url};
    }
  });
  const toggle=()=>elements['lab-sound'].dispatchEvent(new Event('click'));
  const scene=changes=>window.dispatchEvent(Object.assign(new Event('after-hours'),{
    detail:{free:{},view:'room',cameraReset:0,...changes}
  }));
  elements['lab-sound'].contains=target=>target===elements['lab-sound'];
  const gesture=(type,target=document,isTrusted=true)=>listeners[type]({type,target,isTrusted,pointerType:'touch'});
  return {window,document,flush:()=>{for(const fn of timers)fn();},getContext:()=>ctx,audio,scene,toggle,sources,elements,storage,preference:()=>storage.get('after-hours/sound/v1')??null,level:()=>storage.get('after-hours/volume/v1'),gesture};
}

test('default sound unlocks once on touch release and honors deliberate mute',async()=>{
  const h=soundHarness(null),speaker=h.elements['lab-sound'];
  assert.equal(speaker.dataset.soundState,'ready');
  h.gesture('pointerup',speaker);
  h.gesture('click',undefined,false);
  h.gesture('pointerdown');
  assert.equal(h.getContext().resumes,0);
  h.gesture('pointerup');
  h.gesture('touchend');
  h.gesture('click');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.getContext().resumes,1);
  assert.equal(h.sources.length,1);
  assert.equal(speaker.dataset.soundState,'on');
  h.toggle();
  assert.equal(h.preference(),'off');
  h.gesture('touchend');
  assert.equal(speaker.dataset.soundState,'off');
});

test('saved mute blocks Lab playback until enabled, contacts replace pending starts',async()=>{
  const {getContext,audio,scene,toggle,sources,elements,gesture,preference}=soundHarness();
  scene({});
  gesture('touchend');
  assert.equal(audio.play('tap-open'),false);
  assert.equal(getContext(),undefined);
  toggle();
  assert.equal(preference(),'on');
  const ctx=getContext();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(elements['lab-sound'].dataset.soundState,'on');
  assert.equal(sources.length,1);
  assert.ok(sources[0].loop);
  scene({free:null});
  assert.equal(audio.play('tare'),false);
  assert.ok(audio.play('notebook'));
  scene({});
  assert.ok(audio.play('glass-rest',.21));
  const glass=sources.at(-1);
  assert.equal(glass.startAt,1.21);
  assert.equal(audio.play('glass-rest',.21),false);
  assert.ok(audio.play('tap-open'));
  const open=sources.at(-1);
  assert.equal(glass.stopAt,1);
  glass.onended(); // An old callback cannot clear the newer contact.
  ctx.currentTime+=.04;
  assert.ok(audio.play('tap-close'));
  assert.ok(open.stopAt>ctx.currentTime&&open.stopAt<=ctx.currentTime+.01);
  for(const change of [{cameraReset:1},{bookOpen:true},{view:'calendar'},{free:null}]){
    scene({});ctx.currentTime++;
    assert.ok(audio.play('pour',.35));
    const pour=sources.at(-1);
    scene({});assert.equal(pour.stopAt,undefined);
    scene(change);assert.equal(pour.stopAt,ctx.currentTime);
  }
  scene({});
  assert.ok(audio.play('scoop',.56));
  const scoop=sources.at(-1);
  toggle();
  assert.equal(scoop.stopAt,ctx.currentTime);
  assert.equal(audio.play('grains'),false);
  assert.equal(sources[0].stopAt,undefined);
});

test('motor hum has phone-audible harmonics, controlled headroom and a smooth loop',()=>{
  const buf=sound.stirLoop({createBuffer:buffer}),samples=buf.getChannelData(0);
  const gain=.42*.59;
  let peak=0,power=0;
  for(const x of samples){
    peak=Math.max(peak,Math.abs(x)*gain);
    power+=(x*gain)**2;
  }
  const db=10*Math.log10(power/samples.length);
  assert.ok(db>-46&&db<-42&&peak<.03);
  // Check both the sample join and the change of slope around the wrap.
  const jump=samples[0]-samples.at(-1);
  assert.ok(Math.abs(jump)*gain<.0001);
  for(const step of [samples[1]-samples[0],samples.at(-1)-samples.at(-2)])
    assert.ok(Math.abs(step-jump)*gain<.00015);
  // The lower register carries the motor, while a smaller speaker can
  // reproduce its housing vibrations even if it rolls off below 200 Hz.
  function strength(hz){
    const bin=Math.round(hz*samples.length/buf.sampleRate);
    let x=0,y=0;
    for(let i=0;i<samples.length;i++){
      const phase=2*Math.PI*i*bin/samples.length;
      x+=samples[i]*Math.cos(phase);y+=samples[i]*Math.sin(phase);
    }
    return 2*gain*Math.hypot(x,y)/samples.length;
  }
  const base=16*Math.round(7.5*samples.length/buf.sampleRate)*buf.sampleRate/samples.length;
  assert.ok(base>110&&base<140);
  assert.ok(strength(base)>.004&&strength(2*base)>.002&&strength(3*base)>.001);
});

test('one motor tracks the actual wet, seated bar through rate changes, lift, mute, background and mode changes',async()=>{
  const h=soundHarness(null,'45');
  const run=(magnet={},v={slot:'plate',ml:32})=>h.scene({glass:{
    magnet:{on:true,bar:true,rpm:450,...magnet},running:true,vessels:{beaker:v}
  }});
  const motors=()=>h.sources.filter(s=>s.loop&&!s.buffer.file&&!s.disconnected);
  const ready=()=>new Promise(resolve=>setImmediate(resolve));
  run();h.gesture('touchend');run({paused:true});await ready();
  run({bar:false});run({},{slot:'plate',ml:0});run({},{slot:'hand',ml:12});
  assert.equal(motors().length,0);
  run();const original=motors()[0],edge=original.output,master=edge.output.output;
  assert.equal(master.gain.target,1);assert.equal(edge.output.gain.value,.59*.45);assert.equal(edge.gain.target,.42);
  run({rpm:750});assert.equal(original.playbackRate.target,1.12);
  assert.ok(original.playbackRate.tau>.05);
  for(let i=0;i<9;i++){run({on:false});assert.equal(edge.gain.target,0);run();run();}
  h.flush();assert.deepEqual(motors(),[original]);
  run({paused:true});h.flush();assert.equal(motors().length,0);
  assert.equal(h.sources[1].stopAt,undefined);
  run({rpm:150});assert.equal(motors()[0].playbackRate.value,.88);
  const resumed=motors()[0],slider=h.elements['lab-volume'];
  slider.value='0';slider.dispatchEvent(new Event('input'));h.flush();
  assert.deepEqual(motors(),[resumed]);
  slider.value='67';slider.dispatchEvent(new Event('input'));
  assert.deepEqual(motors(),[resumed]);assert.equal(edge.output.gain.value,.59*.45);
  h.toggle();h.flush();assert.equal(motors().length,0);
  h.toggle();await ready();assert.equal(motors().length,1);
  h.document.hidden=true;h.gesture('visibilitychange');assert.equal(motors().length,0);
  h.document.hidden=false;h.gesture('visibilitychange');assert.equal(motors().length,1);
  h.window.dispatchEvent(new Event('pagehide'));run();assert.equal(motors().length,0);
  h.window.dispatchEvent(new Event('pageshow'));assert.equal(motors().length,1);
  h.scene({free:null});h.flush();assert.equal(motors().length,0);
  run();h.scene({cameraReset:2});h.flush();assert.equal(motors().length,0);
});

test('lifting a spinning beaker and then storing the empty plate leaves no motor voice',async()=>{
  const G=require('../dist/glassware'),glass=G.create(),h=soundHarness(null);
  const draw=()=>h.scene({glass}),active=()=>h.sources.filter(s=>!s.buffer.file&&!s.disconnected);
  G.move(glass,'beaker','hand');G.move(glass,'beaker','plate');
  glass.vessels.beaker.ml=42;G.motor(glass,'bar');G.motor(glass,'motor');
  draw();h.gesture('touchend');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(active().length,1);
  const voice=active()[0];
  draw();draw();assert.deepEqual(active(),[voice]);
  G.move(glass,'beaker','hand');draw();h.flush();
  assert.equal(active().length,0);
  G.move(glass,'beaker','sink');draw();h.audio.play('kit-shelf');draw();
  assert.equal(active().length,0);
});

test('running tap follows latest scene through unlock, quick toggles, mute, reset and page changes',async()=>{
  const h=soundHarness(null),open=()=>h.scene({glass:{running:true}}),close=()=>h.scene({glass:{running:false}});
  const loops=()=>h.sources.filter(s=>s.loop&&s.buffer.file.includes('tap-flow')&&!s.disconnected);
  const ready=()=>new Promise(resolve=>setImmediate(resolve));
  open();h.gesture('touchend');close();await ready();
  assert.equal(loops().length,0);
  open();const original=loops()[0];assert.ok(original);
  for(let i=0;i<8;i++){close();open();open();}
  h.flush();assert.deepEqual(loops(),[original]);
  h.toggle();h.flush();assert.equal(loops().length,0);
  h.toggle();await ready();assert.equal(loops().length,1);
  h.window.dispatchEvent(new Event('pagehide'));open();assert.equal(loops().length,0);
  h.window.dispatchEvent(new Event('pageshow'));assert.equal(loops().length,1);
  h.document.hidden=true;h.gesture('visibilitychange');assert.equal(loops().length,0);
  h.document.hidden=false;h.gesture('visibilitychange');assert.equal(loops().length,1);
  h.scene({free:null});h.flush();assert.equal(loops().length,0);
  open();h.scene({cameraReset:2});h.flush();assert.equal(loops().length,0);
  const first=soundHarness(null);
  first.gesture('pointerup');first.scene({glass:{running:true}});await ready();
  assert.equal(first.sources.filter(s=>s.loop).length,2);
});

test('legacy shared level seeds wind and keeps running water and one-shots independent of wind',async()=>{
  const h=soundHarness(null,'35'),slider=h.elements['lab-volume'];
  const set=value=>{slider.value=String(value);slider.dispatchEvent(new Event('input'));};
  h.gesture('touchend');h.scene({glass:{running:true}});
  await new Promise(resolve=>setImmediate(resolve));
  const [breeze,water]=h.sources;
  assert.ok(breeze.loop&&water.loop);
  const master=breeze.output.output;
  assert.equal(master.output,h.getContext().destination);
  assert.equal(water.output.output.output,master);
  assert.equal(master.gain.target,1);assert.equal(breeze.output.gain.target,.35);
  assert.ok(h.audio.play('glass-rest'));
  assert.equal(h.sources.at(-1).output.output.output,master);
  set(0);assert.equal(breeze.output.gain.target,0);assert.equal(master.gain.target,1);
  set(82);assert.equal(breeze.output.gain.target,.82);assert.equal(water.output.output.gain.value,.59*.35);
  assert.equal(h.sources.length,3);
  assert.equal(h.preference(),null);
  h.toggle();set(17);
  assert.equal(master.gain.target,0);
  assert.equal(h.level(),'35');assert.equal(h.preference(),'off');
  h.toggle();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(master.gain.target,1);assert.equal(breeze.output.gain.target,.17);
  assert.equal(soundHarness('off','0').elements['lab-volume'].value,'0');
  for(const raw of [null,'','-8','101','NaN'])assert.equal(soundHarness('off',raw).elements['lab-volume'].value,'100');
});

test('equipment movement and shelf contact respect the master, mute, Guided and running water',async()=>{
  const h=soundHarness(null,'28');
  h.gesture('pointerup');h.scene({glass:{running:true}});
  await new Promise(resolve=>setImmediate(resolve));
  const [wind,water]=h.sources,master=wind.output.output;
  for(const id of ['kit-move','kit-shelf']){
    assert.ok(h.audio.play(id));
    const note=h.sources.at(-1);
    assert.equal(note.buffer.file,'audio/'+id+'.mp3');
    assert.equal(note.output.output.output,master);
    assert.equal(master.gain.target,1);assert.equal(note.output.output.gain.value,.59*.28);
    assert.ok(!note.loop&&!h.audio.play(id));
    assert.equal(water.stopAt,undefined);
    h.getContext().currentTime+=.4;
  }
  h.toggle();assert.ok(h.sources.at(-1).stopAt);
  assert.equal(master.gain.target,0);
  assert.ok(!h.audio.play('kit-move')&&!h.audio.play('kit-shelf'));
  h.toggle();await new Promise(resolve=>setImmediate(resolve));
  h.scene({free:null});
  assert.ok(!h.audio.play('kit-move')&&!h.audio.play('kit-shelf'));
});

test('calendar leaf has one short original paper voice on the master bus',async()=>{
  const h=soundHarness(null);h.scene({view:'calendar',free:null});
  h.gesture('touchend');await new Promise(resolve=>setImmediate(resolve));
  const n=h.sources.length;
  assert.ok(h.audio.turnPage());
  assert.equal(h.sources.length,n+1);
  const src=h.sources.at(-1),fx=src.output.output;
  assert.equal(fx.gain.value,.59);
  const data=src.buffer.getChannelData(0);
  assert.ok(data.length/src.buffer.sampleRate<.4);
  assert.ok(Math.abs(data[0])+Math.abs(data.at(-1))<1e-6);
  const rms=Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length)*.59;
  assert.ok(rms>.001&&rms<.004);
  assert.ok(Math.max(...data.map(Math.abs))*.59<.03);
  const slider=h.elements['lab-volume'];
  slider.value='30';slider.dispatchEvent(new Event('input'));
  assert.equal(fx.output.gain.target,1);
  slider.value='0';slider.dispatchEvent(new Event('input'));h.getContext().currentTime++;assert.ok(h.audio.turnPage());
  slider.value='60';slider.dispatchEvent(new Event('input'));h.toggle();
  assert.equal(h.audio.turnPage(),false);assert.equal(h.sources.length,n+2);
});

test('original ambient loops have soft peaks, leaf silences and a quiet fan join',()=>{
  for(const make of [sound.leavesLoop,sound.hoodLoop]){
    const a=make({createBuffer:buffer}).getChannelData(0);
    const peak=a.reduce((n,x)=>Math.max(n,Math.abs(x)),0);
    const rms=Math.sqrt(a.reduce((n,x)=>n+x*x,0)/a.length);
    assert.ok(peak<.025&&rms>.001&&rms<.004);
    assert.ok(Math.abs(a[0]-a.at(-1))<.001);
    if(make===sound.leavesLoop)assert.ok(a.filter(x=>!x).length>a.length/2);
  }
});

test('independent levels and switches survive rapid changes, mute, background and reload',async()=>{
  const h=soundHarness(null,'23'),e=h.elements;
  const set=(id,value)=>{
    e[id+'-volume'].value=String(value);
    e[id+'-volume'].dispatchEvent(new Event('input'));
  };
  const check=(id,value)=>{
    e[id+'-on'].checked=value;
    e[id+'-on'].dispatchEvent(new Event('change'));
  };
  const ready=()=>new Promise(resolve=>setImmediate(resolve));
  const extras=()=>h.sources.filter(s=>!s.buffer.file&&!s.disconnected);
  h.audio.setHoodDistance(.5);
  assert.equal(e['leaves-on'].checked,false);
  assert.equal(e['hood-on'].checked,false);
  h.gesture('touchend');await ready();
  const wind=h.sources[0].output,master=wind.output;
  h.scene({view:'room'});
  assert.equal(wind.gain.target,.23);
  assert.equal(extras().length,0);
  check('leaves',true);check('hood',true);
  const [leaves,hood]=extras();
  assert.equal(leaves.output.gain.target,.45);assert.equal(hood.output.gain.target,.35);
  assert.equal(leaves.output.output,master);assert.equal(hood.output.output,master);
  for(let i=0;i<8;i++){
    check('leaves',false);check('leaves',true);
    set('hood',0);set('hood',82);
  }
  h.flush();assert.deepEqual(extras(),[leaves,hood]);
  set('lab',0);set('leaves',63);
  assert.equal(wind.gain.target,0);assert.equal(master.gain.target,1);
  assert.equal(leaves.output.gain.target,.63);assert.equal(hood.output.gain.target,.82);
  set('leaves',0);h.flush();assert.deepEqual(extras(),[hood]);
  check('leaves',false);set('leaves',28);assert.deepEqual(extras(),[hood]);
  check('leaves',true);check('hood',false);h.flush();
  assert.equal(extras().length,1);assert.equal(extras()[0].output.gain.target,.28);
  check('hood',true);h.toggle();h.flush();assert.equal(extras().length,0);
  assert.equal(master.gain.target,0);
  set('lab',61);set('hood',77);assert.equal(extras().length,0);
  h.toggle();await ready();assert.equal(extras().length,2);
  h.scene({view:'desk'});assert.equal(wind.gain.target,.34*61/100);
  h.document.hidden=true;h.gesture('visibilitychange');assert.equal(extras().length,0);
  h.document.hidden=false;h.gesture('visibilitychange');assert.equal(extras().length,2);
  h.window.dispatchEvent(new Event('pagehide'));assert.equal(extras().length,0);
  h.window.dispatchEvent(new Event('pageshow'));assert.equal(extras().length,2);
  check('hood',false);
  const restored=soundHarness(null,null,h.storage),r=restored.elements;
  assert.equal(r['leaves-on'].checked,true);assert.equal(r['hood-on'].checked,false);
  assert.deepEqual(['lab','leaves','hood'].map(id=>r[id+'-volume'].value),['61','28','77']);
  restored.gesture('keydown');await ready();
  assert.equal(restored.sources.length,2);
  assert.equal(restored.sources[1].output.gain.target,.28);
  assert.equal(restored.level(),'23');
});

test('a previously silent effects bus stays silent after raising wind or enabling leaves',async()=>{
  const h=soundHarness('off','0');
  h.elements['leaves-on'].checked=true;
  h.elements['leaves-on'].dispatchEvent(new Event('change'));
  h.elements['lab-volume'].value='90';
  h.elements['lab-volume'].dispatchEvent(new Event('input'));
  assert.equal(h.getContext(),undefined);
  h.toggle();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.sources.length,2);
  h.scene({glass:{running:true}});
  assert.equal(h.sources.at(-1).output.output.gain.value,0);
  assert.equal(h.level(),'0');
});

test('hood approaches the slider maximum in the real standing bay and recedes across the room',()=>{
  const {hoodX,hoodZ,hoodCase}=require('../dist/room-layout.js');
  const {stepInLab,standingY}=require('../dist/lab-walk.js');
  const gain=({x,y,z})=>sound.hoodGain(Math.hypot(x-hoodX,y-1-(hoodCase.deck+.985)/2,z-hoodZ-hoodCase.front));
  let eye={x:.79,y:standingY,z:3.91};
  const gaze={x:0,z:-1};
  const start=gain(eye);
  assert.ok(start>.12&&start<.24);
  for(const dir of ['right','forward','left']){
    for(let i=0;i<80;i++){
      const next=stepInLab(eye,gaze,dir,.045);
      if(dir==='left'&&next.x<hoodX)break;
      assert.ok(Math.abs(gain(eye)-gain(next))<.03);
      eye=next;
    }
  }
  assert.equal(gain(eye),1);
  assert.ok(gain({x:-4,y:standingY,z:6.5})<.06);
  assert.equal(sound.hoodGain(Infinity),0);
  for(let d=0;d<14;d+=.05){
    assert.ok(sound.hoodGain(d)>0&&sound.hoodGain(d)<=1);
    assert.ok(sound.hoodGain(d)>=sound.hoodGain(d+.05));
  }
});

test('only the hood follows distance, using one fading voice across camera and stockroom changes',async()=>{
  const h=soundHarness(null),e=h.elements;
  h.audio.setHoodDistance(6);
  for(const id of ['hood-on','leaves-on']){
    e[id].checked=true;e[id].dispatchEvent(new Event('change'));
  }
  h.gesture('touchend');await new Promise(resolve=>setImmediate(resolve));
  const [wind,leaves,hood]=h.sources;
  const level=()=>hood.output.gain.target;
  const adjust=value=>{e['hood-volume'].value=String(value);e['hood-volume'].dispatchEvent(new Event('input'));};
  assert.equal(level(),.35*sound.hoodGain(6));
  for(const view of ['probe','rack','scan','desk','room']){
    h.scene({free:null,view});
    assert.equal(level(),.35*sound.hoodGain(6));
  }
  let calls=0;
  hood.output.gain.setTargetAtTime=function(value,time,tau){calls++;this.target=value;this.tau=tau;};
  for(let i=0;i<100;i++)h.audio.setHoodDistance(6);
  assert.equal(calls,0);
  for(let i=1;i<=60;i++)h.audio.setHoodDistance(6-i/10);
  assert.equal(level(),.35);
  adjust(81);assert.equal(level(),.81);
  h.audio.setHoodDistance(Infinity);assert.equal(level(),0);
  adjust(64);assert.equal(level(),0);
  h.audio.setHoodDistance(4);assert.equal(level(),.64*sound.hoodGain(4));
  assert.ok(hood.output.gain.tau>.05&&hood.output.gain.tau<.25);
  assert.equal(wind.output.gain.target,1);assert.equal(leaves.output.gain.target,.45);
  assert.equal(h.sources.length,3);
  adjust(0);h.audio.setHoodDistance(.2);h.flush();assert.ok(hood.disconnected);
  h.toggle();adjust(70);h.audio.setHoodDistance(3);
  assert.equal(h.sources.length,3);
  h.toggle();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(h.sources.at(-1).output.gain.target,.70*sound.hoodGain(3));
  e['hood-on'].checked=false;e['hood-on'].dispatchEvent(new Event('change'));h.flush();
  h.audio.setHoodDistance(.2);assert.equal(h.sources.filter(s=>!s.disconnected).length,2);
});

test('Blue Hour keeps the original attack and overlaps the fading chord right up to the loop point',()=>{
  const track=fs.readFileSync(path.join(__dirname,'../dist/audio/blue-hour.mp3'));
  assert.equal(require('node:crypto').createHash('sha256').update(track).digest('hex'),
    '7cfebd85015af5cbea0081a4bcd693b0041190aa361bb7a0f57e191831e9e8f9');
  assert.ok(!sound.ambient.includes('blue-hour')&&!sound.effects.includes('blue-hour'));
  const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
  for(const text of ['Blue Hour','Alexander Holm','Salamander Grand Piano V3','Yamaha C5',
    'https://sfzinstruments.github.io/pianos/salamander/','https://creativecommons.org/licenses/by/3.0/'])assert.ok(html.includes(text));
  const b=buffer(2,10000,1000),join=sound.pianoOverlap*b.sampleRate;
  for(let c=0;c<2;c++){
    const x=b.getChannelData(c);
    for(let i=0;i<x.length;i++)x[i]=Math.sin(i/(5+c))*.2;
  }
  const before=[b.getChannelData(0).slice(),b.getChannelData(1).slice()];
  assert.equal(sound.joinPiano(b),b);
  for(let c=0;c<2;c++){
    const x=b.getChannelData(c),prior=before[c];
    assert.deepEqual(x.slice(0,-join+1),prior.slice(0,-join+1));
    assert.equal(x.at(-1),prior[join-1]);
    assert.ok(Math.abs(x.at(-join+500)-prior.at(-join+500)-prior[500])<1e-6);
  }
  assert.throws(()=>sound.joinPiano(buffer(1,50,1000)),/Incomplete/);
});

test('piano waits for unlock, shares one load, honours last intent and resumes in the same phrase',async()=>{
  let resolve,requests=0;
  const h=soundHarness(null,'23',new Map(),url=>{
    assert.equal(url,'audio/blue-hour.mp3');requests++;
    return new Promise(ok=>resolve=ok);
  }),e=h.elements;
  const ready=()=>new Promise(done=>setImmediate(done));
  const set=(id,on)=>{e[id+'-on'].checked=on;e[id+'-on'].dispatchEvent(new Event('change'));};
  const adjust=n=>{e['piano-volume'].value=String(n);e['piano-volume'].dispatchEvent(new Event('input'));};
  const music=()=>h.sources.filter(s=>s.buffer.file?.includes('blue-hour')&&!s.disconnected);
  assert.equal(e['piano-on'].checked,false);
  assert.equal(e['piano-volume'].value,'30');
  h.gesture('pointerup');await ready();assert.equal(requests,0);
  set('piano',true);adjust(60);set('piano',false);set('piano',true);
  assert.equal(requests,1);h.toggle();resolve();await ready();
  assert.equal(music().length,0);
  h.toggle();await ready();
  const song=music()[0],ctx=h.getContext();
  assert.ok(song.loop);assert.equal(song.loopStart,sound.pianoOverlap);assert.equal(song.loopEnd,65);
  assert.equal(song.output.gain.target,.09);assert.equal(song.offset,0);
  assert.equal(song.output.output,h.sources[0].output.output);
  set('hood',true);set('leaves',true);h.audio.setHoodDistance(.5);
  const [hood,leaves]=h.sources.slice(-2);
  h.scene({glass:{running:true}});assert.ok(h.audio.play('glass-rest'));
  const fx=h.sources.at(-1).output.output;
  for(let i=0;i<8;i++){set('piano',false);set('piano',true);adjust(0);adjust(30);}
  h.flush();assert.deepEqual(music(),[song]);assert.equal(song.output.gain.target,.045);
  assert.equal(hood.output.gain.target,.35);assert.equal(leaves.output.gain.target,.45);
  assert.equal(fx.gain.value,.59*.23);assert.equal(h.sources[0].output.gain.target,.23);
  h.audio.setHoodDistance(Infinity);assert.equal(song.output.gain.target,.045);
  ctx.currentTime+=69;h.document.hidden=true;h.gesture('visibilitychange');
  assert.equal(music().length,0);
  h.document.hidden=false;h.gesture('visibilitychange');assert.equal(music().length,1);
  assert.ok(Math.abs(music()[0].offset-6.4)<1e-8);
  h.toggle();h.flush();assert.equal(music().length,0);
  h.toggle();await ready();assert.equal(music().length,1);assert.equal(requests,1);
  adjust(0);h.flush();assert.equal(music().length,0);
  adjust(42);assert.equal(music().length,1);
  const restored=soundHarness(null,null,h.storage);
  assert.equal(restored.elements['piano-on'].checked,true);
  assert.equal(restored.elements['piano-volume'].value,'42');
  assert.equal(restored.sources.length,0);
  restored.gesture('keydown');await ready();
  assert.equal(restored.sources.filter(s=>s.buffer.file?.includes('blue-hour')).length,1);
});

test('a failed music fetch does not block lab sounds and can be retried',async()=>{
  let tries=0;
  const h=soundHarness(null,null,new Map(),()=>{if(!tries++)throw new Error('offline');});
  const e=h.elements,activate=()=>e['piano-on'].dispatchEvent(new Event('change'));
  e['piano-on'].checked=true;activate();
  assert.equal(tries,0);
  h.gesture('touchend');await new Promise(done=>setImmediate(done));
  assert.match(e['piano-status'].textContent,/unavailable/);
  assert.ok(h.audio.play('notebook'));
  e['piano-on'].checked=false;activate();e['piano-on'].checked=true;activate();
  await new Promise(done=>setImmediate(done));
  assert.equal(tries,2);assert.equal(e['piano-status'].textContent,'');
  assert.equal(h.sources.at(-1).loopStart,sound.pianoOverlap);
});

const pianoTracks=['blue-hour','last-light'];
const activeSongs=h=>h.sources.filter(s=>pianoTracks.some(id=>s.buffer.file==='audio/'+id+'.mp3')&&!s.disconnected);
const readyForMusic=()=>new Promise(done=>setImmediate(done));
function chooseSong(h,id){
  const picker=h.elements['piano-track'];
  picker.value=id;picker.dispatchEvent(new Event('change'));
}
function enablePiano(h){
  const box=h.elements['piano-on'];
  box.checked=true;box.dispatchEvent(new Event('change'));
}

test('Last Light is the original local master, credited and not eagerly loaded',()=>{
  const track=fs.readFileSync(path.join(__dirname,'../dist/audio/last-light.mp3'));
  assert.equal(require('node:crypto').createHash('sha256').update(track).digest('hex'),
    '4ed67c492c6a5097ff922dff7d22a76a9fa615a088c6b15e7c784e0411797a0b');
  assert.ok(!sound.ambient.includes('last-light')&&!sound.effects.includes('last-light'));
  const html=fs.readFileSync(path.join(__dirname,'../dist/index.html'),'utf8');
  assert.match(html,/mixed for Blue Hour and Last Light/);
  assert.doesNotMatch(html,/last-light\.mp3/);
  assert.match(html,/option value="last-light">Last Light/);
});

test('select while off, migrate old choices, keep slider, and resume after the natural Last Light ending',async()=>{
  const key='after-hours/ambient/piano/v1';
  const storage=new Map([[key,'30'],[key+'/enabled','on']]);
  const legacy=soundHarness(null,null,storage);
  assert.equal(legacy.elements['piano-track'].value,'blue-hour');
  assert.equal(legacy.elements['piano-on'].checked,true);
  storage.set(key+'/enabled','off');
  const urls=[],h=soundHarness(null,null,storage,url=>urls.push(url)),e=h.elements;
  h.gesture('touchend');await readyForMusic();
  chooseSong(h,'last-light');
  assert.equal(e['piano-on'].checked,false);
  assert.equal(storage.get(key+'/track'),'last-light');
  assert.deepEqual(urls,[]);
  const r=soundHarness(null,null,storage,url=>urls.push(url)),f=r.elements;
  assert.equal(f['piano-track'].value,'last-light');assert.equal(f['piano-on'].checked,false);
  r.gesture('touchend');await readyForMusic();
  enablePiano(r);await readyForMusic();
  assert.deepEqual(urls,['audio/last-light.mp3']);
  const song=activeSongs(r)[0];
  assert.equal(song.output.gain.target,.033);assert.equal(f['piano-volume'].value,'30');
  assert.equal(song.loopStart,0);assert.ok(Math.abs(song.loopEnd-96.037)<1e-8);
  r.getContext().currentTime+=99;r.toggle();r.flush();assert.ok(song.disconnected);
  r.toggle();await readyForMusic();
  assert.ok(Math.abs(activeSongs(r)[0].offset-2.963)<1e-8);assert.equal(urls.length,1);
  f['piano-volume'].value='17';f['piano-volume'].dispatchEvent(new Event('input'));
  const reloaded=soundHarness(null,null,storage);
  assert.equal(reloaded.elements['piano-on'].checked,true);
  assert.equal(reloaded.elements['piano-volume'].value,'17');
  assert.equal(reloaded.elements['piano-track'].value,'last-light');
  assert.equal(reloaded.sources.length,0);
});

test('late decodes and rapid reversals never mix two piano voices or replace the latest selection',async()=>{
  const requests=[],pending={};
  const h=soundHarness(null,'23',new Map(),url=>new Promise(ok=>{
    requests.push(url);pending[url]=ok;
  })),e=h.elements;
  const [blue,last]=pianoTracks;
  h.gesture('touchend');await readyForMusic();
  const windBefore=h.sources[0].output.gain.target;
  enablePiano(h);
  chooseSong(h,last);chooseSong(h,blue);chooseSong(h,last);
  assert.deepEqual(requests,['audio/blue-hour.mp3','audio/last-light.mp3']);
  pending[requests[1]]();await readyForMusic();
  const song=activeSongs(h)[0];assert.equal(song.buffer.file,requests[1]);
  pending[requests[0]]();await readyForMusic();assert.deepEqual(activeSongs(h),[song]);
  for(let i=0;i<12;i++){chooseSong(h,blue);chooseSong(h,last);}
  h.flush();assert.deepEqual(activeSongs(h),[song]);
  chooseSong(h,blue);assert.deepEqual(activeSongs(h),[song]);h.flush();
  assert.equal(activeSongs(h).length,1);assert.equal(activeSongs(h)[0].buffer.file,requests[0]);
  assert.equal(activeSongs(h)[0].output.gain.target,.045);
  assert.equal(h.sources[0].output.gain.target,windBefore);
  chooseSong(h,last);h.toggle();h.flush();assert.equal(activeSongs(h).length,0);
  h.toggle();await readyForMusic();assert.equal(activeSongs(h).length,1);
  assert.equal(activeSongs(h)[0].buffer.file,requests[1]);
  assert.equal(e['piano-status'].textContent,'');assert.equal(requests.length,2);
});

test('a stale load failure cannot interrupt the selected song or replace its status',async()=>{
  let fail;
  const h=soundHarness(null,null,new Map(),url=>url.includes('blue-hour')?new Promise((ok,no)=>fail=no):undefined);
  h.gesture('touchend');await readyForMusic();enablePiano(h);
  chooseSong(h,'last-light');await readyForMusic();
  fail(new Error('offline'));await readyForMusic();
  assert.equal(h.elements['piano-status'].textContent,'');
  assert.deepEqual(activeSongs(h).map(s=>s.buffer.file),['audio/last-light.mp3']);
});

function setRoom(h,checked){
  const box=h.elements['piano-room'];
  box.checked=checked;
  box.dispatchEvent(new Event('change'));
}

test('small room has a narrow image, early reflections, short soft tail and modest return',()=>{
  for(const sampleRate of [44100,48000]){
    const b=sound.roomImpulse({createBuffer:buffer,sampleRate});
    assert.equal(b.numberOfChannels,1);
    const x=b.getChannelData(0);
    assert.equal(x.length,Math.round(.32*sampleRate));
    const start=x.findIndex(v=>v!==0)/sampleRate;
    assert.ok(start>.006&&start<.008);
    const energy=x.reduce((a,v)=>a+v*v,0);
    let left=energy,i=0;
    while(left>energy*1e-6)left-=x[i]**2,i++;
    assert.ok(i/sampleRate>.2&&i/sampleRate<.32);
    assert.ok(energy>.2&&energy<.4&&Math.abs(x.at(-1))===0);
    assert.ok(sound.roomMix.trim<1&&sound.roomMix.send>0&&sound.roomMix.send<=.2);
  }
});

test('room is an independent piano preset, lazy and shared by both songs with a single active return',async()=>{
  const storage=new Map(),h=soundHarness(null,null,storage);
  assert.equal(h.elements['piano-room'].checked,false);
  setRoom(h,true);assert.equal(h.elements['piano-on'].checked,false);
  h.gesture('touchend');await readyForMusic();
  assert.equal(h.getContext().convolvers.length,0);
  assert.equal(activeSongs(h).length,0);
  const r=soundHarness(null,null,storage),e=r.elements;
  assert.equal(e['piano-room'].checked,true);
  assert.equal(e['piano-on'].checked,false);
  enablePiano(r);r.gesture('touchend');await readyForMusic();
  const rooms=r.getContext().convolvers;
  const blue=activeSongs(r)[0],edge=blue.output,wet=rooms[0].output;
  assert.equal(rooms.length,1);assert.equal(rooms[0].normalize,false);
  assert.equal(wet.output,edge);assert.deepEqual(blue.outputs,[edge,rooms[0]]);
  assert.equal(edge.gain.target,.045*sound.roomMix.trim);
  assert.equal(wet.gain.target,sound.roomMix.send);
  const wind=r.sources[0],windLevel=wind.output.gain.target;
  for(let i=0;i<10;i++){setRoom(r,false);setRoom(r,true);}
  setRoom(r,false);
  assert.equal(wet.gain.target,0);assert.equal(edge.gain.target,.045);
  assert.deepEqual(activeSongs(r),[blue]);assert.equal(rooms.length,1);
  assert.equal(wind.output.gain.target,windLevel);
  setRoom(r,true);chooseSong(r,'last-light');assert.equal(edge.gain.target,0);
  r.flush();await readyForMusic();
  assert.ok(rooms[0].disconnected&&wet.disconnected&&edge.disconnected);
  assert.equal(rooms.length,2);assert.equal(rooms[1].buffer,rooms[0].buffer);
  assert.equal(rooms.filter(c=>!c.disconnected).length,1);
  assert.equal(activeSongs(r).length,1);
  assert.equal(activeSongs(r)[0].output.gain.target,.033*sound.roomMix.trim);
  r.document.hidden=true;r.gesture('visibilitychange');assert.ok(rooms[1].disconnected);
  r.document.hidden=false;r.gesture('visibilitychange');
  assert.equal(activeSongs(r).length,1);
  r.toggle();r.flush();assert.ok(rooms.every(c=>c.disconnected));
  assert.equal(activeSongs(r).length,0);
  setRoom(r,false);assert.equal(soundHarness(null,null,storage).elements['piano-room'].checked,false);
});

test('bypass needs no convolver, engaging room in place leaves wind, leaves, hood and operations dry',async()=>{
  const h=soundHarness(null,'42'),e=h.elements;
  for(const id of ['leaves','hood','piano']){
    e[id+'-on'].checked=true;e[id+'-on'].dispatchEvent(new Event('change'));
  }
  h.gesture('touchend');await readyForMusic();
  h.audio.setHoodDistance(.4);h.scene({glass:{running:true}});h.audio.play('glass-rest');
  const song=activeSongs(h)[0];
  assert.equal(h.getContext().convolvers.length,0);
  const before=h.sources.map(s=>[s,s.output.gain.target]);
  setRoom(h,true);
  assert.equal(h.sources.length,before.length);
  for(const [src,level] of before){
    if(src===song)continue;
    assert.equal(src.outputs.length,1);assert.equal(src.output.gain.target,level);
  }
  assert.equal(song.outputs.length,2);
  assert.equal(song.outputs[1].output.output,song.output);
  setRoom(h,false);
  assert.equal(song.output.gain.target,.045);
  assert.equal(activeSongs(h)[0],song);
});

test('the simulated call has three soft attacks, a quiet tail and no loop seam',()=>{
  for(const sampleRate of [44100,48000]){
    const data=sound.drillCall({sampleRate,createBuffer:buffer}).getChannelData(0);
    assert.equal(data.length,Math.round(2.85*sampleRate));
    assert.equal(data[0],0);
    for(const start of [0,.51,1.15]){
      const a=Math.round(start*sampleRate);
      const peak=Math.max(...data.slice(a,a+Math.round(.14*sampleRate)).map(Math.abs));
      assert.ok(peak>.2&&peak<.6);
    }
    assert.ok(data.slice(2*sampleRate).every(x=>x===0));
  }
});
test('a single drill voice follows trusted unlock, distance, mute, visibility and departure',async()=>{
  const h=soundHarness(null),ctx=h.getContext();
  const calls=()=>h.sources.filter(s=>s.buffer.length===136800);
  h.scene({view:'safety',free:false});
  h.audio.setDrillSignal(.18);
  h.gesture('click',undefined,false);
  assert.equal(calls().length,0);
  h.gesture('click');
  await new Promise(resolve=>setImmediate(resolve));
  const [first]=calls();
  assert.ok(first.loop);assert.equal(first.output.gain.target,.18);
  h.audio.setDrillSignal(.12);
  assert.equal(first.output.gain.target,.12);assert.equal(calls().length,1);
  h.document.hidden=true;h.gesture('visibilitychange');
  assert.equal(first.stopAt,ctx.currentTime);assert.ok(first.disconnected);
  h.document.hidden=false;h.gesture('visibilitychange');
  assert.equal(calls().length,2);
  h.toggle();h.flush();assert.ok(calls().at(-1).disconnected);
  h.toggle();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls().length,3);
  h.scene({});h.flush();assert.ok(calls().at(-1).disconnected);
  h.window.dispatchEvent(new Event('pageshow'));assert.equal(calls().length,3);
});
test('a muted or zero-volume drill never starts a source',async()=>{
  for(const h of [soundHarness(),soundHarness(null,'0')]){
    h.scene({view:'safety',free:false});h.gesture('click');
    await new Promise(resolve=>setImmediate(resolve));
    h.audio.setDrillSignal(.21);
    assert.ok(!h.sources.some(s=>s.buffer.length===136800));
  }
});
