import test from 'node:test';
import assert from 'node:assert/strict';
import {bootCore,connectPlayer,sleep} from '../../server/test/core_util.mjs';
import {ACTION,CAPS,EVENT,S2C} from '../../js/shared/protocol.js';
import {BUS_EVENTS} from '../../js/shared/v2/bus_events.js';

for(const enabled of [false,true])test(`G0b real gateway: enabled=${enabled}, CAPS, private/area isolation and connection reset`,async()=>{
 const s=await bootCore({V2_ENABLED:enabled?'true':'false'});
 try {
  assert.equal(s.app.has('v2bus'),enabled);
  const a=await connectPlayer(s,'SongBien'),b=await connectPlayer(s,'GioBien');
  await Promise.all([a.c.op(S2C.SNAPSHOT),b.c.op(S2C.SNAPSHOT)]);
  const sessions=s.app.get('sessions'),sa=sessions.get(a.account.id),sb=sessions.get(b.account.id);
  a.c.action(91,ACTION.CAPS,0,CAPS.SOCIAL1|32);b.c.action(92,ACTION.CAPS,0,CAPS.SOCIAL1);
  await Promise.all([a.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===91),b.c.wait(m=>m.op===S2C.EVENT&&m.type===EVENT.ACTION_RESULT&&m.args[0]===92)]);
  assert.equal(!!(sa.caps&32),enabled);assert.equal(!!(sb.caps&32),false);
  a.c.drain(S2C.EVENT);b.c.drain(S2C.EVENT);
  s.app.bus.emit('v2push',{target:{accountId:a.account.id},type:66,args:[123,0]});
  if(enabled)assert.deepEqual((await a.c.wait(m=>m.type===66)).args,[123,0]);
  else {await sleep(80);assert.equal(a.c.drain(S2C.EVENT).filter(m=>m.type===66).length,0);}
  assert.equal(b.c.drain(S2C.EVENT).filter(m=>m.type===66).length,0);
  if(!enabled)return;
  const bus=s.app.get('v2bus');
  bus.emit('v2.till.filled',{...BUS_EVENTS['v2.till.filled'].sample,accountId:a.account.id});
  assert.deepEqual((await a.c.wait(m=>m.type===EVENT.V2_TILL_FILLED)).args,[1000,0]);
  // No area geometry provider means fail closed, even for an opted-in player.
  bus.emit('v2.lot.changed',BUS_EVENTS['v2.lot.changed'].sample);await sleep(80);
  assert.equal(a.c.drain(S2C.EVENT).filter(m=>m.type===EVENT.V2_LOT_CHANGED).length,0);
  s.app.provide('v2areas',{areaOf:x=>x===sa.entity.x?'K1':'K2'});
  bus.emit('v2.lot.changed',BUS_EVENTS['v2.lot.changed'].sample);
  assert.deepEqual((await a.c.wait(m=>m.type===EVENT.V2_LOT_CHANGED)).args,[1,1]);
  assert.equal(b.c.drain(S2C.EVENT).filter(m=>m.type===EVENT.V2_LOT_CHANGED).length,0);
  // New attachment resets CAPS to zero; no stale V2 opt-in leaks through takeover.
  const again=await connectPlayer(s,'SongBien',{auth:a.tokens});await again.c.op(S2C.SNAPSHOT);
  assert.equal(sessions.get(a.account.id).caps,0);
  bus.emit('v2.till.filled',{...BUS_EVENTS['v2.till.filled'].sample,accountId:a.account.id});await sleep(80);
  assert.equal(again.c.drain(S2C.EVENT).filter(m=>m.type===EVENT.V2_TILL_FILLED).length,0);
 } finally {await s.app.stop();}
});
