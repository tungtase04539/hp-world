import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../js/audio_catalog.js';
import {FileAudio} from '../js/audio_files.js';

class Param {
  constructor(value=1){this.value=value;}
  setTargetAtTime(value){this.value=value;}
  setValueAtTime(value){this.value=value;}
  linearRampToValueAtTime(value){this.value=value;}
  exponentialRampToValueAtTime(value){this.value=value;}
  cancelScheduledValues(){}
  setValueCurveAtTime(){}
}
class AudioNode {
  constructor(){for(const key of ['gain','frequency','Q','playbackRate','positionX','positionY','positionZ'])this[key]=new Param();}
  connect(node){return node;}
  disconnect(){}
  start(){this.started=true;}
  stop(){this.stopped=true;}
}
class Context {
  static instances=[];
  constructor(){this.currentTime=1;this.sampleRate=64;this.destination=new AudioNode();this.sources=[];this.buffers=[];Context.instances.push(this);}
  createGain(){return new AudioNode();}
  createOscillator(){return new AudioNode();}
  createBiquadFilter(){return new AudioNode();}
  createPanner(){return new AudioNode();}
  createBufferSource(){const source=new AudioNode();this.sources.push(source);return source;}
  createBuffer(channels,length){const data=Array.from({length:channels},()=>new Float32Array(length));this.buffers.push(data);return {getChannelData:i=>data[i]};}
}
globalThis.window={AudioContext:Context};
globalThis.document={hidden:false,addEventListener(){},removeEventListener(){},getElementById(){return null;}};
globalThis.localStorage={getItem(){return null;},setItem(){}};
globalThis.CustomEvent=class extends Event {constructor(type,options={}){super(type);this.detail=options.detail;}};

test('GBG3 procedural audio keeps native-time callbacks off the world RNG while preserving sound variation',async()=>{
  const production=catalog.production,random=Math.random;
  catalog.production=false;
  let calls=0;Math.random=()=>{calls++;return .25;};
  try{
    const audio=await import('../js/audio.js?gbg3-procedural');
    audio.initAudio();const ctx=Context.instances.at(-1);
    for(const time of [1,1.2,2,9]){ctx.currentTime=time;audio.updateAudio(0,{night:0,traffic:1,engine:-1});}
    audio.sfx('talk');audio.setInterior(true);audio.setInterior(false);
    const a=audio.synthesizeHorn(ctx,ctx.destination),b=audio.synthesizeHorn(ctx,ctx.destination);
    assert.ok(ctx.sources.some(source=>source.started),'procedural sound sources still start');
    assert.equal(calls,0,'audio initialization, native-time updates and effects must not consume world RNG');
    assert.ok(new Set(ctx.buffers[0][0]).size>1,'noise remains varied');
    assert.ok(a.pitch>=.96&&a.pitch<=1.04&&b.pitch>=.96&&b.pitch<=1.04);
    assert.notEqual(a.pitch,b.pitch,'horn variation remains active');
  }finally{catalog.production=production;Math.random=random;}
});

test('GBG3 production audio passes its private stream through asynchronous FileAudio playback',async()=>{
  const production=catalog.production,random=Math.random,load=FileAudio.prototype.load;
  catalog.production=true;
  let calls=0,release;Math.random=()=>{calls++;return .25;};
  FileAudio.prototype.load=()=>new Promise(resolve=>{release=resolve;});
  let audio;
  try{
    audio=await import('../js/audio.js?gbg3-production');audio.initAudio();
    const ctx=Context.instances.at(-1),before=ctx.sources.length;
    const pending=audio.event('player.footstep:tile');
    assert.equal(typeof release,'function','playback waits for actual asynchronous loading');
    ctx.currentTime=20;await Promise.resolve();release({duration:1});
    assert.equal(await pending,true);
    const source=ctx.sources[before];assert.equal(source.started,true);
    assert.ok(source.playbackRate.value>=.95&&source.playbackRate.value<=1.05);
    assert.equal(calls,0,'the FileAudio selector and deferred per-play variation must use the audio stream');
  }finally{audio?.disposeFiles();FileAudio.prototype.load=load;catalog.production=production;Math.random=random;}
});

test('GBG3 FileAudio shares an injected stream with speech selection and sample-clock loop renewal',async()=>{
  const random=Math.random;let globalCalls=0,privateCalls=0;
  Math.random=()=>{globalCalls++;return .25;};
  const ctx=new Context(),mixer=new FileAudio(ctx,ctx.destination,1,{random:()=>{privateCalls++;return .4;},opusSupported:true,clock:()=>100});
  try{
    let release;mixer.load=()=>new Promise(resolve=>{release=resolve;});
    const effect=mixer.effect('player.footstep:tile');release({duration:1});assert.equal(await effect,true);
    assert.ok(privateCalls>=3,'selection plus rate/gain variation use the injected stream');
    const id='ambience-street';mixer.wantedLoops=new Set([id]);
    const pending=mixer.ambience(id,1);release({duration:30});await pending;
    const loop=mixer.loops.get(id);assert.ok(loop,'ambience still creates its two scheduled sources');
    const before=privateCalls,first=loop.last.source;
    ctx.currentTime=30;await Promise.resolve();first.onended();
    assert.ok(privateCalls>before,'sample-clock onended still schedules a varied replacement');
    assert.equal(globalCalls,0,'async selection and loop renewal must preserve world RNG');
  }finally{mixer.dispose();Math.random=random;}
});
