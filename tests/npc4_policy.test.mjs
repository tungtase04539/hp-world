import test from 'node:test';
import assert from 'node:assert/strict';
import { npc4Budget, shiftOpen, chooseLOD, safeNpcPoint, npc4Phase } from '../js/npc4_policy.js';

test('N4 pedestrian budget reserves named actors, with distinct tier 0 and 1', () => {
  assert.deepEqual([0, 1, 2, 3].map(t => npc4Budget(t, 5).ambient), [19, 51, 107, 171]);
  assert.equal(npc4Budget(0, 99).ambient, 0);
});
test('split shifts, overnight and explicit feature gates are half-open', () => {
  assert.equal(shiftOpen([[6, 12], [16, 21]], 12), false);
  assert.equal(shiftOpen([[6, 12], [16, 21]], 16), true);
  assert.equal(shiftOpen([[22, 5]], 0), true);
  assert.equal(shiftOpen([[22, 5]], 5), false);
  assert.equal(shiftOpen([[0, 24]], 7, 'sea'), false);
  assert.equal(shiftOpen([[0, 24]], 7, 'sea', { sea: true }), true);
  assert.equal(shiftOpen([[0, 24]], NaN), false);
});
test('LOD hysteresis prevents boundary oscillation and tier 0 culls sooner', () => {
  assert.equal(chooseLOD(29, 'near', 2), 'near');
  assert.equal(chooseLOD(29, 'mid', 2), 'mid');
  assert.equal(chooseLOD(90, 'far', 0), 'hidden');
  assert.equal(chooseLOD(90, 'far', 2), 'far');
});
test('slots reject water, buildings, carriageway, reserved quest desks and radius', () => {
  const valid = { radius: 100, ground: () => 2, water: () => 5, blocked: () => false, road: () => .25 };
  assert.equal(safeNpcPoint(10, 10, valid), true);
  for (const invalid of [{ water: () => -1 }, { blocked: () => true }, { road: () => .12 }, { occupied: [{ x: 10, z: 10 }] }, { ground: () => NaN }])
    assert.equal(safeNpcPoint(10, 10, { ...valid, ...invalid }), false);
  assert.equal(safeNpcPoint(98, 0, valid), false);
});
test('reactions respect shifts and the thirty second per-person greeting cooldown', () => {
  const role = { schedule: [[6, 18]] };
  assert.equal(npc4Phase(role, 5, 50, 1), 'OFF_SHIFT');
  assert.equal(npc4Phase(role, 7, 50, 1), 'YIELD');
  assert.equal(npc4Phase(role, 7, 50, 3, 10), 'GREET');
  assert.equal(npc4Phase(role, 7, 50, 3, 40), 'COMMUTE');
});
test('work loops pass through commute, reservation, work, break and leave using their own period', () => {
  const role = { schedule: [[0, 24]], loopSeconds: 10 };
  assert.deepEqual([0, 1.2, 3, 8, 9.5].map(t => npc4Phase(role, 12, t, 10)),
    ['COMMUTE', 'RESERVE_SLOT', 'WORK', 'BREAK', 'LEAVE']);
});

test('physical road and rail corridors stay blocked even when surface query misses a gap', async()=>{
 const {makeCorridorGuard}=await import('../js/npc4_policy.js');
 const blocked=makeCorridorGuard([{c:'r',pts:[[0,0],[100,0]]}],[{pts:[[0,20],[100,20]]}],()=>3);
 assert.equal(blocked(50,0),true);assert.equal(blocked(50,21),true);assert.equal(blocked(50,10),false);
 assert.equal(safeNpcPoint(50,0,{radius:1000,ground:()=>2,road:()=>0,forbidden:blocked}),false);
});

test('occupational activity routes certify every segment and sample continuous distance',async()=>{
 const {activityLoop,activityPoint}=await import('../js/npc4_policy.js');
 const route=activityLoop({x:0,z:0},0,()=>true);assert.ok(route.total>=8);
 const start=activityPoint(route,0),later=activityPoint(route,.01);
 assert.ok(Math.hypot(start.x-later.x,start.z-later.z)<=.011);
 assert.deepEqual(activityPoint(route,route.total),start);
 const blocked=activityLoop({x:0,z:0},0,(x,z)=>Math.hypot(x,z)<1);assert.equal(blocked,null);
 const half=activityLoop({x:0,z:0},0,(x,z)=>x>=-.001);assert.ok(half);assert.ok(half.points.every(p=>p.x>=-.001));
});

test('authored residents keep stable identities while morning and evening have more walkers than overnight',async()=>{
 const {authoredShift}=await import('../js/npc4_policy.js');
 const count=hour=>Array.from({length:1000},(_,i)=>authoredShift('walk',hour,i)).filter(Boolean).length;
 assert.ok(count(7)>count(13));
 assert.ok(count(19)>count(13));
 assert.ok(count(13)>count(2));
 assert.equal(authoredShift('sit',19,42),authoredShift('sit',19,42));
});

test('new story residents receive age and gender appropriate bases without a catalog preset',async()=>{
 const {storyBase}=await import('../js/npc4_policy.js');
 assert.equal(storyBase({ageBand:'teen',gender:'female'}),'P8');
 assert.equal(storyBase({ageBand:'teen',gender:'male'}),'P5');
 assert.equal(storyBase({ageBand:'elder',gender:'female'}),'P7');
 assert.equal(storyBase({role:'port worker',gender:'male'}),'P3');
 assert.equal(storyBase({gender:'female'},7),storyBase({gender:'female'},7));
});
