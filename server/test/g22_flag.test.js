import test from 'node:test';import assert from 'node:assert/strict';
import { loadConfig } from '../src/config.js';import { createBus,createServices } from '../src/app.js';import { nullLogger } from '../src/log.js';
import { register } from '../src/game/v2/abuse.js';import { loadTables } from '../../tests/v2/harness.mjs';
function fake(collector,config){const s=createServices(),calls=[],hooks=[],start=[];s.provide('anticheat',collector);return {calls,start,app:{...s,config,db:{query(){calls.push('query');throw Error('unexpected');}},bus:{on:(kind,fn)=>{if(kind==='start')start.push(fn);return()=>{};},once:(kind,fn)=>{if(kind==='start')start.push(fn);return()=>{};},emit(){}},provide:(k,v)=>{calls.push(['provide',k]);s.provide(k,v);},timers:{every:(ms,k,fn)=>{calls.push(['timer',k]);return()=>{};}},onStop:fn=>hooks.push(fn)}};}
test('G22 V2 flag unset makes zero app calls',async t=>{
 const old=process.env.V2_ENABLED;delete process.env.V2_ENABLED;t.after(()=>{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;});
 const calls=[];const app=new Proxy({config:{}},{get:(o,k)=>k==='config'?o[k]:(...args)=>calls.push([k,args])});await register(app);assert.deepEqual(calls,[]);
});
test('G22 V2 on and collector default OFF has no timer, provide or DB query',async()=>{
 const config=loadConfig({env:{},envFile:null});assert.equal(config.anticheat.enabled,false);const f=fake({enabled:config.anticheat.enabled},config);await register(f.app,{enabled:true,tables:loadTables()});assert.deepEqual(f.calls,[]);for(const fn of f.start)await fn();assert.deepEqual(f.calls,[]);
});
test('G22 V2 and collector on resolve lazily at start and install named monitor',async()=>{
 const f=fake({enabled:true},{});await register(f.app,{enabled:true,tables:loadTables()});assert.deepEqual(f.calls,[]);for(const fn of f.start)await fn();assert.ok(f.calls.some(c=>c[0]==='provide'&&c[1]==='v2abuse'));assert.ok(f.calls.some(c=>c[0]==='timer'&&c[1]==='v2_abuse_scan'));
});
test('G22 full server boot with env V2=1 and default collector leaves all evidence empty',async t=>{
 const old=process.env.V2_ENABLED;process.env.V2_ENABLED='1';t.after(()=>{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;});
 const { startServer,FEATURES }=await import('../src/main.js');const timerNames=[];
 const feature={register:app=>{const every=app.timers.every.bind(app.timers);app.timers.every=(ms,name,fn)=>{timerNames.push(name);return every(ms,name,fn);};return register(app);}};
 const config=loadConfig({env:{},envFile:null,overrides:{NODE_ENV:'test',PGLITE_DIR:'memory',LOG_LEVEL:'silent',GAME_HOST:'127.0.0.1',ADMIN_HOST:'127.0.0.1'}});assert.equal(config.v2,undefined);
 const app=await startServer({config,log:nullLogger,ports:{game:0,admin:0},features:[...FEATURES,['game/v2/abuse',feature]]});t.after(()=>app.stop('g22'));
 await new Promise(r=>setImmediate(r));assert.equal(app.has('v2abuse'),false);assert.ok(!timerNames.includes('v2_abuse_scan'));
 for(const table of ['events','features','traces','trace_queue','storage_deletions'])assert.equal(Number((await app.db.one('SELECT count(*) AS n FROM anticheat_'+table)).n),0,table);
});
