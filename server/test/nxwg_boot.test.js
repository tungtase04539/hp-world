import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FEATURES} from '../src/main.js';
import {register as registry} from '../src/game/v2/registry.js';
import {i1Server} from '../src/game/v2/integration/server.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {seededRandom} from '../../tests/v2/harness.mjs';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';

const kernelURL=new URL('../src/game/v2/service_work.js',import.meta.url);
const kernel=fs.existsSync(kernelURL)?await import(kernelURL):null;
export const SERVICE_KIND='repair';
const dir0=new URL('../src/game/v2/features/',import.meta.url);
// Kinds a real svc_* feature provides; the fixture steps aside for them and the expected list follows them.
const realKinds=(await Promise.all(fs.readdirSync(dir0).filter(n=>/^svc_[a-z0-9_]+\.js$/.test(n)).map(async n=>(await import(new URL(n,dir0))).SERVICE_KIND))).filter(Boolean);
const expectedKinds=[...new Set(['eat','fleet_rental','ride',SERVICE_KIND,...realKinds])].sort();
// Test-only feature: always injected through G0c, never written into features/.
export async function register(app,ctx){
 if(ctx?.enabled===false||realKinds.includes(SERVICE_KIND))return;
 const jobs=await i1Server(app).jobs();
 const p={jobId:()=> 'sua_xe',quote:async()=>({price:6000}),
  verify:async()=>({seconds:60,quality:1}),deliver:async()=>{}};
 // The base takes the actual pre-kernel path. Missing kernel cannot mask the
 // registration-order failure with an ERR_MODULE_NOT_FOUND import failure.
 if(kernel){
  const host=createJobHost({tables:jobs.tables,plugins:jobs.plugins});
  const work=kernel.createServiceWork({app,kind:SERVICE_KIND,jobId:'sua_xe',reservedJobId:'svc_repair',host,tables:jobs.tables,
   makeInnerTask:input=>{assert.ok(app.get('tourPhoto'));return host.makeOffer({jobId:'sua_xe',seed:input.seed,rank:input.rank,ctx:input.ctx});}});
  p.quote=async(q,input)=>{await work.readForQuote(q,input);return {price:6000};};
  p.verify=(q,order)=>work.readVerified(q,{order});p.deliver=(q,order)=>work.consume(q,{order});
  kernel.registerServiceProvider(app,SERVICE_KIND,p);kernel.registerServiceWorkRoutes(app,work);
 }
 else app.get('v2services').registerProvider(SERVICE_KIND,p);
}

const dir=new URL('../src/game/v2/features/',import.meta.url);
const rows=await Promise.all(fs.readdirSync(dir).filter(n=>/^[a-z][a-z0-9_]*\.js$/.test(n)).sort()
 .map(async n=>[n.slice(0,-3),await import(new URL(n,dir))]));
const fixture=['svc_fixture',{register,SERVICE_KIND}];
const sorted=[...rows,fixture].sort(([a],[b])=>a<b?-1:a>b?1:0);
const shuffled=[...rows],rng=seededRandom(110711);
for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
shuffled.unshift(fixture);
const config={...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}};
assert.equal(shuffled[0][0],'svc_fixture');
assert.ok(shuffled.findIndex(([n])=>n==='services')>0);
assert.ok(shuffled.findIndex(([n])=>n==='service_tour')>0);
for(const [name,order] of [['sorted',sorted],['reversed',[...sorted].reverse()],['shuffled_before_services_and_service_tour',shuffled]]){
 test('NXWG actual registry '+name+' registers before listen',async()=>{
  let beforeListen,seenApp;const recorded=[];
  const inspect={register(app){seenApp=app;const provide=app.provide;app.provide=(name,svc)=>{
   if(name==='v2services'){const original=svc;svc={...original,registerProvider(kind,p){recorded.push(kind);return original.registerProvider(kind,p);}};}
   return provide(name,svc);
  };}};
  const features=[['nxwg_inspect',inspect],...FEATURES.map(([n,m])=>n==='game/v2'?[n,{register:async app=>{
   await registry(app,{features:order});beforeListen={linked:i1Server(app).linked,providers:recorded.slice().sort()};
  }}]:[n,m])];
  let run;
  try{
   run=await bootTestServer({}, {config,features});
   assert.deepEqual(beforeListen,{linked:true,providers:expectedKinds});
   assert.equal(recorded.filter(n=>n===SERVICE_KIND).length,1);
   await i1Server(run.app).ready('jobs4');assert.equal(recorded.length,expectedKinds.length);
   assert.equal(run.app.has('tourPhoto'),true);
   assert.equal((await fetch(run.game+'/v1/services/repair/work',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,401);
  }finally{if(typeof seenApp?.stop==='function')await seenApp.stop('nxwg-boot');}
  assert.equal(seenApp.timers.count,0);
 });
}
test('NXWG test feature flag off has zero host access',async()=>{
 const app=new Proxy({}, {get(_target,key){assert.fail('disabled touched '+String(key));}});
 await register(app,{enabled:false});
});
