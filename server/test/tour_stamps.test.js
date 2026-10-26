import test from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer} from './helpers/client.mjs';
import {guest,post} from './core_util.mjs';
test('stamp HTTP auth, validation, retry, account isolation and cascade',async()=>{
 const s=await bootTestServer({INVITE_REQUIRED:'false'});
 try{
  const a=await guest(s,'StampA'),b=await guest(s,'StampB');
  const headers={authorization:`Bearer ${a.accessToken}`};
  assert.equal((await fetch(s.game+'/v1/tour/stamps')).status,401);
  assert.equal((await post(s,'/v1/tour/stamps',{id:'unknown'},headers)).status,400);
  for(let i=0;i<2;i++){const r=await post(s,'/v1/tour/stamps',{id:'stamp.opera'},headers);assert.equal(r.status,200);assert.deepEqual(r.body.stamps,['stamp.opera']);}
  assert.deepEqual((await(await fetch(s.game+'/v1/tour/stamps',{headers:{authorization:`Bearer ${b.accessToken}`}})).json()).stamps,[]);
  await s.app.db.query('DELETE FROM accounts WHERE id=$1',[a.account.id]);
  assert.equal((await s.app.db.one('SELECT count(*)::int AS n FROM tour_stamps')).n,0);
 }finally{await s.app.stop();}
});
