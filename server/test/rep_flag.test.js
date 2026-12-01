import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from '../src/api/rep.js';
import {createRouter} from '../src/http/router.js';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createV2Bus} from '../src/game/v2/bus.js';
async function status(router,path){let status;const res={sent:false,send(code){this.sent=true;status=code;}};await router.handle({method:'GET',path,query:'',headers:{}},res);return status;}
test('G17a flag unset: no route, timer, database access, provided service or subscriber',async()=>{
 const old=process.env.V2_ENABLED;delete process.env.V2_ENABLED;
 try {
  const http=createRouter(),calls=[];
  const app=new Proxy({config:{}},{get(target,key){if(key==='config')return target[key];calls.push(key);throw Error('disabled_app_access');}});
  await register(app);assert.deepEqual(calls,[]);assert.equal(await status(http,'/v1/rep'),404);assert.equal(await status(http,'/v1/rep/board'),404);
 } finally {if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});
test('G17a flag false overrides env; only boolean true enables',async()=>{
 const old=process.env.V2_ENABLED;process.env.V2_ENABLED='true';
 try{for(const enabled of [false,0,'true']){
  const app=new Proxy({config:{v2:{enabled}}},{get(t,k){if(k!=='config')throw Error('unexpected:'+String(k));return t[k];}});await register(app);
 }await register(new Proxy({},{get(){throw Error('app_access');}}),{enabled:false});}
 finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});
test('G17a enabled registration adds exactly four authenticated routes and both cancellable timers',async()=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
 const http=createRouter(),timers=[],stops=[],services=new Map(),bus=createV2Bus();
 const app={db,config:{v2:{enabled:false}},http,has:k=>services.has(k),get:k=>services.get(k),provide:(k,v)=>services.set(k,v),onStop:fn=>stops.push(fn),
  timers:{every:(ms,name,fn)=>{const entry={ms,name,fn,cancelled:false};timers.push(entry);return ()=>{entry.cancelled=true;};}}};
 try {
  await register(app,{enabled:true,bus,now:()=>Date.parse('2026-11-06T06:00:00Z')});
  assert.deepEqual(http.routes,['GET /v1/rep','GET /v1/rep/board','GET /v1/rep/votes','POST /v1/rep/vote']);
  assert.deepEqual(timers.map(({ms,name})=>[ms,name]),[[600000,'v2_rep_refresh'],[60000,'v2_rep_visits']]);
  assert.equal(bus.size(),0);assert.ok(Object.isFrozen(services.get('rep')));
  assert.equal(await status(http,'/v1/rep'),401);
  await timers[0].fn();await timers[1].fn();
  for(const stop of stops)stop();assert.ok(timers.every(t=>t.cancelled));
 }finally{await db.close();}
});
