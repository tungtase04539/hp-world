import test from 'node:test';
import assert from 'node:assert/strict';
import mode,{createPenalty} from '../src/game/match4v4/modes/penalty.js';
import {loadMode} from '../src/game/match4v4/modes/index.js';
import {createJudge} from '../src/game/match4v4/judging.js';
import {PK,packOrder,packAim,resolveKick,unpackPenalty,pointBox} from '../../js/shared/match4v4/penalty.js';
import {M4_IN as I,M4_PHASE as P} from '../../js/shared/match4v4/consts.js';
import {Writer,encodeMatchState,decodeS2C} from '../../js/shared/codec.js';
const humans=()=>Array.from({length:8},(_,i)=>({id:'p'+i,netId:i+1}));
function setup(seed=71){const m=createPenalty({seed,seats:humans(),startAt:1000});const order=packOrder([0,1,2,3,0]);m.input(0,I.ORDER,order,order,1001);m.input(4,I.ORDER,order,order,1002);m.tick(1003);m.drainEvents();return m;}
const state=m=>unpackPenalty(m.snapshot());
export function aimFor(seed,s,p,press){
 const err=resolveKick({seed,turn:s.turn,ax:0,ay:0,press,box:0,dive:press,turnStart:s.turnStartLo32});
 return packAim((p.x-err.p.x)/4.758*1000,(p.y-err.p.y)/2.806*1000);
}
function play(m,seed,{p={x:2,y:1.2},save=false,gold=false}={}){
 const s=state(m),press=s.turnStartLo32+1350,box=save?pointBox(p):0;
 if(gold)assert.equal(m.input(s.kicker,I.GOLD,0,s.turn,press-1).accepted,true);
 assert.equal(m.input(s.kicker,I.SHOT,aimFor(seed,s,p,press),s.turn,press).accepted,true);
 assert.equal(m.input(s.keeper,I.DIVE,box,s.turn,press+200).accepted,true);
 const events=m.drainEvents(),reveal=events.find(e=>e.vals[0]===PK.event.REVEAL);assert.ok(reveal);
 m.tick(state(m).turnEndLo32);return {s,events,reveal};
}
test('flag OFF does not import penalty; opt-in loads the real server interface',async()=>{
 assert.equal(await loadMode(2),null);assert.equal(await loadMode(2,{penalty:false}),null);assert.equal(await loadMode(2,{penalty:true}),mode);
 assert.deepEqual([...mode.inputs],[24,25,26,27,28]);
});
test('every snapshot value is signed i32 even when epoch low32 has its high bit set; spectator codec accepts it',()=>{
 const m=createPenalty({seed:99,seats:humans(),startAt:2**31+1000}),vals=m.snapshot(),writer=new Writer(2048);
 assert.ok(vals.every(v=>Number.isInteger(v)&&v>=-2147483648&&v<=2147483647));
 assert.deepEqual(decodeS2C(encodeMatchState(writer,4,1,0,2**31+1000,vals)).vals,vals);
});
test('ORDER pauses for 20s, auto orders cover all seats, captain-only and one order lock',()=>{
 const m=createPenalty({seed:4,seats:humans(),startAt:1000}),order=packOrder([3,2,1,0,3]);
 assert.equal(m.phase(),P.PAUSED);assert.equal(m.input(1,I.ORDER,order,order,1001).accepted,false);
 assert.equal(m.input(0,I.ORDER,0,order,1001).accepted,false);assert.equal(m.input(0,I.ORDER,order,order,1002).accepted,true);
 assert.equal(m.input(0,I.ORDER,order,order,1003).accepted,false);m.tick(20999);assert.equal(state(m).phase,PK.phase.ORDER);
 m.tick(21000);assert.equal(state(m).phase,PK.phase.CHOOSE);assert.equal(state(m).kickOrderR,order);
});
test('alternation, every human kicks/keeps and cyclic sudden-death order; no gold in sudden death',()=>{
 const seed=71,m=setup(seed),seen=[[],[]],kept=[[],[]];
 for(let i=0;i<10;i++){const {s}=play(m,seed,{p:{x:0,y:1},save:true});seen[s.team].push(s.kicker%4);kept[1-s.team].push(s.keeper%4);assert.equal(s.team,(s.first+i)%2);}
 assert.deepEqual(seen,[[0,1,2,3,0],[0,1,2,3,0]]);assert.deepEqual(kept,seen);assert.equal(state(m).sudden,1);
 let s=state(m);assert.equal(m.input(s.kicker,I.GOLD,0,s.turn,s.turnStartLo32+1).accepted,false);assert.equal(s.kicker%4,0);
 play(m,seed);assert.equal(m.result(),null,'the second team still has its kick');play(m,seed,{p:{x:0,y:1},save:true});
 assert.ok(m.result());assert.equal(m.phase(),P.RESULT);assert.equal(m.result().score.reduce((a,b)=>a+b),1);
});
test('gold is public before either hidden lock, once per team, adds two, and a miss consumes it',()=>{
 const seed=71,m=setup(seed);let s=state(m);
 assert.equal(m.input(s.keeper,I.GOLD,0,s.turn,s.turnStartLo32+1).accepted,false);
 assert.equal(m.input(s.kicker,I.GOLD,0,s.turn,s.turnStartLo32+1).accepted,true);
 assert.ok(m.drainEvents().some(e=>e.to==='all'&&e.vals[0]===PK.event.GOLD));assert.equal(state(m).gold,1);
 play(m,seed);assert.equal(state(m)[s.team?'scoreB':'scoreR'],2);
 play(m,seed,{p:{x:0,y:1},save:true,gold:true});assert.equal(state(m).goldUsed,3);
 s=state(m);assert.equal(m.input(s.kicker,I.GOLD,0,s.turn,s.turnStartLo32+1).accepted,false);
});
test('early end finishes after reveal, counting unused gold; NPCs never declare gold',()=>{
 const m=setup(71);let last;for(let i=0;i<8&&!m.result();i++)last=play(m,71,{save:i%2===1,p:i%2===1?{x:0,y:1}:{x:2,y:1.2}});
 assert.ok(m.result());assert.ok(m.result().perSeat.length===8);
 assert.ok(last.events.some(e=>e.vals[0]===PK.event.EARLY),'early notice belongs to the visible reveal, before RESULT disposes the HUD');
 const n=createPenalty({seed:19,startAt:0});for(let t=0;t<200000&&!n.result();t+=50)n.tick(t);
 assert.equal(state(n).goldUsed,0);assert.equal(n.drainEvents().some(e=>e.vals[0]===PK.event.GOLD),false);
});
test('wrong seat, malformed aim, stale turn, duplicate locks and inputs after timeout refused; guesses have no points',()=>{
 const m=setup(),s=state(m),t=s.turnStartLo32+1350,wait=Array.from({length:8},(_,i)=>i).find(i=>i!==s.kicker&&i!==s.keeper);
 assert.equal(m.input(wait,I.SHOT,packAim(4,500),s.turn,t).accepted,false);assert.equal(m.input(s.kicker,I.SHOT,2001,s.turn,t).accepted,false);
 assert.equal(m.input(s.kicker,I.SHOT,packAim(4,500),s.turn-1,t).accepted,false);
 assert.equal(m.input(wait,I.GUESS,3,s.turn,t).accepted,true);assert.equal(m.input(wait,I.GUESS,4,s.turn,t).accepted,false);
 assert.equal(m.input(s.kicker,I.SHOT,packAim(4,500),s.turn,t).accepted,true);assert.equal(m.input(s.kicker,I.SHOT,packAim(5,500),s.turn,t+1).accepted,false);
 assert.equal(m.input(s.keeper,I.DIVE,9,s.turn,t).accepted,false);m.tick(s.turnEndLo32);
 assert.equal(state(m).phase,PK.phase.REVEAL);assert.equal(m.input(s.keeper,I.DIVE,0,s.turn,s.turnEndLo32).accepted,false);
 assert.equal(state(m).kicksR+state(m).kicksB,1);assert.ok(m.drainEvents().some(e=>e.vals[0]===PK.event.AUTO));
});
test('hidden-choice byte audit: every recipient before REVEAL gets IDENTICAL bytes for different secret aim/box/time',()=>{
 function record({ax,ay,box},which){const m=setup(),s=state(m),writer=new Writer(2048),out=Array.from({length:8},()=>[]);
  function sent(){const packets=[{to:'all',vals:m.snapshot(),kind:3},...m.drainEvents().map(e=>({...e,kind:5}))];
   for(const p of packets)for(let seat=0;seat<8;seat++)if(p.to==='all'||p.to===seat)out[seat].push(Buffer.from(encodeMatchState(writer,p.kind,1,0,2000,p.vals)).toString('hex'));}
  sent();if(which==='shot')m.input(s.kicker,I.SHOT,packAim(ax,ay),s.turn,s.turnStartLo32+1350);
  else m.input(s.keeper,I.DIVE,box,s.turn,s.turnStartLo32+500+box);sent();
  for(const rows of out)for(const hex of rows){const msg=decodeS2C(Buffer.from(hex,'hex'));assert.notEqual(msg.vals[0],PK.event.REVEAL);assert.equal(msg.vals.length,24);}
  return out;}
 for(const side of ['shot','dive'])assert.deepEqual(record({ax:-913,ay:173,box:1},side),record({ax:927,ay:843,box:8},side));
 const m=setup(),s=state(m);m.input(s.kicker,I.SHOT,packAim(927,843),s.turn,s.turnStartLo32+1350);m.input(s.keeper,I.DIVE,8,s.turn,s.turnStartLo32+1500);
 const reveal=m.drainEvents().find(e=>e.vals[0]===PK.event.REVEAL);assert.equal(reveal.to,'all');assert.equal(reveal.vals[6],8);assert.deepEqual(reveal.vals.slice(-2),[927,843]);
});
test('server receive-time judge ignores a green-snapping claim; same seeded run has exact same replay',()=>{
 const j=createJudge({lagMs:100});const recv=1500,claim=1350;assert.equal(j.press(claim,recv),1400);
 const a=setup(71),b=setup(71);for(let i=0;i<8&&!a.result();i++){play(a,71,{save:!!(i%3)});play(b,71,{save:!!(i%3)});assert.deepEqual(a.snapshot(),b.snapshot());assert.deepEqual(a.result(),b.result());}
});
