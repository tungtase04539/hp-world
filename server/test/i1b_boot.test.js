import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FEATURES} from '../src/main.js';
import {register as registry} from '../src/game/v2/registry.js';
import {I1_FEATURES,i1Server,whenI1Ready} from '../src/game/v2/integration/server.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {seededRandom} from '../../tests/v2/harness.mjs';
const dir=new URL('../src/game/v2/features/',import.meta.url);
test('I1b real discovery forward/reverse/shuffle installs providers and lazy sources before the first HTTP request',async()=>{
 const rows=await Promise.all(fs.readdirSync(dir).filter(f=>f.endsWith('.js')).sort().map(async f=>[f.slice(0,-3),await import(new URL(f,dir))]));
 const shuffled=[...rows],random=seededRandom(1107);
 for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 for(const order of [rows,[...rows].reverse(),shuffled]){
  const features=FEATURES.map(([name,mod])=>name==='game/v2'?[name,{register:app=>registry(app,{features:[...order,['future_i1b',{register:app=>i1Server(app).ready('future_i1b')}]]})}]:[name,mod]);
  const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},features});
  try{
   const i1=await whenI1Ready(run.app),jobs=await i1.jobs;assert.equal(i1.linked,true);assert.equal(jobs.plugins.length,20);
   for(const row of I1_FEATURES)for(const service of row.provides)assert.ok(run.app.has(service),service);
   for(const name of ['portShips','jobs4Service','tourPhoto','clubCups','foodAuthority','i1Meals','shop4CounterAdapter','shop4Learning'])assert.ok(run.app.has(name),name);
   assert.equal(typeof run.app.get('i1Meals').submit,'function');
   assert.equal((await fetch(run.game+'/v1/jobs4')).status,401);assert.equal((await fetch(run.game+'/v1/so')).status,401);
   assert.ok(i1.inventory.some(row=>row.name==='future_i1b'));
  }finally{await run.app.stop('i1b-order');}
 }
});
test('I1b disabled family adapters perform no app calls; missing required adapter rejects readiness and stops',async()=>{
 const denied={get config(){assert.fail('disabled config');},get db(){assert.fail('disabled db');}};
 for(const name of ['jobs4','port','service_jobs','service_tour','cups','rep'])await (await import(new URL(name+'.js',dir))).register(denied,{enabled:false});
 const {createServices,createBus}=await import('../src/app.js');
 const {nullLogger}=await import('../src/log.js');
 let reason,completeStop;const app={...createServices(),config:{},db:{},bus:createBus(nullLogger),onStop(){},log:nullLogger,
  stop:code=>{reason=code;return new Promise(resolve=>completeStop=resolve);}};
 const c=i1Server(app);app.bus.emit('start');assert.equal(reason,'i1_incomplete');
 completeStop();await assert.rejects(c.whenReady(),/i1_incomplete/);
 assert.ok(I1_FEATURES.find(row=>row.name==='port').provides.includes('portShips'));
});
test('I1b real discovery missing port stops the actual server and rejects readiness',async()=>{
 let reason;
 const rows=await Promise.all(fs.readdirSync(dir).filter(f=>f.endsWith('.js')&&f!=='port.js').sort().map(async f=>[f.slice(0,-3),await import(new URL(f,dir))]));
 const features=[['i1b_stop_capture',{register:app=>app.bus.on('stop',event=>{reason=event.reason;})}],
  ...FEATURES.map(([name,mod])=>name==='game/v2'?[name,{register:app=>registry(app,{features:rows})}]:[name,mod])];
 const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},features});
 try{
  await assert.rejects(whenI1Ready(run.app),/i1_incomplete:.*port/);
  assert.equal(reason,'i1_incomplete');assert.equal(run.app.has('portShips'),false);
  assert.equal(i1Server(run.app).linked,false);assert.equal(run.app.timers.count,0);
 }finally{await run.app.stop('i1b-incomplete');}
});
