import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settingsFrom, musicFor, SpeechPolicy, BUDGETS } from '../js/audio_policy.js';
import { FileAudio, pilotEnabled, productionEnabled } from '../js/audio_files.js';
import { catalog } from '../js/audio_catalog.js';
import { createHash } from 'node:crypto';
test('hour boundaries and task/weather precedence', () => {
  for (const [hour,id] of [[4.99,'night'],[5,'dawn'],[9.99,'dawn'],[10,'afternoon'],[18,'evening'],[23,'night']]) assert.equal(musicFor({hour}), 'music-'+id);
  assert.equal(musicFor({task:true,rain:1,fog:1}), 'music-quest');
  assert.equal(musicFor({rain:1,fog:1}), 'music-rain');
  assert.equal(musicFor({fog:1}), 'music-mist');
});
test('settings reject invalid values and clamp the master and independent buses', () => {
  assert.equal(settingsFrom(null).voice,1);
  assert.deepEqual(settingsFrom({master:-1,music:-1,voice:NaN,sfx:2,muted:'false'}), {master:0,music:0,voice:1,sfx:1,ambience:.6,muted:false,saveData:false});
});
test('street cooldown, priority protection, no immediately repeated variant', () => {
  const p = new SpeechPolicy(() => 0), pool=[{id:'a'},{id:'b'},{id:'c'}];
  assert.equal(p.choose(pool,'x').id,'a'); assert.equal(p.choose(pool,'x').id,'b');
  assert.ok(p.admit('one',0,0,3)); assert.ok(!p.admit('two',0,1)); assert.ok(p.admit('guide',2,1));
  assert.ok(!p.admit('three',1,2)); assert.ok(!p.admit('one',0,9)); assert.ok(p.admit('two',0,22));
  const same=new SpeechPolicy();assert.ok(same.admit('npc',0,0));assert.ok(same.admit('npc',2,.1));assert.ok(!same.admit('npc',2,.2));
});
test('production origins cannot enable internal pilot', () => {
  assert.equal(pilotEnabled({hostname:'example.com',search:'?audioPilot=1'}),false);
  assert.equal(pilotEnabled({hostname:'localhost',search:'?audioPilot=1'}),true);
  assert.equal(productionEnabled('voice'),true);
  assert.equal(productionEnabled('music'),false); // A7: nhạc nền tắt theo chính sách (bật lại bằng audio_catalog_sync --enable-kind music)
  assert.equal(productionEnabled('sfx'),true);
  assert.equal(productionEnabled('ambience'),true);
});
test('role kill switch keeps V13/V14 subtitle-only while V05-V08 remain playable', () => {
  const saved = catalog.enabledRoles;
  try {
    catalog.enabledRoles = ['V05','V06','V07','V08'];
    assert.equal(productionEnabled('voice','V05'), true);
    assert.equal(productionEnabled('voice','V14'), false);
  } finally { catalog.enabledRoles = saved; }
});
class Param { constructor(){this.value=1;} setTargetAtTime(v){this.value=v;} }
const node = () => ({gain:new Param(),connect(){},disconnect(){}});
const context = () => ({sampleRate:48000,currentTime:0,createGain:node});

test('mic ducking without NPC speech is safe and preserves per-bus volume', () => {
  // A7: nhạc tắt mặc định -> bus nhạc luôn 0; toán ducking vẫn được kiểm khi bật cờ nhạc tạm thời.
  const off=new FileAudio(context(),node(),0,{clock:()=>100});
  off.setSettings({master:.5,music:.8,ambience:0});off.setDucking(true);off.update({hour:12});
  assert.equal(off.buses.music.gain.value,0);off.dispose();
  const savedKinds=catalog.enabledKinds;
  try {
    catalog.enabledKinds=[...savedKinds,'music'];
    const mixer=new FileAudio(context(),node(),0,{clock:()=>100});
    mixer.setSettings({master:.5,music:.8,ambience:0});
    mixer.setDucking(true);assert.doesNotThrow(()=>mixer.update({hour:12}));
    assert.ok(Math.abs(mixer.buses.music.gain.value-.28)<1e-9);
    assert.equal(mixer.buses.voice.gain.value,1); // Master belongs to shared output.
    mixer.setDucking(false);mixer.update({hour:12});assert.equal(mixer.buses.music.gain.value,.8);
    mixer.setSettings({muted:true});mixer.update({});
    assert.ok(Object.values(mixer.buses).every(bus=>bus.gain.value===0));mixer.dispose();
  } finally { catalog.enabledKinds=savedKinds; }
});

test('category kill switches cannot authorize unapproved categories or fetch disabled SFX', async () => {
  const saved=catalog.enabledKinds,savedApproved=catalog.approvedKinds;let calls=0;
  try {
    catalog.enabledKinds=['voice'];
    const mixer=new FileAudio(context(),node(),0,{fetch:async()=>{calls++;throw Error('disabled');}});
    assert.equal(await mixer.effect('ui.button'),true);assert.equal(calls,0);assert.equal(productionEnabled('music'),false);mixer.dispose();
    catalog.approvedKinds=['voice'];catalog.enabledKinds=['music'];assert.equal(productionEnabled('music'),false);
  } finally {catalog.enabledKinds=saved;catalog.approvedKinds=savedApproved;}
});

test('visibility clears buffers, stops sources and resumes only the context', () => {
  const original=globalThis.document;let hidden=true,stopped=0,suspended=0,resumed=0;
  globalThis.document={get hidden(){return hidden;},addEventListener(){},removeEventListener(){}};
  try {
    const ctx={...context(),suspend:()=>{suspended++;return Promise.resolve();},resume:()=>{resumed++;return Promise.resolve();}};
    const mixer=new FileAudio(ctx,node(),0);mixer.cache.set('x',{});mixer.pcm=10;
    const src={stop(){stopped++;},onended(){mixer.sources.delete(src);}};mixer.sources.add(src);
    mixer.visibility();assert.equal(mixer.pcm,0);assert.equal(mixer.sources.size,0);assert.equal(stopped,1);assert.equal(suspended,1);
    hidden=false;mixer.visibility();assert.equal(resumed,1);mixer.dispose();
  } finally {globalThis.document=original;}
});
test('HTTP failure backs off, in-flight loads deduplicate and memory stays bounded', async () => {
  let calls=0, release;
  const options=[];
  const mixer = new FileAudio(context(),node(),0,{ clock:()=>10, fetch:(_url,opt)=> {options.push(opt);calls++;return calls===1?new Promise(r=>release=r):Promise.resolve({ok:false,status:404});} });
  const e=catalog.entries.find(v=>v.kind==='voice' && v.role === 'V05');
  const a=mixer.load(e), b=mixer.load(e); assert.equal(calls,1);
  release({ok:false,status:404}); assert.equal(await a,null); assert.equal(await b,null);
  assert.equal(options[0].cache,undefined);assert.equal(options[1].cache,'reload');
  assert.equal(await mixer.load(e),null);assert.equal(calls,2);assert.equal(mixer.reserved,0);
  const huge={...e,id:'huge',duration:500}; assert.equal(await mixer.load(huge),null); assert.equal(calls,2);
  assert.ok(mixer.pcm<=BUDGETS[0].pcm);mixer.dispose();
});
test('hidden/disposed mixer cancels demand loads', async () => {
  let calls=0; const mixer=new FileAudio(context(),node(),1,{fetch:async()=>{calls++;throw Error('unexpected');}});
  mixer.hidden=true;assert.equal(await mixer.load(catalog.entries[0]),null);mixer.dispose();assert.equal(await mixer.load(catalog.entries[0]),null);assert.equal(calls,0);
});
test('catalog uses final casual situations and complete bilingual timed cues', () => {
  assert.equal(catalog.entries.length,218); // E11: seven approved A21 ambience ids.
  const voices=catalog.entries.filter(v=>v.kind==='voice');assert.equal(voices.length,150);
  for (const v of voices) { assert.ok(v.subtitles.vi.length);assert.equal(v.subtitles.vi.length,v.subtitles.en.length); for (const c of v.subtitles.vi) assert.ok(c.start>=0 && c.end>c.start); }
  for (const ideaId of ['traffic_collision','traffic_near_miss','traffic_blocked','traffic_horn']) assert.ok(voices.filter(v=>v.ideaId===ideaId).length>=3);
});
test('decode completed after disposal cannot repopulate the cache', async () => {
  const bytes=new Uint8Array([1,2,3]);let resolveDecode, started;
  const decoding=new Promise(r=>started=r);
  const ctx={...context(),decodeAudioData:()=>{started();return new Promise(r=>resolveDecode=r);}};
  const meta={path:'assets/audio/voice/test.ogg',bytes:3,sha256:createHash('sha256').update(bytes).digest('hex')};
  const entry={id:'test',kind:'voice',duration:1,channels:1,full:meta,lite:meta};
  const mixer=new FileAudio(ctx,node(),0,{fetch:async()=>({ok:true,arrayBuffer:async()=>bytes.buffer})});
  const work=mixer.load(entry);await decoding;mixer.dispose();resolveDecode({length:48000,numberOfChannels:1});
  assert.equal(await work,null);assert.equal(mixer.cache.size,0);assert.equal(mixer.pcm,0);assert.equal(mixer.reserved,0);
});
test('active PCM is protected from eviction; unloaded clips respect the cap', () => {
  const mixer=new FileAudio(context(),node(),0);mixer.budget={pcm:100,cache:100};
  const protectedBuffer={};mixer.cache.set('active',{buffer:protectedBuffer,bytes:60,encoded:60});mixer.pcm=60;mixer.encoded=60;
  mixer.sources.add({buffer:protectedBuffer,stop(){}});
  assert.equal(mixer.evict(50,50),false);assert.equal(mixer.cache.size,1);
  mixer.sources.clear();assert.equal(mixer.evict(50,50),true);assert.equal(mixer.pcm,0);mixer.dispose();
});
test('rejected chatter does not advance the spoken variant history', async () => {
  let now=1;const mixer=new FileAudio(context(),node(),1,{clock:()=>now});mixer.settings.voice=0;
  mixer.speech.random=()=>0;
  const query={ideaId:'traffic_near_miss'}, key=JSON.stringify(query);
  assert.equal(await mixer.say(query,null,'street',0),true);const first=mixer.speech.last.get(key);
  now=2;assert.equal(await mixer.say(query,null,'other',0),false);assert.equal(mixer.speech.last.get(key),first);
  now=30;assert.equal(await mixer.say(query,null,'other',0),true);assert.notEqual(mixer.speech.last.get(key),first);mixer.dispose();
});
