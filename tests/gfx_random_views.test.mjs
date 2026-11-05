import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleViews, CONDITIONS } from '../tools/qa/gfx/random_views.mjs';
import { makeSpawnChecker } from '../server/test/helpers/spawn_check.mjs';
import { LM, ROADS_DT } from '../js/mapdata.js';
import { SPAWNS, nearestSpawn } from '../js/shared/spawns.js';
import { nearestRoad } from '../tools/qa/gfx/golden_lib.mjs';
test('golden random views: deterministic seed, all eight zones and three conditions',()=>{
  const a=sampleViews({seed:20261105}),b=sampleViews({seed:20261105}),c=sampleViews({seed:20261106});assert.deepEqual(a,b);assert.notDeepEqual(a.views,c.views);assert.equal(a.views.length,24);
  assert.equal(new Set(a.views.map(v=>v.zone+':'+v.conditionKey)).size,24);
  for(const s of SPAWNS)assert.deepEqual(a.views.filter(v=>v.zone===s.id).map(v=>v.conditionKey),CONDITIONS.map(c=>c.key));
});
test('golden random views: every sampled eye passes the shared spawn policy and road heading',()=>{
  const check=makeSpawnChecker();for(const v of sampleViews({seed:20261105}).views){const c=v.camera,x=LM[c.lm][0]+c.dx,z=LM[c.lm][1]+c.dz;
    assert.equal(check(x,z).ok,true,v.id);assert.equal(SPAWNS[nearestSpawn(x,z)].id,v.zone);assert.equal(c.eyeAboveGround,1.6);assert.ok(Math.abs(c.yaw-nearestRoad(x,z,ROADS_DT).yaw)<=Math.PI/6+1e-9);
  }
});
