import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FISHING_SPOTS as spots} from '../js/shared/fish_spots.js';
import {generate,validateSpot,LEGACY,zoneAt} from '../tools/gen_fish_spots.mjs';
import {waterSD,isWater,groundHeightNoDeck,waterLevelAt} from '../js/terrain.js';
test('generated real banks satisfy current terrain, geometry, coverage and stable IDs',()=>{
 assert.deepEqual(spots.slice(0,6).map(s=>s.id),LEGACY.map(s=>s.id));
 assert.equal(new Set(spots.map(s=>s.id)).size,spots.length);
 const core=spots.filter(s=>s.zone==='core');assert.ok(core.length>=40);
 const bodies=new Map();for(const s of core)bodies.set(s.water,(bodies.get(s.water)||0)+1);
 assert.ok(bodies.get('Hồ Sen')>=3);assert.ok(bodies.size>=5);assert.ok(bodies.get('Sông Tam Bạc')>=8);assert.ok(bodies.get('Sông Cấm')>=6);
 assert.ok([...bodies].filter(([w,n])=>w.startsWith('Hồ')&&n>=2).length>=3);
 for(const [i,s] of spots.entries()){
  assert.doesNotMatch(s.water,/bể bơi/i);
  if(s.zone==='far') {assert.ok(LEGACY.some(l=>l.id===s.id));continue;}
  assert.equal(s.zone,zoneAt(s.x,s.z));assert.equal(validateSpot(s),null,s.id);
  assert.equal(isWater(s.x,s.z),false,s.id);assert.ok(groundHeightNoDeck(s.x,s.z)>=1);
  assert.ok(waterSD(s.x,s.z)>=.8&&waterSD(s.x,s.z)<=5);assert.ok(waterSD(s.cx,s.cz)<=-3);
  const d=Math.hypot(s.cx-s.x,s.cz-s.z);assert.ok(d>=8&&d<=16);assert.ok(Math.abs(waterLevelAt(s.cx,s.cz)-s.waterY)<.051);
  let wet=false;for(let t=0;t<=d;t++){const sd=waterSD(s.x+(s.cx-s.x)*t/d,s.z+(s.cz-s.z)*t/d);if(sd<0)wet=true;else assert.ok(!wet,s.id+' crossed land');}
  for(let j=0;j<i;j++)assert.ok(Math.hypot(s.x-spots[j].x,s.z-spots[j].z)>=20,s.id+' spacing');
 }
 for(const water of new Set(spots.map(s=>s.water)))assert.ok(spots.filter(s=>s.water===water&&s.zone!=='far').length<=25);
});
test('recompute from committed inputs is deterministic, including exclusions',()=>{
 const path=new URL('../tools/data/fish_spots_exclude.json',import.meta.url),ex=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):[];
 assert.deepEqual(generate(ex),spots);assert.deepEqual(generate(ex),generate(ex));
});
