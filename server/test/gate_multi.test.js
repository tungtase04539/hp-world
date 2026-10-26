import test from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {instanceStore} from '../src/game/talent/store.js';
import {missionDefinitions} from '../../content/talent/group/catalog.js';

test('GATE-MULTI: private group resume survives reads without exposing module evidence',async()=>{
 const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:11362,admin:11363}});
 try{
  assert.equal((await getJson(s.game+'/v1/talents/groups')).status,401);
  const a=await guest(s,'NhomMot');await connectPlayer(s,'NhomMot',{auth:a});
  const b=await guest(s,'NhomHai');await connectPlayer(s,'NhomHai',{auth:b});
  const headers={authorization:'Bearer '+a.accessToken},other={authorization:'Bearer '+b.accessToken};
  const store=instanceStore(),id=crypto.randomUUID();
  const session={id,kind:'group',definitionId:'dinner',ownerId:a.account.id,state:'forming',revision:0,catalogVersion:'talent-1',catalogSnapshot:missionDefinitions.find(m=>m.id==='dinner'),members:[{accountId:a.account.id,roleId:null,ready:false,joinedAt:Date.now()}],steps:[],createdAt:Date.now(),privateEvidence:'must never leave server'};
  await s.app.db.tx(async q=>{await store.claim(q,a.account.id,id);await store.save(q,session);});
  for(let i=0;i<2;i++){
   const read=await getJson(s.game+'/v1/talents/groups',{headers});assert.equal(read.status,200);assert.equal(read.body.accountId,a.account.id);assert.equal(read.body.groups[0].instanceId,id);assert.equal(read.body.groups.length,1);assert.ok(!JSON.stringify(read.body).includes('must never'));assert.ok(!Object.hasOwn(read.body.groups[0],'catalogSnapshot'));
  }
  const cached=await fetch(s.game+'/v1/talents/groups',{headers});assert.equal(cached.headers.get('cache-control'),'private, no-store');await cached.arrayBuffer();
  const hidden=await getJson(s.game+'/v1/talents/groups',{headers:other});assert.equal(hidden.status,200);assert.deepEqual(hidden.body.groups,[]);
  // Production adapters create a forming group; UI intents alone cannot finish or mint rewards.
  const cmd={apiVersion:1,reqId:crypto.randomUUID(),expectedRevision:0,kind:'group_create',missionId:'dinner',ranked:false};
  const created=await post(s,'/v1/talents/command',cmd,other);assert.equal(created.status,200);assert.equal(created.body.result.state,'forming');
  const denied=await post(s,'/v1/talents/command',{apiVersion:1,reqId:crypto.randomUUID(),expectedRevision:created.body.snapshot.revision,kind:'group_action',instanceId:created.body.result.id,actionId:'finish',payload:{}},other);
  assert.equal(denied.status,409);assert.equal(denied.body.code,'active_session');
  assert.equal((await s.app.db.one('SELECT xp FROM game.talent_accounts WHERE account_id=$1',[b.account.id])).xp,0);
  assert.equal((await s.app.db.one("SELECT count(*)::int n FROM game.club_ledger WHERE source='talent_group'")).n,0);
 }finally{await s.app.stop();}
});
