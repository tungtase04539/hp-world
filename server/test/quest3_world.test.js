import test from 'node:test';
import assert from 'node:assert/strict';
import { LM } from '../../js/mapdata.js';
import { createQuest3World, quest3PublicPoints } from '../src/game/quest3_world.js';

test('D3-10: public read requires fresh accepted-state dwell; no camera proof is fabricated', () => {
  let now = 1000;
  const s = { accountId: 'a', entity: { x: 0, z: 0 }, lastAcceptT: now, corrEpoch: 0, v: {}, state: 'active' };
  const world = createQuest3World({ content: { npcs: { npcs: [{ id: 'man_ga', landmarkId: 'station' }] } },
    points: [{ id: 'station', landmarkId: 'station', x: 0, z: 0, reachable: true, public: true }], now: () => now });
  assert.equal(world.perform(s, { kind: 'read', targetId: 'station' }), null);
  assert.deepEqual(world.eventsForState(s), []);
  now += 1100; s.lastAcceptT = now;
  assert.equal(world.eventsForState(s)[0].kind, 'enter_zone');
  assert.equal(world.perform(s, { kind: 'read', targetId: 'station' }).readBoard, true);
  assert.equal(world.perform(s, { kind: 'photo', targetId: 'station' }), null);
  s.corrEpoch++;
  assert.equal(world.perform(s, { kind: 'read', targetId: 'station' }), null);
  now += 3000;
  assert.equal(world.perform(s, { kind: 'talk', targetId: 'man_ga' }), null);
});

test('D3-10: work requires ordered visits after acceptance and correction invalidates proof', () => {
  let now = 1000;
  const points = ['station', 'postoffice'].map((id, i) => ({ id, landmarkId: id, x: i * 20, z: 0, reachable: true, public: true }));
  const s = { accountId: 'a', entity: { x: 0, z: 0 }, state: 'active', lastAcceptT: now, lastActiveMs: now, corrEpoch: 0, v: {} };
  const world = createQuest3World({ content: {}, points, now: () => now, sessions: () => ({ byAccount: new Map([['a', s]]) }) });
  const plan = world.planJob('a', { jobId: 'shipper' });
  const contract = { accepted_at: new Date(now), job_id: 'shipper', route: plan.route };
  assert.equal(world.verifyJob('a', contract), null);
  world.eventsForState(s); now += 1100; s.lastAcceptT = now; world.eventsForState(s);
  s.entity.x = 20; world.eventsForState(s); now += 1100; s.lastAcceptT = now; world.eventsForState(s);
  assert.equal(world.verifyJob('a', contract).verified, true);
  s.corrEpoch++;
  assert.equal(world.verifyJob('a', contract), null);
  assert.equal(world.planJob('a', { jobId: 'taxi' }), null);
});

test('D3-10: default public anchors retain exactly fourteen reachable IDs', () => {
  const points = quest3PublicPoints();
  assert.equal(points.length, 14); assert.equal(new Set(points.map(p => p.id)).size, 14);
  assert.ok(points.every(p => p.reachable && Number.isFinite(p.x) && Number.isFinite(p.z)));
  assert.deepEqual(points.find(p => p.id === 'museum'), { id: 'museum', landmarkId: 'museum', x: 87.45, z: -470.61, public: true, reachable: true });
});

test('production quest capability supports story adapters and refuses missing targets', () => {
  const world = createQuest3World({ content: {}, points: [{ id: 'station', landmarkId: 'station', x: 0, z: 0, reachable: true }] });
  const target = { landmarkId: 'station' };
  assert.equal(world.supportsQuest({ steps: [{ kind: 'goto', target }, { kind: 'interact', target }] }), true);
  for (const kind of ['collect', 'deliver', 'photo', 'choice', 'wait']) assert.equal(world.supportsQuest({ steps: [{ kind, target }] }), true);
  for (const kind of ['ride', 'consume', 'quiz']) assert.equal(world.supportsQuest({ steps: [{ kind, target }] }), false);
  assert.equal(world.supportsQuest({ steps: [{ kind: 'collect', count: 2, target }] }), false, 'one object cannot prove multi-item collection');
  assert.equal(world.supportsQuest({ steps: [{ kind: 'goto', target: { landmarkId: 'missing' } }] }), false);
  assert.equal(world.supportsQuest({ steps: [{ anyOf: [{ kind: 'photo', target }, { kind: 'goto', target }] }] }), true);
});


test('D3-12: all five public jobs plan; seat and region adapters fail closed', () => {
  const points = ['station','postoffice','opera','quanhoa','lechan','market','lake'].map((id,i) => ({id,landmarkId:id,x:i*20,z:0,reachable:true,public:true}));
  const world = createQuest3World({content:{},points});
  for (const jobId of ['shipper','guide','quancoc','photographer','musician']) assert.ok(world.planJob('a',{jobId}));
  for (const jobId of ['xeom','taxi','fisher']) assert.equal(world.planJob('a',{jobId}),null);
  assert.equal(world.planJob('a',{jobId:'photographer',level:10}).route.length,3);
  assert.equal(world.planJob('a',{jobId:'musician',level:5}).route.length,2);
});

test('D3-12: crafting, framing and 60 second rhythm require server presence and ordered work', () => {
  let now=1000;
  const points = ['station','postoffice','opera','quanhoa','lechan','market','lake'].map((id,i) => ({id,landmarkId:id,x:i*20,z:0,reachable:true,public:true}));
  const s={accountId:'a',entity:{x:0,z:0},state:'active',lastAcceptT:now,lastActiveMs:now,corrEpoch:0,v:{}};
  const world=createQuest3World({content:{},points,now:()=>now,sessions:()=>({byAccount:new Map([['a',s]])})});
  function advance(ms=1100) {now+=ms;s.lastAcceptT=now;s.lastActiveMs=now;world.eventsForState(s);}
  function visit(p) {s.entity={x:p.x,z:p.z};world.eventsForState(s);advance();}
  let req=0;
  function act(c,action,extra={}) {return world.performJob('a',c,{reqId:++req,action,...extra});}
  function contract(id) {return {offer_id:id,job_id:id,accepted_at:new Date(now),route:world.planJob('a',{jobId:id}).route};}
  const stall=contract('quancoc');
  visit(stall.route[0]); assert.equal(act(stall,'serve'),null); assert.equal(act(stall,'prepare'),null);
  advance(3100);assert.equal(act(stall,'prepare').step,1);
  assert.equal(world.verifyJob('a',stall),null);
  visit(stall.route[1]);advance(3100);assert.equal(act(stall,'serve').complete,true);
  assert.equal(world.verifyJob('a',stall).verified,true);
  const photo=contract('photographer');visit(photo.route[0]);
  assert.equal(act(photo,'frame',{yaw:NaN}),null);
  // The framing intent must point from the accepted pose at the real landmark.
  const p=photo.route[0];
  const landmark=LM[p.landmarkId];const yaw=Math.atan2(landmark[0]-p.x,landmark[1]-p.z);
  assert.equal(act(photo,'frame',{yaw:yaw+Math.PI}),null);
  assert.equal(act(photo,'frame',{yaw}).complete,true);assert.equal(world.verifyJob('a',photo).verified,true);
  const music=contract('musician');visit(music.route[0]);
  const first={reqId:500,action:'beat'};
  assert.equal(world.performJob('a',music,first).beats,1);
  assert.equal(world.performJob('a',music,first).beats,1,'retry cannot add a beat');
  assert.equal(act(music,'beat'),null,'spam cannot accelerate rhythm');
  // Spam resets the phrase. Restart with distinct intentions and server times.
  let result=act(music,'beat');
  for(let i=1;i<31;i++){advance(2000);result=act(music,'beat');}
  assert.equal(result.complete,true);assert.equal(world.verifyJob('a',music).verified,true);
  now+=3000;assert.equal(world.verifyJob('a',music),null,'stale accepted position fails');
  advance();s.corrEpoch++;assert.equal(world.verifyJob('a',music),null,'correction erases work');
});


test('D3-25: fractional real-clock world events emit integer timestamps without rounding dwell',()=>{
  let clock=1000.125;
  const s={accountId:'a',entity:{x:0,z:0},lastAcceptT:clock,corrEpoch:0,v:{},state:'active'};
  const world=createQuest3World({content:{},points:[{id:'station',landmarkId:'station',x:0,z:0,reachable:true,public:true}],now:()=>clock});
  assert.deepEqual(world.eventsForState(s),[]);
  clock=2000.124;s.lastAcceptT=clock;
  assert.deepEqual(world.eventsForState(s),[],'999.999 ms must not pass the 1000 ms dwell');
  clock=2000.126;s.lastAcceptT=clock;
  const event=world.eventsForState(s)[0];
  assert.equal(event.serverAt,2000);assert.ok(event.dwellMs>=1000);
  const read=world.perform(s,{kind:'read',targetId:'station'});
  assert.equal(read.serverAt,2000);assert.equal(read.enteredAt,1000.125,'internal sample precision is retained');
});
