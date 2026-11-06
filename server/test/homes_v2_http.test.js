import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {bootTestServer,getJson,testConfig} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {backfillLegacyApartments} from '../src/game/homes.js';
const fixture=()=>JSON.parse(fs.readFileSync(new URL('../../tests/v2/fixtures/g7_legacy_home.json',import.meta.url),'utf8'));
test('G7 flag off: v2 endpoints 404 and legacy HTTP / room snapshots byte-equal to captured base',async()=>{
 assert.equal(typeof backfillLegacyApartments,'function');
 const s=await bootTestServer({V2_ENABLED:'false',INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'});
 try{
  assert.equal((await getJson(s.game+'/v1/homes/v2')).status,404);
  assert.equal((await post(s,'/v1/homes/v2/act',{})).status,404);
  const a=await guest(s,'ChuG7');await connectPlayer(s,'ChuG7',{auth:a});const id=a.account.id,headers={authorization:'Bearer '+a.accessToken};
  await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,1000000,1)",[id,'g7:http:'+id]);
  await s.app.get('economy').transact(id,{action:'buy',item:'home_chair',requestId:crypto.randomUUID()});
  assert.equal((await post(s,'/v1/homes/edit',{action:'layout',layout:[{item:'home_chair',x:1,z:1,rotation:0}],revision:0,requestId:crypto.randomUUID()},headers)).status,200);
  assert.equal((await post(s,'/v1/homes/edit',{action:'settings',access:'public',guestLimit:8,requestId:crypto.randomUUID()},headers)).status,200);
  const normalize=v=>JSON.parse(JSON.stringify(v,(k,x)=>k==='display_name'?'<name>':x===id?'<account>':x));
  const state=(await getJson(s.game+'/v1/homes',{headers})).body;
  const joined=await s.app.get('homes').room(id,{action:'join'}),moved=await s.app.get('homes').room(id,{action:'move',x:1,z:1});
  assert.equal(JSON.stringify(normalize({state,joined,moved})),JSON.stringify(fixture()));
 }finally{await s.app.stop();}
});
test('G7 enabled HTTP uses identity gate and table-driven act service without a new timer',async()=>{
 const config={...testConfig({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'}),v2:{enabled:true}};
 const s=await bootTestServer({}, {config});
 try{
  assert.equal((await getJson(s.game+'/v1/homes/v2')).status,401);
  const a=await guest(s,'NhaG7'),headers={authorization:'Bearer '+a.accessToken};await connectPlayer(s,'NhaG7',{auth:a});
  const state=await getJson(s.game+'/v1/homes/v2',{headers});assert.equal(state.status,200);assert.equal(state.body.active,'ward_bed');
  const b={action:'rent',houseId:'room',requestId:crypto.randomUUID()};const result=await post(s,'/v1/homes/v2/act',b,headers);assert.equal(result.status,200);assert.equal(result.body.active,'room');
  assert.deepEqual((await post(s,'/v1/homes/v2/act',b,headers)).body,result.body);
 }finally{await s.app.stop();}
});
