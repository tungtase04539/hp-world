import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createClubs} from '../src/game/clubs.js';
import {createLife} from '../src/game/life.js';
import {LIFE_POINTS} from '../../js/shared/life.js';
import {tournamentFixtures,tournamentStandings} from '../../js/shared/club_tournament.js';
import {rankFor} from '../../js/talent/group/rank.js';

test('tournament fixtures: every pair exactly once, odd/even rosters, legal byes',()=>{
 for(let n=2;n<=16;n++){
  const ids=Array.from({length:n},(_,i)=>String(i)),rr=tournamentFixtures(ids,'round_robin');
  assert.equal(rr.length,n*(n-1)/2);assert.equal(new Set(rr.map(m=>[m.a,m.b].sort().join(':'))).size,rr.length);
  for(const round of new Set(rr.map(m=>m.round))){const es=rr.filter(m=>m.round===round).flatMap(m=>[m.a,m.b]);assert.equal(es.length,new Set(es).size);}
  const ko=tournamentFixtures(ids,'knockout');assert.deepEqual(ko.flatMap(m=>[m.a,m.b]).filter(Boolean).sort(),ids.sort());
  assert.ok(ko.every(m=>m.a));assert.equal(ko.length,2**Math.ceil(Math.log2(n))/2);
 }
 assert.throws(()=>tournamentFixtures(['a','a'],'knockout'));
});
test('talent bracket boundary, apex, discipline effect and season floor',()=>{
 for(const [earnedPoints,want]of [[0,'rookie'],[5,'rookie'],[6,'skilled'],[13,'skilled'],[14,'expert'],[20,'expert']])assert.equal(rankFor({earnedPoints,discipline:'chess'}),want);
 assert.equal(rankFor({earnedPoints:0,discipline:'shuttle',modifiers:{'sport.shuttle_window_pct':25}}),'expert');
 assert.equal(rankFor({earnedPoints:0,discipline:'chess',modifiers:{'role.sport':'sport'}}),'expert');
 assert.equal(rankFor({earnedPoints:0,discipline:'relay',rankFloor:'skilled'}),'skilled');
 const rows=tournamentStandings([{id:'a'},{id:'b'}],[{a:'a',b:'b',winner:null,state:'completed'}]);assert.equal(rows[0].points,1);
});

test('durable tournament registration, real LIFE results, brackets, relay, caps and restart',async t=>{
 const db=await createDb(process.env.BRACKET_TEST_DB_URL?{driver:'pg',url:process.env.BRACKET_TEST_DB_URL,schema:'game',backgroundOnly:true,poolMax:1}:{driver:'pglite',pgliteDir:'memory'});await migrate(db);
 let clock=Date.now(),power=new Map(),positions=new Map(),effects=new Map();
 const rankSnapshot=async(q,id,discipline)=>({earnedPoints:power.get(id)||0,modifiers:effects.get(id)||{},floor:(await q.one('SELECT bracket FROM game.talent_rank_floors WHERE account_id=$1 AND discipline=$2',[id,discipline]))?.bracket||'rookie'});
 const make=()=>createClubs({db,now:()=>clock,rankSnapshot,position:id=>({...positions.get(id),at:clock,mode:0,epoch:1}),points:[{id:'station',x:0,z:0},{id:'opera',x:100,z:0},{id:'quanhoa',x:100,z:100}]});let clubs=make();
 const life=createLife({db,now:()=>clock,position:id=>({...positions.get(id),mode:0,epoch:1,channel:1}),tournaments:()=>clubs.tournaments});
 const cmd=(id,kind,data={})=>clubs.command(id,{reqId:randomUUID(),kind,...data});
 const players=[],clubIds=[];
 try{
  for(let i=0;i<6;i++){
   const id=randomUUID();if(process.env.BRACKET_TEST_DB_URL)await db.query('INSERT INTO auth.users(id) VALUES($1)',[id]);
   await db.query("INSERT INTO accounts(id,age_band) VALUES($1,'18+')",[id]);await db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google',$1,$2)",['bracket:'+id,id]);
   players.push(id);clubIds.push((await cmd(id,'create',{name:'Hoi '+['Neo','Song','Hoa','Pho','Cau','Ben'][i],badge:{part:'flower',color:'#168b88'}})).created);positions.set(id,{x:-23.49,z:107.5});
  }
  const create=async(discipline='chess',format='knockout',ids=players.slice(0,4))=>{
   const tid=(await cmd(players[0],'tournament_create',{name:'Cup Pho Cang',discipline,format,startsAt:new Date(clock+61000).toISOString()})).tournamentId;
   for(const id of ids)await cmd(id,'tournament_register',{tournamentId:tid});clock+=62000;await cmd(players[0],'tournament_draw',{tournamentId:tid});clock+=61000;return tid;
  };
  const get=async tid=>(await clubs.state(players[0])).tournaments.find(t=>t.id===tid);
  const lc=(id,action,match,extra={})=>life.command(id,{point:'chess-opera',action,requestId:randomUUID(),matchId:match.id,...extra});
  const play=async(match,draw=false)=>{
   const es=(await get(match.tournament_id)).entries,a=es.find(e=>e.id===match.a).account_id,b=es.find(e=>e.id===match.b).account_id;
   clock=Math.max(clock,+new Date(match.starts_at));await lc(a,'join',match);await lc(b,'join',match);
   if(draw)await lc(a,'leave',match);else {await lc(a,'move',match,{from:54,to:45});await lc(b,'resign',match);}
   return {a,b};
  };
  await t.test('registration rejects forged score, duplicate club/identity and early draw',async()=>{
   const tid=(await cmd(players[0],'tournament_create',{name:'Entry Cup',discipline:'chess',format:'knockout',startsAt:new Date(clock+61000).toISOString()})).tournamentId;
   await cmd(players[0],'tournament_register',{tournamentId:tid});
   await assert.rejects(cmd(players[0],'tournament_register',{tournamentId:tid}));
   await assert.rejects(cmd(players[0],'tournament_draw',{tournamentId:tid}),{code:'registration_open'});
   await assert.rejects(cmd(players[0],'tournament_result',{matchId:randomUUID(),winner:players[0],score:99}),{code:'bad_request'});
  });
  let tid;
  await t.test('real chess move/resignation, draw replay, knockout advancement and durable replay',async()=>{
   tid=await create();let tournament=await get(tid),match=tournament.matches[0];
   await assert.rejects(cmd(players[0],'tournament_result',{matchId:match.id}),{code:'result_pending'});
   await assert.rejects(lc(players[5],'join',match),{code:'entry_required'});
   await assert.rejects(lc(tournament.entries.find(e=>e.id===match.a).account_id,'join',match,{npc:true}));
   await play(match,true);await cmd(players[0],'tournament_result',{matchId:match.id});
   match=(await get(tid)).matches.find(m=>m.id===match.id);assert.equal(match.attempt,1);assert.equal(match.state,'scheduled');
   await play(match);await cmd(players[0],'tournament_result',{matchId:match.id});
   const receipt={reqId:randomUUID(),kind:'tournament_result',matchId:match.id};await clubs.command(players[0],receipt);clubs=make();await clubs.command(players[0],receipt);
   for(let i=0;i<3;i++){tournament=await get(tid);const m=tournament.matches.find(m=>m.state==='scheduled');if(!m)break;await play(m);await cmd(players[0],'tournament_result',{matchId:m.id});}
   tournament=await get(tid);assert.equal(tournament.state,'completed');assert.equal(tournament.matches.length,3);
   assert.equal((await db.one('SELECT count(*)::int AS n FROM game.club_tournament_results WHERE match_id=$1',[match.id])).n,2);
  });
  await t.test('champion title and capped merit/points share GROUP budget; no wallet; retry once',async()=>{
   const ts=await get(tid),winner=ts.entries.find(e=>e.id===ts.matches.at(-1).winner),id=winner.account_id;
   await db.query('INSERT INTO game.club_merit(account_id,balance) VALUES($1,0) ON CONFLICT DO NOTHING',[id]);
   await db.query("INSERT INTO game.club_ledger(club_id,account_id,currency,amount,balance,source,event_key,created_at) VALUES($1,$2,'merit',23,23,'talent_group',$3,$4),($1,$2,'points',11,11,'talent_group',$5,$4)",[winner.club_id,id,randomUUID(),new Date(clock),randomUUID()]);
   const body={kind:'tournament_claim',tournamentId:tid,reqId:randomUUID()};await clubs.command(id,body);clubs=make();await clubs.command(id,body);await cmd(id,'tournament_claim',{tournamentId:tid});
   const rows=(await db.query("SELECT currency,amount FROM game.club_ledger WHERE account_id=$1 AND source='tournament'",[id])).rows;assert.deepEqual(rows.map(r=>r.amount),[1,1]);
   const item=(await clubs.state(id)).items.find(i=>i.item_id.startsWith('tournament-'));assert.ok(item);await cmd(id,'equip',{item:item.item_id});assert.equal((await clubs.state(id)).loadout[0].slot,'title');
   assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1',[id])).n,0);
   await assert.rejects(cmd(players.find(p=>p!==id),'tournament_claim',{tournamentId:tid}));
  });
  await t.test('rank floor survives respec; frozen registration bracket remains unchanged during tournament',async()=>{
   power.set(players[4],14);power.set(players[5],14);
   const id=await create('chess','round_robin',players.slice(4));power.set(players[4],0);assert.equal((await get(id)).entries[0].bracket,'expert');
   const m=(await get(id)).matches[0];power.set(players[4],0);await play(m);await cmd(players[0],'tournament_result',{matchId:m.id});assert.equal((await get(id)).state,'completed');
  });
  await t.test('real shuttle timing miss settles a match; no client score',async()=>{
   const id=await create('shuttle','round_robin',players.slice(0,2)),ts=await get(id),m=ts.matches[0];
   const a=ts.entries.find(e=>e.id===m.a).account_id,b=ts.entries.find(e=>e.id===m.b).account_id;
   const kick=(id,action)=>life.command(id,{point:'shuttle-opera',action,requestId:randomUUID(),matchId:m.id});
   for(const p of [a,b])positions.set(p,{x:-9,z:102});await kick(a,'join');await kick(b,'join');clock+=1600;assert.equal((await kick(a,'kick')).hits,1);clock+=2000;await kick(b,'poll');await cmd(a,'tournament_result',{matchId:m.id});assert.equal((await get(id)).state,'completed');
  });
  await t.test('relay source checkpoints enforce speed/time, only named representatives and settled scores',async()=>{
   const id=await create('relay','knockout',players.slice(0,2)),ts=await get(id),m=ts.matches[0],es=ts.entries;
   const a=es.find(e=>e.id===m.a).account_id,b=es.find(e=>e.id===m.b).account_id;
   positions.set(a,{x:0,z:0});positions.set(b,{x:0,z:0});await cmd(a,'enter',{eventId:m.event_id});await cmd(b,'enter',{eventId:m.event_id});
   await assert.rejects(cmd(a,'step',{eventId:m.event_id}),{code:'movement_invalid'});
   clock+=60001;await cmd(a,'step',{eventId:m.event_id});await cmd(b,'step',{eventId:m.event_id});clock+=60001;positions.set(a,{x:100,z:0});await cmd(a,'step',{eventId:m.event_id});
   await assert.rejects(cmd(a,'tournament_result',{matchId:m.id}),{code:'result_pending'});
   clock+=1200000;await cmd(a,'settle',{eventId:m.event_id});await cmd(a,'tournament_result',{matchId:m.id});assert.equal((await get(id)).state,'completed');
   assert.equal((await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE source='activity'",[])).n,0);
  });
  await t.test('three independent brackets; frozen registration effects and club continuity',async()=>{
   for(const [i,id]of players.entries())power.set(id,i<2?0:i<4?6:14);
   effects.set(players[2],{'sport.clock_pct':20});
   const id=await create('chess','round_robin',players),ts=await get(id);
   assert.equal(ts.matches.length,3);assert.deepEqual([...new Set(ts.matches.map(m=>m.bracket))].sort(),['expert','rookie','skilled']);
   const m=ts.matches.find(m=>m.bracket==='rookie'),e=ts.entries.find(e=>e.id===m.a),p=e.account_id;
   positions.set(p,{x:-23.49,z:107.5});power.set(p,14);await lc(p,'join',m);power.set(p,0);
   await db.query("UPDATE game.club_members SET joined_at=joined_at+interval '1 second' WHERE account_id=$1",[p]);
   await assert.rejects(lc(p,'join',m),{code:'club_changed'});await db.query("UPDATE game.club_members SET joined_at=joined_at-interval '1 second' WHERE account_id=$1",[p]);
   const skilled=ts.matches.find(m=>m.bracket==='skilled'),ep=ts.entries.find(e=>e.id===skilled.a).account_id,other=ts.entries.find(e=>e.id===skilled.b).account_id;power.set(ep,0);
   effects.set(players[2],{});
   for(const account of [ep,other])positions.set(account,{x:-23.49,z:107.5});
   await lc(ep,'join',skilled);const game=await lc(other,'join',skilled);
   assert.equal(game.game.clock[ep===players[2]?0:1],216000,'registration effect remains active after respec');
   assert.equal(game.game.clock[ep===players[2]?1:0],180000,'opponent receives their own frozen clock');
   assert.equal((await db.one("SELECT bracket FROM game.talent_rank_floors WHERE account_id=$1 AND discipline='chess'",[ep])).bracket,'skilled');
  });
  await t.test('account erasure clears talent snapshot and identity without resetting historical result',async()=>{
   const e=await db.one('SELECT * FROM game.club_tournament_entries WHERE account_id=$1 LIMIT 1',[players[5]]);
   await db.tx(q=>clubs.erase(q,players[5]));const erased=await db.one('SELECT * FROM game.club_tournament_entries WHERE id=$1',[e.id]);
   assert.deepEqual(erased.snapshot,{});assert.equal(erased.identity_key,null);
   await db.query("INSERT INTO life_rooms(id,state) VALUES($1,$2)",['erasure-test:'+randomUUID(),JSON.stringify({players:[],tournament:{a:players[5],b:players[4],modifiers:{[players[5]]:{'sport.clock_pct':20}}}})]);
   await db.tx(q=>life.erase(q,players[5]));
   assert.equal((await db.one("SELECT count(*)::int AS n FROM life_rooms WHERE state->'tournament'->>'a'=$1 OR state->'tournament'->>'b'=$1",[players[5]])).n,0);
  });
 }finally{await db.close();}
});
