import test from 'node:test';
import assert from 'node:assert/strict';
import {applyRelEvent,relLevel,discountPct,unlocks} from '../../js/shared/v2/npc80/rel.js';
import {createNpcSolo} from '../../js/v2/solo/npc.js';
import {createMemorySoloStore} from './harness.mjs';
import {content,records} from './fixtures/g12_content.mjs';
import {V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../js/shared/v2/clock.js';
const record=records[0],npcId=record.id;
const event=(kind,extra={})=>({kind,npcId,gameDay:0,vnDay:'2026-11-06',...extra});
test('G12 owner thresholds and all G0 unlocks, name/context, five percent discount and no decay',()=>{
 for(const [n,l]of [[0,'la'],[19,'la'],[20,'biet_mat'],[59,'biet_mat'],[60,'quen'],[139,'quen'],[140,'than'],[259,'than'],[260,'tri_ky']])assert.equal(relLevel(n),l);
 assert.equal(discountPct('biet_mat'),0);assert.equal(discountPct('quen'),5);assert.equal(discountPct('tri_ky'),5);
 assert.equal(unlocks('biet_mat').usesName,true);assert.equal(unlocks('quen').tinPho,true);assert.equal(unlocks('quen').favours,true);
 for(const flag of ['story','phone','meetings'])assert.equal(unlocks('than')[flag],true);
 for(const flag of ['title','helper','personalItemOrDish'])assert.equal(unlocks('tri_ky')[flag],true);
 assert.equal(relLevel(-1).ok,false);
});
test('G12 talk/buy game-day caps, gift VN-day caps and ancient retries across both boundaries',()=>{
 let state={npcs:{}};const run=(kind,extra)=>{const r=applyRelEvent(state,event(kind,extra),record);state=r.state;return r.gained;};
 assert.equal(run('talk'),2);assert.equal(run('talk'),0);
 for(const n of [1,1,1,0])assert.equal(run('buy'),n);
 assert.equal(run('gift',{giftTag:record.likes[0].tag}),6);assert.equal(run('gift',{giftTag:record.likes[0].tag}),0);
 assert.equal(run('talk',{gameDay:1}),2);assert.equal(run('gift',{gameDay:1,giftTag:record.likes[0].tag}),0);
 assert.equal(run('gift',{vnDay:'2026-11-07',giftTag:record.likes[0].tag}),6);
 assert.equal(run('talk',{gameDay:1,vnDay:'2026-11-07'}),0);assert.equal(run('buy',{gameDay:1}),1);
 assert.equal(run('talk',{gameDay:1000,vnDay:'2028-01-01'}),2);
 assert.equal(run('talk',{gameDay:0}),0);assert.equal(run('buy',{gameDay:0}),0);assert.equal(run('gift',{giftTag:record.likes[0].tag}),0);
 assert.equal(run('favour',{completionId:'f:1'}),10);assert.equal(run('event',{completionId:'e:1'}),8);
 assert.equal(run('favour',{completionId:'f:1',gameDay:2000,vnDay:'2029-01-01'}),0);
 assert.equal(state.npcs[npcId].points,40);
 assert.ok(Object.isFrozen(state.npcs[npcId].talkDays));
});
test('G12 neutral +1 proposal and disliked 0 both consume the slot; malformed events never decrease or mutate',()=>{
 let state={npcs:{}};
 for(const [giftTag,gained]of [['neutral_test',1],[record.dislikes[0].tag,0]]){
  const r=applyRelEvent(state,event('gift',{giftTag}),record);assert.equal(r.gained,gained);
  assert.equal(applyRelEvent(r.state,event('gift',{giftTag:record.likes[0].tag}),record).gained,0);
 }
 for(const e of [null,event('no'),event('talk',{gameDay:NaN}),event('gift',{vnDay:'2026-02-30',giftTag:'x'}),event('event'),event('gift',{giftTag:0}),event('talk',{npcId:'npc.fake'})]){
  const before=JSON.stringify(state),r=applyRelEvent(state,e,record);assert.equal(r.gained,0);assert.equal(r.state,state);assert.equal(JSON.stringify(state),before);
 }
});
test('G12 SoloStore atomic receipts survive adapter reconstruction and old request/intent retries',()=>{
 const c=content(),store=createMemorySoloStore();let now=V2_CLOCK_EPOCH_MS+10*GAME_DAY_S*1000/24;
 const make=()=>createNpcSolo({...c,store,now:()=>now,position:()=>{const p=c.anchors.points[c.anchors.npcs[npcId].blocks[2].dry];return p;}});
 let solo=make();const requestId='12345678-1234-4234-8234-123456789001',i={requestId,npcId};
 const first=solo.talk(i);assert.equal(first.gained,2);now+=3*86400000;solo=make();assert.deepEqual(solo.talk(i),first);
 assert.equal(solo.talk({...i,npcId:records[1].id}).code,'INTENT_CONFLICT');
 assert.equal(solo.gift({requestId:'12345678-1234-4234-8234-123456789002',npcId,itemId:'x'}).code,'GIFT_UNAVAILABLE');
 assert.equal(solo.talk({...i,points:999}).code,'BAD_REQUEST');
});
