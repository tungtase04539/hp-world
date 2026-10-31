import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {S2C} from '../../js/shared/protocol.js';
import {createWeatherSchedule} from '../../js/weather.js';

test('LD-LIFE2 HTTP with two connected clients: authenticated market, nearby kite and private stamps',async()=>{
 const gamePort=Number(process.env.LIFE2_GAME_PORT||0);
 const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:gamePort,admin:gamePort?gamePort+1:0}});
 try{
  assert.equal((await getJson(s.game+'/v1/life2')).status,401);
  const a=await guest(s,'NguoiThaDieu'),b=await guest(s,'NguoiXemDieu');
  s.app.get('worldclock').dayT=()=>16/24;
  const schedule=createWeatherSchedule({dayEpoch:s.app.config.dayEpoch,dayLength:s.app.config.dayLength});
  const start=Date.now();let fair=start;
  while(fair<start+2*86400000){const w=schedule.sample(fair);if(w.wind>=.25&&w.precipitation<=.15)break;fair+=60000;}
  assert.ok(fair<start+2*86400000,'test fixture needs dry and windy weather');
  s.app.nowMs=()=>fair;
  const A=await connectPlayer(s,'NguoiThaDieu',{auth:a}),B=await connectPlayer(s,'NguoiXemDieu',{auth:b});await A.c.op(S2C.SNAPSHOT);await B.c.op(S2C.SNAPSHOT);
  const put=(id,x,z)=>{const sess=s.app.get('sessions').byAccount.get(id);sess.entity.x=x;sess.entity.z=z;sess.entity.mode=0;sess.lastAcceptT=s.app.nowMs();};
  const headersA={authorization:'Bearer '+a.accessToken},headersB={authorization:'Bearer '+b.accessToken};
  await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[a.account.id,crypto.randomUUID()]);
  put(a.account.id,-1056,210);const buy=await post(s,'/v1/life2',{action:'buy',item:'life2_kite_phuong',requestId:crypto.randomUUID()},headersA);assert.equal(buy.status,200);
  put(a.account.id,60,80);put(b.account.id,64,82);
  const fly=await post(s,'/v1/life2',{action:'kite',item:'square',kiteId:'life2_kite_phuong',line:18,requestId:crypto.randomUUID()},headersA);assert.equal(fly.status,200);
  const visible=await getJson(s.game+'/v1/life2',{headers:headersB});assert.equal(visible.status,200);assert.equal(visible.body.nearbyKites[0].kite_id,'life2_kite_phuong');
  const denied=await post(s,'/v1/life2',{action:'kite',item:'square',kiteId:'life2_kite_phuong',line:18,requestId:crypto.randomUUID()},headersB);assert.equal(denied.status,409);
  put(a.account.id,40,45);const stamp=await post(s,'/v1/life2',{action:'stamp',item:'opera',requestId:crypto.randomUUID()},headersA);assert.equal(stamp.status,200);
  assert.deepEqual((await getJson(s.game+'/v1/life2',{headers:headersA})).body.stamps,['opera']);
  assert.deepEqual((await getJson(s.game+'/v1/life2',{headers:headersB})).body.stamps,[]);
  put(b.account.id,-1056,210);
  const broke=await post(s,'/v1/life2',{action:'buy',item:'life2_rod',requestId:crypto.randomUUID()},headersB);
  assert.equal(broke.status,409);assert.equal(broke.body.error,'insufficient_funds');
  await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1000,1000,1)",[b.account.id,crypto.randomUUID()]);
  assert.equal((await post(s,'/v1/life2',{action:'buy',item:'life2_bait',requestId:crypto.randomUUID()},headersB)).status,200);
  put(b.account.id,40,45);
  assert.equal((await post(s,'/v1/life2',{action:'stamp',item:'opera',requestId:crypto.randomUUID()},headersB)).status,200);
 }finally{await s.app.stop();}
});
