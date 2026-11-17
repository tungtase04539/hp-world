await import('../net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {setTimeout:sleep}=await import('node:timers/promises');
const {bootTestServer}=await import('../../server/test/helpers/client.mjs');
const {Client}=await import('../../server/test/core_util.mjs');
const {CAPS,ACTION,EVENT,S2C,ACTION_RESULT:R}=await import('../../js/shared/protocol.js');
const {packKick,unpackEvent,DUO_INVITE,DUO_END}=await import('../../js/shared/shuttle_duo.js');
const {SHUTTLE_COURT}=await import('../../js/shared/shuttle_court.js');
const {decodeS2C}=await import('../../js/shared/codec.js');

const event=(type,predicate=()=>true)=>m=>m.op===S2C.EVENT&&m.type===type&&predicate(m.args);
async function until(fn){
 const deadline=performance.now()+5000;
 while(!fn()){assert.ok(performance.now()<deadline,'gateway session became active');await sleep(10);}
}

test('duo: two authenticated localhost WebSockets negotiate, consent, kick, score and exchange preset chat through the registered gateway', {timeout:60000}, async t=>{
 // Real HTTP/WS transport, production feature registration and in-memory DB.
 // Accounts/tickets are disposable fixtures; no live identity service or WAN.
 const server=await bootTestServer({TRANSPORT:'ws',INVITE_REQUIRED:'false',HP_VOICE_ENABLED:'false',HP_VOICE_CREDENTIALS:'missing-duo-gateway-test.json'});
 const {app}=server,clients=[];
 t.after(async()=>{try{await Promise.all(clients.map(c=>c.close()));}finally{await app.stop('duo gateway test');}});
 let reqId=1;
 async function action(c,type,target=0,arg=0,want=R.OK,detail=''){
  const request=reqId++,reply=c.wait(event(EVENT.ACTION_RESULT,args=>args[0]===request));
  c.action(request,type,target,arg);
  assert.equal((await reply).args[1],want,`gateway action ${type} ${detail}`);
 }
 async function player(name){
  const account=await app.db.one("INSERT INTO accounts(kind,age_band,play_seconds,created_at) VALUES('full','18+',7200,now()-interval '4 days') RETURNING id");
  await app.db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name,pos_x,pos_z) VALUES($1,$2,1,$2,$3,$4)',[account.id,name,SHUTTLE_COURT.x,SHUTTLE_COURT.z]);
  const c=await Client.open(server.ws+'/play');clients.push(c);
  c.flightAt=new Map();
  c.ws.on('message',bytes=>{const m=decodeS2C(bytes);if(event(EVENT.SHUTTLE_FLIGHT)(m))c.flightAt.set(m.args[1],performance.now());});
  c.hello(app.get('tickets').issue(account.id).ticket);
  const welcome=await c.op(S2C.WELCOME);await c.op(S2C.WORLD);c.ready();
  await until(()=>app.get('sessions').get(account.id)?.state==='active');
  await action(c,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.SHUTTLE2);
  const session=app.get('sessions').get(account.id);
  assert.ok(session.caps&CAPS.SHUTTLE2);assert.ok(session.trust.level>=1);
  assert.equal(app.get('serverMove').move(session,SHUTTLE_COURT),true);
  return {c,id:account.id,netId:welcome.netId};
 }
 const a=await player('An'),b=await player('Binh'),players=[a,b],svc=app.get('shuttleDuo');
 assert.equal(svc.matches.size,0);
 await action(a.c,ACTION.SHUTTLE_INVITE,b.netId,1);
 const invitation=unpackEvent('invite',(await b.c.wait(event(EVENT.SHUTTLE_INVITE,args=>args[0]===DUO_INVITE.INVITE))).args);
 assert.equal(invitation.other,a.netId);assert.equal(invitation.mode,1);
 assert.equal(svc.matches.size,0,'invitation alone does not start a match');
 await action(b.c,ACTION.SHUTTLE_ANSWER,invitation.handle,1);
 const accepted=await Promise.all(players.map(async p=>unpackEvent('invite',(await p.c.wait(event(EVENT.SHUTTLE_INVITE,args=>args[0]===DUO_INVITE.ACCEPTED))).args)));
 const handle=accepted[0].handle;assert.equal(accepted[1].handle,handle);
 async function both(type,predicate){
  const events=await Promise.all(players.map(p=>p.c.wait(event(type,predicate))));
  assert.deepEqual(Array.from(events[0].args),Array.from(events[1].args),'both sockets receive the same authority event');
  return events[0].args;
 }
 assert.deepEqual(unpackEvent('point',await both(EVENT.SHUTTLE_POINT,args=>args[0]===handle)).score,[0,0]);
 let flight=unpackEvent('flight',await both(EVENT.SHUTTLE_FLIGHT,args=>args[0]===handle));
 async function kick(aim){
  const receiver=players.find(p=>p.netId===flight.to);assert.ok(receiver);
  // Start the local timer at socket receipt, including time spent awaiting the
  // previous action ACK and the other client's copy of the flight.
  const receivedAt=receiver.c.flightAt.get(flight.seq);assert.ok(Number.isFinite(receivedAt));
  await sleep(Math.max(0,receivedAt+flight.Tdisplay+5-performance.now()));
  // Floor the wire's integer milliseconds: rounding up can over-report elapsed
  // time on a sub-millisecond loopback link and produce a negative RTT sample.
  const kick=packKick({seq:flight.seq,kind:0,grade:3,aim,dtLocal:Math.floor(performance.now()-receivedAt)});
  await action(receiver.c,ACTION.SHUTTLE_KICK,kick.target,kick.arg,R.OK,JSON.stringify({seq:flight.seq,Tdisplay:flight.Tdisplay,dtLocal:kick.arg}));
 }
 await kick(1);
 const rally=unpackEvent('point',await both(EVENT.SHUTTLE_POINT,args=>args[0]===handle&&args[3]===1));
 assert.deepEqual(rally.score,[0,0]);
 const prior=flight;flight=unpackEvent('flight',await both(EVENT.SHUTTLE_FLIGHT,args=>args[0]===handle&&args[1]!==prior.seq));
 assert.equal(flight.from,prior.to);assert.equal(flight.to,prior.from);
 // A protocol-valid out shot gives the point to the opponent; the client sends
 // only timing/aim, never a score or winner. No authority method is called here.
 await kick(6);
 const point=unpackEvent('point',await both(EVENT.SHUTTLE_POINT,args=>args[0]===handle&&args[1]+args[2]===1));
 assert.deepEqual(point.score,[1,0]);assert.equal(point.reason,2);
 assert.equal(svc.byAccount.get(a.id).acceptedKicks,2);
 await action(a.c,ACTION.SHUTTLE_QUICK,handle,1);
 assert.deepEqual(unpackEvent('quick',(await b.c.wait(event(EVENT.SHUTTLE_QUICK))).args),{match:handle,from:a.netId,line:1});
 await action(a.c,ACTION.SHUTTLE_QUICK,handle,2,R.RATE);
 await action(b.c,ACTION.SHUTTLE_QUICK,handle,7,R.INVALID);
 await action(b.c,ACTION.SHUTTLE_QUICK,handle,6);
 assert.deepEqual(unpackEvent('quick',(await a.c.wait(event(EVENT.SHUTTLE_QUICK))).args),{match:handle,from:b.netId,line:6});
 for(const p of players)assert.equal(p.c.all.filter(event(EVENT.SHUTTLE_QUICK,args=>args[1]===p.netId)).length,0,'quick chat reaches only the partner');
 await action(a.c,ACTION.SHUTTLE_ANSWER,handle,2);
 const end=unpackEvent('end',await both(EVENT.SHUTTLE_END,args=>args[0]===handle));
 assert.deepEqual(end.score,[1,0]);assert.equal(end.reason,DUO_END.LEAVE);assert.equal(end.winner,b.netId);assert.equal(end.money,0);
 const log=await app.db.one('SELECT a,b,winner,score FROM shuttle_duo_log');
 assert.equal(log.a,a.id);assert.equal(log.b,b.id);assert.equal(log.winner,b.id);assert.equal(log.score.kicks,2);assert.deepEqual(log.score.points,[1,0]);
 assert.equal((await app.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE source='shuttle_duo'")).n,0,'short forfeit pays nothing');
 assert.equal(svc.matches.size,0);
});
