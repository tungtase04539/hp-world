import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {i1Server,I1_FEATURES,whenI1Ready} from '../src/game/v2/integration/server.js';
import {register as registry} from '../src/game/v2/registry.js';
import {FEATURES} from '../src/main.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {seededRandom} from '../../tests/v2/harness.mjs';
const dir=new URL('../src/game/v2/features/',import.meta.url);
const featureRows=async()=>Promise.all(fs.readdirSync(dir).filter(n=>/^[a-z][a-z0-9_]*\.js$/.test(n)).sort().map(async n=>[n.slice(0,-3),await import(new URL(n,dir))]));
const config={...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}};

test('I1b actual discovery links all families, providers and collection before the first request in three orders',async()=>{
 const rows=await featureRows(),shuffled=[...rows],rng=seededRandom(1107);
 for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 for(const order of [rows,[...rows].reverse(),shuffled]){
  let beforeListen;const recorded=[];
  const inspect={};
  // Capture registrations without replacing any economic method or provider.
  inspect.register=app=>{const provide=app.provide;app.provide=(name,svc)=>{
   if(name==='v2services'){const original=svc;svc={...original,registerProvider:(kind,p)=>{recorded.push(kind);return original.registerProvider(kind,p);}};}
   return provide(name,svc);
  };};
  const selected=[['i1b_inspect',inspect],...FEATURES.map(([n,m])=>n==='game/v2'?[n,{register:async app=>{
   await registry(app,{features:[...order,['future_i1b',{register:app=>i1Server(app).ready('future_i1b')}]]});
   beforeListen={linked:i1Server(app).linked,providers:recorded.slice().sort()};
  }}]:[n,m])];
  const run=await bootTestServer({}, {config,features:selected});
  try{
   const expected=['eat','fleet_rental','ride',...rows.filter(([n])=>n.startsWith('svc_')).map(([,m])=>m.SERVICE_KIND)].sort();assert.equal(beforeListen.linked,true);assert.deepEqual(beforeListen.providers,expected);await whenI1Ready(run.app);
   for(const row of I1_FEATURES)for(const name of row.provides)assert.equal(run.app.has(name),true,name);
   for(const p of ['/v1/jobs4','/v1/jobs4/service/state','/v1/cups','/v1/rep'])assert.equal((await fetch(run.game+p)).status,401,p);
   assert.equal(run.app.has('jobs4Transport'),false,'the G5 standalone registrar never runs');
   assert.equal(run.app.get('shop4CounterAdapter'),(await i1Server(run.app).jobs()).food.counter);
   assert.equal(i1Server(run.app).inventory.some(r=>r.name==='future_i1b'),true);
   assert.equal(recorded.length,expected.length);await i1Server(run.app).ready('jobs4');assert.equal(recorded.length,expected.length);
  }finally{await run.app.stop('i1b-order');}
  assert.equal(run.app.timers.count,0);
 }
});

test('I1b missing required cups adapter rejects readiness and stops the real boot',async()=>{
 const rows=(await featureRows()).filter(([name])=>name!=='cups');let ready,app;
 const selected=FEATURES.map(([n,m])=>n==='game/v2'?[n,{register:async a=>{app=a;await registry(a,{features:rows});ready=whenI1Ready(a);ready.catch(()=>{});}}]:[n,m]);
 const run=await bootTestServer({}, {config,features:selected});
 try{await assert.rejects(ready,/i1_incomplete:.*cups/);assert.equal(i1Server(app).linked,false);}finally{await run.app.stop('i1b-missing');}
 assert.equal(app.timers.count,0);
});
