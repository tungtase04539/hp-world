import test from 'node:test';
import assert from 'node:assert/strict';
import {threshold,levelFor,masteryFor,masteryRewards,groupBonusPct} from '../../../js/shared/talent/core.js';

test('new thresholds and bound cosmetic mastery never add talent points',()=>{
 assert.deepEqual([1,5,10,15,20].map(threshold),[100,1300,4600,9900,17200]);
 for(const xp of [17200,20200,32200,92200,167200])assert.equal(levelFor(xp),20);
 assert.equal(masteryFor(17199),0);assert.equal(masteryFor(20199),0);assert.equal(masteryFor(20200),1);
 assert.deepEqual(masteryRewards(167200).map(r=>r.rank),[1,5,10,25,50]);
 assert.ok(masteryRewards(167200).every(r=>r.bound&&!('effects' in r)&&!('money' in r)));
});
test('verified group members, prior guild membership, NPCs and duplicate tabs',()=>{
 const members=Array.from({length:4},(_,i)=>({accountId:String(i),roleId:['trade','drive','craft','social'][i],verified:true}));
 assert.deepEqual([2,3,4].map(n=>groupBonusPct(members.slice(0,n),'0')),[20,35,50]);
 assert.equal(groupBonusPct([...members,members[0]],'0'),50);
 assert.equal(groupBonusPct([{...members[0]},{...members[1],npc:true}],'0'),0);
 assert.equal(groupBonusPct([{...members[0]},{...members[1],verified:false}],'0'),0);
 const guild=members.map(m=>({...m,clubId:'guild',clubJoinedAt:10}));
 assert.equal(groupBonusPct(guild,'0',{startedAt:20}),75);
 assert.equal(groupBonusPct(guild,'0',{startedAt:20,fullRoles:true}),100);
 assert.equal(groupBonusPct(guild.slice(0,2),'0',{startedAt:20,fullRoles:true}),45);
 assert.equal(groupBonusPct(guild.map(m=>({...m,roleId:'trade'})),'0',{startedAt:20,fullRoles:true}),75);
 assert.equal(groupBonusPct(guild,'0',{startedAt:0,fullRoles:true}),75);
});
