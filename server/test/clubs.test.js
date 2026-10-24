import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createClubs} from '../src/game/clubs.js';
import {createQuest3Store} from '../src/game/quest3_store.js';
import {seasonAt,weekAt,capacity,WEEK} from '../../js/shared/club.js';

test('D10 durable clubs: rights, ledger, anti-abuse, competitions and seasons',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
 let clock=Date.now(),loc={x:0,z:0,epoch:1},leaderOffline=false;const pos=async id=>leaderOffline&&id===leader?null:({...loc,mode:13,at:clock});
 const points=[{id:'station',x:0,z:0},{id:'opera',x:100,z:0},{id:'quanhoa',x:100,z:100}];
 const engine=()=>createClubs({db,now:()=>clock,position:pos,points});let clubs=engine();
 const cmd=(id,kind,data={},reqId=randomUUID())=>clubs.command(id,{reqId,kind,...data});
 const account=async()=>{const a=await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id");await createQuest3Store(db).walletEntry(a.id,{key:`earned:${a.id}`,source:'job_wage',amount:150000});return a.id;};
 const leader=await account(),member=await account(),outsider=await account();let club;
 try {
 await t.test('create filtered badge, invite membership, no takeover or role escalation',async()=>{
  await assert.rejects(cmd(leader,'create',{name:'Hoa Phuong',badge:{part:'url',color:'#168b88'}}));
  club=(await cmd(leader,'create',{name:'Ban Pho',description:'Cung di dao',badge:{part:'flower',color:'#168b88'}})).created;
  await assert.rejects(cmd(outsider,'accept',{clubId:club}),{code:'invite_required'});
  await cmd(leader,'invite',{target:member});await cmd(member,'accept',{clubId:club});
  await assert.rejects(cmd(member,'role',{target:leader,role:'leader'}),{code:'role_required'});
  await assert.rejects(cmd(member,'transfer',{target:leader}),{code:'role_required'});
  await assert.rejects(cmd(member,'succession'),{code:'leader_active'});
  await assert.rejects(cmd(leader,'leave'),{code:'transfer_first'});
  assert.equal(capacity(1),20);assert.equal(capacity(10),50);
  const monday=Date.UTC(2026,9,25,17);assert.equal(weekAt(monday-1),0);assert.equal(weekAt(monday),1);
  const seasonEnd=Date.UTC(2026,10,1,17);assert.equal(seasonAt(seasonEnd-1),0);assert.equal(seasonAt(seasonEnd),1);
 });
 await t.test('donation atomic, replay survives restart, conflict rollback, insufficient money',async()=>{
  const req=randomUUID();const b={reqId:req,kind:'donate',amount:1000};await clubs.command(member,b);clubs=engine();await clubs.command(member,b);
  const fresh=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;await createQuest3Store(db).grantStartMoney(fresh);
  await cmd(leader,'invite',{target:fresh});await cmd(fresh,'accept',{clubId:club});
  await assert.rejects(cmd(fresh,'donate',{amount:1000}),{code:'donation_earned_only'});
  assert.equal((await db.one('SELECT fund FROM game.clubs WHERE id=$1',[club])).fund,1000);
  assert.equal((await createQuest3Store(db).getState(member)).wallet.balance,149000);
  await assert.rejects(clubs.command(member,{...b,amount:2000}),{code:'idempotency_conflict'});
  await cmd(member,'donate',{amount:100000});await assert.rejects(cmd(member,'donate',{amount:100000}));
  assert.equal((await db.one('SELECT fund FROM game.clubs WHERE id=$1',[club])).fund,101000);
  const retry={reqId:randomUUID(),kind:'donate',amount:100};await Promise.all([clubs.command(member,retry),clubs.command(member,retry)]);
  assert.equal((await db.one('SELECT fund FROM game.clubs WHERE id=$1',[club])).fund,101100);
 });
 await t.test('weekly credit requires finished jobs after joining, once across retries; bound shop',async()=>{
  for(let i=0;i<3;i++)await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,accepted_at,finished_at,expires_at) VALUES($1,$2,'shipper','done',now(),now()+interval '1 second',now()+interval '1 day')",[member,`job${i}`]);
  clock+=5000;
  await cmd(member,'weekly');await cmd(member,'weekly');
  assert.equal((await clubs.state(member)).merit,30);
  await cmd(member,'buy',{item:'uniform'});await assert.rejects(cmd(member,'buy',{item:'uniform'}),{code:'already_owned'});
  await cmd(member,'equip',{item:'uniform'});await assert.rejects(cmd(outsider,'equip',{item:'uniform'}),{code:'membership_required'});
  assert.equal((await clubs.state(member)).loadout[0].item_id,'uniform');
  await cmd(member,'unequip',{slot:'uniform'});assert.equal((await clubs.state(member)).loadout.length,0);assert.equal((await clubs.state(member)).items.length,1);await cmd(member,'equip',{item:'uniform'});
  assert.equal((await clubs.state(member)).merit,0);
  await assert.rejects(cmd(member,'buy',{item:'season'}),{code:'item_locked'});
  const item=await db.one('SELECT * FROM game.club_items WHERE account_id=$1',[member]);assert.equal(item.item_id,'uniform');assert.deepEqual(item.badge,{part:'flower',color:'#168b88'});
  await assert.rejects(cmd(member,'upgrade'),{code:'role_required'});
 });
 await t.test('linked accounts can rank on day one; unlinked rejected; checkpoints and epoch',async()=>{
  await assert.rejects(cmd(leader,'schedule',{activity:'race',startsAt:new Date(clock).toISOString(),ranked:true}),{code:'link_required'});
  await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google','g1:leader',$1),('google','g1:member',$2)",[leader,member]);
  const ev=(await cmd(leader,'schedule',{activity:'race',startsAt:new Date(clock).toISOString(),ranked:true})).eventId;
  await db.query("DELETE FROM identities WHERE account_id=$1 AND provider='google'",[member]);
  await assert.rejects(cmd(member,'enter',{eventId:ev}),{code:'ranked_eligibility'});
  await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google','g1:member',$1)",[member]);
  await cmd(member,'enter',{eventId:ev});
  loc={x:100,z:0,epoch:1};clock+=100;
  await assert.rejects(cmd(member,'step',{eventId:ev}),{code:'checkpoint_range'});
  loc={x:0,z:0,epoch:2};clock+=5000;await assert.rejects(cmd(member,'step',{eventId:ev}),{code:'movement_invalid'});
  const original=(await db.one('SELECT progress FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,member])).progress.start;
  loc={...points[1],epoch:2};await assert.rejects(cmd(member,'enter',{eventId:ev}),{code:'checkpoint_range'});
  loc={...points[0],epoch:2};await cmd(member,'enter',{eventId:ev});
  const restarted=(await db.one('SELECT progress FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,member])).progress;
  assert.equal(restarted.epoch,2);assert.equal(restarted.next,0);assert.equal(restarted.raceStart,original);
  clock+=5000;await cmd(member,'enter',{eventId:ev});
  assert.equal((await db.one('SELECT progress FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,member])).progress.start,restarted.start);
  for(const p of [points[0],points[1],points[2],points[0]]){clock+=10000;loc={...p,epoch:2};await cmd(member,'step',{eventId:ev});}
  await assert.rejects(cmd(member,'step',{eventId:ev}),{code:'already_finished'});
  loc={...points[0],epoch:3};await cmd(member,'enter',{eventId:ev});
  assert.equal((await db.one('SELECT progress FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,member])).progress.epoch,2);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE event_key=$1",[`activity:${ev}:${member}`])).n,1);
  clock+=20*60000;await cmd(member,'settle',{eventId:ev});await cmd(member,'settle',{eventId:ev});
  const result=await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,member]);
  assert.equal((await db.one('SELECT score FROM game.club_seasons WHERE club_id=$1',[club])).score,result.score);
 });
 await t.test('treasure cannot skip clues, once only, restart preserves progress',async()=>{
  const ev=(await cmd(leader,'schedule',{activity:'treasure',startsAt:new Date(clock).toISOString(),ranked:false})).eventId;
  loc={...points[0],epoch:1};await cmd(member,'enter',{eventId:ev});
  loc={...points[2],epoch:1};clock+=10000;await assert.rejects(cmd(member,'step',{eventId:ev}),{code:'checkpoint_range'});
  for(const p of points){clock+=10000;loc={...p,epoch:1};await cmd(member,'step',{eventId:ev});clubs=engine();}
  assert.equal((await db.one('SELECT finished FROM game.club_entries WHERE event_id=$1',[ev])).finished,true);
 });
 await t.test('photo ownership fail closed; no custom upload/reward injection',async()=>{
  const ev=(await cmd(leader,'schedule',{activity:'contest',startsAt:new Date(clock).toISOString(),ranked:false})).eventId;
  loc={...points[0],epoch:1};await cmd(member,'enter',{eventId:ev});
  await assert.rejects(cmd(member,'submit',{eventId:ev,photoId:'https://upload'}),{code:'in_game_photo_required'});
  await assert.rejects(cmd(member,'vote',{eventId:ev,target:member}),{code:'bad_vote'});
  await assert.rejects(cmd(member,'weekly',{amount:10000}),{code:'bad_request'});
 });
 await t.test('14 day succession deterministic, no new-member seizure; seasons once and data remains',async()=>{
  await db.query("UPDATE game.club_members SET active_at=$2 WHERE account_id=$1",[leader,new Date(clock-15*86400000)]);
  leaderOffline=true;
  await assert.rejects(cmd(member,'succession'),{code:'successor_required'});
  await db.query('UPDATE game.club_members SET joined_at=$2 WHERE account_id=$1',[member,new Date(clock-8*86400000)]);
  await cmd(member,'succession');
  assert.equal((await clubs.state(member)).member.role,'leader');
  clock+=2*WEEK;assert.ok(seasonAt(clock)>(await db.one('SELECT season FROM game.club_seasons LIMIT 1')).season);
  assert.equal(await clubs.rewardSeasons(),1);assert.equal(await clubs.rewardSeasons(),0);
  assert.ok((await clubs.state(member)).items.some(x=>x.item_id.startsWith('season-')));
 });
 }finally{await db.close();}
});

test('D10 capacity, rank identity, votes, relay and automated settlement',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
 let clock=Date.now(),point='station',epoch=1;const points=[{id:'station',x:0,z:0},{id:'opera',x:100,z:0},{id:'quanhoa',x:100,z:100}],keys=new Map();
 const clubs=createClubs({db,now:()=>clock,points,identity:async(q,id)=>keys.get(id),position:async()=>({...points.find(p=>p.id===point),at:clock,epoch,mode:13}),photo:{ownsInGame:async(q,id,key)=>key===`photo:${id}`}});
 const account=async()=>(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 const cmd=(id,kind,data={})=>clubs.command(id,{reqId:randomUUID(),kind,...data});
 const leader=await account(),one=await account(),two=await account(),alt=await account();
 const club=(await cmd(leader,'create',{name:'Ban Song',badge:{part:'anchor',color:'#168b88'}})).created;
 for(const id of [one,two,alt]){await cmd(leader,'invite',{target:id});await cmd(id,'accept',{clubId:club});}
 await db.query('UPDATE game.club_members SET joined_at=$2 WHERE club_id=$1',[club,new Date(clock-8*86400000)]);
 for(const id of [leader,one,two])keys.set(id,id);keys.set(alt,one);
 try{
  await t.test('ranked photo uses trusted image ownership, unique linked identity, one vote and no self-vote',async()=>{
   const ev=(await cmd(leader,'schedule',{activity:'contest',startsAt:new Date(clock).toISOString(),ranked:true})).eventId;
   for(const id of [leader,one,two])await cmd(id,'enter',{eventId:ev});
   await assert.rejects(cmd(alt,'enter',{eventId:ev}),e=>e.code==='23505');
   await assert.rejects(cmd(one,'submit',{eventId:ev,photoId:`photo:${two}`}),{code:'in_game_photo_required'});
   await cmd(one,'submit',{eventId:ev,photoId:`photo:${one}`});
   await assert.rejects(cmd(one,'vote',{eventId:ev,target:one}),{code:'bad_vote'});
   await cmd(two,'vote',{eventId:ev,target:one});await assert.rejects(cmd(two,'vote',{eventId:ev,target:one}),e=>e.code==='23505');
   assert.equal((await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,one])).score,1);
   await db.tx(q=>clubs.erase(q,two));
   assert.equal((await db.one('SELECT count(*)::int AS n FROM game.club_votes WHERE event_id=$1',[ev])).n,0);
   assert.equal((await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,one])).score,0);
   // Settled results remain historical even when evidence must be erased.
   await cmd(leader,'vote',{eventId:ev,target:one});
   await db.query('UPDATE game.club_events SET settled=true WHERE id=$1',[ev]);
   await db.tx(q=>clubs.erase(q,leader));
   assert.equal((await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,one])).score,1);
   // Restore membership for the independent scenarios below.
   await db.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$2,'member'),($3,$2,'member')",[leader,club,two]);
   await db.query("UPDATE game.club_members SET role='member' WHERE club_id=$1",[club]);
   await db.query("UPDATE game.club_members SET role='leader' WHERE account_id=$1",[leader]);
  });
  await t.test('relay scores delivery work during its 20 minute window, rejects fast claims, settles unattended once',async()=>{
   const ev=(await cmd(leader,'schedule',{activity:'relay',startsAt:new Date(clock).toISOString(),ranked:true})).eventId;
   await cmd(one,'enter',{eventId:ev});
   clock+=1000;await assert.rejects(cmd(one,'step',{eventId:ev}),{code:'relay_too_fast'});
   for(const p of ['station','opera','quanhoa']){point=p;clock+=61000;await cmd(one,'step',{eventId:ev});}
   assert.equal((await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,one])).score,30);
   epoch=2;point='station';clock+=61000;
   await assert.rejects(cmd(one,'step',{eventId:ev}),{code:'movement_invalid'});
   await cmd(one,'enter',{eventId:ev});clock+=1000;
   await cmd(one,'step',{eventId:ev});
   assert.equal((await db.one('SELECT score FROM game.club_entries WHERE event_id=$1 AND account_id=$2',[ev,one])).score,40);
   assert.equal((await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE event_key=$1",[`activity:${ev}:${one}`])).n,1);

   clock+=1200000;await clubs.settleExpired();await clubs.settleExpired();
   assert.equal((await db.one('SELECT score FROM game.club_seasons WHERE club_id=$1',[club])).score,40);
   await assert.rejects(cmd(one,'step',{eventId:ev}),{code:'event_closed'});
  });
  await t.test('public leased frontage survives top-100 directory truncation',async()=>{
   await db.query("UPDATE game.clubs SET headquarters='front-opera',lease_until=$2 WHERE id=$1",[club,new Date(clock+86400000)]);
   for(let i=0;i<101;i++)await db.query("INSERT INTO game.clubs(id,name,badge,points) VALUES($1,$2,'{}',10000)",[randomUUID(),`Public ${i}`]);
   const visitor=await account(),state=await clubs.state(visitor);
   assert.equal(state.clubs.length,100);assert.ok(!state.clubs.some(c=>c.id===club));
   assert.equal(state.leasedClubs.length,1);assert.equal(state.leasedClubs[0].id,club);
   clock+=86400001;assert.equal((await clubs.state(visitor)).leasedClubs.length,0);
  });
  await t.test('last membership slot serialized; upgrade and rent use fund ledger only; erasure transfers leadership',async()=>{
   for(let i=0;i<15;i++){const id=await account();await db.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$2,'member')",[id,club]);}
   const a=await account(),b=await account();for(const id of [a,b])await cmd(leader,'invite',{target:id});
   const outcomes=await Promise.allSettled([cmd(a,'accept',{clubId:club}),cmd(b,'accept',{clubId:club})]);assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);assert.equal(outcomes.find(x=>x.status==='rejected').reason.code,'club_full');
   await db.query('UPDATE game.clubs SET points=100,fund=30000 WHERE id=$1',[club]);
   const req={reqId:randomUUID(),kind:'upgrade'};await clubs.command(leader,req);await clubs.command(leader,req);
   assert.equal((await clubs.state(leader)).clubs.find(c=>c.id===club).level,2);
   await cmd(leader,'rent',{front:'front-opera'});assert.equal((await db.one('SELECT fund FROM game.clubs WHERE id=$1',[club])).fund,10000);
   await db.query('UPDATE game.clubs SET level=5 WHERE id=$1',[club]);await db.query('INSERT INTO game.club_merit(account_id,balance) VALUES($1,100)',[leader]);
   await cmd(leader,'buy',{item:'furniture'});await cmd(leader,'equip',{item:'furniture'});assert.equal((await clubs.state(leader)).clubs.find(c=>c.id===club).furnished,true);
   await db.tx(q=>clubs.erase(q,leader));assert.equal((await db.one("SELECT count(*)::int AS n FROM game.club_members WHERE club_id=$1 AND role='leader'",[club])).n,1);
   assert.equal((await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE event_key LIKE '%'||$1::text||'%'",[leader])).n,0);
  });
 }finally{await db.close();}
});
