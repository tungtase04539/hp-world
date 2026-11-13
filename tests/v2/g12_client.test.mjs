import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {content} from './fixtures/g12_content.mjs';
import {createDom} from './fixtures/g12_dom.mjs';
import {createMemorySoloStore} from './harness.mjs';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS,gameTime,gameHourFloat} from '../../js/shared/v2/clock.js';
import {npcStateAt} from '../../js/shared/v2/npc_schedule.js';
import {npc4Budget} from '../../js/npc4_policy.js';
await import('../net/register.mjs');
const THREE=await import('three'),{buildNPCs}=await import('../../js/npcs.js'),hooks=await import('../../js/gamehooks.js'),registry=await import('../../js/v2/registry.js');
const turns=()=>new Promise(r=>setImmediate(r));
const c=content(),hour=h=>V2_CLOCK_EPOCH_MS+h*GAME_DAY_S*1000/24;
function world(){return {npcSpots:{},groundHeight:()=>2,footSurfaceY:()=>2,makeTextSprite(){return new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.Texture()}));}};}
for(const tier of [0,1,2,3])test(`G12 real buildNPCs boot tier ${tier}: first frame, saved flag, late context, all 80 data, NPC4 reservation, clocks/rain and cleanup`,async()=>{
 const old={document:globalThis.document,search:location.search};globalThis.document=createDom();location.search='?v2=1';registry.init({v2:{search:'?v2=0'}});
 const fetches=[],store=createMemorySoloStore(),scene=new THREE.Scene(),w=world();let now=hour(10),monotonic=0;
 const options={store,now:()=>now,monotonic:()=>monotonic,fetch:async url=>{fetches.push(String(url));const value=JSON.parse(fs.readFileSync(new URL(url)));return {ok:true,json:async()=>value};}};
 const result=buildNPCs(scene,w,1588,[],{tier}),stable=result.npcs,budget=npc4Budget(tier),initialBudget={...budget};
 const p=c.anchors.points[c.anchors.npcs[c.records[0].id].work];
 const game={scene,world:w,tier,pState:{pos:{...p}},camera:{position:{...p}},npc80Options:options,npcs:stable,weather:{current:{state:'clear',precipitation:0}},npc4:{budget,stats:()=>({near:0,mid:0,far:4,total:4}),isEnabled:()=>true}};
 try {
  assert.equal(result.npcs.length,[8,24,48,80][tier]);assert.equal(scene.children.filter(o=>o.children?.some(x=>x.name==='humanoid')).length,[8,24,48,80][tier]);
  hooks.emit('frame',.016,0,game);await turns();assert.equal(fetches.length,0);
  hooks.emit('rendered');hooks.emit('frame',.016,.016,game);await turns();assert.equal(fetches.length,0);
  registry.init({v2:{search:'?v2=1'}});hooks.emit('frame',.016,.032,game);
  // No worldReady event is emitted: the actual frame context must suffice.
  const service=await stable.npc80.ready;await service.ready;assert.equal(service,game.npc80);assert.equal(result.npcs,stable);
  const observed=[];const remove=hooks.on('questTalk',n=>observed.push(n.id));
  const notice=hooks.interactions({x:10,z:14},game).find(a=>a.kind==='npc80-board');assert.ok(notice);notice.run(game);assert.deepEqual(observed,['guide']);remove();
  const originalStats=game.npc4.stats;game.npc4.stats=()=>({near:budget.near,mid:budget.mid,trafficWalkNear:initialBudget.near,trafficWalkMid:initialBudget.mid,active:initialBudget.total});service.update(.016,1);assert.equal(service.snapshot().stats.visible,0);game.npc4.stats=originalStats;
  assert.equal(fetches.length,85);assert.equal(service.snapshot().status,'ready');assert.equal(service.snapshot().records.length,80);assert.equal(service.snapshot().stats.data,80);
  hooks.emit('frame',.016,.048,game);const s=service.snapshot();assert.ok(s.stats.visible<=initialBudget.near+initialBudget.mid);assert.ok(s.stats.visible>0);assert.equal(budget.total+s.stats.near+s.stats.mid,initialBudget.total);assert.equal(budget.far,initialBudget.far);assert.ok(budget.total>0);
  const updates=s.stats.updates;for(let i=0;i<10;i++)hooks.emit('frame',.016,.05+i*.016,game);assert.equal(service.snapshot().stats.updates,updates);assert.equal(fetches.length,85);
  now=hour(21);monotonic+=300;game.weather.current={state:'showers',precipitation:.85};hooks.emit('frame',.016,1,game);
  const snapshot=service.snapshot(),t={...gameTime(now),hourFloat:gameHourFloat(now)};
  for(let i=0;i<80;i++)assert.deepEqual(snapshot.states[i],npcStateAt(c.records[i],c.anchors,c.paths,t,{raining:true}));
  assert.ok(stable.every(n=>n.data.storySceneHidden));assert.ok(!stable.some(n=>['fisherman','catba'].includes(n.data.id)));
  stable.npc80.dispose();stable.npc80.dispose();assert.deepEqual(budget,initialBudget);assert.equal(service.snapshot().status,'disposed');
  hooks.emit('frame',.016,2,game);assert.equal(fetches.length,85);assert.equal(hooks.interactions(p,game).length,0);
 }finally{stable.npc80.dispose();globalThis.document=old.document;location.search=old.search;registry.init({v2:{search:'?v2=0'}});}
});
test('G12 same-account online/solo transitions rebind before talk and never retain a solo backend online',async()=>{
 const old={document:globalThis.document,search:location.search};globalThis.document=createDom();location.search='?v2=1';registry.init({v2:{search:'?v2=1'}});
 const store=createMemorySoloStore(),w=world(),scene=new THREE.Scene(),p=c.anchors.points[c.anchors.npcs[c.records[0].id].work];let onlineTalks=0;
 const net={online:false,cfg:{v2:true},hudIdentity:()=>({playerId:'same-account',playerName:'Player'}),economyAccountId:()=> 'same-account'};
 const options={store,now:()=>hour(10),fetch:async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL(url)))})};
 const result=buildNPCs(scene,w,1588,[],{tier:0}),game={scene,world:w,tier:0,npcs:result.npcs,net,pState:{pos:{...p}},npc80Options:options,weather:{current:{precipitation:0}}};
 try{
  hooks.emit('rendered');hooks.emit('frame',.016,0,game);await turns();hooks.emit('frame',.016,1,game);
  const service=await result.npcs.npc80.ready;await service.ready;
  const interact=()=>hooks.interactions(p,game).find(a=>a.kind==='npc80').run(game);
  net.online=true;await interact();assert.equal(service.snapshot().relationshipStatus,'unavailable');assert.deepEqual(store.get('npc80:same-account')?.state.npcs??{},{});
  net.online=false;await interact();assert.equal(service.snapshot().relationshipStatus,'ready');
  const before=JSON.stringify(store.get('npc80:same-account'));
  options.api={state:async()=>({ok:true,state:{npcs:{},completions:{}}}),talk:async()=>{onlineTalks++;return {ok:true};}};
  net.online=true;await interact();assert.equal(onlineTalks,1);assert.equal(JSON.stringify(store.get('npc80:same-account')),before);
  net.online=false;await interact();assert.equal(service.snapshot().relationshipStatus,'ready');assert.equal(onlineTalks,1);
 }finally{result.npcs.npc80.dispose();globalThis.document=old.document;location.search=old.search;registry.init({v2:{search:'?v2=0'}});}
});
test('G12 flag off creates no NPC80 bridge/hooks/fetch; failed enabled content leaves free play and explicit unavailable state',async()=>{
 const old={document:globalThis.document,search:location.search,fetch:globalThis.fetch};globalThis.document=createDom();location.search='?v2=0';let fetched=0;globalThis.fetch=async()=>{fetched++;return {ok:false};};
 try{
  const w=world(),scene=new THREE.Scene(),off=buildNPCs(scene,w,1588);assert.equal(off.npcs.npc80,undefined);
  hooks.emit('worldReady',{});hooks.emit('rendered');hooks.emit('frame',.016,0,{});await turns();assert.equal(fetched,0);
  location.search='?v2=1';const on=buildNPCs(new THREE.Scene(),w,1588,[],{tier:0}),game={scene:new THREE.Scene(),world:w,tier:0,npcs:on.npcs,pState:{pos:{x:0,z:0}},npc80Options:{fetch:globalThis.fetch},weather:{}};
  registry.init({v2:{search:'?v2=1'}});hooks.emit('rendered');await turns();hooks.emit('frame',.016,1,game);
  const service=await on.npcs.npc80.ready;await service.ready;assert.equal(service.snapshot().status,'unavailable');assert.ok(fetched>0);assert.doesNotThrow(()=>on.update(.016,1,{x:0,z:0},10));assert.doesNotThrow(()=>on.pushOut({x:0,z:0}));on.npcs.npc80.dispose();
 }finally{globalThis.document=old.document;location.search=old.search;globalThis.fetch=old.fetch;registry.init({v2:{search:'?v2=0'}});}
});
