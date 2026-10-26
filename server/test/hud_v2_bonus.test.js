import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {snapshot} from '../src/game/talent/store.js';

test('HUD co-play badge requires a positive committed award, expires and isolates accounts',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 const other=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 const now=Date.UTC(2026,9,26,8);
 const put=(key,delta,at,pct)=>db.query("INSERT INTO game.talent_activity_intervals(account_id,source_id,segments,group_bonus_xp,category,completed_at) VALUES($1,$2,$3,$4,'group_bonus',$5)",[id,key,JSON.stringify([{from:at-1000,to:at,bonusPct:pct}]),delta,at]);
 assert.equal((await snapshot(db,id,now)).groupXpBonusPct,0);
 await put('zero',0,now,100);assert.equal((await snapshot(db,id,now)).groupXpBonusPct,0);
 await put('actual',3,now,35);const value=await snapshot(db,id,now);
 assert.equal(value.groupXpBonusPct,35);assert.equal(value.groupXpBonusUntil,now+15000);
 assert.equal((await snapshot(db,other,now)).groupXpBonusPct,0);
 assert.equal((await snapshot(db,id,now+15000)).groupXpBonusPct,0);
 await put('future',5,now+60000,50);assert.equal((await snapshot(db,id,now+20000)).groupXpBonusPct,0);
});
