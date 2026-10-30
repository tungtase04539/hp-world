import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createInteriors} from '../src/game/interiors.js';
import {createQuan} from '../src/game/quan.js';
import {interiorPlaces,ROOM_CAPACITY,ROOM_LEASE} from '../../js/shared/interior.js';

test('public room authority: shared/shard/lease/movement/purchases/erasure; owner-specific indoor shops',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 let time=Date.now();const mall=interiorPlaces().find(p=>p.kind==='mall'),shop=interiorPlaces().find(p=>p.kind==='shop'),ids=[],positions=new Map();
 for(let i=0;i<ROOM_CAPACITY+1;i++){const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;ids.push(id);positions.set(id,{x:mall.x,z:mall.z,at:time});await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,'fixture:'+id]);}
 const svc=createInteriors({db,now:()=>time,position:async id=>positions.get(id),roll:()=>0}),[a,b]=ids;
 await assert.rejects(svc.command(a,{action:'__proto__'}),/bad_request/);await assert.rejects(svc.command(a,{action:'join',location:mall.id,x:0}),/bad_request/);
 positions.set(a,{x:0,z:0,at:time});await assert.rejects(svc.command(a,{action:'join',location:mall.id}),/door_far/);positions.set(a,{x:mall.x,z:mall.z,at:time});
 const joined=await Promise.all(ids.map(id=>svc.command(id,{action:'join',location:mall.id})));
 assert.equal(joined[0].roomId,joined[1].roomId);assert.notEqual(joined[0].roomId,joined.at(-1).roomId);assert.equal(joined.at(-2).people.length,ROOM_CAPACITY);
 await assert.rejects(svc.command(a,{action:'move',x:20,z:7,cell:0}),/bad_move/);
 await svc.command(a,{action:'move',x:2,z:7,cell:1});await svc.command(a,{action:'move',x:2,z:7,cell:2});await svc.command(a,{action:'move',x:2,z:7,cell:3});await assert.rejects(svc.command(a,{action:'play',game:'constructor',requestId:crypto.randomUUID()}),/wrong_zone/);const play={action:'play',game:'claw',requestId:crypto.randomUUID()};const result=await svc.command(a,play);assert.equal(result.won,true);assert.deepEqual(await svc.command(a,play),result);await assert.rejects(svc.command(a,{...play,game:'racing'}),/idempotency_conflict/);
 assert.equal(Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[a])).balance),98000);
 await assert.rejects(svc.command(a,{action:'move',x:2,z:7,cell:1}),/bad_move/);
 for(const cell of [2,1])await svc.command(a,{action:'move',x:2,z:7,cell});await svc.command(a,{action:'buy',item:'supplies',requestId:crypto.randomUUID()});
 assert.equal((await db.one("SELECT quantity FROM game.interior_items WHERE account_id=$1 AND item='supplies'",[a])).quantity,1);
 await assert.rejects(svc.command(a,{action:'move',x:2,z:7,cell:4}),/bad_move/);
 for(const cell of [2,3,4,5])await svc.command(a,{action:'move',x:2,z:7,cell});
 const phoneBuy={action:'buy',item:'phone_case',requestId:crypto.randomUUID()};await svc.command(a,phoneBuy);await svc.command(a,{action:'use',item:'phone_case'});assert.equal((await svc.command(a,{action:'poll'})).phone.phone_case,true);
 await assert.rejects(svc.command(b,{action:'use',item:'phone_case'}),/not_owned/);
 await svc.command(a,{action:'move',x:2,z:7,cell:4});await svc.command(a,{action:'move',x:2,z:7,cell:3});await svc.command(a,{action:'move',x:2,z:7,cell:2});await svc.command(a,{action:'buy',item:'food_banh_da_cua',requestId:crypto.randomUUID()});assert.equal((await db.one("SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id='banh_da_cua'",[a])).quantity,1);
 await svc.command(a,{action:'leave'});assert.deepEqual(await svc.command(a,phoneBuy),{ok:true,item:'phone_case',won:true,price:2000});await assert.rejects(svc.command(a,{action:'poll'}),/not_in_room/);
 time+=ROOM_LEASE+1;await assert.rejects(svc.command(b,{action:'poll'}),/not_in_room/);
 for(const id of [a,b])positions.set(id,{x:shop.x,z:shop.z,at:time});
 const quan=createQuan({db,now:()=>time,position:async id=>positions.get(id)});
 for(const id of [a,b])await quan.command(id,{kind:'open',name:'Quán Nhà Mình',dishId:'che',mode:'indoor',facade:shop.id,requestId:crypto.randomUUID()});
 const qa=await svc.command(a,{action:'join',location:'quan:'+a}),qb=await svc.command(b,{action:'join',location:'quan:'+b});assert.notEqual(qa.roomId,qb.roomId);
 const guest=await svc.command(b,{action:'join',location:'quan:'+a});assert.equal(guest.roomId,qa.roomId);
 await db.query('DELETE FROM accounts WHERE id=$1',[a]);for(const table of ['interior_presence','interior_items','interior_receipts'])assert.equal((await db.one(`SELECT count(*)::int AS n FROM game.${table} WHERE account_id=$1`,[a])).n,0);
});
