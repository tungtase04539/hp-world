import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {FishSession,canFishAt} from '../js/hobby/fish_state.js';
import {FishKinematics} from '../js/hobby/fish_sim.js';
import {FISHING_SPOTS,GEAR,biteDelayMs,pickFish} from '../js/shared/life2.js';
const spot=FISHING_SPOTS[0],iso=n=>new Date(n).toISOString();
function fixture(){let clock=100000;const calls=[],events=[],owned={pose:true,hold:true,hud:true,scene:true};const s=new FishSession({now:()=>clock,command:async(action,item)=>{calls.push({action,item});return action==='cast'?{castAt:iso(clock),biteAt:iso(clock+4000),expiresAt:iso(clock+6800)}:{caught:clock>=s.biteAt&&clock<=s.expiresAt,fishId:'fish_ca_doi'};},event:e=>events.push(e),cleanup:()=>{for(const k in owned)owned[k]=false;}});s.start(spot,spot,false,true);return {s,calls,events,owned,set:v=>{clock=v;},async step(dt){clock+=dt*1000;s.step(dt,clock);await Promise.resolve();}};}
test('release once, authoritative nibbles, hook, runs, reel once, catch then ready',async()=>{
 const f=fixture(),{s}=f;s.press();assert.equal(s.phase,'casting');await f.step(.35);assert.equal(f.calls.length,0);await f.step(.2);assert.equal(f.calls.length,1);await f.step(.9);assert.equal(s.phase,'floating');
 f.set(s.biteAt-1200);s.step(0,s.biteAt-1200);assert.equal(s.phase,'nibble');f.set(s.biteAt-600);s.step(0,s.biteAt-600);assert.equal(f.events.filter(e=>e==='nibble').length,2);
 f.set(s.biteAt);s.step(0,s.biteAt);assert.equal(s.phase,'bite');s.press();assert.equal(s.phase,'hooked');
 for(let i=0;i<130&&s.phase!=='result';i++){
  if(s.runLock){s.release();await f.step(.16);s.press();}else await f.step(.02);
 }
 assert.equal(s.phase,'result');assert.equal(s.caught,true);assert.equal(f.calls.filter(c=>c.action==='reel').length,1);s.press();await f.step(.1);assert.equal(f.calls.length,2);await f.step(1.2);assert.equal(s.phase,'ready');
 assert.ok(f.events.includes('run'));assert.ok(f.events.includes('catch'));
});
test('late tap asks authority immediately and shows its miss; unsynced cannot hook or reel',async()=>{
 const f=fixture(),{s}=f;s.press();await f.step(1.5);s.step(.1,NaN);assert.equal(s.phase,'unsynced');f.set(NaN);s.press();assert.equal(f.calls.length,1);
 f.set(s.expiresAt+1);s.step(0,s.expiresAt+1);assert.equal(s.phase,'expired');s.press();await Promise.resolve();assert.equal(s.phase,'result');assert.equal(s.caught,false);assert.equal(f.calls.length,2);s.press();assert.equal(f.calls.length,2);
});
test('run cannot be bypassed by continued holding; unsynced reeling pauses and resumes',async()=>{
 const f=fixture(),{s}=f;s.press();await f.step(1.5);f.set(s.biteAt);s.step(0,s.biteAt);s.press();await f.step(.42);assert.equal(s.runLock,true);const p=s.progress;
 await f.step(.1);assert.equal(s.progress,p);s.release();await f.step(.14);assert.equal(s.runLock,true);await f.step(.02);assert.equal(s.runLock,false);
 s.step(.1,NaN);assert.equal(s.phase,'unsynced');assert.equal(s.progress,p);s.step(0,s.biteAt+600);assert.equal(s.phase,'reeling');
});
test('a cast failure retrieves the float, and late HTTP completion cannot revive cleanup',async()=>{
 const f=fixture();f.s.command=async()=>null;f.s.press();await f.step(.55);assert.equal(f.s.phase,'returning');await f.step(.6);assert.equal(f.s.phase,'ready');
 let done;f.s.command=()=>new Promise(r=>done=r);f.s.press();await f.step(.55);f.s.end('destroy');done({biteAt:iso(110000),expiresAt:iso(112800)});await Promise.resolve();assert.equal(f.s.phase,'idle');assert.equal(f.s.cast,null);
});
test('all exits release pose, hold, HUD and scene without a cleanup command',async()=>{
 for(const reason of ['walk','close','escape','mount','phone','overlay','photo','interior','relocation','destroy']){
  const f=fixture();f.s.press();await f.step(.55);const n=f.calls.length;
  if(['close','escape','destroy'].includes(reason))f.s.end(reason);
  else {const args=[.25,reason==='walk'?1:0,reason==='phone',reason==='overlay',reason==='photo',reason==='interior',reason==='mount',spot.x+(reason==='relocation'?1.51:0),spot.z];f.s.guard(...args);}
  assert.equal(f.s.active,false,reason);assert.equal(f.s.reason,reason);assert.deepEqual(Object.values(f.owned),[false,false,false,false]);assert.equal(f.calls.length,n);
 }
});
test('off bank and far cannot start, cityx is gated; no gear never poses',()=>{
 const f=fixture();f.s.end('close');assert.equal(canFishAt(spot,{x:spot.x+3.01,z:spot.z}),false);assert.equal(f.s.start({...spot,zone:'far'},spot,true,true),false);assert.equal(f.s.start({...spot,zone:'cityx'},spot,false,true),false);assert.equal(f.s.start({...spot,zone:'cityx'},spot,true,true),true);f.s.end('close');assert.equal(f.s.start(spot,spot,false,false),false);assert.equal(f.s.active,false);
});
test('bite bounds and factors; integer sampling has exactly the declared fish weights',()=>{
 const expected={river:{fish_ca_doi:35,fish_ca_bong:30,fish_ca_ro_phi:20,fish_ca_chep:15},lake:{fish_ca_ro_phi:40,fish_ca_chep:35,fish_ca_bong:15,fish_ca_doi:10},canal:{fish_ca_ro_phi:35,fish_ca_bong:30,fish_ca_chep:20,fish_ca_doi:15}};
 for(const kind of Object.keys(expected)){const actual={};for(let n=0;n<100;n++){const fish=pickFish(()=>n,kind);actual[fish.id]=(actual[fish.id]||0)+1;}assert.deepEqual(actual,expected[kind]);for(let hour=0;hour<24;hour++)for(const n of [0,3000,6000]){const d=biteDelayMs(()=>n,{hour,kind,baitId:GEAR.bait.id});assert.ok(d>=3000&&d<=15000);}}
 const delay=(hour,kind)=>biteDelayMs(()=>4000,{hour,kind,baitId:GEAR.bait.id});assert.equal(delay(6,'river'),5600);assert.equal(delay(18,'lake'),4760);assert.equal(delay(12,'canal'),11000);assert.equal(delay(22,'river'),7200);
});
test('cast rod curve reaches ready, backswing, release with stable hand arrays',()=>{
 const k=new FishKinematics(),right=k.right,left=k.left;k.step('ready',0,0);assert.equal(k.pitch,70);k.step('casting',.35,0);assert.equal(k.pitch,110);k.step('casting',.55,0);assert.equal(k.pitch,20);assert.equal(k.right,right);assert.equal(k.left,left);
});
test('frame source has no allocation constructs and 10000 warmed sim steps stay below 64 KiB',()=>{
 for(const f of ['fish_state.js','fish_sim.js','fish_mesh.js','fish_world.js','fish_remote.js']){
  const source=fs.readFileSync(new URL('../js/hobby/'+f,import.meta.url),'utf8');let blocks=0;
  for(const [,body] of source.matchAll(/\/\/ @frame\r?\n([\s\S]*?)\/\/ @endframe/g)){blocks++;assert.doesNotMatch(body,/\bnew\s|\.clone\(|\.map\(|\.filter\(|JSON\.|`|=\s*\[|=\s*\{/,f);}
  assert.ok(blocks>0,f);
 }
 const code=`import {FishKinematics} from './js/hobby/fish_sim.js';import {FishSession} from './js/hobby/fish_state.js';const k=new FishKinematics();const s=new FishSession({now:()=>1000,command:()=>null});s.active=true;s.phase='floating';s.cast={biteAt:new Date(10000).toISOString(),expiresAt:new Date(12800).toISOString()};s.biteAt=10000;s.expiresAt=12800;function run(){for(let i=0;i<10000;i++){k.step('floating',i/60,.3);s.step(.016,1000);}}for(let i=0;i<8;i++)run();global.gc();const before=process.memoryUsage().heapUsed;run();global.gc();const growth=process.memoryUsage().heapUsed-before;console.log(growth);if(growth>=65536)process.exit(1);`;
 const result=execFileSync(process.execPath,['--expose-gc','--input-type=module','-e',code],{encoding:'utf8'});assert.ok(Number(result.trim())<65536);
});

test('clock missing before the first cast shows unsynced and sends nothing until synchronization',async()=>{const f=fixture();f.set(NaN);f.s.step(1,NaN);assert.equal(f.s.phase,'unsynced');f.s.press();assert.equal(f.calls.length,0);f.set(100000);f.s.step(0,100000);assert.equal(f.s.phase,'ready');f.s.press();await f.step(.55);assert.equal(f.calls.length,1);});
