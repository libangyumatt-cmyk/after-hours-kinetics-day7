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
  assert.equal(sound.effects.length,11);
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
