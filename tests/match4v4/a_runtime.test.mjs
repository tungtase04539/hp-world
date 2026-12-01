await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createRuntime}=await import('../../server/src/game/match4v4/runtime.js');
const {default:tug}=await import('../../server/src/game/match4v4/modes/tug.js');
const {loadMode}=await import('../../server/src/game/match4v4/modes/index.js');
const {M4_IN:I,M4_OUT:O,M4_EV:E,M4_PHASE:P}=await import('../../js/shared/match4v4/consts.js');
const {lo32}=await import('../../js/shared/match4v4/wire.js');
const {createSpectators,insideBowl}=await import('../../server/src/game/match4v4/spectators.js');
const {FIELD,toWorld}=await import('../../js/shared/match4v4/field.js');
const {CAPS,S2C}=await import('../../js/shared/protocol.js');
const {decodeS2C}=await import('../../js/shared/codec.js');
const {standPoint,playRectangle}=await import('../../server/src/game/match4v4/placement.js');
const {landOk,inStandZone}=await import('../../js/shared/move.js');
const player=(id,ch=1)=>({id,netId:id==='a'?1:2,channel:ch,online:true,onFoot:true,ageBand:'18+'});
function runtime(){const r=createRuntime({modes:new Map([[1,tug]])});for(const id of ['a','b'])r.enqueue({type:'presence',id,online:true,player:player(id)});r.tick(0);
  r.enqueue({type:'testStart',authorized:true,mode:1,channel:1,slot:0,startAt:100,seats:[player('a'),null,null,null,player('b'),null,null,null]});r.tick(100);return r;}
function input(r,id,kind,a,t){r.enqueue({type:'input',id,kind,a,b:0,tMs:lo32(t),recv:t});}
test('mode-specific initial stand and exclusion points are land and outside the stand walls',()=>{
  for(const mode of [1,2])for(const slot of [0,1]){
    assert.ok(playRectangle(mode,slot).u1>playRectangle(mode,slot).u0);
    for(let seat=0;seat<8;seat++){const p=standPoint(mode,slot,seat);assert.ok(landOk(p.x,p.z));assert.equal(!!inStandZone(p.x,p.z),false);}
  }
});
test('disconnect immediately proxies and next beat has NPC tap; resume 59s restores, 61s expires',()=>{
  for(const seconds of [59,61]){
    const r=runtime();r.enqueue({type:'presence',id:'a',online:false,player:player('a')});r.tick(200);
    const m=r.matches.get(1);assert.equal(m.players[0].online,false);r.tick(1100);assert.ok(m.instance.inspect().players[0].taps.has(0),'NPC plays at next beat');
    for(let t=1200;t<seconds*1000;t+=1000){input(r,'b',I.BRACE,0,t);r.tick(t);}
    if(seconds===61){r.enqueue({type:'presence',id:'a',online:false,player:player('a')});r.tick(60199);}
    r.enqueue({type:'presence',id:'a',online:true,player:player('a')});const b=r.tick(200+seconds*1000);
    assert.equal(m.players[0].leftEarly,seconds===61);assert.equal(m.players[0].online,seconds===59);
    assert.equal(b.flags.some(f=>f.id==='a'&&f.ref===1),seconds===59);
  }
});
test('authoritative channel and device calibration survive framework inputs; countdown uses that channel',()=>{
  const r=createRuntime({modes:new Map([[1,tug]])});
  const p={...player('a',2),distance:0,onFoot:true,playtimeRemaining:99999,calibTouch:75,calibKey:0,device:'touch',calibMs:75};
  r.enqueue({type:'presence',id:'a',online:true,player:player('a',1)});
  r.enqueue({type:'input',id:'a',kind:I.SEAT,a:0,b:0,player:p});r.tick(0);
  assert.equal(r.lobbies.get(2).seats[0].id,'a');assert.equal(r.lobbies.get(2).seats[0].calibMs,75);
  assert.equal(r.lobbies.get(1).seats[0],null);
});
test('all offline for 10s aborts without reward and releases slot; explicit leave and playtime outcome differ',()=>{
  const r=runtime();r.enqueue({type:'presence',id:'a',online:false,player:player('a')});r.enqueue({type:'presence',id:'b',online:false,player:player('b')});r.tick(200);
  assert.equal(r.tick(10199).settle.length,0);const b=r.tick(10200);assert.equal(b.settle.length,1);assert.equal(b.settle[0].aborted,true);r.tick(10250);assert.equal(r.matches.size,0);
  const s=runtime();input(s,'a',I.LEAVE_MATCH,0,200);s.tick(200);assert.equal(s.matches.get(1).players[0].outcome,'left_early');
  s.enqueue({type:'presence',id:'b',online:false,reason:'playtime',player:player('b')});s.tick(201);assert.equal(s.matches.get(1).players[4].outcome,'playtime');
});
test('no input for 20s becomes AFK, mode does not accept reserved penalty inputs, mode loader safely gates the optional mode',async()=>{
  const r=runtime();input(r,'a',I.SHOT,0,1000);r.tick(1000);assert.equal(r.matches.get(1).players[0].lastInput,100);
  const b=r.tick(20100);assert.equal(r.matches.get(1).players[0].afk,true);assert.ok(b.sends.some(m=>m.vals[0]===E.MATE_LOST));
  assert.equal(await loadMode(2,{penalty:false}),null);let logs=0;assert.equal((await loadMode(2,{penalty:true,log:{warn:()=>logs++}})).modeId,2);assert.equal(logs,0);
});
test('under thirty percent taps still becomes AFK when non-tap inputs keep the twenty-second timer alive',()=>{
  const r=runtime(),m=r.matches.get(1);
  for(let t=200;t<80000&&!m.players[0].afk;t+=100){
    if(t%5000===200){input(r,'a',I.BRACE,0,t);input(r,'b',I.BRACE,0,t);}
    r.tick(t);
  }
  assert.equal(m.players[0].afk,true);assert.equal(m.players[0].outcome,'afk');
});
test('calibration starts during countdown only and clamped per device sample is emitted for persistence',()=>{
  const r=createRuntime({modes:new Map([[1,tug]])}),p={...player('a'),playtimeRemaining:99999,distance:0,newcomer:true,calibTouch:null,calibKey:null};
  r.enqueue({type:'presence',id:'a',online:true,player:p});input(r,'a',I.DEVICE,1,0);r.tick(0);
  r.enqueue({type:'input',id:'a',kind:I.SEAT,a:0,b:0,player:p});input(r,'a',I.READY,1,0);const b=r.tick(0);
  const start=b.sends.find(m=>m.kind===O.CALIB_START);assert.ok(start);const t0=start.vals[0]>>>0;
  let saved;for(let k=0;k<10;k++){
    const t=t0+k*900+200;
    r.enqueue({type:'input',id:'a',kind:I.CALIB,a:k,b:0,tMs:lo32(t),recv:t+150});saved=r.tick(t+150).profiles[0]||saved;
  }
  assert.equal(saved.device,'touch');assert.equal(saved.calibMs,120);
  r.tick(15000);const judge=r.matches.get(1).players[0].judge.stats();
  assert.equal(judge.calibMs,120,'current match must use its countdown calibration');
  assert.equal(judge.smooth,150,'calibration transport estimate seeds the match judge');
});
test('spectator bowl filter, cap150, five Hz ±1, first START, old-cap/out-of-zone excluded and degrade2Hz',()=>{
  const got=new Map(),all=Array.from({length:305},(_,i)=>({accountId:'s'+i,netId:i+1,state:'active',caps:CAPS.M4,conn:{},entity:{...toWorld((i%15)-7,20+Math.floor(i/15)*.05)}}));
  all[300].caps=0;all[301].entity=toWorld(0,100);all[302].inMatch4v4=1;
  let queries=0,level=0;const social={sessionsNear(x,z,r,fn){queries++;for(const s of all)fn(s);},send(s,bytes){const rows=got.get(s)||[];rows.push(decodeS2C(bytes));got.set(s,rows);}};
  let seq=0;const spectators=createSpectators({social,degrade:()=>level,nextSeq:()=>seq++});
  const m={ref:1,channel:1,slot:0,startAt:1000,startVals:[1,0,1,1,2,0,0,3,4,0,0,204,1],vals:Array(19).fill(0)};
  for(let t=1000;t<2000;t+=50)spectators.tick({...m,serverMs:t});
  assert.equal(queries,5);assert.equal(got.size,150);for(const rows of got.values()){assert.equal(rows[0].kind,O.START);assert.equal(rows.filter(m=>m.kind===O.SPECTATE).length,5);}
  assert.equal(got.has(all[300]),false);assert.equal(got.has(all[301]),false);assert.equal(got.has(all[302]),false);
  level=1;queries=0;for(let t=2000;t<3000;t+=50)spectators.tick({...m,serverMs:t});assert.equal(queries,2);
  assert.equal(insideBowl(FIELD.x,FIELD.z),true);assert.equal(insideBowl(...Object.values(toWorld(0,120))),false);
  spectators.result(1,3000,0,[2,1]);assert.ok([...got.values()].every(rows=>rows.at(-1).kind===O.RESULT));
});
test('worker snapshot cadence permits the main-thread two Hz degraded stream without rounding to 600ms',()=>{
  const r=runtime(),times=[];let now=100;
  const spectators=createSpectators({degrade:()=>1,social:{sessionsNear(){times.push(now);},send(){}}});
  for(now=150;now<=1800;now+=50)for(const m of r.tick(now).spectate)spectators.tick(m);
  assert.ok(times.length>=3);assert.ok(times.slice(1).every((t,i)=>t-times[i]===500),JSON.stringify(times));
});
test('RESULT settles immediately but both slot reservations remain until CLOSED',()=>{
  const r=createRuntime({modes:new Map([[1,tug]])});
  const p={...player('c'),distance:0,playtimeRemaining:9999,newcomer:false};
  r.enqueue({type:'presence',id:'c',online:true,player:p});
  for(const slot of [0,1])r.enqueue({type:'testStart',authorized:true,mode:1,channel:1,slot,seats:Array(8).fill(null),rules:{roundMs:100,restMs:0}});
  for(let t=0;t<=3000;t+=50)r.tick(t);
  assert.ok([...r.matches.values()].every(m=>m.phase===P.RESULT));
  r.enqueue({type:'input',id:'c',kind:I.SEAT,a:0,b:0,player:p});
  r.enqueue({type:'input',id:'c',kind:I.READY,a:1,b:0});r.tick(3050);
  assert.equal(r.lobbies.get(1).phase,P.READY);assert.deepEqual(r.lobbies.get(1).slots,[true,true]);
  r.tick(40000);r.tick(40050);assert.equal(r.lobbies.get(1).phase,P.COUNTDOWN);
});
test('golden replay of sixteen matches equals independently stepped pure mode instances',()=>{
  const r=createRuntime({modes:new Map([[1,tug]]),seed:999}),pure=[];
  for(let j=0;j<16;j++){
    r.enqueue({type:'testStart',authorized:true,mode:1,channel:1+(j>>1),slot:j%2,startAt:0,seats:Array(8).fill(null)});
    pure.push(tug.create({seed:999+j,seats:Array(8).fill(null),slot:j%2,startAt:0}));
  }
  r.tick(0);for(let t=50;t<=9000;t+=50){r.tick(t);for(const p of pure)p.tick(t);}
  for(let j=0;j<16;j++)assert.deepEqual(r.matches.get(j+1).instance.snapshot(),pure[j].snapshot());
});
