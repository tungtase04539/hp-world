import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {FEATURES} from '../src/main.js';
import {register as registerV2} from '../src/game/v2/registry.js';
import * as kiteFeature from '../src/game/v2/features/kite_feats.js';
import {register as registerSo} from '../src/api/so.js';
import {loadSoCatalog} from '../src/game/so.js';
import {S2C} from '../../js/shared/protocol.js';
import {GEAR,MARKET} from '../../js/shared/life2.js';
import {gameHourFloat} from '../../js/shared/v2/clock.js';
import * as gameClock from '../../js/shared/v2/clock.js';
import {createWeatherSchedule} from '../../js/weather.js';
import {kiteSpotById} from '../../js/shared/kite_spots.js';
import {kiteModelForItem,encodeKiteTrace,replayKiteFlight} from '../../js/shared/v2/collectibles/kite_feats.js';

test('NX171 real PGlite HTTP buys dk04 and dk08, charges exact prices and confirms dk04 after an authoritative KF1 flight',async t=>{
  const features=FEATURES.map(([name,mod])=>name==='game/v2'?['game/v2',{register:app=>registerV2(app,{enabled:true,features:[['kite_feats',kiteFeature]]})}]:[name,mod]);
  // startServer calls createDb with this explicit in-memory PGlite config.
  const s=await bootTestServer({DB_DRIVER:'pglite',PGLITE_DIR:'memory',INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',TRANSPORT:'ws'},{features});
  t.after(()=>s.app.stop('nx171-kites'));
  registerSo(s.app,{enabled:true,bus:s.app.get('v2bus')});
  let now=Date.UTC(2026,10,6,0);const schedule=createWeatherSchedule({timeMode:'pho',gameClock});
  while(now<Date.UTC(2026,10,10)&&!(gameHourFloat(now)>=9&&gameHourFloat(now)<15&&schedule.sample(now).precipitation<=.15&&schedule.sample(now).wind>=.09))now+=10000;
  assert.ok(now<Date.UTC(2026,10,10),'fixture finds authoritative fair weather');s.app.nowMs=()=>now;
  const account=await guest(s,'NguoiMuaDieu'),headers={authorization:'Bearer '+account.accessToken};
  const player=await connectPlayer(s,'NguoiMuaDieu',{auth:account});await player.c.op(S2C.SNAPSHOT);
  const put=(x,z)=>{const session=s.app.get('sessions').byAccount.get(account.account.id);Object.assign(session.entity,{x,y:0,z,mode:0});session.lastAcceptT=now;};
  await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[account.account.id,crypto.randomUUID()]);
  assert.equal((await post(s,'/v1/life2',{action:'buy',item:'life2_kite_dk04',requestId:crypto.randomUUID()})).status,401);
  put(MARKET.x,MARKET.z);let balance=100000;
  for(const [item,price,model]of [
    ['life2_kite_dk04',7000,'so.dieu.dk04'],['life2_kite_dk08',7000,'so.dieu.dk08'],
    ['life2_kite_phuong',7000,'so.dieu.dk02'],['life2_kite_song',7000,'so.dieu.dk01'],['life2_kite_sao',8500,'so.dieu.dk03'],
  ]){
    // LIFE2 uses the real-time limiter: pace purchase/retry/state triplets.
    await new Promise(resolve=>setTimeout(resolve,1000));
    now+=1000;put(MARKET.x,MARKET.z);
    const body={action:'buy',item,requestId:crypto.randomUUID()};
    const bought=await post(s,'/v1/life2',body,headers);
    assert.equal(bought.status,200,item+' purchase: '+JSON.stringify(bought.body));
    assert.deepEqual((await post(s,'/v1/life2',body,headers)).body,bought.body,'retry charges once');
    balance-=price;
    assert.equal(GEAR.kites.find(k=>k.id===item)?.price,price);
    const wallet=await s.app.db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY balance_version DESC LIMIT 1',[account.account.id]);
    assert.equal(Number(wallet.balance),balance,item+' exact wallet debit');
    const state=await getJson(s.game+'/v1/life2',{headers});assert.equal(state.status,200);
    assert.equal(Number(state.body.items.find(i=>i.item_id===item)?.quantity),1);
    assert.equal(kiteModelForItem(loadSoCatalog(),item),model);
  }
  const spot=kiteSpotById('square');put(spot.x,spot.z);
  const begin=await post(s,'/v1/kite_feats/begin',{requestId:crypto.randomUUID(),spotId:spot.id,kiteItem:'life2_kite_dk04'},headers);
  assert.equal(begin.status,200,JSON.stringify(begin.body));assert.equal(begin.body.modelId,'so.dieu.dk04');
  const input=new Int8Array(600*2);for(let i=0;i<300;i++)input[i*2+1]=100;now+=30000;put(spot.x,spot.z);
  const body={flightId:begin.body.flightId,packed:encodeKiteTrace(input,600),sampleCount:600,reason:'stop'};
  const ended=await post(s,'/v1/kite_feats/end',body,headers);assert.equal(ended.status,200,JSON.stringify(ended.body));
  const policy=JSON.parse(fs.readFileSync(new URL('../../content/v2/collectibles/kite_policy.json',import.meta.url)));
  assert.deepEqual(ended.body.ids,replayKiteFlight(policy,begin.body,input).ids);
  assert.ok(ended.body.ids.includes('so.dieu.dt01'));assert.equal(ended.body.qualifiedModel,'so.dieu.dk04');
  const so=await getJson(s.game+'/v1/so',{headers});assert.equal(so.status,200);
  for(const id of ['dk04','dk08','dk01','dk02','dk03','dt01'])assert.equal(so.body.entries['so.dieu.'+id]?.state,'confirmed',id+' Sổ confirmation');
  assert.deepEqual((await post(s,'/v1/kite_feats/end',body,headers)).body,ended.body);
});
