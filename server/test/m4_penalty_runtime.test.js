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
test('real gateway decodes every recipient packet: only public fields leave the worker before REVEAL',{timeout:30000},async()=>{
 const {bootTestServer}=await import('./helpers/client.mjs'),{FEATURES}=await import('../src/main.js'),{register}=await import('../src/game/match4v4/index.js');
 const {encodeHello,encodeReady,encodeAction,encodeMatchInput}=await import('../../js/shared/codec.js');
 const {PROTO_VERSION,CAPS,ACTION,EVENT,S2C}=await import('../../js/shared/protocol.js');
 const {DUGOUTS}=await import('../../js/shared/match4v4/field.js');
 const features=FEATURES.map(([name,mod])=>[name,name==='game/match4v4'?{register:app=>register(app,{env:{HPW_LT4V4:'1',HPW_LT4V4_PENALTY:'1'},test:true})}:mod]);
 const {app}=await bootTestServer({INVITE_REQUIRED:'false',HP_VOICE_CREDENTIALS:'does-not-exist-m4-penalty-test.json'},{features});
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 async function until(fn){const end=Date.now()+7000;while(!fn()){assert.ok(Date.now()<end,'gateway packet deadline');await delay(15);}}
 const players=[],gateway=app.get('gateway').handlers;
 try{
  await until(()=>app.get('match4v4').live());
  for(let seat=0;seat<8;seat++){
   const point=DUGOUTS[seat>>2].seats[seat%4],account=await app.db.one("INSERT INTO accounts(kind,age_band,play_seconds) VALUES('full','14-15',3600) RETURNING id");
   await app.db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name,pos_x,pos_z) VALUES($1,$2,1,$2,$3,$4)',[account.id,'PkWire'+seat,point.x,point.z]);
   const received=[],writer=new Writer(2048);let seq=0;
   const connection={id:1000+seat,ip:'127.0.0.1',origin:'',path:'/play',data:null,closed:false,openedAt:Date.now(),send(bytes){const packet=Buffer.from(bytes),decoded=decodeS2C(packet);assert.ok(decoded,'every actual outbound byte packet must decode');received.push({packet,decoded});return 1;},cork:fn=>fn(),bufferedAmount:()=>0,close(code){if(!this.closed){this.closed=true;gateway.close(this,code);}},terminate(){this.close(1006);}};
   gateway.open(connection);gateway.message(connection,encodeHello(writer,{proto:PROTO_VERSION,ticket:app.get('tickets').issue(account.id).ticket}),true);
   await until(()=>received.some(p=>p.decoded.op===S2C.WELCOME));gateway.message(connection,encodeReady(writer),true);gateway.message(connection,encodeAction(writer,1,ACTION.CAPS,0,CAPS.SOCIAL1|CAPS.M4),true);
   await until(()=>received.some(p=>p.decoded.op===S2C.EVENT&&p.decoded.type===EVENT.M4_CAPS));
   const session=app.get('sessions').get(account.id);await until(()=>session.state==='active');app.get('serverMove').move(session,point);
   players.push({id:account.id,session,received,input(kind,a=0,b=0){gateway.message(connection,encodeMatchInput(writer,kind,seq++,a,b,app.nowMs()>>>0),true);}});
  }
  app.get('match4v4').testHost.post({type:'testStart',authorized:true,channel:1,slot:0,mode:2,startAt:app.nowMs(),seats:players.map(p=>({id:p.id,netId:p.session.entity.netId}))});
  const latest=p=>p.received.findLast(p=>p.decoded.op===S2C.MATCH_STATE&&p.decoded.kind===O.TICK)?.decoded;
  await until(()=>players.every(p=>latest(p)));
  const order=packOrder([0,1,2,3,0]);players[0].input(I.ORDER,order,order);players[4].input(I.ORDER,order,order);
  await until(()=>players.every(p=>unpackPenalty(latest(p).vals).phase===PK.phase.CHOOSE));
  async function hidden(kind,value,bit){
   const before=latest(players[0]),state=unpackPenalty(before.vals),expected=[...before.vals];expected[PK.snapshot.indexOf('locked')]=bit;
   players.forEach(p=>p.received.length=0);players[kind===I.SHOT?state.kicker:state.keeper].input(kind,value,state.turn);
   await until(()=>players.every(p=>latest(p)&&unpackPenalty(latest(p).vals).locked===bit));
   for(const p of players){let ticks=0;for(const {decoded:m}of p.received)if(m.op===S2C.MATCH_STATE){
    assert.ok(!(m.kind===O.EVENT&&m.vals[0]===PK.event.REVEAL),'no outcome or secret before the second lock');
    if(m.kind===O.TICK){assert.deepEqual(m.vals,expected,'only the public lock bit may change');ticks++;}
   }assert.ok(ticks>0,'all eight real recipients were audited');}
   return state;
  }
  const first=unpackPenalty(latest(players[0]).vals);players[first.kicker].input(I.GOLD,0,first.turn);
  await until(()=>players.every(p=>p.received.some(p=>p.decoded.op===S2C.MATCH_STATE&&p.decoded.kind===O.EVENT&&p.decoded.vals[0]===PK.event.GOLD)));
  await until(()=>players.every(p=>unpackPenalty(latest(p).vals).gold===1));
  const shot=await hidden(I.SHOT,packAim(-913,173),1);players[shot.keeper].input(I.DIVE,8,shot.turn);
  await until(()=>players.every(p=>p.received.some(p=>p.decoded.op===S2C.MATCH_STATE&&p.decoded.kind===O.EVENT&&p.decoded.vals[0]===PK.event.REVEAL)));
  await until(()=>players.every(p=>unpackPenalty(latest(p).vals).turn===shot.turn+1));
  await hidden(I.DIVE,7,2);
 }finally{await app.stop('penalty privacy audit');}
});
