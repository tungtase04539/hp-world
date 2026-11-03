import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { catalog } from '../js/audio_catalog.js';
import { FileAudio } from '../js/audio_files.js';

class Param {
  constructor(value=1) { this.value=value; }
  setTargetAtTime(v) { this.value=v; }
  setValueAtTime(v) { this.value=v; }
  linearRampToValueAtTime(v) { this.value=v; }
  exponentialRampToValueAtTime(v) { this.value=v; }
}
class Node {
  constructor() { this.gain=new Param();this.frequency=new Param();this.Q=new Param();this.outputs=[]; }
  connect(n) { this.outputs.push(n);return n; }
  disconnect() { this.outputs=[]; }
  start() { this.started=true; }
  stop() { this.stopped=true; }
}
class Context {
  static instances=[];
  constructor() { this.currentTime=0;this.sampleRate=24000;this.state='running';this.destination=new Node();this.gains=[];this.sources=[];Context.instances.push(this); }
  createGain() { const n=new Node();this.gains.push(n);return n; }
  createBufferSource() { const n=new Node();this.sources.push(n);return n; }
  createOscillator() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createBuffer(ch,n) { return {getChannelData:()=>new Float32Array(n)}; }
}
const events=new EventTarget();
globalThis.addEventListener=events.addEventListener.bind(events);
globalThis.removeEventListener=events.removeEventListener.bind(events);
globalThis.dispatchEvent=events.dispatchEvent.bind(events);
globalThis.CustomEvent=class extends Event { constructor(t,init={}) { super(t);this.detail=init.detail; } };
globalThis.window=globalThis;globalThis.AudioContext=Context;
globalThis.fetch=async()=>({ok:false,status:404});
const elements=new Map();
const element=()=>({
  childNodes:[],
  get children(){return this.childNodes.filter(n=>typeof n!=='string');},
  get textContent(){return this.childNodes.map(n=>typeof n==='string'?n:n.textContent).join('');},
  set textContent(value){this.childNodes=value==null||value===''?[]:[String(value)];},
  classList:{hidden:true,add(){this.hidden=true;},remove(){this.hidden=false;},contains(){return this.hidden;}},
  append(...nodes){this.childNodes.push(...nodes);},
  prepend(...nodes){this.childNodes.unshift(...nodes);},
  setAttribute(){},focus(){},
});
globalThis.document={body:element(),createElement:element,hidden:false,addEventListener(){},removeEventListener(){},getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},querySelector:()=>null,querySelectorAll:()=>[],documentElement:{lang:'vi'}};
const values=new Map();globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
const environment={hour:12,seaFactor:1,night:0,traffic:1,honk:0,engine:1};
const fresh=async name=>{values.clear();const audio=await import('../js/audio.js?'+name);audio.initAudio();return {audio,ctx:Context.instances.at(-1)};};

test('production rollback keeps master mute/settings functional and persistent',async()=>{
  const saved=catalog.production;catalog.production=false;
  try {
    const {audio,ctx}=await fresh('rollback'),master=ctx.gains[0];
    audio.updateAudio(.05,environment);assert.ok(master.gain.value>0);
    audio.setMuted(true);assert.equal(audio.isMuted(),true);assert.equal(master.gain.value,0);
    audio.audioSettings({master:.4});assert.equal(master.gain.value,0);
    audio.setMuted(false);assert.ok(Math.abs(master.gain.value-.22)<1e-9);
    assert.equal(JSON.parse(values.get('hp.audio.v1')).muted,false);
    audio.setInterior(true);audio.setMuted(true);assert.equal(master.gain.value,0);
    audio.setMuted(false);assert.ok(master.gain.value>0);audio.setInterior(false);
  } finally {catalog.production=saved;}
});

test('entering a room silences vehicle/outdoor buses immediately; indoor ambience follows settings both ways',async()=>{
  const {audio,ctx}=await fresh('indoors');
  for(let i=0;i<60;i++)audio.updateAudio(1/60,environment);
  // Engine source -> filter -> engine gain -> outdoor effects -> effects -> master.
  const outdoorEffects=ctx.gains.find(g=>g.outputs[0]?.outputs[0]===ctx.gains[0]&&g!==ctx.gains[0]&&ctx.gains.some(other=>other.outputs[0]===g));
  assert.ok(outdoorEffects);
  const before=new Set(ctx.sources);audio.setInterior(true);
  const indoor=ctx.sources.find(s=>!before.has(s));assert.ok(indoor?.started);
  const indoorGain=indoor.outputs[0],ambienceBus=indoorGain.outputs[0];
  assert.equal(outdoorEffects.gain.value,0);
  audio.updateAudio(.05,{});assert.equal(outdoorEffects.gain.value,0);
  audio.audioSettings({ambience:0});assert.equal(ambienceBus.gain.value,0);
  audio.setInterior(false);assert.equal(indoor.stopped,true);
  audio.setInterior(true);const second=ctx.sources.at(-1);assert.equal(second.outputs[0].outputs[0].gain.value,0);
  audio.audioSettings({ambience:.8});assert.equal(second.outputs[0].outputs[0].gain.value,.8);
  audio.setMuted(true);assert.equal(ctx.gains[0].gain.value,0);audio.setMuted(false);
  audio.setInterior(false);assert.equal(outdoorEffects.gain.value,0);
  audio.updateAudio(.05,{...environment,engine:-1});assert.ok(outdoorEffects.gain.value>0);
  audio.disposeFiles();
});

test('indoor file mixer cancels existing/pending outdoor loops while speech and deck retirement keep running',async()=>{
  const ctx=new Context();let now=1,resolveLoad,cleaned=0;
  const mixer=new FileAudio(ctx,new Node(),1,{clock:()=>now});
  const loop=new Node();loop.loop=true;loop.onended=()=>mixer.sources.delete(loop);mixer.sources.add(loop);mixer.loops.set('ambience-street',loop);
  mixer.wantedLoops=new Set(['ambience-market']);mixer.load=()=>new Promise(r=>resolveLoad=r);
  const pending=mixer.ambience('ambience-market',1);
  mixer.decks=[{retire:3,cleanup(){cleaned++;}},{start:1,gain:new Node()}];
  mixer.musicId='music-afternoon';mixer.musicSince=1;
  mixer.speaking={until:2};mixer.setInterior(true);resolveLoad({});await pending;
  assert.equal(loop.stopped,true);assert.equal(mixer.loops.size,0);assert.equal(mixer.sources.size,0);
  now=10;mixer.update({hour:12,engine:1,wetness:1,umbrella:true,precipitation:1,roofMaterial:'tin'});
  assert.equal(cleaned,1);assert.equal(mixer.decks.length,1);assert.equal(mixer.speaking,null);assert.equal(mixer.wantedLoops.size,0);
  mixer.setInterior(false);mixer.settings.ambience=0;mixer.update({hour:12,region:'station'});assert.ok(mixer.wantedLoops.has('ambience-station'));
  mixer.decks=[];mixer.dispose();
  const main=fs.readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const branch=main.slice(main.indexOf('if (gameCtx.interior?.active || gameCtx.home?.active) {'));
  assert.ok(branch.indexOf('audio.updateAudio(')<branch.indexOf('return;'));
});

test('Esc and forced room/home closure release only dialogue ducking, cancel speech, and skip completion',async t=>{
  const groups=[];
  const expected=['Esc close','forced room/home close','mic ducking kept','skip completion'];
  const checked=name=>{groups.push(name);t.diagnostic(`J7 group executed: ${name}`);};
  // after() still checks the groups if a future edit returns early from this test.
  t.after(()=>assert.deepEqual(groups,expected,'all four dialogue assertion groups must execute'));
  values.clear();const audio=await import('../js/audio.js');audio.initAudio();audio.audioSettings({music:0});
  const ui=await import('../js/ui.js');let ended=0;
  t.after(()=>{audio.setDucking(false,'mic-test');ui.closeDialogue();audio.disposeFiles();});
  const npc={data:{id:'coba',name:{vi:'Quán',en:'Stall'},lines:[]},rig:{group:{position:{y:0}}}};
  ui.startDialogue(npc,()=>ended++);assert.equal(audio.fileStats().ducking,true);
  await audio.say({ideaId:'traffic_near_miss'},null,'test-dialogue',3);assert.equal(audio.isSpeaking('test-dialogue'),true);
  assert.equal(ui.closeTopModal(),true);assert.equal(ui.isDialogueOpen(),false);assert.equal(audio.fileStats().ducking,false,'Esc releases dialogue ducking');assert.equal(ended,0);
  assert.equal(audio.isSpeaking('test-dialogue'),false);
  checked('Esc close');

  const interior=fs.readFileSync(new URL('../js/interior/index.js',import.meta.url),'utf8');
  assert.match(interior,/adopt\(adapter\)\{if\(adapter\)game.ui.closeDialogue/);
  assert.match(interior,/game.releaseKeys\?\.\(\);game.ui.closeDialogue/);
  ui.startDialogue(npc,()=>ended++);
  await audio.say({ideaId:'traffic_near_miss'},null,'forced-dialogue',3);
  assert.equal(audio.isSpeaking('forced-dialogue'),true);
  ui.closeDialogue();
  assert.equal(ui.isDialogueOpen(),false);assert.equal(audio.fileStats().ducking,false);
  assert.equal(audio.isSpeaking('forced-dialogue'),false);assert.equal(ended,0);
  checked('forced room/home close');

  audio.setDucking(true,'mic-test');ui.startDialogue(npc,()=>ended++);ui.closeDialogue();assert.equal(audio.fileStats().ducking,true);
  audio.setDucking(false,'mic-test');assert.equal(audio.fileStats().ducking,false);
  checked('mic ducking kept');

  ui.advanceDialogue();assert.equal(ended,0,'advancing a skipped dialogue must not complete it');
  ui.startDialogue(npc,()=>ended++);ui.advanceDialogue();assert.equal(ended,1);assert.equal(audio.fileStats().ducking,false);
  ui.advanceDialogue();ui.closeDialogue();assert.equal(ended,1,'normal completion fires exactly once');
  checked('skip completion');
  audio.disposeFiles();
  assert.deepEqual(groups,expected,'all four dialogue assertion groups completed');
});

test('queued completion resumes once dialogue ducking clears',()=>{
  // A7: nhạc tắt mặc định -> hoàn thành nhiệm vụ không phát music-complete (chỉ sfx-complete, do audio_game gọi).
  const off=new FileAudio(new Context(),new Node(),1,{clock:()=>10});let offStingers=0;
  off.load=async entry=>{if(entry?.id==='music-complete')offStingers++;return null;};
  off.setDucking(true);off.complete();off.setDucking(false);off.update({hour:12});
  assert.equal(offStingers,0);assert.equal(off.stingerPending,false);off.dispose();
  const savedKinds=catalog.enabledKinds;
  try {
    catalog.enabledKinds=[...savedKinds,'music'];
    const mixer=new FileAudio(new Context(),new Node(),1,{clock:()=>10});let stingers=0;
    mixer.load=async entry=>{if(entry?.id==='music-complete')stingers++;return null;};
    mixer.setDucking(true);mixer.complete();assert.equal(stingers,0);
    mixer.setDucking(false);mixer.update({hour:12});assert.equal(stingers,1);assert.equal(mixer.stingerPending,false);
    mixer.dispose();
  } finally { catalog.enabledKinds=savedKinds; }
});

test('online call/proximity output obeys master/voice/mute immediately and combines peer volume',async()=>{
  const {createVoice}=await import('../js/voice/client.js');const audio=await import('../js/audio.js');
  const pcs=[];let captured=0;
  Context.prototype.resume=async function(){};Context.prototype.close=async function(){};
  Context.prototype.createMediaStreamSource=function(){return new Node();};
  Context.prototype.createMediaElementSource=function(){return new Node();};
  Context.prototype.createMediaStreamDestination=function(){return {stream:{getTracks:()=>[{stop(){}}]}};};
  Context.prototype.createAnalyser=function(){const n=new Node();n.fftSize=256;n.getFloatTimeDomainData=b=>b.fill(0);return n;};
  Context.prototype.createPanner=function(){return new Node();};
  const priorNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>{captured++;return {getTracks:()=>[{stop(){}}]};}}}});
  globalThis.Audio=class {play(){return Promise.resolve();}pause(){}};
  globalThis.MediaStream=class {constructor(tracks){this.tracks=tracks;}};
  globalThis.RTCPeerConnection=class {constructor(){pcs.push(this);}addTrack(){return {getParameters:()=>({}),setParameters:async()=>{}};}close(){}};
  const voice=createVoice({send(){}});
  try {
    audio.audioSettings({master:.5,voice:.8,muted:false});
    await voice.receive({type:'voice.policy',enabled:true,calls:true,proximity:true,selfId:10});
    assert.equal(await voice.enable(),true);assert.equal(captured,1);
    await voice.receive({type:'voice.roster',peers:[{id:2,kind:'call'},{id:3,kind:'proximity'}]});
    const ctx=Context.instances.at(-1),outputs=[];
    for(const pc of pcs){const start=ctx.gains.length;pc.ontrack({track:{}});outputs.push(ctx.gains[start+1]);}
    assert.equal(outputs.length,2);assert.ok(outputs.every(g=>Math.abs(g.gain.value-.4)<1e-9));
    voice.volume(2,.25);assert.ok(Math.abs(outputs[0].gain.value-.1)<1e-9);
    for(const patch of [{master:0},{master:.5,voice:0},{voice:.8,muted:true}]){audio.audioSettings(patch);assert.ok(outputs.every(g=>g.gain.value===0));}
    audio.setMuted(false);assert.ok(Math.abs(outputs[0].gain.value-.1)<1e-9);assert.ok(Math.abs(outputs[1].gain.value-.4)<1e-9);
    assert.equal(captured,1,'mixer changes do not request microphone permission');
    voice.stop();audio.audioSettings({master:0});assert.ok(outputs[1].gain.value>0,'stopped voice removes its settings listener');
  } finally {
    voice.stop();delete globalThis.Audio;delete globalThis.MediaStream;delete globalThis.RTCPeerConnection;
    if(priorNavigator)Object.defineProperty(globalThis,'navigator',priorNavigator);else delete globalThis.navigator;
  }
});
