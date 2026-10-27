import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createClubs} from '../src/game/clubs.js';
import {createQuest3Store} from '../src/game/quest3_store.js';

test('club lifecycle: confirmations, ownership, archives, race and retry',async t=>{
 const url=process.env.TEST_CLUB_DB_URL;
 if(url){const u=new URL(url);assert.ok(['localhost','127.0.0.1'].includes(u.hostname)&&u.pathname==='/hp_test','Disposable local hp_test only');}
 const db=await createDb(url?{driver:'pg',url,poolMax:8}:{driver:'pglite',pgliteDir:'memory'});
 await migrate(db);let time=Date.now(),clubs=createClubs({db,now:()=>time,fronts:[{id:'front-opera',point:'opera',x:0,z:0,price:10000}]});
 const account=async()=>{const a=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;await createQuest3Store(db).walletEntry(a,{key:randomUUID(),source:'job_wage',amount:100000});return a;};
 const cmd=(id,kind,data={},reqId=randomUUID())=>clubs.command(id,{reqId,kind,...data});
 const leader=await account(),member=await account(),other=await account(),visitor=await account();
 const name='Ban Pho',badge={part:'flower',color:'#168b88'};
 let cid,opponent,challenge,event;
 try{
  await t.test('leader only, two steps, server delay, name, expiry and cancellation',async()=>{
   cid=(await cmd(leader,'create',{name,badge})).created;
   opponent=(await cmd(other,'create',{name:'Hoi Cang',badge})).created;
   await cmd(leader,'invite',{target:member});await cmd(member,'accept',{clubId:cid});
   await assert.rejects(cmd(member,'disband_prepare'),{code:'role_required'});
   await assert.rejects(cmd(leader,'disband',{token:randomUUID(),name}),{code:'confirmation_expired'});
   challenge=await cmd(leader,'disband_prepare');
   await assert.rejects(cmd(leader,'disband',{token:challenge.token,name}),{code:'confirmation_wait'});
   await cmd(leader,'disband_cancel');time+=10001;
   await assert.rejects(cmd(leader,'disband',{token:challenge.token,name}),{code:'confirmation_expired'});
   challenge=await cmd(leader,'disband_prepare');time+=300001;
   await assert.rejects(cmd(leader,'disband',{token:challenge.token,name}),{code:'confirmation_expired'});
  });
  await t.test('transfer invalidates confirmation, leave and kick preserve personal data',async()=>{
   challenge=await cmd(leader,'disband_prepare');
   await cmd(leader,'transfer',{target:member});
   await assert.rejects(cmd(leader,'disband',{token:challenge.token,name}),{code:'role_required'});
   await assert.rejects(cmd(member,'disband',{token:challenge.token,name}),{code:'confirmation_expired'});
   await assert.rejects(cmd(member,'leave'),{code:'transfer_first'});
   await cmd(leader,'leave');assert.equal((await clubs.state(leader)).member,null);
   await cmd(member,'invite',{target:leader});await cmd(leader,'accept',{clubId:cid});
   await cmd(member,'transfer',{target:leader});
   await db.query('INSERT INTO game.club_merit(account_id,balance) VALUES($1,70)',[member]);
   await cmd(member,'buy',{item:'uniform'});await cmd(member,'equip',{item:'uniform'});
   const before=(await clubs.state(member));await cmd(leader,'kick',{target:member});
   const after=await clubs.state(member);assert.equal(after.member,null);assert.deepEqual(after.items,before.items);assert.deepEqual(after.loadout,before.loadout);assert.equal(after.merit,before.merit);
   await cmd(leader,'invite',{target:member});await cmd(member,'accept',{clubId:cid});
  });
  await t.test('archive funds, free HQ, close events, preserve opponent and every personal ledger',async()=>{
   await cmd(member,'donate',{amount:20000});await cmd(leader,'rent',{front:'front-opera'});
   // Explicit location fixture is unnecessary for scheduling and archival.
   event=(await cmd(leader,'schedule',{activity:'friendly',startsAt:new Date(time).toISOString(),ranked:false,opponent})).eventId;
   await db.query('INSERT INTO game.club_entries(event_id,account_id,club_id,finished,score) VALUES($1,$2,$3,true,42)',[event,other,opponent]);
   await cmd(leader,'invite',{target:visitor});
   const snapshots=async()=>({items:(await db.query('SELECT * FROM game.club_items ORDER BY account_id,item_id')).rows,merit:(await db.query('SELECT * FROM game.club_merit ORDER BY account_id')).rows,wallet:(await db.query('SELECT * FROM wallet_ledger ORDER BY id')).rows,entries:(await db.query('SELECT * FROM game.club_entries ORDER BY event_id,account_id')).rows});
   const before=await snapshots(),fund=(await db.one('SELECT fund FROM game.clubs WHERE id=$1',[cid])).fund;
   challenge=await cmd(leader,'disband_prepare');time+=10001;
   await assert.rejects(cmd(leader,'disband',{token:challenge.token,name:'wrong'}),{code:'confirmation_name'});
   const body={kind:'disband',reqId:randomUUID(),token:challenge.token,name};
   const results=await Promise.all([clubs.command(leader,body),clubs.command(leader,body)]);assert.deepEqual(results[0],results[1]);
   clubs=createClubs({db,now:()=>time,fronts:[{id:'front-opera',point:'opera',x:0,z:0,price:10000}]});assert.deepEqual(await clubs.command(leader,body),results[0]);
   await assert.rejects(clubs.command(leader,{...body,name:'wrong'}),{code:'idempotency_conflict'});
   assert.deepEqual(await snapshots(),before);
   const archived=await db.one('SELECT * FROM game.clubs WHERE id=$1',[cid]);assert.ok(archived.dissolved_at);assert.equal(archived.fund,fund);assert.equal(archived.headquarters,null);
   assert.equal((await db.one('SELECT count(*)::int n FROM game.club_members WHERE club_id=$1',[cid])).n,0);
   assert.equal((await db.one('SELECT count(*)::int n FROM game.club_requests WHERE club_id=$1',[cid])).n,0);
   assert.equal((await db.one("SELECT count(*)::int n FROM game.club_log WHERE club_id=$1 AND action='disband'",[cid])).n,1);
   assert.ok((await db.one('SELECT cancelled_at FROM game.club_events WHERE id=$1',[event])).cancelled_at);
   assert.ok((await clubs.state(other)).events.find(e=>e.id===event).cancelled_at);
   assert.equal((await clubs.state(member)).clubs.some(c=>c.id===cid),false);
   assert.equal((await clubs.state(member)).member,null);
   await assert.rejects(cmd(visitor,'accept',{clubId:cid}),{code:'already_member_or_missing'});
   await assert.rejects(cmd(member,'donate',{amount:100}),{code:'membership_required'});
   assert.equal(await clubs.settleExpired(),0);
  });
  if(url)await t.test('PG waiter rechecks membership after a concurrent kick',async()=>{
   await cmd(other,'invite',{target:member});await cmd(member,'accept',{clubId:opponent});
   let release,notify,holding;const gate=new Promise(r=>release=r),waiting=new Promise(r=>notify=r),acquired=new Promise(r=>holding=r);
   const locked=db.tx(async q=>{await q.one('SELECT id FROM game.clubs WHERE id=$1 FOR NO KEY UPDATE',[opponent]);holding();await gate;await q.query('DELETE FROM game.club_members WHERE account_id=$1',[member]);});
   await acquired;
   const wrapped={...db,tx:fn=>db.tx(q=>fn({...q,one:(sql,args)=>{if(sql.includes('FROM game.clubs WHERE id=$1 FOR NO KEY UPDATE'))notify();return q.one(sql,args);}}))};
   const waiter=createClubs({db:wrapped,now:()=>time,fronts:[{id:'front-opera',point:'opera',x:0,z:0,price:10000}]}).command(member,{kind:'donate',amount:100,reqId:randomUUID()});
   const rejected=assert.rejects(waiter,{code:'membership_required'});await waiting;release();await locked;await rejected;
  });
  await t.test('dissolution races accepting, contributing and transfer without orphan membership',async()=>{
   const a=await account(),b=await account(),c=await account();
   const club=(await cmd(a,'create',{name:'Hoi Bien',badge})).created;
   await cmd(a,'invite',{target:b});await cmd(b,'accept',{clubId:club});await cmd(a,'invite',{target:c});
   const p=await cmd(a,'disband_prepare');time+=10001;
   const actions=[()=>cmd(a,'disband',{token:p.token,name:'Hoi Bien'}),()=>cmd(b,'donate',{amount:1000}),()=>cmd(c,'accept',{clubId:club})];
   const results=await Promise.allSettled(actions.map(run=>run()));
   assert.equal(results[0].status,'fulfilled');
   for(const r of results.slice(1))if(r.status==='rejected')assert.ok(['membership_required','already_member_or_missing'].includes(r.reason.code));
   assert.equal((await db.one('SELECT count(*)::int n FROM game.club_members WHERE club_id=$1',[club])).n,0);
   assert.equal((await db.one('SELECT fund FROM game.clubs WHERE id=$1',[club])).fund,results[1].status==='fulfilled'?1000:0);
   const d=await account(),e=await account(),second=(await cmd(d,'create',{name:'Hoa Phuong',badge})).created;
   await cmd(d,'invite',{target:e});await cmd(e,'accept',{clubId:second});const confirm=await cmd(d,'disband_prepare');time+=10001;
   const raced=await Promise.allSettled([cmd(d,'disband',{token:confirm.token,name:'Hoa Phuong'}),cmd(d,'transfer',{target:e})]);
   assert.equal(raced.filter(r=>r.status==='fulfilled').length,1);
   const roster=(await db.query('SELECT * FROM game.club_members WHERE club_id=$1',[second])).rows;
   if(raced[0].status==='fulfilled')assert.equal(roster.length,0);else {assert.equal(roster.length,2);assert.equal(roster.filter(m=>m.role==='leader').length,1);assert.equal(roster.find(m=>m.role==='leader').account_id,e);}
  });
  await t.test('erasing a former member scrubs archive access; erasing the last host preserves opponent history',async()=>{
   await db.tx(q=>clubs.erase(q,member));assert.equal((await clubs.state(member)).archived,null);
   assert.equal((await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[event,other])).score,42);
   const a=await account(),club=(await cmd(a,'create',{name:'Hoi Song',badge})).created;
   const e=(await cmd(a,'schedule',{activity:'friendly',startsAt:new Date(time).toISOString(),ranked:false,opponent})).eventId;
   await db.query('INSERT INTO game.club_entries(event_id,account_id,club_id,finished,score) VALUES($1,$2,$3,true,19)',[e,other,opponent]);
   await db.tx(q=>clubs.erase(q,a));assert.ok((await db.one('SELECT dissolved_at FROM game.clubs WHERE id=$1',[club])).dissolved_at);
   assert.equal((await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[e,other])).score,19);
  });
 }finally{await db.close();}
});
