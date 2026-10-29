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
test('actual nearest-interaction selector offers touch boarding within 12m and preserves the desktop 5m boundary', () => {
  const source=fs.readFileSync('js/main.js','utf8');
  const body=source.slice(source.indexOf('function nearestInteraction()'),source.indexOf('function cap(s)'));
  const select=new Function('input','pState','npcs','signs','vehicles','gameCtx','gamehooks','t','cap',body+';return nearestInteraction();');
  const player={pos:{x:0,z:0},mounted:null};
  const run=(touch,d,npcs=[])=>select({isTouch:touch},player,npcs,[],[{type:'bike',pos:{x:d,z:0}}],null,null,v=>v,v=>v);
  assert.equal(run(true,11.999)?.kind,'mount');assert.equal(run(true,12),null);
  assert.equal(run(false,5),null);assert.equal(run(false,4.999)?.kind,'mount');
  const npc={rig:{group:{visible:true}},data:{x:2,z:0,name:'Real nearby actor'}};
  const withNpc=new Function('tx','input','pState','npcs','signs','vehicles','gameCtx','gamehooks','t','cap',body+';return nearestInteraction();');
  assert.equal(withNpc(v=>v,{isTouch:true},player,[npc],[],[{type:'bike',pos:{x:8,z:0}}],null,null,v=>v,v=>v).kind,'npc','a closer real interaction still wins');
});
test('calling from the touch slot parks a real vehicle before boarding; PC and phone calls keep their existing flow', () => {
  const source=fs.readFileSync('js/main.js','utf8');
  const body=source.slice(source.indexOf('function callMoto('),source.indexOf("document.getElementById('btnMoto').addEventListener"));
  const call=new Function('touch','fromPhone',`
    const input={isTouch:touch},pState={mounted:null,pos:{x:0,y:1,z:0},yaw:0};
    const ui={toast(){}},tx=v=>v.vi,spotY=()=>1,freeSpot=()=>true,clearPath=()=>true;
    const spotsAround=()=>[[2.4,0,2.4]],spawnVehicle=()=>({type:'motorbike'});
    let personalMoto=null,_vehRefOverride=null,mounts=0;
    const mount=()=>mounts++;
    ${body}
    const result=callMoto(fromPhone);return {result,mounts,spawned:!!personalMoto};
  `);
  assert.deepEqual(call(true,false),{result:{ok:true},mounts:0,spawned:true});
  assert.deepEqual(call(false,false),{result:{ok:true},mounts:1,spawned:true});
  assert.deepEqual(call(true,true),{result:{ok:true},mounts:1,spawned:true});
});
test('actual vehicle-slot target chooses the nearest real vehicle and dismounts, independent of the hero candidate',()=>{
  const source=fs.readFileSync('js/main.js','utf8');
  const body=source.slice(source.indexOf('function touchVehicleAction()'),source.indexOf('function handleInteract('));
  const choose=new Function('pState','vehicles',body+';return touchVehicleAction();');
  const player={pos:{x:0,z:0},mounted:null},far={pos:{x:11,z:0}},near={pos:{x:4,z:0}};
  assert.equal(choose(player,[far,near]).v,near);assert.equal(choose(player,[{pos:{x:12,z:0}}]),null);
  player.mounted=near;assert.equal(choose(player,[]).kind,'dismount');
});
test('touch code has no Run control or renderer frame subscription; existing coach hooks remain', () => {
  const source = fs.readFileSync('js/ui/touch.js', 'utf8');
  assert.doesNotMatch(source, /btnRunT|press\(els\.run|on\('frame'/);
  assert.match(source, /setThrottle\(v\.y\)/);
  for (const file of ['js/ui/game-hud.js','js/phone/registry.js','js/coach/runtime.js']) assert.match(fs.readFileSync(file,'utf8'), /data(?:set\.coach|-coach)/);
});
