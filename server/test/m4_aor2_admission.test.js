const h=await import('./helpers/m4_aor2.mjs');
const {test,before,after}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {readFileSync}=await import('node:fs');
const {boot,bot,calibratedControls,runtimePlayer:player,replay,tea,eligibleBand,bands,I,O,EV,C,P,R,S2C,DUGOUTS,until,sleep}=h;
let app;before(async()=>{({app}=await boot());await calibratedControls(app);});after(async()=>{await app?.stop();});
const refused=(b,id,code)=>b.sends.some(s=>s.to===id&&s.kind===O.EVENT&&s.vals[0]===EV.REFUSED&&s.vals[1]===code);
for(const aBand of bands)for(const bBand of bands)for(const friend of ['none','one-way','mutual'])test(`FU3 direct seat uses queue age matrix ${aBand}/${bBand}/${friend}`,()=>{
  const a=player('a',aBand),b=player('b',bBand);if(friend!=='none')a.friends=['b'];if(friend==='mutual')b.friends=['a'];
  const f=replay([a,b]);f.seat(a,0);let batch=f.rt.tick(1);
  if(!eligibleBand(aBand)){assert.ok(refused(batch,'a',C.AGE));assert.equal(f.state().seats.filter(Boolean).length,0);return;}
  assert.equal(f.state().seats[0]?.id,'a','valid first occupant');f.seat(b,4);batch=f.rt.tick(2);
  const allowed=eligibleBand(bBand)&&(tea(aBand,bBand)||friend==='mutual');
  assert.equal(f.state().seats[4]?.id===b.id,allowed,'server admission uses independent age/friend oracle across teams');
  if(!allowed){assert.ok(refused(batch,'b',C.AGE));assert.equal(batch.moves.some(m=>m.id==='b'),false);assert.equal(batch.starts.length,0);assert.equal(f.state().holds.length,0);}
});
test('FU3 private code is not friendship and blocked wins over AGE',()=>{
  const a=player('a','12-13'),b=player('b','18+'),f=replay([a,b]);f.seat(a,0);f.rt.tick(1);
  f.input(a,I.ROOM,1,0,{roomCode:1234});f.rt.tick(2);assert.equal(f.state().roomCode,1234);
  f.input(b,I.SEAT,4,1234);let out=f.rt.tick(3);assert.ok(refused(out,'b',C.AGE));assert.equal(f.state().seats[4],null);
  b.blockedIds=['a'];f.input(b,I.SEAT,4,1234);out=f.rt.tick(4);assert.ok(refused(out,'b',C.BLOCKED));assert.equal(out.moves.length,0);
});
test('FU3 invite checks every occupant, including an incompatible third human',()=>{
  const a=player('a','12-13',{friends:['b']}),b=player('b','18+',{friends:['a']}),c=player('c','12-13'),f=replay([a,b,c]);
  f.seat(a,0);f.seat(c,4);f.rt.tick(1);
  f.input(a,I.INVITE,2,0,{target:{...b}});const out=f.rt.tick(2);
  assert.equal(f.state().holds.length,0,'friend of inviter is not automatically friend of third occupant');
  assert.ok(refused(out,'a',C.AGE));assert.equal(out.sends.some(s=>s.kind===O.INVITE),false);assert.equal(out.moves.length,0);
});
test('FU3 valid invite, acceptance and countdown start remain available',()=>{
  const a=player('a','12-13',{friends:['b']}),b=player('b','18+',{friends:['a']}),f=replay([a,b]);
  f.seat(a,0);f.rt.tick(1);f.input(a,I.INVITE,2,0,{target:{...b}});let out=f.rt.tick(2);
  assert.ok(out.sends.some(s=>s.to==='b'&&s.kind===O.INVITE));assert.equal(f.state().holds.length,1);
  f.seat(b,1);f.rt.tick(3);assert.equal(f.state().holds.length,0);
  f.input(a,I.READY,1);f.input(b,I.READY,1);f.rt.tick(4);out=f.rt.tick(4+R.countdownMs);
  assert.equal(out.starts.length,1);assert.deepEqual(out.starts[0].players.filter(Boolean).sort(),['a','b']);
});
for(const change of ['age','friend','block'])test(`FU3 held seat and acceptance recheck ${change}`,()=>{
  const a=player('a','12-13',{friends:['b']}),b=player('b','18+',{friends:['a']}),f=replay([a,b]);
  f.seat(a,0);f.rt.tick(1);f.input(a,I.INVITE,2,0,{target:{...b}});f.rt.tick(2);assert.equal(f.state().holds.length,1);
  if(change==='age')b.ageBand='u12';if(change==='friend')a.friends=[];if(change==='block')a.blockedIds=['b'];
  f.rt.enqueue({type:'presence',id:'a',online:true,player:{...a}});f.rt.enqueue({type:'presence',id:'b',online:true,player:{...b}});
  f.seat(b,1);const out=f.rt.tick(3);assert.equal(f.state().seats[1],null);assert.equal(out.moves.some(m=>m.id==='b'),false);assert.equal(out.starts.length,0);
  assert.ok(refused(out,'b',change==='block'?C.BLOCKED:C.AGE));
});
for(const change of ['age','friend','block'])test(`FU3 countdown serialized admission rechecks ${change} before START`,()=>{
  const a=player('a','12-13',{friends:['b']}),b=player('b','18+',{friends:['a']}),f=replay([a,b]);
  f.seat(a,0);f.seat(b,4);f.rt.tick(1);f.input(a,I.READY,1);f.input(b,I.READY,1);f.rt.tick(2);assert.equal(f.state().phase,P.COUNTDOWN);
  if(change==='age')b.ageBand='u12';if(change==='friend')a.friends=[];if(change==='block')b.blockedIds=['a'];
  f.rt.enqueue({type:'presence',id:'a',online:true,player:{...a}});f.rt.enqueue({type:'presence',id:'b',online:true,player:{...b}});
  const out=f.rt.tick(2+R.countdownMs);assert.equal(out.starts.length,0,'stale ready/seat snapshots cannot authorize a match');
});
test('FU3 queue-turn refreshes queued player age before creating a hold',()=>{
  const people=Array.from({length:8},(_,i)=>player(String.fromCharCode(97+i))),q=player('z','16-17'),f=replay([...people,q]);
  people.forEach((p,i)=>f.seat(p,i));f.rt.tick(1);f.input(q,I.QUEUE,1);f.rt.tick(2);assert.equal(f.state().queue.length,1);
  q.ageBand='18+';f.rt.enqueue({type:'presence',id:q.id,online:true,player:{...q}});f.input(people[7],I.STAND);
  const out=f.rt.tick(3);assert.equal(f.state().holds.some(s=>s.id===q.id),false);assert.equal(out.sends.some(s=>s.to===q.id&&s.kind===O.QUEUE_TURN),false);
});
test('FU3 two SEATs serialized in one tick do not admit incompatible strangers',()=>{
  const a=player('a','12-13'),b=player('b','18+'),f=replay([a,b]);f.seat(a,0);f.seat(b,4);const out=f.rt.tick(1);
  assert.equal(f.state().seats.filter(Boolean).length,1);assert.ok(refused(out,'b',C.AGE));assert.equal(out.moves.some(m=>m.id==='b'),false);
});
test('FU3 direct seat and invite use the queue age matrix: real MATCH_INPUT wire',async()=>{
  const a=await bot(app,{band:'12-13'}),b=await bot(app,{band:'18+',point:DUGOUTS[1].seats[0]}),m4=app.get('match4v4');
  await sleep(150);a.input(I.SEAT,0);await until(()=>m4.testLobbies.get(1)?.seats[0]?.id===a.id,'first wire seat');
  try{
    b.input(I.SEAT,4);await until(()=>m4.testLobbies.get(1)?.seats[4]||b.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[0]===EV.REFUSED),'wire refusal or seat');
    assert.equal(m4.testLobbies.get(1)?.seats[4],null,'adult-stranger direct seat beside 12-13 is forbidden');
    assert.ok(b.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[1]===C.AGE));
  }finally{a.input(I.STAND);b.input(I.STAND);await until(()=>!m4.testLobbies.get(1)?.seats.some(Boolean),'wire cleanup');}
});
test('FU3 fresh co-occupant facts at gateway beat the stale host lobby view',async()=>{
  const a=await bot(app,{band:'14-15'}),b=await bot(app,{band:'14-15',point:DUGOUTS[1].seats[0]}),m4=app.get('match4v4');
  await sleep(150);a.input(I.SEAT,0);await until(()=>m4.testLobbies.get(1)?.seats[0]?.id===a.id,'fresh-facts control');
  try{
    a.s.ageBand='18+';b.input(I.SEAT,4);await until(()=>m4.testLobbies.get(1)?.seats[4]||b.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[0]===EV.REFUSED),'fresh-facts decision');
    assert.equal(m4.testLobbies.get(1)?.seats[4],null);assert.ok(b.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[1]===C.AGE));
  }finally{a.input(I.STAND);b.input(I.STAND);await until(()=>!m4.testLobbies.get(1)?.seats.some(Boolean),'fresh-facts cleanup');}
});
test('FU3 raw INVITE checks incompatible third occupant across teams',async()=>{
  const a=await bot(app,{band:'12-13'}),b=await bot(app,{band:'14-15',point:DUGOUTS[1].seats[0]}),c=await bot(app,{band:'18+'});
  const friend=await h.friends(app,a,c),m4=app.get('match4v4');await sleep(150);a.input(I.SEAT,0);b.input(I.SEAT,4);
  await until(()=>m4.testLobbies.get(1)?.seats.filter(Boolean).length===2,'invite controls');
  try {
    a.received.length=0;c.received.length=0;a.input(I.INVITE,friend.fnoA);
    await until(()=>a.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[0]===EV.REFUSED)||c.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.INVITE),'INVITE decision');
    assert.equal(c.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.INVITE),false);
    assert.equal(m4.testLobbies.get(1)?.holds.some(x=>x.id===c.id),false);
    assert.ok(a.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.EVENT&&m.vals[1]===C.AGE));
  }finally{a.input(I.STAND);b.input(I.STAND);await until(()=>!m4.testLobbies.get(1)?.seats.some(Boolean),'invite cleanup');}
});
test('FU3 countdown worker tick uses fresh server facts without another client input',async()=>{
  const a=await bot(app),b=await bot(app,{point:DUGOUTS[1].seats[0]}),m4=app.get('match4v4');await sleep(150);
  a.input(I.SEAT,0);b.input(I.SEAT,4);await until(()=>m4.testLobbies.get(1)?.seats.filter(Boolean).length===2,'countdown controls');
  try {
    a.input(I.READY,1);b.input(I.READY,1);await until(()=>m4.testLobbies.get(1)?.phase===P.COUNTDOWN,'wire COUNTDOWN');
    a.s.ageBand='18+';
    await sleep(R.newcomerMs+500);
    assert.equal(a.s.inMatch4v4||0,0,'fresh age change blocks automatic START');
    assert.equal(b.s.inMatch4v4||0,0);assert.equal(m4.testActive.size,0);
    assert.equal(a.received.some(m=>m.op===S2C.MATCH_STATE&&m.kind===O.START),false);
  }finally{if(a.s.inMatch4v4)a.input(I.LEAVE_MATCH);else a.input(I.STAND);if(b.s.inMatch4v4)b.input(I.LEAVE_MATCH);else b.input(I.STAND);await until(()=>!a.s.inMatch4v4&&!b.s.inMatch4v4,'countdown cleanup');}
});
test('FU3 eight-minute entry budget boundary is exact',()=>{
  for(const seconds of [479,480,481]){
    const p=player('a','14-15',{playtimeRemaining:seconds}),f=replay([p]);f.seat(p,0);const out=f.rt.tick(1);
    assert.equal(!!f.state().seats[0],seconds>=480);if(seconds<480)assert.ok(refused(out,'a',C.PLAYTIME));
  }
});
test('FU3 daily playtime proxy cannot rejoin and has zero reward eligibility',()=>{
  const a=player('a'),b=player('b'),c=player('c'),d=player('d'),f=replay([a,b,c,d]);
  f.rt.enqueue({type:'testStart',authorized:true,channel:1,slot:0,mode:1,startAt:0,seats:[a,b,null,null,c,d,null,null],rules:{roundMs:100,restMs:0}});f.rt.tick(0);
  f.rt.enqueue({type:'presence',id:a.id,online:false,reason:'playtime',player:a});f.rt.tick(10);
  f.rt.enqueue({type:'presence',id:a.id,online:true,player:a});f.input(a,I.REJOIN);let out=f.rt.tick(20);
  assert.equal(out.flags.some(s=>s.id===a.id&&s.start),false);
  let record;for(let t=100;t<=5000;t+=100){out=f.rt.tick(t);record||=out.settle[0];}
  assert.ok(record);const row=record.players.find(s=>s.accountId===a.id);assert.equal(row.outcome,'playtime');assert.equal(row.eligible,false);
});
test('FU3 production match path has no P2P trade or talent hook; flags stay OFF',async()=>{
  const {match4v4Config}=await import('../src/game/match4v4/config.js');assert.deepEqual(match4v4Config({}),{enabled:false,penalty:false});
  for(const name of ['index.js','runtime.js','settle.js'])assert.doesNotMatch(readFileSync(new URL('../src/game/match4v4/'+name,import.meta.url),'utf8'),/talent|\.trade\(|transferToPlayer/);
});
