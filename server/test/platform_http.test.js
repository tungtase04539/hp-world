import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { guest } from './core_util.mjs';

test('D11 two-stage admin mail reaches one account; claim and hot config survive HTTP retries',async()=>{
  const s=await bootTestServer({INVITE_REQUIRED:'false'},{ports:{game:9760,admin:9761}});
  try {
    const one=await guest(s,'Ngan'),two=await guest(s,'Binh');
    const auth={authorization:'Bearer '+one.accessToken,'content-type':'application/json'};
    const owner={authorization:'Bearer '+s.config.secrets.adminToken,'content-type':'application/json'};
    const admin=(path,body)=>getJson(s.admin+'/admin/api/platform/'+path,{method:'POST',headers:owner,body:JSON.stringify(body)});
    const draft=await admin('mail/draft',{subjectVi:'Có quà đây, bạn ơi',subjectEn:'A gift for you',bodyVi:'Đền bù chút tiền đi đường nhé.',bodyEn:'A little travel compensation.',attachments:[{kind:'money',amount:900}],audience:{kind:'accounts',ids:[one.account.id]},expiresAt:new Date(Date.now()+86400000).toISOString()});
    assert.equal(draft.status,200,JSON.stringify(draft.body));
    const drafts=await getJson(s.admin+'/admin/api/platform/mail/drafts',{headers:owner});assert.equal(drafts.body.length,1);
    assert.equal(drafts.body[0].body_vi,'Đền bù chút tiền đi đường nhé.');
    assert.equal(drafts.body[0].body_en,'A little travel compensation.');
    const before=await getJson(s.game+'/v1/platform/mail',{headers:auth});assert.equal(before.body.length,0);
    const approved=await admin('mail/'+draft.body.id+'/approve',{});assert.equal(approved.status,200,JSON.stringify(approved.body));
    assert.equal(approved.body.recipients,1);
    const retryApproval=await admin('mail/'+draft.body.id+'/approve',{});
    assert.equal(retryApproval.body.already,true);assert.equal(retryApproval.body.recipients,1);
    const platform=s.app.get('platform');
    await platform.putContent('announcement','c2b.notice',{vi:'Thông báo',en:'Notice',active:true});
    await platform.putContent('announcement','c2b.notice',{active:false});
    assert.deepEqual(await platform.content('announcement'),[]);
    const inbox=await getJson(s.game+'/v1/platform/mail',{headers:auth});assert.equal(inbox.body.length,1);
    const other=await getJson(s.game+'/v1/platform/mail',{headers:{authorization:'Bearer '+two.accessToken}});assert.equal(other.body.length,0);
    const claim=()=>getJson(s.game+'/v1/platform/mail/'+draft.body.id+'/claim',{method:'POST',headers:auth,body:'{}'});
    assert.equal((await claim()).body.already,false);assert.equal((await claim()).body.already,true);
    const save=await admin('config',{prices:{tea:1500},rates:{},flags:{festival:true},event:null});assert.equal(save.status,200,JSON.stringify(save.body));
    assert.equal((await getJson(s.game+'/v1/platform/config')).body.value.prices.tea,1500);
    const back=await admin('config/rollback',{revision:save.body.revision});assert.equal(back.status,200);
    assert.ok(back.body.revision>save.body.revision);
    let clock=0;const race=s.app.get('raceGuardFactory')({checkpoints:[{x:0,z:0,radius:3}],speedMps:{walk:5},now:()=>clock});
    race.sample(one.account.id,'race.demo.1',0,0,'walk');clock=100;
    assert.equal(race.sample(one.account.id,'race.demo.1',100,0,'walk').reason,'position_jump');
    await new Promise(resolve=>setTimeout(resolve,20));
    const flags=await getJson(s.admin+'/admin/api/platform/race-flags',{headers:owner});
    assert.equal(flags.status,200);assert.equal(flags.body[0].reason,'position_jump');
    const reviewed=await admin('race-flags/'+flags.body[0].id+'/review',{});assert.equal(reviewed.body.reviewed,true);
    assert.equal((await getJson(s.admin+'/admin/api/platform/race-flags',{headers:owner})).body.length,0);
    const pushKey=await getJson(s.game+'/v1/platform/push/key');assert.equal(pushKey.status,200);assert.ok(pushKey.body.publicKey.length>50);
    const endpoint='https://fcm.googleapis.com/fcm/send/test-d11';
    const sub=await getJson(s.game+'/v1/platform/push/subscribe',{method:'POST',headers:auth,body:JSON.stringify({endpoint,keys:{p256dh:'a'.repeat(80),auth:'b'.repeat(22)}})});
    assert.equal(sub.status,200,JSON.stringify(sub.body));
    const off=await getJson(s.game+'/v1/platform/push/unsubscribe',{method:'POST',headers:auth,body:JSON.stringify({endpoint})});assert.equal(off.body.enabled,false);
  } finally {await s.app.stop();}
});
