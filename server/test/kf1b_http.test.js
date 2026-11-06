import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {FEATURES} from '../src/main.js';
import {register as registerV2} from '../src/game/v2/registry.js';
import * as kiteFeature from '../src/game/v2/features/kite_feats.js';
import {register as registerSo} from '../src/api/so.js';
import {S2C} from '../../js/shared/protocol.js';
import {gameHourFloat} from '../../js/shared/v2/clock.js';
import * as gameClock from '../../js/shared/v2/clock.js';
import {createWeatherSchedule} from '../../js/weather.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {encodeKiteTrace,kiteEnvironment,replayKiteFlight} from '../../js/shared/v2/collectibles/kite_feats.js';

const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url)));
let server,now=Date.UTC(2026,10,6,0),account,player;
const headers=a=>({authorization:'Bearer '+a.accessToken});
const spot=kiteSpotById('square');
const beginBody=()=>({requestId:crypto.randomUUID(),spotId:'square',kiteItem:'life2_kite_song'});
const put=(a,patch={})=>{
  const s=server.app.get('sessions').byAccount.get(a.account.id);s.entity.x=spot.x;s.entity.y=0;s.entity.z=spot.z;s.entity.mode=0;s.lastAcceptT=now;Object.assign(s.entity,patch);return s;
};
test.before(async()=>{
  // Real host/auth HTTP; QA seed clock only. Production authority callbacks are unchanged.
  const schedule=createWeatherSchedule({timeMode:'pho',gameClock});
  while(now<Date.UTC(2026,10,10)&&!(gameHourFloat(now)>=9&&gameHourFloat(now)<15&&schedule.sample(now).precipitation<=.15&&schedule.sample(now).wind>=.09))now+=10000;
  const rows=FEATURES.map(([name,mod])=>name==='game/v2'?['game/v2',{register:app=>registerV2(app,{enabled:true,features:[['kite_feats',kiteFeature]]})}]:[name,mod]);
  server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',TRANSPORT:'ws'},{features:rows});server.app.nowMs=()=>now;
  registerSo(server.app,{enabled:true,bus:server.app.get('v2bus')});
  account=await guest(server,'NguoiTapDieu');player=await connectPlayer(server,'NguoiTapDieu',{auth:account});await player.c.op(S2C.SNAPSHOT);put(account);
  await server.app.db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,1)',[account.account.id,'life2_kite_song']);
});
test.after(async()=>{await server?.app.stop('kf1b-http');});

test('KF1b authenticated real HTTP begin/end/GET uses accepted session and G16 schedule; rejects client authority and raw confirm',async()=>{
  assert.equal((await getJson(server.game+'/v1/kite_feats')).status,401);
  for(const extra of ['t0','anchor','weather','hour','modelId','peerIntervals','earnedIds']){
    now+=1000;put(account);const r=await post(server,'/v1/kite_feats/begin',{...beginBody(),[extra]:{}},headers(account));assert.equal(r.status,400,r.body.error);
  }
  now+=5000;put(account);const body=beginBody(),begin=await post(server,'/v1/kite_feats/begin',body,headers(account));assert.equal(begin.status,200,JSON.stringify(begin.body));
  assert.equal(begin.body.modelId,'so.dieu.dk01');assert.equal(begin.body.requestId,body.requestId);assert.deepEqual(begin.body.anchor,{x:spot.x,y:0,z:spot.z});
  const retry=await post(server,'/v1/kite_feats/begin',body,headers(account));assert.deepEqual(retry.body,begin.body);
  assert.equal((await post(server,'/v1/kite_feats/begin',{...body,kiteItem:'life2_kite_phuong'},headers(account))).status,409);
  const input=new Int8Array(600*2);for(let i=0;i<300;i++)input[i*2+1]=100;
  now+=30000;put(account);const ending={flightId:begin.body.flightId,packed:encodeKiteTrace(input,600),sampleCount:600,reason:'stop'};
  const result=await post(server,'/v1/kite_feats/end',ending,headers(account));assert.equal(result.status,200,JSON.stringify(result.body));
  const expected=replayKiteFlight(policy,begin.body,input);assert.deepEqual(result.body.ids,expected.ids);assert.ok(result.body.ids.includes('so.dieu.dt01'));
  const again=await post(server,'/v1/kite_feats/end',ending,headers(account));assert.deepEqual(again.body,result.body);
  assert.equal((await post(server,'/v1/kite_feats/end',{...ending,reason:'tangled'},headers(account))).status,409);
  const state=await getJson(server.game+'/v1/kite_feats',{headers:headers(account)});assert.equal(state.status,200);assert.ok(state.body.feats.every(v=>!v.soPending));
  const so=await getJson(server.game+'/v1/so',{headers:headers(account)});assert.equal(so.status,200);assert.equal(so.body.entries['so.dieu.dt01'].state,'confirmed');
  assert.equal((await post(server,'/v1/kite_feats/confirm',{entryId:'so.dieu.dt01'},headers(account))).status,404);
  assert.equal((await post(server,'/v1/so',{action:'confirm',entryId:'so.dieu.dt01'},headers(account))).status,400);
});

test('KF1b HTTP rate/body/eligible/ownership/active accepted session gates precede decoding and claims',async()=>{
  now+=10000;put(account);
  const burst=[];for(let i=0;i<13;i++)burst.push(await getJson(server.game+'/v1/kite_feats',{headers:headers(account)}));
  assert.equal(burst.filter(r=>r.status===200).length,12);assert.equal(burst[12].status,429);
  now+=10000;
  const huge=await post(server,'/v1/kite_feats/end',{flightId:crypto.randomUUID(),packed:'A'.repeat(41000),sampleCount:12000,reason:'stop'},headers(account));assert.equal(huge.status,413);
  const stranger=await guest(server,'NguoiChuaTha');
  const inactive=await post(server,'/v1/kite_feats/begin',beginBody(),headers(stranger));assert.equal(inactive.status,403);assert.equal(inactive.body.error,'not_eligible');
  const P=await connectPlayer(server,'NguoiChuaTha',{auth:stranger});await P.c.op(S2C.SNAPSHOT);put(stranger);
  assert.equal((await post(server,'/v1/kite_feats/begin',beginBody(),headers(stranger))).status,409);
  await server.app.db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1",[stranger.account.id]);
  assert.equal((await getJson(server.game+'/v1/kite_feats',{headers:headers(stranger)})).status,403);
  await server.app.db.query("UPDATE accounts SET age_band='18+' WHERE id=$1",[stranger.account.id]);
  await server.app.db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,1)',[stranger.account.id,'life2_kite_song']);put(stranger);
  const begin=await post(server,'/v1/kite_feats/begin',beginBody(),headers(stranger));assert.equal(begin.status,200);
  const session=server.app.get('sessions').byAccount.get(stranger.account.id);
  server.app.bus.emit('conn:close',{conn:{data:{session}}});
  await new Promise(r=>setImmediate(r));
  const aborted=await post(server,'/v1/kite_feats/end',{flightId:begin.body.flightId,packed:'',sampleCount:0,reason:'stop'},headers(stranger));assert.equal(aborted.status,409);
});

test('KF1b real API stationary peer uses accepted STATE freshness, retains pre-disconnect time and excludes stale gaps',async()=>{
  const river=kiteSpotById('river'),peer=await guest(server,'NguoiCungTha');
  await connectPlayer(server,'NguoiCungTha',{auth:peer});
  await server.app.db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,1)',[peer.account.id,'life2_kite_song']);
  now+=10000;
  const accepted=(a,offset=0)=>{const s=put(a,{x:river.x+offset,z:river.z});return s;};
  const ownSession=accepted(account),peerSession=accepted(peer,10),activity=structuredClone(peerSession.groupActivity??[]);
  const b={...beginBody(),spotId:'river'},p={...beginBody(),spotId:'river'};
  const own=await post(server,'/v1/kite_feats/begin',b,headers(account)),other=await post(server,'/v1/kite_feats/begin',p,headers(peer));
  assert.equal(own.status,200,JSON.stringify(own.body));assert.equal(other.status,200,JSON.stringify(other.body));
  for(let i=0;i<24;i++){
    now+=1000;accepted(account);accepted(peer,10);
    await new Promise(resolve=>setTimeout(resolve,1050));
  }
  assert.deepEqual(peerSession.groupActivity??[],activity,'stationary accepted poses never fake movement activity');
  server.app.bus.emit('conn:close',{conn:{data:{session:peerSession}}});
  await new Promise(resolve=>setImmediate(resolve));
  const input=new Int8Array(480*2);for(let i=0;i<200;i++)input[i*2+1]=100;
  const end={flightId:own.body.flightId,packed:encodeKiteTrace(input,480),sampleCount:480,reason:'stop'};
  const result=await post(server,'/v1/kite_feats/end',end,headers(account));
  assert.equal(result.status,200,JSON.stringify(result.body));assert.ok(result.body.ids.includes('so.dieu.dt05'));
  // A new peer lifetime with no accepted updates must not borrow the prior
  // session spans or bridge its2.5s freshness tail into ten seconds.
  now+=5000;accepted(account);accepted(peer,10);
  const nextOwn=await post(server,'/v1/kite_feats/begin',{...b,requestId:crypto.randomUUID()},headers(account));
  const nextPeer=await post(server,'/v1/kite_feats/begin',{...p,requestId:crypto.randomUUID()},headers(peer));
  assert.equal(nextOwn.status,200);assert.equal(nextPeer.status,200);
  now+=24000;accepted(account);accepted(peer,10);
  const gap=await post(server,'/v1/kite_feats/end',{...end,flightId:nextOwn.body.flightId},headers(account));
  assert.equal(gap.status,200,JSON.stringify(gap.body));assert.equal(gap.body.ids.includes('so.dieu.dt05'),false);
  assert.equal(ownSession.accountId,account.account.id);
});

test('KF1b enabled registration is import inert and off hook touches no app/ports/routes/listeners/timers',()=>{
  const script=`import fs from 'node:fs';
    const read=fs.readFileSync;fs.readFileSync=function(file,...args){if(String(file).includes('content/v2/'))throw Error('off I/O');return read.call(this,file,...args);};
    globalThis.setInterval=()=>{throw Error('off timer');};
    const {register}=await import('./server/src/game/v2/features/kite_feats.js');
    await register(new Proxy({},{get(){throw Error('off app access');}}),{enabled:false});`;
  execFileSync(process.execPath,['--input-type=module','--eval',script],{cwd:new URL('../../',import.meta.url),stdio:'pipe'});
  assert.deepEqual(server.app.http.routes.filter(r=>r.includes('/v1/kite_feats')),['POST /v1/kite_feats/begin','POST /v1/kite_feats/end','GET /v1/kite_feats']);
});
