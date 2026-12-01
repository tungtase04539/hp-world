import test from 'node:test';
import assert from 'node:assert/strict';
import {createRunner} from '../../js/jobs4/runner.js';
import {boardModel} from '../../js/jobs4/board.js';
import {hudModel} from '../../js/jobs4/hud.js';
import {createHttpTransport,createSoloTransport} from '../../js/jobs4/index.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {loadTables} from './harness.mjs';
import {dummyPlugin} from './fixtures/dummy_plugin.mjs';
const tables=loadTables(),host=createJobHost({tables,plugins:[dummyPlugin]});
const offer={...host.makeOffer({jobId:dummyPlugin.id,seed:3,rank:'hoc_viec'}),taskId:'j4:00000000-0000-4000-8000-000000000001'};
test('runner submits only taskId/reqId/events, monotonic relative times and plugin mount cleanup',async()=>{
 let now=10000,disposed=0,callback;const calls=[];
 const transport={accept:async body=>{calls.push(['accept',body]);return {accepted:true};},finish:async body=>{calls.push(['finish',body]);return {finished:true,money:123,jobXp:4,quality:1};}};
 const runner=createRunner({host,plugin:{...dummyPlugin,mount:({record})=>{callback=record;return ()=>disposed++;}},transport,clock:{nowMs:()=>now}});
 await runner.start(offer,{reqId:1});
 assert.equal(callback({atMs:999999,reactionMs:180,kind:'hit',payload:{x:1}}),true);
 now+=240000;assert.equal(callback({reactionMs:190,kind:'hit',payload:{x:2}}),true);
 const result=await runner.finish(2);assert.equal(result.money,123);
 const body=calls[1][1];assert.deepEqual(Object.keys(body),['taskId','reqId','events']);assert.deepEqual(body.events.map(e=>e.atMs),[0,240000]);
 assert.equal('quality'in body,false);assert.equal('money'in body,false);assert.equal(disposed,1);assert.equal(runner.record({reactionMs:180}),false);
 assert.deepEqual(await runner.finish(3),result);assert.equal(calls.length,2);runner.dispose();assert.equal(disposed,1);
});
test('runner preserves fractional monotonic timestamps in the complete event envelope', async () => {
 let now = 1000.125, submitted;
 const runner = createRunner({ host, clock: () => now, transport: {
  accept: async () => ({ accepted: true }),
  finish: async body => { submitted = structuredClone(body); return { finished: true }; }
 } });
 await runner.start({ ...offer, minDurationS: 0 });
 const first = { kind: 'hit', reactionMs: 180.125, value: offer.task.target, payload: { c: 'lift', point: 0.375 } };
 const second = { kind: 'hit', reactionMs: 181.875, value: offer.task.target, payload: { c: 'release' } };
 now = 1200.5; assert.equal(runner.record(first), true);
 for (const invalid of [1200.5, 1200.375, 999.875, NaN, Infinity]) {
  now = invalid; assert.equal(runner.record(second), false, 'strict order, finite and nonnegative checks remain');
 }
 now = 2101.875; assert.equal(runner.record(second), true);
 await runner.finish(9);
 assert.deepEqual(submitted.events, [{ ...first, atMs: 200.375 }, { ...second, atMs: 1101.75 }]);
 runner.dispose();
});
test('runner enforces finite log bytes/count/order, freezes request for network retry',async()=>{
 let now=0,attempt=0;const submitted=[];
 const runner=createRunner({host,transport:{accept:async()=>({accepted:true}),finish:async body=>{submitted.push(body);if(++attempt===1)throw Error('network');return {finished:true};}},clock:()=>now,limits:{maxEvents:2}});
 await runner.start({...offer,minDurationS:0});
 assert.equal(runner.record({reactionMs:180,payload:{text:'ế'.repeat(100)}}),false);
 assert.equal(runner.record({reactionMs:180,value:offer.task.target}),true);assert.equal(runner.record({reactionMs:180}),false);
 now=100;assert.equal(runner.record({reactionMs:180}),true);now=200;assert.equal(runner.record({reactionMs:180}),false);
 await assert.rejects(runner.finish(42),/network/);assert.equal(runner.record({reactionMs:180}),false);await runner.finish(43);
 assert.deepEqual(submitted[0],submitted[1]);assert.equal(submitted[1].reqId,42);
});
test('early finish keeps recording open and uncloneable evidence is rejected without throwing',async()=>{
 let now=0,calls=0;
 const runner=createRunner({host,clock:()=>now,transport:{accept:async()=>({accepted:true}),finish:async()=>{calls++;return {finished:true};}}});
 await runner.start(offer);
 assert.equal(runner.record({reactionMs:180,value:offer.task.target}),true);
 await assert.rejects(runner.finish(2),/not_eligible/);assert.equal(calls,0);
 now=240000;
 assert.equal(runner.record({reactionMs:180,payload:()=>0}),false);
 assert.equal(runner.record({reactionMs:180,value:offer.task.target}),true);
 assert.equal((await runner.finish(3)).finished,true);assert.equal(calls,1);
});
test('board and HUD models remain DOM-free, stable, localized and bounded',()=>{
 assert.deepEqual(boardModel([{jobId:'banh_mi_que',taskId:'a',name:{vi:'Bánh mì que',en:'Bread'},rank:'hoc_viec',available:true,status:'offered'}],{banh_mi_que:{level:2,xp:150,rank:'hoc_viec'}}),[{jobId:'banh_mi_que',taskId:'a',name:{vi:'Bánh mì que',en:'Bread'},rank:'hoc_viec',level:2,xp:150,available:true,reason:null,active:false}]);
 const hud=hudModel({acceptedAt:1000,minDurationS:240,rank:'tho',modifiers:[.1,.15]},62000);
 assert.equal(hud.elapsedS,61);assert.equal(hud.remainingS,179);assert.deepEqual(hud.modifiers,[10,15]);assert.match(hud.qualityHint.vi,/Chất lượng/);assert.equal(hudModel({},NaN).elapsedS,0);
});
test('HTTP transport uses injected authenticated headers, exact finish body, account guard; solo transport routes',async()=>{
 const calls=[];let current=true;
 const http=createHttpTransport({baseUrl:'https://example.invalid',authHeaders:async()=>({authorization:'Bearer fixture'}),current:()=>current,
  fetch:async(url,request)=>{calls.push({url,request});return {ok:true,json:async()=>({finished:true})};}});
 const body={taskId:offer.taskId,reqId:2,events:[]};await http.finish(body);
 assert.equal(calls[0].url,'https://example.invalid/v1/jobs4/finish');assert.deepEqual(JSON.parse(calls[0].request.body),body);assert.equal(calls[0].request.headers.authorization,'Bearer fixture');
 current=false;await assert.rejects(http.offers(),/account_changed/);assert.equal(calls.length,1);
 const adapter={state:()=>({earnedToday:0}),offers:()=>[offer],accept:(id,b)=>({id,...b}),finish:(id,b)=>({id,...b})};
 const solo=createSoloTransport(adapter);assert.equal((await solo.offers()).jobs.length,1);assert.equal((await solo.finish(body)).id,'solo');
});
