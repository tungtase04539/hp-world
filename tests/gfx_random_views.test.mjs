import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleViews, CONDITIONS } from '../tools/qa/gfx/random_views.mjs';
import { makeSpawnChecker } from '../server/test/helpers/spawn_check.mjs';
import { LM, ROADS_DT } from '../js/mapdata.js';
import { SPAWNS, nearestSpawn } from '../js/shared/spawns.js';
import { nearestRoad } from '../tools/qa/gfx/golden_lib.mjs';
test('golden random views: deterministic seed, all nine zones and three conditions',()=>{
  // SPAWN1 task 1 adds the school place; keep all three conditions for every public zone.
  const a=sampleViews({seed:20261105}),b=sampleViews({seed:20261105}),c=sampleViews({seed:20261106});assert.deepEqual(a,b);assert.notDeepEqual(a.views,c.views);assert.equal(a.views.length,27);
  assert.equal(new Set(a.views.map(v=>v.zone+':'+v.conditionKey)).size,27);
  for(const s of SPAWNS)assert.deepEqual(a.views.filter(v=>v.zone===s.id).map(v=>v.conditionKey),CONDITIONS.map(c=>c.key));
});
test('golden random views: every sampled eye passes the shared spawn policy and road heading',()=>{
  const check=makeSpawnChecker();for(const v of sampleViews({seed:20261105}).views){const c=v.camera,x=LM[c.lm][0]+c.dx,z=LM[c.lm][1]+c.dz;
    assert.equal(check(x,z).ok,true,v.id);assert.equal(SPAWNS[nearestSpawn(x,z)].id,v.zone);assert.equal(c.eyeAboveGround,1.6);assert.ok(Math.abs(c.yaw-nearestRoad(x,z,ROADS_DT).yaw)<=Math.PI/6+1e-9);
  }
});


test('golden random retries: every nudge retains spawn validity and the original zone',async()=>{
  const {retryCameras}=await import('../tools/qa/gfx/random_views.mjs');
  const views=sampleViews({seed:20261105}).views,check=makeSpawnChecker();
  for(const view of views){const origin=LM[view.camera.lm],zone=nearestSpawn(origin[0]+view.camera.dx,origin[1]+view.camera.dz);
    for(const c of retryCameras(view)){const p=LM[c.lm];assert.equal(check(p[0]+c.dx,p[1]+c.dz).ok,true);assert.equal(nearestSpawn(p[0]+c.dx,p[1]+c.dz),zone);}
  }
});
