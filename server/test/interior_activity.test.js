import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from '../src/api/interiors.js';
import {createSessions} from '../src/game/session.js';
import {createMetrics} from '../src/metrics.js';
import {nullLogger} from '../src/log.js';
test('accepted room actions and chat refresh activity, passive poll does not across 120s',async()=>{
 const id='11111111-1111-4111-8111-111111111111',routes=new Map();let now=0;
 const db={one:async()=>({status:'active',age_band:'18+'}),query:async()=>({rows:[]}),tx:async fn=>fn(db)};
 const mgr=createSessions({db,now:()=>now,idleS:120,log:nullLogger,metrics:createMetrics({processMetrics:false}),bus:{emit(){},on(){}}});
 const s=mgr.create(id);mgr.activate(s);s.trust={caps:{readFree:true}};s.displayName='A';
 const services={social:{sessionOf:()=>s,blocked:()=>false},auth:{verifyAccess:async()=>({sub:id})},chat:{handle:async()=>({ok:true,deliverText:'hello'})}};
 const app={db,nowMs:()=>now,has:k=>k in services,get:k=>services[k],provide:(k,v)=>services[k]=v,http:{post:(p,f)=>routes.set(p,f)},timers:{every(){}}};register(app);
 services.interiors.command=async()=>({ok:true});services.interiors.snapshot=async()=>({roomId:id,people:[{account_id:id,cell:0,x:0,z:0}]});services.interiors.presence=async()=>({room_id:id,cell:0});
 const call=async(path,json)=>routes.get(path)({headers:{authorization:'Bearer test'},json},{json:v=>v});
 for(now=30000;now<=150000;now+=30000){await call('/v1/interiors',{action:'move'});mgr.sweep(30);assert.equal(s.lastActiveMs,now);assert.equal(s.idleAcc,0);}
 for(now=151000;now<=280000;now+=1000)mgr.sweep(1);
 now=280001;await call('/v1/interiors',{action:'poll'});assert.ok(now-s.lastActiveMs>120000);assert.equal(s.idleAcc,10);
 await call('/v1/interiors/chat',{text:'hello'});assert.equal(s.lastActiveMs,now);
 services.interiors.command=async()=>{throw Object.assign(Error('bad_move'),{status:400});};now+=1000;await assert.rejects(call('/v1/interiors',{action:'move'}));assert.equal(s.lastActiveMs,280001);
 services.chat.handle=async()=>({ok:false,reason:'chat_rejected'});await assert.rejects(call('/v1/interiors/chat',{text:'hello'}));assert.equal(s.lastActiveMs,280001);
});
