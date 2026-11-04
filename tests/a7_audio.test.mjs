import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { renderCatalog, applyTable, sync } from '../tools/audio_catalog_sync.mjs';
import { assertProductionState, readApproval } from '../tools/audio_production_gate.mjs';
import { catalog } from '../js/audio_catalog.js';
import { FileAudio } from '../js/audio_files.js';
import { checkLedger } from '../tools/audio/check_ledger.mjs';
import { muxOpus, crc32 } from '../tools/audio/ogg_opus_mux.mjs';

test('A7 serializer is byte-identical to the supplied base package output', () => {
  const lf = text => text.split(String.fromCharCode(13)).join('');
  const files = ['js/audio_catalog.js', 'content/audio/manifest.json', 'content/audio/production_approval.json'];
  const fixture = Object.fromEntries(files.map(file => [file,
    lf(fs.readFileSync(new URL('./fixtures/f5_a7_base/' + file, import.meta.url), 'utf8'))]));
  const base = fixture['js/audio_catalog.js'];
  const manifest = JSON.parse(fixture['content/audio/manifest.json']);
  assert.equal(createHash('sha256').update(fixture['content/audio/manifest.json']).digest('hex'), 'e226282df9aa2ec85d60adac3029aa6aa698bc58499cf94392a55ea687a01630');
  assert.equal(createHash('sha256').update(fixture['content/audio/production_approval.json']).digest('hex'), '9f1e9cd4f2b53bf6fc6ccbd674ecbe79d89a357bfaa552e819931a93b63e4e0e');
  // An available host object adds a provenance check; fixtures remain the baseline.
  const gitOptions = { cwd: new URL('../', import.meta.url), stdio: 'pipe', encoding: 'utf8' };
  let hasBase = false;
  try { execFileSync('git', ['cat-file', '-e', '3df64070:js/audio_catalog.js'], gitOptions); hasBase = true; }
  catch { /* The box has no host Git history; Git itself is optional here. */ }
  if (hasBase) for (const file of files) {
    assert.equal(fixture[file], lf(execFileSync('git', ['show', '3df64070:' + file], gitOptions)), file);
  }
  assert.equal(createHash('sha256').update(base).digest('hex'), '509b0da186c1804669c10ab1f75704572a449c767bba7433e4224e2bb01067ea');
  assert.equal(renderCatalog(manifest), base);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'a7-base-sync-'));
  try {
    fs.mkdirSync(path.join(dir,'content/audio'),{recursive:true});fs.mkdirSync(path.join(dir,'js'));
    fs.writeFileSync(path.join(dir,'content/audio/manifest.json'),JSON.stringify(manifest));
    fs.writeFileSync(path.join(dir,'content/audio/production_approval.json'),fixture['content/audio/production_approval.json']);
    sync(dir);
    assert.equal(fs.readFileSync(path.join(dir,'js/audio_catalog.js'),'utf8'),base);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
  // Owner flags must not change voice or music clip metadata.
  assert.deepEqual(catalog.entries.filter(e => ['voice','music'].includes(e.kind)), manifest.entries.filter(e => ['voice','music'].includes(e.kind)));
});

test('A7 owner state: six voice roles, ambience and SFX on, music off; production gate accepts', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../content/audio/manifest.json', import.meta.url)));
  const generated = fs.readFileSync(new URL('../js/audio_catalog.js', import.meta.url), 'utf8').split(String.fromCharCode(13)).join(''); // checkout Windows (autocrlf) có thể là CRLF
  assert.equal(generated, renderCatalog(manifest));
  assert.ok(generated.includes(JSON.stringify(manifest)));
  assert.deepEqual(catalog.enabledRoles, ['V05','V06','V07','V08','V13','V14']);
  assert.deepEqual(catalog.enabledKinds, ['voice','sfx','ambience']);
  assert.ok(catalog.approvedKinds.includes('music'));
  assert.ok(catalog.entries.some(e => e.id === 'music-complete'));
  assert.equal(assertProductionState(manifest, readApproval()), true);
});

test('A7 blob apply requires paired SFX metadata and a pinned SHA', () => {
  const entry = catalog.entries.find(e => e.kind === 'sfx');
  const row = { id:entry.id, duration:.5, channels:1, full:entry.full, lite:entry.lite };
  const next = applyTable(catalog, [row], 'a'.repeat(40));
  assert.equal(next.storageSha, 'a'.repeat(40));
  assert.equal(next.entries.find(e => e.id === row.id).duration, .5);
  assert.notEqual(catalog.storageSha, next.storageSha);
  assert.throws(() => applyTable(catalog, [row], 'HEAD'));
  assert.throws(() => applyTable(catalog, [{...row, id:'music-complete'}], 'a'.repeat(40)));
  assert.throws(() => applyTable(catalog, [row,row], 'a'.repeat(40)));
});

class Param {
  constructor(value=1){this.value=value;}
  setTargetAtTime(v){this.value=v;}
  setValueAtTime(v){this.value=v;}
  linearRampToValueAtTime(v){this.value=v;}
}
const audioNode=()=>({gain:new Param(),playbackRate:new Param(),positionX:new Param(),positionY:new Param(),positionZ:new Param(),connect(){},disconnect(){},start(){this.started=true;},stop(){this.onended?.();}});
const audioContext=()=>({sampleRate:48000,currentTime:0,createGain:audioNode,createBufferSource:audioNode,createPanner:audioNode});

test('A7 disabled music and unsupported Opus never fetch, including completion/unlock/direct music', async()=>{
  let calls=0;const mixer=new FileAudio(audioContext(),audioNode(),1,{opusSupported:false,fetch:()=>{calls++;throw Error('must not fetch');}});
  mixer.complete();mixer.unlock();await mixer.music('music-afternoon');
  assert.equal(await mixer.load(catalog.entries.find(e=>e.kind==='sfx')),null);
  assert.equal(await mixer.effect('ui.button'),false); // caller can synthesize
  assert.equal(calls,0);assert.equal(mixer.buses.music.gain.value,0);mixer.dispose();
});

test('A7 pinned URL, cache policy, tier panning and bounded per-play variation', ()=>{
  const source=fs.readFileSync(new URL('../js/audio_files.js',import.meta.url),'utf8');
  assert.ok(!source.includes('no-store'));assert.match(source,/canPlayType\('audio\/ogg; codecs=opus'\)/);assert.match(source,/decodeAudioData\(bytes.buffer\)/);
  const entry=catalog.entries.find(e=>e.event==='player.footstep:tile');
  for(const tier of [0,1,2,3])for(const random of [()=>0,()=>1]){
    const ctx=audioContext();let panner;ctx.createPanner=()=>panner=audioNode();
    const mixer=new FileAudio(ctx,audioNode(),tier,{random,opusSupported:true});
    assert.match(mixer.url(entry),/\.ogg\?v=[a-f0-9]{64}$/);
    const voice=mixer.playBuffer(entry,{}, {x:1,y:2,z:3});
    assert.equal(panner.panningModel,tier<2?'equalpower':'HRTF');
    assert.ok(voice.playbackRate.value>=.95&&voice.playbackRate.value<=1.05);
    assert.ok(Math.abs(20*Math.log10(voice.level.gain.value))<=1.500001);
    mixer.dispose();
  }
});

test('A7 lightning selects ambience-thunder once across pending and active playback',async()=>{
  let now=1,resolve,calls=0;const mixer=new FileAudio(audioContext(),audioNode(),1,{clock:()=>now,opusSupported:true});
  mixer.setSettings({sfx:0,ambience:1}); // weather follows Environment, independently of SFX
  mixer.load=entry=>{assert.equal(entry.id,'ambience-thunder');calls++;return new Promise(r=>resolve=r);};
  const first=mixer.effect('weather.lightning');now=20;
  assert.equal(await mixer.effect('weather.lightning'),true);assert.equal(calls,1);
  resolve({});assert.equal(await first,true);now=40;
  assert.equal(await mixer.effect('weather.lightning'),true);assert.equal(calls,1);
  mixer.thunderSource.onended();assert.equal(mixer.thunderSource,null);mixer.dispose();
});

test('A7 Opus probe rejects lying canPlayType and runs decode only once',async()=>{
  const old=globalThis.Audio;let claims=0,decodes=0;
  globalThis.Audio=class{canPlayType(){claims++;return 'probably';}};
  try {
    const {supportsOpus}=await import('../js/audio_files.js?a7-decode-failure');
    const decoder={decodeAudioData:async()=>{decodes++;throw Error('unsupported codec');}};
    assert.deepEqual(await Promise.all([supportsOpus(decoder),supportsOpus(decoder)]),[false,false]);
    assert.equal(claims,1);assert.equal(decodes,1);
    globalThis.Audio=class{canPlayType(){return '';}};
    const noClaim=await import('../js/audio_files.js?a7-no-claim');
    assert.equal(await noClaim.supportsOpus(decoder),false);assert.equal(decodes,1);
  }finally{if(old===undefined)delete globalThis.Audio;else globalThis.Audio=old;}
});

test('A7 ledger covers every current id/status/hash and rejects stale release rows',()=>{
  const rows=fs.readFileSync(new URL('../content/audio/provenance.jsonl',import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(checkLedger(catalog,rows),[]);
  assert.ok(checkLedger(catalog,rows.slice(1)).some(e=>e.startsWith('Missing')));
  const stale=structuredClone(rows);stale[0].status='production-disabled';assert.ok(checkLedger(catalog,stale).length);
  const cc0=rows.filter(r=>r.rights==='CC0-1.0');assert.ok(cc0.every(r=>!r.provider));
  const full=fs.readFileSync(new URL('../content/audio/sfx_provenance_cc0.jsonl',import.meta.url),'utf8');
  assert.equal(full.trim().split('\n').length,106);assert.ok(!/[A-Z]:\\\\/i.test(full));
});

test('A7 Ogg pages have valid CRC, lacing, continuation, pre-skip and EOS granule',()=>{
  assert.equal(crc32(new TextEncoder().encode('123456789')),0x89a1897f); // CRC-32/Ogg, init=0
  for(const size of [3,255,65025,66000]){
    const bytes=muxOpus([{data:new Uint8Array(size).fill(7),frames:960}],{samples:648,preSkip:312});
    let at=0,sequence=0;const pages=[];
    while(at<bytes.length){
      const view=new DataView(bytes.buffer,at),segments=bytes[at+26];
      assert.equal(new TextDecoder().decode(bytes.slice(at,at+4)),'OggS');
      assert.equal(view.getUint32(18,true),sequence++);
      const length=27+segments+bytes.slice(at+27,at+27+segments).reduce((a,b)=>a+b,0);
      const page=bytes.slice(at,at+length),crc=view.getUint32(22,true);page.fill(0,22,26);assert.equal(crc32(page),crc);
      pages.push({flags:page[5],granule:view.getBigUint64(6,true)});at+=length;
    }
    assert.equal(at,bytes.length);assert.equal(pages[0].flags,2);assert.equal(pages.at(-1).flags&4,4);assert.equal(pages.at(-1).granule,960n);
    assert.equal(new DataView(bytes.buffer).getUint16(28+10,true),312);
    if(size>=65025){assert.equal(pages.at(-1).flags&1,1);assert.equal(pages.at(-2).granule,0xffffffffffffffffn);}
  }
});

test('A7 host sync/revert keeps ledger and generated catalog aligned and rejects bad input before writes',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'a7-sync-'));
  try {
    fs.mkdirSync(path.join(dir,'content/audio'),{recursive:true});fs.mkdirSync(path.join(dir,'js'));
    for(const file of ['manifest.json','production_approval.json','provenance.jsonl'])fs.copyFileSync(new URL('../content/audio/'+file,import.meta.url),path.join(dir,'content/audio',file));
    const readLedger=()=>fs.readFileSync(path.join(dir,'content/audio/provenance.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
    const rights=readLedger().map(r=>r.rights);
    const on=sync(dir,['--enable-kind','music']);assert.ok(on.enabledKinds.includes('music'));assert.deepEqual(checkLedger(on,readLedger()),[]);
    const off=sync(dir,['--disable-kind','music']);assert.deepEqual(off,catalog);assert.deepEqual(checkLedger(off,readLedger()),[]);assert.deepEqual(readLedger().map(r=>r.rights),rights);
    const source=fs.readFileSync(path.join(dir,'js/audio_catalog.js'),'utf8');assert.equal(source,renderCatalog(catalog));
    assert.throws(()=>sync(dir,['--enable-kind']));assert.throws(()=>sync(dir,['--typo','music']));
    const entry=catalog.entries.find(e=>e.kind==='sfx'),tableFile=path.join(dir,'apply.json');
    const row={id:entry.id,duration:.5,channels:1,full:{...entry.full,bytes:123,sha256:'b'.repeat(64)},lite:{...entry.lite,bytes:99,sha256:'c'.repeat(64)}};
    fs.writeFileSync(tableFile,JSON.stringify([row]));
    const applied=sync(dir,['--apply',tableFile,'--storage','d'.repeat(40)]);
    assert.equal(applied.storageSha,'d'.repeat(40));assert.deepEqual(checkLedger(applied,readLedger()),[]);
    assert.deepEqual(applied.entries.filter(e=>e.id!==entry.id),catalog.entries.filter(e=>e.id!==entry.id));assert.deepEqual(readLedger().map(r=>r.rights),rights);
    const appliedSource=fs.readFileSync(path.join(dir,'js/audio_catalog.js'),'utf8');assert.equal(appliedSource,renderCatalog(applied));
    fs.writeFileSync(path.join(dir,'content/audio/provenance.jsonl'),'broken');
    assert.throws(()=>sync(dir,['--enable-kind','music']));assert.equal(fs.readFileSync(path.join(dir,'js/audio_catalog.js'),'utf8'),appliedSource);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'content/audio/manifest.json'),'utf8')),applied);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('A7 music re-enable warms Safari media during the gesture without fetching before the codec probe',async()=>{
  const oldAudio=globalThis.Audio,oldKinds=catalog.enabledKinds;let calls=0,mixer;
  globalThis.Audio=class{canPlayType(){return 'probably';}play(){return Promise.resolve();}pause(){}removeAttribute(){}load(){}};
  catalog.enabledKinds=catalog.approvedKinds;
  try {
    const ctx={...audioContext(),decodeAudioData:async()=>({length:960}),createMediaElementSource:audioNode};
    mixer=new FileAudio(ctx,audioNode(),1,{fetch:()=>{calls++;throw Error('unexpected HTTP');}});
    mixer.unlock();assert.equal(mixer.mediaPool.length,2);
    assert.ok(mixer.mediaPool.every(s=>s.el.src.startsWith('data:audio/wav;base64,')));
    await mixer.opusReady;assert.equal(calls,0);assert.equal(mixer.opusSupported,true);
  }finally{mixer?.dispose();catalog.enabledKinds=oldKinds;if(oldAudio===undefined)delete globalThis.Audio;else globalThis.Audio=oldAudio;}
});
