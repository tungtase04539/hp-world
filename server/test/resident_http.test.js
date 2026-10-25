import test from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer,getJson } from './helpers/client.mjs';
import { guest,post } from './core_util.mjs';
test('resident real HTTP: authentication, account isolation, input limits and idempotent learning save',async()=>{
  const s=await bootTestServer({INVITE_REQUIRED:'false'},{ports:{game:10133,admin:10134}});
  try {
    assert.equal((await getJson(s.game+'/v1/resident')).status,401);
    const a=await guest(s,'BanMoiMot'),b=await guest(s,'BanMoiHai');
    const headers={authorization:'Bearer '+a.accessToken},body={progress:{version:1,done:{phone:'done'}}};
    assert.equal((await post(s,'/v1/resident',body,headers)).status,200);
    assert.equal((await post(s,'/v1/resident',body,headers)).status,200);
    assert.equal((await getJson(s.game+'/v1/resident',{headers})).body.progress.done.phone,'done');
    assert.deepEqual((await getJson(s.game+'/v1/resident',{headers:{authorization:'Bearer '+b.accessToken}})).body.progress.done,{});
    assert.equal((await post(s,'/v1/resident',{...body,accountId:b.account.id},headers)).status,400);
    assert.equal((await post(s,'/v1/resident',{progress:{version:1,done:null}},headers)).status,400);
    assert.equal((await getJson(s.admin+'/admin/api/resident/metrics')).status,404);
    await s.app.db.query("UPDATE accounts SET status='banned' WHERE id=$1",[b.account.id]);
    assert.equal((await getJson(s.game+'/v1/resident',{headers:{authorization:'Bearer '+b.accessToken}})).status,403);
  }finally{await s.app.stop();}
});
