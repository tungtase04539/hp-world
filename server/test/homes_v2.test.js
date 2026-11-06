import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createDb} from '../src/db/db.js';
import {migrate,MIGRATIONS_DIR} from '../src/db/migrate.js';
import {createHomes,backfillLegacyApartments,createHomeCostSource} from '../src/game/homes.js';
import {createEconomy} from '../src/game/economy.js';
import {createDailyCosts} from '../src/game/v2/daily_costs.js';
import {register as registerV2} from '../src/game/v2/registry.js';
import {v2bus} from '../src/game/v2/bus.js';
import {homeStarterLayout,homeShortTarget,validLayoutV2} from '../../js/shared/home.js';
const tables=Object.fromEntries(['houses','economy','furniture','needs','shops','fleet'].map(n=>[n,JSON.parse(fs.readFileSync(new URL(`../../content/v2/${n}.json`,import.meta.url),'utf8'))]));
const report=(name,value)=>{if(process.env.G7_EVIDENCE){fs.mkdirSync(process.env.G7_EVIDENCE,{recursive:true});fs.writeFileSync(path.join(process.env.G7_EVIDENCE,name),JSON.stringify(value,null,2)+'\n');}};
// Same opt-in helper as v2_g0b_hooks, copied rather than importing its tests.
async function enableV2(enabled){const stops=[];await registerV2({config:{v2:{enabled}},provide(){},onStop:f=>stops.push(f)},{send(){}});return()=>{for(const f of stops)f();};}
async function setup(t,{legacy=false}={}){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());
 if(legacy){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'g7-migrations-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));for(const f of fs.readdirSync(MIGRATIONS_DIR))if(f.endsWith('.sql')&&!f.startsWith('222_'))fs.copyFileSync(path.join(MIGRATIONS_DIR,f),path.join(dir,f));await migrate(db,{dir});}
 else await migrate(db);
 const off=await enableV2(true);t.after(off);
 let at=Date.UTC(2026,10,6),seconds=600,n=0;
 const homes=createHomes({db,now:()=>at,tables}),old=createHomes({db,now:()=>at,enabled:false});
 async function account(balance=100000000){const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;await db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,$3,$2)',[id,'Nguoi'+(++n),1000+n]);await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,$3,1)",[id,'seed:'+id,balance]);return id;}
 const act=(id,action,args={})=>homes.v2Act(id,{action,requestId:crypto.randomUUID(),...args});
 const wallet=async id=>(await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance;
 const costs=createDailyCosts({db,tables,playtime:{usedTodayS:()=>seconds},now:()=>at});costs.registerSource('home',createHomeCostSource({tables}));
 return {db,homes,old,account,act,wallet,costs,day:n=>{at=Date.UTC(2026,10,6)+n*86400000;},minutes:m=>{seconds=m*60;}};
}
test('G7 Q4 migration and repeated backfill retain old API layouts/access/inventory/wallet',async t=>{
 const {db,old,account}=await setup(t,{legacy:true}),economy=createEconomy({db}),before=[];
 for(let i=0;i<3;i++){const id=await account();await old.state(id);await economy.transact(id,{action:'buy',item:'home_chair',requestId:crypto.randomUUID()});await old.edit(id,{action:'layout',layout:[{item:'home_chair',x:1+i,z:1,rotation:i}],revision:0,requestId:crypto.randomUUID()});await old.edit(id,{action:'settings',access:['friends','club','public'][i],guestLimit:i+1,requestId:crypto.randomUUID()});before.push({id,state:await old.state(id),wallet:(await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[id])).rows,items:(await db.query('SELECT * FROM economy_items WHERE account_id=$1',[id])).rows});}
 const migration=await migrate(db);assert.deepEqual(migration.applied,['222_homes_v2.sql']);
 const after=[];
 for(const b of before){const h=await db.one('SELECT * FROM game.v2_home_owned WHERE account_id=$1',[b.id]),l=await db.one('SELECT * FROM game.v2_home_layout WHERE account_id=$1',[b.id]);assert.equal(h.house_id,'apartment');assert.equal(h.hold,'legacy_free');assert.equal(h.price_paid,0);assert.deepEqual(l.layout,b.state.layout);assert.equal(l.revision,b.state.revision);assert.deepEqual(await old.state(b.id),b.state);assert.deepEqual((await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[b.id])).rows,b.wallet);assert.deepEqual((await db.query('SELECT * FROM economy_items WHERE account_id=$1',[b.id])).rows,b.items);after.push({houseId:h.house_id,hold:h.hold,pricePaid:h.price_paid,layout:l.layout,revision:l.revision,access:b.state.access,guestLimit:b.state.guest_limit});}
 assert.deepEqual(await db.tx(q=>backfillLegacyApartments(q)),{rows:0});assert.deepEqual(await db.tx(q=>backfillLegacyApartments(q)),{rows:0});
 const late=await account();await old.state(late);assert.deepEqual(await db.tx(q=>backfillLegacyApartments(q)),{rows:1});assert.deepEqual(await db.tx(q=>backfillLegacyApartments(q)),{rows:0});
 report('q4.json',{beforeRows:0,legacyRows:before.length,migrationRows:after.length,before:before.map((b,i)=>({account:i+1,layout:b.state.layout,revision:b.state.revision,access:b.state.access,guestLimit:b.state.guest_limit,items:b.items.map(r=>r.item_id),walletRows:b.wallet.length,balance:b.wallet.at(-1).balance})),after,backfillAfterMigration:0,lateBackfill:1,secondBackfill:0,noWalletOrInventoryChanges:true});
});
test('G7 actual G10 runner: played days, room grace, no double debit, rent and owned utilities',async t=>{
 const {db,account,homes,act,wallet,costs,day,minutes}=await setup(t),id=await account(100000),walk=[];
 await act(id,'rent',{houseId:'room'});
 for(let d=0;d<5;d++){day(d);const before=await wallet(id),r=await costs.run(id);assert.deepEqual(await costs.run(id),r);const paid=r.charge.reduce((n,r)=>n+r.amount,0);assert.equal(paid,d<tables.houses.rows.find(r=>r.id==='room').freePlayedDays?0:tables.houses.rows.find(r=>r.id==='room').rentPerPlayedDay);walk.push({day:d,minutes:10,before,holding:'room',charged:paid,short:r.short.length,after:await wallet(id)});}
 day(5);minutes(9);const before=await wallet(id);assert.deepEqual(await costs.run(id),{charge:[],short:[]});assert.equal(await wallet(id),before);walk.push({day:5,minutes:9,before,holding:'room',charged:0,short:0,downgrade:'room',after:await wallet(id)});
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_needs_cost_days WHERE account_id=$1',[id])).n,5);
 minutes(10);day(7);
 for(const [houseId,hold] of [['apartment','rent'],['apartment','buy'],['townhouse','buy']]){const who=await account(),row=tables.houses.rows.find(r=>r.id===houseId);await act(who,hold,{houseId});const before=await wallet(who),r=await costs.run(who);assert.equal(before-await wallet(who),hold==='rent'?row.rentPerPlayedDay:row.utilities);assert.equal(r.short.length,0);assert.deepEqual(await costs.run(who),r);walk.push({day:7,minutes:10,before,holding:houseId,hold,charged:before-await wallet(who),short:r.short.length,downgrade:(await homes.v2State(who)).active,after:await wallet(who)});}
 report('daily_costs.json',walk);
});
test('G7 never-negative rental walk uses full-price G0 fallback; short utilities retain bought homes',async t=>{
 const {db,homes,account,act,wallet,costs,day}=await setup(t),id=await account(20000),walk=[];
 await act(id,'rent',{houseId:'apartment'});
 for(let d=0;d<7;d++){day(d);const state=await homes.v2State(id),before=await wallet(id),r=await costs.run(id),after=await homes.v2State(id);assert.ok(await wallet(id)>=0);if(r.short.length)assert.equal(after.active,homeShortTarget(tables.houses,{houseId:state.active,balance:before}));walk.push({day:d,minutes:10,before,holding:state.active,charged:before-await wallet(id),short:r.short.length,downgrade:after.active,after:await wallet(id)});}
 assert.equal(walk[0].downgrade,'room');assert.ok(walk.some(r=>r.downgrade==='ward_bed'));
 const price=tables.houses.rows.find(r=>r.id==='apartment').buy,owned=await account(price+1);await act(owned,'buy',{houseId:'apartment'});day(10);const rows=(await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[owned])).n;assert.equal((await costs.run(owned)).short.length,1);assert.equal((await homes.v2State(owned)).active,'apartment');assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[owned])).n,rows);
 walk.push({day:10,minutes:10,before:1,holding:'apartment',hold:'buy',charged:0,short:1,downgrade:(await homes.v2State(owned)).active,after:await wallet(owned)});report('never_negative.json',walk);
});
test('G7 home purchases, many owned / one active, free moves, rental ends and post-commit-only bus',async t=>{
 const {db,homes,account,act,wallet}=await setup(t),id=await account(),events=[],off=v2bus.on('v2.home.changed',e=>events.push(e));t.after(off);
 const buy={action:'buy',houseId:'apartment',requestId:crypto.randomUUID()},a=await homes.v2Act(id,buy);assert.deepEqual(await homes.v2Act(id,buy),a);assert.equal(events.length,1);assert.equal(await wallet(id),100000000-tables.houses.rows.find(r=>r.id==='apartment').buy);
 await act(id,'buy',{houseId:'townhouse'});const before=await wallet(id);await act(id,'move_in',{houseId:'apartment'});assert.equal(await wallet(id),before);const s=await homes.v2State(id);assert.equal(s.homes.filter(h=>['buy','legacy_free'].includes(h.hold)).length,2);
 const source=createHomeCostSource({tables});assert.deepEqual(await db.tx(q=>source.holdings(q,id,'2026-11-06')),[{ref:id+':home',id:'apartment',hold:'buy'}]);
 await act(id,'rent',{houseId:'room'});await act(id,'move_in',{houseId:'townhouse'});assert.ok(!(await homes.v2State(id)).homes.some(h=>h.houseId==='room'));
 const poor=await account(0),n=events.length;await assert.rejects(act(poor,'buy',{houseId:'apartment'}),/insufficient_funds/);assert.equal(events.length,n);assert.equal((await db.one("SELECT count(*)::int n FROM game.v2_home_owned WHERE account_id=$1 AND house_id='apartment'",[poor])).n,0);assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='house_buy'",[poor])).n,0);
 // No lot dependency may be queried: independent private accounts buy the same level.
 const other=await account();await act(other,'buy',{houseId:'apartment'});assert.equal((await homes.v2State(other)).homesExclusive,false);
});
test('G7 furniture 2M debit, quantity preflight before SQL, receipts, duplicates and revision/caps',async t=>{
 const {db,homes,account,act}=await setup(t),id=await account();await act(id,'buy',{houseId:'apartment'});
 const b={action:'buy_furniture',item:'tivi_lon',qty:1,requestId:crypto.randomUUID()},out=await homes.v2Act(id,b);assert.deepEqual(await homes.v2Act(id,b),out);
 assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='furniture_buy'",[id])).n,1);
 assert.equal((await db.one("SELECT amount FROM wallet_ledger WHERE account_id=$1 AND source='furniture_buy'",[id])).amount,-tables.furniture.rows.find(r=>r.id==='tivi_lon').price);
 let sql=0;const spy=createHomes({db:{...db,tx(...args){sql++;return db.tx(...args);}},tables});await assert.rejects(spy.v2Act(id,{...b,qty:2,requestId:crypto.randomUUID()}),/qty_over_limit/);assert.equal(sql,0);
 await assert.rejects(homes.v2Act(id,{...b,item:'home_chair'}),/idempotency_conflict/);
 await act(id,'buy_furniture',{item:'home_chair',qty:5});let s=await homes.v2State(id);const layout=Array.from({length:5},(_,i)=>({item:'home_chair',x:i+1,z:2,rotation:0}));
 await act(id,'layout',{houseId:'apartment',layout,revision:s.activeHome.revision});s=await homes.v2State(id);
 await assert.rejects(act(id,'layout',{houseId:'apartment',layout:[...layout,{item:'home_chair',x:6,z:2,rotation:0}],revision:s.activeHome.revision}),/bad_layout/);
 await assert.rejects(act(id,'layout',{houseId:'apartment',layout:[],revision:s.activeHome.revision-1}),/revision_conflict/);
 await assert.rejects(act(id,'layout',{houseId:'apartment',layout:[{item:'home_chair',x:0,z:0,rotation:0}],revision:s.activeHome.revision}),/bad_layout/);
 const room=await account();await act(room,'rent',{houseId:'room'});await assert.rejects(act(room,'buy_furniture',{item:'tivi_lon',qty:1}),/home_level_required/);
 assert.deepEqual(homeStarterLayout(tables.furniture,'apartment').map(r=>r.item),['home_sofa','home_table','giuong_go_don','tu_ao_2','den_tha_den']);
});
test('G7 erasure clears every v2 home table and new ward users are never grandfathered by G21',async t=>{
 const {db,homes,account,act}=await setup(t),id=await account();await homes.v2State(id);assert.deepEqual(await db.tx(q=>backfillLegacyApartments(q)),{rows:0});
 await act(id,'rent',{houseId:'room'});await homes.room(id,{action:'join'});await db.tx(q=>homes.erase(q,id));
 const names=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='game' AND tablename LIKE 'v2_home_%'")).rows.map(r=>r.tablename);
 for(const name of names)assert.equal((await db.one(`SELECT count(*)::int n FROM game.${name} WHERE account_id=$1`,[id])).n,0,name);
});

test('G7 all access modes × owner/friend/club/invited/blocked/stranger match legacy admissions',async t=>{
 const {db,old,homes,account,act}=await setup(t),ids=[];for(let i=0;i<6;i++)ids.push(await account());const [owner,friend,mate,invited,blocked,stranger]=ids;
 await old.state(owner);await homes.v2State(owner);
 await db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,1,'code'),($2,$1,1,'code')",[owner,friend]);
 const club=crypto.randomUUID();await db.query("INSERT INTO game.clubs(id,name,badge) VALUES($1,'Hội Cảng','{}')",[club]);await db.query("INSERT INTO game.club_members(account_id,club_id,role) VALUES($1,$2,'leader'),($3,$2,'member')",[owner,club,mate]);
 await db.query("INSERT INTO game.home_invites(owner_id,target_id,expires_at) VALUES($1,$2,'infinity')",[owner,invited]);await db.query("INSERT INTO game.home_blocks(owner_id,target_id,expires_at) VALUES($1,$2,'infinity')",[owner,blocked]);
 const matrix=[];
 const join=async(service,id)=>{try{await service.room(id,{action:'join',target:owner});return 'admit';}catch(e){return e.message;}finally{if(id!==owner)await service.room(id,{action:'leave'});}};
 for(const access of ['friends','club','public','locked']){
  await old.edit(owner,{action:'settings',access,guestLimit:8,requestId:crypto.randomUUID()});await old.room(owner,{action:'join'});
  const legacy=[];for(const id of ids)legacy.push(await join(old,id));await homes.room(owner,{action:'join'});
  const current=[];for(const id of ids)current.push(await join(homes,id));assert.deepEqual(current,legacy,access);matrix.push({access,roles:['owner','friend','club','invited','blocked','stranger'],legacy,v2:current});
 }
 await act(owner,'rent',{houseId:'room'});await homes.edit(owner,{action:'settings',access:'public',guestLimit:0,requestId:crypto.randomUUID()});await homes.room(owner,{action:'join'});await assert.rejects(homes.room(stranger,{action:'join',target:owner}),/home_full/);
 await act(owner,'buy',{houseId:'townhouse'});await homes.edit(owner,{action:'settings',access:'public',guestLimit:tables.houses.rows.find(r=>r.id==='townhouse').guests,requestId:crypto.randomUUID()});await homes.room(owner,{action:'join'});
 for(let i=0;i<tables.houses.rows.find(r=>r.id==='townhouse').guests;i++){const who=await account();await homes.room(who,{action:'join',target:owner});}
 const extra=await account();await assert.rejects(homes.room(extra,{action:'join',target:owner}),/home_full/);report('access_matrix.json',matrix);
});
test('G7 private instancing never calls a G0 lot path (SQL and table-access spies)',async t=>{
 const {db,account}=await setup(t),queries=[];let lotCalls=0;
 const shops=new Proxy(tables.shops,{get(target,key){if(['lots','queue','cart'].includes(key)){lotCalls++;throw Error('lot_path_called');}return target[key];}});
 const spyDb={...db,tx:fn=>db.tx(q=>fn({...q,query(sql,...args){queries.push(sql);return q.query(sql,...args);},one(sql,...args){queries.push(sql);return q.one(sql,...args);}}))};
 const service=createHomes({db:spyDb,tables:{...tables,shops}});
 for(let i=0;i<2;i++){const id=await account();await service.v2Act(id,{action:'buy',houseId:'apartment',requestId:crypto.randomUUID()});}
 assert.equal(lotCalls,0);assert.ok(queries.length);assert.ok(!queries.some(sql=>/\b(?:lots|lot_queue|v2_lot\w*)\b/.test(sql)));
});
test('G7 authority movement uses D3 seats and staircase adjacency on each private townhouse floor',async t=>{
 const {homes,account,act}=await setup(t),id=await account();await act(id,'buy',{houseId:'townhouse'});
 await act(id,'buy_furniture',{item:'home_chair',qty:1});let s=await homes.v2State(id);
 await act(id,'layout',{houseId:'townhouse',layout:[{item:'home_chair',x:1,z:0,rotation:0,cell:'nhapho_t1'}],revision:s.activeHome.revision});
 let room=await homes.room(id,{action:'join'});assert.equal(room.cell,'nhapho_t1');
 room=await homes.room(id,{action:'move',x:1,z:0});assert.equal(room.people[0].seat,'nhapho_t1:0:0');
 await assert.rejects(homes.room(id,{action:'move',cell:'nhapho_t2'}),/bad_cell/);
 for(const x of [4,7,10])room=await homes.room(id,{action:'move',x,z:0});
 room=await homes.room(id,{action:'move',cell:'nhapho_t2'});assert.equal(room.cell,'nhapho_t2');assert.ok(room.people.every(p=>p.cell==='nhapho_t2'));
 room=await homes.room(id,{action:'move',x:13,z:1});room=await homes.room(id,{action:'move',cell:'nhapho_roof'});assert.equal(room.cell,'nhapho_roof');
 room=await homes.room(id,{action:'move',cell:'nhapho_t2'});assert.equal(room.cell,'nhapho_t2');
 await assert.rejects(homes.room(id,{action:'move',x:14,z:1}),/bad_position/);
});
test('G7 authority applies table slot/photo/collection caps to actual D3 furniture and starter grants only once',async t=>{
 const {db,homes,account,act}=await setup(t),id=await account();
 const layout=async(houseId,items)=>{const s=await homes.v2State(id),home=s.homes.find(h=>h.houseId===houseId);return act(id,'layout',{houseId,layout:items,revision:home.revision});};
 await act(id,'rent',{houseId:'room'});const first=(await homes.v2State(id)).ownedQty;await act(id,'move_out_rental');await act(id,'rent',{houseId:'room'});assert.deepEqual((await homes.v2State(id)).ownedQty,first);
 await act(id,'buy_furniture',{item:'home_chair',qty:80});
 for(const houseId of ['room','apartment','townhouse']){
  if(houseId!=='room')await act(id,'buy',{houseId});
  const cap=tables.houses.rows.find(h=>h.id===houseId).slots,loose=structuredClone(tables.houses);loose.rows.find(h=>h.id===houseId).slots++;
  const placements=[];
  for(const cell of Object.values(tables.furniture.cells).filter(c=>c.houseId===houseId))for(let z=0;z<cell.grid.d;z++)for(let x=0;x<cell.grid.w;x++){
   const p={item:'home_chair',x,z,rotation:0,...(houseId==='townhouse'?{cell:cell.id}:{})};
   if(placements.length<cap+1&&validLayoutV2(loose,tables.furniture,houseId,[...placements,p],{home_chair:cap+1}))placements.push(p);
  }
  assert.equal(placements.length,cap+1);await layout(houseId,placements.slice(0,cap));
  if(houseId==='townhouse')await act(id,'buy_furniture',{item:'home_chair',qty:1});
  await assert.rejects(layout(houseId,placements),/bad_layout/);
 }
 await act(id,'move_in',{houseId:'apartment'});await act(id,'buy_furniture',{item:'tu_trung_10',qty:2});
 await layout('apartment',[{item:'tu_trung_10',x:1,z:2,rotation:0}]);await assert.rejects(layout('apartment',[{item:'tu_trung_10',x:1,z:2,rotation:0},{item:'tu_trung_10',x:3,z:2,rotation:0}]),/bad_layout/);
 await act(id,'move_in',{houseId:'townhouse'});for(let i=0;i<2;i++)await act(id,'buy_furniture',{item:'tu_trung_30',qty:1});
 const cabinet=cell=>({item:'tu_trung_30',x:1,z:2,rotation:0,cell});await layout('townhouse',[cabinet('nhapho_t1')]);await assert.rejects(layout('townhouse',[cabinet('nhapho_t1'),cabinet('nhapho_t2')]),/bad_layout/);
 await act(id,'rent',{houseId:'room'});await act(id,'buy_furniture',{item:'khung_ban_go',qty:1});await act(id,'buy_furniture',{item:'home_table',qty:1});
 const s=await homes.v2State(id),starter=[{item:'home_table',x:1,z:1,rotation:0}],host=0;
 assert.ok(host>=0);const photoLayout=[...starter,{item:'khung_ban_go',host,slot:0}],loose=structuredClone(tables.houses);loose.rows.find(h=>h.id==='room').photos++;
 assert.ok(validLayoutV2(loose,tables.furniture,'room',photoLayout,s.ownedQty));await assert.rejects(layout('room',photoLayout),/bad_layout/);
 assert.equal((await db.one('SELECT count(*)::int n FROM game.v2_home_starters WHERE account_id=$1 AND house_id=$2',[id,'room'])).n,1);
});
