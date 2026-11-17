import test from 'node:test';
import assert from 'node:assert/strict';
import {createRuntime} from '../src/game/match4v4/runtime.js';
import penalty from '../src/game/match4v4/modes/penalty.js';
import {PK,packOrder,packAim,unpackPenalty} from '../../js/shared/match4v4/penalty.js';
import {M4_IN as I,M4_EV as E} from '../../js/shared/match4v4/consts.js';
import {PENALTY,FIELD} from '../../js/shared/match4v4/field.js';
import {standPoint} from '../src/game/match4v4/placement.js';
import {createJudge} from '../src/game/match4v4/judging.js';
import {Writer,encodeMatchState,decodeS2C} from '../../js/shared/codec.js';
import {M4_OUT as O} from '../../js/shared/match4v4/consts.js';
test('A-fix R6: penalty clock-snap threshold is green >=80%, below the tug perfect >=85% threshold',()=>{
 const j=createJudge({lagMs:150,pongJitter:10});
 for(let i=0;i<50;i++){const recv=10000+i*1500;j.press(recv-(i%2?350:100),recv);j.observe(0,i<41);}
 assert.equal(j.flagged(),false,'82% is below the tug threshold');assert.equal(j.flagged(.8),true,'82% is above the penalty threshold');
});
const seats=()=>Array.from({length:8},(_,i)=>({id:'p'+i,netId:i+1,channel:1,online:true,onFoot:true}));
test('A-fix: remote kickers face the goal and keepers face the spot at both penalty ends',()=>{
 for(const slot of [0,1]){
  const s={turn:0,kicker:1,keeper:5},yaw=FIELD.th+PENALTY[slot].side*Math.PI/2;
  assert.equal(standPoint(2,slot,1,s).yaw,yaw);assert.equal(standPoint(2,slot,5,s).yaw,yaw+Math.PI);
 }
});
function setup(){const people=seats(),r=createRuntime({modes:new Map([[2,penalty]])});
 for(const p of people)r.enqueue({type:'presence',id:p.id,online:true,player:p});r.tick(0);
 r.enqueue({type:'testStart',authorized:true,mode:2,channel:1,slot:0,startAt:100,seats:people});r.tick(100);return r;}
test('A-fix: paused ORDER and waiting seats must not become AFK before having an input opportunity',()=>{
 const r=setup();for(let t=150;t<=20100;t+=50)r.tick(t);
 const m=r.matches.get(1);assert.equal(m.players.filter(p=>p.afk).length,0,'ORDER is a paused phase, not 20s of ignored play');
 const s=unpackPenalty(m.instance.snapshot()),wait=m.players.findIndex((p,i)=>i!==s.kicker&&i!==s.keeper);r.tick(20500);
 assert.equal(m.players[wait].afk,false,'waiting has no mandatory action');
});
test('A-fix: authoritative bodies follow the current kick/keeper roles instead of remaining at captain starts',()=>{
 const r=setup(),order=packOrder([2,1,3,0,2]);
 for(const seat of [0,4])r.enqueue({type:'input',id:'p'+seat,kind:I.ORDER,a:order,b:order,tMs:101,recv:101});
 const batch=r.tick(102),s=unpackPenalty(r.matches.get(1).instance.snapshot());
 const kicker=batch.moves.find(p=>p.id==='p'+s.kicker),keeper=batch.moves.find(p=>p.id==='p'+s.keeper);
 assert.ok(kicker,'new kicker must be moved at the turn boundary');assert.ok(keeper,'new keeper must be moved at the turn boundary');
 assert.ok(Math.hypot(kicker.x-PENALTY[0].kicker.x,kicker.z-PENALTY[0].kicker.z)<.01);assert.ok(Math.hypot(keeper.x-PENALTY[0].keeper.x,keeper.z-PENALTY[0].keeper.z)<.01);
});
test('turn timeouts mark the active non-responders AFK, while waiting humans remain eligible',()=>{
 const r=setup();r.tick(20100);const m=r.matches.get(1),s=unpackPenalty(m.instance.snapshot());r.tick(30100);
 assert.equal(m.players[s.kicker].afk,true);assert.equal(m.players[s.keeper].afk,true);
 for(let i=0;i<8;i++)if(i!==s.kicker&&i!==s.keeper)assert.equal(m.players[i].afk,false);
});
test('A-fix: rejected out-of-role packets must not keep a penalty seat active',()=>{
 const r=setup(),order=packOrder([0,1,2,3,0]);
 for(const seat of [0,4])r.enqueue({type:'input',id:'p'+seat,kind:I.ORDER,a:order,b:order,tMs:101,recv:101});r.tick(102);
 const m=r.matches.get(1),s=unpackPenalty(m.instance.snapshot()),wrong=(s.kicker+1)%4+(s.kicker>>2)*4;
 const last=m.players[wrong].lastInput;r.enqueue({type:'input',id:'p'+wrong,kind:I.SHOT,a:packAim(0,500),b:s.turn,tMs:200,recv:200});r.tick(200);
 assert.equal(m.players[wrong].lastInput,last);
});
test('runtime wire audit includes every human recipient and the spectator payload before either secret is revealed',()=>{
 function audit(kind,secret){
  const r=setup(),order=packOrder([0,1,2,3,0]);
  for(const seat of [0,4])r.enqueue({type:'input',id:'p'+seat,kind:I.ORDER,a:order,b:order,tMs:101,recv:101});r.tick(102);
  const s=unpackPenalty(r.matches.get(1).instance.snapshot()),seat=kind===I.SHOT?s.kicker:s.keeper;
  r.enqueue({type:'input',id:'p'+seat,kind,a:secret,b:s.turn,tMs:1200,recv:1300});const batch=r.tick(1300),writer=new Writer(2048),packets=new Map();
  const record=(to,kind,ref,ms,vals)=>{
   const bytes=Buffer.from(encodeMatchState(writer,kind,ref,0,ms,vals)),decoded=decodeS2C(bytes);
   assert.ok(!(kind===O.EVENT&&decoded.vals[0]===PK.event.REVEAL));
   if(!packets.has(to))packets.set(to,[]);packets.get(to).push(bytes.toString('hex'));
  };
  for(const p of batch.sends)record(p.to,p.kind,p.matchRef,p.serverMs,p.vals);
  for(const p of batch.spectate)record('spectator',O.SPECTATE,p.ref,p.serverMs,p.vals);
  for(let i=0;i<8;i++)assert.ok(packets.has('p'+i),'every connected human was audited');assert.ok(packets.has('spectator'));
  return packets;
 }
 assert.deepEqual(audit(I.SHOT,packAim(-933,123)),audit(I.SHOT,packAim(918,867)));
 assert.deepEqual(audit(I.DIVE,0),audit(I.DIVE,8));
});
