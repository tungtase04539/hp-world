await import('../../tests/net/register.mjs');
const {test}=await import('node:test');
const assert=(await import('node:assert/strict')).default;
const {createDb}=await import('../src/db/db.js');
const {migrate}=await import('../src/db/migrate.js');
const {createShuttle}=await import('../src/game/shuttle2.js');
const {createShuttleDuo,duoTrustAllowed}=await import('../src/social/shuttle_duo.js');
const {CAPS,EVENT,ACTION_RESULT:R}=await import('../../js/shared/protocol.js');
const {decodeS2C}=await import('../../js/shared/codec.js');
const {packKick,DUO_INVITE,DUO_END,acceptKick}=await import('../../js/shared/shuttle_duo.js');
const {SHUTTLE_COURT}=await import('../../js/shared/shuttle_court.js');
async function fixture(t){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});t.after(()=>db.close());await migrate(db);
 let clock=Date.now(),nextId=1,blocked=false;
 const sessions=new Map(),events=[],violations=[],rights=new Map();
 const shuttle=createShuttle({db,now:()=>clock,position:()=>SHUTTLE_COURT});
 const services=new Map([['shuttle',shuttle],['sessions',{byNetId:n=>[...sessions.values()].find(s=>s.entity.netId===n)}],['quest3Authority',{context:async id=>({canPlay:rights.get(id)!==false,dailyLimitReached:false})}],['anticheat',{recordViolation:(s,k,d)=>violations.push({id:s.accountId,k,d})}]]);
 const app={db,nowMs:()=>clock,has:k=>services.has(k),get:k=>services.get(k)};
 const social={sessionOf:id=>sessions.get(id),blocked:()=>blocked,send:(s,b)=>events.push({id:s.accountId,...decodeS2C(b)}),sessionsNear:(x,z,r,fn,ch)=>{for(const s of sessions.values())if((s.channel||1)===ch&&Math.hypot(s.entity.x-x,s.entity.z-z)<=r)fn(s);}};
 const svc=createShuttleDuo({app,social,now:()=>clock,seed:()=>177});
 async function player(extra={}){const id=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id,s={accountId:id,conn:{},state:'active',caps:CAPS.SHUTTLE2,ageBand:'18+',trust:{level:2},channel:1,entity:{netId:nextId++,...SHUTTLE_COURT,mode:0},...extra};sessions.set(id,s);return s;}
 const a=await player(),b=await player();
 async function invite(x=a,y=b,mode='net'){
  if(mode==='rally')for(const s of [x,y])Object.assign(s.entity,{x:-9,z:102});
  assert.equal(await svc.invite(x,{target:y.entity.netId,arg:mode==='net'?1:0}),R.OK);
  const event=events.findLast(e=>e.id===y.accountId&&e.type===EVENT.SHUTTLE_INVITE&&e.args[0]===DUO_INVITE.INVITE);
  assert.ok(event);return event.args[2];
 }
 async function start(x=a,y=b,mode='net'){const h=await invite(x,y,mode);assert.equal(await svc.answer(y,{target:h,arg:1}),R.OK);return svc.byAccount.get(x.accountId);}
 async function kick(m,{sample=0,dt,grade=3,kind=0,aim=1}={}){const f=m.flight,s=sessions.get(m.accounts[f.to]),dtLocal=dt??f.Tdisplay;clock=f.sentAt+dtLocal+sample;return svc.kick(s,packKick({seq:f.seq,kind,grade,aim,dtLocal}));}
 async function win(m,side=0){let guard=0;while(!m.ended&&guard++<100){const f=m.flight;if(f.to===side){assert.equal(await kick(m),R.OK);}else{clock=Math.max(f.deadline+1,f.sentAt+9000);await svc.tick();}}assert.ok(m.ended);return events.filter(e=>e.type===EVENT.SHUTTLE_END&&e.args[0]===m.handle);}
 return {db,a,b,svc,events,violations,rights,player,invite,start,kick,win,sessions,shuttle,now:()=>clock,advance:n=>clock+=n,setClock:t=>clock=t,setBlocked:v=>blocked=v};
}
test('duo: consent, expiry, both trust directions, capability, authority and court queue',async t=>{
 const f=await fixture(t),h=await f.invite();assert.equal(f.svc.matches.size,0,'invitation is not consent');assert.equal(await f.svc.answer(f.b,{target:h,arg:0}),R.OK);assert.equal(f.svc.matches.size,0);
 f.advance(2001);const expired=await f.invite();f.advance(60001);await f.svc.tick();assert.equal(await f.svc.answer(f.b,{target:expired,arg:1}),R.INVALID);assert.ok(f.events.some(e=>e.type===EVENT.SHUTTLE_INVITE&&e.args[0]===DUO_INVITE.EXPIRED));
 for(const [a,b,want]of [[['16-17',1],['14-15',2],false],[['14-15',2],['16-17',1],false],[['16-17',2],['14-15',2],true],[['18+',2],['14-15',2],false]]){const x={ageBand:a[0],trust:{level:a[1]}},y={ageBand:b[0],trust:{level:b[1]}};assert.equal(duoTrustAllowed(x,y),want);}
 f.b.caps=0;assert.equal(await f.svc.invite(f.a,{target:f.b.entity.netId,arg:1}),R.DENIED);f.advance(1100);f.b.caps=CAPS.SHUTTLE2;f.rights.set(f.b.accountId,false);assert.equal(await f.svc.invite(f.a,{target:f.b.entity.netId,arg:1}),R.DENIED);f.rights.delete(f.b.accountId);f.advance(1100);f.setBlocked(true);assert.equal(await f.svc.invite(f.a,{target:f.b.entity.netId,arg:1}),R.DENIED);f.setBlocked(false);
 f.advance(1100);assert.equal(await f.svc.invite(f.a,{target:0,arg:1}),R.OK);assert.equal(f.svc.waiting.size,1);assert.equal(await f.svc.invite(f.b,{target:0,arg:1}),R.OK);assert.equal(f.svc.matches.size,1);assert.equal(f.svc.waiting.size,0);
});
test('duo: server timing at 0/120/250ms, early declared perfect, deadline, quick presets and spectator rate',async t=>{
 const f=await fixture(t),watch=await f.player(),legacy=await f.player({caps:0}),m=await f.start();
 for(const sample of [0,120,250]){assert.equal(await f.kick(m,{sample}),R.OK);assert.equal(m.rtts[1-m.flight.to].at(-1),sample);}
 const early=m.flight;assert.equal(await f.kick(m,{dt:early.Tdisplay-150,grade:3}),R.OK);assert.equal(m.flight.grade,1,'declared perfect capped by server timing');
 const weak=m.flight,prior=[...m.score];assert.equal(await f.kick(m,{dt:weak.Tdisplay+180,grade:3,aim:0}),R.OK);assert.equal(m.score[0]+m.score[1],prior[0]+prior[1]+1,'a weak corner shot hits the net by the shared discrete table');assert.equal(f.events.findLast(e=>e.type===EVENT.SHUTTLE_POINT).args[6],3);
 const score=[...m.score],deadline=m.flight.deadline;f.setClock(deadline+1);await f.svc.tick();assert.equal(m.score[0]+m.score[1],score[0]+score[1]+1);
 assert.equal(await f.svc.quick(f.a,{target:m.handle,arg:1}),R.OK);assert.equal(await f.svc.quick(f.a,{target:m.handle,arg:2}),R.RATE);f.advance(2100);assert.equal(await f.svc.quick(f.a,{target:m.handle,arg:7,text:'free'}),R.INVALID);assert.ok(f.events.some(e=>e.id===f.b.accountId&&e.type===EVENT.SHUTTLE_QUICK));assert.equal(f.events.some(e=>e.id===f.a.accountId&&e.type===EVENT.SHUTTLE_QUICK),false);
 assert.equal(f.events.some(e=>e.id===legacy.accountId),false);assert.ok(f.events.some(e=>e.id===watch.accountId&&e.type===EVENT.SHUTTLE_FLIGHT));
 // Dense malformed/early traffic cannot generate more than two spectator flights/s.
 f.advance(3000);const at=f.now(),before=f.events.length;for(let i=0;i<5;i++){const flight=m.flight;f.setClock(at+i*10);await f.svc.kick(f.sessions.get(m.accounts[flight.to]),packKick({seq:flight.seq,kind:0,grade:3,aim:1,dtLocal:0}));}
 assert.ok(f.events.slice(before).filter(e=>e.id===watch.accountId&&e.type===EVENT.SHUTTLE_FLIGHT).length<=2);
 assert.equal(acceptKick({sentAt:0,arrival:1300,T:1800,Tdisplay:1800,dtLocal:1300,declaredGrade:3}).accepted,false);
});
test('duo: authoritative receiver position freezes Xa for both court sides and client replay',async t=>{
 const {unpackEvent,duoFlightView,duoWindows}=await import('../../js/shared/shuttle_duo.js');
 const {netFar}=await import('../../js/shared/shuttle_net.js');
 const f=await fixture(t),angle=SHUTTLE_COURT.yaw*Math.PI/180,co=Math.cos(angle),si=Math.sin(angle);
 const locate=(s,x,z,side=0)=>{const sign=side===0?1:-1;Object.assign(s.entity,{x:SHUTTLE_COURT.x+sign*(co*x+si*z),z:SHUTTLE_COURT.z+sign*(-si*x+co*z)});};
 locate(f.a,8,1.875);locate(f.b,8,1.875,1);
 const m=await f.start();
 for(const receiver of [0,1]){
  const flight=m.flight;assert.equal(flight.to,receiver);assert.equal(flight.far,true);
  assert.equal(netFar({xMm:8000,zMm:1875},flight.landing,flight.Tdisplay),true);
  const event=f.events.findLast(e=>e.type===EVENT.SHUTTLE_FLIGHT&&e.id===m.accounts[receiver]);
  assert.equal(event.args.length,8);const wire=unpackEvent('flight',event.args),client=duoFlightView(wire,true);
  assert.equal(client.far,true);assert.deepEqual(client.landing,{...flight.landing,yMm:0});
  assert.deepEqual(client.windows,{ok:flight.ok,good:flight.good,perfect:flight.perfect});
  assert.deepEqual(client.windows,duoWindows({...wire,far:true}));
  assert.equal(flight.ok,184);assert.equal(flight.good,112);assert.equal(flight.perfect,64);
  if(receiver===0){locate(f.b,8,1.875,1);assert.equal(await f.kick(m,{dt:flight.Tdisplay+65}),R.OK);assert.equal(m.flight.grade,2,'65ms is good after Xa, not perfect');}
 }
 const flight=m.flight,score=[...m.score];locate(f.b,0,.625,1);locate(f.a,0,.625);
 assert.equal(flight.far,true,'moving after launch cannot widen a frozen server window');
 assert.equal(await f.kick(m,{dt:flight.Tdisplay+185}),R.INVALID);
 assert.equal(m.score[0]+m.score[1],score[0]+score[1]+1,'185ms misses even though a non-Xa window would accept it');
 assert.equal(m.flight.far,false,'the next launch uses the new authoritative position');
});
test('duo: disconnect waits fifteen seconds, instant leave/disconnect pay nothing',async t=>{
 const f=await fixture(t),m=await f.start();f.b.conn=null;f.svc.leave(f.b);await f.svc.tick();assert.ok(f.events.some(e=>e.id===f.a.accountId&&e.args?.[0]===DUO_INVITE.WAITING_RECONNECT));f.advance(14999);await f.svc.tick();assert.equal(m.ended,false);f.advance(1);await f.svc.tick();assert.equal(m.ended,true);assert.equal((await f.db.one('SELECT count(*)::int AS n FROM wallet_ledger')).n,0);
 f.b.conn={};f.advance(2001);const other=await f.start();assert.equal(await f.svc.answer(f.a,{target:other.handle,arg:2}),R.OK);assert.ok(f.events.some(e=>e.type===EVENT.SHUTTLE_END&&e.args[4]===DUO_END.LEAVE));assert.equal((await f.db.one('SELECT count(*)::int AS n FROM shuttle_duo_log')).n,2);assert.equal((await f.db.one('SELECT count(*)::int AS n FROM wallet_ledger')).n,0);
});
test('duo: completed games pay 600/300, cap two per pair and three per account',async t=>{
 const f=await fixture(t);for(let i=0;i<3;i++){f.advance(2001);const m=await f.start(),ends=await f.win(m);assert.deepEqual(ends.map(e=>e.args[5]).sort((a,b)=>a-b),i<2?[300,600]:[0,0]);}
 const c=await f.player();f.advance(2001);let m=await f.start(f.a,c);assert.equal((await f.win(m)).find(e=>e.id===f.a.accountId).args[5],600);const d=await f.player();f.advance(2001);m=await f.start(f.a,d);assert.equal((await f.win(m)).find(e=>e.id===f.a.accountId).args[5],0);
 assert.equal((await f.db.one('SELECT count(*)::int AS n FROM shuttle_duo_log WHERE rewarded_a OR rewarded_b')).n,4);assert.equal((await f.db.one("SELECT sum(amount)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='shuttle_duo'",[f.a.accountId])).n,1800);
});
test('duo: common 4000 cap, rally requires thirty accepted kicks and pays once per day',async t=>{
 const f=await fixture(t);await f.db.tx(q=>f.shuttle.payRepeatable(q,f.a.accountId,'fixture:daily','shuttle_daily',3500));let m=await f.start();assert.equal((await f.win(m)).find(e=>e.id===f.a.accountId).args[5],500);
 f.advance(2001);m=await f.start(f.a,f.b,'rally');for(let i=0;i<29;i++)assert.equal(await f.kick(m),R.OK);assert.equal((await f.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE idempotency_key LIKE 'shuttle:duo:rally:%'")).n,0);assert.equal(await f.kick(m),R.OK);assert.equal(m.acceptedKicks,30);const rows=(await f.db.query("SELECT amount FROM wallet_ledger WHERE idempotency_key LIKE 'shuttle:duo:rally:%'")).rows;assert.deepEqual(rows.map(r=>r.amount),[500]);
 await f.svc.answer(f.a,{target:m.handle,arg:2});f.advance(2001);m=await f.start(f.a,f.b,'rally');for(let i=0;i<30;i++)await f.kick(m);assert.equal((await f.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE idempotency_key LIKE 'shuttle:duo:rally:%'")).n,1);
});
test('duo: two hundred accepted perfect kicks record evidence without a ban or reward change',async t=>{
 const f=await fixture(t),m=await f.start(f.a,f.b,'rally');for(let n=0;n<400;n++)assert.equal(await f.kick(m),R.OK);
 assert.deepEqual(m.kicks,[200,200]);assert.equal(f.violations.filter(v=>v.k==='shuttle_precision').length,2);assert.equal(m.ended,false);assert.equal((await f.db.one("SELECT sum(amount)::int AS n FROM wallet_ledger WHERE source='shuttle_duo'")).n,1000);
});
