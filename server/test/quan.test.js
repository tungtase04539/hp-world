import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createQuan} from '../src/game/quan.js';
import {QUAN_LEASE_MS} from '../src/game/quan.js';
import {cleanQuanName,inQuanZone,QUAN_DAILY_CAP} from '../../js/shared/quan.js';
import {listMigrations} from '../src/db/migrate.js';
import {mkdtempSync,writeFileSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('quán: vị trí, sổ cái, giới hạn và phát lại cùng mã',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const ids=[];for(const name of ['A','B']){const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;ids.push(id);await db.query("INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1234,$3)",[id,name,name+'#1234']);await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,'fixture:'+id]);}
 let clock=Date.UTC(2026,9,25,8),where=new Map(ids.map((id,i)=>[id,{x:-1060+i,z:210+i*5,at:clock}]));
 const svc=createQuan({db,now:()=>clock,position:async id=>where.get(id)}),[a,b]=ids;
 const cmd=(kind,extra={})=>({requestId:crypto.randomUUID(),kind,...extra});
 assert.equal(cleanQuanName('Starbucks'),null);assert.equal(cleanQuanName('Quán địt'),null);assert.equal(cleanQuanName('Quán đ i t'),null);assert.equal(cleanQuanName('Các món ngon'),'Các món ngon');assert.equal(cleanQuanName('Đi Tiếp'),'Đi Tiếp');assert.equal(inQuanZone(-1060,210),true);assert.equal(inQuanZone(-1060,200),false);
 await assert.rejects(svc.command(a,cmd('open',{name:'Quán Nhà Mình',dishId:'che',x:0})),/bad_request/);
 const open=cmd('open',{name:'Quán Nhà Mình',dishId:'che'});await svc.command(a,open);await svc.command(a,open);
 await assert.rejects(svc.command(a,{...open,name:'Quán Khác'}),/idempotency_conflict/);
 await svc.command(b,cmd('open',{name:'Gánh Bên Chợ',dishId:'banh_mi_cay'}));
 const ing=cmd('ingredients',{quantity:5});await svc.command(a,ing);await svc.command(a,ing);
 await svc.command(a,cmd('cook',{quantity:3}));
 await assert.rejects(svc.command(b,cmd('buy',{sellerId:a,quantity:1,price:1})),/bad_request/);
 const buy=cmd('buy',{sellerId:a,quantity:1});const replays=await Promise.all(Array.from({length:4},()=>svc.command(b,buy)));assert.ok(replays.every(r=>r.cost===2500));await svc.command(b,buy);
 assert.equal((await svc.state(a)).stall.stock,2);assert.equal((await svc.state(b)).food[0].quantity,1);
 assert.equal(Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[b])).balance),97500);
 await svc.command(b,cmd('eat',{dishId:'che'}));
 await assert.rejects(svc.command(b,cmd('eat',{dishId:'che'})),/no_food/);
 const npc=cmd('npc');await svc.command(a,npc);await svc.command(a,npc);
 await assert.rejects(svc.command(a,cmd('npc')),/npc_wait/);
 await svc.command(a,cmd('take'));assert.equal((await svc.state(a)).food[0].quantity,1);
 assert.equal(Number((await db.one('SELECT earned FROM player_quan_daily WHERE account_id=$1',[a])).earned),4300);
 assert.equal((await db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source LIKE 'quan_%' AND account_id=$1",[a])).n,3);
 await db.query('UPDATE player_quan SET stock=1,last_npc_at=NULL WHERE account_id=$1',[a]);
 await db.query('UPDATE player_quan_daily SET earned=$2 WHERE account_id=$1',[a,QUAN_DAILY_CAP]);
 await assert.rejects(svc.command(a,cmd('npc')),/daily_cap/);
 await assert.rejects(svc.command(b,cmd('buy',{sellerId:a,quantity:1})),/daily_cap/);
 // Distinct concurrent player purchases have no NPC cooldown to mask the cap check.
 await db.query('UPDATE player_quan_daily SET earned=$2 WHERE account_id=$1',[a,QUAN_DAILY_CAP-2500]);
 await db.query('UPDATE player_quan SET stock=2 WHERE account_id=$1',[a]);
 const sales=await Promise.allSettled([1,2].map(()=>svc.command(b,cmd('buy',{sellerId:a,quantity:1}))));
 assert.equal(sales.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(sales.find(r=>r.status==='rejected').reason.message,'daily_cap');
 assert.equal((await svc.state(a)).stall.stock,1);
 assert.equal(Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[b])).balance),95000);
 // Exact new cap, receipt replay and close/reopen must share the same day budget.
 await db.query('UPDATE player_quan_daily SET earned=$2 WHERE account_id=$1',[a,QUAN_DAILY_CAP-1800]);
 await db.query('UPDATE player_quan SET stock=2,last_npc_at=NULL WHERE account_id=$1',[a]);
 const contenders=[cmd('npc'),cmd('npc')];
 const attempts=await Promise.allSettled(contenders.map(c=>svc.command(a,c)));
 assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
 const edge=contenders[attempts.findIndex(r=>r.status==='fulfilled')];await svc.command(a,edge);
 assert.equal(Number((await db.one('SELECT earned FROM player_quan_daily WHERE account_id=$1',[a])).earned),QUAN_DAILY_CAP);
 await svc.command(a,cmd('close'));await svc.command(a,cmd('open',{name:'Quán Nhà Mình',dishId:'che'}));
 clock+=30000;where.set(a,{...where.get(a),at:clock});where.set(b,{...where.get(b),at:clock});
 await assert.rejects(svc.command(a,cmd('npc')),/daily_cap/);
 await assert.rejects(svc.command(b,cmd('buy',{sellerId:a,quantity:1})),/daily_cap/);
 // Existing 30k days are not rewritten; new sales stop and old receipts remain replayable.
 await db.query('UPDATE player_quan_daily SET earned=30000 WHERE account_id=$1',[a]);
 assert.equal((await svc.command(a,edge)).earned,1800);
 await assert.rejects(svc.command(a,cmd('npc')),/daily_cap/);
 clock=Date.UTC(2026,9,25,17);where.set(a,{...where.get(a),at:clock});
 await svc.command(a,cmd('open',{name:'Quán Nhà Mình',dishId:'che'}));
 await svc.command(a,cmd('npc'));
 assert.equal((await svc.state(a)).dailyEarned,1800);
 where.set(b,{...where.get(b),at:clock});
 await db.query('UPDATE wallet_ledger SET balance=0 WHERE id=(SELECT max(id) FROM wallet_ledger WHERE account_id=$1)',[b]);
 await assert.rejects(svc.command(b,cmd('ingredients',{quantity:1})),/insufficient_funds/);
 where.set(a,{x:-1060,z:200,at:clock});
 await assert.rejects(svc.command(a,cmd('open',{name:'Quán Nhà Mình',dishId:'che'})),/place_invalid/);
 await db.query('DELETE FROM accounts WHERE id=$1',[a]);
 for(const table of ['player_quan','player_quan_daily','player_quan_food','player_quan_receipts'])assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${table} WHERE account_id=$1`,[a])).n,0);
});

test('quán claims GROUP pending returns from game schema once with a public-schema inventory',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,clock=Date.UTC(2026,9,27,8);
 const svc=createQuan({db,now:()=>clock,position:async()=>({x:-1060.25,z:207.5,at:clock})});
 const cmd={kind:'open',name:'Gánh Bên Chợ',dishId:'che',requestId:crypto.randomUUID()};
 await svc.command(id,cmd);
 const pending=[{itemId:'ingredient_test',qty:4}];
 await db.query("INSERT INTO game.talent_group_inventory_reservations(account_id,reservation_id,items,state,created_at,pending_items) VALUES($1,'return-test',$2,'released',$3,$2)",[id,JSON.stringify(pending),clock]);
 await db.query('UPDATE player_quan SET ingredients=78 WHERE account_id=$1',[id]);
 const close={kind:'close',requestId:crypto.randomUUID()};await svc.command(id,close);await svc.command(id,close);
 assert.equal((await db.one('SELECT ingredients FROM player_quan WHERE account_id=$1',[id])).ingredients,80);
 assert.deepEqual((await db.one("SELECT pending_items FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id='return-test'",[id])).pending_items,[{itemId:'ingredient_test',qty:2}]);
 await db.query('UPDATE player_quan SET ingredients=78 WHERE account_id=$1',[id]);
 await svc.command(id,{...cmd,requestId:crypto.randomUUID()});
 assert.equal((await db.one('SELECT ingredients FROM player_quan WHERE account_id=$1',[id])).ingredients,80);
 assert.deepEqual((await db.one("SELECT pending_items FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id='return-test'",[id])).pending_items,[]);
});

test('quán 151 coexists with home migration 150',()=>{
 const dir=mkdtempSync(join(tmpdir(),'quan-migrations-'));
 try{
  writeFileSync(join(dir,'150_homes.sql'),'SELECT 1;');
  copyFileSync(new URL('../src/db/migrations/151_player_quan.sql',import.meta.url),join(dir,'151_player_quan.sql'));
  assert.deepEqual(listMigrations(dir).map(m=>m.version),[150,151]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('quán hết lease trả chỗ, giữ hàng; requestId chữ hoa bị từ chối trước sổ cái',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const ids=[];for(let i=0;i<2;i++)ids.push((await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id);
 let clock=Date.UTC(2026,9,25,8);const [seller,buyer]=ids;
 const where=new Map(ids.map(id=>[id,{x:-1060.25,z:207.5,at:clock}]));
 const svc=createQuan({db,now:()=>clock,position:async id=>where.get(id)});
 const cmd=(kind,extra={})=>({kind,requestId:crypto.randomUUID(),...extra});
 await svc.command(seller,cmd('open',{name:'Gánh Bên Chợ',dishId:'che'}));
 await assert.rejects(svc.command(buyer,cmd('open',{name:'Quán Bên Cạnh',dishId:'che'})),/too_crowded/);
 await assert.rejects(svc.command(seller,cmd('ingredients',{quantity:1,requestId:'ABCDEFGH'})),e=>e.message==='bad_request'&&e.status===400);
 await db.query('UPDATE player_quan SET ingredients=3,stock=2 WHERE account_id=$1',[seller]);
 clock+=30_000;where.set(seller,{x:-1060.25,z:207.5,at:clock});await svc.state(seller);
 clock+=31_000;where.set(buyer,{x:-1060.25,z:207.5,at:clock});
 await assert.rejects(svc.command(buyer,cmd('open',{name:'Quán Bên Cạnh',dishId:'che'})),/too_crowded/);
 clock+=QUAN_LEASE_MS+1;where.set(buyer,{x:-1060.25,z:207.5,at:clock});
 assert.equal((await svc.state(buyer)).nearby.length,0);
 await svc.command(buyer,cmd('open',{name:'Quán Bên Cạnh',dishId:'che'}));
 await assert.rejects(svc.command(buyer,cmd('buy',{sellerId:seller,quantity:1})),/stall_far/);
 assert.equal((await svc.state(seller)).stall.open,false);
 const saved=await db.one('SELECT ingredients,stock FROM player_quan WHERE account_id=$1',[seller]);
 assert.equal(saved.ingredients,3);assert.equal(saved.stock,2);
 await svc.command(buyer,cmd('close'));
 where.set(seller,{x:-1060.25,z:207.5,at:clock});
 await svc.command(seller,cmd('open',{name:'Gánh Bên Chợ',dishId:'che'}));
 assert.equal((await svc.state(seller)).stall.stock,2);
});
