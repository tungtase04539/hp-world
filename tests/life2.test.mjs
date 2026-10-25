import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FISH,FISHING_SPOTS,CHECKINS,GEAR,FISH_DAILY_CAP} from '../js/shared/life2.js';
import {isWater} from '../js/terrain.js';
test('fishing is limited to authored riverbank sites on dry land',()=>{
 assert.deepEqual([...new Set(FISHING_SPOTS.map(p=>p.river))].sort(),['Sông Cấm','Sông Lạch Tray','Sông Tam Bạc']);
 for(const p of FISHING_SPOTS){
  assert.equal(isWater(p.x,p.z),false,`${p.id} must be dry land`);
  assert.equal(isWater(p.x,p.z+p.waterDz*18),true,`${p.id} line must reach river water`);
 }
 assert.ok(FISHING_SPOTS.every(p=>!p.vi.includes('Hồ')));
});
test('fish IDs remain unique for QUAN, check-ins stay within the demo set',()=>{
 assert.equal(new Set(FISH.map(f=>f.id)).size,FISH.length);
 assert.ok(FISH.every(f=>f.id.startsWith('fish_')&&f.price>0&&f.description));
 assert.ok(CHECKINS.length>=8&&CHECKINS.length<=12);
 assert.equal(new Set(CHECKINS.map(p=>p.id)).size,CHECKINS.length);
 assert.ok(GEAR.kites.length>=3&&FISH_DAILY_CAP<=12000);
});
