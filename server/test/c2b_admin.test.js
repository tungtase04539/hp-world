import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';

test('C2B admin deletion queue reports a connected game player as online',async()=>{
  const s=await bootTestServer({INVITE_REQUIRED:'false'});
  try {
    const a=await guest(s,'KiemTra');
    await connectPlayer(s,'KiemTra',{auth:a});
    const request=await post(s,'/v1/account/delete-request',{accessToken:a.accessToken});
    assert.equal(request.status,200);
    const result=await getJson(s.admin+'/admin/api/deletions',{headers:{authorization:'Bearer '+s.config.secrets.adminToken}});
    assert.equal(result.status,200);
    assert.equal(result.body.requests.find(r=>r.accountId===a.account.id).online,true);
  } finally {await s.app.stop();}
});
