import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createHomes } from '../src/game/homes.js';
import { createEconomy } from '../src/game/economy.js';
import { FURNITURE,validLayout } from '../../js/shared/home.js';
async function setup(t){const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);const ids=[];
  for(let i=0;i<11;i++){const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;ids.push(id);await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,$3,$2)",[id,'Nguoi'+i,i+1000]);await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1000000,1000000,1)",[id,id]);}
  const homes=createHomes({db}),economy=createEconomy({db});const edit=(id,action,args={})=>homes.edit(id,{action,...args,requestId:crypto.randomUUID()});return {db,ids,homes,economy,edit};}
test('one unlimited home per account, D1 purchase receipt/ledger, persisted layout, ownership and revision',async t=>{
  const {db,ids,homes,economy,edit}=await setup(t);const id=ids[0];
  for(const who of ids)await homes.state(who);await homes.state(id);assert.equal((await db.one('SELECT count(*)::int n FROM game.homes')).n,11);
  const layout=[{item:'home_chair',x:1,z:1,rotation:0}];await assert.rejects(edit(id,'layout',{revision:0,layout}),/bad_layout/);
  const buy={action:'buy',item:'home_chair',requestId:crypto.randomUUID()};const a=await economy.transact(id,buy);assert.equal(a.balance,982000);assert.deepEqual(await economy.transact(id,buy),a);
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='economy_buy'",[id])).n,1);
  const b={action:'layout',revision:0,layout,requestId:crypto.randomUUID()};await homes.edit(id,b);assert.deepEqual(await homes.edit(id,b),{ok:true,revision:1});
  await assert.rejects(homes.edit(id,{...b,layout:[{...layout[0],x:2}]}),/idempotency_conflict/);
  assert.deepEqual((await createHomes({db}).state(id)).layout,layout);await assert.rejects(edit(id,'layout',{revision:0,layout:[]}),/revision_conflict/);
  await edit(id,'layout',{revision:1,layout:[]});assert.deepEqual((await homes.state(id)).items,['home_chair']);
});
test('permissions, friendship, invitation, capacity serialized across services, host departure and blocking',async t=>{
  const {db,ids,homes,edit}=await setup(t);const [host,guest,stranger]=ids;
  await homes.room(host,{action:'join'});await assert.rejects(homes.room(guest,{action:'join',target:host}),/home_private/);
  await db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,1,'code'),($2,$1,1,'code')",[host,guest]);
  let r=await homes.room(guest,{action:'join',friendNo:1});assert.equal(r.owner,host);assert.equal(r.people.length,2);
  await edit(host,'settings',{access:'locked',guestLimit:1});await assert.rejects(homes.room(guest,{action:'poll'}),/not_in_home/);
  await edit(host,'settings',{access:'public',guestLimit:1});const other=createHomes({db});
  const joined=await Promise.allSettled([homes.room(guest,{action:'join',target:host}),other.room(stranger,{action:'join',target:host})]);assert.equal(joined.filter(x=>x.status==='fulfilled').length,1);
  await edit(host,'block',{target:guest});await assert.rejects(homes.room(guest,{action:'join',target:host}),/home_private/);
  await edit(host,'unblock',{target:guest});await homes.room(stranger,{action:'leave'});await homes.room(guest,{action:'join',target:host});
  await edit(host,'kick',{target:guest});await assert.rejects(homes.room(guest,{action:'join',target:host}),/home_private/);
  await edit(host,'unblock',{target:guest});await edit(host,'settings',{access:'club',guestLimit:2});await assert.rejects(homes.room(guest,{action:'join',target:host}),/home_private/);
  await edit(host,'invite',{friendNo:1});assert.equal((await homes.state(guest)).invites[0].owner_id,host);await homes.room(guest,{action:'join',target:host});
  await homes.room(host,{action:'leave'});await assert.rejects(homes.room(guest,{action:'poll'}),/host_offline/);
});
test('seats exclusive, movement checked, settings cannot bypass max, erasure and expiry',async t=>{
  const {db,ids,homes,economy,edit}=await setup(t);const [host,guest]=ids;
  await economy.transact(host,{action:'buy',item:'home_chair',requestId:crypto.randomUUID()});
  await edit(host,'layout',{revision:0,layout:[{item:'home_chair',x:1,z:1,rotation:0}]});
  await edit(host,'settings',{access:'public',guestLimit:8});await homes.room(host,{action:'join'});await homes.room(guest,{action:'join',target:host});
  const sat=await homes.room(host,{action:'move',x:1,z:1});assert.equal(sat.people.find(p=>p.account_id===host).seat,'home_chair');
  await assert.rejects(homes.room(guest,{action:'move',x:1,z:1}),/seat_taken/);await assert.rejects(homes.room(guest,{action:'move',x:11,z:9}),/too_far/);
  await edit(host,'layout',{revision:2,layout:[]});assert.ok((await homes.room(host,{action:'poll'})).people.every(p=>p.seat===null),'moving or storing furniture stands residents up without ejecting them');
  await assert.rejects(edit(host,'settings',{access:'public',guestLimit:9}),/bad_settings/);
  await db.query("UPDATE game.home_presence SET expires_at=now()-interval '1 second' WHERE account_id=$1",[host]);await assert.rejects(homes.room(guest,{action:'poll'}),/host_offline/);
  await db.tx(q=>homes.erase(q,host));assert.equal((await db.one('SELECT count(*)::int n FROM game.home_presence')).n,0);
});
test('grid validates rotations, overlap, finite integers, entrance, unique pieces',()=>{
  const owned=FURNITURE.map(i=>i.id),p={item:'home_sofa',x:10,z:6,rotation:1};assert.ok(validLayout([p],owned));assert.ok(!validLayout([{...p,rotation:0}],owned));
  for(const layout of [[{...p,x:NaN}],[p,p],[{...p,x:0,z:0}],[{...p,rotation:4}],[{...p,item:'forged'}]])assert.equal(validLayout(layout,owned),false);
});
test('eight guest slots serialize across independent services without limiting anybody else’s own home',async t=>{
  const {db,ids,homes,edit}=await setup(t);const host=ids[0];await edit(host,'settings',{access:'public',guestLimit:8});await homes.room(host,{action:'join'});
  const results=await Promise.allSettled(ids.slice(1).map(id=>createHomes({db}).room(id,{action:'join',target:host})));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,8);assert.equal(results.filter(r=>r.status==='rejected'&&r.reason.message==='home_full').length,2);
  assert.equal((await homes.room(host,{action:'join'})).people.length,9,'owner retains access at the guest cap');
  const refused=ids.slice(1).filter((id,i)=>results[i].status==='rejected');for(const id of refused)assert.equal((await homes.room(id,{action:'join'})).owner,id,'a full friend room never blocks creating your own apartment');
});
test('runner owns all home tables in game and enables forced server-only RLS',async t=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
  await db.exec('CREATE SCHEMA game; SET search_path TO game; CREATE ROLE hp_game; CREATE ROLE anon; CREATE ROLE authenticated;');
  // PGlite adapter uses the same security hook as a remote game-schema migration.
  db.schema='game';await migrate(db);await migrate(db);
  const tables=(await db.query("SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='game' AND (relname='homes' OR relname LIKE 'home_%') AND relkind='r'")).rows;
  assert.equal(tables.length,5);assert.ok(tables.every(t=>t.relrowsecurity&&t.relforcerowsecurity));
  assert.equal((await db.one("SELECT count(*)::int n FROM pg_policies WHERE schemaname='game' AND (tablename='homes' OR tablename LIKE 'home_%') AND roles=ARRAY['hp_game']::name[]")).n,5);
  for(const role of ['anon','authenticated']){await db.exec(`SET ROLE ${role}`);await assert.rejects(db.query('SELECT * FROM game.homes'),/permission denied/);await assert.rejects(db.query("INSERT INTO game.homes(account_id) VALUES('00000000-0000-4000-8000-000000000000')"),/permission denied/);await db.exec('RESET ROLE');}
  await db.exec('SET ROLE hp_game');assert.equal((await db.one('SELECT count(*)::int n FROM game.homes')).n,0);await db.exec('RESET ROLE');
});


test('private home chat evidence belongs only to the frozen audience, never street bystanders',async t=>{
  const {createChat}=await import('../src/chat/index.js');
  const {CHANNEL}=await import('../../js/shared/protocol.js');
  const {db,ids,homes,edit}=await setup(t);const [host,visitor,...outsiders]=ids;
  const chat=createChat({db});
  const session=id=>({accountId:id,displayName:'Nguoi',channel:1,x:0,z:0,playSeconds:4000});
  await homes.room(host,{action:'join'});
  await edit(host,'settings',{access:'public',guestLimit:8});
  await homes.room(visitor,{action:'join',target:host});
  const staleStreet=await chat.handle({...session(host),entity:{homeUntil:Date.now()+15000}},CHANNEL.SAY,'Tin tu giao dien pho cu');
  assert.equal(staleStreet.ok,false);assert.equal(staleStreet.reason,'channel');
  const audience=[host,visitor];
  const sent=await chat.handle(session(host),CHANNEL.SAY,'Toi dang sap xep sach trong nha',{home:{owner:host,recipients:audience}});
  assert.equal(sent.ok,true);audience.push(outsiders[0]); // caller mutation cannot change the snapshot
  assert.deepEqual(chat.recent(),[]);
  await chat.flush();
  assert.equal((await db.one('SELECT count(*)::int n FROM chat_log')).n,0,'no audience metadata lost through street persistence');
  for(let i=0;i<3;i++){
    const who=outsiders[i];
    assert.deepEqual(await chat.context(host,sent.ref,who,1),[],'guessed private ref exposes no context');
    assert.equal((await chat.report(session(who),host,0,i===0?sent.ref:0)).ok,true);
  }
  const rows=(await db.query("SELECT evidence,counts,context FROM reports WHERE source='player'")).rows;
  assert.equal(rows.length,3);
  for(const r of rows){assert.equal(r.evidence,false);assert.equal(r.counts,false);assert.deepEqual(r.context,[]);}
  assert.equal(chat.isMuted(host),false);
  assert.equal((await chat.context(host,0,visitor,1)).length,1,'no-ref reports by recipients keep private context');
  const street=await chat.handle(session(outsiders[4]),CHANNEL.SAY,'Toi dang di dao tren pho');
  assert.equal(street.ok,true);
  assert.ok(!(await chat.context(host,street.ref,visitor,1)).some(l=>l.ref===sent.ref),'street context excludes even a known private line');
  // The original recipient can still report after leaving; later visitors in another room cannot.
  await homes.room(visitor,{action:'leave'});
  assert.equal((await chat.context(host,sent.ref,visitor,1))[0].text,'Toi dang sap xep sach trong nha');
  assert.equal((await chat.report(session(visitor),host,0,0)).ok,true);
  const valid=await db.one('SELECT evidence,counts,context FROM reports WHERE reporter_id=$1',[visitor]);
  assert.equal(valid.evidence,true);assert.equal(valid.counts,true);assert.equal(valid.context.length,1);
  const other=outsiders[3];await homes.room(other,{action:'join'});
  assert.deepEqual(await chat.context(host,0,other,1),[]);
  await chat.sanction({accountId:other,kind:'shadow',ms:60000});
  const shadow=await chat.handle(session(other),CHANNEL.SAY,'Toi dang doc sach',{home:{owner:other,recipients:[other,visitor]}});
  assert.equal(shadow.ok,true);assert.equal(shadow.shadow,true);
  assert.deepEqual(await chat.context(other,shadow.ref,visitor,1),[],'shadow audience is sender only');

});
