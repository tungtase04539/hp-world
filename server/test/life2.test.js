import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createLife2} from '../src/game/life2.js';
import {FISH,FISH_DAILY_CAP,FISHING_SPOTS} from '../../js/shared/life2.js';
test('riverbank position, minigame timing, fish inventory, ledger cap and replay',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,'fixture:'+id]);
 let pos={x:-1056,z:210,age:0,mode:0},clock=Date.now();const svc=createLife2({db,position:()=>pos,now:()=>clock});
 const cmd=(action,item,requestId=crypto.randomUUID())=>({action,item,requestId});
 const rod=cmd('buy','life2_rod');assert.deepEqual(await svc.command(id,rod),await svc.command(id,rod));
 await assert.rejects(svc.command(id,{...rod,item:'life2_bait'}),/idempotency_conflict/);
 await svc.command(id,cmd('buy','life2_bait'));
 pos={...FISHING_SPOTS[0],age:0,mode:0};
 assert.deepEqual(await svc.command(id,rod),{action:'buy',item:'life2_rod'}); // replay works away from market
 const cast=await svc.command(id,cmd('cast',FISHING_SPOTS[0].id));
 assert.equal((await svc.command(id,cmd('reel',FISHING_SPOTS[0].id))).caught,false); // early reel spends cast
 const second=await svc.command(id,cmd('cast',FISHING_SPOTS[0].id));clock=Date.parse(second.biteAt)+100;
 const reel=cmd('reel',FISHING_SPOTS[0].id),result=await svc.command(id,reel);
 assert.equal(result.caught,true);assert.ok(FISH.some(f=>f.id===result.fishId));
 assert.deepEqual(await svc.command(id,reel),result);
 pos={x:-1056,z:210,age:0,mode:0};
 const sold=cmd('sell',result.fishId);assert.deepEqual(await svc.command(id,sold),await svc.command(id,sold));
 assert.equal((await db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source='life2_sell'")).n,1);
 assert.equal(FISH_DAILY_CAP,12000);
 pos={x:-1022,z:304,age:0,mode:0};await assert.rejects(svc.command(id,cmd('cast',FISHING_SPOTS[0].id)),/riverbank_required/);
 assert.equal((await svc.state(id)).items.some(i=>i.item_id===result.fishId),false);
 await assert.rejects(db.tx(q=>svc.consumeFish(q,id,'fish_fake')),/bad_ingredient/);
});
test('two online accounts see nearby kite, check-in is private and distance checked',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const a=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,b=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 for(const id of [a,b])await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,'fixture:'+id]);
 const positions=new Map([[a,{x:-1056,z:210,age:0,mode:0}],[b,{x:60,z:80,age:0,mode:0}]]);
 let hour=16;const svc=createLife2({db,position:id=>positions.get(id),hour:()=>hour});const cmd=(action,item,more={})=>({action,item,requestId:crypto.randomUUID(),...more});
 await svc.command(a,cmd('buy','life2_kite_phuong'));positions.set(a,{x:60,z:80,age:0,mode:0});
 await svc.command(a,cmd('kite','square',{kiteId:'life2_kite_phuong',line:18}));
 assert.equal((await svc.state(b)).nearbyKites[0].kite_id,'life2_kite_phuong');
 await assert.rejects(svc.command(b,cmd('kite','square',{kiteId:'life2_kite_phuong',line:18})),/gear_required/);
 await svc.command(a,cmd('kite_stop',''));assert.deepEqual((await svc.state(b)).nearbyKites,[]);
 hour=20;positions.set(a,{x:40,z:45,age:0,mode:0});await svc.command(a,cmd('stamp','opera'));
 assert.deepEqual((await svc.state(a)).stamps,['opera']);assert.deepEqual((await svc.state(b)).stamps,[]);
 await assert.rejects(svc.command(b,cmd('stamp','opera')),/checkin_position/);
});
test('kite command stops accepting updates when rain or wind changes',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,'fixture:'+id]);
 let sky={wind:.4,precipitation:0};let hour=16;let pos={x:-1056,z:210,age:0,mode:0};
 const svc=createLife2({db,position:()=>pos,hour:()=>hour,weather:()=>sky});
 const cmd=()=>({action:'kite',item:'square',kiteId:'life2_kite_phuong',line:18,requestId:crypto.randomUUID()});
 await svc.command(id,{action:'buy',item:'life2_kite_phuong',requestId:crypto.randomUUID()});
 pos={x:60,z:80,age:0,mode:0};await svc.command(id,cmd());
 sky={wind:.1,precipitation:0};await assert.rejects(svc.command(id,cmd()),e=>e.message==='kite_weather_required'&&e.status===409);
 sky={wind:.4,precipitation:.3};await assert.rejects(svc.command(id,cmd()),e=>e.message==='kite_weather_required'&&e.status===409);
});
