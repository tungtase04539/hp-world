await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:mode,beatAt}=await import('../../js/match4v4/modes/tug.js');
const {createTug,beatTime,TUG}=await import('../../js/shared/match4v4/tug.js');
const {unpackTug}=await import('../../js/shared/match4v4/wire.js');
const {M4_IN:I,M4_EV:E}=await import('../../js/shared/match4v4/consts.js');
test('ring/nearest beat stays within one frame of authoritative schedules at all paces and a low32 wrap',()=>{
  const startAt=4294967000,seats=Array(8).fill({});const server=createTug({startAt,seats});
  for(let now=startAt;now<startAt+16000;now+=100){
    if(now===startAt+2000)server.input(0,I.PACE,2,0,now);
    if(now===startAt+7000)server.input(0,I.PACE,0,0,now);
    server.tick(now);const snap=unpackTug(server.snapshot()),state=server.inspect();
    for(let team=0;team<2;team++)for(const offset of [-35,0,35]){
      const press=now+offset,actual=beatAt(snap,team,press);let best=0,distance=Infinity;
      for(let k=0;k<30;k++){const d=Math.abs(beatTime(state.teams[team],k)-press);if(d<distance){best=k;distance=d;}}
      assert.ok(Math.abs(actual.time-beatTime(state.teams[team],actual.index))<=1000/60);
      if(actual.index!==best)assert.ok(Math.abs(Math.abs(actual.time-press)-distance)<=1000/60);
    }
  }
});
test('DOM event timestamp is used for TAP nearest index; shift and caller pace preserve the original event',()=>{
  let now=10000;const calls=[],match={serverNow:()=>now,send(...args){calls.push(args);return true;}};
  const server=createTug({startAt:9000,seats:Array(8).fill({})}),client=mode.create({match},{mySeat:0});server.tick(now);client.tick(server.snapshot(),now);
  const event={type:'keydown',code:'Space',timeStamp:performance.now()};assert.equal(client.key(event),true);assert.equal(calls[0][0],I.TAP);assert.equal(calls[0][3],event);
  client.key({type:'keydown',code:'ShiftLeft'});client.key({type:'keyup',code:'ShiftLeft'});assert.deepEqual(calls.slice(1).map(v=>v.slice(0,2)),[[I.BRACE,1],[I.BRACE,0]]);
  client.key({type:'keydown',code:'Digit3'});assert.equal(calls.at(-1)[0],I.PACE);assert.equal(calls.at(-1)[1],2);
  assert.deepEqual(client.tutorialSteps(),['B-T1','B-T2','B-T3']);client.dispose();assert.equal(client.key(event),false);
});
test('spectators never send; judgements, unity, brace limit, rest and stamina decode from server',()=>{
  let now=8000;const match={serverNow:()=>now,send(){assert.fail('spectator send');}};const c=mode.create({match},{mySeat:-1});
  const server=createTug({startAt:7000,seats:Array(8).fill(null)});server.tick(now);c.tick(server.snapshot(),now);assert.equal(c.key({type:'keydown',code:'Space'}),false);
  for(const [event,arg,key]of [[E.JUDGE,2,'tug.perfect'],[E.BRACE_MAX,0,'tug.brace.max'],[E.UNITY,0,'tug.unity']]){c.event(event===E.JUDGE?[event,0,arg]:[event,arg]);c.frame(.016,now);assert.equal(c.hud().popup,key);}
  c.event([E.REST,10000]);c.frame(.016,now);assert.equal(c.hud().rest,true);assert.equal(c.hud().remaining,2);c.dispose();
});
test('A-fix NEAR is delivered to the team approaching its winning line on either half',()=>{
 for(const team of [0,1]){
  const server=createTug({startAt:10000,seats:Array(8).fill({})});server.drainEvents();
  for(let k=0;k<3;k++){const time=11000+k*900;for(let seat=team*4;seat<team*4+4;seat++)server.input(seat,I.TAP,k,0,time);server.tick(time+TUG.closeMs);}
  const near=server.drainEvents().filter(e=>e.vals[0]===E.NEAR);assert.ok(near.length>0);assert.ok(near.every(e=>e.to==='team'+team),'NEAR must encourage the winning side, not its opponents');
 }
});
