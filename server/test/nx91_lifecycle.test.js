import test from 'node:test';
import assert from 'node:assert/strict';
import {FEATURES} from '../src/main.js';
import {register as registry} from '../src/game/v2/registry.js';
import {register as servicesApi} from '../src/api/services.js';
import {register as shopApi} from '../src/api/shop4.js';
import {i1Server,whenI1Ready} from '../src/game/v2/integration/server.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';

test('NX91 V2 disabled registers zero providers, routes, timers or database calls',async()=>{
 for(const enabled of [false,undefined]){
  const calls=[],app=new Proxy({config:{v2:{enabled:false}}},{get(target,key){
   if(key==='config')return target.config;calls.push(key);throw Error('disabled app access:'+String(key));
  }});
  await registry(app,{enabled});await servicesApi(app,{enabled});await shopApi(app,{enabled});
  assert.deepEqual(calls,[]);
 }
});

test('NX91 normal enabled directory discovery links the real eat provider before serving requests',{timeout:120000},async()=>{
 const installed=new Map(),inspect={register(app){
  const provide=app.provide;app.provide=(name,service)=>{
   if(name==='v2services'){
    const original=service;service={...original,registerProvider(kind,provider){
     assert.equal(installed.has(kind),false);installed.set(kind,provider);return original.registerProvider(kind,provider);
    }};
   }
   return provide(name,service);
  };
 }};
 // Use the shipped FEATURES and registry's default feature directory. No
 // feature registration waits for whenI1Ready; readiness is observed after boot.
 const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},features:[['nx91_inspect',inspect],...FEATURES]});
 try{
  assert.equal(i1Server(run.app).linked,true);await whenI1Ready(run.app);
  // Normal discovery also loads the shipped NX93/NX94/NX95 service providers.
  assert.deepEqual([...installed.keys()].sort(),['eat','fleet_rental','photo','repair','ride','tour']);assert.equal(installed.get('eat').bucket,'shop');
  for(const name of ['shop4','v2services','v2passive','needs','so'])assert.equal(run.app.has(name),true);
  assert.equal(run.app.get('shop4CounterAdapter'),(await i1Server(run.app).jobs()).food.counter);
  for(const path of ['/v1/services','/v1/shop4'])assert.equal((await fetch(run.game+path)).status,401);
 }finally{await run.app.stop('nx91-discovery');}
 assert.equal(run.app.timers.count,0);
});
