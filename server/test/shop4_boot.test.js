import test from 'node:test';
import assert from 'node:assert/strict';
import {startServer,FEATURES} from '../src/main.js';
import {testConfig} from './helpers/client.mjs';
import {nullLogger} from '../src/log.js';
import * as registry from '../src/game/v2/registry.js';
import {register as shopApi} from '../src/api/shop4.js';
import {createInteriors} from '../src/game/interiors.js';
import fs from 'node:fs';
import {interiorPlaces} from '../../js/shared/interior.js';
import {fixture,front} from '../../tests/v2/fixtures/g8_server.mjs';
async function boot(empty=false){
 const timers=[];
 const inspect={register(app){const every=app.timers.every;app.timers.every=(...args)=>{timers.push(args[1]);return every(...args);};}};
 const app=await startServer({config:testConfig({TRANSPORT:'ws'}),log:nullLogger,ports:{game:0,admin:0},features:[['g8_inspect',inspect],...FEATURES.map(([name,mod])=>name==='game/v2'&&empty?[name,{register:app=>registry.register(app,{features:[]})}]:[name,mod])]});
 await new Promise(r=>setTimeout(r,0));return {app,timers,snapshot:()=>structuredClone({routes:app.http.routes,adminRoutes:app.admin.routes,timerCount:app.timers.count})};
}
test('G8 flag off: real full FEATURES boot unset/0 is identical to explicit-empty registry, shop4 404',async()=>{
 const saved=process.env.V2_ENABLED;
 try{for(const value of [undefined,'0']){
  if(value===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=value;
  const base=await boot(true);let expected;try{expected=base.snapshot();}finally{await base.app.stop('g8_off_base');}
  const run=await boot();try{assert.equal((await fetch(`http://127.0.0.1:${run.app.ports.game}/v1/shop4`)).status,404);assert.deepEqual(run.snapshot(),expected);}finally{await run.app.stop('g8_off');}
 }}finally{if(saved===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=saved;}
});
test('G8 flag on: unmodified FEATURES discovers shop4, no token gives 401, reclaim timer exists',async()=>{
 const saved=process.env.V2_ENABLED;process.env.V2_ENABLED='1';
 try{const run=await boot();try{assert.equal((await fetch(`http://127.0.0.1:${run.app.ports.game}/v1/shop4`)).status,401);assert.ok(run.timers.includes('shop4_reclaim_queue'));assert.ok(run.app.has('shop4'));}finally{await run.app.stop('g8_on');}}
 finally{if(saved===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=saved;}
});
test('G8 API registration disabled makes zero app calls',async()=>{
 const app=new Proxy({config:{v2:{enabled:false}}},{get(target,key){if(key==='config')return target.config;throw Error('unexpected app call '+String(key));}});
 await shopApi(app);await shopApi(app,{enabled:false});
});
test('G8 interiors: flag off every legacy location resolves like base; injected shop4 door and special loader',async t=>{
 const f=await fixture(t),id=await f.account();await f.cmd(id,'claim',{lotId:front,hold:'rent'});await f.cmd(id,'open',{lotId:front});
 const options={db:f.db,position:async()=>null,now:f.now,clubPlace:()=>null},off=createInteriors({...options,v2Enabled:false});
 const expected=JSON.parse(fs.readFileSync(new URL('../../tests/v2/fixtures/g8_interior_base.json',import.meta.url),'utf8'));
 for(const {location,defined,value}of expected){const actual=await off.resolve(f.db,location);assert.equal(actual!==undefined,defined);assert.deepEqual(actual??null,value,location);}
 assert.equal(await off.resolve(f.db,'shop4:'+front),undefined);
 const noDoor=createInteriors({...options,v2Enabled:true});assert.equal(await noDoor.resolve(f.db,'shop4:'+front),null);
 const on=createInteriors({...options,v2Enabled:true,lotDoor:()=>({x:12,z:34}),specialPlace:async(q,id)=>id==='special:test'?{id,x:3,z:4}:null});
 assert.equal((await on.resolve(f.db,'shop4:'+front)).x,12);assert.equal((await on.resolve(f.db,'special:test')).id,'special:test');
 await f.cmd(id,'close',{lotId:front});assert.equal(await on.resolve(f.db,'shop4:'+front),null);
});
