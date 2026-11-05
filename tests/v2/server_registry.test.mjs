import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {register,parseBool} from '../../server/src/game/v2/registry.js';
import {createV2Bus} from '../../server/src/game/v2/bus.js';
import {createV2Push,PUSH_KINDS} from '../../server/src/game/v2/push.js';
import {BUS_EVENTS} from '../../js/shared/v2/bus_events.js';
test('bus drops invalid payloads once per kind, isolates throws and payload mutations, unsubscribe works',()=>{
 const logs=[],bus=createV2Bus({log:r=>logs.push(r)}),kind='v2.till.filled',sample=BUS_EVENTS[kind].sample,received=[];
 const off=bus.on(kind,p=>{p.amount=0;throw Error('subscriber failure');});bus.on(kind,p=>received.push(p));assert.equal(bus.size(),2);
 assert.equal(bus.emit(kind,sample),true);assert.deepEqual(received,[sample]);assert.equal(bus.size(),2);off();off();assert.equal(bus.size(),1);
 for(let i=0;i<3;i++)assert.equal(bus.emit('bad.kind',{}),false);assert.equal(logs.filter(r=>r.kind==='bad.kind').length,1);
 assert.equal(bus.emit(kind,{...sample,amount:-1}),false);assert.equal(received.length,1);
 const hostile=createV2Bus({validate:()=>{throw Error('bad validator');},log:()=>{throw Error('bad logger');}});assert.doesNotThrow(()=>assert.equal(hostile.emit(kind,sample),false));
});
test('push routes exact catalog targets and stop removes every listener',()=>{
 const bus=createV2Bus(),sent=[],push=createV2Push({bus,send:(...args)=>sent.push(args)});assert.equal(bus.size(),PUSH_KINDS.length);
 for(const kind of PUSH_KINDS){const p=BUS_EVENTS[kind].sample;bus.emit(kind,p);assert.deepEqual(sent.at(-1),[BUS_EVENTS[kind].push==='area'?{area:p.area}:{accountId:p.accountId},kind,p]);}
 const before=sent.length;bus.emit('v2.legacy.life.drink',BUS_EVENTS['v2.legacy.life.drink'].sample);assert.equal(sent.length,before);push.stop();push.stop();assert.equal(bus.size(),0);
});
test('registry defaults off with zero app calls; enabled only provides v2bus and onStop',async()=>{
 const env=process.env.V2_ENABLED;delete process.env.V2_ENABLED;
 try{
  let calls=[],provided,stop;const app={config:{},provide:(key,value)=>{calls.push(['provide',key]);provided=value;},onStop:fn=>{calls.push(['onStop']);stop=fn;},get:()=>{throw Error('get');},has:()=>{throw Error('has');},bus:{on:()=>{throw Error('live bus');}},db:new Proxy({},{get(){throw Error('DB access');}})};
  await register(app);assert.deepEqual(calls,[]);for(const value of ['false','0','off','no','garbage']){process.env.V2_ENABLED=value;await register(app);assert.deepEqual(calls,[]);}
  for(const value of ['1','true','TRUE','yes','On'])assert.equal(parseBool(value),true);
  process.env.V2_ENABLED='true';await register(app,{enabled:false});assert.deepEqual(calls,[]);app.config.v2={enabled:false};await register(app);assert.deepEqual(calls,[]);
  await register(app,{enabled:true});assert.deepEqual(calls,[['provide','v2bus'],['onStop']]);assert.equal(provided.size(),PUSH_KINDS.length);stop();assert.equal(provided.size(),0);
 }finally{if(env===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=env;}
});
test('new server modules have no routes, timers or existing-server dependency',()=>{
 for(const file of ['bus','push','registry']){const source=fs.readFileSync(new URL(`../../server/src/game/v2/${file}.js`,import.meta.url),'utf8');assert.doesNotMatch(source,/set(?:Timeout|Interval)\s*\(|app\.(?:get|has|route)|\.db\b/);for(const [,target]of source.matchAll(/from ['"]([^'"]+)/g))assert.ok(target.startsWith('../../../../js/shared/v2/')||['./bus.js','./push.js'].includes(target)||target.startsWith('node:'));}
});
