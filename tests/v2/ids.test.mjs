import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEGACY_MAPS, validId } from '../../js/shared/v2/ids.js';
import { JOB_IDS, PASSPORT_IDS } from '../../js/shared/quest3_catalog.js';
import { CHECKINS } from '../../js/shared/life2.js';
import { CONTENT4_COSMETICS } from '../../js/shared/content4.js';
import { BADGES, BADGE_LIMITS } from '../../js/shared/badges.js';
import { DEMO_TITLE } from '../../js/shared/economy.js';
const root=new URL('../../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
test('every live legacy id maps injectively to a valid permanent id',()=>{
  const ids={jobs:JOB_IDS,passport:PASSPORT_IDS,tour:JSON.parse(read('content/tour/stamps.json')).stamps.map(s=>s.id),checkins:CHECKINS.map(s=>s.id),photoSpots:CHECKINS.map(s=>s.id),flowers:Array.from({length:BADGE_LIMITS.flowers},(_,i)=>String(i)),titles:[...CONTENT4_COSMETICS.filter(s=>s.startsWith('d4_title_')),DEMO_TITLE,...BADGES.map(s=>s.id)]};
  assert.match(read('js/quests.js'),/FLOWER_GOAL:\s*10/);
  assert.match(read('js/world.js'),/flowerSpots.length >= 10/);
  assert.match(read('js/life2.js'),/CHECKINS[\s\S]*'photo'/);
  for(const [kind,keys] of Object.entries(ids)) {
    assert.deepEqual(Object.keys(LEGACY_MAPS[kind]).sort(),[...keys].sort(),kind);
    const values=Object.values(LEGACY_MAPS[kind]);assert.equal(new Set(values).size,values.length);
    for(const value of values) assert.equal(validId(kind==='jobs'?'job':'so',value),true,value);
    assert.ok(Object.isFrozen(LEGACY_MAPS[kind]));
  }
});
test('format validators reject malformed identifiers',()=>{
  for(const id of ['lot.k1.a','lot.k8.b','lot.hq.club','lot.ring_a.front'])assert.ok(validId('lot',id));
  for(const id of ['lot.k9.a','lot.k1.a.b','lot.K1.a','lot.k1.','__proto__'])assert.equal(validId('lot',id),false);
  assert.ok(validId('npc','npc.loc'));assert.ok(validId('shop','banh_mi'));assert.equal(validId('so','so.a'),false);
});
