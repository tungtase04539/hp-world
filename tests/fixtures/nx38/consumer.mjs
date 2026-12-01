import assert from 'node:assert/strict';
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
const [out,source,resultFile]=process.argv.slice(2);
const spots=pathToFileURL(join(out,'js/shared/kite_spots.js')).href;
const life2=pathToFileURL(join(source,'js/shared/life2.js')).href;
register('./consumer_loader.mjs',import.meta.url,{data:{spots,life2}});
const generated=await import(spots),obstacles=await import(pathToFileURL(join(out,'js/hobby/kite_obst.js')));
const {KITE_FIELDS}=await import(life2);
assert.deepEqual(generated.KITE_SPOTS,JSON.parse(readFileSync(resultFile,'utf8')).spots);
for(const spot of generated.KITE_SPOTS){
  assert.equal(generated.kiteSpotById(spot.id).id,spot.id);
  const table=obstacles.kiteObstacles(spot.id);assert.ok(table instanceof Uint8Array);assert.equal(table.length,288);
  assert.equal(obstacles.kiteObstacles(spot.id),table);
  assert.equal(obstacles.kiteObstacleAt(table,spot,spot.x+61,spot.z),0);
}
for(const spot of KITE_FIELDS)assert.equal(generated.kiteSpotNear({x:spot.x+84.9,z:spot.z},spot.id),true);
assert.equal(obstacles.kiteObstacles('nx38_unknown'),null);
console.log('private modules and committed legacy dependency work together');
