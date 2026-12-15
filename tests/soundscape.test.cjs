'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const sound=require('../dist/soundscape');
test('the window breeze is the only bed and its camera gains are preserved',()=>{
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

test('the eight Lab contacts are quiet one-shots outside Guided tool jobs',()=>{
  assert.deepEqual(sound.equipment,['glass-rest','tap-open','tap-close','pour','tare','scoop','grains','paper-rest']);
  for(const id of sound.equipment){
    assert.ok(sound.effects.includes(id));
    assert.ok(!sound.ambient.includes(id));
    assert.ok(!Object.values(sound.cues).some(([name])=>name===id));
    assert.ok(sound.voiceFor(id).level<sound.voiceFor('drop-in-glass').level);
    assert.ok(sound.voiceFor(id).attack>=.01);
  }
});

function soundHarness(saved='off',level=null){
  const vm=require('node:vm'),sources=[],elements={};
  const node=()=>Object.assign(new EventTarget(),{
    dataset:{},connect(output){this.output=output;},disconnect(){this.disconnected=true;},setAttribute(){},
    gain:{cancelScheduledValues(){},setTargetAtTime(value){this.target=value;},setValueAtTime(){},linearRampToValueAtTime(){}}
  });
  let ctx;
  class AudioContext extends EventTarget {
    constructor(){super();ctx=this;this.currentTime=1;this.state='suspended';this.resumes=0;this.destination={};}
    resume(){this.resumes++;this.state='running';return Promise.resolve();}
    createGain(){return node();}
    createBiquadFilter(){return {...node(),frequency:{},Q:{}};}
    decodeAudioData(file,ok){ok({...buffer(1,100,1000),duration:.3,file});}
    createBufferSource(){
      const source=Object.assign(node(),{
        start(t){this.startAt=t;sources.push(this);},stop(t){this.stopAt=t;}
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
    window,document,localStorage:{getItem:key=>key==='after-hours/volume/v1'?level:saved,
      setItem:(key,value)=>{if(key==='after-hours/volume/v1')level=value;else saved=value;}},setTimeout(fn,ms){if(ms===160)timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn),fetch:async url=>({ok:true,arrayBuffer:async()=>url})
  });
  const toggle=()=>elements['lab-sound'].dispatchEvent(new Event('click'));
  const scene=changes=>window.dispatchEvent(Object.assign(new Event('after-hours'),{
    detail:{free:{},view:'room',cameraReset:0,...changes}
  }));
  elements['lab-sound'].contains=target=>target===elements['lab-sound'];
  const gesture=(type,target=document,isTrusted=true)=>listeners[type]({type,target,isTrusted,pointerType:'touch'});
  return {window,document,flush:()=>{for(const fn of timers)fn();},getContext:()=>ctx,audio,scene,toggle,sources,elements,preference:()=>saved,level:()=>level,gesture};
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

test('wind, running water and one-shots share the persisted output level independently of mute',async()=>{
  const h=soundHarness(null,'35'),slider=h.elements['lab-volume'];
  const set=value=>{slider.value=String(value);slider.dispatchEvent(new Event('input'));};
  h.gesture('touchend');h.scene({glass:{running:true}});
  await new Promise(resolve=>setImmediate(resolve));
  const [breeze,water]=h.sources;
  assert.ok(breeze.loop&&water.loop);
  const master=breeze.output.output;
  assert.equal(master.output,h.getContext().destination);
  assert.equal(water.output.output.output,master);
  assert.equal(master.gain.target,.35);
  assert.ok(h.audio.play('glass-rest'));
  assert.equal(h.sources.at(-1).output.output.output,master);
  set(0);assert.equal(master.gain.target,0);
  set(82);assert.equal(master.gain.target,.82);
  assert.equal(h.sources.length,3);
  assert.equal(h.preference(),null);
  h.toggle();set(17);
  assert.equal(master.gain.target,0);
  assert.equal(h.level(),'17');assert.equal(h.preference(),'off');
  h.toggle();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(master.gain.target,.17);
  assert.equal(soundHarness('off','0').elements['lab-volume'].value,'0');
  for(const raw of [null,'','-8','101','NaN'])assert.equal(soundHarness('off',raw).elements['lab-volume'].value,'100');
});
