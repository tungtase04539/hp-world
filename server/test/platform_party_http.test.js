import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { connectPlayer, sleep } from './core_util.mjs';

test('D11 three live clients form a party; server splits verified shared reward once',async()=>{
  const s=await bootTestServer({INVITE_REQUIRED:'false'},{ports:{game:9760,admin:9761}});
  const players=[];
  try {
    for(const name of ['Lan','Hoa','Minh']) players.push(await connectPlayer(s,name));
    const ids=players.map(x=>x.account.id);
    for(const friend of ids.slice(1)) {
      await s.app.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,1,'code'),($2,$1,$3,'code')",[friend,ids[0],friend===ids[1]?1:2]);
    }
    await sleep(300);
    const p=s.app.get('platform');
    const invites=new Map();
    for(const id of ids.slice(1)) {
      const invitation=await p.invite(ids[0],id);
      invites.set(id,invitation.id);
      await p.accept(id,invitation.id);
    }
    assert.equal((await p.partyOf(ids[0])).members.length,3);
    const unauth=await getJson(s.game+'/v1/platform/party/chat',{headers:{authorization:'Bearer '+players[0].tokens.accessToken}});
    assert.equal(unauth.status,403);
    for(const [i,id] of ids.entries()) await s.app.db.query("INSERT INTO identities(provider,subject,account_id) VALUES('google',$1,$2)",['opaque'+i,id]);
    const sent=await getJson(s.game+'/v1/platform/party/chat',{method:'POST',headers:{authorization:'Bearer '+players[0].tokens.accessToken,'content-type':'application/json'},body:JSON.stringify({text:'Chào cả nhóm'})});
    assert.equal(sent.status,200,JSON.stringify(sent.body));
    const received=await getJson(s.game+'/v1/platform/party/chat',{headers:{authorization:'Bearer '+players[1].tokens.accessToken}});
    assert.equal(received.body[0].text,'Chào cả nhóm');
    await sleep(50);
    const sessions=ids.map(id=>s.app.get('social').sessionOf(id));
    assert.ok(sessions.every(x=>x?.entity),JSON.stringify(sessions.map(x=>x&&({state:x.state,x:x.entity?.x,z:x.entity?.z,channel:x.channel}))));
    for(const x of sessions.slice(1)) s.app.get('platformTeleport').move(x,sessions[0]);
    const paid=await p.rewardParty('job.shared.1',ids[0],100);
    assert.deepEqual(paid.shares.map(x=>x.amount),[34,33,33]);
    await p.rewardParty('job.shared.1',ids[0],100);
    for(const id of ids) assert.equal((await s.app.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='platform'",[id])).n,1);
    await p.leave(ids[2]);
    await assert.rejects(p.accept(ids[2],invites.get(ids[2])),/invite_consumed/);
    const auth=id=>({authorization:'Bearer '+players[ids.indexOf(id)].tokens.accessToken});
    const before=await getJson(s.game+'/v1/platform/party/chat',{method:'POST',headers:{...auth(ids[1]),'content-type':'application/json'},body:JSON.stringify({text:'Tin từ Hoa'})});
    assert.equal(before.status,200);
    await s.app.db.query("INSERT INTO social_blocks(account_id,target_id,kind) VALUES($1,$2,'block')",[ids[0],ids[1]]);
    for(const id of ids.slice(0,2)) {
      const history=await getJson(s.game+'/v1/platform/party/chat',{headers:auth(id)});
      assert.equal(history.status,200);
      assert.equal(history.body.some(x=>x.account_id===ids[1-(ids.indexOf(id))]),false);
      const denied=await getJson(s.game+'/v1/platform/party/chat',{method:'POST',headers:{...auth(id),'content-type':'application/json'},body:JSON.stringify({text:'Không được gửi'} )});
      assert.equal(denied.status,403);
    }
    await p.leave(ids[0]);assert.equal((await p.partyOf(ids[1])).members.length,1);
  } finally {for(const x of players) await x.c.close();await s.app.stop();}
});
