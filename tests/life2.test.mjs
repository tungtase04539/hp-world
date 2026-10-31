import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FISH,FISHING_SPOTS,KITE_FIELDS,CHECKINS,GEAR,MARKET,FISH_DAILY_CAP,life2Now,castPhase,kiteWeatherOk} from '../js/shared/life2.js';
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
test('online cast window uses synchronized server time with client clock sixty seconds either way',()=>{
 const cast={biteAt:new Date(100_000).toISOString(),expiresAt:new Date(102_800).toISOString()};
 for(const skew of [-60_000,60_000]){
  const net={weatherClock:()=>({now:101_000})};
  assert.equal(castPhase(cast,life2Now(net,true,()=>101_000+skew)),'bite');
  assert.equal(castPhase(cast,life2Now(net,false,()=>101_000+skew)),skew<0?'waiting':'expired');
 }
 assert.equal(castPhase(cast,life2Now({},true,()=>101_000)),'unsynced');
});
test('Leisure content has English names, fish descriptions and check-in framing tips',()=>{
 for(const entry of [...FISH,...GEAR.kites,...FISHING_SPOTS,...KITE_FIELDS,...CHECKINS,MARKET])assert.ok(entry.en,`missing English name: ${entry.id}`);
 for(const fish of FISH)assert.ok(fish.descriptionEn,`missing English fish description: ${fish.id}`);
 for(const spot of CHECKINS)assert.ok(spot.frameEn,`missing English framing tip: ${spot.id}`);
});
test('kite eligibility allows evenings and low wind, but requires dry weather',()=>{
 assert.equal(kiteWeatherOk(16,.4,0),true);
 assert.equal(kiteWeatherOk(21,.4,0),true);
 assert.equal(kiteWeatherOk(16,.1,0),true);
 assert.equal(kiteWeatherOk(16,.4,.3),false);
});
