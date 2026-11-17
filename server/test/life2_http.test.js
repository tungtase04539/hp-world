import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {S2C} from '../../js/shared/protocol.js';
import {createWeatherSchedule} from '../../js/weather.js';
import {kiteSkyOk} from '../../js/shared/kite.js';
import * as gameClock from '../../js/shared/v2/clock.js';
import {MODE} from '../../js/shared/constants.js';
import {MARKET} from '../../js/shared/life2.js';

test('LD-LIFE2 HTTP with two connected clients: authenticated market, nearby kite and private stamps',async()=>{
 const gamePort=Number(process.env.LIFE2_GAME_PORT||0);
 const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:gamePort,admin:gamePort?gamePort+1:0}});
 let A,B;
 try{
  assert.equal((await getJson(s.game+'/v1/life2')).status,401);
  const a=await guest(s,'NguoiThaDieu'),b=await guest(s,'NguoiXemDieu');
  // Match api/life2: pho uses the shared game clock; legacy uses server config.
  const schedule=createWeatherSchedule(s.app.has('v2bus')?{timeMode:'pho',gameClock}:{dayEpoch:s.app.config.dayEpoch,dayLength:s.app.config.dayLength});
  const start=Date.now();let fair=start;
  while(fair<start+2*86400000){if(kiteSkyOk(schedule.sample(fair)))break;fair+=60000;}
  assert.ok(fair<start+2*86400000,'test fixture needs kite-safe weather');
  s.app.nowMs=()=>fair;
  A=await connectPlayer(s,'NguoiThaDieu',{auth:a});B=await connectPlayer(s,'NguoiXemDieu',{auth:b});await A.c.op(S2C.SNAPSHOT);await B.c.op(S2C.SNAPSHOT);
  async function accepted(who){
   const sess=s.app.get('sessions').byAccount.get(who.account.id),before=sess.v.accepted,seq=who.c.seq&65535,p=who.pose;
   // Before the first STATE, sim also sends lastSeq=0. Require acceptance in
   // the wait itself so a queued pre-STATE snapshot cannot complete it.
   const snapshot=who.c.wait(m=>m.op===S2C.SNAPSHOT&&m.self.lastSeq===seq&&m.self.corrEpoch===p.epoch&&sess.v.accepted===before+1);
   who.c.state({x:p.x,z:p.z,y:p.y,yaw:p.yaw,corrEpoch:p.epoch,clientMs:Math.floor(s.app.nowMs())&65535});
   const ack=await snapshot;
   // lastSeq also advances on rejected STATE, so require the validator verdict.
   assert.equal(sess.v.accepted,before+1,'fixture STATE must be accepted');
   assert.equal(sess.v.pending,false);assert.equal(sess.state,'active');assert.equal(sess.entity.mode,MODE.WALK);
   assert.equal(sess.lastAcceptT,s.app.nowMs());assert.equal(ack.self.x,p.x);assert.equal(ack.self.z,p.z);
  }
  async function place(who,x,z){
   // Use the existing server teleport and acknowledge its CORRECT through the
   // real gateway. Never assign entity coordinates or accepted timestamps.
   const correction=who.c.op(S2C.CORRECT);
   s.app.get('platformTeleport').move(s.app.get('sessions').byAccount.get(who.account.id),{entity:{x,z}});
   who.pose=await correction;await accepted(who);
  }
  const headersA={authorization:'Bearer '+a.accessToken},headersB={authorization:'Bearer '+b.accessToken};
  await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[a.account.id,crypto.randomUUID()]);
  await place(A,MARKET.x,MARKET.z);const buy=await post(s,'/v1/life2',{action:'buy',item:'life2_kite_phuong',requestId:crypto.randomUUID()},headersA);assert.equal(buy.status,200);
  await place(A,60,80);await place(B,64,82);
  await accepted(A);
  const fly=await post(s,'/v1/life2',{action:'kite',item:'square',kiteId:'life2_kite_phuong',line:18,requestId:crypto.randomUUID()},headersA);assert.equal(fly.status,200);
  const visible=await getJson(s.game+'/v1/life2',{headers:headersB});assert.equal(visible.status,200);assert.equal(visible.body.nearbyKites[0].kite_id,'life2_kite_phuong');
  await accepted(B);const denied=await post(s,'/v1/life2',{action:'kite',item:'square',kiteId:'life2_kite_phuong',line:18,requestId:crypto.randomUUID()},headersB);assert.equal(denied.status,409);assert.equal(denied.body.error,'gear_required');
  await place(A,40,45);const stamp=await post(s,'/v1/life2',{action:'stamp',item:'opera',requestId:crypto.randomUUID()},headersA);assert.equal(stamp.status,200);
  assert.deepEqual((await getJson(s.game+'/v1/life2',{headers:headersA})).body.stamps,['opera']);
  assert.deepEqual((await getJson(s.game+'/v1/life2',{headers:headersB})).body.stamps,[]);
  await place(B,MARKET.x,MARKET.z);
  const broke=await post(s,'/v1/life2',{action:'buy',item:'life2_rod_son',requestId:crypto.randomUUID()},headersB);
  assert.equal(broke.status,409);assert.equal(broke.body.error,'insufficient_funds');
  await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1000,1000,1)",[b.account.id,crypto.randomUUID()]);
  await accepted(B);
  assert.equal((await post(s,'/v1/life2',{action:'buy',item:'life2_bait',requestId:crypto.randomUUID()},headersB)).status,200);
  await place(B,40,45);
  assert.equal((await post(s,'/v1/life2',{action:'stamp',item:'opera',requestId:crypto.randomUUID()},headersB)).status,200);
 }finally{try{await Promise.all([A?.c.close(),B?.c.close()]);}finally{await s.app.stop();}}
});
