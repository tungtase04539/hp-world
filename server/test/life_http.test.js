import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootTestServer,getJson } from './helpers/client.mjs';
import { guest,connectPlayer,post,clk,sleep } from './core_util.mjs';
import { LIFE_POINTS } from '../../js/shared/life.js';
import { seatCafe } from '../../js/life_transport.js';
import { BENCHES,benchSeatWorld } from '../../js/shared/benches.js';
import { ACTION,CAPS,EVENT,S2C,ACTION_RESULT } from '../../js/shared/protocol.js';
test('LD-LIFE1 real HTTP + two WS clients: position, turns, award, D1 seating and idempotent purchase',async()=>{
  const gamePort=Number(process.env.LIFE_GAME_PORT||0);
  const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:gamePort,admin:gamePort?gamePort+1:0}}),timers=[];
  try{
    assert.equal((await post(s,'/v1/life',{})).status,401);
    async function player(nick,p){
      const auth=await guest(s,nick);await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[p.x,p.z,auth.account.id]);
      const g=await connectPlayer(s,nick,{auth});await g.c.op(S2C.SNAPSHOT);
      const send=()=>g.c.state({x:g.welcome.spawn.x,z:g.welcome.spawn.z,clientMs:clk()});send();timers.push(setInterval(send,300));await sleep(100);
      return {...g,auth};
    }
    const chess=LIFE_POINTS.find(p=>p.id==='chess-opera'),a=await player('BanCoMot',chess),b=await player('BanCoHai',{x:chess.x+1,z:chess.z});
    const call=(who,action,point,extra={})=>post(s,'/v1/life',{action,point,requestId:crypto.randomUUID(),...extra},{authorization:'Bearer '+who.auth.accessToken});
    assert.equal((await call(a,'join',chess.id)).status,200);assert.equal((await call(b,'join',chess.id)).status,200);
    assert.equal((await call(b,'move',chess.id,{from:27,to:36})).body.error,'wait_turn');
    const moved=await call(a,'move',chess.id,{from:54,to:45});assert.equal(moved.body.game.ply,1);
    assert.deepEqual(moved.body.game.last,{from:54,to:45});assert.equal(moved.body.game.moveLog[0].text,'Tốt 9 tiến 1');
    const seen=await call(b,'poll',chess.id);assert.equal(seen.body.game.ply,1);assert.deepEqual(seen.body.game.last,moved.body.game.last);
    assert.equal((await call(b,'move',chess.id,{from:27,to:36})).body.game.ply,2);assert.equal((await call(b,'resign',chess.id)).body.game.winner,'red');
    assert.ok((await call(a,'poll',chess.id)).body.achievements.some(a=>a.achievement==='garden_chess'));
    const index=BENCHES.findIndex(p=>p.id==='opera-tea'),cafe=BENCHES[index],c=await player('BanTra',benchSeatWorld(index,0));
    await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[c.auth.account.id,crypto.randomUUID()]);
    assert.equal((await call(a,'join',cafe.id)).body.error,'come_closer');assert.equal((await call(c,'join',cafe.id)).status,200);
    assert.equal((await call(c,'drink',cafe.id,{item:'tea'})).body.error,'sit_first');
    const action=async(id,type,target=0,arg=0)=>{c.c.action(id,type,target,arg);const result=await c.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===id);assert.equal(result.args[1],ACTION_RESULT.OK);};
    await action(1,ACTION.CAPS,0,CAPS.SOCIAL1);await action(2,ACTION.SIT,index+1,0);
    const requestId=crypto.randomUUID();const first=await call(c,'drink',cafe.id,{item:'tea',requestId}),second=await call(c,'drink',cafe.id,{item:'tea',requestId});
    assert.equal(first.status,200);assert.equal(first.body.progress.drink.balance,97000);assert.equal(second.body.progress.drink.balance,97000);
    assert.equal((await s.app.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source='life_drink'")).n,1);
    assert.equal((await call(c,'drink',cafe.id,{item:'tea',price:0})).status,400);
    const d=await player('BanCafeHai',benchSeatWorld(index,1));
    const e=await player('BanCafeBa',benchSeatWorld(index,0));
    let seq=10;
    const bench=async(who,type,target=0,arg=0)=>{
      const id=seq++;who.c.action(id,type,target,arg);
      return (await who.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===id)).args[1];
    };
    for(const who of [d,e])assert.equal(await bench(who,ACTION.CAPS,0,CAPS.SOCIAL1),ACTION_RESULT.OK);
    await call(d,'join',cafe.id);assert.equal(await bench(d,ACTION.SIT,index+1,1),ACTION_RESULT.OK);
    await call(c,'leave',cafe.id);await bench(c,ACTION.STAND);
    const joined=await call(e,'join',cafe.id);assert.equal(joined.body.you,1); // membership index collides with B's chair
    assert.equal(await seatCafe(4,async seat=>await bench(e,ACTION.SIT,index+1,seat)===ACTION_RESULT.OK,()=>call(e,'leave',cafe.id)),true);
    assert.equal(s.app.get('benches').seatOf(s.app.get('sessions').byAccount.get(d.auth.account.id)).seat,1);
    assert.equal(s.app.get('benches').seatOf(s.app.get('sessions').byAccount.get(e.auth.account.id)).seat,0);
    await s.app.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000,100000,1)",[e.auth.account.id,crypto.randomUUID()]);
    const drink=await call(e,'drink',cafe.id,{item:'tea'});assert.equal(drink.status,200);assert.equal(drink.body.progress.drink.balance,97000);

  }finally{for(const timer of timers)clearInterval(timer);await s.app.stop();}
});
