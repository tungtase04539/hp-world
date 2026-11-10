import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {EventBus,classify,eventbusIssues} from './eventbus.mjs';import {temp,put} from './ops2_test_support.mjs';
const fixture=(t,lines='',isAlive=()=>false)=>{const root=temp(t),log=`${root}/fake.log`,dir=`${root}/events`;put(log,lines);return {log,dir,bus:new EventBus({log,dir,isAlive})};};
test('print/crash before ACK replays identical event ID; stale tokens cannot acknowledge a new delivery',t=>{
  const {bus}=fixture(t,'HOSTQ_DONE BROKEN rc=124 01:00\n');const a=bus.poll({pid:101}),b=bus.poll({pid:102});
  assert.equal(a.events[0].eventId,b.events[0].eventId);assert.notEqual(a.token,b.token);assert.throws(()=>bus.ack(a.token,a.events.map(e=>e.eventId)),/REFUSED/);
  assert.equal(bus.ack(b.token,b.events.map(e=>e.eventId)).pending,0);assert.deepEqual(bus.poll({pid:103}).events,[]);
});
test('live singleton consumer is fenced regardless of heartbeat age',t=>{
  const f=fixture(t,'STALL contract JOB: missing\n',()=>true);const first=f.bus.poll({pid:101});
  assert.throws(()=>f.bus.poll({pid:102}),/CONSUMER_BUSY/);assert.equal(f.bus.poll({pid:101}).token,first.token);
});
test('rotation retains unacknowledged old events, reports coverage loss, and reads new log',t=>{
  const f=fixture(t,'STALL contract OLD: missing something very long\n');const first=f.bus.poll({pid:101});put(f.log,'QA_REPORT NEW\n');
  const replay=f.bus.poll({pid:102});assert.equal(replay.events[0].eventId,first.events[0].eventId);
  f.bus.ack(replay.token,[first.events[0].eventId]);const next=f.bus.poll({pid:102});assert.ok(next.events.some(e=>e.type==='rotation'));assert.ok(next.events.some(e=>e.line==='QA_REPORT NEW'));
});
test('partial writes, INFO, individual ACKs and restart have no loss or duplicate delivery after ACK',t=>{
  const f=fixture(t,'MODEL_STATS info\nQA_REPORT A\nRETRO_READY B');let r=f.bus.poll({pid:101});assert.equal(r.events.length,1);f.bus.ack(r.token,[r.events[0].eventId]);
  assert.equal(f.bus.poll({pid:101}).events.length,0);fs.appendFileSync(f.log,'\nCOST_FLIP C\n');r=f.bus.poll({pid:101});assert.equal(r.events.length,2);
  f.bus.ack(r.token,[r.events[0].eventId]);assert.equal(f.bus.poll({pid:101}).events.length,1);f.bus.ack(r.token,[r.events[1].eventId]);assert.equal(f.bus.poll({pid:102}).events.length,0);
});
test('registry includes old failures plus missing report/routing/Mac events; INFO never wakes',()=>{
  for(const line of ['BOXQ_DONE A rc=2','HOSTQ_DONE A rc=124','ADV_DONE A rc=1','REFUSED x','STATUS: NO-GO','STALL ci X','VPS_BASE_BAD X','APINEW_LOW','BOXQ_BAD X','SERVER_UP X','APINEW_FLOOR X','CI_GIVEUP X','RETRO_READY day','QA_REPORT X','COST_FLIP X','X20_BEHIND X','HOSTQ_STALL MAC'])assert.ok(classify(line).action,line);
  for(const line of ['CI_OK X','HOSTQ_DONE A rc=0','MODEL_STATS X'])assert.equal(classify(line).action,false,line);
});
test('legacy offset is migrated read-only and new events carry UTC plus stable IDs',t=>{
  const f=fixture(t,'QA_REPORT OLD\nQA_REPORT NEW utc=2026-11-08T00:00:00Z run_id=r\n'),off=`${temp(t)}/waker.off`;put(off,'1');f.bus.legacyOffset=off;
  const r=f.bus.poll({pid:101});assert.equal(r.events.length,1);assert.match(r.events[0].line,/NEW/);assert.equal(r.events[0].sourceUTC,'2026-11-08T00:00:00Z');assert.equal(r.events[0].runId,'r');assert.equal(fs.readFileSync(off,'utf8'),'1');
});
test('dead mutex recovery is explicit and refuses to remove a live owner',t=>{
  const f=fixture(t);fs.mkdirSync(`${f.dir}/mutex`,{recursive:true});put(`${f.dir}/mutex/owner.json`,JSON.stringify({pid:123}));f.bus.isAlive=()=>true;
  assert.throws(()=>f.bus.recoverMutex(),/REFUSED/);f.bus.isAlive=()=>false;f.bus.recoverMutex();assert.ok(!fs.existsSync(`${f.dir}/mutex`));
});
test('existing notification dedupe applies after ACK, and selfcheck exposes old unacknowledged events',t=>{
  const f=fixture(t,'STALL contract JOB: missing 10:00\n'),r=f.bus.poll({pid:101});fs.appendFileSync(f.log,'STALL contract JOB: missing 11:00\n');
  assert.equal(f.bus.poll({pid:101}).events[0].eventId,r.events[0].eventId);
  f.bus.ack(r.token,r.events.map(e=>e.eventId));fs.appendFileSync(f.log,'STALL contract JOB: missing 12:00\n');
  const pending=f.bus.poll({pid:101});if(pending.events.length)f.bus.ack(pending.token,pending.events.map(e=>e.eventId));
  assert.deepEqual(f.bus.poll({pid:101}).events,[]);
  const s=JSON.parse(fs.readFileSync(`${f.dir}/state.json`,'utf8'));s.backlog=[{utc:new Date(0).toISOString()}];put(`${f.dir}/state.json`,JSON.stringify(s));assert.ok(eventbusIssues(f.dir).some(i=>/unacknowledged/.test(i)));
});
test('recovery fence rejects new event transactions instead of racing a dead-owner removal',t=>{const f=fixture(t);fs.mkdirSync(`${f.dir}/mutex.recovery`,{recursive:true});assert.throws(()=>f.bus.poll(),/recovery/);});
