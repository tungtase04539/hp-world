await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {createLobby,lobbyReduce,compatible,lobbyVals}=await import('../../js/shared/match4v4/engine.js');
const {M4_IN:I,M4_EV:E,M4_OUT:O,M4_PHASE:P,M4_CODE:C}=await import('../../js/shared/match4v4/consts.js');
const player=(id,extra={})=>({id,netId:Number(id.slice(1))||1,channel:1,onFoot:true,busy:false,distance:0,playtimeRemaining:9999,newcomer:false,ageBand:'12-13',friends:[],blockedIds:[],...extra});
function harness(){let state=createLobby();return {get s(){return state;},put(e,t=0){const before=JSON.stringify(state),r=lobbyReduce(state,e,t);assert.equal(JSON.stringify(state),before,'reducer leaves its input unchanged');state=r.state;return r.effects;},seat(id,a,extra={},t=0){return this.put({type:'input',id,kind:I.SEAT,a,b:0,player:player(id,extra)},t);},in(id,kind,a=0,extra={},t=0){return this.put({type:'input',id,kind,a,...extra},t);}};}
const refused=(effects,code)=>assert.ok(effects.some(e=>e.kind===O.EVENT&&e.vals[0]===E.REFUSED&&e.vals[1]===code));
test('lobby seat authority, host, captain swap, private code and host departure',()=>{
  const h=harness();h.seat('p1',0);assert.equal(h.s.host,'p1');h.seat('p2',1);
  refused(h.seat('p3',1),C.TEAM_FULL);refused(h.seat('p3',4,{distance:2.01}),C.TOO_FAR);
  refused(h.seat('p3',4,{onFoot:false}),C.ON_FOOT);refused(h.seat('p3',4,{busy:true}),C.BUSY);
  refused(h.seat('p3',4,{playtimeRemaining:479}),C.PLAYTIME);
  refused(h.seat('p3',4,{blockedIds:['p1']}),C.BLOCKED);
  refused(h.in('p2',I.PICK_MODE,2,{availableModes:[1,2]}),C.HOST_ONLY);
  h.in('p1',I.CAPTAIN,1);assert.equal(h.s.seats[0].id,'p2');
  h.in('p1',I.ROOM,1,{roomCode:1234});assert.equal(h.s.roomCode,1234);
  refused(h.seat('p3',4),C.ROOM_CODE);
  h.in('p3',I.SEAT,4,{b:1234,player:player('p3')});assert.equal(h.s.seats[4].id,'p3');
  h.in('p1',I.STAND);assert.equal(h.s.roomCode,0);assert.equal(h.s.host,'p2');
});
test('10/15 s countdown, join ready, ready departure, two busy slots and empty reset',()=>{
  for(const newcomer of [false,true]){const h=harness();h.seat('p1',0,{newcomer});h.in('p1',I.READY,1);assert.equal(h.s.phase,P.COUNTDOWN);assert.equal(h.s.countdownAt,newcomer?15000:10000);
    h.seat('p2',4,{},100);assert.equal(h.s.seats[4].ready,true);
    h.in('p1',I.STAND,0,{},500);assert.equal(h.s.phase,P.COUNTDOWN);
    const effects=h.put({type:'tick'},h.s.countdownAt);assert.equal(effects.filter(e=>e.type==='start').length,1);assert.equal(h.s.seats.filter(Boolean).length,0);
  }
  const h=harness();h.put({type:'slots',slots:[true,true]});h.seat('p1',0);h.in('p1',I.READY,1);assert.equal(h.s.phase,P.READY);assert.ok(lobbyVals(h.s,0)[2]&2);
  h.put({type:'slots',slots:[true,false]},100);assert.equal(h.s.countdownAt,10100);h.in('p1',I.STAND);assert.equal(h.s.phase,P.WAITING);
});
test('30 s warning and 45 s unready removal at 2, 5 and 8 humans, socket drop immediately releases seat',()=>{
  for(const n of [2,5,8]){const h=harness();for(let i=0;i<n;i++)h.seat('p'+(i+1),i);
    for(let i=1;i<n;i++)h.in('p'+(i+1),I.READY,1);
    assert.ok(h.put({type:'tick'},30000).some(e=>e.vals?.[0]===E.AFK_WARNING));
    h.put({type:'tick'},45000);assert.equal(h.s.seats[0],null);assert.equal(h.s.phase,P.COUNTDOWN);
  }
  const h=harness();h.seat('p1',0);h.put({type:'presence',id:'p1',online:false},1);assert.equal(h.s.seats[0],null);
});
test('friend holds last 90 s, max three, rate 10 s; FIFO queue hold 20 s and block/age checks',()=>{
  const h=harness();h.seat('p1',0,{friends:['p2','p3','p4','p5']});
  refused(h.in('p1',I.INVITE,0,{target:player('p9')}),C.NOT_FRIEND);
  const target=id=>({...player(id,{friends:['p1']}),online:true});
  h.in('p1',I.INVITE,0,{target:target('p2')});assert.equal(h.s.holds[0].until,90000);
  refused(h.in('p1',I.INVITE,0,{target:target('p3')},9999),C.RATE);
  h.in('p1',I.INVITE,0,{target:target('p3')},10000);h.in('p1',I.INVITE,0,{target:target('p4')},20000);
  refused(h.in('p1',I.INVITE,0,{target:target('p5')},30000),C.TEAM_FULL);
  h.put({type:'tick'},90000);assert.equal(h.s.holds.length,2);
  const q=harness();for(let i=0;i<8;i++)q.seat('p'+i,i);
  refused(q.in('p9',I.QUEUE,1,{player:player('p9',{onFoot:false})}),C.ON_FOOT);
  refused(q.in('p9',I.QUEUE,1,{player:player('p9',{busy:true})}),C.BUSY);
  refused(q.in('p9',I.QUEUE,1,{player:player('p9',{playtimeRemaining:479})}),C.PLAYTIME);
  refused(q.in('p9',I.QUEUE,1,{player:player('p9',{blockedIds:['p1']})}),C.BLOCKED);
  refused(q.in('p9',I.QUEUE,1,{player:player('p9',{ageBand:'18+'})}),C.AGE);
  q.in('p9',I.QUEUE,1,{player:player('p9')});q.in('p10',I.QUEUE,1,{player:player('p10')});
  const effects=q.in('p0',I.STAND,0,{},100);assert.ok(effects.some(e=>e.to==='p9'&&e.kind===O.QUEUE_TURN));assert.equal(q.s.holds[0].until,20100);
  q.put({type:'tick'},20100);assert.equal(q.s.holds[0].id,'p10');
});
test('party call needs 2-4 same party humans and cooldown, compatibility includes mutual friendships',()=>{
  const h=harness();h.seat('p1',0,{partyId:'a'});refused(h.in('p1',I.CALL,1),C.NOT_PARTY);h.seat('p2',1,{partyId:'a'});
  assert.ok(h.in('p1',I.CALL,1).some(e=>e.type==='call'));refused(h.in('p1',I.CALL,1,{},59999),C.RATE);
  assert.ok(h.in('p1',I.CALL,1,{},60000).some(e=>e.type==='call'));
  assert.equal(compatible(player('p1'),player('p2',{ageBand:'18+'}),true),false);
  assert.equal(compatible(player('p1',{friends:['p2']}),player('p2',{ageBand:'18+',friends:['p1']}),true),true);
});
