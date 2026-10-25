import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
test('homes real HTTP/WS: authentication, admission, moderated chat, limits and tombstone guard',async()=>{
  const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:10013,admin:10014}});
  try{
    assert.equal((await getJson(s.game+'/v1/homes')).status,401);
    const a=await guest(s,'ChuNha'),b=await guest(s,'BanGhe');await connectPlayer(s,'ChuNha',{auth:a});await connectPlayer(s,'BanGhe',{auth:b});
    const ha={authorization:'Bearer '+a.accessToken},hb={authorization:'Bearer '+b.accessToken};
    assert.equal((await post(s,'/v1/homes/room',{action:'join'},ha)).status,200);
    assert.equal((await post(s,'/v1/homes/room',{action:'join',target:a.account.id},hb)).status,403);
    assert.equal((await post(s,'/v1/homes/edit',{action:'settings',access:'public',guestLimit:1,requestId:crypto.randomUUID()},ha)).status,200);
    const joined=await post(s,'/v1/homes/room',{action:'join',target:a.account.id},hb);assert.equal(joined.status,200);assert.equal(joined.body.people.length,2);
    const session=s.app.get('social').sessionOf(b.account.id);assert.ok(session.entity.homeUntil>Date.now());
    assert.equal((await post(s,'/v1/homes/chat',{text:'Xin chào!'},hb)).status,200);
    const seen=await post(s,'/v1/homes/room',{action:'poll'},ha);assert.equal(seen.body.messages[0].text,'Xin chào!');
    const chat=s.app.get('chat'),ref=seen.body.messages[0].ref;
    assert.ok(!chat.recent().some(m=>m.ref===ref),'HTTP home chat never enters the street feed');
    assert.deepEqual(await chat.context(b.account.id,ref,crypto.randomUUID(),1),[]);
    assert.equal((await chat.context(b.account.id,ref,a.account.id,1))[0].text,seen.body.messages[0].text);
    const denied=await post(s,'/v1/homes/room',{action:'move',x:99,z:-1},hb);assert.equal(denied.status,400);assert.ok(session.entity.homeUntil>Date.now(),'invalid move cannot reveal a room avatar to street AOI');
    assert.equal((await post(s,'/v1/homes/edit',{action:'block',target:b.account.id,requestId:crypto.randomUUID()},ha)).status,200);
    assert.equal((await post(s,'/v1/homes/room',{action:'poll'},hb)).status,409);
    await s.app.db.tx(async q=>{await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[b.account.id]);await s.app.get('homes').erase(q,b.account.id);await q.query("UPDATE accounts SET status='deleted' WHERE id=$1",[b.account.id]);});
    assert.deepEqual((await post(s,'/v1/homes/room',{action:'poll'},ha)).body.messages,[],'erasing a guest removes their lines from the room RAM cache too');
    await assert.rejects(s.app.get('homes').room(b.account.id,{action:'join'}),/not_eligible/);
    assert.equal((await post(s,'/v1/homes/room',{action:'leave'},ha)).status,200);assert.equal(s.app.get('social').sessionOf(a.account.id).entity.homeUntil,0);
    assert.equal((await post(s,'/v1/homes/edit',{action:'settings',access:'public',guestLimit:1,requestId:crypto.randomUUID(),untrustedExtra:'not stored'},ha)).status,400);
    const young=await guest(s,'BanNho',{ageBand:'12-13'});await connectPlayer(s,'BanNho',{auth:young});
    const hy={authorization:'Bearer '+young.accessToken};assert.equal((await getJson(s.game+'/v1/homes',{headers:hy})).status,200);
    assert.equal((await post(s,'/v1/homes/room',{action:'join'},hy)).status,200,'every account allowed to play receives a home, independently of wallet age gates');
  }finally{await s.app.stop();}
});
