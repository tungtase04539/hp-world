import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {ACTION,CAPS,EVENT,S2C,ACTION_RESULT} from '../../js/shared/protocol.js';
import {loadPlayer,saveRoleplay} from '../src/game/persist.js';
const event=(type,id)=>m=>m.op===S2C.EVENT && m.type===type && (id===undefined||m.args[0]===id);
const look=m=>(m.args[2]>>>0)&255;
test('D1 real HTTP + WS: auth, paid outfit ownership, committed neighbour LOOK, replay and reconnect',async()=>{
  const start=new Date(Date.now()-60000).toISOString(),end=new Date(Date.now()+60000).toISOString();
  const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',DEMO_START:start,DEMO_END:end},{ports:{game:9708,admin:9709}});
  try{
    assert.equal((await getJson(s.game+'/v1/economy')).status,401);
    const auth=await guest(s,'NguoiMua');const A=await connectPlayer(s,'NguoiMua',{auth});await A.c.op(S2C.SNAPSHOT);
    const other=await guest(s,'NguoiXem');
    await s.app.db.query('UPDATE characters SET pos_x=$2,pos_z=$3 WHERE account_id=$1',[other.account.id,A.welcome.spawn.x+2,A.welcome.spawn.z]);
    const B=await connectPlayer(s,'NguoiXem',{auth:other});await B.c.op(S2C.SNAPSHOT);
    const headers={authorization:'Bearer '+auth.accessToken};
    await s.app.get('quest3').state(auth.account.id,await s.app.get('quest3Authority').context(auth.account.id));
    await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',9000000,9000000,1)",[auth.account.id,crypto.randomUUID()]);
    const send=(action,item,requestId=crypto.randomUUID())=>post(s,'/v1/economy',{action,item,requestId},headers);
    assert.equal((await send('equip','n2_hai_dang')).status,403);
    assert.equal((await send('buy','n2_phuong_do')).status,200);
    const key=crypto.randomUUID();assert.equal((await send('equip','n2_phuong_do',key)).status,200);
    const observed=await B.c.wait(event(EVENT.LOOK,A.welcome.netId));assert.equal(look(observed),32);
    assert.equal((await loadPlayer(s.app.db,auth.account.id)).character.appearance[4],32);
    // A delayed free wardrobe save and direct paid ACTION cannot bypass the wallet.
    await saveRoleplay(s.app.db,auth.account.id,1,0);
    assert.equal((await loadPlayer(s.app.db,auth.account.id)).character.appearance[4],32);
    A.c.action(11,ACTION.OUTFIT,0,33);
    assert.equal((await A.c.wait(event(EVENT.ACTION_RESULT,11))).args[1],ACTION_RESULT.DENIED);
    assert.equal((await send('equip','n2_phuong_do',key)).status,200);
    const state=await getJson(s.game+'/v1/economy',{headers});assert.equal(state.status,200);assert.ok(state.body.titles.includes('demo_pioneer'));
    const R=await connectPlayer(s,'NguoiMua',{auth});await R.c.op(S2C.SNAPSHOT);R.c.action(12,ACTION.CAPS,0,CAPS.SOCIAL1);
    assert.equal(look(await R.c.wait(event(EVENT.LOOK,R.welcome.netId))),32);
    assert.equal((await post(s,'/v1/economy',{action:'buy',item:'port_car',requestId:crypto.randomUUID(),price:0},headers)).status,400);
  }finally{await s.app.stop();}
});
