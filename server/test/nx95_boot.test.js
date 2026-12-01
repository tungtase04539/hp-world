import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FEATURES} from '../src/main.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {register as registry} from '../src/game/v2/registry.js';
import {i1Server,whenI1Ready} from '../src/game/v2/integration/server.js';
import {register,SERVICE_KIND} from '../src/game/v2/features/svc_tour.js';

const dir=new URL('../src/game/v2/features/',import.meta.url);
const rows=await Promise.all(fs.readdirSync(dir).filter(n=>/^[a-z][a-z0-9_]*\.js$/.test(n)).sort()
 .map(async file=>[file.slice(0,-3),await import(new URL(file,dir))]));
const shuffled=[...rows];let seed=95;
for(let i=shuffled.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
// This order explicitly puts our consumer before services AND service_tour.
shuffled.unshift(...shuffled.splice(shuffled.findIndex(([name])=>name==='svc_tour'),1));
for(const [name,order]of [['sorted',rows],['reversed',[...rows].reverse()],['shuffled_svc_first',shuffled]])test('NX95 actual feature discovery '+name+' registers tour before listen',async t=>{
 const providers=[],timers=[];let beforeListen,app;
 const inspect={register(a){
  app=a;const provide=a.provide,every=a.timers.every;
  a.provide=(name,service)=>{
   if(name==='v2services'){const original=service;service={...original,registerProvider(kind,p){providers.push({kind,p});return original.registerProvider(kind,p);}};}
   return provide(name,service);
  };
  a.timers.every=(ms,name,fn)=>{timers.push(name);return every(ms,name,fn);};
 }};
 const features=[['nx95_inspect',inspect],...FEATURES.map(([name,module])=>name==='game/v2'?[name,{async register(a){
  await registry(a,{features:order});beforeListen={linked:i1Server(a).linked,tours:providers.filter(p=>p.kind==='tour').length};
 }}]:[name,module])];
 let run;
 try{
  run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},features});
  assert.deepEqual(beforeListen,{linked:true,tours:1});await whenI1Ready(app);
  const expected=['eat','ride','fleet_rental',...rows.filter(([n])=>n.startsWith('svc_')).map(([,m])=>m.SERVICE_KIND)].sort();
  assert.deepEqual(providers.map(p=>p.kind).sort(),expected);
  assert.equal(providers.find(p=>p.kind==='tour').p.jobId(),'huong_dan');
  assert.equal(timers.filter(n=>n==='svc_tour_observe').length,1);
  assert.equal(app.http.routes.filter(r=>r==='POST /v1/services/tour/work').length,1);
  assert.equal((await fetch(run.game+'/v1/services/tour/work',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,401);
  assert.equal(SERVICE_KIND,'tour');
  if(name==='shuffled_svc_first'){
   assert.equal(order[0][0],'svc_tour');assert.ok(order.findIndex(([n])=>n==='service_tour')>0);assert.ok(order.findIndex(([n])=>n==='services')>0);
  }
  t.diagnostic('NX95_BOOT '+JSON.stringify({order:name,providers:providers.map(p=>p.kind),linked:true}));
 }finally{if(app)await app.stop('nx95-boot');}
 assert.equal(app.timers.count,0);
});

test('NX95 disabled feature performs zero host, DB, route, timer or identity access',async()=>{
 let accesses=0;
 await register(new Proxy({}, {get(_target,key){accesses++;assert.fail('disabled feature accessed '+String(key));}}),{enabled:false});
 assert.equal(accesses,0);
});

test('NX95 normal disabled V2 boot adds zero tour providers, routes and observers',async()=>{
 const registrations=[];
 const inspect={register(app){const provide=app.provide,every=app.timers.every;
  app.provide=(name,value)=>{registrations.push(name);return provide(name,value);};
  app.timers.every=(ms,name,fn)=>{assert.notEqual(name,'svc_tour_observe');return every(ms,name,fn);};
 }};
 const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:false}},features:[['nx95_off_inspect',inspect],...FEATURES]});
 try{
  assert.equal(registrations.includes('v2services'),false);assert.equal(run.app.has('v2services'),false);
  assert.equal(run.app.http.routes.includes('POST /v1/services/tour/work'),false);
  assert.equal((await fetch(run.game+'/v1/services/tour/work',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,404);
 }finally{await run.app.stop('nx95-off');}
 assert.equal(run.app.timers.count,0);
});
