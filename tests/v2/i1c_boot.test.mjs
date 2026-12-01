import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as singleton from '../../js/v2/registry.js';
import {notify as notifyPhone} from '../../js/phone/registry.js';
class CountedEvents extends EventTarget{
  listeners=new Map();
  addEventListener(name,fn,options){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name).add(fn);return super.addEventListener(name,fn,options);}
  removeEventListener(name,fn,options){this.listeners.get(name)?.delete(fn);if(!this.listeners.get(name)?.size)this.listeners.delete(name);return super.removeEventListener(name,fn,options);}
}

test('I1c registry factory stays pure, singleton enabled bootstrap is real and missing content is inert',async()=>{
  let fetches=0;const old=globalThis.fetch,warn=console.warn,warnings=[];
  globalThis.fetch=async()=>{fetches++;return new Response('',{status:404});};console.warn=(...s)=>warnings.push(s);
  const game={v2:{search:'?v2=1'},scene:{isScene:true,children:[]},camera:{isCamera:true},renderer:{},
    pState:{pos:{x:0,z:0}},surfaceY:()=>0,tier:1};
  try{
    const pure=singleton.createV2Registry();assert.equal(pure.init(game),pure);await Promise.resolve();assert.equal(fetches,0);
    const one=singleton.init(game);assert.equal(singleton.init(game),one);
    const optionsPublished=typeof game.npc80Options?.fetch==='function';
    assert.equal(optionsPublished,true,'enabled registry must publish the real first-render NPC bootstrap seam synchronously');
    assert.equal(typeof singleton.whenV2Ready,'function','enabled registry must export readiness for its real client bootstrap');
    const p=singleton.whenV2Ready(game);assert.equal(singleton.whenV2Ready(game),p);
    await assert.rejects(p,/content\/v2\//);assert.ok(fetches>0,'enabled singleton must load the real I1 bootstrap');
    assert.equal(game.npc80Options,undefined,'failed preflight restores the original options descriptor');
    assert.deepEqual(game.scene.children,[]);assert.equal(warnings.filter(x=>x[0]==='[v2] unavailable').length,1);
  }finally{globalThis.fetch=old;console.warn=warn;}
});
test('I1c disabled singleton and a non-THREE context perform zero I1 work',async()=>{
  let n=0;const old=globalThis.fetch;globalThis.fetch=async()=>{n++;throw Error('unexpected');};
  try{
    const disabled={v2:{search:'?v2=0'},scene:{isScene:true},camera:{isCamera:true},renderer:{}};
    singleton.init(disabled);assert.equal((await singleton.whenV2Ready(disabled)).enabled,false);
    const partial={v2:{buildFlag:true}};singleton.init(partial);await assert.rejects(singleton.whenV2Ready(partial),/scene/);
    await assert.rejects(singleton.whenV2Ready({scene:{isScene:true},camera:{isCamera:true},renderer:{}}),/registry.init/);
    assert.equal(n,0);
  }finally{globalThis.fetch=old;}
});
test('I1c lifecycle installs ports once, readiness does not open another origin picker, teardown releases glue',async t=>{
  const {startI1Client}=await import('../../js/v2/integration/boot.js');
  const {createV2Registry}=singleton,registry=createV2Registry();registry.init({v2:{buildFlag:true}});
  const game={v2:{getV2Enabled:()=>true},scene:{isScene:true},camera:{isCamera:true},renderer:{},tier:1,
    pState:{pos:{x:0,z:0}},net:null,quest3Content:{},ui:{},surfaceY:()=>0};
  const timers=new Map(),soTimers=new Map(),events=new CountedEvents();let worldStarts=0,worldStops=0,hudStops=0,worldOptions,client;
  // G16 owns its existing 500 ms proximity loop; I1's own timer is >=1000 ms.
  game.soOptions={setInterval:(fn,ms)=>{soTimers.set(fn,ms);return fn;},clearInterval:fn=>soTimers.delete(fn)};
  t.after(()=>client?.dispose());
  const deps={registry,storage:null,eventTarget:events,fetch:async url=>new Response(await fs.readFile(new URL(url))),
    setInterval:(fn,ms)=>{assert.ok(ms>=1000);timers.set(fn,ms);return fn;},clearInterval:fn=>timers.delete(fn),
    startWorld:async(_game,options)=>{worldOptions=options;worldStarts++;return {enabled:true,ready:Promise.resolve({available:true}),dispose:()=>worldStops++};},
    mountNeeds:()=>({refresh(){},update(){},dispose:()=>hudStops++}),
    installSpecial:()=>({setLotStates(){},dispose(){}}),installVehicles:()=>null};
  const a=startI1Client(game,deps),b=startI1Client(game,deps);assert.equal(a,b);
  client=await a;assert.equal(client.enabled,true);assert.equal(worldStarts,1);
  const npcContent=await game.npc80Options.loadNpcContent();
  assert.equal(npcContent.npc,client.content.npc);
  assert.equal(npcContent.tables.world_v2,client.content.tables.world_v2);
  assert.equal(game.npc80Options.store,client.solo.store);assert.equal(game.soOptions.store,client.solo.store);
  assert.equal(worldOptions.solo.store,client.solo.store);assert.equal(worldOptions.solo.wallet,client.solo.wallet);
  assert.equal(worldOptions.notify,notifyPhone,'G15 title/body/action must use the real phone notification port');
  assert.ok(registry.solo('so'));assert.equal(game.v2Origin,undefined);
  assert.equal(events.listeners.get('hp-photo-shot').size,1);assert.equal(soTimers.size,1);
  events.dispatchEvent(new Event('hp-game-teardown'));assert.equal(client.signal.aborted,true);
  assert.equal(timers.size,0);assert.equal(soTimers.size,0);assert.equal(events.listeners.size,0);
  assert.equal(worldStops,1);assert.equal(hudStops,1);client.dispose();
});
test('I1c device mode change during preflight keeps startup and restores options on teardown',async()=>{
  const {startI1Client}=await import('../../js/v2/integration/boot.js');
  const registry=singleton.createV2Registry();registry.init({v2:{buildFlag:true}});
  const events=new CountedEvents(),original={fixture:true};
  const game={v2:{getV2Enabled:()=>true},scene:{isScene:true,children:[]},camera:{isCamera:true},renderer:{},tier:1,
    pState:{pos:{x:0,z:0}},net:{online:false},ui:{},surfaceY:()=>0,npc80Options:original};
  let release,entered,warnings=0;
  const held=new Promise(resolve=>entered=resolve);
  const pending=startI1Client(game,{registry,storage:null,eventTarget:events,warn:()=>warnings++,startWorld:async()=>({dispose(){}}),mountNeeds:()=>({refresh(){},dispose(){}}),installSpecial:()=>({setLotStates(){},dispose(){}}),installVehicles:()=>null,fetch:async url=>{
    if(String(url).endsWith('/economy.json')){entered();await new Promise(resolve=>release=resolve);}
    return new Response(await fs.readFile(new URL(url)));
  }});
  await held;game.net.online=true;release();
  assert.equal((await pending).current(),true);events.dispatchEvent(new Event('hp-game-teardown'));
  assert.deepEqual(game.scene.children,[]);assert.equal(game.npc80Options,original);assert.equal(game.i1Client,undefined);
  assert.equal(events.listeners.size,0);assert.equal(warnings,0);
});
