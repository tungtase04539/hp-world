import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LEAN_KEY, IDLE_MS, leanPreferences, readLeanPreferences, saveLeanPreferences, leanState, vehicleSlot} from '../js/ui/lean-hud-state.js';

test('walking and riding HUD budgets across all contextual, quest and route states', () => {
  const prefs = leanPreferences();
  for (const mounted of [false, true]) for (const guidance of [false, true]) for (const action of [null, {kind:'mount'}, {kind:'npc'}, {kind:'info'}, {kind:'dismount'}]) {
    const s = leanState(prefs, {mounted, guidance, action});
    assert.ok(s.permanentCount <= (mounted ? 6 : 7), JSON.stringify({mounted, guidance, action, s}));
    if (!mounted && !action) assert.equal(s.hero, null);
    if (mounted) assert.equal(s.hero, 'horn');
  }
});
test('four-second idle folds text chips; fade toggle keeps all icons opaque, without unfolding text', () => {
  assert.equal(IDLE_MS, 4000);
  const prefs = leanPreferences();
  const resting = leanState(prefs, {idle:true});
  assert.equal(resting.iconOpacity, .4); assert.equal(resting.mapOpacity, .6); assert.equal(resting.heroOpacity, .6);
  assert.equal(resting.statusCollapsed, true); assert.equal(resting.guidanceCollapsed, true);
  const awake = leanState(prefs);
  assert.equal(awake.iconOpacity, 1); assert.equal(awake.mapOpacity, 1); assert.equal(awake.heroOpacity, 1);
  assert.equal(awake.statusCollapsed, false);
  prefs.noFade = true;
  const accessible = leanState(prefs, {idle:true});
  assert.equal(accessible.iconOpacity, 1); assert.equal(accessible.mapOpacity, 1); assert.equal(accessible.heroOpacity, 1);
  assert.equal(accessible.statusCollapsed, true);
});
test('near-turn navigation stays expanded and map stays opaque, even after idle or a manual fold', () => {
  const s = leanState(leanPreferences({guidanceCollapsed:true}), {idle:true, nearTurn:true});
  assert.equal(s.guidanceCollapsed, false); assert.equal(s.mapOpacity, 1);
});
test('collapse and accessibility choices survive a real storage round-trip; unavailable or corrupt storage is guarded', () => {
  const memory = new Map(), storage = {getItem:k=>memory.get(k), setItem:(k,v)=>memory.set(k,v)};
  const prefs = leanPreferences({mapCollapsed:true, statusCollapsed:true, guidanceCollapsed:true, noFade:true, seen:['btnRideT:enter']});
  saveLeanPreferences(prefs, storage); assert.ok(memory.has(LEAN_KEY)); assert.deepEqual(readLeanPreferences(storage), prefs);
  const throwing = {getItem(){throw Error('denied');}, setItem(){throw Error('quota');}};
  assert.deepEqual(readLeanPreferences(throwing), leanPreferences()); assert.doesNotThrow(()=>saveLeanPreferences(prefs, throwing));
  for (const value of ['bad', 'null', '[]', '{"mapCollapsed":"true","noFade":1,"seen":[null,23]}']) {
    memory.set(LEAN_KEY,value); assert.equal(readLeanPreferences(storage).mapCollapsed, false); assert.equal(readLeanPreferences(storage).noFade, false);
  }
});
test('one vehicle slot follows approach / board / dismount / leave range transitions', () => {
  const states = [[false,null], [false,{kind:'npc'}], [false,{kind:'mount'}], [true,{kind:'dismount'}], [false,{kind:'mount'}], [false,null]];
  assert.deepEqual(states.map(([m,a])=>vehicleSlot(m,a)), ['call','call','enter','leave','enter','call']);
});
test('touch code has no Run control or renderer frame subscription; existing coach hooks remain', () => {
  const source = fs.readFileSync('js/ui/touch.js', 'utf8');
  assert.doesNotMatch(source, /btnRunT|press\(els\.run|on\('frame'/);
  assert.match(source, /setThrottle\(v\.y\)/);
  for (const file of ['js/ui/game-hud.js','js/phone/registry.js','js/coach/runtime.js']) assert.match(fs.readFileSync(file,'utf8'), /data(?:set\.coach|-coach)/);
});
