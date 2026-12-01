import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {fixture,front,stall} from '../../tests/v2/fixtures/g8_server.mjs';
import {createShop4Reclaim} from '../src/game/shop4_reclaim.js';
import {createShop4,loadShop4Tables} from '../src/game/shop4.js';
import {writeShopInactivityNotice} from '../src/game/v2/notices.js';
import {register as registerV2} from '../src/game/v2/registry.js';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {inactivityStep} from '../../js/shared/v2/own.js';
import {vnDay,gameHourFloat} from '../../js/shared/v2/clock.js';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest} from './core_util.mjs';
import * as ratelimit from '../src/game/ratelimit.js';
import * as auth from '../src/api/auth.js';
import * as platform from '../src/api/platform.js';
import * as chat from '../src/chat/index.js';
import * as playtime from '../src/game/playtime.js';

const DAY=86400000;
const expiry=(start,days=14)=>new Date(Date.parse(vnDay(start)+'T00:00:00+07:00')+days*DAY).toISOString();
const campaigns=db=>db.query('SELECT * FROM game.mail_campaign ORDER BY id').then(r=>r.rows);
const receipts=db=>db.query('SELECT * FROM game.mail_receipt ORDER BY campaign_id,account_id').then(r=>r.rows);

async function snapshot(db,{all=false}={}){
 const out={};
 const tables=(await db.query(`SELECT schemaname,tablename FROM pg_tables WHERE
  (schemaname='public' AND (tablename LIKE 'v2_shop4_%' OR tablename IN
   ('wallet_ledger','economy_daily','inventory','v2_till','v2_passive_day','v2_passive_credit')))
  OR (schemaname='game' AND tablename IN ('mail_campaign','mail_receipt','platform_grant'))
  ORDER BY schemaname,tablename`)).rows;
 for(const {schemaname,tablename}of tables){
  if(!all&&['v2_shop4_notices','v2_shop4_reclaim_runs','v2_shop4_holders','mail_campaign','mail_receipt'].includes(tablename))continue;
  out[schemaname+'.'+tablename]=(await db.query(`SELECT to_jsonb(t) AS row FROM ${schemaname}.${tablename} t ORDER BY to_jsonb(t)::text`)).rows.map(r=>r.row);
 }
 return out;
}

async function plain(t,options={}){
 const events=[],f=await fixture(t,{bus:{emit:(kind,payload)=>events.push([kind,payload])},...options});
 f.setNow(Date.now());
 return {...f,events};
}

// Keep the G8 fixture's actual DB, runner and injected shop clock. The HTTP
// server registers the production auth/platform routes against that same DB.
async function setup(t,options={}){
 let server;
 t.after(async()=>{if(server)await server.app.stop();});
 const events=[];
 const f=await fixture(t,{bus:{emit:(kind,payload)=>events.push([kind,payload])},...options});
 f.setNow(Date.now());
 server=await bootTestServer({INVITE_REQUIRED:'false',TRANSPORT:'ws',V2_ENABLED:'false'},{features:[
  ['nx100/fixture-db',{async register(app){await app.db.close();app.db=f.db;}}],
  ['game/ratelimit',ratelimit],['chat',chat],['game/playtime',playtime],['api/auth',auth],['api/platform',platform],
 ]});
 const headers=who=>({authorization:'Bearer '+who.accessToken,'content-type':'application/json'});
 const inbox=who=>getJson(server.game+'/v1/platform/mail',{headers:headers(who)});
 const claim=(who,id)=>getJson(server.game+'/v1/platform/mail/'+id+'/claim',{method:'POST',headers:headers(who),body:'{}'});
 const account=async(nickname)=>{
  const who=await guest(server,nickname);
  await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000000,100000000,1)",[who.account.id,'fixture:'+who.account.id]);
  await f.db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',7,0)",[who.account.id]);
  return who;
 };
 return {...f,server,events,inbox,claim,httpAccount:account};
}

test('NX100 real reclaim delivers day 7 and day 12 to the authenticated holder inbox',async t=>{
 const f=await setup(t),holder=await f.httpAccount('NguoiGiu'),other=await f.httpAccount('NguoiKhac');
 const id=holder.account.id,start=f.now();
 await f.cmd(id,'claim',{lotId:front,hold:'buy'});
 await f.cmd(id,'open',{lotId:front});
 await f.cmd(id,'upgrade');
 await f.db.query('UPDATE v2_shop4_holders SET till=1234,data=data||$2::jsonb WHERE lot_id=$1',
  [front,JSON.stringify({decor:[{id:'chair',kind:'decor'}],stock:[{id:'flour',quantity:7}]})]);
 const job=createShop4Reclaim({shop:f.shop});
 assert.equal((await f.inbox(holder)).status,200);
 assert.deepEqual((await f.inbox(holder)).body,[]);
 await job.run();
 assert.equal((await campaigns(f.db)).length,0);
 const before=await snapshot(f.db);
 f.setNow(start+3*DAY);await job.run();
 assert.equal((await f.shop.state(id)).places[0].open,false);
 assert.equal((await campaigns(f.db)).length,0);
 f.setNow(start+7*DAY);await job.run();
 const seven=await f.inbox(holder);
 f.setNow(start+12*DAY);await job.run();
 const twelve=await f.inbox(holder);
 assert.deepEqual((await f.shop.state(id)).notices.map(n=>n.marker),[7,12]);
 assert.equal(twelve.status,200);
 assert.equal(twelve.body.length,2,'two durable warnings must reach the existing authenticated mailbox');
 assert.equal(seven.body.length,1,'the first warning is visible on day 7');
 assert.equal(new Set(twelve.body.map(m=>m.id)).size,2);
 assert.equal((await f.inbox(other)).status,200);
 assert.deepEqual((await f.inbox(other)).body,[]);
 const warnings=await snapshot(f.db);
 assert.deepEqual(warnings,before,'warnings leave wallet, ledger, refunds, offers, storage and passive counters unchanged');
 const dbNow=Number(new Date((await f.db.one('SELECT now() AS at')).at));
 for(const mail of await campaigns(f.db)){
  assert.equal(mail.state,'sent');
  assert.deepEqual(mail.attachment,[]);
  assert.deepEqual(mail.audience,{kind:'accounts',ids:[id]});
  assert.equal(mail.prepared_by,'system:shop4_reclaim');
  assert.equal(mail.approved_by,'system:shop4_reclaim');
  assert.equal(mail.expires_at.toISOString(),expiry(start));
  assert.ok(Number(mail.expires_at)>dbNow);
  assert.ok(Number(mail.sent_at)>=start&&Number(mail.sent_at)<=dbNow,'sent_at uses the real DB clock');
  assert.match(mail.body_vi,/ngày thật.*14 ngày thật.*hoàn đúng tiền mua.*thuê không có tiền mua.*nguyên liệu về kho/);
  assert.match(mail.body_en,/real days.*14 real days.*recorded purchase.*rented front or stall.*no purchase refund.*stock return to storage/);
 }
 assert.deepEqual((await receipts(f.db)).map(r=>r.account_id),[id,id]);
 for(const mail of twelve.body){
  assert.deepEqual(mail.attachments,[]);
  const foreign=await f.claim(other,mail.id);
  assert.equal(foreign.status,404);assert.equal(foreign.body.error,'mail_unavailable');
  const first=await f.claim(holder,mail.id),retry=await f.claim(holder,mail.id);
  assert.equal(first.status,200);assert.deepEqual(first.body,{claimed:true,already:false});
  assert.deepEqual(retry.body,{claimed:true,already:true});
 }
 assert.ok((await receipts(f.db)).every(r=>r.claimed_at));
 assert.deepEqual(await snapshot(f.db),before,'claiming empty attachments grants no money or items');
 await f.db.query("UPDATE accounts SET status='banned' WHERE id=$1",[id]);
 assert.equal((await f.inbox(holder)).status,401);
 assert.equal((await f.claim(holder,twelve.body[0].id)).status,401);
 await assert.rejects(f.server.app.get('platform').claim(id,twelve.body[0].id),e=>e.status===403);
 await f.db.query("UPDATE accounts SET status='active' WHERE id=$1",[id]);
 assert.equal((await f.inbox(holder)).body.length,2);
 assert.equal((await getJson(f.server.game+'/v1/platform/mail')).status,401);
 f.setNow(start+14*DAY);await job.run();
 assert.equal((await f.shop.state(id)).places.length,0);
 assert.equal((await f.shop.state(id)).level,2);
 assert.equal(await f.balance(id),100000000-2500000+1234);
 assert.deepEqual((await f.ledgerRows()).filter(r=>r.source==='front_refund').map(r=>[r.amount,r.idempotency_key]),[[30000000,'refund:purchase:'+front+':1']]);
 assert.deepEqual(await f.db.one('SELECT decor,stock FROM v2_shop4_storage WHERE lot_id=$1',[front]),{decor:[{id:'chair',kind:'decor'}],stock:[{id:'flour',quantity:7}]});
 assert.equal((await campaigns(f.db)).length,2);
 assert.equal(f.events.filter(([kind])=>kind==='v2.till.filled').length,0);
 const settled=await snapshot(f.db),complete=await snapshot(f.db,{all:true});
 await job.run();assert.deepEqual(await snapshot(f.db,{all:true}),complete);
 console.log('NX100_ECONOMY '+JSON.stringify({case:'front-0-3-7-12-14-and-empty-claims',before,warnings,settled}));
});

test('NX100 identity includes owner and lot; repeated and simultaneous sweeps do not duplicate notices',async t=>{
 const f=await plain(t,{N3:false}),a=await f.account(),b=await f.account(),start=f.now();
 await f.cmd(a,'claim',{lotId:front,hold:'buy'});
 await f.cmd(a,'claim',{lotId:stall,hold:'rent'});
 await f.cmd(b,'claim',{lotId:'lot.k1.g8_b',hold:'buy'});
 f.setNow(start+7*DAY);
 const jobs=[createShop4Reclaim({shop:f.shop}),createShop4Reclaim({shop:f.shop})];
 const runs=await Promise.all(jobs.map(job=>job.run()));
 assert.equal(runs.reduce((sum,r)=>sum+r.processed,0),3);
 const notices=(await f.db.query('SELECT * FROM v2_shop4_notices ORDER BY lot_id')).rows;
 assert.equal(notices.length,3);
 assert.equal(new Set(notices.map(n=>n.notice_key)).size,1,'same serial, episode and marker omit lot from reducer key');
 assert.equal((await campaigns(f.db)).length,3);
 assert.equal(new Set((await campaigns(f.db)).map(m=>m.id)).size,3);
 assert.equal((await receipts(f.db)).filter(r=>r.account_id===a).length,2);
 assert.equal((await receipts(f.db)).filter(r=>r.account_id===b).length,1);
 const complete=await snapshot(f.db,{all:true});
 await Promise.all(jobs.map(job=>job.run()));
 assert.deepEqual(await snapshot(f.db,{all:true}),complete);
 f.setNow(start+8*DAY);await createShop4Reclaim({shop:f.shop}).run();
 assert.equal((await campaigns(f.db)).length,3);
 f.setNow(start+12*DAY);await Promise.all(jobs.map(job=>job.run()));
 assert.equal((await campaigns(f.db)).length,6);
 assert.equal((await receipts(f.db)).length,6);
 console.log('NX100_IDENTITY '+JSON.stringify({lots:3,owners:2,equalReducerKeys:true,day7Campaigns:3,day12Campaigns:6,concurrentRuns:runs}));
});

test('NX100 notices survive a disk DB restart and new holders and claim serials get their own warnings',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'nx100-db-'));
 let db;const stops=[];
 const stopV2=()=>stops.splice(0).reverse().forEach(fn=>fn());
 const startV2=()=>registerV2({provide(){},onStop:fn=>stops.push(fn)},{enabled:true,features:[]});
 t.after(async()=>{stopV2();if(db)await db.close();await rm(dir,{recursive:true,force:true});});
 await startV2();
 db=await createDb({driver:'pglite',pgliteDir:dir});await migrate(db);
 const tables=loadShop4Tables();tables.shops.inactivity.N3_requireOpenDay=false;
 tables.shops.lots=[{id:front,kind:'front',zone:'k1'}];
 let at=Date.now();
 const start=at,a=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 const b=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 for(const id of [a,b])await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000000,100000000,1)",[id,'fixture:'+id]);
 const makeShop=()=>createShop4({db,tables,now:()=>at});
 let shop=makeShop();
 const cmd=(id,kind,args={})=>shop.command(id,{kind,requestId:randomUUID(),...args});
 await cmd(a,'claim',{lotId:front,hold:'buy'});
 at=start+7*DAY;await createShop4Reclaim({shop}).run();
 const first=await snapshot(db,{all:true});
 await db.close();stopV2();db=await createDb({driver:'pglite',pgliteDir:dir});await startV2();
 shop=makeShop();
 assert.deepEqual(await snapshot(db,{all:true}),first);
 await createShop4Reclaim({shop}).run();
 assert.deepEqual(await snapshot(db,{all:true}),first);
 // Exercise campaign ON CONFLICT and the receipt PK after a real restart.
 await shop.locked([a],async q=>{
  const state=await shop.read(q,a);
  assert.equal(await writeShopInactivityNotice(q,state.mail[0],{lot:state.lots[front],rules:tables.shops.inactivity}),(await campaigns(q))[0].id);
 });
 assert.deepEqual(await snapshot(db,{all:true}),first);
 at=start+12*DAY;await createShop4Reclaim({shop}).run();
 assert.equal((await campaigns(db)).length,2);
 await cmd(a,'release',{lotId:front});await cmd(b,'claim',{lotId:front,hold:'buy'});
 at=start+19*DAY;await createShop4Reclaim({shop}).run();
 assert.equal((await campaigns(db)).length,3);
 assert.equal((await receipts(db)).filter(r=>r.account_id===b).length,1);
 assert.equal((await db.one('SELECT claim_serial FROM v2_shop4_holders WHERE lot_id=$1',[front])).claim_serial,2);
 await cmd(b,'release',{lotId:front});await cmd(a,'claim',{lotId:front,hold:'buy'});
 at=start+26*DAY;await createShop4Reclaim({shop}).run();
 assert.equal((await campaigns(db)).length,4);
 assert.equal((await receipts(db)).filter(r=>r.account_id===a).length,3);
 assert.equal((await db.one('SELECT claim_serial FROM v2_shop4_holders WHERE lot_id=$1',[front])).claim_serial,3);
 console.log('NX100_RESTART disk reopen preserves IDs/receipts/markers/progress; serials 1/2/3 produce 2/1/1 notices');
});

test('NX100 a new played-day episode changes identity and expiry without reclaiming the current holder',async t=>{
 const f=await plain(t,{N3:false}),id=await f.account(),start=f.now();
 await f.cmd(id,'claim',{lotId:front,hold:'buy'});
 const job=createShop4Reclaim({shop:f.shop});
 f.setNow(start+7*DAY);await job.run();
 const original=(await campaigns(f.db))[0];
 f.setNow(start+8*DAY);
 await f.db.query('INSERT INTO v2_day(account_id,vn_day,played_s) VALUES($1,$2,600)',[id,vnDay(f.now())]);
 await job.run();assert.equal((await campaigns(f.db)).length,1);
 f.setNow(start+15*DAY);await job.run();
 f.setNow(start+20*DAY);await job.run();
 const all=await campaigns(f.db),later=all.filter(m=>m.id!==original.id);
 assert.equal(later.length,2);
 assert.ok(later.every(m=>m.expires_at.toISOString()===expiry(start+8*DAY)));
 assert.equal(original.expires_at.toISOString(),expiry(start));
 assert.ok(all.every(m=>/played day/.test(m.body_en)));
 assert.equal((await f.db.one('SELECT claim_serial FROM v2_shop4_holders WHERE lot_id=$1',[front])).claim_serial,1);
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='front_refund').length,0);
});

for(const N3 of [true,false])test('NX100 N3='+N3+': daily played days preserve the no-open-day policy',async t=>{
 const f=await plain(t,{N3}),id=await f.account(),start=f.now();
 await f.cmd(id,'claim',{lotId:front,hold:'buy'});
 const job=createShop4Reclaim({shop:f.shop});
 for(let day=1;day<=14;day++){
  f.setNow(start+day*DAY);
  await f.db.query('INSERT INTO v2_day(account_id,vn_day,played_s) VALUES($1,$2,600)',[id,vnDay(f.now())]);
  await job.run();
  if(day===7)assert.equal((await campaigns(f.db)).length,N3?1:0);
  if(day===12)assert.equal((await campaigns(f.db)).length,N3?2:0);
 }
 const all=await campaigns(f.db);
 assert.equal(all.length,N3?2:0);
 assert.ok(all.every(m=>m.expires_at.toISOString()===expiry(start)&&/without an open day/.test(m.body_en)));
 assert.equal((await f.db.one('SELECT count(*) AS n FROM v2_shop4_holders WHERE lot_id=$1',[front])).n,N3?0:1);
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='front_refund').length,N3?1:0);
});

test('NX100 N3 expiry follows the dated open episode, including its UTC+7 midnight',async t=>{
 const f=await plain(t),id=await f.account();
 // 17:15 UTC is already the following VN day; a UTC-midnight formula differs.
 const start=Date.parse(vnDay(f.now())+'T17:15:00Z');f.setNow(start);
 await f.cmd(id,'claim',{lotId:front,hold:'buy'});
 await f.db.query('UPDATE v2_shop4_holders SET last_open_day=$2 WHERE lot_id=$1',[front,vnDay(start+2*DAY)]);
 await f.db.query('INSERT INTO v2_day(account_id,vn_day,played_s) VALUES($1,$2,600)',[id,vnDay(start+5*DAY)]);
 f.setNow(start+9*DAY);await createShop4Reclaim({shop:f.shop}).run();
 const all=await campaigns(f.db);assert.equal(all.length,1);
 assert.equal(all[0].expires_at.toISOString(),expiry(start+2*DAY));
 assert.equal(all[0].expires_at.getUTCHours(),17);
 assert.notEqual(all[0].expires_at.toISOString(),expiry(start));
 assert.notEqual(all[0].expires_at.toISOString(),expiry(f.now()));
});

test('NX100 skipped sweeps emit both due markers once and preserve rented-stall, queue, cart and real till income',async t=>{
 const f=await plain(t),a=await f.account(),b=await f.account(),start=f.now();
 const cart=(await f.cmd(a,'buy_cart')).lotId;
 await f.cmd(a,'claim',{lotId:stall,hold:'rent'});
 await f.cmd(a,'menu',{lotId:stall,shopType:'tra_da',price:3000});
 const openHour=Math.floor(gameHourFloat(start));
 await f.cmd(a,'hours',{lotId:stall,start:openHour,end:(openHour+12)%24});
 await f.cmd(a,'restock',{lotId:stall,quantity:100});await f.cmd(a,'open',{lotId:stall});
 await f.cmd(b,'queue_join',{zone:'cho_sat'});
 f.advance(600000);await f.shop.tick();
 const incomeEvents=f.events.filter(([kind])=>kind==='v2.till.filled');
 assert.ok(incomeEvents.length>0);assert.ok(incomeEvents.every(([,p])=>p.amount>0));
 const holder=await f.db.one('SELECT till,data FROM v2_shop4_holders WHERE lot_id=$1',[stall]);
 assert.ok(holder.till>0);
 const before=await snapshot(f.db),balance=await f.balance(a),job=createShop4Reclaim({shop:f.shop});
 f.setNow(start+12*DAY);await job.run();
 const warnings=await snapshot(f.db);assert.deepEqual(warnings,before);
 assert.deepEqual((await f.db.query('SELECT marker FROM v2_shop4_notices ORDER BY marker')).rows.map(r=>r.marker),[7,12]);
 assert.equal((await campaigns(f.db)).length,2);
 assert.equal((await f.db.one('SELECT open FROM v2_shop4_holders WHERE lot_id=$1',[stall])).open,false);
 await Promise.all([job.run(),createShop4Reclaim({shop:f.shop}).run()]);
 f.setNow(start+13*DAY);await job.run();assert.equal((await campaigns(f.db)).length,2);
 f.setNow(start+14*DAY);await job.run();
 assert.equal((await f.db.one('SELECT count(*) AS n FROM v2_shop4_holders WHERE lot_id=$1',[cart])).n,1);
 assert.equal((await f.db.one('SELECT count(*) AS n FROM v2_shop4_holders WHERE lot_id=$1',[stall])).n,0);
 assert.equal((await f.db.one('SELECT account_id FROM v2_shop4_offers WHERE lot_id=$1',[stall])).account_id,b);
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='front_refund').length,0);
 assert.equal(await f.balance(a),balance+holder.till);
 const stored=await f.db.one('SELECT decor,stock FROM v2_shop4_storage WHERE lot_id=$1',[stall]);
 assert.deepEqual(stored,{decor:holder.data.decor,stock:holder.data.stock});
 assert.deepEqual(f.events.filter(([kind])=>kind==='v2.till.filled'),incomeEvents,'only genuine positive income emits till.filled');
 assert.equal((await f.db.one("SELECT count(*) AS n FROM v2_shop4_reclaim_runs WHERE lot_id LIKE '%cart_%' OR lot_id LIKE 'lot.hq.%'")).n,0);
 console.log('NX100_ECONOMY '+JSON.stringify({case:'rented-stall-skipped-sweep',before,warnings,settled:await snapshot(f.db)}));
});

test('NX100 past and delayed episodes remain expired in the actual HTTP inbox and claim consumer',async t=>{
 const f=await setup(t),holder=await f.httpAccount('ThuCu'),start=Date.now()-40*DAY,id=holder.account.id;
 f.setNow(start);await f.cmd(id,'claim',{lotId:front,hold:'buy'});
 const job=createShop4Reclaim({shop:f.shop});
 f.setNow(start+7*DAY);await job.run();
 assert.equal((await campaigns(f.db)).length,1);
 f.setNow(start+15*DAY);await job.run();
 const all=await campaigns(f.db);assert.equal(all.length,2);
 assert.equal((await receipts(f.db)).length,2);
 for(const mail of all){
  assert.equal(mail.expires_at.toISOString(),expiry(start));
  assert.ok(Number(mail.expires_at)<Date.now());
  const claimed=await f.claim(holder,mail.id);
  assert.equal(claimed.status,404);assert.equal(claimed.body.error,'mail_unavailable');
 }
 assert.equal((await f.inbox(holder)).status,200);assert.deepEqual((await f.inbox(holder)).body,[]);
 assert.ok((await receipts(f.db)).every(r=>r.claimed_at===null));
 assert.equal((await f.ledgerRows()).filter(r=>r.source==='platform').length,0);
});

for(const phase of ['receipt','save','progress'])test('NX100 rollback at '+phase+' restores campaigns, recipients, reducer and economy; retry succeeds',async t=>{
 const f=await plain(t),id=await f.account(),queued=await f.account(),start=f.now();
 await f.cmd(id,'claim',{lotId:stall,hold:'rent'});await f.cmd(queued,'queue_join',{zone:'cho_sat'});
 await f.db.query('UPDATE v2_shop4_holders SET till=1234,data=data||$2::jsonb WHERE lot_id=$1',
  [stall,JSON.stringify({decor:[{id:'chair',kind:'decor'}],stock:[{id:'flour',quantity:7}]})]);
 const before=await snapshot(f.db,{all:true});let armed=true,observed;
 const fail=async q=>{
  observed={campaigns:(await campaigns(q)).length,receipts:(await receipts(q)).length,
   notices:Number((await q.one('SELECT count(*) AS n FROM v2_shop4_notices')).n)};
  armed=false;throw Error('nx100 injected '+phase);
 };
 const shop={...f.shop,
  locked:(ids,fn)=>f.shop.locked(ids,async(q,emits)=>fn({...q,query:async(sql,args)=>{
   if(armed&&phase==='receipt'&&sql.includes('INSERT INTO game.mail_receipt'))await fail(q);
   if(armed&&phase==='progress'&&sql.includes('INSERT INTO v2_shop4_reclaim_runs'))await fail(q);
   return q.query(sql,args);
  }},emits)),
  save:async(q,old,next)=>{await f.shop.save(q,old,next);if(armed&&phase==='save')await fail(q);},
 };
 const job=createShop4Reclaim({shop});f.setNow(start+14*DAY);
 await assert.rejects(job.run(),new RegExp('nx100 injected '+phase));
 assert.equal(armed,false,'the injected point was reached');
 assert.ok(observed.campaigns>0);
 assert.equal(observed.receipts,phase==='receipt'?0:2);
 assert.equal(observed.notices,phase==='receipt'?0:2);
 assert.deepEqual(await snapshot(f.db,{all:true}),before);
 assert.equal(f.events.filter(([kind])=>kind==='v2.queue.offer'||kind==='v2.lot.changed').length,1,'only the pre-existing claim emitted');
 await job.run();
 assert.equal((await campaigns(f.db)).length,2);assert.equal((await receipts(f.db)).length,2);
 assert.equal((await f.db.one('SELECT count(*) AS n FROM v2_shop4_notices')).n,2);
 assert.equal((await f.db.one('SELECT count(*) AS n FROM v2_shop4_reclaim_runs')).n,1);
 assert.equal((await f.db.one('SELECT account_id FROM v2_shop4_offers WHERE lot_id=$1',[stall])).account_id,queued);
 assert.equal(await f.balance(id),100001234);
 const complete=await snapshot(f.db,{all:true});await job.run();
 assert.deepEqual(await snapshot(f.db,{all:true}),complete);
 console.log('NX100_ROLLBACK '+JSON.stringify({phase,observed,rollbackMatches:true,retryCampaigns:2,retryReceipts:2}));
});

test('NX100 active-account receipt rule rejects an inactive recipient during the real runner write',async t=>{
 const f=await setup(t),holder=await f.httpAccount('TamDung'),other=await f.httpAccount('KhongNhan');
 const id=holder.account.id,start=f.now();await f.cmd(id,'claim',{lotId:front,hold:'buy'});
 const shop={...f.shop,locked:(ids,fn)=>f.shop.locked(ids,async(q,emits)=>fn({...q,query:async(sql,args)=>{
  const result=await q.query(sql,args);
  if(sql.includes('INSERT INTO game.mail_campaign'))await q.query("UPDATE accounts SET status='banned' WHERE id=$1",[id]);
  return result;
 }},emits))};
 f.setNow(start+7*DAY);await createShop4Reclaim({shop}).run();
 const all=await campaigns(f.db);assert.equal(all.length,1);
 assert.deepEqual(all[0].audience,{kind:'accounts',ids:[id]});
 assert.deepEqual(await receipts(f.db),[]);
 assert.equal((await f.inbox(holder)).status,401);assert.equal((await f.claim(holder,all[0].id)).status,401);
 assert.deepEqual((await f.inbox(other)).body,[]);assert.equal((await f.claim(other,all[0].id)).status,404);
 await f.db.query("UPDATE accounts SET status='active' WHERE id=$1",[id]);
 assert.deepEqual((await f.inbox(holder)).body,[]);assert.equal((await f.claim(holder,all[0].id)).status,404);
 f.setNow(start+8*DAY);await createShop4Reclaim({shop:f.shop}).run();
 assert.deepEqual(await receipts(f.db),[],'already processed markers are not backfilled after reactivation');
});

test('NX100 the registered mailbox retains its 100-message limit and empty-attachment claims',async t=>{
 const f=await setup(t),holder=await f.httpAccount('HopThu'),id=holder.account.id,start=f.now();
 await f.cmd(id,'claim',{lotId:front,hold:'buy'});
 const before=await snapshot(f.db);
 // A capacity fixture uses the real writer in the caller's existing lock/tx.
 // Runner delivery is exercised above; this isolates the unchanged inbox limit.
 await f.shop.locked([id],async q=>{
  const state=await f.shop.read(q,id),lot=state.lots[front];
  for(let episode=0;episode<51;episode++)for(const marker of [7,12]){
   const day=vnDay(start+episode*DAY),notice={accountId:id,lotId:front,day,marker,key:`1:open:${day}:${marker}`};
   await writeShopInactivityNotice(q,notice,{lot,rules:f.shop.tables.shops.inactivity});
  }
 });
 assert.equal((await campaigns(f.db)).length,102);assert.equal((await receipts(f.db)).length,102);
 const mail=await f.inbox(holder);assert.equal(mail.status,200);assert.equal(mail.body.length,100);
 assert.equal(new Set(mail.body.map(m=>m.id)).size,100);
 assert.ok(mail.body.every(m=>m.attachments.length===0));
 assert.deepEqual((await f.claim(holder,mail.body[0].id)).body,{claimed:true,already:false});
 assert.deepEqual(await snapshot(f.db),before);
});

test('NX100 previously processed legacy markers are not backfilled; only the next due marker is delivered',async t=>{
 const f=await plain(t),id=await f.account(),start=f.now();
 await f.cmd(id,'claim',{lotId:front,hold:'buy'});f.setNow(start+7*DAY);
 // Persist the exact former reducer/save/progress path without a mailbox write.
 await f.shop.locked([id],async q=>{
  const before=await f.shop.read(q,id),result=inactivityStep(before,id,vnDay(f.now()));assert.equal(result.ok,true);
  await f.shop.save(q,before,result.state);
  await q.query('INSERT INTO v2_shop4_reclaim_runs VALUES($1,$2,$3)',[front,vnDay(f.now()),1]);
 });
 const job=createShop4Reclaim({shop:f.shop});await job.run();
 f.setNow(start+8*DAY);await job.run();assert.deepEqual(await campaigns(f.db),[]);
 f.setNow(start+12*DAY);await job.run();
 const all=await campaigns(f.db);assert.equal(all.length,1);assert.match(all[0].subject_en,/day 12/);
 assert.equal((await receipts(f.db)).length,1);
});
