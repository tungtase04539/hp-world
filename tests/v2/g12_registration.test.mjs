import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {startServer,FEATURES} from '../../server/src/main.js';
import {testConfig} from '../../server/test/helpers/client.mjs';
import {nullLogger} from '../../server/src/log.js';
import {createBus} from '../../server/src/app.js';
import * as registry from '../../server/src/game/v2/registry.js';
import {v2bus} from '../../server/src/game/v2/bus.js';
import * as npc80 from '../../server/src/game/v2/features/npc80.js';
import {register as api} from '../../server/src/api/npc.js';
const here=new URL('../../server/src/game/v2/features/',import.meta.url);
function host(){
 const services=new Map(),routes=[],stops=[],timers=new Set();
 const add=(method,p)=>{assert.ok(!routes.some(r=>r[0]===method&&r[1]===p),'duplicate '+p);routes.push([method,p]);};
 return {config:{v2:{enabled:true}},db:{tx(){throw Error('registration_DB_IO');},one(){throw Error('registration_DB_IO');},query(){throw Error('registration_DB_IO');}},log:nullLogger,nowMs:()=>Date.UTC(2026,10,6),bus:createBus(nullLogger),
  get:n=>{if(!services.has(n))throw Error('missing_service:'+n);return services.get(n);},has:n=>services.has(n),provide:(n,s)=>{assert.ok(!services.has(n));services.set(n,s);},
  onStop:f=>stops.push(f),http:{get:p=>add('GET',p),post:p=>add('POST',p)},
  timers:{every(_ms,name){timers.add(name);let done=false;return ()=>{if(done)return;done=true;timers.delete(name);};}},
  snapshot:()=>({routes:[...routes].sort(),services:[...services.keys()].sort(),timers:[...timers].sort()}),
  stop:async()=>{for(const fn of [...stops].reverse())await fn();},timersLive:timers};
}
test('G12 inert imports, disabled direct API/registry zero host work, no production sibling dependency',async()=>{
 assert.equal(v2bus.size(),0);
 const saved=process.env.V2_ENABLED;
 try {
  for(const env of [undefined,'0']){
   if(env===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=env;
   const app=new Proxy({},{get(_t,k){if(k==='config')return {};throw Error('disabled_host_work:'+String(k));}});
   assert.equal(api(app),undefined);await registry.register(app);
   const explicit=new Proxy({config:{v2:{enabled:true}}},{get(t,k){if(k==='config')return t[k];throw Error('false_host_work:'+String(k));}});
   api(explicit,{enabled:false});await registry.register(explicit,{enabled:false});
  }
 } finally {if(saved===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=saved;}
 for(const file of ['server/src/game/v2/features/npc80.js','server/src/api/npc.js','server/src/game/npc_rel.js']){
  const s=fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');assert.doesNotMatch(s,/import\s[^;]*(?:jobs4|shop4)/);
 }
 assert.ok(fs.readFileSync(new URL('npc80.js',here),'utf8').trim().split('\n').length<=30);
});
test('G12 registry explicit list forwards frozen ctx/true and six orders coexist with real jobs4/shop4',async t=>{
 const mods={npc80};
 for(const name of ['jobs4','shop4']){
  if(fs.existsSync(new URL(name+'.js',here)))mods[name]=await import(new URL(name+'.js',here));
  else {t.diagnostic(name+' absent: contract-shaped order-test double only');mods[name]={register(app){app.provide(name,{});app.http.get('/v1/'+name,()=>({ok:true}));}};}
 }
 const permutations=[['jobs4','shop4','npc80'],['jobs4','npc80','shop4'],['shop4','jobs4','npc80'],['shop4','npc80','jobs4'],['npc80','jobs4','shop4'],['npc80','shop4','jobs4']];
 let expected;
 for(const order of permutations){
  const app=host(),seen=[];
  const features=order.map(name=>[name,{async register(a,ctx){assert.ok(Object.isFrozen(ctx));assert.equal(ctx.enabled,true);assert.equal(ctx.name,name);assert.equal(ctx.bus,v2bus);seen.push(name);await mods[name].register(a,ctx);}}]);
  try {await registry.register(app,{features});assert.deepEqual(seen,order);const snapshot=app.snapshot();if(!expected)expected=snapshot;else assert.deepEqual(snapshot,expected);assert.ok(snapshot.routes.some(r=>r[1]==='/v1/npc'));t.diagnostic('order '+order.join(' -> ')+': identical routes/services/timers');}
  finally {await app.stop();await app.stop();}
  assert.equal(v2bus.size(),0);assert.equal(app.timersLive.size,0);
 }
});
test('G12 partial failure/stop is idempotent and releases singleton for subsequent boot',async()=>{
 const app=host();await assert.rejects(registry.register(app,{features:[['npc80',npc80],['zz_fail',{register(){throw Error('injected');}}]]}),/v2_feature_failed:zz_fail/);
 await app.stop();await app.stop();assert.equal(v2bus.size(),0);assert.equal(app.timersLive.size,0);
 const later=host();await registry.register(later,{features:[['npc80',npc80]]});await later.stop();assert.equal(v2bus.size(),0);
 const partial=host();partial.http.post=()=>{throw Error('route_failure');};await assert.rejects(registry.register(partial,{features:[['npc80',npc80]]}),/v2_feature_failed:npc80/);await partial.stop();assert.equal(v2bus.size(),0);
});
async function boot(enabled,omit=false){
 const app=await startServer({config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled}},log:nullLogger,ports:{game:0,admin:0},...(omit?{features:FEATURES.filter(([n])=>n!=='game/v2')}:{})});
 await new Promise(r=>setTimeout(r,0));
 return {app,url:`http://127.0.0.1:${app.ports.game}`,snapshot:()=>structuredClone({routes:app.http.routes,adminRoutes:app.admin.routes,timerCount:app.timers.count})};
}
test('G12 real default FEATURES discovers every actual shipped adapter; authorized 200, unauthorized auth response; off snapshot exact',async t=>{
 let snapshot;const omitted=await boot(false,true);
 try {snapshot=omitted.snapshot();assert.equal((await fetch(omitted.url+'/v1/npc')).status,404);}finally{await omitted.app.stop('g12-omitted');}
 const off=await boot(false);
 try {assert.deepEqual(off.snapshot(),snapshot);assert.equal((await fetch(off.url+'/v1/npc')).status,404);t.diagnostic('off == game/v2 omitted: '+JSON.stringify(snapshot));}finally{await off.app.stop('g12-off');}
 assert.equal(v2bus.size(),0);
 const on=await boot(true);
 try {
  assert.equal(on.app.paths.serverRoot,new URL('../../server/',import.meta.url).pathname.replace(/\/$/,''));
  assert.equal((await fetch(on.url+'/v1/npc')).status,401);
  const id=(await on.app.db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const token=await on.app.get('auth').issueAccess({id,age_band:'18+'});
  const response=await fetch(on.url+'/v1/npc',{headers:{authorization:'Bearer '+token}});assert.equal(response.status,200);assert.deepEqual((await response.json()).rows,[]);
  for(const name of ['jobs4','shop4'])if(fs.existsSync(new URL(name+'.js',here))){assert.ok(on.app.has(name));assert.equal((await fetch(on.url+'/v1/'+name)).status,401);}
  t.diagnostic('default discovery actual shipped: '+fs.readdirSync(here).filter(f=>registry.V2_FEATURE_FILE.test(f)).sort().join(', '));
 }finally{await on.app.stop('g12-on');}
 assert.equal(v2bus.size(),0);assert.equal(on.app.timers.count,0);
});
