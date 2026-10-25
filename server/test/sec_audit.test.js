import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createClubs} from '../src/game/clubs.js';
import {createLife2} from '../src/game/life2.js';
import {FISH,FISH_DAILY_CAP,MARKET,FISHING_SPOTS} from '../../js/shared/life2.js';

test('SEC-AUDIT: Hội chặn số liên hệ ghép nhiều tin, kể cả đổi requestId và khoảng trắng',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 let clock=Date.now();const svc=createClubs({db,now:()=>clock,chat:true});
 const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 const command=(kind,extra={})=>svc.command(id,{reqId:randomUUID(),kind,...extra});
 const club=(await command('create',{name:'Bạn Phố',badge:{part:'wave',color:'#168b88'}})).created;
 const teen=(await db.one("INSERT INTO accounts(age_band) VALUES('16-17') RETURNING id")).id;
 await command('invite',{target:teen});
 await svc.command(teen,{reqId:randomUUID(),kind:'accept',clubId:club});
 const first={reqId:randomUUID(),kind:'chat',text:'09123'};
 await svc.command(id,first);await svc.command(id,first); // receipt replay adds no digits
 clock+=3000;
 const second={reqId:randomUUID(),kind:'chat',text:'45678'};
 await assert.rejects(svc.command(id,second),e=>e.code==='text_filtered');
 await assert.rejects(svc.command(id,second),e=>e.code==='text_filtered');
 await assert.rejects(command('chat',{text:'4 5 6 7 8'}),e=>e.code==='text_filtered');
 assert.equal((await db.one('SELECT count(*)::int n FROM game.club_receipts WHERE account_id=$1 AND request_id=$2',[id,second.reqId])).n,0);
 await command('chat',{text:'Chào cả Hội'});
 clock+=60001;await command('chat',{text:'45678'}); // bounded window matches street policy
 assert.equal((await db.one("SELECT count(*)::int n FROM game.club_receipts WHERE account_id=$1 AND result ? 'delivery'",[id])).n,3);
});

test('SEC-AUDIT: câu cá không tin giá/giờ client; bán đồng thời không vượt trần VN, phát lại không nhân tiền',async t=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,fish=FISH[0];
 const seeded=FISH_DAILY_CAP-fish.price;
 await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'life2_sell',$3,$3,1)",[id,randomUUID(),seeded]);
 for(const [item,quantity]of [[fish.id,3],['life2_rod',1],['life2_bait',1]])await db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,$3)',[id,item,quantity]);
 let pos={...MARKET,mode:0,age:0};const clock=Date.now();
 const svc=createLife2({db,now:()=>clock,position:()=>pos});
 const sell=Array.from({length:3},()=>({action:'sell',item:fish.id,requestId:randomUUID(),price:1,amount:999999,hour:0,day:'2099-01-01'}));
 const results=await Promise.allSettled(sell.map(b=>svc.command(id,b)));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.ok(results.filter(r=>r.status==='rejected').every(r=>r.reason.message==='daily_cap'));
 const win=results.findIndex(r=>r.status==='fulfilled');assert.deepEqual(await svc.command(id,sell[win]),results[win].value);
 assert.equal(Number((await db.one("SELECT sum(amount) total FROM wallet_ledger WHERE account_id=$1 AND source='life2_sell'",[id])).total),FISH_DAILY_CAP);
 assert.equal((await db.one('SELECT quantity FROM life2_items WHERE account_id=$1 AND item_id=$2',[id,fish.id])).quantity,2);
 pos={...FISHING_SPOTS[0],mode:0,age:0};
 const cast=await svc.command(id,{action:'cast',item:pos.id,requestId:randomUUID(),biteAt:0});
 assert.ok(Date.parse(cast.biteAt)>=clock+3000);
 const reel=await svc.command(id,{action:'reel',item:pos.id,requestId:randomUUID(),now:Date.parse(cast.biteAt)});
 assert.equal(reel.caught,false);
});
