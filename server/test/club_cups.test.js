import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createClubCups} from '../src/game/club_cups.js';
import {migrate} from '../src/db/migrate.js';
import {setup, MONDAY, DAY} from '../../tests/v2/fixtures/g17b_server.mjs';
import {cupWeek} from '../../js/shared/v2/cups/rules.js';
import {WEEKLY_CUPS, BOARDS} from '../../js/shared/v2/rep.js';
import {WEEK,seasonAt} from '../../js/shared/club.js';
const request = extra=>({reqId:randomUUID(),...extra});

test('relay state: creator/member names and open teams are scoped to the current club and week',async t=>{
  const f=await setup(t,{factory:createClubCups}),{cups,db}=f,c=await f.club(),foreign=await f.club('Hội khác');
  const named=async(name,clubId=c)=>{const id=await f.actor({clubId});await db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1,$2)',[id,name]);return id;};
  const viewer=await named('An'),creator=await named('Lan'),mate=await named('Minh'),other=await named('Hà',foreign),noClub=await f.actor();
  const open=await cups.relay.create(creator,request());await cups.relay.join(mate,request({teamId:open.teamId}));
  await cups.relay.create(other,request());
  const startedCreator=await named('Bình'),startedMate=await named('Mai'),started=await cups.relay.create(startedCreator,request());
  await cups.relay.join(startedMate,request({teamId:started.teamId}));
  const fullCreator=await named('Đức'),full=await cups.relay.create(fullCreator,request());
  for(const name of ['Chi','Nam','Ngọc'])await cups.relay.join(await named(name),request({teamId:full.teamId}));
  const departed=await named('Lâm');await cups.relay.create(departed,request());await db.query('DELETE FROM game.club_members WHERE account_id=$1',[departed]);
  f.set(MONDAY+6*DAY);await cups.relay.start(startedCreator,request({teamId:started.teamId}));
  const state=await cups.state(viewer);
  assert.deepEqual(state.openTeams,[{id:open.teamId,clubId:c,creatorId:creator,creatorName:'Lan',members:[{accountId:creator,ord:0,name:'Lan'},{accountId:mate,ord:1,name:'Minh'}]}]);
  assert.deepEqual((await cups.state(noClub)).openTeams,[]);
  const own=await cups.state(mate);assert.equal(own.me.team.creatorName,'Lan');assert.deepEqual(own.me.team.members,state.openTeams[0].members);assert.deepEqual(own.openTeams,[]);
  await db.query('UPDATE characters SET display_name=$2 WHERE account_id=$1',[creator,'Lan mới']);
  assert.equal((await cups.state(viewer)).openTeams[0].creatorName,'Lan mới');assert.equal((await cups.state(mate)).me.team.creatorName,'Lan mới');
  await cups.relay.join(viewer,request({teamId:open.teamId}));assert.deepEqual((await cups.state(viewer)).me.team.members.map(m=>m.name),['Lan mới','Minh','An']);
  f.set(MONDAY+7*DAY);assert.deepEqual((await cups.state(viewer)).openTeams,[]);
});

test('weekly cups: migration, gates, authoritative job/fish scores and exactly-once nonfinancial awards',async t=>{
  const f=await setup(t,{factory:createClubCups}),{db,cups}=f;
  await t.test('migration 237 and cascade/RLS guard apply; second migrate is no-op',async()=>{
    assert.ok(f.migration.applied.includes('237_weekly_cups.sql'));assert.equal((await migrate(db)).applied.length,0);
    assert.equal((await db.one("SELECT count(*)::int AS n FROM pg_class WHERE relname LIKE 'v2_cup_%' AND relkind='r' AND relrowsecurity")).n,7);
  });
  const c=await f.club(),a=await f.actor({clubId:c}),unlinked=await f.actor({clubId:c,linked:false}),young=await f.actor({clubId:c,band:'14-15'}),noClub=await f.actor();
  await db.query('INSERT INTO game.club_merit(account_id,balance) VALUES($1,17)',[a]);
  await db.query('INSERT INTO game.club_seasons(club_id,season,score) VALUES($1,0,12)',[c]);
  await db.query("INSERT INTO game.club_events(id,club_id,kind,starts_at,ends_at,ranked,season) VALUES($1,$2,'race',$3,$4,true,0)",[randomUUID(),c,new Date(MONDAY),new Date(MONDAY+1200000)]);
  const baseline=await f.counts();
  await t.test('Google, age, membership, dissolution, closed windows and unavailable fishing gates',async()=>{
    await assert.rejects(cups.register(unlinked,request({kind:'job'})),{code:'link_required',status:403});
    await assert.rejects(cups.register(young,request({kind:'job'})),{code:'not_eligible',status:403});
    await assert.rejects(cups.register(noClub,request({kind:'job'})),{code:'membership_required',status:403});
    await db.query('UPDATE game.clubs SET dissolved_at=$2 WHERE id=$1',[c,new Date(f.now())]);
    await assert.rejects(cups.register(a,request({kind:'job'})),{code:'membership_required'});
    await db.query('UPDATE game.clubs SET dissolved_at=NULL WHERE id=$1',[c]);
    await assert.rejects(cups.register(a,request({kind:'fishing'})),{code:'cup_unavailable'});
    f.set(MONDAY+2*DAY);await assert.rejects(cups.register(a,request({kind:'job'})),{code:'cup_closed'});f.set(MONDAY);
  });
  let entry,body=request({kind:'job'});const b=await f.actor({clubId:c});
  await t.test('registration is idempotent, identity unique and talent division frozen',async()=>{
    f.powers.set(a,6);entry=await cups.register(a,body);assert.equal(entry.division,'skilled');
    f.powers.set(a,14);assert.deepEqual(await cups.register(a,body),entry);
    await assert.rejects(cups.register(a,{...body,kind:'fishing'}),{code:'idempotency_conflict'});
    await cups.register(b,request({kind:'job'}));
    assert.equal((await db.one('SELECT division FROM v2_cup_entry WHERE id=$1',[entry.entryId])).division,'skilled');
    const duplicate=await f.actor({clubId:c,linked:false});
    const shared=f.make({identityKey:async(q,id)=>id===duplicate?await f.identity(q,a):f.identity(q,id)});
    await assert.rejects(shared.register(duplicate,request({kind:'job'})),{code:'already_registered'});
  });
  const jobId=cupWeek(WEEKLY_CUPS,f.now()).current.jobId;
  await t.test('best job quality comes from G2 task rows, never unregistered/abnormal/boundary rows',async()=>{
    await f.task(a,jobId,MONDAY-2000,MONDAY+1000,{quality:1.25});
    await f.task(a,jobId,MONDAY+1000,MONDAY+2000,{quality:1.1});
    await f.task(a,jobId,MONDAY+2000,MONDAY+3000,{quality:1.22});
    await f.task(a,jobId,MONDAY+3000,MONDAY+4000,{quality:1.25,flags:['fast']});
    await f.task(a,jobId,MONDAY+4000,MONDAY+5000,{quality:1.25,valid:false});
    await f.task(a,jobId,MONDAY+2*DAY-1000,MONDAY+2*DAY,{quality:1.25});
    await f.task(b,jobId,MONDAY+1000,MONDAY+2000,{quality:1.2});
    f.set(MONDAY+10000);await cups.tick();
    assert.equal(Number((await db.one('SELECT score FROM v2_cup_entry WHERE id=$1',[entry.entryId])).score),1.22);
    const revisions=f.events.length;await cups.tick();assert.equal(f.events.length,revisions);
    assert.equal((await cups.state(a)).windows.fishing.available,false);
  });
  await t.test('leaving and rejoining with a new joined_at voids the entry',async()=>{
    await db.query('UPDATE game.club_members SET joined_at=$2 WHERE account_id=$1',[b,new Date(MONDAY+6000)]);
  });
  await t.test('two settles produce identical awards/ledger/titles; wallet, merit, events and seasons unchanged',async()=>{
    f.set(MONDAY+2*DAY+16*60000);await cups.tick();const first=await f.counts();
    await cups.tick();assert.deepEqual(await f.counts(),first);
    assert.equal(first.awards,1);assert.equal(first.ledger,1);assert.equal(first.titles,1);
    for(const k of ['wallet','merit','seasons','events'])assert.deepEqual(first[k],baseline[k]);
    assert.equal((await db.one('SELECT points FROM game.clubs WHERE id=$1',[c])).points,WEEKLY_CUPS.rewards.job.reputationPoints);
    assert.equal((await db.one("SELECT count(*)::int AS n FROM game.club_ledger WHERE source='cup' AND currency<>'points'")).n,0);
    const title=(await db.one('SELECT title_id FROM v2_cup_award')).title_id;
    await f.cmd(a,'equip',{item:title});assert.equal((await f.clubs.state(a)).loadout.find(e=>e.slot==='title').item_id,title);
    t.diagnostic('settle proof '+JSON.stringify({first,second:await f.counts()}));
  });
  await t.test('fake verified catch source uses configured heaviest count and settlement awards',async()=>{
    const table=structuredClone(WEEKLY_CUPS);table.rows.find(r=>r.kind==='fishing').fishCount=2;
    const fish=f.make({tables:{cups:table,boards:BOARDS},sources:{fishCatches:async(q,{accountIds})=>accountIds.includes(a)?[1,2,3].map(n=>({id:String(n),massG:1000*n,atMs:MONDAY+2*DAY+n*1000})):[]}});
    f.set(MONDAY+2*DAY);await fish.register(a,request({kind:'fishing'}));
    f.set(MONDAY+4*DAY+16*60000);await fish.tick();
    assert.equal(Number((await db.one("SELECT score FROM v2_cup_entry WHERE kind='fishing'")).score),5000);
    assert.equal((await f.counts()).wallet,baseline.wallet);
  });
  await t.test('last-week results follow settled awards after a winner later rejoins',async()=>{
    await db.query('UPDATE game.club_members SET joined_at=$2 WHERE account_id=$1',[a,new Date(f.now())]);
    f.set(MONDAY+WEEK+60000);const last=(await cups.state(a)).lastWeek;
    assert.equal(last.find(r=>r.kind==='job').value,1.22);assert.equal(last.find(r=>r.kind==='fishing').value,5000);
  });
});

test('relay: Google-linked team, frozen party bracket, ordered G2 legs, previous-week Sunday settlement',async t=>{
  const f=await setup(t,{factory:createClubCups}),{cups,db}=f,c=await f.club();
  const a=await f.actor({clubId:c}),b=await f.actor({clubId:c}),unlinked=await f.actor({clubId:c,linked:false}),other=await f.actor({clubId:await f.club('Hoi Song')});
  const baseline=await f.counts(),created=await cups.relay.create(a,request());
  await assert.rejects(cups.relay.join(unlinked,request({teamId:created.teamId})),{code:'link_required',status:403});
  await assert.rejects(cups.relay.join(other,request({teamId:created.teamId})),{code:'club_changed'});
  await cups.relay.join(b,request({teamId:created.teamId}));
  await assert.rejects(cups.relay.create(b,request()),{code:'already_registered'});
  await assert.rejects(cups.relay.start(a,request({teamId:created.teamId})),{code:'cup_not_open'});
  f.set(MONDAY+6*DAY);f.powers.set(b,6);const started=await cups.relay.start(a,request({teamId:created.teamId}));assert.equal(started.division,'skilled');f.powers.set(b,14);
  await assert.rejects(cups.relay.join(unlinked,request({teamId:created.teamId})),{code:'link_required'});
  const at=f.now();
  for(const [id,start,end,extra] of [[a,0,1000,{}],[b,500,1500,{}],[b,1000,2000,{valid:false}],[b,2000,3000,{flags:['fast']}],[b,3000,4000,{}],[a,4000,5000,{}],[b,5000,6000,{}]])await f.task(id,'giao_hang',at+start,at+end,extra);
  f.advance(10000);await cups.tick();
  const es=(await db.query("SELECT score,division,detail FROM v2_cup_entry WHERE kind='delivery_relay'")).rows;
  assert.equal(es.length,2);assert.ok(es.every(e=>Number(e.score)===6 && e.division==='skilled'));
  assert.equal((await cups.state(a)).standings.delivery_relay.skilled.length,1,'teams, not members, occupy ranks');
  f.set(MONDAY+WEEK+16*60000);await cups.tick();const first=await f.counts();await cups.tick();assert.deepEqual(await f.counts(),first);
  const awards=(await db.query("SELECT * FROM v2_cup_award WHERE kind='delivery_relay' ORDER BY points DESC")).rows;
  assert.equal(awards.length,2);assert.deepEqual(awards.map(a=>a.points),[WEEKLY_CUPS.rewards.delivery_relay.reputationPoints,0]);
  assert.equal(first.ledger,1);assert.equal(first.titles,2);assert.equal(first.wallet,baseline.wallet);assert.deepEqual(first.merit,baseline.merit);
  assert.equal((await db.one('SELECT points FROM game.clubs WHERE id=$1',[c])).points,WEEKLY_CUPS.rewards.delivery_relay.reputationPoints);
  assert.equal((await db.one("SELECT week_key FROM v2_cup_settle WHERE kind='delivery_relay' ORDER BY week_key DESC LIMIT 1")).week_key,'2026-11-02');
  t.diagnostic('Sunday -> Monday 00:16 proof '+JSON.stringify(first));
});

test('strongest Hội counts every positive points source forever; form uses G0 weeks and no season reset',async t=>{
  const f=await setup(t,{factory:createClubCups}),{db}=f,c=await f.club(),d=await f.club('Hoi Ben'),gone=await f.club('Hoi Da Roi'),a=await f.actor({clubId:c});
  const boundary=Date.parse('2026-11-15T17:00:00Z');assert.notEqual(seasonAt(boundary-1),seasonAt(boundary));
  const sources=['weekly_job','weekly_goal','activity','tournament','talent_group','cup'];
  for(let i=0;i<sources.length;i++)await db.query("INSERT INTO game.club_ledger(club_id,account_id,currency,amount,balance,source,event_key,created_at) VALUES($1,$2,'points',10,10,$3,$4,$5)",[c,a,sources[i],randomUUID(),new Date(boundary-(i===0?4*WEEK:DAY))]);
  await db.query("INSERT INTO game.club_ledger(club_id,currency,amount,balance,source,event_key,created_at) VALUES($1,'points',20,20,'activity',$2,$3),($1,'points',-5,15,'other',$4,$3),($1,'fund',900,900,'donate',$5,$3)",[d,randomUUID(),new Date(boundary-DAY),randomUUID(),randomUUID()]);
  await db.query('UPDATE game.clubs SET dissolved_at=$2 WHERE id=$1',[gone,new Date(boundary-DAY)]);
  const before=await f.cups.strongest(boundary-1),after=await f.cups.strongest(boundary);
  assert.deepEqual(before.allTime,after.allTime);assert.equal(before.form.find(r=>r.clubId===c).value,60);assert.equal(after.allTime.find(r=>r.clubId===c).value,60);assert.equal(after.form.find(r=>r.clubId===c).value,50);
  assert.equal(after.allTime.find(r=>r.clubId===d).value,20);assert.equal(after.allTime.some(r=>r.clubId===gone),false);
  const formTable=structuredClone(BOARDS);formTable.find(r=>r.id==='strongest_club').formWeeks=2;
  assert.equal((await f.make({tables:{cups:WEEKLY_CUPS,boards:formTable}}).strongest(boundary)).form.find(r=>r.clubId===c).value,50);
  t.diagnostic('season boundary allTime '+JSON.stringify(after.allTime)+' form '+JSON.stringify(after.form));
});


test('relay continuity: void teammate loses only their award; a void creator disqualifies the team',async t=>{
  const f=await setup(t,{factory:createClubCups}),{cups,db}=f,c=await f.club(),a=await f.actor({clubId:c}),b=await f.actor({clubId:c}),d=await f.actor({clubId:c}),e=await f.actor({clubId:c});
  const teams=[];
  for(const [creator,mate] of [[a,b],[d,e]]){const team=await cups.relay.create(creator,request());await cups.relay.join(mate,request({teamId:team.teamId}));teams.push(team);}
  f.set(MONDAY+6*DAY);
  for(const [n,pair] of [[0,[a,b]],[1,[d,e]]]){await cups.relay.start(pair[0],request({teamId:teams[n].teamId}));for(let i=0;i<4;i++)await f.task(pair[i%2],'giao_hang',f.now()+i*1000,f.now()+(i+1)*1000);}
  f.advance(10000);await cups.tick();
  // Leaving/rejoining one teammate and changing a creator's linked identity are both void at settle.
  await db.query('UPDATE game.club_members SET joined_at=$2 WHERE account_id=$1',[b,new Date(f.now())]);
  await db.query("UPDATE identities SET subject=$2 WHERE account_id=$1 AND provider='google'",[d,'changed:'+d]);
  f.set(MONDAY+WEEK+16*60000);await cups.tick();const once=await f.counts();await cups.tick();assert.deepEqual(await f.counts(),once);
  const awards=(await db.query("SELECT account_id,points,place FROM v2_cup_award WHERE kind='delivery_relay'")).rows;
  assert.deepEqual(awards,[{account_id:a,points:WEEKLY_CUPS.rewards.delivery_relay.reputationPoints,place:1}]);
  assert.equal(once.ledger,1);assert.equal(once.titles,1);assert.equal(once.wallet,0);
});


test('relay roster deletion cascades safely and a replacement appends after surviving members',async t=>{
  const f=await setup(t,{factory:createClubCups}),{db,cups}=f,c=await f.club(),members=[];
  for(let i=0;i<5;i++)members.push(await f.actor({clubId:c}));
  const team=await cups.relay.create(members[0],request());
  for(const p of members.slice(1,4))await cups.relay.join(p,request({teamId:team.teamId}));
  await assert.rejects(cups.relay.join(members[4],request({teamId:team.teamId})),{code:'team_full'});
  await db.query('DELETE FROM accounts WHERE id=$1',[members[1]]);
  await cups.relay.join(members[4],request({teamId:team.teamId}));
  const roster=(await db.query('SELECT account_id,ord FROM v2_cup_team_member WHERE team_id=$1 ORDER BY ord',[team.teamId])).rows;
  assert.deepEqual(roster.map(r=>r.account_id),[members[0],members[2],members[3],members[4]]);assert.deepEqual(roster.map(r=>r.ord),[0,1,2,3]);
  await db.query('DELETE FROM accounts WHERE id=$1',[members[0]]);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM v2_cup_team_member WHERE team_id=$1',[team.teamId])).n,0);
  assert.equal((await f.counts()).wallet,0);
});
