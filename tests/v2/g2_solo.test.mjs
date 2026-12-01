import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createMemorySoloStore,loadTables,seededRandom} from './harness.mjs';
import {dummyPlugin,goodEvents} from './fixtures/dummy_plugin.mjs';
import {createJobHost,settle} from '../../js/shared/v2/jobs/host.js';
import {assertSoloStore} from '../../js/shared/v2/index.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../js/shared/v2/clock.js';
const tables=loadTables(),start=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);
function fixture(options={}){
 const store=createMemorySoloStore(),events=[];let at=start;
 const service=createSoloJobs4({store,tables,plugins:[dummyPlugin],now:()=>at,rng:seededRandom(17),onEvent:(kind,payload)=>events.push({kind,payload}),...options});
 const ctx={canPlay:true,age:'18+',accountCreatedAt:start,playedMinutesToday:0};
 const offer=()=>service.offers('solo',ctx).find(o=>o.jobId===dummyPlugin.id);
 return {service,store,events,ctx,offer,advance:n=>at+=n};
}
test('SoloStore adapter agrees with server settle, emits exact committed event and replays once',()=>{
 const f=fixture();assert.equal(assertSoloStore(f.store),true);const offer=f.offer();assert.equal(f.offer().taskId,offer.taskId);
 const request={taskId:offer.taskId,reqId:1};f.service.accept('solo',request,f.ctx);
 assert.throws(()=>f.service.finish('solo',{...request,events:goodEvents(offer.task)},f.ctx),/not_eligible/);
 f.advance(240000);const log=goodEvents(offer.task),reply=f.service.finish('solo',{...request,events:log},f.ctx);
 const evaluation=createJobHost({tables,plugins:[dummyPlugin]}).evaluate({jobId:offer.jobId,task:offer.task,events:log,elapsedS:240});
 const expected=settle(tables,{evaluation,jobId:offer.jobId,rank:offer.rank,modifiers:offer.modifiers,accountAgeMs:240000});
 assert.equal(reply.money,expected.money);assert.equal(reply.jobXp,expected.jobXp);assert.equal(reply.quality,evaluation.quality);
 assert.equal(f.store.get('v2.jobs4.pendingWallet'),reply.money);assert.equal(f.events.length,1);assert.equal(validateBusEvent(f.events[0].kind,f.events[0].payload),true);
 for(let i=0;i<8;i++)assert.deepEqual(f.service.finish('solo',{taskId:offer.taskId,reqId:i,events:log},f.ctx),{...reply,replay:true});
 assert.equal(f.events.length,1);assert.equal(f.store.get('v2.jobs4.pendingWallet'),reply.money);
});
test('solo has no group money even with claimed members; NPC role fill and u18 parity',()=>{
 const plugin={...dummyPlugin,roles:['cook','serve','prep']};const f=fixture({plugins:[plugin]}),o=f.offer();assert.equal(o.npcRoles.length,2);assert.ok(o.npcRoles.every(r=>r.npc));
 f.service.accept('solo',{taskId:o.taskId,reqId:1},f.ctx);f.advance(240000);
 const result=f.service.finish('solo',{taskId:o.taskId,reqId:2,events:goodEvents(o.task)},{...f.ctx,groupRealPlayers:5,age:'16-17'});
 const g=fixture(),p=g.offer();g.service.accept('solo',{taskId:p.taskId,reqId:1},g.ctx);g.advance(240000);
 const adult=g.service.finish('solo',{taskId:p.taskId,reqId:2,events:goodEvents(p.task)},g.ctx);
 assert.equal(result.money,adult.money);assert.equal(result.jobXp,Math.floor(adult.jobXp*1.5));
});
test('solo rejects blocked/early/AFK and exact-key claims, expired offers and wallet overflow rollback',()=>{
 const f=fixture(),o=f.offer();for(const action of ['accept','finish'])assert.throws(()=>f.service[action]('solo',{taskId:o.taskId,reqId:1,...(action==='finish'?{events:[]}:{})},{...f.ctx,dailyLimitReached:true}),/not_eligible/);
 assert.throws(()=>f.service.accept('solo',{taskId:o.taskId,reqId:1,money:99},f.ctx),/bad_request/);
 f.service.accept('solo',{taskId:o.taskId,reqId:1},f.ctx);f.advance(240000);f.store.set('v2.jobs4.pendingWallet',tables.economy.walletCap);
 assert.throws(()=>f.service.finish('solo',{taskId:o.taskId,reqId:2,events:goodEvents(o.task)},f.ctx),/wallet_full/);
 assert.equal(f.service.state().tasks.find(t=>t.taskId===o.taskId).status,'accepted');assert.equal(f.events.length,0);
 const afk=f.service.finish('solo',{taskId:o.taskId,reqId:2,events:goodEvents(o.task)},{...f.ctx,jobIdleMs:tables.economy.afkMs});assert.equal(afk.money,0);assert.equal(afk.jobXp,0);assert.equal(f.events.length,0);
 const g=fixture(),old=g.offer();g.advance(10*60000);assert.notEqual(g.offer().taskId,old.taskId);assert.throws(()=>g.service.accept('solo',{taskId:old.taskId,reqId:1},g.ctx),/not_eligible/);
});
test('solo retains starting played minutes when a shift crosses the u18 boost boundary',()=>{
 const f=fixture();f.ctx.age='16-17';f.ctx.playedMinutesToday=27;
 const o=f.offer();f.service.accept('solo',{taskId:o.taskId,reqId:1},f.ctx);
 f.advance(240000);f.ctx.playedMinutesToday=31;
 const result=f.service.finish('solo',{taskId:o.taskId,reqId:2,events:goodEvents(o.task)},f.ctx);
 const evaluation=createJobHost({tables,plugins:[dummyPlugin]}).evaluate({jobId:o.jobId,task:o.task,events:goodEvents(o.task),elapsedS:240});
 const expected=settle(tables,{evaluation,rank:o.rank,jobId:o.jobId,modifiers:o.modifiers,isMinor:true,playedMinutesToday:27});
 assert.equal(result.jobXp,expected.jobXp);assert.equal(result.money,expected.money);assert.equal(result.u18Active,true);
});
test('solo plugin refusals stay unavailable, with no invalid task persisted',()=>{
 const declined={...dummyPlugin,makeTask:()=>({ok:false,code:'venue_required'}),minDurationS:()=>0};
 const f=fixture({plugins:[declined]}),o=f.offer();
 assert.equal(o.available,false);assert.equal(o.reason,'venue_required');assert.equal(f.service.state().tasks.length,0);
});
