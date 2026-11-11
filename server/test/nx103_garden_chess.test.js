import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createLife } from '../src/game/life.js';
import { LIFE_POINTS } from '../../js/shared/life.js';
import { chooseMove } from '../../js/shared/xiangqi.js';

async function setup(t) {
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  t.after(()=>db.close());
  await migrate(db);
  const ids=[];
  for(let i=0;i<2;i++)ids.push((await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id);
  const point=LIFE_POINTS.find(p=>p.kind==='chess');
  let clock=100000;
  const positions=new Map(ids.map(id=>[id,{...point,mode:0}]));
  const opts={db,now:()=>clock,hour:()=>6,position:id=>positions.get(id)};
  let svc=createLife(opts);
  const request=(action,extra={})=>({action,point:point.id,requestId:randomUUID(),...extra});
  const command=(id,body)=>svc.command(id,body);
  return {
    db,ids,point,request,command,
    call:(id,action,extra={})=>command(id,request(action,extra)),
    now:()=>clock,advance:ms=>clock+=ms,restart:()=>{svc=createLife(opts);},
    room:async()=>(await db.one('SELECT state FROM life_rooms WHERE id=$1',[point.id+':1'])).state
  };
}

async function awards(db,id=null) {
  return (await db.one(`SELECT COALESCE(sum(value),0)::int AS n FROM life_achievements
    WHERE achievement='garden_chess' AND ($1::uuid IS NULL OR account_id=$1::uuid)`,[id])).n;
}

test('NX103 SEC-M3: three zero-time join/resign rounds grant no garden_chess awards',async t=>{
  const h=await setup(t),[a,b]=h.ids;
  const started=h.now(),before=await awards(h.db),requestIds=new Set();
  for(let round=0;round<3;round++){
    for(const [id,action] of [[a,'join'],[b,'join'],[b,'resign']]){
      const body=h.request(action);
      assert.ok(!requestIds.has(body.requestId));requestIds.add(body.requestId);
      const result=await h.command(id,body);
      assert.equal(result.serverAt,started);
      assert.equal(result.game.ply,0);
      if(action==='resign'){
        assert.equal(result.game.winner,'red');
        assert.equal(result.game.reason,'resign');
        assert.equal((await h.room()).rewarded,true);
      }
    }
  }
  const after=await awards(h.db),delta=after-before;
  t.diagnostic('NX103 SEC-M3 '+JSON.stringify({rounds:3,elapsedFakeMs:h.now()-started,awardsBefore:before,awardsAfter:after,awardDelta:delta,freshRequestIds:requestIds.size}));
  assert.equal(h.now()-started,0);
  assert.equal(delta,0,'SEC-M3 must not award a winner before both sides legally move');
});

test('NX103 a red move alone gives neither resigning side a garden_chess award',async t=>{
  const h=await setup(t),[a,b]=h.ids;
  for(const resigning of [b,a]){
    await h.call(a,'join');await h.call(b,'join');
    const moved=await h.call(a,'move',{from:54,to:45});
    assert.equal(moved.game.ply,1);
    assert.deepEqual(moved.game.moveLog.map(m=>m.side),['red']);
    await assert.rejects(h.call(b,'move',{from:27,to:45}),/illegal_move/);
    await assert.rejects(h.call(a,'move',{from:56,to:47}),/wait_turn/);
    assert.equal((await h.call(b,'poll')).game.ply,1);
    const end=await h.call(resigning,'resign');
    assert.equal(end.game.winner,resigning===b?'red':'black');
    assert.equal(end.game.reason,'resign');
    assert.equal((await h.room()).rewarded,true);
    assert.equal(await awards(h.db),0);
    h.restart();assert.deepEqual((await h.call(a,'poll')).game,end.game);
    assert.equal(await awards(h.db),0);
  }
});

test('NX103 two legal plies survive restart, award exactly once and reset for each new game',async t=>{
  const h=await setup(t),[a,b]=h.ids,started=h.now();
  await h.call(a,'join');await h.call(b,'join');
  await h.call(a,'move',{from:54,to:45});
  const played=await h.call(b,'move',{from:27,to:36});
  assert.equal(played.game.ply,2);
  assert.deepEqual(played.game.moveLog.map(m=>[m.side,m.from,m.to]),[['red',54,45],['black',27,36]]);
  assert.equal(await awards(h.db),0);
  h.restart();assert.deepEqual((await h.call(a,'poll')).game,played.game);
  const body=h.request('resign'),end=await h.command(b,body);
  assert.equal(end.game.winner,'red');assert.equal(end.game.reason,'resign');
  assert.equal((await h.room()).rewarded,true);
  assert.equal(await awards(h.db,a),1);assert.equal(await awards(h.db,b),0);
  // Receipts preserve the JSON result, which omits optional undefined properties.
  const receiptResult=JSON.parse(JSON.stringify(end));
  assert.deepEqual(await h.command(b,body),receiptResult);
  await assert.rejects(h.command(b,{...body,action:'leave'}),/idempotency_conflict/);
  await assert.rejects(h.call(b,'resign'),/game_over/);
  for(let i=0;i<3;i++)assert.deepEqual((await h.call(a,'poll')).game,end.game);
  h.restart();assert.deepEqual((await h.call(b,'poll')).game,end.game);
  assert.deepEqual(await h.command(b,body),receiptResult);
  assert.equal(await awards(h.db),1);
  assert.equal((await h.db.one('SELECT count(*)::int AS n FROM life_receipts WHERE account_id=$1 AND request_id=$2',[b,body.requestId])).n,1);

  const fresh=await h.call(a,'join');
  assert.equal(fresh.game.ply,0);assert.deepEqual(fresh.game.moveLog,[]);
  assert.equal(fresh.game.winner,null);assert.equal((await h.room()).rewarded,false);
  await h.call(b,'join');await h.call(b,'resign');
  assert.equal((await h.room()).rewarded,true);assert.equal(await awards(h.db),1);
  await h.call(a,'join');await h.call(b,'join');
  await h.call(a,'move',{from:54,to:45});await h.call(b,'resign');
  assert.equal(await awards(h.db),1,'a previous eligible game must not qualify the next game');

  await h.call(a,'join');await h.call(b,'join');
  await h.call(a,'move',{from:54,to:45});await h.call(b,'move',{from:27,to:36});
  const next=await h.call(a,'resign');
  assert.equal(next.game.winner,'black');assert.equal(next.game.reason,'resign');
  assert.equal(await awards(h.db,a),1);assert.equal(await awards(h.db,b),1);
  assert.equal(await awards(h.db),2);
  assert.equal(h.now()-started,0,'legal games need no elapsed time or per-pair cap');
});

test('NX103 rejected moves, forged client evidence, joins and polls add no legal plies',async t=>{
  const h=await setup(t),[a,b]=h.ids;
  await h.call(a,'join');await h.call(b,'join');
  await assert.rejects(h.call(b,'move',{from:27,to:36}),/wait_turn/);
  const illegal=h.request('move',{from:54,to:36});
  for(let i=0;i<2;i++)await assert.rejects(h.command(a,illegal),/illegal_move/);
  await assert.rejects(h.call(a,'move',{from:27,to:36}),/illegal_move/);
  await assert.rejects(h.call(a,'move',{from:54,to:45,ply:2}),/bad_request/);
  await assert.rejects(h.call(a,'poll',{moveLog:[{side:'red'},{side:'black'}]}),/bad_request/);
  for(let i=0;i<3;i++){await h.call(a,'join');assert.equal((await h.call(b,'poll')).game.ply,0);}
  h.restart();assert.equal((await h.call(a,'poll')).game.ply,0);
  assert.equal((await h.room()).rewarded,false);
  const end=await h.call(b,'resign');
  assert.equal(end.game.ply,0);assert.equal(end.game.winner,'red');assert.equal(end.game.reason,'resign');
  assert.equal((await h.room()).rewarded,true);assert.equal(await awards(h.db),0);
});

test('NX103 clocks expire normally with zero or one legal ply and no award',async t=>{
  const h=await setup(t),[a,b]=h.ids;
  for(const ply of [0,1]){
    await h.call(a,'join',{clock:180000});await h.call(b,'join');
    if(ply)await h.call(a,'move',{from:54,to:45});
    const started=h.now();
    // Keep both real room memberships alive while the actual chess clock runs out.
    for(let i=0;i<7;i++){
      h.advance(25000);await h.call(a,'poll');await h.call(b,'poll');
    }
    h.advance(5001);
    const end=await h.call(a,'poll');
    assert.equal(h.now()-started,180001);assert.equal(end.game.ply,ply);
    assert.equal(end.game.winner,ply?'red':'black');assert.equal(end.game.reason,'timeout');
    assert.equal((await h.room()).rewarded,true);assert.equal(await awards(h.db),0);
    h.restart();assert.deepEqual((await h.call(b,'poll')).game,end.game);
    assert.equal(await awards(h.db),0);
  }
});

test('NX103 leaving before two legal plies retains the draw and settles without an award',async t=>{
  const h=await setup(t),[a,b]=h.ids;
  for(const ply of [0,1]){
    await h.call(a,'join');await h.call(b,'join');
    if(ply)await h.call(a,'move',{from:54,to:45});
    const end=await h.call(a,'leave');
    assert.equal(end.game.ply,ply);assert.equal(end.game.winner,'draw');assert.equal(end.game.reason,'left');
    assert.equal((await h.room()).rewarded,true);assert.equal(await awards(h.db),0);
    h.restart();assert.deepEqual((await h.call(b,'poll')).game,end.game);
    assert.equal(await awards(h.db),0);
  }
});

test('NX103 injected legacy/corrupt ply evidence cannot be replaced by a move log',async t=>{
  const h=await setup(t),[a,b]=h.ids;
  // These deliberate storage faults are fixtures, not naturally observed base defects.
  for(const invalid of [undefined,null,-1,'invalid']){
    await h.call(a,'join');await h.call(b,'join');
    await h.call(a,'move',{from:54,to:45});await h.call(b,'move',{from:27,to:36});
    const room=await h.room();
    assert.equal(room.game.ply,2);assert.equal(room.game.moveLog.length,2);
    if(invalid===undefined)delete room.game.ply;else room.game.ply=invalid;
    await h.db.query('UPDATE life_rooms SET state=$2 WHERE id=$1',[h.point.id+':1',room]);
    h.restart();
    const end=await h.call(b,'resign');
    assert.equal(end.game.winner,'red');assert.equal(end.game.reason,'resign');
    assert.equal((await h.room()).rewarded,true);assert.equal(await awards(h.db),0);
  }
  await h.call(a,'join');await h.call(b,'join');
  const forged=await h.room();
  forged.game.moveLog=[{ply:1,side:'red',from:54,to:45},{ply:2,side:'black',from:27,to:36}];
  await h.db.query('UPDATE life_rooms SET state=$2 WHERE id=$1',[h.point.id+':1',forged]);
  h.restart();
  const end=await h.call(b,'resign');
  assert.equal(end.game.ply,0);assert.equal(end.game.moveLog.length,2);
  assert.equal(end.game.winner,'red');assert.equal(end.game.reason,'resign');
  assert.equal((await h.room()).rewarded,true);assert.equal(await awards(h.db),0);
  t.diagnostic('NX103 injected storage controls: missing/null/negative/invalid ply and forged log at ply=0; awards=0');
});

test('NX103 legal NPC replies count, human wins qualify and NPC wins award no human',async t=>{
  const h=await setup(t),[a]=h.ids;
  await h.call(a,'join',{npc:true,level:1});
  const replied=await h.call(a,'move',{from:54,to:45});
  assert.equal(replied.npc,true);assert.equal(replied.game.ply,2);
  assert.deepEqual(replied.game.moveLog.map(m=>m.side),['red','black']);
  const lost=await h.call(a,'resign');
  assert.equal(lost.game.winner,'black');assert.equal(lost.game.reason,'resign');
  assert.equal((await h.room()).rewarded,true);assert.equal(await awards(h.db),0);

  let result=await h.call(a,'join',{npc:true,level:1}),humanMoves=0;
  assert.equal(result.game.ply,0);
  while(!result.game.winner&&humanMoves<80){
    assert.equal(result.game.turn,'red');
    const move=chooseMove(result.game,3);assert.ok(move);
    result=await h.call(a,'move',{from:move[0],to:move[1]});humanMoves++;
  }
  assert.equal(result.game.winner,'red');assert.equal(result.game.reason,'checkmate');
  assert.ok(result.game.ply>=2);
  assert.ok(result.game.moveLog.some(m=>m.side==='black'));
  assert.equal((await h.room()).rewarded,true);
  assert.equal(await awards(h.db,a),1);assert.equal(await awards(h.db),1);
  h.restart();assert.deepEqual((await h.call(a,'poll')).game,result.game);
  assert.equal(await awards(h.db),1);
  t.diagnostic('NX103 NPC '+JSON.stringify({humanMoves,ply:result.game.ply,winner:result.game.winner,awards:await awards(h.db)}));
});
