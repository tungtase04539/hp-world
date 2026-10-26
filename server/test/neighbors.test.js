import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bootTestServer} from './helpers/client.mjs';
import {guest,connectPlayer,post,clk,sleep} from './core_util.mjs';
import {BENCHES,benchSeatWorld} from '../../js/shared/benches.js';
import {ACTION,CAPS,EVENT,S2C,ACTION_RESULT} from '../../js/shared/protocol.js';
import {createLife} from '../src/game/life.js';
import {LIFE_POINTS} from '../../js/shared/life.js';
test('neighbors authority: transactional gifts, retry, isolation, reconnect and erase',async()=>{
 const s=await bootTestServer({INVITE_REQUIRED:'false'},{ports:{game:11582,admin:11583}});
 try{
 const a=await guest(s,'BanHangXom'),b=await guest(s,'BanHangHai'),id=a.account.id,point=LIFE_POINTS.find(p=>p.id==='opera-tea');let t=Date.now(),pos=point,sitting=true;
 const make=()=>createLife({db:s.app.db,position:()=>pos,seated:()=>sitting,now:()=>t});let life=make();
 const call=(action,item,requestId=crypto.randomUUID(),account=id)=>life.command(account,{action,item,point:point.id,requestId});
 await assert.rejects(call('neighborTalk'),/join_first/);await call('join');
 sitting=false;await assert.rejects(call('neighborTalk'),/sit_first/);sitting=true;
 await call('neighborTalk');await assert.rejects(call('neighborTalk'),/today/);
 await assert.rejects(call('neighborGift','tea'),/insufficient/);
 await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[id,crypto.randomUUID()]);
 const key=crypto.randomUUID(),first=await call('neighborGift','tea',key);assert.equal(first.progress.drink.balance,97000);
 life=make();assert.deepEqual(await call('neighborGift','tea',key),first);
 await assert.rejects(call('neighborGift','milk',key),/idempotency_conflict/);
 await call('neighborChoice','bells');pos={x:0,z:0};await assert.rejects(call('neighborTalk'),/come_closer/);pos=point;
 const other=await call('poll',undefined,crypto.randomUUID(),b.account.id);assert.equal(other.progress.neighbors,undefined);
 t+=86400000;await call('join');await call('neighborTalk');assert.equal((await call('poll')).progress.neighbors[point.id].choices[0],'bells');
 await s.app.db.tx(q=>life.erase(q,id));assert.equal((await call('poll')).progress.neighbors,undefined);
 }finally{await s.app.stop();}
});
test('neighbors real HTTP/WS seated gift receipt and rejected forged reward',async()=>{
 const s=await bootTestServer({INVITE_REQUIRED:'false'},{ports:{game:11584,admin:11585}});let timer;
 try{
  const index=BENCHES.findIndex(p=>p.id==='opera-tea'),pos=benchSeatWorld(index,0),auth=await guest(s,'BanNgoNho');
  await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2 WHERE account_id=$3',[pos.x,pos.z,auth.account.id]);
  const g=await connectPlayer(s,'BanNgoNho',{auth});await g.c.op(S2C.SNAPSHOT);
  const send=()=>g.c.state({x:g.welcome.spawn.x,z:g.welcome.spawn.z,clientMs:clk()});send();timer=setInterval(send,300);await sleep(100);
  const call=(action,item,requestId=crypto.randomUUID(),extra={})=>post(s,'/v1/life',{action,point:'opera-tea',item,requestId,...extra},{authorization:'Bearer '+auth.accessToken});
  assert.equal((await call('join')).status,200);assert.equal((await call('neighborTalk')).body.error,'sit_first');
  let seq=1;for(const [type,target,arg]of [[ACTION.CAPS,0,CAPS.SOCIAL1],[ACTION.SIT,index+1,0]]){
   const id=seq++;g.c.action(id,type,target,arg);assert.equal((await g.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===id)).args[1],ACTION_RESULT.OK);
  }
  assert.equal((await call('neighborTalk')).status,200);
  assert.equal((await call('neighborGift','tea',crypto.randomUUID(),{xp:6})).status,400);
  await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[auth.account.id,crypto.randomUUID()]);
  const key=crypto.randomUUID(),first=await call('neighborGift','tea',key);assert.equal(first.status,200);
  const replay=(await call('neighborGift','tea',key)).body;
  delete replay.serverNow;delete first.body.serverNow;assert.deepEqual(replay,first.body);
  assert.equal((await call('neighborChoice','bells')).body.progress.neighbors['opera-tea'].scene,1);
 }finally{clearInterval(timer);await s.app.stop();}
});
