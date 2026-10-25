import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
test('TAL CORE HTTP: JWT, validation, private authority and account limiter',async()=>{
 const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:10402,admin:10403}});
 try{
  assert.equal((await getJson(s.game+'/v1/talents')).status,401);
  const a=await guest(s,'NguoiPho');await connectPlayer(s,'NguoiPho',{auth:a});const headers={authorization:'Bearer '+a.accessToken};
  const read=await getJson(s.game+'/v1/talents',{headers});assert.equal(read.status,200);assert.equal(read.body.xp,0);assert.equal(read.body.earnedPoints,0);
  if(process.env.TALENT_REQUIRE_REAL==='1'){
   const cat=await getJson(s.game+'/v1/talents/catalog',{headers});assert.equal(cat.status,200);assert.equal(cat.body.nodes.length,40);assert.equal(cat.body.roles.length,8);
  }
  const cmd={apiVersion:1,reqId:crypto.randomUUID(),expectedRevision:0,kind:'set_icon',visible:false};
  const write=await post(s,'/v1/talents/command',cmd,headers);assert.equal(write.status,200);assert.equal(write.body.snapshot.showRoleIcon,false);
  const retry=await post(s,'/v1/talents/command',cmd,headers);assert.deepEqual(retry.body,write.body);
  assert.equal((await post(s,'/v1/talents/command',{...cmd,visible:true},headers)).status,409);
  assert.equal((await post(s,'/v1/talents/command',{...cmd,reqId:crypto.randomUUID(),xp:999},headers)).status,400);
  assert.equal((await post(s,'/v1/talents/command',{apiVersion:1,reqId:crypto.randomUUID(),expectedRevision:1,kind:'role_create',roleId:'craft',config:{}},headers)).status,503);
  assert.equal((await post(s,'/v1/talents/observe',{xp:100},headers)).status,404);
  // DB fixture exercises the installed trusted adapter, never a client fact route.
  const offerId=crypto.randomUUID(),to=Date.now()-1000,from=to-120000;
  await s.app.db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,accepted_at,finished_at,expires_at) VALUES($1,$2,'shipper','done',$3,$4,$4)",[a.account.id,offerId,new Date(from),new Date(to)]);
  const falseInterval={sourceId:'jobs3:'+offerId+':1',accountId:a.account.id,category:'work',kind:'contract',fromMs:from-1000,toMs:to,activeSeconds:121,evidence:{service:'jobs3',entityId:offerId,revision:0}};
  await assert.rejects(s.app.db.tx(q=>s.app.get('talents').observe(q,falseInterval)),/not_eligible/);
  await s.app.db.tx(q=>s.app.get('talentBridge').jobFinished(q,a.account.id,offerId));
  assert.equal((await s.app.get('talents').state(a.account.id)).xp,10);
  const requests=await Promise.all(Array.from({length:12},()=>getJson(s.game+'/v1/talents',{headers})));assert.ok(requests.some(r=>r.status===429));
 }finally{await s.app.stop();}
});
