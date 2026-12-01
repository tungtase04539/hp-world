import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {i1Server,I1_FEATURES,whenI1Ready} from '../src/game/v2/integration/server.js';
import {createI1EconomyPorts} from '../src/game/v2/integration/economy.js';
import {loadV2Features} from '../src/game/v2/registry.js';
import {createBus,createServices} from '../src/app.js';
import {nullLogger} from '../src/log.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {seededRandom} from '../../tests/v2/harness.mjs';
const dir=new URL('../src/game/v2/features/',import.meta.url);
async function features(){return Promise.all(fs.readdirSync(dir).filter(f=>/^[a-z][a-z0-9_]*\.js$/.test(f)).sort().map(async f=>[f.slice(0,-3),await import(new URL(f,dir))]));}
test('I1a real registry links every order before listen, inventories legacy ownership and accepts future features',async()=>{
 const rows=await features(),shuffled=[...rows],random=seededRandom(1106);
 for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 const orders=[rows,[...rows].reverse(),shuffled];
 for(const order of orders){
  const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}}});
  try{
   const c=i1Server(run.app);await whenI1Ready(run.app);assert.equal(i1Server(run.app),c);
   assert.equal(createI1EconomyPorts(run.app),c.ports);assert.equal(run.app.get('v2passive'),c.ports.passive);
   assert.equal(run.app.get('shop4').passive,c.ports.passive);
   assert.ok(I1_FEATURES.every(r=>Object.isFrozen(r)&&Object.isFrozen(r.provides)));
   assert.deepEqual(I1_FEATURES.find(r=>r.name==='origin'),{name:'origin',owner:'G18 via game/quest3_world',provides:['v2origin'],links:false,preWired:true});
   assert.ok(!rows.some(([name])=>name==='origin'));
   const inventory=c.inventory,known=new Set(I1_FEATURES.map(r=>r.name));
   for(const row of I1_FEATURES)assert.deepEqual(inventory.find(r=>r.name===row.name),row);
   const future=rows.map(([name])=>name).filter(name=>!known.has(name)).sort();
   assert.deepEqual(inventory.filter(r=>!known.has(r.name)),future.map(name=>({name,owner:'future feature',provides:[],links:false})));
  }finally{await run.app.stop('i1a');}
  break; // Actual explicit order permutations are exercised below with a fresh real app.
 }
 for(const [index,order]of orders.entries()){
  const {FEATURES}=await import('../src/main.js');const {register}=await import('../src/game/v2/registry.js');
  const selected=FEATURES.map(([n,m])=>n==='game/v2'?[n,{register:app=>register(app,{features:[...order,['future_i1a',{register:app=>i1Server(app).ready('future_i1a')}]]})}]:[n,m]);
  const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},features:selected});
  try{await whenI1Ready(run.app);assert.equal((await fetch(run.game+'/v1/fleet')).status,401);assert.equal((await fetch(run.game+'/v1/services')).status,401);assert.equal(i1Server(run.app).linked,true);
   assert.deepEqual(i1Server(run.app).inventory.find(r=>r.name==='future_i1a'),{name:'future_i1a',owner:'future feature',provides:[],links:false});
  }finally{await run.app.stop('i1a-order-'+index);}
 }
});
test('I1a coordinator links exactly once before start and inventories future participants without waiting for them',async()=>{
 const hooks=[],app={...createServices(),bus:createBus(nullLogger),config:{},db:{one:async()=>({n:0})},nowMs:()=>1,log:nullLogger,onStop:fn=>hooks.push(fn),stop:async()=>{}};
 const seen=[];app.provide('v2services',{registerProvider:(kind,p)=>{assert.equal(kind,'fleet_rental');assert.equal(typeof p.deliver,'function');seen.push(kind);}});
 app.provide('dailyCosts',{registerSource:kind=>{seen.push(kind);return()=>{};}});
 for(const r of I1_FEATURES)for(const name of r.provides)if(!app.has(name))app.provide(name,{});
 const c=i1Server(app);for(const r of I1_FEATURES.filter(r=>r.links))await c.ready(r.name);
 assert.equal(await c.whenReady(),c);assert.deepEqual(seen,['fleet_rental','home']);
 await c.ready('future_i1a');await c.ready('fleet');assert.deepEqual(seen,['fleet_rental','home']);
 assert.deepEqual(c.inventory.at(-1),{name:'future_i1a',owner:'future feature',provides:[],links:false});
 app.bus.emit('start');await c.whenReady();assert.deepEqual(seen,['fleet_rental','home']);assert.equal(app.bus.listenerCount('start'),1);
 hooks.reverse().forEach(fn=>fn());assert.equal(app.bus.listenerCount('start'),0);
});
test('I1a adapter disabled returns without touching app and both fleet registrars respect explicit false',async()=>{
 const {register:api}=await import('../src/api/fleet.js'),{register:game}=await import('../src/game/fleet.js');
 const app={get config(){assert.fail('disabled touched config');},get db(){assert.fail('disabled touched db');}};
 for(const [,m]of await features())if(['fleet','needs','services','so','world_v2','abuse','shop4'].includes(m.i1Name??''))await m.register(app,{enabled:false});
 for(const name of ['fleet','needs','services','so','world_v2','abuse','shop4'])await (await import(new URL(name+'.js',dir))).register(app,{enabled:false});
 await api(app,{enabled:false});await game(app,{enabled:false});
});
test('I1a link failure propagates through G0c and start safety stops an incomplete app',async()=>{
 const services=createServices(),hooks=[],bus=createBus(nullLogger);let stopped=null,finishStop;
 const app={...services,bus,config:{},db:{one:async()=>({n:0})},nowMs:()=>1,log:nullLogger,onStop:fn=>hooks.push(fn),stop:reason=>{stopped=reason;return new Promise(resolve=>{finishStop=resolve;});}};
 const c=i1Server(app),missing=whenI1Ready(app);let settled=false;missing.catch(()=>{settled=true;});
 bus.emit('start');await Promise.resolve();assert.equal(stopped,'i1_incomplete');
 assert.equal(settled,false,'readiness must wait for app.stop to finish');
 finishStop();await assert.rejects(missing,/i1_incomplete/);
 const svc=createServices(),registrations=[];
 const broken={...svc,bus:createBus(nullLogger),config:{},db:{one:async()=>({n:0})},nowMs:()=>1,log:nullLogger,onStop(){},stop:async()=>{}};
 broken.provide('dailyCosts',{registerSource(){throw Error('link_boom');}});broken.provide('v2services',{registerProvider(){registrations.push('provider');}});
 const coordinator=i1Server(broken);const ready=coordinator.whenReady();ready.catch(()=>{});
 const linking=I1_FEATURES.filter(r=>r.links);
 const mods=linking.map(r=>[r.name,{register:app=>i1Server(app).ready(r.name)}]);
 await assert.rejects(loadV2Features(broken,{features:mods}),e=>e.message==='v2_feature_failed:'+linking.at(-1).name);
 await assert.rejects(ready);assert.ok(c);
});
